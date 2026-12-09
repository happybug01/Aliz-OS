# 👤 Comptes, sauvegarde & synchronisation

Aliz-OS fonctionne **100 % hors ligne** dans le navigateur, et peut se synchroniser entre machines.

## Sauvegarde portable `.alizeos.json`

- 💾 dans la barre des tâches (ou `Ctrl+Alt+S`, ou menu Démarrer) → télécharge `alizeos-sauvegarde-YYYYMMDD-HHMMSS.alizeos.json`
- Contenu : réglages + tout le VFS (fichiers, corbeille, favoris, apps publiées, widgets, post-it, alarmes, raccourcis, activité, succès…)
- **Versionné** (`version: 1`) et **signé** (checksum FNV-1a sur JSON canonique) : un fichier modifié/corrompu est rejeté avec un code d’erreur explicite
- Restauration : Paramètres → Sauvegarde → « Restaurer », **ou** glisser-déposer le fichier `.alizeos.json` sur le bureau
- Autosave automatique dans `localStorage` (debounce 400 ms) à chaque changement

## Comptes locaux multi-profils (v1.15.0)

- Comptes stockés en `localStorage`, **PIN optionnel hashé + salé** (jamais en clair)
- Chaque compte a son **propre slot de sauvegarde** ; sélecteur de compte sur l’écran de verrouillage (« Changer de compte »)
- Panneau **🔑 Compte** dans Paramètres : créer/connecter/supprimer un compte

## Synchronisation GitHub (Gist privée)

- Token personnel (scope `gist`) saisi dans Paramètres → Compte ; la sauvegarde part dans un **Gist privé** (`alizeos.json`)
- Boutons : trouver le gist, **push**, **pull** ; synchro auto différée après chaque sauvegarde si un token est mémorisé
- Erreurs réseau/HTTP traduites en français (401/403/404…)

## Synchro chiffrée + code de pairage (v1.16.0/v1.17.0)

- La sauvegarde peut être **chiffrée AES-256-GCM** (PBKDF2, 150 000 itérations, mot de passe maître) avant d’être poussée sur le Gist
- **Code de pairage** `ALIZ1.…` : contient gist + mot de passe + token (si mémorisé) → à coller sur l’écran de verrouillage (🌐) du nouvel appareil pour se connecter en une fois

## Premier démarrage (OOBE, v1.20.0)

Au tout premier lancement : 2 choix — **Invité** (bureau direct) ou **Découvrir** (visite guidée animée en 10 étapes avec surlignage des éléments) puis **face de configuration** (nom du compte + PIN optionnel). Affiché une seule fois ; rejouable via À propos → « 🎬 Revoir la visite guidée ».
