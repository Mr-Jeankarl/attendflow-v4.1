# Roadmap restante — MyChord

Cette feuille de route accompagne le projet et sert de suivi global. Les conceptions UI/UX explicitement validées sont considérées verrouillées, sauf réouverture demandée ou nécessité technique démontrée.


## Point au 2 décembre 2026, 16 h (n°39)

Fait : Firebase retiré du code et de la configuration ; client branché sur l'API Cloudflare (IndexedDB, outbox, synchro différentielle, fichiers R2, réglages du chœur) ; projets Android (Capacitor) et Windows (Tauri) ; workflows GitHub de déploiement et de construction ; fiche pour l'agent GitHub.

Reste à faire, dans l'ordre :
- [ ] Mise en ligne par l'agent GitHub (`docs/AGENT_GITHUB_CLOUDFLARE.md`), puis inscription du responsable en premier.
- [ ] Essais sur de vrais téléphones Android (APK et PWA), en particulier : micro, envoi de pistes et partitions, téléchargement d'un fichier R2 depuis l'APK, hors ligne prolongé.
- [ ] Essai de l'installateur Windows.
- [ ] Notifications sans Firebase (Web Push/VAPID pour la PWA, à étudier pour l'APK).
- [ ] Connexion Google et réinitialisation du mot de passe par email (service d'envoi d'emails à choisir).
- [ ] Limitation du débit sur la connexion, sauvegarde régulière de D1 et R2.
- [ ] Plus tard : signature de l'installateur Windows, publication sur le Play Store (compte développeur Google payant).

## Phase A — Frontend/refonte et stabilisation (priorité immédiate)
- [ ] Finaliser les écrans/ajustements UI/UX restant, en préservant les conceptions validées.
- [x] Harmoniser les interactions, états, navigation, responsive, formulaires, validations et affichage d'erreurs.
- [x] Corriger les défauts confirmés par revue de code ou tests.
- [x] Installer les dépendances et réaliser le build ainsi que les tests automatisés disponibles.
- [~] Tester les parcours réels sur navigateur et sur tailles mobile; documenter les problèmes et les corriger. (Fait en mode démo; reste à refaire avec Firebase réel et sur un vrai téléphone.)
- [~] Vérifier exports, historiques, profils, sessions, pointage et données hors ligne. (Tout vérifié en démo sauf le hors-ligne, qui demande Firebase.)
- [x] Confirmer les limites et les éléments encore provisoires (notamment Alertes/Informations) sans les présenter comme achevés.

## Phase B — Backend et données
- [~] Définir le schéma, les API, les migrations et la stratégie de sauvegarde/restauration. (Schéma, API et migrations faits dans `server/` ; sauvegarde/restauration à écrire.)
- [x] Comparer et choisir la base de données : Cloudflare D1, choisi par le porteur du projet.
- [x] Implémenter auth, rôles, permissions côté serveur et processus d'approbation. (Reste : OAuth Google, mot de passe oublié, limitation du débit.)
- [~] Migrer progressivement les fonctions et données, sans retirer l'ancien système avant vérification. (Script de reprise Firebase prêt et testé ; client pas encore branché ; Firebase conservé.)
- [ ] Déployer sur Cloudflare (attend le compte et le jeton dans l'environnement).

## Phase C — Offline et synchronisation
- [ ] Persistance IndexedDB structurée et stratégie outbox.
- [ ] Synchronisation fiable, retries, conflits, identifiants temporaires et reprise après interruption.
- [ ] Indicateurs d'état et de synchronisation, scénarios réseau dégradé.
- [ ] Sauvegardes indépendantes des fichiers et données; test de restauration.

## Phase D — Modules et fonctions avancées
- [x] Finaliser publications/Informations et leur stockage/édition (CRUD + pièces jointes R2, V42).
- [~] Finaliser alertes et notifications (lectures multi-appareils + Web Push/VAPID codé ; configuration des clés et essais réels encore requis).
- [x] Finaliser fichiers et documents partagés (catégorie Documents + pièces jointes PDF/images, V42).
- [~] Tests permissions, confidentialité et parcours métier (tests ajoutés ; campagne Vitest reportée après le volet 3).
- [x] Prévoir le Super Administrateur propriétaire et sa procédure de revendication sécurisée (V42).

## Phase E — Mise en production et plateformes
- [ ] Déploiement et configuration production, domaine éventuel, suivi et sauvegardes.
- [ ] PWA installable et vérification multi-appareil.
- [ ] Évaluation/production APK Android (Capacitor) et application Windows (Tauri), puis tests et instructions de distribution.

## Statut de référence au 1er décembre 2026 (n°13)
- Refonte et consolidation frontend : écrans Membres, Historique, Statistiques, Alertes, Informations, Paramètres, Répertoire et détail de séance alignés sur la spec. Reste : refonte visuelle de l'écran de pointage, mini-lecteur du Répertoire, tests sur appareil réel.
- Build, lint et tests unitaires : passent. L'échec précédent de `npm ci` venait d'un `package-lock.json` désynchronisé, pas d'un délai réseau.
- Backend, migration complète, synchronisation multi-appareil, production et applications natives : étapes ultérieures.

## Reste à faire au 1er décembre 2026, 22 h (n°25)

Interface (phase A)
- [ ] Couleurs de l'accueil : le porteur du projet doit y revenir et fournir des visuels.
- [ ] Refonte visuelle de l'écran de pointage, à aligner sur le nouveau style sobre.
- [ ] Mini-lecteur flottant du Répertoire.
- [ ] Adapter les autres pages au PC au-delà de la barre latérale (largeurs, colonnes), si le porteur le souhaite.
- [ ] Essais sur un vrai téléphone et une vraie tablette, puis avec Firebase réel.

Backend et données (phase B)
- [ ] Brancher l'application sur l'API (IndexedDB + file d'envoi), Firebase conservé jusqu'à la parité.
- [ ] Fichiers R2, limitation du débit sur la connexion, connexion Google, mot de passe oublié par email.
- [ ] Sauvegarde et restauration de D1.
- [ ] Déploiement Cloudflare : attend le compte, `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` dans l'environnement.

Reporté par le porteur du projet : connexion par numéro de téléphone, compte Cloudflare, projet Google, service d'envoi d'emails.

Phases C, D et E : inchangées (voir plus haut).

## Point au 2 décembre 2026, 6 h 30 (n°37)

Fait depuis le n°25
- [x] Écran de pointage refait au style sobre (Présent / Absent, puis À l'heure / En retard ou Justifié / Non justifié avec motif).
- [x] Lecteur audio du Répertoire : îlot flottant en haut de l'écran, trois tailles, couleur du chant, documents PDF dans la carte.
- [x] Accueil : anneaux animés avec grains, compteurs, boutons sobres ; couleurs validées par le porteur du projet.
- [x] Apparence : thèmes Clair / Sombre / Auto, fonds d'écran (deux fournis ou photo du téléphone), flou sous les éléments translucides.
- [x] Sélecteurs de date et d'heure propres à l'app, animés à l'ouverture et à la fermeture.
- [x] Animations légères partout, retour haptique (téléphone uniquement, pas dans l'aperçu intégré).
- [x] Langue anglaise à côté du français (`src/i18n.js`).
- [x] Photo de profil dans l'avatar ; fenêtre d'ajout / modification de chant au nouveau style.

Reste à faire, interface (phase A)
- [ ] Essais sur un vrai téléphone et une vraie tablette (haptique, installation PWA, lecteur audio écran verrouillé), puis avec Firebase réel.
- [ ] Ajouter au dictionnaire anglais chaque nouveau texte ; relire les traductions avec un anglophone.
- [ ] Adapter les autres pages au PC au-delà de la barre latérale, si le porteur le souhaite.
- [ ] Réglages du lecteur (piste par défaut, lecture continue).

Reste à faire, backend et modules (phases B à E) : inchangé, voir la section n°25 et les phases plus haut (branchement de l'API Cloudflare, IndexedDB et file d'envoi, fichiers R2, connexion Google, mot de passe oublié, sauvegarde D1, déploiement, publications et notifications push, applications Android et Windows).

## Point au 2 décembre 2026, 15 h (n°38)

Fait depuis le n°37
- [x] Enregistrement d'une séance : pastille animée de validation ou de refus, avec la liste des champs manquants (plus d'alertes du navigateur).
- [x] Membres : sections Bobo-Dioulasso / Ouagadougou, sa section par défaut ; ajout d'un membre depuis la page Membres ; inscrits en attente comptés comme membres mais jamais pointés ; fenêtres d'ajout et de fiche membre refaites.
- [x] Pointage : chacun pointe les membres actifs de sa section ; Absent coche Justifié par défaut (motif facultatif).
- [x] Paramètres simplifiés : plus de code d'invitation, plus d'informations techniques (stockage, synchronisation) ni de préférences musicales ; notifications en un seul interrupteur.
- [x] Barre du haut : logo et nom MyChord (repris de l'ancienne version, Roboto deux couleurs) à gauche, logo du chœur puis profil à droite ; nom du chœur sur l'accueil ; section rappelée brièvement à chaque retour.
- [x] Répertoire : partition en PDF ou en image ; pistes importées ou enregistrées au micro ; aperçu de la partition au centre de l'écran avec téléchargement ; petites pastilles de validation ; plus de barre de défilement violette.
- [x] Bouton + du dock personnalisable (paramètres ou appui long), avec des actions utiles aussi aux membres sans droits.

À configurer par le porteur du projet
- [ ] Créer le projet Firebase réel, coller sa configuration dans `.env`, publier les règles (voir `INSTALLATION.md` et `GUIDE_FIREBASE_RAPIDE.md`).
- [ ] Héberger l'application (Firebase Hosting conseillé) et l'installer sur les téléphones.
- [ ] Fournir le logo du chœur (Paramètres > Le chœur et les accès) et nommer les responsables.

Reste à faire, interface (phase A)
- [ ] Essais sur de vrais téléphones avec Firebase réel : micro (l'aperçu intégré à claude.ai le bloque), installation PWA, téléchargement des partitions, lecteur audio écran verrouillé.
- [ ] Relire les traductions anglaises.
- [ ] Rôle « chef de pupitre » distinct d'« administrateur » si on veut lui laisser créer des séances sans autres droits (aujourd'hui seul un administrateur crée une séance).

Reste à faire, backend et modules (phases B à E) : inchangé (voir n°25 et n°37).

## Point au 3 décembre 2026 — clôture du volet 2 (V41)

Volet 1 — Synchronisation : développement regroupé et livré en V40. Campagne Vitest toujours reportée.

Volet 2 — Sécurité et fiabilité métier : protections de code intégrées en V41 :
- [x] Amorçage atomique du premier responsable et limitation des tentatives d'authentification.
- [x] Invariant du dernier responsable protégé au niveau D1 ; liaison compte/membre unique.
- [x] Portée de pointage et lecture des présences par section pour les chefs ; refus des membres inactifs/hors section.
- [x] Accès aux médias limités aux fichiers partagés ou au dépôt personnel en attente ; contrôle de téléchargement côté serveur.
- [x] Téléversements bornés en flux, nettoyage des sessions expirées et persistance locale explicite en cas d'échec.
- [x] Minimisation des données personnelles lors de la suppression d'une fiche membre.
- [x] Documentation de sécurité et de reprise.
- [~] Sauvegarde R2 indépendante et exercice réel de restauration : configuration à effectuer sur le compte Cloudflare de production. D1 Time Travel est fourni par Cloudflare selon la rétention du plan.
- [~] Validation Vitest : volontairement après le volet 3.

Volet 3 — Modules fonctionnels : prochaine étape, finaliser Informations/publications, Alertes/notifications et documents/fichiers. Préserver l'UI/UX validée. Installer Vitest seulement après la clôture de ce volet.

## Point au 3 décembre 2026 — volet 3 en consolidation (V42)

Développements intégrés dans la branche de travail V42 :
- [x] Informations/publications : création, édition, suppression, recherche, catégories et pièces jointes PDF/images via R2 ; contrôle serveur par `information.publish`.
- [x] Documents : catégorie documentaire exploitable depuis Informations, avec dépôt, partage et lecture des pièces jointes ; les membres peuvent lire les ressources publiées.
- [x] Alertes : état lu/non lu par compte synchronisé entre appareils, y compris fusion des lectures locales hors ligne ; alertes de suivi d'assiduité limitées aux utilisateurs autorisés et au périmètre transmis par le serveur.
- [x] Notifications Web Push pour la PWA : abonnement par compte/appareil, stockage D1, chiffrement aes128gcm, signature VAPID, affichage service worker, clic de navigation ; événements lors des publications et changements de séances, plus rappel quotidien d'anniversaire générique.
- [x] Super Administrateur propriétaire : rôle dédié, permissions globales, revendication unique après inscription du premier responsable, secret serveur, limitation des essais et protection D1 contre rétrogradation/désactivation/suppression.
- [x] Tests d'intégration ajoutés pour publications Bureau + pièce jointe, lectures d'alertes, abonnements Push, chiffrement, signature VAPID et revendication/protection du propriétaire.

Configuration et validation encore nécessaires avant production :
- [ ] Configurer les trois secrets/valeurs VAPID sur Cloudflare (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK`, `VAPID_SUBJECT`) et appliquer les migrations 0017–0018 sur D1 distant.
- [ ] Configurer `SUPER_ADMIN_BOOTSTRAP_SECRET` sur Cloudflare, inscrire le premier responsable, revendiquer le statut depuis Paramètres > Mon profil, puis supprimer le secret de bootstrap.
- [ ] Tester Web Push sur de vrais navigateurs/téléphones ; les notifications natives Capacitor/Tauri restent une intégration distincte.
- [ ] Installer Vitest et lancer la campagne d'intégration après clôture du volet 3, comme convenu.

La conception UI/UX existante est préservée. Les tests Vitest ne sont pas lancés dans cette phase.
