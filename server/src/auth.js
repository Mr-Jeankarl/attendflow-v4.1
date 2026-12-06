// Inscription, connexion, session, réinitialisation et contexte d'autorisation.
import { HttpError, json, readJson, nowIso, str, resolveAllowedOrigin, EMAIL_PATTERN, ID_PATTERN } from './http.js';
import { hashPassword, verifyPassword, randomToken, randomResetCode, normalizeResetCode, sha256, uuid } from './crypto.js';

const SESSION_DAYS = 60;
const MIN_PASSWORD = 8;
const EMAIL_RESET_TTL_MS = 30 * 60 * 1000;

// Limitation distribuée via D1 : le Worker peut être exécuté sur plusieurs
// instances, donc un compteur mémoire local ne suffirait pas. L'adresse source
// est hachée avant stockage pour ne pas conserver d'IP en clair.
export const enforceAuthRateLimit = async (env, request, action, limit, windowMs) => {
  const source = request.headers.get('CF-Connecting-IP') || 'unknown-source';
  const keyHash = await sha256(`${action}|${source}`);
  const now = new Date();
  const startedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + windowMs).toISOString();
  const resetBefore = new Date(now.getTime() - windowMs).toISOString();
  const row = await env.DB.prepare(`INSERT INTO auth_rate_limits (key_hash, window_started_at, attempts, expires_at)
    VALUES (?, ?, 1, ?)
    ON CONFLICT(key_hash) DO UPDATE SET
      attempts = CASE WHEN auth_rate_limits.window_started_at <= ? THEN 1 ELSE auth_rate_limits.attempts + 1 END,
      window_started_at = CASE WHEN auth_rate_limits.window_started_at <= ? THEN excluded.window_started_at ELSE auth_rate_limits.window_started_at END,
      expires_at = excluded.expires_at
    RETURNING attempts, window_started_at`)
    .bind(keyHash, startedAt, expiresAt, resetBefore, resetBefore).first();
  if (Number(row?.attempts || 0) > limit) {
    const remaining = Math.max(1, Math.ceil((new Date(row.window_started_at).getTime() + windowMs - now.getTime()) / 1000));
    throw new HttpError(429, 'too_many_attempts', 'Trop de tentatives. Réessayez un peu plus tard.', { retryAfter: remaining });
  }
};

export const publicUser = (user, roles = [], permissions = []) => ({
  id: user.id,
  email: user.email,
  displayName: user.display_name,
  status: user.status,
  memberId: user.member_id,
  hasPassword: Boolean(user.password_hash),
  hasGoogle: Boolean(user.google_sub),
  // Lus par l'écran d'attente (« Pupitre demandé ») : choix faits par l'utilisateur lui-même.
  requestedPupitre: user.requested_pupitre || null,
  requestedSection: user.requested_section || null,
  roles,
  permissions,
});

export const createSession = async (env, userId, request) => {
  const token = randomToken();
  const created = new Date();
  const expires = new Date(created.getTime() + SESSION_DAYS * 86400000);
  await env.DB.prepare('INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256(token), userId, created.toISOString(), expires.toISOString(), (request.headers.get('User-Agent') || '').slice(0, 200))
    .run();
  return { token, expiresAt: expires.toISOString() };
};

export const validatePupitreSection = async (env, pupitreRaw, sectionRaw) => {
  const pupitre = str(pupitreRaw, 'pupitre', { max: 40, pattern: ID_PATTERN });
  const section = str(sectionRaw, 'section', { max: 40, pattern: ID_PATTERN });
  if (pupitre && !(await env.DB.prepare('SELECT id FROM pupitres WHERE id = ?').bind(pupitre).first())) {
    throw new HttpError(400, 'invalid_field', 'Pupitre inconnu', { field: 'pupitre' });
  }
  if (section && !(await env.DB.prepare('SELECT id FROM sections WHERE id = ?').bind(section).first())) {
    throw new HttpError(400, 'invalid_field', 'Section inconnue', { field: 'section' });
  }
  return { pupitre, section };
};

// Amorçage atomique : le premier compte inscrit devient responsable dans le même
// lot D1 uniquement s'il est le seul compte existant. Partagé entre inscription
// classique et inscription via Google.
export const atomicCreateUser = async (env, { email, displayName, passwordHash = null, googleSub = null, pupitre = null, section = null, auditAction = 'register' }) => {
  const id = uuid();
  const now = nowIso();
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO users (id, email, display_name, password_hash, google_sub, status, requested_pupitre, requested_section, created_at, updated_at)
                      VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`)
        .bind(id, email, displayName, passwordHash, googleSub, pupitre, section, now, now),
      env.DB.prepare(`UPDATE users SET status = 'active', updated_at = ?
                      WHERE id = ? AND (SELECT COUNT(*) FROM users) = 1`)
        .bind(now, id),
      env.DB.prepare(`INSERT INTO user_roles (user_id, role_id)
                      SELECT id, 'resp' FROM users WHERE id = ? AND status = 'active'`)
        .bind(id),
      env.DB.prepare(`INSERT INTO audit_events (at, user_id, action, entity, entity_id)
                      SELECT ?, id, CASE WHEN status = 'active' THEN 'bootstrap_owner' ELSE ? END, 'user', id
                      FROM users WHERE id = ?`)
        .bind(now, auditAction, id),
    ]);
  } catch (error) {
    const msg = String(error?.message || '');
    if (msg.includes('users.email')) throw new HttpError(409, 'email_taken', 'Un compte existe déjà avec cet email');
    if (msg.includes('users.google_sub') || msg.includes('users_google_sub_unique')) throw new HttpError(409, 'google_taken', 'Ce compte Google est déjà associé à un autre utilisateur.');
    throw error;
  }
  return env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
};

// Rôles et droits effectifs d'un utilisateur actif.
export const loadAccess = async (env, user) => {
  const { results: roles } = await env.DB.prepare(
    'SELECT ur.role_id, ur.section_id, ur.pupitre_id FROM user_roles ur WHERE ur.user_id = ?').bind(user.id).all();
  const roleIds = roles.map(r => r.role_id);
  let permissions = [];
  if (roleIds.includes('superadmin')) {
    // Super Administrateur : accès global même aux permissions ajoutées par de futures migrations.
    const { results } = await env.DB.prepare('SELECT DISTINCT permission FROM role_permissions').all();
    permissions = results.map(r => r.permission);
  } else if (roleIds.length) {
    const placeholders = roleIds.map(() => '?').join(',');
    const { results } = await env.DB.prepare(
      `SELECT DISTINCT permission FROM role_permissions WHERE role_id IN (${placeholders})`).bind(...roleIds).all();
    permissions = results.map(r => r.permission);
  }
  let member = null;
  if (user.member_id) {
    member = await env.DB.prepare('SELECT id, pupitre_id, section_id FROM members WHERE id = ? AND deleted_at IS NULL')
      .bind(user.member_id).first();
  }
  // Pupitre de référence pour les droits « :pupitre » : celui du rôle de chef, sinon celui de la fiche membre.
  const chefRole = roles.find(r => r.role_id === 'chef' && r.pupitre_id);
  const pupitre = chefRole?.pupitre_id || member?.pupitre_id || null;
  return { user, roles, permissions, member, pupitre };
};

// Renvoie le contexte de l'appelant, ou lève 401. Les jetons de session ne sont jamais acceptés dans les URL.
export const requireAuth = async (env, request, { allowPending = false } = {}) => {
  const header = request.headers.get('Authorization') || '';
  let token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new HttpError(401, 'unauthenticated');
  const row = await env.DB.prepare(
    `SELECT u.*, s.expires_at FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`)
    .bind(await sha256(token)).first();
  if (!row || row.expires_at < nowIso()) throw new HttpError(401, 'session_expired');
  if (row.status !== 'active' && !(allowPending && row.status === 'pending')) {
    throw new HttpError(403, row.status === 'pending' ? 'pending_approval' : 'account_disabled');
  }
  return loadAccess(env, row);
};

export const handleRegister = async (env, request) => {
  await enforceAuthRateLimit(env, request, 'register', 20, 60 * 60 * 1000);
  const body = await readJson(request);
  const email = str(body.email, 'email', { required: true, max: 160, pattern: EMAIL_PATTERN }).toLowerCase();
  const displayName = str(body.displayName, 'displayName', { required: true, max: 80 });
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < MIN_PASSWORD || password.length > 200) throw new HttpError(400, 'weak_password', `Mot de passe de ${MIN_PASSWORD} caractères minimum`);
  const { pupitre, section } = await validatePupitreSection(env, body.pupitre, body.section);

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) throw new HttpError(409, 'email_taken', 'Un compte existe déjà avec cet email');

  const user = await atomicCreateUser(env, {
    email,
    displayName,
    passwordHash: await hashPassword(password),
    pupitre,
    section,
    auditAction: 'register',
  });
  const session = await createSession(env, user.id, request);
  const access = user.status === 'active' ? await loadAccess(env, user) : { roles: [], permissions: [] };
  return json({ ...session, user: publicUser(user, access.roles, access.permissions) }, 201);
};

export const handleLogin = async (env, request) => {
  await enforceAuthRateLimit(env, request, 'login', 30, 15 * 60 * 1000);
  const body = await readJson(request);
  const email = str(body.email, 'email', { required: true, max: 160 }).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  // Même réponse et même coût que le compte existe ou non.
  const ok = await verifyPassword(password, user?.password_hash || 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=');
  if (!user || !ok) throw new HttpError(401, 'invalid_credentials', 'Email ou mot de passe incorrect');
  if (user.status === 'rejected' || user.status === 'disabled') throw new HttpError(403, 'account_disabled');
  const session = await createSession(env, user.id, request);
  const access = user.status === 'active' ? await loadAccess(env, user) : { roles: [], permissions: [] };
  return json({ ...session, user: publicUser(user, access.roles, access.permissions) });
};

export const handleLogout = async (env, request) => {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (token) {
    const tokenHash = await sha256(token);
    const session = await env.DB.prepare('SELECT user_id FROM auth_sessions WHERE token_hash = ?').bind(tokenHash).first();
    if (session) await env.DB.prepare('DELETE FROM file_access_tickets WHERE user_id = ?').bind(session.user_id).run();
    await env.DB.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').bind(tokenHash).run();
  }
  return json({ ok: true });
};

export const handleMe = async (env, request) => {
  const ctx = await requireAuth(env, request, { allowPending: true });
  return json({ user: publicUser(ctx.user, ctx.roles, ctx.permissions) });
};

export const handleAuthProviders = (env) => json({
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  emailReset: Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
});

export const handleChangePassword = async (env, request) => {
  const ctx = await requireAuth(env, request, { allowPending: true });
  const body = await readJson(request);
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (newPassword.length < MIN_PASSWORD || newPassword.length > 200) {
    throw new HttpError(400, 'weak_password', `Mot de passe de ${MIN_PASSWORD} caractères minimum`);
  }
  if (ctx.user.password_hash) {
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    if (!(await verifyPassword(currentPassword, ctx.user.password_hash))) {
      throw new HttpError(401, 'invalid_credentials', 'Mot de passe actuel incorrect.');
    }
  }
  const header = request.headers.get('Authorization') || '';
  const currentToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const currentTokenHash = currentToken ? await sha256(currentToken) : '';
  const now = nowIso();
  const newHash = await hashPassword(newPassword);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(newHash, now, ctx.user.id),
    env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ? AND token_hash <> ?').bind(ctx.user.id, currentTokenHash),
    env.DB.prepare("INSERT INTO audit_events (at, user_id, action, entity, entity_id) VALUES (?, ?, 'change_password', 'user', ?)").bind(now, ctx.user.id, ctx.user.id),
  ]);
  const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(ctx.user.id).first();
  return json({ ok: true, user: publicUser(updated, ctx.roles, ctx.permissions) });
};

const escapeHtml = (s) => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const handleForgotPassword = async (env, request) => {
  await enforceAuthRateLimit(env, request, 'forgot-password', 10, 60 * 60 * 1000);
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new HttpError(503, 'email_unavailable', 'L’envoi d’e-mails n’est pas encore configuré sur le serveur. Demandez un code de réinitialisation au responsable du chœur.');
  }
  const body = await readJson(request);
  const email = str(body.email, 'email', { required: true, max: 160, pattern: EMAIL_PATTERN }).toLowerCase();
  const user = await env.DB.prepare('SELECT id, email, display_name, status FROM users WHERE email = ?').bind(email).first();
  if (user && (user.status === 'active' || user.status === 'pending')) {
    const code = randomResetCode();
    const tokenHash = await sha256(normalizeResetCode(code));
    const now = new Date();
    const createdAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + EMAIL_RESET_TTL_MS).toISOString();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM password_reset_tokens WHERE user_id = ? AND kind = 'email' AND used_at IS NULL").bind(user.id),
      env.DB.prepare("INSERT INTO password_reset_tokens (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, 'email', ?, ?)")
        .bind(tokenHash, user.id, createdAt, expiresAt),
      env.DB.prepare("INSERT INTO audit_events (at, user_id, action, entity, entity_id) VALUES (?, ?, 'forgot_password_email', 'user', ?)").bind(createdAt, user.id, user.id),
    ]);
    const origin = resolveAllowedOrigin(env, request.headers.get('Origin'));
    const link = origin ? `${origin}/?reset=${encodeURIComponent(code)}&email=${encodeURIComponent(user.email)}` : '';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [user.email],
        subject: 'MyChord — Réinitialisation de votre mot de passe',
        text: `Bonjour ${user.display_name},\n\nVotre code de réinitialisation MyChord (valable 30 minutes) : ${code}\n${link ? `\nLien direct : ${link}\n` : ''}\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
        html: `<p>Bonjour ${escapeHtml(user.display_name)},</p><p>Votre code de réinitialisation MyChord (valable 30 minutes) :</p><p style="font-size:20px;font-weight:bold;letter-spacing:2px">${escapeHtml(code)}</p>${link ? `<p><a href="${escapeHtml(link)}">Réinitialiser mon mot de passe</a></p>` : ''}<p>Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>`,
      }),
    });
    if (!res.ok) {
      console.error('resend_failed', res.status);
      throw new HttpError(502, 'email_delivery_failed', 'Impossible d’envoyer l’e-mail de réinitialisation pour le moment.');
    }
  }
  return json({ ok: true });
};

export const handleResetPassword = async (env, request) => {
  await enforceAuthRateLimit(env, request, 'reset-password', 15, 15 * 60 * 1000);
  const body = await readJson(request);
  const email = str(body.email, 'email', { required: true, max: 160, pattern: EMAIL_PATTERN }).toLowerCase();
  const code = str(body.code, 'code', { required: true, max: 64 });
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (newPassword.length < MIN_PASSWORD || newPassword.length > 200) {
    throw new HttpError(400, 'weak_password', `Mot de passe de ${MIN_PASSWORD} caractères minimum`);
  }
  const normalized = normalizeResetCode(code);
  if (normalized.length < 12) throw new HttpError(400, 'invalid_reset_code', 'Code de réinitialisation invalide ou expiré.');
  const user = await env.DB.prepare('SELECT id, status FROM users WHERE email = ?').bind(email).first();
  if (!user || user.status === 'rejected' || user.status === 'disabled') {
    throw new HttpError(400, 'invalid_reset_code', 'Code de réinitialisation invalide ou expiré.');
  }
  const now = nowIso();
  const tokenHash = await sha256(normalized);
  const row = await env.DB.prepare('SELECT token_hash, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ? AND user_id = ?')
    .bind(tokenHash, user.id).first();
  if (!row || row.used_at || row.expires_at <= now) {
    throw new HttpError(400, 'invalid_reset_code', 'Code de réinitialisation invalide ou expiré.');
  }
  const newHash = await hashPassword(newPassword);
  const results = await env.DB.batch([
    env.DB.prepare('UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ? AND user_id = ? AND used_at IS NULL').bind(now, tokenHash, user.id),
    env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(newHash, now, user.id),
    env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(user.id),
    env.DB.prepare("INSERT INTO audit_events (at, user_id, action, entity, entity_id) VALUES (?, ?, 'password_reset', 'user', ?)").bind(now, user.id, user.id),
  ]);
  if (Number(results[0]?.meta?.changes ?? results[0]?.changes ?? 0) === 0) {
    throw new HttpError(400, 'invalid_reset_code', 'Code de réinitialisation invalide ou expiré.');
  }
  return json({ ok: true });
};
