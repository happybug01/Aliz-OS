// ---- Tape-la-taupe (Whack-a-mole, 30 s) ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

const DURATION = 30000;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Tape-la-taupe', icon: '🔨', dom: true, boardCols: 3, boardRows: 3,
    hint: 'Cliquez la taupe 🐹 quand elle sort ! 30 secondes. Combo x3 = +30.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'whack');
  gk.setBest(best);
  let holes, mole, timeLeft, score, hits, combo, running, paused, spawnT, hideT;

  function newGame() {
    holes = Array(9).fill(false);
    mole = -1; timeLeft = DURATION; score = 0; hits = 0; combo = 0; spawnT = 300; hideT = 0;
    running = true; paused = false;
    gk.hideOverlay(); gk.setScore(0);
    render();
    gk.hintEl.innerHTML = `Temps : <b>30.0</b> s · Combo x<b>0</b>`;
  }
  function render() {
    board.innerHTML = '';
    holes.forEach((_, i) => {
      const c = document.createElement('button');
      c.className = 'gk-cell gk-hole';
      c.type = 'button';
      c.style.minHeight = '86px';
      c.style.fontSize = '38px';
      c.style.background = i === mole ? 'var(--panel-2)' : '#141a2c';
      c.textContent = i === mole ? '🐹' : '';
      c.addEventListener('pointerdown', () => hit(i));
      board.appendChild(c);
    });
  }
  function hit(i) {
    if (!running || paused) return;
    if (i === mole) {
      hits++; combo++;
      const pts = 10 + (combo >= 3 ? 20 : 0);
      score += pts;
      gk.setScore(score);
      if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'whack', best); }
      beep(500 + combo * 60, 0.05, 'triangle');
      mole = -1; holes[i] = false;
      render();
    } else {
      combo = 0;
      beep(180, 0.06, 'sawtooth');
      gk.hintEl.innerHTML = `Temps : <b>${(timeLeft / 1000).toFixed(1)}</b> s · Combo x<b>${combo}</b>`;
    }
  }
  function gameOver() {
    running = false;
    beepSeq([[523, 0.08], [659, 0.08], [784, 0.12]]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">⏱ Terminé !</div>
      <div class="gk-ov-score">${hits} taupes · Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  const ctrl = loop((dt) => {
    if (!running || paused) return;
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; gameOver(); return; }
    gk.hintEl.innerHTML = `Temps : <b>${(timeLeft / 1000).toFixed(1)}</b> s · Combo x<b>${combo}</b>`;
    if (mole >= 0) {
      hideT -= dt;
      if (hideT <= 0) { holes[mole] = false; mole = -1; render(); spawnT = 250 + randInt(500); }
    } else {
      spawnT -= dt;
      if (spawnT <= 0) {
        let i;
        do { i = randInt(9); } while (i === mole);
        mole = i;
        holes[i] = true;
        hideT = Math.max(420, 950 - (DURATION - timeLeft) / 40);
        render();
      }
    }
  }, null);

  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else paused = !paused; return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (ev.key && /^[1-9]$/.test(ev.key)) hit(Number(ev.key) - 1);
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🔨 Tape-la-taupe</div>
    <div class="gk-ov-sub">30 secondes, 9 trous, la taupe va de plus en plus vite.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { ctrl.stop(); offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
