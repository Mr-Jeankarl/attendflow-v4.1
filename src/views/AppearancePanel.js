// Réglages d'apparence : thème (Clair, Sombre, Auto selon le système), fond d'écran personnel
// (comme WhatsApp : image fournie ou photo de l'appareil) et langue.
import React, { useRef, useState } from 'react';
import { LANGS, setLang } from '../i18n';

const PUBLIC = process.env.PUBLIC_URL || '.';
export const PRESET_WALLPAPERS = [
  { id: 'preset-dark', label: 'Nuit', tone: 'dark', src: [PUBLIC, 'assets', 'default_bg_dark.jpg'].join('/') },
  { id: 'preset-light', label: 'Sable', tone: 'light', src: [PUBLIC, 'assets', 'default_bg_light.jpg'].join('/') },
];

// Petit téléphone dessiné, clair ou sombre, sur un fond dégradé violet.
const Phone = ({ dark, x = 0, clip }) => (
  <g clipPath={clip}>
    <rect x={x + 14} y="14" width="62" height="80" rx="11" fill={dark ? '#141417' : '#ffffff'} />
    <rect x={x + 22} y="24" width="20" height="6" rx="3" fill="#7b5cf0" />
    <circle cx={x + 66} cy="27" r="3" fill={dark ? '#5a5a62' : '#c9c9d1'} />
    <rect x={x + 22} y="36" width="46" height="6" rx="3" fill={dark ? '#2a2a2f' : '#e8e8ee'} />
    <rect x={x + 22} y="49" width="13" height="10" rx="3" fill={dark ? '#2a2a2f' : '#ececf1'} />
    <rect x={x + 38.5} y="49" width="13" height="10" rx="3" fill={dark ? '#2a2a2f' : '#ececf1'} />
    <rect x={x + 55} y="49" width="13" height="10" rx="3" fill={dark ? '#2a2a2f' : '#ececf1'} />
    <circle cx={x + 25} cy="68" r="2.6" fill="#7b5cf0" />
    <rect x={x + 31} y="66" width="37" height="4.5" rx="2.2" fill={dark ? '#2a2a2f' : '#e8e8ee'} />
    <circle cx={x + 25} cy="78" r="2.6" fill={dark ? '#2a2a2f' : '#e8e8ee'} />
    <rect x={x + 31} y="76" width="37" height="4.5" rx="2.2" fill={dark ? '#2a2a2f' : '#e8e8ee'} />
  </g>
);

const ThemePreview = ({ mode }) => (
  <svg viewBox="0 0 90 90" width="100%" height="100%" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="tp-light" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b8a6ff" /><stop offset="1" stopColor="#efeaff" /></linearGradient>
      <linearGradient id="tp-dark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5b45d6" /><stop offset="1" stopColor="#1d1640" /></linearGradient>
      <clipPath id="tp-left"><rect x="0" y="0" width="45" height="90" /></clipPath>
      <clipPath id="tp-right"><rect x="45" y="0" width="45" height="90" /></clipPath>
    </defs>
    {mode === 'auto' ? (
      <>
        <rect width="90" height="90" fill="url(#tp-light)" clipPath="url(#tp-left)" />
        <rect width="90" height="90" fill="url(#tp-dark)" clipPath="url(#tp-right)" />
        <Phone clip="url(#tp-left)" />
        <Phone dark clip="url(#tp-right)" />
      </>
    ) : (
      <>
        <rect width="90" height="90" fill={mode === 'dark' ? 'url(#tp-dark)' : 'url(#tp-light)'} />
        <Phone dark={mode === 'dark'} />
      </>
    )}
  </svg>
);

// Luminosité moyenne d'une image (0 sombre, 1 claire) et son écart (image chargée ou calme), pour doser le voile.
export const measureLuminance = src => new Promise(resolve => {
  const img = new Image();
  if (/^https:/i.test(src)) img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = 24; c.height = 24;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 24, 24);
      const d = ctx.getImageData(0, 0, 24, 24).data; const ls = [];
      for (let i = 0; i < d.length; i += 4) ls.push((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255);
      const lum = ls.reduce((a, v) => a + v, 0) / ls.length;
      const spread = Math.sqrt(ls.reduce((a, v) => a + (v - lum) ** 2, 0) / ls.length);
      resolve({ lum: Math.round(lum * 100) / 100, spread: Math.round(spread * 100) / 100 });
    } catch { resolve(null); }
  };
  img.onerror = () => resolve(null);
  img.src = src;
});

// Réduit une photo avant de la garder sur l'appareil (localStorage est limité).
export const shrinkImage = (file, max = 1280, type = 'image/jpeg') => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('lecture'));
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => reject(new Error('image'));
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL(type, 0.82));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

export default function AppearancePanel({ lang = 'fr', themePref, onThemePref, wallpaper, onWallpaper }) {
  const fileRef = useRef(null);
  const [error, setError] = useState('');
  const current = wallpaper?.id || 'none';

  const pickFile = async e => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try { setError(''); onWallpaper({ id: 'custom', src: await shrinkImage(file) }); }
    catch { setError('Cette image n’a pas pu être lue.'); }
  };

  return (
    <div className="mc-appearance">
      <section className="mc-ap-section">
        <h3>Thème</h3>
        <div className="mc-theme-tiles" role="radiogroup" aria-label="Thème">
          {[['light', 'Clair'], ['dark', 'Sombre'], ['auto', 'Système']].map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={themePref === key}
              className={`mc-theme-tile ${themePref === key ? 'active' : ''}`} onClick={() => onThemePref(key)}>
              <span className="mc-theme-art"><ThemePreview mode={key} /></span>
              <span className="mc-theme-label">{label}</span>
            </button>
          ))}
        </div>
        <p className="mc-hint">Système suit le réglage clair ou sombre du téléphone.</p>
      </section>

      <section className="mc-ap-section">
        <h3>Fond d’écran</h3>
        <div className="mc-wall-grid">
          {PRESET_WALLPAPERS.map(p => (
            <button key={p.id} type="button" className={`mc-wall ${current === p.id ? 'active' : ''}`} onClick={() => onWallpaper({ id: p.id, tone: p.tone, src: p.src })}>
              <span className="mc-wall-art" style={{ backgroundImage: `url(${p.src})` }} />
              <span>{p.label}</span>
            </button>
          ))}
          {(current === 'custom' || current === 'web') && (
            <button type="button" className="mc-wall active" onClick={() => {}}>
              <span className="mc-wall-art" style={{ backgroundImage: `url(${wallpaper.src})` }} />
              <span>Personnalisé</span>
            </button>
          )}
          <button type="button" className="mc-wall" onClick={() => fileRef.current?.click()}>
            <span className="mc-wall-art mc-wall-add" aria-hidden="true">＋</span>
            <span>Ma photo</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
        </div>
        {error && <p className="mc-hint mc-error">{error}</p>}
        <p className="mc-hint">Avec un fond, l’interface passe en sombre ou en clair selon l’image. Choisir un thème au-dessus retire le fond. Le fond reste sur cet appareil.</p>
      </section>

      <section className="mc-ap-section">
        <h3>Préférences</h3>
        <label className="mc-pref-row">
          <span>Langue</span>
          <select value={lang} onChange={e => setLang(e.target.value)} aria-label="Langue">
            {LANGS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
      </section>
    </div>
  );
}
