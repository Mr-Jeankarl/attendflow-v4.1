# MyChord — Référence UI/UX
**Version :** 1.0  
**Date de consolidation :** 1er décembre 2026  
**Statut :** document de référence des décisions UI/UX validées  
**Projet source :** `attendflow-v4.1-main` (ancien nom de projet AttendFlow)

> Ce document rassemble les décisions de conception validées au cours des échanges. Il sert de référence pour la suite du travail. Il ne signifie pas que les écrans décrits ont déjà été implémentés dans le code.

---

## 1. Objectif et méthode

MyChord est une application de gestion de chœur. La refonte est conduite progressivement, page par page :

1. concevoir et illustrer une page ou un composant ;
2. recueillir les retours ;
3. ajuster jusqu'à validation explicite ;
4. verrouiller la conception validée ;
5. poursuivre avec la page ou le composant suivant.

Une page verrouillée ne doit pas être redessinée ou modifiée sans demande explicite. Les maquettes et exemples visuels sont des références de conception, pas des preuves d'implémentation.

## 2. Identité visuelle générale

- Interface moderne, sobre et soignée, principalement sombre.
- Inspiration générale : interfaces de productivité modernes, sans reproduire une application particulière.
- Surfaces anthracite, séparations discrètes et contrastes lisibles.
- Couleurs d'accent utilisées avec retenue :
  - violet : `#8B6CFF`
  - turquoise : `#43D6AE`
  - orange : `#F1A35B`
  - rouge pour les absences non justifiées et les actions sensibles.
- Éviter les effets néon excessifs, les halos lumineux et l'esthétique artificiellement « IA ».
- Préserver une cohérence entre les cartes, icônes, boutons, menus et fenêtres.
- Priorité à une conception mobile claire, qui devra ensuite être adaptée à la tablette et au PC.

## 3. Navigation générale — décision la plus récente (verrouillée)

La structure validée remplace la proposition plus ancienne listant Répertoire et Statistiques parmi les accès directs.

- Barre de navigation flottante en bas avec **quatre accès principaux** : Accueil, Historique, Membres et Menu (icône neuf points).
- Un bouton circulaire **+** indépendant, à droite de la barre, demeure distinct de celle-ci.
- Le menu neuf points déploie vers le haut une extension du contenant de la barre, sans déplacer la barre ni le bouton +.
- Dans cette extension, les modules secondaires sont disposés en grille : Répertoire, Statistiques, Alertes, Informations et Paramètres.
- L'avatar/compte reste un accès distinct, selon le layout déjà discuté.
- L'extension se replie à la sélection d'un module ou à la fermeture explicite.
- Cette structure est verrouillée; ne pas revenir à cinq accès directs ni déplacer le bouton +.
- Les adaptations tablette/ordinateur devront conserver cette logique et être traitées comme adaptations, non comme une réinterprétation.

> Mise à jour du 1er décembre 2026 (demande du porteur du projet) : la barre contient désormais Accueil, Répertoire, Membres et le menu ; Historique passe dans le menu déroulant avec Statistiques, Alertes, Informations et Paramètres. Bouton + inchangé.

> Mise à jour du 1er décembre 2026, 21 h 55 (porteur du projet) :
> - Mesures et forme reprises d'une capture de référence : pilule de 56 px, rond + de 56 px, marges de 25 px, 10 px d'écart.
> - Effet « goutte » : liseré clair en haut et en bas, pas un simple contour gris.
> - Le bouton actif est une pastille pleine et lumineuse.
> - Le menu agrandit la barre vers le haut, à la même largeur, en grille de trois colonnes.
> - Pas de titre de page en haut : le nom apparaît brièvement au-dessus du bouton touché.
> - PC et tablette : même barre, verticale, à gauche. Le menu se détache à droite.
> - Accueil sur PC : les 5 cartes à gauche, les 2 actions en grandes cartes empilées à droite.
> - Téléphone en paysage : même idée, avec défilement.

## 4. Pages validées et verrouillées

### 4.1 Accueil

**Statut : validé et verrouillé.**

Principes retenus :
- conserver l'organisation générale de l'accueil existant tout en modernisant son rendu ;
- cartes modernisées et indicateurs circulaires/anneaux de progression ;
- résumé de participation et accès aux actions rapides ;
- message d'accueil personnalisé selon l'heure :
  - 05 h à 11 h 59 : « Bonjour »
  - 12 h à 17 h 59 : « Bon après-midi »
  - 18 h à 21 h 59 : « Bonsoir »
  - 22 h à 04 h 59 : « Bonne nuit »
- le prénom peut suivre la formule de salutation.

Les détails visuels déjà validés doivent être conservés. Ne pas réinterpréter la page sans demande.

### 4.2 Historique

**Statut : validé et verrouillé.**

Contenu et organisation :
- titre et courte description ;
- résumé compact des séances ;
- recherche et filtre temporel ;
- regroupement des séances par mois ;
- export PDF et Excel ;
- état vide compact.

Cartes de séance :
- partie supérieure dominante : date, heures de début et de fin, nom de l'activité et lieu ;
- partie inférieure compacte, sur une seule ligne, avec quatre mini-blocs :
  - Présents : vert ;
  - Retards : orange ;
  - Justifiées : violet ;
  - Non justifiées : rouge.
- chaque mini-bloc affiche un chiffre et son libellé ;
- ne pas remplacer cette rangée par une grille 2 × 2 ou des cartes imbriquées volumineuses.

### 4.3 Membres

**Statut : validé et verrouillé.**

Écran principal :
- en-tête, description courte et action d'ajout ;
- liste compacte adaptée à une croissance vers 100–200 membres ;
- recherche ;
- photo de profil ou initiales ;
- nom complet, pupitre et éventuellement rôle au bureau ;
- ne pas afficher toutes les informations personnelles dans la liste.

Filtres :
- rangée horizontale : Tout, Soprano, Alto, Ténor, Basse ;
- menu `…` à droite pour les catégories supplémentaires, par exemple Maître de chœur et Instrumentistes ;
- le menu secondaire s'ouvre dans un popover ancré.

Interactions :
- toucher une ligne ouvre le profil complet du membre ;
- appui long : menu contextuel avec Modifier, Appeler, WhatsApp et Supprimer ;
- la suppression demande confirmation ;
- un changement rapide de pupitre peut être proposé si pertinent.

Ajout/modification :
- photo, noms, téléphone, date de naissance, quartier, pupitre, date d'intégration ;
- rôle éventuel et informations complémentaires ;
- les champs et actions visibles dépendent des autorisations.

Le profil individuel détaillé reste à spécifier plus finement dans les écrans secondaires.

### 4.4 Répertoire

**Statut : validé et verrouillé.**

Écran principal :
- en-tête et description courte ;
- ajout d'un chant selon les permissions ;
- recherche ;
- trois filtres sur une ligne : Tous les chants, Partitions, Audio ;
- cartes compactes et extensibles ;
- titre du chant dominant ;
- indicateurs discrets de disponibilité PDF/audio.

Déploiement des cartes :
- chevron pour développer les détails ;
- pistes vocales individuelles avec lecteurs compacts ;
- conserver la prise en charge des PDF, de l'audio complet et des pistes Soprano, Alto, Ténor et Basse ;
- groupes vocaux personnalisés si le modèle de données le permet.

Actions :
- ajout, modification et suppression selon les droits (administration pour les actions réservées) ;
- appui long : faire apparaître un menu contextuel et l'action « Modifier » ; ne pas ouvrir directement la fenêtre de modification au premier appui long ;
- la modification permet notamment de remplacer le PDF et d'ajouter/remplacer les pistes individuelles.

Mini-lecteur :
- mini-lecteur flottant persistant pendant la navigation lorsqu'un audio est en cours ;
- inspiration de la Dynamic Island, mais simulation dans l'application ;
- titre du chant, voix/piste, lecture/pause et progression ;
- commandes complémentaires selon l'espace disponible.
- Ne pas promettre l'accès universel à la Dynamic Island native du système.

### 4.5 Statistiques

**Statut : validé et verrouillé.**

Éléments retenus :
- indicateurs globaux : nombre de séances, participation moyenne, retards, absences non justifiées ;
- sélecteur de période globale ;
- graphique d'évolution de la participation ;
- répartition présences/retards/absences ;
- assiduité par pupitre, avec maîtres de chœur/instrumentistes si les données le permettent ;
- classement compact des membres les plus assidus.

Principes :
- éviter une page surchargée ;
- privilégier une lecture claire et utile ;
- éviter une présentation punitive des absences ou retards ;
- les données doivent respecter les droits d'accès.

### 4.6 Alertes

**Statut : validé et verrouillé.**

Centre de notifications :
- compteurs (non lues et période mensuelle) ;
- filtres Tout, Non lues et Importantes ;
- regroupement chronologique ;
- notifications possibles : rappels de séance, anniversaires, nouveaux membres, suivi de présence, mises à jour de chants/partitions/audio et activités administratives.

Interactions :
- marquer une notification comme lue ;
- marquer toutes comme lues ;
- toucher une notification pour accéder à son contenu ou à l'écran concerné ;
- archiver/supprimer depuis les actions contextuelles lorsque pertinent.

Confidentialité et rôles :
- bureau/personnes autorisées : suivi d'assiduité du chœur ;
- chefs de pupitre : uniquement les membres de leur pupitre ;
- membres ordinaires : pas d'accès aux alertes individuelles de présence des autres ; leurs propres informations peuvent être proposées.
- Les aperçus doivent éviter de révéler inutilement des noms ou détails personnels.

Ton :
- notifications neutres, discrètes et non accusatrices.
- Exemple de formulation : « Suivi d’assiduité — Un suivi individuel pourrait nécessiter votre attention. Consultez les informations pour évaluer la situation. »

### 4.7 Informations

**Statut : validé et verrouillé.**

Quatre blocs de catégories, en grille 2 × 2 sur mobile :
1. Annonces : communication officielle ;
2. Organisation : planning et activités ;
3. Documents : fichiers et ressources ;
4. Vie du chœur : événements et vie communautaire.

Chaque bloc :
- icône ;
- petit compteur du nombre d'éléments ;
- aperçu simplifié du contenu récent ;
- pas de sous-libellé répétitif du type « Dernière information ».

Interactions :
- toucher brièvement un bloc ouvre la page complète de la catégorie ;
- appui long sur un bloc ouvre une fenêtre/bottom sheet défilante avec plusieurs éléments de cette catégorie, sans quitter la page ;
- fenêtre avec croix de fermeture et action de fermeture ;
- bouton « Ouvrir toutes les [catégorie] » vers la catégorie complète ;
- défilement interne de la fenêtre ;
- sur PC, fenêtre centrée et grille plus aérée.

Sous les catégories :
- section « Dernières informations » avec les entrées récentes toutes catégories confondues ;
- « Voir tout » ouvre la liste complète avec recherche et filtres.

Menu `…` :
- fonctions secondaires possibles, comme recherche, archivage et gestion réservée aux administrateurs.

La page reste un espace d'information, pas un réseau social ou une messagerie.

### 4.8 Paramètres

**Statut : validé et verrouillé.**

La page comporte quatre cartes rectangulaires compactes, cliquables, avec coins arrondis. Les cartes sont légèrement teintées : il ne s'agit pas de simples lignes sur le fond sombre.

**Carte 1 — Compte**
- Mon profil : informations personnelles et compte.

**Carte 2 — Préférences**
- Apparence : thème, couleurs et affichage ;
- Notifications : alertes et rappels ;
- Préférences musicales : lecteur et lecture audio.

**Carte 3 — Application**
- Stockage et synchronisation : fichiers, données et synchronisation ;
- Sécurité et accès : sessions et sécurité du compte ;
- À propos de MyChord : version et informations de l'application.

**Carte 4 — Déconnexion**
- carte distincte avec teinte rouge discrète ;
- action de déconnexion.

Style des cartes :
- fond légèrement coloré selon la catégorie ;
- carré d'icône plus coloré et contrasté que le fond de la carte ;
- texte lisible et chevrons discrets ;
- séparateurs internes fins ;
- bordures subtiles assorties au fond ;
- une vraie photo de profil conserve son rendu naturel : ne pas la traiter comme un pictogramme dans un carré coloré.

La structure mobile est la référence ; une adaptation PC avec navigation latérale et panneau de contenu est envisagée.

---

## 5. Principes transversaux à respecter

### 5.1 Rôles et autorisations
Les actions et données visibles doivent dépendre des permissions réelles. Les écrans ne doivent pas exposer les informations personnelles ou de présence à des utilisateurs non autorisés.

### 5.2 Appui long et menus contextuels
L'appui long peut révéler des actions contextuelles, mais ne doit pas déclencher directement une action destructive ou ouvrir systématiquement un formulaire. Les actions sensibles demandent confirmation.

### 5.3 États vides et retours visuels
Les pages devront prévoir des états vides utiles, des confirmations, des erreurs et des états de chargement, sans surcharge visuelle. Les états exacts restent à concevoir.

### 5.4 Cohérence des cartes
Les cartes sont un élément important de la dynamique visuelle de MyChord. Leur densité, rayon, bordure, contraste, espacement et comportement doivent être cohérents, tout en permettant des teintes sémantiques légères lorsque cela a été validé (notamment Paramètres).

### 5.5 Responsive
Concevoir d'abord pour le mobile, puis adapter aux tablettes et ordinateurs sans simplement étirer les écrans mobiles.

## 6. Écrans secondaires validés / état consolidé

Les décisions ci-dessous ont été validées dans les échanges de conception et ne sont plus « à concevoir » par défaut :
- navigation générale (section 3) ;
- fiche détaillée d'une séance, avec participants et actions ;
- profil détaillé d'un membre ;
- page détaillée d'un chant/modal ;
- page complète des catégories Informations et leurs interactions ;
- principes généraux des formulaires, filtres, menus contextuels et permissions décrits dans ce document.

Les détails techniques de certaines interactions ou les états de plateforme qui n'ont pas encore été spécifiés peuvent rester à préciser **sans rouvrir les décisions validées**. La liste des vrais points à préciser est consignée dans les sections 12 et 13.

## 7. Direction d'architecture — approuvée comme cible, non déployée

Orientation retenue : Cloudflare Pages (PWA), Workers (API), D1 (SQL), R2 (fichiers), IndexedDB local et synchronisation offline-first. Éviter Firebase dans l'architecture cible, mais ne retirer aucune fonctionnalité Firebase avant remplacement et tests.
- Une seule chorale, deux sections géographiques Bobo et Ouaga; pas de multi-organisations.
- Authentification hors Firebase, email/mot de passe et Google OAuth à évaluer; processus d'approbation et droits vérifiés côté serveur.
- Web Push/VAPID à étudier/tester.
- PWA en priorité; APK Android via Capacitor et Windows via Tauri à évaluer.
- D1 et R2 nécessitent une stratégie de sauvegarde/restauration indépendante.

## 8. Règles de mise en œuvre

- Le présent document décrit les décisions de conception, pas l'état réel du code.
- Ne pas supprimer ou remplacer des fonctionnalités existantes sans audit et validation.
- Avant toute implémentation, analyser le code source et établir la correspondance entre les écrans existants et les spécifications validées.
- Préserver les fonctions métier et les données.
- Effectuer les changements par étapes et tester après chaque lot.
- Mettre à jour ce document lorsqu'une décision est explicitement modifiée ou qu'une nouvelle page est validée.
- Conserver une distinction claire entre : validé, à concevoir, à vérifier dans le code et implémenté/testé.

## 9. Tableau de référence consolidé

| Écran / fonctionnalité | Décision de conception |
|---|---|
| Accueil | Validée et verrouillée |
| Historique | Validée et verrouillée |
| Membres | Validée et verrouillée |
| Répertoire | Validé et verrouillé |
| Statistiques | Validées et verrouillées |
| Alertes | Validées et verrouillées |
| Informations | Validées et verrouillées |
| Paramètres | Validés et verrouillés |
| Navigation générale | Validée et verrouillée (section 3, décision récente) |
| Profil détaillé membre | Validé (section 10) |
| Détail séance | Validé (section 11) |
| Détail chant | Validé (section 12) |
| Pointage | Règles validées (section 8.1); UI de refonte à appliquer |
| Architecture Cloudflare | Direction cible approuvée; implémentation à réaliser |

---

**Fin du document — Référence UI/UX MyChord v1.0**


---

## 10. Profil détaillé d'un membre — décision validée

- En-tête avec photo/initiales, nom, statut actif/inactif, pupitre et section (Bobo/Ouaga).
- Actions de contact Appeler et WhatsApp lorsque le numéro existe.
- Données personnelles optionnelles : téléphone, anniversaire, quartier/adresse; contrôles de confidentialité pour leur visibilité.
- Informations chorales : pupitre, date d'intégration, responsabilités/roles et données complémentaires.
- Statistiques/activité de présence accessibles selon les permissions; données sensibles non exposées par défaut.
- Les accès et modifications sont contrôlés par les rôles; protection côté serveur dans l'architecture cible.

## 11. Détail d'une séance — décision validée

- Résumé de séance : activité, date, heures, lieu et indicateurs de présence.
- La liste des participants ne contient que les membres dont un statut a été enregistré; les membres non renseignés ne sont pas automatiquement considérés absents.
- Cartes individuelles horizontales/rectangulaires arrondies, teintées subtilement selon le statut, avec photo/initiales préservées, nom, pupitre et statut.
- Filtres rapides par statut et filtres pupitre/section complémentaires.
- Toucher un participant ouvre sa fiche; ne pas déclencher de modification de statut accidentelle.
- Les modifications de pointage sont réservées aux responsables autorisés et journalisées; le journal technique est restreint.
- Observation facultative, discrète, avec action/icone carnet ou crayon; pas de fil de discussion.
- Menu d'actions de séance : modifier séance, modifier pointage, observation, export PDF, supprimer (confirmation).
- Membres actifs éligibles seulement; les membres temporairement inactifs sont exclus du pointage courant, leur historique reste conservé.
- Pas de changement d'état automatique fondé sur l'horloge; saisie manuelle.

## 12. Détail d'un chant — décision validée

- Informations d'identité : titre, catégorie, compositeur et tonalité si connue; catégories personnalisables par administrateur autorisé.
- Audio complet placé sous les informations principales; pistes individuelles seulement si disponibles.
- PDF accessible par menu complémentaire/overflow.
- Appui long sur carte du répertoire : menu contextuel Modifier, sans ouvrir directement le formulaire.
- Formulaire de modification : remplacement PDF, audio complet et pistes individuelles.

## 12. Architecture et points encore ouverts (consolidation du 1er décembre 2026)

### Orientation retenue comme cible de travail (provisoire)
- Cloudflare Workers pour l'API, D1 pour les données relationnelles, R2 pour les fichiers et Pages pour la PWA.
- Offline-first : données locales, file d'attente et synchronisation différentielle.
- Web Push/VAPID à la place de Firebase Messaging, sous réserve de tests multiplateformes.
- Android APK via Capacitor et application Windows via Tauri à étudier.
- Un seul chœur, deux sections Bobo et Ouaga. Aucun multi-tenant ni migration de données de production.
- Firebase doit être progressivement retiré de l'architecture cible; ne pas supprimer les modules existants avant remplacement et tests.

### À concevoir, confirmer ou tester
- Sync : curseur, version des enregistrements, identifiants d'opération, conflits, suppression synchronisée, rattrapage des appareils.
- Auth : email/mot de passe, Google OAuth, sessions, inscription et approbation.
- Permissions strictes côté serveur, rôles et périmètre de section.
- Push, transfert R2, sauvegarde/restauration et export indépendant.
- Quotas gratuits Cloudflare, compatibilité Capacitor/Tauri et packaging.
- Tests automatisés, sécurité, déploiement.

Ces éléments ne sont pas des fonctionnalités déjà opérationnelles. Ils sont enregistrés comme cible/propositions de travail dans `docs/ARCHITECTURE_MYCHORD.md`.

## 8. Décisions complémentaires et architecture en préparation (non toutes implémentées)

### 8.1 Pointage des séances — règle de défaut
- Lorsqu'un membre est marqué **Présent**, le statut de ponctualité par défaut est **À l'heure**; le responsable peut ensuite sélectionner **En retard**.
- Lorsqu'un membre est marqué absent, le défaut retenu est **Absent (justifié)**; le responsable peut explicitement choisir **Non justifié**.
- Les observations restent facultatives et discrètes.
- Les statuts doivent être enregistrés explicitement pour tous les membres éligibles avant validation de la séance.

### 8.2 Architecture cible — Cloudflare (proposition adoptée comme direction de travail)
- Cloudflare Pages pour servir la PWA.
- Cloudflare Workers pour l'API et les validations serveur.
- Cloudflare D1 pour les données relationnelles.
- Cloudflare R2 pour les fichiers (partitions, documents et médias).
- Authentification sans Firebase : email/mot de passe et option Google à étudier; approbation initiale des nouveaux comptes; vérification des droits côté serveur.
- Application à une seule chorale, organisée en sections Bobo et Ouaga, et non en système multi-organisations.

### 8.3 Offline-first et synchronisation — à concevoir et implémenter
- Base locale IndexedDB; l'interface doit rester utilisable hors ligne autant que possible.
- Enregistrement local immédiat et file d'attente persistante des opérations.
- Synchronisation par lots/delta, identifiants stables, déduplication, versionnement et suivi des suppressions.
- Stratégie de conflit à préciser avant implémentation complète; ne pas écraser silencieusement des modifications concurrentes.
- Indicateurs de connexion/synchronisation, reprises automatiques et gestion des erreurs.
- Tests sur plusieurs appareils et avec réseau interrompu.

### 8.4 Notifications et fichiers — pistes non finalisées
- Étudier Web Push (VAPID et Service Worker) sans Firebase Messaging.
- Transfert des fichiers vers R2 avec liens temporaires sécurisés et métadonnées en D1.
- Sauvegardes indépendantes/export hors Cloudflare à prévoir; Time Travel D1 ne couvre pas à lui seul les fichiers R2.

### 8.5 Cibles de livraison
- PWA.
- APK Android via une enveloppe native à évaluer (Capacitor).
- Application Windows à évaluer (Tauri).
- Partage du code et réutilisation des composants autant que possible; vérifier les contraintes de chaque plateforme avant engagement.

### 8.6 Liste de validations et risques restant à traiter
- Authentification et récupération de compte; intégration Google OAuth et sécurité serveur.
- Modèle D1, migrations, permissions et journal d'audit.
- Synchronisation, conflits, appareil nouvellement connecté et rattrapage des changements.
- Notifications push selon plateformes et navigateurs.
- Limites et coûts/quota Cloudflare Free, à re-vérifier dans la documentation officielle au moment de déploiement.
- Sauvegarde/restauration de D1 et des fichiers R2.
- Tests, APK, Windows, PWA et installation/mise à jour.


## 13. Audit de l'état du code et prochaines étapes

**Audit réalisé sur la structure du dépôt et les états principaux d'App.js :**
- Application React existante, avec écran de connexion, organisation/chœur unique, membres, séances, historique, statistiques, répertoire, paramètres et navigation responsive existante à auditer plus en détail.
- Firebase Auth/Realtime Database, modules offline Firebase et notifications sont encore référencés; aucune migration ne doit être déclarée terminée.
- Le module `src/core/localStore.js` est une base IndexedDB préliminaire, sans intégration complète de l'interface ni de la synchronisation cible.
- Le pointage a reçu des ajustements de libellés et de logique de défaut, mais la refonte visuelle complète n'est pas encore appliquée.
- L'interface de navigation existante dans le code ne correspond pas encore à la structure flottante à quatre accès + extension neuf points + bouton + indépendant.
- Les écrans validés ci-dessus restent majoritairement à implémenter dans leur rendu final; ne pas confondre présence d'une fonctionnalité historique avec réalisation de la refonte.

### Lot de travail à exécuter
1. Consolider la correspondance entre code existant et décisions verrouillées, sans supprimer de fonctionnalités.
2. Implémenter le shell/navigation (barre flottante, extension neuf points, bouton + séparé), en vérifiant l'ensemble des destinations.
3. Refaire les vues une à une : Accueil, Historique, Membres/profil, Répertoire/détail chant/mini-player, Statistiques, Alertes, Informations, Paramètres, détail séance et pointage.
4. Implémenter et vérifier les interactions, permissions, formulaires, états vides et responsive.
5. Construire les services offline/synchronisation et backend cible par étapes; migrations et retrait Firebase seulement après équivalence, sécurité et tests.
6. Tests de régression et tests de plateforme; checkpoints ZIP réguliers.

### Limite de validation de ce checkpoint
Le présent checkpoint correspond à la consolidation documentaire et à un audit de structure. Il n'a pas encore été soumis à un build React, à des tests automatisés ou à une validation visuelle sur appareils.

## 14. Implémentation UI — checkpoint 05

### Accueil (première tranche visuelle)
- Bloc de bienvenue avec salutation dynamique, prénom si disponible, mention du chœur et sous-texte.
- Cartes cliquables : membres (ouvre Membres), sessions enregistrées (ouvre Historique), participation enregistrée (ouvre Statistiques).
- La participation enregistrée est calculée uniquement sur les statuts de participation enregistrés; les statuts `present` comptent comme participation, les autres statuts restent dans le dénominateur. Sans statuts enregistrés, afficher un tiret.
- Accès rapides : Nouvelle session et Répertoire.
- Responsive : cartes empilées sur écran étroit.
- Cette implémentation constitue une première tranche et doit être inspectée et testée en navigateur avant validation finale; elle ne couvre pas toute la conception d'accueil.

## Implémentation — Historique, checkpoint 06
Première tranche UI appliquée au code: en-tête compact avec total, recherche activité/lieu, filtres toutes périodes/30 jours/90 jours/année en cours, cartes de séance compactes avec date, activité, heures, lieu et quatre compteurs en ligne (présents à l'heure, retards, justifiées, non justifiées). Export PDF/Excel et accès à la fiche préservés. Rendu responsive ajouté. Non vérifié par build ni navigateur.

## Membres — refonte en cours (lot 07)
La vue comporte un titre et descriptif, un total, une recherche par nom, filtres rapides Tout/Soprano/Alto/Ténor/Basse, listes groupées et compteur par pupitre. Chaque ligne compacte affiche avatar/photo ou initiales, nom, pupitre et section (si renseignée), avec accès au profil par clic/clavier et action supprimer distincte. Le bouton d'ajout reste présent. Première implémentation, validation visuelle et tests à venir.

## Profil membre — refonte en cours (lot 07)
Profil affiché en modal avec identité/avatar, pupitre/section, raccourcis appel et WhatsApp si numéro disponible, informations de contact et adresse en grille; édition élargie aux champs section et adresse/quartier. La validation reste à effectuer.

## Fiche détaillée de session — refonte en cours (lot 07)
En-tête synthétique avec activité, date, horaire, lieu et quatre compteurs distincts. Les participants affichent avatar/initiales, nom et pupitre, avec statut et commentaire conservés. Validation visuelle et fonctionnelle encore nécessaire.

## Répertoire — tranche lot 07
En-tête compact et nombre de chants, recherche et filtres Tous/Partitions/Audio. Expansion des cartes, PDF/audio complet et pistes individuelles, édition et suppression réservées aux administrateurs, conservés.

## Statistiques — tranche lot 07
En-tête descriptif et total de séances, cartes de statistiques et classement des membres assidus restylés et compactés. Les données/calculs existants sont conservés, sous réserve de validation.

## Alertes et Informations — tranche lot 07
Le centre d'alertes présente les demandes d'adhésion en attente (visible aux administrateurs) et un aperçu des dernières sessions, avec accès direct aux détails ou à la gestion. La page Informations présente quatre rubriques sous forme de cartes : Annonces, Organisation, Documents et Vie du chœur. L'ouverture de rubrique fournit un état d'accueil; éditeur, données persistantes, filtres et archives restent à réaliser lors de la phase fonctionnelle.

## Paramètres — tranche lot 07
Le style des sections et cartes existantes est compacté, avec largeur de contenu cohérente, espacement simplifié, adaptation mobile et conservation des contrôles existants. La structure fonctionnelle complète (compte, préférences, application et déconnexion) devra être validée visuellement et consolidée dans les lots suivants.
