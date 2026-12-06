// Fichiers du chœur dans R2 : partitions (PDF ou image), pistes audio, logo, photos.
// Envoi : POST /api/files?kind=score|audio|logo|photo, corps brut, Content-Type du fichier.
// Lecture : GET /api/files/<clé> avec Authorization ou ticket temporaire limité à ce fichier.
import { HttpError, json, readJson, nowIso } from './http.js';
import { requirePerm } from './permissions.js';
import { registerUploadedFile, reserveFileReference, fileReferenceCount } from './file-lifecycle.js';
import { randomToken, sha256 } from './crypto.js';

const KINDS = {
  score: { perm: 'repertoire.edit', max: 10, types: /^(application\/pdf|image\/(png|jpeg|webp|gif|heic|heif))$/ },
  audio: { perm: 'repertoire.edit', max: 15, types: /^audio\/[a-z0-9.+-]+$/ },
  logo: { perm: 'settings.edit', max: 1, types: /^image\/(png|jpeg|webp)$/ },
  photo: { perm: 'members.edit', max: 1, types: /^image\/(png|jpeg|webp)$/ },
};
const EXT = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic', 'image/heif': 'heif',
  'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };
export const KEY_PATTERN = /^(score|audio|logo|photo)\/[A-Za-z0-9_-]{8,64}\.[a-z0-9]{2,5}$/;

const readBoundedBody = async (request, maxBytes) => {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new HttpError(413, 'file_too_large');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
};

// Vérifie qu'une clé appartient au bon espace R2 et que l'objet existe avant
// d'enregistrer une référence durable dans D1. Cela évite les partitions/pistes
// qui apparaissent dans le répertoire mais renvoient ensuite une 404.
export const assertFileReference = async (env, key, expectedKind, field = 'file') => {
  if (!key) return;
  if (typeof key !== 'string' || !KEY_PATTERN.test(key) || !key.startsWith(`${expectedKind}/`)) {
    throw new HttpError(422, 'invalid_file_reference', `Référence de fichier invalide pour ${field}`, { field });
  }
  const files = bucket(env);
  // Réserver en pending avant le HEAD R2 et l'écriture métier. Une réservation
  // pending ne peut pas être collectée ni remplacée par une candidature au retrait.
  // Elle sera promue active seulement après le commit de la référence D1.
  const reserved = await reserveFileReference(env, key, expectedKind);
  if (!reserved) throw new HttpError(409, 'file_retirement_in_progress', `Le fichier associé à ${field} est en cours de suppression. Réenvoyez ce fichier pour obtenir une nouvelle référence.`, { field });
  const object = await files.head(key);
  if (!object) {
    // La réservation empêche le collecteur de prendre la clé pendant le HEAD.
    // Si R2 confirme son absence, on remet la ligne en file d'attente de retrait.
    const now = nowIso();
    await env.DB.prepare(`UPDATE file_objects SET state = 'retired', retired_at = ?, delete_after = ?, deleting_at = NULL
      WHERE key = ? AND state IN ('active', 'pending')`).bind(now, now, key).run();
    throw new HttpError(422, 'file_not_found', `Le fichier associé à ${field} est introuvable dans le stockage`, { field });
  }
};

const bucket = (env) => {
  if (!env.FILES) throw new HttpError(503, 'files_unavailable', 'Stockage des fichiers non configuré (R2)');
  return env.FILES;
};

// Un membre ne peut lire que les fichiers effectivement partagés par le chœur.
// Un fichier encore pending reste accessible à son téléverseur pour permettre
// l'envoi hors ligne avant que la référence métier soit synchronisée.
const assertCanReadFile = async (env, ctx, key) => {
  const row = await env.DB.prepare('SELECT state, uploaded_by FROM file_objects WHERE key = ?').bind(key).first();
  if (!row) throw new HttpError(404, 'not_found');
  if (row.state === 'retired' || row.state === 'deleting') throw new HttpError(409, 'file_retirement_in_progress');
  if (row.state === 'pending' && row.uploaded_by === ctx.user.id) return;
  if (row.state === 'active' && await fileReferenceCount(env, key) > 0) return;
  throw new HttpError(404, 'not_found');
};

export const handleUpload = async (env, ctx, request, url) => {
  const kind = url.searchParams.get('kind') || '';
  const rule = KINDS[kind];
  if (!rule) throw new HttpError(400, 'invalid_kind', 'kind : score, audio, logo ou photo');
  if (rule.perm === 'repertoire.edit' && kind === 'score') {
    if (!ctx.permissions.includes('repertoire.edit') && !ctx.permissions.includes('information.publish')) {
      throw new HttpError(403, 'forbidden', 'Droit requis : repertoire.edit ou information.publish');
    }
  } else if (rule.perm) requirePerm(ctx, rule.perm);
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (!rule.types.test(type)) throw new HttpError(415, 'unsupported_type', `Type de fichier refusé : ${type || 'inconnu'}`);
  const max = rule.max * 1024 * 1024;
  const length = Number(request.headers.get('Content-Length') || 0);
  if (length > max) throw new HttpError(413, 'file_too_large', `${rule.max} Mo au plus`);
  const body = await readBoundedBody(request, max);
  if (!body.byteLength) throw new HttpError(400, 'empty_file');
  const key = `${kind}/${crypto.randomUUID().replace(/-/g, '')}.${EXT[type] || type.split('/')[1].replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin'}`;
  const files = bucket(env);
  await files.put(key, body, { httpMetadata: { contentType: type }, customMetadata: { by: ctx.user.id } });
  try {
    await registerUploadedFile(env, key, kind, ctx.user.id);
  } catch (error) {
    // Évite de laisser un objet non répertorié si l'inscription D1 échoue.
    await files.delete(key).catch(() => {});
    throw error;
  }
  return json({ key, size: body.byteLength, type }, 201);
};

// Émet des tickets de lecture courts pour les éléments média (<img>, <audio> et liens).
// Un ticket est limité à une clé R2 et ne révèle jamais le jeton de session.
export const handleIssueTickets = async (env, ctx, request) => {
  const body = await readJson(request);
  const input = Array.isArray(body.keys) ? body.keys : [];
  if (!input.length || input.length > 100) throw new HttpError(400, 'invalid_file_keys', 'Fournissez entre 1 et 100 clés de fichiers.');
  const keys = [...new Set(input)];
  const tickets = {};
  const statements = [];
  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
  const reusable = body.tickets && typeof body.tickets === 'object' && !Array.isArray(body.tickets) ? body.tickets : {};
  for (const key of keys) {
    if (typeof key !== 'string' || !KEY_PATTERN.test(key)) throw new HttpError(422, 'invalid_file_reference');
    await assertCanReadFile(env, ctx, key);
    // Réserver la clé dans D1 AVANT le HEAD R2. Si le HEAD passait en premier,
    // le collecteur pourrait verrouiller puis supprimer l'objet entre les deux
    // opérations, et nous délivrerions un ticket vers un fichier inexistant.
    // Les fichiers actifs et fraîchement téléversés (pending) restent accessibles.
    // Un fichier déjà retiré/en suppression ne reçoit plus de nouveau ticket.
    const kind = key.split('/')[0];
    const reservation = await env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at)
      VALUES (?, ?, 'pending', ?)
      ON CONFLICT(key) DO UPDATE SET state = file_objects.state
      WHERE file_objects.state IN ('active', 'pending')`)
      .bind(key, kind, createdAt).run();
    if (Number(reservation?.meta?.changes ?? reservation?.changes ?? 0) === 0) {
      throw new HttpError(409, 'file_retirement_in_progress');
    }
    if (!(await bucket(env).head(key))) {
      // Ne pas conserver une réservation pending pour un objet absent : elle
      // ne pourrait jamais être téléchargée et ne doit pas rester réutilisable.
      await env.DB.prepare(`UPDATE file_objects SET state = 'retired', retired_at = ?, delete_after = ?, deleting_at = NULL
        WHERE key = ? AND state IN ('active', 'pending')`)
        .bind(createdAt, createdAt, key).run();
      throw new HttpError(404, 'file_not_found');
    }

    // Réutiliser le ticket encore valide évite de changer l'URL d'un <audio>
    // déjà en lecture. Une nouvelle URL à chaque pull interromprait le lecteur
    // ou ferait perdre la position lors du prochain rendu React.
    const candidate = typeof reusable[key] === 'string' && reusable[key].length <= 100 ? reusable[key] : '';
    const candidateHash = candidate ? await sha256(candidate) : '';
    const existing = candidateHash ? await env.DB.prepare(`SELECT ticket_hash FROM file_access_tickets
      WHERE ticket_hash = ? AND file_key = ? AND user_id = ?`)
      .bind(candidateHash, key, ctx.user.id).first() : null;

    if (existing) {
      statements.push(env.DB.prepare('UPDATE file_access_tickets SET expires_at = ? WHERE ticket_hash = ? AND file_key = ? AND user_id = ?')
        .bind(expiresAt, candidateHash, key, ctx.user.id));
      tickets[key] = candidate;
    } else {
      const ticket = randomToken();
      statements.push(env.DB.prepare(`INSERT INTO file_access_tickets (ticket_hash, file_key, user_id, created_at, expires_at)
        VALUES (?, ?, ?, ?, ?)`)
        .bind(await sha256(ticket), key, ctx.user.id, createdAt, expiresAt));
      tickets[key] = ticket;
    }
  }
  // Conserver les empreintes expirées 30 jours : un appareil qui revient
  // après une longue mise en veille peut réactiver son ticket connu, sans
  // changer l'URL déjà utilisée par un lecteur audio. L'empreinte seule ne
  // donne aucun accès après expiration ; une session authentifiée est requise.
  const retentionCutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  statements.push(env.DB.prepare('DELETE FROM file_access_tickets WHERE user_id = ? AND expires_at <= ?')
    .bind(ctx.user.id, retentionCutoff));
  await env.DB.batch(statements);
  return json({ tickets, expiresAt });
};

const authorizeTicket = async (env, key, ticket) => {
  if (!ticket || ticket.length > 100) throw new HttpError(401, 'invalid_file_ticket');
  const row = await env.DB.prepare(`SELECT t.user_id FROM file_access_tickets t
    JOIN users u ON u.id = t.user_id
    WHERE t.ticket_hash = ? AND t.file_key = ? AND t.expires_at > ? AND u.status IN ('active', 'pending')`)
    .bind(await sha256(ticket), key, nowIso()).first();
  if (!row) throw new HttpError(401, 'file_ticket_expired');
};

export const handleDownload = async (env, ctx, request, key, ticket = null) => {
  if (!KEY_PATTERN.test(key)) throw new HttpError(404, 'not_found');
  if (ticket) await authorizeTicket(env, key, ticket);
  else await assertCanReadFile(env, ctx, key);
  const range = request.headers.get('Range');
  const object = await bucket(env).get(key, range ? { range: request.headers } : undefined);
  if (!object) throw new HttpError(404, 'not_found');
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  // Pas de cache partagé : une URL à ticket est un droit d'accès temporaire.
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Accept-Ranges', 'bytes');
  if (range && object.range) {
    const { offset = 0, length = object.size - offset } = object.range;
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set('Content-Length', String(length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(object.size));
  return new Response(object.body, { headers });
};
