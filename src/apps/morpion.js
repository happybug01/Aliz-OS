// ---- Morpion (Tic-tac-toe) contre l'IA (minimax) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest } from '../core/gamekit.js';

export function winner(b) {
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  for (const [a, c, d] of lines) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  }
  return b.every(Boolean) ? 'draw' : null;
}
export function bestMove(b, ai) {
  // minimax
  const human = ai === 'O' ? 'X' : 'O';
  function score(bd, depth, isMax) {
    const w = winner(bd);
    if (w === ai) return 10 - depth;
    if (w === human) return depth - 10;
    if (w === 'draw') return 0;
    let best = isMax ? -Infinity : Infinity;
    for (let i = 0; i < 9; i++) {
      if (bd[i]) continue;
      bd[i] = isMax ? ai : human;
      best = isMax ? Math.max(best, score(bd, depth + 1, false)) : Math.min(best, score(bd, depth + 1, true));
      bd[i] = null;
    }
    return best;
  }
  let best = -Infinity, move = null;
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = ai;
    const s = score(b, 0, false);
    b[i] = null;
    if (s > best) { best = s; move = i; }
  }
  return move;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Morpion', icon: '❌', dom: true, boardCols: 3, boardRows: 3,
    hint: 'Vous êtes ❌, l\'IA joue ⭕ (minimax, imbattable). Cliquez une case.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'morpion');
  gk.setBest(best);
  let b, turn, running, score = 0, wins = 0, losses = 0, draws = 0;

  function newRound() {
    b = Array(9).fill(null);
    turn = 'X';
    running = true;
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('button');
      cell.className = 'gk-cell';
      cell.type = 'button';
      cell.style.fontSize = '30px';
      cell.textContent = b[i] === 'X' ? '❌' : b[i] === 'O' ? '⭕' : '';
      cell.addEventListener('click', () => play(i));
      board.appendChild(cell);
    }
    gk.hintEl.innerHTML = `❌ ${wins} — ${draws} matchs nuls — ${losses} ⭕ · Score <b>${score}</b> · Record <b>${best}</b>`;
  }
  function end(w) {
    running = false;
    if (w === 'X') { wins++; score += 100; beepSeq([[523, 0.08], [784, 0.12]]); }
    else if (w === 'O') { losses++; score = Math.max(0, score - 40); beepSeq([[330, 0.12, 'sawtooth']]); }
    else { draws++; score += 30; beep(660, 0.1, 'triangle'); }
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'morpion', best); }
    render();
    setTimeout(() => {
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${w === 'X' ? '🏆 Vous gagnez !' : w === 'O' ? '🤖 L\u2019IA gagne' : '🤝 Match nul'}</div>
        <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newRound);
    }, 650);
  }
  function play(i) {
    if (!running || b[i] || turn !== 'X') return;
    b[i] = 'X';
    beep(700, 0.04, 'triangle');
    let w = winner(b);
    if (w) { render(); end(w); return; }
    turn = 'O';
    render();
    setTimeout(() => {
      const m = bestMove(b.slice(), 'O');
      if (m != null) {
        b[m] = 'O';
        beep(420, 0.05, 'square');
        w = winner(b);
        render();
        if (w) end(w);
        else turn = 'X';
      }
    }, 350);
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok' && !running) newRound(); });
  gk.newBtn.addEventListener('click', newRound);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">❌ Morpion</div>
    <div class="gk-ov-sub">Contre une IA minimax. Essayez de faire match nul !</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newRound);
  newRound();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newRound); };
}
