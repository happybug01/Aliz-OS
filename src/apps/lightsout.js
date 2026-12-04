// ---- Lights Out (éteindre toutes les lumières) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

export const N = 5;
// bascule la croix centrée en (x,y)
export function toggle(grid, x, y) {
  const g = grid.map((r) => r.slice());
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < N && ny >= 0 && ny < N) g[ny][nx] = !g[ny][nx];
  }
  return g;
}
export function solvedGrid(n = N) {
  const g = Array.from({ length: n }, () => Array(n).fill(false));
  for (let i = 0; i < n * 2; i++) { /* mélange : clics aléatoires depuis l'état résolu */ }
  return g;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Lights Out', icon: '💡', dom: true, boardCols: N, boardRows: N,
    hint: 'Cliquez une case : elle et ses 4 voisines changent d\'état. Éteignez TOUTES les lumières !'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'lightsout');
  gk.setBest(best);
  let grid, moves, running;

  function newGame() {
    // départ = état résolu + N clics aléatoires -> toujours résoluble
    grid = Array.from({ length: N }, () => Array(N).fill(false));
    for (let i = 0; i < N + 3; i++) grid = toggle(grid, randInt(N), randInt(N));
    if (grid.every((r) => r.every((v) => !v))) grid = toggle(grid, 0, 0);
    moves = 0; running = true;
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const c = document.createElement('button');
        c.className = 'gk-cell' + (grid[y][x] ? ' on' : '');
        c.type = 'button';
        c.style.minHeight = '56px';
        c.style.fontSize = '22px';
        c.textContent = grid[y][x] ? '💡' : '';
        c.addEventListener('click', () => play(x, y));
        board.appendChild(c);
      }
    }
    gk.hintEl.innerHTML = `Coups : <b>${moves}</b> · Lumières restantes : <b>${grid.flat().filter(Boolean).length}</b> · Score <b>${gk.scoreEl.textContent}</b>`;
  }
  function play(x, y) {
    if (!running) return;
    grid = toggle(grid, x, y);
    moves++;
    beep(grid[y][x] ? 760 : 440, 0.04, 'triangle');
    render();
    if (grid.every((r) => r.every((v) => !v))) {
      running = false;
      const score = Math.max(50, 600 - moves * 10);
      gk.setScore(score);
      if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'lightsout', best); }
      beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.18]]);
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏆 Toutes les lumières éteintes !</div>
        <div class="gk-ov-score">${moves} coups · Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    }
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok' && !running) newGame(); });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">💡 Lights Out</div>
    <div class="gk-ov-sub">Chaque clic inverse une croix de 5 cases. But : tout éteindre.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
