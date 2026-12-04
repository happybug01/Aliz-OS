// ---- Simon (séquence de couleurs + sons) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest } from '../core/gamekit.js';

const PADS = [
  { color: '#22c55e', freq: 329.63 }, // vert
  { color: '#ef4444', freq: 261.63 }, // rouge
  { color: '#eab308', freq: 196.0 },  // jaune
  { color: '#3b82f6', freq: 392.0 }   // bleu
];

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Simon', icon: '🎨', dom: true, boardCols: 2, boardRows: 2,
    hint: 'Regardez la séquence, puis répétez-la en cliquant les 4 pastilles (qui jouent aussi un son). Niveau = longueur de la séquence.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'simon');
  gk.setBest(best);
  let seq, pos, running, accepting, level;

  function newGame() {
    seq = [];
    level = 0;
    running = true;
    gk.hideOverlay();
    render();
    setTimeout(nextRound, 600);
  }
  function render() {
    board.innerHTML = '';
    PADS.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'gk-cell gk-simon';
      b.type = 'button';
      b.dataset.i = i;
      b.style.background = p.color;
      b.style.opacity = '.85';
      b.style.minHeight = '110px';
      b.style.borderRadius = '16px';
      b.addEventListener('pointerdown', () => press(i));
      board.appendChild(b);
    });
    gk.hintEl.innerHTML = `Niveau <b>${level}</b> · Séquence : <b>${seq.length}</b> · Score <b>${gk.scoreEl.textContent}</b>`;
  }
  function flash(i, dur = 320) {
    const b = board.querySelector(`[data-i="${i}"]`);
    if (!b) return;
    b.style.opacity = '1';
    b.style.filter = 'brightness(1.7)';
    beep(PADS[i].freq, dur / 1000, 'sine', 0.08);
    setTimeout(() => { b.style.opacity = '.85'; b.style.filter = ''; }, dur);
  }
  function nextRound() {
    seq.push(Math.floor(Math.random() * 4));
    level = seq.length;
    gk.setScore(level * 10 - 10);
    if (level * 10 - 10 > best) { best = level * 10 - 10; gk.setBest(best); saveBest(winCtx, 'simon', best); }
    render();
    accepting = false;
    let i = 0;
    const iv = setInterval(() => {
      if (i >= seq.length) { clearInterval(iv); accepting = true; pos = 0; return; }
      flash(seq[i], Math.max(180, 340 - level * 12));
      i++;
    }, Math.max(320, 620 - level * 25));
  }
  function press(i) {
    if (!running || !accepting) return;
    flash(i, 260);
    if (seq[pos] === i) {
      pos++;
      if (pos === seq.length) { accepting = false; beepSeq([[660, 0.07], [880, 0.1]]); setTimeout(nextRound, 700); }
    } else {
      running = false;
      beepSeq([[330, 0.12, 'sawtooth'], [220, 0.3, 'sawtooth']]);
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">❌ Raté !</div>
        <div class="gk-ov-score">Niveau atteint <b>${level}</b> · Score <b>${gk.scoreEl.textContent}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    }
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok' && !running) newGame();
    if (ev.key && ['1', '2', '3', '4'].includes(ev.key)) press(Number(ev.key) - 1);
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🎨 Simon</div>
    <div class="gk-ov-sub">4 pastilles colorées + sons. La séquence s'allonge à chaque niveau.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
