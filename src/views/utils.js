import { useCallback, useRef } from 'react';
import { uiLocale } from '../i18n';

// Utilitaires partagés par les vues MyChord.

export const MAIN_PUPITRES = ['Soprano', 'Alto', 'Ténor', 'Basse'];
export const EXTRA_PUPITRES = ['Instrumentistes', 'Maître de chœur'];

export const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.substring(0, 2).toUpperCase();
};

export const phoneDigits = (phone) => (phone || '').replace(/[^\d+]/g, '');

export const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

// Date de séance (AAAA-MM-JJ) en objet Date local, ou null.
export const parseSessionDate = (session) => {
  if (!session?.date) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(session.date);
  if (!match) {
    const d = new Date(session.date);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const [h, m] = (session.startTime || '00:00').split(':').map(Number);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), h || 0, m || 0);
};

export const sortSessionsDesc = (sessions) => [...sessions].sort((a, b) => {
  const da = parseSessionDate(a)?.getTime() ?? 0;
  const db = parseSessionDate(b)?.getTime() ?? 0;
  return db - da;
});

export const formatLongDate = (session) => {
  const d = parseSessionDate(session);
  if (!d) return session?.date || '';
  const label = d.toLocaleDateString(uiLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

export const monthLabel = (session) => {
  const d = parseSessionDate(session);
  if (!d) return 'Date inconnue';
  const label = d.toLocaleDateString(uiLocale(), { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

// Compteurs d'une séance : seuls les statuts réellement enregistrés comptent.
export const sessionCounts = (session) => {
  const counts = { onTime: 0, late: 0, justified: 0, unjustified: 0, recorded: 0 };
  Object.entries(session?.attendances || {}).forEach(([id, status]) => {
    if (!status) return;
    counts.recorded += 1;
    if (status === 'present') {
      if (session.punctuality?.[id] === 'late') counts.late += 1;
      else counts.onTime += 1;
    } else if (status === 'justified') counts.justified += 1;
    else if (status === 'unjustified') counts.unjustified += 1;
  });
  counts.present = counts.onTime + counts.late;
  return counts;
};

export const filterSessionsByPeriod = (sessions, period, now = new Date()) => {
  if (period === 'all') return sessions;
  return sessions.filter(session => {
    const d = parseSessionDate(session);
    if (!d) return false;
    if (period === 'year') return d.getFullYear() === now.getFullYear();
    return d <= now && (now - d) <= Number(period) * 86400000;
  });
};

export const PERIOD_OPTIONS = [
  ['all', 'Toutes les périodes'],
  ['30', '30 derniers jours'],
  ['90', '90 derniers jours'],
  ['year', 'Cette année'],
];

// Appui long : un seul hook par liste, partagé par toutes les lignes.
// bind(key) renvoie les gestionnaires à étaler; consumeLongPress() indique,
// dans onClick, si le clic suit un appui long (et doit donc être ignoré).
export const useLongPress = (onLongPress, delay = 550) => {
  const timer = useRef(null);
  const fired = useRef(false);
  const cancel = useCallback(() => clearTimeout(timer.current), []);
  const bind = useCallback((key) => ({
    onTouchStart: (event) => {
      fired.current = false;
      const target = event.currentTarget;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { fired.current = true; onLongPress(key, target); }, delay);
    },
    onTouchEnd: cancel,
    onTouchMove: cancel,
    onContextMenu: (event) => {
      event.preventDefault();
      clearTimeout(timer.current);
      // Sur mobile, le menu contextuel natif suit l'appui long déjà traité.
      if (fired.current) return;
      onLongPress(key, event.currentTarget);
    },
  }), [onLongPress, delay, cancel]);
  const consumeLongPress = useCallback(() => {
    const value = fired.current;
    fired.current = false;
    return value;
  }, []);
  return { bind, consumeLongPress };
};

// ---------- Périodes d'export ----------
const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const isoToDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const dayLabel = d => d.toLocaleDateString(uiLocale(), { day: 'numeric', month: 'long', year: 'numeric' });

export const EXPORT_PERIODS = [
  ['month', 'Ce mois-ci'],
  ['30', '30 derniers jours'],
  ['90', '3 derniers mois'],
  ['year', 'Cette année'],
  ['all', 'Tout l’historique'],
  ['custom', 'Dates précises'],
];

// Bornes d'une période : { start, end, label } ; start ou end à null = sans limite.
export const periodRange = (key, { from, to, now = new Date() } = {}) => {
  if (key === 'month') return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: endOfDay(now), label: now.toLocaleDateString(uiLocale(), { month: 'long', year: 'numeric' }) };
  if (key === '30' || key === '90') {
    const start = startOfDay(new Date(now.getTime() - (Number(key) - 1) * 86400000));
    return { start, end: endOfDay(now), label: `du ${dayLabel(start)} au ${dayLabel(now)}` };
  }
  if (key === 'year') return { start: new Date(now.getFullYear(), 0, 1), end: endOfDay(now), label: `année ${now.getFullYear()}` };
  if (key === 'custom') {
    let a = isoToDate(from); let b = isoToDate(to);
    if (a && b && a > b) [a, b] = [b, a];
    const label = a && b ? `du ${dayLabel(a)} au ${dayLabel(b)}` : a ? `depuis le ${dayLabel(a)}` : b ? `jusqu’au ${dayLabel(b)}` : 'toutes les dates';
    return { start: a ? startOfDay(a) : null, end: b ? endOfDay(b) : null, label };
  }
  return { start: null, end: null, label: 'tout l’historique' };
};

export const sessionsInRange = (sessions, { start, end }) => sessions.filter(s => {
  const d = parseSessionDate(s);
  if (!d) return !start && !end;
  return (!start || d >= start) && (!end || d <= end);
});

// Heures au format « 19h00 ».
export const frenchTime = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
  return m ? `${Number(m[1])}h${m[2]}` : (t || '');
};
export const timeRange = (session) => {
  const a = frenchTime(session?.startTime); const b = frenchTime(session?.endTime);
  return a && b ? `${a} – ${b}` : a || b || '';
};
