import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedVfs } from '../src/core/seed.js';
import { createSettings, setSetting } from '../src/core/settings.js';
import { exportSave, importSave, buildSaveFileName } from '../src/core/save.js';
import { createSession, runCommand } from '../src/core/terminal.js';
import { createWm, openWindow, focusWindow, minimizeWindow, toggleMaximize, closeWindow } from '../src/core/wm.js';
import { evaluate } from '../src/core/calculator.js';
import { writeFile, readFile, mkdir, list, exists } from '../src/core/vfs.js';
import { countNodes, treeSize } from '../src/core/vfs.js';
import { formatBytes } from '../src/core/settings.js';

const T = Date.UTC(2026, 5, 20, 15, 0, 0);

function machineA() {
  const vfs = seedVfs({ now: T });
  const settings = createSettings({ userName: 'Claire' });
  const session = createSession('/');
  const opened = [];
  const ctx = {
    vfs,
    session,
    settings,
    now: () => T,
    openApp: (id) => opened.push(id),
    exportSave: () => {},
    setSetting: (k, v) => setSetting(settings, k, v),
    stats: () => countNodes(vfs),
    vfsSize: () => treeSize(vfs),
    formatBytes
  };
  return { vfs, settings, session, ctx, opened };
}

test('scénario complet : session sur la machine A, export, restauration sur la machine B', () => {
  const A = machineA();

  runCommand('cd /Documents', A.ctx);
  runCommand('mkdir Projets/2026', A.ctx);
  runCommand('cd Projets/2026', A.ctx);
  runCommand('echo "lancement du projet alizé" > journal.txt', A.ctx);
  runCommand('open calculator', A.ctx);
  runCommand('theme', A.ctx);
  runCommand('wallpaper ocean', A.ctx);
  setSetting(A.settings, 'userName', 'Claire Dupont');
  setSetting(A.settings, 'accent', '#22d3ee');
  writeFile(A.vfs, '/Bureau/à-faire.txt', '- tester la sauvegarde\n- la transférer\n', { now: T });

  assert.equal(evaluate('2+2*10'), 22);

  const wm = createWm();
  const VP = { w: 1440, h: 900 };
  const w1 = openWindow(wm, { appId: 'files', title: 'Explorateur', w: 780, h: 500, singleton: true }, VP).win;
  openWindow(wm, { appId: 'terminal', title: 'Terminal', w: 700, h: 440, singleton: true }, VP);
  focusWindow(wm, w1.id);
  minimizeWindow(wm, w1.id);
  toggleMaximize(wm, w1.id, VP);
  closeWindow(wm, w1.id);
  assert.equal(wm.windows.length, 1);

  const file = exportSave({ settings: A.settings, fs: A.vfs }, { now: T });
  const fileName = buildSaveFileName(new Date(T));
  assert.match(fileName, /^alizeos-sauvegarde-20260620-150000\.alizeos\.json$/);

  const B = importSave(file);

  assert.equal(B.settings.userName, 'Claire Dupont');
  assert.equal(B.settings.theme, 'sombre', 'sombre forcé, même après sauvegarde/restauration');
  assert.equal(B.settings.wallpaper, 'ocean');
  assert.equal(B.settings.accent, '#22d3ee');
  assert.equal(readFile(B.fs, '/Documents/Projets/2026/journal.txt'), 'lancement du projet alizé\n');
  assert.equal(readFile(B.fs, '/Bureau/à-faire.txt'), '- tester la sauvegarde\n- la transférer\n');
  assert.ok(exists(B.fs, '/Documents/Projets/2026'));
  assert.deepEqual(countNodes(B.fs), countNodes(A.vfs));
  assert.deepEqual(list(B.fs, '/Documents'), list(A.vfs, '/Documents'));

  const sessionB = createSession('/');
  const ctxB = { ...A.ctx, vfs: B.fs, session: sessionB, settings: B.settings };
  runCommand('cd /Documents/Projets/2026', ctxB);
  assert.match(runCommand('ls', ctxB).out, /journal\.txt/);
  assert.equal(runCommand('cat journal.txt', ctxB).out, 'lancement du projet alizé\n');
  assert.equal(runCommand('whoami', ctxB).out, 'Claire Dupont');
  assert.deepEqual(A.opened, ['calculator']);
});

test('deux exports du même état ont le même checksum (reproductibilité)', () => {
  const A = machineA();
  const j1 = JSON.parse(exportSave({ settings: A.settings, fs: A.vfs }, { now: T }));
  const j2 = JSON.parse(exportSave({ settings: A.settings, fs: A.vfs }, { now: T }));
  assert.equal(j1.checksum, j2.checksum);
  assert.equal(j1.savedAt, j2.savedAt);
});

test('un export après modification a un checksum différent et restaure la bonne version', () => {
  const A = machineA();
  const before = exportSave({ settings: A.settings, fs: A.vfs }, { now: T });
  mkdir(A.vfs, '/Nouveau', { now: T });
  writeFile(A.vfs, '/Nouveau/x.txt', 'modifié', { now: T });
  const after = exportSave({ settings: A.settings, fs: A.vfs }, { now: T });
  assert.notEqual(JSON.parse(before).checksum, JSON.parse(after).checksum);
  assert.equal(exists(importSave(before).fs, '/Nouveau'), false);
  assert.equal(exists(importSave(after).fs, '/Nouveau'), true);
});
