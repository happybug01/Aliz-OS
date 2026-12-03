import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VfsError, createRoot, normalizePath, joinPath, lookup, exists, stat, mkdir, writeFile,
  readFile, list, remove, rename, treeSize, countNodes, serializeVfs, deserializeVfs
} from '../src/core/vfs.js';
import { seedVfs } from '../src/core/seed.js';

const T = 1_700_000_000_000;
const opts = { now: T };

test('normalizePath gère /, ., .. et les slashes multiples', () => {
  assert.deepEqual(normalizePath('/'), []);
  assert.deepEqual(normalizePath('/a/b/c'), ['a', 'b', 'c']);
  assert.deepEqual(normalizePath('a//b/./c/'), ['a', 'b', 'c']);
  assert.deepEqual(normalizePath('/a/b/../../c'), ['c']);
  assert.deepEqual(normalizePath('/../..'), []);
  assert.deepEqual(normalizePath(''), []);
  assert.throws(() => normalizePath(null), VfsError);
  assert.throws(() => normalizePath('a\0b'), VfsError);
});

test('joinPath joint des chemins relatifs et absolus', () => {
  assert.equal(joinPath('/a', 'b', 'c.txt'), '/a/b/c.txt');
  assert.equal(joinPath('/a/b', '../c'), '/a/c');
  assert.equal(joinPath('/', '/'), '/');
});

test('mkdir crée des dossiers imbriqués et refuse les doublons sans recursive', () => {
  const root = createRoot();
  mkdir(root, '/a/b/c', { recursive: true, now: T });
  assert.equal(lookup(root, '/a/b/c').type, 'dir');
  assert.throws(() => mkdir(root, '/a/b/c'), (e) => e.code === 'EEXIST');
  mkdir(root, '/a/b/c', { recursive: true });
  assert.throws(() => mkdir(root, '/x/y'), (e) => e.code === 'ENOENT');
  assert.throws(() => mkdir(root, '/a', opts), (e) => e.code === 'EEXIST');
  mkdir(root, '/a', { ...opts, recursive: true });
});

test('mkdir refuse de remplacer un fichier par un dossier', () => {
  const root = createRoot();
  writeFile(root, '/f.txt', 'x', opts);
  assert.throws(() => mkdir(root, '/f.txt/sub', { recursive: true }), (e) => e.code === 'ENOTDIR');
});

test('writeFile crée puis écrase, readFile lit', () => {
  const root = createRoot();
  mkdir(root, '/d', opts);
  writeFile(root, '/d/a.txt', 'bonjour', opts);
  assert.equal(readFile(root, '/d/a.txt'), 'bonjour');
  writeFile(root, '/d/a.txt', 'au revoir', opts);
  assert.equal(readFile(root, '/d/a.txt'), 'au revoir');
  assert.equal(lookup(root, '/d/a.txt').createdAt, T);
  assert.equal(lookup(root, '/d/a.txt').modifiedAt, T);
});

test('writeFile refuse d\'écrire dans un dossier et avec un contenu non chaîne', () => {
  const root = createRoot();
  mkdir(root, '/d', opts);
  assert.throws(() => writeFile(root, '/d', 'x'), (e) => e.code === 'EISDIR');
  assert.throws(() => writeFile(root, '/d/f', 42), (e) => e.code === 'EINVAL');
  assert.throws(() => writeFile(root, '/nope/f', 'x'), (e) => e.code === 'ENOENT');
});

test('readFile sur un dossier ou un chemin absent lève EISDIR / ENOENT', () => {
  const root = createRoot();
  mkdir(root, '/d', opts);
  assert.throws(() => readFile(root, '/d'), (e) => e.code === 'EISDIR');
  assert.throws(() => readFile(root, '/zzz'), (e) => e.code === 'ENOENT');
});

test('list trie dossiers d\'abord puis par nom (fr)', () => {
  const root = createRoot();
  writeFile(root, '/Zeta.txt', 'z', opts);
  writeFile(root, '/alpha.txt', 'a', opts);
  mkdir(root, '/Dossier', opts);
  const names = list(root, '/').map((e) => e.name);
  assert.deepEqual(names, ['Dossier', 'alpha.txt', 'Zeta.txt']);
  assert.equal(list(root, '/').find((e) => e.name === 'alpha.txt').size, 1);
  assert.throws(() => list(root, '/alpha.txt'), (e) => e.code === 'ENOTDIR');
});

test('remove supprime récursivement et met à jour le parent', () => {
  const root = createRoot();
  mkdir(root, '/a/b', { recursive: true, now: T });
  writeFile(root, '/a/b/f.txt', 'data', opts);
  remove(root, '/a/b');
  assert.equal(exists(root, '/a/b'), false);
  assert.equal(exists(root, '/a/b/f.txt'), false);
  assert.throws(() => remove(root, '/a/b'), (e) => e.code === 'ENOENT');
  assert.throws(() => remove(root, '/'), (e) => e.code === 'EINVAL');
});

test('rename déplace/renomme et protège contre les conflits et l\'auto-inclusion', () => {
  const root = createRoot();
  mkdir(root, '/a', opts);
  writeFile(root, '/a/f.txt', 'x', opts);
  rename(root, '/a/f.txt', '/a/g.txt', opts);
  assert.equal(exists(root, '/a/f.txt'), false);
  assert.equal(readFile(root, '/a/g.txt'), 'x');
  rename(root, '/a/g.txt', '/g.txt', opts);
  assert.equal(readFile(root, '/g.txt'), 'x');
  writeFile(root, '/h.txt', 'y', opts);
  assert.throws(() => rename(root, '/g.txt', '/h.txt'), (e) => e.code === 'EEXIST');
  mkdir(root, '/a/sub', opts);
  assert.throws(() => rename(root, '/a', '/a/sub/inner'), (e) => e.code === 'EINVAL');
  assert.throws(() => rename(root, '/nope', '/x'), (e) => e.code === 'ENOENT');
  assert.throws(() => rename(root, '/', '/x'), (e) => e.code === 'EINVAL');
});

test('exists et stat', () => {
  const root = createRoot();
  mkdir(root, '/d', opts);
  writeFile(root, '/d/f.txt', '12345', opts);
  assert.equal(exists(root, '/d/f.txt'), true);
  assert.equal(exists(root, '/d/zz'), false);
  const s = stat(root, '/d/f.txt');
  assert.equal(s.type, 'file');
  assert.equal(s.size, 5);
  const sd = stat(root, '/d');
  assert.equal(sd.type, 'dir');
  assert.equal(sd.children, 1);
});

test('treeSize et countNodes parcourent tout l\'arbre', () => {
  const root = createRoot();
  mkdir(root, '/a/b', { recursive: true, now: T });
  writeFile(root, '/a/b/f.txt', 'abcd', opts);
  writeFile(root, '/top.txt', 'xy', opts);
  assert.equal(treeSize(root), 6);
  assert.deepEqual(countNodes(root), { files: 2, dirs: 2 });
});

test('serialize/deserialize fait un aller-retour fidèle et indépendant', () => {
  const root = seedVfs(opts);
  const copy = deserializeVfs(serializeVfs(root));
  assert.deepEqual(copy, root);
  writeFile(copy, '/Documents/Bienvenue.txt', 'modifié', opts);
  assert.notEqual(readFile(root, '/Documents/Bienvenue.txt'), 'modifié');
});

test('deserializeVfs rejette les structures invalides', () => {
  assert.throws(() => deserializeVfs(null), (e) => e.code === 'EINVAL');
  assert.throws(() => deserializeVfs({ type: 'file', name: '', content: '' }), (e) => e.code === 'EINVAL');
  assert.throws(() => deserializeVfs({ type: 'dir', name: '', children: [{ type: 'alien' }] }), (e) => e.code === 'EINVAL');
  assert.throws(
    () => deserializeVfs({ type: 'dir', name: '', children: [{ type: 'file', name: 'a', content: 'x' }, { type: 'file', name: 'a', content: 'y' }] }),
    (e) => e.code === 'EINVAL'
  );
  assert.throws(() => deserializeVfs({ type: 'dir', name: '', children: [{ type: 'file', name: 'a', content: 5 }] }), (e) => e.code === 'EINVAL');
});

test('seedVfs fournit une arborescence cohérente', () => {
  const root = seedVfs(opts);
  for (const p of ['/Bureau', '/Documents', '/Documents/Projets', '/Téléchargements', '/Images', '/Documents/Bienvenue.txt', '/Bureau/Lisez-moi.txt']) {
    assert.equal(exists(root, p), true, p);
  }
  assert.ok(readFile(root, '/Documents/Bienvenue.txt').includes('AlizeOS'));
  assert.deepEqual(countNodes(root), { files: 4, dirs: 6 });
});
