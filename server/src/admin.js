// Gestion des comptes : validation des inscriptions et attribution des rôles.
import { HttpError, json, readJson, nowIso, str, ID_PATTERN } from './http.js';
import { requirePerm, requireFull } from './permissions.js';
import { sha256, constantTimeEqual, randomResetCode, normalizeResetCode } from './crypto.js';

const listUsers = async (env, status) => {
  const sql = `SELECT u.id, u.email, u.display_name, u.status, u.requested_pupitre, u.requested_section, u.member_id, u.created_at,
                      (SELECT json_group_array(json_object('role', ur.role_id, 'pupitre', ur.pupitre_id, 'section', ur.section_id))
                         FROM user_roles ur WHERE ur.user_id = u.id) AS roles
               FROM users u ${status ? 'WHERE u.status = ?' : ''} ORDER BY u.created_at`;
  const stmt = env.DB.prepare(sql);
  const { results } = await (status ? stmt.bind(status) : stmt).all();
  return results.map(r => ({
    id: r.id,
    email: r.email,
    displayName: r.display_name,
    status: r.status,
    requestedPupitre: r.requested_pupitre,
    requestedSection: r.requested_section,
    memberId: r.member_id,
    createdAt: r.created_at,
    roles: JSON.parse(r.roles || '[]'),
  }));
};

const maxRank = async (env, ctx) => {
  if (!ctx.roles.length) return 0;
  const ids = ctx.roles.map(r => r.role_id);
  const row = await env.DB.prepare(`SELECT MAX(rank) AS r FROM roles WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).first();
  return row?.r || 0;
};

// Valide une liste de rôles demandés : [{ role, pupitre?, section? }].
const parseRoles = async (env, ctx, input) => {
  if (!Array.isArray(input) || input.length > 5) throw new HttpError(400, 'invalid_field', 'roles doit être une liste (5 au plus)', { field: 'roles' });
  const { results: known } = await env.DB.prepare('SELECT id, rank FROM roles').all();
  const ranks = Object.fromEntries(known.map(r => [r.id, r.rank]));
  const [{ results: pupitreRows }, { results: sectionRows }] = await Promise.all([
    env.DB.prepare('SELECT id FROM pupitres').all(), env.DB.prepare('SELECT id FROM sections').all(),
  ]);
  const knownPupitres = new Set(pupitreRows.map(row => row.id));
  const knownSections = new Set(sectionRows.map(row => row.id));
  const mine = await maxRank(env, ctx);
  const seen = new Set();
  return input.map((item, i) => {
    const role = str(item?.role, `roles[${i}].role`, { required: true, pattern: ID_PATTERN });
    if (!(role in ranks)) throw new HttpError(400, 'unknown_role', `Rôle inconnu : ${role}`);
    if (role === 'superadmin') throw new HttpError(403, 'superadmin_reserved', 'Le rôle Super Administrateur ne peut être attribué que par la procédure de première installation.');
    if (seen.has(role)) throw new HttpError(400, 'duplicate_role', `Rôle en double : ${role}`);
    seen.add(role);
    // On ne donne pas un rôle plus élevé que le sien (le responsable peut tout donner).
    if (ranks[role] > mine) throw new HttpError(403, 'forbidden', `Impossible d'attribuer le rôle ${role}`);
    const pupitre = str(item.pupitre, `roles[${i}].pupitre`, { max: 40, pattern: ID_PATTERN });
    const section = str(item.section, `roles[${i}].section`, { max: 40, pattern: ID_PATTERN });
    if (role === 'chef' && !pupitre) throw new HttpError(400, 'invalid_field', 'Un chef de pupitre doit avoir un pupitre', { field: `roles[${i}].pupitre` });
    if (pupitre && !knownPupitres.has(pupitre)) throw new HttpError(400, 'invalid_field', `Pupitre inconnu : ${pupitre}`, { field: `roles[${i}].pupitre` });
    if (section && !knownSections.has(section)) throw new HttpError(400, 'invalid_field', `Section inconnue : ${section}`, { field: `roles[${i}].section` });
    return { role, pupitre, section };
  });
};

const roleStatements = (env, userId, roles, { onlyPending = false } = {}) => {
  const keep = roles.map(role => role.role);
  const guard = onlyPending ? " AND EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'pending')" : '';
  const remove = keep.length
    ? env.DB.prepare(`DELETE FROM user_roles WHERE user_id = ? AND role_id NOT IN (${keep.map(() => '?').join(',')})${guard}`)
      .bind(userId, ...keep, ...(onlyPending ? [userId] : []))
    : env.DB.prepare(`DELETE FROM user_roles WHERE user_id = ?${guard}`).bind(userId, ...(onlyPending ? [userId] : []));
  return [
    remove,
    ...roles.map(r => onlyPending
      ? env.DB.prepare(`INSERT INTO user_roles (user_id, role_id, section_id, pupitre_id)
          SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'pending')
          ON CONFLICT(user_id, role_id) DO UPDATE SET section_id = excluded.section_id, pupitre_id = excluded.pupitre_id`)
        .bind(userId, r.role, r.section, r.pupitre, userId)
      : env.DB.prepare(`INSERT INTO user_roles (user_id, role_id, section_id, pupitre_id)
          VALUES (?, ?, ?, ?) ON CONFLICT(user_id, role_id) DO UPDATE SET
          section_id = excluded.section_id, pupitre_id = excluded.pupitre_id`)
        .bind(userId, r.role, r.section, r.pupitre)),
  ];
};


const loadUser = async (env, userId) => {
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
  if (!user) throw new HttpError(404, 'user_not_found');
  return user;
};

const checkMember = async (env, memberId) => {
  if (!memberId) return null;
  const member = await env.DB.prepare('SELECT id FROM members WHERE id = ? AND deleted_at IS NULL').bind(memberId).first();
  if (!member) throw new HttpError(404, 'member_not_found');
  const taken = await env.DB.prepare('SELECT id FROM users WHERE member_id = ?').bind(memberId).first();
  return taken ? taken.id : null;
};

// Le dernier responsable actif ne peut pas perdre son rôle ni être désactivé.
const assertNotLastResp = async (env, userId) => {
  const { n } = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM user_roles ur JOIN users u ON u.id = ur.user_id
     WHERE ur.role_id = 'resp' AND u.status = 'active' AND u.id <> ?`).bind(userId).first();
  if (n === 0) throw new HttpError(409, 'last_owner', 'Il doit rester au moins un responsable actif');
};

const audit = (env, ctx, action, userId, detail) =>
  env.DB.prepare('INSERT INTO audit_events (at, user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(nowIso(), ctx.user.id, action, 'user', userId, detail ? JSON.stringify(detail) : null);

export const handleListUsers = async (env, ctx, url) => {
  requireFull(ctx, 'users.approve');
  const status = url.searchParams.get('status');
  if (status && !['pending', 'active', 'rejected', 'disabled'].includes(status)) throw new HttpError(400, 'invalid_field', 'status invalide');
  return json({ users: await listUsers(env, status) });
};

// POST /api/admin/users/:id/approve { memberId?, roles? } — rôle « membre » par défaut.
export const handleApprove = async (env, ctx, userId, request) => {
  requireFull(ctx, 'users.approve');
  const body = await readJson(request);
  const user = await loadUser(env, userId);
  if (user.status !== 'pending') throw new HttpError(409, 'not_pending', 'Ce compte n\'est pas en attente');
  const roles = body.roles === undefined ? [{ role: 'membre', pupitre: null, section: null }] : await parseRoles(env, ctx, body.roles);
  if (roles.some(r => r.role !== 'membre')) requireFull(ctx, 'roles.edit');
  const memberId = str(body.memberId, 'memberId', { max: 64, pattern: ID_PATTERN });
  const owner = await checkMember(env, memberId);
  if (owner && owner !== userId) throw new HttpError(409, 'member_linked', 'Cette fiche est déjà reliée à un autre compte');
  const now = nowIso();
  const roleUpdates = roleStatements(env, userId, roles, { onlyPending: true });
  const approvalUpdateIndex = roleUpdates.length;
  try {
    const results = await env.DB.batch([
      ...roleUpdates,
      env.DB.prepare("UPDATE users SET status = ?, member_id = ?, updated_at = ? WHERE id = ? AND status = 'pending'").bind('active', memberId, now, userId),
      env.DB.prepare(`INSERT INTO audit_events (at, user_id, action, entity, entity_id, detail)
        SELECT ?, ?, 'approve', 'user', ?, ? WHERE changes() > 0`)
        .bind(now, ctx.user.id, userId, JSON.stringify({ roles, memberId })),
    ]);
    if (Number(results[approvalUpdateIndex]?.meta?.changes ?? results[approvalUpdateIndex]?.changes ?? 0) === 0) {
      throw new HttpError(409, 'not_pending', 'Ce compte a déjà été traité');
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (String(error?.message || '').includes('users.member_id') || String(error?.message || '').includes('users_member_unique')) {
      throw new HttpError(409, 'member_linked', 'Cette fiche est déjà reliée à un autre compte');
    }
    throw error;
  }
  const approved = await env.DB.prepare('SELECT status FROM users WHERE id = ?').bind(userId).first();
  if (approved?.status !== 'active') throw new HttpError(409, 'not_pending', 'Ce compte a déjà été traité');
  return json({ ok: true });
};

export const handleReject = async (env, ctx, userId) => {
  requireFull(ctx, 'users.approve');
  const user = await loadUser(env, userId);
  if (user.status !== 'pending') throw new HttpError(409, 'not_pending', 'Ce compte n\'est pas en attente');
  const now = nowIso();
  const results = await env.DB.batch([
    env.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ? AND EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'pending')").bind(userId, userId),
    env.DB.prepare("UPDATE users SET status = ?, updated_at = ? WHERE id = ? AND status = 'pending'").bind('rejected', now, userId),
    env.DB.prepare(`INSERT INTO audit_events (at, user_id, action, entity, entity_id)
      SELECT ?, ?, 'reject', 'user', ? WHERE changes() > 0`).bind(now, ctx.user.id, userId),
  ]);
  if (Number(results[1]?.meta?.changes ?? results[1]?.changes ?? 0) === 0) throw new HttpError(409, 'not_pending', 'Ce compte a déjà été traité');
  return json({ ok: true });
};

// PUT /api/admin/users/:id { roles?, memberId?, status? ('active' | 'disabled') }
export const handleUpdateUser = async (env, ctx, userId, request) => {
  requireFull(ctx, 'roles.edit');
  const body = await readJson(request);
  const user = await loadUser(env, userId);
  const targetIsSuperAdmin = !!(await env.DB.prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role_id = 'superadmin'").bind(userId).first());
  if (targetIsSuperAdmin && userId !== ctx.user.id) throw new HttpError(403, 'superadmin_protected', 'Le compte Super Administrateur est protégé.');
  if (targetIsSuperAdmin && (body.roles !== undefined || body.status !== undefined)) throw new HttpError(403, 'superadmin_protected', 'Le rôle et l’activation du Super Administrateur ne peuvent pas être modifiés.');
  if (user.status === 'pending' || user.status === 'rejected') throw new HttpError(409, 'not_active', 'Validez d\'abord le compte');
  const statements = [];
  const detail = {};
  const now = nowIso();

  const currentRoles = (await env.DB.prepare('SELECT role_id FROM user_roles WHERE user_id = ?').bind(userId).all()).results.map(r => r.role_id);
  const losesResp = (nextRoles, nextStatus) => currentRoles.includes('resp')
    && (nextStatus === 'disabled' || (nextRoles && !nextRoles.some(r => r.role === 'resp')));

  const roles = body.roles === undefined ? null : await parseRoles(env, ctx, body.roles);
  const status = body.status === undefined ? null : str(body.status, 'status', { required: true, pattern: /^(active|disabled)$/ });
  if (losesResp(roles, status)) await assertNotLastResp(env, userId);

  if (roles) { statements.push(...roleStatements(env, userId, roles)); detail.roles = roles; }
  if (status) {
    statements.push(env.DB.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').bind(status, now, userId));
    if (status === 'disabled') {
      // Révoquer aussi les tickets média : une réactivation ultérieure du compte
      // ne doit pas ressusciter d'anciens liens de téléchargement.
      statements.push(env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(userId));
      statements.push(env.DB.prepare('DELETE FROM file_access_tickets WHERE user_id = ?').bind(userId));
      statements.push(env.DB.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').bind(userId));
    }
    detail.status = status;
  }
  if (body.memberId !== undefined) {
    const memberId = str(body.memberId, 'memberId', { max: 64, pattern: ID_PATTERN });
    const owner = await checkMember(env, memberId);
    if (owner && owner !== userId) throw new HttpError(409, 'member_linked', 'Cette fiche est déjà reliée à un autre compte');
    statements.push(env.DB.prepare('UPDATE users SET member_id = ?, updated_at = ? WHERE id = ?').bind(memberId, now, userId));
    detail.memberId = memberId;
  }
  if (!statements.length) throw new HttpError(400, 'nothing_to_update');
  statements.push(audit(env, ctx, 'update_user', userId, detail));
  try {
    await env.DB.batch(statements);
  } catch (error) {
    const message = String(error?.message || '');
    if (message.includes('last_active_responsible')) {
      throw new HttpError(409, 'last_owner', 'Il doit rester au moins un responsable actif');
    }
    if (message.includes('users.member_id') || message.includes('users_member_unique')) {
      throw new HttpError(409, 'member_linked', 'Cette fiche est déjà reliée à un autre compte');
    }
    throw error;
  }
  return json({ ok: true });
};

// Promotion unique du premier responsable vers le statut propriétaire.
// Le secret SUPER_ADMIN_BOOTSTRAP_SECRET est configuré hors du dépôt (Cloudflare secret).
export const handleBootstrapSuperAdmin = async (env, ctx, request) => {
  if (!ctx.roles.some(role => role.role_id === 'resp')) throw new HttpError(403, 'forbidden');
  const source = request.headers.get('CF-Connecting-IP') || 'unknown-source';
  const rateKey = await sha256(`superadmin-bootstrap|${source}`);
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const expires = new Date(nowDate.getTime() + 60 * 60 * 1000).toISOString();
  const resetBefore = new Date(nowDate.getTime() - 60 * 60 * 1000).toISOString();
  const attempt = await env.DB.prepare(`INSERT INTO auth_rate_limits (key_hash, window_started_at, attempts, expires_at)
    VALUES (?, ?, 1, ?) ON CONFLICT(key_hash) DO UPDATE SET
    attempts = CASE WHEN auth_rate_limits.window_started_at <= ? THEN 1 ELSE auth_rate_limits.attempts + 1 END,
    window_started_at = CASE WHEN auth_rate_limits.window_started_at <= ? THEN excluded.window_started_at ELSE auth_rate_limits.window_started_at END,
    expires_at = excluded.expires_at RETURNING attempts, window_started_at`)
    .bind(rateKey, now, expires, resetBefore, resetBefore).first();
  if (Number(attempt?.attempts || 0) > 5) throw new HttpError(429, 'too_many_attempts', 'Trop de tentatives pour la première installation.', { retryAfter: 3600 });
  const configured = env.SUPER_ADMIN_BOOTSTRAP_SECRET;
  if (typeof configured !== 'string' || configured.length < 32) {
    throw new HttpError(503, 'bootstrap_unavailable', 'La procédure de propriété n’est pas configurée sur le serveur.');
  }
  const body = await readJson(request);
  const supplied = typeof body.secret === 'string' ? body.secret : '';
  if (!supplied || !constantTimeEqual(await sha256(supplied), await sha256(configured))) {
    throw new HttpError(403, 'invalid_bootstrap_secret', 'Code de première installation invalide.');
  }
  const existing = await env.DB.prepare('SELECT user_id FROM system_owner WHERE id = 1').first();
  if (existing) {
    if (existing.user_id === ctx.user.id) return json({ ok: true, alreadyOwner: true });
    throw new HttpError(409, 'owner_already_claimed', 'Le propriétaire de cette installation est déjà désigné.');
  }
  const claimedAt = nowIso();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO system_owner (id, user_id, claimed_at) VALUES (1, ?, ?) ON CONFLICT(id) DO NOTHING').bind(ctx.user.id, claimedAt),
    env.DB.prepare(`INSERT INTO user_roles (user_id, role_id, section_id, pupitre_id)
      SELECT ?, 'superadmin', NULL, NULL WHERE EXISTS (SELECT 1 FROM system_owner WHERE id = 1 AND user_id = ?)
      ON CONFLICT(user_id, role_id) DO NOTHING`).bind(ctx.user.id, ctx.user.id),
    env.DB.prepare(`INSERT INTO audit_events (at, user_id, action, entity, entity_id, detail)
      SELECT ?, ?, 'claim_superadmin', 'user', ?, '{}' WHERE EXISTS (SELECT 1 FROM system_owner WHERE id = 1 AND user_id = ?)`)
      .bind(claimedAt, ctx.user.id, ctx.user.id, ctx.user.id),
  ]);
  const owner = await env.DB.prepare('SELECT user_id FROM system_owner WHERE id = 1').first();
  if (owner?.user_id !== ctx.user.id) throw new HttpError(409, 'owner_already_claimed', 'Un autre compte a déjà revendiqué la propriété.');
  const role = await env.DB.prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role_id = 'superadmin'").bind(ctx.user.id).first();
  if (!role) throw new HttpError(500, 'bootstrap_failed', 'La promotion du propriétaire a échoué.');
  return json({ ok: true, alreadyOwner: false });
};

const ADMIN_RESET_TTL_MS = 24 * 60 * 60 * 1000;

export const handleAdminResetPassword = async (env, ctx, userId) => {
  requireFull(ctx, 'roles.edit');
  const user = await loadUser(env, userId);
  const targetIsSuperAdmin = !!(await env.DB.prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role_id = 'superadmin'").bind(userId).first());
  if (targetIsSuperAdmin && userId !== ctx.user.id) {
    throw new HttpError(403, 'superadmin_protected', 'Le compte Super Administrateur est protégé.');
  }
  if (user.status === 'rejected' || user.status === 'disabled') {
    throw new HttpError(409, 'account_disabled', 'Ce compte est désactivé ou refusé.');
  }
  const code = randomResetCode();
  const tokenHash = await sha256(normalizeResetCode(code));
  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ADMIN_RESET_TTL_MS).toISOString();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM password_reset_tokens WHERE user_id = ? AND kind = 'admin' AND used_at IS NULL").bind(userId),
    env.DB.prepare("INSERT INTO password_reset_tokens (token_hash, user_id, kind, created_at, expires_at, created_by) VALUES (?, ?, 'admin', ?, ?, ?)")
      .bind(tokenHash, userId, createdAt, expiresAt, ctx.user.id),
    audit(env, ctx, 'reset_password_code', userId, { expiresAt }),
  ]);
  return json({ resetCode: code, expiresAt });
};

export const handleAudit = async (env, ctx, url) => {
  requireFull(ctx, 'audit.read');
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 100));
  const { results } = await env.DB.prepare('SELECT * FROM audit_events ORDER BY id DESC LIMIT ?').bind(limit).all();
  return json({ events: results.map(e => ({ ...e, detail: e.detail ? JSON.parse(e.detail) : null })) });
};
