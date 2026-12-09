// Aliz-OS v1.22.0 — 📸 Photomaton : webcam -> photo PNG dans le VFS (/Photos).
import { writeFile, mkdir, exists, remove, list, readFile, joinPath } from '../core/vfs.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-photobooth fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="fx-title">📸 Photomaton</span>
      <span class="fx-spacer"></span>
      <button class="fe-btn pb-start">▶ Démarrer la caméra</button>
      <button class="fe-btn pb-shot primary" disabled>📷 Photo !</button>
    </div>
    <div class="pb-stage">
      <video class="pb-video" autoplay playsinline muted></video>
      <canvas class="pb-canvas" width="640" height="480" hidden></canvas>
      <div class="pb-placeholder fx-empty">Caméra éteinte — cliquez sur « Démarrer la caméra ».</div>
    </div>
    <div class="pb-film fx-toolbar"><span class="fx-muted">Pellicule :</span> <div class="pb-thumbs fx-grow"></div></div>
  `;
  body.appendChild(app);

  const video = app.querySelector('.pb-video');
  const canvas = app.querySelector('.pb-canvas');
  const placeholder = app.querySelector('.pb-placeholder');
  const startBtn = app.querySelector('.pb-start');
  const shotBtn = app.querySelector('.pb-shot');
  const thumbs = app.querySelector('.pb-thumbs');
  let stream = null;

  function ensurePhotosDir() {
    if (!exists(winCtx.vfs, '/Photos')) mkdir(winCtx.vfs, '/Photos', { recursive: true });
  }

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      video.srcObject = stream;
      placeholder.hidden = true;
      video.hidden = false;
      shotBtn.disabled = false;
      startBtn.textContent = '⏹ Arrêter la caméra';
      winCtx.notify('Caméra démarrée 📸', 'success');
    } catch (err) {
      winCtx.notify(`Caméra indisponible : ${err.message}`, 'error');
    }
  }

  function stop() {
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    video.srcObject = null;
    video.hidden = true;
    placeholder.hidden = false;
    shotBtn.disabled = true;
    startBtn.textContent = '▶ Démarrer la caméra';
  }

  function shoot() {
    if (!stream) return;
    const ctx2d = canvas.getContext('2d');
    ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    ensurePhotosDir();
    const name = `photo-${Date.now().toString(36)}.png`;
    writeFile(winCtx.vfs, joinPath('/Photos', name), dataUrl);
    winCtx.changed();
    winCtx.notify(`Photo enregistrée : /Photos/${name} 📷`, 'save');
    renderThumbs();
  }

  function renderThumbs() {
    thumbs.innerHTML = '';
    if (!exists(winCtx.vfs, '/Photos')) return;
    const files = list(winCtx.vfs, '/Photos').filter((e) => e.type === 'file' && /\.png$/i.test(e.name)).sort((a, b) => (b.modifiedAt || 0) - (a.modifiedAt || 0));
    for (const f of files.slice(0, 12)) {
      const p = joinPath('/Photos', f.name);
      const t = document.createElement('button');
      t.className = 'pb-thumb';
      t.title = `${p} — clic : ouvrir dans la Visionneuse, ✕ : supprimer`;
      try {
        const img = document.createElement('img');
        img.src = readFile(winCtx.vfs, p).slice(0, 200000);
        t.appendChild(img);
      } catch { /* ignore */ }
      const del = document.createElement('span');
      del.className = 'pb-del';
      del.textContent = '✕';
      del.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (window.confirm(`Supprimer ${p} ?`)) { remove(winCtx.vfs, p); winCtx.changed(); renderThumbs(); }
      });
      t.appendChild(del);
      t.addEventListener('click', () => winCtx.openFile(p));
      thumbs.appendChild(t);
    }
  }

  startBtn.addEventListener('click', () => (stream ? stop() : start()));
  shotBtn.addEventListener('click', shoot);

  renderThumbs();
  return () => stop();
}
