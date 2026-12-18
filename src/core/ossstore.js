// v1.24.0 — Store OPEN-SOURCE : de vraies applications web open-source (GitHub, licence MIT/ISC/…),
// servies par jsDelivr, installées dans l'OS puis exécutées dans une iframe SANDBOXÉE (VM).
// Le HTML d'origine est embarqué dans l'app (fonctionne hors-ligne ensuite), les assets relatifs
// sont chargés via <base href="https://cdn.jsdelivr.net/gh/…"> (cross-origin, sans CORS).

export const OSS_APP_PREFIX = 'oss-';
export const OSS_CATEGORY = '🌍 Open-source';

// Catalogue d'apps open-source vérifiées (licence relue via l'API GitHub, entrée index.html présente).
export const OSS_APPS = [
  {
    id: 'oss-2048', name: '2048 (originel)', icon: '🔢', repo: 'gabrielecirulli/2048', ref: 'master', entry: 'index.html',
    license: 'MIT', author: 'Gabriele Cirulli', category: 'Jeux',
    desc: 'Le jeu 2048 original de Gabriele Cirulli (2014), open-source MIT.',
    home: 'https://github.com/gabrielecirulli/2048', w: 520, h: 640,
  },
  {
    id: 'oss-jspaint', name: 'jspaint (MS Paint web)', icon: '🎨', repo: '1j01/jspaint', ref: 'master', entry: 'index.html',
    license: 'MIT', author: 'Isaiah J.', category: 'Outils',
    desc: 'Clone web open-source de MS Paint (MIT) — dessin, calques, palette…',
    home: 'https://github.com/1j01/jspaint', w: 1000, h: 680,
  },
  {
    id: 'oss-tower', name: 'Tower Game', icon: '🏗️', repo: 'iamkun/tower_game', ref: 'master', entry: 'index.html',
    license: 'MIT', author: 'iamkun', category: 'Jeux',
    desc: 'Jeu de construction de tour en HTML5 canvas (MIT).',
    home: 'https://github.com/iamkun/tower_game', w: 760, h: 560,
  },
  {
    id: 'oss-hexgl', name: 'HexGL (course WebGL)', icon: '🏎️', repo: 'BKcore/HexGL', ref: 'master', entry: 'index.html',
    license: 'MIT', author: 'BKcore', category: 'Jeux',
    desc: 'Jeu de course futuriste en WebGL (MIT) — nécessite WebGL dans le navigateur.',
    home: 'https://github.com/BKcore/HexGL', w: 960, h: 600,
  },
  {
    id: 'oss-mdedit', name: 'Markdown Editor (jbt)', icon: '📝', repo: 'jbt/markdown-editor', ref: 'master', entry: 'index.html',
    license: 'ISC', author: 'jbt', category: 'Bureautique',
    desc: 'Éditeur Markdown en direct avec aperçu (licence ISC, équivalente MIT).',
    home: 'https://github.com/jbt/markdown-editor', w: 900, h: 620,
  },
];

export const OSS_LICENSES = ['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'CC0-1.0', 'Unlicense', 'GPL-3.0', 'LGPL-3.0', 'MPL-2.0'];

export function jsdelivrBase(repo, ref) {
  return `https://cdn.jsdelivr.net/gh/${repo}@${ref}/`;
}

export function jsdelivrEntryUrl(a) {
  return jsdelivrBase(a.repo, a.ref) + a.entry;
}

// Insère <base href="…"> en premier enfant de <head> (créé si absent).
export function injectBase(html, baseUrl) {
  const base = `<base href="${String(baseUrl).replace(/"/g, '&quot;')}">`;
  const h = String(html || '');
  if (/<head[^>]*>/i.test(h)) return h.replace(/<head([^>]*)>/i, (m, attrs) => `<head${attrs}>${base}`);
  if (/<html[^>]*>/i.test(h)) return h.replace(/<html([^>]*)>/i, (m, attrs) => `<html${attrs}><head>${base}</head>`);
  return `<!doctype html><html><head>${base}</head><body>${h}</body></html>`;
}

// Shim localStorage en mémoire : une iframe sandboxée sans allow-same-origin a une origine
// opaque et localStorage y lève SecurityError → on fournit un remplaçant in-memory.
const STORAGE_SHIM = `<script>(function(){try{window.localStorage.getItem("__t")}catch(e){var _s={};var L={getItem:function(k){k=String(k);return k in _s?_s[k]:null},setItem:function(k,v){_s[String(k)]=String(v)},removeItem:function(k){delete _s[String(k)]},clear:function(){_s={}},key:function(i){return Object.keys(_s)[i]||null}};Object.defineProperty(L,"length",{get:function(){return Object.keys(_s).length}});try{Object.defineProperty(window,"localStorage",{value:L,configurable:true})}catch(_){window.localStorage=L}}}())<\/script>`;

export function injectStorageShim(html) {
  const h = String(html || '');
  if (/<head[^>]*>/i.test(h)) return h.replace(/<head([^>]*)>/i, (m, attrs) => `<head${attrs}>${STORAGE_SHIM}`);
  return STORAGE_SHIM + h;
}

// srcdoc complet : base CDN + shim storage + HTML de l'app
export function buildWebSrcdoc(html, baseUrl) {
  return injectStorageShim(injectBase(html, baseUrl));
}

// Module JS « app publiable » : monte une iframe sandboxée qui fait tourner le site open-source.
export function buildWebAppModule({ html, baseUrl }) {
  const srcdoc = buildWebSrcdoc(html, baseUrl);
  const safe = JSON.stringify(srcdoc).replace(/<\//g, '<\\/');
  return [
    '// App open-source embarquée par Aliz-OS (voir src/core/ossstore.js) — iframe sandboxée, origine opaque.',
    'export function mount(body, winCtx) {',
    '  const SRC = ' + safe + ';',
    '  body.classList.add("oss-host");',
    '  const f = document.createElement("iframe");',
    '  f.className = "oss-frame";',
    '  f.setAttribute("sandbox", "allow-scripts allow-forms allow-popups allow-modals allow-pointer-lock");',
    '  f.setAttribute("referrerpolicy", "no-referrer");',
    '  f.srcdoc = SRC;',
    '  body.appendChild(f);',
    '  if (winCtx && typeof winCtx.setTitle === "function") winCtx.setTitle("🌍 App open-source");',
    '  return function cleanup() { f.remove(); };',
    '}',
  ].join('\n');
}

// Construit la définition publiable d'une app OSS (code déjà téléchargé).
export function ossAppDef(entry, html, scanFn) {
  const baseUrl = jsdelivrBase(entry.repo, entry.ref);
  const code = buildWebAppModule({ html, baseUrl });
  return {
    id: entry.id, // préfixe oss- (accepté par publishApp)
    name: entry.name,
    icon: entry.icon,
    category: entry.category,
    hint: `${entry.author} · ${entry.license} · github.com/${entry.repo}`,
    desc: `${entry.desc} — Source : ${entry.home} (licence ${entry.license}). Les assets sont servis par jsDelivr.`,
    version: '1.0.0',
    publisher: entry.author + ' (open-source)',
    w: entry.w || 760,
    h: entry.h || 560,
    code,
    scan: typeof scanFn === 'function' ? scanFn(html) : null,
    changelogNote: `App open-source ${entry.repo}@${entry.ref} (${entry.license}) embarquée dans l'OS`,
  };
}

// Télécharge le HTML de l'app OSS (jsDelivr, CORS ok) et renvoie la déf publiable.
export async function fetchOssAppDef(entry, fetchImpl) {
  const doFetch = fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  if (!doFetch) throw new Error('fetch indisponible');
  const url = jsdelivrEntryUrl(entry);
  const r = await doFetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`jsDelivr HTTP ${r.status} pour ${entry.repo}`);
  const html = await r.text();
  if (!html || html.length < 50) throw new Error('HTML trop court — repo/entrée invalide ?');
  if (!/<html|<!doctype/i.test(html)) throw new Error('Réponse non HTML (fichier introuvable ?)');
  return ossAppDef(entry, html, null);
}
