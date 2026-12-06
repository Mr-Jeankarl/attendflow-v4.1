import React from 'react';
import { isDemoMode } from '../data/config';
import { SETTINGS_ICONS } from './ShellIcons';
import { LineIcon } from './LineIcons';

// Paramètres : quatre cartes (Compte, Préférences, Application, Déconnexion).
// Chaque ligne ouvre un panneau dont le contenu est fourni par App.
export const SETTINGS_ROWS = {
  profile: { icon: '♙', label: 'Mon profil', hint: 'Informations personnelles et compte' },
  appearance: { icon: '◐', label: 'Apparence', hint: 'Thème, couleurs et affichage' },
  quick: { icon: '+', label: 'Bouton +', hint: 'Choisir l’action du bouton du dock' },
  notifications: { icon: '♧', label: 'Notifications', hint: 'Activer ou désactiver' },
  access: { icon: '⚿', label: 'Le chœur et les accès', hint: 'Nom, logo, demandes d’adhésion, rôles' },
  about: { icon: 'ⓘ', label: 'À propos de MyChord', hint: 'Version de l’application' },
};

const CARDS = [
  { key: 'account', title: 'Compte', rows: ['profile'] },
  { key: 'prefs', title: 'Préférences', rows: ['appearance', 'quick', 'notifications'] },
  { key: 'app', title: 'Application', rows: ['access', 'about'] },
];

export default function SettingsView({ panel, onPanel, panels, profile, badges = {}, onSignOut }) {
  if (panel && panels[panel]) {
    const row = SETTINGS_ROWS[panel];
    // Un toucher dans le vide autour de la carte la referme, comme le bouton de retour posé en bas,
    // à portée du pouce.
    const closeOnEmpty = (e) => { if (e.target === e.currentTarget || e.target.classList?.contains('mc-settings-panel')) onPanel(null); };
    return (
      <div className="settings-view mc-view mc-settings-open" onClick={closeOnEmpty}>
        <div className="mc-heading"><div><h2>{row.label}</h2></div></div>
        <div className="mc-settings-panel" onClick={closeOnEmpty}>{panels[panel]}</div>
        <button type="button" className="mc-back-float" onClick={() => onPanel(null)} aria-label="Retour aux paramètres" title="Retour aux paramètres">
          <LineIcon name="arrowBack" size={22} strokeWidth={2.2} />
        </button>
      </div>
    );
  }

  return (
    <div className="settings-view mc-view">
      <div className="mc-heading"><div><h2>Paramètres</h2></div></div>
      {CARDS.map(card => (
        <section key={card.key} className={`mc-settings-card ${card.key}`} aria-label={card.title}>
          <h3>{card.title}</h3>
          {card.rows.map(key => {
            const row = SETTINGS_ROWS[key];
            const isProfile = key === 'profile';
            return (
              <button type="button" key={key} className="mc-settings-row" onClick={() => onPanel(key)}>
                {isProfile && profile?.photo ? (
                  <span className="mc-settings-photo"><img src={profile.photo} alt="" /></span>
                ) : (
                  <span className="mc-settings-icon" aria-hidden="true">{isProfile && profile?.initials ? profile.initials : SETTINGS_ICONS[key]}</span>
                )}
                <span className="mc-settings-text">
                  <strong>{isProfile && profile?.name ? profile.name : row.label}</strong>
                  <small>{isProfile && profile?.email ? profile.email : row.hint}</small>
                </span>
                {badges[key] > 0 && <span className="mc-badge">{badges[key]}</span>}
                <span className="mc-chevron" aria-hidden="true">›</span>
              </button>
            );
          })}
        </section>
      ))}
      <section className="mc-settings-card logout" aria-label="Déconnexion">
        <button type="button" className="mc-settings-row" onClick={() => onSignOut()}>
          <span className="mc-settings-icon" aria-hidden="true">{SETTINGS_ICONS.logout}</span>
          <span className="mc-settings-text"><strong>{isDemoMode ? 'Quitter la démo' : 'Se déconnecter'}</strong><small>{isDemoMode ? 'Revenir à la page de connexion' : 'Quitter la session sur cet appareil'}</small></span>
          <span className="mc-chevron" aria-hidden="true">›</span>
        </button>
      </section>
    </div>
  );
}
