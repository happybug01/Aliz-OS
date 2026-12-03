import { APPS } from '../core/apps.js';
import { COMMUNITY_CATEGORY, publishApp, updatePublishedApp, unpublishApp, loadPublished, validateAppSource, compileAppSource, addRuntimeApp, invalidateLoaderCache, allApps } from '../core/publisher.js';
import { loadStoreState, saveStoreState, install, isInstalled, categories } from '../core/store.js';

// Modèle de code proposé dans l'éditeur (pas de backticks imbriqués : concaténation)
export const APP_TEMPLATE = [
  '// Application Aliz-OS — exportez OBLIGATOIREMENT :',
  '//   export function mount(body, winCtx) { ... }',
  '// winCtx disponible : notify(msg, type), setTitle(t), close(), openApp(id),',
  '//   changed() (déclenche la sauvegarde), settings, vfs, wm, clipboard',
  'export function mount(body, winCtx) {',
  "  body.innerHTML = '<div style=\"padding:18px\">' +",
  "    '<h2 style=\"margin:0 0 6px\">👋 Bonjour depuis mon app !</h2>' +",
  "    '<p>Compteur de clics : <button class=\"fe-btn\" id=\"c\">0</button></p>' +",
  "    '<p class=\"fx-muted\">Éditez ce code dans le Studio Dev, puis publiez 🚀</p>' +",
  "    '</div>';",
  '  let n = 0;',
  "  body.querySelector('#c').addEventListener('click', (e) => { n++; e.target.textContent = n; });",
  '}'
].join('\n');

const EMOJIS = ['🧩', '🚀', '⭐', '🎮', '🧮', '📌', '💡', '🔧', '🎨', '🐱', '🌱', '⚡', '🎵', '📷'];

export function mount(body, winCtx) {
  const root = document.createElement('div');
  root.className = 'app-devstudio fx-app';
  root.innerHTML = `
    <div class="fx-toolbar">
      <span class="st-logo">👨‍💻</span>
      <strong class="st-title">Studio Dev</strong>
      <button class="fe-btn dev-new">＋ Nouvelle app</button>
      <span class="fx-spacer"></span>
      <span class="fx-muted">publiez vos apps dans le Store 🛍️</span>
    </div>
    <div class="dev-body">
      <div class="st-section-title">📦 Mes applications publiées</div>
      <div class="dev-list"></div>
      <div class="st-section-title">✏️ Éditeur d'application</div>
      <div class="dev-form">
        <div class="dev-grid">
          <label>Nom <input class="fx-input dev-name" maxlength="40" placeholder="Mon super app"></label>
          <label>Icône <input class="fx-input dev-icon" maxlength="8" value="🧩"></label>
          <label>Catégorie <select class="fx-input dev-cat"></select></label>
          <label>Version <input class="fx-input dev-version" maxlength="10" value="1.0.0"></label>
          <label>Largeur <input class="fx-input dev-w" type="number" min="320" max="1200" value="560"></label>
          <label>Hauteur <input class="fx-input dev-h" type="number" min="300" max="900" value="440"></label>
        </div>
        <div class="dev-emoji-row"></div>
        <label class="dev-field">Description courte <input class="fx-input dev-hint" maxlength="120" placeholder="Ce que fait votre app en une ligne"></label>
        <label class="dev-field">Description longue <textarea class="fx-input dev-desc" rows="2" maxlength="600" placeholder="Description détaillée affichée dans la fiche du Store…"></textarea></label>
        <div class="dev-field">
          <span class="fx-muted">Code de l'application (module ES — exportez <code>mount(body, winCtx)</code>)</span>
          <textarea class="fx-input dev-code" rows="14" spellcheck="false" placeholder="export function mount(body, winCtx) { … }"></textarea>
        </div>
        <div class="dev-hint fx-muted">⚠️ Le code publié s'exécute dans votre navigateur, comme n'importe quelle page web : ne publiez que du code de confiance. L'app est stockée dans votre sauvegarde <code>.alizeos.json</code>.</div>
        <div class="dev-error" hidden></div>
        <div class="fx-toolbar dev-actions">
          <button class="fe-btn dev-test">🧪 Tester (sans publier)</button>
          <button class="fe-btn dev-publish primary">📤 Publier dans le Store</button>
          <button class="fe-btn dev-cancel" hidden>✖ Annuler</button>
          <span class="fx-muted dev-status"></span>
        </div>
      </div>
    </div>
  `;
  body.appendChild(root);

  const listEl = root.querySelector('.dev-list');
  const form = {
    name: root.querySelector('.dev-name'),
    icon: root.querySelector('.dev-icon'),
    cat: root.querySelector('.dev-cat'),
    version: root.querySelector('.dev-version'),
    w: root.querySelector('.dev-w'),
    h: root.querySelector('.dev-h'),
    hint: root.querySelector('.dev-hint'),
    desc: root.querySelector('.dev-desc'),
    code: root.querySelector('.dev-code')
  };
  const errEl = root.querySelector('.dev-error');
  const statusEl = root.querySelector('.dev-status');
  const publishBtn = root.querySelector('.dev-publish');
  const cancelBtn = root.querySelector('.dev-cancel');

  for (const c of [COMMUNITY_CATEGORY, ...categories(APPS)]) {
    const o = document.createElement('option');
    o.value = c;
    o.textContent = c;
    form.cat.appendChild(o);
  }
  form.cat.value = COMMUNITY_CATEGORY;

  const emojiRow = root.querySelector('.dev-emoji-row');
  for (const e of EMOJIS) {
    const b = document.createElement('button');
    b.className = 'fe-btn dev-emoji';
    b.textContent = e;
    b.addEventListener('click', () => { form.icon.value = e; });
    emojiRow.appendChild(b);
  }

  // Tab = 2 espaces dans l'éditeur de code
  form.code.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: t, value } = form.code;
      form.code.value = value.slice(0, s) + '  ' + value.slice(t);
      form.code.selectionStart = form.code.selectionEnd = s + 2;
    }
  });

  let editingId = null;

  function showError(msg) {
    errEl.hidden = false;
    errEl.textContent = '❌ ' + msg;
  }
  function clearError() {
    errEl.hidden = true;
    errEl.textContent = '';
  }

  function readForm() {
    return {
      name: form.name.value.trim(),
      icon: form.icon.value.trim() || '🧩',
      category: form.cat.value,
      version: form.version.value.trim() || '1.0.0',
      w: parseInt(form.w.value, 10) || 560,
      h: parseInt(form.h.value, 10) || 440,
      hint: form.hint.value.trim(),
      desc: form.desc.value.trim(),
      code: form.code.value,
      publisher: winCtx.settings?.userName || 'Moi'
    };
  }

  function fillForm(def) {
    form.name.value = def.name || '';
    form.icon.value = def.icon || '🧩';
    form.cat.value = def.category || COMMUNITY_CATEGORY;
    form.version.value = def.version || '1.0.0';
    form.w.value = def.w || 560;
    form.h.value = def.h || 440;
    form.hint.value = def.hint || '';
    form.desc.value = def.desc || '';
    form.code.value = def.code || APP_TEMPLATE;
  }

  function resetForm() {
    editingId = null;
    fillForm({});
    publishBtn.textContent = '📤 Publier dans le Store';
    cancelBtn.hidden = true;
    statusEl.textContent = '';
    clearError();
  }

  function renderList() {
    const catalog = allApps(winCtx.vfs, APPS);
    const state = loadStoreState(winCtx.vfs, catalog);
    const apps = loadPublished(winCtx.vfs).apps;
    listEl.innerHTML = '';
    if (!apps.length) {
      listEl.innerHTML = '<div class="fx-empty">Aucune app publiée pour le moment — créez-en une ci-dessous 👇</div>';
      return;
    }
    for (const a of apps) {
      const row = document.createElement('div');
      row.className = 'dev-row';
      row.innerHTML = `
        <span class="st-card-icon">${a.icon}</span>
        <div class="fx-grow">
          <div class="dev-row-name"></div>
          <div class="fx-muted">${a.category} · v${a.version} · par ${a.publisher}${isInstalled(state, a.id) ? ' · ✅ installée' : ''}</div>
        </div>
        <div class="dev-row-actions"></div>
      `;
      row.querySelector('.dev-row-name').textContent = a.name;
      const actions = row.querySelector('.dev-row-actions');
      const test = document.createElement('button');
      test.className = 'fe-btn';
      test.textContent = '▶ Tester';
      test.addEventListener('click', () => testApp(a.id));
      const edit = document.createElement('button');
      edit.className = 'fe-btn';
      edit.textContent = '✏️ Modifier';
      edit.addEventListener('click', () => { editingId = a.id; fillForm(a); publishBtn.textContent = '💾 Enregistrer les modifications'; cancelBtn.hidden = false; clearError(); statusEl.textContent = 'Édition de « ' + a.name + ' »'; form.name.focus(); });
      const del = document.createElement('button');
      del.className = 'fe-btn danger';
      del.textContent = '🗑 Supprimer';
      del.addEventListener('click', () => deleteApp(a.id));
      actions.append(test, edit, del);
      listEl.appendChild(row);
    }
  }

  async function testApp(id) {
    // id publié -> on teste directement ; sinon (édition en cours) on compile le formulaire
    clearError();
    try {
      let appId = id;
      if (!id) {
        const def = readForm();
        const err = validateAppSource(def.code);
        if (err) { showError(err); return; }
        if (!def.name) { showError('Donnez un nom à votre app.'); return; }
        await compileAppSource(def.code);
        const tmp = addRuntimeApp({ ...def, name: def.name + ' (test)' });
        appId = tmp.id;
        const catalog = allApps(winCtx.vfs, APPS);
        let st = loadStoreState(winCtx.vfs, catalog);
        if (!isInstalled(st, appId)) {
          st = install(st, appId, catalog);
          saveStoreState(winCtx.vfs, st, catalog);
        }
        winCtx.notify('🧪 Test lancé (app temporaire, non publiée)', 'info');
      }
      winCtx.openApp(appId);
    } catch (e) {
      showError(e.message || String(e));
      winCtx.notify('Échec du test : ' + (e.message || e), 'error');
    }
  }

  async function publish() {
    clearError();
    const def = readForm();
    if (!def.name) { showError('Donnez un nom à votre app.'); return; }
    const err = validateAppSource(def.code);
    if (err) { showError(err); return; }
    publishBtn.disabled = true;
    statusEl.textContent = 'Compilation…';
    try {
      await compileAppSource(def.code); // vérifie que le module s'importe et exporte mount
      if (editingId) {
        const updated = updatePublishedApp(winCtx.vfs, editingId, def);
        invalidateLoaderCache(editingId);
        winCtx.notify(`« ${updated.name} » mise à jour (v${updated.version}) 💾`, 'success');
      } else {
        const app = publishApp(winCtx.vfs, def);
        winCtx.notify(`🚀 « ${app.name} » publiée dans le Store (catégorie ${app.category})`, 'success', 6000);
      }
      winCtx.changed();
      winCtx.refreshApps?.();
      resetForm();
      renderList();
    } catch (e) {
      showError(e.message || String(e));
      winCtx.notify('Publication impossible : ' + (e.message || e), 'error');
    } finally {
      publishBtn.disabled = false;
      statusEl.textContent = '';
    }
  }

  function deleteApp(id) {
    const def = loadPublished(winCtx.vfs).apps.find((a) => a.id === id);
    if (!def) return;
    if (!window.confirm(`Supprimer définitivement « ${def.name} » du Store ?`)) return;
    unpublishApp(winCtx.vfs, id);
    invalidateLoaderCache(id);
    const catalog = allApps(winCtx.vfs, APPS);
    let st = loadStoreState(winCtx.vfs, catalog);
    if (isInstalled(st, id)) {
      st = { ...st, installed: st.installed.filter((x) => x !== id), versions: { ...st.versions } };
      delete st.versions[id];
      saveStoreState(winCtx.vfs, st, catalog);
    }
    for (const w of [...(winCtx.wm?.windows || [])]) {
      if (w.appId === id) { try { winCtx.closeWindow(w.id); } catch { /* déjà fermée */ } }
    }
    if (editingId === id) resetForm();
    winCtx.changed();
    winCtx.refreshApps?.();
    winCtx.notify(`« ${def.name} » supprimée du Store 🗑`, 'info');
    renderList();
  }

  root.querySelector('.dev-new').addEventListener('click', resetForm);
  root.querySelector('.dev-test').addEventListener('click', () => testApp(null));
  publishBtn.addEventListener('click', publish);
  cancelBtn.addEventListener('click', resetForm);

  resetForm();
  renderList();

  // Convention Aliz-OS : mount retourne une FONCTION de nettoyage (ou rien)
  return () => {
    // les apps de test (tmp-*) vivent en mémoire uniquement : rien à nettoyer ici
  };
}
