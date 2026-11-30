export class WmError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'WmError';
    this.code = code;
  }
}

export const MIN_W = 260;
export const MIN_H = 180;

export const DESKTOP_COUNT = 4;

export function createWm() {
  return { windows: [], nextId: 1, zTop: 0, activeId: null, desktops: { count: DESKTOP_COUNT, current: 0 } };
}

function get(wm, id) {
  const win = wm.windows.find((w) => w.id === id);
  if (!win) throw new WmError('ENOENT', `Fenêtre inconnue : ${id}`);
  return win;
}

export function openWindow(wm, spec, viewport) {
  if (spec.singleton) {
    const existing = wm.windows.find((w) => w.appId === spec.appId);
    if (existing) {
      if (existing.state === 'minimized') existing.state = 'normal';
      focusWindow(wm, existing.id);
      return { win: existing, reused: true };
    }
  }
  const vw = viewport ? viewport.w : 1024;
  const vh = viewport ? viewport.h : 640;
  const w = Math.min(spec.w || 640, vw);
  const h = Math.min(spec.h || 420, vh);
  const win = {
    id: wm.nextId++,
    appId: spec.appId,
    title: spec.title || spec.appId,
    x: Math.round((vw - w) / 2 + ((wm.windows.length % 6) - 2.5) * 28),
    y: Math.round(Math.max(0, (vh - h) / 2 + ((wm.windows.length % 6) - 2.5) * 24)),
    w,
    h,
    prev: null,
    state: 'normal',
    z: 0,
    desktop: wm.desktops.current
  };
  if (spec.maximized) {
    win.prev = { x: win.x, y: win.y, w: win.w, h: win.h };
    win.state = 'maximized';
    win.x = 0;
    win.y = 0;
    win.w = vw;
    win.h = vh;
  }
  wm.windows.push(win);
  focusWindow(wm, win.id);
  return { win, reused: false };
}

export function focusWindow(wm, id) {
  const win = get(wm, id);
  win.z = ++wm.zTop;
  wm.activeId = id;
  if (win.state === 'minimized') win.state = 'normal';
  return win;
}

export function getActive(wm) {
  return wm.windows.find((w) => w.id === wm.activeId) || null;
}

export function listWindows(wm) {
  return [...wm.windows].sort((a, b) => a.z - b.z);
}

export function minimizeWindow(wm, id) {
  const win = get(wm, id);
  win.state = 'minimized';
  if (wm.activeId === id) {
    const visible = wm.windows.filter((w) => w.state !== 'minimized');
    const next = visible.sort((a, b) => b.z - a.z)[0] || null;
    wm.activeId = next ? next.id : null;
  }
  return win;
}

export function toggleMaximize(wm, id, viewport) {
  const win = get(wm, id);
  if (win.state === 'maximized') {
    win.state = 'normal';
    if (win.prev) Object.assign(win, win.prev);
    win.prev = null;
  } else {
    win.prev = { x: win.x, y: win.y, w: win.w, h: win.h };
    win.state = 'maximized';
    win.x = 0;
    win.y = 0;
    win.w = viewport.w;
    win.h = viewport.h;
  }
  return win;
}

export function closeWindow(wm, id) {
  const idx = wm.windows.findIndex((w) => w.id === id);
  if (idx === -1) throw new WmError('ENOENT', `Fenêtre inconnue : ${id}`);
  const [win] = wm.windows.splice(idx, 1);
  if (wm.activeId === id) {
    const visible = wm.windows.filter((w) => w.state !== 'minimized');
    const next = visible.sort((a, b) => b.z - a.z)[0] || null;
    wm.activeId = next ? next.id : null;
  }
  return win;
}

export function moveWindow(wm, id, x, y, viewport) {
  const win = get(wm, id);
  if (win.state === 'maximized') return win;
  const vw = viewport ? viewport.w : 1024;
  const vh = viewport ? viewport.h : 640;
  const minVisible = 60;
  win.x = Math.min(Math.max(x, -(win.w - minVisible)), vw - minVisible);
  win.y = Math.min(Math.max(y, 0), vh - 32);
  return win;
}

export function resizeWindow(wm, id, w, h, viewport) {
  const win = get(wm, id);
  if (win.state === 'maximized') return win;
  const vw = viewport ? viewport.w : 1024;
  const vh = viewport ? viewport.h : 640;
  win.w = Math.max(MIN_W, Math.min(w, vw - win.x));
  win.h = Math.max(MIN_H, Math.min(h, vh - win.y));
  return win;
}

export function setTitle(wm, id, title) {
  const win = get(wm, id);
  win.title = String(title);
  return win;
}

export function switchDesktop(wm, index) {
  const i = Math.max(0, Math.min(wm.desktops.count - 1, index));
  wm.desktops.current = i;
  const visible = visibleWindows(wm).filter((w) => w.state !== 'minimized');
  const next = visible.sort((a, b) => b.z - a.z)[0] || null;
  wm.activeId = next ? next.id : null;
  return i;
}

export function moveWindowToDesktop(wm, id, desktopIndex) {
  const win = get(wm, id);
  win.desktop = Math.max(0, Math.min(wm.desktops.count - 1, desktopIndex));
  if (win.desktop !== wm.desktops.current && wm.activeId === id) {
    const visible = visibleWindows(wm).filter((w) => w.state !== 'minimized');
    const next = visible.sort((a, b) => b.z - a.z)[0] || null;
    wm.activeId = next ? next.id : null;
  }
  return win;
}

export function visibleWindows(wm) {
  return wm.windows.filter((w) => w.desktop === wm.desktops.current);
}

export const SNAP_ZONES = ['left', 'right', 'top', 'max'];

export function snapWindow(wm, id, zone, viewport) {
  const win = get(wm, id);
  const vw = viewport ? viewport.w : 1024;
  const vh = viewport ? viewport.h : 640;
  win.state = 'normal';
  win.prev = null;
  if (zone === 'left') {
    Object.assign(win, { x: 0, y: 0, w: Math.floor(vw / 2), h: vh });
  } else if (zone === 'right') {
    Object.assign(win, { x: Math.floor(vw / 2), y: 0, w: Math.ceil(vw / 2), h: vh });
  } else if (zone === 'top' || zone === 'max') {
    Object.assign(win, { x: 0, y: 0, w: vw, h: vh });
    win.state = 'maximized';
  } else {
    throw new WmError('ZONE_INCONNUE', `Zone de snap inconnue : ${zone}`);
  }
  focusWindow(wm, id);
  return win;
}

export function detectSnapZone(x, y, viewport) {
  const vw = viewport ? viewport.w : 1024;
  const edge = 10;
  if (y <= edge) return 'max';
  if (x <= edge) return 'left';
  if (x >= vw - edge) return 'right';
  return null;
}
