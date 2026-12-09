// Aliz-OS v1.22.0 — 🎨 Paint : dessin sur canvas, sauvegarde PNG dans le VFS.
import { createDoc, addStroke, undo, clearDoc, serializeDoc, deserializeDoc, drawDoc, PALETTE } from '../core/paint.js';
import { writeFile, readFile, exists, joinPath, mkdir } from '../core/vfs.js';
import { downloadTextFile } from '../ui/saveui.js';
import { walkFiles } from '../core/datastore.js';

export function mount(body, winCtx) {
  const W = 800, H = 500;
  let doc = createDoc(W, H);
  let drawing = false;
  let cur = null;
  let color = PALETTE[0];
  let size = 4;
  let erase = false;

  const app = document.createElement('div');
  app.className = 'app-paint fx-app';
  app.innerHTML = `
    <div class="fx-toolbar paint-tools">
      <div class="paint-palette"></div>
      <label class="paint-size">Taille <input type="range" class="pt-size" min="1" max="40" value="4"> <b class="pt-size-val">4</b></label>
      <button class="fe-btn pt-erase" title="Gomme">🧽 Gomme</button>
      <button class="fe-btn pt-undo" title="Annuler (Ctrl+Z)">↩ Annuler</button>
      <button class="fe-btn pt-clear" title="Tout effacer">🗑 Effacer</button>
      <span class="fx-spacer"></span>
      <select class="pt-open" title="Ouvrir un dessin du VFS"><option value="">Ouvrir…</option></select>
      <button class="fe-btn pt-save">💾 Sauvegarder (PNG)</button>
      <button class="fe-btn pt-dl">⬇ Télécharger</button>
    </div>
    <div class="paint-stage"><canvas class="pt-canvas" width="${W}" height="${H}"></canvas></div>
  `;
  body.appendChild(app);

  const canvas = app.querySelector('.pt-canvas');
  const ctx2d = canvas.getContext('2d');
  const paletteEl = app.querySelector('.paint-palette');

  for (const c of PALETTE) {
    const b = document.createElement('button');
    b.className = 'pt-swatch';
    b.style.background = c;
    b.title = c;
    b.addEventListener('click', () => { color = c; erase = false; syncTools(); });
    paletteEl.appendChild(b);
  }

  function syncTools() {
    app.querySelector('.pt-erase').classList.toggle('current', erase);
    paletteEl.querySelectorAll('.pt-swatch').forEach((s) => s.classList.toggle('current', !erase && s.style.background === color));
  }

  function redraw() { drawDoc(ctx2d, doc); }

  function posOf(ev) {
    const r = canvas.getBoundingClientRect();
    return [Math.round(((ev.clientX - r.left) / r.width) * W), Math.round(((ev.clientY - r.top) / r.height) * H)];
  }

  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    canvas.setPointerCapture(ev.pointerId);
    drawing = true;
    cur = { color, size, erase, points: [posOf(ev)] };
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!drawing || !cur) return;
    const p = posOf(ev);
    const last = cur.points[cur.points.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) return;
    cur.points.push(p);
    // aperçu live
    ctx2d.strokeStyle = cur.erase ? '#ffffff' : cur.color;
    ctx2d.lineWidth = cur.size;
    ctx2d.lineCap = 'round';
    ctx2d.beginPath();
    ctx2d.moveTo(last[0], last[1]);
    ctx2d.lineTo(p[0], p[1]);
    ctx2d.stroke();
  });
  const stop = () => {
    if (!drawing) return;
    drawing = false;
    if (cur && cur.points.length) addStroke(doc, cur);
    cur = null;
  };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);

  app.querySelector('.pt-size').addEventListener('input', (ev) => {
    size = Number(ev.target.value);
    app.querySelector('.pt-size-val').textContent = String(size);
  });
  app.querySelector('.pt-erase').addEventListener('click', () => { erase = !erase; syncTools(); });
  app.querySelector('.pt-undo').addEventListener('click', () => { undo(doc); redraw(); });
  app.querySelector('.pt-clear').addEventListener('click', () => {
    if (window.confirm('Effacer tout le dessin ?')) { clearDoc(doc); redraw(); }
  });

  function refreshOpenList() {
    const sel = app.querySelector('.pt-open');
    const cur0 = sel.value;
    sel.innerHTML = '<option value="">Ouvrir…</option>';
    const files = walkFiles(winCtx.vfs, '/Images').filter((p) => /\.(png|json)$/i.test(p));
    for (const f of files) {
      const o = document.createElement('option');
      o.value = f;
      o.textContent = f;
      sel.appendChild(o);
    }
    sel.value = cur0;
  }

  app.querySelector('.pt-open').addEventListener('change', (ev) => {
    const p = ev.target.value;
    if (!p || !exists(winCtx.vfs, p)) return;
    try {
      const content = readFile(winCtx.vfs, p);
      if (p.endsWith('.json')) {
        doc = deserializeDoc(content, W, H);
      } else if (content.startsWith('data:image/')) {
        const img = new Image();
        img.onload = () => {
          doc = createDoc(W, H);
          // on garde l'image de fond : on la dessine, et on mémorise via un stroke spécial impossible -> on stocke le dataURL
          doc.bg = content;
          redraw();
          ctx2d.drawImage(img, 0, 0, W, H);
        };
        img.src = content;
        return;
      }
      redraw();
      winCtx.notify(`Dessin ouvert : ${p}`, 'success');
    } catch (err) {
      winCtx.notify(`Ouverture impossible : ${err.message}`, 'error');
    }
  });

  function saveToVfs() {
    if (!exists(winCtx.vfs, '/Images')) mkdir(winCtx.vfs, '/Images', { recursive: true });
    const name = `/Images/dessin-${Date.now().toString(36)}.png`;
    const dataUrl = canvas.toDataURL('image/png');
    writeFile(winCtx.vfs, name, dataUrl);
    winCtx.changed();
    winCtx.notify(`Dessin sauvegardé : ${name} 🖼️`, 'save');
    refreshOpenList();
    return name;
  }

  app.querySelector('.pt-save').addEventListener('click', saveToVfs);
  app.querySelector('.pt-dl').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `dessin-${Date.now().toString(36)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    winCtx.notify('PNG téléchargé ⬇', 'success');
  });

  // Ctrl+Z = annuler, Ctrl+S = sauvegarder
  const onKey = (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); undo(doc); redraw(); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); saveToVfs(); }
  };
  window.addEventListener('keydown', onKey);

  syncTools();
  redraw();
  refreshOpenList();
  void serializeDoc;
  return () => window.removeEventListener('keydown', onKey);
}
