# 🧪 Tests & vérification

## Tests unitaires (zéro dépendance)

```bash
npm test        # node --test tests/*.mjs  → 227 tests
```

Tous les modules `src/core/` sont **purs (sans DOM)** et testés sous Node : VFS, corbeille, sauvegarde (checksum/versions), fenêtres, calculatrice, jeux (logique pure), horloge, alarmes, activité, app lock, raccourcis perso, widgets/post-it, ZIP, grep, aperçu, paint, CODE39, succès, sécurité, APK/binfmt, comptes/Gist (fetch mocké), onboarding, markdown (anti-XSS)… + test de fumée qui importe **tous** les modules UI/apps sans DOM.

## Lancer en local

```bash
npm start       # http://127.0.0.1:8080  (?device=mobile pour la version tactile)
```

## E2E navigateur (optionnel, dev)

Harnais Puppeteer (à reconstruire si le sandbox est nettoyé : `npm i puppeteer` + libs système Chromium), scripts dans `/tmp/e2e`, exécutés avec `SITE=http://127.0.0.1:8124/` (serveur local) ou `SITE=https://happybug01.github.io/Aliz-OS/` (live) : scénarios onboarding, store, Studio Dev, jeux (30/30), v1.22.0 (29/29 : widgets, post-it, app lock, raccourci perso, activité, paint, code-barres, zip/grep/aperçu, alarmes, succès, aide…).

## Cache-bust / déploiement

```bash
# bump de version (package.json + OS_VERSION dans src/core/seed.js) puis :
node scripts/bust.mjs     # réécrit l'import map ?v=VERSION dans index.html
npm test
```

Push sur `main` → le workflow `.github/workflows/pages.yml` déploie sur GitHub Pages. Côté utilisateur : **Ctrl+F5** (le CDN garde l’ancien index ~10 min).
