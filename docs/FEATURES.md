# ✨ Aliz-OS — Toutes les fonctionnalités

> Document aussi lu par l’app **📚 Aide** intégrée à l’OS (servi depuis `docs/FEATURES.md`).
> Version actuelle : **v1.22.0** — 79 applications (dont 35 jeux).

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

## 🧰 Applications intégrées (sélection)

Explorateur, Bloc-notes (recherche, compteur, aperçu Markdown), Terminal (autocomplétion, historique), Calculatrice (parseur sans `eval`, historique), Horloge (chrono, minuteur, monde, **alarmes**), Galerie (fonds d’écran), Navigateur (onglets, historique, favoris, YouTube dans l’OS, mode lecture), Moniteur, Paramètres, À propos, **Store**, Corbeille, Tâches, Calendrier, Contacts, Pomodoro, Éditeur MD, Tableur (`=SUM`…), Convertisseur d’unités, Devises (taux en direct), Outils dev (Base64, SHA-256, JSON, diff…), Générateur de mdp, **Coffre-fort AES-256-GCM**, Météo, Actualités RSS, Horloge mondiale, Traducteur, Lecteur audio, Visionneuse, **Paint**, **Photomaton**, **Capture d’écran**, **Code-barres**, **Activité**, **Succès**, **Aide**…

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
