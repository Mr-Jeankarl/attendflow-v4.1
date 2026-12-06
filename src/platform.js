// Coque native : l'APK Android (Capacitor) ou l'application de bureau (Tauri).
// Elles embarquent déjà leurs fichiers : ni service worker, ni proposition d'installer la PWA.
export const isNativeShell = () => !!(window.Capacitor?.isNativePlatform?.() || window.__TAURI_INTERNALS__ || window.__TAURI__);
export const isAndroidApp = () => window.Capacitor?.getPlatform?.() === 'android';
export const isDesktopApp = () => !!(window.__TAURI_INTERNALS__ || window.__TAURI__);

// Plein écran sur Android : l'APK transmet les marges du système (barre d'état, encoche,
// barre de navigation) en px CSS. Elles deviennent des variables CSS ; la feuille de style
// prend la plus grande de ces valeurs et de env(safe-area-inset-*), que le navigateur fournit
// lui-même pour la PWA sur iPhone et sur les Android récents.
const applyInsets = (data) => {
  if (!data || typeof data !== 'object') return;
  const root = document.documentElement.style;
  ['top', 'right', 'bottom', 'left'].forEach(side => {
    const v = Number(data[side]);
    if (Number.isFinite(v)) root.setProperty(`--native-inset-${side}`, `${v}px`);
  });
  const c = data.cutout;
  // Seule une encoche au centre du bord haut accueille le lecteur (pas une caméra dans un coin).
  const centered = c && Number.isFinite(c.x) && Math.abs(c.x - window.innerWidth / 2) < window.innerWidth * 0.15;
  if (centered && Number.isFinite(c.h) && c.h > 0) {
    root.setProperty('--cutout-x', `${c.x}px`);
    root.setProperty('--cutout-top', `${c.y || 0}px`);
    root.setProperty('--cutout-h', `${c.h}px`);
    root.setProperty('--cutout-w', `${c.w}px`);
    document.documentElement.classList.add('has-cutout');
  } else {
    document.documentElement.classList.remove('has-cutout');
  }
};

export function initNativeInsets() {
  window.__mcInsets = applyInsets;
  try {
    if (window.MyChordInsets?.get) applyInsets(JSON.parse(window.MyChordInsets.get()));
  } catch (_) { /* pas de coque Android */ }
}

// Icônes de la barre d'état : claires sur le thème sombre, sombres sur le thème clair.
export function setSystemBarsTheme(theme) {
  try { window.MyChordInsets?.setDarkIcons?.(theme === 'light'); } catch (_) { /* navigateur */ }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f4f6' : '#111113');
}
