// Filtres d'une page, regroupés : « Tous » d'abord, puis une icône de filtre qui ouvre les choix
// propres à la page (pupitres, période, type de document…). Le filtre actif s'affiche à côté de l'icône.
import React, { useState } from 'react';
import ContextMenu from './ContextMenu';
import { LineIcon } from './LineIcons';

export default function FilterBar({ value, onChange, options, allValue = 'all', allLabel = 'Tous', title = 'Filtrer', children }) {
  const [anchor, setAnchor] = useState(null);
  const active = options.find(o => o.value === value && value !== allValue);
  return (
    <div className="mc-filter-bar" role="group" aria-label={title}>
      <button type="button" className={`mc-filter-all ${active ? '' : 'active'}`} aria-pressed={!active} onClick={() => onChange(allValue)}>
        {allLabel}
      </button>
      <button type="button" className={`mc-filter-open ${active ? 'active' : ''}`} aria-haspopup="menu"
        aria-label={active ? `${title} : ${active.label}` : title} onClick={e => setAnchor(e.currentTarget)}>
        <LineIcon name="filter" size={18} strokeWidth={2} />
        {active && <span>{active.label}</span>}
      </button>
      {children}
      {anchor && (
        <ContextMenu
          anchor={anchor}
          title={title}
          onClose={() => setAnchor(null)}
          items={options.map(o => ({ label: o.label, icon: o.value === value ? 'check' : '', onSelect: () => onChange(o.value) }))}
        />
      )}
    </div>
  );
}
