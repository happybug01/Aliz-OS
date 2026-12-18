# ✦ Aliz-OS

**Système d'exploitation complet dans votre navigateur** — [▶ **Lancer Aliz-OS en ligne**](https://alizos.linkpc.net/) · [miroir GitHub Pages](https://happybug01.github.io/Aliz-OS/) · zéro dépendance · zéro build · HTML/CSS/JS natifs

> **Ce n'est pas une maquette d'interface.** Aliz-OS est un **vrai système d'exploitation exécuté par votre navigateur** : noyau de gestion de fenêtres, système de fichiers virtuel persistant, registre d'applications, verrouillage par code, bureaux virtuels — le tout sauvegardé dans **un seul fichier portable** que vous restaurez sur n'importe quelle machine.

Zéro dépendance, zéro build : HTML/CSS/JS en modules ES natifs. **v1.24.0** — 83 apps (35 jeux), 255 tests.

## 🌐 Le site en ligne (GitHub Pages)

1. Ouvrir **https://alizos.linkpc.net/** (site servi à la racine du domaine perso ; miroir : https://happybug01.github.io/Aliz-OS/)

(Pages est déjà activé sur le dépôt ; le workflow `.github/workflows/pages.yml` redéploie automatiquement le site à chaque push sur `main`.)


> **🌍 Store open-source (v1.24.0)** : le Store propose aussi de **vraies applications web open-source** (GitHub — 2048, jspaint/MS-Paint, Tower Game, HexGL, Markdown Editor… licences MIT/ISC vérifiées). « ⬇ Installer » télécharge le code via jsDelivr, le **scanne** (audit de sécurité), l'**embarque dans l'OS** (fonctionne ensuite hors-ligne) et le lance dans une **iframe sandboxée** (pas d'accès à vos données). Voir src/core/ossstore.js. Y figurent aussi les **grandes éditions web de logiciels libres connus** : 🥬 LibreOffice (WASM), 📓 JupyterLite, 🎮 RetroArch web, ✏️ Excalidraw, 📐 draw.io, 📊 GeoGebra, 🌌 Stellarium Web, 💬 Jitsi Meet, 📝 Etherpad, 📋 HackMD.
> **Modèle « OS sobre + Store » (v1.24.0)** : seules les **applis de base de l'OS** (Explorateur, Terminal, Bloc-notes, Calculatrice, Paramètres, Store, Horloge, Galerie, Navigateur, Moniteur, Corbeille, À propos) et **nos applis phares** (Studio Dev, Coffre-fort, Studio Vidéo, Aliz-DB, Automatisations, 🧩 Compatibilité) sont préinstallées — 18 apps, non désinstallables. **Tout le reste** (les 35 jeux, utilitaires, média, productivité…) est dans le **Store** 🛍️ : installable en 1 clic, et le double-clic sur un fichier installe automatiquement le bon lecteur.

## 🖥️ Deux versions : PC et mobile

- **Version PC** (clavier/souris) : raccourcis globaux (`Ctrl+Espace`, `Ctrl+K`, `Alt+Tab`, `Ctrl+W`, `Ctrl+Shift+Flèches` pour aimanter), aperçus des fenêtres au survol de la barre des tâches, menus contextuels au clic droit, 4 bureaux virtuels (`Ctrl+1..4`), snap des fenêtres en tirant vers les bords.
- **Version mobile** (tactile) : grandes cibles tactiles, fenêtres en plein écran, simple toucher pour ouvrir, appui long pour le menu contextuel, barre des tâches élargie.
- Détection automatique (pointeur tactile / largeur d'écran), forcable via `?device=pc` ou `?device=mobile` dans l'URL, ou dans **Paramètres → Apparence → Mode d'affichage** (Auto / PC / Mobile).

## 🧰 Applications (12)

| App | Description |
| --- | --- |
| 🌐 **Navigateur** | Vrai navigateur intégré : **onglets**, barre d'adresse (URL ou recherche Bing), historique, favoris, pastille 🔒/⚠, **vidéos YouTube lues dans l'OS** (embed), sites X-Frame-Options en **mode lecture dans l'OS** (ou ↗ nouvel onglet) |
| 📁 Explorateur | VFS : créer, renommer, corbeille, télécharger, importer (bouton **ou glisser-déposer**), **tri (nom/taille/date/type)**, **filtre en direct**, fichiers cachés, **fichiers récents** |
| 🗑️ Corbeille | Restaurer / supprimer définitivement / vider (index des origines conservé dans les sauvegardes) |
| 📝 Bloc-notes | `Ctrl+S`, `Ctrl+F` recherche, compteur caractères/mots/lignes, **aperçu Markdown** |
| ⌨️ Terminal | `help`, `ls`, `cd`, `cat`, `echo >`, `mkdir`, `rm` (corbeille, `rm -f` définitif), `trash`, `restore`, `purge`, `open`, `theme`, `wallpaper`, `save`, `alizefetch`, **autocomplétion Tab**, historique ↑↓ |
| 🧮 Calculatrice | Parseur sans `eval` (priorité, parenthèses, `^`, `%`), **historique cliquable**, clavier |
| 💣 Démineur | 3 niveaux, 1er clic sûr, drapeaux (clic droit), flood fill, chrono |
| ⏱️ Horloge | Horloge, chronomètre, minuteur, **horloges mondiales (10 fuseaux)** |
| 🖼️ Galerie | 6 fonds procéduraux + **fond personnalisé importé** (image → dataURL) |
| 📊 Moniteur | Uptime, fenêtres/processus cliquables, disque virtuel, corbeille, favoris, mode d'affichage |
| ⚙️ Paramètres | Profil, thèmes (sombre/clair/**auto jour-nuit**), zoom 90–125 %, **mode PC/mobile**, accent, **code de verrouillage (hash salé)**, ne pas déranger, sauvegarde, réinitialisation |
| ℹ️ À propos | Version, raccourcis, crédits |
| 🛍️ **Store** | **Magasin d’applications** : fiches détaillées (⭐ notes et avis publiables, captures, changelog, éditeur, taille, téléchargements), tri (populaires / mieux notés / nouveautés), badges « MAJ dispo », « Vous aimerez aussi » — **installer / désinstaller** (chargement à la demande, état et avis sauvegardés dans `.alizeos.json`) |
| 👨‍💻 **Studio Dev** | **Mini-IDE embarqué** : éditeur (numéros de ligne, coloration, lint en direct), **aperçu en direct** avec console, 5 modèles, import/export de paquets `.alizapp.json`, changelog par version — publiez vos apps dans le Store (catégorie 🧑‍💻 Communauté), avec **aperçu live** dans leur fiche ; le code part dans votre sauvegarde `.alizeos.json` |
| 🛡️ **Scan de sécurité** | Chaque app publiée est **scannée** (eval, imports externes, exfiltration, obfuscation…) : score /100 + rapport avec n° de ligne, **publication bloquée si « dangereuse »** (sauf override), **garde à l’installation** dans le Store, badge 🛡️/⚠️/🚨 sur les cartes et les fiches, rapport détaillé dans la fiche |
| ✅ **Badge « Vérifié par Aliz-OS »** | Audit automatisé à la publication : score ≥ 90 et aucun signalement grave → badge ✅ (fiche Store + cartes + Studio Dev), bouton « 🔍 Audit » pour re-auditer à tout moment |
| 📦 **Import .apk/.zip** | Lecteur ZIP embarqué : APK natif → rapport d’analyse (paquet, version, **permissions auditées** : SMS/contacts/caméra…) mais non exécutable dans un navigateur ; app **hybride web** (assets/www) → convertie en app Aliz-OS exécutable (fichiers extraits dans le VFS, iframe sandboxée) |
| ✅ Tâches | Liste persistante : ajouter/cocher/filtrer/supprimer |
| 📅 Calendrier | Vue mois, événements par jour, aujourd'hui surligné |
| 👤 Contacts | Carnet local avec recherche (nom/tél/email/note) |
| 🍅 Pomodoro | Minuteur de concentration 25/5/15, cycles, bip sonore |
| 📝 Éditeur MD | Markdown + aperçu en direct, sauvegarde en `.md` |
| 🧮 Tableur | Grille éditable, formules `=SUM(A1:A3)`, `=AVERAGE`, `=MAX*…`, import/export CSV |
| 📏 Convertisseur | Longueur, masse, volume, données, vitesse, durée, température |
| 💱 Devises | Taux en direct (open.er-api.com) + taux de secours hors ligne |
| 🛠️ Outils dev | Base64, SHA-256, JSON (jolifier/valider), URL, dates↔timestamps, UUID, diff |
| 🔑 Générateur mdp | Mots de passe crypto locaux, entropie en bits, indicateur de force |
| 🔐 Coffre-fort | Entrées chiffrées **AES-256-GCM** (PBKDF2 150k itérations, mot de passe maître) |
| 🌤️ Météo | open-meteo : ville ou 📍 géolocalisation, prévisions 7 jours |
| 📰 Actualités | Flux RSS (France Info, Le Monde, 20 Minutes, L'Express, Futura, BBC) lus dans l'OS |
| 🌍 Horloge mondiale | Fuseaux ajoutables, mise à jour en direct |
| 🗣️ Traducteur | MyMemory : 14 langues, auto-détection, swap ⇄ |
| 🎵 Lecteur audio | Playlist des fichiers audio du VFS, import, progression, volume |
| 🖼️ Visionneuse | Grille des images du VFS, plein écran, zoom, ← → |
| 🔢 2048 / 🐍 Snake / 🎯 Pendu | Trois jeux jouables clavier + tactile (swipe) |
| 🎬 **Studio Vidéo** | **Monteur vidéo** : timeline **multi-pistes** (vidéo/audio/textes), clips déplaçables (drag), **découpe au double-clic**, trim, fondus, **superpositions de texte** (couleur/taille/position), aperçu en direct, **export WebM** (MediaRecorder) |
| 🗄️ **Aliz-DB** | **Base de données SQL embarquée** : console SQL (CREATE/INSERT/SELECT avec JOIN/WHERE/GROUP BY/ORDER BY/LIMIT/UPDATE/DELETE/SHOW), exemples prêts à l'emploi, tables persistées dans la sauvegarde — aussi dans le terminal avec la commande `sql` |
| ⚡ **Automatisations** | **Moteur de règles « quand → alors »** : 8 déclencheurs (démarrage, app ouverte, fichier créé/modifié/supprimé, alarme, heure fixe/journalier, manuel) → 8 actions (notification, ouvrir une app, commande terminal, déplacer/copier un fichier, sauvegarder, verrouiller, son) + **journal** des exécutions |
| 🧩 **Compatibilité** | **Couche de compatibilité** pour les vrais jeux/apps existants : jeux **Flash .swf** (Ruffle WASM), jeux **MS-DOS** (.exe/.jsdos → DOSBox WASM — **DOOM shareware jouable en 1 clic**), analyse .apk/.exe Windows/.dmg/.iso/ROM avec rapport d’audit — le tout dans des machines virtuelles sandboxées |

## ✨ 20+ fonctions système

1. Écran de démarrage + **verrouillage (code PIN optionnel, hash salé)** + écran d'extinction
2. Gestionnaire de fenêtres : déplacer, redimensionner (3 poignées), réduire, agrandir, z-order, `Ctrl+W`
3. **4 bureaux virtuels** (`Ctrl+1..4`, boutons dans la barre des tâches)
4. **Snap** des fenêtres (bords à la souris, `Ctrl+Shift+←/→/↑`)
5. **Alt+Tab** entre fenêtres ; aperçus au survol dans la barre des tâches
6. **Spotlight / recherche universelle** (`Ctrl+K`) : apps + fichiers + récents
7. **Centre de notifications** (🔔) avec historique + badge + **Ne pas déranger** (🔕)
8. Menu Démarrer avec recherche d'apps + actions (sauvegarder, verrouiller, redémarrer, éteindre)
9. **Sauvegarde rapide 💾** dans la barre des tâches (`Ctrl+Alt+S`)
10. Menu contextuel du bureau (clic droit / appui long mobile) : nouveau fichier/dossier, fond d'écran, recherche, sauvegarde, paramètres
11. Glisser-déposer de fichiers réels (bureau → `/Téléchargements`, explorateur → dossier courant)
12. Corbeille avec restauration et vidage
13. Presse-papiers partagé (historique) entre applications
14. Fichiers récents (ouverts via spotlight/explorateur)
15. Explorateur : tri, filtre, fichiers cachés, vues grille/liste
16. Bloc-notes : recherche, compteur de mots, aperçu Markdown sécurisé (échappement XSS)
17. Terminal : autocomplétion Tab (commandes + chemins), historique, `Ctrl+L`
18. Navigateur : historique, favoris, page de démarrage, recherche intégrée
19. **Sauvegarde portable signée** : `.alizeos.json` versionné + checksum, restauration sur toute machine, autosave `localStorage` — **simplifiée** : clic 💾 (barre des tâches/menu) avec barre de progression réaliste, ou **glisser-déposer le fichier `.alizeos.json` sur le bureau** pour restaurer immédiatement
20. **Temps de chargement réalistes** : barres de progression à l'export/import de sauvegarde et au téléchargement de fichiers
20. Moniteur d'activité (processus, disque, uptime, mode)
21. Thème **automatique jour/nuit**, zoom d'interface 90–125 %, 6 fonds d'écran animés + fond perso
22. Horloges mondiales, chronomètre, minuteur
23. Démineur complet (3 niveaux)
24. Deux versions d'interface : **PC clavier/souris** et **mobile tactile** (auto-détection + réglage + `?device=`)

## 🆕 v1.22.0 — 15 nouvelles fonctions

1. 🧩 **Widgets de bureau** déplaçables (horloge, météo, citation, batterie) — menu contextuel du bureau
2. 🖱️ **Icônes de bureau déplaçables** (drag & drop, positions persistées)
3. 📝 **Post-it** éditables et colorés sur le bureau
4. 🔐 **Verrouillage d’apps par PIN** (Paramètres → Sécurité)
5. 🗜️ **ZIP** : exporter un dossier en `.zip`, importer un `.zip` (Explorateur + `zip` dans le terminal)
6. 🔎 **Recherche dans le contenu des fichiers** (grep VFS : Explorateur + `grep` dans le terminal)
7. 👁️ **Aperçu rapide** (Quick Look) de la sélection dans l’Explorateur
8. ⌨️ **Raccourcis clavier personnalisés** vers n’importe quelle app (Paramètres → Système)
9. 📊 **Activité** : statistiques d’utilisation (ouvertures, temps, graphique 7 jours)
10. ⏰ **Alarmes multiples** (Horloge → Alarmes) avec notification + son
11. 🎨 **Paint** (dessin → PNG)
12. 📸 **Photomaton** (webcam → `/Photos`)
13. 🖻️ **Capture d’écran** (PNG)
14. 🔳 **Générateur de codes-barres CODE39** (SVG/PNG)
15. 🏆 **Succès (achievements)** des 35 jeux, avec app dédiée

+ 📚 **Aide embarquée** (cette doc, rendue dans l’OS) + handle de debug `window.__aliz`.

## 🚀 v1.23.0 — 3 grosses nouveautés

1. 🎬 **Studio Vidéo** — un vrai monteur vidéo dans l'OS : 3 pistes (vidéo / audio / textes), importer des médias du VFS, **glisser les clips** sur la timeline, **double-clic = découper**, ajuster début/durée/volume, **fondus** entrée/sortie, **textes superposés** personnalisables, lecture avec timecode, et **export WebM** jouable partout. Le projet est sauvegardé dans `.alizeos.json`.
2. 🗄️ **Aliz-DB** — un **moteur SQL embarqué** : écrivez du vrai SQL (`SELECT … FROM … JOIN … WHERE … ORDER BY … LIMIT`, `INSERT`, `UPDATE`, `DELETE`, `CREATE TABLE`, `SHOW TABLES`…) dans l'app **Aliz-DB** (exemples inclus, tables de démo `films`/`realisateurs`) ou directement dans le **terminal** avec `sql "…"`. Les tables vivent dans le VFS et suivent votre sauvegarde.
3. ⚡ **Automatisations** — des **règles « quand → alors »** qui rendent l'OS vivant : *quand* je démarre l'OS / ouvre une app / un fichier est créé, modifié ou supprimé / une alarme sonne / à 08:00 tous les jours → *alors* notifier, ouvrir une app, lancer une commande du terminal, déplacer/copier un fichier, sauvegarder, verrouiller l'écran ou jouer un son. Chaque exécution est consignée dans le **journal** (bouton 🧪 « Tester » pour essayer une règle immédiatement).

## 🧩 v1.24.0 — Couche de compatibilité (vrais jeux & apps existants)

1. **🎮 Jeux Flash (.swf réels)** → émulateur **Ruffle (WASM)** dans une machine virtuelle sandboxée — vos propres .swf + démo intégrée
2. **💾 Jeux MS-DOS réels** → **js-dos (DOSBox compilé en WASM)**, servi localement par le site : **DOOM shareware 1.9 jouable en 1 clic** (bundle .jsdos téléchargé), Wolfenstein 3D / Commander Keen / Duke Nukem 3D en fournissant les fichiers DOS (bundle construit à la volée)
3. **📱🔍 Tout le reste est analysé, jamais exécuté** : .apk (permissions + app web hybride), .exe Windows (rapport PE : machine, sections, imports, score), .jar Java, .iso, .dmg macOS, ROM de consoles — détection par octets magiques + rapport d’audit

**🎁 Bibliothèque intégrée** : DOOM shareware (redistribuable) embarqué dans `jeux/` → jouable hors-ligne en 1 clic.

App **🧩 Compatibilité** : onglets Catalogue (18 vrais jeux/apps référencés) / Mes fichiers / Machines (sessions en cours, arrêt en un clic). Import binaire fidèle (latin1) dans `/Téléchargements`.

## 📚 Documentation

Tout est documenté dans [`docs/`](docs/) : [FEATURES.md](docs/FEATURES.md) (toutes les fonctions, lu aussi par l’app Aide de l’OS), [ARCHITECTURE.md](docs/ARCHITECTURE.md), [ACCOUNTS.md](docs/ACCOUNTS.md) (comptes, Gist, chiffrement, pairage), [STUDIO_DEV.md](docs/STUDIO_DEV.md) (publier des apps/jeux), [SECURITY.md](docs/SECURITY.md), [DOMAIN.md](docs/DOMAIN.md) (domaine perso), [COMPAT.md](docs/COMPAT.md) (couche de compatibilité : vrais jeux/apps existants), [TESTING.md](docs/TESTING.md).

## 💾 Sauvegarde / restauration

- Menu Démarrer → 💾 (ou barre des tâches) télécharge `alizeos-sauvegarde-YYYYMMDD-HHMMSS.alizeos.json` : **fichiers + corbeille + favoris + récents + tous les réglages** (y compris le hash du code de verrouillage).
- Sur une autre machine : Paramètres → Sauvegarde → « Restaurer une sauvegarde » → tout revient à l'identique.
- Fichier **versionné** (`version: 1`) et **signé par empreinte** (FNV-1a sur JSON canonique) : modifié/corrompu → rejeté avec code d'erreur explicite.

## 🧪 Tests

```bash
npm test    # node --test, zéro dépendance — 255 tests
```

Cœurs purs testés sous Node : VFS, corbeille, sauvegarde (checksum, versions), fenêtres (bureaux, snap), calculatrice, démineur (graine déterministe), horloge, navigateur (URL/historique/favoris), presse-papiers, recherche, raccourcis, PIN, markdown (anti-XSS), fuseaux, récents, requêtes fichiers, réglages + fumée (tous les modules importés sans DOM) + intégration « machine A → export → machine B ».

## 🚀 Lancer en local

```bash
npm start    # http://127.0.0.1:8080  (?demo ouvre 3 apps ; ?device=mobile force la version tactile)
```

## Architecture

```
index.html            entrée (chemins relatifs → compatible sous-dossier Pages)
styles/               thèmes, bureau, fenêtres, apps, version mobile (CSS pur)
src/core/             logique PURE (aucun DOM) → testée sous Node (71 modules)
src/ui/               DOM : boot/lock, bureau, barre des tâches, menu, fenêtres, toasts,
                      spotlight, menu contextuel, sauvegarde
src/apps/             83 applications
src/main.js           amorçage : détection PC/mobile, raccourcis globaux, câblage
scripts/serve.mjs     serveur statique 127.0.0.1 uniquement
.github/workflows/    déploiement auto GitHub Pages
tests/                node:test
```
