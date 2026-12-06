# Statut MyChord

Version 4.5.0, 2 décembre 2026, 16 h.

Firebase est retiré du code. L'application parle à l'API Cloudflare de `server/` (Workers, D1, R2) à travers `src/data/store.js` : cache IndexedDB, file d'envoi hors ligne, synchronisation différentielle. Sans `REACT_APP_API_URL`, elle tourne en mode démo.

Vérifié dans cet environnement : 33 tests serveur (`cd server && npm test`), 7 tests unitaires du client, ESLint sans avertissement, build. Parcours complet dans Chromium contre l'API locale (`wrangler dev`) : premier inscrit responsable, ajout d'un membre, séance avec pointage, chant avec partition PDF envoyée dans R2 et affichée, second inscrit en attente puis validé. Un membre ajouté hors ligne est bien envoyé au retour du réseau.

Pas vérifié : rien n'est déployé (pas d'accès à Cloudflare depuis l'environnement de travail). L'APK et l'application Windows n'ont pas pu être construites ici (pas de SDK Android ni de WebKitGTK) ; les workflows GitHub `3-android.yml` et `4-bureau.yml` s'en chargent. Aucun essai sur un vrai téléphone.

Mise en ligne : `docs/AGENT_GITHUB_CLOUDFLARE.md`. Installation : `INSTALLATION.md`. Détail des changements : `CHANGELOG.md` (4.5.0).


## Continuité des médias - V21 (3 décembre 2026)
- Les tickets média sont désormais renouvelés en conservant leur valeur, pour que les URL des éléments `<audio>` et des partitions restent stables pendant les synchronisations périodiques.
- Un ticket expiré peut être réactivé par le compte actif qui le détient, dans la limite de conservation de son empreinte (30 jours). Après cette période, un nouveau ticket et donc une nouvelle URL sont émis.
- Ajout de scénarios d'intégration pour le renouvellement/réactivation d'un ticket et les réponses partielles audio HTTP 206. Ces tests sont écrits mais non exécutés.
- Vérification syntaxique des quatre fichiers JavaScript modifiés et exécution des dix migrations SQL sous SQLite réussies. Vitest n'a pas été installé ni lancé, conformément au calendrier convenu.

## V41 — Volet 2 sécurité et fiabilité métier (3 décembre 2026)

- Code serveur : amorçage du premier responsable atomique, rate limiting D1 pour inscription/connexion, validation des références pupitre/section, protection SQL du dernier responsable, unicité des liaisons compte/membre.
- Autorisations : chefs limités à leur section pour lecture/pointage ; membres inactifs ou hors section refusés ; un chef ne reçoit pas le droit de créer/supprimer les séances.
- Médias : les dépôts `pending` sont privés au téléverseur ; les fichiers partagés nécessitent une référence métier active ; téléchargement direct et tickets appliquent la même politique ; téléversements limités pendant le flux.
- Données : suppression des données personnelles secondaires lors de la suppression d'une fiche membre ; sessions expirées purgées.
- Client : échec total de persistance locale désormais visible, sans poursuivre silencieusement la synchronisation.
- Migrations 0012 à 0016 ajoutées. Syntaxe des fichiers JavaScript modifiés vérifiée ; 16 migrations appliquées avec succès sous SQLite et contrôles ciblés des invariants SQL effectués.
- Non exécuté : Vitest, build frontend et essais sur appareils réels (reportés selon la feuille de route). Aucune modification UI/UX.
- Production : D1 Time Travel dépend du plan Cloudflare ; copie indépendante R2 et exercice de restauration restent à configurer avec les accès du propriétaire.

Prochaine étape : volet 3 — modules fonctionnels (Informations/publications, Alertes/notifications et documents).

## V42 — volet 3 (3 décembre 2026)

Travail intégré dans la branche de consolidation :
- Publications Informations : CRUD depuis l'application, catégories, recherche, pièces jointes PDF/images R2 (10 Mo), autorisation serveur `information.publish`.
- Documents : partage de pièces jointes depuis la catégorie Documents ; accès de lecture des ressources publiées maintenu pour les membres.
- Alertes : lectures synchronisées par compte et par appareil ; lectures hors ligne fusionnées à la reconnexion ; suivi d'assiduité uniquement pour les utilisateurs disposant du droit de lecture des présences, avec les données filtrées par section côté API.
- Web Push PWA : abonnement par compte, stockage D1, encryption aes128gcm, VAPID ES256, service worker et notifications sur publication/changement de séance ; rappel quotidien générique d'anniversaire. Configuration VAPID requise côté Cloudflare. Pas de push natif Capacitor/Tauri.
- Super Administrateur : revendication unique via secret de bootstrap, compte propriétaire protégé côté D1 et API, accès global aux modules actuels/futurs.
- Migrations ajoutées : 0017 (propriété, alertes lues) et 0018 (abonnements push et événements quotidiens).

Prévalidation faite : syntaxe JS/JSX vérifiée ; 18 migrations exécutées avec succès sous SQLite ; déclencheurs de protection Super Administrateur vérifiés ; génération/chiffrement d'un payload Web Push et signature VAPID vérifiés localement. Les tests Vitest n'ont pas été lancés (reportés comme convenu). Le build frontend n'a pas pu être exécuté : l'installation des dépendances `npm ci` a expiré après 5 minutes dans cet environnement, sans créer de `node_modules`. Les essais réels PWA restent à effectuer après configuration VAPID sur Cloudflare.
