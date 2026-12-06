import React from 'react';

// Bouton + du dock : chacun choisit son action. Les actions « admin » ne sont proposées
// qu'à ceux qui ont le droit de les faire ; les autres servent à tout le monde.
const Line = ({ children, size = 24 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const FAB_ACTIONS = [
  { id: 'session', label: 'Nouvelle séance', hint: 'Créer une séance et pointer', admin: true, icon: <path d="M12 5v14M5 12h14" /> },
  { id: 'song', label: 'Ajouter un chant', hint: 'Titre, partition et pistes', admin: true, icon: <><path d="M9 18V5.5l8-1.5" /><circle cx="6.5" cy="18" r="2.5" /><path d="M18 11v8M14 15h8" /></> },
  { id: 'member', label: 'Ajouter un membre', hint: 'Inscrire un choriste', admin: true, icon: <><circle cx="10" cy="8" r="3.5" /><path d="M3.5 19.5c.6-3.3 3.2-5.5 6.5-5.5 1.6 0 3 .5 4.1 1.3" /><path d="M18 14v6M15 17h6" /></> },
  { id: 'search', label: 'Chercher un chant', hint: 'Recherche dans le répertoire', icon: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></> },
  { id: 'history', label: 'Mes présences', hint: 'Historique des séances', icon: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></> },
  { id: 'section', label: 'Ma section', hint: 'Les choristes de ma section', icon: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 19.5c.6-3.3 3.2-5.5 6.5-5.5s5.9 2.2 6.5 5.5" /><path d="M16 5.2a3.3 3.3 0 0 1 0 6.6M18 14.4c1.9.8 3.2 2.6 3.5 5.1" /></> },
  { id: 'info', label: 'Informations', hint: 'Annonces du chœur', icon: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.6v.1" /></> },
  { id: 'theme', label: 'Clair ou sombre', hint: 'Change de thème d’un geste', icon: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" /></> },
];

export const fabActionsFor = isAdmin => FAB_ACTIONS.filter(a => isAdmin || !a.admin);
export const defaultFabAction = isAdmin => (isAdmin ? 'session' : 'search');
export const FabIcon = ({ action, size = 26 }) => <Line size={size}>{(FAB_ACTIONS.find(a => a.id === action) || FAB_ACTIONS[0]).icon}</Line>;

// Liste à cocher, utilisée dans les paramètres et dans la petite fenêtre de l'appui long.
export function FabActionList({ actions, value, onChange }) {
  return (
    <div className="mc-fab-list" role="radiogroup" aria-label="Action du bouton +">
      {actions.map((a, i) => (
        <button type="button" key={a.id} role="radio" aria-checked={value === a.id}
          className={`mc-fab-opt ${value === a.id ? 'on' : ''}`} style={{ animationDelay: `${i * 30}ms` }} onClick={() => onChange(a.id)}>
          <span className="mc-fab-opt-ico"><Line size={19}>{a.icon}</Line></span>
          <span className="mc-fab-opt-text"><strong>{a.label}</strong><small>{a.hint}</small></span>
          <span className="mc-fab-opt-check" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
        </button>
      ))}
    </div>
  );
}
