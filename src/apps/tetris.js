// ---- Tetris ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, clamp } from '../core/gamekit.js';

export const COLS = 10, ROWS = 20, CELL = 24;
export const PIECES = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
  O: [[1, 1], [1, 1]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]]
};
export const COLORS = { I: '#22d3ee', J: '#818cf8', L: '#fb923c', O: '#facc15', S: '#34d399', T: '#c084fc', Z: '#fb7185' };

export function rotateMatrix(m) {
  const n = m.length;
  const r = Array.from({ length: n }, () => Array(n).fill(0));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) r[x][n - 1 - y] = m[y][x];
  return r;
}
export function makePiece(type, x, y, rot = 0) {
  let m = PIECES[type].map((r) => r.slice());
  for (let i = 0; i < rot; i++) m = rotateMatrix(m);
  return { type, m, x, y };
}
export function collides(grid, p) {
  for (let y = 0; y < p.m.length; y++) {
    for (let x = 0; x < p.m[y].length; x++) {
      if (!p.m[y][x]) continue;
      const gx = p.x + x, gy = p.y + y;
      if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
      if (gy >= 0 && grid[gy][gx]) return true;
    }
  }
  return false;
}
export function merge(grid, p) {
  const g = grid.map((r) => r.slice());
  for (let y = 0; y < p.m.length; y++) {
    for (let x = 0; x < p.m[y].length; x++) {
      if (p.m[y][x] && p.y + y >= 0) g[p.y + y][p.x + x] = p.type;
    }
  }
  return g;
}
export function clearLines(grid) {
  const kept = grid.filter((row) => row.some((c) => !c));
  const n = ROWS - kept.length;
  while (kept.length < ROWS) kept.unshift(Array(COLS).fill(0));
  return { grid: kept, n };
}
const TYPES = Object.keys(PIECES);
const LINE_SCORES = [0, 40, 100, 300, 1200];

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Tetris', icon: '🧊', canvasW: COLS * CELL + 110, canvasH: ROWS * CELL, pad: true,
    hint: '←/→ déplacer · ↑/Z tourner · ↓ descente rapide · Espace = chute libre. P = pause.'
  });
  const { ctx2d, overlay } = gk;
  const W = COLS * CELL + 110, H = ROWS * CELL;
  let best = loadBest(winCtx, 'tetris');
  gk.setBest(best);
  let grid, piece, next, score, lines, level, dropMs, acc, running, paused, over;

  function newGame() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    score = 0; lines = 0; level = 1; dropMs = 700; acc = 0;
    next = TYPES[Math.floor(Math.random() * TYPES.length)];
    spawn();
    running = true; paused = false; over = false;
    gk.hideOverlay(); gk.setScore(0);
  }
  function spawn() {
    piece = makePiece(next, Math.floor(COLS / 2) - 2, 0);
    next = TYPES[Math.floor(Math.random() * TYPES.length)];
    if (collides(grid, piece)) { over = true; running = false; gameOver(); }
  }
  function setScore() {
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'tetris', best); }
  }
  function gameOver() {
    beepSeq([[330, 0.15, 'sawtooth'], [220, 0.3, 'sawtooth']]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">💥 Partie terminée</div>
      <div class="gk-ov-score">Score <b>${score}</b> · ${lines} lignes · niveau ${level} · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }
  function lock() {
    grid = merge(grid, piece);
    const r = clearLines(grid);
    grid = r.grid;
    if (r.n > 0) {
      lines += r.n;
      score += LINE_SCORES[r.n] * level;
      level = Math.floor(lines / 10) + 1;
      dropMs = Math.max(90, 700 - (level - 1) * 60);
      beepSeq([[523, 0.05], [659, 0.05], [784, 0.08]]);
      setScore();
    }
    spawn();
  }
  function movePiece(dx, dy) {
    const p = { ...piece, x: piece.x + dx, y: piece.y + dy };
    if (!collides(grid, p)) { piece = p; return true; }
    return false;
  }
  function rotatePiece() {
    const p = makePiece(piece.type, piece.x, piece.y, 0);
    // essaie la rotation, puis un « kick » latéral
    let m = piece.m;
    m = rotateMatrix(m);
    for (const kick of [0, -1, 1, -2, 2]) {
      const np = { ...piece, m, x: piece.x + kick };
      if (!collides(grid, np)) { piece = np; beep(660, 0.04, 'triangle'); return; }
    }
  }
  function hardDrop() {
    let d = 0;
    while (movePiece(0, 1)) d++;
    score += d * 2;
    lock();
  }

  const ctrl = loop((dt) => {
    if (!running || paused) return;
    acc += dt;
    while (acc >= dropMs) {
      acc -= dropMs;
      if (!movePiece(0, 1)) { lock(); break; }
    }
  }, draw);

  function draw() {
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.fillRect(0, 0, W, H);
    ctx2d.strokeStyle = 'rgba(255,255,255,.05)';
    for (let x = 1; x < COLS; x++) { ctx2d.beginPath(); ctx2d.moveTo(x * CELL, 0); ctx2d.lineTo(x * CELL, H); ctx2d.stroke(); }
    for (let y = 1; y < ROWS; y++) { ctx2d.beginPath(); ctx2d.moveTo(0, y * CELL); ctx2d.lineTo(COLS * CELL, y * CELL); ctx2d.stroke(); }
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (grid[y][x]) drawCell(x, y, COLORS[grid[y][x]]);
      }
    }
    if (piece) {
      for (let y = 0; y < piece.m.length; y++) {
        for (let x = 0; x < piece.m[y].length; x++) {
          if (piece.m[y][x] && piece.y + y >= 0) drawCell(piece.x + x, piece.y + y, COLORS[piece.type]);
        }
      }
    }
    // panneau latéral : suivant + score
    ctx2d.fillStyle = 'rgba(255,255,255,.04)';
    ctx2d.fillRect(COLS * CELL + 6, 0, 104, H);
    ctx2d.fillStyle = '#e5e7eb';
    ctx2d.font = '12px sans-serif';
    ctx2d.textAlign = 'center';
    ctx2d.fillText('SUIVANT', COLS * CELL + 58, 24);
    if (next) {
      const m = PIECES[next];
      const off = m.length > 2 ? 12 : 24;
      for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m[y].length; x++) {
          if (m[y][x]) {
            ctx2d.fillStyle = COLORS[next];
            ctx2d.fillRect(COLS * CELL + off + x * 16, 36 + y * 16, 14, 14);
          }
        }
      }
    }
    ctx2d.fillStyle = '#9ca3af';
    ctx2d.fillText(`Niveau ${level}`, COLS * CELL + 58, 120);
    ctx2d.fillText(`${lines} lignes`, COLS * CELL + 58, 140);
  }
  function drawCell(x, y, color) {
    ctx2d.fillStyle = color;
    ctx2d.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    ctx2d.fillStyle = 'rgba(255,255,255,.25)';
    ctx2d.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, 4);
  }

  const offKeys = keys((ev) => {
    if (!running) { if (ev.action === 'ok') newGame(); return; }
    if (ev.action === 'pause') { paused = !paused; return; }
    if (paused) return;
    if (ev.action === 'ok') { hardDrop(); return; }
    if (!ev.dir) return;
    if (ev.dir.x !== 0) { if (movePiece(ev.dir.x, 0)) beep(440, 0.03, 'triangle'); }
    else if (ev.dir.y > 0) { movePiece(0, 1); acc = 0; }
    else rotatePiece();
  });
  const offPad = gk.padEl ? (function () {
    gk.padEl.innerHTML = `<div class="gk-row">
      <button class="fe-btn gk-m" type="button" data-a="left">◀</button>
      <button class="fe-btn gk-m" type="button" data-a="rot">🔄</button>
      <button class="fe-btn gk-m" type="button" data-a="right">▶</button>
      <button class="fe-btn gk-m" type="button" data-a="down">▼</button>
      <button class="fe-btn gk-m" type="button" data-a="drop">⤓</button>
    </div>`;
    const map = { left: () => movePiece(-1, 0), right: () => movePiece(1, 0), rot: rotatePiece, down: () => { movePiece(0, 1); acc = 0; }, drop: hardDrop };
    const fns = [];
    gk.padEl.querySelectorAll('[data-a]').forEach((b) => {
      const fn = (ev) => { ev.preventDefault(); if (running && !paused) map[b.dataset.a](); };
      b.addEventListener('pointerdown', fn);
      fns.push(() => b.removeEventListener('pointerdown', fn));
    });
    return () => fns.forEach((f) => f());
  })() : () => {};
  gk.newBtn.addEventListener('click', newGame);

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🧊 Tetris</div>
    <div class="gk-ov-sub">Empilez les pièces, faites des lignes. Le niveau monte tous les 10 lignes.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => { ctrl.stop(); offKeys(); offPad(); gk.newBtn.removeEventListener('click', newGame); };
}
