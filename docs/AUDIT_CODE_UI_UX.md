# Audit de correspondance MyChord — 1er décembre 2026

Cet audit est un premier repérage structurel, pas une inspection exhaustive de chaque interaction ni un test d'exécution.

## Structure repérée
- `src/App.js` : composant principal, états, authentification, membres, sessions, pointage, navigation et vues.
- `src/App.css` et plusieurs feuilles CSS de retouches : base de style actuelle.
- `src/components/` : AuthScreen, RepertoireView, AdminManager, SingleOrgManager, PendingApprovalScreen, ConnectionStatus, PWAInstallPrompt, PreviewExperience et ValidationAnimation.
- `src/firebase/` : modules d'authentification, base, offline et notifications encore référencés.
- `src/core/localStore.js` : fondation IndexedDB préparatoire; son intégration complète et son usage réseau restent à vérifier.

## Correspondance grossière
- Vues principales existantes repérées dans `App.js`: home, newSession, members, history, stats, repertoire, settings.
- Plusieurs destinations décidées (Alertes, Informations, fiche membre complète, catégorie Informations) ne sont pas encore identifiées comme vues autonomes implémentées; leur existence et leur profondeur doivent être vérifiées pendant l'implémentation.
- Au checkpoint 03, la navigation legacy était encore en place. Le checkpoint 04 applique une première tranche du nouveau shell flottant (quatre accès, menu modules et bouton + séparé), à valider en exécution.
- Détail de séance et modals existants: présence de `selectedSession` et modal de détails, mais le rendu et les actions doivent être comparés point par point à la décision validée.
- Pointage: contrôles existants et ajustement récent des libellés; refonte des cartes compactes et règles de validation à vérifier.

## Risques et précautions
- Conserver les fonctions existantes, les données et l'authentification pendant les lots de refonte.
- Pas de retrait Firebase sans migration fonctionnelle, tests de permissions, offline et restauration.
- L'ancienne navigation sidebar et la navigation basse peuvent présenter des destinations redondantes : refactorer progressivement, sans suppression non vérifiée.
- Dépendances non installées dans le runtime au moment de l'audit; build et tests non exécutés.

## Ordre recommandé
1. Cartographier les composants et handlers précis, y compris permissions.
2. Refactorer le shell navigation en premier, puis test de chaque destination.
3. Refondre et valider les vues, en conservant les fonctions métier.
4. Implémenter offline-first, backend Cloudflare, sécurité et tests après cadrage des modèles et API.


## Mise à jour checkpoint 04
La première tranche du shell de navigation est maintenant appliquée dans `src/App.js` et `src/App.css`. L ancienne sidebar est neutralisée par CSS. Les modules Alertes et Informations sont pour le moment des placeholders. Le build n a pas été exécuté : installation des dépendances npm a expiré dans le runtime. Les pages restent à refondre une par une.

## Mise à jour — checkpoint 05
- Accueil: première tranche de refonte visuelle appliquée dans `src/App.js` et `src/App.css`: bloc de bienvenue, trois cartes indicatrices (membres, séances, participation calculée), accès rapides et adaptation mobile.
- Calcul participation: comptage des statuts de présence réellement enregistrés, avec tiret si aucun pointage enregistré.
- Cette tranche n'a pas été exécutée dans un build ni vérifiée en navigateur; elle doit être considérée comme appliquée au code mais non testée.
