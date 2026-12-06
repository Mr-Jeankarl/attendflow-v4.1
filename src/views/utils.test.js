import { escapeHtml, filterSessionsByPeriod, sessionCounts, sortSessionsDesc, parseSessionDate } from './utils';
import { buildAlerts } from './AlertsView';

const session = (id, date, attendances = {}, punctuality = {}) => ({ id, date, startTime: '19:00', attendances, punctuality });

test('sessionCounts ne compte que les statuts enregistrés', () => {
  const c = sessionCounts(session('s', '2026-11-24', { a: 'present', b: 'present', c: 'justified', d: 'unjustified', e: null }, { b: 'late' }));
  expect(c).toMatchObject({ onTime: 1, late: 1, present: 2, justified: 1, unjustified: 1, recorded: 4 });
});

test('les séances sont triées de la plus récente à la plus ancienne', () => {
  const sorted = sortSessionsDesc([session('a', '2026-10-01'), session('b', '2026-11-20'), session('c', '2026-11-03')]);
  expect(sorted.map(s => s.id)).toEqual(['b', 'c', 'a']);
});

test('parseSessionDate lit la date en heure locale', () => {
  const d = parseSessionDate(session('a', '2026-03-05'));
  expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 5, 19]);
});

test('filtre de période', () => {
  const now = new Date(2026, 11, 1, 20, 0);
  const list = [session('recent', '2026-11-20'), session('old', '2026-06-01'), session('lastYear', '2025-12-20'), session('future', '2026-12-20')];
  expect(filterSessionsByPeriod(list, '30', now).map(s => s.id)).toEqual(['recent']);
  expect(filterSessionsByPeriod(list, 'year', now).map(s => s.id)).toEqual(['recent', 'old', 'future']);
  expect(filterSessionsByPeriod(list, 'all', now)).toHaveLength(4);
});

test('escapeHtml neutralise le HTML saisi', () => {
  expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  expect(escapeHtml(undefined)).toBe('');
});

describe('buildAlerts', () => {
  const now = new Date(2026, 11, 1, 18, 0);
  const members = [
    { id: 'm1', name: 'Salimata', birthday: '03/12' },
    { id: 'm2', name: 'Issouf', birthday: '30/05' },
  ];
  const sessions = [
    session('s1', '2026-11-24', { m1: 'present', m2: 'unjustified' }),
    session('s2', '2026-11-17', { m1: 'present', m2: 'unjustified' }),
  ];

  test('anniversaire proche, séances récentes et suivi neutre pour un administrateur', () => {
    const alerts = buildAlerts({ sessions, members, pendingMembers: [{ uid: 'p1', name: 'Jean' }], isAdmin: true, now });
    const kinds = alerts.map(a => a.kind);
    expect(kinds).toContain('birthday');
    expect(kinds.filter(k => k === 'session')).toHaveLength(2);
    expect(kinds).toContain('pending');
    const followup = alerts.find(a => a.kind === 'followup');
    expect(followup).toBeDefined();
    // Le suivi d'assiduité ne nomme personne.
    expect(followup.body).not.toMatch(/Issouf/);
    expect(alerts.find(a => a.kind === 'birthday').title).toMatch(/Salimata/);
  });

  test('un membre non administrateur ne voit ni demandes ni suivi', () => {
    const alerts = buildAlerts({ sessions, members, pendingMembers: [{ uid: 'p1', name: 'Jean' }], isAdmin: false, now });
    expect(alerts.some(a => a.kind === 'pending' || a.kind === 'followup')).toBe(false);
  });
});

describe('périodes d’export', () => {
  const { periodRange, sessionsInRange, timeRange } = require('./utils');
  const now = new Date(2026, 11, 4, 10, 0);
  const list = [session('a', '2026-12-01'), session('b', '2026-11-20'), session('c', '2026-09-10'), session('d', '2025-12-24')];
  const ids = (key, extra = {}) => sessionsInRange(list, periodRange(key, { now, ...extra })).map(s => s.id);

  test('préréglages', () => {
    expect(ids('month')).toEqual(['a']);
    expect(ids('30')).toEqual(['a', 'b']);
    expect(ids('90')).toEqual(['a', 'b', 'c']);
    expect(ids('year')).toEqual(['a', 'b', 'c']);
    expect(ids('all')).toEqual(['a', 'b', 'c', 'd']);
  });
  test('dates précises, bornes incluses et inversées si besoin', () => {
    expect(ids('custom', { from: '2026-11-20', to: '2026-12-01' })).toEqual(['a', 'b']);
    expect(ids('custom', { from: '2026-12-01', to: '2026-11-20' })).toEqual(['a', 'b']);
    expect(ids('custom', { from: '2026-09-01' })).toEqual(['a', 'b', 'c']);
    expect(periodRange('custom', { from: '2026-11-20', to: '2026-12-01', now }).label).toMatch(/^du 20 novembre 2026 au 1/);
  });
  test('horaire à la française', () => {
    expect(timeRange({ startTime: '19:00', endTime: '21:30' })).toBe('19h00 – 21h30');
    expect(timeRange({ startTime: '08:05' })).toBe('8h05');
  });
});
