import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedVfs } from '../src/core/seed.js';
import { writeFile, mkdir, exists, readFile } from '../src/core/vfs.js';
import { moveToTrash, listTrash, restoreFromTrash, purgeTrash, trashCount, TRASH_DIR, TrashError } from '../src/core/trash.js';
import { exportSave, importSave } from '../src/core/save.js';
import { createSettings } from '../src/core/settings.js';

const T = Date.UTC(2026, 6, 1, 12, 0, 0);
const opts = { now: T };

function fresh() {
  return seedVfs(opts);
}

test('moveToTrash déplace le fichier et enregistre son chemin d\'origine', () => {
  const vfs = fresh();
  writeFile(vfs, '/Documents/a.txt', 'contenu', opts);
  const res = moveToTrash(vfs, '/Documents/a.txt', opts);
  assert.equal(res.original, '/Documents/a.txt');
  assert.equal(exists(vfs, '/Documents/a.txt'), false);
  assert.equal(readFile(vfs, `${TRASH_DIR}/${res.trashName}`), 'contenu');
  const items = listTrash(vfs);
  assert.equal(items.length, 1);
  assert.equal(items[0].original, '/Documents/a.txt');
  assert.equal(items[0].deletedAt, T);
  assert.equal(trashCount(vfs), 1);
});

test('les noms en double dans la corbeille sont suffixés', () => {
  const vfs = fresh();
  writeFile(vfs, '/Documents/a.txt', '1', opts);
  writeFile(vfs, '/Bureau/a.txt', '2', opts);
  const r1 = moveToTrash(vfs, '/Documents/a.txt', opts);
  const r2 = moveToTrash(vfs, '/Bureau/a.txt', opts);
  assert.equal(r1.trashName, 'a.txt');
  assert.equal(r2.trashName, 'a (2).txt');
  assert.equal(listTrash(vfs).length, 2);
});

test('on ne peut pas jeter la racine ni un élément déjà dans la corbeille', () => {
  const vfs = fresh();
  assert.throws(() => moveToTrash(vfs, '/', opts), (e) => e.code === 'EINVAL');
  writeFile(vfs, '/x.txt', 'x', opts);
  const r = moveToTrash(vfs, '/x.txt', opts);
  assert.throws(() => moveToTrash(vfs, `${TRASH_DIR}/${r.trashName}`, opts), (e) => e.code === 'EINVAL');
  assert.throws(() => moveToTrash(vfs, '/nope.txt', opts), (e) => e.code === 'ENOENT');
});

test('restoreFromTrash remet le fichier à sa place et gère le conflit', () => {
  const vfs = fresh();
  writeFile(vfs, '/Documents/a.txt', 'v1', opts);
  const r = moveToTrash(vfs, '/Documents/a.txt', opts);
  const back = restoreFromTrash(vfs, r.trashName, opts);
  assert.equal(back, '/Documents/a.txt');
  assert.equal(readFile(vfs, '/Documents/a.txt'), 'v1');
  assert.equal(listTrash(vfs).length, 0);

  writeFile(vfs, '/Documents/b.txt', 'v1', opts);
  const r2 = moveToTrash(vfs, '/Documents/b.txt', opts);
  writeFile(vfs, '/Documents/b.txt', 'v2', opts);
  assert.throws(() => restoreFromTrash(vfs, r2.trashName, opts), (e) => e instanceof TrashError && e.code === 'CONFLIT');
  assert.throws(() => restoreFromTrash(vfs, 'inconnu.txt', opts), (e) => e.code === 'ENOENT');
});

test('purgeTrash supprime un élément ou vide toute la corbeille', () => {
  const vfs = fresh();
  writeFile(vfs, '/a.txt', 'a', opts);
  writeFile(vfs, '/b.txt', 'b', opts);
  const r1 = moveToTrash(vfs, '/a.txt', opts);
  const r2 = moveToTrash(vfs, '/b.txt', opts);
  assert.equal(purgeTrash(vfs, r1.trashName, opts), 1);
  assert.equal(trashCount(vfs), 1);
  assert.equal(purgeTrash(vfs, undefined, opts), 1);
  assert.equal(trashCount(vfs), 0);
  assert.equal(exists(vfs, `${TRASH_DIR}/.index.json`), true, 'l\'index existe toujours');
  assert.throws(() => purgeTrash(vfs, 'nope', opts), (e) => e.code === 'ENOENT');
});

test('la corbeille survit à un aller-retour de sauvegarde', () => {
  const vfs = fresh();
  mkdir(vfs, '/Documents/dossier', opts);
  writeFile(vfs, '/Documents/dossier/f.txt', 'data', opts);
  moveToTrash(vfs, '/Documents/dossier', opts);
  const json = exportSave({ settings: createSettings(), fs: vfs }, { now: T });
  const restored = importSave(json);
  const items = listTrash(restored.fs);
  assert.equal(items.length, 1);
  assert.equal(items[0].type, 'dir');
  assert.equal(items[0].original, '/Documents/dossier');
  const back = restoreFromTrash(restored.fs, items[0].name, opts);
  assert.equal(back, '/Documents/dossier');
  assert.equal(readFile(restored.fs, '/Documents/dossier/f.txt'), 'data');
});

test('listTrash sur un système neuf retourne vide', () => {
  const vfs = fresh();
  assert.deepEqual(listTrash(vfs), []);
  assert.equal(exists(vfs, TRASH_DIR), true, 'le dossier corbeille existe dès le départ');
});
