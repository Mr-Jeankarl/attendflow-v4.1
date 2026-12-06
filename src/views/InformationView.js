import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLongPress } from './utils';
import { uiLocale } from '../i18n';
import { LineIcon } from './LineIcons';
import EmptyState from '../components/EmptyState';

export const INFO_CATEGORIES = [
  { key: 'annonces', label: 'Annonces', icon: 'megaphone', all: 'toutes les annonces' },
  { key: 'organisation', label: 'Organisation', icon: 'organisation', all: 'toute l’organisation' },
  { key: 'documents', label: 'Documents', icon: 'folder', all: 'tous les documents' },
  { key: 'vie', label: 'Vie du chœur', icon: 'heart', all: 'toute la vie du chœur' },
];

const toDate = (item) => { const d = new Date(item.date || item.createdAt || 0); return Number.isNaN(d.getTime()) ? new Date(0) : d; };
const fmt = (item) => toDate(item).toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

function ItemList({ items, canManage, onEdit, onDelete, compact = false }) {
  if (!items.length) return <EmptyState kind="info" compact={compact} title="Aucune publication pour le moment" text={compact ? undefined : 'Les annonces, documents et nouvelles du chœur apparaîtront ici.'} />;
  return (
    <ul className="mc-info-list">
      {items.map(item => (
        <li key={item.id}>
          <span className="mc-info-date">{fmt(item)}</span>
          <strong>{item.title}</strong>
          {item.body && <p>{item.body}</p>}
          {item.fileUrl && <a className="mc-link-btn" href={item.fileUrl} target="_blank" rel="noreferrer">Ouvrir la pièce jointe <LineIcon name="external" size={14} /></a>}
          {canManage && <div className="mc-info-actions"><button type="button" className="mc-btn-ghost" onClick={() => onEdit(item)}>Modifier</button><button type="button" className="mc-btn-ghost danger" onClick={() => onDelete(item)}>Supprimer</button></div>}
        </li>
      ))}
    </ul>
  );
}

function Editor({ item, onClose, onSave, onUpload }) {
  const [category, setCategory] = useState(item?.category || 'annonces');
  const [title, setTitle] = useState(item?.title || '');
  const [body, setBody] = useState(item?.body || '');
  const [fileUrl, setFileUrl] = useState(item?.fileUrl || '');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    if (!title.trim()) { setError('Le titre est obligatoire.'); return; }
    setBusy(true); setError('');
    try {
      let attachment = fileUrl;
      if (file) {
        if (file.size > 10 * 1024 * 1024) throw new Error('La pièce jointe ne doit pas dépasser 10 Mo.');
        if (!/^(application\/pdf|image\/(jpeg|png|webp|gif))$/.test(file.type)) throw new Error('Choisissez un PDF ou une image JPG, PNG, WebP ou GIF.');
        attachment = await onUpload(file);
      }
      await onSave({ ...item, category, title: title.trim(), body: body.trim(), fileUrl: attachment || undefined });
      onClose();
    } catch (e) { setError(e.message || 'Impossible d’enregistrer la publication.'); }
    finally { setBusy(false); }
  };
  return <Sheet title={item ? 'Modifier la publication' : 'Nouvelle publication'} onClose={onClose}>
    <form className="mc-info-editor" onSubmit={submit}>
      <label>Catégorie<select value={category} onChange={e => setCategory(e.target.value)}>{INFO_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
      <label>Titre<input value={title} onChange={e => setTitle(e.target.value)} maxLength={160} required /></label>
      <label>Contenu<textarea value={body} onChange={e => setBody(e.target.value)} rows={5} maxLength={8000} placeholder="Rédigez votre information…" /></label>
      <label>Pièce jointe (PDF ou image)<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
      {fileUrl && !file && <div className="mc-info-attachment"><a href={fileUrl} target="_blank" rel="noreferrer">Pièce jointe actuelle</a><button type="button" className="mc-link-btn" onClick={() => setFileUrl('')}>Retirer</button></div>}
      {error && <p className="mc-form-error" role="alert">{error}</p>}
      <button className="mc-btn-primary wide" type="submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
    </form>
  </Sheet>;
}

function Sheet({ title, onClose, children, footer }) {
  const openedAt = useRef(Date.now());
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="mc-sheet-layer" onClick={() => { if (Date.now() - openedAt.current > 450) onClose(); }} role="presentation">
      <div className="mc-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="mc-sheet-head"><h3>{title}</h3><button type="button" className="mc-icon-btn" aria-label="Fermer" onClick={onClose}><LineIcon name="close" size={18} /></button></div>
        <div className="mc-sheet-body">{children}</div>
        {footer && <div className="mc-sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export default function InformationView({ items: rawItems, isAdmin, onSave, onDelete, onUpload }) {
  const items = useMemo(() => Object.values(rawItems || {}).filter(i => i && i.title).sort((a, b) => toDate(b) - toDate(a)), [rawItems]);
  const [page, setPage] = useState(null); // clé de catégorie, 'all' ou null
  const [sheet, setSheet] = useState(null); // clé de catégorie
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [editor, setEditor] = useState(undefined);

  const openSheet = useCallback((key) => setSheet(key), []);
  const { bind, consumeLongPress } = useLongPress(openSheet);
  const byCat = (key) => items.filter(i => i.category === key);
  const catOf = (key) => INFO_CATEGORIES.find(c => c.key === key);
  const confirmDelete = (item) => { if (window.confirm(`Supprimer « ${item.title} » ?`)) onDelete(item.id); };

  if (page) {
    const query = search.trim().toLowerCase();
    const scoped = (page === 'all' ? items : byCat(page))
      .filter(i => page !== 'all' || catFilter === 'all' || i.category === catFilter)
      .filter(i => !query || `${i.title} ${i.body || ''}`.toLowerCase().includes(query));
    return (
      <div className="information-view mc-view">
        <button type="button" className="mc-back-float" onClick={() => { setPage(null); setSearch(''); setCatFilter('all'); }} aria-label="Retour aux informations" title="Retour aux informations">
          <LineIcon name="arrowBack" size={22} strokeWidth={2.2} />
        </button>
        <div className="mc-heading"><div><h2>{page === 'all' ? 'Toutes les informations' : catOf(page).label}</h2></div><span className="mc-count">{scoped.length}</span></div>
        <div className="mc-toolbar">
          <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…" aria-label="Rechercher une information" />
          {page === 'all' && (
            <select value={catFilter} onChange={e => setCatFilter(e.target.value)} aria-label="Catégorie">
              <option value="all">Toutes les catégories</option>
              {INFO_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          )}
        </div>
        {isAdmin && <button type="button" className="mc-btn-primary" onClick={() => setEditor(null)}>＋ Nouvelle publication</button>}
        <ItemList items={scoped} canManage={isAdmin} onEdit={setEditor} onDelete={confirmDelete} />
        {editor !== undefined && <Editor item={editor} onClose={() => setEditor(undefined)} onSave={onSave} onUpload={onUpload} />}
      </div>
    );
  }

  return (
    <div className="information-view mc-view">
      <div className="mc-heading">
        <div><h2>Informations</h2></div>
        {isAdmin && <button type="button" className="mc-btn-primary" onClick={() => setEditor(null)}>＋ Publier</button>}
      </div>

      <div className="mc-info-grid">
        {INFO_CATEGORIES.map(cat => {
          const list = byCat(cat.key);
          return (
            <button
              type="button"
              key={cat.key}
              className={`mc-info-tile ${cat.key}`}
              onClick={() => { if (!consumeLongPress()) setPage(cat.key); }}
              {...bind(cat.key)}
            >
              <span className="mc-info-tile-head"><span className="mc-info-icon" aria-hidden="true"><LineIcon name={cat.icon} size={20} /></span><span className="mc-info-counter">{list.length}</span></span>
              <strong>{cat.label}</strong>
              <small>{list[0]?.title || 'Rien de publié'}</small>
            </button>
          );
        })}
      </div>
      <p className="mc-hint">Appui long sur une catégorie pour un aperçu rapide.</p>

      <section className="mc-card">
        <div className="mc-card-head"><h3>Dernières informations</h3>{items.length > 0 && <button type="button" className="mc-link-btn" onClick={() => setPage('all')}>Voir tout</button>}</div>
        {items.length ? (
          <ul className="mc-info-latest">
            {items.slice(0, 4).map(item => (
              <li key={item.id}>
                <span className="mc-info-icon small" aria-hidden="true"><LineIcon name={catOf(item.category)?.icon || 'megaphone'} size={17} /></span>
                <span><strong>{item.title}</strong><small>{catOf(item.category)?.label || 'Information'} · {fmt(item)}</small></span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState kind="info" compact title="Aucune information publiée" text="Les annonces récentes s’afficheront ici." />
        )}
      </section>

      {editor !== undefined && <Editor item={editor} onClose={() => setEditor(undefined)} onSave={onSave} onUpload={onUpload} />}
      {sheet && (
        <Sheet
          title={catOf(sheet).label}
          onClose={() => setSheet(null)}
          footer={<button type="button" className="mc-btn-primary wide" onClick={() => { setSheet(null); setPage(sheet); }}>Ouvrir {catOf(sheet).all}</button>}
        >
          <ItemList compact items={byCat(sheet)} canManage={isAdmin} onEdit={(item) => { setSheet(null); setEditor(item); }} onDelete={confirmDelete} />
        </Sheet>
      )}
    </div>
  );
}
