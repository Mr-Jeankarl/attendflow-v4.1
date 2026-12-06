# MyChord API (Cloudflare Workers + D1)

Le serveur de MyChord : comptes, membres, séances, pointage, répertoire, informations, fichiers (R2) et réglages du chœur. L'application React l'utilise à travers `src/data/store.js`. Firebase n'existe plus dans le projet.

## Commandes

```sh
cd server
npm install --legacy-peer-deps   # npm 10 bute sur les dépendances pairs de vitest 4 sans cette option
npm test                          # tests dans le runtime Workers (Miniflare), base D1 locale jetable
npm run dev                       # API locale sur http://localhost:8787
npm run db:migrate:local          # applique migrations/ à la base locale de `wrangler dev`
```

## Mise en ligne

Elle passe par GitHub Actions : voir `docs/AGENT_GITHUB_CLOUDFLARE.md` à la racine. Le jeton se configure dans les secrets du dépôt (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`), jamais dans le dépôt. Droits nécessaires : Workers Scripts Edit, D1 Edit, R2 Edit, Pages Edit, Account Settings Read. Le tout premier inscrit devient responsable, actif d'office.

## API

Toutes les réponses sont en JSON. Les erreurs ont la forme `{ "error": "code", "message": "..." }`. Authentification par `Authorization: Bearer <jeton>` ; le jeton (60 jours) n'est stocké qu'en empreinte SHA-256.

| Méthode et chemin | Droit | Rôle |
|---|---|---|
| `POST /api/auth/register` | aucun | `{ email, displayName, password, pupitre?, section? }`, compte en attente sauf le tout premier |
| `POST /api/auth/login` | aucun | `{ email, password }` |
| `POST /api/auth/logout` | jeton | invalide le jeton et révoque les tickets de fichiers du compte |
| `GET /api/auth/me` | jeton, même en attente | profil, rôles, droits |
| `GET /api/sync?since=N` | compte actif | changements après la version N, suppressions comprises |
| `POST /api/sync` | compte actif | `{ ops: [{ opId, type, data, baseVersion? }] }`, 200 au plus |
| `GET /api/admin/users?status=pending` | `users.approve` | comptes |
| `POST /api/admin/users/:id/approve` | `users.approve` (+ `roles.edit` pour un rôle autre que membre) | `{ memberId?, roles? }` |
| `POST /api/admin/users/:id/reject` | `users.approve` | |
| `PUT /api/admin/users/:id` | `roles.edit` | `{ roles?, memberId?, status? }` |
| `GET /api/admin/audit` | `audit.read` | journal des changements sensibles |
| `POST /api/files?kind=score\|audio\|logo\|photo` | `repertoire.edit` (partition, audio), `settings.edit` (logo), `members.edit` (photo) | corps brut, `Content-Type` du fichier ; renvoie `{ key }`. Plafonds : 10, 15, 1 et 1 Mo |
| `POST /api/files/tickets` | compte actif, jeton Bearer en en-tête | émission de tickets de lecture par fichier, valables 10 minutes |
| `GET /api/files/<key>` | ticket temporaire lié à la clé (10 min) ou jeton Bearer en en-tête | lecture, plages (`Range`) acceptées ; aucun jeton de session dans l’URL |

Types d'opérations : `member.upsert`, `member.delete`, `session.upsert`, `session.delete`, `attendance.set`, `song.upsert`, `song.delete`, `information.upsert`, `information.delete`, `settings.set` (`choir_name` ou `choir_logo`, droit `settings.edit`). Le tirage renvoie aussi `settings`. Chaque opération reçoit un résultat `applied`, `conflict` (avec l'état serveur), `stale` (pointage plus ancien que celui enregistré) ou `error`. Un `opId` déjà traité pour le même utilisateur renvoie le résultat mémorisé avec `replay: true`, ce qui rend les renvois après coupure sans danger.

Un `upsert` remplace la fiche entière : le client envoie toujours l'objet complet.

## Droits

La matrice est en base (`role_permissions`), modifiable sans redéploiement. Les chefs ont une portée `:section` pour lire et pointer les présences ; les responsables, le bureau et le maître de chœur ont la portée globale. Les droits `:pupitre` restent disponibles pour les autres délégations.

Le chef de pupitre ne crée pas de séance ; il peut lire et pointer les présences uniquement dans sa section. Les responsables, le bureau et le maître de chœur conservent les droits globaux. Seul le responsable valide les inscriptions. Tout le monde voit les informations générales des membres des deux sections ; téléphone, email, adresse et notes restent filtrés selon `contacts.read`.

Garde-fous : on ne peut pas attribuer un rôle plus élevé que le sien, le dernier responsable actif ne peut ni perdre son rôle ni être désactivé, une fiche membre ne se relie qu'à un seul compte, et un membre simple ne pointe ni ne crée de séance.

Lecture : sans `contacts.read`, téléphone, email, adresse et notes des autres membres sont retirés ; avec `attendance.read:section`, un chef ne reçoit que les présences de sa section ; sans droit de lecture, seules ses propres présences sont renvoyées.

## Pas encore fait

Réinitialisation du mot de passe par email, connexion Google, notifications et sauvegardes D1/R2 programmées. Voir `docs/SECURITE_FIABILITE.md` pour les protections ajoutées et les opérations de production encore nécessaires.

## Modules V42 : Super Administrateur, alertes et Web Push

Les migrations `0017_superadmin_and_notifications.sql` et `0018_web_push.sql` doivent être appliquées avant le déploiement de cette version. Le rôle `superadmin` est réservé à la procédure `/api/admin/bootstrap-superadmin` et n'est pas attribuable dans les formulaires de rôles. Configurer `SUPER_ADMIN_BOOTSTRAP_SECRET` comme secret Cloudflare avant que le premier responsable ne revendique son compte.

Pour Web Push PWA, configurer `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK` et `VAPID_SUBJECT` comme secrets Cloudflare. La procédure de génération et les commandes sont dans `docs/SECURITE_FIABILITE.md`. Sans ces valeurs, l'option Notifications reste désactivée avec un message explicite ; aucune notification push n'est simulée.
