import { loadJson, saveJson } from '../core/datastore.js';
import { sanitizeTodos, addTodo, toggleTodo, removeTodo, clearDone, counts } from '../core/todo.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-todo fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <input class="fx-input fx-grow" placeholder="Nouvelle tâche…" maxlength="200" aria-label="Nouvelle tâche">
      <button class="fe-btn fx-add">＋ Ajouter</button>
    </div>
    <div class="fx-toolbar fx-filters">
      <button class="fe-btn fx-filter" data-f="all">Toutes</button>
      <button class="fe-btn fx-filter" data-f="active">Actives</button>
      <button class="fe-btn fx-filter" data-f="done">Terminées</button>
      <span class="fx-spacer"></span>
      <span class="fx-muted fx-count"></span>
      <button class="fe-btn fx-clear" title="Supprimer les terminées">🧹</button>
    </div>
    <div class="fx-list fx-todo-list" role="list"></div>
  `;
  body.appendChild(app);

  const input = app.querySelector('.fx-input');
  const listEl = app.querySelector('.fx-todo-list');
  const countEl = app.querySelector('.fx-count');
  let filter = 'all';
  let store = sanitizeTodos(loadJson(winCtx.vfs, 'todo', { items: [] }));

  function persist() {
    saveJson(winCtx.vfs, 'todo', store);
    winCtx.changed();
  }

  function render() {
    const c = counts(store);
    countEl.textContent = `${c.active} active(s) · ${c.done} terminée(s)`;
    winCtx.setTitle(`Tâches (${c.active})`);
    app.querySelectorAll('.fx-filter').forEach((b) => b.classList.toggle('current', b.dataset.f === filter));
    const items = store.items.filter((t) => (filter === 'active' ? !t.done : filter === 'done' ? t.done : true));
    listEl.innerHTML = '';
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'fx-empty';
      empty.textContent = filter === 'done' ? 'Aucune tâche terminée' : filter === 'active' ? 'Aucune tâche active 🎉' : 'Aucune tâche — ajoutez-en une ci-dessus';
      listEl.appendChild(empty);
      return;
    }
    for (const t of items) {
      const row = document.createElement('div');
      row.className = `fx-item fx-todo${t.done ? ' done' : ''}`;
      row.setAttribute('role', 'listitem');
      const cb = document.createElement('button');
      cb.className = 'fx-check';
      cb.textContent = t.done ? '☑' : '☐';
      cb.title = 'Basculer terminée';
      cb.addEventListener('click', () => { store = toggleTodo(store, t.id); persist(); render(); });
      const label = document.createElement('span');
      label.className = 'fx-grow fx-todo-text';
      label.textContent = t.text;
      const del = document.createElement('button');
      del.className = 'fe-btn fx-del';
      del.textContent = '🗑';
      del.title = 'Supprimer';
      del.addEventListener('click', () => { store = removeTodo(store, t.id); persist(); render(); });
      row.append(cb, label, del);
      listEl.appendChild(row);
    }
  }

  function add() {
    try {
      const r = addTodo(store, input.value);
      store = r.store;
      input.value = '';
      persist();
      render();
      input.focus();
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  }

  app.querySelector('.fx-add').addEventListener('click', add);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  app.querySelectorAll('.fx-filter').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.f; render(); }));
  app.querySelector('.fx-clear').addEventListener('click', () => { store = clearDone(store); persist(); render(); });

  render();
}
