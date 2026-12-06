// Point d'entrée du Worker MyChord : routage, CORS et gestion des erreurs.
import { HttpError, json, corsHeaders } from './http.js';
import { requireAuth, handleRegister, handleLogin, handleLogout, handleMe, handleAuthProviders, handleChangePassword, handleForgotPassword, handleResetPassword } from './auth.js';
import { handleGoogleStart, handleGoogleCallback, handleGoogleExchange } from './google.js';
import { handlePull, handlePush } from './sync.js';
import { handleUpload, handleDownload, handleIssueTickets } from './files.js';
import { collectRetiredFiles } from './file-lifecycle.js';
import { handleListUsers, handleApprove, handleReject, handleUpdateUser, handleAdminResetPassword, handleAudit, handleBootstrapSuperAdmin } from './admin.js';
import { handleGetAlertReads, handleSaveAlertReads } from './alerts.js';
import { getVapidPublicKey, savePushSubscription, removePushSubscription, sendBirthdayPush } from './push.js';

// « return await » : la promesse rejetée est prise en charge tout de suite (sinon le runtime la signale comme non gérée).
const authed = (fn, options) => async (env, request, url, params, executionCtx) => {
  const ctx = await requireAuth(env, request, options);
  return await fn(env, ctx, request, url, params, executionCtx);
};

// Un compte en attente de validation consulte l'application sans aucun droit : lecture seule.
// Il n'a pas de rôle, donc aucune permission ; les écritures (POST /api/sync, fichiers, admin) restent refusées.
const PENDING_READ = { allowPending: true };

const ROUTES = [
  ['GET', /^\/api\/health$/, async () => json({ ok: true })],
  ['GET', /^\/api\/alerts\/read$/, authed((env, ctx) => handleGetAlertReads(env, ctx), PENDING_READ)],
  ['GET', /^\/api\/push\/public-key$/, async (env) => await getVapidPublicKey(env)],
  ['POST', /^\/api\/push\/subscription$/, authed((env, ctx, request) => savePushSubscription(env, ctx, request), PENDING_READ)],
  ['DELETE', /^\/api\/push\/subscription$/, authed((env, ctx, request) => removePushSubscription(env, ctx, request), PENDING_READ)],
  ['POST', /^\/api\/alerts\/read$/, authed((env, ctx, request) => handleSaveAlertReads(env, ctx, request), PENDING_READ)],
  ['GET', /^\/api\/auth\/providers$/, (env) => handleAuthProviders(env)],
  ['POST', /^\/api\/auth\/register$/, (env, request) => handleRegister(env, request)],
  ['POST', /^\/api\/auth\/login$/, (env, request) => handleLogin(env, request)],
  ['POST', /^\/api\/auth\/logout$/, (env, request) => handleLogout(env, request)],
  ['GET', /^\/api\/auth\/me$/, (env, request) => handleMe(env, request)],
  ['POST', /^\/api\/auth\/change-password$/, (env, request) => handleChangePassword(env, request)],
  ['POST', /^\/api\/auth\/forgot-password$/, (env, request) => handleForgotPassword(env, request)],
  ['POST', /^\/api\/auth\/reset-password$/, (env, request) => handleResetPassword(env, request)],
  ['GET', /^\/api\/auth\/google\/start$/, (env, request, url) => handleGoogleStart(env, request, url)],
  ['GET', /^\/api\/auth\/google\/callback$/, (env, request, url) => handleGoogleCallback(env, request, url)],
  ['POST', /^\/api\/auth\/google\/exchange$/, (env, request) => handleGoogleExchange(env, request)],
  ['GET', /^\/api\/sync$/, authed((env, ctx, _request, url) => handlePull(env, ctx, url), PENDING_READ)],
  ['POST', /^\/api\/sync$/, authed((env, ctx, request, _url, _params, executionCtx) => handlePush(env, ctx, request, executionCtx))],
  ['POST', /^\/api\/files$/, authed((env, ctx, request, url) => handleUpload(env, ctx, request, url))],
  ['POST', /^\/api\/files\/tickets$/, authed((env, ctx, request) => handleIssueTickets(env, ctx, request), PENDING_READ)],
  ['GET', /^\/api\/files\/((?:score|audio|logo|photo)\/[A-Za-z0-9_.-]{1,80})$/, async (env, request, url, [key]) => {
    const ticket = url.searchParams.get('ticket');
    if (ticket) return handleDownload(env, null, request, key, ticket);
    const ctx = await requireAuth(env, request, PENDING_READ);
    return handleDownload(env, ctx, request, key);
  }],
  ['GET', /^\/api\/admin\/users$/, authed((env, ctx, _request, url) => handleListUsers(env, ctx, url))],
  ['POST', /^\/api\/admin\/users\/([A-Za-z0-9_-]{1,64})\/approve$/, authed((env, ctx, request, _url, [id]) => handleApprove(env, ctx, id, request))],
  ['POST', /^\/api\/admin\/users\/([A-Za-z0-9_-]{1,64})\/reject$/, authed((env, ctx, _request, _url, [id]) => handleReject(env, ctx, id))],
  ['PUT', /^\/api\/admin\/users\/([A-Za-z0-9_-]{1,64})$/, authed((env, ctx, request, _url, [id]) => handleUpdateUser(env, ctx, id, request))],
  ['POST', /^\/api\/admin\/users\/([A-Za-z0-9_-]{1,64})\/reset-password$/, authed((env, ctx, _request, _url, [id]) => handleAdminResetPassword(env, ctx, id))],
  ['GET', /^\/api\/admin\/audit$/, authed((env, ctx, _request, url) => handleAudit(env, ctx, url))],
  ['POST', /^\/api\/admin\/bootstrap-superadmin$/, authed((env, ctx, request) => handleBootstrapSuperAdmin(env, ctx, request))],
];

const route = async (env, request, executionCtx) => {
  const url = new URL(request.url);
  let pathMatched = false;
  for (const [method, pattern, handler] of ROUTES) {
    const match = url.pathname.match(pattern);
    if (!match) continue;
    pathMatched = true;
    if (method === request.method) return await handler(env, request, url, match.slice(1), executionCtx);
  }
  throw pathMatched ? new HttpError(405, 'method_not_allowed') : new HttpError(404, 'not_found');
};

export default {
  async scheduled(_controller, env, ctx) {
    // Nettoyage quotidien limité et prudent des seuls fichiers explicitement retirés.
    ctx.waitUntil(Promise.all([
      collectRetiredFiles(env, 50),
      sendBirthdayPush(env),
      env.DB.prepare('DELETE FROM file_access_tickets WHERE expires_at <= ?').bind(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()).run(),
      env.DB.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').bind(new Date().toISOString()).run(),
      env.DB.prepare('DELETE FROM auth_rate_limits WHERE expires_at <= ?').bind(new Date().toISOString()).run(),
      env.DB.prepare('DELETE FROM password_reset_tokens WHERE expires_at <= ?').bind(new Date().toISOString()).run(),
      env.DB.prepare('DELETE FROM oauth_states WHERE expires_at <= ?').bind(new Date().toISOString()).run(),
      env.DB.prepare('DELETE FROM alert_reads WHERE read_at <= ?').bind(new Date(Date.now() - 365 * 86400000).toISOString()).run(),
      env.DB.prepare('DELETE FROM push_events WHERE created_at <= ?').bind(new Date(Date.now() - 400 * 86400000).toISOString()).run(),
    ]));
  },
  async fetch(request, env, executionCtx) {
    const cors = corsHeaders(env, request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let response;
    try {
      response = await route(env, request, executionCtx);
    } catch (error) {
      if (error instanceof HttpError) {
        response = json({ error: error.code, message: error.message, ...(error.extra || {}) }, error.status,
          error.code === 'too_many_attempts' ? { 'Retry-After': String(error.extra?.retryAfter || 60) } : {});
      } else {
        // Pas de détail interne côté client ; la trace reste dans les journaux du Worker.
        console.error('unhandled', error?.stack || error);
        response = json({ error: 'internal_error' }, 500);
      }
    }
    for (const [k, v] of Object.entries(cors)) response.headers.set(k, v);
    return response;
  },
};
