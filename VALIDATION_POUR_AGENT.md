# MyChord V42 — consignes de validation pour l’agent

## Objectif
Valider le projet fourni, corriger uniquement les défauts réellement constatés, puis produire un compte rendu et un aperçu navigable de l’application.

## Règles impératives
1. **Ne pas repartir de zéro** et ne pas remplacer l’architecture existante.
2. **Ne pas modifier la conception UI/UX validée** : navigation, pages, disposition, cartes, couleurs et interactions déjà approuvées doivent rester inchangées. Toute correction visuelle doit être limitée à un bug manifeste et signalée.
3. Ne pas supprimer de fonctionnalité, de fichier, de migration ou de test pour faire passer une validation.
4. Ne pas contourner ou affaiblir les contrôles de permissions, la sécurité, la synchronisation ou les validations serveur.
5. Ne pas déployer en production, ne pas appliquer de migration distante et ne pas demander/inscrire de secrets réels. Utiliser uniquement un environnement local/de test et des valeurs factices.
6. Garder le ZIP source original intact. Travailler sur une copie.
7. Ne pas prétendre qu’un test, un build ou un parcours a réussi s’il n’a pas réellement été exécuté.

## Étapes de validation

### A. Inventaire et environnement
- Lire `README.md`, `STATUS.md`, `ROADMAP_RESTANTE.md`, `CHANGELOG.md`, `INSTALLATION.md`, `docs/SECURITE_FIABILITE.md` et `AGENT_AUTONOMOUS_BRIEF.md`.
- Vérifier la version de Node/npm et la cohérence des fichiers `package.json` / `package-lock.json` à la racine et dans `server/`.
- Installer les dépendances dans chaque dossier concerné, sans modifier les versions à la légère.

### B. Tests du serveur
Depuis `server/` :
```bash
npm ci
npm test
```
- Exécuter toute la suite Vitest.
- Corriger les échecs à la source, sans désactiver ni supprimer les tests.
- Ajouter des tests seulement si un défaut ou une zone non couverte le justifie.
- Fournir le résultat exact : nombre de tests réussis/échoués, erreurs et commandes exécutées.

### C. Application web
Depuis la racine du projet :
```bash
npm ci
npm run build
```
- Corriger les erreurs de compilation ou avertissements bloquants.
- Lancer ensuite l’application en mode développement (`npm start`) et vérifier qu’elle s’ouvre.
- Fournir un aperçu réellement accessible/navigable (URL locale ou aperçu de la plateforme utilisée) et, si possible, des captures des principales pages.

### D. Vérifications fonctionnelles ciblées
Vérifier au minimum :
- connexion, déconnexion et rafraîchissement de session ;
- navigation générale et affichage des pages ;
- rôles et permissions (membre, chef/responsable, administrateur, Super Administrateur) ;
- consultation et gestion du répertoire selon les permissions ;
- publications/informations et pièces jointes ;
- alertes et état lu/non lu ;
- synchronisation, mode hors ligne et résolution des conflits ;
- paramètres et activation/désactivation des notifications PWA ;
- affichage mobile et desktop.

Si une vérification nécessite une configuration externe (D1 distant, R2, clés VAPID, secret de bootstrap ou vrai appareil), la marquer **« non vérifiée — configuration/appareil requis »**. Ne jamais simuler un succès.

### E. Restitution attendue
Fournir :
1. un tableau des contrôles avec statut `Réussi`, `Échec` ou `Non vérifié` ;
2. la liste précise des fichiers modifiés et la raison de chaque changement ;
3. les commandes exécutées et les résultats complets utiles ;
4. un aperçu navigable de l’application ;
5. un ZIP consolidé du projet corrigé, uniquement après validation de son intégrité.

Avant de modifier un élément UI/UX validé, demander une autorisation explicite. Si aucun défaut n’est trouvé, conserver le code tel quel et remettre le compte rendu sans changements inutiles.
