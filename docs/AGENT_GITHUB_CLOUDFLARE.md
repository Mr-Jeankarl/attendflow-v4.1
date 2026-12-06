# Fiche pour l'agent : mettre MyChord en ligne avec GitHub et Cloudflare

Cette fiche s'adresse à l'agent qui a accès au compte GitHub du propriétaire. Elle suppose un compte Cloudflare existant (offre gratuite suffisante). Aucune clé, aucun mot de passe ne doit apparaître dans le dépôt, dans un commit ou dans une discussion : tout passe par les secrets GitHub.

Résultat attendu à la fin : l'API en ligne sur Cloudflare Workers (base D1, fichiers R2), la PWA sur Cloudflare Pages, une APK Android signée et un installateur Windows téléchargeables dans les Releases du dépôt.

## Étape 1. Créer le dépôt

1. Créer un dépôt **privé** nommé `MyChord`, branche par défaut `main`.
2. Y pousser le contenu du dossier `MyChord/` du zip (pas le dossier `pret-a-heberger/`, qui est une démo à part et n'a rien à faire dans le dépôt). Vérifier que `.github/workflows/` est bien présent après le push.
3. Dans Settings > Actions > General, laisser « Read and write permissions » pour `GITHUB_TOKEN` (le workflow 1 fait un commit).

## Étape 2. Jeton Cloudflare

Dans le tableau de bord Cloudflare : My Profile > API Tokens > Create Token > Custom token, portée « le compte du propriétaire », avec ces droits au niveau du compte :

- Workers Scripts : Edit
- D1 : Edit
- Workers R2 Storage : Edit
- Cloudflare Pages : Edit
- Account Settings : Read

Ajouter dans le dépôt, Settings > Secrets and variables > Actions > **Secrets** :

- `CLOUDFLARE_API_TOKEN` : le jeton créé.
- `CLOUDFLARE_ACCOUNT_ID` : l'identifiant du compte (colonne de droite de la page d'accueil Workers & Pages).

Si le compte n'a jamais utilisé Workers, ouvrir une fois Workers & Pages dans le tableau de bord pour choisir le sous-domaine `xxx.workers.dev`. Sans cela, le déploiement échoue.

## Étape 3. Préparer Cloudflare (une seule fois)

Onglet Actions > « 1 - Préparer Cloudflare (une seule fois) » > Run workflow.

Il crée la base D1 `mychord`, le bucket R2 `mychord-files`, le projet Pages `mychord`, puis enregistre l'identifiant de la base dans `server/wrangler.toml` par un commit automatique. Le relancer ne casse rien.

R2 doit être activé sur le compte (Cloudflare demande parfois d'accepter les conditions R2 une fois dans le tableau de bord, même pour l'offre gratuite). Si l'étape R2 échoue, faire cette activation puis relancer.

## Étape 4. Premier déploiement et adresses

1. Lancer « 2 - Déployer l'API et la PWA » (Run workflow). Le job `api` met l'API en ligne. Le job `web` va s'arrêter avec « Variable API_URL manquante » : c'est attendu au premier passage.
2. Lire dans le journal du job `api`, étape « Déployer le Worker », l'adresse affichée, de la forme `https://mychord-api.<sous-domaine>.workers.dev`.
3. Lire l'adresse du projet Pages dans le tableau de bord (Workers & Pages > mychord), en général `https://mychord.pages.dev`.
4. Ajouter dans Settings > Secrets and variables > Actions > **Variables** :
   - `API_URL` : l'adresse du Worker, sans barre finale.
   - `WEB_ORIGIN` : l'adresse Pages, sans barre finale.
5. Relancer le workflow 2. Les deux jobs doivent passer.
6. Contrôle : `https://mychord-api.<sous-domaine>.workers.dev/api/health` répond en JSON, et l'adresse Pages affiche l'écran de connexion de MyChord.

Ensuite, chaque push sur `main` redéploie l'API puis la PWA.

## Étape 5. Clé de signature Android (une seule fois)

Sans clé, le workflow 3 produit une APK de test signée en debug : installable, mais chaque nouvelle version exigera de désinstaller l'ancienne. Avec une clé, les mises à jour s'installent par-dessus.

Sur n'importe quelle machine avec Java :

```sh
keytool -genkeypair -v -keystore mychord.jks -alias mychord -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 mychord.jks > mychord.jks.b64     # sur macOS : base64 -i mychord.jks -o mychord.jks.b64
```

Choisir un mot de passe solide (le même pour le magasin et pour la clé, c'est plus simple). Ajouter en **Secrets** :

- `ANDROID_KEYSTORE_BASE64` : le contenu de `mychord.jks.b64`.
- `ANDROID_KEYSTORE_PASSWORD` : le mot de passe du magasin.
- `ANDROID_KEY_ALIAS` : `mychord`.
- `ANDROID_KEY_PASSWORD` : le mot de passe de la clé.

Remettre ensuite au propriétaire, par un canal privé hors du dépôt, le fichier `mychord.jks` et son mot de passe, puis effacer les copies locales. Sans ce fichier, plus aucune mise à jour de l'APK ne sera possible : il faut qu'il en garde une sauvegarde.

## Étape 6. Construire l'APK et l'application Windows

Lancer « 3 - Android » puis « 4 - Bureau Windows ». À la fin de chacun, la page du run propose un artefact à télécharger : `MyChord-android` (APK, et AAB si la clé est présente) et `MyChord-windows` (installateur `.exe` et `.msi`).

Pour une version publique stable, créer un tag :

```sh
git tag v4.5.0
git push origin v4.5.0
```

Les workflows 3 et 4 se relancent seuls et joignent l'APK et l'installateur à une Release `v4.5.0`. Le lien de la Release est celui à donner au propriétaire.

## Étape 7. Premier compte

Le **tout premier** compte inscrit devient responsable et entre directement. Le propriétaire doit donc s'inscrire en premier, sur l'adresse Pages ou dans l'APK, avant de diffuser le lien. Les inscrits suivants attendent sa validation (écran « En attente », bouton « Vérifier ma validation »).

## En cas de problème

- `Authentication error` dans un workflow : droits du jeton incomplets (revoir l'étape 2).
- Erreur CORS dans l'application (rien ne se charge, console du navigateur) : `WEB_ORIGIN` absent ou mal écrit, puis relancer le workflow 2.
- Le workflow 2 échoue sur les migrations : vérifier que le commit du workflow 1 a bien remplacé `database_id` dans `server/wrangler.toml`.
- Le workflow 4 dure longtemps la première fois (compilation Rust, 10 à 15 minutes) ; c'est normal.

Rien dans cette fiche ne touche à Firebase : le projet n'en utilise plus.
