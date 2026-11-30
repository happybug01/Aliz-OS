import { mkdir, rename, remove, exists, list, readFile, writeFile, normalizePath, joinPath } from './vfs.js';
import { VfsError } from './vfs.js';

export const TRASH_DIR = '/Corbeille';
export const TRASH_INDEX = '/Corbeille/.index.json';

export class TrashError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'TrashError';
    this.code = code;
  }
}

const now = (opts) => (opts && typeof opts.now === 'number' ? opts.now : Date.now());

export function ensureTrash(vfs, opts = {}) {
  mkdir(vfs, TRASH_DIR, { ...opts, recursive: true });
}

export function readIndex(vfs) {
  if (!exists(vfs, TRASH_INDEX)) return {};
  try {
    const data = JSON.parse(readFile(vfs, TRASH_INDEX));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

function writeIndex(vfs, index, opts = {}) {
  writeFile(vfs, TRASH_INDEX, JSON.stringify(index, null, 2) + '\n', opts);
}

export function uniqueTrashName(vfs, name) {
  if (!exists(vfs, joinPath(TRASH_DIR, name))) return name;
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let i = 2; i < 10000; i++) {
    const candidate = `${base} (${i})${ext}`;
    if (!exists(vfs, joinPath(TRASH_DIR, candidate))) return candidate;
  }
  throw new TrashError('PLEINE', 'Trop d\'éléments homonymes dans la corbeille');
}

export function moveToTrash(vfs, path, opts = {}) {
  const segments = normalizePath(path);
  if (segments.length === 0) throw new TrashError('EINVAL', 'Impossible de mettre la racine à la corbeille');
  if (segments[0] === 'Corbeille') throw new TrashError('EINVAL', 'L\'élément est déjà dans la corbeille');
  if (!exists(vfs, path)) throw new VfsError('ENOENT', `Introuvable : ${path}`);
  ensureTrash(vfs, opts);
  const name = segments[segments.length - 1];
  const trashName = uniqueTrashName(vfs, name);
  rename(vfs, path, joinPath(TRASH_DIR, trashName), opts);
  const index = readIndex(vfs);
  index[trashName] = { original: joinPath(...segments), deletedAt: now(opts) };
  writeIndex(vfs, index, opts);
  return { trashName, original: joinPath(...segments) };
}

export function listTrash(vfs) {
  if (!exists(vfs, TRASH_DIR)) return [];
  const index = readIndex(vfs);
  return list(vfs, TRASH_DIR)
    .filter((e) => e.name !== '.index.json')
    .map((e) => ({
      name: e.name,
      type: e.type,
      size: e.size,
      original: index[e.name] && index[e.name].original ? index[e.name].original : null,
      deletedAt: index[e.name] && index[e.name].deletedAt ? index[e.name].deletedAt : null
    }))
    .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
}

export function restoreFromTrash(vfs, trashName, opts = {}) {
  const target = joinPath(TRASH_DIR, trashName);
  if (!exists(vfs, target)) throw new TrashError('ENOENT', `Introuvable dans la corbeille : ${trashName}`);
  const index = readIndex(vfs);
  const original = index[trashName] && index[trashName].original;
  if (!original) throw new TrashError('INDEX_MANQUANT', `Chemin d'origine inconnu pour « ${trashName} »`);
  if (exists(vfs, original)) throw new TrashError('CONFLIT', `« ${original} » existe déjà à l'emplacement d'origine`);
  rename(vfs, target, original, opts);
  delete index[trashName];
  writeIndex(vfs, index, opts);
  return original;
}

export function purgeTrash(vfs, name, opts = {}) {
  if (name) {
    const target = joinPath(TRASH_DIR, name);
    if (!exists(vfs, target)) throw new TrashError('ENOENT', `Introuvable dans la corbeille : ${name}`);
    remove(vfs, target);
    const index = readIndex(vfs);
    delete index[name];
    writeIndex(vfs, index, opts);
    return 1;
  }
  if (!exists(vfs, TRASH_DIR)) return 0;
  const entries = list(vfs, TRASH_DIR).filter((e) => e.name !== '.index.json');
  for (const e of entries) remove(vfs, joinPath(TRASH_DIR, e.name));
  writeIndex(vfs, {}, opts);
  return entries.length;
}

export function trashCount(vfs) {
  return listTrash(vfs).length;
}
