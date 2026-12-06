// Lecteur audio en îlot, centré en haut de l'écran, dans la couleur de la carte du chant.
// Trois tailles : ouvert (pochette, titre, progression, commandes), réduit (pastille) et mini.
// Sur l'APK plein écran, il se loge dans l'encoche de la caméra (voir Shell.css, html.has-cutout).
// À l'ouverture, il part de la piste touchée dans la carte et remonte en haut.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Couleurs des cartes du répertoire, dans l'ordre des chants.
export const SONG_COLORS = ['#4f5bff', '#e5484d', '#8b6cff', '#21a67a', '#f1a35b', '#e2558f'];
export const songColor = index => SONG_COLORS[((index % SONG_COLORS.length) + SONG_COLORS.length) % SONG_COLORS.length];

const fmt = s => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60); const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
};

const Note = () => (
  <svg viewBox="0 0 24 24" width="46%" height="46%" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" />
  </svg>
);
const Play = () => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" /></svg>;
const Pause = () => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.6" fill="currentColor" /><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.6" fill="currentColor" /></svg>;
const Prev = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="5" y="5" width="2.6" height="14" rx="1.2" fill="currentColor" /><path d="M19 6.2v11.6a1 1 0 0 1-1.55.83L9.6 13.3a1.6 1.6 0 0 1 0-2.6l7.85-5.33A1 1 0 0 1 19 6.2Z" fill="currentColor" /></svg>;
const Next = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="16.4" y="5" width="2.6" height="14" rx="1.2" fill="currentColor" /><path d="M5 6.2v11.6a1 1 0 0 0 1.55.83l7.85-5.33a1.6 1.6 0 0 0 0-2.6L6.55 5.37A1 1 0 0 0 5 6.2Z" fill="currentColor" /></svg>;
const Shrink = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>;
const Close = () => <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;

const Bars = ({ playing }) => (
  <span className={`mc-ip-bars ${playing ? 'on' : ''}`} aria-hidden="true"><i /><i /><i /></span>
);

const NEXT_SIZE = { full: 'mid', mid: 'mini', mini: 'full' };
export const nextPlayerSize = (size) => NEXT_SIZE[size] || 'full';

export default function IslandPlayer({ player, onClose, onIndex }) {
  const audioRef = useRef(null);
  const boxRef = useRef(null);
  const [size, setSize] = useState('full');
  // Un toucher sur le lecteur, hors boutons et barre de progression, passe d'une forme à la suivante :
  // ouvert, réduit, mini (logé dans l'encoche sur l'APK), puis de nouveau ouvert.
  const step = () => setSize(nextPlayerSize);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const track = player ? player.tracks[player.index] : null;

  // Nouvelle piste : on la charge et on la lance.
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !track) return;
    a.src = track.url; setTime(0); setDur(0);
    a.play().catch(() => setPlaying(false));
  }, [track]);

  // Ouverture depuis une carte : taille pleine et envol depuis la piste touchée.
  useLayoutEffect(() => {
    if (!player) return;
    setSize('full');
    const el = boxRef.current; const from = player.from;
    if (!el || !from || !el.animate) return;
    requestAnimationFrame(() => {
      const to = el.getBoundingClientRect();
      if (!to.width) return;
      const dx = (from.left + from.width / 2) - (to.left + to.width / 2);
      const dy = (from.top + from.height / 2) - (to.top + to.height / 2);
      el.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: 0.4 },
        { transform: 'translate(0, 0) scale(1, 1)', opacity: 1 },
      ], { duration: 420, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1.04)' });
    });
  }, [player?.openId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!player) return null;
  const toggle = () => { const a = audioRef.current; if (!a) return; if (a.paused) a.play().catch(() => {}); else a.pause(); };
  const go = d => { const n = player.index + d; if (n >= 0 && n < player.tracks.length) onIndex(n); };
  const seek = e => { const a = audioRef.current; if (a && dur) a.currentTime = Number(e.target.value); };
  const stop = e => e.stopPropagation();
  const pct = dur ? Math.min(100, (time / dur) * 100) : 0;

  return (
    <div ref={boxRef} className={`mc-island is-${size}`} style={{ '--pc': player.color, '--pp': `${pct}%` }}
      role="region" aria-label={`Lecteur : ${player.song.title}, ${track.label}`}
      onClick={step}>
      <audio ref={audioRef} preload="metadata"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setTime(0); }}
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={e => setDur(e.currentTarget.duration)} />

      {size === 'full' && (
        <div className="mc-ip-full" key="full">
          <div className="mc-ip-head">
            <span className="mc-ip-art"><Note /></span>
            <span className="mc-ip-text">
              <strong>{player.song.title}</strong>
              <span>{track.label}{player.song.composer ? ` · ${player.song.composer}` : ''}</span>
            </span>
            <span className="mc-ip-corner">
              <button type="button" className="mc-ip-mini-btn" aria-label="Réduire le lecteur" onClick={e => { stop(e); setSize('mid'); }}><Shrink /></button>
              <button type="button" className="mc-ip-mini-btn" aria-label="Fermer le lecteur" onClick={e => { stop(e); audioRef.current?.pause(); onClose(); }}><Close /></button>
            </span>
          </div>
          <div className="mc-ip-progress" onClick={stop}>
            <span>{fmt(time)}</span>
            <input type="range" min="0" max={dur || 0} step="0.1" value={Math.min(time, dur || 0)} onChange={seek} aria-label="Position dans la piste" />
            <span>-{fmt(Math.max(0, dur - time))}</span>
          </div>
          <div className="mc-ip-controls">
            <button type="button" className="mc-ip-ctl" aria-label="Piste précédente" disabled={player.index === 0} onClick={e => { stop(e); go(-1); }}><Prev /></button>
            <button type="button" className="mc-ip-ctl main" aria-label={playing ? 'Pause' : 'Lecture'} onClick={e => { stop(e); toggle(); }}>{playing ? <Pause /> : <Play />}</button>
            <button type="button" className="mc-ip-ctl" aria-label="Piste suivante" disabled={player.index >= player.tracks.length - 1} onClick={e => { stop(e); go(1); }}><Next /></button>
          </div>
        </div>
      )}

      {size === 'mid' && (
        <div className="mc-ip-mid" key="mid">
          <span className="mc-ip-art sm"><Note /></span>
          <Bars playing={playing} />
          <span className="mc-ip-time">{fmt(time)}</span>
          <span className="mc-ip-text">
            <strong>{player.song.title}</strong>
            <span>{track.label}</span>
          </span>
          <button type="button" className="mc-ip-round" aria-label={playing ? 'Pause' : 'Lecture'} onClick={e => { stop(e); toggle(); }}>{playing ? <Pause /> : <Play />}</button>
          <button type="button" className="mc-ip-round tint" aria-label="Réduire encore" onClick={e => { stop(e); setSize('mini'); }}><Shrink /></button>
        </div>
      )}

      {size === 'mini' && (
        <div className="mc-ip-mini" key="mini">
          <Bars playing={playing} />
          <span className="mc-ip-time">{fmt(time)}</span>
          <button type="button" className="mc-ip-dot" aria-label={playing ? 'Pause' : 'Lecture'} onClick={e => { stop(e); toggle(); }}>{playing ? <Pause /> : <Play />}</button>
        </div>
      )}
    </div>
  );
}
