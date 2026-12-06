// Configuration de l'accès aux données : une seule application, reliée à l'API Cloudflare (Workers + D1 + R2).
// REACT_APP_API_URL : adresse du Worker, par exemple https://mychord-api.<compte>.workers.dev
// Sans adresse, l'application s'installe et s'ouvre quand même : la vraie connexion attend le serveur,
// et « Compte démo » reste disponible.
// La démonstration (bouton de la page de connexion, ou ?preview=1) tourne sur des données fictives,
// uniquement sur l'appareil : rien n'est lu ni écrit sur le serveur ni dans le cache du vrai compte.

const PREVIEW_KEY = 'mychord_preview';

const getPreviewMode = () => {
  if (typeof window === 'undefined') return false;
  const preview = new URLSearchParams(window.location.search).get('preview');
  if (preview === '1') { localStorage.setItem(PREVIEW_KEY, 'true'); return true; }
  if (preview === '0') { localStorage.removeItem(PREVIEW_KEY); return false; }
  return localStorage.getItem(PREVIEW_KEY) === 'true';
};

export const API_URL = (process.env.REACT_APP_API_URL || '').trim().replace(/\/+$/, '');
export const isServerConfigured = !!API_URL;
export const isPreviewMode = getPreviewMode();
export const isDemoMode = isPreviewMode;

// Entrer dans la démo puis en sortir rechargent l'application : les deux mondes ne partagent jamais l'état en mémoire.
const reloadWithoutPreviewParam = () => {
  const url = new URL(window.location.href);
  if (url.searchParams.has('preview')) {
    url.searchParams.delete('preview');
    window.location.replace(url.toString());
  } else {
    window.location.reload();
  }
};

export const enterDemo = () => {
  localStorage.setItem(PREVIEW_KEY, 'true');
  reloadWithoutPreviewParam();
};

export const exitDemo = () => {
  localStorage.removeItem(PREVIEW_KEY);
  reloadWithoutPreviewParam();
};
