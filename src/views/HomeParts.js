// Éléments graphiques de l'accueil : anneau de pourcentage et pictogrammes colorés.
import React, { useEffect, useId, useMemo, useState } from 'react';

// L'anneau se remplit jusqu'à sa valeur à chaque arrivée sur l'accueil, et le chiffre monte avec lui.
export const HomeRing = ({ value, color }) => {
  const r = 33, c = 2 * Math.PI * r;
  const has = value !== null && value !== undefined;
  const pct = has ? Math.max(0, Math.min(100, value)) : 0;
  const [shown, setShown] = useState(0);
  const maskId = `hm-ring-m-${useId().replace(/:/g, '')}`;
  // Grains de lumière fins, semés au hasard dans l'épaisseur de l'anneau, chacun avec sa petite dérive.
  const grains = useMemo(() => Array.from({ length: 40 }, () => {
    const a = Math.random() * 2 * Math.PI; const rr = r + (Math.random() - 0.5) * 9;
    return {
      x: 40 + rr * Math.cos(a), y: 40 + rr * Math.sin(a), r: 0.45 + Math.random() * 0.55,
      dx: (Math.random() - 0.5) * 5, dy: (Math.random() - 0.5) * 5,
      d: 1.6 + Math.random() * 2.4, delay: -Math.random() * 4,
    };
  }), [r]);
  useEffect(() => {
    if (!has) return undefined;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setShown(value); return undefined; }
    let raf; const t0 = performance.now(); const dur = 1000;
    const tick = t => { const k = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - k, 3); setShown(Math.round(value * e)); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, has]);
  return (
    <span className="hm-ring">
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="13" />
        <circle className="hm-ring-fill" cx="40" cy="40" r={r} fill="none" stroke={color} strokeWidth="13" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 40 40)" style={{ '--ring-c': c }} />
        {/* Scintillements : de petites étincelles filent dans la couleur pendant que l'anneau se remplit. */}
        <mask id={maskId}>
          <circle className="hm-ring-fill" cx="40" cy="40" r={r} fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 40 40)" style={{ '--ring-c': c }} />
        </mask>
        <g mask={`url(#${maskId})`} className="hm-ring-sparkle">
          {grains.map((g, k) => (
            <circle key={k} cx={g.x} cy={g.y} r={g.r} fill="#fff"
              style={{ '--dx': `${g.dx}px`, '--dy': `${g.dy}px`, animationDuration: `${g.d}s`, animationDelay: `${g.delay}s` }} />
          ))}
        </g>
      </svg>
      <strong>{has ? `${shown}%` : '—'}</strong>
    </span>
  );
};

export const isNightHour = (hour) => hour >= 18 || hour < 5;

// Soleil en journée. Le soir et la nuit, une pleine lune ronde, lavande, avec ses cratères, et une petite étoile.
export const HomeDayIcon = ({ hour }) => isNightHour(hour)
  ? (
    <svg className="hm-day-icon is-night" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="13" r="8" fill="#B9A6FF" />
      <g fill="#8B6CFF" opacity="0.42"><circle cx="8.2" cy="10.4" r="1.9" /><circle cx="13.8" cy="15.6" r="2.4" /><circle cx="8.9" cy="16.6" r="1.1" /><circle cx="14.3" cy="9.6" r="0.9" /></g>
      <path className="hm-star" fill="#F1A35B" d="M19.8 1.2q.45 2.75 3.2 3.2-2.75.45-3.2 3.2-.45-2.75-3.2-3.2 2.75-.45 3.2-3.2z" />
    </svg>
  )
  : <svg className="hm-day-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6" fill="#F1A35B" /><g stroke="#F1A35B" strokeWidth="2" strokeLinecap="round"><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></g></svg>;

// Salutation de l'accueil. Le dernier mot (le prénom, ou la salutation seule) et l'icône du moment forment un bloc
// insécable : l'icône suit le prénom de près, qu'il soit court ou long, et passe à la ligne avec lui.
export const HomeTitle = ({ greeting, firstName, hour }) => (
  <h2 className="hm-title">
    {firstName ? `${greeting}, ` : ''}
    <span className="hm-title-end">{firstName || greeting}<HomeDayIcon hour={hour} /></span>
  </h2>
);

// Indication de section affichée brièvement sous le logo du chœur : « Section de Bobo », « Section de Ouaga ».
export const sectionHint = (section = '') => {
  const name = /^ouaga/i.test(section) ? 'Ouaga' : /^bobo/i.test(section) ? 'Bobo' : section.split('-')[0].trim();
  return name ? `Section de ${name}` : '';
};

export const HomeCalendarIcon = () => (
  <svg className="hm-glyph" viewBox="0 0 24 24" fill="none" stroke="#F1A35B" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />
    <g fill="#F1A35B" stroke="none"><rect x="7" y="12.5" width="2.4" height="2.2" rx=".4" /><rect x="10.8" y="12.5" width="2.4" height="2.2" rx=".4" /><rect x="14.6" y="12.5" width="2.4" height="2.2" rx=".4" /><rect x="7" y="16" width="2.4" height="2.2" rx=".4" /><rect x="10.8" y="16" width="2.4" height="2.2" rx=".4" /><rect x="14.6" y="16" width="2.4" height="2.2" rx=".4" /></g>
  </svg>
);

export const HomeMembersIcon = () => (
  <svg className="hm-glyph" viewBox="0 0 24 24" aria-hidden="true" fill="#8B6CFF">
    <circle cx="12" cy="7" r="3.2" /><circle cx="5.5" cy="8.8" r="2.4" /><circle cx="18.5" cy="8.8" r="2.4" />
    <path d="M6.3 18.5c.3-3.4 2.7-5.6 5.7-5.6s5.4 2.2 5.7 5.6z" /><path d="M1 18.5c.2-2.6 1.9-4.3 4.2-4.3.7 0 1.3.1 1.9.4a7.6 7.6 0 0 0-2 3.9zM23 18.5c-.2-2.6-1.9-4.3-4.2-4.3-.7 0-1.3.1-1.9.4a7.6 7.6 0 0 1 2 3.9z" />
  </svg>
);

export const HomeBookIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5zM12 6.5v13" />
  </svg>
);

// Compteur qui défile rapidement de 0 jusqu'à la valeur, à chaque arrivée sur l'accueil.
export const CountUp = ({ value, duration = 900 }) => {
  const [n, setN] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !value) { setN(value || 0); return undefined; }
    let raf; const t0 = performance.now();
    const tick = t => { const k = Math.min(1, (t - t0) / duration); setN(Math.round(value * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className="mc-countup">{n}</span>;
};
