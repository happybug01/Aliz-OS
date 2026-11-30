import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWm, openWindow, closeWindow, switchDesktop, moveWindowToDesktop, visibleWindows, snapWindow, detectSnapZone, focusWindow, listWindows } from '../src/core/wm.js';

const VP = { w: 1280, h: 800 };

test('bureaux virtuels : fenêtres assignées au bureau courant, navigation', () => {
  const wm = createWm();
  const a = openWindow(wm, { appId: 'files', w: 500, h: 400 }, VP).win;
  const b = openWindow(wm, { appId: 'notepad', w: 500, h: 400 }, VP).win;
  assert.equal(wm.desktops.current, 0);
  assert.equal(a.desktop, 0);
  assert.deepEqual(visibleWindows(wm).map((w) => w.id).sort(), [a.id, b.id].sort());
  switchDesktop(wm, 1);
  assert.equal(wm.desktops.current, 1);
  assert.deepEqual(visibleWindows(wm), []);
  assert.equal(wm.activeId, null);
  const c = openWindow(wm, { appId: 'terminal', w: 500, h: 400 }, VP).win;
  assert.equal(c.desktop, 1);
  assert.deepEqual(visibleWindows(wm).map((w) => w.id), [c.id]);
  moveWindowToDesktop(wm, a.id, 1);
  assert.equal(a.desktop, 1);
  assert.deepEqual(visibleWindows(wm).map((w) => w.id).sort(), [a.id, c.id].sort());
  switchDesktop(wm, 0);
  assert.deepEqual(visibleWindows(wm).map((w) => w.id), [b.id]);
  assert.equal(switchDesktop(wm, 99), 3, 'index clampé à 3');
  assert.equal(switchDesktop(wm, -5), 0, 'index négatif clampé à 0');
});

test('snap : gauche / droite / plein écran avec focus', () => {
  const wm = createWm();
  const win = openWindow(wm, { appId: 'files', w: 500, h: 400 }, VP).win;
  snapWindow(wm, win.id, 'left', VP);
  assert.deepEqual({ x: win.x, y: win.y, w: win.w, h: win.h }, { x: 0, y: 0, w: 640, h: 800 });
  assert.equal(win.state, 'normal');
  snapWindow(wm, win.id, 'right', VP);
  assert.deepEqual({ x: win.x, w: win.w }, { x: 640, w: 640 });
  snapWindow(wm, win.id, 'max', VP);
  assert.equal(win.state, 'maximized');
  assert.deepEqual({ x: win.x, y: win.y, w: win.w, h: win.h }, { x: 0, y: 0, w: 1280, h: 800 });
  assert.equal(wm.activeId, win.id, 'snap focus la fenêtre');
  assert.throws(() => snapWindow(wm, win.id, 'milieu', VP), (e) => e.code === 'ZONE_INCONNUE');
});

test('detectSnapZone : bords de l\'écran', () => {
  assert.equal(detectSnapZone(5, 400, VP), 'left');
  assert.equal(detectSnapZone(1279, 400, VP), 'right');
  assert.equal(detectSnapZone(640, 3, VP), 'max');
  assert.equal(detectSnapZone(640, 400, VP), null);
});

test('ouverture maximisée (mode mobile)', () => {
  const wm = createWm();
  const win = openWindow(wm, { appId: 'files', w: 500, h: 400, maximized: true }, VP).win;
  assert.equal(win.state, 'maximized');
  assert.deepEqual({ w: win.w, h: win.h }, { w: VP.w, h: VP.h });
  assert.ok(win.prev, 'géométrie précédente conservée');
});

test('listWindows retourne toutes les fenêtres de tous les bureaux', () => {
  const wm = createWm();
  const a = openWindow(wm, { appId: 'a', w: 300, h: 200 }, VP).win;
  switchDesktop(wm, 2);
  openWindow(wm, { appId: 'b', w: 300, h: 200 }, VP);
  assert.equal(listWindows(wm).length, 2);
  closeWindow(wm, a.id);
  assert.equal(wm.windows.length, 1);
});
