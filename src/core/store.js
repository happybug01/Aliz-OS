import { loadJson, saveJson } from './datastore.js';
import { APPS, BASE_APP_IDS } from './apps.js';
import { sanitizeVersions } from './storeMeta.js';

export const STORE_FILE = 'store';

// Apps système protégées : jamais désinstallables
// v1.24.0 : applis de base de l'OS + applis phares « faites par nous » (CORE = BASE_APP_IDS)
export const CORE_APP_IDS = Object.freeze([...BASE_APP_IDS]);

export function catalogIds(catalog = APPS) {
  return catalog.map((a) => a.id);
}

export function defaultInstalled(catalog = APPS) {
  return catalog.filter((a) => a.preinstalled !== false).map((a) => a.id);
}

export function sanitizeStoreState(input, catalog = APPS) {
  const ids = catalogIds(catalog);
  const raw = input && Array.isArray(input.installed) ? input.installed : null;
  let installed;
  if (!raw) {
    installed = defaultInstalled(catalog);
  } else {
    installed = raw.filter((id) => ids.includes(id));
    for (const id of defaultInstalled(catalog)) {
      if (!installed.includes(id)) installed.push(id);
    }
  }
  for (const id of CORE_APP_IDS) {
    if (ids.includes(id) && !installed.includes(id)) installed.push(id);
  }
  return { installed: [...new Set(installed)], versions: sanitizeVersions(input?.versions) };
}

export function loadStoreState(vfs, catalog = APPS) {
  return sanitizeStoreState(loadJson(vfs, STORE_FILE, null), catalog);
}

export function saveStoreState(vfs, state, catalog = APPS) {
  saveJson(vfs, STORE_FILE, sanitizeStoreState(state, catalog));
  return true;
}

export function isInstalled(state, id) {
  return !!state && Array.isArray(state.installed) && state.installed.includes(id);
}

export function canUninstall(id) {
  return !CORE_APP_IDS.includes(id);
}

export function install(state, id, catalog = APPS) {
  if (!catalogIds(catalog).includes(id)) throw new Error(`Application inconnue : ${id}`);
  const s = sanitizeStoreState(state, catalog);
  if (!s.installed.includes(id)) s.installed.push(id);
  return s;
}

export function uninstall(state, id, catalog = APPS) {
  if (!canUninstall(id)) throw new Error(`« ${id} » est une application système, non désinstallable`);
  if (!catalogIds(catalog).includes(id)) throw new Error(`Application inconnue : ${id}`);
  const s = sanitizeStoreState(state, catalog);
  s.installed = s.installed.filter((x) => x !== id);
  return s;
}

export function listInstalled(catalog, state) {
  return catalog.filter((a) => isInstalled(state, a.id));
}

export function listAvailable(catalog, state) {
  return catalog.filter((a) => !isInstalled(state, a.id));
}

export function visibleApps(vfs, catalog = APPS) {
  return listInstalled(catalog, loadStoreState(vfs, catalog));
}

// v1.21.0 : un « jeu » du Store = catégorie Jeux (intégrés ou publiés par la communauté)
export const GAME_CATEGORY = 'Jeux';
export function isGame(def) {
  return !!def && def.category === GAME_CATEGORY;
}

export function categories(catalog = APPS) {
  const out = [];
  for (const a of catalog) {
    if (a.category && !out.includes(a.category)) out.push(a.category);
  }
  return out;
}

export function searchCatalog(catalog, q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return [...catalog];
  return catalog.filter((a) => [a.name, a.hint, a.desc || '', a.category || ''].join(' ').toLowerCase().includes(needle));
}

export function byCategory(catalog, category) {
  if (!category || category === 'Tous') return [...catalog];
  return catalog.filter((a) => a.category === category);
}

export function featured(catalog = APPS) {
  return catalog.filter((a) => a.featured);
}
