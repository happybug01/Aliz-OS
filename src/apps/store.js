import { APPS } from '../core/apps.js';
import { loadStoreState, saveStoreState, isInstalled, canUninstall, install, uninstall, categories, searchCatalog, byCategory, featured, listAvailable } from '../core/store.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-store fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="st-logo">🛍️</span>
      <strong class="st-title">Store Aliz-OS</strong>
      <input class="fx-input fx-grow st-search" placeholder="Rechercher une application…" aria-label="Rechercher dans le Store">
      <span class="fx-muted st-count"></span>
    </div>
    <div class="fx-toolbar st-cats"></div>
    <div class="st-body">
      <div class="st-featured" hidden>
        <div class="st-section-title">⭐ À la une</div>
        <div class="st-featured-row"></div>
      </div>
      <div class="st-section-title st-section-installed">📦 Installées</div>
      <div class="st-grid st-installed-grid"></div>
      <div class="st-section-title st-section-available">⬇ Disponibles dans le Store</div>
      <div class="st-grid st-available-grid"></div>
    </div>
  `;
  body.appendChild(app);

  const searchEl = app.querySelector('.st-search');
  const countEl = app.querySelector('.st-count');
  const catsEl = app.querySelector('.st-cats');
  const featWrap = app.querySelector('.st-featured');
  const featRow = app.querySelector('.st-featured-row');
  const instGrid = app.querySelector('.st-installed-grid');
  const availGrid = app.querySelector('.st-available-grid');
  const secInstalled = app.querySelector('.st-section-installed');
  const secAvail = app.querySelector('.st-section-available');

  let state = loadStoreState(winCtx.vfs, APPS);
  let cat = 'Tous';

  function persist() {
    saveStoreState(winCtx.vfs, state, APPS);
    winCtx.changed();
    winCtx.refreshApps?.();
  }

  function refreshLists() {
    winCtx.refreshApps?.();
  }

  async function doInstall(id) {
    const def = APPS.find((a) => a.id === id);
    try {
      await import(`../apps/${id}.js`); // précharge le module (cache navigateur + import map)
      state = install(state, id, APPS);
      persist();
      winCtx.notify(`« ${def.name} » installée ✅`, 'success');
      render();
    } catch (err) {
      winCtx.notify(`Installation impossible : ${err.message}`, 'error');
    }
  }

  function doUninstall(id) {
    const def = APPS.find((a) => a.id === id);
    try {
      state = uninstall(state, id, APPS);
    } catch (err) {
      winCtx.notify(err.message, 'error');
      return;
    }
    // ferme les fenêtres ouvertes de cette app
    for (const w of [...(winCtx.wm?.windows || [])]) {
      if (w.appId === id) {
        try { winCtx.closeWindow(w.id); } catch { /* déjà fermée */ }
      }
    }
    persist();
    winCtx.notify(`« ${def.name} » désinstallée`, 'info');
    render();
  }

  function card(def, installed) {
    const el = document.createElement('div');
    el.className = 'st-card';
    el.innerHTML = `
      <div class="st-card-icon">${def.icon}</div>
      <div class="st-card-main fx-grow">
        <div class="st-card-name"></div>
        <div class="st-card-cat fx-muted"></div>
        <div class="st-card-desc fx-muted"></div>
      </div>
      <div class="st-card-actions"></div>
    `;
    el.querySelector('.st-card-name').textContent = def.name;
    el.querySelector('.st-card-cat').textContent = def.category || '';
    el.querySelector('.st-card-desc').textContent = def.desc || def.hint || '';
    const actions = el.querySelector('.st-card-actions');
    if (installed) {
      const open = document.createElement('button');
      open.className = 'fe-btn st-open';
      open.textContent = '▶ Ouvrir';
      open.addEventListener('click', () => winCtx.openApp(def.id));
      actions.appendChild(open);
      if (canUninstall(def.id)) {
        const del = document.createElement('button');
        del.className = 'fe-btn st-uninstall';
        del.textContent = '🗑 Désinstaller';
        del.addEventListener('click', () => doUninstall(def.id));
        actions.appendChild(del);
      } else {
        const badge = document.createElement('span');
        badge.className = 'st-badge-core fx-muted';
        badge.textContent = 'système';
        actions.appendChild(badge);
      }
    } else {
      const btn = document.createElement('button');
      btn.className = 'fe-btn st-install';
      btn.textContent = '⬇ Installer';
      btn.addEventListener('click', () => { btn.disabled = true; btn.textContent = '…'; doInstall(def.id); });
      actions.appendChild(btn);
    }
    return el;
  }

  function render() {
    const q = searchEl.value;
    const filtered = byCategory(searchCatalog(APPS, q), cat);
    const installed = filtered.filter((a) => isInstalled(state, a.id));
    const available = filtered.filter((a) => !isInstalled(state, a.id));
    countEl.textContent = `${installed.length} installée(s) · ${available.length} disponible(s)`;

    catsEl.innerHTML = '';
    for (const c of ['Tous', ...categories(APPS)]) {
      const b = document.createElement('button');
      b.className = 'fe-btn st-cat' + (c === cat ? ' current' : '');
      b.textContent = c;
      b.addEventListener('click', () => { cat = c; render(); });
      catsEl.appendChild(b);
    }

    const feats = featured(APPS).filter((a) => !q || `${a.name} ${a.desc}`.toLowerCase().includes(q.toLowerCase()));
    featWrap.hidden = cat !== 'Tous' || !feats.length;
    featRow.innerHTML = '';
    for (const f of feats) featRow.appendChild(card(f, isInstalled(state, f.id)));

    secInstalled.textContent = `📦 Installées (${installed.length})`;
    instGrid.innerHTML = '';
    for (const a of installed) instGrid.appendChild(card(a, true));
    if (!installed.length) instGrid.innerHTML = '<div class="fx-empty">Aucune app dans cette catégorie</div>';

    secAvail.textContent = `⬇ Disponibles dans le Store (${available.length})`;
    availGrid.innerHTML = '';
    for (const a of available) availGrid.appendChild(card(a, false));
    if (!available.length) availGrid.innerHTML = '<div class="fx-empty">Tout est déjà installé 🎉</div>';
  }

  searchEl.addEventListener('input', render);
  render();
}
