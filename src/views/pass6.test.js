// Sixième passe : teinte des cartes Historique, formes du lecteur, compteur de la cloche.
import { activityTone } from './HistoryView';
import { nextPlayerSize } from './IslandPlayer';
import { buildAlerts, countUnread } from './AlertsView';

describe('cartes Historique', () => {
  it('teinte selon l’activité', () => {
    expect(activityTone('Répétition hebdomadaire')).toBe('rehearsal');
    expect(activityTone('repetition par pupitre')).toBe('rehearsal');
    expect(activityTone('Concert de Noël')).toBe('concert');
    expect(activityTone('Messe dominicale')).toBe('other');
    expect(activityTone()).toBe('other');
  });
});

describe('lecteur en îlot', () => {
  it('passe par ses trois formes au toucher, puis revient à la forme ouverte', () => {
    expect(nextPlayerSize('full')).toBe('mid');
    expect(nextPlayerSize('mid')).toBe('mini');
    expect(nextPlayerSize('mini')).toBe('full');
    expect(nextPlayerSize(undefined)).toBe('full');
  });
});

describe('cloche des alertes', () => {
  const now = new Date(2026, 11, 4, 12, 0);
  const sessions = [
    { id: 's1', activityName: 'Répétition', date: '2026-12-01', attendances: {} },
    { id: 's2', activityName: 'Concert', date: '2026-11-28', attendances: {} },
  ];
  const members = [{ id: 'm1', name: 'Awa', birthday: '06/12' }];
  const pending = [{ uid: 'p1', name: 'Issa', requestedAt: '2026-12-03T10:00:00Z' }];

  it('compte les alertes non lues, demandes d’adhésion comprises pour un responsable', () => {
    const alerts = buildAlerts({ sessions, members, pendingMembers: pending, isAdmin: true, now });
    expect(alerts.map(a => a.kind).sort()).toEqual(['birthday', 'pending', 'session', 'session']);
    expect(countUnread(alerts, new Set())).toBe(4);
    expect(countUnread(alerts, new Set(['session:s1', 'pending:p1']))).toBe(2);
    expect(countUnread(alerts, new Set(alerts.map(a => a.id)))).toBe(0);
  });

  it('ne compte pas les demandes d’adhésion pour un choriste', () => {
    const alerts = buildAlerts({ sessions, members, pendingMembers: pending, isAdmin: false, now });
    expect(countUnread(alerts, new Set())).toBe(3);
  });
});
