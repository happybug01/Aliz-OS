import { renderMarkdown } from '../core/markdown.js';
import { exists, readFile, writeFile, mkdir, list } from '../core/vfs.js';

const DEFAULT_DOC = `# Mon document

Écrivez en **Markdown** à gauche, l'aperçu se met à jour à droite.

- listes
- [liens](https://example.com)
- \`code\`

> Citation
`;

function sanitizeName(name) {
  const n = String(name || '').trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\.md$/i, '').slice(0, 80);
  return n || 'document';
}

export function mount(body, winCtx, opts = {}) {
  const app = document.createElement('div');
  app.className = 'app-mdeditor fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <button class="fe-btn fx-new">📄 Nouveau</button>
      <button class="fe-btn fx-open">📂 Ouvrir…</button>
      <select class="fx-input fx-open-select" hidden></select>
      <span class="fx-spacer"></span>
      <input class="fx-input fx-savename" placeholder="nom-du-fichier" size="16">
      <button class="fe-btn fx-save">💾 Enregistrer</button>
      <button class="fe-btn fx-preview-toggle" title="Afficher/masquer l'aperçu">👁 Aperçu</button>
    </div>
    <div class="fx-md-panes">
      <textarea class="fx-md-editor" spellcheck="false" aria-label="Markdown"></textarea>
      <div class="fx-md-preview fx-markdown"></div>
    </div>
  `;
  body.appendChild(app);

  const editor = app.querySelector('.fx-md-editor');
  const preview = app.querySelector('.fx-md-preview');
  const nameEl = app.querySelector('.fx-savename');
  const openSel = app.querySelector('.fx-open-select');
  let currentPath = null;
  let previewOn = true;

  function render() {
    preview.innerHTML = renderMarkdown(editor.value);
  }

  function setDoc(text, path) {
    editor.value = text;
    currentPath = path || null;
    nameEl.value = path ? path.split('/').pop().replace(/\.md$/i, '') : '';
    winCtx.setTitle(path ? `MD — ${path.split('/').pop()}` : 'Éditeur Markdown');
    render();
  }

  function refreshOpenList() {
    openSel.innerHTML = '';
    let files = [];
    try { files = list(winCtx.vfs, '/Documents').filter((f) => f.type === 'file' && /\.md$/i.test(f.name)); } catch { /* dossier absent */ }
    if (!files.length) {
      const o = document.createElement('option');
      o.value = '';
      o.textContent = '(aucun .md dans /Documents)';
      openSel.appendChild(o);
      return;
    }
    for (const f of files) {
      const o = document.createElement('option');
      o.value = `/Documents/${f.name}`;
      o.textContent = f.name;
      openSel.appendChild(o);
    }
  }

  editor.addEventListener('input', render);
  app.querySelector('.fx-new').addEventListener('click', () => setDoc(DEFAULT_DOC, null));
  app.querySelector('.fx-open').addEventListener('click', () => {
    refreshOpenList();
    openSel.hidden = !openSel.hidden;
  });
  openSel.addEventListener('change', () => {
    if (!openSel.value) return;
    try {
      setDoc(readFile(winCtx.vfs, openSel.value), openSel.value);
      openSel.hidden = true;
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });
  app.querySelector('.fx-save').addEventListener('click', () => {
    const name = sanitizeName(nameEl.value || (currentPath ? currentPath.split('/').pop() : ''));
    const path = `/Documents/${name}.md`;
    try {
      if (!exists(winCtx.vfs, '/Documents')) mkdir(winCtx.vfs, '/Documents', { recursive: true });
      writeFile(winCtx.vfs, path, editor.value);
      winCtx.changed();
      setDoc(editor.value, path);
      winCtx.notify(`Enregistré : ${path}`, 'success');
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });
  app.querySelector('.fx-preview-toggle').addEventListener('click', () => {
    previewOn = !previewOn;
    preview.hidden = !previewOn;
    app.querySelector('.fx-md-panes').classList.toggle('no-preview', !previewOn);
  });

  if (opts.file && exists(winCtx.vfs, opts.file)) {
    setDoc(readFile(winCtx.vfs, opts.file), opts.file);
  } else {
    setDoc(DEFAULT_DOC, null);
  }
}
