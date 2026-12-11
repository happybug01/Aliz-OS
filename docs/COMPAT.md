# 🧩 Aliz-Compat — couche de compatibilité (v1.24.0)

Aliz-OS peut faire tourner des **vrais jeux et applications existants** (pas seulement les apps natives de l'OS) :

| Format réel | Exemples | Ce que fait Aliz-OS |
| --- | --- | --- |
| `.swf` (Adobe Flash) | jeux Newgrounds/Kongregate, animations | **joue** via Ruffle (WASM) dans une VM sandboxée |
| `.exe`/`.com`/`.bat` MS-DOS, `.jsdos` | DOOM, Wolfenstein 3D, Commander Keen, Duke Nukem 3D (shareware) | **joue** via js-dos (DOSBox WASM) ; bundle construit à la volée pour les fichiers DOS |
| `.apk` Android | vraies apps (F-Droid…) | **analyse** (manifeste AXML, permissions, score de sécurité) + extraction des apps web hybrides (`assets/www`) |
| `.exe` Windows (PE) | 7-Zip, Notepad++, mspaint.exe… | **rapport d'audit PE** (machine, sous-système, sections, imports, score /100) — jamais exécuté |
| `.jar` Java | Minecraft Classic 0.30 | rapport (JVM requise, impossible dans un navigateur) |
| `.iso`, `.dmg`, `.msi`, ROM (`.nes/.gba/.gbc/.sfc/.z64/.bin…`) | ISO Windows/Linux, apps macOS, ROM NES/GB/SNES/N64/Mega Drive | détection + rapport (console identifiée ; pour les ROM, il vous faut VOTRE copie légale) |

## 🎁 Bibliothèque intégrée (fournie avec l'OS)

Des jeux **gratuitement redistribuables** sont embarqués dans le dépôt (dossier `jeux/`) et servis
par le site lui-même : ils se lancent **hors-ligne**, en fetch même-origine (`./jeux/...`), sans aucun
CDN externe au moment de jouer.

| Fichier | Jeu | Licence |
| --- | --- | --- |
| `jeux/doom-shareware.jsdos` | DOOM épisode 1, shareware v1.9 (id Software, 1993) | Shareware id Software — redistribution libre non commerciale |
| `jeux/flash-demo.swf` | plus petit SWF valide (mathiasbynens/small) | CC0 |

**Règle de licence de l'OS** (documentée dans `jeux/README.md`) : on n'embarque que du logiciel
gratuit et librement redistribuable (open-source MIT/GPL/CC0, freeware, shareware explicitement
redistribuable). Les jeux propriétaires ne sont jamais embarqués : l'OS se contente de les analyser
(rapport) ou de les exécuter si VOUS fournissez votre copie légale.

## Détection

`src/core/compat.js` (module pur, testé) détecte le format par **octets magiques** + extension :
`FWS/CWS/ZWS` (SWF), `MZ`+`PE\0\0` (Windows) vs `MZ` simple (MS-DOS), `PK\x03\x04` puis sous-classification
(APK = `AndroidManifest.xml`, JAR = `META-INF/MANIFEST.MF`, bundle = `*.jsdos`), `IWAD/PWAD`, `CD001` à 0x8001 (ISO),
`D0CF11E0` (MSI/OLE), `7F ELF`, Mach-O, `dex`, trailer `koly` (DMG), extensions ROM.

## Runners (émulateurs)

- **Ruffle 0.8.0** (Flash → WASM) : chargé depuis `https://cdn.jsdelivr.net/npm/@ruffle-rs/ruffle@0.8.0/ruffle.js` (CORS `*`)
- **js-dos v7** (DOSBox → WASM) : servi **par le site lui-même** — js-dos v7 charge `wdosbox.js`/`wdosbox.wasm`
  relativement à l'URL de la page (son `pathPrefix` est codé en dur à `""`), donc :
  - `vendor/jsdos/js-dos.js` (chargé par la page hôte du runner)
  - `wdosbox.js` + `wdosbox.wasm` **à la racine du dépôt** (servis à la racine du site)
- Chaque session tourne dans une **iframe sandboxée** (`sandbox="allow-scripts allow-same-origin …"`) :
  le jeu ne voit ni le VFS ni le reste de l'OS. Onglet **Machines** pour voir/arrêter les sessions.

## Bundle DOS construit à la volée

`buildDosBundle(files, mainExe)` produit un zip au format v7 (`.jsdos/jsdos.json` + `.jsdos/dosbox.conf`
avec `[autoexec] mount c . / c: / <MAIN> / exit`) + les variantes legacy v6 (`game.jsdos`, `jsdos.conf`),
zippé avec `buildZipStored` (`src/core/apk.js`), puis passé à `ci.run(blobUrl)`.

## Catalogue de vrais jeux/apps

`CATALOG` dans `src/core/compat.js` (18 entrées) : entrées « url » téléchargeables directement
(DOOM shareware 1.9 — redistribuable librement par id Software — via un bundle `.jsdos` sur GitHub raw, CORS `*`)
et entrées « file » où l'utilisateur fournit son propre fichier légal (Wolf3D, Keen, ROM…).

## Import binaire fidèle

Le VFS ne stocke que des chaînes : les fichiers binaires importés via l'app Compatibilité sont stockés
en **latin1** (`bytesToLatin1` / `latin1ToBytes`), ce qui préserve les octets à l'identique (y compris dans la
sauvegarde JSON `.alizeos.json`). Ils sont enregistrés dans `/Téléchargements`.

## Sécurité

- Jamais d'exécution de code étranger hors sandbox : PE/MSI/DMG/ELF/Mach-O/DEX/ROM/ISO/JAR → **rapport uniquement**
- APK : réutilise l'analyse existante (`src/core/apk.js` + `src/core/binfmt.js`)
- Les émulateurs eux-mêmes sont des WASM tiers servis en lecture seule (Ruffle depuis CDN épinglé, js-dos depuis le dépôt)
