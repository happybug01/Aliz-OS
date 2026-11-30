import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WmError, createWm, openWindow, focusWindow, getActive, listWindows, minimizeWindow,
  toggleMaximize, closeWindow, moveWindow, resizeWindow, setTitle, MIN_W, MIN_H
} from '../src/core/wm.js';

const VP = { w: 1280, h: 800 };

test('openWindow crée une fenêtre centrée, focalisée, au sommet de la pile z', () => {
  const wm = createWm();
  const { win, reused } = openWindow(wm, { appId: 'files', title: 'Explorateur', w: 780, h: 500 }, VP);
  assert.equal(reused, false);
  assert.equal(win.state, 'normal');
  assert.equal(win.z, 1);
  assert.equal(wm.activeId, win.id);
  assert.equal(getActive(wm).id, win.id);
  assert.ok(win.x >= 0 && win.y >= 0 && win.x + win.w <= VP.w && win.y + win.h <= VP.h);
});

test('openWindow singleton réutilise la fenêtre existante et la restaure si minimisée', () => {
  const wm = createWm();
  const a = openWindow(wm, { appId: 'files', title: 'Explorateur', singleton: true, w: 700, h: 400 }, VP);
  const b = openWindow(wm, { appId: 'notepad', title: 'Bloc-notes', w: 500, h: 300 }, VP);
  const c = openWindow(wm, { appId: 'files', title: 'Explorateur', singleton: true, w: 700, h: 400 }, VP);
  assert.equal(c.reused, true);
  assert.equal(c.win.id, a.win.id);
  assert.equal(wm.windows.length, 2);
  minimizeWindow(wm, a.win.id);
  const d = openWindow(wm, { appId: 'files', title: 'Explorateur', singleton: true, w: 700, h: 400 }, VP);
  assert.equal(d.win.state, 'normal');
  assert.equal(wm.activeId, a.win.id);
  assert.ok(b.win.id !== a.win.id);
});

test('focusWindow remonte la fenêtre et met à jour la fenêtre active', () => {
  const wm = createWm();
  const a = openWindow(wm, { appId: 'a', w: 400, h: 300 }, VP).win;
  const b = openWindow(wm, { appId: 'b', w: 400, h: 300 }, VP).win;
  assert.equal(getActive(wm).id, b.id);
  focusWindow(wm, a.id);
  assert.equal(getActive(wm).id, a.id);
  assert.ok(a.z > b.z);
  const order = listWindows(wm).map((w) => w.id);
  assert.deepEqual(order, [b.id, a.id]);
});

test('minimizeWindow masque et réattribue la fenêtre active à la plus haute visible', () => {
  const wm = createWm();
  const a = openWindow(wm, { appId: 'a', w: 400, h: 300 }, VP).win;
  const b = openWindow(wm, { appId: 'b', w: 400, h: 300 }, VP).win;
  minimizeWindow(wm, b.id);
  assert.equal(b.state, 'minimized');
  assert.equal(wm.activeId, a.id);
  minimizeWindow(wm, a.id);
  assert.equal(wm.activeId, null);
  focusWindow(wm, b.id);
  assert.equal(b.state, 'normal', 'focus restaure une fenêtre minimisée');
});

test('toggleMaximize plein écran puis restaure la géométrie exacte', () => {
  const wm = createWm();
  const win = openWindow(wm, { appId: 'a', w: 500, h: 350 }, VP).win;
  moveWindow(wm, win.id, 100, 90, VP);
  resizeWindow(wm, win.id, 600, 400, VP);
  const before = { x: win.x, y: win.y, w: win.w, h: win.h };
  toggleMaximize(wm, win.id, VP);
  assert.equal(win.state, 'maximized');
  assert.deepEqual({ x: win.x, y: win.y, w: win.w, h: win.h }, { x: 0, y: 0, w: VP.w, h: VP.h });
  toggleMaximize(wm, win.id, VP);
  assert.equal(win.state, 'normal');
  assert.deepEqual({ x: win.x, y: win.y, w: win.w, h: win.h }, before);
});

test('closeWindow supprime et réattribue le focus', () => {
  const wm = createWm();
  const a = openWindow(wm, { appId: 'a', w: 400, h: 300 }, VP).win;
  const b = openWindow(wm, { appId: 'b', w: 400, h: 300 }, VP).win;
  closeWindow(wm, b.id);
  assert.equal(wm.windows.length, 1);
  assert.equal(wm.activeId, a.id);
  closeWindow(wm, a.id);
  assert.equal(wm.activeId, null);
  assert.throws(() => closeWindow(wm, 999), (e) => e instanceof WmError && e.code === 'ENOENT');
  assert.throws(() => focusWindow(wm, 999), (e) => e.code === 'ENOENT');
});

test('moveWindow contraint la fenêtre dans le viewport (titre visible)', () => {
  const wm = createWm();
  const win = openWindow(wm, { appId: 'a', w: 500, h: 350 }, VP).win;
  moveWindow(wm, win.id, -10000, -50, VP);
  assert.equal(win.x, -(500 - 60));
  assert.equal(win.y, 0);
  moveWindow(wm, win.id, 99999, 99999, VP);
  assert.equal(win.x, VP.w - 60);
  assert.equal(win.y, VP.h - 32);
});

test('moveWindow ne bouge pas une fenêtre maximisée', () => {
  const wm = createWm();
  const win = openWindow(wm, { appId: 'a', w: 500, h: 350 }, VP).win;
  toggleMaximize(wm, win.id, VP);
  moveWindow(wm, win.id, 300, 300, VP);
  assert.equal(win.x, 0);
  assert.equal(win.y, 0);
});

test('resizeWindow respecte les tailles minimales et le viewport', () => {
  const wm = createWm();
  const win = openWindow(wm, { appId: 'a', w: 500, h: 350 }, VP).win;
  moveWindow(wm, win.id, 1200, 700, VP);
  resizeWindow(wm, win.id, 10, 10, VP);
  assert.equal(win.w, MIN_W);
  assert.equal(win.h, MIN_H);
  resizeWindow(wm, win.id, 99999, 99999, VP);
  assert.equal(win.w, MIN_W, 'taille min prioritaire même au bord droit');
  assert.equal(win.h, MIN_H);
  moveWindow(wm, win.id, 100, 90, VP);
  resizeWindow(wm, win.id, 99999, 99999, VP);
  assert.equal(win.w, VP.w - 100);
  assert.equal(win.h, VP.h - 90);
  resizeWindow(wm, win.id, 300, 200, VP);
  assert.equal(win.w, 300);
  assert.equal(win.h, 200);
});

test('setTitle change le titre', () => {
  const wm = createWm();
  const win = openWindow(wm, { appId: 'a', title: 'Old', w: 400, h: 300 }, VP).win;
  setTitle(wm, win.id, 'Nouveau.txt — Bloc-notes');
  assert.equal(win.title, 'Nouveau.txt — Bloc-notes');
});

test('les ids sont croissants et uniques', () => {
  const wm = createWm();
  const ids = [1, 2, 3].map(() => openWindow(wm, { appId: `a${wm.nextId}`, w: 300, h: 200 }, VP).win.id);
  assert.deepEqual(ids, [1, 2, 3]);
});
