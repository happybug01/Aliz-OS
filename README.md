# ✦ AlizéOS

**Un système d'exploitation complet dans votre navigateur** — bureau, fenêtres, applications, système de fichiers virtuel — avec un vrai système de **sauvegarde portable** : téléchargez un fichier `.alizeos.json`, ouvrez-le sur une autre machine, et retrouvez tout votre bureau, vos fichiers et vos réglages.

Zéro dépendance, zéro build : du HTML/CSS/JS en modules ES natifs, servi statiquement.

## Lancer le site

```bash
npm start          # puis ouvrir http://127.0.0.1:8080
# ou : node scripts/serve.mjs   (port : variable d'environnement PORT)
```

N'importe quel serveur statique fait l'affaire (GitHub Pages, nginx, `python3 -m http.server`, etc.) : ouvrez simplement `index.html` via HTTP.

## Lancer les tests

```bash
npm test           # node --test tests/  (aucune dépendance requise, Node >= 20)
```

## Sauvegarde / restauration

- **Télécharger une sauvegarde** : menu Démarrer → 💾 Sauvegarder, ou Paramètres → Sauvegarde. Un fichier `alizeos-sauvegarde-YYYYMMDD-HHMMSS.alizeos.json` est téléchargé. Il contient tout : système de fichiers, réglages, thème, fond d'écran, nom d'utilisateur.
- **Restaurer** : sur n'importe quelle machine, Paramètres → Sauvegarde → « Restaurer une sauvegarde », puis choisissez le fichier `.alizeos.json`. La page se recharge et tout est de retour.
- Le fichier est signé par une empreinte (checksum FNV-1a) : un fichier modifié ou corrompu est rejeté avec une erreur explicite. Le format est versionné (`version: 1`).
- **Sauvegarde automatique** : l'état est aussi enregistré dans `localStorage` à chaque changement (désactivable dans Paramètres).

## Applications

| App | Description |
| --- | --- |
| 📁 Explorateur | Système de fichiers virtuel : créer, renommer, supprimer, télécharger un fichier, importer un fichier depuis la machine |
| 📝 Bloc-notes | Éditeur de texte branché sur le système de fichiers (`Ctrl+S` pour sauvegarder) |
| ⌨️ Terminal | `help`, `ls`, `cd`, `cat`, `echo >`, `mkdir`, `rm`, `open <app>`, `theme`, `wallpaper`, `save`… |
| 🧮 Calculatrice | Évaluateur d'expressions sûr (pas d'`eval`) : priorité, parenthèses, `^`, `%`, unaires |
| ⚙️ Paramètres | Profil, thème sombre/clair, fond d'écran, accent, sauvegarde, réinitialisation |
| ℹ️ À propos | Version, raccourcis, crédits |

## Architecture

```
index.html            point d'entrée
styles/               thèmes, bureau, fenêtres, apps (CSS pur)
src/core/             logique PURE (aucun DOM) → testée sous Node
  vfs.js              système de fichiers virtuel (arbre, chemins, (dé)sérialisation)
  save.js             format de sauvegarde versionné + checksum + export/import
  settings.js         réglages validés + thèmes/fonds d'écran
  wm.js               gestionnaire de fenêtres (état pur : focus, z, minimize, maximize, move, resize)
  calculator.js       parseur/évaluateur d'expressions
  terminal.js         moteur de commandes du terminal
  apps.js             registre des applications
  seed.js             contenu initial du système de fichiers
src/ui/               couche DOM : boot/lock, bureau, barre des tâches, menu, fenêtres, toasts, sauvegarde
src/apps/             montage des applications dans les fenêtres
src/main.js           amorçage et câblage
scripts/serve.mjs     serveur statique local (127.0.0.1 uniquement)
tests/                tests unitaires + fumée (node:test, sans dépendance)
```

Les modules `core/` n'accèdent jamais au DOM : ils sont importés et testés directement sous Node. Les modules `ui/` et `apps/` ne touchent au DOM que dans leurs fonctions d'initialisation, jamais à l'import (test de fumée inclus).

## Raccourcis

- `Ctrl + S` : sauvegarder le fichier dans le Bloc-notes
- `Échap` : fermer le menu Démarrer
- Double-clic sur la barre de titre : agrandir/restaurer une fenêtre
- Clic sur une icône du bureau : sélection ; double-clic : ouvrir
