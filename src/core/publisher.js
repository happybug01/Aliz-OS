import { loadJson, saveJson } from './datastore.js';
import { APPS } from './apps.js';
import { scanAppCode, sanitizeScan, isVerifiedScan, sanitizeVerified } from './security.js';

// ---- Espace développeur : apps publiées par l'utilisateur dans le Store ----
// Le code des apps publiées est stocké dans le VFS (/.donnees/published.json),
// donc exporté dans le fichier .alizeos.json et restaurable sur une autre machine.
// L'exécution se fait via un Blob URL + import dynamique (module ES).

export const PUBLISHED_FILE = 'published';
export const COMMUNITY_CATEGORY = '🧑‍💻 Communauté';
export const USER_APP_PREFIX = 'user-';
export const OSS_APP_PREFIX = 'oss-'; // v1.24.0 : apps open-source embarquées (voir ossstore.js)
const APP_ID_PREFIX = '(?:' + USER_APP_PREFIX + '|' + OSS_APP_PREFIX + ')';
export const MAX_CODE = 20000;
export const MAX_CODE_OSS = 300000; // v1.24.0 : apps open-source embarquées (HTML complet) — limite relevée pour le préfixe oss-
export const MIN_CODE = 32;

// Apps de test temporaires (mémoire uniquement, jamais persistées)
const runtimeApps = new Map();

export function slugify(name) {
  const s = String(name || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return s || 'app';
}

function shortHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) >>> 0).toString(36).slice(0, 6);
}

export function validateAppSource(code, maxCode = MAX_CODE) {
  const c = String(code || '');
  if (c.trim().length < MIN_CODE) return 'Code trop court (minimum ' + MIN_CODE + ' caractères).';
  if (c.length > maxCode) return 'Code trop long (maximum ' + maxCode + ' caractères).';
  if (!/export\s+(async\s+)?function\s+mount\b/.test(c) && !/export\s+(const|let|var)\s+mount\s*=/.test(c)) {
    return 'Il faut exporter une fonction mount : `export function mount(body, winCtx) { … }`';
  }
  return null;
}

// Lint doux : renvoie une erreur bloquante + des avertissements avec n° de ligne
export function lintAppSource(code) {
  const c = String(code || '');
  const error = validateAppSource(c);
  const warnings = [];
  if (error) return { error, warnings };
  const lineOf = (idx) => c.slice(0, idx).split('\n').length;
  const rules = [
    [/\beval\s*\(/, 'eval() est dangereux — évitez-le'],
    [/document\.write\s*\(/, 'document.write casse la mise en page — préférez body.innerHTML'],
    [/localStorage\s*\./, 'localStorage n’est PAS dans la sauvegarde — utilisez winCtx.vfs + winCtx.changed()'],
    [/fetch\s*\(\s*['"`]https?:/, 'fetch réseau : le CORS peut bloquer certaines API'],
    [/setInterval\s*\(/, 'setInterval : pensez à nettoyer dans la fonction de cleanup retournée']
  ];
  for (const [re, msg] of rules) {
    const m = re.exec(c);
    if (m) warnings.push({ line: lineOf(m.index), msg });
  }
  if (c.length > 8000) warnings.push({ line: lineOf(c.length - 1), msg: 'Code très long (' + c.length + ' car.) — pensez à le structurer' });
  return { error: null, warnings };
}

// Coloration syntaxique JS minimale (renvoie du HTML échappé avec des spans)
export function highlightJS(code) {
  const esc = String(code).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const re = /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|typeof|instanceof|class|extends|export|import|from|async|await|try|catch|finally|throw|null|undefined|true|false|this)\b|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*(?=\s*\())/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(esc))) {
    out += esc.slice(last, m.index);
    const full = m[0];
    const cls = m[1] ? 'tok-com' : m[2] ? 'tok-str' : m[3] ? 'tok-kw' : m[4] ? 'tok-num' : 'tok-fn';
    out += '<span class="' + cls + '">' + full + '</span>';
    last = m.index + full.length;
  }
  out += esc.slice(last);
  return out + '\n';
}

// HTML srcdoc d’un aperçu en direct : compile le code (Blob URL) dans une iframe
// sandboxée et remonte logs/erreurs au parent via postMessage ({__aliz:'pv-*'}).
export function buildPreviewSrcdoc(code) {
  const safeCode = JSON.stringify(String(code)).replace(/<\//g, '<\\/');
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    '<style>html,body{margin:0;height:100%;background:#0b0e1a;color:#e6e9f5;font:14px/1.5 system-ui,sans-serif}#err{color:#ff8fa3;padding:10px;white-space:pre-wrap;font:12px/1.5 monospace}#app{height:100%;overflow:auto}</style>',
    '</head><body><div id="app"></div><div id="err"></div>',
    '<script>',
    'window.onerror=function(m,s,l,c){try{parent.postMessage({__aliz:"pv-err",msg:String(m),line:l,col:c},"*")}catch(e){}};',
    'function hook(level){var o=console[level].bind(console);console[level]=function(){var a=[].slice.call(arguments).map(function(x){return typeof x==="object"?JSON.stringify(x):String(x)}).join(" ");try{parent.postMessage({__aliz:"pv-log",level:level,text:a},"*")}catch(e){}o.apply(null,arguments)}}',
    '["log","info","warn","error"].forEach(hook);',
    'var CODE=' + safeCode + ';',
    'var url=URL.createObjectURL(new Blob([CODE],{type:"text/javascript"}));',
    'import(url).then(function(m){',
    '  if(typeof m.mount!=="function")throw new Error("export function mount(body, winCtx) manquant");',
    '  var winCtx={notify:function(t,ty){console.log("[notify:"+String(ty||"info")+"] "+t)},setTitle:function(){},close:function(){},openApp:function(){},changed:function(){},settings:{userName:"Aperçu"},vfs:null,wm:null,clipboard:null};',
    '  m.mount(document.getElementById("app"),winCtx);',
    '  try{parent.postMessage({__aliz:"pv-ready"},"*")}catch(e){}',
    '}).catch(function(e){',
    '  console.error("Erreur: "+(e&&e.message?e.message:e));',
    '  document.getElementById("err").textContent="❌ "+(e&&e.message?e.message:e);',
    '});',
    '<\/script></body></html>'
  ].join('\n');
}

export function sanitizeChangelog(input) {
  const arr = Array.isArray(input) ? input : [];
  const now = new Date().toISOString().slice(0, 10);
  const out = [];
  for (const e of arr.slice(-20)) {
    if (!e || typeof e !== 'object') continue;
    out.push({
      version: /^\d+\.\d+\.\d+$/.test(String(e.version || '')) ? String(e.version) : '1.0.0',
      date: String(e.date || now).slice(0, 10),
      note: String(e.note || '').trim().slice(0, 200)
    });
  }
  return out;
}

export function sanitizePublished(input) {
  const arr = input && Array.isArray(input.apps) ? input.apps : [];
  const out = [];
  const seen = new Set();
  for (const a of arr) {
    if (!a || typeof a !== 'object') continue;
    const id = String(a.id || '');
    const name = String(a.name || '').trim().slice(0, 40);
    const code = String(a.code || '');
    if (!id.startsWith(USER_APP_PREFIX) && !id.startsWith(OSS_APP_PREFIX)) continue;
    if (seen.has(id) || !name || validateAppSource(code, id.startsWith(OSS_APP_PREFIX) ? MAX_CODE_OSS : MAX_CODE)) continue;
    seen.add(id);
    out.push({
      id,
      name,
      icon: String(a.icon || '🧩').slice(0, 8),
      category: String(a.category || COMMUNITY_CATEGORY).slice(0, 24),
      hint: String(a.hint || '').trim().slice(0, 120),
      desc: String(a.desc || '').trim().slice(0, 600),
      version: /^\d+\.\d+\.\d+$/.test(String(a.version || '')) ? String(a.version) : '1.0.0',
      publisher: String(a.publisher || 'Moi').slice(0, 30),
      w: Math.min(1200, Math.max(320, parseInt(a.w, 10) || 560)),
      h: Math.min(900, Math.max(300, parseInt(a.h, 10) || 440)),
      downloads: Math.max(0, parseInt(a.downloads, 10) || 0),
      changelog: sanitizeChangelog(a.changelog),
      scan: sanitizeScan(a.scan),
      verified: sanitizeVerified(a.verified),
      code,
      createdAt: String(a.createdAt || new Date().toISOString().slice(0, 10)),
      updatedAt: String(a.updatedAt || a.createdAt || new Date().toISOString().slice(0, 10))
    });
  }
  return { apps: out.slice(0, 100) };
}

export function loadPublished(vfs) {
  return sanitizePublished(loadJson(vfs, PUBLISHED_FILE, null));
}

export function savePublished(vfs, data) {
  saveJson(vfs, PUBLISHED_FILE, sanitizePublished(data));
  return true;
}

export function publishApp(vfs, def) {
  const data = loadPublished(vfs);
  const base = slugify(def.name) + '-' + shortHash(def.name + '|' + def.code + '|' + Date.now());
  const taken = new Set([...data.apps.map((a) => a.id), ...APPS.map((a) => a.id), ...runtimeApps.keys()]);
  const requested = typeof def.id === 'string' && new RegExp('^' + APP_ID_PREFIX + '[a-z0-9-]{3,40}$').test(def.id) ? def.id : null;
  let id = requested && !taken.has(requested) ? requested : USER_APP_PREFIX + base;
  let i = 2;
  while (taken.has(id)) id = USER_APP_PREFIX + base + '-' + i++;
  const now = new Date().toISOString().slice(0, 10);
  const version = /^\d+\.\d+\.\d+$/.test(String(def.version || '')) ? String(def.version) : '1.0.0';
  const app = {
    id,
    name: String(def.name || '').trim().slice(0, 40),
    icon: String(def.icon || '🧩').slice(0, 8),
    category: String(def.category || COMMUNITY_CATEGORY).slice(0, 24),
    hint: String(def.hint || '').trim().slice(0, 120),
    desc: String(def.desc || '').trim().slice(0, 600),
    version,
    publisher: String(def.publisher || 'Moi').slice(0, 30),
    w: Math.min(1200, Math.max(320, parseInt(def.w, 10) || 560)),
    h: Math.min(900, Math.max(300, parseInt(def.h, 10) || 440)),
    downloads: 0,
    changelog: sanitizeChangelog(Array.isArray(def.changelog) && def.changelog.length
      ? def.changelog
      : [{ version, date: now, note: def.changelogNote || 'Publication initiale' }]),
    scan: sanitizeScan(def.scan) || scanAppCode(String(def.code || '')),
    verified: sanitizeVerified(def.verified) || null,
    code: String(def.code || ''),
    createdAt: now,
    updatedAt: now
  };
  // badge « ✅ Vérifié par Aliz-OS » si l’audit automatisé est impeccable
  const fullScan = def.scan && Array.isArray(def.scan.findingsList) ? def.scan : scanAppCode(app.code);
  app.scan = sanitizeScan(fullScan);
  if (!app.verified && isVerifiedScan(fullScan)) app.verified = { at: now, score: fullScan.score };
  const err = validateAppSource(app.code, app.id.startsWith(OSS_APP_PREFIX) ? MAX_CODE_OSS : MAX_CODE);
  if (err) throw new Error(err);
  if (!app.name) throw new Error('Nom requis.');
  data.apps.push(app);
  savePublished(vfs, data);
  return app;
}

export function updatePublishedApp(vfs, id, patch) {
  const data = loadPublished(vfs);
  const i = data.apps.findIndex((a) => a.id === id);
  if (i < 0) throw new Error(`Application publiée introuvable : ${id}`);
  const prev = data.apps[i];
  const now = new Date().toISOString().slice(0, 10);
  const merged = { ...prev, ...patch, id, updatedAt: now };
  const err = validateAppSource(merged.code, merged.id.startsWith(OSS_APP_PREFIX) ? MAX_CODE_OSS : MAX_CODE);
  if (err) throw new Error(err);
  if (!String(merged.name || '').trim()) throw new Error('Nom requis.');
  const note = String(patch.changelogNote || '').trim().slice(0, 200);
  if (note || merged.version !== prev.version) {
    merged.changelog = [...sanitizeChangelog(merged.changelog), { version: merged.version, date: now, note: note || ('Mise à jour v' + merged.version) }];
  }
  // re-audit : si un nouveau scan complet est fourni, le badge vérifié est recalculé
  if (patch.scan && Array.isArray(patch.scan.findingsList)) {
    merged.verified = isVerifiedScan(patch.scan) ? { at: now, score: patch.scan.score } : null;
  }
  data.apps[i] = sanitizePublished({ apps: [merged] }).apps[0] || merged;
  savePublished(vfs, data);
  return data.apps[i];
}

export function unpublishApp(vfs, id) {
  const data = loadPublished(vfs);
  const n = data.apps.length;
  data.apps = data.apps.filter((a) => a.id !== id);
  if (data.apps.length === n) return false;
  savePublished(vfs, data);
  return true;
}

// ---- catalogue fusionné (apps officielle + publiées) ----
function toAppDef(p) {
  return {
    id: p.id,
    name: p.name,
    icon: p.icon,
    w: p.w,
    h: p.h,
    singleton: false,
    desktop: false,
    category: p.category,
    hint: p.hint,
    desc: p.desc,
    preinstalled: false,
    published: true,
    publisher: p.publisher,
    version: p.version,
    downloads: p.downloads || 0,
    changelog: sanitizeChangelog(p.changelog),
    scan: sanitizeScan(p.scan),
    verified: sanitizeVerified(p.verified),
    code: p.code
  };
}

export function publishedCatalog(vfs) {
  const runtime = [...runtimeApps.values()].map(toAppDef);
  const persisted = loadPublished(vfs).apps.map(toAppDef);
  return [...runtime, ...persisted];
}

export function allApps(vfs, base = APPS) {
  return [...base, ...publishedCatalog(vfs)];
}

export function findPublished(vfs, id) {
  if (runtimeApps.has(id)) return runtimeApps.get(id);
  return loadPublished(vfs).apps.find((a) => a.id === id) || null;
}

// ---- apps de test temporaires (mémoire) ----
export function addRuntimeApp(def) {
  const id = 'tmp-' + shortHash(def.name + '|' + Date.now() + '|' + Math.random());
  const app = { ...sanitizePublished({ apps: [{ ...def, id: USER_APP_PREFIX + 'tmp' }] }).apps[0], id };
  runtimeApps.set(id, app);
  return app;
}

export function removeRuntimeApp(id) {
  return runtimeApps.delete(id);
}

// ---- compilation / chargement du code publié (Blob URL + import dynamique) ----
const loaderCache = new Map(); // appId -> { url, promise }

export function invalidateLoaderCache(appId) {
  const e = loaderCache.get(appId);
  if (e && e.url && typeof URL !== 'undefined' && URL.revokeObjectURL) URL.revokeObjectURL(e.url);
  loaderCache.delete(appId);
}

export async function compileAppSource(code) {
  const err = validateAppSource(code);
  if (err) throw new Error(err);
  const url = URL.createObjectURL(new Blob([String(code)], { type: 'text/javascript' }));
  try {
    const mod = await import(url);
    if (typeof mod.mount !== 'function') throw new Error("L'app doit exporter `export function mount(body, winCtx)`");
    return { url, mod };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

export async function resolvePublishedLoader(vfs, appId) {
  if (loaderCache.has(appId)) return loaderCache.get(appId).promise;
  const def = findPublished(vfs, appId);
  if (!def) throw new Error(`Application publiée introuvable : ${appId}`);
  const url = URL.createObjectURL(new Blob([def.code], { type: 'text/javascript' }));
  const promise = import(url).then((mod) => {
    if (typeof mod.mount !== 'function') throw new Error("L'app doit exporter `export function mount(body, winCtx)`");
    return mod.mount;
  });
  loaderCache.set(appId, { url, promise });
  try {
    return await promise;
  } catch (e) {
    invalidateLoaderCache(appId);
    throw e;
  }
}

// ---- compteur de téléchargements (fiche Store des apps publiées) ----
export function bumpDownload(vfs, id) {
  const data = loadPublished(vfs);
  const i = data.apps.findIndex((a) => a.id === id);
  if (i < 0) return 0;
  data.apps[i].downloads = (data.apps[i].downloads || 0) + 1;
  savePublished(vfs, data);
  return data.apps[i].downloads;
}

// ---- export / import de paquets .alizapp.json (partage d'apps entre machines/utilisateurs) ----
export const APP_PACKAGE_FORMAT = 'alizapp';

export function exportApp(vfs, id) {
  const a = findPublished(vfs, id);
  if (!a) throw new Error(`Application publiée introuvable : ${id}`);
  return {
    format: APP_PACKAGE_FORMAT,
    formatVersion: 1,
    name: a.name,
    icon: a.icon,
    category: a.category,
    hint: a.hint,
    desc: a.desc,
    version: a.version,
    w: a.w,
    h: a.h,
    code: a.code,
    changelog: sanitizeChangelog(a.changelog),
    publisher: a.publisher,
    exportedAt: new Date().toISOString().slice(0, 10)
  };
}

export function importAppPackage(vfs, jsonText, publisher) {
  let data;
  try {
    data = JSON.parse(String(jsonText));
  } catch {
    throw new Error('Fichier illisible : ce n’est pas du JSON valide');
  }
  if (!data || typeof data !== 'object' || data.format !== APP_PACKAGE_FORMAT) {
    throw new Error('Ce fichier n’est pas un paquet Aliz-OS (format attendu : "alizapp")');
  }
  if (!data.name || !data.code) throw new Error('Paquet incomplet (nom ou code manquant)');
  const err = validateAppSource(String(data.code));
  if (err) throw new Error('Code du paquet invalide : ' + err);
  const baseName = String(data.name).trim().slice(0, 40);
  const exists = loadPublished(vfs).apps.some((a) => a.name === baseName);
  const name = exists ? baseName.slice(0, 35) + ' (copie)' : baseName;
  const code = String(data.code);
  const app = publishApp(vfs, {
    name,
    icon: data.icon,
    category: data.category,
    hint: data.hint,
    desc: data.desc,
    version: /^\d+\.\d+\.\d+$/.test(String(data.version || '')) ? String(data.version) : '1.0.0',
    publisher: publisher || data.publisher || 'Moi',
    w: data.w,
    h: data.h,
    code,
    scan: scanAppCode(code), // scan de sécurité systématique à l'import d'un paquet externe
    changelogNote: 'Importée depuis un paquet .alizapp.json'
  });
  if (Array.isArray(data.changelog) && data.changelog.length) {
    const d = loadPublished(vfs);
    const i = d.apps.findIndex((a) => a.id === app.id);
    if (i >= 0) {
      d.apps[i].changelog = sanitizeChangelog(data.changelog);
      savePublished(vfs, d);
      return loadPublished(vfs).apps.find((a) => a.id === app.id);
    }
  }
  return app;
}
