# MyChord — Architecture et dossier de reprise backend

## Objectif et périmètre
Application de gestion d’un seul chœur, réparti entre sections Bobo et Ouaga. Pas de multi-organisation. Les membres, pupitres, rôles, activités, séances, présences, répertoire, informations et alertes sont les domaines fonctionnels.

## Architecture cible (direction approuvée, pas encore déployée)
- Frontend : React/PWA sur Cloudflare Pages (CRA provisoirement conservé).
- API : Cloudflare Workers.
- Base SQL : Cloudflare D1.
- Fichiers : Cloudflare R2 (partitions PDF, audio, images).
- Notifications : Web Push/VAPID; vérifier les contraintes PWA et plateformes.
- Clients envisagés : PWA, Android via Capacitor, Windows via Tauri, à évaluer et tester.
- Authentification : email et mot de passe sur l'API Workers ; Google OAuth plus tard.
- Offline-first : IndexedDB local, queue/outbox, synchronisation différentielle, reprise après perte réseau.

## Domaines de données proposés (schéma à concevoir et valider)
1. `users` / `profiles`: identifiant, nom, email, avatar, état d’accès.
2. `members`: identifiant stable, informations de membre, pupitre, section, statut actif, date d’arrivée, champs privés et consentements/visibilité.
3. `roles` / `permissions`: responsable, administrateur, chef de pupitre, maître de chœur, permissions section/pupitre; contrôle strict côté API.
4. `sessions`: activité, date, heures, lieu, créateur, état et version.
5. `attendance_records`: session, membre, statut (présent/absent), punctualité (à l’heure/en retard), justification, commentaire, auteur, date et version. Absence: justifiée par défaut; présence: à l’heure par défaut; enregistrement explicite requis pour chaque membre éligible.
6. `songs` / `song_assets`: métadonnées, partitions PDF, audio complet et pistes par pupitre, clés R2.
7. `announcements` / `information_items`: annonces, organisation, documents et vie du chœur.
8. `notifications` / `push_subscriptions`: préférences, état de lecture, subscription et métadonnées.
9. `audit_events`: journal restreint des changements sensibles.
10. `sync_state`/versions et tombstones: mécanisme à définir pour changements et suppressions répliqués.

## Synchronisation offline — exigences à spécifier/implémenter
- IDs UUID stables générés localement; opérations idempotentes et horodatées.
- Outbox IndexedDB, tentatives avec backoff, statut sync visible.
- API de pull différentiel par curseur/version; push par lots; validation serveur.
- Tombstones pour les suppressions et durée de conservation à définir.
- Stratégie de conflit documentée par domaine (les présences et changements de permissions nécessitent une résolution prudente; aucune règle universelle « dernier écrasement » sans décision).
- Reprise pour appareil nouveau, purge contrôlée, version de schéma local et migrations.

## Sécurité, fichiers et continuité
- Permissions et filtrage des données sensibles vérifiés côté Workers, jamais uniquement dans l’interface.
- Politique de données personnelles, champs visibles, section et pupitre à valider.
- R2 : uploads via autorisation et URL temporaires, taille/type contrôlés, metadata, suppression et restauration.
- Sauvegardes D1 et fichiers R2 séparées, export/restauration testés, procédure de reprise.
- Limites/quota/prix Cloudflare et compatibilité push doivent être vérifiés avant choix de production.

## Liste de tâches backend (à reprendre après la refonte UI/UX)
- [x] Définir modèle relationnel, migrations D1, index et contraintes (`server/migrations/`).
- [~] Identité : email et mot de passe (PBKDF2), jetons opaques, approbation faits ; OAuth Google et récupération de mot de passe à faire.
- [x] Matrice des rôles et permissions par section/pupitre et données personnelles (en base, valeurs par défaut à confirmer).
- [~] API Worker, validation, erreurs et audit faits ; limitation du débit à faire.
- [x] Opérations membres, séances, pointages, répertoire et infos côté serveur (`server/src/sync.js`).
- [x] Client branché sur l'API (`src/data/store.js`), fichiers R2.
- [ ] Adapter IndexedDB et outbox, migrer les données démo et tests offline.
- [~] Synchronisation pull/push, conflits et tombstones côté serveur faits et testés ; client et tests multi-appareils à faire.
- [ ] R2: upload/download sécurisé, pistes audio/PDF, quotas et restauration.
- [ ] Push: VAPID, opt-in, préférences, tests de livraison et limites.
- [ ] Export et backup/restauration indépendants.
- [x] Firebase retiré (4.5.0), sans reprise de données : le porteur du projet repart d'une base neuve.
- [ ] Tests automatisés, sécurité, accessibilité, performance, PWA/APK/Windows.

## Ordre de travail actuel
**Priorité 1: refonte UI/UX et validation visuelle page par page.** Backend et base de données sont documentés comme chantier futur; rien de cette cible ne doit être considéré comme implémenté.

## État au checkpoint 04
- UI: shell de navigation flottante appliqué partiellement; pages encore à refondre.
- Backend Cloudflare: cible documentée, non implémentée.
- Firebase : retiré.
- IndexedDB: fondation préparatoire, non intégrée à l’application.
- Build/tests: non exécutés pour ce checkpoint.

## État au 1er décembre 2026 (phase B, n°14)
Le backend `server/` est branché sur le client depuis la 4.5.0 (voir `STATUS.md`). Déploiement par GitHub Actions (`docs/AGENT_GITHUB_CLOUDFLARE.md`). Natifs : `android/` (Capacitor 7), `src-tauri/` (Tauri 2). Détails de l'API : `server/README.md`.

Choix arrêtés dans le code (révisables) :
- un compteur global `sync_seq` donne une version à chaque écriture ; le client tire tout ce qui dépasse son curseur ;
- présences : une ligne par (séance, membre), l'horodatage le plus récent de l'appareil l'emporte, chaque changement de statut est journalisé avec l'ancienne valeur ;
- autres fiches : contrôle de `baseVersion`, le conflit est renvoyé au client avec l'état serveur au lieu d'écraser ;
- suppressions logiques (`deleted_at`) pour que les appareils hors ligne les reçoivent.
