# MyChord — suivi de refonte

## Point de sauvegarde 04 — première implémentation de navigation (1er décembre 2026)
- Révision de `SPEC_UI_UX_MYCHORD.md` : correction des anciennes sections contradictoires, notamment la navigation générale.
- Les validations de navigation, fiche membre, détail de session et détail chant sont maintenant explicitement référencées et verrouillées.
- Document consolidé : sections des écrans validés, direction Cloudflare cible, audit du code, lots de travail, distinction conception/implémentation/tests.
- Audit de structure : React existant, composants et vues actuels repérés; Firebase est encore présent et la base IndexedDB préparatoire n'est pas intégrée.
- Pointage : libellés de défaut alignés (Présent/À l'heure, Absent/justifié par défaut, Non justifié en option), refonte visuelle complète non faite.
- Première tranche UI appliquée : ancienne sidebar verrouillée/masquée, navigation flottante à 4 accès (Accueil, Historique, Membres, Modules), extension en grille pour Répertoire/Statistiques/Alertes/Informations/Paramètres, bouton + indépendant et accueil avec salutation dynamique selon l’heure.
- Alertes et Informations sont des placeholders visuels, pas encore des pages finalisées. Les autres pages ne sont pas encore intégralement refondues.

## Prochain lot d’implémentation
1. Refonte de l’accueil (structure, cartes, actions et présentation).
2. Refonte de l’Historique et des cartes de séances.
3. Refonte Membres et profil membre.
4. Refonte fiche de session et pointage.
5. Répertoire, fiche chant et mini-player.
6. Statistiques, Alertes, Informations et Paramètres.
7. Vérifications visuelles/fonctionnelles et checkpoints ZIP. Le chantier backend reste séparé, sans retirer Firebase tant que son remplacement n’est pas testé.

## Limites du checkpoint
- Installation `npm ci` a expiré; build React et tests automatisés non exécutés. Validation visuelle sur navigateur non effectuée.
- Le shell de navigation et la salutation dynamique sont modifiés, mais il ne s’agit pas encore d’une refonte visuelle complète des pages.

## Point de sauvegarde 05 — accueil, première tranche visuelle (1er décembre 2026)
- Accueil remanié en dashboard visuel: bloc de bienvenue, en-tête chœur, cartes Membres/Sessions/Participation enregistrée et accès rapides Nouvelle session/Répertoire.
- Participation enregistrée est calculée à partir des statuts `present` comparés aux statuts d'assistance effectivement enregistrés dans les séances; aucune donnée enregistrée affiche `—`.
- CSS responsive ajouté pour une présentation en cartes sur mobile et grand écran; adaptations thème clair.
- Refonte UI/UX encore incomplète: lot Accueil en première tranche, et non validation visuelle finale. Les autres pages restent à réaliser.
- `npm ci --ignore-scripts --no-audit --no-fund` a été tenté mais a expiré; aucun build/test React ni test navigateur n'a pu être exécuté.

## Point de sauvegarde 06 — Historique, première tranche visuelle (1er décembre 2026)
- Réorganisation visuelle de l'en-tête Historique, indication du nombre de séances et description.
- Ajout d'une recherche activité/lieu et filtre temporel (toutes, 30 jours, 90 jours, année en cours).
- Cartes compactées : date et activité dominantes, informations heure/lieu, quatre indicateurs sur une rangée (présences à l'heure, retards, justifiées, non justifiées).
- Export Excel/PDF et ouverture de la fiche de session conservés.
- Première tranche de code appliquée, à valider visuellement; build/test non encore exécutés.

## Refonte en cours — Membres (lot pour ZIP 07)
- Vue membres restructurée : en-tête et total, recherche par nom, filtre rapide Tout/Soprano/Alto/Ténor/Basse, groupes avec compteur.
- Lignes compactes avec avatar/photo ou initiales, nom, pupitre/section et accès au profil par clic.
- Action de suppression maintenue et isolée du clic de ligne; ajout membre conservé.
- CSS responsive ajouté. Cette tranche n'est pas encore testée en navigateur/build.

## Refonte en cours — Profil et fiche de session (lot 07)
- Profil membre : présentation visuelle avec photo/initiales, pupitre/section, contact direct téléphone et WhatsApp, informations en grille, édition étendue incluant section et adresse/quartier.
- Fiche session : résumé supérieur enrichi et compteurs de statut, participant avec avatar/initiales et pupitre.
- Fonctionnalités existantes de mise à jour et consultation préservées; tests de build et navigateur encore en attente.

## Refonte en cours — Répertoire (lot 07)
- En-tête synthétique, total des chants, texte d'accompagnement, recherche conservée.
- Filtres rapides Tous/Partitions/Audio ajoutés, expansion des cartes, pistes, PDF et actions administrateur préservés.

## Refonte en cours — Statistiques (lot 07)
- En-tête clarifié, description et nombre de sessions.
- Indicateurs existants et classement assiduité préservés, avec styles de cartes et rangs compactés.

## Suite du lot 07 — Alertes, Informations et Paramètres
- Centre Alertes : présentation en-tête et cartes synthétiques; aperçu des séances récentes et demandes d'adhésion en attente pour les administrateurs, avec accès aux détails et à la gestion.
- Informations : grille de quatre rubriques (Annonces, Organisation, Documents, Vie du chœur), sélection de rubrique et aperçu de contenu. Le stockage/éditeur des publications reste à construire dans la phase fonctionnelle.
- Paramètres : densité, espacement, largeur et responsive ajustés en conservant les fonctions existantes (organisation, profil, demandes, gestion administrateurs, fonds, etc.).
- Aucune validation visuelle ou build disponible à ce stade (dépendances non installées dans ce dossier).

## Phase de consolidation — audit statique initial (1er décembre 2026)
- Base d'audit : ZIP n°07 extrait et fichiers source inspectés.
- Navigation flottante (4 accès principaux, 5 modules secondaires, bouton +) repérée; ancienne sidebar masquée par règle CSS finale, styles hérités à nettoyer/contrôler.
- Membres : filtres/recherche, ouverture de modale profil, action suppression distincte identifiés.
- Historique : filtres/recherche, consultation détails et export repérés.
- Alertes et Informations sont encore des structures essentiellement placeholders; alertes ne sont pas un système complet et Informations ne possède pas encore de stockage/éditeur.
- Paramètres : fonctionnalités historiques conservées dans la vue.
- Compilation, navigateur et responsive restent non vérifiés. Aucun build ne peut être affirmé.
- Rapport détaillé ajouté dans `AUDIT_CONSOLIDATION.md`.

## Consolidation groupée — contrôles statiques et correction (1er décembre 2026)
- Contrôles regroupés sur navigation, membres/profils, sessions/pointage, modules, responsive et stabilité.
- Correction du test de pointage : les statuts `undefined` ne sont plus considérés comme renseignés; test de complétude exige `!== null && !== undefined`.
- CSS responsive et principaux contrôles d'interface repérés; validation visuelle réelle non effectuée.
- `npm ci --no-audit --no-fund` a expiré; build/tests non exécutés.
- Rapport complété dans `AUDIT_CONSOLIDATION.md`.

## Stabilisation ciblée — suite checkpoint 09 (1er décembre 2026)
- Corrigé deux mises à jour d'état React en utilisant des mises à jour fonctionnelles : ajout d'une session hors-ligne (`setSessions(prev => ...)`) et saisie des commentaires de pointage (`setComments(prev => ...)`), pour éviter les risques de valeurs d'état obsolètes.
- Relecture ciblée des validations et flux de pointage; les statuts incomplets restent bloqués à l'enregistrement.
- Tentative supplémentaire de `npm ci --no-audit --no-fund --prefer-offline`, expirée au délai disponible; aucun build ni test en navigateur certifié.

### Consolidation — checkpoint 11
- Stabilisation des opérations de modification et suppression de membre (state optimiste et cache local offline).
- À vérifier lors de tests runtime : erreurs réseau/rollback, file de synchronisation et propagation Firebase.

## Consolidation groupée — checkpoint 12 en préparation (1er décembre 2026)
- Passe groupée couvrant navigation/modules, membres/cache offline, sync partielle, sessions/pointage, historique/export et responsive.
- Correction du nettoyage offline : préserver les entrées dont les actions restent en attente après une sync partiellement réussie.
- Correction de l'actualisation du cache organisation en mode hors-ligne après modification ou suppression d'un membre.
- Correction mineure de contrôle doublonné de confirmation lors du retrait d'un fond personnalisé.
- Pas de ZIP intermédiaire prévu : archive produite après la passe groupée.
- Build et tests navigateur non exécutés, npm ci étant précédemment bloqué par timeout.

## Point de sauvegarde 13 — build réel, tests navigateur et alignement spec (1er décembre 2026)
- Cause réelle des échecs `npm ci` identifiée (lockfile désynchronisé) et corrigée; premier build réussi après correction d'une URL CSS.
- Vues Membres, Historique, Statistiques, Alertes, Informations et Paramètres réécrites en composants (`src/views/`), `App.js` passe de 2 265 à environ 1 900 lignes.
- Onze bugs corrigés, dont un doublon de membre en ligne et une injection HTML dans l'export PDF. Détail dans `AUDIT_CONSOLIDATION.md`.
- Tests : build, ESLint, 7 tests unitaires, parcours Playwright (appui long, modification, suppression, ajout, pointage complet, détail et suppression de séance, navigation depuis les alertes, feuille Informations, thème clair).
