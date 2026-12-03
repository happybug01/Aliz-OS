import { loadJson, saveJson } from './datastore.js';
import { APPS } from './apps.js';

// ---- Espace développeur : apps publiées par l'utilisateur dans le Store ----
// Le code des apps publiées est stocké dans le VFS (/.donnees/published.json),
// donc exporté dans le fichier .alizeos.json et restaurable sur une autre machine.
// L'exécution se fait via un Blob URL + import dynamique (module ES).

export const PUBLISHED_FILE = 'published';
export const COMMUNITY_CATEGORY = '🧑‍💻 Communauté';
export const USER_APP_PREFIX = 'user-';
export const MAX_CODE = 20000;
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

export function validateAppSource(code) {
  const c = String(code || '');
  if (c.trim().length < MIN_CODE) return 'Code trop court (minimum ' + MIN_CODE + ' caractères).';
  if (c.length > MAX_CODE) return 'Code trop long (maximum ' + MAX_CODE + ' caractères).';
  if (!/export\s+(async\s+)?function\s+mount\b/.test(c) && !/export\s+(const|let|var)\s+mount\s*=/.test(c)) {
    return 'Il faut exporter une fonction mount : `export function mount(body, winCtx) { … }`';
  }
  return null;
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
    if (!id.startsWith(USER_APP_PREFIX) || seen.has(id) || !name || validateAppSource(code)) continue;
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
  let id = USER_APP_PREFIX + base;
  let i = 2;
  const taken = new Set([...data.apps.map((a) => a.id), ...APPS.map((a) => a.id), ...runtimeApps.keys()]);
  while (taken.has(id)) id = USER_APP_PREFIX + base + '-' + i++;
  const now = new Date().toISOString().slice(0, 10);
  const app = {
    id,
    name: String(def.name || '').trim().slice(0, 40),
    icon: String(def.icon || '🧩').slice(0, 8),
    category: String(def.category || COMMUNITY_CATEGORY).slice(0, 24),
    hint: String(def.hint || '').trim().slice(0, 120),
    desc: String(def.desc || '').trim().slice(0, 600),
    version: /^\d+\.\d+\.\d+$/.test(String(def.version || '')) ? String(def.version) : '1.0.0',
    publisher: String(def.publisher || 'Moi').slice(0, 30),
    w: Math.min(1200, Math.max(320, parseInt(def.w, 10) || 560)),
    h: Math.min(900, Math.max(300, parseInt(def.h, 10) || 440)),
    downloads: 0,
    code: String(def.code || ''),
    createdAt: now,
    updatedAt: now
  };
  const err = validateAppSource(app.code);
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
  const merged = { ...data.apps[i], ...patch, id, updatedAt: new Date().toISOString().slice(0, 10) };
  const err = validateAppSource(merged.code);
  if (err) throw new Error(err);
  if (!String(merged.name || '').trim()) throw new Error('Nom requis.');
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
