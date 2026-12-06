// Tests d'intégration de l'API, exécutés dans le runtime Workers (Miniflare) avec une base D1 locale.
import { env } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { describe, it, expect, beforeAll } from 'vitest';
import { collectRetiredFiles, markFileActive } from '../src/file-lifecycle.js';
import { assertFileReference } from '../src/files.js';
import { encryptPayload, vapidToken } from '../src/push.js';
import { can as canPermission } from '../src/permissions.js';
import { handleForgotPassword } from '../src/auth.js';
import { handleGoogleStart, handleGoogleCallback, handleGoogleExchange } from '../src/google.js';

const call = async (method, path, { token, body, origin, cfIp } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (cfIp) headers['CF-Connecting-IP'] = cfIp;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;
  const res = await exports.default.fetch(new Request(`https://api.test${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  }));
  const text = await res.text();
  return { status: res.status, headers: res.headers, data: text ? JSON.parse(text) : null };
};

const register = (email, extra = {}) => call('POST', '/api/auth/register', {
  body: { email, displayName: email.split('@')[0], password: 'motdepasse1', ...extra },
});

const push = (token, ops) => call('POST', '/api/sync', { token, body: { ops } });
const pull = (token, since = 0) => call('GET', `/api/sync?since=${since}`, { token });

const iso = (offsetMs = 0) => new Date(Date.UTC(2026, 10, 1, 18, 0, 0) + offsetMs).toISOString();

describe('MyChord API', () => {
  let owner; // responsable (premier compte)
  let chef; // chef de pupitre alto
  let membre; // simple membre soprano
  let pendingToken;

  beforeAll(async () => {
    const first = await register('resp@chorale.test');
    expect(first.status).toBe(201);
    expect(first.data.user.status).toBe('active');
    expect(first.data.user.permissions).toContain('roles.edit');
    owner = { token: first.data.token, id: first.data.user.id };

    // Fiches membres de base.
    const r = await push(owner.token, [
      { opId: 'm1', type: 'member.upsert', data: { id: 'mem-alto', name: 'Awa', pupitreId: 'alto', sectionId: 'bobo', phone: '70000001', email: 'awa@x.test' } },
      { opId: 'm2', type: 'member.upsert', data: { id: 'mem-sop', name: 'Binta', pupitreId: 'soprano', sectionId: 'bobo', phone: '70000002' } },
      { opId: 's1', type: 'session.upsert', data: { id: 'ses-1', activity: 'Répétition', date: '2026-11-01', startTime: '18:00', location: 'Paroisse' } },
    ]);
    expect(r.data.results.map(x => x.status)).toEqual(['applied', 'applied', 'applied']);

    const c = await register('chef@chorale.test', { pupitre: 'alto', section: 'bobo' });
    // L'écran d'attente affiche le pupitre et la section demandés à l'inscription.
    expect(c.data.user).toMatchObject({ requestedPupitre: 'alto', requestedSection: 'bobo' });
    const m = await register('membre@chorale.test', { pupitre: 'soprano', section: 'bobo' });
    const p = await register('attente@chorale.test');
    pendingToken = p.data.token;
    expect(c.data.user.status).toBe('pending');

    expect((await call('POST', `/api/admin/users/${c.data.user.id}/approve`, {
      token: owner.token, body: { memberId: 'mem-alto', roles: [{ role: 'chef', pupitre: 'alto', section: 'bobo' }] },
    })).status).toBe(200);
    expect((await call('POST', `/api/admin/users/${m.data.user.id}/approve`, {
      token: owner.token, body: { memberId: 'mem-sop' },
    })).status).toBe(200);

    chef = { token: c.data.token, id: c.data.user.id };
    membre = { token: m.data.token, id: m.data.user.id };
  });

  describe('authentification', () => {
    it('refuse un email déjà utilisé', async () => {
      expect((await register('resp@chorale.test')).status).toBe(409);
    });

    it('refuse un mot de passe trop court', async () => {
      const r = await call('POST', '/api/auth/register', { body: { email: 'x@y.test', displayName: 'X', password: 'court' } });
      expect(r.status).toBe(400);
      expect(r.data.error).toBe('weak_password');
    });

    it('connexion : mauvais mot de passe et compte inconnu donnent la même erreur', async () => {
      const a = await call('POST', '/api/auth/login', { body: { email: 'resp@chorale.test', password: 'faux-mot-de-passe' } });
      const b = await call('POST', '/api/auth/login', { body: { email: 'inconnu@chorale.test', password: 'faux-mot-de-passe' } });
      expect(a.status).toBe(401);
      expect(b.status).toBe(401);
      expect(a.data).toEqual(b.data);
    });

    it('connexion valide puis déconnexion invalide le jeton', async () => {
      const login = await call('POST', '/api/auth/login', { body: { email: 'RESP@chorale.test', password: 'motdepasse1' } });
      expect(login.status).toBe(200);
      const token = login.data.token;
      expect((await call('GET', '/api/auth/me', { token })).status).toBe(200);
      await call('POST', '/api/auth/logout', { token });
      expect((await call('GET', '/api/auth/me', { token })).status).toBe(401);
    });

    it('le jeton en clair n\'est pas stocké', async () => {
      const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM auth_sessions WHERE token_hash = ?').bind(owner.token).first();
      expect(row.n).toBe(0);
    });

    it('un compte en attente consulte en lecture seule, sans coordonnées ni présences, et ne peut rien écrire', async () => {
      const me = await call('GET', '/api/auth/me', { token: pendingToken });
      expect(me.status).toBe(200);
      expect(me.data.user.status).toBe('pending');
      expect(me.data.user.requestedPupitre).toBeNull();
      expect(me.data.user.permissions).toEqual([]);
      const r = await pull(pendingToken);
      expect(r.status).toBe(200);
      expect(r.data.attendance).toEqual([]);
      for (const m of r.data.members) { expect(m.phone).toBeUndefined(); expect(m.email).toBeUndefined(); }
      const write = await push(pendingToken, [{ opId: 'pending-write', type: 'member.upsert', data: { id: 'pending-member', name: 'Essai' } }]);
      expect(write.status).toBe(403);
      expect(write.data.error).toBe('pending_approval');
      expect((await call('GET', '/api/admin/users', { token: pendingToken })).status).toBe(403);
    });

    it('sans jeton : 401', async () => {
      expect((await pull(undefined)).status).toBe(401);
    });

    it('limite les tentatives de connexion provenant d’une même adresse', async () => {
      const ip = '198.51.100.77';
      for (let i = 0; i < 30; i++) {
        const attempt = await call('POST', '/api/auth/login', {
          cfIp: ip, body: { email: 'inconnu-rate-limit@chorale.test', password: 'mauvais-mot-de-passe' },
        });
        expect(attempt.status).toBe(401);
      }
      const blocked = await call('POST', '/api/auth/login', {
        cfIp: ip, body: { email: 'inconnu-rate-limit@chorale.test', password: 'mauvais-mot-de-passe' },
      });
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get('Retry-After')).toBeTruthy();
    });
  });

  describe('comptes et rôles', () => {
    it('seul le responsable valide les inscriptions', async () => {
      expect((await call('GET', '/api/admin/users', { token: membre.token })).status).toBe(403);
      expect((await call('GET', '/api/admin/users', { token: chef.token })).status).toBe(403);
    });

    it('le responsable voit les comptes en attente', async () => {
      const r = await call('GET', '/api/admin/users?status=pending', { token: owner.token });
      expect(r.data.users.map(u => u.email)).toEqual(['attente@chorale.test']);
    });

    it('une fiche déjà reliée ne peut pas l\'être à un second compte', async () => {
      const pending = (await call('GET', '/api/admin/users?status=pending', { token: owner.token })).data.users[0];
      const r = await call('POST', `/api/admin/users/${pending.id}/approve`, { token: owner.token, body: { memberId: 'mem-alto' } });
      expect(r.status).toBe(409);
    });

    it('le dernier responsable ne peut pas se retirer son rôle', async () => {
      const r = await call('PUT', `/api/admin/users/${owner.id}`, { token: owner.token, body: { roles: [{ role: 'membre' }] } });
      expect(r.status).toBe(409);
      expect(r.data.error).toBe('last_owner');
    });

    it('la base protège aussi le dernier responsable si une requête contourne l’API', async () => {
      await expect(env.DB.prepare("DELETE FROM user_roles WHERE user_id = ? AND role_id = 'resp'").bind(owner.id).run()).rejects.toThrow();
      const row = await env.DB.prepare("SELECT role_id FROM user_roles WHERE user_id = ? AND role_id = 'resp'").bind(owner.id).first();
      expect(row).toBeTruthy();
    });

    it('un chef de pupitre doit avoir un pupitre', async () => {
      const r = await call('PUT', `/api/admin/users/${membre.id}`, { token: owner.token, body: { roles: [{ role: 'chef' }] } });
      expect(r.status).toBe(400);
    });

    it('les changements de compte sont journalisés', async () => {
      const r = await call('GET', '/api/admin/audit', { token: owner.token });
      expect(r.data.events.some(e => e.action === 'approve')).toBe(true);
      expect((await call('GET', '/api/admin/audit', { token: chef.token })).status).toBe(403);
    });
  });

  describe('cycle de vie des fichiers R2', () => {
    it('verrouille une clé avant suppression et refuse un rattachement concurrent', async () => {
      const key = 'audio/file-deleting-lock.mp3';
      await env.FILES.put(key, new Uint8Array([7, 8, 9]));
      const past = new Date(Date.now() - 86400000).toISOString();
      await env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at, retired_at, delete_after)
        VALUES (?, 'audio', 'retired', ?, ?, ?)`).bind(key, past, past, past).run();

      // Le rattachement concurrent est tenté pendant que le collecteur supprime l'objet R2,
      // c'est-à-dire pendant que la clé est verrouillée en état deleting.
      let concurrentAttach;
      const racingEnv = {
        DB: env.DB,
        FILES: {
          delete: async (requestedKey) => {
            concurrentAttach = await markFileActive(env, key, 'audio');
            return env.FILES.delete(requestedKey);
          },
        },
      };
      const result = await collectRetiredFiles(racingEnv, 20);
      expect(result.deleted).toBe(1);
      expect(concurrentAttach).toBe(false);
      expect(await env.FILES.head(key)).toBeNull();
    });

    it('reprend un verrou de suppression abandonné après expiration du bail', async () => {
      const key = 'audio/file-deleting-stale.mp3';
      await env.FILES.put(key, new Uint8Array([1, 4, 9]));
      const old = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
      await env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at, deleting_at)
        VALUES (?, 'audio', 'deleting', ?, ?)`).bind(key, old, old).run();

      const result = await collectRetiredFiles(env, 20);
      expect(result.deleted).toBe(1);
      expect(await env.FILES.head(key)).toBeNull();
      expect(await env.DB.prepare('SELECT key FROM file_objects WHERE key = ?').bind(key).first()).toBeNull();
    });

    it('conserve un fichier encore référencé et collecte un fichier retiré arrivé à échéance', async () => {
      const usedKey = 'audio/file-still-used.mp3';
      const orphanKey = 'audio/file-retired-old.mp3';
      await env.FILES.put(usedKey, new Uint8Array([1, 2, 3]));
      await env.FILES.put(orphanKey, new Uint8Array([4, 5, 6]));
      const past = new Date(Date.now() - 86400000).toISOString();
      await env.DB.prepare(`INSERT INTO songs (id, title, version, updated_at, updated_by, audio_key)
        VALUES (?, ?, ?, ?, ?, ?)`).bind('song-file-gc-ref', 'Fichier encore utilisé', 9001, iso(), owner.id, usedKey).run();
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at, retired_at, delete_after) VALUES (?, 'audio', 'retired', ?, ?, ?)`)
          .bind(usedKey, past, past, past),
        env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at, retired_at, delete_after) VALUES (?, 'audio', 'retired', ?, ?, ?)`)
          .bind(orphanKey, past, past, past),
      ]);
      const result = await collectRetiredFiles(env, 20);
      expect(result.deleted).toBe(1);
      expect(await env.FILES.head(usedKey)).not.toBeNull();
      expect(await env.FILES.head(orphanKey)).toBeNull();
      const active = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(usedKey).first();
      expect(active.state).toBe('active');
      await env.DB.prepare('DELETE FROM songs WHERE id = ?').bind('song-file-gc-ref').run();
    });
  });

  describe('synchronisation', () => {
    it('un chef ne peut pas créer de séance ni pointer une autre section', async () => {
      const createSession = await push(chef.token, [{ opId: 'chef-create-session-denied', type: 'session.upsert', data: {
        id: 'chef-session-denied', activity: 'Séance interdite', date: '2026-11-03', startTime: '18:00', location: 'Salle',
      } }]);
      expect(createSession.data.results[0]).toMatchObject({ status: 'error', code: 'forbidden' });
      const created = await push(owner.token, [{ opId: 'member-ouaga-scope', type: 'member.upsert', data: {
        id: 'mem-ouaga-scope', name: 'Membre Ouaga', pupitreId: 'alto', sectionId: 'ouaga',
      } }]);
      expect(created.data.results[0].status).toBe('applied');
      const denied = await push(chef.token, [{ opId: 'chef-cross-section', type: 'attendance.set', data: {
        sessionId: 'ses-1', memberId: 'mem-ouaga-scope', status: 'present', clientUpdatedAt: iso(),
      } }]);
      expect(denied.data.results[0]).toMatchObject({ status: 'error', code: 'forbidden' });
      await push(owner.token, [{ opId: 'owner-cross-section-attendance', type: 'attendance.set', data: {
        sessionId: 'ses-1', memberId: 'mem-ouaga-scope', status: 'present', clientUpdatedAt: iso(),
      } }]);
      const chefPull = await pull(chef.token);
      expect(chefPull.data.attendance.some(row => row.member_id === 'mem-ouaga-scope')).toBe(false);
      await push(owner.token, [{ opId: 'member-inactive-scope', type: 'member.upsert', data: {
        id: 'mem-inactive-scope', name: 'Membre inactif', pupitreId: 'alto', sectionId: 'bobo', active: false,
      } }]);
      const inactive = await push(owner.token, [{ opId: 'attendance-inactive-member', type: 'attendance.set', data: {
        sessionId: 'ses-1', memberId: 'mem-inactive-scope', status: 'present', clientUpdatedAt: iso(),
      } }]);
      expect(inactive.data.results[0]).toMatchObject({ status: 'error', code: 'member_inactive' });
    });
    it('un renvoi de la même opération ne l\'applique pas deux fois', async () => {
      const op = { opId: 'dup-1', type: 'song.upsert', data: { id: 'song-1', title: 'Ave Maria' } };
      const a = await push(owner.token, [op]);
      const b = await push(owner.token, [op]);
      expect(a.data.results[0].status).toBe('applied');
      expect(b.data.results[0]).toMatchObject({ status: 'applied', replay: true, version: a.data.results[0].version });
    });

    it('refuse de réutiliser un opId pour une modification différente', async () => {
      const first = await push(owner.token, [{ opId: 'opid-payload-lock', type: 'song.upsert', data: { id: 'song-opid-lock', title: 'Version initiale' } }]);
      expect(first.data.results[0].status).toBe('applied');
      const replay = await push(owner.token, [{ opId: 'opid-payload-lock', type: 'song.upsert', data: { id: 'song-opid-lock', title: 'Contenu différent' } }]);
      expect(replay.data.results[0]).toMatchObject({ status: 'error', code: 'op_id_reused' });
      const row = await env.DB.prepare('SELECT title FROM songs WHERE id = ?').bind('song-opid-lock').first();
      expect(row.title).toBe('Version initiale');
    });

    it('une réponse perdue puis un nouvel envoi récupèrent le résultat sans doubler l’écriture', async () => {
      const op = { opId: 'retry-after-network-cut', type: 'song.upsert', data: { id: 'song-network-retry', title: 'Reprise après coupure' } };
      // Le premier appel représente une écriture acceptée dont la réponse n'arrive
      // jamais jusqu'au téléphone (coupure réseau juste après le commit).
      const first = await push(owner.token, [op]);
      expect(first.data.results[0].status).toBe('applied');
      const retry = await push(owner.token, [op]);
      expect(retry.data.results[0]).toMatchObject({ status: 'applied', replay: true, version: first.data.results[0].version });
      const row = await env.DB.prepare('SELECT title, version FROM songs WHERE id = ?').bind('song-network-retry').first();
      expect(row.version).toBe(first.data.results[0].version);
      expect(row.title).toBe('Reprise après coupure');
    });

    it('reprend une opération interrompue après l’écriture principale et termine les pistes du chant', async () => {
      const opId = 'recover-song-secondary';
      const songId = 'song-recover-secondary';
      const old = new Date(Date.now() - 180000).toISOString();
      // Simule un arrêt du Worker après l'upsert du chant mais avant l'ajout des pistes.
      await env.DB.prepare(`INSERT INTO songs (id, title, category, composer, musical_key, pdf_key, score_type, audio_key, version, updated_at, updated_by, deleted_at, last_op_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(songId, 'Chant interrompu', '', '', '', null, null, null, 777, old, owner.id, null, opId).run();
      await env.DB.prepare('INSERT INTO applied_ops (user_id, op_id, applied_at, result) VALUES (?, ?, ?, ?)')
        .bind(owner.id, opId, old, JSON.stringify({ status: 'processing' })).run();

      await env.FILES.put('audio/reprise01.mp3', new Uint8Array([1, 2, 3]));
      const op = { opId, type: 'song.upsert', data: { id: songId, title: 'Chant interrompu', tracks: [{ voice: 'Basse', audioKey: 'audio/reprise01.mp3' }] } };
      const resumed = await push(owner.token, [op]);
      expect(resumed.data.results[0]).toMatchObject({ status: 'applied', version: 777 });
      const tracks = await env.DB.prepare('SELECT voice, audio_key FROM song_tracks WHERE song_id = ?').bind(songId).all();
      expect(tracks.results).toEqual([{ voice: 'Basse', audio_key: 'audio/reprise01.mp3' }]);
      const saved = await env.DB.prepare('SELECT result FROM applied_ops WHERE user_id = ? AND op_id = ?').bind(owner.id, opId).first();
      expect(JSON.parse(saved.result).status).toBe('applied');
    });

    it('reprend une opération marquée retentable après une erreur interne partielle', async () => {
      const opId = 'recover-retryable-partial';
      const songId = 'song-retryable-partial';
      const old = new Date(Date.now() - 1000).toISOString();
      await env.DB.prepare(`INSERT INTO songs (id, title, category, composer, musical_key, pdf_key, score_type, audio_key, version, updated_at, updated_by, deleted_at, last_op_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(songId, 'Chant partiellement écrit', '', '', '', null, null, null, 778, old, owner.id, null, opId).run();
      await env.DB.prepare('INSERT INTO applied_ops (user_id, op_id, applied_at, result) VALUES (?, ?, ?, ?)')
        .bind(owner.id, opId, old, JSON.stringify({ status: 'retryable', code: 'internal_error' })).run();

      await env.FILES.put('audio/reprise02.mp3', new Uint8Array([4, 5, 6]));
      const op = { opId, type: 'song.upsert', data: { id: songId, title: 'Chant partiellement écrit', tracks: [{ voice: 'Basse', audioKey: 'audio/reprise02.mp3' }] } };
      const resumed = await push(owner.token, [op]);
      expect(resumed.data.results[0]).toMatchObject({ status: 'applied', version: 778, replayedWrite: true });
      const tracks = await env.DB.prepare('SELECT voice, audio_key FROM song_tracks WHERE song_id = ?').bind(songId).all();
      expect(tracks.results).toEqual([{ voice: 'Basse', audio_key: 'audio/reprise02.mp3' }]);
      const saved = await env.DB.prepare('SELECT result FROM applied_ops WHERE user_id = ? AND op_id = ?').bind(owner.id, opId).first();
      expect(JSON.parse(saved.result).status).toBe('applied');
    });

    it('deux transmissions simultanées du même opId ne créent qu’une seule écriture', async () => {
      const op = { opId: 'same-opid-race', type: 'song.upsert', data: { id: 'song-opid-race', title: 'Une seule fois' } };
      const [a, b] = await Promise.all([push(owner.token, [op]), push(owner.token, [op])]);
      const results = [a.data.results[0], b.data.results[0]];
      expect(results.every(result => ['applied', 'processing'].includes(result.status))).toBe(true);
      expect(results.filter(result => result.status === 'applied' && !result.replay)).toHaveLength(1);
      expect(results.filter(result => result.status === 'processing' || result.replay)).toHaveLength(1);
      // Si la seconde requête a observé la réservation en cours, elle peut
      // retenter le même opId et obtenir le résultat mémorisé.
      const retry = await push(owner.token, [op]);
      expect(retry.data.results[0]).toMatchObject({ status: 'applied', replay: true });
      const row = await env.DB.prepare('SELECT title, version FROM songs WHERE id = ?').bind('song-opid-race').first();
      expect(row.title).toBe('Une seule fois');
      expect(row.version).toBe(retry.data.results[0].version);
    });

    it('le même opId venant d\'un autre utilisateur n\'est pas confondu', async () => {
      const r = await push(chef.token, [{ opId: 'dup-1', type: 'song.upsert', data: { id: 'song-x', title: 'X' } }]);
      expect(r.data.results[0]).toMatchObject({ status: 'error', code: 'forbidden' });
      expect(r.data.results[0].replay).toBeUndefined();
    });

    it('le journal d’audit réserve un opId par utilisateur et non globalement', async () => {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO audit_events (at, user_id, action, entity, entity_id, detail, op_id)
          VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .bind(iso(), owner.id, 'test', 'member', 'audit-a', null, 'shared-audit-op'),
        env.DB.prepare(`INSERT INTO audit_events (at, user_id, action, entity, entity_id, detail, op_id)
          VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .bind(iso(), chef.id, 'test', 'member', 'audit-b', null, 'shared-audit-op'),
      ]);
      const rows = await env.DB.prepare('SELECT user_id FROM audit_events WHERE op_id = ?')
        .bind('shared-audit-op').all();
      expect(rows.results.map(row => row.user_id).sort()).toEqual([owner.id, chef.id].sort());
    });

    it('deux modifications simultanées d’une même fiche : une seule écriture gagne', async () => {
      const created = await push(owner.token, [{ opId: 'race-member-create', type: 'member.upsert', data: {
        id: 'mem-race', name: 'Base', pupitreId: 'basse',
      } }]);
      expect(created.data.results[0].status).toBe('applied');
      const baseVersion = created.data.results[0].version;
      const [left, right] = await Promise.all([
        push(owner.token, [{ opId: 'race-member-left', type: 'member.upsert', baseVersion, data: {
          id: 'mem-race', name: 'Modification gauche', pupitreId: 'basse',
        } }]),
        push(owner.token, [{ opId: 'race-member-right', type: 'member.upsert', baseVersion, data: {
          id: 'mem-race', name: 'Modification droite', pupitreId: 'basse',
        } }]),
      ]);
      const results = [left.data.results[0], right.data.results[0]];
      expect(results.filter(r => r.status === 'applied')).toHaveLength(1);
      expect(results.filter(r => r.status === 'conflict')).toHaveLength(1);
      const winner = results.find(r => r.status === 'applied');
      const row = await env.DB.prepare('SELECT name, version FROM members WHERE id = ?').bind('mem-race').first();
      expect(row.version).toBe(winner.version);
      expect(['Modification gauche', 'Modification droite']).toContain(row.name);
    });

    it('le curseur attend la fin d’une opération ayant déjà réservé sa version', async () => {
      const before = await pull(owner.token);
      const sequence = (await env.DB.prepare('SELECT value FROM sync_seq WHERE id = 1').first()).value;
      const version = sequence + 1;
      const opId = 'pull-reservation-pending';
      const at = iso();
      // Simule la réservation atomique, puis une écriture métier pas encore finalisée.
      await env.DB.batch([
        env.DB.prepare('UPDATE sync_seq SET value = ? WHERE id = 1').bind(version),
        env.DB.prepare(`INSERT INTO applied_ops (user_id, op_id, applied_at, result, reserved_version)
          VALUES (?, ?, ?, ?, ?)`)
          .bind(owner.id, opId, at, JSON.stringify({ status: 'processing', claimId: 'test-claim' }), version),
        env.DB.prepare(`INSERT INTO members (id, name, pupitre_id, section_id, role_label, phone, email, birthday, address,
          joined_at, active, photo_key, notes, version, updated_at, updated_by, deleted_at, last_op_id)
          VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1, NULL, NULL, ?, ?, ?, NULL, ?)`)
          .bind('mem-pull-pending', 'En attente', 'basse', version, at, owner.id, opId),
      ]);

      const held = await pull(owner.token, sequence);
      expect(held.data.cursor).toBe(sequence);
      expect(held.data.members.some(member => member.id === 'mem-pull-pending')).toBe(false);

      await env.DB.prepare('UPDATE applied_ops SET result = ? WHERE user_id = ? AND op_id = ?')
        .bind(JSON.stringify({ status: 'applied', version }), owner.id, opId).run();
      const released = await pull(owner.token, sequence);
      expect(released.data.cursor).toBe(version);
      expect(released.data.members.find(member => member.id === 'mem-pull-pending')?.version).toBe(version);
    });

    it('libère le bloqueur historique dès qu’une opération récupérée possède une version', async () => {
      const sequence = (await env.DB.prepare('SELECT value FROM sync_seq WHERE id = 1').first()).value;
      const opId = 'recover-legacy-pull-blocker';
      const old = new Date(Date.now() - 180000).toISOString();
      await env.DB.prepare(`INSERT INTO applied_ops (user_id, op_id, applied_at, result, pull_blocker)
        VALUES (?, ?, ?, ?, 1)`)
        .bind(owner.id, opId, old, JSON.stringify({ status: 'processing', claimId: 'legacy-claim' })).run();

      const pushed = await push(owner.token, [{ opId, type: 'member.upsert', data: {
        id: 'mem-legacy-recovered', name: 'Membre récupéré', pupitreId: 'basse',
      } }]);
      expect(pushed.data.results[0].status).toBe('applied');

      const reservation = await env.DB.prepare('SELECT reserved_version, pull_blocker, result FROM applied_ops WHERE user_id = ? AND op_id = ?')
        .bind(owner.id, opId).first();
      expect(reservation.reserved_version).toBe(pushed.data.results[0].version);
      expect(reservation.pull_blocker).toBe(0);
      expect(JSON.parse(reservation.result).status).toBe('applied');

      const delta = await pull(owner.token, sequence);
      expect(delta.data.members.find(member => member.id === 'mem-legacy-recovered')?.version)
        .toBe(pushed.data.results[0].version);
    });

    it('conflit de version sur une fiche modifiée entre-temps', async () => {
      const base = (await pull(owner.token)).data.members.find(m => m.id === 'mem-sop').version;
      await push(owner.token, [{ opId: 'v1', type: 'member.upsert', baseVersion: base, data: { id: 'mem-sop', name: 'Binta K.', pupitreId: 'soprano', sectionId: 'bobo', phone: '70000002' } }]);
      const r = await push(owner.token, [{ opId: 'v2', type: 'member.upsert', baseVersion: base, data: { id: 'mem-sop', name: 'Binta Z.', pupitreId: 'soprano', sectionId: 'bobo' } }]);
      expect(r.data.results[0].status).toBe('conflict');
      expect(r.data.results[0].current.name).toBe('Binta K.');
      const withoutBase = await push(owner.token, [{ opId: 'v3', type: 'member.upsert', data: { id: 'mem-sop', name: 'Binta sans version', pupitreId: 'soprano', sectionId: 'bobo' } }]);
      expect(withoutBase.data.results[0].status).toBe('conflict');
      expect(withoutBase.data.results[0].current.name).toBe('Binta K.');
    });

    it('pointage : un membre simple ne peut pas pointer', async () => {
      const r = await push(membre.token, [
        { opId: 'a0', type: 'attendance.set', data: { sessionId: 'ses-1', memberId: 'mem-sop', status: 'present', clientUpdatedAt: iso() } },
      ]);
      expect(r.data.results[0]).toMatchObject({ status: 'error', code: 'forbidden' });
    });

    it('pointage : le chef pointe toute la séance, pas seulement son pupitre', async () => {
      const r = await push(chef.token, [
        { opId: 'a1', type: 'attendance.set', data: { sessionId: 'ses-1', memberId: 'mem-alto', status: 'present', clientUpdatedAt: iso() } },
        { opId: 'a2', type: 'attendance.set', data: { sessionId: 'ses-1', memberId: 'mem-sop', status: 'justified', comment: 'Malade', clientUpdatedAt: iso() } },
      ]);
      expect(r.data.results.map(x => x.status)).toEqual(['applied', 'applied']);
    });

    it('pointage : le premier enregistrement serveur gagne, sans comparer les horloges des appareils', async () => {
      // Même si le second appareil porte un horodatage plus récent, il ne remplace pas la première écriture.
      const known = (await pull(owner.token)).data.attendance.find(a => a.session_id === 'ses-1' && a.member_id === 'mem-alto');
      const first = await push(owner.token, [{ opId: 'a3', type: 'attendance.set', baseVersion: known.version, data: { sessionId: 'ses-1', memberId: 'mem-alto', status: 'present', punctuality: 'late', clientUpdatedAt: iso(30000) } }]);
      const r = await push(chef.token, [{ opId: 'a4', type: 'attendance.set', baseVersion: known.version, data: { sessionId: 'ses-1', memberId: 'mem-alto', status: 'unjustified', clientUpdatedAt: iso(60000) } }]);
      expect(first.data.results[0].status).toBe('applied');
      expect(r.data.results[0].status).toBe('conflict');
      const row = await env.DB.prepare('SELECT status, punctuality FROM attendance WHERE session_id = ? AND member_id = ?').bind('ses-1', 'mem-alto').first();
      expect(row).toEqual({ status: 'present', punctuality: 'late' });
    });

    it('le changement de statut est journalisé avec l\'ancienne valeur', async () => {
      const row = await env.DB.prepare("SELECT detail FROM audit_events WHERE action = 'attendance_change' ORDER BY id DESC").first();
      expect(JSON.parse(row.detail).from.punctuality).toBe('on_time');
    });

    it('deux pointages simultanés sur la même ligne : une seule écriture gagne', async () => {
      const current = (await pull(owner.token)).data.attendance.find(a => a.session_id === 'ses-1' && a.member_id === 'mem-alto');
      expect(current).toBeTruthy();
      const [ownerWrite, choirLeadWrite] = await Promise.all([
        push(owner.token, [{ opId: 'race-attendance-owner', type: 'attendance.set', baseVersion: current.version,
          data: { sessionId: 'ses-1', memberId: 'mem-alto', status: 'present', punctuality: 'on_time', clientUpdatedAt: iso(150000) } }]),
        push(chef.token, [{ opId: 'race-attendance-choirlead', type: 'attendance.set', baseVersion: current.version,
          data: { sessionId: 'ses-1', memberId: 'mem-alto', status: 'justified', comment: 'Absence signalée', clientUpdatedAt: iso(180000) } }]),
      ]);
      const results = [ownerWrite.data.results[0], choirLeadWrite.data.results[0]];
      expect(results.filter(r => r.status === 'applied')).toHaveLength(1);
      expect(results.filter(r => r.status === 'conflict')).toHaveLength(1);
      const row = await env.DB.prepare('SELECT version, status, punctuality, comment FROM attendance WHERE session_id = ? AND member_id = ?').bind('ses-1', 'mem-alto').first();
      expect(row.version).toBe(results.find(r => r.status === 'applied').version);
    });

    it('pointage : un pointage effacé peut être renseigné à nouveau avec sa version', async () => {
      const initial = await pull(owner.token);
      const current = initial.data.attendance.find(a => a.session_id === 'ses-1' && a.member_id === 'mem-sop');
      expect(current).toBeTruthy();
      const cleared = await push(owner.token, [{
        opId: 'attendance-clear-1', type: 'attendance.set', baseVersion: current.version,
        data: { sessionId: 'ses-1', memberId: 'mem-sop', status: null, clientUpdatedAt: iso(90000) },
      }]);
      expect(cleared.data.results[0].status).toBe('applied');
      const afterClear = (await pull(owner.token)).data.attendance.find(a => a.session_id === 'ses-1' && a.member_id === 'mem-sop');
      expect(afterClear).toBeTruthy();
      expect(afterClear.status).toBeNull();
      const restored = await push(owner.token, [{
        opId: 'attendance-restore-1', type: 'attendance.set', baseVersion: afterClear.version,
        data: { sessionId: 'ses-1', memberId: 'mem-sop', status: 'present', punctuality: 'on_time', clientUpdatedAt: iso(120000) },
      }]);
      expect(restored.data.results[0].status).toBe('applied');
    });

    it('le responsable crée une séance ; ni un chef (migration 0016) ni un membre simple ne le peuvent', async () => {
      const byChef = await push(chef.token, [
        { opId: 's2-chef', type: 'session.upsert', data: { id: 'ses-2', activity: 'Répétition alto', date: '2026-11-02', startTime: '18:00', location: 'Paroisse' } },
      ]);
      expect(byChef.data.results[0]).toMatchObject({ status: 'error', code: 'forbidden' });
      const r = await push(owner.token, [
        { opId: 's2', type: 'session.upsert', data: { id: 'ses-2', activity: 'Répétition alto', date: '2026-11-02', startTime: '18:00', location: 'Paroisse' } },
      ]);
      expect(r.data.results[0].status).toBe('applied');
      const m = await push(membre.token, [
        { opId: 's3', type: 'session.upsert', data: { id: 'ses-3', activity: 'X', date: '2026-11-02', startTime: '18:00', location: 'Y' } },
      ]);
      expect(m.data.results[0].code).toBe('forbidden');
    });

    it('validation des champs', async () => {
      const r = await push(owner.token, [{ opId: 'bad1', type: 'session.upsert', data: { id: 'ses-3', activity: 'X', date: '01/11/2026', startTime: '18:00', location: 'Y' } }]);
      expect(r.data.results[0]).toMatchObject({ status: 'error', code: 'invalid_field' });
    });

    it('un membre ne voit ni les coordonnées ni les présences des autres, seulement les siennes', async () => {
      const r = await pull(membre.token);
      const awa = r.data.members.find(m => m.id === 'mem-alto');
      expect(awa).toMatchObject({ name: 'Awa', pupitre_id: 'alto' });
      expect(awa.phone).toBeUndefined();
      expect(r.data.members.find(m => m.id === 'mem-sop').phone).toBe('70000002');
      // Seulement ses propres présences.
      expect(r.data.attendance.map(a => a.member_id)).toEqual(['mem-sop']);
    });

    it('un chef voit tous les membres, leurs coordonnées et les présences', async () => {
      const r = await pull(chef.token);
      expect(r.data.members.find(m => m.id === 'mem-alto').phone).toBe('70000001');
      expect(r.data.members.find(m => m.id === 'mem-sop').phone).toBe('70000002');
      expect(r.data.attendance.map(a => a.member_id).sort()).toEqual(['mem-alto', 'mem-sop']);
    });

    it('tirage différentiel et suppression logique', async () => {
      const snapshot = (await pull(owner.token)).data;
      const { cursor } = snapshot;
      const songVersion = snapshot.songs.find(song => song.id === 'song-1').version;
      const deleted = await push(owner.token, [{ opId: 'del-1', type: 'song.delete', baseVersion: songVersion, data: { id: 'song-1' } }]);
      expect(deleted.data.results[0].status).toBe('applied');
      const r = await pull(owner.token, cursor);
      expect(r.data.members).toEqual([]);
      expect(r.data.songs).toHaveLength(1);
      expect(r.data.songs[0].deleted_at).toBeTruthy();
      expect(r.data.cursor).toBeGreaterThan(cursor);
    });

    it('un conflit de modification ne retire pas les fichiers du chant encore gagnant', async () => {
      const songId = 'song-conflict-keeps-files';
      const key = 'audio/conflictkeep01.mp3';
      await env.FILES.put(key, new Uint8Array([1, 2, 3]));
      const created = await push(owner.token, [{ opId: 'song-conflict-keep-create', type: 'song.upsert', data: {
        id: songId, title: 'Version gagnante', audioKey: key,
      } }]);
      expect(created.data.results[0].status).toBe('applied');
      const baseVersion = created.data.results[0].version;

      const stale = await push(owner.token, [{ opId: 'song-conflict-keep-stale', type: 'song.upsert', baseVersion: 0, data: {
        id: songId, title: 'Modification périmée',
      } }]);
      expect(stale.data.results[0].status).toBe('conflict');
      const file = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(key).first();
      expect(file.state).toBe('active');
      expect(await env.FILES.head(key)).not.toBeNull();
    });

    it('un fichier partagé reste actif lorsqu’un seul de ses chants le remplace', async () => {
      const key = 'audio/sharedmedia001.mp3';
      await env.FILES.put(key, new Uint8Array([7, 8, 9]));
      const first = await push(owner.token, [{ opId: 'shared-file-song-a', type: 'song.upsert', data: {
        id: 'song-shared-a', title: 'Premier chant', audioKey: key,
      } }]);
      const second = await push(owner.token, [{ opId: 'shared-file-song-b', type: 'song.upsert', data: {
        id: 'song-shared-b', title: 'Deuxième chant', audioKey: key,
      } }]);
      expect(first.data.results[0].status).toBe('applied');
      expect(second.data.results[0].status).toBe('applied');

      const replaced = await push(owner.token, [{ opId: 'shared-file-song-a-replace', type: 'song.upsert', baseVersion: first.data.results[0].version, data: {
        id: 'song-shared-a', title: 'Premier chant modifié',
      } }]);
      expect(replaced.data.results[0].status).toBe('applied');
      const file = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(key).first();
      expect(file.state).toBe('active');
      expect(await env.FILES.head(key)).not.toBeNull();
    });

    it('un conflit de suppression ne retire pas les médias du chant', async () => {
      const songId = 'song-delete-conflict-keeps-files';
      const key = 'audio/deleteconflict01.mp3';
      await env.FILES.put(key, new Uint8Array([4, 5, 6]));
      const created = await push(owner.token, [{ opId: 'song-delete-conflict-create', type: 'song.upsert', data: {
        id: songId, title: 'À conserver', audioKey: key,
      } }]);
      expect(created.data.results[0].status).toBe('applied');
      const stale = await push(owner.token, [{ opId: 'song-delete-conflict-stale', type: 'song.delete', baseVersion: 0, data: { id: songId } }]);
      expect(stale.data.results[0].status).toBe('conflict');
      const file = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(key).first();
      expect(file.state).toBe('active');
      expect(await env.FILES.head(key)).not.toBeNull();
    });

    it('une mise à jour des métadonnées d’un chant conserve ses pistes si tracks est omis', async () => {
      const songId = 'song-keep-tracks';
      await env.FILES.put('audio/basse002.mp3', new Uint8Array([1, 2, 3]));
      const created = await push(owner.token, [{ opId: 'song-keep-tracks-create', type: 'song.upsert', data: {
        id: songId, title: 'Chant initial', tracks: [{ voice: 'Basse', audioKey: 'audio/basse002.mp3' }],
      } }]);
      expect(created.data.results[0].status).toBe('applied');
      const baseVersion = created.data.results[0].version;

      const updated = await push(owner.token, [{ opId: 'song-keep-tracks-metadata', type: 'song.upsert', baseVersion, data: {
        id: songId, title: 'Chant renommé',
      } }]);
      expect(updated.data.results[0].status).toBe('applied');
      const { data } = await pull(owner.token, baseVersion);
      const song = data.songs.find(item => item.id === songId);
      expect(song?.title).toBe('Chant renommé');
      expect(song?.tracks).toEqual([{ song_id: songId, voice: 'Basse', audio_key: 'audio/basse002.mp3' }]);
    });

    it('la suppression d’un chant retire aussi ses pistes du pull et permet une reprise idempotente', async () => {
      const songId = 'song-delete-tracks';
      await env.FILES.put('audio/basse003.mp3', new Uint8Array([1, 2, 3]));
      await env.FILES.put('audio/alto003.mp3', new Uint8Array([4, 5, 6]));
      await env.FILES.put('audio/soprano01.mp3', new Uint8Array([7, 8, 9]));
      await env.FILES.put('audio/basse001.mp3', new Uint8Array([10, 11, 12]));
      const created = await push(owner.token, [{ opId: 'song-with-tracks', type: 'song.upsert', data: {
        id: songId, title: 'Chant avec pistes', tracks: [
          { voice: 'Soprano', audioKey: 'audio/soprano01.mp3' },
          { voice: 'Basse', audioKey: 'audio/basse001.mp3' },
        ],
      } }]);
      expect(created.data.results[0].status).toBe('applied');
      const baseVersion = created.data.results[0].version;
      const { cursor } = (await pull(owner.token)).data;

      const deleted = await push(owner.token, [{ opId: 'delete-song-with-tracks', type: 'song.delete', baseVersion, data: { id: songId } }]);
      expect(deleted.data.results[0].status).toBe('applied');
      const tracks = await env.DB.prepare('SELECT voice, audio_key FROM song_tracks WHERE song_id = ?').bind(songId).all();
      expect(tracks.results).toEqual([]);

      // Un renvoi du même opId doit rester idempotent après le nettoyage secondaire.
      const retry = await push(owner.token, [{ opId: 'delete-song-with-tracks', type: 'song.delete', baseVersion, data: { id: songId } }]);
      expect(retry.data.results[0]).toMatchObject({ status: 'applied', replay: true });
      const delta = await pull(owner.token, cursor);
      const tombstone = delta.data.songs.find(song => song.id === songId);
      expect(tombstone?.deleted_at).toBeTruthy();
      expect(tombstone?.tracks || []).toEqual([]);
    });

    it('une mise à jour hors ligne basée sur une ancienne version ne ressuscite pas un membre supprimé', async () => {
      const created = await push(owner.token, [{ opId: 'tombstone-create', type: 'member.upsert', data: {
        id: 'mem-tombstone', name: 'Membre à supprimer', pupitreId: 'basse', phone: '70000099', email: 'ancien@x.test', birthday: '01/01', address: 'Secteur 1', notes: 'Note privée',
      } }]);
      expect(created.data.results[0].status).toBe('applied');
      const oldVersion = created.data.results[0].version;
      const { cursor } = (await pull(owner.token)).data;

      const deleted = await push(owner.token, [{ opId: 'tombstone-delete', type: 'member.delete', baseVersion: oldVersion, data: {
        id: 'mem-tombstone',
      } }]);
      expect(deleted.data.results[0].status).toBe('applied');

      // Un autre appareil qui avait gardé l'ancienne fiche tente de la modifier.
      const stale = await push(owner.token, [{ opId: 'tombstone-stale-edit', type: 'member.upsert', baseVersion: oldVersion, data: {
        id: 'mem-tombstone', name: 'Ancienne modification', pupitreId: 'basse',
      } }]);
      expect(stale.data.results[0].status).toBe('conflict');

      // Le pull différentiel doit transporter le tombstone afin que les autres
      // appareils retirent aussi la fiche de leur cache.
      const delta = await pull(owner.token, cursor);
      const tombstone = delta.data.members.find(row => row.id === 'mem-tombstone');
      expect(tombstone).toBeTruthy();
      expect(tombstone.deleted_at).toBeTruthy();
      const stored = await env.DB.prepare('SELECT name, deleted_at, phone, email, birthday, address, notes, photo_key FROM members WHERE id = ?').bind('mem-tombstone').first();
      expect(stored.name).toBe('Membre à supprimer');
      expect(stored.deleted_at).toBeTruthy();
      expect([stored.phone, stored.email, stored.birthday, stored.address, stored.notes, stored.photo_key]).toEqual([null, null, null, null, null, null]);
    });

    it('type d\'opération inconnu et liste trop longue', async () => {
      const r = await push(owner.token, [{ opId: 'u1', type: 'drop.table', data: {} }]);
      expect(r.data.results[0].code).toBe('unknown_op');
      const many = Array.from({ length: 201 }, (_, i) => ({ opId: `o${i}`, type: 'song.delete', data: { id: 'x' } }));
      expect((await push(owner.token, many)).status).toBe(413);
    });
  });

  describe('Fichiers et réglages', () => {
    const upload = (token, kind, type, bytes) => exports.default.fetch(new Request(`https://api.test/api/files?kind=${kind}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': type }, body: new Uint8Array(bytes),
    }));

    const shareAudio = async (key, id) => push(owner.token, [{ opId: `share-${id}`, type: 'song.upsert', data: {
      id: `song-${id}`, title: `Fichier partagé ${id}`, audioKey: key,
    } }]);

    it('synchronise les photos des membres et les pièces jointes des informations', async () => {
      const photoUpload = await upload(owner.token, 'photo', 'image/png', [1, 2, 3, 4]);
      const { key: photoKey } = await photoUpload.json();
      const docUpload = await upload(owner.token, 'score', 'application/pdf', [37, 80, 68, 70]);
      const { key: fileKey } = await docUpload.json();

      const pushed = await push(owner.token, [
        { opId: 'member-photo-sync', type: 'member.upsert', data: {
          id: 'mem-photo-sync', name: 'Membre avec photo', pupitreId: 'basse', photoKey,
        } },
        { opId: 'information-file-sync', type: 'information.upsert', data: {
          id: 'info-file-sync', category: 'documents', title: 'Document partagé', fileKey,
        } },
      ]);
      expect(pushed.data.results.map(row => row.status)).toEqual(['applied', 'applied']);

      const member = await env.DB.prepare('SELECT photo_key FROM members WHERE id = ?').bind('mem-photo-sync').first();
      const info = await env.DB.prepare('SELECT file_key FROM information_items WHERE id = ?').bind('info-file-sync').first();
      expect(member.photo_key).toBe(photoKey);
      expect(info.file_key).toBe(fileKey);
      const photoState = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(photoKey).first();
      const documentState = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(fileKey).first();
      expect(photoState.state).toBe('active');
      expect(documentState.state).toBe('active');

      const delta = await pull(owner.token);
      expect(delta.data.members.find(row => row.id === 'mem-photo-sync')?.photo_key).toBe(photoKey);
      expect(delta.data.information.find(row => row.id === 'info-file-sync')?.file_key).toBe(fileKey);
    });

    it('un fichier en attente n’est lisible que par son téléverseur avant partage', async () => {
      const uploaded = await upload(owner.token, 'audio', 'audio/webm', [9, 8, 7]);
      const { key } = await uploaded.json();
      const denied = await call('POST', '/api/files/tickets', { token: membre.token, body: { keys: [key] } });
      expect(denied.status).toBe(404);
      const allowed = await call('POST', '/api/files/tickets', { token: owner.token, body: { keys: [key] } });
      expect(allowed.status).toBe(200);
    });

    it('refuse à un autre membre l’accès direct à un dépôt encore pending', async () => {
      const uploaded = await upload(owner.token, 'audio', 'audio/webm', [6, 5, 4]);
      const { key } = await uploaded.json();
      const denied = await exports.default.fetch(new Request(`https://api.test/api/files/${key}`, {
        headers: { Authorization: `Bearer ${membre.token}` },
      }));
      expect(denied.status).toBe(404);
      const allowed = await exports.default.fetch(new Request(`https://api.test/api/files/${key}`, {
        headers: { Authorization: `Bearer ${owner.token}` },
      }));
      expect(allowed.status).toBe(200);
    });

    it('envoi puis lecture d’une partition avec un ticket temporaire limité au fichier', async () => {
      const up = await upload(owner.token, 'score', 'application/pdf', [37, 80, 68, 70]);
      expect(up.status).toBe(201);
      const { key } = await up.json();
      expect((await push(owner.token, [{ opId: 'share-score-ticket', type: 'song.upsert', data: { id: 'song-score-ticket', title: 'Partition partagée', pdfKey: key } }])).data.results[0].status).toBe('applied');
      expect(key).toMatch(/^score\/[a-f0-9]{32}\.pdf$/);
      const anonymousIssue = await call('POST', '/api/files/tickets', { body: { keys: [key] } });
      expect(anonymousIssue.status).toBe(401);
      const issued = await call('POST', '/api/files/tickets', { token: membre.token, body: { keys: [key] } });
      expect(issued.status).toBe(200);
      const ticket = issued.data.tickets[key];
      expect(ticket).toBeTruthy();
      const get = await exports.default.fetch(new Request(`https://api.test/api/files/${key}?ticket=${ticket}`));
      expect(get.status).toBe(200);
      expect(get.headers.get('Cache-Control')).toBe('private, no-store');
      expect(get.headers.get('Referrer-Policy')).toBe('no-referrer');
      expect(JSON.stringify(issued.data)).not.toContain(membre.token);
      expect(get.headers.get('Content-Type')).toBe('application/pdf');
      expect(new Uint8Array(await get.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70]));
      const legacy = await exports.default.fetch(new Request(`https://api.test/api/files/${key}?access_token=${owner.token}`));
      expect(legacy.status).toBe(401);
      const anon = await exports.default.fetch(new Request(`https://api.test/api/files/${key}`));
      expect(anon.status).toBe(401);
    });

    it('renouvelle un ticket existant sans changer son URL', async () => {
      const uploaded = await upload(owner.token, 'audio', 'audio/webm', [1, 2, 3, 4]);
      const { key } = await uploaded.json();
      await shareAudio(key, 'ticket-renew');
      const first = await call('POST', '/api/files/tickets', { token: membre.token, body: { keys: [key] } });
      expect(first.status).toBe(200);
      const ticket = first.data.tickets[key];
      const firstExpiry = first.data.expiresAt;

      // Même expiré, un ticket connu peut être réactivé par son propriétaire
      // authentifié tant que son empreinte est conservée côté serveur.
      await env.DB.prepare('UPDATE file_access_tickets SET expires_at = ? WHERE file_key = ? AND user_id = ?')
        .bind(new Date(Date.now() - 1000).toISOString(), key, membre.id).run();
      const second = await call('POST', '/api/files/tickets', {
        token: membre.token, body: { keys: [key], tickets: { [key]: ticket } },
      });
      expect(second.status).toBe(200);
      expect(second.data.tickets[key]).toBe(ticket);
      expect(Date.parse(second.data.expiresAt)).toBeGreaterThan(Date.parse(firstExpiry));
      const get = await exports.default.fetch(new Request(`https://api.test/api/files/${key}?ticket=${ticket}`));
      expect(get.status).toBe(200);
    });

    it('sert une plage audio avec une réponse HTTP 206', async () => {
      const uploaded = await upload(owner.token, 'audio', 'audio/webm', [10, 20, 30, 40, 50]);
      const { key } = await uploaded.json();
      await shareAudio(key, 'range-audio');
      const issued = await call('POST', '/api/files/tickets', { token: membre.token, body: { keys: [key] } });
      const ticket = issued.data.tickets[key];
      const response = await exports.default.fetch(new Request(`https://api.test/api/files/${key}?ticket=${ticket}`, {
        headers: { Range: 'bytes=1-3' },
      }));
      expect(response.status).toBe(206);
      expect(response.headers.get('Accept-Ranges')).toBe('bytes');
      expect(response.headers.get('Content-Range')).toBe('bytes 1-3/5');
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([20, 30, 40]));
    });

    it('autorise plusieurs téléchargements simultanés avec le même ticket', async () => {
      const file = await (await upload(owner.token, 'audio', 'audio/webm', [4, 5, 6, 7])).json();
      await shareAudio(file.key, 'parallel-audio');
      const issued = await call('POST', '/api/files/tickets', { token: membre.token, body: { keys: [file.key] } });
      const ticket = issued.data.tickets[file.key];
      const responses = await Promise.all(Array.from({ length: 4 }, () =>
        exports.default.fetch(new Request(`https://api.test/api/files/${file.key}?ticket=${ticket}`))));
      expect(responses.map(response => response.status)).toEqual([200, 200, 200, 200]);
      const bodies = await Promise.all(responses.map(response => response.arrayBuffer()));
      for (const body of bodies) expect(new Uint8Array(body)).toEqual(new Uint8Array([4, 5, 6, 7]));
    });

    it('un ticket est limité à sa clé et expire', async () => {
      const a = await (await upload(owner.token, 'audio', 'audio/webm', [1, 2])).json();
      await shareAudio(a.key, 'ticket-key-a');
      const b = await (await upload(owner.token, 'audio', 'audio/webm', [3, 4])).json();
      const issued = await call('POST', '/api/files/tickets', { token: membre.token, body: { keys: [a.key] } });
      expect(issued.status).toBe(200);
      const ticket = issued.data.tickets[a.key];
      expect((await exports.default.fetch(new Request(`https://api.test/api/files/${b.key}?ticket=${ticket}`))).status).toBe(401);
      await env.DB.prepare('UPDATE file_access_tickets SET expires_at = ? WHERE file_key = ?')
        .bind(new Date(Date.now() - 1000).toISOString(), a.key).run();
      expect((await exports.default.fetch(new Request(`https://api.test/api/files/${a.key}?ticket=${ticket}`))).status).toBe(401);
    });


    it('la désactivation révoque définitivement les anciens tickets, même après réactivation', async () => {
      const account = await register('ticket-revoke@chorale.test');
      expect(account.status).toBe(201);
      expect((await call('POST', `/api/admin/users/${account.data.user.id}/approve`, {
        token: owner.token, body: { roles: [{ role: 'membre' }] },
      })).status).toBe(200);
      const login = await call('POST', '/api/auth/login', { body: { email: 'ticket-revoke@chorale.test', password: 'motdepasse1' } });
      const userToken = login.data.token;
      const file = await (await upload(owner.token, 'audio', 'audio/webm', [7, 8, 9])).json();
      await shareAudio(file.key, 'ticket-revoke');
      const issued = await call('POST', '/api/files/tickets', { token: userToken, body: { keys: [file.key] } });
      const oldTicket = issued.data.tickets[file.key];
      const oldUrl = `https://api.test/api/files/${file.key}?ticket=${oldTicket}`;
      expect((await exports.default.fetch(new Request(oldUrl))).status).toBe(200);

      expect((await call('PUT', `/api/admin/users/${account.data.user.id}`, {
        token: owner.token, body: { status: 'disabled' },
      })).status).toBe(200);
      expect((await exports.default.fetch(new Request(oldUrl))).status).toBe(401);
      const ticketRows = await env.DB.prepare('SELECT COUNT(*) AS n FROM file_access_tickets WHERE user_id = ?')
        .bind(account.data.user.id).first();
      expect(ticketRows.n).toBe(0);

      expect((await call('PUT', `/api/admin/users/${account.data.user.id}`, {
        token: owner.token, body: { status: 'active' },
      })).status).toBe(200);
      expect((await exports.default.fetch(new Request(oldUrl))).status).toBe(401);
      const relogin = await call('POST', '/api/auth/login', { body: { email: 'ticket-revoke@chorale.test', password: 'motdepasse1' } });
      const fresh = await call('POST', '/api/files/tickets', { token: relogin.data.token, body: { keys: [file.key] } });
      expect(fresh.status).toBe(200);
      expect(fresh.data.tickets[file.key]).not.toBe(oldTicket);
    });

    it('le collecteur attend les tickets déjà émis et refuse les nouveaux tickets sur un fichier retiré', async () => {
      const file = await (await upload(owner.token, 'audio', 'audio/webm', [11, 22, 33])).json();
      await shareAudio(file.key, 'ticket-retire');
      const issued = await call('POST', '/api/files/tickets', { token: membre.token, body: { keys: [file.key] } });
      const ticket = issued.data.tickets[file.key];
      const sharedSong = await env.DB.prepare('SELECT version FROM songs WHERE id = ?').bind('song-ticket-retire').first();
      await push(owner.token, [{ opId: 'unshare-ticket-retire', type: 'song.delete', baseVersion: sharedSong.version, data: { id: 'song-ticket-retire' } }]);
      const expiredGrace = new Date(Date.now() - 1000).toISOString();
      await env.DB.prepare(`UPDATE file_objects SET state = 'retired', retired_at = ?, delete_after = ? WHERE key = ?`)
        .bind(expiredGrace, expiredGrace, file.key).run();

      const renewal = await call('POST', '/api/files/tickets', {
        token: membre.token, body: { keys: [file.key], tickets: { [file.key]: ticket } },
      });
      expect(renewal.status).toBe(409);
      expect((await exports.default.fetch(new Request(`https://api.test/api/files/${file.key}?ticket=${ticket}`))).status).toBe(200);

      const firstCollection = await collectRetiredFiles(env, 50);
      expect(firstCollection.retained).toBeGreaterThanOrEqual(1);
      expect(await env.FILES.head(file.key)).toBeTruthy();
      const deferred = await env.DB.prepare('SELECT state, delete_after FROM file_objects WHERE key = ?').bind(file.key).first();
      expect(deferred.state).toBe('retired');
      expect(Date.parse(deferred.delete_after)).toBeGreaterThan(Date.now());

      await env.DB.prepare('UPDATE file_access_tickets SET expires_at = ? WHERE file_key = ?')
        .bind(expiredGrace, file.key).run();
      await env.DB.prepare('UPDATE file_objects SET delete_after = ? WHERE key = ?')
        .bind(expiredGrace, file.key).run();
      await collectRetiredFiles(env, 50);
      expect(await env.FILES.head(file.key)).toBeNull();
    });

    it('préserve les dépôts pending anciens qui peuvent encore être référencés par une outbox hors ligne', async () => {
      const file = await (await upload(owner.token, 'audio', 'audio/webm', [31, 32, 33])).json();
      const before = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(file.key).first();
      expect(before.state).toBe('pending');

      const old = new Date(Date.now() - 90 * 86400000).toISOString();
      await env.DB.prepare('UPDATE file_objects SET created_at = ? WHERE key = ?').bind(old, file.key).run();
      await collectRetiredFiles(env, 50);
      expect(await env.FILES.head(file.key)).not.toBeNull();
      const after = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(file.key).first();
      expect(after.state).toBe('pending');
    });

    it('verrouille le rattachement avant le HEAD pour éviter la course avec le collecteur', async () => {
      const key = 'audio/file-reference-race.mp3';
      await env.FILES.put(key, new Uint8Array([41, 42, 43]));
      const past = new Date(Date.now() - 86400000).toISOString();
      await env.DB.prepare(`INSERT INTO file_objects (key, kind, state, created_at, retired_at, delete_after)
        VALUES (?, 'audio', 'retired', ?, ?, ?)`).bind(key, past, past, past).run();

      const racingEnv = {
        DB: env.DB,
        FILES: {
          head: async (requestedKey) => {
            const object = await env.FILES.head(requestedKey);
            await collectRetiredFiles(env, 20);
            return object;
          },
        },
      };
      await assertFileReference(racingEnv, key, 'audio', 'audioKey');
      expect(await env.FILES.head(key)).not.toBeNull();
      const row = await env.DB.prepare('SELECT state FROM file_objects WHERE key = ?').bind(key).first();
      expect(row.state).toBe('pending');
    });

    it('droits et types : un membre ne dépose pas de partition, un type inconnu est refusé', async () => {
      expect((await upload(membre.token, 'score', 'application/pdf', [1])).status).toBe(403);
      expect((await upload(owner.token, 'score', 'text/html', [1])).status).toBe(415);
      expect((await upload(owner.token, 'virus', 'application/pdf', [1])).status).toBe(400);
    });

    it('chant avec partition image et pistes par voix', async () => {
      const a = await (await upload(owner.token, 'audio', 'audio/webm', [1, 2, 3])).json();
      const p = await (await upload(owner.token, 'score', 'image/jpeg', [9])).json();
      const r = await push(owner.token, [{ opId: 'song-files-1', type: 'song.upsert', data: {
        id: 'song-files', title: 'Kyrie', pdfKey: p.key, scoreType: 'image', tracks: [{ voice: 'Soprano', audioKey: a.key }] } }]);
      expect(r.data.results[0].status).toBe('applied');
      const song = (await pull(membre.token)).data.songs.find(s => s.id === 'song-files');
      expect(song.score_type).toBe('image');
      expect(song.pdf_key).toBe(p.key);
      expect(song.tracks).toEqual([{ song_id: 'song-files', voice: 'Soprano', audio_key: a.key }]);
      const bad = await push(owner.token, [{ opId: 'song-files-2', type: 'song.upsert', data: { id: 'song-bad', title: 'X', pdfKey: '../../etc' } }]);
      expect(bad.data.results[0].status).toBe('error');
    });


    it('refuse une référence R2 inexistante ou d’un mauvais type', async () => {
      const missing = await push(owner.token, [{ opId: 'song-missing-r2', type: 'song.upsert', data: {
        id: 'song-missing-r2', title: 'Fichier absent', pdfKey: 'score/absent0001.pdf',
      } }]);
      expect(missing.data.results[0]).toMatchObject({ status: 'error', code: 'file_not_found' });

      const wrongKind = await push(owner.token, [{ opId: 'song-wrong-kind-r2', type: 'song.upsert', data: {
        id: 'song-wrong-kind-r2', title: 'Mauvais espace', pdfKey: 'audio/fichier0001.mp3',
      } }]);
      expect(wrongKind.data.results[0]).toMatchObject({ status: 'error', code: 'invalid_file_reference' });
      const row = await env.DB.prepare('SELECT id FROM songs WHERE id IN (?, ?)').bind('song-missing-r2', 'song-wrong-kind-r2').all();
      expect(row.results).toHaveLength(0);
    });

    it('opId identique envoyé simultanément : une seule exécution est réservée', async () => {
      const op = { opId: 'same-opid-concurrent-1', type: 'member.upsert', data: {
        id: 'mem-opid-once', name: 'Membre unique', pupitreId: 'basse',
      } };
      const [a, b] = await Promise.all([push(owner.token, [op]), push(owner.token, [op])]);
      const statuses = [a.data.results[0].status, b.data.results[0].status];
      // Une réponse « applied » avec replay: true renvoie le résultat mémorisé, sans nouvelle exécution.
      expect([a.data.results[0], b.data.results[0]].filter(x => x.status === 'applied' && !x.replay).length).toBeLessThanOrEqual(1);
      expect(statuses.every(x => ['applied', 'processing'].includes(x))).toBe(true);

      // Une nouvelle tentative doit retrouver le résultat mémorisé, sans réappliquer l'opération.
      const retry = await push(owner.token, [op]);
      expect(['applied', 'processing']).toContain(retry.data.results[0].status);
      const rows = await env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE id = ?').bind('mem-opid-once').first();
      expect(rows.n).toBe(1);
    });

    it('deux changements simultanés du nom du chœur : une seule écriture gagne', async () => {
      const baseVersion = (await pull(owner.token)).data.settingsVersions.choir_name;
      const [a, b] = await Promise.all([
        push(owner.token, [{ opId: 'race-settings-a', type: 'settings.set', baseVersion, data: { key: 'choir_name', value: 'Nom simultané A' } }]),
        push(owner.token, [{ opId: 'race-settings-b', type: 'settings.set', baseVersion, data: { key: 'choir_name', value: 'Nom simultané B' } }]),
      ]);
      const results = [a.data.results[0], b.data.results[0]];
      expect(results.filter(r => r.status === 'applied')).toHaveLength(1);
      expect(results.filter(r => r.status === 'conflict')).toHaveLength(1);
      const latest = await pull(membre.token);
      expect(['Nom simultané A', 'Nom simultané B']).toContain(latest.data.settings.choir_name);
      expect(latest.data.settingsVersions.choir_name).toBe(results.find(r => r.status === 'applied').version);
      // Rétablir la valeur initiale pour ne pas rendre les tests suivants dépendants de la course.
      await push(owner.token, [{ opId: 'race-settings-restore', type: 'settings.set', baseVersion: latest.data.settingsVersions.choir_name,
        data: { key: 'choir_name', value: 'Grand Chœur Polyphonique' } }]);
    });

    it('paramètres du chœur : la première écriture serveur gagne en cas de version périmée', async () => {
      const initial = await pull(owner.token);
      const baseVersion = initial.data.settingsVersions.choir_name;
      const first = await push(owner.token, [{ opId: 'settings-first-wins-1', type: 'settings.set', baseVersion,
        data: { key: 'choir_name', value: 'Nom gagnant' } }]);
      expect(first.data.results[0].status).toBe('applied');
      const second = await push(owner.token, [{ opId: 'settings-first-wins-2', type: 'settings.set', baseVersion,
        data: { key: 'choir_name', value: 'Nom périmé' } }]);
      expect(second.data.results[0].status).toBe('conflict');
      const latest = await pull(membre.token);
      expect(latest.data.settings.choir_name).toBe('Nom gagnant');
      expect(latest.data.settingsVersions.choir_name).toBe(first.data.results[0].version);
      // Rétablir la valeur initiale pour que le test suivant ne dépende pas de celui-ci.
      const restored = await push(owner.token, [{ opId: 'settings-first-wins-restore', type: 'settings.set', baseVersion: first.data.results[0].version,
        data: { key: 'choir_name', value: 'Grand Chœur Polyphonique' } }]);
      expect(restored.data.results[0].status).toBe('applied');
    });

    it('nom et logo du chœur : modifiables par le responsable, lus par tous', async () => {
      const before = await pull(membre.token);
      expect(before.data.settings.choir_name).toBe('Grand Chœur Polyphonique');
      const logo = await (await upload(owner.token, 'logo', 'image/png', [5])).json();
      const r = await push(owner.token, [
        { opId: 'set-1', type: 'settings.set', baseVersion: before.data.settingsVersions.choir_name, data: { key: 'choir_name', value: 'Chœur de test' } },
        { opId: 'set-2', type: 'settings.set', baseVersion: before.data.settingsVersions.choir_logo, data: { key: 'choir_logo', value: logo.key } },
      ]);
      expect(r.data.results.map(x => x.status)).toEqual(['applied', 'applied']);
      const after = await pull(membre.token);
      expect(after.data.settings).toEqual({ choir_name: 'Chœur de test', choir_logo: logo.key });
      const denied = await push(membre.token, [{ opId: 'set-3', type: 'settings.set', baseVersion: after.data.settingsVersions.choir_name, data: { key: 'choir_name', value: 'Pirate' } }]);
      expect(denied.data.results[0].code).toBe('forbidden');
    });
  });

  describe('HTTP', () => {
    it('CORS : seule l\'origine autorisée est renvoyée', async () => {
      const ok = await call('GET', '/api/health', { origin: 'https://app.test' });
      const ko = await call('GET', '/api/health', { origin: 'https://evil.test' });
      expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('https://app.test');
      expect(ko.headers.get('Access-Control-Allow-Origin')).toBeNull();
    });

    it('route inconnue et mauvaise méthode', async () => {
      expect((await call('GET', '/api/nope')).status).toBe(404);
      expect((await call('DELETE', '/api/sync', { token: owner.token })).status).toBe(405);
    });

    it('JSON invalide', async () => {
      const res = await exports.default.fetch(new Request('https://api.test/api/auth/login', { method: 'POST', body: '{oops' }));
      expect(res.status).toBe(400);
    });
  });
  describe('modules fonctionnels et propriété', () => {
    it('permet à un rôle Bureau de publier une information avec une pièce jointe sans accès au répertoire', async () => {
      const account = await register('bureau-publication@chorale.test');
      expect(account.status).toBe(201);
      const approved = await call('POST', `/api/admin/users/${account.data.user.id}/approve`, {
        token: owner.token, body: { roles: [{ role: 'bureau' }] },
      });
      expect(approved.status).toBe(200);
      const uploaded = await exports.default.fetch(new Request('https://api.test/api/files?kind=score', {
        method: 'POST', headers: { Authorization: `Bearer ${account.data.token}`, 'Content-Type': 'application/pdf' }, body: new Uint8Array([37, 80, 68, 70]),
      }));
      expect(uploaded.status).toBe(201);
      const { key } = await uploaded.json();
      const published = await push(account.data.token, [{ opId: 'bureau-info-publication', type: 'information.upsert', data: {
        id: 'bureau-info', category: 'documents', title: 'Document du bureau', body: 'À consulter', fileKey: key,
      } }]);
      expect(published.data.results[0].status).toBe('applied');
      expect((await call('GET', '/api/admin/users', { token: account.data.token })).status).toBe(403);
      const shared = await pull(membre.token);
      expect(shared.data.information.some(item => item.id === 'bureau-info' && item.file_key === key)).toBe(true);
    });

    it('synchronise les alertes lues par compte', async () => {
      const initial = await call('GET', '/api/alerts/read', { token: membre.token });
      expect(initial.status).toBe(200);
      expect(initial.data.readIds).toEqual([]);
      const saved = await call('POST', '/api/alerts/read', { token: membre.token, body: { readIds: ['session:ses-1', 'birthday:mem-sop:2026'] } });
      expect(saved.status).toBe(200);
      const loaded = await call('GET', '/api/alerts/read', { token: membre.token });
      expect(loaded.data.readIds).toContain('session:ses-1');
      expect(loaded.data.readIds).toContain('birthday:mem-sop:2026');
      const otherAccount = await call('GET', '/api/alerts/read', { token: chef.token });
      expect(otherAccount.data.readIds).toEqual([]);
    });

    it('chiffre un payload Web Push avec les clés ECDH du navigateur', async () => {
      const receiver = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
      const rawPublic = new Uint8Array(await crypto.subtle.exportKey('raw', receiver.publicKey));
      const toBase64Url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
      const auth = crypto.getRandomValues(new Uint8Array(16));
      const encrypted = await encryptPayload({ p256dh: toBase64Url(rawPublic), auth: toBase64Url(auth) }, { title: 'MyChord', body: 'Test' });
      expect(encrypted.length).toBeGreaterThan(21 + 65 + 16);
      expect(encrypted[20]).toBe(65);
    });

    it('signe un jeton VAPID ES256 vérifiable', async () => {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
      const token = await vapidToken('https://fcm.googleapis.com/fcm/send/test', {
        VAPID_PRIVATE_JWK: JSON.stringify(privateJwk), VAPID_SUBJECT: 'mailto:test@example.org',
      });
      const [header, payload, signature] = token.split('.');
      const bytes = Uint8Array.from(atob(signature.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - signature.length % 4) % 4)), c => c.charCodeAt(0));
      const valid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, bytes, new TextEncoder().encode(`${header}.${payload}`));
      expect(valid).toBe(true);
      expect(JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - payload.length % 4) % 4))).aud).toBe('https://fcm.googleapis.com');
    });

    it('enregistre et retire un abonnement Web Push lié au compte', async () => {
      const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
      const publicBytes = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
      const authBytes = crypto.getRandomValues(new Uint8Array(16));
      const encode = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
      const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/fake-endpoint', keys: { p256dh: encode(publicBytes), auth: encode(authBytes) } };
      const saved = await call('POST', '/api/push/subscription', { token: membre.token, body: { subscription } });
      expect(saved.status).toBe(200);
      const row = await env.DB.prepare('SELECT user_id FROM push_subscriptions WHERE endpoint = ?').bind(subscription.endpoint).first();
      expect(row.user_id).toBe(membre.id);
      const removed = await call('DELETE', '/api/push/subscription', { token: membre.token, body: { endpoint: subscription.endpoint } });
      expect(removed.status).toBe(200);
      const after = await env.DB.prepare('SELECT 1 FROM push_subscriptions WHERE endpoint = ?').bind(subscription.endpoint).first();
      expect(after).toBeNull();
    });

    it('refuse les endpoints Web Push arbitraires et signale une configuration VAPID absente', async () => {
      const rejected = await call('POST', '/api/push/subscription', { token: owner.token, body: { subscription: {
        endpoint: 'https://evil.example/collect', keys: { p256dh: 'AAAA', auth: 'AAAA' },
      } } });
      expect(rejected.status).toBe(400);
      expect(rejected.data.error).toBe('invalid_push_subscription');
      const key = await call('GET', '/api/push/public-key');
      expect(key.status).toBe(503);
      expect(key.data.error).toBe('push_unavailable');
    });

    it('le statut Super Administrateur donne aussi les permissions futures sans limitation de section', () => {
      const context = { roles: [{ role_id: 'superadmin' }], permissions: [], member: null, pupitre: null };
      expect(canPermission(context, 'future.module.manage')).toBe(true);
      expect(canPermission(context, 'attendance.edit', { section: 'ouaga', pupitre: 'basse' })).toBe(true);
    });

    it('revendique une seule fois le statut Super Administrateur et le protège', async () => {
      const secret = 'test-only-bootstrap-secret-with-more-than-32-characters';
      const claimed = await call('POST', '/api/admin/bootstrap-superadmin', { token: owner.token, body: { secret } });
      expect(claimed.status).toBe(200);
      expect(claimed.data.ok).toBe(true);
      await env.DB.prepare("INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES ('bureau', 'future.module.manage')").run();
      const me = await call('GET', '/api/auth/me', { token: owner.token });
      expect(me.data.user.roles.some(role => role.role_id === 'superadmin')).toBe(true);
      expect(me.data.user.permissions).toContain('information.publish');
      expect(me.data.user.permissions).toContain('future.module.manage');
      const repeated = await call('POST', '/api/admin/bootstrap-superadmin', { token: owner.token, body: { secret } });
      expect(repeated.status).toBe(200);
      expect(repeated.data.alreadyOwner).toBe(true);
      const selfEdit = await call('PUT', `/api/admin/users/${owner.id}`, { token: owner.token, body: { status: 'disabled' } });
      expect(selfEdit.status).toBe(403);
      expect(selfEdit.data.error).toBe('superadmin_protected');
      const createdMember = await push(owner.token, [{ opId: 'superadmin-self-member', type: 'member.upsert', data: { id: 'mem-owner', name: 'Propriétaire', pupitreId: 'basse', sectionId: 'bobo' } }]);
      expect(createdMember.data.results[0].status).toBe('applied');
      const selfLink = await call('PUT', `/api/admin/users/${owner.id}`, { token: owner.token, body: { memberId: 'mem-owner' } });
      expect(selfLink.status).toBe(200);
      const linkedMe = await call('GET', '/api/auth/me', { token: owner.token });
      expect(linkedMe.data.user.memberId).toBe('mem-owner');
      const assign = await call('PUT', `/api/admin/users/${membre.id}`, { token: owner.token, body: { roles: [{ role: 'superadmin' }] } });
      expect(assign.status).toBe(403);
      expect(assign.data.error).toBe('superadmin_reserved');
      await expect(env.DB.prepare("DELETE FROM user_roles WHERE user_id = ? AND role_id = 'superadmin'").bind(owner.id).run()).rejects.toThrow();
    });
  });

  describe('réinitialisation de mot de passe et Google OAuth', () => {
    it('signale les fournisseurs non configurés puis réinitialise un mot de passe via code responsable', async () => {
      const providers = await call('GET', '/api/auth/providers');
      expect(providers.status).toBe(200);
      expect(providers.data).toEqual({ google: false, emailReset: false });

      const unconfiguredForgot = await call('POST', '/api/auth/forgot-password', { body: { email: 'membre@chorale.test' } });
      expect(unconfiguredForgot.status).toBe(503);
      expect(unconfiguredForgot.data.error).toBe('email_unavailable');

      // Un simple membre ne peut pas générer un code de réinitialisation pour un autre compte.
      const forbidden = await call('POST', `/api/admin/users/${chef.id}/reset-password`, { token: membre.token });
      expect(forbidden.status).toBe(403);

      // Le responsable génère un code de réinitialisation à usage unique pour membre.
      const issued = await call('POST', `/api/admin/users/${membre.id}/reset-password`, { token: owner.token });
      expect(issued.status).toBe(200);
      expect(issued.data.resetCode).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/);

      // Ancien jeton encore valide avant usage du code.
      expect((await call('GET', '/api/auth/me', { token: membre.token })).status).toBe(200);

      // Mauvais code refusé.
      const badReset = await call('POST', '/api/auth/reset-password', {
        body: { email: 'membre@chorale.test', code: 'AAAA-BBBB-CCCC-DDDD', newPassword: 'nouveau-mot-de-passe' },
      });
      expect(badReset.status).toBe(400);

      // Bon code (insensible à la casse / tirets) accepté, ancien jeton révoqué, code non réutilisable.
      const okReset = await call('POST', '/api/auth/reset-password', {
        body: { email: 'membre@chorale.test', code: issued.data.resetCode.toLowerCase().replaceAll('-', ' '), newPassword: 'nouveau-mot-de-passe' },
      });
      expect(okReset.status).toBe(200);
      expect((await call('GET', '/api/auth/me', { token: membre.token })).status).toBe(401);

      const reuse = await call('POST', '/api/auth/reset-password', {
        body: { email: 'membre@chorale.test', code: issued.data.resetCode, newPassword: 'autre-mot-de-passe' },
      });
      expect(reuse.status).toBe(400);

      // Connexion avec le nouveau mot de passe puis changement autonome dans le profil.
      const reLogin = await call('POST', '/api/auth/login', {
        body: { email: 'membre@chorale.test', password: 'nouveau-mot-de-passe' },
      });
      expect(reLogin.status).toBe(200);
      membre.token = reLogin.data.token;

      const wrongCurrent = await call('POST', '/api/auth/change-password', {
        token: membre.token, body: { currentPassword: 'faux', newPassword: 'encore-un-mot-de-passe' },
      });
      expect(wrongCurrent.status).toBe(401);

      const changed = await call('POST', '/api/auth/change-password', {
        token: membre.token, body: { currentPassword: 'nouveau-mot-de-passe', newPassword: 'motdepasse-profil-1' },
      });
      expect(changed.status).toBe(200);
      expect(changed.data.user.hasPassword).toBe(true);
      expect((await call('GET', '/api/auth/me', { token: membre.token })).status).toBe(200);
    });

    it('envoie un code de réinitialisation par e-mail via Resend et complète la réinitialisation', async () => {
      const originalFetch = globalThis.fetch;
      let sentEmail = null;
      globalThis.fetch = async (url, init) => {
        if (String(url) === 'https://api.resend.com/emails') {
          sentEmail = JSON.parse(init.body);
          return new Response(JSON.stringify({ id: 'email_123' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return originalFetch(url, init);
      };
      try {
        const res = await handleForgotPassword(
          { ...env, RESEND_API_KEY: 're_test_key', EMAIL_FROM: 'MyChord <noreply@mychord.test>' },
          new Request('https://api.test/api/auth/forgot-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: 'https://app.test', 'CF-Connecting-IP': '198.51.100.42' },
            body: JSON.stringify({ email: 'chef@chorale.test' }),
          }),
        );
        expect(res.status).toBe(200);
        expect(sentEmail).toBeTruthy();
        expect(sentEmail.to).toEqual(['chef@chorale.test']);
        const match = sentEmail.text.match(/([2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4})/);
        expect(match).toBeTruthy();

        const completed = await call('POST', '/api/auth/reset-password', {
          body: { email: 'chef@chorale.test', code: match[1], newPassword: 'chef-reset-password' },
        });
        expect(completed.status).toBe(200);
        const login = await call('POST', '/api/auth/login', {
          body: { email: 'chef@chorale.test', password: 'chef-reset-password' },
        });
        expect(login.status).toBe(200);
        chef.token = login.data.token;
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('gère le flux Google OAuth complet (PKCE, vérification JWKS RS256 et échange de session)', async () => {
      const unconfigured = await call('GET', '/api/auth/google/start?origin=https://app.test');
      expect(unconfigured.status).toBe(503);
      expect(unconfigured.data.error).toBe('google_unavailable');

      const rsa = await crypto.subtle.generateKey(
        { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
        true, ['sign', 'verify'],
      );
      const pubJwk = await crypto.subtle.exportKey('jwk', rsa.publicKey);
      const b64uStr = (obj) => {
        const bytes = new TextEncoder().encode(JSON.stringify(obj));
        return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
      };
      const header = b64uStr({ alg: 'RS256', typ: 'JWT', kid: 'test-kid-1' });
      const payload = b64uStr({
        iss: 'https://accounts.google.com',
        aud: 'google-client.test',
        sub: 'google-sub-999',
        email: 'google.choriste@chorale.test',
        email_verified: true,
        name: 'Choriste Google',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      const sigBytes = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', rsa.privateKey, new TextEncoder().encode(`${header}.${payload}`));
      const sig = btoa(String.fromCharCode(...new Uint8Array(sigBytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
      const idToken = `${header}.${payload}.${sig}`;

      const googleEnv = { ...env, GOOGLE_CLIENT_ID: 'google-client.test', GOOGLE_CLIENT_SECRET: 'google-secret' };
      const startRes = await handleGoogleStart(
        googleEnv,
        new Request('https://api.test/api/auth/google/start?origin=https://app.test&pupitre=soprano&section=ouaga', {
          headers: { 'CF-Connecting-IP': '198.51.100.77' },
        }),
        new URL('https://api.test/api/auth/google/start?origin=https://app.test&pupitre=soprano&section=ouaga'),
      );
      expect(startRes.status).toBe(302);
      const authRedirect = new URL(startRes.headers.get('Location'));
      expect(authRedirect.origin).toBe('https://accounts.google.com');
      const state = authRedirect.searchParams.get('state');
      expect(state).toBeTruthy();

      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (url) => {
        if (String(url) === 'https://oauth2.googleapis.com/token') {
          return new Response(JSON.stringify({ id_token: idToken }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (String(url) === 'https://www.googleapis.com/oauth2/v3/certs') {
          return new Response(JSON.stringify({ keys: [{ ...pubJwk, kid: 'test-kid-1', use: 'sig', alg: 'RS256' }] }), {
            status: 200, headers: { 'Content-Type': 'application/json' },
          });
        }
        return originalFetch(url);
      };
      try {
        const cbUrl = new URL(`https://api.test/api/auth/google/callback?code=auth_code_1&state=${encodeURIComponent(state)}`);
        const cbRes = await handleGoogleCallback(googleEnv, new Request(cbUrl.toString()), cbUrl);
        expect(cbRes.status).toBe(302);
        const appBack = new URL(cbRes.headers.get('Location'));
        expect(appBack.origin).toBe('https://app.test');
        const exchangeCode = new URLSearchParams(appBack.hash.slice(1)).get('oauth_code');
        expect(exchangeCode).toBeTruthy();

        const exRes = await handleGoogleExchange(
          googleEnv,
          new Request('https://api.test/api/auth/google/exchange', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.77' },
            body: JSON.stringify({ code: exchangeCode }),
          }),
        );
        expect(exRes.status).toBe(200);
        const exData = await exRes.json();
        expect(exData.token).toBeTruthy();
        expect(exData.user).toMatchObject({
          email: 'google.choriste@chorale.test',
          displayName: 'Choriste Google',
          status: 'pending',
          hasPassword: false,
          hasGoogle: true,
          requestedPupitre: 'soprano',
          requestedSection: 'ouaga',
        });

        // Le code d'échange est à usage unique.
        const replay = await call('POST', '/api/auth/google/exchange', { body: { code: exchangeCode } });
        expect(replay.status).toBe(400);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

});
