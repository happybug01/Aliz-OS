# ✦ AlizéOS

**Un système d'exploitation complet dans votre navigateur** — bureau, fenêtres, applications, système de fichiers virtuel — avec un vrai système de **sauvegarde portable** : téléchargez un fichier `.alizeos.json`, ouvrez-le sur une autre machine, et retrouvez tout votre bureau, vos fichiers et vos réglages.

Zéro dépendance, zéro build : du HTML/CSS/JS en modules ES natifs, servi statiquement.

## 🌐 Le site en ligne (GitHub Pages)

Le dépôt est prêt pour GitHub Pages (le site est à la racine, chemins relatifs) :

1. **Settings → Pages → Build and deployment → Source** : choisir **GitHub Actions** (le workflow `.github/workflows/pages.yml` déploie automatiquement à chaque push), ou **Deploy from a branch** → branche `main` (ou `vibe/alizeos-webos-3baf6f`) → dossier `/ (root)`.
2. Attendre ~1 minute, puis ouvrir : **https://happybug01.github.io/Aliz-OS/**

## Lancer en local

```bash
npm start          # puis ouvrir http://127.0.0.1:8080  (?demo ouvre 3 apps directement)
# ou n'importe quel serveur statique : python3 -m http.server, nginx, GitHub Pages…
```

## Tests

```bash
npm test           # node --test  (aucune dépendance, Node >= 20) — 87 tests
```

## Sauvegarde / restauration

- **Télécharger une sauvegarde** : menu Démarrer → 💾 Sauvegarder, ou Paramètres → Sauvegarde. Un fichier `alizeos-sauvegarde-YYYYMMDD-HHMMSS.alizeos.json` est téléchargé. Il contient tout : système de fichiers (corbeille comprise), réglages, thème, fond d'écran, nom d'utilisateur.
- **Restaurer** : sur n'importe quelle machine, Paramètres → Sauvegarde → « Restaurer une sauvegarde » → choisissez le fichier. La page se recharge et tout est de retour.
- Le fichier est **versionné** (`version: 1`) et **signé par une empreinte** (checksum FNV-1a sur JSON canonique) : un fichier modifié ou corrompu est rejeté avec un code d'erreur explicite.
- **Sauvegarde automatique** dans `localStorage` à chaque changement (désactivable dans Paramètres).

## Applications (10)

| App | Description |
| --- | --- |
| 📁 Explorateur | VFS : créer, renommer, corbeille, télécharger un fichier, importer (bouton **ou glisser-déposer** dans la fenêtre) |
| 🗑️ Corbeille | Restaurer / supprimer définitivement / vider (index des chemins d'origine conservé dans les sauvegardes) |
| 📝 Bloc-notes | Éditeur branché sur le VFS (`Ctrl+S` pour enregistrer) |
| ⌨️ Terminal | `help`, `ls`, `cd`, `cat`, `echo >`, `mkdir`, `rm` (corbeille, `rm -f` = définitif), `trash`, `restore`, `purge`, `open <app>`, `theme`, `wallpaper`, `save`, `alizefetch`… |
| 🧮 Calculatrice | Évaluateur d'expressions sûr (pas d'`eval`) : priorité, parenthèses, `^`, `%`, unaires |
| 💣 Démineur | 3 niveaux, premier clic toujours sûr, drapeaux (clic droit), flood fill, chrono |
| ⏱️ Horloge | Horloge, chronomètre et minuteur |
| 🖼️ Galerie | Aperçu des 6 fonds d'écran, applique celui qu'on clique |
| ⚙️ Paramètres | Profil, thème sombre/clair, fond d'écran, accent, sauvegarde, réinitialisation |
| ℹ️ À propos | Version, raccourcis, crédits |

Fichiers déposés **sur le bureau** → enregistrés dans `/Téléchargements`.

## Architecture

```
index.html            point d'entrée (chemins relatifs → compatible sous-dossier Pages)
styles/               thèmes, bureau, fenêtres, apps (CSS pur, fonds d'écran procéduraux)
src/core/             logique PURE (aucun DOM) → testée sous Node
  vfs.js              système de fichiers virtuel
  trash.js            corbeille (index JSON des origines, restaurable)
  save.js             format de sauvegarde versionné + checksum + export/import
  settings.js         réglages validés + thèmes/fonds d'écran
  wm.js               gestionnaire de fenêtres (état pur)
  calculator.js       parseur/évaluateur d'expressions
  mines.js            logique du démineur (pur, testé avec graine déterministe)
  clock.js            chronomètre/minuteur (pur)
  terminal.js         moteur de commandes du terminal
  apps.js             registre des applications
  seed.js             contenu initial du disque virtuel
src/ui/               couche DOM : boot/lock, bureau, barre des tâches, menu, fenêtres, toasts, sauvegarde
src/apps/             montage des applications dans les fenêtres
src/main.js           amorçage et câblage
scripts/serve.mjs     serveur statique local (127.0.0.1 uniquement)
.github/workflows/    déploiement GitHub Pages (source « GitHub Actions »)
tests/                87 tests : unitaires + fumée + intégration « machine A → machine B »
```

Les modules `core/` n'accèdent jamais au DOM ; les modules `ui/` et `apps/` ne touchent au DOM que dans leurs fonctions d'initialisation (test de fumée inclus).

## Raccourcis

- `Ctrl + S` : enregistrer dans le Bloc-notes
- `Échap` : fermer le menu Démarrer
- Double-clic sur la barre de titre : agrandir / restaurer
- Clic droit dans le Démineur : poser un drapeau
