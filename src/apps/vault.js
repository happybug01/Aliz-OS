import { loadJson, saveJson } from '../core/datastore.js';
import { isVaultEnvelope, encryptJson, decryptJson, sanitizeEntries, nextEntryId } from '../core/vault.js';
import { generatePassword } from '../core/passwords.js';
import { copyText } from '../core/clipboard.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-vault fx-app';
  body.appendChild(app);

  let envelope = loadJson(winCtx.vfs, 'vault', null);
  let master = null;
  let entries = [];
  let editingId = null;

  function persist() {
    if (master && isVaultEnvelope(envelope)) {
      encryptJson(master, { items: entries }).then((env) => {
        saveJson(winCtx.vfs, 'vault', env);
        envelope = env;
        winCtx.changed();
      }).catch((e) => winCtx.notify(`Chiffrement : ${e.message}`, 'error'));
    }
  }

  function renderLock() {
    app.innerHTML = `
      <div class="fx-vault-lock">
        <div class="fx-vault-logo">🔐</div>
        <h3>${isVaultEnvelope(envelope) ? 'Coffre verrouillé' : 'Créer un coffre-fort'}</h3>
        <p class="fx-muted">${isVaultEnvelope(envelope) ? 'Entrez le mot de passe maître pour déverrouiller.' : 'Choisissez un mot de passe maître. Tout est chiffré en AES-256-GCM localement — sans lui, personne ne peut lire le coffre.'}</p>
        <input class="fx-input fx-master" type="password" placeholder="Mot de passe maître" autocomplete="off">
        ${isVaultEnvelope(envelope) ? '' : '<input class="fx-input fx-master2" type="password" placeholder="Confirmer le mot de passe" autocomplete="off">'}
        <button class="fe-btn fx-unlock">${isVaultEnvelope(envelope) ? 'Déverrouiller' : 'Créer le coffre'}</button>
      </div>
    `;
    const btn = app.querySelector('.fx-unlock');
    const mEl = app.querySelector('.fx-master');
    btn.addEventListener('click', async () => {
      const m = mEl.value;
      if (!m || m.length < 4) { winCtx.notify('Mot de passe maître trop court (4 caractères min)', 'error'); return; }
      btn.disabled = true;
      btn.textContent = '…';
      try {
        if (isVaultEnvelope(envelope)) {
          const data = await decryptJson(m, envelope);
          master = m;
          entries = sanitizeEntries(data.items);
          renderList();
        } else {
          const m2 = app.querySelector('.fx-master2')?.value;
          if (m !== m2) throw new Error('Les deux mots de passe ne correspondent pas');
          master = m;
          entries = [];
          envelope = await encryptJson(master, { items: entries });
          saveJson(winCtx.vfs, 'vault', envelope);
          winCtx.changed();
          winCtx.notify('Coffre créé et chiffré 🔐', 'success');
          renderList();
        }
      } catch (err) {
        winCtx.notify(isVaultEnvelope(envelope) ? 'Mot de passe incorrect' : err.message, 'error');
        btn.disabled = false;
        btn.textContent = isVaultEnvelope(envelope) ? 'Déverrouiller' : 'Créer le coffre';
      }
    });
    mEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
    mEl.focus();
  }

  function renderList() {
    app.innerHTML = `
      <div class="fx-toolbar">
        <button class="fe-btn fx-new">＋ Ajouter</button>
        <span class="fx-spacer"></span>
        <span class="fx-muted">${entries.length} entrée(s) — chiffrées AES-256-GCM</span>
        <button class="fe-btn fx-lock">🔒 Verrouiller</button>
      </div>
      <div class="fx-list fx-vault-list"></div>
      <div class="fx-form" hidden>
        <h3 class="fx-form-title">Entrée</h3>
        <label>Titre *<input class="fx-input fx-f-title" maxlength="120"></label>
        <label>Identifiant<input class="fx-input fx-f-user" maxlength="120"></label>
        <label>Mot de passe<div class="fx-pass-row"><input class="fx-input fx-f-pass" type="password" maxlength="300"><button class="fe-btn fx-genpass" title="Générer">🎲</button><button class="fe-btn fx-toggle-pass" title="Afficher/masquer">👁</button></div></label>
        <label>URL<input class="fx-input fx-f-url" maxlength="300"></label>
        <label>Note<textarea class="fx-input fx-f-note" rows="3" maxlength="1000"></textarea></label>
        <div class="fx-toolbar">
          <button class="fe-btn fx-save">💾 Enregistrer</button>
          <button class="fe-btn fx-cancel">Annuler</button>
          <span class="fx-spacer"></span>
          <button class="fe-btn fx-delete" hidden>🗑</button>
        </div>
      </div>
    `;
    const listEl = app.querySelector('.fx-vault-list');
    listEl.innerHTML = '';
    if (!entries.length) {
      const e = document.createElement('div');
      e.className = 'fx-empty';
      e.textContent = 'Coffre vide — ajoutez une entrée';
      listEl.appendChild(e);
    }
    for (const en of entries) {
      const row = document.createElement('div');
      row.className = 'fx-item fx-vault-item';
      row.innerHTML = `<span class="fx-vault-ic">🔑</span><span class="fx-grow"><strong></strong><span class="fx-muted"></span></span><button class="fe-btn fx-copy-pass" title="Copier le mot de passe">📋</button><button class="fe-btn fx-edit">✏️</button>`;
      row.querySelector('strong').textContent = en.title;
      row.querySelector('.fx-muted').textContent = [en.user, en.url].filter(Boolean).join(' · ');
      row.querySelector('.fx-copy-pass').addEventListener('click', (e) => {
        e.stopPropagation();
        copyText(winCtx.clipboard, en.pass);
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(en.pass).catch(() => {});
        winCtx.notify('Mot de passe copié', 'success');
      });
      row.querySelector('.fx-edit').addEventListener('click', (e) => { e.stopPropagation(); openForm(en.id); });
      row.addEventListener('click', () => openForm(en.id));
      listEl.appendChild(row);
    }

    app.querySelector('.fx-new').addEventListener('click', () => openForm(null));
    app.querySelector('.fx-lock').addEventListener('click', () => { master = null; entries = []; renderLock(); });
    app.querySelector('.fx-cancel').addEventListener('click', closeForm);
    app.querySelector('.fx-save').addEventListener('click', () => {
      const id = editingId || nextEntryId();
      const entry = sanitizeEntries([{
        id,
        title: app.querySelector('.fx-f-title').value,
        user: app.querySelector('.fx-f-user').value,
        pass: app.querySelector('.fx-f-pass').value,
        url: app.querySelector('.fx-f-url').value,
        note: app.querySelector('.fx-f-note').value
      }])[0];
      if (!entry) { winCtx.notify('Titre requis', 'error'); return; }
      const idx = entries.findIndex((x) => x.id === id);
      if (idx >= 0) entries[idx] = entry;
      else entries.push(entry);
      persist();
      closeForm();
      renderList();
    });
    app.querySelector('.fx-delete').addEventListener('click', () => {
      if (!editingId) return;
      entries = entries.filter((x) => x.id !== editingId);
      persist();
      closeForm();
      renderList();
    });
    app.querySelector('.fx-genpass').addEventListener('click', () => { app.querySelector('.fx-f-pass').value = generatePassword({ length: 20, symbols: true }); });
    app.querySelector('.fx-toggle-pass').addEventListener('click', () => {
      const p = app.querySelector('.fx-f-pass');
      p.type = p.type === 'password' ? 'text' : 'password';
    });
  }

  function openForm(id) {
    editingId = id || null;
    const form = app.querySelector('.fx-form');
    form.hidden = false;
    const en = entries.find((x) => x.id === id);
    app.querySelector('.fx-form-title').textContent = en ? `Modifier « ${en.title} »` : 'Nouvelle entrée';
    app.querySelector('.fx-f-title').value = en?.title || '';
    app.querySelector('.fx-f-user').value = en?.user || '';
    app.querySelector('.fx-f-pass').value = en?.pass || '';
    app.querySelector('.fx-f-pass').type = 'password';
    app.querySelector('.fx-f-url').value = en?.url || '';
    app.querySelector('.fx-f-note').value = en?.note || '';
    app.querySelector('.fx-delete').hidden = !en;
    app.querySelector('.fx-f-title').focus();
  }
  function closeForm() {
    app.querySelector('.fx-form').hidden = true;
    editingId = null;
  }

  renderLock();
}
