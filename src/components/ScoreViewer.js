import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Aperçu de la partition : une fenêtre arrondie posée sur le tiers central de l'écran.
// PDF dessiné page par page (pdf.js chargé à la demande), image affichée telle quelle.
const WORKER = `${process.env.PUBLIC_URL || '.'}/pdfjs/pdf.worker.min.js`;

const ScoreViewer = ({ url, title, isImage, onClose }) => {
  const pagesRef = useRef(null);
  const [state, setState] = useState(isImage ? 'ready' : 'loading'); // loading | ready | error
  const [count, setCount] = useState(isImage ? 1 : 0);
  const [page, setPage] = useState(1);
  const [closing, setClosing] = useState(false);

  const close = () => { setClosing(true); setTimeout(onClose, 180); };

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (isImage) return undefined;
    let cancelled = false;
    let doc = null;
    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf');
        pdfjs.GlobalWorkerOptions.workerSrc = WORKER;
        doc = await pdfjs.getDocument({ url }).promise;
        if (cancelled) return;
        setCount(doc.numPages);
        const box = pagesRef.current;
        const width = (box?.clientWidth || 320) - 16;
        const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
        for (let n = 1; n <= doc.numPages; n += 1) {
          const p = await doc.getPage(n);
          if (cancelled) return;
          const base = p.getViewport({ scale: 1 });
          const vp = p.getViewport({ scale: (width / base.width) * ratio });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
          canvas.className = 'mc-sv-page';
          canvas.dataset.page = n;
          canvas.setAttribute('aria-label', `Page ${n}`);
          box.appendChild(canvas);
          await p.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
          if (n === 1) setState('ready');
        }
      } catch (err) {
        console.error('Aperçu PDF :', err);
        if (!cancelled) setState('error');
      }
    })();
    return () => { cancelled = true; if (doc) doc.destroy(); };
  }, [url, isImage]);

  // Numéro de la page la plus visible pendant le défilement.
  const onScroll = e => {
    const box = e.currentTarget;
    const mid = box.scrollTop + box.clientHeight / 2;
    const hit = [...box.querySelectorAll('.mc-sv-page')].find(c => c.offsetTop + c.offsetHeight >= mid);
    if (hit) setPage(Number(hit.dataset.page) || 1);
  };

  const fileName = `${(title || 'partition').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'partition'}${isImage ? '' : '.pdf'}`;

  return createPortal(
    <div className={`mc-sv ${closing ? 'out' : ''}`} onClick={close} role="dialog" aria-modal="true" aria-label={`Partition : ${title}`}>
      <div className="mc-sv-card" onClick={e => e.stopPropagation()}>
        <div className="mc-sv-head">
          <div className="mc-sv-title">
            <strong data-no-translate>{title}</strong>
            <small>{isImage ? 'Image' : count ? `Page ${page} sur ${count}` : 'PDF'}</small>
          </div>
          <a className="mc-sv-btn" href={url} download={fileName} target="_blank" rel="noopener noreferrer" aria-label="Télécharger" title="Télécharger">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" /></svg>
          </a>
          <button type="button" className="mc-sv-btn" onClick={close} aria-label="Fermer">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="mc-sv-pages" onScroll={onScroll}>
          <div className="mc-sv-stack" ref={pagesRef} />
          {isImage && <img className="mc-sv-page" src={url} alt={`Partition : ${title}`} onError={() => setState('error')} />}
          {state === 'loading' && <div className="mc-sv-wait"><i /><span>Ouverture de la partition…</span></div>}
          {state === 'error' && <div className="mc-sv-wait"><span>Aperçu impossible. Utilisez le bouton de téléchargement.</span></div>}
        </div>
      </div>
    </div>,
    document.querySelector('.App') || document.body
  );
};

export default ScoreViewer;
