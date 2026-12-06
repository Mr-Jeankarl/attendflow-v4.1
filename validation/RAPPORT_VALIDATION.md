# Rapport de validation MyChord V42

Validation menée le 4 décembre 2026 sur une copie du ZIP « MyChord-V42-pour-validation-agent », que je n'ai pas modifié. Environnement : Linux, Node 22.23.5, npm 10.9.9, Chromium piloté par Playwright, API lancée en local avec `wrangler dev` (D1 et R2 simulés). Tous les secrets utilisés sont factices et générés sur place. Rien n'a été déployé et aucune migration distante n'a été appliquée.

Lors de la première passe, l'interface validée n'a pas été touchée : les corrections portaient sur l'API, les tests serveur et deux fichiers de configuration npm. Une seconde passe, autorisée ensuite, corrige aussi l'interface (voir « Seconde passe »).

## Contrôles

| Code | Contrôle | Résultat |
|---|---|---|
| I1 | `npm ci --legacy-peer-deps` (racine et server/) | Réussi |
| I2 | `npm ci` sans option, comme le font les workflows | Échec à l'origine, réussi après ajout des `.npmrc` |
| T1 | Tests serveur Vitest (`server/`, `npm test`) | Échec à l'origine (9 tests et un rejet non géré), 79/79 après corrections |
| T2 | Tests client Jest (`CI=true npm test -- --watchAll=false`) | Réussi, 7/7 |
| T3 | Build de production (`npm run build`) | Réussi, 5 avertissements ESLint non bloquants |
| T4 | `npm start` en développement | Réussi (HTTP 200) |
| A1 | Connexion | Réussi |
| A2 | Mauvais mot de passe : « Email ou mot de passe incorrect. » | Réussi |
| A3 | Session conservée après rechargement | Réussi |
| A4 | Déconnexion, jeton local effacé, ancien jeton refusé (401) | Réussi |
| B1 | Ajout de membres, synchronisés avec le serveur | Réussi |
| C1 | Séance incomplète refusée avec la liste des champs manquants | Réussi |
| C2 | Séance avec pointage présent, retard, absence justifiée, enregistrée au serveur | Réussi |
| C3 | Séance visible dans l'Historique | Réussi |
| D1 | Chant avec PDF envoyé dans R2 | Réussi |
| D2 | Lecture du PDF par ticket : 200, application/pdf, 15 516 octets identiques | Réussi |
| D3 | Visionneuse PDF, « Page 1 sur 1 » | Réussi |
| E1 | Publication d'une information avec pièce jointe | Réussi |
| E2 | Modification puis suppression de l'information | Réussi |
| E3 | Ouverture de la pièce jointe (200) | Réussi |
| F1 | Alertes : compteur de non-lues de 1 à 0, lecture enregistrée au serveur | Réussi |
| G1 | Membre ajouté hors ligne, envoyé au retour du réseau | Réussi |
| G2 | File d'envoi conservée après rechargement hors ligne | Réussi |
| R1 | Nouveau compte en attente : écran d'attente, synchronisation refusée (403 pending_approval) | Réussi |
| R2 | Validation des demandes dans Paramètres > Le chœur et les accès | Réussi |
| R3 | Attribution du rôle chef | Réussi par l'API ; aucun écran ne le propose |
| R4 | « Vérifier ma validation » avant puis après acceptation | Réussi |
| R5 | Membre simple : aucun bouton de gestion, création de séance refusée avec message | Réussi |
| R6 | Membre simple : coordonnées masquées, partitions et informations lisibles, `/api/admin/users` refusé (403) | Réussi |
| R7 | Chef : pas de création de séance (interface et serveur), présences limitées à sa section | Réussi |
| R8 | Chef : pointage accepté dans sa section, refusé hors section | Réussi par l'API |
| R9 | Revendication Super Administrateur : mauvais code refusé, bon code factice accepté | Échec à l'origine (erreur 500), réussi après correction |
| R10 | Super Administrateur protégé, rôle réservé, seconde revendication refusée | Réussi |
| S1 | Conflit d'écriture : la première gagne, message « Une modification a déjà été enregistrée par un autre utilisateur… » | Réussi |
| S2 | Indicateur hors ligne | Réussi |
| S3 | Modification sur un appareil, visible sur un second | Réussi |
| P1 | Nom du chœur modifié et synchronisé, puis restauré | Réussi |
| P2 | Thème clair et sombre | Réussi |
| W1 | Service worker actif sur le build de production | Réussi |
| W2 | Application relancée hors ligne avec ses données | Réussi |
| V1 | Affichage mobile (390 × 844) et bureau (1440 × 900) des écrans principaux, sans erreur console | Réussi |
| N1 | Réception d'une notification push | Non vérifié — configuration/appareil requis. Chromium sans interface refuse la permission ; la clé publique VAPID est bien servie avec des valeurs factices et le message de blocage affiché est correct |
| X1 | Vrai téléphone, base D1 et stockage R2 distants, APK Android, application Tauri | Non vérifié — configuration/appareil requis |

Les captures de chaque parcours sont dans `validation/captures/`.

Remarque sur T1 : lors de la première passe, un fichier `server/.dev.vars` contenant des clés VAPID faisait échouer le test « clé publique absente ». La seconde passe corrige ce point.

## Fichiers modifiés

`server/src/crypto.js` : ajout de `constantTimeEqual`, appelée par l'administration mais jamais définie.

`server/src/admin.js` : import de `constantTimeEqual`. Sans lui, la revendication Super Administrateur levait une ReferenceError et répondait 500 à chaque essai, bon code compris.

`server/src/index.js` : `await` ajouté sur la route `/api/push/public-key`. Une configuration VAPID invalide produisait un rejet non géré au lieu de la réponse 503 prévue.

`server/src/auth.js` : `publicUser` renvoie `requestedPupitre` et `requestedSection`. L'écran d'attente lit ces champs, que l'API n'envoyait pas : il affichait toujours « Non renseigné » pour le pupitre demandé. L'écran lui-même n'a pas changé ; il affiche maintenant le choix fait à l'inscription.

`server/test/api.test.js` : aucun test supprimé. Sept tests écrits avant des évolutions documentées ont été réalignés : verrou optimiste (`baseVersion` obligatoire depuis la refonte de la synchronisation), droits du chef (création de séance retirée par la migration 0016), rejeu idempotent d'un même opId, nom du chœur issu de la migration 0003, paramètre `pupitre_id` manquant dans une requête de test, ordre de la course entre suppression R2 et rattachement. Deux assertions ajoutées couvrent les nouveaux champs de `publicUser`.

`.npmrc` et `server/.npmrc` (nouveaux) : `legacy-peer-deps=true`. Les lockfiles ont été générés avec cette option, et `npm ci` seul les rejetait avec npm 10.

`validation/` (nouveau) : ce rapport et les captures.

## Seconde passe : corrections autorisées

Après lecture du premier rapport, vous m'avez autorisé à corriger aussi l'interface. Les constats de la première passe sont traités comme suit.

Attribution des rôles. La carte « Administrateurs » de Paramètres > Le chœur et les accès devient « Rôles et accès ». Elle liste les comptes validés ; le bouton « Rôles » ouvre, sous la ligne, des cases Responsable, Bureau, Maître de chœur et Chef de pupitre, avec le pupitre et la section du chef (ou les deux sections). Le serveur, déjà prêt, reste seul juge : droit `roles.edit`, rang, dernier responsable, Super Administrateur protégé. Une recherche apparaît au-delà de six comptes. Fichiers : `src/components/AdminManager.js`, `src/data/store.js` (`updateUserRoles`, liste `accounts`), `src/Shell.css`, `src/App.js`.

Pointage par le chef. Le détail d'une séance (Historique) porte un bouton « Pointer » pour qui a le droit de pointer : partout pour le responsable, le bureau et le maître de chœur ; sa seule section pour le chef, et pas sur une séance de l'autre section. L'écran réutilise celui de la création de séance, avec le résumé de la séance en tête. Il relit d'abord le serveur, pour partir du pointage le plus récent. Seules les présences sont envoyées : la séance elle-même n'est pas modifiée, ce qui respecte la migration 0016. Fichiers : `src/App.js`, `src/data/store.js` (`setSessionAttendance`).

Section d'une séance. Quand le créateur n'a pas de section (responsable sans fiche), le formulaire propose « Tout le chœur », Bobo-Dioulasso ou Ouagadougou, et la liste à pointer suit ce choix. Avant, la séance partait sans section et listait tout le monde.

Rôle affiché dans « Mon compte ». Un chef de pupitre y voyait « Membre ». Il voit maintenant « Chef de pupitre (Alto) » ; le bureau et le maître de chœur ont aussi leur libellé.

Bannière d'installation. Sur les écrans de connexion et d'attente, elle descend au bord de l'écran et l'écran réserve sa hauteur : « Vérifier ma validation » n'est plus recouvert.

Images inutilisées. `public/assets/default_bg_dark.png` (capture d'une page d'erreur de Chrome) et `default_bg_light.png` (un JPEG mal nommé) sont supprimées ; rien ne les référençait.

Version. Le lockfile racine passe de 4.4.0 à 4.5.0, comme `package.json`.

Avertissements du build. Les deux clés de traduction en double sont retirées sans changer le texte affiché, et les deux fonctions de `store.js` signalées par `no-loop-func` sont réécrites. Le build compile désormais sans aucun avertissement. Les nouveaux textes ont leur traduction anglaise.

Sécurité des dépendances serveur. `npm audit fix` (sans `--force`) monte wrangler en 4.171.0 et le plugin de test en 1.10.3 ; `package.json` ne change pas. Résultat : 0 vulnérabilité côté serveur, 79 tests sur 79.

Tests serveur et `.dev.vars`. `server/vitest.config.js` neutralise les clés VAPID pendant les tests : la suite passe aussi quand un développeur a configuré les notifications en local.

Reste en l'état : les 65 alertes `npm audit` côté client, presque toutes dans la chaîne react-scripts. Les corriger demande `npm audit fix --force`, qui installerait une version de react-scripts incompatible ; il faudrait migrer l'outil de build (vers Vite, par exemple), ce qui dépasse une correction.

### Contrôles de la seconde passe

| Code | Contrôle | Résultat |
|---|---|---|
| F1 | Validation de deux inscriptions depuis l'écran | Réussi |
| F2 | Rôles et accès : nomination d'un chef de pupitre (Alto, Bobo-Dioulasso), vérifiée côté serveur | Réussi |
| F3 | Rôle Bureau donné puis retiré | Réussi |
| F4 | Le dernier responsable ne peut pas retirer son propre rôle : « Il doit rester au moins un responsable actif » | Réussi |
| F5 | Séance créée sans fiche : section Ouagadougou choisie, seuls ses membres listés, `section_id` enregistré | Réussi |
| F6 | Le chef voit « Chef de pupitre (Alto) » dans Mon compte | Réussi |
| F7 | Le chef pointe sa section sur une séance de tout le chœur ; enregistrement incomplet refusé, puis accepté | Réussi |
| F8 | Pas de bouton « Pointer » pour le chef sur une séance de l'autre section | Réussi |
| F9 | Le responsable complète un pointage existant, après celui du chef | Réussi |
| F10 | Écran d'attente sur mobile : bouton visible et cliquable, bannière ouverte | Réussi |
| F11 | Aucune erreur JavaScript pendant ces parcours | Réussi |
| F12 | Démo : écran Rôles et accès et bouton Pointer fonctionnels sans serveur | Réussi |
| T5 | Tests serveur (avec et sans `.dev.vars`), tests client, build | Réussi : 79/79, 7/7, aucun avertissement |

Un premier passage de F9 a échoué : la page du responsable n'avait pas encore reçu le pointage du chef (relecture automatique toutes les 60 secondes) et refusait l'enregistrement. C'est ce qui a conduit à relire le serveur à l'ouverture du pointage ; le passage suivant a réussi. Captures : `validation/captures/correctif-*.png`.

## Troisième passe : comptes en attente, identité visuelle, version de démonstration

Comptes en attente de validation. L'écran bloquant « Validation en attente », resté dans l'ancien style (fond clair, icônes et emoji d'avant), disparaît. Une personne qui s'inscrit entre aussitôt dans l'application, sans rôle : elle consulte les séances, le répertoire, les membres et les informations, et ne peut rien modifier. Un bandeau en haut de chaque page lui rappelle que son inscription attend la validation ; déplié, il montre le pupitre demandé et le bouton « Vérifier ma validation ». Sur l'accueil, dont la hauteur est fixe, il tient sur une ligne avec un bouton « Vérifier ». Côté serveur, ces comptes lisent désormais le tirage de synchronisation, les alertes, les tickets de fichiers, et peuvent s'abonner aux notifications. Toute écriture reste refusée (403 `pending_approval`), l'administration aussi. Sans permission, ils ne reçoivent ni téléphone ni e-mail des membres, et aucune présence. Ils n'apparaissent pas parmi les membres à pointer. Quand le responsable valide le compte et lui donne un rôle, l'application de la personne s'en aperçoit au tirage suivant (retour au premier plan ou bouton « Vérifier ») : le bandeau s'efface, les données complètes se rechargent, les droits du rôle s'ouvrent, et la personne figure dès lors dans les listes de pointage. Fichiers : `server/src/index.js`, `server/src/files.js`, `server/src/push.js`, `server/test/api.test.js`, `src/data/store.js`, `src/App.js`, `src/components/PendingNotice.js` (nouveau), `src/Shell.css` ; `src/components/PendingApprovalScreen.js` supprimé.

Point à arbitrer : avec ce choix, quiconque crée un compte voit, avant toute validation, les noms des membres, les séances, le répertoire et les informations. Les coordonnées et les présences restent cachées. Si certaines informations ne doivent pas sortir du chœur, il faudra filtrer ce que reçoit un compte en attente.

Page de connexion et d'inscription. Elle reprenait l'ancienne identité : fond beige et bleu marine, orbes dorés, boutons Google et Apple qui répondaient « disponible prochainement », onglets non annoncés aux lecteurs d'écran. Elle adopte celle de l'application : fond très sombre, champs arrondis sans bordure, violet MyChord, mot-symbole blanc et or, icônes au trait. Les boutons Google et Apple sont retirés, puisque le serveur ne propose pas ces connexions. « Mot de passe oublié » renvoie au responsable du chœur, seule voie possible aujourd'hui. Les onglets portent `role="tab"`. Fichiers : `src/components/AuthScreen.js`, `src/AuthActions.css`, `src/i18n.js`.

Ancien aperçu. Le lien « Découvrir l'application en mode aperçu » ouvrait un écran à part (`PreviewExperience.js`), dessiné dans l'ancien style avec ses propres icônes. Il ouvre maintenant la vraie application sur les données fictives, marquée « Démo » ; « Se déconnecter » dans Paramètres ramène à la vraie page de connexion. `PreviewExperience.js` est supprimé, ainsi que `src/Redesign.css` et `src/ReferencePolish.css`, dont toutes les règles visaient des classes de cet écran ou de l'ancienne connexion, absentes du code. L'écran de chargement prend le fond et le violet de la coque.

Version de démonstration. Un build sans `REACT_APP_API_URL` ouvrait directement l'application, sans page de connexion : c'est ce que montrait l'aperçu, et l'absence de connexion était donc normale. Il s'ouvre désormais sur la page de connexion, avec un encadré « Version de démonstration » : n'importe quelle adresse et un mot de passe de huit caractères suffisent, rien ne part sur le réseau, et la déconnexion ramène à la page de connexion. Après une déconnexion, l'application rouvre sur l'accueil et non plus sur Paramètres.

APK de démonstration. `MyChord-demo.apk`, construite ici : paquet `bf.mychord.demo`, nom « MyChord Démo », version 4.5.0, Android 6 au minimum, signature de débogage. Son identifiant distinct lui permet de s'installer à côté de la vraie application sans la remplacer. Elle fonctionne sans réseau et n'envoie rien. Le fichier `abobolais_mignon.mp3` n'y figure pas, pour la même raison que dans l'aperçu. La construction a révélé une erreur dans `android/app/build.gradle` : `versionCode (…).toInteger()` se lisait `versionCode(…).toInteger()` et faisait échouer toute construction, y compris celle de GitHub. Les deux lignes de version sont corrigées, et `gradlew` est marqué exécutable dans Git. Le réglage `MYCHORD_DEMO=1` (Gradle) choisit l'identifiant et le nom ; sans lui, la vraie application garde `bf.mychord.app` et « MyChord », vérifié sur le manifeste fusionné. Le workflow `3-android.yml` gagne une case « demo » au lancement manuel, qui produit `MyChord-demo.apk` sans exiger `API_URL`.

### Contrôles de la troisième passe

| Code | Contrôle | Résultat |
|---|---|---|
| P1 | Page de connexion et d'inscription : captures de la nouvelle identité | Réussi |
| P2 | Inscription : entrée directe dans l'application, bandeau d'attente affiché | Réussi |
| P3 | Lecture seule : 2 membres, 1 séance, 1 information visibles ; téléphone et présences absents de la réponse du serveur | Réussi |
| P4 | Aucun bouton de gestion ; création de séance refusée ; écriture serveur refusée (403 `pending_approval`) | Réussi |
| P5 | Le compte en attente n'est pas proposé au pointage d'une nouvelle séance | Réussi |
| P6 | Validation et rôle Bureau donnés par le responsable : bandeau retiré, « Ajouter un membre » disponible sans reconnexion | Réussi |
| P7 | Après validation, la personne figure parmi les membres à pointer | Réussi |
| P8 | Aucune erreur JavaScript | Réussi |
| F1 à F11 | Parcours de la seconde passe rejoués sur une base neuve ; F10 adapté au bandeau (Répertoire, bannière d'installation ouverte) | Réussi |
| D1 | Démo : page de connexion avec l'encadré « Version de démonstration » | Réussi |
| D2 | Démo : connexion avec une adresse quelconque | Réussi |
| D3 | Démo : session conservée au rechargement | Réussi |
| D4 | Démo : la déconnexion ramène à la page de connexion | Réussi |
| D5 | Démo : inscription, accueil au prénom saisi | Réussi |
| D6 | Version réelle : le mode aperçu ouvre la nouvelle interface, marquée « Démo » | Réussi |
| D7 | Version réelle : quitter l'aperçu ramène à la vraie page de connexion | Réussi |
| D8 | Aucune erreur JavaScript | Réussi |
| A1 | APK : construction Gradle, identifiant `bf.mychord.demo`, nom « MyChord Démo », signature vérifiée par `apksigner` | Réussi |
| A2 | APK : contenu web extrait de l'APK, identique au build, D1 à D5 et D8 rejoués dessus dans Chromium | Réussi |
| A3 | APK installée et ouverte sur un téléphone ou un émulateur Android | Non vérifiée — configuration/appareil requis |
| T6 | Tests serveur, tests client, build | Réussi : 79/79, 7/7, aucun avertissement |

Premier passage de D5 en échec : après une déconnexion, l'application rouvrait sur Paramètres et l'accueil attendu n'apparaissait pas. Corrigé (retour à l'accueil à la déconnexion), puis réussi. F10 a échoué tant qu'il cherchait l'ancien écran d'attente ; réécrit pour le bandeau, il passe. Captures : `validation/captures/attente-*.png`, `identite-*.png`, `demo-connexion.png`, `apercu-nouvelle-interface.png`.

## Quatrième passe : une seule application, connexion de la première version, pages vides

Démo intégrée. L'APK de démonstration de la troisième passe était une application distincte (`bf.mychord.demo`, « MyChord Démo »), installable à côté de la vraie. Elle disparaît, avec le réglage `MYCHORD_DEMO` et la case du workflow 3. La vraie application (`bf.mychord.app`) porte sur sa page de connexion un bouton « Voir la démo ». Il ouvre l'interface complète sur les données fictives, marquée « Démo ». Ces données ne sont jamais écrites dans le cache local, aucun jeton n'est créé, aucune requête ne part vers le serveur. « Quitter la démo », dans Paramètres, ramène à la connexion. Le nom affiché dans la démo est rangé sous une clé à part, pour ne pas écraser celui du vrai compte. Fichiers : `src/data/config.js`, `src/data/store.js`, `src/App.js`, `src/views/SettingsView.js`, `android/app/build.gradle`, `android/app/src/main/AndroidManifest.xml`, `.github/workflows/3-android.yml`.

Application sans serveur. Les livrables de cette passe sont construits sans `REACT_APP_API_URL`, le Worker n'étant pas encore déployé. La page de connexion le dit (« Cette version n'est pas encore reliée au serveur du chœur ») et une tentative de connexion répète ce message au lieu d'échouer sur une erreur réseau. Les workflows 3 et 4 construisent désormais sans `API_URL`, avec un avertissement, au lieu de s'arrêter.

Page de connexion. Elle reprend la disposition de la première version : logo dans un cercle, mot-symbole « MyChord », sous-titre « connexion » entre pointillés, champs en pilule avec icônes, « Se connecter », puis « Voir la démo » à la place de l'ancien bouton Google, et en bas « Créer un compte » et « Mot de passe oublié ? ». L'inscription garde la même mise en page (nom, pupitre et section, adresse, mot de passe, confirmation). Six bulles dorées dérivent lentement sur tout l'écran, de 46 à 82 secondes par trajet. Une choriste animée chante à côté du formulaire : respiration, balancement, bouche, partition, notes qui s'élèvent. Sur téléphone, elle apparaît en buste sous le formulaire ; sur grand écran, en pied à gauche. Si l'appareil demande moins de mouvement, bulles et choriste s'immobilisent. Au premier contrôle, seule la première bulle s'arrêtait, les règles propres aux autres reprenant la main ; corrigé, puis vérifié. Fichiers : `src/components/AuthScreen.js`, `src/AuthActions.css`, `src/components/Chorister.js`, `src/Chorister.css` (nouveaux pour les deux derniers).

Pages vides. Un objet en verre dépoli (dossier, agenda, fiches, bac, graphique), ses feuilles floutées derrière la vitre, une pastille colorée dans le coin, et la choriste qui le présente de la main. Répertoire, Historique, Membres, Alertes, Statistiques et Informations en sont pourvus, avec un texte qui dit quoi faire ; le répertoire vide propose « Ajouter un chant » au responsable. Une recherche sans résultat a sa propre variante. Dans les cartes (pointage, demandes d'adhésion, dernières informations, aperçu d'une catégorie), une version compacte sans personnage. Dès que des données arrivent, la liste remplace l'illustration. Les teintes suivent les thèmes sombre et clair. Fichiers : `src/components/EmptyState.js`, `src/EmptyState.css` (nouveaux), et les vues concernées.

Icônes. Les caractères qui servaient d'icônes (♫, ✎, ☎, ⋯, ◷, 📣…) et dont le rendu variait d'un appareil à l'autre sont remplacés par des icônes au trait communes : menus contextuels, membres, répertoire, informations, alertes, réglages, invitation à installer. Fichier : `src/views/LineIcons.js` (nouveau).

Carte « Installer MyChord ». Elle s'affichait aussi dans l'APK et dans l'application de bureau, où elle n'a pas de sens. Elle ne paraît plus que dans un navigateur. Fichiers : `src/platform.js` (nouveau), `src/components/PWAInstallPrompt.js`, `src/index.js`.

Bureau. `src-tauri/Cargo.toml` déclarait l'édition Rust 2024 avec `rust-version = "1.77.2"`, combinaison refusée par Cargo : aucune construction de bureau n'était possible, pas même sur GitHub. La version minimale passe à 1.85. Le workflow 4 gagne une tâche Linux (Ubuntu 22.04, `.deb` et `.AppImage`) à côté de Windows.

Livrables construits ici, tous sans adresse de serveur : APK Android `bf.mychord.app` 4.5.0 (signature de test), installateur Windows `MyChord_4.5.0_x64-setup.exe` (compilation croisée depuis Linux, cible GNU, non signé), paquets Linux `.deb` et `.AppImage`, dossier web. Le morceau `abobolais_mignon.mp3` reste exclu, comme aux passes précédentes.

### Contrôles de la quatrième passe

| Code | Contrôle | Résultat |
|---|---|---|
| D1 | Sans serveur : page de connexion, note « pas encore reliée », bouton « Voir la démo » | Réussi |
| D2 | Sans serveur : une vraie connexion affiche le message « pas encore reliée » | Réussi |
| D3 | « Voir la démo » ouvre l'application, badge « Démo » | Réussi |
| D4 | Démo : 6 chants fictifs, démo conservée au rechargement | Réussi |
| D5 | « Quitter la démo » ramène à la connexion et efface le mode démo | Réussi |
| D6 | Version reliée à l'API locale : la démo n'envoie aucune requête et ne stocke aucun jeton | Réussi |
| D7 | Version reliée : après la démo, le vrai compte se connecte sans donnée fictive ; répertoire vide illustré | Réussi |
| D8 | Aucune erreur JavaScript | Réussi |
| F1 à F11 | Parcours de la seconde passe sur base neuve ; inscription par le lien « Créer un compte » | Réussi |
| P1 à P8 | Parcours des comptes en attente sur base neuve | Réussi |
| V1 | Pages vides en thèmes sombre et clair, recherche sans résultat dans Répertoire, Membres, Historique ; aucune erreur console | Réussi |
| V2 | Bulles : 24 à 120 px parcourus en 6 s ; immobiles avec « réduire les animations » (après correction) | Réussi |
| W1 | Version web finale servie depuis un sous-dossier : service worker actif, carte d'installation, démo, aucun fichier manquant | Réussi |
| A1 | APK : construction, `bf.mychord.app`, « MyChord », signature v1 et v2 vérifiée, contenu web identique au build (28 fichiers) | Réussi |
| A2 | APK installée sur un téléphone ou un émulateur | Non vérifiée — configuration/appareil requis |
| L1 | Linux : `.deb` et `.AppImage` construits ; AppImage lancée dans un écran virtuel, connexion affichée, « Voir la démo » ouvre l'accueil | Réussi |
| L2 | `.deb` installé avec `apt` sur une vraie distribution | Non vérifiée — configuration/appareil requis |
| X1 | Windows : installateur NSIS construit, `WebView2Loader.dll` embarqué, téléchargement de WebView2 prévu | Réussi |
| X2 | Installateur lancé sur un vrai Windows ; `.msi` (exige WiX sous Windows) | Non vérifiée — configuration/appareil requis |
| T7 | Tests serveur, tests client, build | Réussi : 79/79, 7/7, aucun avertissement |

Captures : `validation/captures/v4-connexion-sans-serveur.png`, `v4-repertoire-vide-reel.png`, `v4-pages-vides-sombre.png`, `v4-pages-vides-clair.png`, `v4-pages-vides-variantes.png`, `v4-bureau-linux-connexion.png`, `v4-bureau-linux-demo.png`.

## Cinquième passe : plein écran, listes fixes, exports, logo

Plein écran Android. La capture envoyée montrait une bande noire au-dessus de l'application : la WebView s'arrêtait sous la barre d'état. `MainActivity.java` passe la fenêtre en bord à bord (`WindowCompat.setDecorFitsSystemWindows(false)`), rend les deux barres transparentes, autorise l'affichage dans l'encoche et coupe l'effet d'étirement natif (`OVER_SCROLL_NEVER`). Un écouteur d'encarts calcule barres système, encoche et clavier, et les transmet à la page en pixels CSS ; `src/platform.js` les range dans `--native-inset-*`, et toutes les marges de sécurité des feuilles de style passent par `--safe-*` (le plus grand des encarts du navigateur et de ceux d'Android). Quand l'encoche est centrée, le lecteur réduit s'y loge et s'élargit autour d'elle. Les icônes de la barre d'état suivent le thème. Côté web, `overscroll-behavior: none` supprime l'étirement en bout de page.

Listes fixes. Répertoire, Historique et Membres occupent exactement la hauteur de l'écran : l'en-tête, la recherche et les filtres restent en place et seule la liste défile, avec un léger fondu sous les filtres. Les rangées de puces de filtre sont remplacées par un bouton « Tous » et un bouton à icône qui ouvre la liste des choix ; le choix actif s'affiche dans ce bouton. Fichiers : `src/views/FilterBar.js` (nouveau), `src/ListPages.css` (nouveau), `src/views/HistoryView.js`, `src/views/MembersView.js`, `src/components/RepertoireView.js`.

Historique. Les cartes suivent la maquette : titre sur deux tiers et date sur trois lignes à droite, puis deux colonnes, horaire avec les présents à l'heure et les retards, lieu avec les absences justifiées et non justifiées. Le compteur « N séances · X % de présence » remplace une chaîne mal traduite. Sous 430 px de large, les puces se resserrent pour que « 12 à l'heure » tienne sans être coupé.

Exports. L'ancien export PDF passait par une fenêtre d'impression qui, dans l'APK, laissait l'application bloquée ; l'export Excel n'y produisait rien. Les deux fichiers sont maintenant fabriqués dans l'application (SheetJS et jsPDF, chargés seulement au premier export). Le bouton « Exporter » de l'Historique ouvre une feuille : ce mois-ci, 30 derniers jours, 3 derniers mois, cette année, tout l'historique ou dates précises, avec le nombre de séances concernées ; la période proposée d'emblée est la plus courte qui contient une séance. Le détail d'une séance a ses propres boutons Excel et PDF. Le classeur compte trois feuilles (Séances, Détail avec filtre automatique, Bilan par membre). Le PDF A4 porte en tête le logo du chœur et son nom (« Grand Chœur Polyphonique » par défaut), puis un tableau par séance avec les statuts en couleur, un bilan par membre et, sur chaque page, « Généré par MyChord », la date d'édition et le numéro de page. Le logo du chœur est celui enregistré dans Paramètres > Le chœur et les accès ; tant qu'aucun n'est enregistré, le symbole MyChord le remplace. Enregistrement : téléchargement dans le navigateur, dossier Téléchargements sur le bureau (commande Tauri `save_download`, sans écraser un fichier existant), Documents/MyChord sur Android puis feuille de partage (dossier cache si Documents est refusé, sur les Android anciens). Fichiers : `src/exports.js`, `src/views/ExportSheet.js` (nouveaux), `src/App.js`, `src-tauri/src/lib.rs`, `package.json` (`jspdf`, `jspdf-autotable`, `@capacitor/filesystem`, `@capacitor/share`).

Logo. Le nouveau symbole, détouré depuis l'image fournie, remplace l'ancien dans l'en-tête, la page de connexion, le PDF, l'icône et l'écran de démarrage Android, les icônes Windows et Linux, le favicon et les icônes de la PWA. Au premier contrôle, le symbole de l'en-tête ne mesurait que 4 px : la marge intérieure en pourcentage se calculait sur la largeur du bouton parent ; corrigé (image à 80 % de la pastille), puis vérifié à 32 px.

Connexion et inscription. Le bouton démo devient un lien texte jaune « Compte démo » sous les liens du formulaire. La section choisie à l'inscription n'était pas reprise tant que le compte attendait sa validation, et après validation un rapprochement par prénom pouvait prendre la fiche d'un homonyme de l'autre ville. La section suit désormais, dans l'ordre, la fiche liée au compte, le rôle de chef de pupitre, la section demandée, puis seulement le prénom ; la page Membres s'ouvre sur cette section dès qu'elle est connue.

Cartes isolées. Un panneau de Paramètres (profil, apparence, notifications…) se referme d'un toucher dans le vide et porte en bas un bouton « Paramètres » de retour, à portée de pouce. La carte de chant ouverte se replie d'un toucher à l'extérieur. Le lecteur s'agrandit ou se réduit d'un toucher n'importe où, sauf sur ses boutons et sa barre de progression.

Apparence. « Auto » devient « Système », avec une ligne d'explication, et les trois vignettes passent à 84 px sur téléphone. Le flou à coins carrés venait de deux éléments sans arrondi floutés avec un fond personnalisé ; ils sont retirés de la règle. Les boutons d'export sont opaques, lisibles sur n'importe quel fond.

Pages vides. Le personnage est retiré : seule l'illustration reste, réduite à 118 px (84 px en version compacte).

Bannière d'installation. Elle ne paraît plus que si le navigateur propose réellement l'installation (Chrome, Edge et Samsung Internet ne le font que si l'application n'est pas installée), ou sur iPhone, au plus une fois tous les quinze jours. Une ouverture depuis l'écran d'accueil et l'événement `appinstalled` sont mémorisés ; « Plus tard » vaut quinze jours au lieu de la session.

Personnage. Le nouveau personnage attend la validation de l'artefact envoyé ; il n'est pas encore dans l'application, la page de connexion garde l'ancienne choriste.

Version 4.6.0 (code de version Android 2).

### Contrôles de la cinquième passe

| Code | Contrôle | Résultat |
|---|---|---|
| C1 | Connexion : plus de bouton démo, lien « Compte démo » en jaune (rgb 245, 197, 24) | Réussi |
| C2 | Navigateur sans proposition d'installation : pas de bannière | Réussi |
| C3 | Le lien ouvre la démo | Réussi |
| C4 | Historique : en-tête immobile pendant que la liste défile, page elle-même sans défilement | Réussi |
| C5 | Nouvelles cartes de séance, date sur trois lignes | Réussi |
| C6 | `overscroll-behavior: none` sur la page | Réussi |
| C7 | Filtres regroupés : « Toutes » et bouton à icône | Réussi |
| C8 | Export Excel de tout l'historique : trois feuilles, contenu relu avec openpyxl | Réussi |
| C9 | Export PDF de tout l'historique : 3 pages, en-tête, tableaux, bilan, pied « Généré par MyChord » ; l'application reste utilisable | Réussi |
| C10 | Choix « Dates précises » | Réussi |
| C11 | Détail d'une séance : boutons Excel et PDF | Réussi |
| C12 | Export PDF d'une seule séance | Réussi |
| C13 | Membres et Répertoire : en-tête immobile, seule la liste défile | Réussi |
| C14 | Carte de chant repliée par un toucher à l'extérieur | Réussi |
| C15 | Apparence : « Système », bouton de retour en bas | Réussi |
| C16 | Le bouton de retour ramène à la liste des Paramètres | Réussi |
| C17 | Panneau profil refermé par un toucher dans le vide | Réussi |
| C18 | Logo de l'en-tête à 32 px (4 px au premier contrôle, corrigé) | Réussi |
| C19 | Aucune erreur dans la console | Réussi |
| C20 | Même parcours sur le build publié en aperçu (chemins relatifs) | Réussi, 20/20 |
| S0 à S6 | API locale, base neuve : inscription par l'écran en section Bobo-Dioulasso ; en attente, section Bobo affichée ; la demande montre Bobo ; validation par le responsable ; fiche créée avec `section_id = bobo` ; accueil et Membres sur Bobo après validation ; aucune erreur | Réussi |
| T8 | Tests serveur, tests client (périodes d'export, classeur Excel, noms de fichier ajoutés), build | Réussi : 79/79, 15/15, aucun avertissement |
| A3 | APK 4.6.0 : construction, `bf.mychord.app`, code de version 2, modules app, filesystem et share enregistrés, `abobolais_mignon.mp3` absent | Réussi |
| A4 | Sur téléphone : contenu sous l'encoche sans bande noire, lecteur dans l'encoche, clavier, export Excel et PDF puis partage | Non vérifiée — configuration/appareil requis |
| B1 | Bureau : `cargo check` avec la commande `save_download` | Réussi |
| B2 | Export enregistré dans Téléchargements par l'application de bureau installée | Non vérifiée — configuration/appareil requis |
| I1 | Bannière masquée sur une version web réellement installée (Chrome Android, iPhone) | Non vérifiée — configuration/appareil requis |

Les parcours D1 à D8 de la quatrième passe cherchaient le bouton « Voir la démo », qui n'existe plus ; C1 à C3 les remplacent pour l'entrée en démo.

Captures : `validation/captures/v5-connexion.png`, `v5-historique.png`, `v5-export.png`, `v5-export-pdf.png`, `v5-membres.png`, `v5-apparence.png`, `v5-inscription-bobo.png`.

## Sixième passe : personnage assis, logo complet, en-tête, Historique, étirement

Personnage. L'image finale fournie est vectorisée telle quelle, sans redessin : recadrage, agrandissement ×3, réduction à quatorze couleurs, puis tracé automatique (vtracer) en 148 chemins, 113 ko. Le cube sur lequel elle était assise est retiré et le bord de l'assise et de la jambe redressé à cet endroit ; pantalon au violet de l'application (#7357EE), contour lavande clair (#DDD3FF), notes en or, violet et lavande, comme convenu. Le pied levé et les quatre notes sont des groupes séparés : le pied bat doucement la mesure autour de la cheville, les notes montent et s'effacent l'une après l'autre ; tout s'arrête si l'appareil demande moins de mouvement. Elle est assise sur le premier champ (adresse e-mail à la connexion, nom à l'inscription) : l'assise tombe sur le haut du champ, la semelle du pied posé sur son bas, la jambe pend devant le bout droit du champ, et la saisie s'arrête 22 px avant la jambe (marge de 88 px dans ce champ). Le dessin est chargé dans un fichier à part, seulement sur la page de connexion. L'ancienne choriste (`Chorister.js`, `Chorister.css`) est supprimée. Fichiers : `src/assets/sitter.svg`, `src/components/Sitter.js`, `src/components/Sitter.css` (nouveaux).

Logo. Le logo fourni porte déjà le nom : il remplace le symbole seul et le mot écrit à côté. Le mot est recoloré aux couleurs de l'application, « My » en blanc et « Chord » en #A970FF sur fond sombre, « My » en #17171A et « Chord » en #6C14C8 sur fond clair (`src/assets/mychord-logo-dark.png`, `mychord-logo-light.png`, 360 × 291). Sur la connexion, il est seul, dans un carré de 118 px aux coins arrondis de 30 px. Dans l'en-tête, il fait 38 px de haut ; le mot « MyChord » y mesure environ 10 px, lisible mais petit.

Connexion. Le bouton « Continuer avec Google » est en place sous « Se connecter », après un séparateur « ou » ; tant que la connexion Google n'est pas branchée, il affiche « La connexion avec Google n'est pas encore configurée ». Les bulles dorées laissent place à six bulles aux couleurs des modules (violet, rose, orange, turquoise, lavande, bleu), d'opacité 0,09 à 0,13. Chacune longe les bords d'un coin à l'autre et ne traverse le centre qu'une fois par tour, brièvement ; les décalages font qu'au chargement toutes sont dans un coin ou sur un bord et que leurs passages au centre tombent à des moments différents (vers 17, 34, 45, 54, 60 et 67 s). Elles sont fixées à l'écran, si bien que l'inscription peut défiler sans les entraîner. La note « pas encore reliée au serveur » passe sous le formulaire.

En-tête. À gauche, le logo MyChord, un filet, puis le logo du chœur ; la section (Bobo, Ouaga) s'affiche brièvement sous le logo du chœur à l'arrivée sur l'accueil. À droite, la cloche des alertes avec le nombre de non lues (« 9+ » au-delà de neuf), puis le profil seul. Le compteur reprend les alertes et les lectures de la page Alertes ; marquer une alerte comme lue le met à jour aussitôt. Fichiers : `src/App.js`, `src/views/AlertsView.js` (`useUnreadAlertCount`, `countUnread`), `src/views/ShellIcons.js` (`BrandLogo`), `src/Shell.css`.

Paramètres. « À propos de MyChord » ne montre plus que le logo et la version. Le bouton de retour devient un rond de 50 px avec une flèche, dans la matière du bouton + de la barre, et n'apparaît que lorsqu'un panneau est ouvert ; il remplace aussi le lien « ← Informations » d'une page d'Informations ouverte.

Lecteur. En cinquième passe, j'avais fait alterner le toucher entre la forme ouverte et la forme réduite : la forme mini, celle qui se loge dans l'encoche, n'était plus accessible que par un petit bouton. Un toucher hors des boutons passe de nouveau par les trois formes, ouverte, réduite, mini, puis ouverte. L'étiquette « Démo » s'efface tant que le lecteur est affiché, pour ne pas passer sous la forme mini.

Listes. Les blocs de l'en-tête des listes s'empilent à 8 px d'intervalle : la recherche et les filtres « Tous » se suivent de près sans se toucher. Membres : le choix Bobo / Ouaga / Toutes devient un petit segment de 36 px de haut, sur la ligne du nombre de membres, au lieu d'une large carte sur sa propre ligne. Répertoire : bouton d'ajout ramené à 36 px. En thème clair, le bouton « Tous » actif s'affichait noir sur noir (une règle générale des boutons clairs écrasait sa couleur) ; corrigé.

Historique. Les cartes reprennent la matière des cartes de l'accueil et du répertoire : fond teinté uni avec un léger dégradé de la teinte, sans les lueurs rose et bleue, sans le liseré en dégradé, sans bordure ni ombre. La teinte suit l'activité : violet pour une répétition, orange pour un concert, turquoise pour le reste. La carte est partagée dans la longueur : la moitié haute donne le nom de l'activité en grand (25,6 px sur téléphone, graisse 800, deux lignes au plus) sur les deux tiers de la largeur, la date sur le tiers restant ; la moitié basse garde l'horaire et le lieu avec leurs compteurs, aux couleurs des anneaux de l'accueil.

Séance incomplète. Dans Chrome, l'ancien code ramenait bien l'écran au champ oublié ; je n'ai pas reproduit la panne. Il reposait sur un minuteur fixe de 2,9 s et un défilement doux, et la durée de l'animation de refus repartait de zéro à chaque nouveau rendu de la page (synchronisation, horloge de l'accueil), si bien que la croix pouvait rester affichée au-delà. Le mécanisme est rendu plus sûr : le retour au champ part au moment où la croix se referme, ou tout de suite si on la touche ; il vise la zone qui défile réellement ; si le défilement doux n'a pas abouti après 0,9 s, un saut direct le remplace ; la durée de l'animation ne repart plus à chaque rendu. Fichiers : `src/App.js` (`revealMissing`), `src/components/ValidationAnimation.js`.

Étirement. Les listes de Répertoire, Historique et Membres et les pages de partition étaient en `overscroll-behavior: contain`, qui empêche le défilement de passer à la page mais laisse l'effet d'étirement de la liste elle-même. Tout élément est désormais en `none`, dans les deux sens. Le contrôle O1 vérifie la page et chaque zone qui défile sur 22 écrans : connexion, inscription, accueil, alertes, répertoire (chant ouvert compris), membres et fiche membre, historique, feuille d'export, détail de séance, statistiques, informations (page ouverte comprise), paramètres et cinq de leurs panneaux (Apparence, Bouton +, Notifications, Le chœur et les accès, À propos), nouvelle séance, bouton +. Sur un vrai téléphone, l'effet natif dépend aussi du cadre qui affiche l'application : l'APK le coupe déjà (`OVER_SCROLL_NEVER`), mais l'aperçu ouvert dans l'application Claude est affiché dans un cadre que la page ne contrôle pas.

Version 4.7.0 (code de version Android 3). Pas d'APK ni de ZIP pour cette passe, à la demande ; la livraison passe par l'aperçu.

### Contrôles de la sixième passe

Parcours `p6/run.js` (Playwright, téléphone de 390 × 844 px, écran tactile), sur le build local puis sur le build publié.

| Code | Contrôle | Résultat |
|---|---|---|
| L1 | Connexion : logo seul, carré de 118 px, coins de 30 px, plus de mot écrit à côté | Réussi |
| L2 | Choriste assise sur le champ e-mail : assise à 1 px du haut du champ, pied posé au ras du bas | Réussi |
| L3 | Pied et notes animés | Réussi |
| L4 | Adresse longue saisie : la zone de saisie s'arrête avant la jambe (283 px contre 305 px) | Réussi |
| L5 | Six bulles aux couleurs de l'application, opacité au plus 0,13, trajets d'un coin à l'autre | Réussi |
| L6 | Au chargement, toutes les bulles sont dans un coin ou sur un bord | Réussi |
| L7 | Bouton Google présent, message « pas encore configurée » | Réussi |
| L8 | Inscription : choriste assise sur le champ du nom | Réussi |
| H1 | En-tête : logo MyChord seul, logo du chœur juste après | Réussi |
| H2 | Cloche avec compteur, puis profil | Réussi |
| H3 | La cloche ouvre les Alertes ; compteur égal aux « Non lues » (6) | Réussi |
| H4 | « Tout marquer comme lu » : le compteur disparaît | Réussi |
| R1 | Répertoire : filtres à 8 px de la recherche | Réussi |
| P1 | Lecteur : ouvert, réduit, mini, puis ouvert, au toucher | Réussi |
| P2 | Forme mini centrée sur une encoche simulée (150 × 40 px) | Réussi |
| M1 | Membres : segment de section de 36 px sur la ligne du compteur | Réussi |
| M2 | Membres : en-tête de 142 px, filtres à 8 px de la recherche, page sans défilement | Réussi |
| C1 | Historique : fond teinté uni, ni lueur, ni liseré, ni bordure, ni ombre | Réussi |
| C2 | Titre à 25,6 px, graisse 800, sur la moitié haute, deux tiers de la largeur | Réussi |
| C3 | Historique : filtres à 8 px de la recherche | Réussi |
| B1 | Informations : retour rond sur une page ouverte, absent sinon | Réussi |
| S1 | Paramètres : pas de bouton retour sans panneau ouvert | Réussi |
| S2 | À propos : le logo et « Version 4.7.0 », rien d'autre | Réussi |
| S3 | Bouton retour : rond de 50 px, flèche, sans texte | Réussi |
| F1 | Séance incomplète : après la croix, le champ « Type d'activité » revient à 128 px du haut | Réussi |
| F2 | Croix touchée plus tôt : le retour suit aussitôt | Réussi |
| O1 | `overscroll-behavior: none` sur la page et chaque zone qui défile, 22 écrans | Réussi |
| E1 | Aucune erreur dans la console | Réussi |
| V1 | Même parcours sur le build publié (chemins relatifs) | Réussi, 28/28 |
| V2 | Aperçu dans le visualiseur d'artefacts : connexion puis accueil de la démo | Réussi ; deux refus 403 sur le service worker, propres au visualiseur |
| T9 | Tests serveur, tests client (teinte des cartes, formes du lecteur, compteur de la cloche ajoutés), build | Réussi : 79/79, 19/19, aucun avertissement |
| A5 | Sur téléphone : étirement, retour au champ oublié, forme mini dans une vraie encoche | Non vérifiée — configuration/appareil requis |

Captures : `validation/captures/v6-connexion.png`, `v6-inscription.png`, `v6-accueil.png`, `v6-historique.png`, `v6-historique-clair.png`, `v6-membres.png`, `v6-lecteur-mini.png`, `v6-lecteur-encoche.png`, `v6-a-propos.png`, `v6-retour-rond.png`, `v6-champ-manquant.png`.

## Septième passe : défilement réparé, bouton +, accueil

Défilement. Depuis la sixième passe, l'application ne défilait presque plus au doigt : Paramètres restait figé (« Se déconnecter » sous la barre sur un écran court), certaines listes descendaient puis ne remontaient plus, d'autres ne bougeaient pas du tout, selon l'endroit où le doigt se posait. La faute vient de ma règle anti-étirement de la sixième passe, `overscroll-behavior: none` posée sur tous les éléments. Chrome traite comme zone de défilement tout élément dont le débordement n'est pas visible, même s'il n'a rien à faire défiler : le conteneur `.App` (en `overflow-x: hidden`, ce qui passe son axe vertical en `auto`), chaque texte coupé par des points de suspension, les rangées de filtres. Avec la règle, un tel conteneur garde le geste pour lui au lieu de le transmettre à la liste ou à la page. Le contrôle O1 de la sixième passe ne lisait que les styles : il trouvait tout conforme justement parce que la règle fautive était partout. La règle ne reste plus que là où elle sert : la page (`html`, `body`), les listes (`.mc-scroll`), les pages de partition (`.mc-sv-pages`) et le conteneur extérieur des feuilles et fenêtres (`.mc-sheet`, `.modal-content`, `.mc-fab-sheet`). Les zones intérieures (`.mc-sheet-body`, `.modal-body`) défilent librement dans les deux sens et passent la main à leur conteneur à leurs bouts. Page, listes et feuilles restent donc sans étirement, et l'APK coupe toujours l'effet natif (`OVER_SCROLL_NEVER`). Fichiers : `src/App.css`, `src/ListPages.css`, `src/Shell.css`.

Nouveau test au doigt (`p7/scroll.js`). Il envoie de vrais événements tactiles (début, déplacements, fin) par le même chemin qu'un doigt, gestionnaires de l'application compris. Le geste de défilement « tactile » synthétique des outils de développement ne fait rien dans Chrome sans écran : je l'ai vérifié sur une page témoin vide. Sur 20 écrans (inscription, accueil, alertes, répertoire et chant ouvert, membres et fiche, historique, export et détail de séance, statistiques, informations et page ouverte, paramètres et cinq panneaux, nouvelle séance), le test fait un glissé vers le bas puis vers le haut depuis quatre points, puis huit glissés jusqu'en bas et huit jusqu'en haut. Il tourne à 390 × 844 et à 360 × 640. Un premier passage témoin sur 13 de ces écrans distingue les deux versions précédentes. La 4.6.0 défile partout. La 4.7.0 bloque sur les 11 écrans qui ont de quoi défiler : neuf ne bougent pas, Membres et Historique descendent puis ne remontent plus. En 4.8.0, chaque écran va jusqu'en bas et revient en haut, sur les deux tailles et sur les fichiers embarqués dans l'APK. Les seuls glissés sans effet sont ceux posés sur une fiche membre ou une feuille d'export ouverte, dont la liste derrière ne doit pas bouger. Sur le petit écran, une fois en bas des Paramètres, « Quitter la démo » finit à 500 px et la barre commence à 562 px.

Le contrôle O1 est réécrit : la page et chaque zone qui défile vraiment doivent être protégées de l'étirement (elles-mêmes ou leur conteneur de feuille), et aucun conteneur qui ne défile pas ne doit porter la règle. Sur la 4.7.0, il échoue dès la page de connexion.

Bouton +. Le choix de l'action s'ouvrait bien par un appui long, mais le bouton passait au-dessus du voile : un appui court lançait l'action (une nouvelle séance) derrière le choix encore ouvert, un second appui long le rouvrait, et un toucher sur la barre changeait de page sans le fermer. Désormais, le voile passe au-dessus de la barre et le bouton + au-dessus du voile. Choix ouvert, un appui sur + le referme sans lancer l'action, qu'il soit court ou long ; le menu contextuel qu'Android ajoute à l'appui long ne compte qu'une fois. Un toucher n'importe où ailleurs le referme sans déclencher ce qui est dessous. Choisir une option la prend et referme, comme avant. Fichiers : `src/App.js` (`fabDown`, `fabContext`, `fabClick`), `src/Shell.css`.

Accueil. L'indication brève sous le logo du chœur dit « Section de Bobo » ou « Section de Ouaga », au même endroit et avec la même animation (« Bobo section » en anglais). Dans la salutation, le titre était un conteneur flex : dès que la ligne se coupait, le bloc de texte prenait toute la largeur et rejetait l'icône au bord droit. Le titre redevient du texte courant ; le prénom et l'icône forment un bloc insécable, l'icône à 0,18 em du prénom et à la taille d'une capitale. L'écart mesuré est de 7 px pour « Al », « Karl » et « Maximilien-Emmanuel », ce dernier passant seul à la ligne avec son icône. Le soir et la nuit, le croissant pointu laisse place à une pleine lune ronde, lavande (#B9A6FF), avec quatre cratères violets et une petite étoile orange qui scintille doucement ; le scintillement s'arrête si l'appareil demande moins de mouvement. Le soleil ne change pas. Fichiers : `src/views/HomeParts.js` (`HomeTitle`, `sectionHint`, `HomeDayIcon`), `src/App.js`, `src/i18n.js`, `src/Shell.css`.

Version 4.8.0 (code de version Android 4). Livrables construits : APK `bf.mychord.app` (6,9 Mo, signée avec la clé de test), installeur Windows NSIS (5,9 Mo, compilé depuis Linux), paquet Debian (5,1 Mo), AppImage (84 Mo) et dossier web. Le morceau `abobolais_mignon.mp3` n'est dans aucune application.

### Contrôles de la septième passe

| Code | Contrôle | Résultat |
|---|---|---|
| D1 | Test au doigt, 390 × 844, 20 écrans : jusqu'en bas et retour en haut, glissés depuis quatre points par écran | Réussi |
| D2 | Même test à 360 × 640 | Réussi |
| D3 | Même test sur les fichiers embarqués dans l'APK, 360 × 640 | Réussi |
| D4 | Paramètres sur petit écran : « Quitter la démo » au-dessus de la barre une fois en bas (500 px contre 562 px) | Réussi |
| D5 | Témoins sur 13 écrans : la 4.6.0 défile partout, la 4.7.0 bloque sur les 11 qui ont de quoi défiler | Réussi (le test distingue les versions) |
| O1 | Page et zones qui défilent protégées de l'étirement, aucun conteneur immobile qui bloque le doigt, 22 écrans | Réussi ; échoue sur la 4.7.0 |
| S1 | Indication « Section de Bobo », animation inchangée | Réussi |
| G1 | Salutation : l'icône à 7 px après « Karl », sur la même ligne | Réussi |
| G2 | Prénoms « Al » et « Maximilien-Emmanuel » : 7 px, même ligne | Réussi |
| G3 | À 21 h, pleine lune ronde (disque et cratères) | Réussi |
| F1 | Appui long sur + : le choix s'ouvre | Réussi |
| F2 | Nouvel appui long : il se referme, sans action | Réussi |
| F3 | Choix ouvert, appui court sur + : il se referme, pas de nouvelle séance | Réussi |
| F4 | Choix ouvert, toucher sur la barre : il se referme, la page ne change pas | Réussi |
| F5 | Choix ouvert, toucher sur la page : il se referme | Réussi |
| F6 | Choisir « Ajouter un chant » : le + en prend l'icône et le choix se referme | Réussi |
| F7 | Choix fermé, appui court : l'action choisie se lance | Réussi |
| E2 | Aucune erreur dans la console | Réussi |
| V3 | Parcours de la sixième passe (O1 réécrit compris) sur la 4.8.0 | Réussi, 28/28 |
| T10 | Tests serveur, tests client (indication de section, salutation, lune ajoutés), build | Réussi : 79/79, 23/23, aucun avertissement |
| A6 | APK : `bf.mychord.app` 4.8.0, code 4, signature valide, fichiers web identiques au build, sans le morceau exclu | Réussi |
| A7 | AppImage lancée dans un écran virtuel : accueil de la 4.8.0 | Réussi |
| A8 | Sur un vrai téléphone (défilement, appui long sur +) et sur un vrai PC Windows | Non vérifiée — configuration/appareil requis |

Captures : `validation/captures/v7-accueil-jour.png`, `v7-accueil-soir.png`, `v7-salutation-prenom-long.png`, `v7-bouton-plus-choix.png`, `v7-deconnexion-petit-ecran.png`.

## Aperçu

Version web sans serveur, publiée en artefact privé et mise à jour avec la septième passe : elle s'ouvre sur la page de connexion, et le lien « Compte démo » donne accès aux données fictives. https://claude.ai/artifact/8RCWEUr2JXXGZvEne7gFyL

J'en ai retiré le fichier audio `abobolais_mignon.mp3`, dont je ne peux pas vérifier les droits : le chant de démonstration correspondant ne se lit donc pas dans l'aperçu. Le service worker n'est pas actif dans ce cadre ; le mode hors ligne se teste sur le build local.

## Commandes principales

```
npm ci --legacy-peer-deps            # racine puis server/
npm ci                               # racine puis server/, après ajout des .npmrc
cd server && npm test                # 79/79
CI=true npm test -- --watchAll=false # 23/23 (septième passe)
npm run build                        # réussi ; 5 avertissements en première passe, aucun après la seconde
cd server && npx wrangler d1 migrations apply mychord --local
cd server && npx wrangler dev --port 8787
REACT_APP_API_URL=http://localhost:8787 npm start
npm audit                            # racine puis server/, avec et sans --omit=dev
cd server && npm audit fix             # seconde passe, sans --force : 0 vulnérabilité
REACT_APP_API_URL= PUBLIC_URL=. npm run build   # troisième passe : APK de démonstration
npx cap sync android
cd android && MYCHORD_DEMO=1 ./gradlew assembleDebug   # troisième passe, réglage retiré depuis
cd android && ANDROID_HOME=/opt/android-sdk ./gradlew assembleDebug   # cinquième passe : APK de test 4.6.0
```

Les parcours E2E ont été joués avec des scripts Playwright contre l'API locale et le build de production servi en local.
