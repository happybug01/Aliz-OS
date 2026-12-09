// Aliz-OS v1.23.0 — 🎬 Studio Vidéo : montage multi-pistes + export WebM (MediaRecorder).
import { loadJson, saveJson } from '../core/datastore.js';
import {
  createProject, sanitizeProject, serializeProject, deserializeProject,
  addClip, removeClip, moveClip, trimClip, splitClip, getClip, totalDuration,
  framePlan, fmtTimecode, nextClipId
} from '../core/videoedit.js';
import { mkdir, exists, writeFile, joinPath } from '../core/vfs.js';
import { downloadBytes } from '../ui/saveui.js';

const PX_MIN = 8, PX_MAX = 120;

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-videostudio fx-app';
  app.innerHTML = `
    <div class="fx-toolbar vs-top">
      <input class="fx-input vs-name" maxlength="60" aria-label="Nom du projet" />
      <button class="fe-btn vs-new" title="Nouveau projet">🆕</button>
      <button class="fe-btn vs-import">⬆ Importer média</button>
      <button class="fe-btn vs-addtext" title="Ajouter un texte superposé sur la piste Textes">🔤 ＋ Texte</button>
      <span class="fx-spacer"></span>
      <button class="fe-btn vs-play primary" title="Lecture / pause (Espace)">▶</button>
      <span class="vs-time ck-mono">00:00.00 / 00:00.00</span>
      <label class="fx-muted">zoom <input type="range" class="vs-zoom" min="${PX_MIN}" max="${PX_MAX}" value="40"></label>
      <button class="fe-btn vs-export" title="Exporter en WebM">🎬 Export WebM</button>
    </div>
    <div class="vs-preview-wrap"><canvas class="vs-preview" width="640" height="360"></canvas></div>
    <div class="vs-inspector fx-toolbar" hidden></div>
    <div class="vs-timeline" tabindex="0">
      <div class="vs-ruler"></div>
      <div class="vs-tracks"></div>
    </div>
    <div class="vs-status fx-muted"></div>
  `;
  body.appendChild(app);

  let project = sanitizeProject(loadJson(winCtx.vfs, 'videostudio', null));
  let pxPerSec = 40;
  let t = 0;
  let playing = false;
  let selectedId = null;
  let raf = null;
  let lastTs = 0;
  const assets = new Map(); // src -> { el, kind, dur }

  const canvas = app.querySelector('.vs-preview');
  const ctx2d = canvas.getContext('2d');
  const timelineEl = app.querySelector('.vs-timeline');
  const rulerEl = app.querySelector('.vs-ruler');
  const tracksEl = app.querySelector('.vs-tracks');
  const inspector = app.querySelector('.vs-inspector');
  const statusEl = app.querySelector('.vs-status');
  const timeEl = app.querySelector('.vs-time');

  canvas.width = project.w;
  canvas.height = project.h;
  app.querySelector('.vs-name').value = project.name;

  function persist() {
    // saveJson sérialise déjà en JSON : on stocke l'objet, pas la chaîne déjà sérialisée (sinon double encodage)
    saveJson(winCtx.vfs, 'videostudio', JSON.parse(serializeProject(project)));
    winCtx.changed();
  }

  function status(msg) { statusEl.textContent = msg; }

  // ---------- assets média ----------
  function assetFor(src, kind) {
    if (assets.has(src)) return assets.get(src);
    let el;
    if (kind === 'video') {
      el = document.createElement('video');
      el.src = src; el.preload = 'auto'; el.muted = false;
    } else if (kind === 'audio') {
      el = document.createElement('audio');
      el.src = src; el.preload = 'auto';
    } else {
      el = new Image();
      el.src = src;
    }
    const a = { el, kind, dur: kind === 'image' ? 3 : 0 };
    if (kind === 'video' || kind === 'audio') {
      el.addEventListener('loadedmetadata', () => { a.dur = el.duration || 0; });
    }
    assets.set(src, a);
    return a;
  }

  // ---------- rendu d'une frame ----------
  function renderFrame(time) {
    ctx2d.globalAlpha = 1;
    ctx2d.fillStyle = '#000';
    ctx2d.fillRect(0, 0, canvas.width, canvas.height);
    for (const op of framePlan(project, time)) {
      ctx2d.globalAlpha = op.alpha;
      if (op.kind === 'text') {
        ctx2d.fillStyle = op.style.color;
        ctx2d.font = `bold ${op.style.size}px system-ui`;
        ctx2d.textAlign = 'center';
        ctx2d.textBaseline = 'middle';
        ctx2d.fillText(op.text || '', op.style.x, op.style.y);
      } else if (op.kind === 'video' || op.kind === 'image') {
        const a = op.src ? assetFor(op.src, op.kind === 'video' ? 'video' : 'image') : null;
        if (!a) continue;
        const el = a.el;
        if (op.kind === 'video') {
          if (Math.abs(el.currentTime - op.srcTime) > 0.2) { try { el.currentTime = op.srcTime; } catch { /* noop */ } }
          if (el.readyState >= 2) ctx2d.drawImage(el, 0, 0, canvas.width, canvas.height);
        } else if (el.complete && el.naturalWidth) {
          ctx2d.drawImage(el, 0, 0, canvas.width, canvas.height);
        }
      }
    }
    ctx2d.globalAlpha = 1;
  }

  function syncMediaPlayback(time, play) {
    for (const op of framePlan(project, time)) {
      if (op.kind !== 'video' && op.kind !== 'audio') continue;
      const a = op.src ? assetFor(op.src, op.kind) : null;
      if (!a) continue;
      const el = a.el;
      try { el.volume = op.volume ?? 1; } catch { /* noop */ }
      if (Math.abs(el.currentTime - op.srcTime) > 0.25) { try { el.currentTime = op.srcTime; } catch { /* noop */ } }
      if (play) { el.play?.().catch(() => {}); } else { el.pause?.(); }
    }
    // pause les médias hors champ
    for (const [src, a] of assets) {
      if (a.kind !== 'video' && a.kind !== 'audio') continue;
      const active = framePlan(project, time).some((op) => op.src === src && (op.kind === 'video' || op.kind === 'audio'));
      if (!active) { try { a.el.pause(); } catch { /* noop */ } }
    }
  }

  function setPlaying(p) {
    playing = p;
    app.querySelector('.vs-play').textContent = p ? '⏸' : '▶';
    if (p) {
      lastTs = performance.now();
      const step = (ts) => {
        const dt = (ts - lastTs) / 1000;
        lastTs = ts;
        t += dt;
        const dur = totalDuration(project);
        if (t >= dur) { t = dur; setPlaying(false); }
        renderFrame(t);
        syncMediaPlayback(t, true);
        updateTime();
        renderTimelineCursor();
        if (playing) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    } else {
      cancelAnimationFrame(raf);
      syncMediaPlayback(t, false);
      renderFrame(t);
    }
  }

  function updateTime() {
    timeEl.textContent = `${fmtTimecode(t, project.fps)} / ${fmtTimecode(totalDuration(project), project.fps)}`;
  }

  // ---------- timeline ----------
  function trackEnd(trackId) {
    const track = project.tracks.find((x) => x.id === trackId);
    return track.clips.reduce((m, c) => Math.max(m, c.start + c.dur), 0);
  }

  function renderTimeline() {
    const dur = Math.max(totalDuration(project), 10);
    const width = Math.ceil(dur * pxPerSec) + 80;
    rulerEl.style.width = width + 'px';
    rulerEl.innerHTML = '';
    for (let s = 0; s <= dur; s++) {
      const mark = document.createElement('span');
      mark.className = 'vs-tick' + (s % 5 === 0 ? ' major' : '');
      mark.style.left = s * pxPerSec + 'px';
      mark.textContent = s % 5 === 0 ? `${s}s` : '';
      rulerEl.appendChild(mark);
    }
    tracksEl.innerHTML = '';
    tracksEl.style.width = width + 'px';
    for (const track of project.tracks) {
      const row = document.createElement('div');
      row.className = 'vs-track';
      row.dataset.trackId = track.id;
      row.style.height = '54px';
      row.innerHTML = `<span class="vs-track-label">${track.kind === 'video' ? '🎞' : track.kind === 'audio' ? '🔊' : '🔤'} ${track.label}</span><div class="vs-track-lane"></div>`;
      const lane = row.querySelector('.vs-track-lane');
      lane.style.width = width + 'px';
      for (const c of track.clips) {
        const el = document.createElement('div');
        el.className = `vs-clip kind-${c.kind}` + (c.id === selectedId ? ' selected' : '');
        el.dataset.clipId = c.id;
        el.style.left = c.start * pxPerSec + 'px';
        el.style.width = Math.max(6, c.dur * pxPerSec) + 'px';
        el.textContent = c.kind === 'text' ? (c.text || 'Texte') : (c.src.split('/').pop() || c.kind);
        el.title = `${c.kind} — ${fmtTimecode(c.start)} → ${fmtTimecode(c.start + c.dur)} (dur ${c.dur}s, in ${c.in}s)`;
        // sélection
        el.addEventListener('pointerdown', (ev) => {
          if (ev.button !== 0) return;
          selectedId = c.id;
          renderInspector();
          renderTimeline();
          // drag horizontal
          const startX = ev.clientX;
          const origStart = c.start;
          let moved = false;
          const mv = (e2) => {
            const dx = (e2.clientX - startX) / pxPerSec;
            if (Math.abs(dx) > 0.05) moved = true;
            if (moved) {
              moveClip(project, c.id, origStart + dx);
              el.style.left = getClip(project, c.id).start * pxPerSec + 'px';
            }
          };
          const up = () => {
            window.removeEventListener('pointermove', mv);
            window.removeEventListener('pointerup', up);
            if (moved) { persist(); renderTimeline(); renderInspector(); }
          };
          window.addEventListener('pointermove', mv);
          window.addEventListener('pointerup', up);
          ev.stopPropagation();
        });
        el.addEventListener('dblclick', (ev) => {
          ev.stopPropagation();
          const rect = el.getBoundingClientRect();
          const at = c.dur * (ev.clientX - rect.left) / Math.max(1, rect.width);
          splitClip(project, c.id, at);
          persist();
          renderTimeline();
          status(`Clip découpé en 2 ✂️`);
        });
        el.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (window.confirm(`Supprimer ce clip (${c.kind}) ?`)) {
            removeClip(project, c.id);
            if (selectedId === c.id) selectedId = null;
            persist();
            renderTimeline();
            renderInspector();
          }
        });
        lane.appendChild(el);
      }
      tracksEl.appendChild(row);
    }
    renderTimelineCursor();
  }

  let cursorEl = null;
  function renderTimelineCursor() {
    if (!cursorEl) {
      cursorEl = document.createElement('div');
      cursorEl.className = 'vs-cursor';
      tracksEl.appendChild(cursorEl);
    }
    cursorEl.style.left = t * pxPerSec + 'px';
  }

  // clic sur la timeline = déplacer la tête de lecture
  timelineEl.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest('.vs-clip') || ev.target.closest('.vs-track-label')) return;
    const rect = tracksEl.getBoundingClientRect();
    t = Math.max(0, (ev.clientX - rect.left) / pxPerSec);
    if (t > totalDuration(project)) t = totalDuration(project);
    renderFrame(t);
    updateTime();
    renderTimelineCursor();
  });

  // ---------- inspecteur du clip sélectionné ----------
  function renderInspector() {
    const c = selectedId ? getClip(project, selectedId) : null;
    if (!c) { inspector.hidden = true; return; }
    inspector.hidden = false;
    inspector.innerHTML = '';
    const mkNum = (label, value, cb) => {
      const l = document.createElement('label');
      l.className = 'fx-muted au-kv';
      l.textContent = label;
      const i = document.createElement('input');
      i.type = 'number';
      i.step = '0.1';
      i.min = '0';
      i.value = value;
      i.className = 'fx-input au-num';
      i.addEventListener('change', () => { cb(Number(i.value)); persist(); renderTimeline(); renderInspector(); });
      l.appendChild(i);
      inspector.appendChild(l);
    };
    const title = document.createElement('b');
    title.textContent = `${c.kind === 'text' ? '🔤' : c.kind === 'audio' ? '🔊' : '🎞'} ${c.kind}`;
    inspector.appendChild(title);
    mkNum('début (s)', c.start, (v) => { moveClip(project, c.id, v); });
    mkNum('durée (s)', c.dur, (v) => { trimClip(project, c.id, { dur: v }); });
    mkNum('entrée src (s)', c.in, (v) => { trimClip(project, c.id, { in: v }); });
    if (c.kind !== 'text') {
      const s = document.createElement('span');
      s.className = 'fx-muted';
      s.textContent = c.src || '(aucune source)';
      inspector.appendChild(s);
      mkNum('volume', c.volume, (v) => { c.volume = Math.max(0, Math.min(1, v)); });
    } else {
      const ti = document.createElement('input');
      ti.className = 'fx-input au-text';
      ti.value = c.text;
      ti.placeholder = 'Texte superposé';
      ti.maxLength = 200;
      ti.addEventListener('input', () => { c.text = ti.value; persist(); renderTimeline(); });
      inspector.appendChild(ti);
      const col = document.createElement('input');
      col.type = 'color';
      col.value = c.style.color;
      col.title = 'Couleur du texte';
      col.addEventListener('input', () => { c.style.color = col.value; persist(); });
      inspector.appendChild(col);
      mkNum('taille', c.style.size, (v) => { c.style.size = Math.max(8, Math.min(200, v)); persist(); });
    }
  }

  // ---------- toolbar ----------
  app.querySelector('.vs-name').addEventListener('input', (ev) => { project.name = ev.target.value; persist(); });
  app.querySelector('.vs-new').addEventListener('click', () => {
    if (!window.confirm('Nouveau projet ? Le projet actuel sera remplacé.')) return;
    project = createProject();
    t = 0; selectedId = null;
    canvas.width = project.w; canvas.height = project.h;
    app.querySelector('.vs-name').value = project.name;
    persist(); renderTimeline(); renderInspector(); renderFrame(0); updateTime();
    status('Nouveau projet');
  });
  app.querySelector('.vs-play').addEventListener('click', () => {
    if (!playing && t >= totalDuration(project)) t = 0;
    setPlaying(!playing);
  });
  app.querySelector('.vs-zoom').addEventListener('input', (ev) => { pxPerSec = Number(ev.target.value); renderTimeline(); });
  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
      ev.preventDefault();
      setPlaying(!playing);
    }
  });

  // ---------- import média ----------
  app.querySelector('.vs-import').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*,audio/*,image/*';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      if (!exists(winCtx.vfs, '/Videos')) mkdir(winCtx.vfs, '/Videos', { recursive: true });
      const dataUrl = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      const path = joinPath('/Videos', file.name.replace(/[^\w.-]/g, '_'));
      writeFile(winCtx.vfs, path, String(dataUrl));
      const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'image';
      const trackId = kind === 'audio' ? 't-audio' : 't-video';
      // durée réelle si média temporel
      let dur = kind === 'image' ? 3 : 5;
      try {
        const probe = kind === 'image' ? new Image() : document.createElement(kind === 'audio' ? 'audio' : 'video');
        probe.src = String(dataUrl);
        if (kind !== 'image') {
          await new Promise((res) => {
            probe.addEventListener('loadedmetadata', () => { dur = probe.duration || dur; res(); }, { once: true });
            setTimeout(res, 2500);
          });
        }
      } catch { /* garde la durée par défaut */ }
      const clip = addClip(project, trackId, { start: trackEnd(trackId), dur, src: path, in: 0, kind });
      persist();
      renderTimeline();
      selectedId = clip.id;
      renderInspector();
      status(`Média importé : ${file.name} (${kind}, ${dur.toFixed(1)}s)`);
      winCtx.notify(`🎞️ ${file.name} ajouté à la piste ${kind === 'audio' ? 'Audio' : 'Vidéo'}`, 'success');
      winCtx.emit?.('file-created', { path });
    };
    input.click();
  });

  // ---------- ajouter un texte superposé ----------
  app.querySelector('.vs-addtext').addEventListener('click', () => {
    const text = window.prompt('Texte superposé :', 'Titre');
    if (text === null) return;
    const clip = addClip(project, 't-text', {
      start: trackEnd('t-text'),
      dur: 3,
      kind: 'text',
      text: text || 'Texte',
      style: { color: '#ffffff', size: 48, x: Math.round(project.w / 2), y: Math.round(project.h / 2) }
    });
    selectedId = clip.id;
    persist();
    renderTimeline();
    renderInspector();
    status(`Texte ajouté : « ${clip.text} »`);
  });

  // ---------- export WebM ----------
  app.querySelector('.vs-export').addEventListener('click', async () => {
    const dur = totalDuration(project);
    if (dur <= 0) { winCtx.notify('Timeline vide — importez un média d’abord.', 'error'); return; }
    const btn = app.querySelector('.vs-export');
    btn.disabled = true;
    try {
      const out = document.createElement('canvas');
      out.width = project.w; out.height = project.h;
      const octx = out.getContext('2d');
      const stream = out.captureStream(project.fps);
      // audio : mix via WebAudio si des pistes audio/vidéo existent
      let audioCtx = null;
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const dest = audioCtx.createMediaStreamDestination();
        for (const [src] of assets) {
          const a = assets.get(src);
          if (a.kind === 'video' || a.kind === 'audio') {
            try {
              const srcNode = audioCtx.createMediaElementSource(a.el);
              srcNode.connect(dest);
            } catch { /* élément déjà connecté ailleurs */ }
          }
        }
        if (dest.stream.getAudioTracks().length) stream.addTrack(dest.stream.getAudioTracks()[0]);
      } catch { audioCtx = null; }
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      const done = new Promise((res) => { rec.onstop = res; });
      rec.start(250);
      status('Export en cours…');
      const t0 = performance.now();
      await new Promise((resolve) => {
        const step = () => {
          const now = (performance.now() - t0) / 1000;
          t = Math.min(dur, now);
          // rendu frame
          octx.globalAlpha = 1;
          octx.fillStyle = '#000';
          octx.fillRect(0, 0, out.width, out.height);
          for (const op of framePlan(project, t)) {
            octx.globalAlpha = op.alpha;
            if (op.kind === 'text') {
              octx.fillStyle = op.style.color;
              octx.font = `bold ${op.style.size}px system-ui`;
              octx.textAlign = 'center'; octx.textBaseline = 'middle';
              octx.fillText(op.text || '', op.style.x, op.style.y);
            } else if (op.kind === 'video' || op.kind === 'image') {
              const a = op.src ? assetFor(op.src, op.kind === 'video' ? 'video' : 'image') : null;
              if (!a) continue;
              const el = a.el;
              if (op.kind === 'video') {
                if (Math.abs(el.currentTime - op.srcTime) > 0.2) { try { el.currentTime = op.srcTime; } catch { /* noop */ } }
                if (el.readyState >= 2) octx.drawImage(el, 0, 0, out.width, out.height);
                el.play?.().catch(() => {});
              } else if (el.complete && el.naturalWidth) octx.drawImage(el, 0, 0, out.width, out.height);
            }
          }
          octx.globalAlpha = 1;
          status(`Export en cours… ${fmtTimecode(t, project.fps)} / ${fmtTimecode(dur, project.fps)}`);
          if (t < dur) requestAnimationFrame(step);
          else {
            for (const [, a] of assets) { try { if (a.kind === 'video' || a.kind === 'audio') a.el.pause(); } catch { /* noop */ } }
            rec.stop();
            resolve();
          }
        };
        requestAnimationFrame(step);
      });
      await done;
      try { audioCtx && audioCtx.close(); } catch { /* noop */ }
      const blob = new Blob(chunks, { type: 'video/webm' });
      const name = `${(project.name || 'video').replace(/[^\w-]+/g, '_')}-${Date.now().toString(36)}.webm`;
      downloadBytes(name, new Uint8Array(await blob.arrayBuffer()), 'video/webm');
      winCtx.notify(`🎬 Vidéo exportée : ${name} (${(blob.size / 1048576).toFixed(1)} Mo)`, 'save', 8000);
      status(`Export terminé : ${name}`);
    } catch (err) {
      winCtx.notify(`Export impossible : ${err.message}`, 'error');
      status('Export annulé');
    } finally {
      btn.disabled = false;
      t = 0;
      renderFrame(0);
      updateTime();
      renderTimelineCursor();
    }
  });

  // ---------- init ----------
  renderTimeline();
  renderInspector();
  renderFrame(0);
  updateTime();
  status(`${project.tracks.reduce((s, x) => s + x.clips.length, 0)} clip(s) — double-clic sur un clip pour le couper, clic droit pour supprimer, glissez pour déplacer.`);
  winCtx.setTitle(`🎬 ${project.name}`);
  return () => { cancelAnimationFrame(raf); setPlaying(false); };
}
