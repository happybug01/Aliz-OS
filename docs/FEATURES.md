# ✨ Aliz-OS — Toutes les fonctionnalités

> Document aussi lu par l’app **📚 Aide** intégrée à l’OS (servi depuis `docs/FEATURES.md`).
> Version actuelle : **v1.24.0** — 83 applications (dont 35 jeux).

## 🖥️ Le système (noyau)

- Écran de démarrage + **écran de verrouillage** (code PIN optionnel, hash salé) + écran d’extinction
- **Premier démarrage façon Windows (OOBE)** : 2 choix — *Invité* (direct) ou *Découvrir* (visite guidée animée en 10 étapes) puis **face de configuration** (compte + PIN optionnel), affichée une seule fois (`🎬 Revoir la visite guidée` dans À propos)
- Gestionnaire de fenêtres : déplacer, redimensionner (3 poignées), réduire, agrandir, z-order, `Ctrl+W`
- **4 bureaux virtuels** (`Ctrl+1..4`, boutons barre des tâches), **snap** (bords souris + `Ctrl+Shift+←/→/↑`)
- `Alt+Tab` entre fenêtres + aperçus au survol dans la barre des tâches
- **Spotlight / recherche universelle** (`Ctrl+K`) : apps + fichiers + récents
- **Centre de notifications** 🔔 (historique, badge, **Ne pas déranger** 🔕)
- Menu Démarrer avec recherche + actions (sauvegarder, verrouiller, redémarrer, éteindre)
- Menu contextuel du bureau (clic droit / appui long mobile)
- Glisser-déposer de vrais fichiers (bureau → `/Téléchargements`, explorateur → dossier courant)
- Corbeille avec restauration et vidage ; presse-papiers partagé (historique) ; fichiers récents
- **Sauvegarde portable signée** `.alizeos.json` (versionnée + checksum) : bouton 💾 barre des tâches (`Ctrl+Alt+S`), glisser-déposer pour restaurer, autosave `localStorage`
- PC **et** mobile (tactile) : détection auto, réglage manuel, `?device=pc|mobile`
- Thème sombre forcé, 6 fonds d’écran procéduraux + fond perso, couleur d’accent, zoom 90–125 %

## 🆕 v1.22.0 — 15 nouvelles fonctions

1. **🧩 Widgets de bureau** — horloge, météo (open-meteo), citation du jour, batterie : déplaçables, supprimables (✕), persistés. Menu contextuel du bureau → « Widget : … »
2. **🖱️ Icônes de bureau déplaçables** — drag & drop à la souris, positions persistées dans la sauvegarde
3. **📝 Post-it** sur le bureau — texte éditable, couleurs, déplaçables, persistés (« Nouveau post-it »)
4. **🔐 Verrouillage d’applications (app lock)** — Paramètres → Sécurité : chaque app cochée demande le code PIN à l’ouverture
5. **🗜️ ZIP** — Explorateur : « 📦 .zip » exporte le dossier courant (téléchargé), « 🗜️ ZIP » importe un .zip dans le dossier courant ; terminal : `zip <dossier>`
6. **🔎 Recherche dans le contenu** (grep) — Explorateur « 🔎 contenu » (résultats avec n° de ligne, clic = ouvrir) et terminal `grep <texte> [chemin] [-i]`
7. **👁 Aperçu rapide (Quick Look)** — Explorateur « 👁 Aperçu » : métadonnées + extrait du fichier sélectionné (texte/image)
8. **⌨️ Raccourcis personnalisés** — Paramètres → Système : ex. `Ctrl+Alt+B` → Store (validation + détection des conflits avec les raccourcis système)
9. **📊 Activité** — app « Activité » : ouvertures, temps total, graphique des 7 derniers jours, top apps (suivi auto, persisté)
10. **⏰ Alarmes** — onglet « Alarmes » de l’Horloge : plusieurs alarmes (heure, libellé, jours), sonnerie + notification même fenêtres fermées
11. **🎨 Paint** — dessin canvas (palette, tailles, gomme, annuler `Ctrl+Z`), sauvegarde PNG dans `/Images`, `Ctrl+S`
12. **📸 Photomaton** — webcam (`getUserMedia`) → photos PNG dans `/Photos`, pellicule cliquable
13. **🖻️ Capture d’écran** — `getDisplayMedia` → PNG (téléchargé + `/Captures`)
14. **🔳 Code-barres CODE39** — générateur avec caractère de contrôle, export SVG/PNG, copie du SVG
15. **🏆 Succès (achievements)** des jeux — 8 trophées (premier jeu, 10/30 jeux joués, records Snake, cumul de points…), notification + son au déblocage, app « Succès » avec barres de progression

+ **📚 Aide embarquée** — l’app Aide affiche ce document (rendu Markdown sécurisé) + tous les raccourcis clavier.

## 🚀 v1.23.0 — 3 grosses nouveautés

1. **🎬 Studio Vidéo** — monteur vidéo multi-pistes : 3 pistes (vidéo / audio / textes), import de médias du VFS, clips **déplaçables au drag**, **double-clic = découpe**, trim (début/durée/point d'entrée), volume, **fondus** entrée/sortie (`fadeAlpha`), **textes superposés** (contenu, couleur, taille, position), aperçu canvas en lecture avec timecode `MM:SS.FF`, zoom de timeline, et **export WebM** via `canvas.captureStream()` + `MediaRecorder` (mix audio WebAudio). Projet persisté dans `/.donnees/videostudio.json` (donc dans `.alizeos.json`).
2. **🗄️ Aliz-DB** — **moteur SQL embarqué** (`src/core/sql.js`) : `CREATE TABLE`, `INSERT`, `SELECT` avec `JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`, agrégats (`COUNT/SUM/AVG/MIN/MAX`), `UPDATE`, `DELETE`, `DROP`, `SHOW TABLES`, expressions arithmétiques/comparaisons/`AND OR NOT`/`IN`/`LIKE`. Console dans l'app **Aliz-DB** (Ctrl+Entrée, exemples, tables de démo `films`/`realisateurs`, résultats en table ASCII) **et** commande `sql "…"` dans le terminal. Persistance dans `/.donnees/aldb.json`.
3. **⚡ Automatisations** — règles **« quand → alors »** (`src/core/automations.js`) : 8 déclencheurs (`startup`, `app-opened`, `file-created`, `file-modified`, `file-deleted`, `alarm`, `daily`, `manual`) et 8 actions (`notify`, `open-app`, `run-cmd`, `move-file`, `copy-file`, `save`, `lock`, `sound`). L'app **Automatisations** permet de créer/éditer/tester (🧪) les règles ; chaque exécution est écrite dans le **journal** (`/.donnees/automations-log.json`). Les événements sont émis par le noyau via `ctx.emit(...)` (ouverture d'app, démarrage, alarmes, fichiers créés/modifiés/supprimés dans l'Explorateur et le terminal `echo >`, `mkdir`, `rm`, `restore`).

## 🌍 v1.24.0 — Store open-source (vraies apps du web, licences libres)

Le Store 🛍️ propose une catégorie **« 🌍 Open-source »** : de vraies applications web open-source hébergées sur GitHub (licence vérifiée MIT/ISC…) : 2048 (gabrielecirulli), jspaint (1j01), Tower Game (iamkun), HexGL (BKcore), Markdown Editor (jbt)…

- **Installer en 1 clic** : le HTML est téléchargé via jsDelivr (CORS ok), **scanné** (audit src/core/security.js), puis **publié embarqué** dans l'OS (préfixe oss-, limite 300 Ko) → fonctionne ensuite **hors-ligne**
- **Exécution sandboxée** : l'app tourne dans une iframe sandbox="allow-scripts …" **sans allow-same-origin** → origine opaque, impossible d'atteindre l'OS ou vos fichiers ; base jsDelivr pour les assets, shim localStorage en mémoire
- Licence + repo affichés sur chaque fiche ; désinstallable comme toute app du Store
### 🌐 Grands logiciels libres connus (édition web/WASM hébergée par l’auteur)

En plus des apps GitHub embarquées, le Store épingle les **vraies éditions web** de logiciels libres célèbres (URLs vérifiées intégrables en iframe, licence affichée) :

- 🥬 **LibreOffice** (WASM/LOWA, MPL-2.0, démo officielle TDF — ~200 Mo au 1ᵉʳ lancement)
- 📓 **JupyterLite** (notebooks Python WASM/Pyodide, BSD-3) · 🎮 **RetroArch Web Player** (émulateurs WASM, GPL-3, ROMs à vous)
- ✏️ **Excalidraw** (MIT) · 📐 **draw.io/diagrams.net** (Apache-2.0) · 📊 **GeoGebra** (GPL-3) · 🌌 **Stellarium Web** (GPL-3)
- 💬 **Jitsi Meet** (visio E2EE, Apache-2.0) · 📝 **Etherpad** (Apache-2.0) · 📋 **HackMD** (AGPL-3)

Ces apps 🌐 se chargent en direct dans une iframe sandboxée (`src` distante, origine conservée mais isolée de l’OS) → nécessitent Internet ; les apps 📦 GitHub sont embarquées et marchent hors-ligne.
## 🧩 v1.24.0 — Couche de compatibilité (vrais jeux & apps existants)

1. **🎮 Jeux Flash .swf réels** → émulateur **Ruffle (WASM)** dans une VM sandboxée (iframe) — vos .swf + démo intégrée
2. **💾 Jeux MS-DOS réels** → **js-dos (DOSBox WASM)** servi par le site lui-même (vendor/jsdos + wdosbox.* à la racine) : DOOM shareware en 1 clic (bundle .jsdos), Wolfenstein 3D / Commander Keen / Duke Nukem 3D via fichiers DOS (bundle construit à la volée)
3. **🎁 Bibliothèque intégrée** : DOOM shareware (licence redistribuable) + démo SWF CC0 embarqués dans `jeux/`, servis par le site → **jouables hors-ligne** en 1 clic
4. **📱🔍 Analyse sans exécution** : .apk (manifeste, permissions, score), .exe Windows PE (machine/sections/imports/score), .jar, .iso, .dmg, ROM consoles — détection par octets magiques (src/core/compat.js)
5. App **🧩 Compatibilité** : Catalogue (18 vrais jeux/apps) + Bibliothèque intégrée / Mes fichiers / Machines (sessions, arrêt 1 clic) ; import binaire fidèle (latin1) dans /Téléchargements
## 🧰 Applications intégrées (sélection)

Explorateur, Bloc-notes (recherche, compteur, aperçu Markdown), Terminal (autocomplétion, historique), Calculatrice (parseur sans `eval`, historique), Horloge (chrono, minuteur, monde, **alarmes**), Galerie (fonds d’écran), Navigateur (onglets, historique, favoris, YouTube dans l’OS, mode lecture), Moniteur, Paramètres, À propos, **Store**, Corbeille, Tâches, Calendrier, Contacts, Pomodoro, Éditeur MD, Tableur (`=SUM`…), Convertisseur d’unités, Devises (taux en direct), Outils dev (Base64, SHA-256, JSON, diff…), Générateur de mdp, **Coffre-fort AES-256-GCM**, Météo, Actualités RSS, Horloge mondiale, Traducteur, Lecteur audio, Visionneuse, **Paint**, **Studio Vidéo**, **Aliz-DB**, **Automatisations**, **Photomaton**, **Capture d’écran**, **Code-barres**, **Activité**, **Succès**, **Aide**, **Compatibilité**…

## 🎮 Jeux (35)

Snake (refait v1.18 : file d’entrées, interpolation, accélération, bonus ⭐), 2048, Pendu, Démineur + 30 jeux v1.18.0 : Tetris, Casse-briques, Pong, Space Invaders, Astéroïdes, Flappy, Pac-Man, Runner, Cibles, Labyrinthe, Memory, Morpion (minimax), Puissance 4, Simon, Tape-la-taupe, Mastermind, Reversi, Taquin, Lights Out, Sokoban, Bataille navale, Blackjack, Yatzy, Pierre-feuille-ciseaux, Plus-ou-moins, Réaction, Dactylo, Quiz, Flood, Mots mêlés. Tous avec record persistant + **succès globaux** 🏆.

## 🛍️ Store & Studio Dev

- Store d’applications : fiches détaillées (notes ⭐, avis, changelog, captures, « Vous aimerez aussi »), tri, badges « MAJ dispo », installer/désinstaller, **publication de jeux 🎮** aussi
- **Studio Dev** : mini-IDE (éditeur numéroté + coloration + lint + aperçu live avec console), 5 modèles d’apps **+ 2 modèles de jeux**, import/export `.alizapp.json`, **« Ouvrir dans l’éditeur » après import**, publier dans le Store
- **Scan de sécurité** de chaque app publiée (20 règles, score /100, publication bloquée si « dangereuse », badge 🛡️, garde à l’installation) + badge **✅ Vérifié par Aliz-OS**
- **Import** : `.alizapp.json`, APK (natif = rapport d’analyse ; hybride web = app exécutable), `.exe`/`.dmg`/`.msi` (rapport d’analyse, jamais exécuté), avec onglet « 📥 Importer » et tests intégrés 🧪

## 👤 Comptes & synchronisation

- **Comptes locaux multi-profils** (PIN optionnel, slots de sauvegarde par compte, sélecteur sur l’écran de verrouillage)
- **Synchro GitHub privée** : Gist privé via votre propre token (scope `gist`), push/pull manuel ou auto
- **Synchro chiffrée AES-256-GCM** (PBKDF2 150k) + **code de pairage** `ALIZ1.…` pour connecter un nouvel appareil en un collage
- Panneau « 🔑 Compte » dans les Paramètres

## 🔒 Sécurité

- Code de verrouillage (hash salé), **app lock** par app (v1.22.0)
- Coffre-fort chiffré AES-256-GCM pour vos secrets
- Scan des apps publiées (voir ci-dessus), rapport APK (permissions), analyse binaires
- Sauvegarde signée (checksum) et versionnée ; aperçu Markdown échappé (anti-XSS)

## 🔧 Raccourcis clavier

`Ctrl+Espace` menu Démarrer · `Ctrl+K` recherche · `Alt+Tab` fenêtre suivante · `Ctrl+W` fermer · `Ctrl+Shift+←/→/↑` snap · `Ctrl+1..4` bureaux · `Ctrl+Shift+N` nouveau Bloc-notes · `Ctrl+Alt+S` sauvegarder · **+ vos raccourcis perso** (Paramètres → Système)
