// Sélecteurs de date et d'heure au style de l'app, à la place du calendrier et de l'horloge du téléphone.
// Valeurs au même format que les champs natifs : date « AAAA-MM-JJ », heure « HH:MM ».
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getLang } from '../i18n';

// Noms localisés : français ou anglais selon la langue choisie.
const L = {
  fr: {
    months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    monthsShort: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
    daysShort: ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'],
    daysLong: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    week: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
  },
  en: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    daysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    daysLong: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    week: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  },
};
const names = () => L[getLang()] || L.fr;

const pad = n => String(n).padStart(2, '0');
const toIso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };

export const Sheet = ({ title, onClose, closing, children }) => {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  // Rendu à la racine de l'app : au-dessus de la barre, hors des pages animées.
  return createPortal(
    <div className={`mc-sheet-overlay ${closing ? 'closing' : ''}`} onClick={onClose}>
      {/* Le point au milieu du bord droit, d'où la carte sort et où elle retourne. */}
      <span className="mc-sheet-dot" aria-hidden="true" />
      <div className="mc-sheet" role="dialog" aria-label={title} onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.querySelector('.App') || document.body
  );
};

const Chevron = ({ dir }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);
const CalIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);
const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />
  </svg>
);

// Ouverture et fermeture animées : la carte repart vers le point avant de disparaître.
export const useSheet = () => {
  const [phase, setPhase] = useState('closed');
  const t = useRef(null);
  useEffect(() => () => clearTimeout(t.current), []);
  const open = () => { clearTimeout(t.current); setPhase('open'); };
  const close = () => { setPhase('closing'); clearTimeout(t.current); t.current = setTimeout(() => setPhase('closed'), 430); };
  return { shown: phase !== 'closed', closing: phase === 'closing', open, close };
};

export function DateField({ value, onChange, label = 'Date' }) {
  const sheet = useSheet();
  const sel = fromIso(value);
  const { daysShort: DAYS_SHORT, monthsShort: MONTHS_SHORT } = names();
  const text = sel ? `${DAYS_SHORT[sel.getDay()]} ${sel.getDate()} ${MONTHS_SHORT[sel.getMonth()]} ${sel.getFullYear()}` : 'Choisir une date';
  return (
    <>
      <button type="button" className={`mc-pick-field ${sel ? '' : 'empty'}`} onClick={sheet.open} aria-label={`${label} : ${text}`}>
        <span>{text}</span><CalIcon />
      </button>
      {sheet.shown && <DateSheet value={sel} closing={sheet.closing} onClose={sheet.close} onPick={d => { onChange(toIso(d)); sheet.close(); }} />}
    </>
  );
}

function DateSheet({ value, closing, onClose, onPick }) {
  const { months: MONTHS, daysLong: DAYS_LONG, week: WEEK } = names();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [cur, setCur] = useState(value || today);
  const [view, setView] = useState(new Date((value || today).getFullYear(), (value || today).getMonth(), 1));
  const [dir, setDir] = useState(0);
  const first = (view.getDay() + 6) % 7; // lundi en premier
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1))];
  const move = n => { setDir(n); setView(new Date(view.getFullYear(), view.getMonth() + n, 1)); };
  const same = (a, b) => a && b && a.getTime() === b.getTime();
  return (
    <Sheet title="Choisir une date" onClose={onClose} closing={closing}>
      <div className="mc-pick-head">
        <span className="mc-pick-kicker">{cur.getFullYear()}</span>
        <strong>{DAYS_LONG[cur.getDay()].charAt(0).toUpperCase() + DAYS_LONG[cur.getDay()].slice(1)} {cur.getDate()} {MONTHS[cur.getMonth()]}</strong>
      </div>
      <div className="mc-cal-nav">
        <button type="button" onClick={() => move(-1)} aria-label="Mois précédent"><Chevron dir="left" /></button>
        <span key={view.getTime()} className={`mc-cal-month-anim mc-cal-month ${dir < 0 ? 'from-left' : dir > 0 ? 'from-right' : ''}`}>{MONTHS[view.getMonth()]} {view.getFullYear()}</span>
        <button type="button" onClick={() => move(1)} aria-label="Mois suivant"><Chevron dir="right" /></button>
      </div>
      <div className="mc-cal-week" aria-hidden="true">{WEEK.map((d, i) => <span key={i}>{d}</span>)}</div>
      <div key={view.getTime()} className={`mc-cal-grid ${dir < 0 ? 'from-left' : dir > 0 ? 'from-right' : ''}`}>
        {cells.map((d, i) => d ? (
          <button type="button" key={i} className={`mc-cal-day ${same(d, cur) ? 'sel' : ''} ${same(d, today) ? 'today' : ''}`}
            onClick={() => setCur(d)} aria-label={`${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`}>{d.getDate()}</button>
        ) : <span key={i} />)}
      </div>
      <div className="mc-pick-actions">
        <button type="button" className="mc-pick-ghost" onClick={() => { setCur(today); setDir(0); setView(new Date(today.getFullYear(), today.getMonth(), 1)); }}>Aujourd’hui</button>
        <button type="button" className="mc-pick-ok" onClick={() => onPick(cur)}>Valider</button>
      </div>
    </Sheet>
  );
}

// Roue de défilement : la valeur au centre est choisie.
function Wheel({ items, index, onIndex, label }) {
  const ref = useRef(null);
  const H = 46;
  useEffect(() => { if (ref.current) ref.current.scrollTop = index * H; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = () => {
    const el = ref.current; if (!el) return;
    const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / H)));
    if (i !== index) onIndex(i);
  };
  return (
    <div className="mc-wheel" ref={ref} onScroll={onScroll} role="listbox" aria-label={label}>
      <div className="mc-wheel-pad" />
      {items.map((it, i) => (
        <button type="button" key={it} role="option" aria-selected={i === index} className={`mc-wheel-item ${i === index ? 'on' : ''}`}
          onClick={() => { ref.current?.scrollTo({ top: i * H, behavior: 'smooth' }); onIndex(i); }}>{it}</button>
      ))}
      <div className="mc-wheel-pad" />
    </div>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));

export function TimeField({ value, onChange, label = 'Heure', clearable = false }) {
  const sheet = useSheet();
  const ok = /^\d{2}:\d{2}$/.test(value || '');
  return (
    <>
      <button type="button" className={`mc-pick-field ${ok ? '' : 'empty'}`} onClick={sheet.open} aria-label={`${label} : ${ok ? value : 'non choisie'}`}>
        <span>{ok ? (getLang() === 'en' ? value : value.replace(':', ' h ')) : 'Choisir'}</span><ClockIcon />
      </button>
      {sheet.shown && <TimeSheet value={ok ? value : null} label={label} clearable={clearable} closing={sheet.closing}
        onClose={sheet.close} onPick={v => { onChange(v); sheet.close(); }} />}
    </>
  );
}

function TimeSheet({ value, label, clearable, closing, onClose, onPick }) {
  const now = new Date();
  const [h0, m0] = value ? value.split(':').map(Number) : [now.getHours(), now.getMinutes()];
  const [h, setH] = useState(h0);
  const [mi, setMi] = useState(Math.min(11, Math.round(m0 / 5)));
  return (
    <Sheet title={label} onClose={onClose} closing={closing}>
      <div className="mc-pick-head center">
        <span className="mc-pick-kicker">{label}</span>
        <strong className="mc-time-big">{HOURS[h]}<i>:</i>{MINUTES[mi]}</strong>
      </div>
      <div className="mc-wheels">
        <Wheel items={HOURS} index={h} onIndex={setH} label="Heures" />
        <span className="mc-wheels-sep" aria-hidden="true">:</span>
        <Wheel items={MINUTES} index={mi} onIndex={setMi} label="Minutes" />
        <span className="mc-wheels-band" aria-hidden="true" />
      </div>
      <div className="mc-pick-actions">
        {clearable ? <button type="button" className="mc-pick-ghost" onClick={() => onPick('')}>Effacer</button> : <span />}
        <button type="button" className="mc-pick-ok" onClick={() => onPick(`${HOURS[h]}:${MINUTES[mi]}`)}>Valider</button>
      </div>
    </Sheet>
  );
}
