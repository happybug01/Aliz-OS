// ---- Cibles (aim trainer, 30 s) ----
import { shell, loop, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

const W = 440, H = 360, DURATION = 30000;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Cibles', icon: '🎯', canvasW: W, canvasH: H,
    hint: 'Cliquez/touchez les cibles 🎯 le plus vite possible pendant 30 s. Plus la cible est petite, plus elle rapporte !'
  });
  const { canvas, ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'aim');
  gk.setBest(best);
  let target, timeLeft, score, hits, shots, running, paused, over, spawnT;

  function newGame() {
    score = 0; hits = 0; shots = 0;
    timeLeft = DURATION; spawnT = 0;
    running = true; paused = false; over = false;
    nextTarget(true);
    gk.hideOverlay(); gk.setScore(0);
    gk.hintEl.innerHTML = `Temps restant : <b class="gk-timer">30.0</b> s · Précision : <b class="gk-acc">—</b>`;
  }
  function nextTarget(first) {
    const r = first ? 26 : Math.max(9, 26 - (DURATION - timeLeft) / DURATION * 17);
    target = { x: r + randInt(W - 2 * r), y: r + randInt(H - 2 * r), r, t: 0, ttl: Math.max(600, 1400 - (DURATION - timeLeft) / 20) };
  }
  function setScore() {
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'aim', best); }
  }
  function gameOver() {
    running = false; over = true;
    beepSeq([[523, 0.08], [659, 0.08], [784, 0.12]]);
    const acc = shots ? Math.round((hits / shots) * 100) : 0;
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">⏱ Temps écoulé</div>
      <div class="gk-ov-score">Score <b>${score}</b> · ${hits}/${shots} touches (${acc} %) · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  function step(dt) {
    if (!running || paused) return;
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; gameOver(); return; }
    gk.hintEl.innerHTML = `Temps restant : <b>${(timeLeft / 1000).toFixed(1)}</b> s · Précision : <b>${shots ? Math.round((hits / shots) * 100) + '%' : '—'}</b>`;
    target.t += dt;
    if (target.t >= target.ttl) { target.t = 0; nextTarget(false); }
  }

  function draw() {
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.fillRect(0, 0, W, H);
    if (target) {
      const pulse = 1 + Math.sin(target.t / 60) * 0.06;
      ctx2d.fillStyle = '#ef4444';
      ctx2d.beginPath(); ctx2d.arc(target.x, target.y, target.r * pulse, 0, Math.PI * 2); ctx2d.fill();
      ctx2d.fillStyle = '#fff';
      ctx2d.beginPath(); ctx2d.arc(target.x, target.y, target.r * 0.66 * pulse, 0, Math.PI * 2); ctx2d.fill();
      ctx2d.fillStyle = '#ef4444';
      ctx2d.beginPath(); ctx2d.arc(target.x, target.y, target.r * 0.36 * pulse, 0, Math.PI * 2); ctx2d.fill();
      ctx2d.fillStyle = '#fff';
      ctx2d.beginPath(); ctx2d.arc(target.x, target.y, target.r * 0.14 * pulse, 0, Math.PI * 2); ctx2d.fill();
    }
  }

  function onHit(ev) {
    if (!running || paused || over) return;
    shots++;
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left) * (W / r.width);
    const y = (ev.clientY - r.top) * (H / r.height);
    if (Math.hypot(x - target.x, y - target.y) <= target.r) {
      hits++;
      const pts = Math.round(30 - target.r) + 5;
      score += pts;
      setScore();
      beep(900 + hits * 20, 0.04, 'triangle');
      nextTarget(false);
    } else {
      beep(160, 0.05, 'sawtooth');
    }
  }

  const ctrl = loop(step, draw);
  canvas.addEventListener('pointerdown', onHit);
  gk.newBtn.addEventListener('click', newGame);
  gk.pauseBtn.addEventListener('click', () => { if (running) paused = !paused; });

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🎯 Cibles</div>
    <div class="gk-ov-sub">30 secondes. Touchez un maximum de cibles, de plus en plus petites.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => { ctrl.stop(); canvas.removeEventListener('pointerdown', onHit); gk.newBtn.removeEventListener('click', newGame); };
}
