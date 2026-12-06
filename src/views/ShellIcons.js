// Icônes de la coque (barre du bas, lanceur de modules, en-tête), dessinées en SVG.
// Barre : traits fins monochromes. Lanceur : tuiles sombres avec un pictogramme coloré par module.
import React from 'react';
import logoDark from '../assets/mychord-logo-dark.png';
import logoLight from '../assets/mychord-logo-light.png';

const Line = ({ children, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const IconHome = () => <Line><path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" /><path d="M9.5 20.5v-5.5h5v5.5" /></Line>;
export const IconHistory = () => <Line><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Line>;
export const IconMembers = () => <Line><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 19.5c.6-3.3 3.2-5.5 6.5-5.5s5.9 2.2 6.5 5.5" /><path d="M16 5.2a3.3 3.3 0 0 1 0 6.6M18 14.4c1.9.8 3.2 2.6 3.5 5.1" /></Line>;
export const IconMusic = () => <Line><path d="M9 18V5.5l11-2V16" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></Line>;
export const IconGrid = () => <Line><rect x="4" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" /></Line>;
export const IconPlus = () => <Line size={26}><path d="M12 5v14M5 12h14" /></Line>;
export const IconChevron = ({ up }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d={up ? 'M3 7.5 6 4.5l3 3' : 'M3 4.5 6 7.5l3-3'} />
  </svg>
);
export const IconUserPlus = () => <Line size={22}><circle cx="10" cy="8" r="3.5" /><path d="M3.5 19.5c.6-3.3 3.2-5.5 6.5-5.5 1.6 0 3 .5 4.1 1.3" /><path d="M18 14v6M15 17h6" /></Line>;

// Pictogrammes pleins et colorés du lanceur.
const Solid = ({ children }) => <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;

// Lignes de Paramètres : mêmes traits fins que la barre, à la place des anciens caractères (♙, ◐, ♧…).
export const SETTINGS_ICONS = {
  profile: <Line size={20}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.8 7-5.8s6.2 2.2 7 5.8" /></Line>,
  appearance: <Line size={20}><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none" /></Line>,
  quick: <Line size={20}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><path d="M12 8v8M8 12h8" /></Line>,
  notifications: <Line size={20}><path d="M6 16.5V10a6 6 0 0 1 12 0v6.5l1.5 1.5h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></Line>,
  access: <Line size={20}><path d="M12 3.5 5 6.5v5c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9v-5z" /><circle cx="12" cy="11" r="2" /><path d="M12 13v3" /></Line>,
  about: <Line size={20}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5" /><circle cx="12" cy="8" r="0.6" fill="currentColor" /></Line>,
  logout: <Line size={20}><path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7" /><path d="M11 12h9.5M17 8.5l3.5 3.5-3.5 3.5" /></Line>,
};

export const MODULE_ICONS = {
  history: { color: '#43D6AE', glyph: <Solid><circle cx="12" cy="12" r="9.5" fill="#43D6AE" /><path d="M12 7v5.2l3.4 2" stroke="#0f2b24" strokeWidth="2.2" strokeLinecap="round" fill="none" /></Solid> },
  repertoire: { color: '#FF7AA8', glyph: <Solid><path fill="#FF7AA8" d="M9 4.5 19 3v11.2a3 3 0 1 1-2-2.8V7.1l-6 .9v8.2a3 3 0 1 1-2-2.8z" /></Solid> },
  stats: { color: '#A3E36B', glyph: <Solid><rect x="3" y="3" width="18" height="18" rx="5" fill="#A3E36B" /><path d="M8 16v-4M12 16V8M16 16v-6" stroke="#0f2b24" strokeWidth="2.2" strokeLinecap="round" /></Solid> },
  alerts: { color: '#F1A35B', glyph: <Solid><path fill="#F1A35B" d="M12 3a6 6 0 0 0-6 6v3.6L4.3 15.4A1 1 0 0 0 5.2 17h13.6a1 1 0 0 0 .9-1.6L18 12.6V9a6 6 0 0 0-6-6z" /><path fill="#F1A35B" d="M9.5 18.5a2.5 2.5 0 0 0 5 0z" /></Solid> },
  information: { color: '#5AA7FF', glyph: <Solid><rect x="4" y="3" width="16" height="18" rx="3.5" fill="#5AA7FF" /><path d="M8 8.5h8M8 12h8M8 15.5h5" stroke="#0e2440" strokeWidth="1.9" strokeLinecap="round" /></Solid> },
  settings: { color: '#A4ABBE', glyph: <Solid><defs><mask id="mc-gear-hole"><rect width="24" height="24" fill="#fff" /><circle cx="12" cy="12" r="3.1" fill="#000" /></mask></defs><g fill="#A4ABBE" mask="url(#mc-gear-hole)"><rect x="10.3" y="1.8" width="3.4" height="5" rx="1.2" transform="rotate(0 12 12)" /><rect x="10.3" y="1.8" width="3.4" height="5" rx="1.2" transform="rotate(45 12 12)" /><rect x="10.3" y="1.8" width="3.4" height="5" rx="1.2" transform="rotate(90 12 12)" /><rect x="10.3" y="1.8" width="3.4" height="5" rx="1.2" transform="rotate(135 12 12)" /><rect x="10.3" y="1.8" width="3.4" height="5" rx="1.2" transform="rotate(180 12 12)" /><rect x="10.3" y="1.8" width="3.4" height="5" rx="1.2" transform="rotate(225 12 12)" /><rect x="10.3" y="1.8" width="3.4" height="5" rx="1.2" transform="rotate(270 12 12)" /><rect x="10.3" y="1.8" width="3.4" height="5" rx="1.2" transform="rotate(315 12 12)" /><circle cx="12" cy="12" r="7.4" /></g></Solid> },
};

// Logo MyChord complet (les trois choristes et le nom) : « My » suit la couleur du texte, « Chord » le violet de l'application.
// La variante claire sert sur fond clair, la sombre partout ailleurs (connexion, thème sombre, fond personnalisé sombre).
export const BrandLogo = ({ variant = 'dark', height = 40, className = '' }) => (
  <img className={`mc-brand-logo ${className}`.trim()} src={variant === 'light' ? logoLight : logoDark} alt="MyChord"
    style={{ height }} draggable="false" />
);
