import { readFile, writeFile, exists, list } from '../core/vfs.js';
import { VfsError } from '../core/vfs.js';
import { renderMarkdown } from '../core/markdown.js';

export function mount(body, winCtx, opts = {}) {
  const app = document.createElement('div');
  app.className = 'app-notepad';
  app.innerHTML = `
    <div class="np-toolbar">
      <button class="np-btn np-new" title="Nouveau document">＋ Nouveau</button>
      <button class="np-btn np-open" title="Ouvrir un fichier…">📂 Ouvrir</button>
      <button class="np-btn np-save" title="Enregistrer (Ctrl+S)">💾 Enregistrer</button>
      <span class="np-path" title="Fichier courant"></span>
      <span class="np-dirty" title="Modifications non enregistrées">●</span>
      <span class="np-tabs">
        <button class="np-tab active" data-tab="edit">✏️ Éditer</button>
        <button class="np-tab" data-tab="preview">👁 Aperçu</button>
      </span>
    </div>
    <div class="np-findbar" hidden>
      <input class="np-find" type="search" placeholder="Rechercher (Ctrl+F)…" aria-label="Rechercher dans le document" />
      <span class="np-find-count"></span>
      <button class="np-find-close" title="Fermer">✕</button>
    </div>
    <div class="np-body">
      <textarea class="np-editor" spellcheck="false" placeholder="Écrivez votre texte ici… Markdown accepté (.md)"></textarea>
      <div class="np-preview" hidden></div>
    </div>
    <div class="np-statusbar"><span class="np-count"></span><span class="np-saved-at"></span></div>
    <div class="np-openlist" hidden></div>
  `;
  body.appendChild(app);

  const editor = app.querySelector('.np-editor');
  const previewEl = app.querySelector('.np-preview');
  const pathEl = app.querySelector('.np-path');
  const dirtyEl = app.querySelector('.np-dirty');
  const countEl = app.querySelector('.np-count');
  const savedEl = app.querySelector('.np-saved-at');
  const openList = app.querySelector('.np-openlist');
  const findbar = app.querySelector('.np-findbar');
  const findInput = app.querySelector('.np-find');
  const findCount = app.querySelector('.np-find-count');
  const tabs = app.querySelectorAll('.np-tab');

  let currentPath = null;
  let dirty = false;
  let tab = 'edit';

  function updateStatus() {
    const text = editor.value;
    const lines = text === '' ? 0 : text.split('\n').length;
    const words = (text.trim().match(/\S+/g) || []).length;
    countEl.textContent = `${text.length} caractères · ${words} mot${words > 1 ? 's' : ''} · ${lines} ligne${lines > 1 ? 's' : ''}`;
    dirtyEl.style.visibility = dirty ? 'visible' : 'hidden';
    if (tab === 'preview') renderPreview();
  }

  function renderPreview() {
    previewEl.innerHTML = renderMarkdown(editor.value);
  }

  tabs.forEach((t) => t.addEventListener('click', () => {
    tab = t.dataset.tab;
    tabs.forEach((x) => x.classList.toggle('active', x === t));
    editor.hidden = tab !== 'edit';
    previewEl.hidden = tab !== 'preview';
    if (tab === 'preview') renderPreview();
  }));

  function toggleFind(show) {
    findbar.hidden = !show;
    if (show) {
      findInput.focus();
      findInput.select();
    }
    updateFind();
  }

  function updateFind() {
    const q = findInput.value;
    if (!q) {
      findCount.textContent = '';
      return;
    }
    const text = editor.value.toLowerCase();
    const needle = q.toLowerCase();
    let n = 0;
    let i = text.indexOf(needle);
    while (i !== -1) {
      n += 1;
      i = text.indexOf(needle, i + needle.length);
    }
    findCount.textContent = `${n} occurrence${n > 1 ? 's' : ''}`;
  }

  findInput.addEventListener('input', updateFind);
  findInput.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Enter') {
      ev.preventDefault();
      const q = findInput.value;
      if (!q) return;
      const idx = editor.value.toLowerCase().indexOf(q.toLowerCase());
      if (idx !== -1) {
        editor.focus();
        editor.setSelectionRange(idx, idx + q.length);
      }
      updateFind();
    } else if (ev.key === 'Escape') {
      toggleFind(false);
    }
  });
  app.querySelector('.np-find-close').addEventListener('click', () => toggleFind(false));

  function setDirty(v) {
    dirty = v;
    const base = currentPath ? currentPath.split('/').pop() : 'Sans titre';
    winCtx.setTitle(`${base}${v ? ' ●' : ''} — Bloc-notes`);
    updateStatus();
  }

  function setPath(p) {
    currentPath = p;
    pathEl.textContent = p || 'Nouveau document (non enregistré)';
    setDirty(dirty);
  }

  function loadPath(p) {
    try {
      editor.value = readFile(winCtx.vfs, p);
      setPath(p);
      setDirty(false);
      savedEl.textContent = 'ouvert depuis le disque virtuel';
    } catch (err) {
      if (err instanceof VfsError) winCtx.notify(`Impossible d'ouvrir ${p} : ${err.message}`, 'error');
    }
  }

  function save() {
    if (!currentPath) {
      const name = window.prompt('Nom du fichier (dans /Documents) :', 'note.txt');
      if (!name) return;
      const safe = name.trim().replace(/^\/+/, '');
      if (!safe) return;
      currentPath = `/Documents/${safe}`;
    }
    try {
      writeFile(winCtx.vfs, currentPath, editor.value);
      winCtx.changed();
      setDirty(false);
      savedEl.textContent = `enregistré à ${new Date().toLocaleTimeString('fr-FR')}`;
      winCtx.notify(`Enregistré : ${currentPath}`, 'success');
    } catch (err) {
      winCtx.notify(`Échec de l'enregistrement : ${err.message}`, 'error');
    }
  }

  function showOpenList() {
    openList.innerHTML = '';
    const txt = [];
    const walk = (dir, prefix) => {
      for (const e of list(winCtx.vfs, dir)) {
        const p = `${prefix}${e.name}`;
        if (e.type === 'dir') walk(p, `${p}/`);
        else if (/\.(txt|md|json|js|css|html|csv|log)$/i.test(e.name)) txt.push(p);
      }
    };
    try {
      walk('/Documents', '/Documents/');
      walk('/Bureau', '/Bureau/');
    } catch {
      /* dossier absent */
    }
    if (txt.length === 0) {
      openList.innerHTML = '<div class="np-open-empty">Aucun fichier texte dans /Documents ou /Bureau</div>';
    }
    for (const p of txt) {
      const b = document.createElement('button');
      b.className = 'np-open-item';
      b.textContent = p;
      b.addEventListener('click', () => {
        openList.hidden = true;
        loadPath(p);
      });
      openList.appendChild(b);
    }
    openList.hidden = !openList.hidden;
  }

  app.querySelector('.np-new').addEventListener('click', () => {
    editor.value = '';
    setPath(null);
    setDirty(true);
    savedEl.textContent = '';
    editor.focus();
  });
  app.querySelector('.np-open').addEventListener('click', showOpenList);
  app.querySelector('.np-save').addEventListener('click', save);
  editor.addEventListener('input', () => {
    setDirty(true);
    updateStatus();
  });
  const onKey = (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
      ev.preventDefault();
      save();
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'f') {
      ev.preventDefault();
      toggleFind(findbar.hidden);
    }
  };
  editor.addEventListener('keydown', onKey);
  app.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'f') {
      ev.preventDefault();
      toggleFind(findbar.hidden);
    }
  });

  if (opts.file && exists(winCtx.vfs, opts.file)) {
    loadPath(opts.file);
  } else {
    setPath(null);
    setDirty(false);
    updateStatus();
  }

  return () => {
    editor.removeEventListener('keydown', onKey);
  };
}
