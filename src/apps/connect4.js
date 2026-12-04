// ---- Puissance 4 (Connect Four) contre l'IA ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

export const CW = 7, CH = 6;

export function dropRow(board, col) {
  for (let r = CH - 1; r >= 0; r--) if (!board[r][col]) return r;
  return -1;
}
export function checkWin(board, p) {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let r = 0; r < CH; r++) {
    for (let c = 0; c < CW; c++) {
      if (board[r][c] !== p) continue;
      for (const [dx, dy] of dirs) {
        let n = 1;
        for (let k = 1; k < 4; k++) {
          const rr = r + dy * k, cc = c + dx * k;
          if (rr < 0 || rr >= CH || cc < 0 || cc >= CW || board[rr][cc] !== p) break;
          n++;
        }
        if (n >= 4) return true;
      }
    }
  }
  return false;
}
export function aiMove(board, ai) {
  const human = ai === 'O' ? 'X' : 'O';
  const cols = [];
  for (let c = 0; c < CW; c++) if (dropRow(board, c) >= 0) cols.push(c);
  if (!cols.length) return -1;
  // 1) gagner si possible
  for (const c of cols) {
    const r = dropRow(board, c);
    board[r][c] = ai;
    const win = checkWin(board, ai);
    board[r][c] = null;
    if (win) return c;
  }
  // 2) bloquer
  for (const c of cols) {
    const r = dropRow(board, c);
    board[r][c] = human;
    const win = checkWin(board, human);
    board[r][c] = null;
    if (win) return c;
  }
  // 3) colonne centrale préférée, sinon aléatoire
  cols.sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3));
  return Math.random() < 0.7 ? cols[0] : cols[randInt(cols.length)];
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Puissance 4', icon: '🔴', dom: true, boardCols: CW, boardRows: CH + 1,
    hint: 'Cliquez une colonne (ou son bouton) pour lâcher un jeton. Vous 🔴, l\'IA 🔵. Alignez 4 !'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'connect4');
  gk.setBest(best);
  let grid, turn, running, score = 0, wins = 0, losses = 0;

  function newGame() {
    grid = Array.from({ length: CH }, () => Array(CW).fill(null));
    turn = 'X';
    running = true;
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    // ligne de boutons de colonnes
    for (let c = 0; c < CW; c++) {
      const b = document.createElement('button');
      b.className = 'gk-cell no-click';
      b.style.minHeight = '26px';
      b.style.fontSize = '13px';
      b.textContent = '▼';
      b.title = 'Colonne ' + (c + 1);
      b.addEventListener('click', () => play(c));
      board.appendChild(b);
    }
    for (let r = 0; r < CH; r++) {
      for (let c = 0; c < CW; c++) {
        const cell = document.createElement('div');
        cell.className = 'gk-cell no-click';
        cell.style.borderRadius = '50%';
        cell.style.fontSize = '22px';
        const v = grid[r][c];
        cell.textContent = v === 'X' ? '🔴' : v === 'O' ? '🔵' : '';
        if (v) cell.style.background = v === 'X' ? 'rgba(248,113,113,.25)' : 'rgba(96,165,250,.25)';
        cell.addEventListener('click', () => play(c));
        board.appendChild(cell);
      }
    }
    gk.hintEl.innerHTML = `🔴 ${wins} — ${losses} 🔵 · Score <b>${score}</b> · Record <b>${best}</b> · Tour : ${turn === 'X' ? '🔴 vous' : '🔵 IA'}`;
  }
  function play(c) {
    if (!running || turn !== 'X') return;
    const r = dropRow(grid, c);
    if (r < 0) { beep(200, 0.06, 'sawtooth'); return; }
    grid[r][c] = 'X';
    beep(700, 0.04, 'triangle');
    let w = checkWin(grid, 'X');
    if (w) return end('X');
    if (grid[0].every(Boolean)) return end('draw');
    turn = 'O';
    render();
    setTimeout(() => {
      if (!running) return;
      const m = aiMove(grid, 'O');
      if (m >= 0) {
        const rr = dropRow(grid, m);
        grid[rr][m] = 'O';
        beep(420, 0.05, 'square');
        if (checkWin(grid, 'O')) return end('O');
        if (grid[0].every(Boolean)) return end('draw');
      }
      turn = 'X';
      render();
    }, 400);
  }
  function end(w) {
    running = false;
    if (w === 'X') { wins++; score += 150; beepSeq([[523, 0.08], [784, 0.12]]); }
    else if (w === 'O') { losses++; score = Math.max(0, score - 60); beepSeq([[330, 0.12, 'sawtooth']]); }
    else { score += 40; beep(660, 0.1, 'triangle'); }
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'connect4', best); }
    render();
    setTimeout(() => {
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${w === 'X' ? '🏆 4 alignés, vous gagnez !' : w === 'O' ? '🤖 L\u2019IA aligne 4' : '🤝 Grille pleine'}</div>
        <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    }, 650);
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok' && !running) newGame();
    if (ev.dir && ev.dir.x !== 0 && running && turn === 'X') colSel = (colSel + (ev.dir.x > 0 ? 1 : CW - 1)) % CW;
    if (ev.dir && ev.dir.y > 0 && running && turn === 'X') play(colSel);
  });
  let colSel = 3;
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🔴 Puissance 4</div>
    <div class="gk-ov-sub">Alignez 4 jetons horizontalement, verticalement ou en diagonale.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
