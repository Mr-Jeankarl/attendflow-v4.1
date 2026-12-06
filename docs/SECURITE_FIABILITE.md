# MyChord — Volet 2 : sécurité et fiabilité métier

Ce document décrit les protections ajoutées au backend Cloudflare et les opérations qui restent dépendantes de la mise en production.

## Protections dans le code

### Comptes et authentification
- Le premier compte est créé en attente puis promu responsable dans le même lot D1 uniquement s'il est toujours le seul compte. Deux inscriptions concurrentes ne peuvent donc pas obtenir toutes les deux le rôle responsable.
- Les routes d'inscription et de connexion sont limitées par adresse source : 20 inscriptions par heure et 30 connexions par fenêtre de 15 minutes. Seule l'empreinte SHA-256 de l'adresse source est conservée dans D1. Une réponse `429` inclut `Retry-After`.
- Les sessions restent des jetons opaques dont seule l'empreinte est stockée. Les sessions expirées et les compteurs de limitation sont purgés par la tâche planifiée.
- Le vérificateur PBKDF2 refuse les formats malformés et borne le nombre d'itérations accepté afin d'éviter un coût de calcul arbitraire.
- La liaison compte/fiche membre est protégée par un index unique D1, en plus du contrôle applicatif.

### Rôles et confidentialité
- Le dernier responsable actif ne peut pas perdre son rôle ni être désactivé. Des déclencheurs D1 protègent aussi cette règle contre les requêtes concurrentes ou un accès qui contournerait l'API.
- Les rôles sont mis à jour sans supprimer puis recréer inutilement un rôle conservé, afin de préserver l'invariant du dernier responsable.
- Les chefs disposent d'une portée de pointage et de lecture des présences limitée à leur section. Les responsables, le bureau et le maître de chœur conservent la portée globale prévue par la matrice.
- L'API vérifie la cohérence entre la section d'une séance et celle du membre pointé.
- Les champs privés des fiches membres restent filtrés côté serveur. Le journal d'audit est réservé à un droit global. Lorsqu'une fiche membre est supprimée, les coordonnées, la date d'anniversaire, les notes et la photo sont effacées ; le nom et les informations minimales restent pour préserver l'historique.
- Les identifiants de pupitre et de section sont vérifiés avant écriture afin d'éviter des erreurs de contrainte SQL présentées comme des erreurs serveur génériques.

### Fichiers et médias
- Un fichier `pending` n'est accessible qu'au compte qui l'a téléversé tant qu'il n'est pas partagé par une référence métier active.
- Les fichiers partagés sont accessibles aux membres authentifiés ; les tickets restent limités à une clé, à un compte et à une durée courte.
- L'émission d'un ticket et le téléchargement authentifié vérifient l'état du cycle de vie et l'existence d'une référence métier active. Une clé R2 connue mais non partagée ne suffit plus à obtenir le fichier.
- Les fichiers retirés ou en cours de suppression ne reçoivent pas de nouveaux tickets. Les tickets déjà émis peuvent terminer leur lecture pendant leur durée de vie.
- Les téléversements sont lus en flux avec une limite de taille appliquée pendant la lecture, même si `Content-Length` est absent ou incorrect.
- Le téléversement d'une photo requiert le droit de gestion des membres.

### Fiabilité hors ligne
- L'écriture IndexedDB et son repli localStorage ne masquent plus un échec de persistance total. L'application affiche une erreur explicite si aucun stockage local ne peut conserver l'état.
- Les transactions IndexedDB interrompues sont également traitées comme des échecs.
- Le cache de repli localStorage est relu même si IndexedDB est de nouveau disponible mais ne contient pas encore la clé.

## Sauvegardes et reprise

### D1

Cloudflare D1 dispose de Time Travel, activé automatiquement : restauration à la minute, avec une fenêtre annoncée de 7 jours sur Workers Free et de 30 jours sur Workers Paid. Vérifier que la base `mychord` utilise le stockage `production` (`wrangler d1 info mychord`). Pour une erreur récente, consulter `wrangler d1 time-travel info mychord`, puis restaurer uniquement après avoir arrêté les écritures et confirmé le point de restauration. La restauration remplace la base en place.

Pour conserver des exports au-delà de cette fenêtre ou hors du compte Cloudflare, un export D1 supplémentaire vers un stockage indépendant peut être ajouté ultérieurement.

### R2

Time Travel D1 ne sauvegarde pas les partitions, audios, photos et logos R2. Avant d'ouvrir les inscriptions au chœur, l'exploitant doit configurer une copie indépendante du bucket `mychord-files`, avec plusieurs générations et des secrets conservés hors du dépôt.

### Exercice de reprise

1. Arrêter temporairement les écritures de l'application.
2. Restaurer D1 au point choisi si nécessaire.
3. Restaurer les objets R2 correspondants depuis la copie indépendante.
4. Contrôler les références `*_key` et lire réellement quelques partitions, audios, photos et le logo.
5. Réactiver les écritures et surveiller les erreurs API/synchronisation.

Le déploiement, la configuration de la copie R2 et les essais sur téléphones réels restent à effectuer par l'agent qui dispose des accès Cloudflare. Aucun jeton ni secret ne doit être transmis dans la conversation ou ajouté au dépôt.

## Limites explicitement non traitées dans ce volet

- Réinitialisation du mot de passe par email : nécessite le choix et la configuration d'un fournisseur d'envoi.
- Connexion Google : nécessite un projet OAuth et ses identifiants de production.
- Notifications Web Push/VAPID : prévues dans le volet fonctionnel suivant.
- Sauvegardes D1/R2 réellement automatisées : nécessitent une configuration de production et un stockage indépendant.
- Tests d'intégration Vitest : volontairement reportés après la clôture du troisième volet, conformément à l'ordre convenu.

## Statut Super Administrateur propriétaire (V42)

Le rôle `superadmin` est distinct des rôles métier ordinaires. Il reçoit toutes les permissions serveur, y compris celles ajoutées par de futures migrations, et contourne les restrictions de section/pupitre. Il n'est pas attribuable depuis l'écran courant de gestion des rôles. La base protège sa suppression, sa modification et la désactivation du compte par des déclencheurs D1.

Après le déploiement et l'inscription du premier responsable, le propriétaire peut revendiquer une seule fois le statut depuis Paramètres > Mon profil en saisissant le secret, ou avec `POST /api/admin/bootstrap-superadmin` (session authentifiée du responsable + champ JSON `secret`). Le secret attendu est `SUPER_ADMIN_BOOTSTRAP_SECRET`, configuré comme **Cloudflare Worker Secret** et d'au moins 32 caractères (`openssl rand -base64 48`, puis `wrangler secret put SUPER_ADMIN_BOOTSTRAP_SECRET`). Il ne doit jamais être commité, placé dans `.env` côté navigateur ou envoyé dans un canal public. La table singleton `system_owner` empêche une seconde revendication, même concurrente. Après la revendication, supprimer le secret avec `wrangler secret delete SUPER_ADMIN_BOOTSTRAP_SECRET`. L'adresse e-mail du propriétaire n'a donc pas besoin d'être choisie pendant le développement.

Une fois revendiqué, le compte conserve également le rôle `resp` pour assurer la compatibilité avec les écrans existants. Les routes ordinaires ne peuvent ni lui retirer `superadmin`, ni modifier son rôle, ni désactiver ou supprimer son compte.

## Alertes lues (V42)

Les identifiants d'alertes lues sont conservés localement et synchronisés avec la table `alert_reads` par compte. La fusion locale/serveur permet de conserver les lectures faites hors ligne et de les envoyer à la reconnexion. Les alertes de suivi d'assiduité ne sont calculées que pour les comptes autorisés à lire les présences ; les chefs ne disposent que des pointages de leur périmètre, filtrés côté serveur.

## Publications et pièces jointes (V42)

Les utilisateurs disposant de `information.publish` peuvent créer, modifier et supprimer les publications depuis l'application. Les pièces jointes PDF/images sont déposées dans R2 dans l'espace `score`, avec limite serveur de 10 Mo ; la permission `information.publish` autorise ce dépôt sans donner les droits d'édition du répertoire. Les références sont validées et activées après l'enregistrement métier.

## Notifications Web Push (V42)

Les notifications push fonctionnent sur la PWA installée dans un navigateur compatible. Le navigateur crée un abonnement Web Push, envoyé à l'API authentifiée puis stocké par compte et par appareil. Le service worker affiche la notification et ouvre le module concerné au clic. Une publication ou une modification/suppression de séance déclenche une notification générique, sans inclure de données personnelles ou de pointage.

Pour activer l'envoi en production, générer une paire VAPID P-256 et configurer les trois valeurs côté Worker : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK` (secret Cloudflare) et `VAPID_SUBJECT` (adresse de contact `mailto:` ou URL HTTPS). Exemple de génération locale avec Node.js :

```bash
node --input-type=module -e "import {generateKeyPairSync} from 'node:crypto'; const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}); const p=publicKey.export({format:'jwk'}), k=privateKey.export({format:'jwk'}); console.log(JSON.stringify({publicKey:Buffer.concat([Buffer.from([4]),Buffer.from(p.x,'base64url'),Buffer.from(p.y,'base64url')]).toString('base64url'),privateJwk:{kty:'EC',crv:'P-256',x:p.x,y:p.y,d:k.d}},null,2));"
```

- `wrangler secret put VAPID_PRIVATE_JWK` : coller uniquement l'objet `privateJwk` affiché.
- `wrangler secret put VAPID_PUBLIC_KEY` : coller `publicKey`.
- `wrangler secret put VAPID_SUBJECT` : fournir un contact réel, par exemple `mailto:adresse-de-contact@domaine.tld`.
- Appliquer la migration `0018_web_push.sql` avant le déploiement.

La clé privée ne doit jamais être committée ni placée dans le frontend. Les endpoints d'abonnement sont limités aux fournisseurs Web Push connus pour éviter qu'un compte ne transforme le Worker en relais de requêtes arbitraires. Les abonnements expirés (HTTP 404/410) sont automatiquement supprimés. L'APK Capacitor et l'application Tauri n'utilisent pas ce service worker : les notifications natives de ces plateformes restent une intégration distincte et ne sont pas annoncées comme prises en charge.
