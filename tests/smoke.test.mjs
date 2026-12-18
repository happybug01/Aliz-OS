import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const CORE_MODULES = [
  'src/core/vfs.js', 'src/core/save.js', 'src/core/settings.js', 'src/core/wm.js',
  'src/core/calculator.js', 'src/core/terminal.js', 'src/core/apps.js', 'src/core/seed.js',
  'src/core/trash.js', 'src/core/mines.js', 'src/core/clock.js',
  'src/core/browser.js', 'src/core/clipboard.js', 'src/core/search.js', 'src/core/shortcuts.js',
  'src/core/pin.js', 'src/core/markdown.js', 'src/core/timezones.js', 'src/core/recent.js',
  'src/core/filequery.js'
];
const UI_MODULES = [
  'src/ui/storage.js', 'src/ui/toasts.js', 'src/ui/boot.js', 'src/ui/desktop.js', 'src/ui/taskbar.js',
  'src/ui/startmenu.js', 'src/ui/windows.js', 'src/ui/saveui.js', 'src/ui/spotlight.js', 'src/ui/contextmenu.js',
  'src/ui/progress.js'
];
const APP_MODULES = [
  'src/apps/files.js', 'src/apps/notepad.js', 'src/apps/terminal.js',
  'src/apps/calculator.js', 'src/apps/settings.js', 'src/apps/about.js',
  'src/apps/trash.js', 'src/apps/mines.js', 'src/apps/clock.js', 'src/apps/gallery.js',
  'src/apps/browser.js', 'src/apps/moniteur.js'
];

test('fumée : tous les modules du cœur s\'importent sans DOM', async () => {
  for (const m of CORE_MODULES) {
    const mod = await import(join(ROOT, m));
    assert.ok(Object.keys(mod).length > 0, `${m} exporte quelque chose`);
  }
});

test('fumée : les modules UI/apps s\'importent sans toucher au DOM à l\'import', async () => {
  for (const m of [...UI_MODULES, ...APP_MODULES, 'src/main.js']) {
    await import(join(ROOT, m));
  }
});

test('anti-cache : plus de service worker, import map versionnée sur tous les modules, nettoyage des vieux caches', async () => {
  const { existsSync } = await import('node:fs');
  const html = await readFile(join(ROOT, 'index.html'), 'utf8');
  assert.ok(!existsSync(join(ROOT, 'sw.js')), 'sw.js supprimé (source de pages blanches par mélange de versions sur Pages)');
  assert.ok(!html.includes('serviceWorker.register'), 'plus d\'enregistrement de SW');
  assert.ok(html.includes('unregister'), 'désinscription des anciens SW au chargement');
  assert.ok(html.includes('caches.delete'), 'suppression des anciens caches au chargement');
  assert.ok(html.includes('type="importmap"'), 'import map présente');
  const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
  assert.ok(html.includes(`?v=${pkg.version}`), 'chaque module/CSS est servi avec ?v=<version> (cache-busting)');
  assert.ok(html.includes('no-cache'), 'meta Cache-Control no-cache');
  const seed = await readFile(join(ROOT, 'src/core/seed.js'), 'utf8');
  assert.ok(seed.includes(`OS_VERSION = '${pkg.version}'`), 'OS_VERSION alignée sur package.json');
});

test('index.html référence uniquement des fichiers qui existent', async () => {
  const html = await readFile(join(ROOT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 5, 'plusieurs ressources référencées');
  for (const ref of refs) {
    await readFile(join(ROOT, ref.slice(2).split('?')[0]), 'utf8');
  }
  assert.ok(html.includes('type="module"'), 'script module');
  assert.ok(html.includes('lang="fr"'), 'lang fr');
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  assert.ok(/syst[eè]me d.exploitation/i.test(title), 'le titre de l\'onglet dit « système d\'exploitation », pas « bureau »');
  assert.ok(!/bureau dans (le|votre) navigateur/i.test(title), 'plus de « bureau dans le navigateur »');
});

test('chaque app du registre a un module UI correspondant', async () => {
  const { APPS } = await import(join(ROOT, 'src/core/apps.js'));
  for (const app of APPS) {
    const mod = await import(join(ROOT, `src/apps/${app.id}.js`));
    assert.equal(typeof mod.mount, 'function', `${app.id} exporte mount()`);
  }
});

test('tous les fichiers de styles référencés existent et sont non vides', async () => {
  const stylesDir = join(ROOT, 'styles');
  const files = await readdir(stylesDir);
  assert.ok(files.length >= 4);
  for (const f of files) {
    const content = await readFile(join(stylesDir, f), 'utf8');
    assert.ok(content.length > 200, `${f} non vide`);
  }
});

test('scripts/serve.mjs existe et n\'écoute que localhost', async () => {
  const src = await readFile(join(ROOT, 'scripts/serve.mjs'), 'utf8');
  assert.match(src, /127\.0\.0\.1/);
  assert.doesNotMatch(src, /0\.0\.0\.0/);
});

test('câblage : ctx.notifications est assigné AVANT mountTaskbar (régression apps qui ne s\'ouvrent plus)', async () => {
  const src = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  const iNotif = src.indexOf('ctx.notifications = toasts');
  const iTaskbar = src.indexOf('mountTaskbar(ctx, app)');
  assert.ok(iNotif !== -1, 'ctx.notifications = toasts présent');
  assert.ok(iTaskbar !== -1, 'mountTaskbar présent');
  assert.ok(iNotif < iTaskbar, 'les toasts doivent être montés avant la barre des tâches');
  const taskbarSrc = await readFile(join(ROOT, 'src/ui/taskbar.js'), 'utf8');
  assert.ok(taskbarSrc.includes('ctx.notifications &&'), 'taskbar garde son accès à ctx.notifications');
});

test('régression mobile : simple toucher sur une icône ouvre l\'app', async () => {
  const src = await readFile(join(ROOT, 'src/ui/desktop.js'), 'utf8');
  assert.ok(src.includes("ctx.deviceMode === 'mobile'"), 'branche mobile présente');
  assert.ok(/deviceMode === 'mobile'\)\s*{\s*btn\.addEventListener\('click'/.test(src.replace(/\n/g, ' ')), 'clic simple → openApp en mode mobile');
});

test('régression démarrage : rapporteur d\'erreurs global installé', async () => {
  const src = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(src.includes("addEventListener('error'"), 'window error hook');
  assert.ok(src.includes("addEventListener('unhandledrejection'"), 'unhandledrejection hook');
  assert.ok(src.includes('alize-reset'), 'bouton de récupération (reset) sur écran d\'erreur');
});

test('régression clics : aucun overlay caché ne bloque les clics (z-index élevés)', async () => {
  const css = await readFile(join(ROOT, 'styles/desktop.css'), 'utf8');
  assert.ok(/\.spotlight-overlay\[hidden\][\s\S]*?display:\s*none/.test(css), 'spotlight overlay caché = display:none');
  assert.ok(css.includes('.spotlight-overlay.open') && css.includes('pointer-events: auto'), 'overlay actif réactive les clics');
  assert.ok(/\.spotlight-overlay\s*{[^}]*pointer-events:\s*none/.test(css), 'spotlight overlay inactif = pointer-events:none');
  assert.ok(/\.toast-stack\s*{[^}]*pointer-events:\s*none/.test(css), 'pile de toasts transparente aux clics');
  assert.ok(/\.progress-overlay\[hidden\][\s\S]*?display:\s*none/.test(css), 'progress overlay caché = display:none');
});

test('régression menu Démarrer : la grille 2 colonnes ne déborde pas du panneau', async () => {
  const css = await readFile(join(ROOT, 'styles/desktop.css'), 'utf8');
  assert.ok(/\.startmenu-grid\s*{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*minmax\(0,\s*1fr\)/.test(css), 'pistes minmax(0,1fr) pour éviter le débordement');
  assert.ok(/\.startmenu-app\s*{[^}]*min-width:\s*0/.test(css), 'items de menu rétrécissables');
  const base = await readFile(join(ROOT, 'styles/base.css'), 'utf8');
  assert.ok(/body\.mobile \.startmenu-grid\s*{[^}]*minmax\(0,\s*1fr\)/.test(base), 'grille mobile aussi en minmax(0,1fr)');
});

test('régression stack overflow : buildWindow enregistre l\'élément AVANT le montage de l\'app', async () => {
  const src = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  const buildBody = src.slice(src.indexOf('function buildWindow'));
  const loaderCall = buildBody.indexOf('resolveLoader(win.appId');
  const registerBefore = buildBody.indexOf('els.set(win.id, el)');
  assert.ok(registerBefore !== -1 && loaderCall !== -1 && registerBefore < loaderCall, 'els.set avant l\'appel du loader (évite la récursion infinie via setTitle→sync)');
  assert.ok(/try\s*{[\s\S]*?loader\(body, winCtx[\s\S]*?catch/.test(buildBody), 'loader protégé par try/catch (résolution async incluse)');
  assert.ok(/wm\.closeWindow\(ctx\.wm, win\.id\)/.test(buildBody), 'fenêtre orpheline retirée si le montage plante');
  assert.ok(/if \(!el\) continue;/.test(src), 'sync saute une fenêtre dont le montage a échoué');
});

test('régression navigateur : srcdoc ne doit plus écraser src (sinon aucune page externe ne charge)', async () => {
  const src = await readFile(join(ROOT, 'src/apps/browser.js'), 'utf8');
  assert.ok(src.includes("frame.removeAttribute('srcdoc')"), 'srcdoc supprimé avant de poser frame.src (page externe)');
  assert.ok(src.includes("frame.removeAttribute('src')"), 'src supprimé avant de poser srcdoc (page d\'accueil)');
  assert.ok(src.includes('isFramingBlocked'), 'sites connus pour bloquer les cadres détectés');
  assert.ok(src.includes('.br-blocked-open'), 'bouton « ouvrir dans un onglet » présent sur l\'écran bloqué');
  const core = await readFile(join(ROOT, 'src/core/browser.js'), 'utf8');
  assert.ok(/SEARCH_ENGINE = 'https:\/\/www\.bing\.com\/search\?q='/.test(core), 'moteur de recherche par défaut framable (Bing n\'envoie pas X-Frame-Options ; DDG si)');
});

test('navigateur à onglets + mode sombre forcé', async () => {
  const app = await readFile(join(ROOT, 'src/apps/browser.js'), 'utf8');
  assert.ok(app.includes('br-tablist') && app.includes('br-newtab'), 'barre d\'onglets présente');
  assert.ok(app.includes('faviconUrl') && app.includes('securityLevel'), 'favicons + indicateur HTTPS');
  const settings = await readFile(join(ROOT, 'src/core/settings.js'), 'utf8');
  assert.ok(/export function resolveTheme[\s\S]*?return 'sombre';/.test(settings), 'resolveTheme force le sombre');
  assert.ok(!/id: 'clair'/.test(settings), 'plus de thème clair proposé');
  const css = await readFile(join(ROOT, 'styles/base.css'), 'utf8');
  assert.ok(css.includes('color-scheme: dark'), 'color-scheme dark pour les contrôles natifs');
});

test('navigateur : sites X-Frame-Options lus DANS l\'OS par défaut (mode lecture), onglet en option', async () => {
  const app = await readFile(join(ROOT, 'src/apps/browser.js'), 'utf8');
  assert.ok(app.includes('loadReader') && app.includes('readerUrl'), 'mode lecture intégré dans le cadre');
  assert.ok(app.includes("blockedMode || 'reader'"), 'défaut = rester dans l\'OS (reader), pas de redirection onglet');
  assert.ok(app.includes('window.open(url'), 'option « nouvel onglet » conservée (blockedMode=tab)');
  assert.ok(app.includes('.br-blocked-reader'), 'bouton « Lire dans l\'OS » sur l\'écran bloqué');
  const core = await readFile(join(ROOT, 'src/core/browser.js'), 'utf8');
  assert.ok(core.includes('BLOCKED_HOST_PATTERNS'), 'patterns TLD (google.*, amazon.*) pour la détection X-Frame-Options');
  assert.ok(core.includes('https://r.jina.ai/'), 'lecteur framable (text/plain, sans X-Frame-Options — vérifié)');
  const st = await readFile(join(ROOT, 'src/core/settings.js'), 'utf8');
  assert.ok(st.includes("blockedMode: 'reader'"), 'réglage par défaut : lecteur dans l\'OS');
});

test('navigateur : les vidéos YouTube jouent DANS l\'OS (embed youtube-nocookie, sans X-Frame-Options)', async () => {
  const app = await readFile(join(ROOT, 'src/apps/browser.js'), 'utf8');
  assert.ok(app.includes('youtubeEmbedUrl(url)'), 'les liens watch/shorts/youtu.be sont convertis en embed avant la branche bloquée');
  assert.ok(app.includes('frame.src = yt || url'), 'le cadre charge l\'embed framable directement');
  const core = await readFile(join(ROOT, 'src/core/browser.js'), 'utf8');
  assert.ok(core.includes('youtube-nocookie.com/embed/'), 'embed privacy-enhanced (vérifié : 200, ni XFO ni frame-ancestors)');
});

test('navigateur : la page d\'accueil YouTube a son hub DANS l\'OS (pas d\'erreur 401 du lecteur)', async () => {
  const app = await readFile(join(ROOT, 'src/apps/browser.js'), 'utf8');
  assert.ok(app.includes('hubSrcdoc') && app.includes('youtubeHubQuery'), 'accueil/results YouTube → page hub interne (recherche Bing + astuce lien vidéo)');
  assert.ok(app.includes('alizeos-ext'), 'le hub peut ouvrir youtube.com dans un vrai onglet ↗');
  const core = await readFile(join(ROOT, 'src/core/browser.js'), 'utf8');
  assert.ok(core.includes('export function youtubeHubQuery'), 'détection accueil/results YouTube dans le core');
});

test('navigateur : page de résultats interne stylée OS, liens routés dans l\'OS', async () => {
  const app = await readFile(join(ROOT, 'src/apps/browser.js'), 'utf8');
  assert.ok(app.includes('resultsSrcdoc') && app.includes('renderSearch'), 'recherche -> page de résultats interne (srcdoc sombre)');
  assert.ok(app.includes("'alizeos-search'"), 'le hub YouTube recherche via la page interne');
  assert.ok(app.includes("alizeos://recherche"), 'historique gère les pages de recherche');
  const core = await readFile(join(ROOT, 'src/core/browser.js'), 'utf8');
  assert.ok(core.includes('api.duckduckgo.com') && core.includes('origin=*'), 'API avec CORS (DDG ACAO:*, Wikipédia origin=*) — vérifié');
  assert.ok(core.includes('export async function searchWeb'), 'récupération des résultats côté OS');
});

test('mobile : refonte complète — barre de statut, grille 4 col, dock, safe-area, fenêtres décalées', async () => {
  const css = await readFile(join(ROOT, 'styles/base.css'), 'utf8');
  assert.ok(css.includes('.m-statusbar'), 'barre de statut mobile (horloge + icônes)');
  assert.ok(/body\.mobile \.desktop-icons\s*{[^}]*repeat\(4, 1fr\)/.test(css), 'grille d\'apps 4 colonnes');
  assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area iPhone (encoche)');
  assert.ok(css.includes('touch-action: manipulation'), 'pas de double-tap zoom');
  assert.ok(/body\.mobile \.startmenu-grid\s*{[^}]*repeat\(3/.test(css), 'menu Démarrer en bottom sheet 3 colonnes');
  const tb = await readFile(join(ROOT, 'src/ui/taskbar.js'), 'utf8');
  assert.ok(tb.includes("ctx.deviceMode === 'mobile'") && tb.includes('m-statusbar'), 'barre de statut créée seulement en mobile');
  const win = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  assert.ok(win.includes("ctx.deviceMode === 'mobile' ? 30 : 0"), 'fenêtres sous la barre de statut en mobile');
  const main = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(main.includes("contains('mobile') ? 30 : 0"), 'viewport mobile retire la barre de statut');
});

test('navigateur : le spinner de chargement ne peut JAMAIS rester figé', async () => {
  const app = await readFile(join(ROOT, 'src/apps/browser.js'), 'utf8');
  assert.ok(/finally\s*{[\s\S]*?loadingEl\.hidden = true/.test(app), 'renderSearch masque le spinner dans un finally');
  assert.ok(app.includes('const safety = setTimeout'), 'garde-fou absolu (15 s) sur la recherche');
  assert.ok(/loadTimer = setTimeout\([\s\S]*?showBlocked/.test(app), 'timeout 15 s sur les pages -> écran bloqué (spinner caché)');
  const core = await readFile(join(ROOT, 'src/core/browser.js'), 'utf8');
  assert.ok(core.includes('withTimeout') && core.includes('timeoutMs = 8000'), 'chaque API de recherche a un timeout (8 s)');
});

test('hub YouTube : résultats VIDÉO (pas Wikipédia), cartes OS sombres, liens jouables, Bing Vidéo en cadre', async () => {
  const app = await readFile(join(ROOT, 'src/apps/browser.js'), 'utf8');
  assert.ok(app.includes('videosSrcdoc') && app.includes('renderYoutubeSearch'), 'page de résultats vidéo interne (cartes sombres + miniatures i.ytimg.com)');
  assert.ok(app.includes("'alizeos-ytsearch'"), 'le hub envoie les recherches vers la recherche vidéo YouTube');
  assert.ok(app.includes('youtu.be') && app.includes('alizeos-nav'), 'un lien YouTube collé dans le hub est lu directement (pas une recherche)');
  const core = await readFile(join(ROOT, 'src/core/browser.js'), 'utf8');
  assert.ok(core.includes('youtubeVideoCards') && core.includes('bingVideosUrl'), 'extraction des vidéos des résultats + Bing Vidéo (framable, vérifié sans XFO)');
});

test('le registre d\'apps est cohérent (ids uniques, tailles positives)', async () => {
  const { APPS, listApps, getApp, isValidAppId } = await import(join(ROOT, 'src/core/apps.js'));
  const ids = APPS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of APPS) {
    assert.ok(a.w >= 260 && a.h >= 180, `${a.id} taille >= minimum`);
    assert.ok(a.icon && a.name);
    assert.equal(getApp(a.id).id, a.id);
    assert.equal(isValidAppId(a.id), true);
  }
  assert.equal(listApps().length, APPS.filter((a) => a.preinstalled !== false).length, 'listApps() = préinstallées');
  assert.equal(listApps({ installed: ids }).length, APPS.length, 'listApps(état complet) = tout le catalogue');
  assert.ok(APPS.some((a) => a.desktop), 'au moins une icône bureau');
});

test('v1.7.0 : les 20 nouvelles fonctionnalités sont câblées (APPS + LOADERS + openFile)', async () => {
  const { APPS, listApps } = await import('../src/core/apps.js');
  const NEW20 = ['todo', 'calendar', 'contacts', 'pomodoro', 'mdeditor', 'sheet', 'units', 'currency', 'devtools', 'passgen', 'vault', 'weather', 'news', 'worldclock', 'translator', 'audio', 'images', 'g2048', 'snake', 'hangman'];
  assert.equal(APPS.length, 83, '79 + 3 (v1.23.0) + 1 compat (v1.24.0) = 83');
  for (const id of NEW20) {
    assert.ok(APPS.some((a) => a.id === id), `app ${id} enregistrée`);
  }
  const winSrc = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  for (const id of NEW20) {
    assert.ok(new RegExp(`${id}:\\s*\\w+App\\.mount`).test(winSrc), `LOADERS[${id}] câblé`);
    assert.ok(winSrc.includes(`../apps/${id}.js`), `import de apps/${id}.js`);
  }
  const mainSrc = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(mainSrc.includes("openWith('audio'"), 'openFile → lecteur audio (auto-install si Store)');
  assert.ok(mainSrc.includes("openWith('images'"), 'openFile → visionneuse (auto-install si Store)');
  assert.ok(mainSrc.includes("openWith('mdeditor'"), 'openFile → éditeur MD (auto-install si Store)');
  assert.ok(mainSrc.includes("openWith('sheet'"), 'openFile → tableur (auto-install si Store)');
  assert.ok(mainSrc.includes('storeInstall'), 'openFile auto-installe l’app du Store si absente');
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('styles/features.css'), 'features.css lié');
  assert.ok(idx.includes('v=1.24.0'), 'cache-bust v1.23.0');
  const seed = await readFile(join(ROOT, 'src/core/seed.js'), 'utf8');
  assert.ok(seed.includes("OS_VERSION = '1.24.0'"));
  const fs = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.fx-app', '.fx-item', '.fx-input', '.fx-cal-grid', '.fx-g2048-cell', '.fx-snake-canvas', '.fx-keyboard', '.fx-img-viewer', '.fx-vault-lock', '.fx-weather-now']) {
    assert.ok(fs.includes(cls), `classe ${cls} présente`);
  }
});

test('v1.8.0 : espace développeur — publier ses propres apps dans le Store', async () => {
  const { APPS } = await import('../src/core/apps.js');
  assert.ok(APPS.some((a) => a.id === 'devstudio'), 'app devstudio enregistrée');
  assert.ok(APPS.find((a) => a.id === 'devstudio').category === 'Dev', 'catégorie Dev');

  const pub = await readFile(join(ROOT, 'src/core/publisher.js'), 'utf8');
  assert.ok(pub.includes("USER_APP_PREFIX = 'user-'"), 'préfixe des apps publiées');
  assert.ok(pub.includes('URL.createObjectURL(new Blob('), 'compilation du code via Blob URL');
  assert.ok(pub.includes('export async function resolvePublishedLoader'), 'chargeur des apps publiées');
  assert.ok(pub.includes('export function publishApp'), 'publication persistée dans le VFS');
  assert.ok(pub.includes('COMMUNITY_CATEGORY'), 'catégorie Communauté');
  assert.ok(pub.includes('export function validateAppSource'), 'validation du code (mount exporté)');

  const winSrc = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  assert.ok(winSrc.includes('resolvePublishedLoader'), 'windows.js charge le code publié');
  assert.ok(/devstudio:\s*devstudioApp\.mount/.test(winSrc), 'LOADERS[devstudio] câblé');
  assert.ok(winSrc.includes("resolveLoader(win.appId, ctx.vfs)"), 'resolveLoader reçoit le vfs (pour les apps publiées)');
  assert.ok(winSrc.includes('findPublished'), 'repli sur le catalogue publié pour les métadonnées fenêtre');

  const storeSrc = await readFile(join(ROOT, 'src/apps/store.js'), 'utf8');
  assert.ok(storeSrc.includes('st-dev'), 'bouton Espace dev dans le Store');
  assert.ok(storeSrc.includes('COMMUNITY_CATEGORY'), 'catégorie Communauté dans les filtres');
  assert.ok(storeSrc.includes('doUnpublish'), 'suppression d’une app publiée depuis sa fiche');
  assert.ok(storeSrc.includes('allApps(winCtx.vfs, APPS)'), 'catalogue fusionné utilisé');

  const devSrc = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(devSrc.includes('export function mount'), 'devstudio exporte mount');
  assert.ok(devSrc.includes('compileAppSource'), 'test/publish compile le code avant validation');
  assert.ok(devSrc.includes('APP_TEMPLATE'), 'modèle de code proposé');

  const mainSrc = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(mainSrc.includes('allApps(ctx.vfs, APPS)'), 'openApp accepte les apps publiées installées');

  const fs = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.dev-code', '.dev-form', '.dev-row', '.dev-error', '.st-pub']) {
    assert.ok(fs.includes(cls), `classe ${cls} présente`);
  }
});

test('v1.8.1 : fermeture du Studio Dev — cleanup doit être une FONCTION, jamais un objet', async () => {
  const winSrc = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  assert.ok(winSrc.includes("typeof mount.cleanup === 'function'"), 'garde typeof avant mount.cleanup() (évite « cleanup is not a function » à la fermeture)');
  // aucun app ne doit retourner un objet contenant une méthode cleanup
  const { readdirSync } = await import('node:fs');
  for (const f of readdirSync(join(ROOT, 'src/apps'))) {
    if (!f.endsWith('.js')) continue;
    const src = await readFile(join(ROOT, 'src/apps', f), 'utf8');
    assert.ok(!/return\s*\{\s*[\s\S]{0,120}?cleanup\s*\(/.test(src), `${f} ne retourne pas un objet avec cleanup()`);
  }
  const devSrc = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(/return \(\) =>/.test(devSrc), 'devstudio retourne une fonction de nettoyage');
});

test('v1.9.0 : Studio Dev v2 — éditeur avancé, aperçu live, modèles, paquets .alizapp.json', async () => {
  const devSrc = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(devSrc.includes('export const TEMPLATES'), 'galerie de modèles');
  assert.ok((devSrc.match(/id: '/g) || []).length >= 5, 'au moins 5 modèles');
  assert.ok(devSrc.includes('highlightJS'), 'coloration syntaxique');
  assert.ok(devSrc.includes('lintAppSource'), 'lint en direct');
  assert.ok(devSrc.includes('buildPreviewSrcdoc'), 'aperçu en direct (iframe sandboxé)');
  assert.ok(devSrc.includes('dev-gutter'), 'numéros de ligne');
  assert.ok(devSrc.includes('importAppPackage') && devSrc.includes('exportApp'), 'import/export .alizapp.json');
  assert.ok(devSrc.includes('dev-note'), 'champ « quoi de neuf » (changelog)');
  assert.ok(/return \(\) =>/.test(devSrc), 'cleanup = fonction (v1.8.1)');

  const pub = await readFile(join(ROOT, 'src/core/publisher.js'), 'utf8');
  assert.ok(pub.includes('export function lintAppSource'), 'lint');
  assert.ok(pub.includes('export function highlightJS'), 'highlight');
  assert.ok(pub.includes('export function buildPreviewSrcdoc'), 'srcdoc aperçu');
  assert.ok(pub.includes("APP_PACKAGE_FORMAT = 'alizapp'"), 'format de paquet');
  assert.ok(pub.includes('export function bumpDownload'), 'compteur de téléchargements');
  assert.ok(pub.includes('sanitizeChangelog'), 'changelog persisté');

  const storeSrc = await readFile(join(ROOT, 'src/apps/store.js'), 'utf8');
  assert.ok(storeSrc.includes('bumpDownload'), 'le Store incrémente les téléchargements à l’install');
  assert.ok(storeSrc.includes('st-shot-live') && storeSrc.includes('buildPreviewSrcdoc'), 'aperçu live dans la fiche des apps publiées');

  const fs = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.dev-editor-wrap', '.dev-gutter', '.dev-highlight', '.dev-code', '.tok-kw', '.dev-lint', '.dev-preview', '.dev-console', '.st-shot-live', '.st-live-badge']) {
    assert.ok(fs.includes(cls), `classe ${cls} présente`);
  }
});

test('v1.10.0 : scan de sécurité des apps publiées (garde-fou publish + install)', async () => {
  const sec = await readFile(join(ROOT, 'src/core/security.js'), 'utf8');
  assert.ok(sec.includes('export function scanAppCode'), 'moteur de scan');
  assert.ok(sec.includes("LEVELS = Object.freeze"), 'niveaux safe/warning/danger');
  assert.ok(sec.includes('eval') && sec.includes('sendBeacon') && sec.includes('dyn-import'), 'règles eval/exfiltration/import externe');
  assert.ok(sec.includes('export function sanitizeScan'), 'sanitize du scan persisté');

  const pub = await readFile(join(ROOT, 'src/core/publisher.js'), 'utf8');
  assert.ok(pub.includes('scan: sanitizeScan(a.scan)'), 'scan persisté dans published.json');
  assert.ok(pub.includes('scan: sanitizeScan(def.scan) || scanAppCode'), 'scan à la publication');
  assert.ok(pub.includes('scan: scanAppCode(code)'), 'scan systématique à l’import de paquet');

  const devSrc = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(devSrc.includes('dev-scan'), 'panneau de rapport de scan dans le Studio Dev');
  assert.ok(devSrc.includes('LEVELS.DANGER') && devSrc.includes('dev-force'), 'publication bloquée si danger (sauf override)');
  assert.ok(devSrc.includes('Import annulé : paquet dangereux'), 'import de paquet dangereux soumis à confirmation');

  const storeSrc = await readFile(join(ROOT, 'src/apps/store.js'), 'utf8');
  assert.ok(storeSrc.includes('st-security'), 'section Sécurité dans la fiche');
  assert.ok(storeSrc.includes('Installation annulée') || storeSrc.includes('Installer quand même'), 'garde à l’installation (confirm si danger)');
  assert.ok(storeSrc.includes('sec-badge'), 'badge 🛡️ sur les cartes');

  const fs = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.dev-scan', '.dev-scan-bar-fill', '.sec-badge', '.st-security', '.sec-report', '.dev-force-wrap']) {
    assert.ok(fs.includes(cls), `classe ${cls} présente`);
  }
});

test('v1.11.0 : badge « vérifié par Aliz-OS » + import de fichiers .apk/.zip', async () => {
  const sec = await readFile(join(ROOT, 'src/core/security.js'), 'utf8');
  assert.ok(sec.includes('export function isVerifiedScan'), 'critère du badge vérifié');
  assert.ok(sec.includes('export function sanitizeVerified'), 'badge persisté');

  const apkSrc = await readFile(join(ROOT, 'src/core/apk.js'), 'utf8');
  assert.ok(apkSrc.includes('export function parseZip'), 'lecteur ZIP embarqué');
  assert.ok(apkSrc.includes('export async function parseApk'), 'analyse APK (manifeste + permissions)');
  assert.ok(apkSrc.includes('hybrid-web') && apkSrc.includes('android-native'), 'natif (rapport) vs hybride (conversion)');
  assert.ok(apkSrc.includes('PERMISSION_RISKS'), 'dictionnaire de risques des permissions Android');
  assert.ok(apkSrc.includes('export function buildHybridAppCode'), 'génération du wrapper de conversion');

  const pub = await readFile(join(ROOT, 'src/core/publisher.js'), 'utf8');
  assert.ok(pub.includes('verified: sanitizeVerified(a.verified)'), 'badge persisté dans published.json');
  assert.ok(pub.includes('isVerifiedScan(fullScan)'), 'badge attribué à la publication si audit impeccable');
  assert.ok(pub.includes('re-audit'), 're-audit manuel recalcule le badge');

  const devSrc = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(devSrc.includes('.apk,.zip') || devSrc.includes('application/vnd.android.package-archive'), 'import .apk/.zip accepté');
  assert.ok(devSrc.includes('importApkFile') && devSrc.includes('parseApk'), 'import APK avec rapport');
  assert.ok(devSrc.includes('buildHybridAppCode'), 'conversion hybride -> app Aliz-OS');
  assert.ok(devSrc.includes('sec-verified'), 'badge vérifié dans le Studio Dev');
  assert.ok(devSrc.includes('🔍 Audit'), 'bouton re-audit');

  const storeSrc = await readFile(join(ROOT, 'src/apps/store.js'), 'utf8');
  assert.ok(storeSrc.includes('Vérifié par Aliz-OS'), 'badge vérifié dans la fiche Store');
  assert.ok(storeSrc.includes('sec-verified'), 'badge ✅ sur les cartes');

  const fs = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.sec-verified', '.dev-apk-report']) assert.ok(fs.includes(cls), `classe ${cls} présente`);
});

test('v1.12.0 : support long — compatibilité déclarée Android 7 (API 24) → dernière version', async () => {
  const apkSrc = await readFile(join(ROOT, 'src/core/apk.js'), 'utf8');
  assert.ok(apkSrc.includes('SUPPORTED_MIN_API = 24'), 'Android 7 = API 24 = minimum supporté');
  assert.ok(apkSrc.includes('export function parseUsesSdk'), 'lecture du <uses-sdk> binaire (AXML)');
  assert.ok(apkSrc.includes('export function compatReport'), 'rapport de compatibilité');
  assert.ok(apkSrc.includes("36: 'Android 16'"), 'jusqu’à la dernière version connue');
  const devSrc = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(devSrc.includes('Compatibilité'), 'plage affichée dans le rapport d’import APK');
});

test('v1.13.0 : analyse .exe/.dmg (rapport, jamais exécutés) + « Android 7 minimum supporté » explicite', async () => {
  const bf = await readFile(join(ROOT, 'src/core/binfmt.js'), 'utf8');
  assert.ok(bf.includes('export function analyzePe'), 'parser PE (MZ/PE, sections, imports DLL)');
  assert.ok(bf.includes('export function analyzeDmg'), 'parser DMG (trailer koly, plist, Mach-O)');
  assert.ok(bf.includes('export function analyzeBinary'), 'rapport unifié non exécutable');
  assert.ok(bf.includes('runnable = false') || bf.includes('runnable: false'), 'jamais exécuté');
  const apkSrc = await readFile(join(ROOT, 'src/core/apk.js'), 'utf8');
  assert.ok(apkSrc.includes('Minimum supporté : Android 7 (API'), 'mention explicite Android 7 minimum');
  const devSrc = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(devSrc.includes('.exe,.dll,.sys,.dmg,.msi'), 'import .exe/.dmg/.msi accepté');
  assert.ok(devSrc.includes('importBinaryFile') && devSrc.includes('analyzeBinary'), 'rapport binaire dans le Studio Dev');
  assert.ok(devSrc.includes('Minimum supporté : Android 7 (API 24)'), 'mention affichée dans le rapport APK');
});

test('v1.14.0 : onglet « Importer » — galerie de formats avec descriptions et tests intégrés', async () => {
  const s = await readFile(join(ROOT, 'src/core/samples.js'), 'utf8');
  assert.ok(s.includes('export const IMPORT_FORMATS'), 'galerie de formats');
  assert.ok(s.includes('export async function runImportTest'), 'tests intégrés exécutables');
  assert.ok(s.includes('export function buildSample'), 'fabrique d’exemples intégrés');
  const devSrc = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(devSrc.includes('dev-tab') && devSrc.includes('data-view="import"'), 'vrai onglet Importer');
  assert.ok(devSrc.includes('imp-grid') && devSrc.includes('imp-test'), 'cartes + bouton Tester');
  assert.ok(devSrc.includes('renderImportGallery'), 'galerie rendue');
  const fs = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.dev-tabs', '.dev-pane-import', '.imp-grid', '.imp-card', '.imp-test-result']) assert.ok(fs.includes(cls), `classe ${cls}`);
});

test('v1.15.0 : système de comptes — comptes locaux à PIN, slots de sauvegarde, synchro Gist, sélecteur au verrouillage', async () => {
  const acc = await readFile(join(ROOT, 'src/core/accounts.js'), 'utf8');
  assert.ok(acc.includes('export function createAccount'), 'création de compte');
  assert.ok(acc.includes('saveSlot') && acc.includes('loadSlot'), 'sauvegarde par compte (localStorage)');
  assert.ok(acc.includes('export async function gistPush') && acc.includes('export async function gistPull'), 'sync Gist GitHub privé');
  assert.ok(acc.includes('public: false'), 'gist privé');
  assert.ok(acc.includes('hashPin'), 'PIN hashé');
  const mainSrc = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(mainSrc.includes('getCurrentAccountId') && mainSrc.includes('saveSlot'), 'boot/persist branchés sur le compte actif');
  assert.ok(mainSrc.includes('restoreSaveJson'), 'restauration depuis un JSON (gist)');
  const bootSrc = await readFile(join(ROOT, 'src/ui/boot.js'), 'utf8');
  assert.ok(bootSrc.includes('lock-picker') && bootSrc.includes('onSwitchAccount'), 'sélecteur de compte au verrouillage');
  const setSrc = await readFile(join(ROOT, 'src/apps/settings.js'), 'utf8');
  assert.ok(setSrc.includes('data-tab="compte"'), 'panneau Compte dans les réglages');
  assert.ok(setSrc.includes('st-gh-push') && setSrc.includes('st-gh-pull') && setSrc.includes('st-gh-find'), 'boutons synchro GitHub');
  const fs = await readFile(join(ROOT, 'styles/base.css'), 'utf8');
  assert.ok(fs.includes('.lock-picker'), 'styles du sélecteur de compte');
});

test('v1.19.0 : Studio Dev — import puis coder (ouvrir dans l\u2019éditeur, dupliquer, aller à l\u2019onglet Studio)', async () => {
  const src = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(src.includes('function openInEditor'), 'openInEditor présent');
  assert.ok(src.includes('dev-import-result') && src.includes('showImportResult'), 'bannière de résultat d\u2019import');
  assert.ok(src.includes('imp-edit') && src.includes('Ouvrir dans l\u2019éditeur'), 'bouton « ouvrir dans l\u2019éditeur » sur le résultat d\u2019import');
  assert.ok(src.includes("showImportResult(app, 'Paquet .alizapp.json importé')"), 'branchement import .alizapp.json -> éditeur');
  assert.ok(src.includes('showImportResult(app, `APK hybride'), 'branchement APK hybride -> éditeur');
  assert.ok(src.includes('⧉ Dupliquer') && src.includes('openInEditor(a, true)'), 'bouton Dupliquer (coder à partir d\u2019une app existante)');
  assert.ok(src.includes('dev-goto-studio'), 'bouton « aller coder » dans l\u2019onglet Importer');
  assert.ok(src.includes("setView('studio')"), 'bascule vers l\u2019onglet Studio');
  const css = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  assert.ok(css.includes('.dev-import-result'), 'styles de la bannière');
});

test('v1.22.0 : 15 nouvelles fonctions câblées (bureau perso, app lock, zip, grep, aperçu, raccourcis, activité, alarmes, paint, photomaton, capture, code-barres, succès, aide)', async () => {
  const { APPS } = await import('../src/core/apps.js');
  const NEW7 = ['paint', 'photobooth', 'screenshot', 'barcode', 'activite', 'succes', 'aide'];
  for (const id of NEW7) {
    assert.ok(APPS.some((a) => a.id === id), `app ${id} enregistrée`);
    const mod = await import(`../src/apps/${id}.js`);
    assert.equal(typeof mod.mount, 'function', `${id}.js exporte mount()`);
  }
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  for (const m of ['deskitems', 'applock', 'appshortcuts', 'zipfs', 'grep', 'preview', 'usage', 'alarms', 'paint', 'code39', 'achievements']) {
    assert.ok(idx.includes(`core/${m}.js?v=1.24.0`), `core/${m}.js dans l'import map`);
  }
  const winSrc = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  for (const id of NEW7) assert.ok(new RegExp(`${id}:\\s*\\w+App\\.mount`).test(winSrc), `LOADERS[${id}]`);
  assert.ok(winSrc.includes('reportGame('), 'succès hookés au lancement des jeux');
  const gk = await readFile(join(ROOT, 'src/core/gamekit.js'), 'utf8');
  assert.ok(gk.includes('reportGame') && gk.includes('achievements'), 'gamekit: reportGame/succès');
  const mainSrc = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(mainSrc.includes('isAppLocked') && mainSrc.includes('checkAppLockPin'), 'main: app lock à l\u2019ouverture');
  assert.ok(mainSrc.includes('findShortcutForEvent'), 'main: raccourcis perso');
  assert.ok(mainSrc.includes('dueAlarms') && mainSrc.includes('recordOpen'), 'main: alarmes + activité');
  const desk = await readFile(join(ROOT, 'src/ui/desktop.js'), 'utf8');
  assert.ok(desk.includes('makeDraggable') && desk.includes('renderWidgets') && desk.includes('renderStickies'), 'desktop: icônes drag + widgets + post-it');
  const files = await readFile(join(ROOT, 'src/apps/files.js'), 'utf8');
  assert.ok(files.includes('fe-zip') && files.includes('fe-unzip') && files.includes('fe-grep') && files.includes('fe-preview'), 'explorateur: zip/grep/aperçu');
  const term = await readFile(join(ROOT, 'src/core/terminal.js'), 'utf8');
  assert.ok(term.includes('grep:') && term.includes('zip:'), 'terminal: commandes grep + zip');
  const clock = await readFile(join(ROOT, 'src/apps/clock.js'), 'utf8');
  assert.ok(clock.includes('data-tab="alarmes"'), 'horloge: onglet alarmes');
  const set = await readFile(join(ROOT, 'src/apps/settings.js'), 'utf8');
  assert.ok(set.includes('st-applock-list') && set.includes('st-shortcut-list'), 'settings: app lock + raccourcis');
  const css = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.widget', '.sticky', '.fe-preview', '.ac-chart', '.pt-canvas', '.pb-stage', '.ss-img', '.bc-out', '.sc-bar', '.aide-doc']) {
    assert.ok(css.includes(cls), `classe ${cls}`);
  }
  assert.ok(idx.includes('v=1.24.0'), 'cache-bust v1.23.0');
});

test('v1.23.0 : 3 GROSSES nouveautés câblées (Studio Vidéo 🎬, Aliz-DB 🗄️ SQL, Automatisations ⚡)', async () => {
  const { APPS } = await import('../src/core/apps.js');
  const BIG3 = ['videostudio', 'aldb', 'automator'];
  for (const id of BIG3) {
    assert.ok(APPS.some((a) => a.id === id), `app ${id} enregistrée`);
    const mod = await import(`../src/apps/${id}.js`);
    assert.equal(typeof mod.mount, 'function', `${id}.js exporte mount()`);
  }
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  for (const m of ['sql', 'videoedit', 'automations']) {
    assert.ok(idx.includes(`core/${m}.js?v=1.24.0`), `core/${m}.js dans l'import map`);
  }
  const winSrc = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  for (const id of BIG3) assert.ok(new RegExp(`${id}:\\s*\\w+App\\.mount`).test(winSrc), `LOADERS[${id}]`);
  const mainSrc = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(mainSrc.includes("ctx.emit") && mainSrc.includes("runActions") && mainSrc.includes("automationCtx"), 'main: moteur d’automatisations + emit');
  assert.ok(mainSrc.includes("emit('app-opened'") && mainSrc.includes("emit('startup'") && mainSrc.includes("emit('daily'") && mainSrc.includes("emit('alarm'"), 'main: déclencheurs startup/app/daily/alarm');
  const termSrc = await readFile(join(ROOT, 'src/core/terminal.js'), 'utf8');
  assert.ok(termSrc.includes('sql: {') && termSrc.includes("emit('file-created'") && termSrc.includes("emit('file-deleted'"), 'terminal: commande sql + événements fichiers');
  const vs = await readFile(join(ROOT, 'src/apps/videostudio.js'), 'utf8');
  assert.ok(vs.includes('MediaRecorder') && vs.includes('captureStream') && vs.includes('framePlan'), 'videostudio: export WebM + rendu framePlan');
  const db = await readFile(join(ROOT, 'src/apps/aldb.js'), 'utf8');
  assert.ok(db.includes('exec(db') && db.includes('formatTable'), 'aldb: exécution SQL + grille');
  const au = await readFile(join(ROOT, 'src/apps/automator.js'), 'utf8');
  assert.ok(au.includes('sanitizeRule') && au.includes('runActions'), 'automator: édition + test des règles');
  const css = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.vs-clip', '.vs-timeline', '.db-sql', '.au-rule']) assert.ok(css.includes(cls), `classe ${cls}`);
  assert.ok(idx.includes('v=1.24.0'), 'cache-bust v1.23.0');
});

test('v1.24.0 : couche de compatibilité 🧩 câblée (app compat + module core/compat.js + catalogue vrais jeux)', async () => {
  const { APPS } = await import('../src/core/apps.js');
  assert.ok(APPS.some((a) => a.id === 'compat' && a.desktop), 'app compat enregistrée (icône bureau)');
  const mod = await import('../src/apps/compat.js');
  assert.equal(typeof mod.mount, 'function', 'compat.js exporte mount()');
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('core/compat.js?v=1.24.0'), 'core/compat.js dans l\'import map');
  assert.ok(idx.includes('apps/compat.js?v=1.24.0'), 'apps/compat.js dans l\'import map');
  const winSrc = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  assert.ok(/compat:\s*compatApp\.mount/.test(winSrc), 'LOADERS[compat]');
  const core = await import('../src/core/compat.js');
  assert.ok(core.CATALOG.length >= 15, 'catalogue de vrais jeux/apps (>=15)');
  assert.ok(core.CATALOG.some((c) => c.id === 'doom-shareware' && c.runner === 'jsdos'), 'DOOM shareware jouable en 1 clic');
  assert.ok(core.RUNNERS.ruffle.cdn.includes('ruffle') && core.RUNNERS.jsdos.cdn.includes('js-dos'), 'CDN émulateurs WASM épinglés');
  const appSrc = await readFile(join(ROOT, 'src/apps/compat.js'), 'utf8');
  assert.ok(appSrc.includes('ruffleDoc') && appSrc.includes('jsdosDoc'), 'pages hôtes Ruffle / js-dos');
  assert.ok(appSrc.includes('sandbox="allow-scripts allow-same-origin'), 'iframe sandboxée (bac à sable)');
  assert.ok(appSrc.includes('buildDosBundle') && appSrc.includes('buildZipStored'), 'construction de bundle js-dos à la volée');
  const css = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const cls of ['.cp-card', '.cp-stage', '.cp-frame', '.cp-analysis']) assert.ok(css.includes(cls), `classe ${cls}`);
  assert.ok(idx.includes('v=1.24.0'), 'cache-bust v1.24.0');
});

test('v1.24.0 : assets js-dos servis par le site (vendor + racine pour wdosbox)', async () => {
  const { existsSync } = await import('node:fs');
  assert.ok(existsSync(join(ROOT, 'vendor/jsdos/js-dos.js')), 'vendor/jsdos/js-dos.js présent');
  assert.ok(existsSync(join(ROOT, 'wdosbox.js')) && existsSync(join(ROOT, 'wdosbox.wasm')), 'wdosbox.js/.wasm à la racine du site (js-dos v7 les cherche à la racine de la page)');
  const src = await readFile(join(ROOT, 'src/apps/compat.js'), 'utf8');
  assert.ok(src.includes("RUNNERS.jsdos.vendor"), 'runner js-dos chargé depuis vendor/');
});

test('v1.24.0 : bibliothèque intégrée (jeux/ dans le dépôt, licences libres uniquement)', async () => {
  const { existsSync } = await import('node:fs');
  const core = await import('../src/core/compat.js');
  assert.ok(core.BUNDLED.length >= 2, 'au moins 2 jeux fournis avec l’OS');
  for (const b of core.BUNDLED) {
    assert.ok(RUNNERS_OK(core, b.runner), `runner ${b.runner} valide`);
    assert.ok(b.license && /CC0|MIT|GPL|Shareware|Freeware|redistrib/i.test(b.license), `licence déclarée pour ${b.id}: ${b.license}`);
    for (const f of b.files) {
      assert.ok(existsSync(join(ROOT, f)), `fichier embarqué présent: ${f}`);
      assert.ok(f.startsWith('jeux/'), 'les jeux embarqués vivent dans jeux/');
    }
  }
  function RUNNERS_OK(m, r) { return !!m.RUNNERS[r]; }
  assert.ok(existsSync(join(ROOT, 'jeux/README.md')), 'jeux/README.md documente les licences');
});

test('v1.24.0 : modèle « OS sobre + Store » — base OS + applis phares préinstallées, le reste installable', async () => {
  const apps = await import('../src/core/apps.js');
  const store = await import('../src/core/store.js');
  const { APPS, BASE_APP_IDS, listApps, isBaseApp } = apps;
  assert.equal(BASE_APP_IDS.length, 18, '12 applis de base + 6 applis phares « faites par nous »');
  for (const id of BASE_APP_IDS) {
    const a = APPS.find((x) => x.id === id);
    assert.ok(a && a.base === true && a.preinstalled !== false, `${id} = base, préinstallée`);
    assert.ok(isBaseApp(a));
  }
  // tout le reste : Store uniquement (preinstalled:false, pas d'icône bureau)
  const rest = APPS.filter((a) => !BASE_APP_IDS.includes(a.id));
  assert.equal(rest.length, 65);
  assert.ok(rest.every((a) => a.preinstalled === false && a.desktop === false), 'le reste est Store-only');
  assert.ok(rest.filter((a) => a.category === 'Jeux').length === 35, 'les 35 jeux sont dans le Store');
  assert.ok(rest.some((a) => a.id === 'mines') && rest.some((a) => a.id === 'paint'), 'jeux + utilitaires déplacés');
  // protection : CORE_APP_IDS = base (non désinstallables)
  assert.deepEqual([...store.CORE_APP_IDS].sort(), [...BASE_APP_IDS].sort());
  assert.equal(store.canUninstall('tetris'), true);
  assert.equal(store.canUninstall('files'), false);
  assert.equal(store.canUninstall('compat'), false);
  // état par défaut = 18 ; install d'un jeu possible
  let st = store.sanitizeStoreState(null, APPS);
  assert.equal(st.installed.length, 18);
  assert.equal(listApps().length, 18, 'menu/bureau par défaut = 18 apps');
  st = store.install(st, 'tetris', APPS);
  assert.ok(store.isInstalled(st, 'tetris'));
  // openApp bloque les non-installées ; openFile auto-installe (main.js)
  const mainSrc = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(mainSrc.includes('isInstalled') && mainSrc.includes('ouvrez le Store'), 'openApp bloque si non installée');
  assert.ok(mainSrc.includes('openWith(') && mainSrc.includes('storeInstall'), 'openFile auto-installe le viewer du Store');
});

test('v1.24.0 : compatibilité mobile tactile (bureaux virtuels visibles + swipe, fenêtres plein écran)', async () => {
  const base = await readFile(join(ROOT, 'styles/base.css'), 'utf8');
  // la barre des bureaux virtuels ne doit PLUS être cachée en mobile
  const mobileBlock = base.match(/body\.mobile \.taskbar-save \{[\s\S]*?\n\}/);
  assert.ok(mobileBlock && !mobileBlock[0].includes('taskbar-desktops'), 'taskbar-desktops plus caché en body.mobile');
  assert.ok(base.includes('body.mobile .taskbar-desktops'), 'règle mobile compacte pour les bureaux virtuels');
  const media = base.match(/@media \(max-width: 820px\) \{[\s\S]*?\.taskbar-desktops \{[^}]*\}/);
  assert.ok(media, 'bureaux virtuels visibles aussi sur petits écrans (media query)');
  // swipe horizontal sur le bureau
  const desk = await readFile(join(ROOT, 'src/ui/desktop.js'), 'utf8');
  assert.ok(desk.includes("pointerType !== 'touch'") && desk.includes('swipeStart'), 'gesture swipe tactile sur le bureau');
  assert.ok(desk.includes('ctx.switchDesktop(next)'), 'le swipe appelle switchDesktop');
  // fenêtres plein écran auto en mobile
  const win = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  assert.ok(win.includes('maximized: mobile && !opts.noMaximize'), 'fenêtres plein écran auto en mobile');
  // viewport + détection tactile
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('width=device-width, initial-scale=1'), 'viewport mobile');
  const main = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(main.includes("pointer: coarse"), 'détection pointer:coarse (tactile)');
});
