// v1.24.0 — Store open-source (apps web open-source embarquées, exécutées en sandbox).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  OSS_APPS, OSS_CATEGORY, OSS_LICENSES, jsdelivrBase, jsdelivrEntryUrl,
  injectBase, injectStorageShim, buildWebSrcdoc, buildWebAppModule, ossAppDef,
} from '../src/core/ossstore.js';
import { publishApp, findPublished, loadPublished, OSS_APP_PREFIX, MAX_CODE_OSS, validateAppSource } from '../src/core/publisher.js';
import { createRoot, writeFile, mkdir } from '../src/core/vfs.js';

test('ossstore : catalogue d’apps open-source valide (ids, licences libres, repos GitHub, entrée)', () => {
  assert.ok(OSS_APPS.length >= 5, 'au moins 5 apps open-source proposées');
  const ids = new Set();
  for (const a of OSS_APPS) {
    assert.match(a.id, new RegExp('^' + OSS_APP_PREFIX + '[a-z0-9-]{3,40}$'), `id préfixé oss- : ${a.id}`);
    assert.ok(!ids.has(a.id), `id unique ${a.id}`); ids.add(a.id);
    assert.match(a.repo, /^[\w.-]+\/[\w.-]+$/, `repo owner/repo : ${a.repo}`);
    assert.ok(OSS_LICENSES.includes(a.license), `licence libre déclarée pour ${a.id}: ${a.license}`);
    assert.equal(a.entry, 'index.html');
    assert.ok(a.name && a.desc && a.home && a.author);
  }
  assert.ok(OSS_CATEGORY.includes('Open-source'));
});

test('ossstore : URLs jsDelivr (gh) correctes', () => {
  assert.equal(jsdelivrBase('gabrielecirulli/2048', 'master'), 'https://cdn.jsdelivr.net/gh/gabrielecirulli/2048@master/');
  assert.equal(jsdelivrEntryUrl(OSS_APPS[0]), 'https://cdn.jsdelivr.net/gh/' + OSS_APPS[0].repo + '@' + OSS_APPS[0].ref + '/index.html');
});

test('ossstore : injectBase insère <base> dans <head> (et crée head si absent)', () => {
  const h = '<html><head><title>x</title></head><body>hi</body></html>';
  const out = injectBase(h, 'https://cdn.jsdelivr.net/gh/a/b@master/');
  assert.ok(out.indexOf('<base href="https://cdn.jsdelivr.net/gh/a/b@master/">') > out.indexOf('<head'));
  assert.ok(out.indexOf('<base') < out.indexOf('<title>'), 'base en premier dans head');
  const noHead = injectBase('<p>salut</p>', 'https://x/');
  assert.ok(noHead.includes('<head><base href="https://x/"></head>'));
  // échappement des guillemets dans l'URL
  assert.ok(!injectBase('<html><head></head></html>', 'https://x/"onmouseover=').includes('"onmouseover='));
});

test('ossstore : shim localStorage injecté (origine opaque des iframes sandboxées)', () => {
  const out = injectStorageShim('<html><head></head><body></body></html>');
  assert.ok(out.includes('localStorage') && out.includes('<script>'));
  assert.ok(out.indexOf('<script>') > out.indexOf('<head'));
});

test('ossstore : buildWebAppModule génère un module mount() avec iframe sandboxée SANS allow-same-origin', () => {
  const mod = buildWebAppModule({ html: '<html><head></head><body>2048</body></html>', baseUrl: 'https://cdn.jsdelivr.net/gh/a/b@master/' });
  assert.match(mod, /export function mount\(body, winCtx\)/);
  assert.ok(mod.includes('allow-scripts'), 'scripts autorisés dans la VM');
  assert.ok(!mod.includes('allow-same-origin'), 'PAS de allow-same-origin → l’app ne peut pas toucher l’OS');
  assert.ok(mod.includes('sandbox'), 'attribut sandbox présent');
  assert.ok(mod.includes('<base href=\\"https://cdn.jsdelivr.net/gh/a/b@master/\\"'), 'base jsDelivr dans le srcdoc');
  assert.ok(mod.includes('localStorage'), 'shim storage dans le srcdoc');
  assert.ok(!mod.includes('</scr' + 'ipt>'), 'pas de fermeture de script littérale dans le module (échappé)');
  assert.ok(validateAppSource(mod, MAX_CODE_OSS) === null, 'module valide pour publishApp');
});

test('ossstore : ossAppDef + publishApp acceptent le préfixe oss- (limite de taille relevée)', () => {
  const root = createRoot(); mkdir(root, '/.donnees');
  const entry = OSS_APPS[0];
  const html = '<html><head></head><body>' + 'x'.repeat(60000) + '</body></html>'; // > MAX_CODE(20k), < MAX_CODE_OSS
  const def = ossAppDef(entry, html, () => ({ score: 100, level: 'safe', findingsList: [] }));
  assert.equal(def.id, 'oss-2048');
  assert.ok(def.code.length > 60000, 'HTML embarqué dans le module');
  const app = publishApp(root, def);
  assert.equal(app.id, 'oss-2048');
  assert.equal(app.publisher.includes('open-source'), true);
  assert.ok(findPublished(root, 'oss-2048'));
  assert.equal(loadPublished(root).apps.length, 1);
  // une app user- reste limitée à MAX_CODE
  assert.throws(() => publishApp(root, { id: 'user-big', name: 'big', code: 'export function mount(){}' + 'x'.repeat(60000) }), /trop long/);
});

test('ossstore : fetchOssAppDef télécharge et valide le HTML (fetch simulé)', async () => {
  const { fetchOssAppDef } = await import('../src/core/ossstore.js');
  const fakeFetch = async (url) => ({ ok: true, status: 200, text: async () => '<html><head><title>ok</title></head><body>application de test</body></html>' });
  const def = await fetchOssAppDef(OSS_APPS[0], fakeFetch);
  assert.equal(def.id, OSS_APPS[0].id);
  assert.ok(def.code.includes('export function mount'));
  const bad = async () => ({ ok: false, status: 404, text: async () => '' });
  await assert.rejects(() => fetchOssAppDef(OSS_APPS[0], bad), /404/);
  const notHtml = async () => ({ ok: true, status: 200, text: async () => '{"message":"Not Found"}' });
  await assert.rejects(() => fetchOssAppDef(OSS_APPS[0], notHtml), /non HTML|invalide/i);
});

test('ossstore : grands logiciels libres connus (mode 🌐 hébergé par l’auteur) — URLs https, licences, iframe sandboxée', async () => {
  const { OSS_REMOTE_APPS, OSS_ALL, isRemoteEntry, buildRemoteAppModule, ossRemoteAppDef } = await import('../src/core/ossstore.js');
  const { publishApp, findPublished, MAX_CODE_OSS, validateAppSource } = await import('../src/core/publisher.js');
  const { createRoot, mkdir } = await import('../src/core/vfs.js');
  const names = OSS_REMOTE_APPS.map(a => a.name).join(' ');
  for (const big of ['LibreOffice', 'Jupyter', 'RetroArch', 'Excalidraw', 'draw.io', 'GeoGebra', 'Stellarium', 'Jitsi', 'Etherpad', 'HackMD']) {
    assert.ok(names.includes(big), `présent dans le Store: ${big}`);
  }
  const ids = new Set();
  for (const a of OSS_ALL) {
    assert.match(a.id, /^oss-[a-z0-9-]{3,40}$/);
    assert.ok(!ids.has(a.id)); ids.add(a.id);
    assert.ok(OSS_LICENSES.includes(a.license), `licence libre ${a.id}: ${a.license}`);
    if (isRemoteEntry(a)) assert.match(a.url, /^https:\/\/[^/]+(\/.*)?$/);
    else assert.equal(a.entry, 'index.html');
  }
  assert.ok(OSS_ALL.length >= 15, '15 apps open-source au total');
  // module distant : iframe src = URL, sandbox, PAS de srcdoc embarqué
  const lo = OSS_REMOTE_APPS.find(a => a.id === 'oss-libreoffice');
  const mod = buildRemoteAppModule(lo);
  assert.ok(mod.includes('https://wasm-test.libreoffice.org/'), 'URL LibreOffice WASM');
  assert.ok(mod.includes('f.src = URL'), 'iframe en src directe');
  assert.ok(mod.includes('sandbox'), 'sandbox présent');
  assert.ok(mod.includes('allow-same-origin'), 'origine distante conservée (storage du site) — PAS l’origine de l’OS');
  assert.ok(!mod.includes('srcdoc'), 'pas de srcdoc pour une app distante');
  assert.ok(validateAppSource(mod, MAX_CODE_OSS) === null);
  const root = createRoot(); mkdir(root, '/.donnees');
  const app = publishApp(root, ossRemoteAppDef(lo));
  assert.equal(app.id, 'oss-libreoffice');
  assert.ok(findPublished(root, 'oss-libreoffice'));
  assert.ok(app.desc.includes('MPL-2.0'));
});
