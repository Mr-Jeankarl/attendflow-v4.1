// Gestion prudente du cycle de vie des objets R2.
// Un objet retiré est d'abord verrouillé dans D1 avant sa suppression R2 :
// aucun nouvel enregistrement ne peut le rattacher pendant cette fenêtre.
const KEY_PATTERN = /^(score|audio|logo|photo)\/[A-Za-z0-9_-]{8,64}\.[a-z0-9]{2,5}$/;

const nowIso = () => new Date().toISOString();
const GRACE_DAYS = 30;
const DELETE_LEASE_MS = 2 * 60 * 60 * 1000;
const graceDate = () => new Date(Date.now() + GRACE_DAYS * 86400000).toISOString();
const changedRows = (result) => Number(result?.meta?.changes ?? result?.changes ?? 0);

export const registerUploadedFile = async (env, key, kind, userId) => {
  const now = nowIso();
  await env.DB.prepare(`INSERT INTO file_objects (key, kind, state, uploaded_by, created_at)
    VALUES (?, ?, 'pending', ?, ?)
    ON CONFLICT(key) DO UPDATE SET kind = excluded.kind, state = 'pending', uploaded_by = excluded.uploaded_by,
      created_at = excluded.created_at, retired_at = NULL, delete_after = NULL, deleting_at = NULL`)
    .bind(key, kind, userId, now).run();
};

// Réserve une référence avant de vérifier R2 et d'écrire l'entité métier.
// L'état pending protège la clé contre le collecteur pendant toute la fenêtre
// entre la validation du fichier et le commit de la référence. Il ne devient
// active qu'après la réussite de l'écriture métier.
export const reserveFileReference = async (env, key, kind) => {
  if (!key || !KEY_PATTERN.test(key)) return false;
  const result = await env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at)
    VALUES (?, ?, 'pending', ?)
    ON CONFLICT(key) DO UPDATE SET kind = excluded.kind, state = 'pending', created_at = excluded.created_at, retired_at = NULL, delete_after = NULL, deleting_at = NULL
    WHERE file_objects.state != 'deleting'`)
    .bind(key, kind, nowIso()).run();
  return changedRows(result) > 0;
};

// Retourne false si le collecteur a déjà verrouillé la clé pour suppression.
// Cette opération doit précéder le HEAD R2 et l'écriture de la référence D1.
export const markFileActive = async (env, key, kind) => {
  if (!key || !KEY_PATTERN.test(key)) return false;
  const result = await env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at)
    VALUES (?, ?, 'active', ?)
    ON CONFLICT(key) DO UPDATE SET kind = excluded.kind, state = 'active', created_at = excluded.created_at, retired_at = NULL, delete_after = NULL, deleting_at = NULL
    WHERE file_objects.state != 'deleting'`)
    .bind(key, kind, nowIso()).run();
  return changedRows(result) > 0;
};

// Marque une ancienne clé comme candidate, sans la supprimer. Cette marque peut
// être posée avant l'écriture D1 : le collecteur revalide toujours les références.
export const markFileRetirementCandidate = async (env, key) => {
  if (!key || !KEY_PATTERN.test(key)) return;
  // Une même ressource peut être partagée par plusieurs chants ou réglages.
  // Ne pas la retirer tant qu'une référence serveur vivante subsiste.
  if (await fileReferenceCount(env, key) > 0) return;
  const kind = key.split('/')[0];
  const now = nowIso();
  await env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at, retired_at, delete_after)
    VALUES (?, ?, 'retired', ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      state = CASE WHEN file_objects.state IN ('pending', 'deleting') THEN file_objects.state ELSE 'retired' END,
      retired_at = CASE WHEN file_objects.state IN ('pending', 'deleting') THEN file_objects.retired_at ELSE excluded.retired_at END,
      delete_after = CASE WHEN file_objects.state IN ('pending', 'deleting') THEN file_objects.delete_after ELSE excluded.delete_after END`)
    .bind(key, kind, now, now, graceDate()).run();
};

export const fileReferenceCount = async (env, key) => {
  const row = await env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM members WHERE deleted_at IS NULL AND photo_key = ?) +
    (SELECT COUNT(*) FROM songs WHERE deleted_at IS NULL AND (pdf_key = ? OR audio_key = ?)) +
    (SELECT COUNT(*) FROM song_tracks t JOIN songs s ON s.id = t.song_id WHERE s.deleted_at IS NULL AND t.audio_key = ?) +
    (SELECT COUNT(*) FROM information_items WHERE deleted_at IS NULL AND file_key = ?) +
    (SELECT COUNT(*) FROM settings WHERE key = 'choir_logo' AND value = ?) AS n`)
    .bind(key, key, key, key, key, key).first();
  return Number(row?.n || 0);
};

// Un ticket déjà émis doit pouvoir terminer sa lecture pendant sa courte durée
// de vie. La réservation empêche les nouveaux tickets sur un fichier retiré ;
// le collecteur attend donc seulement l'expiration des tickets existants.
const latestLiveTicketExpiry = async (env, key, now) => {
  const row = await env.DB.prepare(`SELECT MAX(expires_at) AS expires_at
    FROM file_access_tickets WHERE file_key = ? AND expires_at > ?`).bind(key, now).first();
  return row?.expires_at || null;
};

export const collectRetiredFiles = async (env, limit = 50) => {
  if (!env.FILES || !env.DB) return { scanned: 0, deleted: 0, retained: 0, busy: 0 };
  const now = nowIso();
  const staleLease = new Date(Date.now() - DELETE_LEASE_MS).toISOString();
  // Les clés pending/active non référencées ne sont PAS collectées ici : une
  // opération locale peut encore les référencer dans l'outbox d'un appareil
  // hors ligne. Le serveur ne connaît pas cette file avant sa prochaine sync.
  // Seules les clés explicitement retirées après une écriture serveur réussie
  // sont candidates, avec revalidation des références et des tickets ci-dessous.
  const { results = [] } = await env.DB.prepare(`SELECT key, state FROM file_objects
    WHERE (state = 'retired' AND delete_after IS NOT NULL AND delete_after <= ?)
       OR (state = 'deleting' AND deleting_at IS NOT NULL AND deleting_at <= ?)
    ORDER BY COALESCE(delete_after, deleting_at) LIMIT ?`)
    .bind(now, staleLease, Math.max(1, Math.min(100, limit))).all();
  let deleted = 0;
  let retained = 0;
  let busy = 0;

  for (const { key, state } of results) {
    // Verrou atomique : un rattachement ultérieur doit échouer tant que R2 est
    // en cours de suppression. Le bail permet de reprendre après crash du Worker.
    const claimAt = nowIso();
    const claim = state === 'retired'
      ? await env.DB.prepare(`UPDATE file_objects SET state = 'deleting', deleting_at = ?
          WHERE key = ? AND state = 'retired' AND delete_after <= ?`)
          .bind(claimAt, key, now).run()
      : await env.DB.prepare(`UPDATE file_objects SET deleting_at = ?
          WHERE key = ? AND state = 'deleting' AND deleting_at <= ?`)
          .bind(claimAt, key, staleLease).run();
    if (!changedRows(claim)) { busy++; continue; }

    // Les références préexistantes sont vérifiées après le verrou. Les nouveaux
    // rattachements sont bloqués par markFileActive tant que state = deleting.
    if (await fileReferenceCount(env, key) > 0) {
      await env.DB.prepare(`UPDATE file_objects SET state = 'active', retired_at = NULL,
        delete_after = NULL, deleting_at = NULL WHERE key = ? AND state = 'deleting' AND deleting_at = ?`)
        .bind(key, claimAt).run();
      retained++;
      continue;
    }

    const liveTicketExpiry = await latestLiveTicketExpiry(env, key, nowIso());
    if (liveTicketExpiry) {
      // Le fichier reste retiré : aucun nouveau ticket ne peut être émis,
      // mais les tickets déjà distribués gardent accès jusqu'à leur expiration.
      await env.DB.prepare(`UPDATE file_objects SET state = 'retired', retired_at = ?,
        delete_after = ?, deleting_at = NULL WHERE key = ? AND state = 'deleting' AND deleting_at = ?`)
        .bind(nowIso(), liveTicketExpiry, key, claimAt).run();
      retained++;
      continue;
    }

    // R2 delete est idempotent. En cas d'erreur, le bail expirera et un prochain
    // passage reprendra le nettoyage sans autoriser de nouvelle référence.
    await env.FILES.delete(key);
    await env.DB.prepare(`DELETE FROM file_objects WHERE key = ? AND state = 'deleting' AND deleting_at = ?`)
      .bind(key, claimAt).run();
    deleted++;
  }
  return { scanned: results.length, deleted, retained, busy };
};
