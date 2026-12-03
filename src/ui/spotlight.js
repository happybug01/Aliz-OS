import { APPS } from '../core/apps.js';
import { allApps } from '../core/publisher.js';
import { visibleApps } from '../core/store.js';
import { rank } from '../core/search.js';
import { list, joinPath } from '../core/vfs.js';

export function mountSpotlight(ctx, container) {
  const overlay = document.createElement('div');
  overlay.className = 'spotlight-overlay';
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="spotlight">
      <div class="spotlight-inputrow">🔍<input class="spotlight-input" type="search" placeholder="Rechercher une application, un fichier, une commande…" aria-label="Recherche universelle" /></div>
      <div class="spotlight-results"></div>
      <div class="spotlight-foot">↑↓ naviguer · Entrée ouvrir · Échap fermer</div>
    </div>
  `;
  container.appendChild(overlay);
  const input = overlay.querySelector('.spotlight-input');
  const results = overlay.querySelector('.spotlight-results');
  let items = [];
  let sel = 0;

  function collectFiles(q) {
    const out = [];
    const walk = (dir, prefix) => {
      let entries = [];
      try {
        entries = list(ctx.vfs, dir);
      } catch {
        return;
      }
      for (const e of entries) {
        const p = joinPath(prefix, e.name);
        if (e.type === 'dir') walk(p, p);
        else if (!e.name.startsWith('.')) out.push({ id: `file:${p}`, title: e.name, hint: p, kind: 'file', path: p });
      }
    };
    walk('/Documents', '/Documents');
    walk('/Bureau', '/Bureau');
    walk('/Téléchargements', '/Téléchargements');
    return out;
  }

  function candidates(q) {
    const apps = visibleApps(ctx.vfs, allApps(ctx.vfs, APPS)).map((a) => ({ id: `app:${a.id}`, title: a.name, hint: a.hint, kind: 'app', appId: a.id, icon: a.icon }));
    const files = q.trim().length >= 2 ? collectFiles(q) : [];
    const recent = (ctx.settings.recentFiles || []).slice(0, 5).map((p) => ({ id: `recent:${p}`, title: p.split('/').pop(), hint: `Récent — ${p}`, kind: 'recent', path: p }));
    return [...recent, ...apps, ...files];
  }

  function render() {
    const q = input.value;
    const ranked = rank(q, candidates(q));
    items = ranked.slice(0, 9);
    sel = 0;
    results.innerHTML = '';
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'spotlight-empty';
      empty.textContent = 'Aucun résultat';
      results.appendChild(empty);
      return;
    }
    items.forEach((item, i) => {
      const b = document.createElement('button');
      b.className = 'spotlight-item' + (i === sel ? ' selected' : '');
      const icon = item.kind === 'file' || item.kind === 'recent' ? '📄' : item.icon || '▸';
      b.innerHTML = `<span class="sp-icon">${icon}</span><span class="sp-text"><span class="sp-title"></span><span class="sp-hint"></span></span><span class="sp-kind">${item.kind === 'app' ? 'Application' : item.kind === 'recent' ? 'Récent' : 'Fichier'}</span>`;
      b.querySelector('.sp-title').textContent = item.title;
      b.querySelector('.sp-hint').textContent = item.hint;
      b.addEventListener('click', () => activate(item));
      b.addEventListener('mousemove', () => {
        sel = i;
        results.querySelectorAll('.spotlight-item').forEach((x, j) => x.classList.toggle('selected', j === sel));
      });
      results.appendChild(b);
    });
  }

  function activate(item) {
    close();
    if (item.kind === 'app') ctx.openApp(item.appId);
    else ctx.openFile(item.path);
  }

  function open() {
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add('open'));
    input.value = '';
    render();
    setTimeout(() => input.focus(), 40);
  }

  function close() {
    overlay.classList.remove('open');
    overlay.hidden = true;
  }

  input.addEventListener('input', render);
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      sel = Math.min(sel + 1, items.length - 1);
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      sel = Math.max(sel - 1, 0);
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (items[sel]) activate(items[sel]);
      return;
    } else {
      ev.stopPropagation();
      return;
    }
    results.querySelectorAll('.spotlight-item').forEach((x, j) => x.classList.toggle('selected', j === sel));
  });
  overlay.addEventListener('mousedown', (ev) => {
    if (ev.target === overlay) close();
  });

  return {
    open,
    close,
    toggle() {
      if (overlay.hidden) open();
      else close();
    },
    isOpen: () => !overlay.hidden
  };
}
