import { APPS, getApp } from '../core/apps.js';
import { resolvePublishedLoader, findPublished } from '../core/publisher.js';
import * as wm from '../core/wm.js';
import { visibleWindows } from '../core/wm.js';
import * as filesApp from '../apps/files.js';
import * as notepadApp from '../apps/notepad.js';
import * as terminalApp from '../apps/terminal.js';
import * as calculatorApp from '../apps/calculator.js';
import * as settingsApp from '../apps/settings.js';
import * as trashApp from '../apps/trash.js';
import * as minesApp from '../apps/mines.js';
import * as clockApp from '../apps/clock.js';
import * as galleryApp from '../apps/gallery.js';
import * as browserApp from '../apps/browser.js';
import * as moniteurApp from '../apps/moniteur.js';
import * as aboutApp from '../apps/about.js';
import * as todoApp from '../apps/todo.js';
import * as calendarApp from '../apps/calendar.js';
import * as contactsApp from '../apps/contacts.js';
import * as pomodoroApp from '../apps/pomodoro.js';
import * as mdeditorApp from '../apps/mdeditor.js';
import * as sheetApp from '../apps/sheet.js';
import * as unitsApp from '../apps/units.js';
import * as currencyApp from '../apps/currency.js';
import * as devtoolsApp from '../apps/devtools.js';
import * as passgenApp from '../apps/passgen.js';
import * as vaultApp from '../apps/vault.js';
import * as weatherApp from '../apps/weather.js';
import * as newsApp from '../apps/news.js';
import * as worldclockApp from '../apps/worldclock.js';
import * as translatorApp from '../apps/translator.js';
import * as audioApp from '../apps/audio.js';
import * as imagesApp from '../apps/images.js';
import * as g2048App from '../apps/g2048.js';
import * as snakeApp from '../apps/snake.js';
import * as hangmanApp from '../apps/hangman.js';
import * as storeApp from '../apps/store.js';
import * as devstudioApp from '../apps/devstudio.js';
// v1.22.0
import * as paintApp from '../apps/paint.js';
import * as photoboothApp from '../apps/photobooth.js';
import * as screenshotApp from '../apps/screenshot.js';
import * as barcodeApp from '../apps/barcode.js';
import * as activiteApp from '../apps/activite.js';
import * as succesApp from '../apps/succes.js';
import * as aideApp from '../apps/aide.js';
import { reportGame } from '../core/gamekit.js'; // v1.22.0 : succès des jeux
// v1.23.0
import * as videostudioApp from '../apps/videostudio.js';
import * as aldbApp from '../apps/aldb.js';
import * as automatorApp from '../apps/automator.js';
import * as compatApp from '../apps/compat.js';

const LOADERS = {
  files: filesApp.mount,
  notepad: notepadApp.mount,
  terminal: terminalApp.mount,
  calculator: calculatorApp.mount,
  settings: settingsApp.mount,
  trash: trashApp.mount,
  mines: minesApp.mount,
  clock: clockApp.mount,
  gallery: galleryApp.mount,
  browser: browserApp.mount,
  moniteur: moniteurApp.mount,
  about: aboutApp.mount,
  todo: todoApp.mount,
  calendar: calendarApp.mount,
  contacts: contactsApp.mount,
  pomodoro: pomodoroApp.mount,
  mdeditor: mdeditorApp.mount,
  sheet: sheetApp.mount,
  units: unitsApp.mount,
  currency: currencyApp.mount,
  devtools: devtoolsApp.mount,
  passgen: passgenApp.mount,
  vault: vaultApp.mount,
  weather: weatherApp.mount,
  news: newsApp.mount,
  worldclock: worldclockApp.mount,
  translator: translatorApp.mount,
  audio: audioApp.mount,
  images: imagesApp.mount,
  g2048: g2048App.mount,
  snake: snakeApp.mount,
  hangman: hangmanApp.mount,
  store: storeApp.mount,
  devstudio: devstudioApp.mount,
  // v1.22.0
  paint: paintApp.mount,
  photobooth: photoboothApp.mount,
  screenshot: screenshotApp.mount,
  barcode: barcodeApp.mount,
  activite: activiteApp.mount,
  succes: succesApp.mount,
  aide: aideApp.mount,
  // v1.23.0
  videostudio: videostudioApp.mount,
  aldb: aldbApp.mount,
  automator: automatorApp.mount,
  // v1.24.0
  compat: compatApp.mount
};

// Charge à la demande les apps du Store (non préinstallées) et les apps
// publiées par l'utilisateur (code JS compilé via Blob URL + import dynamique).
function lookupApp(vfs, appId) {
  return APPS.find((a) => a.id === appId) || findPublished(vfs, appId) || null;
}

async function resolveLoader(appId, vfs) {
  if (LOADERS[appId]) return LOADERS[appId];
  if (APPS.some((a) => a.id === appId)) {
    const mod = await import(`../apps/${appId}.js`);
    LOADERS[appId] = mod.mount;
    return mod.mount;
  }
  return resolvePublishedLoader(vfs, appId);
}

export function mountWindows(ctx, container, hooks = {}) {
  const layer = document.createElement('div');
  layer.className = 'window-layer';
  container.appendChild(layer);
  const mounts = new Map();
  const els = new Map();

  function emit() {
    if (hooks.onChange) hooks.onChange();
  }

  function sync() {
    const current = ctx.wm.desktops.current;
    for (const win of ctx.wm.windows) {
      let el = els.get(win.id);
      if (!el) {
        el = buildWindow(win);
        if (!el) continue;
        els.set(win.id, el);
        layer.appendChild(el);
        requestAnimationFrame(() => el.classList.add('win-enter'));
      }
      const mTop = ctx.deviceMode === 'mobile' ? 30 : 0;
      el.style.left = `${win.x}px`;
      el.style.top = `${win.y + mTop}px`;
      el.style.width = `${win.w}px`;
      el.style.height = `${win.h}px`;
      el.style.zIndex = String(100 + win.z);
      el.classList.toggle('active', win.id === ctx.wm.activeId);
      el.classList.toggle('maximized', win.state === 'maximized');
      el.classList.toggle('minimized', win.state === 'minimized');
      el.classList.toggle('other-desktop', win.desktop !== current);
      el.querySelector('.win-title').textContent = win.title;
      el.querySelector('.win-max').textContent = win.state === 'maximized' ? '❐' : '▢';
    }
    for (const [id, el] of els) {
      if (!ctx.wm.windows.some((w) => w.id === id)) {
        const mount = mounts.get(id);
        if (mount && typeof mount.cleanup === 'function') mount.cleanup();
        mounts.delete(id);
        el.classList.add('win-leave');
        setTimeout(() => el.remove(), 160);
        els.delete(id);
      }
    }
    emit();
  }

  function buildWindow(win) {
    const app = lookupApp(ctx.vfs, win.appId) || { id: win.appId, name: win.appId, icon: '🧩', w: 640, h: 480 };
    const el = document.createElement('section');
    el.className = 'window';
    el.dataset.winId = String(win.id);
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', win.title);
    el.innerHTML = `
      <header class="win-titlebar">
        <span class="win-icon" aria-hidden="true">${app.icon}</span>
        <span class="win-title"></span>
        <div class="win-controls">
          <button class="win-btn win-min" title="Réduire" aria-label="Réduire">–</button>
          <button class="win-btn win-max" title="Agrandir / Restaurer" aria-label="Agrandir">▢</button>
          <button class="win-btn win-close" title="Fermer" aria-label="Fermer">✕</button>
        </div>
      </header>
      <div class="win-body"></div>
      <div class="win-resize win-resize-e" aria-hidden="true"></div>
      <div class="win-resize win-resize-s" aria-hidden="true"></div>
      <div class="win-resize win-resize-se" aria-hidden="true"></div>
    `;
    const titlebar = el.querySelector('.win-titlebar');
    const body = el.querySelector('.win-body');

    el.addEventListener('pointerdown', () => {
      if (win.state !== 'minimized') wm.focusWindow(ctx.wm, win.id);
      sync();
    });
    titlebar.addEventListener('dblclick', (ev) => {
      if (ev.target.closest('.win-btn')) return;
      wm.toggleMaximize(ctx.wm, win.id, ctx.viewport());
      sync();
    });
    el.querySelector('.win-min').addEventListener('click', (ev) => {
      ev.stopPropagation();
      wm.minimizeWindow(ctx.wm, win.id);
      sync();
    });
    el.querySelector('.win-max').addEventListener('click', (ev) => {
      ev.stopPropagation();
      wm.toggleMaximize(ctx.wm, win.id, ctx.viewport());
      sync();
    });
    el.querySelector('.win-close').addEventListener('click', (ev) => {
      ev.stopPropagation();
      api.close(win.id);
    });

    enableDrag(el, titlebar, win);
    for (const handle of el.querySelectorAll('.win-resize')) {
      enableResize(el, handle, win);
    }

    const winCtx = {
      ...ctx,
      win,
      setTitle: (t) => {
        wm.setTitle(ctx.wm, win.id, t);
        sync();
      },
      close: () => api.close(win.id)
    };
    els.set(win.id, el);
    resolveLoader(win.appId, ctx.vfs)
      .then((loader) => {
        try {
          const cleanup = loader(body, winCtx, ctx.appOpts?.[win.appId] || {}) || null;
          mounts.set(win.id, { cleanup, appId: win.appId });
          // v1.22.0 : une app de la catégorie Jeux lancée = une partie jouée (succès)
          const def = lookupApp(ctx.vfs, win.appId);
          if (def && def.category === 'Jeux') {
            try { reportGame(ctx, win.appId); } catch { /* noop */ }
          }
        } catch (err) {
          els.delete(win.id);
          try { wm.closeWindow(ctx.wm, win.id); } catch { /* fenêtre déjà fermée */ }
          console.error(`[Aliz-OS] échec du montage de ${win.appId}:`, err);
          if (ctx.notify) ctx.notify(`« ${app.name} » n'a pas pu démarrer : ${err.message}`, 'error');
        }
      })
      .catch((err) => {
        els.delete(win.id);
        try { wm.closeWindow(ctx.wm, win.id); } catch { /* fenêtre déjà fermée */ }
        console.error(`[Aliz-OS] module introuvable pour ${win.appId}:`, err);
        if (ctx.notify) ctx.notify(`Module de « ${app.name} » introuvable — réinstallez-la depuis le Store`, 'error');
      });
    return el;
  }

  function enableDrag(el, handle, win) {
    handle.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('.win-btn') || win.state === 'maximized') return;
      ev.preventDefault();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const origX = win.x;
      const origY = win.y;
      handle.setPointerCapture(ev.pointerId);
      let lastX = ev.clientX;
      let lastY = ev.clientY;
      const move = (e) => {
        lastX = e.clientX;
        lastY = e.clientY;
        wm.moveWindow(ctx.wm, win.id, origX + e.clientX - startX, origY + e.clientY - startY, ctx.viewport());
        sync();
      };
      const up = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
        const zone = wm.detectSnapZone(lastX, lastY, ctx.viewport());
        if (zone && ctx.deviceMode !== 'mobile') {
          wm.snapWindow(ctx.wm, win.id, zone, ctx.viewport());
          sync();
        }
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
  }

  function enableResize(el, handle, win) {
    handle.addEventListener('pointerdown', (ev) => {
      if (win.state === 'maximized') return;
      ev.preventDefault();
      ev.stopPropagation();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const origW = win.w;
      const origH = win.h;
      const mode = handle.classList.contains('win-resize-se') ? 'se' : handle.classList.contains('win-resize-e') ? 'e' : 's';
      handle.setPointerCapture(ev.pointerId);
      const move = (e) => {
        const dw = e.clientX - startX;
        const dh = e.clientY - startY;
        wm.resizeWindow(
          ctx.wm,
          win.id,
          mode !== 's' ? origW + dw : win.w,
          mode !== 'e' ? origH + dh : win.h,
          ctx.viewport()
        );
        sync();
      };
      const up = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
  }

  const api = {
    open(appId, opts = {}) {
      ctx.appOpts = ctx.appOpts || {};
      ctx.appOpts[appId] = opts;
      const app = lookupApp(ctx.vfs, appId) || getApp(appId);
      const mobile = ctx.deviceMode === 'mobile';
      const { win, reused } = wm.openWindow(
        ctx.wm,
        { appId, title: opts.title || app.name, w: opts.w || app.w, h: opts.h || app.h, singleton: app.singleton, maximized: mobile && !opts.noMaximize },
        ctx.viewport()
      );
      sync();
      return win;
    },
    close(id) {
      try { wm.closeWindow(ctx.wm, id); } catch { /* fenêtre déjà fermée */ }
      sync();
    },
    focusOrRestore(id) {
      const win = ctx.wm.windows.find((w) => w.id === id);
      if (!win) return;
      if (win.id === ctx.wm.activeId && win.state !== 'minimized') {
        wm.minimizeWindow(ctx.wm, id);
      } else {
        wm.focusWindow(ctx.wm, id);
      }
      sync();
    },
    sync,
    visibleCount: () => visibleWindows(ctx.wm).length,
    closeAll() {
      for (const win of [...ctx.wm.windows]) wm.closeWindow(ctx.wm, win.id);
      sync();
    }
  };
  return api;
}
