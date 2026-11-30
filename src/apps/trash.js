import { listTrash, restoreFromTrash, purgeTrash, TrashError } from '../core/trash.js';
import { VfsError } from '../core/vfs.js';
import { formatBytes } from '../core/settings.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-trash';
  app.innerHTML = `
    <div class="tr-toolbar">
      <span class="tr-title">🗑️ Corbeille</span>
      <span class="tr-spacer"></span>
      <button class="fe-btn tr-restore" disabled>↩️ Restaurer la sélection</button>
      <button class="fe-btn tr-purge-one" disabled>✖ Supprimer définitivement</button>
      <button class="fe-btn danger tr-empty">🗑️ Vider la corbeille</button>
    </div>
    <div class="tr-content"></div>
    <div class="tr-statusbar"><span class="tr-count"></span></div>
  `;
  body.appendChild(app);

  const content = app.querySelector('.tr-content');
  const countEl = app.querySelector('.tr-count');
  const btnRestore = app.querySelector('.tr-restore');
  const btnPurgeOne = app.querySelector('.tr-purge-one');
  const btnEmpty = app.querySelector('.tr-empty');

  let selected = null;

  function refresh() {
    const items = listTrash(winCtx.vfs);
    content.innerHTML = '';
    for (const item of items) {
      const row = document.createElement('button');
      row.className = 'tr-item' + (selected === item.name ? ' selected' : '');
      const where = item.original || '(origine inconnue)';
      row.innerHTML = `<span class="tr-item-icon">${item.type === 'dir' ? '📁' : '📄'}</span>
        <span class="tr-item-main"><span class="tr-item-name"></span><span class="tr-item-origin"></span></span>
        <span class="tr-item-meta">${item.type === 'dir' ? 'dossier' : formatBytes(item.size)}</span>`;
      row.querySelector('.tr-item-name').textContent = item.name;
      row.querySelector('.tr-item-origin').textContent = ` ← ${where}`;
      row.addEventListener('click', () => {
        selected = item.name;
        refresh();
      });
      content.appendChild(row);
    }
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'fe-empty';
      empty.textContent = 'La corbeille est vide 🧹';
      content.appendChild(empty);
    }
    countEl.textContent = `${items.length} élément${items.length > 1 ? 's' : ''} dans la corbeille`;
    btnRestore.disabled = !selected || !items.some((i) => i.name === selected);
    btnPurgeOne.disabled = btnRestore.disabled;
    btnEmpty.disabled = items.length === 0;
  }

  btnRestore.addEventListener('click', () => {
    if (!selected) return;
    try {
      const back = restoreFromTrash(winCtx.vfs, selected);
      winCtx.changed();
      winCtx.notify(`Restauré : ${back}`, 'success');
      selected = null;
      refresh();
    } catch (err) {
      winCtx.notify(err instanceof TrashError || err instanceof VfsError ? err.message : String(err), 'error', 6000);
      refresh();
    }
  });

  btnPurgeOne.addEventListener('click', () => {
    if (!selected) return;
    if (!window.confirm(`Supprimer définitivement « ${selected} » ? Action irréversible.`)) return;
    try {
      purgeTrash(winCtx.vfs, selected);
      winCtx.changed();
      winCtx.notify(`Supprimé définitivement : ${selected}`, 'success');
      selected = null;
      refresh();
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });

  btnEmpty.addEventListener('click', () => {
    const n = listTrash(winCtx.vfs).length;
    if (n === 0) return;
    if (!window.confirm(`Vider la corbeille (${n} élément${n > 1 ? 's' : ''}) ? Action irréversible.`)) return;
    purgeTrash(winCtx.vfs);
    winCtx.changed();
    winCtx.notify('Corbeille vidée 🧹', 'success');
    selected = null;
    refresh();
  });

  refresh();
  return () => {};
}
