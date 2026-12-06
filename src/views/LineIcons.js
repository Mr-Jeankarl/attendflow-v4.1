// Icônes au trait communes (menus, alertes, informations, répertoire), dans le style de la barre du bas.
// Elles remplacent les anciens caractères (♫, ✎, ☎, ◷, 📣…), dont le rendu changeait d'un appareil à l'autre.
import React from 'react';

const PATHS = {
  note: <><path d="M9 18V5.5l10-2V16" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></>,
  score: <><rect x="5" y="3.5" width="14" height="17" rx="2.5" /><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4" /></>,
  edit: <><path d="M4.5 19.5 5.3 15.6 15.8 5.1a2 2 0 0 1 2.8 0l.3.3a2 2 0 0 1 0 2.8L8.4 18.7z" /><path d="M13.8 7.1l3.1 3.1" /></>,
  trash: <><path d="M4.5 7h15M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2" /><path d="M6.5 7l.9 11.6A2 2 0 0 0 9.4 20.5h5.2a2 2 0 0 0 2-1.9L17.5 7" /></>,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  more: <><circle cx="6" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="18" cy="12" r="1.2" fill="currentColor" /></>,
  phone: <path d="M7.2 3.8 9.4 4.4l1.1 3.9-1.8 1.4a11 11 0 0 0 5.6 5.6l1.4-1.8 3.9 1.1.6 2.2a2 2 0 0 1-1.9 2.6A15.5 15.5 0 0 1 4.6 5.7a2 2 0 0 1 2.6-1.9z" />,
  chat: <><path d="M4.5 19.5l1.2-3.6A7.5 7.5 0 1 1 8.6 18.4z" /><path d="M9 10.5c.4 1.7 2 3.3 3.8 3.8l1-1" /></>,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.8 7-5.8s6.2 2.2 7 5.8" /></>,
  userPlus: <><circle cx="10" cy="8" r="3.5" /><path d="M3.5 19.5c.6-3.3 3.2-5.5 6.5-5.5 1.6 0 3 .5 4.1 1.3" /><path d="M18 14v6M15 17h6" /></>,
  inbox: <><path d="M4 13.5 6.3 6a2 2 0 0 1 1.9-1.5h7.6A2 2 0 0 1 17.7 6L20 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M4 13.5h4.5l1.2 2h4.6l1.2-2H20" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  megaphone: <><path d="M4 10v4a1 1 0 0 0 1 1h2l8 4.5v-15L7 9H5a1 1 0 0 0-1 1z" /><path d="M7.5 15l1.2 4.5h2.3L10 15.3" /><path d="M18.5 9.5a3.5 3.5 0 0 1 0 5" /></>,
  organisation: <><rect x="9" y="3.5" width="6" height="5" rx="1.4" /><rect x="3.5" y="15.5" width="6" height="5" rx="1.4" /><rect x="14.5" y="15.5" width="6" height="5" rx="1.4" /><path d="M12 8.5v3.5M6.5 15.5V12h11v3.5" /></>,
  folder: <><path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /><path d="M3.5 10h17" /></>,
  heart: <path d="M12 19.5s-7.5-4.4-7.5-9.7A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4c0 5.3-7.5 9.7-7.5 9.7z" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  gift: <><rect x="4" y="9" width="16" height="4" rx="1.2" /><path d="M5.5 13v6a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-6M12 9v11.5" /><path d="M12 9c-1.5-3.8-5.5-4.3-5.5-1.8C6.5 8.6 9 9 12 9c3 0 5.5-.4 5.5-1.8C17.5 4.7 13.5 5.2 12 9z" /></>,
  alert: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v5.5" /><circle cx="12" cy="16.3" r="0.6" fill="currentColor" /></>,
  chart: <path d="M6 19v-6M12 19V6M18 19v-9" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  calendar: <><rect x="4" y="5.5" width="16" height="15" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  download: <><path d="M12 4.5v10.5M7.5 10.5 12 15l4.5-4.5" /><path d="M5 19.5h14" /></>,
  pin: <><path d="M12 20.5s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="10.3" r="2.2" /></>,
  sheet: <><rect x="4" y="4" width="16" height="16" rx="2.5" /><path d="M4 9.5h16M4 15h16M10 9.5V20" /></>,
  pdf: <><path d="M7 3.5h7l4 4v13H7z" /><path d="M14 3.5v4h4M9.5 12.5h6M9.5 16h6" /></>,
  back: <path d="M15 5.5 8.5 12l6.5 6.5" />,
  arrowBack: <><path d="M19.5 12h-14" /><path d="M11 6l-6 6 6 6" /></>,
  bell: <><path d="M6.5 10a5.5 5.5 0 0 1 11 0v3.6l1.6 2.6a.9.9 0 0 1-.8 1.3H5.7a.9.9 0 0 1-.8-1.3l1.6-2.6z" /><path d="M10 20a2.2 2.2 0 0 0 4 0" /></>,
  external: <><path d="M10 5.5H6.5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V14" /><path d="M13.5 4.5h6v6M19.5 4.5 11 13" /></>,
};

// Tracés bruts, pour les dessiner à l'intérieur d'un autre SVG (pastilles des pages vides).
export const LINE_PATHS = PATHS;

export const hasLineIcon = (name) => typeof name === 'string' && Object.prototype.hasOwnProperty.call(PATHS, name);

export const LineIcon = ({ name, size = 18, strokeWidth = 1.8 }) => {
  if (!hasLineIcon(name)) return name || null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{PATHS[name]}</svg>
  );
};

export default LineIcon;
