// src/components/RepertoireView.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { uploadSongFile } from '../data/store';
import ContextMenu from '../views/ContextMenu';
import FilterBar from '../views/FilterBar';
import { useLongPress } from '../views/utils';
import { songColor } from '../views/IslandPlayer';
import ValidationAnimation from './ValidationAnimation';
import ScoreViewer from './ScoreViewer';
import { LineIcon } from '../views/LineIcons';
import EmptyState from './EmptyState';

// Pistes d'un chant : le chant complet d'abord, puis chaque pupitre.
const songTracks = song => [
  ...(song.audioUrl ? [{ label: 'Chant complet', url: song.audioUrl }] : []),
  ...Object.entries(song.pupitresAudio || {}).filter(([, url]) => url).map(([label, url]) => ({ label, url })),
];



// Ligne de fichier du formulaire de chant : icône, nom, état, bouton Choisir / Remplacer.
const FILE_ICONS = {
  pdf: <path d="M7 3.5h7l4 4v13H7zM14 3.5v4h4M9.5 12.5h6M9.5 16h6" />,
  audio: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
  voice: <><path d="M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3Z" /><path d="M6 11a6 6 0 0 0 12 0M12 17v3.5" /></>,
  image: <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9.5" cy="9.5" r="1.6" /><path d="M20 15.5l-4.5-4.5L6 20" /></>,
};
// Partition : PDF ou image (photo d'une partition papier).
export const isImageScore = (song) => song?.scoreType === 'image' || /\.(png|jpe?g|webp|gif|heic)(\?|$)/i.test(song?.pdfUrl || '');
const fmtSec = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const SvgIcon = ({ children, size = 16 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

// Piste audio du formulaire : importer un fichier ou enregistrer sa voix au micro, puis réécouter.
function AudioRow({ kind, label, existing, file, disabled, onFile, onRemove }) {
  const [mode, setMode] = useState('idle'); // idle | choose | rec
  const [sec, setSec] = useState(0);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const rec = useRef(null); const timer = useRef(null); const audio = useRef(null);

  const stopAll = () => {
    clearInterval(timer.current);
    rec.current?.stream?.getTracks().forEach(t => t.stop());
    audio.current?.pause();
  };
  useEffect(() => stopAll, []);

  const startRec = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setError('L’enregistrement n’est pas disponible sur cet appareil.'); setMode('idle'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
      const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks = []; const t0 = Date.now();
      mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      mr.onstop = () => {
        const mime = mr.mimeType || type || 'audio/webm';
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(chunks, { type: mime });
        if (!blob.size) return;
        const f = new File([blob], `${label.replace(/\s+/g, '_')}_enregistrement.${ext}`, { type: mime });
        f.recorded = true; f.seconds = Math.round((Date.now() - t0) / 1000);
        onFile(f);
      };
      rec.current = mr; mr.start();
      setSec(0); setMode('rec');
      timer.current = setInterval(() => setSec(v => v + 1), 1000);
    } catch {
      setError('Micro inaccessible. Autorisez l’accès au micro pour enregistrer.');
      setMode('idle');
    }
  };
  const stopRec = () => { const mr = rec.current; clearInterval(timer.current); if (mr && mr.state !== 'inactive') mr.stop(); mr?.stream?.getTracks().forEach(t => t.stop()); setMode('idle'); };
  const listen = () => {
    if (!file) return;
    if (listening) { audio.current?.pause(); return; }
    audio.current?.pause();
    const a = new Audio(URL.createObjectURL(file)); audio.current = a;
    a.onended = a.onpause = () => setListening(false);
    a.play().then(() => setListening(true)).catch(() => setListening(false));
  };

  const state = mode === 'rec' ? `Enregistrement… ${fmtSec(sec)}`
    : file ? (file.recorded ? `Enregistré · ${fmtSec(file.seconds || 0)}` : file.name)
    : existing ? 'Déjà ajouté' : 'Aucun fichier';
  const playIcon = listening
    ? <SvgIcon size={17}><rect x="7" y="6" width="3.5" height="12" rx="1" fill="currentColor" stroke="none" /><rect x="13.5" y="6" width="3.5" height="12" rx="1" fill="currentColor" stroke="none" /></SvgIcon>
    : <SvgIcon size={17}><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" /></SvgIcon>;
  return (
    <div className="mc-sf-row-wrap">
      <div className={`mc-sf-row ${mode === 'rec' ? 'recording' : file ? 'picked' : existing ? 'has' : ''}`}>
        {file && mode !== 'rec' ? (
          <button type="button" className={`mc-sf-ico play ${listening ? 'on' : ''}`} onClick={listen} aria-label={listening ? 'Arrêter l’écoute' : 'Écouter'}>{playIcon}</button>
        ) : (
          <span className={`mc-sf-ico ${kind}`} aria-hidden="true">
            {mode === 'rec' ? <i className="mc-rec-dot" /> : <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{FILE_ICONS[kind]}</svg>}
          </span>
        )}
        <span className="mc-sf-text"><strong>{label}</strong><small>{state}</small></span>
        {mode === 'rec' ? (
          <button type="button" className="mc-sf-pick stop" onClick={stopRec}><i className="mc-stop-sq" aria-hidden="true" />Arrêter</button>
        ) : (
          <button type="button" className={`mc-sf-pick ${disabled ? 'off' : ''} ${mode === 'choose' ? 'open' : ''}`} disabled={disabled}
            onClick={() => { setError(''); setMode(mode === 'choose' ? 'idle' : 'choose'); }}>
            {mode === 'choose' ? 'Annuler' : file || existing ? 'Remplacer' : 'Ajouter'}
          </button>
        )}
        {onRemove && mode === 'idle' && (
          <button type="button" className="mc-sf-remove" onClick={onRemove} aria-label={`Retirer ${label}`}><SvgIcon size={14}><path d="M6 6l12 12M18 6L6 18" /></SvgIcon></button>
        )}
      </div>
      {mode === 'choose' && (
        <div className="mc-sf-choice">
          <label className="mc-sf-opt">
            <SvgIcon size={17}><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" /></SvgIcon><span className="mc-sf-opt-txt">Importer</span>
            <input type="file" accept="audio/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; setMode('idle'); if (f) onFile(f); }} />
          </label>
          <button type="button" className="mc-sf-opt rec" onClick={startRec}><i className="mc-rec-dot small" aria-hidden="true" /><span className="mc-sf-opt-txt">Micro</span></button>
        </div>
      )}
      {error && <p className="mc-sf-error">{error}</p>}
    </div>
  );
}
function FileRow({ kind, label, accept, existing, file, disabled, onPick, onRemove }) {
  const state = file ? file.name : existing ? 'Déjà ajoutée' : 'PDF ou photo de la partition';
  return (
    <div className={`mc-sf-row ${file ? 'picked' : existing ? 'has' : ''}`}>
      <span className={`mc-sf-ico ${kind}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{FILE_ICONS[kind]}</svg>
      </span>
      <span className="mc-sf-text"><strong>{label}</strong><small>{state}</small></span>
      <label className={`mc-sf-pick ${disabled ? 'off' : ''}`}>
        {file || existing ? 'Remplacer' : 'Choisir'}
        <input type="file" accept={accept} onChange={onPick} disabled={disabled} hidden />
      </label>
      {onRemove && (
        <button type="button" className="mc-sf-remove" onClick={onRemove} aria-label={`Retirer ${label}`}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      )}
    </div>
  );
}

function RepertoireView({
  organization,
  isOnline,
  isAdmin,
  isOwner,
  onAddSong,
  onUpdateSong,
  onDeleteSong,
  onPlayTrack,
  nowPlaying,
  intent
}) {
  const [songs, setSongs] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [repertoireFilter, setRepertoireFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedSongForEdit, setSelectedSongForEdit] = useState(null);
  const [expandedSongId, setExpandedSongId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [voiceParts, setVoiceParts] = useState(['Soprano', 'Alto', 'Ténor', 'Basse']);

  // Formulaire pour ajouter/éditer
  const [songForm, setSongForm] = useState({
    title: '',
    pdfFile: null,
    audioFile: null,
    pupitresFiles: {} // { Soprano: File, Alto: File, ... }
  });

  // Charger les chants depuis l'organisation
  useEffect(() => {
    if (organization?.repertoire) {
      setSongs(Object.values(organization.repertoire));
    } else {
      setSongs([]);
    }
  }, [organization]);

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  const toggleExpandSong = (songId) => {
    setExpandedSongId(expandedSongId === songId ? null : songId);
  };

  // Une carte ouverte se replie quand on touche ailleurs : hors de la carte, du lecteur et des fenêtres ouvertes.
  useEffect(() => {
    if (!expandedSongId) return undefined;
    const onDown = (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (t.closest('.song-card.expanded, .mc-island, .mc-menu-layer, .mc-sheet-overlay, .modal-overlay, .mc-sv, .mc-score-viewer, [role="dialog"]')) return;
      setExpandedSongId(null);
    };
    document.addEventListener('click', onDown, true);
    return () => document.removeEventListener('click', onDown, true);
  }, [expandedSongId]);

  // Menu contextuel (appui long ou bouton « … ») : Partition, Modifier, Supprimer.
  const [songMenu, setSongMenu] = useState(null);
  const [viewer, setViewer] = useState(null); // chant dont on regarde la partition
  const [feedback, setFeedback] = useState(null); // petite pastille de validation ou de refus
  const closeFeedback = useCallback(() => setFeedback(null), []);
  const openSongMenu = useCallback((song, anchor) => setSongMenu({ song, anchor }), []);
  const { bind, consumeLongPress } = useLongPress(openSongMenu);
  const noopEvent = { stopPropagation: () => {} };

  // Fichier choisi ou enregistrement au micro : vérifie la taille puis le range dans le formulaire.
  const acceptFile = (file, type, pupitreName = null) => {
    if (!file) return;
    handleFileChange({ target: { files: [file], value: '' } }, type, pupitreName);
  };
  const handleFileChange = (e, type, pupitreName = null) => {
    const file = e.target.files[0];
    if (!file) return;
    if (type === 'pdf' && !(file.type === 'application/pdf' || file.type.startsWith('image/'))) {
      setFeedback({ type: 'error', message: 'Fichier refusé', detail: 'Choisissez un PDF ou une image de la partition.' });
      e.target.value = '';
      return;
    }

    // Limiter la taille des fichiers à 15 Mo pour les audios
    const maxSize = type === 'pdf' ? 10 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maxSize) {
      setFeedback({ type: 'error', message: 'Fichier trop lourd', detail: `Maximum ${maxSize / (1024 * 1024)} Mo.` });
      e.target.value = '';
      return;
    }

    if (type === 'pdf') {
      setSongForm(prev => ({ ...prev, pdfFile: file }));
    } else if (type === 'audio') {
      setSongForm(prev => ({ ...prev, audioFile: file }));
    } else if (type === 'pupitre' && pupitreName) {
      setSongForm(prev => ({
        ...prev,
        pupitresFiles: { ...prev.pupitresFiles, [pupitreName]: file }
      }));
    }
  };

  const openAddModal = () => {
    setSongForm({
      title: '',
      pdfFile: null,
      audioFile: null,
      pupitresFiles: {}
    });
    setVoiceParts(['Soprano', 'Alto', 'Ténor', 'Basse']);
    setSelectedSongForEdit(null);
    setNewVoice(null); setVoiceError('');
    setShowAddModal(true);
  };

  // Demande venue du bouton + : ouvrir l'ajout d'un chant ou placer le curseur dans la recherche.
  const searchRef = useRef(null);
  useEffect(() => {
    if (!intent) return;
    if (intent.type === 'add' && isAdmin) openAddModal();
    if (intent.type === 'search') setTimeout(() => searchRef.current?.focus(), 250);
  }, [intent]); // eslint-disable-line react-hooks/exhaustive-deps

  const openEditModal = (song, e) => {
    e.stopPropagation();
    setNewVoice(null); setVoiceError('');
    setSongForm({
      title: song.title,
      pdfFile: null,
      audioFile: null,
      pupitresFiles: {}
    });
    const existingParts = Object.keys(song.pupitresAudio || {});
    const defaultParts = ['Soprano', 'Alto', 'Ténor', 'Basse'];
    const combined = Array.from(new Set([...defaultParts, ...existingParts]));
    setVoiceParts(combined);
    setSelectedSongForEdit(song);
    setShowAddModal(true);
  };

  // Ajout d'une voix dans le formulaire, sans fenêtre du navigateur.
  const [newVoice, setNewVoice] = useState(null); // null : champ fermé
  const [voiceError, setVoiceError] = useState('');
  const addCustomVoicePart = () => {
    const name = (newVoice || '').trim();
    if (!name) { setNewVoice(null); setVoiceError(''); return; }
    if (voiceParts.includes(name)) { setVoiceError('Ce pupitre existe déjà.'); return; }
    setVoiceParts(prev => [...prev, name]); setNewVoice(null); setVoiceError('');
  };

  const handleSaveSong = async (e) => {
    e.preventDefault();
    if (!songForm.title.trim()) {
      setFeedback({ type: 'error', message: 'Chant non enregistré', detail: 'Le titre est obligatoire.' });
      return;
    }

    // Si on a des fichiers et qu'on est offline, bloquer
    const hasFilesToUpload = songForm.pdfFile || songForm.audioFile || Object.keys(songForm.pupitresFiles).length > 0;
    if (hasFilesToUpload && !isOnline) {
      setFeedback({ type: 'error', message: 'Pas de connexion', detail: 'Vous devez être connecté à Internet pour téléverser des fichiers.' });
      return;
    }

    setUploading(true);
    setUploadProgress('Préparation du téléversement...');

    try {
      // 1. Créer ou récupérer l'ID du chant
      let songId = selectedSongForEdit ? selectedSongForEdit.id : 'song_' + Date.now();
      let pdfUrl = selectedSongForEdit ? selectedSongForEdit.pdfUrl : '';
      let scoreType = selectedSongForEdit ? (isImageScore(selectedSongForEdit) ? 'image' : 'pdf') : 'pdf';
      let audioUrl = selectedSongForEdit ? selectedSongForEdit.audioUrl : '';
      let pupitresAudio = selectedSongForEdit ? { ...selectedSongForEdit.pupitresAudio } : {};

      // 2. Envoyer les fichiers dans le stockage du chœur (R2)
      if (songForm.pdfFile) {
        setUploadProgress('Téléversement de la partition...');
        scoreType = songForm.pdfFile.type.startsWith('image/') ? 'image' : 'pdf';
        pdfUrl = await uploadSongFile(songId, scoreType === 'image' ? 'partition' : 'pdf', songForm.pdfFile);
      }

      if (songForm.audioFile) {
        setUploadProgress('Téléversement de l\'audio complet...');
        audioUrl = await uploadSongFile(songId, 'audio_complet', songForm.audioFile);
      }

      for (const pupitre of voiceParts) {
        const file = songForm.pupitresFiles[pupitre];
        if (file) {
          setUploadProgress(`Téléversement de l'audio pour ${pupitre}...`);
          const safePrefix = pupitre.replace(/\s+/g, '_');
          const url = await uploadSongFile(songId, `audio_${safePrefix}`, file);
          pupitresAudio[pupitre] = url;
        }
      }

      // Keep only voice parts that are in the active voiceParts list
      const updatedPupitresAudio = {};
      voiceParts.forEach(pupitre => {
        if (pupitresAudio[pupitre]) {
          updatedPupitresAudio[pupitre] = pupitresAudio[pupitre];
        }
      });
      pupitresAudio = updatedPupitresAudio;

      // 3. Enregistrer les métadonnées dans la base de données
      const songData = {
        id: songId,
        title: songForm.title,
        pdfUrl,
        scoreType,
        audioUrl,
        pupitresAudio
      };

      if (selectedSongForEdit) {
        await onUpdateSong(songId, songData);
        setFeedback({ type: 'success', message: 'Chant mis à jour' });
      } else {
        await onAddSong(songData);
        setFeedback({ type: 'success', message: 'Chant ajouté' });
      }

      setShowAddModal(false);
    } catch (error) {
      console.error(error);
      setFeedback({ type: 'error', message: 'Échec de l’enregistrement', detail: error.message });
    } finally {
      setUploading(false);
      setUploadProgress('');
    }
  };

  const handleDeleteClick = async (song, e) => {
    e.stopPropagation();
    const confirmDelete = window.confirm(`Voulez-vous vraiment supprimer "${song.title}" du répertoire ?`);
    if (confirmDelete) {
      try {
        await onDeleteSong(song.id, song);
        setFeedback({ type: 'delete', message: 'Chant supprimé' });
      } catch (error) {
        setFeedback({ type: 'error', message: 'Suppression impossible', detail: error.message });
      }
    }
  };

  // Filtrer les chants par recherche
  const filteredSongs = songs.filter(song => song.title.toLowerCase().includes(searchTerm.toLowerCase()) && (repertoireFilter === 'all' || (repertoireFilter === 'pdf' && song.pdfUrl) || (repertoireFilter === 'audio' && (song.audioUrl || Object.values(song.pupitresAudio || {}).some(Boolean)))) );

  return (
    <div className="repertoire-view mc-view mc-fixed-view">
      <div className="mc-fixed-head">
      <div className="repertoire-header-bar repertoire-heading-refonte">
        <div><h2>Répertoire</h2><span className="repertoire-total mc-count">{songs.length} chant{songs.length > 1 ? 's' : ''}</span></div>
        {isAdmin && (
          <button onClick={openAddModal} className="mc-btn-sober">
            <span aria-hidden="true">+</span> Ajouter un chant
          </button>
        )}
      </div>

      <div className="search-container-repertoire">
        <input
          type="text"
          ref={searchRef}
          placeholder="Rechercher un chant par titre..."
          value={searchTerm}
          onChange={handleSearchChange}
          className="repertoire-search-input"
        />
      </div>
      <FilterBar value={repertoireFilter} onChange={setRepertoireFilter} title="Contenu"
        options={[{ value: 'pdf', label: 'Avec partition' }, { value: 'audio', label: 'Avec audio' }]} />
      </div>

      <div className="mc-scroll">
      {filteredSongs.length === 0 ? (
        songs.length === 0 ? (
          <EmptyState
            kind="songs"
            title="Le répertoire est encore vide"
            text={isAdmin ? 'Ajoutez un premier chant avec sa partition et ses voix : il apparaîtra ici pour tout le chœur.' : 'Les chants ajoutés par le responsable apparaîtront ici, avec leurs partitions et leurs voix.'}
          >
            {isAdmin && <button type="button" className="mc-btn-primary" onClick={openAddModal}>＋ Ajouter un chant</button>}
          </EmptyState>
        ) : (
          <EmptyState kind="search" title="Aucun chant ne correspond" text="Essayez un autre titre ou revenez au filtre « Tous »." />
        )
      ) : (
        <div className="songs-grid">
          {filteredSongs.map(song => {
            const isExpanded = expandedSongId === song.id;
            const color = songColor(songs.findIndex(x => x.id === song.id));
            const tracks = songTracks(song);

            return (
              <div
                key={song.id}
                className={`song-card ${isExpanded ? 'expanded' : ''}`}
                style={{ '--song-color': color }}
                onClick={() => { if (!consumeLongPress()) toggleExpandSong(song.id); }}
                {...(isAdmin ? bind(song) : {})}
              >
                <div className="song-card-header">
                  <div className="song-info-main">
                    <span className="song-icon" aria-hidden="true"><LineIcon name="note" size={20} /></span>
                    <h3 className="song-title-text">{song.title}</h3>
                  </div>
                  <div className="song-actions-top">
                    <span className="song-flags" aria-label="Ressources disponibles">
                      {song.pdfUrl && <span className="song-flag" title="Partition">{isImageScore(song) ? 'Image' : 'PDF'}</span>}
                      {(song.audioUrl || Object.values(song.pupitresAudio || {}).some(Boolean)) && <span className="song-flag" title="Audio">Audio</span>}
                    </span>
                    {(song.pdfUrl || isAdmin) && (
                      <button
                        type="button"
                        className="mc-row-more"
                        aria-label={`Actions pour ${song.title}`}
                        onClick={(e) => { e.stopPropagation(); openSongMenu(song, e.currentTarget); }}
                      ><LineIcon name="more" size={20} /></button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="mc-tracks" onClick={(e) => e.stopPropagation()}>
                    <h4 className="mc-tracks-title">Documents</h4>
                    {song.pdfUrl ? (
                      <button type="button" className="mc-track" onClick={() => setViewer(song)}>
                        <span className="mc-track-play doc" aria-hidden="true">
                          {isImageScore(song)
                            ? <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{FILE_ICONS.image}</svg>
                            : <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>}
                        </span>
                        <span className="mc-track-label">{isImageScore(song) ? 'Partition (image)' : 'Partition (PDF)'}</span>
                        <span className="mc-track-hint">Voir</span>
                      </button>
                    ) : (
                      <p className="no-pupitre-audio-text">Aucun document pour ce chant.</p>
                    )}
                    <h4 className="mc-tracks-title">Pistes audio</h4>
                    {tracks.length === 0 ? (
                      <p className="no-pupitre-audio-text">Aucune piste audio pour ce chant.</p>
                    ) : tracks.map((t, i) => {
                      const on = nowPlaying && nowPlaying.songId === song.id && nowPlaying.url === t.url;
                      return (
                        <button key={t.label} type="button" className={`mc-track ${on ? 'on' : ''}`}
                          onClick={(e) => onPlayTrack && onPlayTrack(song, tracks, i, color, e.currentTarget.getBoundingClientRect())}>
                          <span className="mc-track-play" aria-hidden="true">
                            {on ? <span className="mc-ip-bars on"><i /><i /><i /></span> : <svg viewBox="0 0 24 24" width="14" height="14"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" /></svg>}
                          </span>
                          <span className="mc-track-label">{t.label}</span>
                          <span className="mc-track-hint">{on ? 'En lecture' : 'Écouter'}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <p className="click-hint-song">
                  {isExpanded ? 'Replier' : ([song.pdfUrl && '1 partition', tracks.length && `${tracks.length} piste${tracks.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ') || 'Aucun document ni piste')}
                </p>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* MODAL AJOUT/EDITION */}
      {/* Rendu à la racine de l'app, au-dessus de la barre de navigation. */}
      {showAddModal && createPortal(
        <div className="modal-overlay" onClick={() => !uploading && setShowAddModal(false)}>
          <div className="modal-content modal-repertoire" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedSongForEdit ? 'Modifier le chant' : 'Ajouter un chant'}</h2>
              <button className="modal-close" onClick={() => !uploading && setShowAddModal(false)} disabled={uploading} aria-label="Fermer"><LineIcon name="close" size={18} /></button>
            </div>
            <div className="modal-body">
              {uploading ? (
                <div className="upload-loader-container">
                  <div className="spinner"></div>
                  <p className="upload-progress-text">{uploadProgress}</p>
                </div>
              ) : (
                <form noValidate onSubmit={handleSaveSong} className="song-form-modal mc-song-form">
                  <label className="mc-sf-title">
                    <span>Titre du chant</span>
                    <input type="text" value={songForm.title} onChange={(e) => setSongForm({ ...songForm, title: e.target.value })}
                      placeholder="Nom du chant" required />
                  </label>

                  {!isOnline && <p className="mc-sf-warn">Hors ligne : les fichiers ne peuvent pas être ajoutés ni remplacés.</p>}

                  <h3 className="mc-sf-h">Documents</h3>
                  <div className="mc-sf-list">
                    <FileRow kind={songForm.pdfFile?.type?.startsWith('image/') || (!songForm.pdfFile && isImageScore(selectedSongForEdit)) ? 'image' : 'pdf'} label="Partition" accept="application/pdf,image/*" disabled={!isOnline}
                      existing={!!selectedSongForEdit?.pdfUrl} file={songForm.pdfFile} onPick={(e) => handleFileChange(e, 'pdf')} />
                  </div>

                  <h3 className="mc-sf-h">Pistes audio</h3>
                  <div className="mc-sf-list">
                    <AudioRow kind="audio" label="Chant complet" disabled={!isOnline}
                      existing={!!selectedSongForEdit?.audioUrl} file={songForm.audioFile} onFile={(f) => acceptFile(f, 'audio')} />
                    {voiceParts.map(pupitre => (
                      <AudioRow key={pupitre} kind="voice" label={pupitre} disabled={!isOnline}
                        existing={!!selectedSongForEdit?.pupitresAudio?.[pupitre]} file={songForm.pupitresFiles[pupitre]}
                        onFile={(f) => acceptFile(f, 'pupitre', pupitre)}
                        onRemove={() => setVoiceParts(prev => prev.filter(v => v !== pupitre))} />
                    ))}
                    {newVoice !== null ? (
                      <div className="mc-sf-row mc-sf-new">
                        <input autoFocus type="text" value={newVoice} placeholder="Nom de la voix (ex. Soprano 2)"
                          onChange={(e) => { setNewVoice(e.target.value); setVoiceError(''); }}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomVoicePart(); } if (e.key === 'Escape') { e.stopPropagation(); setNewVoice(null); } }} />
                        <button type="button" className="mc-sf-pick" onClick={addCustomVoicePart}>Ajouter</button>
                      </div>
                    ) : (
                      <button type="button" className="mc-sf-add" onClick={() => setNewVoice('')}><span aria-hidden="true">+</span> Ajouter une voix</button>
                    )}
                    {voiceError && <p className="mc-sf-error">{voiceError}</p>}
                  </div>

                  <div className="mc-sf-actions">
                    <button type="button" onClick={() => setShowAddModal(false)} className="mc-btn-ghost" disabled={uploading}>Annuler</button>
                    <button type="submit" className="mc-btn-primary" disabled={uploading}>Enregistrer</button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      , document.querySelector('.App') || document.body)}
      {songMenu && (
        <ContextMenu
          anchor={songMenu.anchor}
          title={songMenu.song.title}
          onClose={() => setSongMenu(null)}
          items={[
            songMenu.song.pdfUrl && { label: 'Voir la partition', icon: 'score', onSelect: () => setViewer(songMenu.song) },
            isAdmin && { label: 'Modifier', icon: 'edit', onSelect: () => openEditModal(songMenu.song, noopEvent) },
            isAdmin && { label: 'Supprimer', icon: 'trash', danger: true, onSelect: () => handleDeleteClick(songMenu.song, noopEvent) },
          ]}
        />
      )}
      {viewer && <ScoreViewer url={viewer.pdfUrl} title={viewer.title} isImage={isImageScore(viewer)} onClose={() => setViewer(null)} />}
      {feedback && createPortal(
        <ValidationAnimation size="small" type={feedback.type} message={feedback.message} detail={feedback.detail} onComplete={closeFeedback} />,
        document.querySelector('.App') || document.body
      )}
    </div>
  );
}

export default RepertoireView;
