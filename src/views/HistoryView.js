import React, { useMemo, useState } from 'react';
import {
  PERIOD_OPTIONS, filterSessionsByPeriod, monthLabel, parseSessionDate, sessionCounts, sortSessionsDesc, timeRange,
} from './utils';
import { uiLocale } from '../i18n';
import EmptyState from '../components/EmptyState';
import FilterBar from './FilterBar';
import { LineIcon } from './LineIcons';

// Date de la carte, sur trois lignes : « Vendredi 27 », « novembre », « 2026 ».
const dateLines = (session) => {
  const d = parseSessionDate(session);
  if (!d) return [session?.date || '', '', ''];
  const loc = uiLocale();
  const day = d.toLocaleDateString(loc, { weekday: 'long' });
  return [`${day.charAt(0).toUpperCase()}${day.slice(1)} ${d.getDate()}`, d.toLocaleDateString(loc, { month: 'long' }), String(d.getFullYear())];
};

const Chip = ({ tone, value, label, title }) => (
  <span className={`mc-hc-chip ${tone}`} title={title}><strong>{value}</strong>{label}</span>
);

// Teinte de la carte selon l'activité, prise dans les couleurs des cartes de l'accueil.
export const activityTone = (name = '') => {
  const n = name.toLowerCase();
  if (/r[ée]p[ée]t/.test(n)) return 'rehearsal';
  if (/concert|spectacle|festival/.test(n)) return 'concert';
  return 'other';
};

// Carte de séance, partagée en deux dans la longueur : en haut le nom de l'activité, en grand (2/3), et la date (1/3) ;
// en bas, à gauche l'horaire et les présents, à droite le lieu et les absents.
export function SessionCard({ session, onOpen }) {
  const c = sessionCounts(session);
  const [l1, l2, l3] = dateLines(session);
  return (
    <button type="button" className={`mc-hcard tone-${activityTone(session.activityName)}`} onClick={() => onOpen(session)}
      aria-label={`${session.activityName || 'Séance'}, ${l1} ${l2} ${l3}`}>
      <span className="mc-hcard-top">
        <strong className="mc-hcard-title">{session.activityName || 'Séance'}</strong>
        <span className="mc-hcard-date"><span>{l1}</span><span>{l2}</span><span>{l3}</span></span>
      </span>
      <span className="mc-hcard-bottom">
        <span className="mc-hcard-col">
          <span className="mc-hcard-meta"><LineIcon name="clock" size={16} /><span>{timeRange(session) || 'Horaire non renseigné'}</span></span>
          <span className="mc-hcard-chips">
            <Chip tone="green" value={c.onTime} label="à l’heure" title="Présents à l’heure" />
            <Chip tone="orange" value={c.late} label={c.late > 1 ? 'retards' : 'retard'} title="Présents en retard" />
          </span>
        </span>
        <span className="mc-hcard-col">
          <span className="mc-hcard-meta"><LineIcon name="pin" size={16} /><span>{session.location || 'Lieu non renseigné'}</span></span>
          <span className="mc-hcard-chips">
            <Chip tone="violet" value={c.justified} label={c.justified > 1 ? 'justifiés' : 'justifié'} title="Absences justifiées" />
            <Chip tone="red" value={c.unjustified} label="non just." title="Absences non justifiées" />
          </span>
        </span>
      </span>
    </button>
  );
}

const PERIOD_FILTERS = PERIOD_OPTIONS.filter(([value]) => value !== 'all').map(([value, label]) => ({ value, label }));

export default function HistoryView({ sessions, onOpen, onExport }) {
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState('all');

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const bySearch = sessions.filter(s => !query || `${s.activityName || ''} ${s.location || ''}`.toLowerCase().includes(query));
    return sortSessionsDesc(filterSessionsByPeriod(bySearch, period));
  }, [sessions, search, period]);

  const months = useMemo(() => {
    const map = new Map();
    visible.forEach(s => {
      const key = monthLabel(s);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(s);
    });
    return [...map.entries()];
  }, [visible]);

  const rate = useMemo(() => {
    const t = visible.reduce((acc, s) => { const c = sessionCounts(s); acc.p += c.present; acc.r += c.recorded; return acc; }, { p: 0, r: 0 });
    return t.r ? Math.round((t.p / t.r) * 100) : null;
  }, [visible]);

  return (
    <div className="history-view mc-view mc-fixed-view">
      <div className="mc-fixed-head">
        <div className="mc-heading">
          <div><h2>Historique</h2></div>
          <span className="mc-count">
            {visible.length} séance{visible.length > 1 ? 's' : ''}{rate !== null ? ` · ${rate} % de présence` : ''}
          </span>
        </div>
        <div className="mc-toolbar">
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher une activité ou un lieu…"
            aria-label="Rechercher une séance"
          />
        </div>
        <FilterBar value={period} onChange={setPeriod} options={PERIOD_FILTERS} allLabel="Toutes" title="Période">
          <button type="button" className="mc-export-open" onClick={onExport} disabled={!sessions.length}>
            <LineIcon name="download" size={18} strokeWidth={2} /><span>Exporter</span>
          </button>
        </FilterBar>
      </div>

      <div className="mc-scroll">
        {sessions.length === 0 ? (
          <EmptyState kind="sessions" title="Aucune séance pour l’instant" text="Les répétitions pointées apparaîtront ici, classées par mois. Le bouton ＋ en bas de l’écran crée la première." />
        ) : visible.length === 0 ? (
          <EmptyState kind="search" title="Aucune séance sur ces critères" text="Élargissez la période ou changez de filtre." />
        ) : months.map(([label, list]) => (
          <section key={label} className="mc-month">
            <h3 className="mc-month-title">{label}<span>{list.length}</span></h3>
            {list.map(session => <SessionCard key={session.id} session={session} onOpen={onOpen} />)}
          </section>
        ))}
      </div>
    </div>
  );
}
