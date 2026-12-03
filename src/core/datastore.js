import { exists, mkdir, readFile, writeFile, remove, list, joinPath } from './vfs.js';

export const DATA_DIR = '/.donnees';

export function dataPath(name) {
  return `${DATA_DIR}/${String(name).replace(/[^a-z0-9_-]/gi, '_')}.json`;
}

export function loadJson(root, name, fallback) {
  try {
    const path = dataPath(name);
    if (!exists(root, path)) return fallback;
    const parsed = JSON.parse(readFile(root, path));
    if (parsed === null || typeof parsed !== 'object') return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

export function saveJson(root, name, data) {
  if (!exists(root, DATA_DIR)) mkdir(root, DATA_DIR, { recursive: true });
  writeFile(root, dataPath(name), JSON.stringify(data, null, 1));
  return true;
}

export function removeJson(root, name) {
  const path = dataPath(name);
  if (exists(root, path)) remove(root, path);
}

export function walkFiles(root, dir = '/', out = []) {
  let entries = [];
  try { entries = list(root, dir); } catch { return out; }
  for (const e of entries) {
    const p = joinPath(dir, e.name);
    if (e.type === 'dir') walkFiles(root, p, out);
    else out.push({ path: p, name: e.name, size: e.size || 0, modifiedAt: e.modifiedAt || 0 });
  }
  return out;
}
