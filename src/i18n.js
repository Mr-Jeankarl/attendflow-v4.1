// Langue de l'interface : français (par défaut) ou anglais.
// Le code reste écrit en français. En anglais, les textes affichés sont traduits à la volée
// à partir du dictionnaire ci-dessous (textes, placeholders, libellés d'accessibilité, alertes).
// Les dates passent par uiLocale(). Pour un nouveau texte, ajouter sa traduction dans EN.

const KEY = 'mc_lang';
export const LANGS = [['fr', 'Français'], ['en', 'English']];

let lang = (() => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'fr'; } catch { return 'fr'; } })();
const listeners = new Set();

export const getLang = () => lang;
export const uiLocale = () => (lang === 'en' ? 'en-GB' : 'fr-FR');
export const onLangChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const setLang = next => {
  lang = next === 'en' ? 'en' : 'fr';
  try { localStorage.setItem(KEY, lang); } catch { /* stockage indisponible */ }
  document.documentElement.lang = lang;
  listeners.forEach(fn => fn(lang));
};

// Textes exacts (sans espaces autour).
const EN = {
  // Navigation et pages
  'Accueil': 'Home', 'Membres': 'Members', 'Séances': 'Sessions', 'Répertoire': 'Repertoire', 'Historique': 'History',
  'Statistiques': 'Statistics', 'Informations': 'Information', 'Alertes': 'Alerts', 'Paramètres': 'Settings',
  'Modules': 'Modules', 'Navigation principale': 'Main navigation', 'Présences': 'Attendance', 'Organisation': 'Organisation',
  'Tableau de bord': 'Dashboard', 'Retour': 'Back', '← Retour': '← Back', '← Accueil': '← Home', '← Informations': '← Information',
  '← Paramètres': '← Settings', 'Fermer': 'Close', 'Ouvrir': 'Open', 'Replier': 'Collapse', 'Voir tout': 'See all',
  'ACTIVITÉS': 'ACTIVITIES', 'CHANTS': 'SONGS', 'CHORALE': 'CHOIR', 'INFORMATIONS': 'INFORMATION', 'STATISTIQUES GLOBALES': 'OVERALL STATISTICS',
  'Statistiques globales': 'Overall statistics', 'Indicateurs de la chorale': 'Choir indicators',
  'Les choristes et responsables du chœur.': 'The choir’s singers and leaders.',
  'Les séances enregistrées, de la plus récente à la plus ancienne.': 'Recorded sessions, newest first.',
  'Partitions et pistes pour travailler les chants.': 'Scores and tracks to practise the songs.',
  'Annonces, organisation, documents et vie du chœur.': 'Announcements, organisation, documents and choir life.',
  'Rappels et nouvelles du chœur.': 'Reminders and choir news.', 'Compte, préférences et application.': 'Account, preferences and app.',
  'La participation du chœur, calculée sur les statuts réellement enregistrés.': 'Choir attendance, based on the statuses actually recorded.',
  'Voici le résumé de votre chorale.': 'Here is your choir at a glance.',
  'Bonjour': 'Good morning', 'Bon après-midi': 'Good afternoon', 'Bonsoir': 'Good evening', 'Bonne nuit': 'Good night',
  'Suivi d’assiduité': 'Attendance tracking', 'Vie du chœur': 'Choir life', 'Dernières informations': 'Latest news',
  'Compte et paramètres (en ligne)': 'Account and settings (online)', 'Compte et paramètres (hors ligne)': 'Account and settings (offline)',
  'Ajouter un membre': 'Add a member', 'Voir répertoire': 'View repertoire', 'Voir les membres de la chorale': 'View choir members',
  'Ouvrir le répertoire complet': 'Open the full repertoire', 'Ouvrir les détails complets des sessions': 'Open full session details',
  'Ouvrir les détails et la gestion des membres': 'Open member details and management', 'Ouvrir la gestion complète': 'Open full management',
  'Ouvrir AttendFlow complet · paramètres, exports et gestion': 'Open full AttendFlow · settings, exports and management',
  'sessions participées': 'sessions attended', 'participées': 'attended', 'Taux de présence': 'Attendance rate', 'Taux de ponctualité': 'Punctuality rate',
  'de présence': 'attendance', 'ponctualité': 'punctuality', 'Taux de': 'Rate of', 'Taux': 'Rate',
  'Nouvelle séance': 'New session', 'Nouvelle session': 'New session', '＋ nouvelle session': '＋ new session', 'Séance': 'Session',
  'Détail de la séance': 'Session details', 'Séance enregistrée': 'Session saved', 'Séance supprimée.': 'Session deleted.',
  'Autres catégories': 'Other categories', 'Appui long sur une catégorie pour un aperçu rapide.': 'Long-press a category for a quick preview.',

  // Statuts
  'Présent': 'Present', 'Absent': 'Absent', 'En retard': 'Late', 'À l’heure': 'On time', 'À l\'heure': 'On time', 'Retards': 'Late',
  'Justifié': 'Excused', 'Non justifié': 'Unexcused', 'Absent justifié': 'Excused absence', 'Absent non justifié': 'Unexcused absence',
  'Absences justifiées': 'Excused absences', 'Absences non justifiées': 'Unexcused absences', 'Absences just.': 'Excused abs.',
  'Absences non just.': 'Unexcused abs.', 'Abs. just.': 'Exc. abs.', 'Abs. non just.': 'Unexc. abs.', 'Non just.': 'Unexc.',
  'Justifiées': 'Excused', 'Non justifiées': 'Unexcused', 'Présent (en retard)': 'Present (late)', 'Présent (à l’heure)': 'Present (on time)',
  'Présents à l\'heure': 'Present on time', 'Présents en retard': 'Present late', 'Statut': 'Status', 'Tous': 'All', 'Tout': 'All',
  'Répartition des statuts': 'Status breakdown', 'Participation moyenne': 'Average attendance', 'Assiduité par pupitre': 'Attendance by section',
  'Taux de présence par séance': 'Attendance rate by session', 'Membres les plus assidus': 'Most regular members',
  'Part des membres pointés présents (à l\'heure ou en retard), séance par séance. Chaque barre porte le nom de l\'activité et sa date.':
    'Share of members marked present (on time or late), session by session. Each bar shows the activity name and date.',
  'Pas encore de séance sur cette période.': 'No session in this period yet.', 'Motif de justification...': 'Reason for absence...',
  '⚠️ Vous devez cocher une case pour CHAQUE membre !': '⚠️ You must tick a box for EVERY member!',

  // Filtres et recherche
  'Période': 'Period', 'Cette semaine': 'This week', 'Ce mois-ci': 'This month', 'Cette année': 'This year', 'Toutes les périodes': 'All periods',
  'Plus ancien': 'Oldest', 'Filtrer par période': 'Filter by period', 'Filtrer par statut': 'Filter by status', 'Filtrer par pupitre': 'Filter by section',
  'Filtrer les alertes': 'Filter alerts', 'Rechercher…': 'Search…', 'Rechercher un nom…': 'Search a name…', 'Rechercher un membre': 'Search a member',
  'Rechercher une séance': 'Search a session', 'Rechercher une activité ou un lieu…': 'Search an activity or place…',
  'Rechercher une information': 'Search information', 'Rechercher un chant par titre...': 'Search a song by title...',
  'Aucune séance ne correspond à ces critères.': 'No session matches these filters.', 'Aucun participant pour ce filtre.': 'No participant for this filter.',
  'Aucun membre ne correspond à cette recherche.': 'No member matches this search.', 'Aucun membre pour le moment.': 'No members yet.',
  'Aucune séance enregistrée. Le bouton ＋ permet d’en créer une.': 'No session recorded yet. Use the ＋ button to create one.',

  // Membres et pupitres
  'Soprano': 'Soprano', 'Alto': 'Alto', 'Ténor': 'Tenor', 'Basse': 'Bass', 'Instrumentistes': 'Instrumentalists', 'Maître de chœur': 'Choirmaster',
  'Pupitre': 'Section', 'Pupitre :': 'Section:', 'Pupitre non renseigné': 'Section not set', 'Pupitre demandé :': 'Requested section:',
  'Membre': 'Member', 'Ancien membre': 'Former member', 'Admin': 'Admin', 'Chef Principal': 'Head conductor', 'Section': 'Section',
  'Nom': 'Name', 'Nom :': 'Name:', 'Nom complet': 'Full name', 'Nom du membre': 'Member name', 'Nom inconnu': 'Unknown name',
  'Téléphone': 'Phone', 'Téléphone :': 'Phone:', 'Email': 'Email', 'Email :': 'Email:', 'Adresse e-mail': 'Email address',
  'Adresse / quartier': 'Address / area', 'Anniversaire': 'Birthday', 'Anniversaire (JJ/MM) :': 'Birthday (DD/MM):',
  'Commentaire': 'Comment', 'Non renseigné': 'Not set', 'Non renseignée': 'Not set', 'Non spécifié': 'Not specified',
  'Profil': 'Profile', 'Profil membre': 'Member profile', 'Mon profil': 'My profile', 'Voir le profil': 'View profile', 'Modifier le profil': 'Edit profile',
  'Changer la photo': 'Change photo', 'Appeler': 'Call', '☎ Appeler': '☎ Call', 'WhatsApp': 'WhatsApp', '(Vous)': '(You)',
  '➕ Ajouter un membre': '➕ Add a member', 'Membre ajouté avec succès !': 'Member added!', 'Membre ajouté (sera synchronisé en ligne) !': 'Member added (will sync online)!',
  'Membre supprimé': 'Member deleted', 'Membre validé avec succès !': 'Member approved!', '⚠️ Le nom du membre est obligatoire !': '⚠️ The member’s name is required!',
  'Préférences musicales': 'Musical preferences', 'Profil mis à jour !': 'Profile updated!', 'Une personne': 'Someone',
  'Nouvelle demande d’adhésion': 'New membership request', 'Demande d\'accès': 'Access request', 'Demande rejetée.': 'Request rejected.',
  '✅ Valider': '✅ Approve', '❌ Rejeter': '❌ Reject', 'Validation en attente': 'Pending approval',
  'Êtes-vous sûr de vouloir rejeter cette demande d\'inscription ?': 'Are you sure you want to reject this sign-up request?',

  // Séance (formulaire)
  'Date': 'Date', 'Date :': 'Date:', 'Date inconnue': 'Unknown date', 'Lieu': 'Place', 'Heure': 'Time', 'Heure de début': 'Start time',
  'Heure de fin': 'End time', 'Heure début': 'Start time', 'Heure fin :': 'End time:', 'Type d\'activité': 'Activity type',
  'Ex: Répétition, Concert...': 'E.g. Rehearsal, Concert...', 'Ex: Salle paroissiale...': 'E.g. Parish hall...',
  'Enregistrer la session': 'Save session', 'Session enregistrée avec succès !': 'Session saved!',
  'Session enregistrée (sera synchronisée en ligne) !': 'Session saved (will sync online)!', '⚠️ Le lieu est obligatoire !': '⚠️ The place is required!',
  'Exporter PDF': 'Export PDF', 'Exporter Excel': 'Export Excel', 'PDF': 'PDF', 'Historique des présences': 'Attendance history',
  'Autorisez les fenêtres pop-up pour exporter en PDF.': 'Allow pop-up windows to export as PDF.',

  // Sélecteurs
  'Choisir': 'Choose', 'Choisir une date': 'Choose a date', 'Mois précédent': 'Previous month', 'Mois suivant': 'Next month',
  'Aujourd’hui': 'Today', 'Valider': 'Confirm', 'Effacer': 'Clear', 'Heures': 'Hours', 'Minutes': 'Minutes',

  // Répertoire et lecteur
  'Nom du chant': 'Song name', 'Titre du chant': 'Song title', 'Chant de la chorale': 'Choir song', 'Chant complet': 'Full song',
  'Documents': 'Documents', 'Pistes audio': 'Audio tracks', 'Partition PDF': 'PDF score', 'Partition (PDF)': 'Score (PDF)',
  'Partition (PDF) :': 'Score (PDF):', 'Partitions': 'Scores', 'Audio': 'Audio', 'Ouvrir la partition': 'Open the score', 'Écouter': 'Listen',
  'En lecture': 'Playing', 'Aucun document pour ce chant.': 'No document for this song.', 'Aucune piste audio pour ce chant.': 'No audio track for this song.',
  'Aucun chant trouvé dans le répertoire.': 'No song found in the repertoire.', 'Le répertoire de démonstration': 'The demo repertoire',
  'Audio Chant Complet :': 'Full song audio:', 'Audios d\'apprentissage par pupitre :': 'Practice audio by section:',
  '➕ Ajouter un chant': '➕ Add a song', '✏️ Modifier le chant': '✏️ Edit song', '➕ Ajouter un pupitre/voix': '➕ Add a section/voice',
  'Entrez le nom du pupitre ou de la partition (ex: Soprano 2, Basse Solo) :': 'Enter the section or part name (e.g. Soprano 2, Bass Solo):',
  'Supprimer ce pupitre': 'Remove this section', 'Ce pupitre existe déjà.': 'This section already exists.', '✓ Existant': '✓ Existing',
  '✓ Un audio complet existe déjà': '✓ A full audio already exists', '✓ Une partition existe déjà': '✓ A score already exists',
  'Chant ajouté au répertoire avec succès !': 'Song added to the repertoire!',
  'Chant mis à jour avec succès !': 'Song updated!', 'Chant supprimé avec succès.': 'Song deleted.',
  '✅ Chant enregistré hors-ligne (sera synchronisé) !': '✅ Song saved offline (will sync)!',
  'Préparation du téléversement...': 'Preparing upload...', 'Téléversement de la partition PDF...': 'Uploading PDF score...',
  'Vous devez être connecté à Internet pour téléverser des fichiers.': 'You need an Internet connection to upload files.',
  '⚠️ L\'ajout ou la modification de fichiers (partition/audio) est désactivé hors-ligne.': '⚠️ Adding or changing files (score/audio) is disabled offline.',
  'Lecture': 'Play', 'Pause': 'Pause', 'Piste précédente': 'Previous track', 'Piste suivante': 'Next track', 'Position dans la piste': 'Track position',
  'Réduire': 'Shrink', 'Réduire encore': 'Shrink more', 'Réduire le lecteur': 'Shrink the player', 'Fermer le lecteur': 'Close the player',
  'Lecteur et lecture audio': 'Player and audio playback', 'Catégorie': 'Category', 'Toutes les catégories': 'All categories',

  // Informations et alertes
  'Information': 'Information', 'Annonces': 'Announcements', 'Important': 'Important', 'Importantes': 'Important',
  'Toutes les informations': 'All information', 'Aucune publication pour le moment.': 'Nothing published yet.', 'Rien de publié': 'Nothing published',
  'Publier': 'Publish', '＋ Publier': '＋ Publish', '＋ Nouvelle publication': '＋ New post', 'Nouvelle publication': 'New post',
  'Modifier la publication': 'Edit post', 'Pièce jointe (PDF ou image)': 'Attachment (PDF or image)', 'Ouvrir la pièce jointe ↗': 'Open attachment ↗',
  'Pièce jointe actuelle': 'Current attachment', 'Le titre est obligatoire.': 'A title is required.', 'La pièce jointe ne doit pas dépasser 10 Mo.': 'The attachment must not exceed 10 MB.',
  'Choisissez un PDF ou une image JPG, PNG, WebP ou GIF.': 'Choose a PDF or a JPG, PNG, WebP or GIF image.',
  'Impossible d’enregistrer la publication.': 'Could not save the post.', 'Rédigez votre information…': 'Write your announcement…', 'Enregistrement…': 'Saving…',
  'Retirer': 'Remove', 'Activer le statut Super Administrateur': 'Activate Super Administrator status',
  'Après le déploiement, saisissez le secret de première installation fourni par le responsable technique Cloudflare. Ce code n’est pas enregistré dans l’application.':
    'After deployment, enter the first-install secret provided by the Cloudflare technical administrator. This code is not stored in the app.',
  'Secret de première installation': 'First-install secret', 'Activer mon statut': 'Activate my status',
  'Votre compte est maintenant Super Administrateur.': 'Your account is now Super Administrator.',
  'La promotion a échoué.': 'Promotion failed.', 'Super Administrateur': 'Super Administrator',
  'Les notifications push nécessitent un compte connecté au serveur.': 'Push notifications require an account connected to the server.',
  'Les notifications push sont disponibles uniquement sur la version PWA installée dans un navigateur compatible.': 'Push notifications are only available in the installed PWA on a compatible browser.',
  'Installez la PWA ou ouvrez MyChord depuis son navigateur compatible, puis réessayez.': 'Install the PWA or open MyChord in its compatible browser, then try again.',
  'Les notifications push ne sont pas configurées sur le serveur.': 'Push notifications are not configured on the server.',
  'La configuration VAPID du serveur est invalide.': 'The server VAPID configuration is invalid.',
  'Trop de tentatives pour la première installation.': 'Too many first-install attempts.',
  'Ressources disponibles': 'Available resources', 'tous les documents': 'all documents', 'toute la vie du chœur': 'all choir life',
  'toute l’organisation': 'the whole organisation', 'toutes les annonces': 'all announcements',
  'Alertes et rappels': 'Alerts and reminders', 'Aucune alerte pour le moment.': 'No alerts yet.', 'Non lue': 'Unread', 'Non lues': 'Unread',
  'Tout est lu.': 'All read.', 'Tout marquer comme lu': 'Mark all as read', 'Tout est à jour': 'All up to date',
  'Les notifications de démonstration apparaîtront ici.': 'Demo notifications will appear here.',
  'Un suivi individuel pourrait nécessiter votre attention. Consultez les statistiques pour évaluer la situation.':
    'Someone may need individual follow-up. Check the statistics to assess the situation.',

  // Paramètres et apparence
  'Compte': 'Account', 'Apparence': 'Appearance', 'Application': 'App', 'Notifications': 'Notifications', 'Sécurité et accès': 'Security and access',
  'Informations personnelles et compte': 'Personal information and account', 'Thème, couleurs et affichage': 'Theme, colours and display',
  'Fichiers, données et synchronisation': 'Files, data and sync', 'Stockage et synchronisation': 'Storage and sync',
  'Organisation, demandes, rôles': 'Organisation, requests, roles', 'Version et informations de l’application': 'App version and information',
  'À propos de MyChord': 'About MyChord', 'Thème': 'Theme', 'Clair': 'Light', 'Sombre': 'Dark', 'Auto': 'Auto', 'Système': 'System', 'Changer de thème': 'Change theme',
  'Auto suit le réglage clair ou sombre du téléphone.': 'Auto follows the phone’s light or dark setting.', 'Système suit le réglage clair ou sombre du téléphone.': 'System follows the phone’s light or dark setting.', 'Fond d’écran': 'Wallpaper',
  'Ma photo': 'My photo', 'Personnalisé': 'Custom', 'Nuit': 'Night', 'Sable': 'Sand', 'Préférences': 'Preferences', 'Langue': 'Language',
  'Avec un fond, l’interface passe en sombre ou en clair selon l’image. Choisir un thème au-dessus retire le fond. Le fond reste sur cet appareil.':
    'With a wallpaper, the interface switches to dark or light to suit the image. Choosing a theme above removes the wallpaper. The wallpaper stays on this device.',
  'Cette image n’a pas pu être lue.': 'This image could not be read.',
  'Image trop lourde pour être gardée sur cet appareil. Essayez une image plus petite.': 'Image too large to keep on this device. Try a smaller one.',
  'Déconnexion': 'Sign out', 'Se déconnecter': 'Sign out', '🚪 Se déconnecter': '🚪 Sign out', 'Quitter la session sur cet appareil': 'End the session on this device',
  'Êtes-vous sûr de vouloir vous déconnecter ?': 'Are you sure you want to sign out?', 'En ligne': 'Online', 'Hors ligne': 'Offline',
  'Synchronisation...': 'Syncing...', 'Enregistrer': 'Save', 'Annuler': 'Cancel', 'Modifier': 'Edit', 'Supprimer': 'Delete', 'Ajouter': 'Add', '＋ Ajouter': '＋ Add',
  '✅ Informations mises à jour !': '✅ Information updated!', 'Inviter un administrateur': 'Invite an administrator', 'Code d’invitation': 'Invitation code',
  'Code d\'invitation :': 'Invitation code:', '📋 Copier': '📋 Copy', '✅ Code copié dans le presse-papier !': '✅ Code copied to clipboard!',
  '💡 Partagez ce code avec les personnes que vous souhaitez inviter': '💡 Share this code with the people you want to invite',
  'ℹ️ Seul le chef principal peut gérer les administrateurs.': 'ℹ️ Only the head conductor can manage administrators.', '🗑️ Retirer': '🗑️ Remove',
  'Organisation supprimée avec succès.': 'Organisation deleted.', '⚠️ Non disponible en mode démo.': '⚠️ Not available in demo mode.',
  'Mode démonstration': 'Demo mode', 'Démo': 'Demo', 'COMPTE DE DÉMONSTRATION': 'DEMO ACCOUNT', 'APERÇU · DONNÉES FICTIVES': 'PREVIEW · SAMPLE DATA',
  'Données fictives, aucune connexion au serveur': 'Sample data, no server connection', 'Les modifications ne sont pas envoyées au serveur.': 'Changes are not sent to the server.',
  'Les créations effectuées dans le mode aperçu restent fictives.': 'Anything created in preview mode stays fictional.',
  '👀 Passer en mode aperçu': '👀 Switch to preview mode', '← Retour au tableau de bord aperçu': '← Back to the preview dashboard',
  'Installer': 'Install', 'Installer MyChord': 'Install MyChord', 'Plus tard': 'Later',
  'Installez MyChord sur votre téléphone pour y accéder rapidement.': 'Install MyChord on your phone for quick access.',
  'Dans le menu du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».': 'In the browser menu, choose “Install app” or “Add to Home screen”.',
  'Sur iPhone : touchez Partager dans Safari, puis « Sur l’écran d’accueil ».': 'On iPhone: tap Share in Safari, then “Add to Home Screen”.',

  // Connexion
  'Connexion': 'Sign in', 'Connexion…': 'Signing in…', 'Inscription': 'Sign up', 'Se connecter': 'Sign in', 'Créer un compte': 'Create an account',
  'Créer mon compte': 'Create my account', 'Mot de passe': 'Password', 'Confirmer le mot de passe': 'Confirm password', 'Mot de passe oublié ?': 'Forgot password?',
  'Afficher le mot de passe': 'Show password', 'Masquer le mot de passe': 'Hide password', 'Code secret': 'Secret code',
  'Continuer avec Google': 'Continue with Google', 'Continuer avec Apple': 'Continue with Apple',
  'La connexion avec Apple sera disponible prochainement.': 'Sign in with Apple is coming soon.', 'Les mots de passe ne correspondent pas.': 'Passwords do not match.',
  'Le nom est obligatoire.': 'The name is required.', 'Le code d\'invitation est obligatoire.': 'The invitation code is required.', 'Une erreur est survenue.': 'Something went wrong.',
  'Saisissez votre adresse e-mail pour recevoir le lien de réinitialisation.': 'Enter your email address to receive a reset link.',
  'Un lien de réinitialisation a été envoyé à votre adresse e-mail.': 'A reset link has been sent to your email address.',
  '⚠️ Vous êtes hors ligne. La connexion et l\'inscription nécessitent Internet.': '⚠️ You are offline. Signing in and signing up need the Internet.',
  'Votre demande a été envoyée à l\'administrateur. Vous aurez accès à l\'application dès qu\'elle aura été validée.':
    'Your request has been sent to the administrator. You will get access as soon as it is approved.',
  'Annuler et revenir': 'Cancel and go back', 'exemple@email.com': 'example@email.com',
  'Désolé, la validation de membre nécessite une connexion Internet.': 'Sorry, approving a member needs an Internet connection.',
  'Désolé, le rejet de demande nécessite une connexion Internet.': 'Sorry, rejecting a request needs an Internet connection.',
  'Suppression enregistrée (synchronisation en attente).': 'Deletion saved (sync pending).',
  'Suppression enregistrée hors-ligne (sera synchronisée) !': 'Deletion saved offline (will sync)!',
  '✅ Modification enregistrée hors-ligne (sera synchronisée) !': '✅ Change saved offline (will sync)!',
  '✅ Modifications enregistrées (synchronisation en attente) !': '✅ Changes saved (sync pending)!',
// Paramètres (détail)
  'Nom affiché': 'Display name', 'Rôle': 'Role', 'Responsable principal': 'Main leader', 'Administrateur': 'Administrator',
  'Connecté via code': 'Signed in with a code', 'État sur cet appareil :': 'Status on this device:', 'autorisées': 'allowed', 'bloquées': 'blocked',
  'non demandées': 'not requested', 'non prises en charge': 'not supported', 'Autoriser les notifications': 'Allow notifications',
  'Réactivez-les dans les réglages du navigateur pour ce site.': 'Turn them back on in the browser settings for this site.',
  'Les réglages du lecteur (piste par défaut, lecture continue) accompagneront le mini-lecteur du Répertoire, qui n’est pas encore en place.':
    'Player settings (default track, continuous play) will come with the Repertoire mini-player, which is not in place yet.',
  'Mode démo (rien n’est envoyé)': 'Demo mode (nothing is sent)', 'Données locales': 'Local data', 'Actions en attente d’envoi': 'Actions waiting to be sent',
  'Sauvegarde Excel': 'Excel backup', 'Nom du chœur': 'Choir name', 'Administrateurs': 'Administrators', 'Demandes d’adhésion': 'Membership requests',
  'Aucune demande en attente.': 'No pending requests.', 'Zone sensible': 'Danger zone', 'Supprimer l’organisation': 'Delete the organisation',
  'Supprimer l’organisation efface définitivement tous les membres, séances et paramètres.': 'Deleting the organisation permanently erases all members, sessions and settings.',
  'Action irréversible. Confirmer ?': 'This cannot be undone. Confirm?', 'Confirmer la suppression': 'Confirm deletion', 'Données': 'Data',
  'Démonstration locale': 'Local demo', 'Version': 'Version',
  'Gestion des présences, du répertoire et de la vie du chœur, sections Bobo et Ouaga.': 'Attendance, repertoire and choir life, Bobo and Ouaga sections.',
  'Ajouter un chant': 'Add a song', 'Déjà ajouté': 'Already added', 'Aucun fichier': 'No file', 'Remplacer': 'Replace', 'Ajouter une voix': 'Add a voice',
  'Nom de la voix (ex. Soprano 2)': 'Voice name (e.g. Soprano 2)', 'Hors ligne : les fichiers ne peuvent pas être ajoutés ni remplacés.': 'Offline: files cannot be added or replaced.', 'Aucun document ni piste': 'No document or track', '1 partition': '1 score', 'membre': 'member', 'membres': 'members',
  'affichée': 'shown', 'chant': 'song', 'chants': 'songs', 'séance': 'session', 'séances': 'sessions', 'Demande le': 'Requested on', 'affichées': 'shown', 'Modifier le chant': 'Edit song',
  'Séance non enregistrée': 'Session not saved', 'Elle sera envoyée dès le retour de la connexion.': 'It will be sent once you are back online.',
  'Membre non ajouté': 'Member not added', 'Veuillez renseigner le nom du membre, s’il vous plaît.': 'Please enter the member’s name.',
  'Nom du chœur mis à jour': 'Choir name updated', 'Logo non enregistré': 'Logo not saved', 'Le chœur': 'The choir', 'Ajouter le logo': 'Add the logo', 'Changer le logo': 'Change the logo',
  'Le chœur et les accès': 'Choir and access', 'Nom, logo, demandes d’adhésion, rôles': 'Name, logo, membership requests, roles', 'Activer ou désactiver': 'Turn on or off',
  'Version de l’application': 'App version', 'Recevoir les notifications': 'Receive notifications', 'Nouvelles du chœur, changements de séances et anniversaires.': 'Choir news, session updates and birthdays.',
  'Les notifications ne sont pas disponibles sur cet appareil pour le moment.': 'Notifications are not available on this device for now.',
  'Les notifications sont bloquées pour MyChord. Autorisez-les dans les réglages du navigateur, puis réessayez.': 'Notifications are blocked for MyChord. Allow them in the browser settings, then try again.',
  'Les réglages du lecteur (piste par défaut, lecture continue) arriveront dans une prochaine version.': 'Player settings (default track, continuous play) will come in a future version.',
  'Présences, répertoire et vie du chœur, pour les sections de Bobo-Dioulasso et de Ouagadougou.': 'Attendance, repertoire and choir life for the Bobo-Dioulasso and Ouagadougou sections.',
  'Refuser': 'Decline', 'En attente': 'Pending', 'En attente de validation': 'Awaiting approval', 'Voir la demande': 'View request', 'Toutes': 'All', 'Ouaga': 'Ouaga', 'Bobo': 'Bobo',
  'ma section': 'my section', 'Ma section': 'My section', 'MyChord, accueil': 'MyChord, home',
  'Seul le responsable principal gère les administrateurs.': 'Only the main leader manages administrators.', 'vous': 'you', 'Confirmer': 'Confirm',
  'Pour ajouter un administrateur, validez d’abord son inscription, puis attribuez-lui ce rôle.': 'To add an administrator, first approve their sign-up, then give them this role.',
  'Partition': 'Score', 'Déjà ajoutée': 'Already added', 'PDF ou photo de la partition': 'PDF or photo of the score', 'Partition (image)': 'Score (image)', 'Image': 'Image',
  'Importer un fichier': 'Import a file', 'Importer': 'Import', 'Bouton +': 'Button +', 'Choisissez son action': 'Choose its action', 'Choisir l’action du bouton du dock': 'Choose what the dock button does', 'Choisissez ce que fait le bouton + du dock. Un appui long sur le bouton ouvre aussi ce choix.': 'Choose what the dock + button does. A long press on the button opens this choice too.', 'Action du bouton +': 'Action of the + button', 'Créer une séance et pointer': 'Create a session and take attendance', 'Titre, partition et pistes': 'Title, score and tracks', 'Inscrire un choriste': 'Register a singer', 'Chercher un chant': 'Find a song', 'Recherche dans le répertoire': 'Search the repertoire', 'Mes présences': 'My attendance', 'Historique des séances': 'Session history', 'Les choristes de ma section': 'The singers of my section', 'Annonces du chœur': 'Choir announcements', 'Clair ou sombre': 'Light or dark', 'Change de thème d’un geste': 'Switch theme in one tap', 'Voir': 'View', 'Voir la partition': 'View the score', 'Télécharger': 'Download', 'Ouverture de la partition…': 'Opening the score…', 'Aperçu impossible. Utilisez le bouton de téléchargement.': 'Preview unavailable. Use the download button.', 'Micro': 'Mic', 'Fichier refusé': 'File rejected', 'Fichier trop lourd': 'File too large', 'Chant non enregistré': 'Song not saved', 'Pas de connexion': 'No connection', 'Chant mis à jour': 'Song updated', 'Chant ajouté': 'Song added', 'Échec de l’enregistrement': 'Saving failed', 'Chant supprimé': 'Song deleted', 'Suppression impossible': 'Could not delete', 'Enregistrer au micro': 'Record with the mic', 'Arrêter': 'Stop', 'Arrêter l’écoute': 'Stop listening', 'Téléversement de la partition...': 'Uploading the score...',
  'L’enregistrement n’est pas disponible sur cet appareil.': 'Recording is not available on this device.', 'Micro inaccessible. Autorisez l’accès au micro pour enregistrer.': 'Microphone unavailable. Allow microphone access to record.',
  'Choisissez un PDF ou une image de la partition.': 'Choose a PDF or an image of the score.',
  'Rôles et accès': 'Roles and access', 'Rôles': 'Roles', 'Responsable': 'Leader', 'Bureau': 'Board', 'Chef de pupitre': 'Section leader', 'Tous les droits, validation des inscriptions et des rôles': 'All rights, approval of sign-ups and roles', 'Membres, séances, répertoire, informations, réglages': 'Members, sessions, repertoire, announcements, settings', 'Séances, pointage et répertoire': 'Sessions, attendance and repertoire', 'Pointage et présences de sa section': 'Attendance for their own section', 'Les deux sections': 'Both sections', 'Tout le chœur': 'Whole choir', 'Section :': 'Section:', 'Sans case cochée, la personne garde le rôle Membre : elle consulte, sans rien gérer.': 'With no box ticked, the person stays a Member: they can view but not manage.', 'Rechercher un compte…': 'Search an account…', 'Rechercher un compte': 'Search an account', 'Aucun compte ne correspond.': 'No matching account.', 'Aucun compte validé pour l’instant.': 'No approved account yet.', 'Seul le responsable principal gère les rôles.': 'Only the main leader manages roles.', 'Validez d’abord l’inscription dans « Demandes d’adhésion », puis attribuez ici le rôle voulu.': 'First approve the sign-up in “Membership requests”, then assign the role here.', 'Pointer': 'Take attendance', 'Pointage': 'Attendance', 'Enregistrer le pointage': 'Save attendance', 'Pointage enregistré': 'Attendance saved', 'Pointage non enregistré': 'Attendance not saved', 'Pointage de tout le chœur': 'Attendance for the whole choir', 'Aucun membre à pointer pour cette séance.': 'No member to mark for this session.', 'Il sera envoyé dès le retour de la connexion.': 'It will be sent when the connection is back.', 'Compte sans nom': 'Unnamed account',
  'Heureux de vous revoir.': 'Good to see you again.', 'Rejoignez le chœur : vous pourrez consulter l’application dès votre inscription.': 'Join the choir: you can browse the app as soon as you sign up.', 'Découvrir l’application en mode aperçu': 'Explore the app in preview mode', 'Pour réinitialiser votre mot de passe, adressez-vous au responsable du chœur.': 'To reset your password, ask the choir leader.', 'Vous êtes hors ligne. La connexion et l’inscription demandent Internet.': 'You are offline. Signing in and signing up need the Internet.', 'Création…': 'Creating…', 'Grand Chœur Polyphonique': 'Grand Chœur Polyphonique', 'Inscription en attente de validation': 'Sign-up awaiting approval', 'Vous pouvez consulter l’application. Le responsable vous attribuera votre rôle.': 'You can browse the app. The leader will assign your role.', 'Consultation seule, en attendant votre rôle.': 'Read-only until your role is assigned.', 'En attendant, vous consultez les séances, le répertoire et les informations, sans rien modifier. Une fois validé, vous figurerez parmi les membres pointés lors des séances.': 'Meanwhile you can view sessions, the repertoire and announcements without changing anything. Once approved, you will appear among the members marked at sessions.', 'Vérifier': 'Check', 'Vérifier ma validation': 'Check my approval', 'Pas encore validée. Réessayez un peu plus tard.': 'Not approved yet. Try again a bit later.',
  'Version de démonstration': 'Demo version', 'Données fictives : saisissez n’importe quelle adresse e-mail et un mot de passe de 8 caractères.': 'Sample data: enter any email address and an 8-character password.',
  // Connexion, démo et pages vides
  'connexion': 'sign in', 'inscription': 'sign up', 'Compte démo': 'Demo account', 'J’ai déjà un compte': 'I already have an account',
  'La démo s’ouvre sur des données fictives, sur cet appareil seulement.': 'The demo opens with sample data, on this device only.',
  'Cette version n’est pas encore reliée au serveur du chœur. En attendant, découvrez l’application avec le « Compte démo ».': 'This version is not linked to the choir server yet. In the meantime, explore the app with the “Demo account”.',
  'Quitter la démo': 'Leave the demo', 'Revenir à la page de connexion': 'Back to the sign-in page',
  'Quitter la démonstration et revenir à la page de connexion ?': 'Leave the demo and go back to the sign-in page?',
  'Une choriste chante, partition en main': 'A chorister sings, score in hand',
  'Le répertoire est encore vide': 'The repertoire is still empty',
  'Ajoutez un premier chant avec sa partition et ses voix : il apparaîtra ici pour tout le chœur.': 'Add a first song with its score and voices: it will show here for the whole choir.',
  'Les chants ajoutés par le responsable apparaîtront ici, avec leurs partitions et leurs voix.': 'Songs added by the leader will show here, with their scores and voices.',
  '＋ Ajouter un chant': '＋ Add a song', 'Aucun chant ne correspond': 'No matching song', 'Essayez un autre titre ou revenez au filtre « Tous ».': 'Try another title or go back to the “All” filter.',
  'Aucune séance pour l’instant': 'No sessions yet',
  'Les répétitions pointées apparaîtront ici, classées par mois. Le bouton ＋ en bas de l’écran crée la première.': 'Recorded rehearsals will show here, grouped by month. The ＋ button at the bottom creates the first one.',
  'Aucune séance sur ces critères': 'No session for these filters', 'Élargissez la période ou changez de filtre.': 'Widen the period or change the filter.',
  'Aucun membre trouvé': 'No member found', 'Vérifiez l’orthographe du nom ou choisissez un autre pupitre.': 'Check the spelling or pick another voice part.',
  'Ajoutez les choristes ou validez les demandes d’inscription : ils apparaîtront ici, rangés par pupitre.': 'Add choristers or approve sign-up requests: they will show here, grouped by voice part.',
  'Les choristes de cette section apparaîtront ici, rangés par pupitre.': 'Choristers of this section will show here, grouped by voice part.',
  'Tout est lu': 'All caught up', 'Les nouvelles alertes s’afficheront ici dès qu’elles arrivent.': 'New alerts will show here as soon as they arrive.',
  'Séances à venir, anniversaires et demandes d’inscription s’afficheront ici.': 'Upcoming sessions, birthdays and sign-up requests will show here.',
  'Pas encore de chiffres': 'No figures yet',
  'Dès la première séance pointée sur cette période, les taux de présence et les graphiques s’afficheront ici.': 'As soon as a session is recorded for this period, attendance rates and charts will show here.',
  'Les annonces, documents et nouvelles du chœur apparaîtront ici.': 'Announcements, documents and choir news will show here.',
  'Aucune information publiée': 'Nothing published', 'Les annonces récentes s’afficheront ici.': 'Recent announcements will show here.',
  'Aucun membre à pointer': 'No member to mark', 'Les membres validés de cette section apparaîtront ici.': 'Approved members of this section will show here.',
  'Aucune demande en attente': 'No pending requests', 'Les nouvelles inscriptions arriveront ici pour validation.': 'New sign-ups will arrive here for approval.',
};

// Noms de jours et de mois, pour les dates déjà mises en forme en français.
const WORDS = {
  lundi: 'Monday', mardi: 'Tuesday', mercredi: 'Wednesday', jeudi: 'Thursday', vendredi: 'Friday', samedi: 'Saturday', dimanche: 'Sunday',
  janvier: 'January', février: 'February', mars: 'March', avril: 'April', mai: 'May', juin: 'June', juillet: 'July', août: 'August',
  septembre: 'September', octobre: 'October', novembre: 'November', décembre: 'December',
  'janv.': 'Jan', 'févr.': 'Feb', 'avr.': 'Apr', 'juil.': 'Jul', 'sept.': 'Sep', 'oct.': 'Oct', 'nov.': 'Nov', 'déc.': 'Dec',
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dateWords = s => s.replace(/(janv\.|févr\.|avr\.|juil\.|sept\.|oct\.|nov\.|déc\.|[A-Za-zÀ-ÿ]+)/g, w => {
  const e = WORDS[w.toLowerCase()]; return e ? e : w;
});
const DATE_RE = /^(?:(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) )?\d{1,2} (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|janv\.|févr\.|avr\.|juil\.|sept\.|oct\.|nov\.|déc\.)( \d{4})?$/i;

// Textes construits avec des valeurs (nombres, noms, dates).
const PATTERNS = [
  [/^(Bonjour|Bon après-midi|Bonsoir|Bonne nuit), (.+)$/, (m, g, n) => `${EN[g]}, ${n}`],
  [/^(Bonjour|Bon après-midi|Bonsoir|Bonne nuit),$/, (m, g) => `${EN[g]},`],
  [/^Section de (.+)$/, (m, n) => `${n} section`],
  [DATE_RE, m => cap(dateWords(m))],
  [/^(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) (\d{4})$/i, m => cap(dateWords(m))],
  [/^(Lun|Mar|Mer|Jeu|Ven|Sam|Dim)\. (\d{1,2}) (\S+) (\d{4})$/, (m, d, n, mo, y) => `${{ Lun: 'Mon', Mar: 'Tue', Mer: 'Wed', Jeu: 'Thu', Ven: 'Fri', Sam: 'Sat', Dim: 'Sun' }[d]} ${n} ${dateWords(mo)} ${y}`],
  [/^(\d+) h (\d+)$/, (m, h, mi) => `${h}:${mi}`],
  [/^(\d+) pistes?$/, (m, n) => `${n} track${n === '1' ? '' : 's'}`],
  [/^(.+) \(appui long : changer\)$/, (m, t) => `${EN[t] || t} (long press: change)`],
  [/^Page (\d+) sur (\d+)$/, (m, a, b) => `Page ${a} of ${b}`],
  [/^Partition : (.+)$/, (m, t) => `Score: ${t}`],
  [/^Maximum (\d+) Mo\.$/, (m, n) => `Maximum ${n} MB.`],
  [/^(\d+) partitions?$/, (m, n) => `${n} score${n === '1' ? '' : 's'}`],
  [/^(\d+) partitions? · (\d+) pistes?$/, (m, a, b) => `${a} score${a === '1' ? '' : 's'} · ${b} track${b === '1' ? '' : 's'}`],
  [/^(\d+) membres?$/, (m, n) => `${n} member${n === '1' ? '' : 's'}`],
  [/^(\d+) séances?$/, (m, n) => `${n} session${n === '1' ? '' : 's'}`],
  [/^(\d+) présents?$/, (m, n) => `${n} present`],
  [/^(\d+) absents?$/, (m, n) => `${n} absent`],
  [/^Voir les (\d+) membres$/, (m, n) => `See all ${n} members`],
  [/^Séance du (.+?)( · .+)?$/, (m, d, rest) => `Session of ${dateWords(d)}${rest || ''}`],
  [/^Anniversaire aujourd’hui : (.+)$/, (m, n) => `Birthday today: ${n}`],
  [/^Anniversaire à venir : (.+)$/, (m, n) => `Upcoming birthday: ${n}`],
  [/^(.+) souhaite rejoindre le chœur\.$/, (m, n) => `${n} wants to join the choir.`],
  [/^Veuillez renseigner (.+), s’il vous plaît\.$/, (m, l) => `Please fill in ${l.replace(/le type d’activité/, 'the activity type').replace(/l’heure de début/, 'the start time').replace(/le lieu/, 'the place').replace(/la présence d’un membre/, 'the attendance of one member').replace(/la présence de (\d+) membres/, 'the attendance of $1 members').replace(/ et /g, ' and ')}.`],
  [/^Le chœur : (.+)$/, (m, n) => `The choir: ${n}`],
  [/^Enregistrement… (\d+:\d+)$/, (m, t) => `Recording… ${t}`],
  [/^Enregistré · (\d+:\d+)$/, (m, t) => `Recorded · ${t}`],
  [/^Retirer (.+)$/, (m, n) => `Remove ${translateText(n)}`],
  [/^Actions pour (.+)$/, (m, n) => `Actions for ${n}`],
  [/^Lecteur : (.+)$/, (m, n) => `Player: ${n}`],
  [/^(Date|Heure de début|Heure de fin|Heure) : (.+)$/, (m, l, v) => `${EN[l]}: ${v === 'non choisie' ? 'not set' : translateText(v)}`],
  [/^(À l’heure|Retards|Justifiées|Non just\.|Tous) · (\d+)$/, (m, l, n) => `${EN[l]} · ${n}`],
  [/^(.+) : (\d+) présences sur (\d+) statuts$/, (m, p, a, b) => `${translateText(p)}: ${a} present out of ${b} statuses`],
  [/^Supprimer la séance « (.*) » du (.+)\?\s+Cette action est irréversible\.$/s, (m, n, d) => `Delete the session “${n}” of ${d}?\n\nThis cannot be undone.`],
  [/^Voulez-vous vraiment supprimer "(.+)" du répertoire \?$/, (m, n) => `Do you really want to remove "${n}" from the repertoire?`],
  [/^⚠️ Êtes-vous sûr de vouloir supprimer "(.+)" \?\s+Cette action est irréversible\.$/s, (m, n) => `⚠️ Are you sure you want to delete "${n}"?\n\nThis cannot be undone.`],
  [/^⚠️⚠️ CONFIRMATION FINALE ⚠️⚠️\s+Vous êtes sur le point de supprimer définitivement "(.+)"\.\s+Confirmez-vous \?$/s, (m, n) => `⚠️⚠️ FINAL CONFIRMATION ⚠️⚠️\n\nYou are about to permanently delete "${n}".\n\nDo you confirm?`],
  [/^"(.+)" a été supprimé\.$/, (m, n) => `"${n}" has been deleted.`],
  [/^(.+) a été validé avec succès !$/, (m, n) => `${n} has been approved!`],
  [/^Le fichier est trop lourd \(max (.+) Mo\)\.$/, (m, n) => `The file is too large (max ${n} MB).`],
  [/^Téléversement de l'audio pour (.+)\.\.\.$/, (m, n) => `Uploading audio for ${n}...`],
  [/^❌ Erreur: (.+)$/, (m, e) => `❌ Error: ${e}`],
  [/^✅ (\d+) actions synchronisées$/, (m, n) => `✅ ${n} actions synced`],
  [/^(.+), autres modules$/, (m, n) => `${translateText(n)}, other modules`],
  [/^(\d+) membres? · (\d+) séances?$/, (m, a, b) => `${a} member${a === '1' ? '' : 's'} · ${b} session${b === '1' ? '' : 's'}`],
  [/^Demande le (.+)$/, (m, d) => `Requested on ${d}`],
  [/^(.+) · (.+) : (\d+ ?%)$/, (m, a, d, v) => `${a} · ${d}: ${v}`],
  [/^(.+), (.+) : (\d+ ?%)$/, (m, a, d, v) => `${a}, ${d}: ${v}`],
  [/^(À l’heure|Retards|Justifiées|Non justifiées|Absences justifiées|Absences non justifiées|En retard|Présent) : (\d+)$/, (m, l, n) => `${EN[l]}: ${n}`],
  [/^(\d+) %$/, m => m],
];

// Traduit un texte affiché (en gardant les espaces autour).
export function translateText(text) {
  if (lang !== 'en' || !text) return text;
  const lead = text.match(/^\s*/)[0]; const trail = text.match(/\s*$/)[0];
  const core = text.trim();
  if (!core) return text;
  if (core === ':' || core === '?' || core === '!') return core + trail; // ponctuation à la française : pas d'espace avant en anglais
  if (Object.prototype.hasOwnProperty.call(EN, core)) return lead + EN[core] + trail;
  for (const [re, fn] of PATTERNS) {
    const m = core.match(re);
    if (m) return lead + fn(...m) + trail;
  }
  return text;
}
export const t = translateText;

// Traduction à la volée du DOM de l'app : textes et attributs visibles.
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const original = new WeakMap(); // nœud texte -> texte français
const written = new WeakMap();  // nœud texte -> dernière traduction écrite
const originalAttr = new WeakMap(); // élément -> { attr: français }

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);
const skipNode = n => { const p = n.parentElement; return !p || SKIP.has(p.tagName) || p.closest('[data-no-translate]'); };

function doText(node) {
  if (skipNode(node)) return;
  const cur = node.nodeValue;
  if (written.get(node) !== cur) original.set(node, cur); // nouveau texte écrit par React
  const fr = original.get(node);
  const out = lang === 'en' ? translateText(fr) : fr;
  if (out !== cur) { written.set(node, out); node.nodeValue = out; } else written.set(node, cur);
}
function doAttrs(el) {
  if (el.closest('[data-no-translate]')) return;
  let store = originalAttr.get(el);
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const cur = el.getAttribute(a);
    if (!store) { store = {}; originalAttr.set(el, store); }
    const last = store['_' + a];
    if (last !== cur) store[a] = cur;
    const out = lang === 'en' ? translateText(store[a]) : store[a];
    store['_' + a] = out;
    if (out !== cur) el.setAttribute(a, out);
  }
}
function walk(root) {
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1) return;
  doAttrs(root);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n = tw.nextNode();
  while (n) { if (n.nodeType === 3) doText(n); else doAttrs(n); n = tw.nextNode(); }
}

let observer = null;
export function startTranslation(root = document.body) {
  document.documentElement.lang = lang;
  // Alertes et confirmations du navigateur.
  if (!window.__mcDialogsPatched) {
    window.__mcDialogsPatched = true;
    const a = window.alert.bind(window); const c = window.confirm.bind(window); const p = window.prompt.bind(window);
    window.alert = msg => a(translateText(String(msg ?? '')));
    window.confirm = msg => c(translateText(String(msg ?? '')));
    window.prompt = (msg, def) => p(translateText(String(msg ?? '')), def);
  }
  walk(root);
  if (observer) return;
  observer = new MutationObserver(list => {
    for (const r of list) {
      if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttrs(r.target);
      else r.addedNodes.forEach(walk);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  onLangChange(() => walk(root));
}
