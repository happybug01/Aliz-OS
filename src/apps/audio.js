import { walkFiles, loadJson } from '../core/datastore.js';
import { isAudioPath, formatDuration, listAudioFiles } from '../core/audio.js';
import { exists, writeFile, mkdir, readFile } from '../core/vfs.js';

export function mount(body, winCtx, opts = {}) {
  const app = document.createElement('div');
  app.className = 'app-audio fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <button class="fe-btn fx-import">⬆️ Importer un fichier audio…</button>
      <span class="fx-muted fx-hint">les fichiers .mp3/.wav/… sont stockés dans /Téléchargements</span>
    </div>
    <div class="fx-list fx-track-list"></div>
    <div class="fx-player" hidden>
      <div class="fx-track-now fx-grow"><strong></strong><span class="fx-muted"></span></div>
      <div class="fx-player-controls">
        <button class="fe-btn fx-prev" title="Précédent">⏮</button>
        <button class="fe-btn fx-play" title="Lecture / pause">▶</button>
        <button class="fe-btn fx-next" title="Suivant">⏭</button>
        <input type="range" class="fx-seek" min="0" max="1000" value="0" aria-label="Progression">
        <span class="fx-muted fx-time">0:00 / 0:00</span>
        <input type="range" class="fx-vol" min="0" max="100" value="80" aria-label="Volume" title="Volume">
      </div>
    </div>
  `;
  body.appendChild(app);

  const listEl = app.querySelector('.fx-track-list');
  const player = app.querySelector('.fx-player');
  const nowEl = app.querySelector('.fx-track-now');
  const playBtn = app.querySelector('.fx-play');
  const seek = app.querySelector('.fx-seek');
  const timeEl = app.querySelector('.fx-time');
  const vol = app.querySelector('.fx-vol');

  const audio = new Audio();
  let tracks = [];
  let index = -1;

  function refresh() {
    const files = walkFiles(winCtx.vfs).filter((f) => isAudioPath(f.name));
    tracks = files.sort((a, b) => a.path.localeCompare(b.path, 'fr'));
    listEl.innerHTML = '';
    if (!tracks.length) {
      const e = document.createElement('div');
      e.className = 'fx-empty';
      e.textContent = 'Aucun fichier audio — importez-en un (⬆️) ou déposez un .mp3 dans /Téléchargements via l\'Explorateur';
      listEl.appendChild(e);
      return;
    }
    tracks.forEach((t, i) => {
      const b = document.createElement('button');
      b.className = 'fx-item fx-track' + (i === index ? ' current' : '');
      b.innerHTML = `<span>🎵</span><span class="fx-grow"></span><span class="fx-muted">${i === index && !audio.paused ? '▶' : ''}</span>`;
      b.querySelector('.fx-grow').textContent = t.path;
      b.addEventListener('click', () => play(i));
      listEl.appendChild(b);
    });
  }

  function play(i) {
    if (i < 0 || i >= tracks.length) return;
    index = i;
    const t = tracks[i];
    let content = '';
    try { content = exists(winCtx.vfs, t.path) ? readFile(winCtx.vfs, t.path) : ''; } catch { content = ''; }
    if (!content.startsWith('data:audio/')) {
      winCtx.notify('Ce fichier ne contient pas de données audio (data:audio/…)', 'error');
      return;
    }
    audio.src = content;
    audio.volume = Number(vol.value) / 100;
    audio.play().catch(() => winCtx.notify('Lecture impossible', 'error'));
    player.hidden = false;
    nowEl.querySelector('strong').textContent = t.name;
    nowEl.querySelector('.fx-muted').textContent = t.path;
    refresh();
  }

  playBtn.addEventListener('click', () => {
    if (index < 0 && tracks.length) { play(0); return; }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  });
  app.querySelector('.fx-prev').addEventListener('click', () => play((index - 1 + tracks.length) % Math.max(1, tracks.length)));
  app.querySelector('.fx-next').addEventListener('click', () => play((index + 1) % Math.max(1, tracks.length)));
  audio.addEventListener('play', () => { playBtn.textContent = '⏸'; });
  audio.addEventListener('pause', () => { playBtn.textContent = '▶'; });
  audio.addEventListener('ended', () => { if (index + 1 < tracks.length) play(index + 1); });
  audio.addEventListener('timeupdate', () => {
    if (audio.duration) {
      seek.value = String(Math.round((audio.currentTime / audio.duration) * 1000));
      timeEl.textContent = `${formatDuration(audio.currentTime)} / ${formatDuration(audio.duration)}`;
    }
  });
  seek.addEventListener('input', () => {
    if (audio.duration) audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
  });
  vol.addEventListener('input', () => { audio.volume = Number(vol.value) / 100; });

  app.querySelector('.fx-import').addEventListener('click', () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'audio/*';
    inp.addEventListener('change', () => {
      const f = inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          if (!exists(winCtx.vfs, '/Téléchargements')) mkdir(winCtx.vfs, '/Téléchargements', { recursive: true });
          writeFile(winCtx.vfs, `/Téléchargements/${f.name}`, String(rd.result));
          winCtx.changed();
          winCtx.notify(`${f.name} importé dans /Téléchargements`, 'success');
          refresh();
          play(tracks.length - 1);
        } catch (err) {
          winCtx.notify(err.message, 'error');
        }
      };
      rd.readAsDataURL(f);
    });
    inp.click();
  });

  if (opts.file && exists(winCtx.vfs, opts.file)) {
    refresh();
    const i = tracks.findIndex((t) => t.path === opts.file);
    if (i >= 0) play(i);
    else refresh();
  } else {
    refresh();
  }
  return () => { audio.pause(); audio.src = ''; };
}
