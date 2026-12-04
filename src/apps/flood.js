// ---- Flood-it (remplir toute la grille d'une couleur) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

export const N = 12, COLORS_N = 6;
export const PALETTE = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7'];

export function floodCells(grid, sx, sy, color) {
  // renvoie l'ensemble des cases qui seraient de `color` après inondation depuis (sx,sy) en remplaçant par `color`
  const target = grid[sy][sx];
  if (target === color) return new Set();
  const seen = new Set();
  const q = [[sx, sy]];
  seen.add(sx + ',' + sy);
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const k = nx + ',' + ny;
      if (!seen.has(k) && grid[ny][nx] === target) { seen.add(k); q.push([nx, ny]); }
    }
  }
  return seen;
}
export function applyFlood(grid, cells, color) {
  const g = grid.map((r) => r.slice());
  for (const k of cells) { const [x, y] = k.split(',').map(Number); g[y][x] = color; }
  return g;
}
export function isFilled(grid) {
  const c = grid[0][0];
  return grid.every((r) => r.every((v) => v === c));
}
export const MAX_MOVES = 25;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Flood-it', icon: '🌊', dom: true, boardCols: N, boardRows: N,
    hint: `Remplissez toute la grille avec UNE couleur en ${MAX_MOVES} coups max. Cliquez une couleur en bas : la zone en haut à gauche s'inonde.`
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'flood');
  gk.setBest(best);
  let grid, moves, running, won;

  function newGame() {
    grid = Array.from({ length: N }, () => Array.from({ length: N }, () => randInt(COLORS_N)));
    grid[0][0] = randInt(COLORS_N);
    moves = 0; running = true; won = false;
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const c = document.createElement('div');
        c.className = 'gk-cell no-click';
        c.style.minHeight = '0';
        c.style.aspectRatio = '1';
        c.style.padding = '0';
        c.style.borderRadius = '3px';
        c.style.background = PALETTE[grid[y][x]];
        c.style.border = 'none';
        board.appendChild(c);
      }
    }
    // palette de couleurs en dessous via hint area : on ajoute une rangée de boutons dans le board? non -> barre dédiée
    let bar = board.parentElement.querySelector('.gk-flood-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'gk-row gk-flood-bar';
      PALETTE.forEach((col, i) => {
        const b = document.createElement('button');
        b.className = 'fe-btn';
        b.type = 'button';
        b.style.cssText = `width:38px;height:38px;border-radius:50%;background:${col};border:2px solid var(--border-strong);padding:0;`;
        b.title = 'Inonder avec cette couleur';
        b.addEventListener('click', () => play(i));
        bar.appendChild(b);
      });
      board.parentElement.insertBefore(bar, board.nextSibling);
      gk._floodBar = bar;
    }
    const filled = floodCells(grid, 0, 0, grid[0][0]).size;
    gk.hintEl.innerHTML = `Coups : <b>${moves}/${MAX_MOVES}</b> · Cases remplies : <b>${filled}/${N * N}</b> · Score <b>${gk.scoreEl.textContent}</b>`;
  }
  function play(color) {
    if (!running || color === grid[0][0]) { if (color === grid[0][0]) beep(200, 0.04, 'sawtooth'); return; }
    const cells = floodCells(grid, 0, 0, color);
    grid = applyFlood(grid, cells, color);
    moves++;
    beep(400 + color * 60, 0.05, 'triangle');
    render();
    if (isFilled(grid)) {
      running = false; won = true;
      const score = Math.max(50, (MAX_MOVES - moves + 1) * 40);
      gk.setScore(score);
      if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'flood', best); }
      beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.18]]);
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏆 Grille remplie en ${moves} coups !</div>
        <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    } else if (moves >= MAX_MOVES) {
      running = false;
      beepSeq([[330, 0.12, 'sawtooth'], [220, 0.3, 'sawtooth']]);
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">⏱ ${MAX_MOVES} coups atteints</div>
        <div class="gk-ov-score">Grille remplie à ${Math.round((floodCells(grid, 0, 0, grid[0][0]).size / (N * N)) * 100)} % · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    }
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok' && !running) newGame();
    if (ev.key && /^[1-6]$/.test(ev.key) && running) play(Number(ev.key) - 1);
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🌊 Flood-it</div>
    <div class="gk-ov-sub">Depuis le coin haut-gauche, inondez toute la grille avec une seule couleur en ≤ ${MAX_MOVES} coups.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => {
    offKeys();
    gk.newBtn.removeEventListener('click', newGame);
    if (gk._floodBar) gk._floodBar.remove();
  };
}
