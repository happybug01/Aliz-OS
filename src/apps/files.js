import { list, readFile, writeFile, mkdir, remove, rename, exists, stat, treeSize } from '../core/vfs.js';
import { VfsError, joinPath } from '../core/vfs.js';
import { moveToTrash, purgeTrash, TRASH_DIR } from '../core/trash.js';
import { formatBytes } from '../core/settings.js';

import { filterEntries, sortEntries } from '../core/filequery.js';
// v1.22.0
import { zipDir, unzipIntoVfs, zipNameFor } from '../core/zipfs.js';
import { grepVfs } from '../core/grep.js';
import { describeFile, formatSize } from '../core/preview.js';
import { downloadTextFile, readFileAsText, downloadBytes } from '../ui/saveui.js';

const PLACES = [
  { path: '/Bureau', icon: '🖥️', label: 'Bureau' },
  { path: '/Documents', icon: '📄', label: 'Documents' },
  { path: '/Téléchargements', icon: '⬇️', label: 'Téléchargements' },
  { path: '/Images', icon: '🖼️', label: 'Images' },
  { path: '/Corbeille', icon: '🗑️', label: 'Corbeille' },
  { path: '/', icon: '💽', label: 'Racine' }
];

const TEXT_EXT = /\.(txt|md|json|js|mjs|css|html|csv|log|xml|svg)$/i;

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-files';
  app.innerHTML = `
    <aside class="fe-sidebar"></aside>
    <div class="fe-main">
      <div class="fe-toolbar">
        <button class="fe-btn fe-up" title="Dossier parent">↑</button>
        <div class="fe-crumbs"></div>
        <span class="fe-spacer"></span>
        <button class="fe-btn fe-newfile" title="Nouveau fichier">📄＋</button>
        <button class="fe-btn fe-newdir" title="Nouveau dossier">📁＋</button>
        <button class="fe-btn fe-rename" title="Renommer la sélection" disabled>✏️</button>
        <button class="fe-btn fe-delete" title="Supprimer la sélection" disabled>🗑️</button>
        <button class="fe-btn fe-download" title="Télécharger le fichier sélectionné" disabled>⬇️</button>
        <button class="fe-btn fe-upload" title="Importer un fichier de cette machine">⬆️ Importer</button>
        <button class="fe-btn fe-unzip" title="Importer un .zip dans ce dossier">🗜️ ZIP</button>
        <button class="fe-btn fe-zip" title="Exporter ce dossier en .zip (téléchargé)">📦 .zip</button>
        <button class="fe-btn fe-grep" title="Rechercher dans le contenu des fichiers">🔎 contenu</button>
        <button class="fe-btn fe-preview" title="Aperçu rapide de la sélection">👁 Aperçu</button>
        <button class="fe-btn fe-view" title="Changer de vue">▦</button>
        <select class="fe-sort" title="Trier par">
          <option value="name">Nom</option>
          <option value="size">Taille</option>
          <option value="date">Date</option>
          <option value="type">Type</option>
        </select>
        <button class="fe-btn fe-sortdir" title="Ordre croissant/décroissant">↑</button>
        <button class="fe-btn fe-hidden" title="Afficher/masquer les fichiers cachés">👁</button>
        <input class="fe-filter" type="search" placeholder="Filtrer…" aria-label="Filtrer les fichiers" />
      </div>
      <div class="fe-mainrow">
        <div class="fe-content" tabindex="0"></div>
        <aside class="fe-preview" hidden></aside>
      </div>
      <div class="fe-statusbar"><span class="fe-count"></span><span class="fe-size"></span></div>
    </div>
  `;
  body.appendChild(app);

  const sidebar = app.querySelector('.fe-sidebar');
  const crumbs = app.querySelector('.fe-crumbs');
  const content = app.querySelector('.fe-content');
  const countEl = app.querySelector('.fe-count');
  const sizeEl = app.querySelector('.fe-size');
  const btnUp = app.querySelector('.fe-up');
  const btnRename = app.querySelector('.fe-rename');
  const btnDelete = app.querySelector('.fe-delete');
  const btnDownload = app.querySelector('.fe-download');
  const btnView = app.querySelector('.fe-view');

  let cwd = '/Documents';
  let selected = null;
  let view = 'grid';
  let sortKey = 'name';
  let sortAsc = true;
  let showHidden = false;
  let filterQ = '';
  let viewRecent = false;

  function renderSidebar() {
    sidebar.innerHTML = '';
    for (const place of PLACES) {
      const b = document.createElement('button');
      b.className = 'fe-place' + (!viewRecent && place.path === cwd ? ' current' : '');
      b.innerHTML = `<span>${place.icon}</span><span></span>`;
      b.lastChild.textContent = place.label;
      b.addEventListener('click', () => {
        viewRecent = false;
        navigate(place.path);
      });
      sidebar.appendChild(b);
    }
    const recents = winCtx.settings.recentFiles || [];
    if (recents.length > 0) {
      const sep = document.createElement('div');
      sep.className = 'fe-sep';
      sidebar.appendChild(sep);
      const b = document.createElement('button');
      b.className = 'fe-place' + (viewRecent ? ' current' : '');
      b.innerHTML = '<span>⏱</span><span>Récents</span>';
      b.addEventListener('click', () => {
        viewRecent = true;
        selected = null;
        refresh();
      });
      sidebar.appendChild(b);
    }
  }

  function renderCrumbs() {
    crumbs.innerHTML = '';
    if (viewRecent) {
      const r = document.createElement('button');
      r.className = 'fe-crumb';
      r.textContent = '⏱ Fichiers récents';
      crumbs.appendChild(r);
      return;
    }
    const parts = cwd === '/' ? [] : cwd.split('/').filter(Boolean);
    const root = document.createElement('button');
    root.className = 'fe-crumb';
    root.textContent = '💽 Racine';
    root.addEventListener('click', () => navigate('/'));
    crumbs.appendChild(root);
    let acc = '';
    for (const part of parts) {
      acc += `/${part}`;
      const b = document.createElement('button');
      b.className = 'fe-crumb';
      b.textContent = part;
      const target = acc;
      b.addEventListener('click', () => navigate(target));
      crumbs.appendChild(b);
      const sep = document.createElement('span');
      sep.className = 'fe-crumb-sep';
      sep.textContent = '›';
      crumbs.appendChild(sep);
    }
  }

  function refresh() {
    renderSidebar();
    renderCrumbs();
    renderContent();
  }

  function navigate(path) {
    try {
      const node = stat(winCtx.vfs, path);
      if (node.type !== 'dir') return;
      cwd = path === '' ? '/' : path;
      selected = null;
      refresh();
    } catch (err) {
      if (err instanceof VfsError) winCtx.notify(err.message, 'error');
    }
  }

  function iconFor(entry) {
    if (entry.type === 'dir') return '📁';
    if (/\.(png|jpg|jpeg|gif|svg|webp)$/i.test(entry.name)) return '🖼️';
    if (/\.(mp3|wav|ogg)$/i.test(entry.name)) return '🎵';
    if (/\.(zip|tar|gz)$/i.test(entry.name)) return '📦';
    if (TEXT_EXT.test(entry.name)) return '📝';
    return '📄';
  }

  function renderContent() {
    content.innerHTML = '';
    content.className = `fe-content fe-view-${view}`;
    if (viewRecent) {
      const recents = (winCtx.settings.recentFiles || []).filter((p) => exists(winCtx.vfs, p));
      for (const p of recents) {
        const item = document.createElement('button');
        item.className = 'fe-item is-file';
        item.innerHTML = `<span class="fe-item-icon">📄</span><span class="fe-item-name"></span><span class="fe-item-meta"></span>`;
        item.querySelector('.fe-item-name').textContent = p.split('/').pop();
        item.querySelector('.fe-item-meta').textContent = p;
        item.addEventListener('dblclick', () => winCtx.openFile(p));
        item.addEventListener('click', () => {
          selected = p;
          winCtx.openFile(p);
        });
        content.appendChild(item);
      }
      if (recents.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'fe-empty';
        empty.textContent = 'Aucun fichier récent';
        content.appendChild(empty);
      }
      countEl.textContent = `${recents.length} récent(s)`;
      sizeEl.textContent = '';
      updateButtons();
      return;
    }
    let entries = [];
    try {
      entries = list(winCtx.vfs, cwd);
    } catch (err) {
      if (err instanceof VfsError) winCtx.notify(err.message, 'error');
    }
    if (!showHidden) entries = entries.filter((e) => !e.name.startsWith('.'));
    entries = sortEntries(filterEntries(entries, filterQ), sortKey, sortAsc);
    for (const entry of entries) {
      const item = document.createElement('button');
      item.className = `fe-item ${entry.type === 'dir' ? 'is-dir' : 'is-file'}` + (selected === entry.name ? ' selected' : '');
      item.innerHTML = `<span class="fe-item-icon">${iconFor(entry)}</span><span class="fe-item-name"></span><span class="fe-item-meta">${entry.type === 'dir' ? 'dossier' : formatBytes(entry.size)}</span>`;
      item.querySelector('.fe-item-name').textContent = entry.name;
      item.addEventListener('click', () => {
        selected = entry.name;
        updateButtons();
        renderContent();
      });
      item.addEventListener('dblclick', () => activate(entry));
      content.appendChild(item);
    }
    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'fe-empty';
      empty.textContent = 'Dossier vide';
      content.appendChild(empty);
    }
    countEl.textContent = `${entries.length} élément${entries.length > 1 ? 's' : ''}`;
    try {
      sizeEl.textContent = `Total du disque virtuel : ${formatBytes(treeSize(winCtx.vfs))}`;
    } catch {
      sizeEl.textContent = '';
    }
    updateButtons();
  }

  function updateButtons() {
    const has = selected !== null;
    btnRename.disabled = !has;
    btnDelete.disabled = !has;
    let isFile = false;
    try {
      isFile = has && stat(winCtx.vfs, joinPath(cwd, selected)).type === 'file';
    } catch {
      isFile = false;
    }
    btnDownload.disabled = !isFile;
    app.querySelector('.fe-preview').classList.toggle('active', previewOn);
    if (previewOn) renderPreview();
  }

  // ---- v1.22.0 : aperçu rapide (Quick Look) ----
  let previewOn = false;
  const previewEl = app.querySelector('.fe-preview');
  function renderPreview() {
    if (!previewOn) { previewEl.hidden = true; return; }
    previewEl.hidden = false;
    if (!selected) {
      previewEl.innerHTML = '<div class="fe-preview-empty fx-empty">Sélectionnez un fichier pour l’aperçu.</div>';
      return;
    }
    const p = joinPath(cwd, selected);
    let st = null;
    try { st = stat(winCtx.vfs, p); } catch { /* noop */ }
    if (!st || st.type !== 'file') {
      previewEl.innerHTML = `<div class="fx-empty">${selected} est un dossier.</div>`;
      return;
    }
    let content = '';
    try { content = readFile(winCtx.vfs, p); } catch { /* noop */ }
    const d = describeFile(p, content, st);
    const rows = [
      ['Nom', d.name], ['Type', d.kind], ['Taille', formatSize(d.size)],
      ['Modifié', d.modifiedAt ? new Date(d.modifiedAt).toLocaleString('fr-FR') : '—']
    ];
    if (d.kind === 'text' || d.kind === 'save') rows.push(['Lignes', String(d.lines)], ['Mots', String(d.words)]);
    let html = `<h4>👁 ${d.name}</h4><table class="fe-preview-meta">` +
      rows.map(([k, v]) => `<tr><td>${k}</td><td></td></tr>`).join('') + '</table>';
    previewEl.innerHTML = html;
    previewEl.querySelectorAll('td:last-child').forEach((td, i) => { td.textContent = rows[i][1]; });
    if ((d.kind === 'text' || d.kind === 'save') && d.preview != null) {
      const pre = document.createElement('pre');
      pre.className = 'fe-preview-text';
      pre.textContent = d.preview + (d.chars > 1200 ? '\n…' : '');
      previewEl.appendChild(pre);
    } else if (d.kind === 'image' && d.preview) {
      const img = document.createElement('img');
      img.className = 'fe-preview-img';
      img.src = content.startsWith('data:image/') ? content : d.preview;
      img.alt = d.name;
      previewEl.appendChild(img);
    } else {
      const note = document.createElement('div');
      note.className = 'fx-muted';
      note.textContent = 'Aperçu non disponible pour ce type de fichier.';
      previewEl.appendChild(note);
    }
  }

  app.querySelector('.fe-preview').addEventListener('click', () => {
    previewOn = !previewOn;
    updateButtons();
  });

  // ---- v1.22.0 : exporter le dossier courant en .zip ----
  app.querySelector('.fe-zip').addEventListener('click', () => {
    try {
      const bytes = zipDir(winCtx.vfs, cwd);
      const name = zipNameFor(cwd);
      downloadBytes(name, bytes, 'application/zip');
      winCtx.notify(`Dossier exporté : ${name} 📦 (${formatBytes(bytes.length)})`, 'save');
    } catch (err) {
      winCtx.notify(`Export ZIP impossible : ${err.message}`, 'error');
    }
  });

  // ---- v1.22.0 : importer un .zip dans le dossier courant ----
  app.querySelector('.fe-unzip').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.zip,.apk,.jar';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        const written = await unzipIntoVfs(winCtx.vfs, buf, cwd);
        for (const w of written) winCtx.emit && winCtx.emit('file-created', { path: w });
        winCtx.changed();
        winCtx.notify(`🗜️ ${file.name} décompressé : ${written.length} fichier(s) dans ${cwd}`, 'success');
        refresh();
      } catch (err) {
        winCtx.notify(`ZIP illisible : ${err.message}`, 'error');
      }
    };
    input.click();
  });

  // ---- v1.22.0 : recherche dans le contenu (grep) ----
  app.querySelector('.fe-grep').addEventListener('click', () => {
    const q = window.prompt(`Rechercher dans le contenu des fichiers de ${cwd} (et sous-dossiers) :`);
    if (!q || !q.trim()) return;
    try {
      const results = grepVfs(winCtx.vfs, q.trim(), { dir: cwd, caseSensitive: false });
      const total = results.reduce((s, r) => s + r.matches.length, 0);
      previewOn = true;
      previewEl.hidden = false;
      app.querySelector('.fe-preview').classList.add('active');
      if (!results.length) {
        previewEl.innerHTML = `<h4>🔎 « ${q.trim()} »</h4><div class="fx-empty">Aucun résultat dans ${cwd}.</div>`;
        winCtx.notify(`🔎 « ${q.trim()} » : aucun résultat`, 'info');
        return;
      }
      previewEl.innerHTML = `<h4>🔎 « ${q.trim()} » — ${total} occurrence(s) dans ${results.length} fichier(s)</h4>`;
      const listEl = document.createElement('div');
      listEl.className = 'fe-grep-results';
      for (const r of results) {
        const block = document.createElement('div');
        block.className = 'fe-grep-file';
        const head = document.createElement('button');
        head.className = 'fe-grep-path';
        head.textContent = `${r.path} (${r.matches.length})`;
        head.addEventListener('click', () => winCtx.openFile(r.path));
        block.appendChild(head);
        for (const m of r.matches.slice(0, 5)) {
          const line = document.createElement('div');
          line.className = 'fe-grep-line';
          line.textContent = `${m.lineNo}: ${m.line}`;
          block.appendChild(line);
        }
        listEl.appendChild(block);
      }
      previewEl.appendChild(listEl);
      winCtx.notify(`🔎 « ${q.trim()} » : ${total} occurrence(s) dans ${results.length} fichier(s)`, 'success');
    } catch (err) {
      winCtx.notify(`Recherche impossible : ${err.message}`, 'error');
    }
  });

  function activate(entry) {
    const target = joinPath(cwd, entry.name);
    if (entry.type === 'dir') {
      navigate(target);
    } else if (TEXT_EXT.test(entry.name)) {
      winCtx.openApp('notepad', { file: target, title: entry.name });
    } else {
      try {
        const content = readFile(winCtx.vfs, target);
        winCtx.notify(`${entry.name} — ${formatBytes(content.length)}. Ouvrez-le dans le Bloc-notes pour du texte.`, 'info', 5200);
      } catch (err) {
        if (err instanceof VfsError) winCtx.notify(err.message, 'error');
      }
    }
  }

  btnUp.addEventListener('click', () => {
    if (cwd === '/') return;
    const parent = cwd.split('/').slice(0, -1).join('/') || '/';
    navigate(parent);
  });

  app.querySelector('.fe-newfile').addEventListener('click', () => {
    const name = window.prompt('Nom du nouveau fichier :', 'nouveau.txt');
    if (!name || !name.trim()) return;
    try {
      writeFile(winCtx.vfs, joinPath(cwd, name.trim()), '');
      winCtx.changed();
      winCtx.notify(`Fichier créé : ${name.trim()}`, 'success');
      winCtx.emit && winCtx.emit('file-created', { path: joinPath(cwd, name.trim()) });
      refresh();
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });

  app.querySelector('.fe-newdir').addEventListener('click', () => {
    const name = window.prompt('Nom du nouveau dossier :', 'Nouveau dossier');
    if (!name || !name.trim()) return;
    try {
      mkdir(winCtx.vfs, joinPath(cwd, name.trim()));
      winCtx.changed();
      winCtx.notify(`Dossier créé : ${name.trim()}`, 'success');
      winCtx.emit && winCtx.emit('file-created', { path: joinPath(cwd, name.trim()) });
      refresh();
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });

  btnRename.addEventListener('click', () => {
    if (!selected) return;
    const name = window.prompt('Nouveau nom :', selected);
    if (!name || !name.trim() || name.trim() === selected) return;
    try {
      rename(winCtx.vfs, joinPath(cwd, selected), joinPath(cwd, name.trim()));
      winCtx.changed();
      winCtx.emit && winCtx.emit('file-modified', { path: joinPath(cwd, name.trim()) });
      selected = name.trim();
      winCtx.notify('Renommé ✔', 'success');
      refresh();
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });

  btnDelete.addEventListener('click', () => {
    if (!selected) return;
    const target = joinPath(cwd, selected);
    const inTrash = cwd === TRASH_DIR;
    if (!window.confirm(inTrash ? `Supprimer définitivement « ${selected} » ?` : `Mettre « ${target} » à la corbeille ?`)) return;
    try {
      if (inTrash) {
        purgeTrash(winCtx.vfs, selected);
        winCtx.notify(`Supprimé définitivement : ${selected}`, 'success');
      } else {
        moveToTrash(winCtx.vfs, target);
        winCtx.notify(`Mis à la corbeille : ${target} 🗑️`, 'success');
      }
      winCtx.emit && winCtx.emit('file-deleted', { path: target });
      winCtx.changed();
      selected = null;
      refresh();
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });

  btnDownload.addEventListener('click', async () => {
    if (!selected) return;
    const target = joinPath(cwd, selected);
    try {
      const p = winCtx.progress && winCtx.progress.show(`⬇️ Téléchargement de ${selected}…`);
      p && p.set(30, 'Lecture du fichier virtuel…');
      const content = readFile(winCtx.vfs, target);
      await new Promise((r) => setTimeout(r, 350));
      p && p.set(75, 'Préparation du téléchargement…');
      await new Promise((r) => setTimeout(r, 300));
      downloadTextFile(selected, content, 'text/plain');
      p && p.done();
      winCtx.notify(`Téléchargé sur cette machine : ${selected}`, 'save');
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });

  app.querySelector('.fe-upload').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const text = await readFileAsText(file);
        writeFile(winCtx.vfs, joinPath(cwd, file.name), text);
        winCtx.emit && winCtx.emit('file-created', { path: joinPath(cwd, file.name) });
        winCtx.changed();
        winCtx.notify(`Importé dans ${cwd} : ${file.name}`, 'success');
        refresh();
      } catch (err) {
        winCtx.notify(`Import impossible : ${err.message}`, 'error');
      }
    };
    input.click();
  });

  btnView.addEventListener('click', () => {
    view = view === 'grid' ? 'list' : 'grid';
    btnView.textContent = view === 'grid' ? '▦' : '☰';
    renderContent();
  });

  const sortSel = app.querySelector('.fe-sort');
  const sortDirBtn = app.querySelector('.fe-sortdir');
  const hiddenBtn = app.querySelector('.fe-hidden');
  const filterInput = app.querySelector('.fe-filter');
  sortSel.addEventListener('change', () => {
    sortKey = sortSel.value;
    renderContent();
  });
  sortDirBtn.addEventListener('click', () => {
    sortAsc = !sortAsc;
    sortDirBtn.textContent = sortAsc ? '↑' : '↓';
    renderContent();
  });
  hiddenBtn.addEventListener('click', () => {
    showHidden = !showHidden;
    hiddenBtn.classList.toggle('active', showHidden);
    renderContent();
  });
  filterInput.addEventListener('input', () => {
    filterQ = filterInput.value;
    renderContent();
  });
  filterInput.addEventListener('keydown', (ev) => ev.stopPropagation());

  content.addEventListener('dblclick', (ev) => {
    if (ev.target === content) {
      selected = null;
      renderContent();
    }
  });

  async function importFiles(fileList) {
    const files = [...fileList];
    if (files.length === 0) return;
    let done = 0;
    for (const file of files) {
      try {
        const text = await readFileAsText(file);
        writeFile(winCtx.vfs, joinPath(cwd, file.name), text);
        done += 1;
      } catch (err) {
        winCtx.notify(`Import impossible : ${file.name} (${err.message})`, 'error');
      }
    }
    if (done > 0) {
      winCtx.changed();
      winCtx.notify(`${done} fichier${done > 1 ? 's' : ''} importé${done > 1 ? 's' : ''} dans ${cwd}`, 'success');
      refresh();
    }
  }

  content.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    content.classList.add('drop-target');
  });
  content.addEventListener('dragleave', () => content.classList.remove('drop-target'));
  content.addEventListener('drop', (ev) => {
    ev.preventDefault();
    content.classList.remove('drop-target');
    if (ev.dataTransfer && ev.dataTransfer.files) importFiles(ev.dataTransfer.files);
  });

  refresh();
  return () => {};
}
