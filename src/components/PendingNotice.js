// Bandeau des comptes en attente de validation : la personne consulte déjà l'application
// (lecture seule, sans rôle) et voit où en est sa demande. Remplace l'ancien écran bloquant.
import React, { useState } from 'react';
import { refreshMe } from '../data/store';

const ClockIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />
  </svg>
);

// compact : version de l'accueil, sur une ligne, sans dépliage (la page d'accueil a une hauteur fixe).
const PendingNotice = ({ requestedPupitre, compact = false }) => {
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState('');

  const check = async () => {
    setChecking(true); setNote('');
    try {
      const u = await refreshMe();
      if (u?.status === 'pending') setNote('Pas encore validée. Réessayez un peu plus tard.');
    } catch (err) {
      setNote(err.message);
    } finally {
      setChecking(false);
    }
  };

  if (compact) {
    return (
      <section className="mc-pending-notice compact" aria-live="polite">
        <div className="mc-pending-notice-head">
          <span className="mc-pending-notice-icon"><ClockIcon /></span>
          <span className="mc-pending-notice-text">
            <strong>Inscription en attente de validation</strong>
            <small>{note || 'Consultation seule, en attendant votre rôle.'}</small>
          </span>
          <button type="button" className="mc-pending-notice-check" onClick={check} disabled={checking}>{checking ? '…' : 'Vérifier'}</button>
        </div>
      </section>
    );
  }

  return (
    <section className={`mc-pending-notice ${open ? 'open' : ''}`} aria-live="polite">
      <button type="button" className="mc-pending-notice-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="mc-pending-notice-icon"><ClockIcon /></span>
        <span className="mc-pending-notice-text">
          <strong>Inscription en attente de validation</strong>
          <small>Vous pouvez consulter l’application. Le responsable vous attribuera votre rôle.</small>
        </span>
      </button>
      {open && (
        <div className="mc-pending-notice-body">
          <p>En attendant, vous consultez les séances, le répertoire et les informations, sans rien modifier. Une fois validé, vous figurerez parmi les membres pointés lors des séances.</p>
          {requestedPupitre && <p className="mc-pending-notice-meta">Pupitre demandé : <span>{requestedPupitre}</span></p>}
          <button type="button" className="mc-btn-primary" onClick={check} disabled={checking}>{checking ? 'Vérification…' : 'Vérifier ma validation'}</button>
          {note && <p className="mc-pending-notice-note">{note}</p>}
        </div>
      )}
    </section>
  );
};

export default PendingNotice;
