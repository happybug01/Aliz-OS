import { formatClock, formatDateLong } from '../core/settings.js';
import { visibleWindows, DESKTOP_COUNT } from '../core/wm.js';
import { APPS } from '../core/apps.js';
import { findPublished } from '../core/publisher.js';

export function mountTaskbar(ctx, container) {
  const bar = document.createElement('div');
  bar.className = 'taskbar';
  bar.innerHTML = `
    <button class="taskbar-start" aria-label="Menu Démarrer" title="Menu Démarrer (Ctrl+Espace)">
      <span class="start-logo">✦</span>
    </button>
    <button class="taskbar-search" aria-label="Recherche universelle" title="Recherche universelle (Ctrl+K)">🔍</button>
    <div class="taskbar-desktops" role="tablist" aria-label="Bureaux virtuels"></div>
    <div class="taskbar-tasks" role="toolbar" aria-label="Fenêtres ouvertes"></div>
    <div class="taskbar-right">
      <span class="taskbar-save" title="Dernière sauvegarde automatique"></span>
      <button class="taskbar-btn taskbar-quicksave" title="Télécharger la sauvegarde .alizeos.json (Ctrl+Alt+S)">💾</button>
      <button class="taskbar-btn taskbar-bell" title="Centre de notifications">🔔<span class="bell-badge" hidden></span></button>
      <button class="taskbar-btn taskbar-dnd" title="Ne pas déranger">🔕</button>
      <div class="taskbar-clock"><span class="clock-time"></span><span class="clock-date"></span></div>
    </div>
    <div class="notif-panel" hidden></div>
    <div class="task-preview" hidden></div>
  `;
  container.appendChild(bar);

  let statusTime = null;
  if (ctx.deviceMode === 'mobile') {
    const status = document.createElement('div');
    status.className = 'm-statusbar';
    status.setAttribute('aria-hidden', 'true');
    status.innerHTML = `<span class="ms-time"></span><span class="ms-right">${ctx.settings.pinEnabled ? '🔒 ' : ''}📶 🔋</span>`;
    container.appendChild(status);
    statusTime = status.querySelector('.ms-time');
  }

  const tasksEl = bar.querySelector('.taskbar-tasks');
  const desktopsEl = bar.querySelector('.taskbar-desktops');
  const startBtn = bar.querySelector('.taskbar-start');
  const searchBtn = bar.querySelector('.taskbar-search');
  const timeEl = bar.querySelector('.clock-time');
  const dateEl = bar.querySelector('.clock-date');
  const saveEl = bar.querySelector('.taskbar-save');
  const quickSave = bar.querySelector('.taskbar-quicksave');
  const bell = bar.querySelector('.taskbar-bell');
  const bellBadge = bar.querySelector('.bell-badge');
  const dndBtn = bar.querySelector('.taskbar-dnd');
  const notifPanel = bar.querySelector('.notif-panel');
  const preview = bar.querySelector('.task-preview');

  startBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    ctx.toggleStartMenu();
  });
  searchBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    ctx.toggleSpotlight();
  });
  quickSave.addEventListener('click', () => ctx.exportSaveNow());

  bell.addEventListener('click', (ev) => {
    ev.stopPropagation();
    notifPanel.hidden = !notifPanel.hidden;
    if (!notifPanel.hidden) renderNotifs();
  });
  dndBtn.addEventListener('click', () => {
    ctx.setSetting('dnd', !ctx.settings.dnd);
  });

  function renderDesktops() {
    desktopsEl.innerHTML = '';
    for (let i = 0; i < DESKTOP_COUNT; i++) {
      const b = document.createElement('button');
      b.className = 'desk-btn' + (i === ctx.wm.desktops.current ? ' active' : '');
      b.textContent = String(i + 1);
      b.title = `Bureau ${i + 1} (Ctrl+${i + 1})`;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => ctx.switchDesktop(i));
      desktopsEl.appendChild(b);
    }
  }

  function updateWindows() {
    tasksEl.innerHTML = '';
    for (const win of visibleWindows(ctx.wm)) {
      const app = APPS.find((a) => a.id === win.appId) || findPublished(ctx.vfs, win.appId) || { icon: '🧩', name: win.appId };
      const btn = document.createElement('button');
      btn.className = 'task-btn';
      if (win.id === ctx.wm.activeId && win.state !== 'minimized') btn.classList.add('active');
      if (win.state === 'minimized') btn.classList.add('minimized');
      btn.innerHTML = `<span class="task-btn-icon">${app.icon}</span><span class="task-btn-title"></span>`;
      btn.querySelector('.task-btn-title').textContent = win.title;
      btn.title = win.title;
      btn.addEventListener('click', () => ctx.focusOrRestore(win.id));
      btn.addEventListener('mouseenter', (ev) => showPreview(ev.currentTarget, win, app));
      btn.addEventListener('mouseleave', hidePreview);
      tasksEl.appendChild(btn);
    }
  }

  function showPreview(anchor, win, app) {
    if (ctx.deviceMode === 'mobile') return;
    preview.innerHTML = `<div class="tp-head"><span>${app.icon}</span><span class="tp-title"></span><button class="tp-close" title="Fermer">✕</button></div><div class="tp-meta">${app.name} · ${win.w}×${win.h}${win.state === 'maximized' ? ' · plein écran' : ''}</div>`;
    preview.querySelector('.tp-title').textContent = win.title;
    preview.querySelector('.tp-close').addEventListener('click', () => {
      hidePreview();
      ctx.closeWindow(win.id);
    });
    preview.hidden = false;
    const r = anchor.getBoundingClientRect();
    preview.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - 110, window.innerWidth - 230))}px`;
    preview.style.bottom = `${bar.offsetHeight + 8}px`;
  }

  function hidePreview() {
    preview.hidden = true;
  }

  function renderNotifs() {
    const items = ctx.notifications.history();
    bellBadge.hidden = items.length === 0;
    bellBadge.textContent = String(Math.min(items.length, 9));
    notifPanel.innerHTML = `<div class="np-head"><strong>Notifications</strong><button class="np-clear">Tout effacer</button></div>`;
    const list = document.createElement('div');
    list.className = 'np-list';
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'np-empty';
      empty.textContent = 'Aucune notification';
      list.appendChild(empty);
    }
    for (const n of items) {
      const row = document.createElement('div');
      row.className = `np-item np-${n.type}`;
      const icon = n.type === 'success' ? '✔' : n.type === 'error' ? '✖' : n.type === 'save' ? '💾' : 'ℹ';
      row.innerHTML = `<span>${icon}</span><span class="np-msg"></span><span class="np-time">${n.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>`;
      row.querySelector('.np-msg').textContent = n.message;
      list.appendChild(row);
    }
    notifPanel.appendChild(list);
    notifPanel.querySelector('.np-clear').addEventListener('click', () => {
      ctx.notifications.clearHistory();
      renderNotifs();
    });
  }

  if (ctx.notifications && ctx.notifications.onChange) {
    ctx.notifications.onChange(() => {
      if (!notifPanel.hidden) renderNotifs();
      else {
        const n = ctx.notifications.history().length;
        bellBadge.hidden = n === 0;
        bellBadge.textContent = String(Math.min(n, 9));
      }
    });
  }

  document.addEventListener('mousedown', (ev) => {
    if (!notifPanel.hidden && !notifPanel.contains(ev.target) && ev.target !== bell && !bell.contains(ev.target)) {
      notifPanel.hidden = true;
    }
  });

  function tick() {
    const now = new Date();
    const t = formatClock(now, ctx.settings.clock24h);
    timeEl.textContent = t.slice(0, 5);
    dateEl.textContent = now.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
    if (statusTime) statusTime.textContent = t;
  }

  function setSavedIndicator(label) {
    saveEl.textContent = label || '';
  }

  function refreshChrome() {
    dndBtn.classList.toggle('active', ctx.settings.dnd);
    dndBtn.textContent = ctx.settings.dnd ? '🔕' : '🔔';
    dndBtn.title = ctx.settings.dnd ? 'Ne pas déranger activé (cliquer pour réactiver)' : 'Ne pas déranger';
    if (ctx.notifications.setDnd) ctx.notifications.setDnd(ctx.settings.dnd);
    renderDesktops();
  }

  tick();
  const timer = setInterval(tick, 1000);
  renderDesktops();

  return {
    updateWindows,
    tick,
    setSavedIndicator,
    refreshChrome,
    renderDesktops,
    destroy: () => clearInterval(timer)
  };
}
