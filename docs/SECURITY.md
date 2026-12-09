# 🔒 Sécurité dans Aliz-OS

## Côté session

- **Écran de verrouillage** avec code PIN optionnel, stocké uniquement **hashé + salé** (jamais en clair, même dans la sauvegarde)
- **App lock (v1.22.0)** : Paramètres → Sécurité → cocher les applications à protéger ; à chaque ouverture, le code PIN est demandé (refus explicite si aucun PIN n’est défini)
- Comptes locaux multi-profils, chacun avec son PIN et son slot de sauvegarde

## Côté données

- **Coffre-fort** 🔐 : entrées chiffrées **AES-256-GCM** (WebCrypto), clé dérivée par **PBKDF2-SHA-256, 150 000 itérations**, mot de passe maître
- **Synchro chiffrée** : la sauvegarde peut être chiffrée avant d’être poussée sur le Gist privé (même algos)
- **Sauvegarde signée** : `.alizeos.json` versionné + checksum FNV-1a → toute modification est détectée et rejetée
- Aperçu Markdown **échappé** (anti-XSS) dans le Bloc-notes / l’Éditeur MD / l’Aide

## Côté apps publiées (Store)

Chaque app publiée par le Studio Dev est **scannée** (`src/core/security.js`, 20 règles : `eval`, imports externes, exfiltration réseau, obfuscation, accès locaux dangereux…) :

- **score /100** + niveau (sûr / à vérifier / dangereux) + rapport détaillé (n° de ligne)
- publication **bloquée** si « dangereux » (sauf override explicite)
- **garde à l’installation** dans le Store (confirmation si signalement)
- badge 🛡️ (sûr) / ⚠️ (à vérifier) / 🚨 (dangereux) sur les cartes et fiches
- **✅ Vérifié par Aliz-OS** : audit automatique à la publication (score ≥ 90, aucun signalement grave) + bouton « 🔍 Audit » pour re-auditer

## Côté import de fichiers externes

- APK natif → **analyse seule** (dex illisible dans un navigateur) ; APK hybride web → converti en app bac à sable (iframe `sandbox`)
- `.exe`/`.dmg`/`.msi` → **rapport d’analyse uniquement, jamais exécuté**
- Prévisualisations/preview des fichiers sans exécution
