import { HttpError, json, readJson, nowIso } from './http.js';
import { sha256 } from './crypto.js';

const enc = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
const unb64u = (value) => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4)), c => c.charCodeAt(0));
const concat = (...parts) => { const size = parts.reduce((n, p) => n + p.length, 0); const out = new Uint8Array(size); let at = 0; for (const part of parts) { out.set(part, at); at += part.length; } return out; };
const hmac = async (keyBytes, data) => {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, data));
};

export const vapidToken = async (endpoint, env) => {
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK || '{}');
  if (!jwk.d || !jwk.x || !jwk.y) throw new Error('VAPID_PRIVATE_JWK is not configured');
  const key = await crypto.subtle.importKey('jwk', { ...jwk, kty: 'EC', crv: 'P-256', ext: true, key_ops: ['sign'] }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const audience = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = b64u(enc.encode(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, sub: env.VAPID_SUBJECT })));
  const input = `${header}.${payload}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(input));
  return `${input}.${b64u(signature)}`;
};

export const encryptPayload = async (subscription, payload) => {
  const uaPublic = unb64u(subscription.p256dh);
  const authSecret = unb64u(subscription.auth);
  const receiver = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ephemeral = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: receiver }, ephemeral.privateKey, 256));
  const prk = await hmac(authSecret, shared);
  const context = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hmac(prk, context);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk2 = await hmac(salt, ikm);
  const cek = (await hmac(prk2, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk2, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const plaintext = concat(enc.encode(JSON.stringify(payload)), new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext));
  const header = new Uint8Array(21 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, ciphertext);
};

export const getVapidPublicKey = async (env) => {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_JWK || !env.VAPID_SUBJECT) throw new HttpError(503, 'push_unavailable', 'Les notifications push ne sont pas configurées sur le serveur.');
  try {
    const privateJwk = JSON.parse(env.VAPID_PRIVATE_JWK);
    if (!privateJwk.d || !privateJwk.x || !privateJwk.y || !/^(mailto:|https:\/\/)/.test(env.VAPID_SUBJECT)) throw new Error('invalid VAPID settings');
    const publicBytes = unb64u(env.VAPID_PUBLIC_KEY);
    if (publicBytes.length !== 65 || b64u(concat(new Uint8Array([4]), unb64u(privateJwk.x), unb64u(privateJwk.y))) !== env.VAPID_PUBLIC_KEY) throw new Error('invalid VAPID public key pair');
    await crypto.subtle.importKey('raw', publicBytes, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    await crypto.subtle.importKey('jwk', { ...privateJwk, kty: 'EC', crv: 'P-256', ext: true, key_ops: ['sign'] }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  } catch { throw new HttpError(503, 'push_unavailable', 'La configuration VAPID du serveur est invalide.'); }
  return json({ publicKey: env.VAPID_PUBLIC_KEY });
};

export const savePushSubscription = async (env, ctx, request) => {
  const body = await readJson(request);
  const sub = body.subscription || {};
  let endpoint;
  try { endpoint = new URL(sub.endpoint); } catch { throw new HttpError(400, 'invalid_push_subscription'); }
  const host = endpoint.hostname.toLowerCase();
  const allowedHost = host === 'fcm.googleapis.com' || host === 'web.push.apple.com' || host === 'push.apple.com'
    || host === 'push.services.mozilla.com' || host.endsWith('.push.services.mozilla.com')
    || host === 'updates.push.services.mozilla.com' || host.endsWith('.notify.windows.com');
  if (endpoint.protocol !== 'https:' || !allowedHost || endpoint.username || endpoint.password || endpoint.port
    || typeof sub.endpoint !== 'string' || sub.endpoint.length > 2048
    || typeof sub.keys?.p256dh !== 'string' || typeof sub.keys?.auth !== 'string') throw new HttpError(400, 'invalid_push_subscription');
  try {
    const publicKey = unb64u(sub.keys.p256dh);
    const authKey = unb64u(sub.keys.auth);
    if (publicKey.length !== 65 || authKey.length < 16 || authKey.length > 32) throw new Error('invalid key length');
    await crypto.subtle.importKey('raw', publicKey, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  } catch { throw new HttpError(400, 'invalid_push_subscription'); }
  const hash = await sha256(sub.endpoint);
  const now = nowIso();
  await env.DB.prepare(`INSERT INTO push_subscriptions (endpoint_hash, user_id, endpoint, p256dh, auth, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(endpoint_hash) DO UPDATE SET
    user_id = excluded.user_id, endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, updated_at = excluded.updated_at`)
    .bind(hash, ctx.user.id, sub.endpoint, sub.keys.p256dh, sub.keys.auth, now, now).run();
  return json({ ok: true });
};

export const removePushSubscription = async (env, ctx, request) => {
  const body = await readJson(request);
  if (typeof body.endpoint !== 'string' || !body.endpoint.startsWith('https://')) throw new HttpError(400, 'invalid_push_subscription');
  await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint_hash = ? AND user_id = ?')
    .bind(await sha256(body.endpoint), ctx.user.id).run();
  return json({ ok: true });
};

const sendOne = async (env, row, payload) => {
  const body = await encryptPayload(row, payload);
  const jwt = await vapidToken(row.endpoint, env);
  const response = await fetch(row.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'normal',
    },
    body,
  });
  return response.status;
};

export const sendPushToAll = async (env, payload) => {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_JWK || !env.VAPID_SUBJECT || !env.DB) return;
  try { await getVapidPublicKey(env); } catch (error) { console.warn('push_configuration_invalid', error?.message || error); return; }
  const { results } = await env.DB.prepare(`SELECT endpoint_hash, endpoint, p256dh, auth FROM push_subscriptions
    JOIN users ON users.id = push_subscriptions.user_id WHERE users.status IN ('active', 'pending')`).all();
  await Promise.all(results.map(async row => {
    try {
      const status = await sendOne(env, row, payload);
      if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint_hash = ?').bind(row.endpoint_hash).run();
    } catch (error) {
      // Un abonnement malformé ne doit pas empêcher les autres appareils d'être notifiés.
      console.warn('push_delivery_failed', row.endpoint_hash, error?.message || error);
    }
  }));
};


// Rappel d'anniversaire quotidien (heure UTC, identique à l'heure du Burkina).
// Le message reste générique : aucun nom ni renseignement personnel n'est diffusé.
export const sendBirthdayPush = async (env) => {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_JWK || !env.VAPID_SUBJECT) return;
  const now = new Date();
  const day = String(now.getUTCDate()).padStart(2, '0');
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const eventKey = `birthday:${now.toISOString().slice(0, 10)}`;
  const birthday = await env.DB.prepare(`SELECT id FROM members WHERE birthday = ? AND active = 1 AND deleted_at IS NULL LIMIT 1`)
    .bind(`${day}/${month}`).first();
  if (!birthday) return;
  const inserted = await env.DB.prepare('INSERT OR IGNORE INTO push_events (event_key, created_at) VALUES (?, ?)')
    .bind(eventKey, nowIso()).run();
  if (Number(inserted?.meta?.changes ?? inserted?.changes ?? 0) > 0) {
    await sendPushToAll(env, { title: 'MyChord · Vie du chœur', body: 'Un anniversaire est célébré aujourd’hui dans le chœur.', url: '?view=alerts', tag: eventKey });
  }
};
