// Rôles et accès (réservé au responsable principal et au Super Administrateur).
// Les personnes s'inscrivent puis sont validées dans « Demandes d'adhésion » avec le rôle Membre ;
// ce panneau leur attribue ensuite Responsable, Bureau, Maître de chœur ou Chef de pupitre.
// Le serveur reste juge : droit roles.edit, rang, dernier responsable, Super Administrateur protégé.
import React, { useMemo, useState } from 'react';
import { updateUserRoles, adminResetPassword } from '../data/store';
import { PUPITRE_IDS, PUPITRE_NAMES, SECTION_IDS, SECTION_NAMES } from '../data/maps';
import { getInitials } from '../views/utils';

const EDITABLE_ROLES = [
  ['resp', 'Responsable', 'Tous les droits, validation des inscriptions et des rôles'],
  ['bureau', 'Bureau', 'Membres, séances, répertoire, informations, réglages'],
  ['maitre', 'Maître de chœur', 'Séances, pointage et répertoire'],
  ['chef', 'Chef de pupitre', 'Pointage et présences de sa section'],
];
const ROLE_ORDER = ['superadmin', 'resp', 'bureau', 'maitre', 'chef'];
const CHEF_PUPITRES = Object.keys(PUPITRE_IDS);

const roleLabel = (r) => {
  if (r.role === 'superadmin') return 'Super Administrateur';
  if (r.role === 'chef') {
    const where = [PUPITRE_NAMES[r.pupitre], r.section ? SECTION_NAMES[r.section] : ''].filter(Boolean).join(', ');
    return `Chef de pupitre${where ? ` (${where})` : ''}`;
  }
  return EDITABLE_ROLES.find(([id]) => id === r.role)?.[1] || '';
};

const summary = (account) => {
  const shown = [...account.roles].filter(r => r.role !== 'membre').sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  return shown.length ? shown.map(roleLabel).join(' · ') : 'Membre';
};

const RoleEditor = ({ account, onCancel, onSaved }) => {
  const initial = Object.fromEntries(account.roles.map(r => [r.role, r]));
  const [checked, setChecked] = useState(() => Object.fromEntries(EDITABLE_ROLES.map(([id]) => [id, !!initial[id]])));
  const [pupitre, setPupitre] = useState(PUPITRE_NAMES[initial.chef?.pupitre] || CHEF_PUPITRES[0]);
  const [section, setSection] = useState(SECTION_NAMES[initial.chef?.section] || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const issueResetCode = async () => {
    setResetBusy(true); setError(''); setCopied(false);
    try {
      const res = await adminResetPassword(account.id);
      setResetCode(res.resetCode || '');
    } catch (err) {
      setError(err.message || 'Impossible de générer le code.');
    } finally {
      setResetBusy(false);
    }
  };

  const copyResetCode = async () => {
    if (!resetCode) return;
    try { await navigator.clipboard?.writeText(resetCode); setCopied(true); } catch { /* copier manuellement */ }
  };

  const save = async () => {
    setSaving(true); setError('');
    const roles = [{ role: 'membre' }, ...EDITABLE_ROLES.filter(([id]) => checked[id]).map(([id]) => (
      id === 'chef' ? { role: 'chef', pupitre: PUPITRE_IDS[pupitre], section: SECTION_IDS[section] || null } : { role: id }
    ))];
    try {
      await updateUserRoles(account.id, roles);
      onSaved?.();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <div className="mc-role-editor">
      {EDITABLE_ROLES.map(([id, label, hint]) => (
        <label key={id} className="mc-role-option">
          <input type="checkbox" checked={checked[id]} onChange={(e) => setChecked(c => ({ ...c, [id]: e.target.checked }))} />
          <span><strong>{label}</strong><small>{hint}</small></span>
        </label>
      ))}
      {checked.chef && (
        <div className="mc-role-chef">
          <label className="mc-pending-field">
            <span>Pupitre</span>
            <select value={pupitre} onChange={(e) => setPupitre(e.target.value)}>
              {CHEF_PUPITRES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          <label className="mc-pending-field">
            <span>Section</span>
            <select value={section} onChange={(e) => setSection(e.target.value)}>
              <option value="">Les deux sections</option>
              {Object.keys(SECTION_IDS).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
      )}
      <p className="mc-hint">Sans case cochée, la personne garde le rôle Membre : elle consulte, sans rien gérer.</p>
      {resetCode ? (
        <div className="mc-role-option">
          <span>
            <strong>Code de réinitialisation (24 h)</strong>
            <small data-no-translate>{resetCode}</small>
          </span>
          <button type="button" className="mc-btn-ghost" onClick={copyResetCode}>{copied ? 'Copié' : 'Copier'}</button>
        </div>
      ) : (
        <button type="button" className="mc-btn-ghost" onClick={issueResetCode} disabled={saving || resetBusy}>
          {resetBusy ? 'Génération…' : 'Générer un code de réinitialisation'}
        </button>
      )}
      {error && <p className="mc-hint mc-error">{error}</p>}
      <div className="mc-pending-actions">
        <button type="button" className="mc-btn-ghost" onClick={onCancel} disabled={saving}>Annuler</button>
        <button type="button" className="mc-btn-primary" onClick={save} disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </div>
  );
};

const AdminManager = ({ organization, currentUserId, currentUserName, isOwner, onRolesSaved }) => {
  const [editingId, setEditingId] = useState(null);
  const [query, setQuery] = useState('');
  const accounts = useMemo(() => organization?.accounts || [], [organization?.accounts]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? accounts.filter(a => `${a.name} ${a.email}`.toLowerCase().includes(q)) : accounts;
    // Rôles de gestion d'abord, puis les membres, chacun par ordre alphabétique.
    const rank = (a) => Math.min(...a.roles.map(r => (ROLE_ORDER.indexOf(r.role) + 1) || 99));
    return [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'fr'));
  }, [accounts, query]);

  if (!isOwner) return <p className="mc-hint">Seul le responsable principal gère les rôles.</p>;

  return (
    <div className="mc-admins">
      {accounts.length > 6 && (
        <input type="search" className="mc-role-search" placeholder="Rechercher un compte…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Rechercher un compte" />
      )}
      {visible.length === 0 && <p className="mc-hint">{accounts.length ? 'Aucun compte ne correspond.' : 'Aucun compte validé pour l’instant.'}</p>}
      {visible.map(account => {
        const isMe = account.id === currentUserId;
        const name = isMe ? (account.name || currentUserName || 'Vous') : (account.name || 'Compte sans nom');
        const protectedAccount = account.roles.some(r => r.role === 'superadmin');
        const editing = editingId === account.id;
        return (
          <div key={account.id} className={`mc-role-row ${editing ? 'open' : ''}`}>
            <div className="mc-admin-row">
              <span className="mc-avatar">{getInitials(name)}</span>
              <span className="mc-member-info">
                <strong>{name}{isMe && <em className="mc-you">vous</em>}</strong>
                <small>{summary(account)}{account.status === 'disabled' ? ' · désactivé' : ''}{account.email ? ` · ${account.email}` : ''}</small>
              </span>
              {!protectedAccount && account.status === 'active' && (
                <button type="button" className="mc-admin-remove" aria-expanded={editing} onClick={() => setEditingId(editing ? null : account.id)}>
                  {editing ? 'Fermer' : 'Rôles'}
                </button>
              )}
            </div>
            {editing && <RoleEditor account={account} onCancel={() => setEditingId(null)} onSaved={() => { setEditingId(null); onRolesSaved?.(name); }} />}
          </div>
        );
      })}
      <p className="mc-hint">Validez d’abord l’inscription dans « Demandes d’adhésion », puis attribuez ici le rôle voulu.</p>
    </div>
  );
};

export default AdminManager;
