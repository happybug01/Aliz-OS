import { APPS } from '../core/apps.js';
import { allApps } from '../core/publisher.js';
import { visibleApps } from '../core/store.js';

export function mountStartMenu(ctx, container) {
  const panel = document.createElement('div');
  panel.className = 'startmenu';
  panel.setAttribute('role', 'menu');
  panel.hidden = true;

  const search = document.createElement('input');
  search.className = 'startmenu-search';
  search.type = 'search';
  search.placeholder = 'Rechercher une application…';
  search.setAttribute('aria-label', 'Rechercher une application');

  const grid = document.createElement('div');
  grid.className = 'startmenu-grid';

  const footer = document.createElement('div');
  footer.className = 'startmenu-footer';
  footer.innerHTML = `
    <div class="startmenu-user">
      <span class="startmenu-avatar"></span>
      <span class="startmenu-username"></span>
    </div>
    <div class="startmenu-actions">
      <button class="sm-action" data-action="save" title="Télécharger la sauvegarde .alizeos.json">💾<span>Sauvegarder</span></button>
      <button class="sm-action" data-action="lock" title="Verrouiller la session">🔒<span>Verrouiller</span></button>
      <button class="sm-action" data-action="restart" title="Redémarrer Aliz-OS">↻<span>Redémarrer</span></button>
      <button class="sm-action" data-action="shutdown" title="Éteindre">⏻<span>Éteindre</span></button>
    </div>
  `;

  panel.appendChild(search);
  panel.appendChild(grid);
  panel.appendChild(footer);
  container.appendChild(panel);

  function renderGrid(filter = '') {
    grid.innerHTML = '';
    const q = filter.trim().toLowerCase();
    for (const app of visibleApps(ctx.vfs, allApps(ctx.vfs, APPS))) {
      if (q && !`${app.name} ${app.hint}`.toLowerCase().includes(q)) continue;
      const btn = document.createElement('button');
      btn.className = 'startmenu-app';
      btn.setAttribute('role', 'menuitem');
      btn.innerHTML = `<span class="sm-app-icon">${app.icon}</span><span class="sm-app-text"><span class="sm-app-name"></span><span class="sm-app-hint"></span></span>`;
      btn.querySelector('.sm-app-name').textContent = app.name;
      btn.querySelector('.sm-app-hint').textContent = app.hint;
      btn.addEventListener('click', () => {
        close();
        ctx.openApp(app.id);
      });
      grid.appendChild(btn);
    }
    if (grid.children.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'startmenu-empty';
      empty.textContent = 'Aucune application trouvée';
      grid.appendChild(empty);
    }
  }

  function renderUser() {
    panel.querySelector('.startmenu-username').textContent = ctx.settings.userName;
    panel.querySelector('.startmenu-avatar').textContent = (ctx.settings.userName.trim()[0] || 'A').toUpperCase();
  }

  function open() {
    renderUser();
    renderGrid(search.value);
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('open'));
    setTimeout(() => search.focus(), 60);
  }

  function close() {
    panel.classList.remove('open');
    panel.hidden = true;
  }

  search.addEventListener('input', () => renderGrid(search.value));
  search.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && grid.querySelector('.startmenu-app')) {
      grid.querySelector('.startmenu-app').click();
    }
    ev.stopPropagation();
  });

  panel.addEventListener('click', (ev) => ev.stopPropagation());
  panel.addEventListener('mousedown', (ev) => ev.stopPropagation());

  footer.querySelector('[data-action="save"]').addEventListener('click', () => {
    close();
    ctx.exportSaveNow();
  });
  footer.querySelector('[data-action="lock"]').addEventListener('click', () => {
    close();
    ctx.lock();
  });
  footer.querySelector('[data-action="restart"]').addEventListener('click', () => {
    close();
    ctx.restart();
  });
  footer.querySelector('[data-action="shutdown"]').addEventListener('click', () => {
    close();
    ctx.shutdown();
  });

  document.addEventListener('mousedown', (ev) => {
    if (!panel.hidden && !panel.contains(ev.target)) close();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !panel.hidden) close();
  });

  renderGrid();
  return {
    open,
    close,
    toggle() {
      if (panel.hidden) open();
      else close();
    },
    isOpen: () => !panel.hidden,
    refresh() {
      renderUser();
      renderGrid(search.value);
    }
  };
}
