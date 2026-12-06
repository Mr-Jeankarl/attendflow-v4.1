import React, { useEffect, useRef } from 'react';

// Confirmation (coche verte) ou refus (croix rouge qui secoue) au centre de l'écran.
// SVG et CSS seulement, sans ressource distante. Un toucher la ferme plus tôt.
const ValidationAnimation = ({ message, detail, type = 'success', size, onComplete }) => {
  const isError = type === 'error';
  const isDelete = type === 'delete';
  // La durée court dès l'apparition : un nouveau rendu de la page ne la relance pas.
  const done = useRef(onComplete);
  done.current = onComplete;
  const finish = () => { const fn = done.current; done.current = null; fn?.(); };
  useEffect(() => {
    const timer = setTimeout(finish, isError ? (size === 'small' ? 2300 : 2800) : (size === 'small' ? 1300 : 1700));
    return () => clearTimeout(timer);
  }, [isError, size]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`mc-vd ${type}${size === 'small' ? ' small' : ''}`} role={isError ? 'alert' : 'status'} aria-live="assertive" onClick={finish}>
      <div className="mc-vd-inner">
        <span className="mc-vd-badge" aria-hidden="true">
          <span className="mc-vd-halo" />
          <svg className="mc-vd-disc" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="50" />
            {isError || isDelete
              ? <path className="mc-vd-mark" d="M36 36 L64 64 M64 36 L36 64" />
              : <path className="mc-vd-mark" d="M29 52 L43 66 L72 36" />}
          </svg>
        </span>
        {message && <h3>{message}</h3>}
        {detail && <p>{detail}</p>}
      </div>
    </div>
  );
};

export default ValidationAnimation;
