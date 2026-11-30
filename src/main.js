import { createWm } from './core/wm.js';
import { createSettings, setSetting as applySetting, getWallpaper } from './core/settings.js';
import { seedVfs, OS_VERSION } from './core/seed.js';
import { exportSave, importSave, SaveError } from './core/save.js';
import { getApp, isValidAppId } from './core/apps.js';
import { loadAutosave, writeAutosave, clearAutosave } from './ui/storage.js';
import { showBootScreen, showLockScreen, showShutdownScreen } from './ui/boot.js';
import { mountDesktop } from './ui/desktop.js';
import { mountTaskbar } from './ui/taskbar.js';
import { mountStartMenu } from './ui/startmenu.js';
import { mountWindows } from './ui/windows.js';
import { mountToasts } from './ui/toasts.js';
import { exportCurrentSave } from './ui/saveui.js';

const TASKBAR_H = 52;

function loadInitialState() {
  const raw = loadAutosave();
  if (raw) {
    try {
      const restored = importSave(raw);
      return { settings: restored.settings, vfs: restored.fs, fromSave: true };
    } catch (err) {
      console.warn('Sauvegarde auto illisible, démarrage à neuf :', err);
    }
  }
  return { settings: createSettings(), vfs: seedVfs(), fromSave: false };
}

async function start() {
  const app = document.getElementById('app');
  const initial = loadInitialState();

  const bootEl = showBootScreen(app);
  await new Promise((r) => setTimeout(r, 1500));
  bootEl.classList.add('boot-leave');
  await new Promise((r) => setTimeout(r, 450));
  bootEl.remove();

  const ctx = {
    settings: initial.settings,
    vfs: initial.vfs,
    wm: createWm(),
    appOpts: {},
    viewport: () => ({ w: window.innerWidth, h: Math.max(300, window.innerHeight - TASKBAR_H) }),
    notify: () => {},
    openApp: () => {},
    focusOrRestore: () => {},
    toggleStartMenu: () => {},
    exportSaveNow: () => {},
    lock: () => {},
    restart: () => {},
    shutdown: () => {},
    resetSession: () => {},
    setSetting: () => {},
    changed: () => {}
  };

  let saveTimer = null;
  function persistNow() {
    if (!ctx.settings.autosave) return false;
    const json = exportSave({ settings: ctx.settings, fs: ctx.vfs });
    const ok = writeAutosave(json);
    if (ok && taskbar) taskbar.setSavedIndicator(`💾 ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`);
    return ok;
  }

  ctx.changed = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 400);
  };

  ctx.setSetting = (key, value) => {
    applySetting(ctx.settings, key, value);
    applyChrome();
    ctx.changed();
    if (startmenu) startmenu.refresh();
    if (taskbar) taskbar.tick();
  };

  ctx.exportSaveNow = () => {
    persistNow();
    exportCurrentSave(ctx);
  };

  ctx.resetSession = () => {
    clearAutosave();
    sessionStorage.clear();
    location.reload();
  };

  ctx.restart = () => {
    persistNow();
    location.reload();
  };

  ctx.shutdown = () => {
    persistNow();
    const root = document.getElementById('app');
    root.innerHTML = '';
    showShutdownScreen(root, () => location.reload());
  };

  ctx.lock = async () => {
    persistNow();
    await showLockScreen(app, ctx.settings.userName);
  };

  function applyChrome() {
    document.documentElement.dataset.theme = ctx.settings.theme;
    document.documentElement.style.setProperty('--accent', ctx.settings.accent);
    if (desktop) desktop.applyWallpaper();
  }

  await showLockScreen(app, ctx.settings.userName);

  const desktop = mountDesktop(ctx, app);
  const taskbar = mountTaskbar(ctx, app);
  const startmenu = mountStartMenu(ctx, app);
  const toasts = mountToasts(app);
  const windows = mountWindows(ctx, app, { onChange: () => taskbar.updateWindows() });

  ctx.notify = toasts.notify;
  ctx.openApp = (appId, opts = {}) => {
    if (!isValidAppId(appId)) {
      toasts.notify(`Application inconnue : ${appId}`, 'error');
      return null;
    }
    const app = getApp(appId);
    toasts.notify(`${app.icon} ${app.name} ouvert${app.singleton ? '' : ''}`, 'info', 1800);
    return windows.open(appId, opts);
  };
  ctx.focusOrRestore = (id) => windows.focusOrRestore(id);
  ctx.toggleStartMenu = () => startmenu.toggle();

  applyChrome();
  taskbar.updateWindows();
  taskbar.tick();
  if (initial.fromSave) {
    toasts.notify('Session précédente restaurée depuis la sauvegarde automatique 💾', 'save', 5200);
  } else {
    toasts.notify(`Bienvenue dans AlizéOS ${OS_VERSION}, ${ctx.settings.userName} ✦`, 'info', 5200);
  }

  window.addEventListener('resize', () => {
    for (const win of ctx.wm.windows) {
      if (win.state === 'maximized') {
        win.w = ctx.viewport().w;
        win.h = ctx.viewport().h;
      }
    }
    windows.sync();
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && startmenu.isOpen()) startmenu.close();
  });

  if (new URLSearchParams(location.search).has('demo')) {
    ctx.openApp('files');
    setTimeout(() => ctx.openApp('terminal'), 350);
    setTimeout(() => ctx.openApp('notepad', { file: '/Documents/Bienvenue.txt' }), 700);
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      start().catch((err) => {
        console.error(err);
        const app = document.getElementById('app');
        if (app) {
          app.innerHTML = `<div class="boot-error">Erreur de démarrage : ${String(err && err.message || err)}</div>`;
        }
      });
    });
  } else {
    start().catch((err) => console.error(err));
  }
}

export { loadInitialState, SaveError };
