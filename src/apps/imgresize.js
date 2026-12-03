import { walkFiles } from '../core/datastore.js';
import { isImagePath, isDataUrlImage } from '../core/images.js';
import { exists, readFile, writeFile, mkdir } from '../core/vfs.js';
import { fitSize, parseSizeInput } from '../core/imgresize.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-imgresize fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <select class="fx-input fx-grow fx-img-select"></select>
    </div>
    <div class="fx-toolbar">
      <input class="fx-input fx-size" value="800x600" size="9" aria-label="Taille max LxH">
      <button class="fe-btn fx-fit">Ajuster</button>
      <button class="fe-btn fx-go">🗜 Redimensionner + enregistrer</button>
      <span class="fx-muted fx-status"></span>
    </div>
    <div class="fx-imgresize-preview"><img alt="aperçu"></div>
  `;
  body.appendChild(app);

  const sel = app.querySelector('.fx-img-select');
  const sizeEl = app.querySelector('.fx-size');
  const status = app.querySelector('.fx-status');
  const img = app.querySelector('.fx-imgresize-preview img');

  let files = [];
  function refresh() {
    files = walkFiles(winCtx.vfs).filter((f) => isImagePath(f.name));
    sel.innerHTML = '';
    if (!files.length) {
      const o = document.createElement('option');
      o.value = '';
      o.textContent = '(aucune image dans le VFS — importez-en via l’Explorateur)';
      sel.appendChild(o);
      return;
    }
    for (const f of files) {
      const o = document.createElement('option');
      o.value = f.path;
      o.textContent = f.path;
      sel.appendChild(o);
    }
    loadPreview();
  }

  function loadPreview() {
    const p = sel.value;
    if (!p || !exists(winCtx.vfs, p)) { img.removeAttribute('src'); return; }
    const content = readFile(winCtx.vfs, p);
    if (isDataUrlImage(content)) img.src = content;
    else { img.removeAttribute('src'); status.textContent = 'contenu non data:image/…'; }
  }

  sel.addEventListener('change', loadPreview);
  app.querySelector('.fx-fit').addEventListener('click', () => {
    if (!img.src || !img.naturalWidth) return;
    try {
      const s = parseSizeInput(sizeEl.value);
      const fit = fitSize(img.naturalWidth, img.naturalHeight, s.w, s.h);
      sizeEl.value = `${fit.w}x${fit.h}`;
    } catch (e) { winCtx.notify(e.message, 'error'); }
  });
  app.querySelector('.fx-go').addEventListener('click', () => {
    const p = sel.value;
    if (!p || !img.src || !img.naturalWidth) { winCtx.notify('Choisissez une image valide', 'error'); return; }
    let s;
    try { s = parseSizeInput(sizeEl.value); } catch (e) { winCtx.notify(e.message, 'error'); return; }
    const canvas = document.createElement('canvas');
    canvas.width = s.w;
    canvas.height = s.h;
    const ctx2d = canvas.getContext('2d');
    ctx2d.drawImage(img, 0, 0, s.w, s.h);
    const out = canvas.toDataURL('image/png');
    try {
      if (!exists(winCtx.vfs, '/Images')) mkdir(winCtx.vfs, '/Images', { recursive: true });
      const name = p.split('/').pop().replace(/\.[^.]+$/, '') + `-${s.w}x${s.h}.png`;
      const outPath = `/Images/${name}`;
      writeFile(winCtx.vfs, outPath, out);
      winCtx.changed();
      status.textContent = `✅ ${outPath} (${img.naturalWidth}×${img.naturalHeight} → ${s.w}×${s.h})`;
      winCtx.notify(`Image enregistrée : ${outPath}`, 'success');
      refresh();
      sel.value = outPath;
      loadPreview();
    } catch (e) { winCtx.notify(e.message, 'error'); }
  });

  refresh();
}
