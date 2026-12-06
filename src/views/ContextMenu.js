import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LineIcon } from './LineIcons';

// Menu contextuel ancré sur un élément (appui long, bouton « … »).
// items: [{ label, icon, onSelect, danger, href, external }]
export default function ContextMenu({ anchor, title, items, onClose }) {
  const ref = useRef(null);
  const [position, setPosition] = useState({ top: -9999, left: -9999 });
  // Le relâchement d'un appui long produit un clic : il ne doit pas refermer le menu.
  const openedAt = useRef(Date.now());
  const closeFromLayer = () => { if (Date.now() - openedAt.current > 450) onClose(); };

  useLayoutEffect(() => {
    if (!anchor || !ref.current) return;
    const rect = anchor.getBoundingClientRect();
    const menu = ref.current.getBoundingClientRect();
    const margin = 10;
    let top = rect.bottom + 6;
    if (top + menu.height > window.innerHeight - margin) top = Math.max(margin, rect.top - menu.height - 6);
    let left = rect.right - menu.width;
    left = Math.min(Math.max(margin, left), window.innerWidth - menu.width - margin);
    setPosition({ top, left });
  }, [anchor]);

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector('button, a')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Portail : les vues ont un backdrop-filter qui crée un contexte d'empilement
  // placé sous la navigation flottante.
  return createPortal(
    <div className="mc-menu-layer" onClick={closeFromLayer} role="presentation">
      <div
        ref={ref}
        className="mc-menu"
        role="menu"
        aria-label={title}
        style={{ top: position.top, left: position.left }}
        onClick={(event) => event.stopPropagation()}
      >
        {title && <div className="mc-menu-title">{title}</div>}
        {items.filter(Boolean).map((item) => item.href ? (
          <a
            key={item.label}
            role="menuitem"
            className="mc-menu-item"
            href={item.href}
            target={item.external ? '_blank' : undefined}
            rel={item.external ? 'noreferrer' : undefined}
            onClick={onClose}
          >
            <span aria-hidden="true"><LineIcon name={item.icon} size={17} /></span>{item.label}
          </a>
        ) : (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            className={`mc-menu-item ${item.danger ? 'danger' : ''}`}
            onClick={() => { onClose(); item.onSelect(); }}
          >
            <span aria-hidden="true"><LineIcon name={item.icon} size={17} /></span>{item.label}
          </button>
        ))}
      </div>
    </div>,
    document.body
  );
}
