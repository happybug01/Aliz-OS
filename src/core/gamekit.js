// ---- gamekit : toolkit commun à tous les jeux d'Aliz-OS ----
// Aucun accès DOM/window au niveau module (importable dans Node pour les tests) :
// tout passe par des fonctions appelées depuis mount().
import { loadJson, saveJson } from './datastore.js';

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---- son (WebAudio, créé paresseusement au premier appui) ----
let actx = null;
export function beep(freq = 440, dur = 0.07, type = 'square', vol = 0.045) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = actx || new AC();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g);
    g.connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + dur + 0.02);
  } catch { /* audio indisponible : tant pis */ }
}
export function beepSeq(notes, gap = 90) {
  notes.forEach((n, i) => setTimeout(() => beep(n[0], n[1] || 0.09, n[2] || 'square'), i * gap));
}

// ---- records (par jeu, dans /.donnees/<id>.json comme les jeux existants) ----
export function loadBest(winCtx, gameId) {
  return Number(loadJson(winCtx.vfs, gameId, { best: 0 }).best) || 0;
}
export function saveBest(winCtx, gameId, best) {
  saveJson(winCtx.vfs, gameId, { best });
  if (winCtx.changed) winCtx.changed();
  reportGame(winCtx, gameId, best); // v1.22.0 : succès (achievements)
  return best;
}

// ---- v1.22.0 : succès (achievements) ----
import { APPS } from './apps.js';
import {
  createStats, sanitizeStats, sanitizeUnlocked,
  recordPlay, recordScore, newlyUnlocked
} from './achievements.js';

export function loadAchievements(winCtx) {
  const raw = loadJson(winCtx.vfs, 'achievements', null) || {};
  return { stats: sanitizeStats(raw.stats), unlocked: sanitizeUnlocked(raw.unlocked) };
}

function totalGameCount() {
  return APPS.filter((a) => a.category === 'Jeux').length;
}

// Enregistre une partie lancée (appelé au montage d'une app Jeux) et/ou un score.
export function reportGame(winCtx, gameId, score) {
  if (!winCtx || !winCtx.vfs || !gameId) return [];
  const data = loadAchievements(winCtx);
  recordPlay(data.stats, gameId);
  if (typeof score === 'number' && Number.isFinite(score)) recordScore(data.stats, gameId, Math.max(0, score));
  const fresh = newlyUnlocked(data.stats, data.unlocked, { totalGames: totalGameCount() });
  if (fresh.length) data.unlocked = [...new Set([...data.unlocked, ...fresh.map((d) => d.id)])];
  saveJson(winCtx.vfs, 'achievements', data);
  if (winCtx.changed) winCtx.changed();
  for (const d of fresh) {
    try { winCtx.notify(`🏆 Succès débloqué : ${d.name} — ${d.desc}`, 'success', 7000); } catch { /* noop */ }
    try { beepSeq([[880, 90], [1174, 90], [1568, 180]]); } catch { /* noop */ }
  }
  return fresh;
}

// ---- coquille d'app de jeu : barre score/record + scène (canvas OU DOM) + overlay + pad + astuce ----
export function shell(body, opts) {
  const {
    title = 'Jeu', icon = '🎮',
    canvasW = 400, canvasH = 400,
    hint = '', pad = false, dom = false, boardCols = null, boardRows = null
  } = opts;
  const app = el('div', 'app-game fx-app');
  app.innerHTML = `
    <div class="fx-toolbar">
      <div class="fx-score gk-title">${icon} ${title}</div>
      <div class="fx-score">Score <b class="gk-score">0</b></div>
      <div class="fx-score">Record <b class="gk-best">0</b></div>
      <span class="fx-spacer"></span>
      <button class="fe-btn gk-pause" title="Pause (P)" type="button">⏸</button>
      <button class="fe-btn gk-new" title="Nouvelle partie (Entrée)" type="button">↺</button>
    </div>
    <div class="gk-stage">${dom ? `<div class="gk-board"${boardCols ? ` style="grid-template-columns:repeat(${boardCols},1fr);grid-template-rows:repeat(${boardRows || boardCols},1fr)"` : ''}></div>` : `<canvas class="gk-canvas" width="${canvasW}" height="${canvasH}"></canvas>`}<div class="gk-overlay" hidden></div></div>
    ${pad ? '<div class="gk-pad"></div>' : ''}
    <div class="fx-muted gk-hint">${hint}</div>
  `;
  body.appendChild(app);
  const stage = app.querySelector('.gk-stage');
  const canvas = app.querySelector('.gk-canvas');
  const board = app.querySelector('.gk-board');
  const overlay = app.querySelector('.gk-overlay');
  const scoreEl = app.querySelector('.gk-score');
  const bestEl = app.querySelector('.gk-best');
  return {
    app, stage, canvas, ctx2d: canvas ? canvas.getContext('2d') : null, board, overlay,
    scoreEl, bestEl, padEl: app.querySelector('.gk-pad'),
    pauseBtn: app.querySelector('.gk-pause'), newBtn: app.querySelector('.gk-new'),
    hintEl: app.querySelector('.gk-hint'),
    setScore(n) { scoreEl.textContent = String(n); },
    setBest(n) { bestEl.textContent = String(n); },
    showOverlay(html) { overlay.innerHTML = html; overlay.hidden = false; },
    hideOverlay() { overlay.hidden = true; overlay.innerHTML = ''; }
  };
}

// ---- clavier : flèches + ZQSD/WASD -> dir, Espace/Entrée -> ok, P/Échap -> pause ----
const DIRKEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  z: [0, -1], Z: [0, -1], s: [0, 1], S: [0, 1], q: [-1, 0], Q: [-1, 0], a: [-1, 0], A: [-1, 0],
  w: [0, -1], W: [0, -1], d: [1, 0], D: [1, 0]
};
export function keys(onKey) {
  const fn = (ev) => {
    const k = ev.key;
    if (DIRKEYS[k]) { ev.preventDefault(); onKey({ dir: { x: DIRKEYS[k][0], y: DIRKEYS[k][1] } }); return; }
    if (k === ' ' || k === 'Enter') { ev.preventDefault(); onKey({ action: 'ok' }); return; }
    if (k === 'p' || k === 'P' || k === 'Escape') { onKey({ action: 'pause' }); return; }
    onKey({ key: k });
  };
  window.addEventListener('keydown', fn);
  return () => window.removeEventListener('keydown', fn);
}

// ---- pavé directionnel tactile (souris + tactile) ----
export function dpad(padEl, { onDir, onOk, okLabel = '●' } = {}) {
  if (!padEl) return () => {};
  padEl.innerHTML = `
    <div class="gk-dpad">
      <span></span><button class="fe-btn gk-m" type="button" data-d="0,-1">▲</button><span></span>
      <button class="fe-btn gk-m" type="button" data-d="-1,0">◀</button>
      <button class="fe-btn gk-m gk-ok" type="button">${okLabel}</button>
      <button class="fe-btn gk-m" type="button" data-d="1,0">▶</button>
      <span></span><button class="fe-btn gk-m" type="button" data-d="0,1">▼</button><span></span>
    </div>`;
  const offs = [];
  padEl.querySelectorAll('[data-d]').forEach((b) => {
    const fn = (ev) => { ev.preventDefault(); const [x, y] = b.dataset.d.split(',').map(Number); onDir && onDir({ x, y }); };
    b.addEventListener('pointerdown', fn);
    offs.push(() => b.removeEventListener('pointerdown', fn));
  });
  const ok = padEl.querySelector('.gk-ok');
  const fnOk = (ev) => { ev.preventDefault(); onOk && onOk(); };
  ok.addEventListener('pointerdown', fnOk);
  offs.push(() => ok.removeEventListener('pointerdown', fnOk));
  return () => offs.forEach((f) => f());
}

// ---- swipe sur la scène (tactile) ----
export function swipe(stage, onDir) {
  let sx = 0, sy = 0, active = false;
  const down = (ev) => { const t = ev.touches ? ev.touches[0] : ev; sx = t.clientX; sy = t.clientY; active = true; };
  const up = (ev) => {
    if (!active) return;
    active = false;
    const t = ev.changedTouches ? ev.changedTouches[0] : ev;
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    onDir(Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) });
  };
  stage.addEventListener('touchstart', down, { passive: true });
  stage.addEventListener('touchend', up, { passive: true });
  return () => { stage.removeEventListener('touchstart', down); stage.removeEventListener('touchend', up); };
}

// ---- boucle de jeu rAF ----
export function loop(update, draw) {
  let raf = 0, last = performance.now(), dead = false;
  function frame(t) {
    if (dead) return;
    const dt = Math.min(120, t - last);
    last = t;
    try { update(dt); } catch (e) { console.error(e); }
    if (draw) { try { draw(); } catch (e) { console.error(e); } }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return { stop() { dead = true; cancelAnimationFrame(raf); } };
}

// ---- divers ----
export function fmtTime(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function randInt(n, rng = Math.random) { return Math.floor(rng() * n); }
export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function pick(arr, rng = Math.random) { return arr[Math.floor(rng() * arr.length)]; }
