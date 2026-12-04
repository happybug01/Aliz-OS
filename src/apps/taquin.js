// ---- Taquin 4x4 ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

export function shuffledTiles(n = 16, moves = 200, rng = Math.random) {
  // mélange par déplacements aléatoires depuis la position résolue -> toujours résoluble
  const t = Array.from({ length: n }, (_, i) => (i + 1) % n); // 0 = case vide à la fin
  const size = Math.sqrt(n);
  const emptyAt = () => t.indexOf(0);
  for (let i = 0; i < moves; i++) {
    const e = emptyAt();
    const er = Math.floor(e / size), ec = e % size;
    const opts = [];
    if (er > 0) opts.push(e - size);
    if (er < size - 1) opts.push(e + size);
    if (ec > 0) opts.push(e - 1);
    if (ec < size - 1) opts.push(e + 1);
    const tgt = opts[Math.floor(rng() * opts.length)];
    [t[e], t[tgt]] = [t[tgt], t[e]];
  }
  if (t.every((v, i) => v === (i + 1) % n)) t[0] = n - 1, t[n - 1] = 0; // éviter la grille résolue
  return t;
}
export function isSolved(t) {
  const n = t.length;
  return t.every((v, i) => v === (i + 1) % n);
}

export function mount(body, winCtx) {
  const SIZE = 4, N = SIZE * SIZE;
  const gk = shell(body, {
    title: 'Taquin', icon: '🔢', dom: true, boardCols: SIZE, boardRows: SIZE,
    hint: 'Cliquez une tuile adjacente à la case vide pour la faire glisser. Remettez 1→15 dans l\'ordre !'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'taquin');
  gk.setBest(best);
  let tiles, moves, running;

  function newGame() {
    tiles = shuffledTiles(N, 220);
    moves = 0; running = true;
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    tiles.forEach((v, i) => {
      const c = document.createElement('button');
      c.className = 'gk-cell' + (v === 0 ? ' no-click' : '');
      c.type = 'button';
      c.style.fontSize = '22px';
      c.style.fontWeight = '700';
      c.textContent = v === 0 ? '' : String(v);
      c.style.background = v === 0 ? 'transparent' : (v === i + 1 ? 'rgba(74,222,128,.28)' : 'var(--panel-2)');
      if (v !== 0) c.addEventListener('click', () => slide(i));
      board.appendChild(c);
    });
    gk.hintEl.innerHTML = `Coups : <b>${moves}</b> · Score <b>${gk.scoreEl.textContent}</b>`;
  }
  function slide(i) {
    if (!running) return;
    const e = tiles.indexOf(0);
    const ir = Math.floor(i / SIZE), ic = i % SIZE;
    const er = Math.floor(e / SIZE), ec = e % SIZE;
    if (Math.abs(ir - er) + Math.abs(ic - ec) !== 1) { beep(200, 0.05, 'sawtooth'); return; }
    [tiles[i], tiles[e]] = [tiles[e], tiles[i]];
    moves++;
    beep(550 + randInt(60), 0.03, 'triangle', 0.03);
    render();
    if (isSolved(tiles)) {
      running = false;
      const score = Math.max(50, 1200 - moves * 6);
      gk.setScore(score);
      if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'taquin', best); }
      beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.18]]);
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏆 Taquin résolu !</div>
        <div class="gk-ov-score">${moves} coups · Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    }
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok' && !running) newGame();
    if (!running || !ev.dir) return;
    const e = tiles.indexOf(0);
    const er = Math.floor(e / SIZE), ec = e % SIZE;
    const tr = er - ev.dir.y, tc = ec - ev.dir.x;
    if (tr >= 0 && tr < SIZE && tc >= 0 && tc < SIZE) slide(tr * SIZE + tc);
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🔢 Taquin 4×4</div>
    <div class="gk-ov-sub">Faites glisser les tuiles pour remettre 1 à 15 dans l'ordre.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
