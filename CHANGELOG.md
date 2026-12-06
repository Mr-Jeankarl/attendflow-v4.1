# CHANGELOG MyChord

## Transition AttendFlow → MyChord, authentification Google et réinitialisation de mot de passe - V42+ (6 décembre 2026)

- **Identité du dépôt (`AttendFlow` → `MyChord`)** : documentation explicite de l’évolution depuis **AttendFlow** (v4.1 Firebase) vers **MyChord** (Cloudflare Workers/D1/R2) sur la branche `main` ; paquet client renommé `mychord` dans `package.json` / `package-lock.json` et script de publication `scripts/publier-sur-main.ps1` pour mettre à jour `main` en conservant l’historique d’AttendFlow.
- **Réinitialisation et gestion des mots de passe** :
  - Migration `0019_auth_oauth_and_resets.sql` (`password_reset_tokens`, `oauth_states`, `users.google_sub`).
  - Génération d’un code de réinitialisation à usage unique (24 h) par le Responsable dans Paramètres > Le chœur et les accès > Rôles et accès (`POST /api/admin/users/:id/reset-password`).
  - Envoi de code et lien de réinitialisation par e-mail via Resend (`POST /api/auth/forgot-password` / `POST /api/auth/reset-password`, 30 min) et parcours complet dans « Mot de passe oublié ? » sur l’écran de connexion.
  - Changement ou définition de mot de passe depuis Paramètres > Mon profil (`POST /api/auth/change-password`).
- **Connexion Google OAuth 2.0** : flux Authorization Code + PKCE avec vérification RS256 JWKS côté Worker (`GET /api/auth/google/start`, `/callback`, `POST /api/auth/google/exchange`, `GET /api/auth/providers`) et liaison depuis l’écran de connexion.
- **Vérification locale** : 19/19 migrations D1 appliquées en local, 82/82 tests serveur Vitest, 23/23 tests client Jest, build React réussi.

## Défilement réparé, bouton +, accueil - V42, septième passe (4 décembre 2026)

- Défilement : la règle anti-étirement de la sixième passe, posée sur tous les éléments, bloquait le doigt (Paramètres figé, listes qui ne remontaient plus). Elle ne reste que sur la page, les listes, les pages de partition et le conteneur des feuilles ; tout défile de nouveau, sans étirement. Nouveau test au doigt sur 20 écrans, à deux tailles d'écran.
- Bouton + : choix ouvert, un appui long ou court sur le bouton le referme sans lancer l'action ; un toucher ailleurs, barre comprise, le referme aussi ; choisir une option la prend et referme.
- Accueil : « Section de Bobo » / « Section de Ouaga » dans l'indication brève ; l'icône du moment suit le prénom de près, court ou long ; pleine lune ronde à la place du croissant pointu.
- Version 4.8.0 (code Android 4). Livrables : APK, Windows, Linux (.deb, .AppImage), web. Tests : 79/79 serveur, 23/23 client, parcours de 28 contrôles et test du bouton + (13 contrôles) réussis ; détail dans `validation/RAPPORT_VALIDATION.md`.

## Personnage assis, logo complet, en-tête et Historique refaits - V42, sixième passe (4 décembre 2026)

- Connexion : le logo complet (symbole et nom) seul, dans un carré aux coins arrondis ; « Chord » au violet de l'application. La choriste fournie, vectorisée telle quelle (support retiré, pantalon violet, contour lavande), est assise sur le premier champ sans cacher la saisie ; son pied bat la mesure et les notes s'envolent. Bouton « Continuer avec Google » en place (pas encore branché). Bulles translucides aux couleurs de l'application, qui vont d'un coin à l'autre et ne traversent le centre qu'un instant.
- En-tête : logo MyChord seul, sans nom écrit à côté, puis logo du chœur ; à droite, la cloche avec le nombre d'alertes non lues, puis le profil.
- Paramètres : « À propos » réduit au logo et à la version ; retour par un bouton rond à flèche, visible seulement panneau ouvert (aussi sur une page d'Informations).
- Lecteur : un toucher repasse par les trois formes, dont la forme mini logée dans l'encoche.
- Listes : en-têtes plus compacts ; Bobo / Ouaga / Toutes en petit segment sur la ligne du compteur ; filtres rapprochés de la recherche. En thème clair, le bouton « Tous » actif redevient lisible.
- Historique : cartes dans la matière des autres cartes (fond teinté selon l'activité, sans lueur ni liseré), nom de l'activité en grand sur la moitié haute.
- Séance incomplète : le retour au champ oublié part à la fermeture de la croix, avec un saut direct si le défilement doux n'aboutit pas. Plus d'effet d'étirement dans les listes et panneaux qui défilent seuls.
- Version 4.7.0. Tests : 79/79 serveur, 19/19 client, parcours de 28 contrôles réussi sur le build local et sur l'aperçu publié ; détail dans `validation/RAPPORT_VALIDATION.md`.

## Plein écran, listes fixes, exports, nouveau logo - V42, cinquième passe (4 décembre 2026)

- Android en bord à bord : barres système transparentes, contenu jusque sous l'encoche, plus d'étirement en bout de défilement. Les marges de l'encoche et de la barre de gestes passent de Java à la page (`--native-inset-*`), le clavier pousse le contenu, et quand l'encoche est centrée le lecteur se loge dedans.
- Répertoire, Historique et Membres : en-tête, recherche et filtres restent en place, seule la liste défile. Les filtres sont regroupés en un bouton « Tous » (ou « Toutes ») et une icône qui ouvre la liste des choix.
- Historique : nouvelles cartes de séance (titre et date en haut, horaire et lieu en bas, compteurs à l'heure, retards, justifiés, non justifiés), compteur de séances et taux de présence corrigés.
- Exports Excel et PDF fabriqués dans l'application, sans fenêtre d'impression : période au choix (ce mois-ci, 30 jours, 3 mois, cette année, tout, dates précises) ou une seule séance. Le PDF porte le logo et le nom du chœur, un tableau par séance, un bilan par membre et le pied « Généré par MyChord ». Sur Android, le fichier va dans Documents/MyChord puis la feuille de partage s'ouvre ; sur le bureau, dans Téléchargements.
- Nouveau logo MyChord dans l'application, les icônes Android, Windows et Linux, l'écran de démarrage et la PWA.
- Connexion : le bouton démo devient un lien jaune « Compte démo ». La section choisie à l'inscription (Bobo ou Ouaga) s'applique dès l'inscription et après la validation, avant tout rapprochement par prénom.
- Paramètres : un panneau ouvert se referme d'un toucher dans le vide ou par un bouton de retour en bas ; Apparence propose Clair, Sombre et Système en vignettes plus petites, et le flou n'a plus de coins carrés sur un fond personnalisé. Les boutons d'export sont opaques.
- Répertoire : la carte de chant ouverte se replie d'un toucher à l'extérieur. Lecteur : un toucher hors des boutons et de la barre de progression l'agrandit ou le réduit.
- Pages vides : l'illustration seule, plus petite, sans personnage. Bannière d'installation : plus affichée quand la version web est déjà installée.
- Version 4.6.0. Tests : 79/79 serveur, 15/15 client, parcours C1 à C20 et S0 à S6 réussis ; détail dans `validation/RAPPORT_VALIDATION.md`.

## Une seule application, démo intégrée - V42, quatrième passe (4 décembre 2026)

- Plus d'application de démonstration séparée : l'APK `bf.mychord.demo` et le réglage `MYCHORD_DEMO` disparaissent. La vraie application porte un bouton « Voir la démo » sur sa page de connexion ; les données fictives ne sont jamais enregistrées ni envoyées au serveur, et « Quitter la démo » (Paramètres) ramène à la connexion.
- Sans adresse de serveur, l'application s'ouvre sur la connexion avec une note « pas encore reliée au serveur » ; une tentative de connexion le rappelle au lieu d'échouer en silence. Les workflows Android et bureau construisent même sans `API_URL`, avec un avertissement.
- Page de connexion sur la disposition de la première version : logo rond, mot-symbole MyChord, sous-titre « connexion », champs en pilule, « Se connecter » puis « Voir la démo », liens « Créer un compte » et « Mot de passe oublié ? ». Bulles dorées qui dérivent lentement sur tout l'écran, choriste animée qui chante ; animations coupées si l'appareil demande moins de mouvement.
- Pages vides illustrées (répertoire, historique, membres, alertes, statistiques, informations, pointage, demandes d'adhésion) : objet en verre dépoli, pastille colorée, choriste qui présente l'objet ; version compacte sans personnage dans les cartes.
- Icônes au trait à la place des caractères (♫, ✎, ☎, ⋯…) dans les menus, alertes, informations, répertoire et réglages.
- Bureau : `rust-version` corrigée dans `src-tauri/Cargo.toml` (1.77.2 était incompatible avec l'édition 2024 et bloquait toute construction, GitHub compris) ; le workflow 4 construit aussi Linux (`.deb`, `.AppImage`).
- Tests : 79/79 serveur, 7/7 client, parcours D1 à D8 (nouvelle démo), F1 à F11 et P1 à P8 réussis ; détail dans `validation/RAPPORT_VALIDATION.md`.

## Comptes en attente, connexion et démonstration - V42, troisième passe (4 décembre 2026)

- Compte en attente de validation : entrée directe dans l'application en lecture seule, sans rôle, avec un bandeau d'attente au lieu de l'écran bloquant. Le serveur lui ouvre la lecture (tirage, alertes, fichiers, notifications) sans coordonnées ni présences, et refuse toute écriture. Il n'est pas proposé au pointage ; à la validation, son application reçoit le rôle et les données complètes sans reconnexion.
- Connexion et inscription redessinées dans l'identité de l'application ; boutons Google et Apple retirés (non pris en charge par le serveur) ; onglets accessibles.
- « Découvrir en mode aperçu » ouvre la vraie interface sur données fictives ; l'ancien écran d'aperçu et ses feuilles de style orphelines (`Redesign.css`, `ReferencePolish.css`) sont retirés ; écran de chargement aligné.
- Build de démonstration : page de connexion d'essai (adresse quelconque, mot de passe de 8 caractères), déconnexion fonctionnelle ; retour à l'accueil après une déconnexion.
- Android : `MYCHORD_DEMO=1` construit « MyChord Démo » (`bf.mychord.demo`), installable à côté de la vraie application ; option « demo » dans le workflow `3-android.yml` ; correction de `build.gradle` (lignes de version mal lues par Groovy, construction impossible) ; `gradlew` exécutable.
- Tests : 79/79 serveur, 7/7 client, parcours P1 à P8, D1 à D8 et F1 à F11 réussis ; détail dans `validation/RAPPORT_VALIDATION.md`.

## Validation et corrections - V42 (4 décembre 2026)

- Serveur : `constantTimeEqual` ajoutée (la revendication Super Administrateur répondait 500), `await` sur la clé publique VAPID, `requestedPupitre` et `requestedSection` renvoyés à l'écran d'attente.
- Paramètres > Le chœur et les accès : la carte « Rôles et accès » attribue Responsable, Bureau, Maître de chœur ou Chef de pupitre (pupitre et section) aux comptes validés.
- Historique : bouton « Pointer » sur une séance existante. Le chef de pupitre pointe sa section sans modifier la séance ; le pointage repart des données du serveur.
- Nouvelle séance : choix de la section quand le créateur n'en a pas ; « Mon compte » affiche le vrai rôle ; la bannière d'installation ne recouvre plus l'écran d'attente.
- Nettoyage : deux images inutilisées et invalides retirées, version du lockfile alignée (4.5.0), build sans avertissement, dépendances serveur sans vulnérabilité connue, `.npmrc` pour `npm ci`.
- Tests : 79/79 serveur (indépendants d'un `.dev.vars` local), 7/7 client, parcours E2E détaillés dans `validation/RAPPORT_VALIDATION.md`.

## Audit de synchronisation consolidé - V28 (3 décembre 2026)

- Correction d'une course critique entre la validation d'un fichier R2 et son rattachement à une fiche : le serveur réserve désormais la clé dans l'état `pending` avant le `HEAD`, puis ne la promeut en `active` qu'après l'écriture métier réussie. Le collecteur ne peut donc plus retirer un fichier dans cette fenêtre.
- Une référence peut réactiver un fichier encore en période de grâce, mais ne peut pas rattacher un objet déjà verrouillé en `deleting`. En cas de conflit métier, la réservation reste `pending` : cela privilégie la conservation d'un éventuel fichier encore présent dans une outbox hors ligne plutôt qu'une suppression prématurée.
- Les rattachements des photos, partitions, audios, pistes, logos et pièces jointes sont promus en `active` après validation de leurs écritures respectives. Les reprises idempotentes réparent également cette promotion si le Worker s'est arrêté entre l'écriture métier et l'activation.
- Le client enregistre maintenant de façon attendue la confirmation d'un push avant de poursuivre le pull. Il met aussi à jour les versions locales confirmées par le serveur, afin qu'une nouvelle modification reste basée sur la bonne version même si le pull suivant échoue.
- La fermeture d'une synchronisation attend désormais la persistance IndexedDB du cache final.
- Ajout/ajustement des tests d'intégration pour la réservation avant HEAD et la promotion `pending` vers `active` après l'enregistrement des références.
- Contrôles effectués : `node --check` sur les fichiers JavaScript de l'application, du serveur et des tests ; exécution des 11 migrations SQL dans SQLite. Les tests Vitest ne sont pas exécutés ici : ils restent reportés à la campagne de validation convenue après les deux volets de développement.

## Continuité des lectures de fichiers - V21 (3 décembre 2026)

- Le client transmet désormais les tickets déjà connus lors du renouvellement, au lieu d'en créer systématiquement de nouveaux à chaque synchronisation.
- Le serveur vérifie que le ticket présenté correspond exactement à la clé R2 et à l'utilisateur authentifié, puis prolonge son expiration en conservant le même secret et donc la même URL média.
- Un ticket expiré peut être réactivé par son propriétaire authentifié tant que son empreinte est conservée ; l'empreinte seule ne permet aucun téléchargement après expiration.
- Les empreintes expirées sont conservées au maximum 30 jours avant nettoyage, afin de permettre à un appareil revenant d'une longue veille de retrouver son URL stable. Les tickets restent refusés à la lecture tant qu'ils n'ont pas été renouvelés.
- Ajout de tests d'intégration pour le renouvellement sans changement d'URL, la réactivation après expiration et la lecture audio par plage HTTP `206`.
- La syntaxe des fichiers JavaScript modifiés et les dix migrations SQL ont été vérifiées avec SQLite. Les tests d'intégration ne sont pas exécutés à ce stade : Vitest reste volontairement reporté à la fin des deux volets de développement.

## Travail de sécurité des fichiers - V20 (3 décembre 2026)

- Remplacement du jeton de session dans les URL média (`?access_token=`) par des tickets aléatoires limités à une seule clé R2 et valables 10 minutes.
- Ajout de `POST /api/files/tickets`, réservé aux comptes actifs : l'application demande les tickets par lots pour les partitions, audios, pistes, photos, pièces jointes et logo.
- Le client renouvelle les tickets après chaque synchronisation et après un téléversement ; les balises média continuent ainsi de fonctionner sans en-tête Authorization, sans modifier l'interface.
- Les tickets sont stockés uniquement sous forme d'empreinte SHA-256, refusés après expiration, liés à une clé précise, et révoqués à la déconnexion. Un nettoyage périodique supprime les tickets expirés.
- Les réponses de fichiers utilisent `private, no-store`, `Referrer-Policy: no-referrer` et `X-Content-Type-Options: nosniff`.
- Ajout de la migration `0010_file_access_tickets.sql` et de tests d'intégration couvrant l'émission authentifiée, la lecture, l'ancien jeton en URL, la portée du ticket et son expiration.
- Contrôles effectués : syntaxe JavaScript des fichiers modifiés et exécution SQLite des dix migrations. Vitest reste volontairement non installé/non exécuté à cette étape, conformément au calendrier convenu.

## Travail de synchronisation - V19 (3 décembre 2026)

- Renforcement du cycle de vie R2 contre une course entre le collecteur et un rattachement de fichier : le collecteur réserve atomiquement la clé avec l’état `deleting` avant toute suppression R2.
- Un fichier en cours de suppression ne peut plus être réactivé ni rattaché à un chant/logo ; l’API répond `409 file_retirement_in_progress` et invite à téléverser une nouvelle référence.
- Ajout d’un bail `deleting_at` de deux heures : si le Worker s’interrompt après la réservation, le nettoyage reprend au prochain passage après expiration du bail.
- Ajout de la migration `0009_file_deletion_lock.sql` et de deux tests d’intégration couvrant le verrou de suppression et la reprise d’un verrou abandonné.
- Les migrations SQL ont été exécutées localement avec SQLite et les fichiers JavaScript contrôlés syntaxiquement. Vitest n’est pas installé ni exécuté à cette étape, conformément au calendrier convenu.


## Travail de synchronisation - V16 (3 décembre 2026)

- La suppression logique d’un chant retire également ses métadonnées de pistes (`song_tracks`). Le nettoyage est idempotent : si le Worker s’interrompt après le tombstone, le renvoi du même `opId` termine le nettoyage sans dupliquer l’opération.
- Le pull d’un chant supprimé ne renvoie donc plus ses anciennes pistes audio.
- Ajout de tests d’intégration pour vérifier que la modification des métadonnées sans champ `tracks` conserve les pistes existantes, et que la suppression du chant retire les pistes du pull, y compris après un renvoi idempotent.
- Les objets audio déjà téléversés dans R2 ne sont pas supprimés automatiquement : ils peuvent être référencés ailleurs et nécessitent une politique dédiée de nettoyage des fichiers orphelins.
- Vitest reste volontairement non installé/non exécuté à cette étape, conformément au calendrier convenu.

## Travail de synchronisation - V14 (3 décembre 2026)

- Correction d'une fenêtre de concurrence entre la réservation d'un numéro dans `sync_seq` et l'écriture effective de la donnée : chaque version est désormais associée atomiquement à son `opId` dans `applied_ops` via un lot D1 transactionnel.
- Le pull calcule une borne sûre en tenant compte de la plus petite version réservée par une opération encore `processing` ou `retryable`. Il ne peut donc plus avancer son curseur au-delà d'une écriture en cours.
- Les anciennes opérations encore en cours au moment de la migration sont temporairement signalées par `pull_blocker` : le curseur revient à zéro jusqu'à leur résolution, ce qui permet un rattrapage complet sans réutiliser une ancienne version.
- Ajout de la migration `0007_sync_reservations.sql` et d'un test d'intégration qui simule une donnée écrite alors que son opération est encore en traitement, puis vérifie sa livraison après confirmation.
- Vitest reste volontairement non installé/non exécuté à cette étape, conformément au calendrier convenu.

## Travail de synchronisation - V9 (3 décembre 2026)

- Ajout de `last_op_id` aux enregistrements synchronisés (membres, séances, pointages, chants, informations et paramètres) pour reconnaître une écriture principale déjà validée lorsqu'une requête reprend après interruption.
- Lorsqu'un chant a été enregistré mais que l'ajout de ses pistes a été interrompu, le renvoi du même `opId` reprend les pistes sans réécrire la fiche ni changer sa version.
- Les événements d'audit portent désormais l'`opId` et disposent d'une unicité partielle afin d'éviter les doublons lors d'une reprise.
- Chaque réservation temporaire d'opération utilise un identifiant de prise en charge distinct, ce qui empêche deux reprises concurrentes de revendiquer la même réservation avec le même horodatage.
- Ajout d'une migration `0005_operation_recovery.sql` et d'un test d'intégration simulant une interruption après l'écriture principale d'un chant.
- Vitest reste volontairement non installé/non exécuté à cette étape, conformément au calendrier convenu.

## Travail de synchronisation - V6 (3 décembre 2026)

- Ajout de tests d’intégration de concurrence pour deux modifications simultanées du même membre, deux pointages simultanés sur la même ligne et deux changements simultanés du nom du chœur.
- Chaque scénario vérifie qu’une seule écriture est acceptée et que la version conservée côté serveur correspond à l’opération gagnante.
- Les tests Vitest ne sont pas exécutés à cette étape, conformément au plan convenu : installation de Vitest après l’achèvement des travaux de synchronisation et du deuxième volet.

## Version 4.5.0 - 2 décembre 2026 (MyChord)

Fin de Firebase, passage complet à Cloudflare, trois livrables (2 décembre, 16 h)
- Firebase est retiré : dépendances, fichiers `src/firebase/`, service worker de messagerie, guides et script de reprise des données.
- L'application utilise l'API Cloudflare (`server/`). Couche `src/data/` : cache IndexedDB, file d'envoi qui survit à la fermeture de l'app, synchronisation par lots de 200, reprise complète en cas d'erreur.
- Fichiers dans R2 : partitions (10 Mo), pistes audio (15 Mo), logo du chœur et photos (1 Mo). Lecture par plages pour l'audio.
- Nom et logo du chœur enregistrés sur le serveur (droit `settings.edit`, responsable et bureau).
- Inscription : choix de la section à la place du code d'invitation. Écran d'attente avec « Vérifier ma validation ». Google et « mot de passe oublié » indiquent qu'ils arrivent plus tard.
- PWA : service worker hors ligne (`public/sw.js`).
- Android : projet Capacitor 7 (`android/`), identifiant `bf.mychord.app`, micro et accès aux fichiers déclarés, icônes et écran de démarrage, bouton retour du téléphone géré, signature par variables d'environnement.
- Windows : projet Tauri 2 (`src-tauri/`), installateurs `.exe` et `.msi` en français.
- GitHub Actions : préparation de Cloudflare, déploiement de l'API et de la PWA à chaque push, construction de l'APK et de l'installateur Windows, Release sur tag `v*`.
- Nouvelle fiche `docs/AGENT_GITHUB_CLOUDFLARE.md`, `INSTALLATION.md` réécrit.
- Icônes PWA régénérées depuis le nouveau logo.
- Retiré : la carte « Zone sensible » (suppression de l'organisation), sans équivalent côté serveur.

## Version 4.4.0 - 2 décembre 2026 (MyChord)

Installation : voir `INSTALLATION.md`.

Bouton + personnalisable (2 décembre, 14 h 45)
- Chacun choisit l'action du bouton + du dock : Nouvelle séance, Ajouter un chant, Ajouter un membre (ces trois-là seulement pour ceux qui en ont le droit), Chercher un chant, Mes présences, Ma section, Informations, Clair ou sombre.
- Le choix se fait dans Paramètres > Préférences > Bouton +, ou par un appui long sur le bouton (petite fenêtre qui grandit depuis le bouton). L'icône du bouton change avec l'action.
- Par défaut : Nouvelle séance pour les administrateurs, Chercher un chant pour les autres membres. Le choix est gardé sur l'appareil.

Aperçu de la partition (2 décembre, 14 h 30)
- « Ouvrir » ne faisait rien dans l'aperçu (nouvel onglet bloqué). Toucher la partition d'un chant (ou « Voir la partition » dans le menu) ouvre maintenant une fenêtre arrondie posée sur le tiers central de l'écran.
- PDF dessiné page par page avec pdf.js (chargé seulement à l'ouverture), compteur « Page 1 sur 3 » au défilement ; une image s'affiche telle quelle.
- Boutons Télécharger et Fermer ; toucher en dehors ferme aussi.

Logo et nom (2 décembre, 13 h)
- Le logo de l'ancienne version (trois choristes liés, « Attendflow », rond blanc) est redessiné en vectoriel et remplace la note violette provisoire.
- « MyChord » s'écrit en Roboto gras serré, « My » dans la couleur du texte et « Chord » en doré, comme dans l'ancienne version. La police est embarquée dans l'app (fonctionne hors ligne).

Formulaire de chant (2 décembre, début d'après-midi)
- Les deux boutons d'une piste deviennent « Importer » et « Micro », plus petits ; un texte trop long se termine par des points de suspension.
- La barre de défilement violette des fenêtres disparaît.
- Chant ajouté, mis à jour ou supprimé, titre manquant, fichier refusé, échec du téléversement : une petite pastille animée remplace les alertes du navigateur.

Retouches du 2 décembre (après-midi)
- Répertoire : la partition peut être un PDF ou une image (photo d'une partition papier) ; la carte du chant affiche « Partition (image) » ou « Partition (PDF) ».
- Pistes audio (chant complet et chaque voix) : « Ajouter » propose « Importer un fichier » ou « Enregistrer au micro ». Pendant l'enregistrement, un point rouge et la durée s'affichent avec un bouton Arrêter ; ensuite, l'icône de la ligne permet de réécouter avant d'enregistrer le chant.
- Pointage : toucher Absent coche Justifié par défaut ; le motif reste facultatif, Non justifié se choisit à la main.
- Accueil : le nom du chœur remplace la date au-dessus de la salutation. À chaque retour sur l'accueil, la section de l'utilisateur (Bobo ou Ouaga) apparaît brièvement sous le logo du chœur et la photo de profil. Le nom du chœur n'est plus répété dans la barre du haut.
- Phrases d'introduction retirées en tête des pages (Membres, Répertoire, Historique, Statistiques, Alertes, Informations, Paramètres).
- Paramètres : rubrique Préférences musicales retirée (elle n'avait aucun réglage).
- Nom du chœur sur l'accueil plus petit ; roue dentée des Paramètres redessinée (centrée, dents régulières).

Corrections du 2 décembre (midi)
- Nouvelle séance : les alertes du navigateur (bloquées dans certains cadres, d'où l'impression que « rien ne se passe ») sont remplacées par une animation dans l'app. Coche verte qui s'affiche avec un halo à l'enregistrement ; croix rouge qui secoue en cas de refus, avec la liste des champs manquants, et ces champs ou ces membres non pointés passent en rouge.
- Le pointage porte sur les membres de la section de celui qui crée la séance.
- Sections Bobo-Dioulasso et Ouagadougou : choix en haut de la page Membres (ma section par défaut, l'autre, ou toutes). Le bouton d'ajout d'un membre est dans la page Membres, plus dans la barre du haut.
- Les inscrits en attente de validation comptent parmi les membres (étiquette « En attente »), sans être pointés.
- Barre du haut : logo et nom MyChord à gauche avec le nom du chœur dessous ; à droite le logo du chœur (ajouté dans Paramètres, Le chœur et les accès) puis le profil. Le logo MyChord est provisoire en attendant le logo officiel.
- Paramètres : plus de code d'invitation ni de rubrique Stockage et synchronisation ; À propos réduit au nom et à la version ; notifications réduites à un interrupteur avec un message clair si l'appareil ne les permet pas. Demandes d'adhésion et administrateurs refaits au nouveau style.
- Fenêtres Ajouter un membre, Profil membre et Détail de séance refaites : plus d'emoji ni de grosse croix, champs en grille, boutons tous sur une ligne, aucun défilement horizontal.

Langue, profil, sélecteurs
- Répertoire : la fenêtre Ajouter / Modifier un chant reprend le style de l'app. Une ligne par fichier (icône, nom, état « Déjà ajouté », « Aucun fichier » ou nom du fichier choisi, bouton Choisir ou Remplacer), plus d'emojis ni de sélecteur de fichier du navigateur. Les voix s'ajoutent dans la fenêtre même, sans boîte de dialogue, et se retirent d'un ✕. Boutons Annuler et Enregistrer toujours visibles en bas. La fenêtre passe au-dessus de la barre de navigation.
- Anglais disponible à côté du français (Apparence, Préférences, Langue), gardé sur l'appareil. Le code reste en français ; src/i18n.js traduit les textes affichés, les libellés d'accessibilité et les alertes, et les dates suivent la langue. Un nouveau texte doit être ajouté au dictionnaire EN.
- Fond d'écran : seule une photo du téléphone peut être ajoutée, l'adresse web est retirée.
- La photo de profil remplace les initiales dans l'avatar en haut à droite.
- Sélecteurs de date et d'heure : à la fermeture, la carte rétrécit vers le point du bord droit, le voile s'efface sans masquer la carte.

Coque et navigation
- Barre du haut réduite à l'avatar (pastille de présence verte), à l'étiquette Démo et, sur Membres, au bouton d'ajout. Plus de titre de page : le nom s'affiche 1,3 s au-dessus du bouton touché.
- Barre flottante d'icônes : Accueil, Répertoire, Membres, puis le bouton des modules (Historique, Statistiques, Alertes, Informations, Paramètres). Rond + séparé pour une nouvelle séance.
- Mesures reprises de la capture de référence : marges de 25 px, pilule et rond de 56 px, 10 px d'écart, boutons répartis sur toute la largeur.
- Effet « goutte » : liseré clair en haut et en bas qui s'efface sur les côtés, léger relief intérieur.
- Bouton actif : pastille pleine et lueur de la couleur du module.
- Menu des modules : la barre s'agrandit vers le haut, grille de trois colonnes, contour blanc sur le module ouvert.
- PC et tablette (au moins 768 × 560) : même barre, verticale, contre le bord gauche ; le menu se détache à droite dans sa propre bulle.

Accueil (maquette validée)
- Date et salutation, puis trois cartes larges (taux de présence, ponctualité, sessions participées) et deux cartes hautes grises (membres, sessions), puis Nouvelle session et Voir répertoire.
- Anneaux épais, fond légèrement teinté, aucune bordure ni flou.
- Téléphone en portrait : tout tient sur un écran, sans défilement (vérifié de 560 à 932 px de haut).
- Téléphone en paysage : cartes à gauche, actions empilées à droite, la page défile (corrige le chevauchement des cartes).
- Tablette : groupe élargi et centré, boutons côte à côte.
- PC (au moins 1024 px) : les cinq cartes à gauche, les deux actions en deux grandes cartes empilées à droite.
- L'invite d'installation ne recouvre plus l'accueil.

Autres pages
- Style sobre et uniforme : surfaces grises sans bordure, badges neutres, peu de couleur.
- Bouton d'ajout du Répertoire sobre ; teintes très discrètes sur les cartes de chants.
- Historique : cartes sur trois lignes (activité ; date, horaires et lieu ; quatre petites pastilles À l'heure, Retards, Justifiées, Non justifiées).
- Statistiques : graphique « Taux de présence par séance » avec valeurs en % et nom de l'activité sous chaque barre.

Mode clair (refait d'après la vidéo de référence en clair)
- Fond blanc, surfaces gris très clair sans bordure, texte presque noir, texte secondaire gris moyen.
- Barre, rond + et menu blancs, ombre douce, liseré gris clair en haut et en bas ; bouton actif en halo pastel de la couleur du module, icône noire.
- Cartes d'accueil avec un lavis de couleur parti du bord gauche ; pastilles, anneaux et icônes en teintes plus soutenues pour rester lisibles.
- Icônes des réglages en carrés pleins colorés ; pointage avec fiches blanches et boutons pleins quand ils sont choisis.
- Tous les textes blancs hérités de l'ancien thème clair (titres de chants, membres, statistiques, réglages) corrigés.

Modales et pointage
- Toutes les modales (détail de séance, profil membre, ajout de membre, ajout de chant) prennent le style des pages dans les deux thèmes : fond plein sans flou ni contour, bouton de fermeture neutre, champs en pilule, boutons de fichier sobres, statuts en pastilles.
- Page de pointage : blocs de pupitre gris, fiches de membre, titres dans la couleur du texte (plus de cyan), boutons de statut à contour qui se remplissent quand on les choisit.

Fiche de pointage (maquette du 2 décembre)
- Chaque membre : icône, nom, puis deux boutons Présent et Absent.
- Présent ouvre juste en dessous un bloc À l'heure / En retard (À l'heure par défaut).
- Absent ouvre un bloc Justifié / Non justifié ; Justifié ajoute le champ « Motif de justification ». Tant qu'aucun des deux n'est choisi, la séance ne peut pas être validée.
- Plus de contours : fonds estompés, plus marqués à la sélection (bleu présent, rouge absent, vert à l'heure, orange en retard, violet justifié), dans les deux thèmes.

## Version 4.3.0 - 1er décembre 2026 (MyChord, refonte visuelle)

Pointage et apparence (2 décembre, nuit)
- Pointage : bouton retour en flèche en haut ; en bas, flèche retour à gauche et Enregistrer à droite sur une seule ligne ; l'invite d'installation ne cache plus ces boutons.
- Apparence : trois vignettes Clair, Sombre et Auto (suit le réglage du téléphone, y compris quand il change).
- Fond d'écran personnel, gardé sur l'appareil : Uni, deux images fournies (Nuit, Sable), une photo du téléphone (réduite avant d'être gardée) ou l'adresse d'une image du web. Un voile garde les textes lisibles.
- Langue : Français (d'autres langues plus tard).
- Thème ou fond d'écran, l'un ou l'autre : choisir un fond met l'interface en sombre ou en clair selon l'image analysée ; choisir Clair, Sombre ou Auto retire le fond (la vignette Uni disparaît, les thèmes la remplacent). L'image reste nette, sans flou, sous un voile léger ; cartes en verre dépoli, textes posés sur l'image avec un halo du ton de l'interface.
- Retour haptique toujours actif : brève vibration à chaque bouton touché, sur les téléphones qui le permettent.
- Les fonds d'écran du chœur réservés aux administrateurs ne sont plus proposés dans Apparence (le code reste pour le futur serveur).

Démo du lecteur audio (2 décembre)
- Pistes de démonstration (mélodie à 4 voix, 20 s) : Ave Maria a le chant complet et les 4 pupitres, O Magnum Mysterium deux pupitres, Total Praise le chant complet seul.
- En démo, « Ajouter un chant » accepte ses propres fichiers audio et PDF : ils restent dans le navigateur le temps de la visite.

Lecteur en îlot (2 décembre, 2 h)
- Chaque chant a sa couleur (bleu, rouge, violet, vert, orange, rose) ; la carte ouverte liste ses pistes (chant complet puis pupitres) à la place des lecteurs du navigateur.
- Toucher une piste ouvre le lecteur centré en haut, qui part de la piste et remonte. Il prend la couleur de la carte : pochette, titre, pupitre, progression, précédent / lecture / suivant.
- Deux réductions : pastille noire (pochette, égaliseur, temps, titre, pause) puis mini (égaliseur, temps, pause). Toucher la pastille la rouvre. Le son continue en changeant de page.

Documents dans la carte du chant (2 décembre, 2 h 15)
- La carte ouverte montre d'abord les Documents (partition PDF, à ouvrir) puis les Pistes audio. Fermée, elle résume : « 1 partition · 5 pistes ».
- Partition de démonstration sur Ave Maria, Hallelujah et O Magnum Mysterium.

Accueil et lecteur (2 décembre, 2 h 40)
- Boutons Nouvelle session et Voir répertoire, version sobre : une forme arrondie dans une autre (coins 20 px et 14 px), violet et orange ternes et très transparents, sans liseré, reflet ni halo ; boutons plus épais.
- Lecteur : toucher l'îlot le réduit puis l'agrandit en aller-retour (ouvert, réduit, mini, réduit, ouvert). Les flèches restent ; les commandes et la barre de progression ne déclenchent pas ce changement.
- Démo : morceau « Abobolais Mignon » (Badx55) ajouté au répertoire.

Animations (2 décembre, 5 h)
- Accueil : les anneaux se remplissent jusqu'à leur valeur et le pourcentage monte avec eux à chaque retour sur l'accueil ; cartes et boutons arrivent en cascade.
- Navigation : chaque page arrive en fondu en remontant légèrement ; l'icône choisie dans la barre rebondit.
- Menu des modules : la barre s'ouvre progressivement vers le haut, puis les tuiles apparaissent une à une.
- Listes du répertoire et pistes en cascade, fenêtres qui apparaissent en douceur, cartes qui s'enfoncent légèrement au toucher. Tout est coupé si le téléphone demande de réduire les animations.
- Boutons de l'accueil deux fois plus transparents.
- Anneaux plus grands et plus épais. Dans la couleur, de fins grains de lumière semés au hasard dérivent et scintillent chacun à son rythme, pendant le remplissage puis en permanence.
- Avec un fond d'écran : flou d'arrière-plan sous tous les éléments translucides (boutons de l'accueil, cartes, lignes, pastilles, champs, lecteur), comme sous les cartes de l'accueil.
- Carte « sessions participées » : le nombre défile rapidement de 0 jusqu'à sa valeur à chaque arrivée sur l'accueil.
- Nouvelle séance : date et heures se choisissent dans des panneaux au style de l'app à la place du calendrier et de l'horloge du téléphone. Date : calendrier du mois (lundi en premier, aujourd'hui cerclé, glissement entre les mois, bouton Aujourd'hui). Heures : deux roues (heures, minutes par 5) sous un grand affichage ; l'heure de fin peut être effacée.
- Ouverture des sélecteurs : un point violet apparaît au milieu du bord droit de l'écran, la carte s'ouvre sur place depuis ce point et reste près du bord droit, sur les 3/4 de la largeur ; à la fermeture, elle se referme vers ce point.
- Retour haptique : vibration un peu plus longue (15 ms), aussi sur les cartes ; sur iPhone (iOS 18), petit retour par l'interrupteur natif. Les navigateurs bloquent la vibration dans une page intégrée (l'aperçu Claude) : elle se sent dans l'app ouverte directement.
- Toucher un élément ne fait plus apparaître le rectangle de surlignage du navigateur mobile ; le contour de focus reste seulement au clavier.

Droits (backend)
- Qui crée une séance la pointe en entier, chef de pupitre compris ; seul le responsable valide les inscriptions ; tous les membres des deux sections sont visibles.

## Phase B, backend - 1er décembre 2026 (MyChord)

- Nouveau dossier `server/` : API Cloudflare Workers + D1 (comptes, validation, rôles, droits par pupitre, synchronisation hors ligne, journal).
- Script de reprise des données Firebase vers D1.
- 34 tests d'intégration dans le runtime Workers.

## Version 4.2.0 - 1er décembre 2026 (MyChord)

- Build réparé (URL CSS non résolue) et `package-lock.json` resynchronisé.
- Nouvelles vues conformes à la spec : Membres, Historique, Statistiques, Alertes, Informations, Paramètres; Répertoire et détail de séance remaniés.
- Corrections : doublon de membre en ligne, échappement de l'export PDF, statistiques par pupitre, tri de l'historique, membres supprimés dans les fiches de séance, modales sous la navigation, contraste du thème clair.
- Animation de validation locale (plus de dépendance réseau), dépendance Lottie retirée.
- Premiers tests unitaires (`src/views/utils.test.js`).

---

## 🎉 Version 4.1.0 - Février 2025

### ✅ **MODIFICATION 1 : Boutons Ponctualité**
- ✅ Ajout des boutons **"🕐 À l'heure"** et **"⚡ En retard"**
- ✅ Apparaissent **sous** le bouton "✓ Présent" (détachés avec espace)
- ✅ Restent **côte à côte** horizontalement
- ✅ Design cohérent avec le reste de l'interface
- ✅ Données de ponctualité sauvegardées dans les sessions

**Fichiers modifiés :**
- `src/App.js` : Ajout état `punctuality` + modification JSX
- `src/App.css` : Ajout styles `.punctuality-buttons`

---

### ✅ **MODIFICATION 2 : Mode Offline 100% Fonctionnel**
- ✅ Les membres ajoutés offline sont **immédiatement visibles**
- ✅ Les sessions créées offline sont **immédiatement visibles**
- ✅ Données stockées dans `localStorage` en mode offline
- ✅ **Synchronisation automatique** au retour en ligne
- ✅ Fusion intelligente données offline + Firebase
- ✅ Nettoyage automatique après synchronisation réussie

**Comportement :**
- **Offline** : Données visibles + ajoutées avec ID temporaire (`offline_xxxxx`)
- **Retour online** : Sync auto + remplacement par données Firebase
- **L'utilisateur ne voit aucune différence** entre online/offline

**Fichiers modifiés :**
- `src/App.js` : Modification `handleAddMember`, `handleSaveSession`, `handleSync`
- `src/App.js` : Modification effet `subscribeToOrganization` pour fusion données

---

### ✅ **MODIFICATION 3 : Une Seule Organisation**
- ✅ **Fini le multi-organisations** : Une seule organisation partagée
- ✅ **Premier utilisateur** crée l'organisation
- ✅ **Autres utilisateurs** rejoignent avec le code d'invitation
- ✅ **Pas de sélection** d'organisation
- ✅ **Workflow simplifié** : Auth → Config Org → App

**Structure Firebase :**
```
Avant (V4.0) :
/organizations/
  ├─ org_abc123/
  ├─ org_xyz789/
  └─ org_def456/

Après (V4.1) :
/organization/  ← Une seule !
  ├─ info/
  ├─ admins/
  ├─ members/
  └─ sessions/
```

**Fichiers modifiés :**
- `src/firebase/database.js` : Réécriture complète pour org unique
- `src/components/SingleOrgManager.js` : **NOUVEAU** composant simplifié
- `src/App.js` : Suppression `currentOrgId`, ajout `hasOrganization`
- `src/firebase/notifications.js` : Adaptation pour org unique
- `src/components/AdminManager.js` : Suppression paramètre `orgId`

**Supprimé :**
- `src/components/OrgManager.js` (remplacé par SingleOrgManager)
- Fonction `getUserOrganizations` (plus nécessaire)
- Fonction `handleSwitchOrg` (plus possible de changer d'org)

---

## 🔄 Différences V4.0 → V4.1

| Fonctionnalité | V4.0 | V4.1 |
|----------------|------|------|
| **Ponctualité** | ❌ Non | ✅ À l'heure / En retard |
| **Offline visible** | ⚠️ Queue uniquement | ✅ Données immédiatement visibles |
| **Multi-org** | ✅ Oui (illimité) | ❌ Une seule organisation |
| **Sélection org** | ✅ Écran de choix | ✅ Automatique |
| **Workflow** | Auth → Choisir/Créer Org → App | Auth → Config Org → App |
| **Complexité code** | 🟨 Moyenne | 🟩 Simplifiée |

---

## 📦 Fichiers Nouveaux / Modifiés

### **Nouveaux fichiers :**
- `src/components/SingleOrgManager.js` (200 lignes)
- `GUIDE_FIREBASE_RAPIDE.md` (guide 15 min)
- `CHANGELOG.md` (ce fichier)

### **Fichiers modifiés :**
- `src/App.js` (1420 lignes → 1385 lignes, simplifié)
- `src/App.css` (+60 lignes pour ponctualité)
- `src/firebase/database.js` (385 lignes, réécriture complète)
- `src/firebase/notifications.js` (adaptation org unique)
- `src/components/AdminManager.js` (simplification)

### **Fichiers supprimés :**
- `src/components/OrgManager.js` (remplacé)

---

## 🔒 Règles Firebase (Mises à jour)

```json
{
  "rules": {
    "organization": {
      ".read": "auth != null",
      ".write": "auth != null"
    },
    "users": {
      "$userId": {
        ".read": "auth != null && auth.uid == $userId",
        ".write": "auth != null && auth.uid == $userId"
      }
    },
    "usernames": {
      ".read": true,
      ".write": "auth != null"
    }
  }
}
```

---

## ⚠️ Migration V4.0 → V4.1

### **Si vous utilisez déjà V4.0 :**

1. **Sauvegardez vos données** Firebase (export JSON)
2. **Supprimez** `/organizations` dans Firebase
3. **Créez** `/organization` (singulier)
4. **Migrez** les données de votre organisation principale
5. **Mettez à jour** les règles de sécurité
6. **Déployez** V4.1

### **Si première installation :**
- Suivez simplement `GUIDE_FIREBASE_RAPIDE.md` !

---

## 🎯 Améliorations Futures (Idées)

- [ ] Statistiques de ponctualité (taux retards par membre)
- [ ] Graphique ponctualité dans l'historique
- [ ] Export Excel/PDF avec info ponctualité
- [ ] Notification "Membre en retard" optionnelle
- [ ] Mode multi-organisations avec switch (si besoin)

---

**Version** : 4.1.0  
**Date** : 22 février 2025  
**Développeur** : Claude + Karl

- Stabilisation post-checkpoint 09 : mises à jour fonctionnelles React pour l'ajout de sessions hors-ligne et les commentaires de pointage.

### Stabilisation n°11
- Modification de membre : mise à jour immédiate de la liste et du cache local offline.
- Suppression de membre : retrait immédiat et nettoyage du cache local offline.
- Validation runtime/build non effectuée dans cette étape.

## Stabilisation groupée — 1er décembre 2026
- Cache offline membres synchronisé avec les modifications/suppressions.
- Nettoyage offline après sync partielle préservant les données liées aux opérations toujours en attente.
- Ajout membre utilise une mise à jour fonctionnelle de state.
- Retrait d'une confirmation redondante sur la suppression d'un fond.

## Synchronisation V10 — reprise côté client et audit idempotent

- La déconnexion ne détruit plus une file locale contenant des opérations non confirmées : l'utilisateur reste connecté et reçoit un message lui demandant de réessayer après synchronisation.
- Lors de la reprise d'un pointage ou d'un paramètre du chœur déjà écrit avec le même `opId`, le serveur répare également un éventuel événement d'audit manquant. L'insertion reste idempotente.
- L'unicité des événements d'audit est désormais limitée au couple `(user_id, op_id)`, conformément à la portée par utilisateur des identifiants d'opération.
- Ajout d'une migration SQL et d'un test couvrant cette portée.
- Les tests Vitest restent à exécuter lors de la phase de validation convenue.

## 4.5.0 — Cycle de vie des fichiers R2 (préparation V18)
- Enregistrement des nouveaux objets R2 dans `file_objects` à l'état `pending`.
- Activation d'une ressource lorsqu'une référence D1 valide est vérifiée.
- Marquage différé des anciennes clés comme candidates à la suppression lors du remplacement d'un chant, de ses pistes ou du logo.
- Collecte quotidienne limitée aux objets explicitement retirés depuis au moins 30 jours, avec nouvelle vérification de toutes les références D1 avant suppression R2.
- Les uploads jamais rattachés restent en attente : aucun nettoyage automatique ne risque de supprimer une opération conservée longtemps hors ligne.

## Volet 2 — Sécurité et fiabilité métier (V41)
- Amorçage du premier responsable atomique pour empêcher deux inscriptions concurrentes d'obtenir le rôle responsable.
- Limitation D1 des tentatives d'inscription et de connexion, avec adresses source hachées et réponse HTTP 429 / Retry-After.
- Protection du dernier responsable par déclencheurs SQL et unicité de la liaison compte/fiche membre.
- Portée de lecture et de pointage du chef limitée à sa section ; impossibilité de pointer un membre inactif ou d'une autre section ; retrait du droit de gestion des séances pour ce rôle.
- Vérification serveur de l'accès aux fichiers partagés ; un dépôt `pending` reste privé à son téléverseur jusqu'à son rattachement métier.
- Téléversement R2 limité en flux, autorisations photo resserrées, nettoyage des sessions et compteurs expirés.
- Suppression des coordonnées, notes et photo lorsqu'une fiche membre est supprimée, tout en conservant le minimum nécessaire à l'historique.
- Persistance locale : échec IndexedDB/localStorage désormais signalé au lieu d'être silencieusement ignoré.
- Documentation sécurité, confidentialité et procédure de reprise ajoutée (`docs/SECURITE_FIABILITE.md`).
- 6 nouvelles migrations SQL (0012 à 0016) et scénarios de test ajoutés. Les tests Vitest restent reportés comme convenu.

## V42 — Volet 3, première consolidation technique
- Informations : création, modification et suppression de publications depuis l'application, catégories, recherche, pièces jointes PDF/images envoyées dans R2 (10 Mo maximum), et accès réservé aux rôles ayant `information.publish`.
- Alertes : lecture par compte synchronisée entre appareils, avec fusion des lectures locales hors ligne ; alertes de suivi d'assiduité limitées aux utilisateurs autorisés à lire les présences (périmètre filtré côté serveur).
- Super Administrateur : rôle propriétaire distinct, permissions globales, revendication unique protégée par secret serveur, table singleton et déclencheurs D1 empêchant retrait du rôle/désactivation/suppression via les routes ordinaires.
- Web Push PWA : abonnements par compte/appareil, stockage D1, chiffrement Web Push aes128gcm + VAPID, affichage par service worker et notifications génériques pour les publications et les changements de séances. Configuration des clés VAPID documentée ; non activable tant que les secrets ne sont pas configurés sur Cloudflare.
- Migrations 0017 (superadministrateur/lectures d'alertes) et 0018 (abonnements Web Push).
- Tests Vitest non exécutés conformément à la feuille de route ; validation globale prévue à la clôture du volet 3.
