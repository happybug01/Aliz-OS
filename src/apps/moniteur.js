import { visibleWindows } from '../core/wm.js';
import { APPS } from '../core/apps.js';
import { findPublished } from '../core/publisher.js';
import { treeSize, countNodes } from '../core/vfs.js';
import { formatBytes, formatUptime, resolveTheme } from '../core/settings.js';
import { listTrash } from '../core/trash.js';
import { OS_VERSION } from '../core/seed.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-moniteur';
  app.innerHTML = `
    <div class="mo-head"><h2>📊 Moniteur d'activité</h2><button class="fe-btn mo-refresh">↻ Actualiser</button></div>
    <div class="mo-grid">
      <div class="mo-card"><span class="mo-label">Système</span><span class="mo-value">Aliz-OS ${OS_VERSION}</span></div>
      <div class="mo-card"><span class="mo-label">Mode d'affichage</span><span class="mo-value" data-mo="device"></span></div>
      <div class="mo-card"><span class="mo-label">Thème</span><span class="mo-value" data-mo="theme"></span></div>
      <div class="mo-card"><span class="mo-label">Zoom interface</span><span class="mo-value" data-mo="scale"></span></div>
      <div class="mo-card"><span class="mo-label">Temps de fonctionnement</span><span class="mo-value" data-mo="uptime"></span></div>
      <div class="mo-card"><span class="mo-label">Fenêtres ouvertes</span><span class="mo-value" data-mo="wins"></span></div>
      <div class="mo-card"><span class="mo-label">Bureau virtuel</span><span class="mo-value" data-mo="desk"></span></div>
      <div class="mo-card"><span class="mo-label">Disque virtuel</span><span class="mo-value" data-mo="disk"></span></div>
      <div class="mo-card"><span class="mo-label">Corbeille</span><span class="mo-value" data-mo="trash"></span></div>
      <div class="mo-card"><span class="mo-label">Favoris navigateur</span><span class="mo-value" data-mo="bm"></span></div>
      <div class="mo-card"><span class="mo-label">Fichiers récents</span><span class="mo-value" data-mo="recent"></span></div>
      <div class="mo-card"><span class="mo-label">Sauvegarde auto</span><span class="mo-value" data-mo="auto"></span></div>
    </div>
    <div class="mo-wins"><h3>Processus (fenêtres)</h3><div class="mo-winlist"></div></div>
  `;
  body.appendChild(app);

  const q = (sel) => app.querySelector(sel);

  function refresh() {
    const s = winCtx.settings;
    q('[data-mo=device]').textContent = winCtx.deviceMode === 'mobile' ? 'Mobile (tactile)' : 'PC (clavier/souris)';
    q('[data-mo=theme]').textContent = `${s.theme}${s.theme === 'auto' ? ` → ${resolveTheme(s)}` : ''}`;
    q('[data-mo=scale]').textContent = `${Math.round(s.uiScale * 100)} %`;
    q('[data-mo=uptime]').textContent = formatUptime(Date.now() - (winCtx.bootAt || Date.now()));
    const wins = visibleWindows(winCtx.wm);
    q('[data-mo=wins]').textContent = `${wins.length} (${winCtx.wm.windows.length} au total)`;
    q('[data-mo=desk]').textContent = `Bureau ${winCtx.wm.desktops.current + 1} / ${winCtx.wm.desktops.count}`;
    const counts = countNodes(winCtx.vfs);
    q('[data-mo=disk]').textContent = `${formatBytes(treeSize(winCtx.vfs))} — ${counts.files} fichiers, ${counts.dirs} dossiers`;
    q('[data-mo=trash]').textContent = `${listTrash(winCtx.vfs).length} élément(s)`;
    q('[data-mo=bm]').textContent = String((s.bookmarks || []).length);
    q('[data-mo=recent]').textContent = String((s.recentFiles || []).length);
    q('[data-mo=auto]').textContent = s.autosave ? 'activée' : 'désactivée';
    const listEl = q('.mo-winlist');
    listEl.innerHTML = '';
    for (const win of winCtx.wm.windows) {
      const appDef = APPS.find((a) => a.id === win.appId) || findPublished(winCtx.vfs, win.appId) || { icon: '🧩', name: win.appId };
      const row = document.createElement('div');
      row.className = 'mo-win' + (win.id === winCtx.wm.activeId ? ' active' : '');
      row.innerHTML = `<span>${appDef.icon}</span><span class="mo-win-title"></span><span class="mo-win-state">${win.state === 'minimized' ? 'réduite' : win.state === 'maximized' ? 'plein écran' : `${win.w}×${win.h}`}${win.desktop !== winCtx.wm.desktops.current ? ` · bureau ${win.desktop + 1}` : ''}</span>`;
      row.querySelector('.mo-win-title').textContent = win.title;
      row.addEventListener('click', () => winCtx.focusOrRestore(win.id));
      listEl.appendChild(row);
    }
    if (winCtx.wm.windows.length === 0) {
      listEl.innerHTML = '<div class="np-empty">Aucune fenêtre ouverte</div>';
    }
  }

  app.querySelector('.mo-refresh').addEventListener('click', refresh);
  const timer = setInterval(refresh, 2000);
  refresh();
  return () => clearInterval(timer);
}
