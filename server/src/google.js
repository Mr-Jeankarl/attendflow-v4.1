// Connexion et inscription via Google OAuth 2.0 (Authorization Code + PKCE + vérification RS256 JWKS).
import { HttpError, json, readJson, nowIso, resolveAllowedOrigin } from './http.js';
import { randomToken, sha256, b64u, unb64u } from './crypto.js';
import { enforceAuthRateLimit, validatePupitreSection, atomicCreateUser, createSession, loadAccess, publicUser } from './auth.js';

const STATE_TTL_MS = 10 * 60 * 1000;
const EXCHANGE_TTL_MS = 2 * 60 * 1000;
const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const enc = new TextEncoder();
const dec = new TextDecoder();

let cachedCerts = { keys: [], fetchedAt: 0 };

const changedRows = (result) => Number(result?.meta?.changes ?? result?.changes ?? 0);

const redirectTo = (location) => new Response(null, {
  status: 302,
  headers: { Location: location, 'Cache-Control': 'no-store' },
});

const parseJwt = (token) => {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('malformed_jwt');
  const header = JSON.parse(dec.decode(unb64u(parts[0])));
  const payload = JSON.parse(dec.decode(unb64u(parts[1])));
  const signature = unb64u(parts[2]);
  return { header, payload, signature, signedInput: enc.encode(`${parts[0]}.${parts[1]}`) };
};

const fetchGoogleCerts = async (forceRefresh = false) => {
  if (!forceRefresh && cachedCerts.keys.length && Date.now() - cachedCerts.fetchedAt < 5 * 60 * 1000) {
    return cachedCerts.keys;
  }
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) throw new Error('google_certs_unavailable');
  const data = await res.json();
  cachedCerts = { keys: Array.isArray(data?.keys) ? data.keys : [], fetchedAt: Date.now() };
  return cachedCerts.keys;
};

export const verifyGoogleIdToken = async (env, idToken) => {
  const { header, payload, signature, signedInput } = parseJwt(idToken);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('unsupported_alg');
  let keys = await fetchGoogleCerts(false);
  let jwk = keys.find(k => k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) {
    keys = await fetchGoogleCerts(true);
    jwk = keys.find(k => k.kid === header.kid && k.kty === 'RSA');
  }
  if (!jwk) throw new Error('unknown_kid');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signedInput);
  if (!valid) throw new Error('invalid_signature');
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== env.GOOGLE_CLIENT_ID) throw new Error('invalid_audience');
  if (payload.iss !== 'https://accounts.google.com' && payload.iss !== 'accounts.google.com') throw new Error('invalid_issuer');
  if (!Number.isFinite(Number(payload.exp)) || Number(payload.exp) <= nowSec) throw new Error('token_expired');
  if (payload.email_verified !== true || typeof payload.sub !== 'string' || !payload.sub || typeof payload.email !== 'string' || !payload.email) {
    throw new Error('unverified_email');
  }
  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim().slice(0, 80) : payload.email.split('@')[0].slice(0, 80),
  };
};

export const handleGoogleStart = async (env, request, url) => {
  await enforceAuthRateLimit(env, request, 'google-start', 30, 15 * 60 * 1000);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new HttpError(503, 'google_unavailable', 'La connexion avec Google n’est pas encore configurée sur le serveur.');
  }
  const origin = resolveAllowedOrigin(env, url.searchParams.get('origin'));
  if (!origin) throw new HttpError(400, 'invalid_origin', 'Origine de redirection non autorisée.');
  const { pupitre, section } = await validatePupitreSection(env, url.searchParams.get('pupitre'), url.searchParams.get('section'));
  const state = randomToken();
  const codeVerifier = `${randomToken()}${randomToken()}`;
  const challengeBytes = await crypto.subtle.digest('SHA-256', enc.encode(codeVerifier));
  const codeChallenge = b64u(challengeBytes);
  const now = new Date();
  await env.DB.prepare("INSERT INTO oauth_states (state_hash, kind, payload, created_at, expires_at) VALUES (?, 'google_state', ?, ?, ?)")
    .bind(await sha256(state), JSON.stringify({ origin, pupitre, section, codeVerifier }), now.toISOString(), new Date(now.getTime() + STATE_TTL_MS).toISOString())
    .run();

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', `${url.origin}/api/auth/google/callback`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');
  return redirectTo(authUrl.toString());
};

export const handleGoogleCallback = async (env, request, url) => {
  const fallbackOrigin = resolveAllowedOrigin(env, '');
  const state = url.searchParams.get('state') || '';
  if (!state) {
    if (fallbackOrigin) return redirectTo(`${fallbackOrigin}/?auth_error=oauth_state_invalid`);
    throw new HttpError(400, 'oauth_state_invalid');
  }
  const stateHash = await sha256(state);
  const stateRow = await env.DB.prepare("SELECT payload, expires_at FROM oauth_states WHERE state_hash = ? AND kind = 'google_state'")
    .bind(stateHash).first();
  const del = await env.DB.prepare("DELETE FROM oauth_states WHERE state_hash = ? AND kind = 'google_state'").bind(stateHash).run();
  if (!stateRow || changedRows(del) === 0 || stateRow.expires_at <= nowIso()) {
    if (fallbackOrigin) return redirectTo(`${fallbackOrigin}/?auth_error=oauth_state_invalid`);
    throw new HttpError(400, 'oauth_state_invalid');
  }
  const { origin, pupitre, section, codeVerifier } = JSON.parse(stateRow.payload);
  const safeOrigin = resolveAllowedOrigin(env, origin);
  if (!safeOrigin) throw new HttpError(400, 'invalid_origin');

  if (url.searchParams.get('error')) return redirectTo(`${safeOrigin}/?auth_error=google_cancelled`);
  const code = url.searchParams.get('code');
  if (!code || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return redirectTo(`${safeOrigin}/?auth_error=google_failed`);
  }

  let claims;
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        code,
        code_verifier: codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: `${url.origin}/api/auth/google/callback`,
      }),
    });
    const tokenData = await tokenRes.json().catch(() => null);
    if (!tokenRes.ok || !tokenData?.id_token) throw new Error('token_exchange_failed');
    claims = await verifyGoogleIdToken(env, tokenData.id_token);
  } catch (err) {
    console.warn('google_oauth_error', err?.message || err);
    return redirectTo(`${safeOrigin}/?auth_error=google_failed`);
  }

  let user = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ?').bind(claims.sub).first();
  if (!user) {
    user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(claims.email).first();
    if (user) {
      if (user.status === 'rejected' || user.status === 'disabled') return redirectTo(`${safeOrigin}/?auth_error=account_disabled`);
      if (user.google_sub && user.google_sub !== claims.sub) return redirectTo(`${safeOrigin}/?auth_error=google_conflict`);
      await env.DB.prepare('UPDATE users SET google_sub = ?, updated_at = ? WHERE id = ? AND google_sub IS NULL')
        .bind(claims.sub, nowIso(), user.id).run();
    } else {
      user = await atomicCreateUser(env, {
        email: claims.email,
        displayName: claims.name,
        passwordHash: null,
        googleSub: claims.sub,
        pupitre,
        section,
        auditAction: 'register_google',
      });
    }
  }
  if (user.status === 'rejected' || user.status === 'disabled') return redirectTo(`${safeOrigin}/?auth_error=account_disabled`);

  const exchangeCode = randomToken();
  const now = new Date();
  await env.DB.prepare("INSERT INTO oauth_states (state_hash, kind, payload, created_at, expires_at) VALUES (?, 'google_exchange', ?, ?, ?)")
    .bind(await sha256(exchangeCode), JSON.stringify({ userId: user.id }), now.toISOString(), new Date(now.getTime() + EXCHANGE_TTL_MS).toISOString())
    .run();

  return redirectTo(`${safeOrigin}/#oauth_code=${encodeURIComponent(exchangeCode)}`);
};

export const handleGoogleExchange = async (env, request) => {
  await enforceAuthRateLimit(env, request, 'google-exchange', 30, 15 * 60 * 1000);
  const body = await readJson(request);
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!code || code.length > 200) throw new HttpError(400, 'invalid_oauth_code', 'Code de connexion Google invalide ou expiré.');
  const stateHash = await sha256(code);
  const row = await env.DB.prepare("SELECT payload, expires_at FROM oauth_states WHERE state_hash = ? AND kind = 'google_exchange'")
    .bind(stateHash).first();
  const del = await env.DB.prepare("DELETE FROM oauth_states WHERE state_hash = ? AND kind = 'google_exchange'").bind(stateHash).run();
  if (!row || changedRows(del) === 0 || row.expires_at <= nowIso()) {
    throw new HttpError(400, 'invalid_oauth_code', 'Code de connexion Google invalide ou expiré.');
  }
  const { userId } = JSON.parse(row.payload);
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
  if (!user) throw new HttpError(401, 'unauthenticated');
  if (user.status === 'rejected' || user.status === 'disabled') throw new HttpError(403, 'account_disabled');
  const session = await createSession(env, user.id, request);
  const access = user.status === 'active' ? await loadAccess(env, user) : { roles: [], permissions: [] };
  return json({ ...session, user: publicUser(user, access.roles, access.permissions) });
};
