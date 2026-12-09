# 🧑‍💻 Studio Dev — créer, publier, importer

Le **Studio Dev** (app 💻) est un mini-IDE embarqué dans Aliz-OS.

## Écrire une app / un jeu

- Onglet **✏️ Studio** : éditeur avec numéros de ligne, coloration syntaxique, **lint en direct**, **aperçu live** (iframe sandboxée + console intégrée)
- **Modèles** : 5 modèles d’apps + **2 modèles de jeux 🎮** (clic rapide, mini-snake) — code autonome (pas d’import relatif : les apps publiées tournent depuis une Blob URL)
- Changelog par version, compteur de téléchargements
- Le code publié est **scanné** (voir `docs/SECURITY.md`) et part dans votre sauvegarde `.alizeos.json`

## Publier dans le Store

- Bouton « Publier » → l’app/jeu apparaît dans la catégorie **🧩 Communauté** du Store, avec fiche (notes ⭐, avis, changelog, **aperçu live**), badge 🛡️/✅, boutons Installer/Désinstaller
- **Les jeux publiés sont jouables directement** depuis le Store (bouton « ▶ Jouer ») — v1.21.0

## Importer (onglet 📥 Importer)

- **`.alizapp.json`** : paquet d’app Aliz-OS → importé, puis **« ✏️ Ouvrir dans l’éditeur (coder) »** pour le modifier avant publication
- **APK** : natif → rapport d’analyse (paquet, version, permissions auditées, compat API 24–36) mais **non exécutable dans un navigateur** ; **hybride web** (`assets/www`) → converti en app Aliz-OS exécutable
- **`.exe` / `.dll` / `.dmg` / `.msi`** : analyse binaire (PE : arch, DLL importées, UPX, .NET, URLs ; DMG : koly, plist, Mach-O) → rapport, **jamais exécuté**
- Galerie de 6 formats avec boutons **🧪 Tester** qui lancent les vrais analyseurs sur des échantillons intégrés
