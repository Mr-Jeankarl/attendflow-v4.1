// Synchronisation hors ligne : tirage différentiel (pull) et envoi d'opérations idempotentes (push).
//
// Pull : GET /api/sync?since=<version> renvoie toutes les lignes modifiées après cette version,
//        tombstones compris (deleted_at), filtrées selon les droits, et le nouveau curseur.
// Push : POST /api/sync { ops: [{ opId, type, data, baseVersion? }] }. Chaque opération est
//        appliquée une seule fois (table applied_ops) : un renvoi après coupure renvoie le même résultat.
//
// Conflits : premier enregistrement accepté par le serveur gagnant.
// Les versions servent de verrou optimiste atomique ; les horloges des appareils ne départagent jamais les opérations.
import { HttpError, json, readJson, nowIso, str, ID_PATTERN, DATE_PATTERN, TIME_PATTERN, ISO_PATTERN, EMAIL_PATTERN } from './http.js';
import { requirePerm, requireFull, redactMember, canSeeAttendance } from './permissions.js';
import { KEY_PATTERN, assertFileReference } from './files.js';
import { markFileActive, markFileRetirementCandidate } from './file-lifecycle.js';
import { sendPushToAll } from './push.js';

const MAX_OPS = 200;
const PULL_LIMIT = 2000;

// Une clé d'idempotence ne doit jamais désigner deux contenus différents.
// Le tri récursif évite qu'un simple ordre différent des propriétés JSON change le hash.
const stableJson = (value) => {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
};

const requestHash = async (op) => {
  const payload = stableJson({ type: op.type, data: op.data || {}, baseVersion: Number.isInteger(op.baseVersion) ? op.baseVersion : null });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
};

const nextVersion = async (env, ctx) => {
  // La réservation du numéro et son association à l'opération sont atomiques.
  // Le pull peut ainsi retenir son curseur tant que l'écriture n'est pas terminée.
  const existing = await env.DB.prepare('SELECT reserved_version FROM applied_ops WHERE user_id = ? AND op_id = ?')
    .bind(ctx.user.id, ctx.opId).first();
  if (Number.isInteger(existing?.reserved_version)) {
    // Une ancienne opération peut avoir été marquée pull_blocker lors de la
    // migration 0007 parce qu'elle n'avait pas encore de version traçable.
    // Dès que sa version est connue, le pull peut utiliser reserved_version - 1
    // au lieu de bloquer tous les appareils au curseur zéro.
    await env.DB.prepare('UPDATE applied_ops SET pull_blocker = 0 WHERE user_id = ? AND op_id = ? AND reserved_version IS NOT NULL')
      .bind(ctx.user.id, ctx.opId).run();
    return existing.reserved_version;
  }

  await env.DB.batch([
    env.DB.prepare(`UPDATE sync_seq SET value = value + 1 WHERE id = 1
      AND EXISTS (SELECT 1 FROM applied_ops WHERE user_id = ? AND op_id = ? AND reserved_version IS NULL)`)
      .bind(ctx.user.id, ctx.opId),
    env.DB.prepare(`UPDATE applied_ops SET reserved_version = (SELECT value FROM sync_seq WHERE id = 1), pull_blocker = 0
      WHERE user_id = ? AND op_id = ? AND reserved_version IS NULL`)
      .bind(ctx.user.id, ctx.opId),
  ]);
  const row = await env.DB.prepare('SELECT reserved_version FROM applied_ops WHERE user_id = ? AND op_id = ?')
    .bind(ctx.user.id, ctx.opId).first();
  if (!Number.isInteger(row?.reserved_version)) throw new Error('Impossible de réserver la version de synchronisation');
  return row.reserved_version;
};

const audit = (env, ctx, action, entity, entityId, detail) =>
  env.DB.prepare('INSERT OR IGNORE INTO audit_events (at, user_id, action, entity, entity_id, detail, op_id) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(nowIso(), ctx.user.id, action, entity, entityId, detail ? JSON.stringify(detail) : null, ctx.opId || null).run();

// ---------- Pull ----------

export const handlePull = async (env, ctx, url) => {
  const requestedCursor = Number(url.searchParams.get('since') || 0);
  const since = Number.isSafeInteger(requestedCursor) && requestedCursor >= 0 ? requestedCursor : 0;
  // Capturer la borne haute AVANT les lectures : une écriture qui arrive pendant
  // le pull ne doit jamais faire avancer le curseur au-delà d'une ligne non lue.
  const sequence = (await env.DB.prepare('SELECT value FROM sync_seq WHERE id = 1').first()).value;
  // Une opération peut avoir réservé une version sans avoir encore terminé son
  // écriture. Ne jamais annoncer un curseur qui dépasserait cette version.
  const pending = await env.DB.prepare(`SELECT MIN(CASE WHEN pull_blocker = 1 THEN 1 ELSE reserved_version END) AS min_version FROM applied_ops
    WHERE (reserved_version IS NOT NULL OR pull_blocker = 1)
      AND json_extract(result, '$.status') IN ('processing', 'retryable')`).first();
  const upperBound = Number.isInteger(pending?.min_version)
    ? Math.min(sequence, pending.min_version - 1)
    : sequence;
  const q = (sql) => env.DB.prepare(sql).bind(since, upperBound, PULL_LIMIT).all().then(r => r.results);

  const [members, sessions, attendance, songs, information, tracks] = await Promise.all([
    q('SELECT * FROM members WHERE version > ? AND version <= ? ORDER BY version LIMIT ?'),
    q('SELECT * FROM sessions WHERE version > ? AND version <= ? ORDER BY version LIMIT ?'),
    q(`SELECT a.*, m.pupitre_id AS member_pupitre, m.section_id AS member_section FROM attendance a JOIN members m ON m.id = a.member_id
       WHERE a.version > ? AND a.version <= ? ORDER BY a.version LIMIT ?`),
    q('SELECT * FROM songs WHERE version > ? AND version <= ? ORDER BY version LIMIT ?'),
    q('SELECT * FROM information_items WHERE version > ? AND version <= ? ORDER BY version LIMIT ?'),
    env.DB.prepare('SELECT t.* FROM song_tracks t JOIN songs s ON s.id = t.song_id WHERE s.version > ? AND s.version <= ?').bind(since, upperBound).all().then(r => r.results),
  ]);

  // Si une table est tronquée, reprendre à sa dernière version livrée.
  // Sinon, avancer uniquement jusqu'à la borne haute capturée au début du pull.
  const all = [members, sessions, attendance, songs, information];
  let cursor = upperBound;
  let more = false;
  for (const rows of all) {
    if (rows.length === PULL_LIMIT) { more = true; cursor = Math.min(cursor, rows[rows.length - 1].version); }
  }

  const visibleAttendance = attendance
    .filter(a => canSeeAttendance(ctx, a.member_pupitre, a.member_section, a.member_id))
    .map(({ member_pupitre: _mp, member_section: _ms, ...a }) => a);

  // Réglages du chœur (nom, logo) : quelques lignes, renvoyées à chaque tirage.
  const { results: settingRows } = await env.DB.prepare("SELECT key, value, version FROM settings WHERE key IN ('choir_name', 'choir_logo') AND version <= ?").bind(upperBound).all();
  const settings = Object.fromEntries(settingRows.map(r => [r.key, r.value]));
  const settingsVersions = Object.fromEntries(settingRows.map(r => [r.key, r.version]));

  return json({
    cursor,
    more,
    settings,
    settingsVersions,
    members: members.map(m => redactMember(ctx, m)),
    sessions,
    attendance: visibleAttendance,
    songs: songs.map(s => ({ ...s, tracks: tracks.filter(t => t.song_id === s.id) })),
    information,
  });
};

// ---------- Push ----------



const memberFields = (d) => ({
  name: str(d.name, 'name', { required: true, max: 120 }),
  pupitre_id: str(d.pupitreId, 'pupitreId', { max: 40, pattern: ID_PATTERN }),
  section_id: str(d.sectionId, 'sectionId', { max: 40, pattern: ID_PATTERN }),
  role_label: str(d.roleLabel, 'roleLabel', { max: 80 }),
  phone: str(d.phone, 'phone', { max: 40 }),
  email: str(d.email, 'email', { max: 160, pattern: EMAIL_PATTERN }),
  birthday: str(d.birthday, 'birthday', { max: 5, pattern: /^\d{2}\/\d{2}$/ }),
  address: str(d.address, 'address', { max: 200 }),
  joined_at: str(d.joinedAt, 'joinedAt', { max: 10, pattern: DATE_PATTERN }),
  active: d.active === false || d.active === 0 ? 0 : 1,
  notes: str(d.notes, 'notes', { max: 2000 }),
  photo_key: str(d.photoKey, 'photoKey', { max: 90, pattern: KEY_PATTERN }),
});

const sessionFields = (d) => ({
  activity: str(d.activity, 'activity', { required: true, max: 120 }),
  date: str(d.date, 'date', { required: true, pattern: DATE_PATTERN }),
  start_time: str(d.startTime, 'startTime', { required: true, pattern: TIME_PATTERN }),
  end_time: str(d.endTime, 'endTime', { pattern: TIME_PATTERN }),
  location: str(d.location, 'location', { required: true, max: 160 }),
  section_id: str(d.sectionId, 'sectionId', { max: 40, pattern: ID_PATTERN }),
  observation: str(d.observation, 'observation', { max: 2000 }),
});

const songFields = (d) => ({
  title: str(d.title, 'title', { required: true, max: 160 }),
  category: str(d.category, 'category', { max: 80 }),
  composer: str(d.composer, 'composer', { max: 120 }),
  musical_key: str(d.musicalKey, 'musicalKey', { max: 20 }),
  pdf_key: str(d.pdfKey, 'pdfKey', { max: 90, pattern: KEY_PATTERN }),
  score_type: d.pdfKey ? (d.scoreType === 'image' ? 'image' : 'pdf') : null,
  audio_key: str(d.audioKey, 'audioKey', { max: 90, pattern: KEY_PATTERN }),
});

// Pistes par voix : [{ voice, audioKey }], remplacent entièrement celles du chant.
const songTracks = (d) => {
  if (d.tracks === undefined) return null;
  if (!Array.isArray(d.tracks) || d.tracks.length > 20) throw new HttpError(400, 'invalid_field', 'tracks doit être une liste (20 au plus)', { field: 'tracks' });
  const seen = new Set();
  return d.tracks.map((t, i) => {
    const voice = str(t?.voice, `tracks[${i}].voice`, { required: true, max: 40 });
    if (seen.has(voice)) throw new HttpError(400, 'duplicate_voice', `Voix en double : ${voice}`);
    seen.add(voice);
    return { voice, audio_key: str(t.audioKey, `tracks[${i}].audioKey`, { required: true, max: 90, pattern: KEY_PATTERN }) };
  });
};

const infoFields = (d) => ({
  category: str(d.category, 'category', { required: true, pattern: /^(annonces|organisation|documents|vie)$/ }),
  title: str(d.title, 'title', { required: true, max: 160 }),
  body: str(d.body, 'body', { max: 8000 }),
  published_at: str(d.publishedAt, 'publishedAt', { pattern: ISO_PATTERN }) || nowIso(),
  file_key: str(d.fileKey, 'fileKey', { max: 90, pattern: KEY_PATTERN }),
});

// Upsert générique d'une table versionnée.
const changedRows = (result) => Number(result?.meta?.changes ?? result?.changes ?? 0);

// Compare-and-swap : même si deux requêtes lisent la même version, une seule UPDATE
// peut la remplacer. L'autre voit zéro ligne modifiée et devient un conflit.
const upsert = async (env, ctx, table, id, fields, baseVersion, extraInsert = {}) => {
  const current = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
  if (current) {
    if (ctx.opId && current.last_op_id === ctx.opId) return { status: 'applied', version: current.version, replayedWrite: true };
    if (current.deleted_at) return { status: 'conflict', current };
    if (!Number.isInteger(baseVersion) || current.version !== baseVersion) return { status: 'conflict', current };
    const version = await nextVersion(env, ctx);
    const now = nowIso();
    const values = { ...fields, version, updated_at: now, updated_by: ctx.user.id, deleted_at: null, last_op_id: ctx.opId || null };
    const cols = Object.keys(values);
    const result = await env.DB.prepare(`UPDATE ${table} SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ? AND version = ? AND deleted_at IS NULL`)
      .bind(...cols.map(c => values[c]), id, current.version).run();
    if (!changedRows(result)) {
      const latest = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
      return { status: 'conflict', current: latest };
    }
    return { status: 'applied', version };
  }
  const version = await nextVersion(env, ctx);
  const now = nowIso();
  const row = { id, ...extraInsert, ...fields, version, updated_at: now, updated_by: ctx.user.id, deleted_at: null, last_op_id: ctx.opId || null };
  const cols = Object.keys(row);
  try {
    await env.DB.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
      .bind(...cols.map(c => row[c])).run();
    return { status: 'applied', version };
  } catch (error) {
    // Une création concurrente du même identifiant : la première insertion gagne.
    const latest = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
    if (latest) return { status: 'conflict', current: latest };
    throw error;
  }
};

const softDelete = async (env, ctx, table, id, baseVersion) => {
  const current = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
  if (!current) return { status: 'applied', version: null, replayedWrite: true };
  if (ctx.opId && current.last_op_id === ctx.opId) return { status: 'applied', version: current.version, replayedWrite: true };
  if (current.deleted_at) return { status: 'applied', version: current.version, replayedWrite: true };
  if (!Number.isInteger(baseVersion) || current.version !== baseVersion) return { status: 'conflict', current };
  const version = await nextVersion(env, ctx);
  const now = nowIso();
  const result = await env.DB.prepare(`UPDATE ${table} SET deleted_at = ?, version = ?, updated_at = ?, updated_by = ?, last_op_id = ? WHERE id = ? AND version = ? AND deleted_at IS NULL`)
    .bind(now, version, now, ctx.user.id, ctx.opId || null, id, current.version).run();
  if (!changedRows(result)) {
    const latest = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
    return { status: 'conflict', current: latest };
  }
  return { status: 'applied', version };
};

const id = (value, field = 'id') => str(value, field, { required: true, max: 64, pattern: ID_PATTERN });

const OPS = {
  'member.upsert': async (env, ctx, d, base) => {
    requirePerm(ctx, 'members.edit');
    const memberId = id(d.id);
    const fields = memberFields(d);
    if (fields.pupitre_id && !(await env.DB.prepare('SELECT id FROM pupitres WHERE id = ?').bind(fields.pupitre_id).first())) throw new HttpError(400, 'invalid_field', 'Pupitre inconnu', { field: 'pupitreId' });
    if (fields.section_id && !(await env.DB.prepare('SELECT id FROM sections WHERE id = ?').bind(fields.section_id).first())) throw new HttpError(400, 'invalid_field', 'Section inconnue', { field: 'sectionId' });
    const previous = await env.DB.prepare('SELECT photo_key FROM members WHERE id = ?').bind(memberId).first();
    await assertFileReference(env, fields.photo_key, 'photo', 'photoKey');
    const result = await upsert(env, ctx, 'members', memberId, fields, base);
    if (result.status === 'applied') {
      if (fields.photo_key) await markFileActive(env, fields.photo_key, 'photo');
      await audit(env, ctx, 'upsert', 'member', memberId);
      if (previous?.photo_key && previous.photo_key !== fields.photo_key) await markFileRetirementCandidate(env, previous.photo_key);
    }
    return result;
  },
  'member.delete': async (env, ctx, d, base) => {
    requirePerm(ctx, 'members.edit');
    const memberId = id(d.id);
    const previous = await env.DB.prepare('SELECT photo_key FROM members WHERE id = ?').bind(memberId).first();
    const result = await softDelete(env, ctx, 'members', memberId, base);
    if (result.status === 'applied') {
      // Conserver le minimum nécessaire à l'historique, mais effacer les données
      // personnelles et la photo d'un membre retiré du chœur.
      await env.DB.prepare(`UPDATE members SET phone = NULL, email = NULL, birthday = NULL,
        address = NULL, notes = NULL, photo_key = NULL WHERE id = ? AND deleted_at IS NOT NULL`)
        .bind(memberId).run();
      await audit(env, ctx, 'delete', 'member', memberId);
      if (previous?.photo_key) await markFileRetirementCandidate(env, previous.photo_key);
    }
    return result;
  },
  'session.upsert': async (env, ctx, d, base) => {
    // Créer ou modifier une séance concerne tout le chœur ; un chef de pupitre ne fait que pointer.
    requireFull(ctx, 'sessions.edit');
    const sid = id(d.id);
    const fields = sessionFields(d);
    if (fields.section_id && !(await env.DB.prepare('SELECT id FROM sections WHERE id = ?').bind(fields.section_id).first())) throw new HttpError(400, 'invalid_field', 'Section inconnue', { field: 'sectionId' });
    return upsert(env, ctx, 'sessions', sid, fields, base, { created_by: ctx.user.id, created_at: nowIso() });
  },
  'session.delete': async (env, ctx, d, base) => {
    requireFull(ctx, 'sessions.edit');
    const result = await softDelete(env, ctx, 'sessions', id(d.id), base);
    if (result.status === 'applied') await audit(env, ctx, 'delete', 'session', d.id);
    return result;
  },
  'attendance.set': async (env, ctx, d, base) => {
    const sessionId = id(d.sessionId, 'sessionId');
    const memberId = id(d.memberId, 'memberId');
    const member = await env.DB.prepare('SELECT id, pupitre_id, section_id, active FROM members WHERE id = ? AND deleted_at IS NULL').bind(memberId).first();
    if (!member) throw new HttpError(404, 'member_not_found');
    if (member.active === 0) throw new HttpError(409, 'member_inactive', 'Un membre inactif ne peut pas être pointé.');
    const session = await env.DB.prepare('SELECT id, section_id, deleted_at FROM sessions WHERE id = ?').bind(sessionId).first();
    if (!session || session.deleted_at) throw new HttpError(404, 'session_not_found');
    if (session.section_id && member.section_id !== session.section_id) throw new HttpError(403, 'section_mismatch');
    requirePerm(ctx, 'attendance.edit', { pupitre: member.pupitre_id, section: member.section_id });

    const status = d.status === null ? null : str(d.status, 'status', { required: true, pattern: /^(present|justified|unjustified)$/ });
    const punctuality = status === 'present' ? (str(d.punctuality, 'punctuality', { pattern: /^(on_time|late)$/ }) || 'on_time') : null;
    const comment = status && status !== 'present' ? str(d.comment, 'comment', { max: 500 }) : null;
    const clientUpdatedAt = str(d.clientUpdatedAt, 'clientUpdatedAt', { required: true, pattern: ISO_PATTERN });

    const current = await env.DB.prepare('SELECT * FROM attendance WHERE session_id = ? AND member_id = ?').bind(sessionId, memberId).first();
    // Premier enregistrement basé sur la version connue gagne ; l'horloge du téléphone
    // n'est jamais utilisée pour départager deux appareils.
    if (current && ctx.opId && current.last_op_id === ctx.opId) {
      // Une reprise peut arriver après l'écriture du pointage mais avant son audit.
      // INSERT OR IGNORE avec op_id répare ce cas sans dupliquer un audit déjà écrit.
      await audit(env, ctx, 'attendance_change', 'attendance', `${sessionId}:${memberId}`,
        { to: { status: current.status, punctuality: current.punctuality }, recovered: true });
      return { status: 'applied', version: current.version, replayedWrite: true };
    }
    if (current && (!Number.isInteger(base) || current.version !== base)) return { status: 'conflict', current };

    const version = await nextVersion(env, ctx);
    const now = nowIso();
    let write;
    if (current) {
      write = await env.DB.prepare(`UPDATE attendance SET status = ?, punctuality = ?, comment = ?, client_updated_at = ?, version = ?, updated_at = ?, updated_by = ?, last_op_id = ?
                                    WHERE session_id = ? AND member_id = ? AND version = ?`)
        .bind(status, punctuality, comment, clientUpdatedAt, version, now, ctx.user.id, ctx.opId || null, sessionId, memberId, current.version).run();
    } else {
      write = await env.DB.prepare(`INSERT INTO attendance (session_id, member_id, status, punctuality, comment, client_updated_at, version, updated_at, updated_by, last_op_id)
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (session_id, member_id) DO NOTHING`)
        .bind(sessionId, memberId, status, punctuality, comment, clientUpdatedAt, version, now, ctx.user.id, ctx.opId || null).run();
    }
    if (!changedRows(write)) {
      const latest = await env.DB.prepare('SELECT * FROM attendance WHERE session_id = ? AND member_id = ?').bind(sessionId, memberId).first();
      return { status: 'conflict', current: latest };
    }
    if (current) {
      await audit(env, ctx, 'attendance_change', 'attendance', `${sessionId}:${memberId}`,
        { from: { status: current.status, punctuality: current.punctuality }, to: { status, punctuality } });
    }
    return { status: 'applied', version };
  },
  'song.upsert': async (env, ctx, d, base) => {
    requirePerm(ctx, 'repertoire.edit');
    const songId = id(d.id);
    const fields = songFields(d);
    const tracks = songTracks(d);
    const previous = await env.DB.prepare('SELECT pdf_key, audio_key FROM songs WHERE id = ?').bind(songId).first();
    const previousTracks = await env.DB.prepare('SELECT audio_key FROM song_tracks WHERE song_id = ?').bind(songId).all();
    const oldKeys = new Set([previous?.pdf_key, previous?.audio_key, ...(previousTracks.results || []).map(t => t.audio_key)].filter(Boolean));
    // Valider toutes les références avant de modifier D1. Une ressource absente
    // ou d'un mauvais type ne doit jamais devenir une référence synchronisée.
    await assertFileReference(env, fields.pdf_key, 'score', 'pdfKey');
    await assertFileReference(env, fields.audio_key, 'audio', 'audioKey');
    if (tracks) {
      for (const [index, track] of tracks.entries()) {
        await assertFileReference(env, track.audio_key, 'audio', `tracks[${index}].audioKey`);
      }
    }
    const result = await upsert(env, ctx, 'songs', songId, fields, base);
    if (result.status === 'applied') {
      if (tracks) {
        await env.DB.batch([
          env.DB.prepare('DELETE FROM song_tracks WHERE song_id = ?').bind(songId),
          ...tracks.map(t => env.DB.prepare('INSERT INTO song_tracks (song_id, voice, audio_key) VALUES (?, ?, ?)').bind(songId, t.voice, t.audio_key)),
        ]);
      }
      // Promouvoir les réservations après l'écriture complète du chant et de ses pistes.
      for (const key of new Set([fields.pdf_key, fields.audio_key, ...(tracks || []).map(t => t.audio_key)].filter(Boolean))) {
        await markFileActive(env, key, key.startsWith('score/') ? 'score' : 'audio');
      }
      // Ne retirer les anciennes ressources qu'après acceptation de la nouvelle
      // version. Un conflit ne doit jamais rendre indisponibles les médias encore
      // utilisés par la version gagnante. En cas d'arrêt avant ce marquage, le
      // risque est une ressource orpheline conservée, jamais une perte de fichier.
      const retainedKeys = new Set([
        fields.pdf_key,
        fields.audio_key,
        ...(tracks ? tracks.map(t => t.audio_key) : (previousTracks.results || []).map(t => t.audio_key)),
      ].filter(Boolean));
      for (const key of oldKeys) {
        if (!retainedKeys.has(key)) await markFileRetirementCandidate(env, key);
      }
    }
    return result;
  },
  'settings.set': async (env, ctx, d, base) => {
    requirePerm(ctx, 'settings.edit');
    const key = str(d.key, 'key', { required: true, pattern: /^(choir_name|choir_logo)$/ });
    const value = key === 'choir_name'
      ? str(d.value, 'value', { required: true, max: 120 })
      : (str(d.value, 'value', { max: 90, pattern: KEY_PATTERN }) || '');
    if (key === 'choir_logo' && value) await assertFileReference(env, value, 'logo', 'value');
    const current = await env.DB.prepare('SELECT version, value, last_op_id FROM settings WHERE key = ?').bind(key).first();
    if (current && ctx.opId && current.last_op_id === ctx.opId) {
      // Répare un éventuel arrêt après l'écriture du paramètre mais avant l'audit.
      if (key === 'choir_logo' && current.value) await markFileActive(env, current.value, 'logo');
      await audit(env, ctx, 'set', 'settings', key, { value: current.value, recovered: true });
      return { status: 'applied', version: current.version, replayedWrite: true };
    }
    if (current && (!Number.isInteger(base) || current.version !== base)) {
      return { status: 'conflict', current: { key, version: current.version, value: current.value } };
    }
    const version = await nextVersion(env, ctx);
    const now = nowIso();
    if (current) {
      const result = await env.DB.prepare('UPDATE settings SET value = ?, version = ?, updated_at = ?, updated_by = ?, last_op_id = ? WHERE key = ? AND version = ?')
        .bind(value, version, now, ctx.user.id, ctx.opId || null, key, current.version).run();
      if (!changedRows(result)) {
        const latest = await env.DB.prepare('SELECT version, value FROM settings WHERE key = ?').bind(key).first();
        return { status: 'conflict', current: { key, ...latest } };
      }
    } else {
      try {
        await env.DB.prepare('INSERT INTO settings (key, value, version, updated_at, updated_by, last_op_id) VALUES (?, ?, ?, ?, ?, ?)')
          .bind(key, value, version, now, ctx.user.id, ctx.opId || null).run();
      } catch (error) {
        const latest = await env.DB.prepare('SELECT version, value FROM settings WHERE key = ?').bind(key).first();
        if (latest) return { status: 'conflict', current: { key, ...latest } };
        throw error;
      }
    }
    if (key === 'choir_logo' && value) await markFileActive(env, value, 'logo');
    await audit(env, ctx, 'set', 'settings', key, { value });
    // Même principe que pour les chants : le média précédent ne devient candidat
    // qu'une fois le remplacement accepté par le serveur.
    if (key === 'choir_logo' && current?.value && current.value !== value) {
      await markFileRetirementCandidate(env, current.value);
    }
    return { status: 'applied', version };
  },
  'song.delete': async (env, ctx, d, base) => {
    requirePerm(ctx, 'repertoire.edit');
    const songId = id(d.id);
    const previous = await env.DB.prepare('SELECT pdf_key, audio_key FROM songs WHERE id = ?').bind(songId).first();
    const previousTracks = await env.DB.prepare('SELECT audio_key FROM song_tracks WHERE song_id = ?').bind(songId).all();
    const result = await softDelete(env, ctx, 'songs', songId, base);
    if (result.status === 'applied') {
      // Ne rendre les médias candidats qu'après validation du tombstone. Un
      // conflit doit laisser l'ancien chant et ses fichiers pleinement actifs.
      for (const key of new Set([previous?.pdf_key, previous?.audio_key, ...(previousTracks.results || []).map(t => t.audio_key)].filter(Boolean))) {
        await markFileRetirementCandidate(env, key);
      }
      // Les pistes sont des métadonnées dépendantes du chant : dès que le
      // tombstone est accepté, elles ne doivent plus être propagées au pull.
      // La suppression est idempotente et peut être rejouée si le Worker
      // s'interrompt après le tombstone mais avant ce nettoyage.
      await env.DB.prepare('DELETE FROM song_tracks WHERE song_id = ?').bind(songId).run();
    }
    return result;
  },
  'information.upsert': async (env, ctx, d, base) => {
    requirePerm(ctx, 'information.publish');
    const itemId = id(d.id);
    const fields = infoFields(d);
    const previous = await env.DB.prepare('SELECT file_key FROM information_items WHERE id = ?').bind(itemId).first();
    // Les pièces jointes d'information utilisent l'espace score (PDF/images).
    await assertFileReference(env, fields.file_key, 'score', 'fileKey');
    const result = await upsert(env, ctx, 'information_items', itemId, fields, base);
    if (result.status === 'applied') {
      if (fields.file_key) await markFileActive(env, fields.file_key, 'score');
      if (previous?.file_key && previous.file_key !== fields.file_key) {
        await markFileRetirementCandidate(env, previous.file_key);
      }
    }
    return result;
  },
  'information.delete': async (env, ctx, d, base) => {
    requirePerm(ctx, 'information.publish');
    const itemId = id(d.id);
    const previous = await env.DB.prepare('SELECT file_key FROM information_items WHERE id = ?').bind(itemId).first();
    const result = await softDelete(env, ctx, 'information_items', itemId, base);
    if (result.status === 'applied' && previous?.file_key) await markFileRetirementCandidate(env, previous.file_key);
    return result;
  },
};

export const handlePush = async (env, ctx, request, executionCtx) => {
  const body = await readJson(request);
  const ops = Array.isArray(body.ops) ? body.ops : null;
  if (!ops) throw new HttpError(400, 'invalid_body', 'ops doit être une liste');
  if (ops.length > MAX_OPS) throw new HttpError(413, 'too_many_ops', `${MAX_OPS} opérations au plus par envoi`);

  const results = [];
  const pushEvents = new Map();
  for (const op of ops) {
    const opId = typeof op?.opId === 'string' && ID_PATTERN.test(op.opId) ? op.opId : null;
    if (!opId) { results.push({ opId: op?.opId ?? null, status: 'error', code: 'invalid_op_id' }); continue; }
    // Réserver atomiquement l'opId AVANT d'exécuter l'opération. Deux requêtes
    // simultanées du même utilisateur/opId ne peuvent ainsi pas appliquer le même
    // changement en parallèle. Un doublon récent reçoit "processing" et sera
    // retenté par le client ; une réservation abandonnée peut être reprise après 2 min.
    const hash = await requestHash(op);
    const claimId = crypto.randomUUID();
    const processing = JSON.stringify({ status: 'processing', claimId });
    const claimedAt = nowIso();
    const claim = await env.DB.prepare(`INSERT OR IGNORE INTO applied_ops (op_id, user_id, applied_at, result, request_hash)
      VALUES (?, ?, ?, ?, ?)`)
      .bind(opId, ctx.user.id, claimedAt, processing, hash).run();
    let ownsClaim = changedRows(claim) > 0;
    if (!ownsClaim) {
      let done = await env.DB.prepare('SELECT applied_at, result, request_hash, reserved_version FROM applied_ops WHERE user_id = ? AND op_id = ?')
        .bind(ctx.user.id, opId).first();
      if (!done) { results.push({ opId, status: 'processing' }); continue; }
      const saved = JSON.parse(done.result);
      if (done.request_hash && done.request_hash !== hash) {
        results.push({ opId, status: 'error', code: 'op_id_reused', message: 'Cet identifiant d’opération est déjà associé à une autre modification.' });
        continue;
      }
      if (saved.status === 'retryable') {
        // Une erreur interne peut survenir après l'écriture principale (ex. avant
        // l'enregistrement des pistes d'un chant). Le handler est conçu pour
        // reconnaître last_op_id et terminer ses étapes secondaires au prochain essai.
        const reclaimed = await env.DB.prepare(`UPDATE applied_ops SET applied_at = ?, result = ?
          WHERE user_id = ? AND op_id = ? AND result = ? AND applied_at = ?`)
          .bind(claimedAt, processing, ctx.user.id, opId, done.result, done.applied_at).run();
        ownsClaim = changedRows(reclaimed) > 0;
      } else if (saved.status === 'processing') {
        // Reprise d'un Worker interrompu. Les écritures principales sont protégées
        // par compare-and-swap et last_op_id ; les effets secondaires rejoués
        // (pistes, audit, retrait de fichiers) sont idempotents. Le résultat final
        // reste clôturé par applied_at + result afin qu'un ancien claim ne puisse
        // pas écraser le résultat du claim qui a repris l'opération.
        const staleBefore = new Date(Date.now() - 120000).toISOString();
        if (done.applied_at < staleBefore) {
          const reclaimed = await env.DB.prepare(`UPDATE applied_ops SET applied_at = ?, result = ?
            WHERE user_id = ? AND op_id = ? AND result = ? AND applied_at = ?`)
            .bind(claimedAt, processing, ctx.user.id, opId, done.result, done.applied_at).run();
          ownsClaim = changedRows(reclaimed) > 0;
        }
      } else {
        results.push({ opId, ...saved, replay: true }); continue;
      }
      if (!ownsClaim) { results.push({ opId, status: 'processing' }); continue; }
    }

    const handler = OPS[op.type];
    let result;
    try {
      if (!handler) throw new HttpError(400, 'unknown_op', `Type d'opération inconnu : ${op.type}`);
      const base = Number.isInteger(op.baseVersion) ? op.baseVersion : undefined;
      result = await handler(env, { ...ctx, opId }, op.data || {}, base);
    } catch (error) {
      // Une fois l'opId réservé, ne jamais laisser une erreur inattendue rendre
      // l'opération rejouable : un handler peut avoir effectué une écriture avant
      // qu'une étape secondaire (journal, pistes, etc.) échoue. On mémorise donc
      // aussi les erreurs internes comme résultat terminal. Le client récupérera
      // ensuite l'état serveur et affichera l'erreur sans rejouer sous le même opId.
      if (error instanceof HttpError) {
        result = { status: 'error', code: error.code, message: error.message };
      } else {
        // Erreur potentiellement survenue après une écriture partielle : garder
        // l'opération retentable afin que last_op_id permette de reprendre sans
        // dupliquer l'écriture principale ni les événements d'audit.
        result = { status: 'retryable', code: 'internal_error', message: 'Une erreur interne est survenue. Cette opération sera retentée automatiquement.' };
      }
    }
    await env.DB.prepare('UPDATE applied_ops SET applied_at = ?, result = ? WHERE user_id = ? AND op_id = ? AND applied_at = ? AND result = ?')
      .bind(nowIso(), JSON.stringify(result), ctx.user.id, opId, claimedAt, processing).run();
    results.push({ opId, ...result });
    if (result.status === 'applied' && !result.replayedWrite && ['information.upsert', 'information.delete', 'session.upsert', 'session.delete'].includes(op.type)) {
      const eventType = op.type.startsWith('information.') ? 'information' : 'session';
      const payload = eventType === 'information'
        ? { title: 'MyChord · Informations', body: op.type === 'information.delete' ? 'Une publication a été retirée.' : 'Une nouvelle information est disponible dans le chœur.', url: '?view=information', tag: 'mychord-information' }
        : { title: 'MyChord · Séances', body: op.type === 'session.delete' ? 'Une séance a été supprimée.' : 'Le calendrier des répétitions a été mis à jour.', url: '?view=history', tag: 'mychord-sessions' };
      pushEvents.set(eventType, payload);
    }
  }
  for (const payload of pushEvents.values()) {
    const delivery = sendPushToAll(env, payload);
    if (executionCtx?.waitUntil) executionCtx.waitUntil(delivery);
    else await delivery;
  }
  const cursor = (await env.DB.prepare('SELECT value FROM sync_seq WHERE id = 1').first()).value;
  return json({ results, cursor });
};
