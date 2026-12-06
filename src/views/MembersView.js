import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ContextMenu from './ContextMenu';
import FilterBar from './FilterBar';
import { EXTRA_PUPITRES, MAIN_PUPITRES, getInitials, phoneDigits, useLongPress } from './utils';
import { LineIcon } from './LineIcons';
import EmptyState from '../components/EmptyState';

const ALL_PUPITRES = [...MAIN_PUPITRES, ...EXTRA_PUPITRES];

export default function MembersView({ members, mySection = '', sections = [], isAdmin, onOpen, onEdit, onDelete, onAdd, onOpenPending }) {
  // Par défaut : la section de l'utilisateur. « all » montre les deux villes.
  const [section, setSectionState] = useState(mySection || 'all');
  // Tant que l'utilisateur n'a rien choisi, la vue suit sa section dès qu'elle est connue (chargement, inscription).
  const picked = useRef(false);
  const setSection = (value) => { picked.current = true; setSectionState(value); };
  useEffect(() => { if (!picked.current && mySection) setSectionState(mySection); }, [mySection]);
  const inSection = useCallback(m => section === 'all' || !m.section || m.section === section, [section]);
  const visibleMembers = useMemo(() => members.filter(inSection), [members, inSection]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [menu, setMenu] = useState(null); // { member, anchor }

  const openMenu = useCallback((member, anchor) => setMenu({ member, anchor }), []);
  const { bind, consumeLongPress } = useLongPress(openMenu);

  const groups = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = visibleMembers.filter(m =>
      (filter === 'all' || m.pupitre === filter) &&
      (m.name || '').toLowerCase().includes(query));
    const sorted = [...filtered].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fr'));
    const known = ALL_PUPITRES.filter(p => sorted.some(m => m.pupitre === p)).map(p => [p, sorted.filter(m => m.pupitre === p)]);
    const others = sorted.filter(m => !ALL_PUPITRES.includes(m.pupitre));
    if (others.length) known.push(['Pupitre non renseigné', others]);
    return known;
  }, [visibleMembers, search, filter]);

  const count = groups.reduce((total, [, list]) => total + list.length, 0);

  const menuItems = (member) => {
    if (member.pending) return [isAdmin ? { label: 'Voir la demande', icon: 'inbox', onSelect: () => onOpenPending?.(member) } : { label: 'Voir le profil', icon: 'user', onSelect: () => onOpen(member) }];
    const digits = phoneDigits(member.phone);
    return [
      isAdmin && { label: 'Modifier', icon: 'edit', onSelect: () => onEdit(member) },
      digits && { label: 'Appeler', icon: 'phone', href: `tel:${digits}` },
      digits && { label: 'WhatsApp', icon: 'chat', href: `https://wa.me/${digits.replace(/^\+/, '')}`, external: true },
      isAdmin && { label: 'Supprimer', icon: 'trash', danger: true, onSelect: () => onDelete(member.id, member.name) },
      !isAdmin && !digits && { label: 'Voir le profil', icon: 'user', onSelect: () => onOpen(member) },
    ];
  };

  return (
    <div className="members-view mc-view mc-fixed-view">
      <div className="mc-fixed-head">
      {/* Une seule ligne : la section (segment compact) à gauche, le nombre de membres à droite. */}
      <div className="mc-heading mc-heading-row">
        <h2>Membres</h2>
        {sections.length > 1 && (
          <div className="mc-section-switch" role="group" aria-label="Section">
            {[...sections.map(sec => [sec, sec.split('-')[0] === 'Ouagadougou' ? 'Ouaga' : sec.split('-')[0]]), ['all', 'Toutes']].map(([value, label]) => (
              <button key={value} type="button" className={section === value ? 'active' : ''} aria-pressed={section === value} onClick={() => setSection(value)}
                title={value === mySection ? 'Ma section' : undefined}>
                {label}{value === mySection && <i className="mc-mine" aria-label="ma section" />}
              </button>
            ))}
          </div>
        )}
        <span className="mc-count">{visibleMembers.length} membre{visibleMembers.length > 1 ? 's' : ''}</span>
      </div>

      <div className="mc-toolbar">
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher un nom…"
          aria-label="Rechercher un membre"
        />
        {isAdmin && (
          <button type="button" onClick={onAdd} className="mc-add-member" aria-label="Ajouter un membre">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="8" r="3.6" /><path d="M3.5 19.5c.7-3.4 3.3-5.4 6.5-5.4 1.4 0 2.7.4 3.7 1.1M18 13v6M15 16h6" /></svg>
            <span>Ajouter</span>
          </button>
        )}
      </div>

      <FilterBar value={filter} onChange={setFilter} title="Pupitre"
        options={ALL_PUPITRES.map(p => ({ value: p, label: p }))} />
      </div>

      <div className="mc-scroll">
      {count === 0 ? (
        visibleMembers.length ? (
          <EmptyState kind="search" title="Aucun membre trouvé" text="Vérifiez l’orthographe du nom ou choisissez un autre pupitre." />
        ) : (
          <EmptyState kind="members" title="Aucun membre pour le moment" text={isAdmin ? 'Ajoutez les choristes ou validez les demandes d’inscription : ils apparaîtront ici, rangés par pupitre.' : 'Les choristes de cette section apparaîtront ici, rangés par pupitre.'} />
        )
      ) : (
        <div className="mc-member-groups">
          {groups.map(([pupitre, list]) => (
            <section key={pupitre} className="mc-member-group">
              <div className="mc-group-heading"><h3>{pupitre}</h3><span>{list.length}</span></div>
              <div className="mc-member-list">
                {list.map(member => (
                  <div
                    key={member.id}
                    className={`mc-member-row ${member.pending ? 'pending' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => { if (!consumeLongPress()) onOpen(member); }}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(member); } }}
                    {...bind(member)}
                  >
                    <span className="mc-avatar">{member.photo ? <img src={member.photo} alt="" /> : getInitials(member.name)}</span>
                    <span className="mc-member-info">
                      <strong>{member.name}{member.pending && <em className="mc-pending-tag">En attente</em>}</strong>
                      <small>{[member.role, member.pupitre || 'Pupitre non renseigné', section === 'all' ? member.section : null].filter(Boolean).join(' · ')}</small>
                    </span>
                    <button
                      type="button"
                      className="mc-row-more"
                      aria-label={`Actions pour ${member.name}`}
                      onClick={e => { e.stopPropagation(); openMenu(member, e.currentTarget); }}
                      onKeyDown={e => e.stopPropagation()}
                    ><LineIcon name="more" size={20} /></button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      </div>

      {menu && (
        <ContextMenu
          anchor={menu.anchor}
          title={menu.member.name}
          onClose={() => setMenu(null)}
          items={menuItems(menu.member)}
        />
      )}
    </div>
  );
}
