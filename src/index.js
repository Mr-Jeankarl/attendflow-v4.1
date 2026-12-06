import React from 'react';
import '@fontsource/roboto/latin-700.css';
import './App.css';
import './MyChordViews.css';
import './Shell.css';
import './ListPages.css';
import ReactDOM from 'react-dom/client';
import App from './App';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import { isNativeShell, initNativeInsets } from './platform';

// Plein écran Android : marges du système et encoche, transmises par l'APK.
initNativeInsets();

// Hors ligne pour la PWA. Les apps Android (Capacitor) et bureau (Tauri) embarquent déjà leurs fichiers.
if ('serviceWorker' in navigator && !isNativeShell() && window.isSecureContext && process.env.NODE_ENV === 'production') {
  navigator.serviceWorker.register(`${process.env.PUBLIC_URL || '.'}/sw.js`).catch(() => {});
}

// En mode aperçu (?preview=1), l'application elle-même tourne sur les données fictives (voir data/config.js) :
// même interface que la vraie, sans réseau. Le badge « Démo » le signale, la déconnexion en sort.
function AppRoot() {
  return (
    <>
      <App />
      <PWAInstallPrompt />
    </>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<React.StrictMode><AppRoot /></React.StrictMode>);
