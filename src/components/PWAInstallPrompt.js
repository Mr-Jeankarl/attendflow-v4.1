// src/components/PWAInstallPrompt.js
import React, { useEffect, useState } from 'react';
import { LineIcon } from '../views/LineIcons';
import { isNativeShell } from '../platform';

const DISMISS_KEY = 'mychord_install_dismissed_at';
const INSTALLED_KEY = 'mychord_installed';
const DISMISS_DAYS = 14;

const isIOSDevice = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent)
  || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches
  || window.matchMedia('(display-mode: window-controls-overlay)').matches
  || window.navigator.standalone === true;
const read = (key) => { try { return window.localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { window.localStorage.setItem(key, value); } catch { /* stockage indisponible */ } };
const recentlyDismissed = () => {
  const at = Number(read(DISMISS_KEY));
  return at > 0 && Date.now() - at < DISMISS_DAYS * 86400000;
};

// La bannière ne paraît que si l'installation est réellement possible :
// Chrome, Edge et Samsung Internet n'envoient « beforeinstallprompt » que lorsque l'application n'est pas installée ;
// sur iPhone (aucun signal de ce genre), un rappel avec la marche à suivre, une fois tous les quinze jours au plus.
export default function PWAInstallPrompt() {
  const [installEvent, setInstallEvent] = useState(null);
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  const [message, setMessage] = useState('Installez MyChord sur votre téléphone pour y accéder rapidement.');

  useEffect(() => {
    if (isNativeShell()) return undefined;
    // Ouverte depuis l'écran d'accueil : on retient que l'application est installée, pour les onglets du navigateur.
    if (isStandalone()) { write(INSTALLED_KEY, '1'); return undefined; }
    const onInstalled = () => { write(INSTALLED_KEY, '1'); setVisible(false); setInstallEvent(null); };
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      // L'événement prouve que l'application n'est pas (ou plus) installée sur cet appareil.
      try { window.localStorage.removeItem(INSTALLED_KEY); } catch { /* stockage indisponible */ }
      setInstallEvent(event);
      if (!recentlyDismissed()) setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    let timer;
    const onIOS = isIOSDevice();
    setIos(onIOS);
    if (onIOS && !read(INSTALLED_KEY) && !recentlyDismissed()) timer = window.setTimeout(() => setVisible(true), 1400);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => { write(DISMISS_KEY, String(Date.now())); setVisible(false); };
  const install = async () => {
    if (!installEvent) {
      setMessage(ios
        ? 'Sur iPhone : touchez Partager dans Safari, puis « Sur l’écran d’accueil ».'
        : 'Dans le menu du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».');
      return;
    }
    installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice?.outcome === 'accepted') { write(INSTALLED_KEY, '1'); setVisible(false); }
    setInstallEvent(null);
  };

  if (!visible || isStandalone() || isNativeShell()) return null;
  return (
    <aside className="pwa-install-card" aria-label="Installer MyChord">
      <div className="pwa-install-icon" aria-hidden="true"><LineIcon name="note" size={20} /></div>
      <div className="pwa-install-copy"><strong>Installer MyChord</strong><span>{message}</span></div>
      <button type="button" className="pwa-install-action" onClick={install}>Installer</button>
      <button type="button" className="pwa-install-dismiss" onClick={dismiss} aria-label="Plus tard">Plus tard</button>
    </aside>
  );
}
