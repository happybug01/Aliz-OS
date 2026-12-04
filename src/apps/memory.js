// ---- Memory (paires d'emoji) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, shuffle } from '../core/gamekit.js';

const EMOJIS = ['🍎', '🚀', '🎮', '🐱', '🌵', '🚲', '🎸', '🍕'];

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Memory', icon: '🃏', dom: true, boardCols: 4, boardRows: 4,
    hint: 'Cliquez 2 cartes pour les retourner. Trouvez les 8 paires en un minimum de coups !'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'memory');
  gk.setBest(best);
  let cards, open, lock, moves, found, running;

  function newGame() {
    const deck = shuffle([...EMOJIS, ...EMOJIS]);
    cards = deck.map((e, i) => ({ e, id: i, matched: false }));
    open = []; lock = false; moves = 0; found = 0; running = true;
    gk.hideOverlay(); gk.setScore(0);
    render();
  }
  function render() {
    board.innerHTML = '';
    for (const c of cards) {
      const b = document.createElement('button');
      b.className = 'gk-cell gk-card' + (c.matched ? ' hit' : '');
      b.type = 'button';
      b.textContent = c.matched || c.flipped ? c.e : '❓';
      b.dataset.id = c.id;
      b.addEventListener('click', () => flip(c, b));
      board.appendChild(b);
    }
    gk.hintEl.innerHTML = `Coups : <b>${moves}</b> · Paires trouvées : <b>${found}/8</b>`;
  }
  function flip(c, btn) {
    if (!running || lock || c.matched || c.flipped) return;
    c.flipped = true;
    beep(600, 0.04, 'triangle');
    btn.textContent = c.e;
    btn.classList.add('on');
    open.push(c);
    if (open.length === 2) {
      moves++;
      lock = true;
      const [a, b] = open;
      if (a.e === b.e) {
        setTimeout(() => {
          a.matched = b.matched = true; a.flipped = b.flipped = false;
          found++;
          beepSeq([[660, 0.06], [880, 0.08]]);
          open = []; lock = false;
          render();
          if (found === 8) {
            running = false;
            const score = Math.max(100, 800 - moves * 25);
            gk.setScore(score);
            if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'memory', best); }
            beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.18]]);
            gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏆 Toutes les paires !</div>
              <div class="gk-ov-score">${moves} coups · Score <b>${score}</b> · Record <b>${best}</b></div>
              <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
            overlay.querySelector('.gk-replay').addEventListener('click', newGame);
          }
        }, 350);
      } else {
        setTimeout(() => {
          a.flipped = b.flipped = false;
          open = []; lock = false;
          beep(220, 0.08, 'sawtooth');
          render();
        }, 700);
      }
    }
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok' && !running) newGame(); });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🃏 Memory</div>
    <div class="gk-ov-sub">8 paires d'emoji cachées sous 16 cartes.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
