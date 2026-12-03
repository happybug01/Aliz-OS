import { walkFiles } from '../core/datastore.js';
import { isImagePath, isDataUrlImage } from '../core/images.js';
import { exists, readFile } from '../core/vfs.js';

export function mount(body, winCtx, opts = {}) {
  const app = document.createElement('div');
  app.className = 'app-images fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="fx-muted fx-count"></span>
      <span class="fx-spacer"></span>
      <span class="fx-muted">clic sur une miniature pour l'agrandir · ← → pour naviguer · Échap pour fermer</span>
    </div>
    <div class="fx-img-grid"></div>
    <div class="fx-img-viewer" hidden>
      <div class="fx-toolbar">
        <span class="fx-grow fx-img-name"></span>
        <button class="fe-btn fx-zoom-out">−</button>
        <span class="fx-muted fx-zoom-val">100%</span>
        <button class="fe-btn fx-zoom-in">＋</button>
        <button class="fe-btn fx-prev">‹</button>
        <button class="fe-btn fx-next">›</button>
        <button class="fe-btn fx-close">✕</button>
      </div>
      <div class="fx-img-stage"><img class="fx-img-full" alt=""></div>
    </div>
  `;
  body.appendChild(app);

  const gridEl = app.querySelector('.fx-img-grid');
  const countEl = app.querySelector('.fx-count');
  const viewer = app.querySelector('.fx-img-viewer');
  const full = app.querySelector('.fx-img-full');
  const nameEl = app.querySelector('.fx-img-name');
  const zoomVal = app.querySelector('.fx-zoom-val');

  let images = [];
  let index = -1;
  let zoom = 1;

  function refresh() {
    images = walkFiles(winCtx.vfs).filter((f) => isImagePath(f.name));
    countEl.textContent = `${images.length} image(s) dans le système de fichiers`;
    gridEl.innerHTML = '';
    if (!images.length) {
      const e = document.createElement('div');
      e.className = 'fx-empty';
      e.textContent = 'Aucune image — importez une image via l\'Explorateur (bouton ⬆️ Importer) dans /Images';
      gridEl.appendChild(e);
      return;
    }
    images.forEach((im, i) => {
      const b = document.createElement('button');
      b.className = 'fx-thumb';
      const img = document.createElement('img');
      img.alt = im.name;
      img.loading = 'lazy';
      try {
        const content = readFile(winCtx.vfs, im.path);
        img.src = isDataUrlImage(content) ? content : '';
      } catch { img.src = ''; }
      const cap = document.createElement('span');
      cap.textContent = im.name;
      b.append(img, cap);
      b.addEventListener('click', () => open(i));
      gridEl.appendChild(b);
    });
  }

  function open(i) {
    if (i < 0 || i >= images.length) return;
    index = i;
    zoom = 1;
    viewer.hidden = false;
    render();
  }

  function render() {
    const im = images[index];
    if (!im) return;
    try {
      const content = readFile(winCtx.vfs, im.path);
      full.src = isDataUrlImage(content) ? content : '';
    } catch { full.src = ''; }
    full.style.transform = `scale(${zoom})`;
    zoomVal.textContent = `${Math.round(zoom * 100)}%`;
    nameEl.textContent = `${im.path} (${index + 1}/${images.length})`;
  }

  app.querySelector('.fx-prev').addEventListener('click', () => open((index - 1 + images.length) % images.length));
  app.querySelector('.fx-next').addEventListener('click', () => open((index + 1) % images.length));
  app.querySelector('.fx-close').addEventListener('click', () => { viewer.hidden = true; });
  app.querySelector('.fx-zoom-in').addEventListener('click', () => { zoom = Math.min(4, zoom * 1.25); render(); });
  app.querySelector('.fx-zoom-out').addEventListener('click', () => { zoom = Math.max(0.2, zoom / 1.25); render(); });
  app.addEventListener('keydown', (e) => {
    if (viewer.hidden) return;
    if (e.key === 'Escape') viewer.hidden = true;
    else if (e.key === 'ArrowLeft') app.querySelector('.fx-prev').click();
    else if (e.key === 'ArrowRight') app.querySelector('.fx-next').click();
  });

  refresh();
  if (opts.file && exists(winCtx.vfs, opts.file)) {
    const i = images.findIndex((im) => im.path === opts.file);
    if (i >= 0) open(i);
  }
}
