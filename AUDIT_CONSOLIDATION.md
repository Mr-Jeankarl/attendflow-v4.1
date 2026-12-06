# MyChord — Audit de consolidation (phase A)

Date: 1 décembre 2026  
Base: ZIP sécurisé n°07  
Statut: audit statique initial, non exécuté dans navigateur

## Vérifications réalisées
- Archive source ouverte et fichiers du projet repérés.
- Navigation flottante : quatre accès principaux (Accueil, Historique, Membres, Modules), grille de cinq modules secondaires et bouton + indépendant repérés dans `src/App.js`.
- Ancienne sidebar et bouton de verrouillage : rendus présents dans l'ancien JSX mais masqués via règle CSS finale (`.sidebar, .sidebar-lock-btn, .sidebar-overlay { display:none !important; }`). Des styles hérités demeurent et seront examinés lors de la consolidation CSS.
- Membres : recherche/filtre et regroupement présents; clic sur une ligne ouvre la modale de profil (`MemberDetailsModal`); action de suppression séparée avec propagation stoppée.
- Historique : recherche et filtre temporel présents; export PDF/Excel et consultation de fiche présents dans le code.
- Alertes et Informations : sections affichées conditionnellement hors du bloc `<main>` principal; leurs fonctions restent principalement informatives/placeholder et ne constituent pas encore un système complet de notifications ou de publications.
- Paramètres : la vue conserve des fonctions historiques (organisation, gestion des demandes, compte, fonds d'écran, administrateurs et suppression selon permissions).

## Limites et points à tester
1. Compilation JSX et build React non vérifiés: dépendances du projet non installées et aucun parseur JSX disponible dans l'environnement d'audit.
2. Test navigateur non effectué: positionnement réel, scroll, chevauchement de la navigation et modales restent à vérifier.
3. Tests interactionnels à faire: clavier sur liste de membres, modales, filtres, navigation, pointage, sauvegardes, exports, actions admin et hors-ligne.
4. Responsive à tester sur dimensions téléphone, tablette et desktop.
5. Les permissions, erreurs réseau, stockage local et synchronisation nécessitent des tests, et ne sont pas certifiés par cette analyse statique.

## Résultat provisoire
L'audit statique confirme la présence de plusieurs éléments et interactions dans le code, mais ne permet pas de certifier leur bon fonctionnement. Le lot de consolidation doit poursuivre par des contrôles plus ciblés et corriger les problèmes démontrés, sans modifier les décisions UI/UX verrouillées.

## Consolidation groupée — contrôles statiques (1er décembre 2026)

### Navigation
- Contrôlé statiquement : quatre accès principaux, extension cinq modules, bouton + distinct, fermeture de l'extension lors de la sélection d'un module.
- Ancienne sidebar et overlays associés masqués par CSS; pas de suppression du code historique pour préserver les fonctions encore utilisées.
- Le positionnement demeure à confirmer en rendu réel, particulièrement sur largeur mobile et avec les safe areas.

### Membres / profils
- Recherche et filtre par pupitre présents; sélection de membre et action contextuelle de suppression présentes.
- Modale profil existante; actions de contact et données personnelles à tester en rendu réel.
- Les interactions clavier de la liste méritent une validation manuelle (Enter/Space et éléments interactifs imbriqués).

### Sessions / pointage
- Validation des champs activité, lieu et heure de début; heure de fin facultative avec calcul de défaut.
- **Correction effectuée :** le contrôle de pointage complet vérifie désormais que le statut est différent de `null` et de `undefined`. Le test précédent `!== null` seul laissait passer un statut absent (`undefined`).
- Le statut Présent définit la ponctualité par défaut à `on_time`; le choix Retard reste distinct. Commentaires optionnels pour les absences.
- Le filtre des membres éligibles et l'intégralité du flux de sauvegarde nécessitent des tests avec jeu de données et navigateur.

### Historique / modules
- Recherche, période, consultation détail et exports repérés dans le code.
- Répertoire, statistiques, alertes, informations et paramètres présents; plusieurs modules restent des structures UI ou des fonctions héritées, non une validation complète du comportement.

### Responsive / stabilité
- Règles CSS adaptatives pour navigation, accueil, membres, profil, détail séance, modules et paramètres repérées.
- Responsive visuel non certifié faute d'exécution navigateur.
- Tentative `npm ci --no-audit --no-fund` : interrompue par timeout. Aucun build ni test React ne peut être revendiqué.

## Résultat
La consolidation statique a permis de corriger un défaut de validation du pointage. Les autres contrôles ci-dessus restent des constats de code, et les vérifications de runtime, build et appareil restent à réaliser dans un environnement disposant des dépendances.

## Stabilisation ciblée — suite checkpoint 09 (1er décembre 2026)
- Deux mises à jour d'état ont été sécurisées contre les closures potentiellement obsolètes : l'ajout de session hors-ligne et la mise à jour des commentaires de pointage utilisent désormais des callbacks fonctionnels React.
- La validation du pointage exige toujours une valeur présente pour chaque membre initialisé dans la liste de pointage.
- Nouvelle tentative d'installation des dépendances avec `npm ci --no-audit --no-fund --prefer-offline` : timeout. Aucun test de compilation ou de rendu n'est revendiqué.

## Stabilisation n°11 — opérations membres optimistes
- Correction de l'affichage immédiat lors de la modification d'un membre : mise à jour du state React avant/avec l'opération de persistance.
- En mode hors ligne, mise à jour aussi de l'entrée correspondante dans `offline_members` et ajout de l'opération à la file de synchronisation.
- Correction de la suppression : retrait immédiat du membre de la liste et nettoyage de `offline_members` avant l'envoi (ou la mise en file) de la suppression.
- Limite : ces corrections restent à valider en exécution; la gestion de rollback en cas d'échec de l'opération réseau n'est pas encore ajoutée.

## Consolidation groupée — passe suivante (1er décembre 2026)
- **Navigation/modules :** vérification statique des destinations principales et de l'ouverture/fermeture du menu secondaire; structure existante préservée. Les modules Informations et Alertes restent partiellement provisoires.
- **Membres/profils :** state React mis à jour de façon fonctionnelle à l'ajout; cache organisation offline actualisé pour édition/suppression afin de ne pas restaurer une copie obsolète au redémarrage.
- **Synchronisation/offline :** correction du nettoyage après synchronisation partielle. Les copies locales ne sont plus effacées en bloc; les IDs encore présents dans les actions en attente sont conservés. Cela réduit le risque de perdre les données d'opérations qui échouent lors d'une sync partielle.
- **Sessions/pointage :** validations et changements d'état fonctionnels précédemment sécurisés; l'association des IDs temporaires aux membres lors de la sync est présente dans le mécanisme de file. Tests runtime encore nécessaires.
- **Historique/exports :** lecture statique des recherches, filtres, détails et exports. Les données historiques des membres supprimés et les exports sur grands volumes restent à tester.
- **Responsive/stabilité :** inspection statique des styles et éléments de navigation. Aucun test navigateur, appareil ou compilation ne peut être attesté faute de dépendances installées (installation npm précédemment expirée).

## Stabilisation n°13 — build, tests navigateur et alignement sur la spec (1er décembre 2026)

### Environnement
- `npm ci` échouait parce que `package-lock.json` n'était plus synchronisé avec `package.json` (erreur EUSAGE), et non à cause d'un délai réseau. Après `npm install`, le fichier est resynchronisé et `npm ci --dry-run` passe.
- Premier build : échec réel. `src/ReferencePolish.css` référençait `/assets/default_bg_*.jpg` en URL absolue, que webpack tente de résoudre comme module. Règles retirées (le fond par défaut est déjà posé en style inline par `App.js`).
- Vérifié : `npm run build`, ESLint (0 erreur, 0 avertissement), `CI=true npm test` (7 tests, `src/views/utils.test.js`), parcours Playwright en mode démo sur iPhone 13 émulé et en 1280 × 800.

### Bugs corrigés
- Ajout de membre en ligne : l'ajout local s'ajoutait à celui de l'abonnement Firebase, d'où un doublon avec un identifiant `demo_` jusqu'au rafraîchissement suivant.
- Export PDF : les noms, lieux et commentaires étaient injectés sans échappement dans la fenêtre d'impression (injection HTML possible). Contenu échappé, fenêtre bloquée signalée.
- Statistiques par pupitre : un membre sans statut enregistré était compté absent, contrairement à la règle de la spec et au calcul par membre. Calcul désormais fondé sur les seuls statuts enregistrés.
- Historique : tri par ordre d'ajout au lieu de la date; message « aucun résultat » ignorant le filtre de période.
- Détail de séance : les membres supprimés disparaissaient de la fiche; ils apparaissent comme « Ancien membre ». Exports et suppression de séance ajoutés.
- Membres : le bouton « ⋯ » lançait directement la suppression. Il ouvre maintenant le menu contextuel (Modifier, Appeler, WhatsApp, Supprimer avec double confirmation).
- Paramètres : la liste des demandes d'adhésion apparaissait deux fois.
- Alertes et Informations étaient rendues hors du `<main>`, sans la marge réservée à la navigation flottante.
- Fenêtres modales sous la barre de navigation (z-index), menus contextuels et feuilles masqués par le contexte d'empilement des vues (rendus désormais dans un portail).
- Thème clair : textes blancs sur cartes blanches à l'accueil, libellés de navigation et de modules illisibles.
- Animation de validation : dépendait de lottie.host et d'un WASM sur CDN, donc vide hors ligne. Remplacée par une animation SVG locale; dépendance `@lottiefiles/dotlottie-react` retirée (bundle JS −36 ko gzip).

### Alignement sur la spec (code dans `src/views/`)
- Membres : liste compacte par pupitre, filtres Tout/Soprano/Alto/Ténor/Basse et menu « … » ancré pour Instrumentistes et Maître de chœur, appui long et bouton « ⋯ » vers le menu contextuel, ajout réservé aux administrateurs.
- Historique : regroupement par mois, cartes avec date, heures, activité, lieu et rangée de quatre mini-blocs libellés (Présents, Retards, Justifiées, Non justifiées).
- Statistiques : sélecteur de période, quatre indicateurs, évolution par séance, répartition des statuts, assiduité par pupitre, classement compact (5 puis « voir tout »).
- Alertes : compteurs non lues / ce mois, filtres Tout / Non lues / Importantes, regroupement chronologique, marquer lu et tout marquer lu, navigation vers l'écran concerné. Alertes dérivées des données (séances récentes, anniversaires à 7 jours, demandes d'adhésion, suivi d'assiduité neutre et anonyme pour les administrateurs). L'état « lu » est stocké sur l'appareil.
- Informations : grille 2 × 2 avec compteur et aperçu, page de catégorie, appui long vers une feuille défilante avec « Ouvrir toutes les… », section Dernières informations et page « Voir tout » avec recherche et filtre. Les données lues sont `organization.information`; aucun éditeur, aucune écriture (phase D).
- Paramètres : quatre cartes teintées (Compte, Préférences, Application, Déconnexion), chaque ligne ouvrant un panneau qui reprend les fonctions existantes (profil, thème et fonds, notifications, synchronisation, organisation, demandes, administrateurs, zone sensible, à propos).
- Répertoire : indicateurs discrets PDF/Audio, menu contextuel (appui long ou « ⋯ ») au lieu des boutons d'édition et suppression permanents, cartes contenues dans la largeur.
- Accueil : « Bienvenue », prénom capitalisé, anneau de participation, placeholder « logo » remplacé par « MyChord ». Marque MyChord dans le manifeste PWA, le titre et l'invite d'installation.
- Ancienne sidebar supprimée du JSX (elle était masquée en CSS depuis le checkpoint 04).

### Restes connus
- Écran de pointage : fonctionnel et validé (champs obligatoires, statut pour chaque membre, ponctualité par défaut), mais sa refonte visuelle (cartes compactes) reste à faire. Seule la couleur des absences justifiées a été alignée sur le violet de la spec.
- Mini-lecteur flottant du Répertoire : absent.
- Aucun test avec Firebase réel : hors-ligne, file de synchronisation, authentification, approbations, envois de fichiers.
- `xlsx` 0.18.5 porte des vulnérabilités connues côté lecture de fichiers; l'application ne fait qu'écrire des classeurs, le risque est faible mais la bibliothèque devra être remplacée ou mise à jour.
- Le mode aperçu (`?preview=1`, `PreviewExperience`) garde une autre maquette (fond clair, or et bleu) qui ne suit pas cette spec.
- `src/App.css` (3 400 lignes) contient beaucoup de règles mortes héritées; à purger avec une vérification visuelle écran par écran.
