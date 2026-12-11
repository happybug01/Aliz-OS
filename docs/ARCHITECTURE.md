# 🏗️ Architecture d’Aliz-OS

Zéro dépendance, zéro build : **HTML/CSS/JS en modules ES natifs**, déployé tel quel sur GitHub Pages.

```
index.html            entrée (import map avec cache-bust ?v=VERSION, chemins relatifs)
styles/               thèmes, bureau, fenêtres, apps, mobile (CSS pur, variables --accent/--panel/…)
src/core/             logique PURE, aucun DOM → testée sous Node (node --test)
src/ui/               couche DOM : boot/lock, bureau, barre des tâches, menu, fenêtres, toasts, spotlight…
src/apps/             une app = un module qui exporte mount(body, winCtx) → fonction de nettoyage
scripts/              bust.mjs (cache-bust), serve.mjs (serveur local), tests…
tests/                node --test tests/*.mjs (255 tests)

vendor/ + wdosbox.*      assets servis par le site : js-dos (DOSBox WASM) dans `vendor/jsdos/`, worker `wdosbox.js/.wasm` à la racine du site (js-dos v7 les charge relativement à l'URL de la page)

docs/                 cette documentation (servie aussi à l’app 📚 Aide de l’OS)
```

## Noyau (`src/core/`)

| Module | Rôle |
| --- | --- |
| `vfs.js` | système de fichiers virtuel en mémoire (arborescence, checksum de sérialisation) |
| `wm.js` | gestionnaire de fenêtres (état, bureaux virtuels, snap, z-order) |
| `settings.js` | réglages + validation/sanitisation (y compris widgets, post-it, alarmes, raccourcis, app lock, activité — v1.22.0) |
| `save.js` | export/import `.alizeos.json` (versionné + checksum FNV-1a) |
| `store.js` / `storeMeta.js` / `publisher.js` | Store, fiches, état d’installation, apps publiées (`user-*`, Blob URL + import dynamique) |
| `security.js` | scan des apps publiées (20 règles, score /100) |
| `accounts.js` / `remote.js` / `pin.js` | comptes locaux à PIN, synchro Gist privée, chiffrement AES-GCM, code de pairage `ALIZ1.…` |
| `gamekit.js` / `snake.js` / … | moteur de jeux + logique pure des 35 jeux + records + **succès** (v1.22.0) |
| `deskitems.js` / `applock.js` / `appshortcuts.js` / `zipfs.js` / `grep.js` / `preview.js` / `usage.js` / `alarms.js` / `paint.js` / `code39.js` / `achievements.js` | **v1.22.0** : widgets/post-it/icônes, verrouillage d’apps, raccourcis perso, ZIP, grep, aperçu, activité, alarmes, paint, CODE39, succès |
| `apk.js` / `binfmt.js` / `samples.js` | analyse APK (ZIP + AXML), analyse PE/DMG/MSI, échantillons de test |
| `sql.js` / `videoedit.js` / `automations.js` | **v1.23.0** : moteur SQL embarqué (CREATE/INSERT/SELECT JOIN/WHERE/ORDER BY/LIMIT/UPDATE/DELETE/SHOW), modèle de timeline vidéo multi-pistes (move/trim/split/fades/texte), moteur de règles quand→alors + journal |
| `compat.js` | **v1.24.0** : détection de formats réels (octets magiques), runners Ruffle/js-dos, catalogue de vrais jeux/apps, bundles DOS à la volée |
| `terminal.js`, `calculator.js`, `clock.js`, `markdown.js`, `browser.js`, `trash.js`, `clipboard.js`, `search.js`, `shortcuts.js`, `recent.js`, `filequery.js`, `datastore.js`, `onboarding.js`, … | le reste du noyau |

## Conventions importantes

- **Apps préinstallées** : entrée dans `APPS` (`src/core/apps.js`) + `src/apps/<id>.js` exportant `mount(body, winCtx)` qui retourne une fonction de nettoyage. Loader statique dans `src/ui/windows.js` (`LOADERS`).
- **Apps publiées (Studio Dev)** : id `user-*`, stockées dans `/.donnees/published.json`, exécutées via `URL.createObjectURL(new Blob([code]))` + `import()` dynamique → **le code publié doit être autonome (pas d’import relatif)**.
- **VFS = chaînes uniquement** ; données JSON dans `/.donnees/<nom>.json` (`datastore.js` : `loadJson`/`saveJson`).
- `winCtx` = `{ ...ctx, win, setTitle, close }` : `vfs`, `settings`, `notify(msg, type, timeout)`, `changed()` (autosave debounced 400 ms), `openApp`, `openFile`, `setSetting`, **`emit(eventType, payload)`** (v1.23.0 : émet un événement vers les Automatisations — `app-opened`, `file-created`, `startup`, `alarm`, `daily`…) ; `ctx.runCommandLine` exécute une commande terminal en arrière-plan (action `run-cmd`)…
- **Cache-bust obligatoire** : `node scripts/bust.mjs` après toute modif (sinon CDN ~10 min) ; incrémenter `version` dans `package.json` + `OS_VERSION` dans `src/core/seed.js`.
- Après un deploy, les utilisateurs doivent faire **Ctrl+F5**.
- Handle de débogage : `window.__aliz` (ex. `__aliz.openApp('clock')` dans la console).

## Déploiement

`.github/workflows/pages.yml` (Actions custom) : push sur `main` → upload `path: .` → deploy Pages.
Le site fonctionne à la racine d’un domaine perso (fichier `CNAME`, ex. `alizos.linkpc.net`) **et** en sous-dossier (`happybug01.github.io/Aliz-OS/`) grâce aux chemins relatifs.
