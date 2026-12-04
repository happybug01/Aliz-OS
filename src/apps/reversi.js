// ---- Reversi (Othello) contre l'IA ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

export const N = 8;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function flipsFor(board, r, c, p) {
  if (board[r][c]) return [];
  const o = p === 'X' ? 'O' : 'X';
  const out = [];
  for (const [dx, dy] of DIRS) {
    const line = [];
    let rr = r + dy, cc = c + dx;
    while (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc] === o) {
      line.push([rr, cc]);
      rr += dy; cc += dx;
    }
    if (line.length && rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc] === p) out.push(...line);
  }
  return out;
}
export function validMoves(board, p) {
  const m = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (flipsFor(board, r, c, p).length) m.push([r, c]);
  return m;
}
export function applyMove(board, r, c, p) {
  const flips = flipsFor(board, r, c, p);
  board[r][c] = p;
  for (const [rr, cc] of flips) board[rr][cc] = p;
  return flips.length;
}
export function initialBoard() {
  const b = Array.from({ length: N }, () => Array(N).fill(null));
  b[3][3] = 'O'; b[3][4] = 'X';
  b[4][3] = 'X'; b[4][4] = 'O';
  return b;
}
export function aiMove(board, ai) {
  const moves = validMoves(board, ai);
  if (!moves.length) return null;
  // IA : coup qui retourne le plus de pions (avec un peu d'aléatoire)
  let best = -1, bestMoves = [];
  for (const [r, c] of moves) {
    const f = flipsFor(board, r, c, ai).length;
    if (f > best) { best = f; bestMoves = [[r, c]]; }
    else if (f === best) bestMoves.push([r, c]);
  }
  return bestMoves[randInt(bestMoves.length)];
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Reversi', icon: '⚫', dom: true, boardCols: N, boardRows: N,
    hint: 'Vous ⚫. Cliquez une case valide (point vert) pour poser et retourner les jetons adverses. 2 passes = fin.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'reversi');
  gk.setBest(best);
  let grid, turn, running, passes, score;

  function newGame() {
    grid = initialBoard();
    turn = 'X';
    running = true; passes = 0; score = 0;
    gk.hideOverlay(); gk.setScore(0);
    render();
  }
  function count(p) {
    let n = 0;
    for (const row of grid) for (const v of row) if (v === p) n++;
    return n;
  }
  function render() {
    board.innerHTML = '';
    const moves = validMoves(grid, turn);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const cell = document.createElement('button');
        cell.className = 'gk-cell no-click';
        cell.type = 'button';
        cell.style.borderRadius = '6px';
        cell.style.background = '#14532d';
        const v = grid[r][c];
        cell.textContent = v === 'X' ? '⚫' : v === 'O' ? '⚪' : '';
        const can = moves.some(([mr, mc]) => mr === r && mc === c);
        if (can && turn === 'X') {
          cell.classList.remove('no-click');
          cell.innerHTML = '<span style="color:#4ade80;font-size:12px">●</span>';
          cell.addEventListener('click', () => play(r, c));
        }
        board.appendChild(cell);
      }
    }
    const bx = count('X'), bo = count('O');
    gk.hintEl.innerHTML = `⚫ ${bx} — ${bo} ⚪ · Tour : ${turn === 'X' ? '⚫ vous' : '⚪ IA'}${passes ? ` · passe ${passes}` : ''} · Score <b>${score}</b>`;
  }
  function play(r, c) {
    if (!running || turn !== 'X') return;
    const f = applyMove(grid, r, c, 'X');
    if (!f) return;
    beep(700, 0.05, 'triangle');
    passes = 0;
    if (checkEnd()) return;
    turn = 'O';
    render();
    setTimeout(() => {
      if (!running) return;
      const m = aiMove(grid, 'O');
      if (!m) {
        passes++;
        beep(300, 0.08, 'square');
        if (validMoves(grid, 'X').length === 0) { checkEnd(); return; }
        turn = 'X';
        render();
        return;
      }
      applyMove(grid, m[0], m[1], 'O');
      beep(420, 0.05, 'square');
      if (checkEnd()) return;
      turn = 'X';
      render();
    }, 450);
  }
  function checkEnd() {
    if (validMoves(grid, 'X').length || validMoves(grid, 'O').length) return false;
    running = false;
    const bx = count('X'), bo = count('O');
    let title, pts;
    if (bx > bo) { title = `🏆 Vous gagnez ${bx} — ${bo} !`; pts = 200 + (bx - bo) * 10; }
    else if (bo > bx) { title = `🤖 L\u2019IA gagne ${bo} — ${bx}`; pts = 0; }
    else { title = `🤝 Égalité ${bx} — ${bo}`; pts = 100; }
    score += pts;
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'reversi', best); }
    if (bx > bo) beepSeq([[523, 0.08], [784, 0.12]]); else beepSeq([[330, 0.12, 'sawtooth']]);
    render();
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${title}</div>
      <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    return true;
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok' && !running) newGame(); });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">⚫ Reversi</div>
    <div class="gk-ov-sub">Posez pour retourner les jetons adverses en sandwich. Le plus de jetons à la fin gagne.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
