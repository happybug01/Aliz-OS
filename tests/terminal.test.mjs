import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TerminalError, createSession, runCommand, splitArgs, resolvePath, listCommands, promptLabel } from '../src/core/terminal.js';
import { seedVfs } from '../src/core/seed.js';
import { createSettings, formatBytes } from '../src/core/settings.js';
import { treeSize, countNodes, writeFile, readFile, mkdir, exists } from '../src/core/vfs.js';
import { listTrash } from '../src/core/trash.js';

const T = Date.UTC(2026, 0, 15, 10, 30, 5);

function makeCtx() {
  const opened = [];
  const saved = [];
  const ctx = {
    vfs: seedVfs({ now: T }),
    session: createSession('/'),
    settings: createSettings({ userName: 'Alice' }),
    now: () => T,
    openApp: (id) => opened.push(id),
    exportSave: () => saved.push(true),
    setSetting: (k, v) => {
      ctx.settings = { ...ctx.settings, [k]: v };
    },
    stats: () => countNodes(ctx.vfs),
    vfsSize: () => treeSize(ctx.vfs),
    formatBytes
  };
  return { ctx, opened, saved };
}

test('splitArgs gère espaces, guillemets simples/doubles et rejette les citations ouvertes', () => {
  assert.deepEqual(splitArgs('ls -l /Documents'), ['ls', '-l', '/Documents']);
  assert.deepEqual(splitArgs('echo "bonjour le monde"'), ['echo', 'bonjour le monde']);
  assert.deepEqual(splitArgs("echo 'a b' c"), ['echo', 'a b', 'c']);
  assert.deepEqual(splitArgs('echo   a   b  '), ['echo', 'a', 'b']);
  assert.throws(() => splitArgs('echo "oups'), (e) => e.code === 'CITATION');
});

test('resolvePath absolu vs relatif depuis le cwd', () => {
  const s = createSession('/Documents');
  assert.equal(resolvePath(s, 'Projets'), '/Documents/Projets');
  assert.equal(resolvePath(s, '/Images'), '/Images');
  assert.equal(resolvePath(s, '../../Bureau'), '/Bureau');
  assert.equal(resolvePath(createSession('/'), ''), '/');
});

test('pwd/cd/ls naviguent dans l\'arborescence', () => {
  const { ctx } = makeCtx();
  assert.equal(runCommand('pwd', ctx).out, '/');
  runCommand('cd /Documents', ctx);
  assert.equal(ctx.session.cwd, '/Documents');
  assert.equal(runCommand('pwd', ctx).out, '/Documents');
  const ls = runCommand('ls', ctx).out;
  assert.match(ls, /Bienvenue\.txt/);
  assert.match(ls, /Projets\//);
  runCommand('cd Projets', ctx);
  assert.match(runCommand('ls', ctx).out, /Idées\.txt/);
  runCommand('cd ..', ctx);
  assert.equal(ctx.session.cwd, '/Documents');
  runCommand('cd /', ctx);
  assert.equal(ctx.session.cwd, '/');
  runCommand('cd /Documents', ctx);
  assert.throws(() => runCommand('cd Bienvenue.txt', ctx), (e) => e.code === 'ENOTDIR');
  assert.throws(() => runCommand('cd /nope', ctx), (e) => e.code === 'ENOENT');
  runCommand('cd', ctx);
  assert.equal(ctx.session.cwd, '/');
});

test('ls -l et ls <chemin> absolu', () => {
  const { ctx } = makeCtx();
  const long = runCommand('ls -l /Documents', ctx).out;
  assert.match(long, /Bienvenue\.txt/);
  assert.match(long, /^d|-/m);
  const root = runCommand('ls /', ctx).out;
  assert.match(root, /Documents\//);
  assert.match(root, /Bureau\//);
});

test('cat, echo avec redirection, touch, mkdir, rm, stat', () => {
  const { ctx } = makeCtx();
  assert.match(runCommand('cat /Documents/Bienvenue.txt', ctx).out, /Bienvenue dans AlizeOS/);
  runCommand('cd /Documents', ctx);
  runCommand('echo hello world > hello.txt', ctx);
  assert.equal(readFile(ctx.vfs, '/Documents/hello.txt'), 'hello world\n');
  assert.equal(runCommand('cat hello.txt', ctx).out, 'hello world\n');
  runCommand('touch vide.txt', ctx);
  assert.equal(readFile(ctx.vfs, '/Documents/vide.txt'), '');
  runCommand('mkdir Nouveau', ctx);
  assert.equal(exists(ctx.vfs, '/Documents/Nouveau'), true);
  runCommand('rm vide.txt', ctx);
  assert.equal(exists(ctx.vfs, '/Documents/vide.txt'), false, 'rm envoie à la corbeille');
  assert.equal(exists(ctx.vfs, '/Corbeille/vide.txt'), true);
  assert.match(runCommand('trash', ctx).out, /vide\.txt/);
  runCommand('restore vide.txt', ctx);
  assert.equal(exists(ctx.vfs, '/Documents/vide.txt'), true, 'restore remet le fichier');
  runCommand('rm -f vide.txt', ctx);
  assert.equal(exists(ctx.vfs, '/Documents/vide.txt'), false, 'rm -f supprime définitivement');
  assert.equal(exists(ctx.vfs, '/Corbeille/vide.txt'), false);
  runCommand('rm Nouveau', ctx);
  assert.equal(exists(ctx.vfs, '/Corbeille/Nouveau'), true);
  assert.match(runCommand('purge', ctx).out, /vidée/);
  const st = runCommand('stat hello.txt', ctx).out;
  assert.match(st, /fichier/);
  assert.match(st, /12 o/);
  assert.throws(() => runCommand('cat', ctx), (e) => e.code === 'USAGE');
  assert.throws(() => runCommand('rm', ctx), (e) => e.code === 'USAGE');
  assert.throws(() => runCommand('cat /Documents', ctx), (e) => e.code === 'EISDIR');
  runCommand('rm hello.txt', ctx);
  assert.equal(listTrash(ctx.vfs).length >= 1, true);
  assert.throws(() => runCommand('restore inconnu', ctx), (e) => e.code === 'ENOENT');
  assert.throws(() => runCommand('rm', ctx), (e) => e.code === 'USAGE');
});

test('commandes d\'app : open, whoami, date, version, about, clear, help', () => {
  const { ctx, opened } = makeCtx();
  runCommand('open calculator', ctx);
  assert.deepEqual(opened, ['calculator']);
  assert.throws(() => runCommand('open inconnue', ctx), (e) => e.code === 'USAGE');
  assert.equal(runCommand('whoami', ctx).out, 'Alice');
  assert.match(runCommand('date', ctx).out, /2026/);
  assert.match(runCommand('version', ctx).out, /v\d+\.\d+\.\d+/);
  assert.match(runCommand('about', ctx).out, /AlizeOS/);
  assert.equal(runCommand('clear', ctx).clear, true);
  const help = runCommand('help', ctx).out;
  for (const c of listCommands()) assert.ok(help.includes(c), c);
  assert.equal(runCommand('', ctx).out, '');
  assert.throws(() => runCommand('xyzzy', ctx), (e) => e instanceof TerminalError && e.code === 'COMMANDE_INCONNUE');
});

test('theme, wallpaper, save, alizefetch modifient l\'état via le ctx', () => {
  const { ctx, saved } = makeCtx();
  assert.match(runCommand('theme', ctx).out, /sombre/);
  runCommand('theme clair', ctx);
  assert.equal(ctx.settings.theme, 'sombre', 'sombre forcé, clair ignoré');
  assert.match(runCommand('theme fluo', ctx).out, /verrouillé en mode sombre/);
  assert.match(runCommand('wallpaper', ctx).out, /alize/);
  runCommand('wallpaper sunset', ctx);
  assert.equal(ctx.settings.wallpaper, 'sunset');
  assert.throws(() => runCommand('wallpaper mars', ctx), (e) => e.code === 'USAGE');
  runCommand('save', ctx);
  assert.equal(saved.length, 1);
  const fetch = runCommand('alizefetch', ctx).out;
  assert.match(fetch, /Alice/);
  assert.match(fetch, /fichier\(s\)/);
});

test('promptLabel reflète utilisateur et cwd', () => {
  const { ctx } = makeCtx();
  assert.equal(promptLabel(ctx), 'alice@alizeos:~$');
  runCommand('cd /Documents', ctx);
  assert.equal(promptLabel(ctx), 'alice@alizeos:~/Documents$');
});

test('les commandes modifiant le VFS sont persistantes dans la session', () => {
  const { ctx } = makeCtx();
  mkdir(ctx.vfs, '/Documents/Projets/archives', { now: T, recursive: true });
  writeFile(ctx.vfs, '/Documents/Projets/archives/a.txt', 'archivé', { now: T });
  runCommand('cd /Documents/Projets/archives', ctx);
  assert.match(runCommand('ls', ctx).out, /a\.txt/);
  assert.equal(runCommand('cat a.txt', ctx).out, 'archivé');
});
