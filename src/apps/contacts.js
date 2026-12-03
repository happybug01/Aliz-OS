import { loadJson, saveJson } from '../core/datastore.js';
import { sanitizeContacts, searchContacts, upsertContact, removeContact, initials } from '../core/contacts.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-contacts fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <input class="fx-input fx-grow fx-search" placeholder="Rechercher un contact…" aria-label="Recherche">
      <button class="fe-btn fx-new">＋ Nouveau</button>
    </div>
    <div class="fx-contacts-wrap">
      <div class="fx-list fx-contact-list"></div>
      <div class="fx-form" hidden>
        <h3 class="fx-form-title">Nouveau contact</h3>
        <label>Nom *<input class="fx-input fx-f-name" maxlength="80"></label>
        <label>Téléphone<input class="fx-input fx-f-phone" maxlength="30"></label>
        <label>Email<input class="fx-input fx-f-email" maxlength="120" type="email"></label>
        <label>Note<textarea class="fx-input fx-f-note" rows="3" maxlength="500"></textarea></label>
        <div class="fx-toolbar">
          <button class="fe-btn fx-save">💾 Enregistrer</button>
          <button class="fe-btn fx-cancel">Annuler</button>
          <span class="fx-spacer"></span>
          <button class="fe-btn fx-delete" hidden>🗑 Supprimer</button>
        </div>
      </div>
    </div>
  `;
  body.appendChild(app);

  const searchEl = app.querySelector('.fx-search');
  const listEl = app.querySelector('.fx-contact-list');
  const form = app.querySelector('.fx-form');
  const formTitle = app.querySelector('.fx-form-title');
  let list = sanitizeContacts(loadJson(winCtx.vfs, 'contacts', []));
  let editingId = null;

  function persist() {
    saveJson(winCtx.vfs, 'contacts', list);
    winCtx.changed();
  }

  function render() {
    const q = searchEl.value;
    const shown = searchContacts(list, q);
    listEl.innerHTML = '';
    if (!shown.length) {
      const e = document.createElement('div');
      e.className = 'fx-empty';
      e.textContent = list.length ? 'Aucun contact ne correspond' : 'Aucun contact — cliquez sur « ＋ Nouveau »';
      listEl.appendChild(e);
      return;
    }
    for (const c of shown) {
      const row = document.createElement('button');
      row.className = 'fx-item fx-contact';
      const av = document.createElement('span');
      av.className = 'fx-avatar';
      av.textContent = initials(c.name);
      const mid = document.createElement('span');
      mid.className = 'fx-grow fx-contact-mid';
      mid.innerHTML = `<strong></strong><span class="fx-muted"></span>`;
      mid.querySelector('strong').textContent = c.name;
      mid.querySelector('.fx-muted').textContent = [c.phone, c.email].filter(Boolean).join(' · ') || '—';
      row.append(av, mid);
      row.addEventListener('click', () => openForm(c.id));
      listEl.appendChild(row);
    }
  }

  function openForm(id) {
    editingId = id || null;
    const c = list.find((x) => x.id === id);
    form.hidden = false;
    formTitle.textContent = c ? 'Modifier le contact' : 'Nouveau contact';
    app.querySelector('.fx-f-name').value = c?.name || '';
    app.querySelector('.fx-f-phone').value = c?.phone || '';
    app.querySelector('.fx-f-email').value = c?.email || '';
    app.querySelector('.fx-f-note').value = c?.note || '';
    app.querySelector('.fx-delete').hidden = !c;
    app.querySelector('.fx-f-name').focus();
  }

  function closeForm() {
    form.hidden = true;
    editingId = null;
  }

  app.querySelector('.fx-new').addEventListener('click', () => openForm(null));
  app.querySelector('.fx-cancel').addEventListener('click', closeForm);
  searchEl.addEventListener('input', render);
  app.querySelector('.fx-save').addEventListener('click', () => {
    try {
      list = upsertContact(list, {
        id: editingId || '',
        name: app.querySelector('.fx-f-name').value,
        phone: app.querySelector('.fx-f-phone').value,
        email: app.querySelector('.fx-f-email').value,
        note: app.querySelector('.fx-f-note').value
      });
      persist();
      closeForm();
      render();
      winCtx.notify('Contact enregistré', 'success');
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });
  app.querySelector('.fx-delete').addEventListener('click', () => {
    if (!editingId) return;
    list = removeContact(list, editingId);
    persist();
    closeForm();
    render();
  });

  render();
}
