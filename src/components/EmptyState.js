// Pages vides : un objet en verre dépoli (dossier, agenda, fiches, bac, graphique), ses feuilles floutées
// derrière la vitre et une pastille colorée dans le coin. Pas de personnage : l'illustration seule, en petit.
// Quand des données arrivent, la page les affiche à la place : l'illustration disparaît d'elle-même.
// compact : version plus petite encore, pour l'intérieur d'une carte.
import React, { useId } from 'react';
import { LINE_PATHS } from '../views/LineIcons';
import '../EmptyState.css';

export const EMPTY_KINDS = {
  songs: { object: 'folder', sheet: 'score', badge: 'note', color: '#8b6cff' },
  sessions: { object: 'calendar', sheet: 'grid', badge: 'plus', color: '#d4af6a' },
  members: { object: 'cards', sheet: 'profile', badge: 'userPlus', color: '#43D6AE' },
  alerts: { object: 'tray', sheet: 'text', badge: 'alert', color: '#F1A35B' },
  done: { object: 'tray', sheet: 'text', badge: 'check', color: '#43D6AE' },
  info: { object: 'folder', sheet: 'text', badge: 'megaphone', color: '#5AA7FF' },
  stats: { object: 'chart', sheet: 'bars', badge: 'chart', color: '#A3E36B' },
  search: { object: 'folder', sheet: 'text', badge: 'search', color: '#8b6cff' },
};

const BACKS = {
  folder: 'M24 26a8 8 0 0 1 8-8h30l10 10h66a8 8 0 0 1 8 8v70a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8Z',
  tray: 'M22 38a10 10 0 0 1 10-10h106a10 10 0 0 1 10 10v68a10 10 0 0 1-10 10H32a10 10 0 0 1-10-10Z',
  calendar: 'M26 30a12 12 0 0 1 12-12h94a12 12 0 0 1 12 12v74a12 12 0 0 1-12 12H38a12 12 0 0 1-12-12Z',
  cards: 'M30 24a10 10 0 0 1 10-10h90a10 10 0 0 1 10 10v82a10 10 0 0 1-10 10H40a10 10 0 0 1-10-10Z',
  chart: 'M26 26a10 10 0 0 1 10-10h98a10 10 0 0 1 10 10v80a10 10 0 0 1-10 10H36a10 10 0 0 1-10-10Z',
};
const FRONTS = {
  folder: 'M14 56a9 9 0 0 1 9-9h44l10 10h70a9 9 0 0 1 9 9v40a12 12 0 0 1-12 12H26a12 12 0 0 1-12-12Z',
  tray: 'M14 74h42l8 12h42l8-12h42v32a12 12 0 0 1-12 12H26a12 12 0 0 1-12-12Z',
  calendar: 'M16 70h138v36a12 12 0 0 1-12 12H28a12 12 0 0 1-12-12Z',
  cards: 'M18 66h134v40a12 12 0 0 1-12 12H30a12 12 0 0 1-12-12Z',
  chart: 'M16 74h138v32a12 12 0 0 1-12 12H28a12 12 0 0 1-12-12Z',
};

const Lines = ({ x, y, w, rows = 4 }) => Array.from({ length: rows }, (_, i) => (
  <rect key={i} className="es-line" x={x} y={y + i * 9} width={i === rows - 1 ? w * 0.6 : w} height="4" rx="2" />
));

const Staff = ({ x, y, w }) => (
  <g className="es-staff">
    {[0, 4, 8, 12, 16].map(d => <path key={d} d={`M${x} ${y + d} h${w}`} />)}
    <circle className="es-dot" cx={x + w * 0.35} cy={y + 10} r="3" />
    <circle className="es-dot" cx={x + w * 0.7} cy={y + 6} r="3" />
  </g>
);

const SheetContent = ({ sheet, x, y, w }) => {
  if (sheet === 'score') return <><Staff x={x} y={y} w={w} /><Staff x={x} y={y + 26} w={w} /></>;
  if (sheet === 'grid') {
    return (
      <g>
        <rect className="es-line" x={x} y={y} width={w} height="6" rx="3" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} className={i === 5 ? 'es-cell es-accent' : 'es-cell'} x={x + (i % 4) * (w / 4) + 1} y={y + 14 + Math.floor(i / 4) * 14} width={w / 4 - 5} height="9" rx="2.5" />
        ))}
      </g>
    );
  }
  if (sheet === 'profile') return <><circle className="es-avatar" cx={x + 10} cy={y + 10} r="10" /><Lines x={x + 26} y={y + 3} w={w - 28} rows={2} /><Lines x={x} y={y + 30} w={w} rows={3} /></>;
  if (sheet === 'bars') {
    return (
      <g>
        {[22, 38, 14, 46, 30].map((h, i) => <rect key={i} className={i === 3 ? 'es-cell es-accent' : 'es-cell'} x={x + i * (w / 5) + 2} y={y + 50 - h} width={w / 5 - 6} height={h} rx="3" />)}
        <path className="es-axis" d={`M${x} ${y + 52} h${w}`} />
      </g>
    );
  }
  return <Lines x={x} y={y} w={w} rows={5} />;
};

const Sheets = ({ object, sheet }) => {
  if (object === 'calendar' || object === 'chart') {
    return (
      <g className="es-sheets">
        <rect className="es-paper" x="38" y="30" width="94" height="78" rx="9" />
        <SheetContent sheet={sheet} x={48} y={40} w={74} />
      </g>
    );
  }
  return (
    <g className="es-sheets">
      <g transform="rotate(-8 58 60)"><rect className="es-paper p3" x="34" y="28" width="48" height="62" rx="7" /></g>
      <g transform="rotate(7 104 60)"><rect className="es-paper p2" x="80" y="26" width="52" height="66" rx="7" /><SheetContent sheet={sheet} x={88} y={36} w={36} /></g>
      <rect className="es-paper" x="46" y="18" width="60" height="76" rx="7" />
      <SheetContent sheet={sheet} x={54} y={28} w={44} />
    </g>
  );
};

export function EmptyObject({ kind = 'songs' }) {
  const k = EMPTY_KINDS[kind] || EMPTY_KINDS.songs;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clip = `es-clip-${uid}`, blur = `es-blur-${uid}`, frost = `es-frost-${uid}`;
  return (
    <svg className={`mc-empty-object ${k.object}`} viewBox="0 0 170 132" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clip}><path d={FRONTS[k.object]} /></clipPath>
        <filter id={blur} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2" /></filter>
        <linearGradient id={frost} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="es-frost-top" />
          <stop offset="1" className="es-frost-bottom" />
        </linearGradient>
      </defs>
      <path className="es-back" d={BACKS[k.object]} />
      {k.object === 'calendar' && <><rect className="es-ring" x="56" y="10" width="8" height="18" rx="4" /><rect className="es-ring" x="106" y="10" width="8" height="18" rx="4" /></>}
      <Sheets object={k.object} sheet={k.sheet} />
      <g clipPath={`url(#${clip})`}>
        <g filter={`url(#${blur})`} opacity="0.8"><Sheets object={k.object} sheet={k.sheet} /></g>
        <rect x="0" y="0" width="170" height="132" fill={`url(#${frost})`} />
      </g>
      <path className="es-edge" d={FRONTS[k.object]} />
      <g className="es-badge" transform="translate(124 86)">
        <rect x="0" y="0" width="36" height="36" rx="11" fill={k.color} className="es-badge-bg" />
        <svg x="8" y="8" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">{LINE_PATHS[k.badge]}</svg>
      </g>
    </svg>
  );
}

export default function EmptyState({ kind = 'songs', title, text, compact = false, children }) {
  return (
    <div className={`mc-empty-state ${compact ? 'compact' : ''}`} role="status">
      <div className="mc-empty-art">
        <EmptyObject kind={kind} />
      </div>
      {title && <strong className="mc-empty-title">{title}</strong>}
      {text && <p className="mc-empty-text">{text}</p>}
      {children}
    </div>
  );
}
