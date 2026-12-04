// ---- Labyrinthe (généré, à résoudre) ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, randInt, shuffle } from '../core/gamekit.js';

export function genMaze(cols, rows, rng = Math.random) {
  // backtracker sur grille de cellules impaires
  const w = cols % 2 === 0 ? cols + 1 : cols;
  const h = rows % 2 === 0 ? rows + 1 : rows;
  const grid = Array.from({ length: h }, () => Array(w).fill(1)); // 1 = mur
  const stack = [[1, 1]];
  grid[1][1] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const opts = shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]], rng)
      .filter(([dx, dy]) => {
        const nx = cx + dx * 2, ny = cy + dy * 2;
        return nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && grid[ny][nx] === 1;
      });
    if (!opts.length) { stack.pop(); continue; }
    const [dx, dy] = opts[0];
    grid[cy + dy][cx + dx] = 0;
    grid[cy + dy * 2][cx + dx * 2] = 0;
    stack.push([cx + dx * 2, cy + dy * 2]);
  }
  return grid;
}

export function solvePath(grid, sx, sy, ex, ey) {
  // BFS — renvoie le chemin ou null
  const h = grid.length, w = grid[0].length;
  const prev = new Map();
  const q = [[sx, sy]];
  prev.set(sx + ',' + sy, null);
  while (q.length) {
    const [x, y] = q.shift();
    if (x === ex && y === ey) {
      const path = [];
      let k = x + ',' + y, cur = [x, y];
      while (k) { path.unshift(cur); const p = prev.get(k); k = p ? p[0] + ',' + p[1] : null; cur = p; }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || grid[ny][nx] === 1) continue;
      const k = nx + ',' + ny;
      if (!prev.has(k)) { prev.set(k, [x, y]); q.push([nx, ny]); }
    }
  }
  return null;
}

export function mount(body, winCtx) {
  const COLS = 21, ROWS = 15, CELL = 22;
  const gk = shell(body, {
    title: 'Labyrinthe', icon: '🌀', canvasW: COLS * CELL, canvasH: ROWS * CELL, pad: true,
    hint: 'Flèches / ZQSD / swipe pour aller de 🟢 (départ) à 🏁 (arrivée). R = nouveau labyrinthe.'
  });
  const { ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'maze');
  gk.setBest(best);
  let grid, px, py, startT, running, paused, over, won, moveAcc;

  function newGame() {
    grid = genMaze(COLS, ROWS);
    px = 1; py = 1;
    startT = performance.now();
    running = true; paused = false; over = false; won = false; moveAcc = 0;
    gk.hideOverlay();
    gk.hintEl.innerHTML = 'Flèches / ZQSD / swipe pour aller de 🟢 à 🏁. R = nouveau labyrinthe.';
  }
  function setScore(ms) {
    const s = Math.max(50, Math.round(2000 - ms / 100));
    gk.setScore(s);
    if (s > best) { best = s; gk.setBest(best); saveBest(winCtx, 'maze', best); }
  }
  function win() {
    running = false; over = true; won = true;
    const ms = performance.now() - startT;
    setScore(ms);
    beepSeq([[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.18]]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏁 Labyrinthe résolu !</div>
      <div class="gk-ov-score">Temps <b>${(ms / 1000).toFixed(1)} s</b> · Score <b>${gk.scoreEl.textContent}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Nouveau labyrinthe (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  const DIRMAP = { x: 0, y: -1 };
  let wantDir = null;
  function tryMove(dx, dy) {
    if (grid[py + dy] && grid[py + dy][px + dx] === 0) {
      px += dx; py += dy;
      beep(500 + randInt(80), 0.02, 'triangle', 0.02);
      if (px === COLS - 2 && py === ROWS - 2) win();
    }
  }

  const ctrl = loop((dt) => {
    if (!running || paused) return;
    moveAcc += dt;
    if (wantDir && moveAcc >= 110) {
      moveAcc = 0;
      tryMove(wantDir.x, wantDir.y);
    }
  }, draw);

  function draw() {
    ctx2d.fillStyle = '#070a14';
    ctx2d.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (grid[y][x] === 1) {
          ctx2d.fillStyle = '#1e2a5e';
          ctx2d.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      }
    }
    // départ / arrivée
    ctx2d.font = `${CELL - 6}px sans-serif`;
    ctx2d.textAlign = 'center'; ctx2d.textBaseline = 'middle';
    ctx2d.fillText('🟢', 1.5 * CELL, 1.5 * CELL);
    ctx2d.fillText('🏁', (COLS - 1.5) * CELL, (ROWS - 1.5) * CELL);
    // joueur
    ctx2d.fillStyle = '#4ade80';
    ctx2d.beginPath();
    ctx2d.arc((px + 0.5) * CELL, (py + 0.5) * CELL, CELL * 0.38, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.fillStyle = '#052e16';
    ctx2d.beginPath(); ctx2d.arc((px + 0.5) * CELL + 3, (py + 0.5) * CELL - 2, 2, 0, Math.PI * 2); ctx2d.fill();
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else paused = !paused; return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (ev.key === 'r' || ev.key === 'R') { newGame(); return; }
    if (ev.dir && running && !paused) { wantDir = ev.dir; moveAcc = 999; }
  });
  const offPad = gk.padEl ? (() => {
    const { dpad } = { dpad: null };
    return () => {};
  })() : () => {};
  const offSwipe = swipe(gk.stage, (d) => { if (running && !paused) { wantDir = d; moveAcc = 999; } });
  gk.newBtn.addEventListener('click', newGame);

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🌀 Labyrinthe</div>
    <div class="gk-ov-sub">Trouvez la sortie 🏁 le plus vite possible. Chaque labyrinthe est généré et toujours résoluble.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => { ctrl.stop(); offKeys(); offSwipe(); offPad(); gk.newBtn.removeEventListener('click', newGame); };
}
