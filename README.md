# MyChord *(anciennement AttendFlow)*

> **D’AttendFlow à MyChord**  
> Ce dépôt portait à l’origine le nom **AttendFlow** (versions jusqu’à `4.1`, basées sur Firebase). À partir de la version `4.5.0`, l’application a été renommée **MyChord** et migrée vers Cloudflare (Workers, D1, R2) avec prise en charge multi-plateforme (PWA, Android, Windows et Linux).  
> La branche **`main`** conserve l’historique du projet **AttendFlow** et contient désormais la version active **MyChord** utilisée par les hébergeurs et les workflows de déploiement.

Application de suivi des présences pour le Grand Chœur Polyphonique : membres et pupitres, séances et pointage (présent, retard, absence justifiée ou non), répertoire avec partitions et pistes audio, informations, historique et statistiques. Elle fonctionne hors ligne et se synchronise au retour du réseau.

Une seule base de code React donne trois applications :

| Cible | Technique | Dossier |
|---|---|---|
| PWA (navigateur, installable) | Cloudflare Pages | `src/`, `public/` |
| APK Android | Capacitor 7 | `android/` |
| Windows | Tauri 2 | `src-tauri/` |

Le serveur tourne sur Cloudflare Workers avec D1 (base) et R2 (fichiers) : `server/`.

## Documents

- `INSTALLATION.md` : installer l'application sur téléphone et ordinateur.
- `docs/AGENT_GITHUB_CLOUDFLARE.md` : mise en ligne pas à pas par GitHub Actions.
- `STATUS.md` : ce qui est vérifié et ce qui ne l'est pas.
- `ROADMAP_RESTANTE.md` : ce qui reste à faire.
- `CHANGELOG.md` : historique des versions.
- `SPEC_UI_UX_MYCHORD.md` et `docs/ARCHITECTURE_MYCHORD.md` : décisions d'interface et d'architecture.
- `server/README.md` : API, droits, commandes du serveur.

## Commandes

```
npm install --legacy-peer-deps
npm start                         # mode démo si REACT_APP_API_URL est vide
npm test
npm run build
npx cap sync android              # après un build, pour l'APK
npx tauri build                   # application de bureau (Rust requis)
```

Les workflows de `.github/workflows/` font tout cela automatiquement.
