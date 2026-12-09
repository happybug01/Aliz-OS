// Aliz-OS v1.22.0 — 🖻️ Capture d'écran : getDisplayMedia -> PNG (téléchargé + dans /Captures).
import { writeFile, mkdir, exists, joinPath } from '../core/vfs.js';
import { downloadBytes } from '../ui/saveui.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-screenshot fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="fx-title">🖻️ Capture d'écran</span>
      <span class="fx-spacer"></span>
      <button class="fe-btn ss-btn primary">🖻️ Capturer l'écran</button>
    </div>
    <div class="ss-stage fx-empty">Cliquez sur « Capturer l'écran » puis choisissez l'onglet, la fenêtre ou l'écran entier à capturer.</div>
    <div class="ss-preview" hidden>
      <img class="ss-img" alt="Aperçu de la capture" />
      <div class="fx-toolbar">
        <button class="fe-btn ss-save">💾 Sauvegarder dans /Captures</button>
        <button class="fe-btn ss-dl">⬇ Télécharger le PNG</button>
      </div>
    </div>
  `;
  body.appendChild(app);

  const stage = app.querySelector('.ss-stage');
  const preview = app.querySelector('.ss-preview');
  const img = app.querySelector('.ss-img');
  let lastPng = null;
  let lastName = '';

  app.querySelector('.ss-btn').addEventListener('click', async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      winCtx.notify('Capture d’écran non supportée par ce navigateur.', 'error');
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false });
    } catch (err) {
      winCtx.notify(`Capture annulée ou refusée (${err.name})`, 'info');
      return;
    }
    try {
      const track = stream.getVideoTracks()[0];
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();
      // laisse le temps à la première frame d'arriver
      await new Promise((r) => setTimeout(r, 350));
      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx2d = canvas.getContext('2d');
      ctx2d.drawImage(video, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/png');
      const bin = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
      lastPng = bin;
      lastName = `capture-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      img.src = dataUrl;
      preview.hidden = false;
      stage.hidden = true;
      winCtx.notify(`Capture réalisée (${w}×${h}) 🖻️`, 'success');
    } finally {
      stream.getTracks().forEach((t) => t.stop());
    }
  });

  function saveVfs() {
    if (!lastPng) return;
    if (!exists(winCtx.vfs, '/Captures')) mkdir(winCtx.vfs, '/Captures', { recursive: true });
    const p = joinPath('/Captures', lastName);
    writeFile(winCtx.vfs, p, `data:image/png;base64,${btoa(String.fromCharCode(...lastPng))}`);
    winCtx.changed();
    winCtx.notify(`Capture enregistrée : ${p} 💾`, 'save');
  }

  app.querySelector('.ss-save').addEventListener('click', saveVfs);
  app.querySelector('.ss-dl').addEventListener('click', () => {
    if (!lastPng) return;
    downloadBytes(lastName, lastPng, 'image/png');
    winCtx.notify(`PNG téléchargé : ${lastName} ⬇`, 'success');
  });

  return () => {};
}
