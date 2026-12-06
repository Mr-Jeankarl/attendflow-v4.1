import React, { useEffect, useMemo, useState } from 'react';
import { parseSessionDate, sortSessionsDesc } from './utils';
import { uiLocale } from '../i18n';
import { LineIcon } from './LineIcons';
import EmptyState from '../components/EmptyState';

// Icône au trait selon le type d'alerte (le champ icon reste pour les tests et les anciennes données).
const ALERT_ICONS = { session: 'clock', birthday: 'gift', pending: 'userPlus', followup: 'alert' };

// Les alertes sont dérivées des données existantes (séances, anniversaires,
// demandes d'adhésion, suivi d'assiduité). Les lectures sont conservées par compte
// sur l'appareil et synchronisées avec le serveur lorsque le réseau est disponible.
const READ_KEY = 'mychord_alerts_read';
const DAY = 86400000;

// Signal envoyé quand des alertes sont marquées comme lues, pour que la cloche de l'en-tête se mette à jour.
const READ_EVENT = 'mychord-alerts-read';

const loadRead = (userId) => {
  try { return new Set(JSON.parse(localStorage.getItem(`${READ_KEY}:${userId || 'anonymous'}`) || '[]')); } catch { return new Set(); }
};

const nextBirthday = (birthday, now) => {
  const match = /^(\d{1,2})\/(\d{1,2})/.exec(birthday || '');
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let date = new Date(now.getFullYear(), month, day);
  if (date < today) date = new Date(now.getFullYear() + 1, month, day);
  return date;
};

export function buildAlerts({ sessions, members, pendingMembers, isAdmin, canViewAttendance = isAdmin, now = new Date() }) {
  const alerts = [];
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  sortSessionsDesc(sessions).forEach(session => {
    const date = parseSessionDate(session);
    if (!date || now - date > 30 * DAY || date > now) return;
    alerts.push({
      id: `session:${session.id}`,
      kind: 'session',
      icon: '◷',
      tone: 'violet',
      title: session.activityName || 'Séance enregistrée',
      body: `Séance du ${date.toLocaleDateString(uiLocale(), { day: 'numeric', month: 'long' })}${session.location ? ` · ${session.location}` : ''}`,
      date,
      target: { type: 'session', session },
    });
  });

  members.forEach(member => {
    const date = nextBirthday(member.birthday, now);
    if (!date || date - startOfToday > 7 * DAY) return;
    const isToday = date.getTime() === startOfToday.getTime();
    alerts.push({
      id: `birthday:${member.id}:${date.getFullYear()}`,
      kind: 'birthday',
      icon: '✿',
      tone: 'orange',
      title: isToday ? `Anniversaire aujourd’hui : ${member.name}` : `Anniversaire à venir : ${member.name}`,
      body: date.toLocaleDateString(uiLocale(), { weekday: 'long', day: 'numeric', month: 'long' }),
      // Classement : un anniversaire à venir apparaît comme une nouvelle du jour.
      date: isToday ? date : startOfToday,
      target: { type: 'member', member },
    });
  });

  if (isAdmin) {
    pendingMembers.forEach(pending => {
      const date = pending.requestedAt ? new Date(pending.requestedAt) : now;
      alerts.push({
        id: `pending:${pending.uid || pending.email}`,
        kind: 'pending',
        important: true,
        icon: '♙',
        tone: 'turquoise',
        title: 'Nouvelle demande d’adhésion',
        body: `${pending.name || 'Une personne'} souhaite rejoindre le chœur.`,
        date,
        target: { type: 'settings', panel: 'access' },
      });
    });

  }

  // Suivi d'assiduité : réservé aux personnes ayant le droit de lire les présences.
  // Le serveur ne transmet aux chefs que les pointages de leur périmètre.
  if (canViewAttendance) {
    const recent = sortSessionsDesc(sessions).slice(0, 3);
    if (recent.length >= 2) {
      const flagged = members.filter(member =>
        recent.filter(s => s.attendances?.[member.id] === 'unjustified').length >= 2);
      if (flagged.length) {
        alerts.push({
          id: `followup:${recent.map(s => s.id).join('-')}`,
          kind: 'followup',
          important: true,
          icon: '◎',
          tone: 'red',
          title: 'Suivi d’assiduité',
          body: 'Un suivi individuel pourrait nécessiter votre attention. Consultez les statistiques pour évaluer la situation.',
          date: parseSessionDate(recent[0]) || now,
          target: { type: 'view', view: 'stats' },
        });
      }
    }
  }

  return alerts.sort((a, b) => b.date - a.date);
}

export const countUnread = (alerts, read) => alerts.filter(alert => !read.has(alert.id)).length;

// Nombre d'alertes non lues, pour la cloche de l'en-tête : mêmes alertes et mêmes lectures que la page Alertes.
export function useUnreadAlertCount({ sessions, members, pendingMembers, isAdmin, canViewAttendance, userId, onLoadReads }) {
  const [read, setRead] = useState(() => loadRead(userId));
  useEffect(() => {
    let alive = true;
    setRead(loadRead(userId));
    // Les lectures ne font que s'ajouter : on fusionne, pour garder celles venues du serveur.
    const refresh = () => { if (alive) setRead(current => new Set([...current, ...loadRead(userId)])); };
    window.addEventListener(READ_EVENT, refresh);
    window.addEventListener('storage', refresh);
    onLoadReads?.().then(ids => { if (alive && Array.isArray(ids) && ids.length) setRead(current => new Set([...current, ...ids])); }).catch(() => {});
    return () => { alive = false; window.removeEventListener(READ_EVENT, refresh); window.removeEventListener('storage', refresh); };
  }, [onLoadReads, userId]);
  const dayKey = new Date().toDateString();
  return useMemo(() => countUnread(buildAlerts({ sessions, members, pendingMembers, isAdmin, canViewAttendance, now: new Date() }), read),
  // dayKey : la liste change d'un jour à l'autre (anniversaires, séances de plus de 30 jours).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [sessions, members, pendingMembers, isAdmin, canViewAttendance, read, dayKey]);
}

const groupLabel = (date, now) => {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (date >= startOfToday) return 'Aujourd’hui';
  if (startOfToday - date <= 7 * DAY) return 'Cette semaine';
  return 'Plus ancien';
};

export default function AlertsView({ sessions, members, pendingMembers, isAdmin, canViewAttendance, onNavigate, onLoadReads, onSaveReads, userId }) {
  const [filter, setFilter] = useState('all');
  const [read, setRead] = useState(() => loadRead(userId));
  const now = useMemo(() => new Date(), []);
  useEffect(() => { setRead(loadRead(userId)); let alive = true; onLoadReads?.().then(ids => { if (alive && Array.isArray(ids)) setRead(current => new Set([...current, ...ids])); }).catch(() => {}); return () => { alive = false; }; }, [onLoadReads, userId]);
  const alerts = useMemo(
    () => buildAlerts({ sessions, members, pendingMembers, isAdmin, canViewAttendance, now }),
    [sessions, members, pendingMembers, isAdmin, canViewAttendance, now]);

  const persist = (next) => {
    setRead(next);
    try { localStorage.setItem(`${READ_KEY}:${userId || 'anonymous'}`, JSON.stringify([...next])); } catch { /* stockage plein */ }
    window.dispatchEvent(new Event(READ_EVENT));
    onSaveReads?.([...next]);
  };
  const markRead = (id) => { if (!read.has(id)) persist(new Set([...read, id])); };
  const markAll = () => persist(new Set([...read, ...alerts.map(a => a.id)]));

  const unread = alerts.filter(a => !read.has(a.id)); // même calcul que countUnread (cloche de l'en-tête)
  const thisMonth = alerts.filter(a => a.date.getMonth() === now.getMonth() && a.date.getFullYear() === now.getFullYear());
  const visible = alerts.filter(a => filter === 'all' || (filter === 'unread' ? !read.has(a.id) : a.important));

  const groups = [];
  visible.forEach(alert => {
    const label = groupLabel(alert.date, now);
    const group = groups.find(g => g.label === label);
    if (group) group.items.push(alert); else groups.push({ label, items: [alert] });
  });

  return (
    <div className="alerts-view mc-view">
      <div className="mc-heading">
        <div>
          <h2>Alertes</h2>
        </div>
        {unread.length > 0 && <button type="button" className="mc-link-btn" onClick={markAll}>Tout marquer comme lu</button>}
      </div>

      <div className="mc-kpi-grid two">
        <div className="mc-kpi"><span>Non lues</span><strong>{unread.length}</strong></div>
        <div className="mc-kpi"><span>Ce mois-ci</span><strong>{thisMonth.length}</strong></div>
      </div>

      <div className="mc-chip-row" role="group" aria-label="Filtrer les alertes">
        {[['all', 'Tout'], ['unread', 'Non lues'], ['important', 'Importantes']].map(([value, label]) => (
          <button key={value} type="button" className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
        ))}
      </div>

      {visible.length === 0 ? (
        filter === 'unread' ? (
          <EmptyState kind="done" title="Tout est lu" text="Les nouvelles alertes s’afficheront ici dès qu’elles arrivent." />
        ) : (
          <EmptyState kind="alerts" title="Aucune alerte pour le moment" text="Séances à venir, anniversaires et demandes d’inscription s’afficheront ici." />
        )
      ) : groups.map(group => (
        <section key={group.label} className="mc-alert-group">
          <h3 className="mc-month-title">{group.label}</h3>
          {group.items.map(alert => (
            <button
              type="button"
              key={alert.id}
              className={`mc-alert ${read.has(alert.id) ? 'read' : 'unread'}`}
              onClick={() => { markRead(alert.id); onNavigate(alert.target); }}
            >
              <span className={`mc-alert-icon ${alert.tone}`} aria-hidden="true"><LineIcon name={ALERT_ICONS[alert.kind] || alert.icon} size={20} /></span>
              <span className="mc-alert-text">
                <strong>{alert.title}{alert.important && <em className="mc-tag">Important</em>}</strong>
                <small>{alert.body}</small>
              </span>
              {!read.has(alert.id) && <span className="mc-unread-dot" aria-label="Non lue" />}
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}
