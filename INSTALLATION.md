# Installer MyChord

MyChord est une seule base de code qui donne quatre formes de la même application : la PWA (navigateur, installable sur téléphone, iPhone compris, et sur ordinateur), une vraie APK Android, une application Windows et une application Linux. Les données vivent sur Cloudflare (Workers, D1, R2) ; chaque appareil en garde une copie locale pour travailler hors ligne. Firebase n'est plus utilisé du tout.

Il n'existe plus d'application de démonstration séparée. La page de connexion de la vraie application porte un bouton « Voir la démo » : il ouvre des données fictives (membres, séances, chants, partitions), jamais envoyées au serveur ni mélangées au vrai compte. « Quitter la démo », dans Paramètres, ramène à la connexion.

## Mise en ligne

Elle se fait une fois, par GitHub Actions, sans PC à configurer. La marche à suivre complète, pensée pour l'agent qui a accès au compte GitHub, est dans `docs/AGENT_GITHUB_CLOUDFLARE.md`. En résumé : créer le dépôt privé, ajouter deux secrets Cloudflare, lancer le workflow 1, puis le 2, renseigner deux adresses, ajouter la clé Android, lancer les workflows 3 et 4.

Important : la toute première personne inscrite devient Responsable (`resp`). Le propriétaire s'inscrit donc en premier. Après le déploiement, il peut ensuite activer le statut Super Administrateur depuis Paramètres > Mon profil avec le secret de première installation. La procédure complète et les protections sont décrites dans `docs/SECURITE_FIABILITE.md`.

## Installer sur un téléphone Android

Deux possibilités, au choix.

L'APK : télécharger `MyChord.apk` depuis la Release GitHub (ou l'artefact du workflow 3), l'ouvrir sur le téléphone, autoriser « installer des applications inconnues » pour le navigateur ou le gestionnaire de fichiers quand Android le demande, puis Installer. Les mises à jour s'installent par-dessus si l'APK est signée avec la clé du dépôt.

La PWA : ouvrir l'adresse Pages (par exemple `https://mychord.pages.dev`) dans Chrome, menu, « Installer l'application » ou « Ajouter à l'écran d'accueil ». Elle se met à jour toute seule.

## iPhone

Pas d'APK sur iPhone. Ouvrir l'adresse Pages dans Safari, bouton Partager, « Sur l'écran d'accueil ».

## Ordinateur Windows

Télécharger l'installateur `MyChord_4.8.0_x64-setup.exe` depuis la Release (ou l'artefact « MyChord-windows » du workflow 4) et l'exécuter. Windows SmartScreen affichera « Éditeur inconnu » tant que l'installateur n'est pas signé avec un certificat payant : « Informations complémentaires », puis « Exécuter quand même ». L'application utilise WebView2, déjà présent sur Windows 10 et 11 à jour ; l'installateur le télécharge sinon.

## Ordinateur Linux

Debian, Ubuntu, Linux Mint : `sudo apt install ./MyChord_4.8.0_amd64.deb`. Autres distributions : le fichier `.AppImage` du workflow 4 (artefact « MyChord-linux »), à rendre exécutable puis à lancer. Sur Mac, la PWA installée depuis Chrome, Edge ou Safari fait le même travail.

## Version web à héberger

Le dossier `web/` des livrables est la version web complète. Il se publie tel quel chez n'importe quel hébergeur statique en HTTPS, par exemple Cloudflare Pages en glisser-déposer. Tant qu'il est construit sans adresse de serveur, la connexion explique que le serveur n'est pas encore relié et seule « Voir la démo » ouvre l'application.

## Relier les applications au serveur

Les livrables fournis dans le zip sont construits sans adresse de serveur. Une fois le Worker Cloudflare déployé (workflows 1 et 2), renseigner les variables de dépôt `API_URL` (adresse du Worker) et `WEB_ORIGIN` (adresse de la version web), dans Settings > Secrets and variables > Actions > Variables, puis relancer les workflows 2 (serveur et web), 3 (Android) et 4 (Windows et Linux). Le workflow 2 ajoute `WEB_ORIGIN` aux origines autorisées par le serveur ; Android et le bureau y figurent déjà. Les nouvelles versions parlent au serveur, et « Voir la démo » reste disponible.

## Développement local

Node.js 20.

```
npm install --legacy-peer-deps
cd server && npm install --legacy-peer-deps && npm run db:migrate:local && npm run dev    # API sur :8787
REACT_APP_API_URL=http://localhost:8787 npm start                                          # app sur :3000
```

Sans `REACT_APP_API_URL`, l'application s'ouvre sur la page de connexion avec une note « pas encore reliée au serveur » ; « Voir la démo » ouvre les données fictives.

## Ce qui reste à faire

Voir `ROADMAP_RESTANTE.md`, section n°39.


## Préparer le Super Administrateur et les notifications

Avant le premier déploiement V42, appliquer les migrations D1 depuis le dossier `server/` :

```
npx wrangler d1 migrations apply mychord --remote
```

Configurer `SUPER_ADMIN_BOOTSTRAP_SECRET` comme secret Worker Cloudflare (au moins 32 caractères), inscrire le propriétaire comme premier utilisateur, puis utiliser Paramètres > Mon profil pour revendiquer le statut Super Administrateur. Après confirmation, supprimer le secret de bootstrap avec `wrangler secret delete SUPER_ADMIN_BOOTSTRAP_SECRET`.

Pour les notifications push de la PWA, configurer `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK` et `VAPID_SUBJECT` comme secrets Worker. La génération des clés et les commandes exactes sont documentées dans `docs/SECURITE_FIABILITE.md`. Sans ces clés, l'interrupteur Notifications indique que le service n'est pas configuré. Les notifications natives de l'APK Android et de l'application Windows ne sont pas incluses dans cette intégration Web Push.
