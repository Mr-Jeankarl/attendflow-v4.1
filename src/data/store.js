// Données de MyChord, hors ligne d'abord.
//
// Tout passe par ce module : l'écran lit un instantané (organisation, membres, séances…) et appelle
// des fonctions qui modifient d'abord la copie locale, puis mettent l'opération dans une file d'envoi.
// La file part vers l'API Cloudflare dès qu'il y a du réseau ; un tirage différentiel (GET /api/sync)
// ramène ensuite l'état du serveur. Le cache vit dans IndexedDB : l'app s'ouvre et fonctionne sans réseau.
//
// En démonstration (« Compte démo »), les mêmes fonctions travaillent sur des données fictives, sans réseau,
// sans toucher au jeton ni au cache du vrai compte.
import { API_URL, isDemoMode, isServerConfigured, exitDemo } from './config';
import { kvGet, kvSet, kvDel } from './idb';
import { PUPITRE_NAMES, SECTION_NAMES, pupitreId, sectionId } from './maps';
import { DEMO_ORGANIZATION, DEMO_USER } from './demoData';

const TOKEN_KEY = 'mychord_token';
const CACHE_KEY = 'state-v1';
const PULL_EVERY = 60 * 1000;

const uid = () => (window.crypto?.randomUUID ? window.crypto.randomUUID().replace(/-/g, '') : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`);
const nowIso = () => new Date().toISOString();

const emptyDb = () => ({ cursor: 0, members: {}, sessions: {}, attendance: {}, songs: {}, information: {}, settings: {}, settingsVersions: {}, fileTickets: {}, fileTicketsExpiresAt: null, outbox: [] });

let db = emptyDb();
let token = isDemoMode ? null : localStorage.getItem(TOKEN_KEY);
let user = null; // { uid, email, displayName, status, roles, permissions, memberId }
let status = isDemoMode ? 'ready' : 'loading'; // loading | signedOut | ready
let online = typeof navigator === 'undefined' ? true : navigator.onLine;
let syncing = false;
let lastError = null;
let fullPullPending = false;
let demoPending = {}; // demandes d'inscription fictives (démo)
let demoAccounts = {}; // comptes validés fictifs (démo), pour l'écran « Rôles et accès »
let adminUsers = []; // comptes (pour le responsable) : en attente et rôles
const listeners = new Set();
let snapshot = null;

// ---------- Utilitaires ----------

export class ApiError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}

const MESSAGES = {
  invalid_credentials: 'Email ou mot de passe incorrect.',
  email_taken: 'Un compte existe déjà avec cet email.',
  weak_password: 'Mot de passe de 8 caractères au moins.',
  pending_approval: 'Votre inscription attend la validation du responsable.',
  account_disabled: 'Ce compte est désactivé.',
  forbidden: 'Vous n’avez pas le droit de faire cette action.',
  file_too_large: 'Fichier trop lourd.',
  unsupported_type: 'Type de fichier refusé.',
  files_unavailable: 'Le stockage des fichiers n’est pas encore activé sur le serveur.',
  email_unavailable: 'L’envoi d’e-mails n’est pas encore configuré sur le serveur. Demandez un code au responsable du chœur.',
  google_unavailable: 'La connexion avec Google n’est pas encore configurée sur le serveur.',
  invalid_reset_code: 'Code de réinitialisation invalide ou expiré.',
  invalid_oauth_code: 'La connexion Google a expiré. Réessayez.',
  google_cancelled: 'Connexion Google annulée.',
  google_failed: 'La connexion avec Google a échoué.',
  google_conflict: 'Ce compte Google est déjà associé à un autre utilisateur.',
  network: 'Pas de connexion au serveur.',
  server_not_configured: 'Cette version n’est pas encore reliée au serveur du chœur. En attendant, découvrez l’application avec le « Compte démo ».',
  pending_sync: 'Certaines modifications ne sont pas encore synchronisées. Reconnectez-vous pour les envoyer avant de vous déconnecter.',
};

const request = async (method, path, { body, raw, type } = {}) => {
  if (!isServerConfigured) throw new ApiError(0, 'server_not_configured', MESSAGES.server_not_configured);
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (raw) headers['Content-Type'] = type || 'application/octet-stream';
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: raw || (body === undefined ? undefined : JSON.stringify(body)) });
  } catch {
    throw new ApiError(0, 'network', MESSAGES.network);
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    const code = data?.error || `http_${res.status}`;
    throw new ApiError(res.status, code, MESSAGES[code] || data?.message || `Erreur ${res.status}`);
  }
  return data;
};

export const fileUrl = (key) => {
  if (!key) return '';
  if (/^(blob:|data:|https?:|\.|\/)/.test(key)) return key; // démo : adresse déjà prête
  const ticket = db.fileTickets?.[key];
  if (!ticket || !db.fileTicketsExpiresAt || Date.parse(db.fileTicketsExpiresAt) <= Date.now()) return '';
  return `${API_URL}/api/files/${key}?ticket=${encodeURIComponent(ticket)}`;
};

const referencedFileKeys = () => {
  const keys = new Set();
  Object.values(db.members).forEach(row => { if (row.photo_key) keys.add(row.photo_key); });
  Object.values(db.songs).forEach(row => {
    if (row.pdf_key) keys.add(row.pdf_key);
    if (row.audio_key) keys.add(row.audio_key);
    (row.tracks || []).forEach(track => { if (track.audio_key) keys.add(track.audio_key); });
  });
  Object.values(db.information).forEach(row => { if (row.file_key) keys.add(row.file_key); });
  if (db.settings.choir_logo) keys.add(db.settings.choir_logo);
  return [...keys];
};

const refreshFileTickets = async (keys = referencedFileKeys()) => {
  if (isDemoMode || !token) return;
  const unique = [...new Set(keys)].filter(Boolean);
  if (!unique.length) { db.fileTickets = {}; db.fileTicketsExpiresAt = null; return; }
  const refreshed = {};
  let expiresAt = null;
  const known = db.fileTickets || {};
  // D1 reçoit des lots raisonnables même si le répertoire contient beaucoup de médias.
  for (let i = 0; i < unique.length; i += 80) {
    const batchKeys = unique.slice(i, i + 80);
    const reusable = Object.fromEntries(batchKeys.filter(key => known[key]).map(key => [key, known[key]]));
    const result = await request('POST', '/api/files/tickets', { body: { keys: batchKeys, tickets: reusable } });
    Object.assign(refreshed, result.tickets || {});
    expiresAt = result.expiresAt || expiresAt;
  }
  db.fileTickets = refreshed;
  db.fileTicketsExpiresAt = expiresAt;
};
// Adresse de fichier -> clé R2 (le formulaire de chant manipule des adresses).
export const keyFromUrl = (url) => {
  if (!url) return null;
  const m = String(url).match(/\/api\/files\/((?:score|audio|logo|photo)\/[A-Za-z0-9_.-]+)/);
  if (m) return m[1];
  return isDemoMode ? url : null;
};

const can = (perm) => isDemoMode || !!user?.roles?.some(role => (role.role_id || role.role) === 'superadmin') || !!user?.permissions?.includes(perm);

// ---------- Conversion lignes serveur -> objets de l'écran ----------

const toMember = (m) => ({
  id: m.id, name: m.name, pupitre: PUPITRE_NAMES[m.pupitre_id] || m.pupitre_id || '', section: SECTION_NAMES[m.section_id] || '',
  roleLabel: m.role_label || '', phone: m.phone || '', email: m.email || '', birthday: m.birthday || '', address: m.address || '',
  joinedAt: m.joined_at || '', active: m.active !== 0, notes: m.notes || '', photo: m.photo_key ? fileUrl(m.photo_key) : '',
  createdAt: m.joined_at || m.updated_at,
});

const toSession = (s) => {
  const attendances = {}; const punctuality = {}; const comments = {};
  Object.values(db.attendance).forEach(a => {
    if (a.session_id !== s.id || !a.status) return;
    attendances[a.member_id] = a.status;
    if (a.punctuality) punctuality[a.member_id] = a.punctuality;
    if (a.comment) comments[a.member_id] = a.comment;
  });
  return {
    id: s.id, activityName: s.activity, date: s.date, startTime: s.start_time, endTime: s.end_time || '', location: s.location,
    observation: s.observation || '', section: SECTION_NAMES[s.section_id] || '', createdBy: s.created_by, createdAt: s.created_at,
    attendances, punctuality, comments,
  };
};

const toSong = (s) => {
  const pupitresAudio = {};
  (s.tracks || []).forEach(t => { pupitresAudio[t.voice] = fileUrl(t.audio_key); });
  return {
    id: s.id, title: s.title, category: s.category || '', composer: s.composer || '',
    pdfUrl: fileUrl(s.pdf_key), scoreType: s.pdf_key ? (s.score_type || 'pdf') : undefined, audioUrl: fileUrl(s.audio_key), pupitresAudio,
  };
};

const toInfo = (i) => ({ id: i.id, category: i.category, title: i.title, body: i.body || '', date: i.published_at, fileUrl: fileUrl(i.file_key) });

const ROLE_ADMIN = ['superadmin', 'resp', 'bureau', 'maitre', 'chef'];
const buildSnapshot = () => {
  const members = Object.values(db.members).map(toMember);
  const sessions = Object.values(db.sessions).map(toSession);
  const repertoire = Object.fromEntries(Object.values(db.songs).map(s => [s.id, toSong(s)]));
  const information = Object.fromEntries(Object.values(db.information).map(i => [i.id, toInfo(i)]));
  const pendingMembers = isDemoMode
    ? Object.fromEntries(Object.entries(demoPending).map(([k, p]) => [k, { uid: k, name: p.name, email: p.email, pupitre: p.pupitre, section: p.section, requestedAt: p.requestedAt }]))
    : Object.fromEntries(adminUsers.filter(u => u.status === 'pending').map(u => [u.id, {
    uid: u.id, name: u.displayName, email: u.email, pupitre: PUPITRE_NAMES[u.requestedPupitre] || '', section: SECTION_NAMES[u.requestedSection] || '', requestedAt: u.createdAt,
  }]));
  const admins = isDemoMode ? { [DEMO_USER.uid]: { role: 'owner', name: DEMO_USER.displayName, email: DEMO_USER.email } } : Object.fromEntries(adminUsers.filter(u => u.status === 'active' && u.roles.some(r => ROLE_ADMIN.includes(r.role))).map(u => [u.id, {
    role: u.roles.some(r => r.role === 'superadmin') ? 'superadmin' : u.roles.some(r => r.role === 'resp') ? 'owner' : 'admin', name: u.displayName, email: u.email, addedAt: u.createdAt,
  }]));
  // Comptes validés (ou désactivés) et leurs rôles, pour l'écran « Rôles et accès ».
  const accountRows = isDemoMode ? Object.values(demoAccounts) : adminUsers.filter(u => u.status === 'active' || u.status === 'disabled');
  const accounts = accountRows.map(u => ({
    id: u.id, name: u.displayName || u.name || '', email: u.email || '', status: u.status || 'active', memberId: u.memberId || null,
    roles: (u.roles || []).map(r => ({ role: r.role, pupitre: r.pupitre || null, section: r.section || null })),
  })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const roles = (user?.roles || []).map(r => r.role_id || r.role);
  snapshot = {
    status, online, syncing, lastError,
    pendingOps: db.outbox.length,
    user,
    awaitingApproval: !isDemoMode && user?.status === 'pending',
    isOwner: isDemoMode || roles.includes('resp') || roles.includes('superadmin'),
    isAdmin: isDemoMode || ['members.edit', 'repertoire.edit', 'information.publish', 'settings.edit', 'users.approve', 'roles.edit'].some(can),
    can,
    members,
    sessions,
    organization: {
      info: { name: db.settings.choir_name || 'Grand Chœur Polyphonique', logo: db.settings.choir_logo ? fileUrl(db.settings.choir_logo) : null },
      admins, members: Object.fromEntries(members.map(m => [m.id, m])), sessions: Object.fromEntries(sessions.map(s => [s.id, s])),
      repertoire, information, pendingMembers, accounts,
    },
  };
  return snapshot;
};

const emit = () => { buildSnapshot(); listeners.forEach(fn => fn(snapshot)); };
// Les écritures du cache sont immédiates et sérialisées : une fermeture brutale
// ne doit pas perdre une opération qui vient d'entrer dans l'outbox, et deux
// sauvegardes rapprochées ne doivent pas se terminer dans le mauvais ordre.
let persistChain = Promise.resolve();
const persist = () => {
  if (isDemoMode) return Promise.resolve();
  let payload;
  try { payload = JSON.parse(JSON.stringify({ db, user })); }
  catch { payload = { db, user }; }
  persistChain = persistChain.catch(() => {}).then(() => kvSet(CACHE_KEY, payload));
  return persistChain;
};
const changed = () => {
  void persist().catch(() => {
    lastError = 'La sauvegarde locale a échoué. Ne fermez pas l’application avant d’avoir rétabli le stockage de cet appareil.';
    emit();
  });
  emit();
};

export const subscribe = (fn) => { listeners.add(fn); fn(snapshot || buildSnapshot()); return () => listeners.delete(fn); };
export const getSnapshot = () => snapshot || buildSnapshot();

// ---------- Opérations locales (appliquées tout de suite, envoyées ensuite) ----------

const applyLocal = (op) => {
  const d = op.data;
  const stamp = { updated_at: nowIso() };
  switch (op.type) {
    case 'member.upsert': db.members[d.id] = { ...(db.members[d.id] || {}), id: d.id, name: d.name, pupitre_id: d.pupitreId, section_id: d.sectionId, role_label: d.roleLabel,
      phone: d.phone, email: d.email, birthday: d.birthday, address: d.address, joined_at: d.joinedAt, active: d.active === false ? 0 : 1, notes: d.notes, photo_key: keyFromUrl(d.photo) || null, ...stamp }; break;
    case 'member.delete': delete db.members[d.id]; break;
    case 'session.upsert': db.sessions[d.id] = { ...(db.sessions[d.id] || { created_at: nowIso(), created_by: user?.uid }), id: d.id, activity: d.activity, date: d.date,
      start_time: d.startTime, end_time: d.endTime, location: d.location, section_id: d.sectionId, observation: d.observation, ...stamp }; break;
    case 'session.delete': delete db.sessions[d.id]; break;
    case 'attendance.set': {
      const k = `${d.sessionId}:${d.memberId}`;
      // Conserver la ligne même lorsque le pointage est effacé : sa version serveur
      // reste nécessaire pour autoriser le prochain pointage (compare-and-swap).
      db.attendance[k] = { ...(db.attendance[k] || {}), session_id: d.sessionId, member_id: d.memberId, status: d.status, punctuality: d.status === 'present' ? (d.punctuality || 'on_time') : null,
        comment: d.status && d.status !== 'present' ? (d.comment || null) : null, client_updated_at: d.clientUpdatedAt };
      break;
    }
    case 'song.upsert': db.songs[d.id] = { ...(db.songs[d.id] || {}), id: d.id, title: d.title, category: d.category, composer: d.composer, pdf_key: d.pdfKey, score_type: d.scoreType,
      audio_key: d.audioKey, tracks: (d.tracks || []).map(t => ({ song_id: d.id, voice: t.voice, audio_key: t.audioKey })), ...stamp }; break;
    case 'song.delete': delete db.songs[d.id]; break;
    case 'information.upsert': db.information[d.id] = { ...(db.information[d.id] || {}), id: d.id, category: d.category, title: d.title, body: d.body, file_key: d.fileKey || keyFromUrl(d.fileUrl) || null, published_at: d.publishedAt || nowIso(), ...stamp }; break;
    case 'information.delete': delete db.information[d.id]; break;
    case 'settings.set': db.settings[d.key] = d.value; break;
    default: break;
  }
};

const operationKey = (type, data) => {
  if (type.startsWith('member.')) return `member:${data.id}`;
  if (type.startsWith('session.')) return `session:${data.id}`;
  if (type.startsWith('song.')) return `song:${data.id}`;
  if (type.startsWith('information.')) return `information:${data.id}`;
  if (type === 'attendance.set') return `attendance:${data.sessionId}:${data.memberId}`;
  if (type === 'settings.set') return `settings:${data.key}`;
  return null;
};

const queue = (type, data, baseVersion) => {
  const key = operationKey(type, data);
  // Regroupe les changements successifs non encore envoyés sur ce même appareil.
  // On conserve le premier baseVersion : la dernière saisie représente l'état local final.
  const pendingIndex = !isDemoMode && key
    ? db.outbox.findIndex(item => !item.sent && operationKey(item.type, item.data) === key)
    : -1;
  const previous = pendingIndex >= 0 ? db.outbox[pendingIndex] : null;
  const op = {
    opId: previous?.opId || uid(), type, data,
    ...(Number.isInteger(previous?.baseVersion) ? { baseVersion: previous.baseVersion }
      : Number.isInteger(baseVersion) ? { baseVersion } : {}),
  };
  applyLocal(op);
  if (!isDemoMode) {
    if (pendingIndex >= 0) db.outbox[pendingIndex] = op;
    else db.outbox.push(op);
  }
  changed();
  if (!isDemoMode) scheduleFlush();
  return op;
};

// ---------- Synchronisation ----------

const mergePull = (target, data) => {
  const put = (table, rows, key = r => r.id) => rows.forEach(r => {
    if (r.deleted_at) delete target[table][key(r)]; else target[table][key(r)] = r;
  });
  put('members', data.members || []);
  put('sessions', data.sessions || []);
  put('songs', data.songs || []);
  put('information', data.information || []);
  (data.attendance || []).forEach(a => {
    const k = `${a.session_id}:${a.member_id}`;
    // Un statut NULL signifie « aucun pointage », mais la ligne/version doit
    // rester en cache pour que le prochain changement fournisse baseVersion.
    target.attendance[k] = a;
  });
  if (data.settings) target.settings = { ...target.settings, ...data.settings };
  if (data.settingsVersions) target.settingsVersions = { ...target.settingsVersions, ...data.settingsVersions };
  target.cursor = data.cursor;
};

let flushTimer;
const scheduleFlush = () => { clearTimeout(flushTimer); flushTimer = setTimeout(() => { sync().catch(() => {}); }, 400); };

const refreshUsers = async () => {
  if (!can('users.approve') && !can('roles.edit')) { adminUsers = []; return; }
  try { adminUsers = (await request('GET', '/api/admin/users')).users || []; } catch { /* garde la liste connue */ }
};

let running = null;
export const sync = async ({ full = false } = {}) => {
  if (isDemoMode || !token || status !== 'ready') return;
  if (running) return running;
  full = full || fullPullPending;
  let validatedNow = false;
  running = (async () => {
    syncing = true; emit();
    try {
      // 1. Envoi ordonné de la file. Une modification arrivée pendant un envoi
      // reste derrière l'opération en cours et sera recalée sur sa version serveur.
      // Un compte en attente consulte sans écrire : rien n'est envoyé avant sa validation.
      while (db.outbox.length && user?.status !== 'pending') {
        // Ne pas envoyer deux versions successives du même enregistrement dans
        // un seul paquet : la seconde doit attendre la version renvoyée par la première.
        const batch = [];
        const batchKeys = new Set();
        for (const op of db.outbox) {
          const key = operationKey(op.type, op.data) || `op:${op.opId}`;
          if (batchKeys.has(key)) continue;
          batchKeys.add(key); batch.push(op);
          if (batch.length >= 200) break;
        }
        batch.forEach(op => { op.sent = true; });
        // La file et les marqueurs d'envoi doivent être durablement enregistrés
        // avant tout appel réseau : après redémarrage, on réutilise les mêmes opId.
        await persist();
        const batchIds = new Set(batch.map(op => op.opId));
        const res = await request('POST', '/api/sync', { body: { ops: batch } });
        const results = Array.isArray(res.results) ? res.results : [];
        const resultById = new Map(results.filter(r => r && typeof r.opId === 'string').map(r => [r.opId, r]));
        const unresolved = batch.filter(op => {
          const result = resultById.get(op.opId);
          return !result || !['applied', 'conflict', 'stale', 'error'].includes(result.status);
        });
        if (unresolved.length) {
          lastError = 'Le serveur n’a pas confirmé toutes les modifications. Elles seront retentées automatiquement.';
          throw Object.assign(new Error(lastError), { code: 'sync_incomplete' });
        }

        const rejectedKeys = new Set();
        for (const op of batch) {
          const result = resultById.get(op.opId);
          const key = operationKey(op.type, op.data);
          if (result.status === 'applied' && Number.isInteger(result.version) && key) {
            if (op.type === 'settings.set') db.settingsVersions[op.data.key] = result.version;
            else if (op.type === 'member.upsert' && db.members[op.data.id]) db.members[op.data.id].version = result.version;
            else if (op.type === 'session.upsert' && db.sessions[op.data.id]) db.sessions[op.data.id].version = result.version;
            else if (op.type === 'song.upsert' && db.songs[op.data.id]) db.songs[op.data.id].version = result.version;
            else if (op.type === 'information.upsert' && db.information[op.data.id]) db.information[op.data.id].version = result.version;
            else if (op.type === 'attendance.set') {
              const attendanceKey = `${op.data.sessionId}:${op.data.memberId}`;
              if (db.attendance[attendanceKey]) db.attendance[attendanceKey].version = result.version;
            }
            // Le cache reste exploitable même si le pull qui suit échoue : une
            // nouvelle modification partira de la version serveur confirmée.
            // Si l'utilisateur a modifié à nouveau le même élément pendant l'envoi,
            // sa modification suivante partira sur la version tout juste confirmée.
            const successor = db.outbox.find(item => !batchIds.has(item.opId) && operationKey(item.type, item.data) === key);
            if (successor) successor.baseVersion = result.version;
          } else if (['conflict', 'stale', 'error'].includes(result.status) && key) {
            // La première écriture serveur gagne : ne pas laisser une saisie locale
            // plus récente contourner le refus en étant envoyée juste après.
            rejectedKeys.add(key);
          }
        }
        db.outbox = db.outbox.filter(op => !batchIds.has(op.opId) && !rejectedKeys.has(operationKey(op.type, op.data)));

        const errors = results.filter(r => batchIds.has(r.opId) && r.status === 'error');
        const rejected = results.filter(r => batchIds.has(r.opId) && (r.status === 'conflict' || r.status === 'stale'));
        if (errors.length) {
          fullPullPending = true;
          lastError = errors[0].message || MESSAGES[errors[0].code] || 'Une modification a été refusée par le serveur.';
          full = true;
        }
        if (rejected.length) {
          fullPullPending = true;
          lastError = 'Une modification a déjà été enregistrée par un autre utilisateur. La version à jour a été récupérée.';
          full = true;
        }
        // Persister la confirmation et le retrait de l'outbox avant le pull :
        // après fermeture brutale, le client ne doit ni perdre le curseur logique
        // de l'opération ni renvoyer une modification déjà confirmée.
        await persist();
      }

      // 2. Tirage dans une copie temporaire : un échec réseau ne doit jamais
      // effacer le cache local avant que le serveur ait livré toutes les pages.
      const pending = db.outbox;
      const staged = full
        ? { ...emptyDb(), outbox: pending }
        : { ...db, members: { ...db.members }, sessions: { ...db.sessions }, attendance: { ...db.attendance }, songs: { ...db.songs }, information: { ...db.information }, settings: { ...db.settings }, settingsVersions: { ...db.settingsVersions }, outbox: pending };
      let more = true;
      while (more) {
        const data = await request('GET', `/api/sync?since=${staged.cursor}`);
        mergePull(staged, data);
        more = !!data.more;
      }
      db = staged;
      fullPullPending = false;
      db.outbox.forEach(applyLocal);
      // Les balises média ne peuvent pas envoyer Authorization : on leur fournit
      // des tickets limités à chaque fichier et renouvelés à chaque pull.
      try { await refreshFileTickets(); } catch { db.fileTickets = {}; db.fileTicketsExpiresAt = null; }
      await refreshUsers();
      online = true;
      // Compte en attente : vérifier à chaque tirage s'il vient d'être validé, pour recevoir aussitôt son rôle.
      if (user?.status === 'pending') {
        const me = await request('GET', '/api/auth/me');
        if (me.user?.status !== 'pending') { setUser(me.user); fullPullPending = true; validatedNow = true; }
      }
    } catch (error) {
      if (error.code === 'network') online = false;
      else if (error.status === 401) { await clearSession(); }
      else if (error.code === 'pending_approval') { if (user) user.status = 'pending'; }
      else if (error.code === 'account_disabled') { await clearSession(); }
      else lastError = error.message;
    } finally {
      syncing = false; running = null;
      await persist();
      emit();
      // Compte validé pendant ce tirage : relire tout avec ses nouveaux droits (présences, coordonnées).
      if (validatedNow && status === 'ready') sync({ full: true }).catch(() => {});
    }
  })();
  return running;
};

export const clearError = () => { lastError = null; emit(); };

// ---------- Compte ----------

const setUser = (u) => {
  user = u ? {
    uid: u.id, email: u.email, displayName: u.displayName, status: u.status,
    roles: u.roles || [], permissions: u.permissions || [], memberId: u.memberId || null,
    hasPassword: u.hasPassword !== false, hasGoogle: !!u.hasGoogle,
    pupitre: PUPITRE_NAMES[u.requestedPupitre] || '', section: SECTION_NAMES[u.requestedSection] || '',
  } : null;
  // Un compte en attente entre dans l'application en lecture seule (aucun rôle, donc aucun droit).
  status = !user ? 'signedOut' : ['active', 'pending'].includes(user.status) ? 'ready' : 'signedOut';
};

const clearSession = async () => {
  try { await disablePushNotifications(); } catch { /* désabonnement local best-effort */ }
  localStorage.removeItem('mc_notif');
  token = null; localStorage.removeItem(TOKEN_KEY);
  db = emptyDb(); user = null; adminUsers = []; status = 'signedOut';
  await persistChain.catch(() => {});
  await kvDel(CACHE_KEY);
};

const readOAuthHash = () => {
  if (typeof window === 'undefined') return '';
  const hash = window.location.hash || '';
  if (!hash.includes('oauth_code=')) return '';
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const code = params.get('oauth_code') || '';
  if (code) {
    params.delete('oauth_code');
    const nextHash = params.toString();
    const clean = `${window.location.pathname}${window.location.search}${nextHash ? `#${nextHash}` : ''}`;
    window.history.replaceState(null, '', clean);
  }
  return code;
};

let started = false;
export const start = async () => {
  if (started) return; started = true;
  if (isDemoMode) { seedDemo(); emit(); return; }
  window.addEventListener('online', () => { online = true; emit(); sync(); });
  window.addEventListener('offline', () => { online = false; emit(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
  setInterval(() => { if (document.visibilityState === 'visible') sync(); }, PULL_EVERY);

  const oauthCode = readOAuthHash();
  if (oauthCode && isServerConfigured) {
    try {
      const res = await request('POST', '/api/auth/google/exchange', { body: { code: oauthCode } });
      token = res.token; localStorage.setItem(TOKEN_KEY, token);
      db = emptyDb(); setUser(res.user); online = true;
      changed();
      if (status === 'ready') await sync({ full: true });
      return;
    } catch (error) {
      lastError = error.message || MESSAGES.invalid_oauth_code;
      status = 'signedOut'; emit();
      return;
    }
  }

  if (!token || !isServerConfigured) { status = 'signedOut'; emit(); return; }
  const cached = await kvGet(CACHE_KEY);
  if (cached?.db) { db = { ...emptyDb(), ...cached.db }; user = cached.user || null; status = ['active', 'pending'].includes(user?.status) ? 'ready' : 'loading'; emit(); }
  try {
    const me = await request('GET', '/api/auth/me');
    setUser(me.user); online = true;
  } catch (error) {
    if (error.status === 401) await clearSession();
    else if (!user) status = 'signedOut'; // jamais connecté sur cet appareil et pas de réseau
    online = error.code !== 'network';
  }
  changed();
  sync();
};

export const login = async (email, password) => {
  if (isDemoMode) return user;
  const res = await request('POST', '/api/auth/login', { body: { email, password } });
  token = res.token; localStorage.setItem(TOKEN_KEY, token);
  db = emptyDb(); setUser(res.user); changed();
  await sync({ full: true });
  return user;
};

export const register = async ({ email, password, name, pupitre, section }) => {
  if (isDemoMode) return user;
  const res = await request('POST', '/api/auth/register', { body: { email, password, displayName: name, pupitre: pupitreId(pupitre), section: sectionId(section) } });
  token = res.token; localStorage.setItem(TOKEN_KEY, token);
  db = emptyDb(); setUser(res.user); changed();
  if (status === 'ready') await sync({ full: true });
  return user;
};

export const refreshMe = async () => {
  if (isDemoMode || !token) return user;
  const me = await request('GET', '/api/auth/me');
  setUser(me.user); changed();
  if (status === 'ready') await sync({ full: true });
  return user;
};

export const getAuthProviders = async () => {
  if (isDemoMode || !isServerConfigured) return { google: false, emailReset: false };
  try { return await request('GET', '/api/auth/providers'); }
  catch { return { google: false, emailReset: false }; }
};

export const startGoogleAuth = async ({ pupitre, section } = {}) => {
  if (isDemoMode) throw new ApiError(400, 'not_available_in_demo', 'Disponible uniquement avec un serveur configuré.');
  if (!isServerConfigured) throw new ApiError(0, 'server_not_configured', MESSAGES.server_not_configured);
  const providers = await request('GET', '/api/auth/providers');
  if (!providers?.google) throw new ApiError(503, 'google_unavailable', MESSAGES.google_unavailable);
  const params = new URLSearchParams({ origin: window.location.origin });
  if (pupitreId(pupitre)) params.set('pupitre', pupitreId(pupitre));
  if (sectionId(section)) params.set('section', sectionId(section));
  window.location.assign(`${API_URL}/api/auth/google/start?${params.toString()}`);
};

export const forgotPassword = async (email) => {
  if (isDemoMode) throw new ApiError(400, 'not_available_in_demo', 'Indisponible en mode démo.');
  return request('POST', '/api/auth/forgot-password', { body: { email } });
};

export const resetPassword = async ({ email, code, newPassword }) => {
  if (isDemoMode) throw new ApiError(400, 'not_available_in_demo', 'Indisponible en mode démo.');
  return request('POST', '/api/auth/reset-password', { body: { email, code, newPassword } });
};

export const changePassword = async ({ currentPassword, newPassword }) => {
  if (isDemoMode) throw new ApiError(400, 'not_available_in_demo', 'Indisponible en mode démo.');
  needOnline();
  const res = await request('POST', '/api/auth/change-password', { body: { currentPassword, newPassword } });
  if (res?.user) { setUser(res.user); changed(); }
  return res;
};

export const adminResetPassword = async (userId) => {
  needOnline();
  if (isDemoMode) return { resetCode: 'DEMO-1234-5678-ABCD', expiresAt: new Date(Date.now() + 86400000).toISOString() };
  return request('POST', `/api/admin/users/${userId}/reset-password`, { body: {} });
};

export const logout = async () => {
  // Quitter la démonstration ramène à la vraie page de connexion.
  if (isDemoMode) { exitDemo(); return true; }
  // Ne jamais effacer silencieusement une file locale non confirmée par le serveur.
  // En cas de coupure, l'utilisateur reste connecté et pourra réessayer plus tard.
  if (db.outbox.length) await sync();
  if (db.outbox.length) {
    lastError = MESSAGES.pending_sync;
    emit();
    throw new ApiError(0, 'pending_sync', MESSAGES.pending_sync);
  }
  try { await disablePushNotifications(); } catch { /* désabonnement local best-effort */ }
  localStorage.removeItem('mc_notif');
  try { await request('POST', '/api/auth/logout'); } catch { /* jeton oublié localement de toute façon */ }
  await clearSession(); emit();
  return true;
};

// ---------- Membres ----------

const memberData = (m, id) => ({
  id, name: (m.name || '').trim(), pupitreId: pupitreId(m.pupitre), sectionId: sectionId(m.section), roleLabel: m.roleLabel || undefined,
  phone: m.phone || undefined, email: (m.email || '').trim() || undefined, birthday: /^\d{2}\/\d{2}$/.test(m.birthday || '') ? m.birthday : undefined,
  address: m.address || undefined, joinedAt: m.joinedAt || undefined, active: m.active !== false, notes: m.notes || undefined,
  photoKey: keyFromUrl(m.photo) || undefined,
});

export const addMember = async (m) => { const id = uid(); queue('member.upsert', memberData(m, id)); return id; };
export const updateMember = async (id, m) => { queue('member.upsert', memberData(m, id), db.members[id]?.version); };
export const deleteMember = async (id) => {
  queue('member.delete', { id }, db.members[id]?.version);
};

// ---------- Séances et pointage ----------

const sessionData = (s, id) => ({
  id, activity: (s.activityName || '').trim(), date: s.date, startTime: s.startTime, endTime: s.endTime || undefined,
  location: (s.location || '').trim(), sectionId: sectionId(s.section) || undefined, observation: s.observation || undefined,
});

const queueAttendance = (sessionId, s, previous = {}) => {
  const ids = new Set([...Object.keys(s.attendances || {}), ...Object.keys(previous.attendances || {})]);
  ids.forEach(memberId => {
    const st = s.attendances?.[memberId] || null;
    const pu = st === 'present' ? (s.punctuality?.[memberId] || 'on_time') : null;
    const co = st && st !== 'present' ? (s.comments?.[memberId] || null) : null;
    if (st === (previous.attendances?.[memberId] || null) && pu === (previous.punctuality?.[memberId] || (previous.attendances?.[memberId] === 'present' ? 'on_time' : null))
      && co === (previous.comments?.[memberId] || null)) return;
    if (!db.members[memberId]) return; // ancien membre supprimé : pas de nouveau pointage
    queue('attendance.set', { sessionId, memberId, status: st, punctuality: pu || undefined, comment: co || undefined, clientUpdatedAt: nowIso() }, db.attendance[`${sessionId}:${memberId}`]?.version);
  });
};

export const createSession = async (s) => {
  const id = uid();
  queue('session.upsert', sessionData(s, id));
  queueAttendance(id, s);
  return { session: toSession(db.sessions[id]) };
};

export const updateSession = async (id, s) => {
  const previous = db.sessions[id] ? toSession(db.sessions[id]) : {};
  queue('session.upsert', sessionData({ ...previous, ...s }, id), db.sessions[id]?.version);
  queueAttendance(id, { ...previous, ...s }, previous);
};

// Pointage d'une séance existante, sans toucher à la séance elle-même : un chef de pupitre
// a le droit de pointer sa section (attendance.edit:section) mais pas celui de modifier la séance.
export const setSessionAttendance = async (id, s) => {
  if (!db.sessions[id]) throw new ApiError(404, 'session_not_found', 'Séance introuvable.');
  const previous = toSession(db.sessions[id]);
  const scope = new Set(s.memberIds || Object.keys(s.attendances || {}));
  const pick = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => scope.has(k)));
  queueAttendance(id, { attendances: s.attendances, punctuality: s.punctuality, comments: s.comments },
    { attendances: pick(previous.attendances), punctuality: pick(previous.punctuality), comments: pick(previous.comments) });
};

export const deleteSession = async (id) => { queue('session.delete', { id }, db.sessions[id]?.version); };

// ---------- Répertoire et fichiers ----------

const KIND = { pdf: 'score', partition: 'score' };
// Envoie un fichier dans R2 et renvoie son adresse (le formulaire range des adresses).
export const uploadFile = async (kind, file) => {
  if (isDemoMode) return URL.createObjectURL(file);
  const type = file.type || (kind === 'audio' ? 'audio/webm' : 'application/octet-stream');
  const res = await request('POST', `/api/files?kind=${kind}`, { raw: file, type });
  await refreshFileTickets([...referencedFileKeys(), res.key]);
  return fileUrl(res.key);
};
export const uploadSongFile = (_songId, fileType, file) => uploadFile(KIND[fileType] || 'audio', file);

const decodeApplicationServerKey = (value) => {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/') + padding);
  return Uint8Array.from(raw, char => char.charCodeAt(0));
};
export const enablePushNotifications = async () => {
  if (isDemoMode || !token) throw new ApiError(503, 'push_unavailable', 'Les notifications push nécessitent un compte connecté au serveur.');
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.isSecureContext) {
    throw new ApiError(503, 'push_unavailable', 'Les notifications push sont disponibles uniquement sur la version PWA installée dans un navigateur compatible.');
  }
  const { publicKey } = await request('GET', '/api/push/public-key');
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) throw new ApiError(503, 'push_unavailable', 'Installez la PWA ou ouvrez MyChord depuis son navigateur compatible, puis réessayez.');
  const expectedKey = decodeApplicationServerKey(publicKey);
  let subscription = await registration.pushManager.getSubscription();
  const currentKey = subscription?.options?.applicationServerKey;
  if (subscription && currentKey) {
    const current = new Uint8Array(currentKey);
    if (current.length !== expectedKey.length || current.some((byte, index) => byte !== expectedKey[index])) {
      await subscription.unsubscribe();
      subscription = null;
    }
  }
  if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: expectedKey });
  await request('POST', '/api/push/subscription', { body: { subscription: subscription.toJSON() } });
  return true;
};
export const disablePushNotifications = async () => {
  if (!('serviceWorker' in navigator)) return true;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return true;
  const endpoint = subscription.endpoint;
  await subscription.unsubscribe();
  if (!isDemoMode && token) {
    try { await request('DELETE', '/api/push/subscription', { body: { endpoint } }); } catch { /* l'endpoint désabonné sera purgé au prochain envoi */ }
  }
  return true;
};

const songData = (s, id) => ({
  id, title: (s.title || '').trim(), category: s.category || undefined, composer: s.composer || undefined,
  pdfKey: keyFromUrl(s.pdfUrl) || undefined, scoreType: s.pdfUrl ? (s.scoreType === 'image' ? 'image' : 'pdf') : undefined,
  audioKey: keyFromUrl(s.audioUrl) || undefined,
  tracks: Object.entries(s.pupitresAudio || {}).filter(([, url]) => keyFromUrl(url)).map(([voice, url]) => ({ voice, audioKey: keyFromUrl(url) })),
});

export const addSong = async (s) => { const id = s.id && !db.songs[s.id] ? s.id : uid(); queue('song.upsert', songData(s, id)); return id; };
export const updateSong = async (id, s) => { queue('song.upsert', songData(s, id), db.songs[id]?.version); };
export const deleteSong = async (id) => { queue('song.delete', { id }, db.songs[id]?.version); };

// ---------- Informations ----------

export const uploadInformationFile = (file) => uploadFile('score', file);

export const saveInformation = async (item) => {
  const id = item.id || uid();
  queue('information.upsert', { id, category: item.category, title: item.title, body: item.body || undefined, fileKey: keyFromUrl(item.fileUrl) || undefined, publishedAt: item.date || nowIso() }, db.information[id]?.version);
  return id;
};
export const deleteInformation = async (id) => { queue('information.delete', { id }, db.information[id]?.version); };

// ---------- État de lecture des alertes (synchronisé par compte) ----------
const ALERT_READ_KEY = 'mychord_alerts_read';
const alertReadStorageKey = () => `${ALERT_READ_KEY}:${user?.uid || 'anonymous'}`;
export const loadAlertReads = async () => {
  let local = [];
  try { local = JSON.parse(localStorage.getItem(alertReadStorageKey()) || '[]'); } catch { local = []; }
  if (isDemoMode || !token || !online) return Array.isArray(local) ? local : [];
  try {
    const remote = await request('GET', '/api/alerts/read');
    const merged = [...new Set([...(Array.isArray(local) ? local : []), ...(remote.readIds || [])])].slice(-1000);
    try { localStorage.setItem(alertReadStorageKey(), JSON.stringify(merged)); } catch { /* cache local indisponible */ }
    for (let i = 0; i < merged.length; i += 500) {
      try { await request('POST', '/api/alerts/read', { body: { readIds: merged.slice(i, i + 500) } }); } catch { break; }
    }
    return merged;
  } catch { return Array.isArray(local) ? local : []; }
};
export const saveAlertReads = async (readIds) => {
  const ids = [...new Set(readIds)].slice(-1000);
  try { localStorage.setItem(alertReadStorageKey(), JSON.stringify(ids)); } catch { /* cache local indisponible */ }
  if (!isDemoMode && token && online) {
    try { for (let i = 0; i < ids.length; i += 500) await request('POST', '/api/alerts/read', { body: { readIds: ids.slice(i, i + 500) } }); } catch { /* la copie locale sera conservée */ }
  }
};

// ---------- Le chœur ----------

export const updateChoirName = async (name) => { queue('settings.set', { key: 'choir_name', value: name.trim() }, db.settingsVersions?.choir_name); };

const dataUrlToBlob = (dataUrl) => {
  const [head, b64] = dataUrl.split(',');
  const type = (head.match(/data:([^;]+)/) || [])[1] || 'image/png';
  const bin = atob(b64); const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
};

export const updateChoirLogo = async (dataUrl) => {
  if (isDemoMode) { db.settings.choir_logo = dataUrl; localStorage.setItem('mc_demo_org_logo', dataUrl); emit(); return; }
  const url = await uploadFile('logo', dataUrlToBlob(dataUrl));
  queue('settings.set', { key: 'choir_logo', value: keyFromUrl(url) }, db.settingsVersions?.choir_logo);
};

// Revendication unique du statut propriétaire après le premier déploiement.
// Le secret est fourni par l'administrateur depuis le canal sécurisé Cloudflare, jamais stocké dans le client.
export const claimSuperAdmin = async (secret) => {
  needOnline();
  if (isDemoMode) throw new ApiError(400, 'not_available_in_demo', 'Cette procédure est disponible uniquement sur le serveur déployé.');
  await request('POST', '/api/admin/bootstrap-superadmin', { body: { secret } });
  const me = await request('GET', '/api/auth/me');
  setUser(me.user);
  await refreshUsers();
  changed();
  return me.user;
};

// ---------- Inscriptions et rôles (réseau obligatoire) ----------

const needOnline = () => { if (!isDemoMode && !navigator.onLine) throw new ApiError(0, 'network', 'Cette action demande une connexion Internet.'); };

export const approvePending = async (userId, pupitre) => {
  needOnline();
  const pending = adminUsers.find(u => u.id === userId) || demoPending[userId];
  if (!pending) throw new ApiError(404, 'not_found', 'Demande introuvable.');
  const name = pending.displayName || pending.name;
  const section = SECTION_NAMES[pending.requestedSection] || pending.section || '';
  const memberId = await addMember({ name, pupitre, section, email: pending.email });
  if (isDemoMode) {
    demoAccounts[userId] = { id: userId, displayName: name, email: pending.email, status: 'active', memberId, roles: [{ role: 'membre' }] };
    delete demoPending[userId]; emit(); return;
  }
  await sync(); // la fiche doit exister côté serveur avant la validation
  await request('POST', `/api/admin/users/${userId}/approve`, { body: { memberId } });
  await refreshUsers(); emit();
};

export const rejectPending = async (userId) => {
  needOnline();
  if (isDemoMode) { delete demoPending[userId]; emit(); return; }
  await request('POST', `/api/admin/users/${userId}/reject`, { body: {} });
  await refreshUsers(); emit();
};

export const removeAdmin = async (userId) => updateUserRoles(userId, [{ role: 'membre' }]);

// Rôles d'un compte validé : [{ role, pupitre?, section? }] avec les identifiants de l'API.
// Le serveur vérifie le droit roles.edit, le rang, le dernier responsable et la protection du Super Administrateur.
export const updateUserRoles = async (userId, roles) => {
  needOnline();
  const clean = roles.map(r => ({ role: r.role, ...(r.pupitre ? { pupitre: r.pupitre } : {}), ...(r.section ? { section: r.section } : {}) }));
  if (isDemoMode) {
    if (!demoAccounts[userId]) throw new ApiError(404, 'user_not_found', 'Compte introuvable.');
    if (demoAccounts[userId].roles.some(r => r.role === 'resp') && !clean.some(r => r.role === 'resp')
      && !Object.values(demoAccounts).some(a => a.id !== userId && a.status === 'active' && a.roles.some(r => r.role === 'resp'))) {
      throw new ApiError(409, 'last_owner', 'Il doit rester au moins un responsable actif');
    }
    demoAccounts[userId] = { ...demoAccounts[userId], roles: clean };
    emit(); return;
  }
  await request('PUT', `/api/admin/users/${userId}`, { body: { roles: clean } });
  await refreshUsers();
  if (userId === user?.uid) { try { setUser((await request('GET', '/api/auth/me')).user); } catch { /* rôles relus au prochain tirage */ } }
  emit();
};

// ---------- Démo ----------

const seedDemo = () => {
  const o = DEMO_ORGANIZATION;
  db = emptyDb();
  Object.values(o.members).forEach(m => { db.members[m.id] = { id: m.id, name: m.name, pupitre_id: pupitreId(m.pupitre), section_id: sectionId(m.section), phone: m.phone, email: m.email, birthday: m.birthday, joined_at: (m.createdAt || '').slice(0, 10), active: 1, updated_at: m.createdAt }; });
  Object.values(o.sessions).forEach(s => {
    db.sessions[s.id] = { id: s.id, activity: s.activityName, date: s.date, start_time: s.startTime, end_time: s.endTime, location: s.location, created_by: s.createdBy, created_at: s.createdAt };
    Object.entries(s.attendances || {}).forEach(([mid, st]) => { db.attendance[`${s.id}:${mid}`] = { session_id: s.id, member_id: mid, status: st, punctuality: st === 'present' ? (s.punctuality?.[mid] || 'on_time') : null, comment: s.comments?.[mid] || null }; });
  });
  Object.values(o.repertoire).forEach(s => {
    db.songs[s.id] = { id: s.id, title: s.title, category: s.category, composer: s.composer, pdf_key: s.pdfUrl || null, score_type: s.scoreType || (s.pdfUrl ? 'pdf' : null), audio_key: s.audioUrl || null,
      tracks: Object.entries(s.pupitresAudio || {}).filter(([, u]) => u).map(([voice, u]) => ({ song_id: s.id, voice, audio_key: u })) };
  });
  Object.values(o.information || {}).forEach(i => { db.information[i.id] = { id: i.id, category: i.category, title: i.title, body: i.body, published_at: i.date }; });
  db.settings = { choir_name: localStorage.getItem('mc_demo_org_name') || o.info.name, choir_logo: localStorage.getItem('mc_demo_org_logo') || '' };
  demoPending = Object.fromEntries(Object.entries(o.pendingMembers || {}).map(([k, p]) => [k, { ...p, id: k, displayName: p.name }]));
  // Quelques comptes fictifs déjà validés, reliés aux premières fiches, pour montrer l'attribution des rôles.
  demoAccounts = { [DEMO_USER.uid]: { id: DEMO_USER.uid, displayName: DEMO_USER.displayName, email: DEMO_USER.email, status: 'active', memberId: null, roles: [{ role: 'resp' }] } };
  Object.values(o.members).slice(0, 4).forEach((m, i) => {
    demoAccounts[`demo_acc_${m.id}`] = { id: `demo_acc_${m.id}`, displayName: m.name, email: m.email || '', status: 'active', memberId: m.id,
      roles: i === 0 ? [{ role: 'membre' }, { role: 'chef', pupitre: pupitreId(m.pupitre), section: sectionId(m.section) }] : [{ role: 'membre' }] };
  });
  user = { uid: DEMO_USER.uid, email: DEMO_USER.email, displayName: DEMO_USER.displayName, status: 'active', roles: [{ role_id: 'resp' }], permissions: [], memberId: null };
};
