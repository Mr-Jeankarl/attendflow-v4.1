// src/App.js
// Application principale MyChord : données sur l'API Cloudflare (hors ligne d'abord) ou démo.

import React, { useState, useEffect, useRef, useMemo } from 'react';
import './App.css';
import { HomeRing, HomeTitle, sectionHint, HomeCalendarIcon, HomeMembersIcon, HomeBookIcon, CountUp } from './views/HomeParts';
import { IconHome, IconMusic, IconMembers, IconGrid, IconChevron, MODULE_ICONS, BrandLogo } from './views/ShellIcons';
import { isDemoMode } from './data/config';
import { setSystemBarsTheme } from './platform';
import { PUPITRE_NAMES } from './data/maps';
import * as store from './data/store';

// Composants
import AuthScreen from './components/AuthScreen';
import PendingNotice from './components/PendingNotice';
import EmptyState from './components/EmptyState';

import AdminManager from './components/AdminManager';
import RepertoireView from './components/RepertoireView';
import ValidationAnimation from './components/ValidationAnimation';
import MembersView from './views/MembersView';
import HistoryView from './views/HistoryView';
import StatsView from './views/StatsView';
import AlertsView, { useUnreadAlertCount } from './views/AlertsView';
import { LineIcon } from './views/LineIcons';
import InformationView from './views/InformationView';
import SettingsView from './views/SettingsView';
import AppearancePanel, { measureLuminance, shrinkImage } from './views/AppearancePanel';
import IslandPlayer from './views/IslandPlayer';
import ExportSheet from './views/ExportSheet';
import { useSheet } from './views/Pickers';
import { DateField, TimeField } from './views/Pickers';
import { sessionCounts, formatLongDate, getInitials as initialsOf } from './views/utils';
import { getLang, onLangChange, startTranslation, uiLocale } from './i18n';
import { FabActionList, FabIcon, FAB_ACTIONS, fabActionsFor, defaultFabAction } from './views/FabActions';

const APP_VERSION = '4.8.0';


// Liste des catégories/pupitres
const PUPITRES = ['Soprano', 'Alto', 'Ténor', 'Basse', 'Instrumentistes', 'Maître de chœur'];
const SECTIONS = ['Bobo-Dioulasso', 'Ouagadougou'];


// ==========================================
// COMPOSANT LOCAL - Ligne d'un membre en attente
// ==========================================
function PendingMemberRow({ pending, pendingId, pendingPupitres, setPendingPupitres, onApprove, onReject }) {
  const selectedPupitre = pendingPupitres[pendingId] || pending.pupitre || PUPITRES[0];

  const requestDate = pending.requestedAt
    ? new Date(pending.requestedAt).toLocaleDateString(uiLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' })
    : 'Date inconnue';

  return (
    <div className="mc-pending">
      <div className="mc-pending-head">
        <span className="mc-avatar">{initialsOf(pending.name || '?')}</span>
        <span className="mc-member-info">
          <strong>{pending.name || 'Nom inconnu'}</strong>
          <small>{[pending.section, pending.email].filter(Boolean).join(' · ')}</small>
          <small>Demande le {requestDate}</small>
        </span>
      </div>
      <label className="mc-pending-field">
        <span>Pupitre</span>
        <select value={selectedPupitre} onChange={(e) => setPendingPupitres(prev => ({ ...prev, [pendingId]: e.target.value }))}>
          {PUPITRES.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <div className="mc-pending-actions">
        <button type="button" className="mc-btn-ghost" onClick={() => onReject(pendingId)}>Refuser</button>
        <button type="button" className="mc-btn-primary" onClick={() => onApprove(pendingId, selectedPupitre)}>Valider</button>
      </div>
    </div>
  );
}

const VIEW_TITLES = {
  home: 'Accueil', history: 'Historique', members: 'Membres', newSession: 'Nouvelle séance',
  repertoire: 'Répertoire', stats: 'Statistiques', alerts: 'Alertes', information: 'Informations', settings: 'Paramètres',
};
const SECONDARY_MODULES = [['history', 'Historique'], ['stats', 'Statistiques'], ['alerts', 'Alertes'], ['information', 'Informations'], ['settings', 'Paramètres']];

// Pages dont l'en-tête (titre, recherche, filtres) reste en place : seule la liste défile.
const FIXED_LIST_VIEWS = ['repertoire', 'history', 'members'];

function App() {
  // Langue de l'interface : le DOM est traduit à la volée, et l'état sert à refaire les dates.
  const [lang, setLangState] = useState(getLang());
  useEffect(() => { startTranslation(document.body); return onLangChange(setLangState); }, []);
  // Données et compte : tout vient du module store (API Cloudflare hors ligne d'abord, ou démo).
  const [snap, setSnap] = useState(() => store.getSnapshot());
  useEffect(() => { const off = store.subscribe(setSnap); store.start(); return off; }, []);
  const isAuthenticated = snap.status !== 'signedOut';
  // Le nom modifié en démonstration reste dans la démonstration.
  const DISPLAY_NAME_KEY = isDemoMode ? 'mc_demo_display_name' : 'mc_display_name';
  const currentUser = snap.user && { ...snap.user, displayName: localStorage.getItem(DISPLAY_NAME_KEY) || snap.user.displayName };
  const organization = snap.organization;
  const isOwner = snap.isOwner;
  const isSuperAdmin = !!snap.user?.roles?.some(role => (role.role_id || role.role) === 'superadmin');
  const isPendingMember = !!snap.awaitingApproval;
  const requestedPupitre = snap.user?.pupitre || '';
  const loading = snap.status === 'loading';
  const isOnline = snap.online;
  const isSyncing = snap.syncing;
  const [pendingPupitres, setPendingPupitres] = useState({});

  // États de navigation
  const [currentView, setCurrentView] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('view');
    return ['information', 'history', 'alerts'].includes(requested) ? requested : 'home';
  });
  const [moduleMenuOpen, setModuleMenuOpen] = useState(false);
  // Bouton + personnalisable (choix gardé sur l'appareil) ; appui long = choisir l'action.
  const [fabPick, setFabPick] = useState(() => localStorage.getItem('mc_fab_action'));
  const [fabPicker, setFabPicker] = useState(false);
  const [repIntent, setRepIntent] = useState(null);
  const fabPress = useRef({ timer: null, long: false, wasOpen: false });
  // Nom de la page affiché brièvement au-dessus du bouton touché dans la barre.
  const [navHint, setNavHint] = useState(null);
  useEffect(() => {
    if (!navHint) return undefined;
    const t = setTimeout(() => setNavHint(null), 1300);
    return () => clearTimeout(t);
  }, [navHint]);
  const [settingsPanel, setSettingsPanel] = useState(null);
  const [sessionStatusFilter, setSessionStatusFilter] = useState('all');
  const [currentTime, setCurrentTime] = useState(new Date());
  // Thème choisi (clair, sombre ou auto = celui du système) et thème appliqué.
  const [themePref, setThemePref] = useState(localStorage.getItem('themePref') || localStorage.getItem('theme') || 'dark');
  const [systemDark, setSystemDark] = useState(() => typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : true);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = e => setSystemDark(e.matches);
    mq.addEventListener ? mq.addEventListener('change', onChange) : mq.addListener(onChange);
    return () => { mq.removeEventListener ? mq.removeEventListener('change', onChange) : mq.removeListener(onChange); };
  }, []);
  // Fond d'écran personnel, gardé sur l'appareil. Thème et fond s'excluent :
  // avec un fond, l'interface prend le ton de l'image (sombre ou claire) ; choisir un thème retire le fond.
  const [wallpaper, setWallpaper] = useState(() => { try { return JSON.parse(localStorage.getItem('mc-wallpaper')) || null; } catch { return null; } });
  const wallTone = wallpaper ? (wallpaper.tone || (typeof wallpaper.lum === 'number' ? (wallpaper.lum < 0.5 ? 'dark' : 'light') : 'dark')) : null;
  const theme = wallTone || (themePref === 'auto' ? (systemDark ? 'dark' : 'light') : themePref);
  // Barre d'état assortie au thème (icônes claires ou sombres) ; la connexion est toujours sombre.
  useEffect(() => { setSystemBarsTheme(isAuthenticated ? theme : 'dark'); }, [theme, isAuthenticated]);
  const chooseTheme = pref => {
    setThemePref(pref); localStorage.setItem('themePref', pref); localStorage.setItem('theme', pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref);
    setWallpaper(null); localStorage.removeItem('mc-wallpaper');
  };
  const chooseWallpaper = w => {
    setWallpaper(w);
    try { if (w) localStorage.setItem('mc-wallpaper', JSON.stringify(w)); else localStorage.removeItem('mc-wallpaper'); }
    catch { alert('Image trop lourde pour être gardée sur cet appareil. Essayez une image plus petite.'); }
  };
  // Mesure la luminosité du fond une fois, pour adapter le voile (photo claire en thème sombre, etc.).
  useEffect(() => {
    if (!wallpaper?.src || typeof wallpaper.spread === 'number') return undefined;
    let alive = true;
    measureLuminance(wallpaper.src).then(m => {
      if (!alive) return;
      const next = { ...wallpaper, lum: m?.lum ?? 0.5, spread: m?.spread ?? 0.2 };
      setWallpaper(next);
      try { localStorage.setItem('mc-wallpaper', JSON.stringify(next)); } catch { /* ignoré */ }
    });
    return () => { alive = false; };
  }, [wallpaper]);
  // Lecteur audio en îlot (reste ouvert d'une page à l'autre).
  const [player, setPlayer] = useState(null);
  // Retour haptique, toujours actif : une brève vibration à chaque bouton touché (Android).
  useEffect(() => {
    // iPhone (iOS 18) : pas de navigator.vibrate, mais un interrupteur natif caché donne un petit retour au toucher.
    let iosSwitch = null;
    if (!navigator.vibrate) {
      const label = document.createElement('label'); label.setAttribute('aria-hidden', 'true');
      label.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-10px;top:-10px';
      const input = document.createElement('input'); input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
      label.appendChild(input); document.body.appendChild(label); iosSwitch = label;
    }
    const onTap = e => {
      if (!(e.target.closest && e.target.closest('button, [role="button"], a, .mc-launcher-item, .song-card, .hm-card'))) return;
      try { if (navigator.vibrate) navigator.vibrate(15); else if (iosSwitch) iosSwitch.click(); } catch { /* ignoré */ }
    };
    document.addEventListener('click', onTap, true);
    return () => { document.removeEventListener('click', onTap, true); if (iosSwitch) iosSwitch.remove(); };
  }, []);

  // États pour les données
  const members = snap.members;
  const sessions = snap.sessions;
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);
  const [showValidation, setShowValidation] = useState({ show: false, message: '' });
  // Notifications : un seul interrupteur. Si l'appareil ne les permet pas, un message court l'explique.
  const [notifOn, setNotifOn] = useState(() => localStorage.getItem('mc_notif') === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted');
  const [notifMsg, setNotifMsg] = useState('');
  useEffect(() => {
    if (snap.status === 'signedOut') { setNotifOn(false); localStorage.removeItem('mc_notif'); return; }
    if (snap.status !== 'ready' || localStorage.getItem('mc_notif') !== '1') return;
    let alive = true;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !('serviceWorker' in navigator)) { setNotifOn(false); return; }
    navigator.serviceWorker.getRegistration().then(registration => registration?.pushManager?.getSubscription()).then(subscription => {
      if (!alive) return;
      if (subscription) store.enablePushNotifications().then(() => { if (alive) setNotifOn(true); }).catch(() => { if (alive) setNotifOn(false); });
      else { setNotifOn(false); localStorage.setItem('mc_notif', '0'); }
    }).catch(() => { if (alive) setNotifOn(false); });
    return () => { alive = false; };
  }, [snap.status, snap.user?.uid]);
  const [ownerBootstrapSecret, setOwnerBootstrapSecret] = useState('');
  const [ownerBootstrapMsg, setOwnerBootstrapMsg] = useState('');
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNext, setPwNext] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwMsg(''); setPwErr('');
    if (pwNext.length < 8) { setPwErr('Mot de passe de 8 caractères au moins.'); return; }
    if (pwNext !== pwConfirm) { setPwErr('Les mots de passe ne correspondent pas.'); return; }
    setPwBusy(true);
    try {
      await store.changePassword({ currentPassword: pwCurrent, newPassword: pwNext });
      setPwCurrent(''); setPwNext(''); setPwConfirm('');
      setPwMsg('Mot de passe mis à jour.');
    } catch (error) {
      setPwErr(error.message || 'Impossible de modifier le mot de passe.');
    } finally {
      setPwBusy(false);
    }
  };
  const claimSuperAdmin = async () => {
    setOwnerBootstrapMsg('');
    try { await store.claimSuperAdmin(ownerBootstrapSecret); setOwnerBootstrapSecret(''); setOwnerBootstrapMsg('Votre compte est maintenant Super Administrateur.'); }
    catch (error) { setOwnerBootstrapMsg(error.message || 'La promotion a échoué.'); }
  };
  const toggleNotifications = async () => {
    setNotifMsg('');
    const unavailable = 'Les notifications ne sont pas disponibles sur cet appareil pour le moment.';
    if (notifOn) {
      try { await store.disablePushNotifications(); setNotifOn(false); localStorage.setItem('mc_notif', '0'); }
      catch (error) { setNotifMsg(error.message || 'Impossible de désactiver les notifications.'); }
      return;
    }
    if (typeof Notification === 'undefined' || !window.isSecureContext) { setNotifMsg(unavailable); return; }
    if (Notification.permission === 'denied') { setNotifMsg('Les notifications sont bloquées pour MyChord. Autorisez-les dans les réglages du navigateur, puis réessayez.'); return; }
    let permission = Notification.permission;
    try { if (permission !== 'granted') permission = await Notification.requestPermission(); } catch { permission = 'denied'; }
    if (permission === 'granted') {
      try { await store.enablePushNotifications(); setNotifOn(true); localStorage.setItem('mc_notif', '1'); }
      catch (error) { setNotifMsg(error.message || unavailable); }
    } else setNotifMsg(unavailable);
  };
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);

  // États pour nouvelle session
  const [newSession, setNewSession] = useState({
    activityName: '',
    date: new Date().toISOString().split('T')[0],
    startTime: '',
    endTime: '',
    location: ''
  });
  const [attendances, setAttendances] = useState({});
  const [comments, setComments] = useState({});
  // Pointage : « Absent » choisi, en attente de Justifié / Non justifié.
  const [absentOpen, setAbsentOpen] = useState({});
  // Séance existante en cours de pointage (null : création d'une nouvelle séance).
  const [pointingSessionId, setPointingSessionId] = useState(null);
  const [punctuality, setPunctuality] = useState({}); // À l'heure ou En retard

  // États pour nouveau membre
  const [newMember, setNewMember] = useState({
    name: '',
    pupitre: 'Soprano',
    section: '',
    phone: '',
    birthday: '',
    email: ''
  });

  // ==========================================
  // EFFETS - Initialisation
  // ==========================================

  // Mise à jour de l'heure en temps réel
  // Nouveaux états pour les paramètres avancés
  const [isEditingOrgName, setIsEditingOrgName] = useState(false);
  const [tempOrgName, setTempOrgName] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [tempDisplayName, setTempDisplayName] = useState('');
  const [profileImage, setProfileImage] = useState(localStorage.getItem('user_profile_image') || null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Revenir en haut de page à chaque changement d'écran.
  useEffect(() => { window.scrollTo(0, 0); }, [currentView]);

  // Android : le bouton retour ferme d'abord ce qui est ouvert, revient à l'accueil, puis quitte l'app.
  const backState = useRef({});
  backState.current = { currentView, selectedSession, selectedMember, moduleMenuOpen, fabPicker };
  useEffect(() => {
    if (!window.Capacitor?.isNativePlatform?.()) return undefined;
    let handle;
    import('@capacitor/app').then(({ App: NativeApp }) => {
      handle = NativeApp.addListener('backButton', () => {
        const st = backState.current;
        const modal = document.querySelector('.mc-sv, .mc-vd, .modal-overlay, .mc-fab-sheet-wrap');
        if (modal) { modal.click(); return; }
        if (st.selectedSession) { setSelectedSession(null); return; }
        if (st.selectedMember) { setSelectedMember(null); return; }
        if (st.moduleMenuOpen) { setModuleMenuOpen(false); return; }
        if (st.currentView !== 'home') { setCurrentView('home'); return; }
        NativeApp.exitApp();
      });
    }).catch(() => {});
    return () => { handle?.then?.(h => h.remove()); };
  }, []);

  // Une modification refusée par le serveur (droits, format) s'affiche une fois.
  useEffect(() => {
    if (!snap.lastError) return;
    setShowValidation({ show: true, type: 'error', message: 'Modification refusée', detail: snap.lastError });
    store.clearError();
  }, [snap.lastError]);

  // ==========================================
  // FONCTIONS - Authentification
  // ==========================================

  const handleAuthSuccess = () => {};

  const handleSignOut = async (noConfirm = false) => {
    const confirm = noConfirm || window.confirm(isDemoMode ? 'Quitter la démonstration et revenir à la page de connexion ?' : 'Êtes-vous sûr de vouloir vous déconnecter ?');
    if (!confirm) return;
    // En démonstration, store.logout ramène à la vraie page de connexion.
    try { await store.logout(); setCurrentView('home'); } catch (error) { setShowValidation({ show: true, type: 'error', message: 'Déconnexion impossible', detail: error.message }); }
  };

  const handleUpdateOrgName = async () => {
    if (!tempOrgName.trim()) return;
    try {
      await store.updateChoirName(tempOrgName.trim());
      if (isDemoMode) localStorage.setItem('mc_demo_org_name', tempOrgName.trim());
      setIsEditingOrgName(false);
      setShowValidation({ show: true, message: 'Nom du chœur mis à jour' });
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Nom non enregistré', detail: error.message });
    }
  };

  // Logo du chœur : image réduite, envoyée dans le stockage du chœur (gardée sur l'appareil en démo).
  const handleOrgLogo = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try {
      const logo = await shrinkImage(file, 256, 'image/png');
      await store.updateChoirLogo(logo);
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Logo non enregistré', detail: error.message });
    }
  };

  // Le nom du compte se règle à l'inscription ; la photo reste sur l'appareil.
  const handleUpdateProfile = async () => {
    if (!tempDisplayName.trim()) return;
    localStorage.setItem(DISPLAY_NAME_KEY, tempDisplayName.trim());
    setIsEditingProfile(false);
    setShowValidation({ show: true, message: 'Profil mis à jour' });
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 500000) { // Limite à 500kb
        alert('L\'image est trop lourde (max 500kb)');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result;
        setProfileImage(base64String);
        localStorage.setItem('user_profile_image', base64String);
      };
      reader.readAsDataURL(file);
    }
  };


  // ==========================================
  // FONCTIONS - Gestion des membres
  // ==========================================

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!newMember.name.trim()) {
      setShowValidation({ show: true, type: 'error', message: 'Membre non ajouté', detail: 'Veuillez renseigner le nom du membre, s’il vous plaît.' });
      return;
    }
    try {
      await store.addMember(newMember);
      setShowValidation({ show: true, message: 'Membre ajouté', detail: isOnline ? '' : 'Il sera envoyé dès le retour de la connexion.' });
      setNewMember({ name: '', pupitre: 'Soprano', section: '', phone: '', birthday: '', email: '' });
      setShowAddMemberModal(false);
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Membre non ajouté', detail: error.message });
    }
  };

  const handleUpdateMember = async (memberChanges) => {
    const { isEditing: _ignored, ...updatedMember } = memberChanges;
    try {
      await store.updateMember(updatedMember.id, updatedMember);
      setSelectedMember(null);
      setShowValidation({ show: true, message: 'Informations mises à jour' });
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Modification non enregistrée', detail: error.message });
    }
  };

  const handleDeleteMember = async (memberId, memberName) => {
    if (!window.confirm(`Supprimer « ${memberName} » ?\n\nSes présences passées restent dans l’historique.`)) return;
    try {
      await store.deleteMember(memberId);
      setShowValidation({ show: true, message: `« ${memberName} » a été supprimé.`, type: 'delete' });
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Suppression impossible', detail: error.message });
    }
  };

  const handleApprovePending = async (pendingUid, pupitre) => {
    try {
      const name = organization?.pendingMembers?.[pendingUid]?.name || 'Le membre';
      await store.approvePending(pendingUid, pupitre);
      setShowValidation({ show: true, message: `${name} a été validé` });
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Validation impossible', detail: error.message });
    }
  };

  const handleRejectPending = async (pendingUid) => {
    if (!window.confirm('Rejeter cette demande d’inscription ?')) return;
    try {
      await store.rejectPending(pendingUid);
      setShowValidation({ show: true, message: 'Demande rejetée.', type: 'delete' });
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Rejet impossible', detail: error.message });
    }
  };

  const viewMemberDetails = (member) => {
    setSelectedMember({ ...member, isEditing: false });
  };

  const closeMemberDetails = () => {
    setSelectedMember(null);
  };

  // ==========================================
  // FONCTIONS - Gestion des sessions
  // ==========================================

  // Sections du chœur et section de l'utilisateur (sa fiche membre, retrouvée par email puis par prénom).
  const normTxt = (v) => String(v || '').trim().toLowerCase();
  // La fiche liée au compte (ou au même e-mail) fait foi. À défaut, la section demandée à l'inscription passe
  // avant un rapprochement par prénom, qui peut tomber sur un homonyme de l'autre ville.
  const linkedMember = members.find(m => currentUser?.memberId && m.id === currentUser.memberId)
    || members.find(m => currentUser?.email && normTxt(m.email) === normTxt(currentUser.email));
  const myMember = linkedMember
    || members.find(m => { const f = normTxt((currentUser?.displayName || '').split(/\s+/)[0]); return f && normTxt(m.name).split(/\s+/).includes(f); });
  const roleSectionId = currentUser?.roles?.find(role => role.role_id === 'chef')?.section_id;
  const roleSection = roleSectionId === 'bobo' ? 'Bobo-Dioulasso' : roleSectionId === 'ouaga' ? 'Ouagadougou' : '';
  const mySection = linkedMember?.section || roleSection || currentUser?.section || myMember?.section || '';
  // Rôle affiché dans « Mon compte » : le plus élevé des rôles reçus (le chef de pupitre n'est pas « Membre »).
  const myRoleIds = (currentUser?.roles || []).map(role => role.role_id || role.role);
  const myChefRole = currentUser?.roles?.find(role => (role.role_id || role.role) === 'chef');
  const myRoleLabel = myRoleIds.includes('bureau') ? 'Bureau' : myRoleIds.includes('maitre') ? 'Maître de chœur'
    : myChefRole ? `Chef de pupitre${PUPITRE_NAMES[myChefRole.pupitre_id || myChefRole.pupitre] ? ` (${PUPITRE_NAMES[myChefRole.pupitre_id || myChefRole.pupitre]})` : ''}`
      : snap.isAdmin ? 'Administrateur' : 'Membre';
  // Droit de pointer : partout (attendance.edit) ou seulement dans sa section (chef de pupitre).
  const canPointAll = !!snap.can?.('attendance.edit');
  const canPoint = canPointAll || !!snap.can?.('attendance.edit:section');
  const pointingSession = pointingSessionId ? sessions.find(session => session.id === pointingSessionId) : null;
  // Section d'une séance : celle du créateur ; à défaut (responsable sans fiche), celle choisie dans le formulaire.
  const newSessionSection = mySection || newSession.section || '';
  // Le pointage porte sur les membres validés de la section de la séance ; un chef ne pointe que la sienne.
  const pointMembers = members.filter(m => {
    if (m.active === false) return false;
    if (pointingSession) {
      if (pointingSession.section && m.section !== pointingSession.section) return false;
      return canPointAll || !mySection || m.section === mySection;
    }
    return !newSessionSection || m.section === newSessionSection;
  });
  const canPointSession = (session) => canPoint && (canPointAll || !session.section || !mySection || session.section === mySection);
  // Les inscrits en attente comptent parmi les membres, sans être pointés.
  const pendingAsMembers = Object.entries(organization?.pendingMembers || {}).map(([key, p]) => ({
    id: `pending_${p.uid || key}`, pendingId: p.uid || key, name: p.name, email: p.email, pupitre: p.pupitre, section: p.section, phone: p.phone, pending: true,
  }));
  const allMembers = [...members, ...pendingAsMembers];

  const startNewSession = () => {
    if (!isAdmin) {
      alert("vous n'êtes pas autorisé à effectuer cette action.");
      return;
    }
    setMissing({ fields: [], members: [] });
    setPointingSessionId(null);
    setCurrentView('newSession');
    setNewSession({
      section: '',
      activityName: '',
      date: new Date().toISOString().split('T')[0],
      startTime: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      endTime: '',
      location: ''
    });

    const initialAttendances = {};
    members.filter(m => m.active !== false && (!mySection || m.section === mySection)).forEach(member => {
      initialAttendances[member.id] = null;
    });
    setAttendances(initialAttendances);
    setComments({});
    setPunctuality({});
    setAbsentOpen({});
  };

  // Pointer une séance déjà créée : utile au chef de pupitre, qui ne crée pas de séance,
  // et à qui veut compléter ou corriger un pointage. La séance elle-même n'est pas modifiée.
  const startPointing = async (session) => {
    if (!canPointSession(session)) {
      alert("vous n'êtes pas autorisé à effectuer cette action.");
      return;
    }
    // Partir du pointage le plus récent : un autre appareil (un chef, le bureau) a pu pointer entre-temps.
    if (isOnline) { try { await store.sync(); } catch { /* le cache local reste utilisable */ } }
    const fresh = store.getSnapshot().sessions.find(item => item.id === session.id) || session;
    setMissing({ fields: [], members: [] });
    setPointingSessionId(session.id);
    setAttendances({ ...(fresh.attendances || {}) });
    setComments({ ...(fresh.comments || {}) });
    setPunctuality({ ...(fresh.punctuality || {}) });
    setAbsentOpen({});
    setSelectedSession(null);
    setCurrentView('newSession');
  };

  const leaveSessionForm = () => {
    const back = pointingSessionId ? 'history' : 'home';
    setPointingSessionId(null);
    setCurrentView(back);
  };

  const handleNewSessionSection = (section) => {
    setNewSession(prev => ({ ...prev, section }));
    const next = {};
    members.filter(m => m.active !== false && (!section || m.section === section)).forEach(member => { next[member.id] = attendances[member.id] ?? null; });
    setAttendances(next);
    setMissing(m => ({ ...m, members: [] }));
  };

  const handleAttendanceChange = (memberId, status) => {
    setAttendances(prev => ({ ...prev, [memberId]: status }));
    // Reset punctuality and comment if status changes from 'present' or to 'present'
    if (status !== 'present') {
      setPunctuality(prev => {
        const newPunctuality = { ...prev };
        delete newPunctuality[memberId];
        return newPunctuality;
      });
    } else {
      // Default punctuality to 'on_time' when marked present
      setPunctuality(prev => ({ ...prev, [memberId]: 'on_time' }));
    }
    if (status !== 'justified') {
      setComments(prev => {
        const newComments = { ...prev };
        delete newComments[memberId];
        return newComments;
      });
    }
  };

  const handlePunctualityChange = (memberId, status) => {
    setPunctuality(prev => ({ ...prev, [memberId]: status }));
  };

  // Champs manquants signalés en rouge dans le formulaire de séance (effacés dès qu'on corrige).
  const [missing, setMissing] = useState({ fields: [], members: [] });
  const isMissing = key => missing.fields.includes(key);
  // Une fois la croix de refus refermée, l'écran revient sur le premier champ oublié, centré.
  // Défilement doux d'abord ; s'il n'a pas abouti (certaines WebView l'ignorent), saut direct.
  const revealMissing = () => {
    const el = document.querySelector('.session-view .mc-missing');
    if (!el) return;
    let box = el.parentElement;
    while (box && box !== document.body && !(box.scrollHeight > box.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    const isRoot = !box || box === document.body;
    const scroller = isRoot ? (document.scrollingElement || document.documentElement) : box;
    const viewTop = isRoot ? 0 : scroller.getBoundingClientRect().top;
    const viewHeight = isRoot ? window.innerHeight : scroller.clientHeight;
    const rect = el.getBoundingClientRect();
    const target = Math.max(0, scroller.scrollTop + rect.top - viewTop - Math.max(90, (viewHeight - rect.height) / 2));
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(() => {
      const top = el.getBoundingClientRect().top - viewTop;
      if (top < 40 || top > viewHeight - 100) scroller.scrollTo({ top: target, behavior: 'auto' });
    }, 900);
  };
  const handleSaveSession = async () => {
    if (pointingSession) {
      const unmarkedPoint = pointMembers.filter(member => !attendances[member.id]);
      if (unmarkedPoint.length) {
        setMissing({ fields: [], members: unmarkedPoint.map(m => m.id) });
        setShowValidation({ show: true, type: 'error', message: 'Pointage non enregistré', detail: `Veuillez renseigner ${unmarkedPoint.length === 1 ? 'la présence d’un membre' : `la présence de ${unmarkedPoint.length} membres`}, s’il vous plaît.`, after: revealMissing });
        return;
      }
      setMissing({ fields: [], members: [] });
      const ids = pointMembers.map(m => m.id);
      const pick = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ids.includes(k)));
      try {
        await store.setSessionAttendance(pointingSession.id, { attendances: pick(attendances), punctuality: pick(punctuality), comments: pick(comments), memberIds: ids });
        setShowValidation({ show: true, message: 'Pointage enregistré', detail: isOnline ? '' : 'Il sera envoyé dès le retour de la connexion.' });
        setPointingSessionId(null);
        setCurrentView('history');
      } catch (error) {
        setShowValidation({ show: true, type: 'error', message: 'Pointage non enregistré', detail: error.message });
      }
      return;
    }
    const fields = [];
    if (!newSession.activityName?.trim()) fields.push(['activity', 'le type d’activité']);
    if (!newSession.startTime?.trim()) fields.push(['start', 'l’heure de début']);
    if (!newSession.location?.trim()) fields.push(['place', 'le lieu']);
    const unmarked = pointMembers.filter(member => attendances[member.id] === null || attendances[member.id] === undefined);
    if (fields.length || unmarked.length) {
      setMissing({ fields: fields.map(f => f[0]), members: unmarked.map(m => m.id) });
      const parts = fields.map(f => f[1]);
      if (unmarked.length) parts.push(unmarked.length === 1 ? 'la présence d’un membre' : `la présence de ${unmarked.length} membres`);
      const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}` : parts[0];
      setShowValidation({ show: true, type: 'error', message: 'Séance non enregistrée', detail: `Veuillez renseigner ${list}, s’il vous plaît.`, after: revealMissing });
      return;
    }
    setMissing({ fields: [], members: [] });

    let endTime = newSession.endTime;
    if (!endTime && newSession.startTime) {
      const [hours, minutes] = newSession.startTime.split(':');
      const endHour = (parseInt(hours) + 4) % 24;
      endTime = `${String(endHour).padStart(2, '0')}:${minutes}`;
    }

    const sessionData = {
      ...newSession,
      endTime,
      attendances,
      comments,
      punctuality
    };

    try {
      const { section: _chosen, ...sessionFields } = sessionData;
      const pointedIds = new Set(pointMembers.map(m => m.id));
      const onlyPointed = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => pointedIds.has(k)));
      await store.createSession({ ...sessionFields, attendances: onlyPointed(attendances), comments: onlyPointed(comments), punctuality: onlyPointed(punctuality), section: newSessionSection });
      setShowValidation({ show: true, message: 'Séance enregistrée', detail: isOnline ? '' : 'Elle sera envoyée dès le retour de la connexion.' });
      setCurrentView('home');
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Séance non enregistrée', detail: error.message });
    }
  };

  const viewSessionDetails = (session) => {
    setSelectedSession(session);
  };

  const closeSessionDetails = () => {
    setSelectedSession(null);
  };

  // ==========================================
  // FONCTIONS - Thème et Répertoire
  // ==========================================


  // Le formulaire de chant (RepertoireView) affiche lui-même la pastille de validation ou d'erreur.
  const handleAddSong = (songData) => store.addSong(songData);
  const handleUpdateSong = (songId, songData) => store.updateSong(songId, songData);
  const handleDeleteSong = (songId) => store.deleteSong(songId);
  const handleSaveInformation = (item) => store.saveInformation(item);
  const handleDeleteInformation = (itemId) => store.deleteInformation(itemId);

  // ==========================================
  // FONCTIONS - Export
  // ==========================================

  const orgDisplayName = organization?.info?.name || 'Grand Chœur Polyphonique';

  // Exports Excel et PDF : une séance, une période ou tout l'historique (voir exports.js et ExportSheet).
  const exportSheet = useSheet();
  const runExport = async (format, list, periodLabel) => {
    const single = list.length === 1 && periodLabel === 'la séance';
    // Module chargé au premier export : jsPDF et SheetJS ne pèsent pas sur le démarrage.
    const { exportAttendance } = await import('./exports');
    const result = await exportAttendance({
      format,
      sessions: list,
      members,
      orgName: orgDisplayName,
      orgLogo: organization?.info?.logo || '',
      title: single ? (list[0].activityName || 'Séance') : 'Historique des présences',
      periodLabel: single ? formatLongDate(list[0]) : periodLabel,
      fileStem: single ? `${list[0].activityName || 'seance'}_${list[0].date || ''}` : `presences_${periodLabel}`,
    });
    setShowValidation({ show: true, message: result.message, detail: result.detail });
  };
  const exportOneSession = async (format, session) => {
    try { await runExport(format, [session], 'la séance'); }
    catch (error) { setShowValidation({ show: true, type: 'error', message: 'Export impossible', detail: error?.message || '' }); }
  };

  // ==========================================
  // FONCTIONS - Utilitaires
  // ==========================================

  const getInitials = (name) => {
    if (!name) return '?';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const isAdmin = snap.isAdmin;

  const pendingMembersList = useMemo(() => (organization?.pendingMembers ? Object.values(organization.pendingMembers) : []), [organization?.pendingMembers]);
  // Cloche de l'en-tête : alertes non lues, calculées comme sur la page Alertes.
  const unreadAlerts = useUnreadAlertCount({
    sessions, members, pendingMembers: pendingMembersList, isAdmin,
    canViewAttendance: snap.can?.('attendance.read'), userId: snap.user?.uid, onLoadReads: store.loadAlertReads,
  });

  // Custom background URL for current theme
  const customBgUrl = wallpaper?.src || organization?.info?.[`customBg_${theme}`];
  // Voile adapté : plus dense quand l'image contraste avec le thème, renforcé en haut et en bas.
  // L'interface a déjà le ton de l'image : voile léger, un peu plus dense si l'image est très contrastée.
  const wallSpread = typeof wallpaper?.spread === 'number' ? wallpaper.spread : 0.2;
  const veilA = Math.min(0.4, 0.12 + 0.45 * Math.max(0, wallSpread - 0.1));
  const veilRgb = theme === 'dark' ? '14, 14, 16' : '246, 246, 248';
  const veilAt = d => `rgba(${veilRgb}, ${Math.min(0.94, veilA + d).toFixed(2)})`;
  const wallStyle = customBgUrl ? {
    // Adresse absolue : une url() dans une variable CSS se lit depuis la feuille de style.
    '--wall-img': `url("${/^(data:|https?:)/i.test(customBgUrl) ? customBgUrl : new URL(customBgUrl, document.baseURI).href}")`,
    '--wall-veil': `linear-gradient(180deg, ${veilAt(0.22)} 0%, ${veilAt(0)} 18%, ${veilAt(0)} 78%, ${veilAt(0.2)} 100%)`,
  } : undefined;

  const greeting = (() => { const h = currentTime.getHours(); if (h >= 5 && h < 12) return 'Bonjour'; if (h >= 12 && h < 18) return 'Bon après-midi'; if (h >= 18 && h < 22) return 'Bonsoir'; return 'Bonne nuit'; })();

  // Ouvre l'écran concerné par une alerte.
  const handleAlertNavigate = (target) => {
    if (!target) return;
    if (target.type === 'session') setSelectedSession(target.session);
    else if (target.type === 'member') setSelectedMember({ ...target.member, isEditing: false });
    else if (target.type === 'settings') { setSettingsPanel(target.panel); setCurrentView('settings'); }
    else if (target.type === 'view') setCurrentView(target.view);
  };

  const handleDeleteSession = async (session) => {
    if (!isAdmin) return;
    if (!window.confirm(`Supprimer la séance « ${session.activityName || 'sans titre'} » du ${session.date} ?\n\nCette action est irréversible.`)) return;
    try {
      await store.deleteSession(session.id);
      setSelectedSession(null);
      setShowValidation({ show: true, message: 'Séance supprimée.', type: 'delete' });
    } catch (error) {
      setShowValidation({ show: true, type: 'error', message: 'Suppression impossible', detail: error.message });
    }
  };

  const firstName = (() => {
    const raw = (currentUser?.displayName || '').trim().split(/\s+/)[0] || '';
    return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '';
  })();


  // Accueil : présence globale, ponctualité (à l'heure / présents), séances où l'utilisateur a été pointé présent.
  const homeStats = (() => {
    let present = 0, recorded = 0, onTime = 0;
    sessions.forEach(session => { const c = sessionCounts(session); present += c.present; recorded += c.recorded; onTime += c.onTime; });
    const norm = (v) => String(v || '').trim().toLowerCase();
    const me = members.find(m => (currentUser?.email && norm(m.email) === norm(currentUser.email)))
      || members.find(m => firstName && norm(m.name).split(/\s+/).includes(norm(firstName)));
    return {
      presence: recorded ? Math.round(present / recorded * 100) : null,
      punctuality: present ? Math.round(onTime / present * 100) : null,
      attended: me ? sessions.filter(session => session.attendances?.[me.id] === 'present').length : null,
    };
  })();


  const fabActions = fabActionsFor(isAdmin);
  const fabAction = fabActions.some(a => a.id === fabPick) ? fabPick : defaultFabAction(isAdmin);
  const fabMeta = FAB_ACTIONS.find(a => a.id === fabAction);
  const chooseFab = id => { setFabPick(id); localStorage.setItem('mc_fab_action', id); };
  const runFab = () => {
    setModuleMenuOpen(false);
    switch (fabAction) {
      case 'session': startNewSession(); break;
      case 'song': setCurrentView('repertoire'); setRepIntent({ type: 'add', id: Date.now() }); break;
      case 'member': setNewMember(m => ({ ...m, section: m.section || mySection || SECTIONS[0] })); setCurrentView('members'); setShowAddMemberModal(true); break;
      case 'search': setCurrentView('repertoire'); setRepIntent({ type: 'search', id: Date.now() }); break;
      case 'history': setCurrentView('history'); break;
      case 'section': setCurrentView('members'); break;
      case 'info': setCurrentView('information'); break;
      case 'theme': chooseTheme(theme === 'dark' ? 'light' : 'dark'); break;
      default: break;
    }
  };
  // Bouton + : un appui long ouvre le choix de son action. Choix ouvert, tout appui sur le bouton le referme
  // (long ou court, sans lancer l'action), comme un toucher ailleurs ; choisir une action la prend et referme.
  const fabDown = () => {
    fabPress.current.long = false;
    fabPress.current.wasOpen = fabPicker;
    clearTimeout(fabPress.current.timer);
    fabPress.current.timer = setTimeout(() => {
      fabPress.current.long = true;
      if (navigator.vibrate) navigator.vibrate(12);
      setModuleMenuOpen(false);
      setFabPicker(!fabPress.current.wasOpen);
    }, 520);
  };
  const fabUp = () => clearTimeout(fabPress.current.timer);
  // Android signale aussi l'appui long par un menu contextuel : il ne compte qu'une fois par appui.
  const fabContext = (e) => {
    e.preventDefault();
    clearTimeout(fabPress.current.timer);
    if (fabPress.current.long) return;
    fabPress.current.long = true;
    setModuleMenuOpen(false);
    setFabPicker(!fabPress.current.wasOpen);
  };
  const fabClick = () => {
    if (fabPress.current.long) { fabPress.current.long = false; return; }
    if (fabPicker) { setFabPicker(false); return; }
    runFab();
  };

  const settingsPanels = {
    quick: (
      <div className="mc-card">
        <p className="mc-hint mc-fab-intro">Choisissez ce que fait le bouton + du dock. Un appui long sur le bouton ouvre aussi ce choix.</p>
        <FabActionList actions={fabActions} value={fabAction} onChange={chooseFab} />
      </div>
    ),
    profile: (
      <>
      <div className="mc-card mc-form">
        <div className="mc-profile-head">
          <span className="mc-avatar large">{profileImage ? <img src={profileImage} alt="" /> : getInitials(currentUser?.displayName || currentUser?.email || '?')}</span>
          <label className="mc-link-btn">
            Changer la photo
            <input type="file" accept="image/*" onChange={handleImageUpload} hidden />
          </label>
        </div>
        <label className="mc-field">
          <span>Nom affiché</span>
          {isEditingProfile ? (
            <span className="mc-inline-edit">
              <input type="text" value={tempDisplayName} onChange={(e) => setTempDisplayName(e.target.value)} />
              <button type="button" className="mc-btn-primary" onClick={handleUpdateProfile}>Enregistrer</button>
              <button type="button" className="mc-btn-ghost" onClick={() => setIsEditingProfile(false)}>Annuler</button>
            </span>
          ) : (
            <span className="mc-inline-edit">
              <strong>{currentUser?.displayName || 'Non renseigné'}</strong>
              <button type="button" className="mc-btn-ghost" onClick={() => { setTempDisplayName(currentUser?.displayName || ''); setIsEditingProfile(true); }}>Modifier</button>
            </span>
          )}
        </label>
        <div className="mc-field"><span>Email</span><strong>{currentUser?.email || 'Connecté via code'}</strong></div>
        <div className="mc-field"><span>Rôle</span><strong>{isSuperAdmin ? 'Super Administrateur' : isOwner ? 'Responsable principal' : isPendingMember ? 'En attente de validation' : myRoleLabel}</strong></div>
        {isOwner && !isSuperAdmin && !isDemoMode && <div className="mc-owner-claim"><strong>Activer le statut Super Administrateur</strong><small>Après le déploiement, saisissez le secret de première installation fourni par le responsable technique Cloudflare. Ce code n’est pas enregistré dans l’application.</small><input type="password" autoComplete="off" value={ownerBootstrapSecret} onChange={e => setOwnerBootstrapSecret(e.target.value)} placeholder="Secret de première installation" /><button type="button" className="mc-btn-primary" disabled={ownerBootstrapSecret.length < 32} onClick={claimSuperAdmin}>Activer mon statut</button>{ownerBootstrapMsg && <small role="status">{ownerBootstrapMsg}</small>}</div>}
      </div>
      {!isDemoMode && (
        <form className="mc-card mc-form" onSubmit={handleChangePassword}>
          <h3>{currentUser?.hasPassword === false ? 'Définir un mot de passe' : 'Changer le mot de passe'}</h3>
          {currentUser?.hasPassword !== false && (
            <label className="mc-field">
              <span>Mot de passe actuel</span>
              <input type="password" value={pwCurrent} onChange={(e) => setPwCurrent(e.target.value)} autoComplete="current-password" required />
            </label>
          )}
          <label className="mc-field">
            <span>Nouveau mot de passe</span>
            <input type="password" value={pwNext} onChange={(e) => setPwNext(e.target.value)} autoComplete="new-password" minLength={8} required />
          </label>
          <label className="mc-field">
            <span>Confirmer le mot de passe</span>
            <input type="password" value={pwConfirm} onChange={(e) => setPwConfirm(e.target.value)} autoComplete="new-password" minLength={8} required />
          </label>
          {pwErr && <p className="mc-hint mc-error" role="status">{pwErr}</p>}
          {pwMsg && <p className="mc-hint" role="status">{pwMsg}</p>}
          <button type="submit" className="mc-btn-primary" disabled={pwBusy}>{pwBusy ? 'Enregistrement…' : 'Enregistrer le mot de passe'}</button>
        </form>
      )}
      </>
    ),
    appearance: (
      <AppearancePanel lang={lang} themePref={wallpaper ? null : themePref} onThemePref={chooseTheme} wallpaper={wallpaper} onWallpaper={chooseWallpaper} />
    ),
    notifications: (
      <div className="mc-card">
        <div className="mc-toggle-row">
          <span className="mc-toggle-text"><strong>Recevoir les notifications</strong><small>Nouvelles du chœur, changements de séances et anniversaires.</small></span>
          <button type="button" role="switch" aria-checked={notifOn} aria-label="Recevoir les notifications" className={`mc-switch ${notifOn ? 'on' : ''}`} onClick={toggleNotifications}><i /></button>
        </div>
        {notifMsg && <p className="mc-hint mc-notif-msg">{notifMsg}</p>}
      </div>
    ),
    access: (
      <>
        <div className="mc-card mc-form">
          <h3>Le chœur</h3>
          <div className="mc-org-head">
            <span className={`mc-org-logo big ${organization?.info?.logo ? 'has-logo' : ''}`} aria-hidden="true">
              {organization?.info?.logo ? <img src={organization.info.logo} alt="" /> : <span>{getInitials((organization?.info?.name || 'Chœur').replace(/^(le|la|les)\s+/i, ''))}</span>}
            </span>
            {isAdmin && (
              <label className="mc-link-btn">
                {organization?.info?.logo ? 'Changer le logo' : 'Ajouter le logo'}
                <input type="file" accept="image/*" onChange={handleOrgLogo} hidden />
              </label>
            )}
          </div>
          <label className="mc-field">
            <span>Nom du chœur</span>
            {isEditingOrgName ? (
              <span className="mc-inline-edit">
                <input type="text" value={tempOrgName} onChange={(e) => setTempOrgName(e.target.value)} />
                <button type="button" className="mc-btn-primary" onClick={handleUpdateOrgName}>Enregistrer</button>
                <button type="button" className="mc-btn-ghost" onClick={() => setIsEditingOrgName(false)}>Annuler</button>
              </span>
            ) : (
              <span className="mc-inline-edit">
                <strong data-no-translate>{organization?.info?.name}</strong>
                {isAdmin && <button type="button" className="mc-btn-ghost" onClick={() => { setTempOrgName(organization?.info?.name || ''); setIsEditingOrgName(true); }}>Modifier</button>}
              </span>
            )}
          </label>
        </div>
        {isAdmin && (
          <div className="mc-card">
            <h3>Demandes d’adhésion {pendingMembersList.length > 0 && <span className="mc-badge">{pendingMembersList.length}</span>}</h3>
            {pendingMembersList.length === 0 ? (
              <EmptyState kind="done" compact title="Aucune demande en attente" text="Les nouvelles inscriptions arriveront ici pour validation." />
            ) : (
              <div className="mc-pending-list">
                {pendingMembersList.map((pending) => {
                  const pendingId = pending.uid || Object.keys(organization.pendingMembers || {}).find(k => organization.pendingMembers[k] === pending);
                  return (
                    <PendingMemberRow
                      key={pendingId}
                      pending={pending}
                      pendingId={pendingId}
                      pendingPupitres={pendingPupitres}
                      setPendingPupitres={setPendingPupitres}
                      onApprove={handleApprovePending}
                      onReject={handleRejectPending}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}
        {isOwner && (
          <div className="mc-card">
            <h3>Rôles et accès</h3>
            <AdminManager organization={organization} isOwner={isOwner} currentUserId={currentUser?.uid} currentUserName={currentUser?.displayName ? currentUser.displayName.charAt(0).toUpperCase() + currentUser.displayName.slice(1) : ''}
              onRolesSaved={(name) => setShowValidation({ show: true, message: `Rôles de ${name} enregistrés` })} />
          </div>
        )}
      </>
    ),
    about: (
      <div className="mc-card mc-about">
        <BrandLogo variant={theme === 'light' ? 'light' : 'dark'} height={112} />
        <small>Version {APP_VERSION}</small>
      </div>
    ),
  };

  // ==========================================
  // RENDU - Écrans principaux
  // ==========================================

  // Loading
  if (loading) {
    return (
      <div className="App">
        <div className="loading-screen">
          <div className="spinner"></div>
          <p>Initialisation de MyChord…</p>
          {!isOnline && <p className="offline-warning">Mode hors-ligne détecté</p>}
        </div>
      </div>
    );
  }

  // Non authentifié : écran de connexion
  if (!isAuthenticated) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} isOnline={isOnline} />;
  }

  // Un compte en attente entre dans l'application en lecture seule ; un bandeau l'informe (voir PendingNotice).

  // App is now single org by default, bypassing SingleOrgManager
  // (No 'if (!hasOrganization)' block)

  // Application principale
  return (
    <div className={`App ${theme}-theme${customBgUrl ? ' has-custom-bg' : ''}${currentView === 'home' ? ' is-home' : ''}${FIXED_LIST_VIEWS.includes(currentView) ? ' is-fixed-list' : ''}`} style={wallStyle}>
      {/* En-tête : logo MyChord (il porte déjà le nom) et logo du chœur à gauche ; alertes et compte à droite */}
      <header className="mc-topbar">
        <h1 className="mc-topbar-title mc-visually-hidden">{currentView === 'newSession' && pointingSession ? 'Pointage' : (VIEW_TITLES[currentView] || 'MyChord')}</h1>
        <div className="mc-brand-row">
          <button type="button" className="mc-brand" onClick={() => { setCurrentView('home'); setModuleMenuOpen(false); }} aria-label="MyChord, accueil">
            <BrandLogo variant={theme === 'light' ? 'light' : 'dark'} height={38} />
          </button>
          <span className="mc-brand-sep" aria-hidden="true" />
          <span className="mc-org-wrap">
            <button type="button" className={`mc-org-logo ${organization?.info?.logo ? 'has-logo' : ''}`} aria-label={`Le chœur : ${organization?.info?.name || 'organisation'}`}
              onClick={() => { setSettingsPanel('access'); setCurrentView('settings'); setModuleMenuOpen(false); }}>
              {organization?.info?.logo
                ? <img src={organization.info.logo} alt="" />
                : <span>{getInitials((organization?.info?.name || 'Chœur').replace(/^(le|la|les)\s+/i, ''))}</span>}
            </button>
            {currentView === 'home' && mySection && (
              <span className="mc-section-hint" aria-live="polite">{sectionHint(mySection)}</span>
            )}
          </span>
        </div>
        <div className="mc-topbar-actions">
          {isDemoMode && <span className="mc-demo-tag" title="Données fictives, aucune connexion au serveur">Démo</span>}
          <button type="button" className={`mc-topbar-bell ${currentView === 'alerts' ? 'active' : ''}`}
            aria-label={unreadAlerts ? `Alertes, ${unreadAlerts} non lue${unreadAlerts > 1 ? 's' : ''}` : 'Alertes'}
            onClick={() => { setCurrentView('alerts'); setModuleMenuOpen(false); }}>
            <LineIcon name="bell" size={22} strokeWidth={1.9} />
            {unreadAlerts > 0 && <span className="mc-bell-count" aria-hidden="true">{unreadAlerts > 9 ? '9+' : unreadAlerts}</span>}
          </button>
          <button className="mc-topbar-avatar" aria-label={`Compte et paramètres${isOnline ? ' (en ligne)' : ' (hors ligne)'}`}
            onClick={() => { setSettingsPanel(null); setCurrentView('settings'); setModuleMenuOpen(false); }}>
            {(profileImage || currentUser?.photoURL)
              ? <img src={profileImage || currentUser.photoURL} alt="" />
              : <span>{getInitials(currentUser?.displayName || currentUser?.email || '?')}</span>}
            <i className={`mc-presence ${isOnline ? (isSyncing ? 'syncing' : 'online') : 'offline'}`} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="app-main">
        {isPendingMember && currentView !== 'home' && <PendingNotice requestedPupitre={requestedPupitre} />}
        {/* Vue Accueil */}
        {currentView === 'home' && (
          <div className="home-view hm">
            <div className="hm-greeting">
              <span className="hm-date" data-no-translate>{organization?.info?.name || 'Grand Chœur Polyphonique'}</span>
              <HomeTitle greeting={greeting} firstName={firstName} hour={currentTime.getHours()} />
            </div>
            {isPendingMember && <PendingNotice compact requestedPupitre={requestedPupitre} />}

            {/* Groupe centré : 5 cartes (3 à gauche, 2 à droite, sur 6 rangées égales pour que les bords tombent juste) + 2 boutons. */}
            <div className="hm-group">
            <div className="hm-grid">
              <button className="hm-card hm-wide hm-a" onClick={() => setCurrentView('stats')}>
                <HomeRing value={homeStats.presence} color="#8B6CFF" />
                <span className="hm-sep" aria-hidden="true" />
                <span className="hm-label">Taux de présence<small>(global)</small></span>
              </button>
              <button className="hm-card hm-wide hm-b" onClick={() => setCurrentView('stats')}>
                <HomeRing value={homeStats.punctuality} color="#43D6AE" />
                <span className="hm-sep" aria-hidden="true" />
                <span className="hm-label">Taux de ponctualité</span>
              </button>
              <button className="hm-card hm-wide hm-c" onClick={() => setCurrentView('history')}>
                <span className="hm-icon-slot"><HomeCalendarIcon /></span>
                <span className="hm-sep" aria-hidden="true" />
                <span className="hm-label"><strong className="hm-fraction">{homeStats.attended === null ? '—' : <CountUp value={homeStats.attended} />} / {sessions.length}</strong>sessions participées</span>
              </button>
              <button className="hm-card hm-tall hm-d" onClick={() => setCurrentView('members')}>
                <HomeMembersIcon />
                <strong className="hm-number">{allMembers.length}</strong>
                <span className="hm-caption">membre{allMembers.length > 1 ? 's' : ''}</span>
              </button>
              <button className="hm-card hm-tall hm-e" onClick={() => setCurrentView('history')}>
                <HomeCalendarIcon />
                <strong className="hm-number">{sessions.length}</strong>
                <span className="hm-caption">session{sessions.length > 1 ? 's' : ''}</span>
              </button>
            </div>

            <button className="hm-action hm-action-primary" onClick={startNewSession}><span aria-hidden="true">＋</span>Nouvelle session</button>
            <button className="hm-action hm-action-secondary" onClick={() => setCurrentView('repertoire')}><HomeBookIcon />Voir répertoire</button>
            </div>
          </div>
        )}

        {/* Vue Nouvelle Session */}
        {currentView === 'newSession' && (
          <div className="session-view">
            <div className="view-header">
              <button onClick={leaveSessionForm} className="mc-icon-back" aria-label="Retour" title="Retour">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              </button>
            </div>
            {pointingSession ? (
              <div className="mc-session-hero mc-pointing-hero">
                <span className="mc-session-date">{formatLongDate(pointingSession)}</span>
                <h3>{pointingSession.activityName}</h3>
                <p>{pointingSession.startTime}{pointingSession.endTime ? ` – ${pointingSession.endTime}` : ''} · {pointingSession.location || 'Lieu non renseigné'}</p>
                <small>{canPointAll ? (pointingSession.section ? `Pointage de la section ${pointingSession.section}` : 'Pointage de tout le chœur') : `Pointage de votre section${mySection ? ` : ${mySection}` : ''}`}</small>
              </div>
            ) : (
            <div className="session-form">
              {!mySection && (
                <div className="form-group">
                  <label>Section :</label>
                  <select className="mc-session-section" value={newSession.section || ''} onChange={(e) => handleNewSessionSection(e.target.value)}>
                    <option value="">Tout le chœur</option>
                    {SECTIONS.map(section => <option key={section} value={section}>{section}</option>)}
                  </select>
                </div>
              )}
              <div className={`form-group ${isMissing('activity') ? 'mc-missing' : ''}`}>
                <label>Type d'activité <span className="required">*</span> :</label>
                <input
                  type="text"
                  value={newSession.activityName}
                  onChange={(e) => { setNewSession({ ...newSession, activityName: e.target.value }); setMissing(m => ({ ...m, fields: m.fields.filter(f => f !== 'activity') })); }}
                  placeholder="Ex: Répétition, Concert..."
                  required
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Date :</label>
                  <DateField value={newSession.date} onChange={(v) => setNewSession({ ...newSession, date: v })} />
                </div>
                <div className={`form-group ${isMissing('start') ? 'mc-missing' : ''}`}>
                  <label>Heure début <span className="required">*</span> :</label>
                  <TimeField label="Heure de début" value={newSession.startTime} onChange={(v) => { setNewSession({ ...newSession, startTime: v }); setMissing(m => ({ ...m, fields: m.fields.filter(f => f !== 'start') })); }} />
                </div>
                <div className="form-group">
                  <label>Heure fin :</label>
                  <TimeField label="Heure de fin" clearable value={newSession.endTime} onChange={(v) => setNewSession({ ...newSession, endTime: v })} />
                </div>
              </div>
              <div className={`form-group ${isMissing('place') ? 'mc-missing' : ''}`}>
                <label>Lieu <span className="required">*</span> :</label>
                <input
                  type="text"
                  value={newSession.location}
                  onChange={(e) => { setNewSession({ ...newSession, location: e.target.value }); setMissing(m => ({ ...m, fields: m.fields.filter(f => f !== 'place') })); }}
                  placeholder="Ex: Salle paroissiale..."
                  required
                />
              </div>
            </div>
            )}

            <h3>Présences <span className="required">*</span></h3>
            {pointMembers.length === 0 && <EmptyState kind="members" compact title="Aucun membre à pointer" text="Les membres validés de cette section apparaîtront ici." />}
            {PUPITRES.map(pupitre => {
              const pupitreMembers = pointMembers.filter(m => m.pupitre === pupitre);
              if (pupitreMembers.length === 0) return null;

              return (
                <div key={pupitre} className="pupitre-section">
                  <h4>{pupitre}</h4>
                  {pupitreMembers.map(member => (
                    <div key={member.id} className={`attendance-row mc-pt-card ${missing.members.includes(member.id) && (attendances[member.id] === null || attendances[member.id] === undefined) ? 'mc-missing' : ''}`}>
                      <div className="mc-pt-head">
                        <span className="mc-pt-avatar" aria-hidden="true">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.8 7-5.8s6.2 2.2 7 5.8" /></svg>
                        </span>
                        <span className="member-name">{member.name}</span>
                      </div>
                      {(() => {
                        const status = attendances[member.id];
                        const isAbsent = status === 'justified' || status === 'unjustified' || absentOpen[member.id];
                        return (
                          <>
                            <div className="mc-pt-main">
                              <button type="button" className={`mc-pt-btn present ${status === 'present' ? 'active' : ''}`} aria-pressed={status === 'present'}
                                onClick={() => { setAbsentOpen(prev => ({ ...prev, [member.id]: false })); handleAttendanceChange(member.id, 'present'); }}>Présent</button>
                              <button type="button" className={`mc-pt-btn absent ${isAbsent ? 'active' : ''}`} aria-pressed={isAbsent}
                                onClick={() => { if (!isAbsent) { setAbsentOpen(prev => ({ ...prev, [member.id]: true })); handleAttendanceChange(member.id, 'justified'); } }}>Absent</button>
                            </div>
                            {status === 'present' && (
                              <div className="mc-pt-sub">
                                <div className="mc-pt-pair">
                                  <button type="button" className={`mc-pt-opt ontime ${punctuality[member.id] === 'on_time' ? 'active' : ''}`} onClick={() => handlePunctualityChange(member.id, 'on_time')}>À l'heure</button>
                                  <button type="button" className={`mc-pt-opt late ${punctuality[member.id] === 'late' ? 'active' : ''}`} onClick={() => handlePunctualityChange(member.id, 'late')}>En retard</button>
                                </div>
                              </div>
                            )}
                            {isAbsent && (
                              <div className="mc-pt-sub">
                                <div className="mc-pt-pair">
                                  <button type="button" className={`mc-pt-opt justified ${status === 'justified' ? 'active' : ''}`} onClick={() => handleAttendanceChange(member.id, 'justified')}>Justifié</button>
                                  <button type="button" className={`mc-pt-opt unjustified ${status === 'unjustified' ? 'active' : ''}`} onClick={() => handleAttendanceChange(member.id, 'unjustified')}>Non justifié</button>
                                </div>
                                {status === 'justified' && (
                                  <input type="text" className="comment-input mc-pt-reason" placeholder="Motif de justification..."
                                    value={comments[member.id] || ''}
                                    onChange={(e) => setComments(prev => ({ ...prev, [member.id]: e.target.value }))} />
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              );
            })}

            <div className="form-actions mc-form-bar">
              <button onClick={leaveSessionForm} className="mc-icon-back" aria-label="Annuler et revenir" title="Annuler">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
              </button>
              <button onClick={handleSaveSession} className="btn-primary mc-save">
                {pointingSession ? 'Enregistrer le pointage' : 'Enregistrer la session'}
              </button>
            </div>
          </div>
        )}

        {/* Vue Membres */}
        {currentView === 'members' && (
          <MembersView
            members={allMembers}
            mySection={mySection}
            sections={SECTIONS}
            isAdmin={isAdmin}
            onOpen={viewMemberDetails}
            onEdit={(member) => setSelectedMember({ ...member, isEditing: true })}
            onDelete={handleDeleteMember}
            onAdd={() => { setNewMember(m => ({ ...m, section: m.section || mySection || SECTIONS[0] })); setShowAddMemberModal(true); }}
            onOpenPending={() => { setSettingsPanel('access'); setCurrentView('settings'); }}
          />
        )}

        {/* Vue Historique */}
        {currentView === 'history' && (
          <HistoryView
            sessions={sessions}
            onOpen={viewSessionDetails}
            onExport={exportSheet.open}
          />
        )}

        {/* Vue Statistiques */}
        {currentView === 'stats' && <StatsView sessions={sessions} members={members} />}

        {/* Vue Alertes */}
        {currentView === 'alerts' && (
          <AlertsView
            sessions={sessions}
            members={members}
            pendingMembers={pendingMembersList}
            isAdmin={isAdmin}
            canViewAttendance={snap.can?.('attendance.read')}
            userId={snap.user?.uid}
            onLoadReads={store.loadAlertReads}
            onSaveReads={store.saveAlertReads}
            onNavigate={handleAlertNavigate}
          />
        )}

        {/* Vue Informations */}
        {currentView === 'information' && <InformationView items={organization?.information} isAdmin={snap.can?.('information.publish')} onSave={handleSaveInformation} onDelete={handleDeleteInformation} onUpload={store.uploadInformationFile} />}

        {/* Vue Répertoire */}
        {currentView === 'repertoire' && (
          <RepertoireView
            organization={organization}
            isOnline={isOnline}
            isAdmin={isAdmin}
            isOwner={isOwner}
            onAddSong={handleAddSong}
            onUpdateSong={handleUpdateSong}
            onDeleteSong={handleDeleteSong}
            onPlayTrack={(song, tracks, index, color, from) => setPlayer({ song, tracks, index, color, from, openId: Date.now() })}
            nowPlaying={player ? { songId: player.song.id, url: player.tracks[player.index].url } : null}
            intent={repIntent}
          />
        )}

        {/* Vue Paramètres */}
        {currentView === 'settings' && (
          <SettingsView
            panel={settingsPanel}
            onPanel={setSettingsPanel}
            panels={settingsPanels}
            badges={{ access: isAdmin ? pendingMembersList.length : 0 }}
            profile={{
              name: currentUser?.displayName,
              email: currentUser?.email,
              photo: profileImage,
              initials: getInitials(currentUser?.displayName || currentUser?.email || '?'),
            }}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Navigation flottante : 4 accès (icônes seules), le 4e déploie le lanceur de modules vers le haut ; bouton + indépendant */}
      <IslandPlayer player={player} onClose={() => setPlayer(null)} onIndex={i => setPlayer(p => ({ ...p, index: i }))} />
      {exportSheet.shown && <ExportSheet sessions={sessions} closing={exportSheet.closing} onClose={exportSheet.close} onExport={runExport} />}
      {moduleMenuOpen && <div className="mc-dock-scrim" onClick={() => setModuleMenuOpen(false)} aria-hidden="true" />}
      <div className={`mc-dock ${moduleMenuOpen ? 'open' : ''}`}>
        {moduleMenuOpen && (
          <div className="mc-launcher" role="menu" aria-label="Modules">
            {SECONDARY_MODULES.map(([view, label]) => (
              <button key={view} role="menuitem" className={`mc-launcher-item ${currentView === view ? 'active' : ''}`}
                onClick={() => { if (view === 'settings') setSettingsPanel(null); setCurrentView(view); setModuleMenuOpen(false); setNavHint({ slot: 'modules', label, id: Date.now() }); }}>
                <span className="mc-launcher-tile">{MODULE_ICONS[view].glyph}</span>
                <span className="mc-launcher-label">{label}</span>
              </button>
            ))}
          </div>
        )}
        <nav className="mc-dock-bar" aria-label="Navigation principale">
          {[['home', 'Accueil', IconHome, '#8B6CFF'], ['repertoire', 'Répertoire', IconMusic, '#FF7AA8'], ['members', 'Membres', IconMembers, '#F1A35B']].map(([view, label, Icon, color]) => (
            <button key={view} className={`mc-dock-btn ${currentView === view && !moduleMenuOpen ? 'active' : ''}`} aria-label={label} title={label}
              style={{ '--module-color': color }}
              aria-current={currentView === view ? 'page' : undefined}
              onClick={() => { setCurrentView(view); setModuleMenuOpen(false); setNavHint({ slot: view, label, id: Date.now() }); }}>
              <Icon />
              {navHint?.slot === view && <span key={navHint.id} className="mc-nav-hint" aria-hidden="true">{navHint.label}</span>}
            </button>
          ))}
          {(() => {
            const current = SECONDARY_MODULES.find(([view]) => view === currentView);
            return (
              <button className={`mc-dock-modules ${current ? 'has-module' : ''} ${moduleMenuOpen ? 'open' : ''}`}
                style={current ? { '--module-color': MODULE_ICONS[current[0]].color } : undefined}
                aria-label={current ? `${current[1]}, autres modules` : 'Modules'} aria-expanded={moduleMenuOpen}
                onClick={() => setModuleMenuOpen(v => !v)}>
                {current ? MODULE_ICONS[current[0]].glyph : <IconGrid />}
                <IconChevron up={!moduleMenuOpen} />
                {navHint?.slot === 'modules' && !moduleMenuOpen && <span key={navHint.id} className="mc-nav-hint" aria-hidden="true">{navHint.label}</span>}
              </button>
            );
          })()}
        </nav>
      </div>
      <button className={`mc-dock-fab ${fabPicker ? 'picking' : ''}`} aria-label={fabMeta.label} title={`${fabMeta.label} (appui long : changer)`}
        aria-expanded={fabPicker}
        onPointerDown={fabDown} onPointerUp={fabUp} onPointerLeave={fabUp} onPointerCancel={fabUp}
        onContextMenu={fabContext} onClick={fabClick}>
        <span key={fabAction} className="mc-fab-glyph"><FabIcon action={fabAction} /></span>
      </button>
      {fabPicker && (
        <div className="mc-fab-sheet-wrap" onClick={() => setFabPicker(false)}>
          <div className="mc-fab-sheet" role="dialog" aria-label="Action du bouton +" onClick={e => e.stopPropagation()}>
            <div className="mc-fab-sheet-head"><strong>Bouton +</strong><small>Choisissez son action</small></div>
            <FabActionList actions={fabActions} value={fabAction} onChange={id => { chooseFab(id); setTimeout(() => setFabPicker(false), 260); }} />
          </div>
        </div>
      )}
      <footer className="app-footer"></footer>

      {/* Modal Détails de session */}
      {selectedSession && (() => {
        const counts = sessionCounts(selectedSession);
        const memberById = Object.fromEntries(members.map(m => [m.id, m]));
        const statusOf = (id) => {
          const status = selectedSession.attendances?.[id];
          if (status === 'present') return selectedSession.punctuality?.[id] === 'late' ? 'late' : 'ontime';
          return status;
        };
        const labels = { ontime: 'À l’heure', late: 'En retard', justified: 'Absent justifié', unjustified: 'Non justifié' };
        // Seuls les membres dont un statut a été enregistré apparaissent (spec 11).
        const rows = Object.keys(selectedSession.attendances || {})
          .filter(id => selectedSession.attendances[id])
          .map(id => ({ id, member: memberById[id], status: statusOf(id), comment: selectedSession.comments?.[id] }))
          .filter(row => sessionStatusFilter === 'all' || row.status === sessionStatusFilter)
          .sort((a, b) => (a.member?.name || '~').localeCompare(b.member?.name || '~', 'fr'));
        const close = () => { closeSessionDetails(); setSessionStatusFilter('all'); };
        return (
          <div className="modal-overlay" onClick={close}>
            <div className="modal-content mc-session-modal mc-sheet-modal" role="dialog" aria-modal="true" aria-label="Détail de la séance" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Détail de la séance</h2>
                <button className="modal-close" aria-label="Fermer" onClick={close}><CloseIcon /></button>
              </div>
              <div className="modal-body">
                <div className="mc-session-hero">
                  <span className="mc-session-date">{formatLongDate(selectedSession)}</span>
                  <h3>{selectedSession.activityName}</h3>
                  <p>{selectedSession.startTime}{selectedSession.endTime ? ` – ${selectedSession.endTime}` : ''} · {selectedSession.location || 'Lieu non renseigné'}</p>
                  {selectedSession.createdByName && <small>Enregistrée par {selectedSession.createdByName}</small>}
                </div>
                <div className="mc-chip-row" role="group" aria-label="Filtrer par statut">
                  {[['all', `Tous · ${counts.recorded}`], ['ontime', `À l’heure · ${counts.onTime}`], ['late', `Retards · ${counts.late}`], ['justified', `Justifiées · ${counts.justified}`], ['unjustified', `Non just. · ${counts.unjustified}`]].map(([value, label]) => (
                    <button key={value} type="button" className={sessionStatusFilter === value ? 'active' : ''} aria-pressed={sessionStatusFilter === value} onClick={() => setSessionStatusFilter(value)}>{label}</button>
                  ))}
                </div>
                {rows.length === 0 ? <EmptyState kind="search" compact title="Aucun participant pour ce filtre" /> : (
                  <div className="mc-participants">
                    {rows.map(row => {
                      const name = row.member?.name || 'Ancien membre';
                      const Tag = row.member ? 'button' : 'div';
                      return (
                        <Tag
                          key={row.id}
                          type={row.member ? 'button' : undefined}
                          className={`mc-participant ${row.status}`}
                          onClick={row.member ? () => { close(); setSelectedMember({ ...row.member, isEditing: false }); } : undefined}
                        >
                          <span className="mc-avatar">{row.member?.photo ? <img src={row.member.photo} alt="" /> : getInitials(name)}</span>
                          <span className="mc-member-info"><strong>{name}</strong><small>{row.member?.pupitre || 'Membre supprimé'}{row.comment ? ` · ${row.comment}` : ''}</small></span>
                          <span className={`mc-status ${row.status}`}>{labels[row.status]}</span>
                        </Tag>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="mc-modal-bar">
                <button type="button" className="mc-btn-ghost mc-btn-export" onClick={() => exportOneSession('xlsx', selectedSession)}>Excel</button>
                <button type="button" className="mc-btn-ghost mc-btn-export" onClick={() => exportOneSession('pdf', selectedSession)}>PDF</button>
                {isAdmin && <button type="button" className="mc-btn-ghost danger" onClick={() => handleDeleteSession(selectedSession)}>Supprimer</button>}
                {canPointSession(selectedSession) && <button type="button" className="mc-btn-ghost" onClick={() => { setSessionStatusFilter('all'); startPointing(selectedSession); }}>Pointer</button>}
                <button type="button" className="mc-btn-primary" onClick={close}>Fermer</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Détails membre */}
      {selectedMember && (
        <MemberDetailsModal
          key={`${selectedMember.id}-${selectedMember.isEditing ? 'edit' : 'view'}`}
          member={selectedMember}
          onClose={closeMemberDetails}
          onUpdate={handleUpdateMember}
        />
      )}

      {/* Modal Ajout membre */}
      {showAddMemberModal && (
        <div className="modal-overlay" onClick={() => setShowAddMemberModal(false)}>
          <div className="modal-content modal-member mc-sheet-modal" role="dialog" aria-modal="true" aria-label="Ajouter un membre" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Ajouter un membre</h2>
              <button className="modal-close" aria-label="Fermer" onClick={() => setShowAddMemberModal(false)}><CloseIcon /></button>
            </div>
            <form onSubmit={handleAddMember} className="mc-form-grid" noValidate>
              <label className="mc-f full"><span>Nom complet</span>
                <input type="text" value={newMember.name} onChange={(e) => setNewMember({ ...newMember, name: e.target.value })} placeholder="Nom du membre" autoFocus />
              </label>
              <label className="mc-f"><span>Pupitre</span>
                <select value={newMember.pupitre} onChange={(e) => setNewMember({ ...newMember, pupitre: e.target.value })}>
                  {PUPITRES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label className="mc-f"><span>Section</span>
                <select value={newMember.section || mySection || SECTIONS[0]} onChange={(e) => setNewMember({ ...newMember, section: e.target.value })}>
                  {SECTIONS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label className="mc-f"><span>Téléphone</span>
                <input type="tel" value={newMember.phone} onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })} placeholder="70 00 00 00" />
              </label>
              <label className="mc-f"><span>Anniversaire</span>
                <input type="text" inputMode="numeric" value={newMember.birthday} onChange={(e) => setNewMember({ ...newMember, birthday: e.target.value })} placeholder="JJ/MM" />
              </label>
              <label className="mc-f full"><span>Email</span>
                <input type="email" value={newMember.email} onChange={(e) => setNewMember({ ...newMember, email: e.target.value })} placeholder="exemple@email.com" />
              </label>
              <div className="mc-modal-bar full">
                <button type="button" onClick={() => setShowAddMemberModal(false)} className="mc-btn-ghost">Annuler</button>
                <button type="submit" className="mc-btn-primary">Ajouter</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showValidation.show && (
        <ValidationAnimation
          key={`${showValidation.type || 'success'}|${showValidation.message}|${showValidation.detail || ''}`}
          message={showValidation.message}
          detail={showValidation.detail}
          type={showValidation.type}
          onComplete={() => { const after = showValidation.after; setShowValidation({ show: false, message: '' }); if (after) setTimeout(after, 80); }}
        />
      )}
    </div>
  );
}

const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);
const PhoneIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h3.5l1.6 4-2.2 1.4a11 11 0 0 0 5.7 5.7L15 12.9l4 1.6V18a2 2 0 0 1-2.2 2A16 16 0 0 1 3 6.2 2 2 0 0 1 5 4z" /></svg>
);
const ChatIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.1A8 8 0 1 1 20 11.5z" /></svg>
);

// Fiche d'un membre : consultation puis modification, au style des autres fenêtres.
function MemberDetailsModal({ member, onClose, onUpdate }) {
  const [isEditing, setIsEditing] = useState(!!member.isEditing && !member.pending);
  const [editedMember, setEditedMember] = useState(() => { const { isEditing: _e, ...rest } = member; return rest; });
  const [nameError, setNameError] = useState(false);
  const handleSave = () => {
    if (!editedMember.name || !editedMember.name.trim()) { setNameError(true); return; }
    onUpdate(editedMember);
  };
  const initials = (member.name || '?').split(/\s+/).map(n => n[0]).slice(0, 2).join('').toUpperCase();
  const digits = (member.phone || '').replace(/[^\d+]/g, '');
  const info = [['Téléphone', member.phone], ['Email', member.email], ['Anniversaire', member.birthday], ['Adresse / quartier', member.address || member.neighborhood]];
  const set = (key) => (e) => setEditedMember({ ...editedMember, [key]: e.target.value });
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-member mc-sheet-modal" role="dialog" aria-modal="true" aria-label="Profil membre" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{isEditing ? 'Modifier le profil' : 'Profil membre'}</h2>
          <button className="modal-close" aria-label="Fermer" onClick={onClose}><CloseIcon /></button>
        </div>
        {!isEditing ? (
          <>
            <div className="mc-profile-hero">
              <span className="mc-profile-avatar">{member.photo ? <img src={member.photo} alt="" /> : initials}</span>
              <h3>{member.name}</h3>
              <div className="mc-profile-tags">
                <span>{member.pupitre || 'Pupitre non renseigné'}</span>
                {member.section && <span>{member.section}</span>}
                {member.pending && <span className="wait">En attente de validation</span>}
              </div>
            </div>
            {digits && (
              <div className="mc-profile-contact">
                <a href={`tel:${digits}`}><PhoneIcon />Appeler</a>
                <a href={`https://wa.me/${digits.replace(/^\+/, '')}`} target="_blank" rel="noreferrer"><ChatIcon />WhatsApp</a>
              </div>
            )}
            <div className="mc-profile-list">
              {info.map(([label, value]) => (
                <div key={label}><span>{label}</span><strong className={value ? '' : 'empty'}>{value || 'Non renseigné'}</strong></div>
              ))}
            </div>
          </>
        ) : (
          <div className="mc-form-grid">
            <label className={`mc-f full ${nameError ? 'mc-missing' : ''}`}><span>Nom complet</span><input type="text" value={editedMember.name || ''} onChange={e => { set('name')(e); setNameError(false); }} /></label>
            <label className="mc-f"><span>Pupitre</span><select value={editedMember.pupitre || ''} onChange={set('pupitre')}>{PUPITRES.map(p => <option key={p} value={p}>{p}</option>)}</select></label>
            <label className="mc-f"><span>Section</span><select value={editedMember.section || ''} onChange={set('section')}><option value="">Non renseignée</option>{SECTIONS.map(p => <option key={p} value={p}>{p}</option>)}</select></label>
            <label className="mc-f"><span>Téléphone</span><input type="tel" value={editedMember.phone || ''} onChange={set('phone')} /></label>
            <label className="mc-f"><span>Anniversaire</span><input type="text" inputMode="numeric" placeholder="JJ/MM" value={editedMember.birthday || ''} onChange={set('birthday')} /></label>
            <label className="mc-f full"><span>Email</span><input type="email" value={editedMember.email || ''} onChange={set('email')} /></label>
            <label className="mc-f full"><span>Adresse / quartier</span><input type="text" value={editedMember.address || ''} onChange={set('address')} /></label>
          </div>
        )}
        <div className="mc-modal-bar">
          {!isEditing ? (
            <>
              <button type="button" onClick={onClose} className="mc-btn-ghost">Fermer</button>
              {!member.pending && <button type="button" onClick={() => setIsEditing(true)} className="mc-btn-primary">Modifier</button>}
            </>
          ) : (
            <>
              <button type="button" onClick={() => setIsEditing(false)} className="mc-btn-ghost">Annuler</button>
              <button type="button" onClick={handleSave} className="mc-btn-primary">Enregistrer</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
