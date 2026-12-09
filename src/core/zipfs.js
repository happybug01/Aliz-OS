// Aliz-OS v1.22.0 — ZIP du VFS : exporter un dossier en .zip, importer un .zip.
// Réutilise le lecteur/écrivain ZIP de core/apk.js (stocké + deflate-raw).
// Pur côté logique (les entrées/sorties passent par le VFS en chaînes).

import { parseZip, extractEntry, buildZipStored } from './apk.js';
import { list, exists, readFile, writeFile, mkdir, joinPath } from './vfs.js';

export function listZipEntries(buf) {
  const entries = parseZip(buf); // parseZip renvoie le tableau d'entrées directement
  return entries.map((e) => ({ name: e.name, size: e.size, compressed: e.compSize }));
}

// dossier VFS -> [{name, data}] (noms relatifs au dossier, séparateur /)
export function collectDirFiles(root, dir, prefix = '') {
  const out = [];
  for (const e of list(root, dir)) {
    const p = joinPath(dir, e.name);
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.type === 'dir') out.push(...collectDirFiles(root, p, rel));
    else {
      try { out.push({ name: rel, data: readFile(root, p) }); }
      catch { out.push({ name: rel, data: '' }); }
    }
  }
  return out;
}

// dossier VFS -> Uint8Array ZIP (méthode "stored", sans compression)
export function zipDir(root, dir) {
  const files = collectDirFiles(root, dir);
  return buildZipStored(files);
}

// Uint8Array ZIP -> écrit les entrées sous targetDir dans le VFS. Retourne les chemins écrits.
export async function unzipIntoVfs(root, buf, targetDir) {
  const entries = parseZip(buf);
  const written = [];
  for (const entry of entries) {
    if (entry.name.endsWith('/')) continue; // dossier implicite
    if (entry.name.includes('..')) continue; // protection traversal
    const data = await extractEntry(buf, entry);
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(data);
    } catch {
      text = new TextDecoder('latin1').decode(data); // binaire -> latin1 (VFS = chaînes)
    }
    const dest = joinPath(targetDir, entry.name);
    const parent = dest.slice(0, dest.lastIndexOf('/')) || '/';
    if (!exists(root, parent)) mkdir(root, parent, { recursive: true });
    writeFile(root, dest, text);
    written.push(dest);
  }
  return written;
}

export function zipNameFor(dir) {
  const base = dir === '/' ? 'alizeos' : dir.split('/').filter(Boolean).pop() || 'dossier';
  return `${base}.zip`;
}
