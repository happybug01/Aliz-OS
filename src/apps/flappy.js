// ---- Flappy ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, clamp } from '../core/gamekit.js';

const W = 380, H = 480, BIRD_X = 90, BIRD_R = 12;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Flappy', icon: '🐤', canvasW: W, canvasH: H, pad: true,
    hint: 'Espace / clic / ↑ pour voler. Traversez les tuyaux !'
  });
  const { canvas, ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'flappy');
  gk.setBest(best);
  let bird, pipes, score, running, paused, over, spawnAcc, speed;

  function newGame() {
    bird = { y: H / 2, vy: 0 };
    pipes = [];
    score = 0; spawnAcc = 1200; speed = 150;
    running = true; paused = false; over = false;
    gk.hideOverlay(); gk.setScore(0);
  }
  function flap() {
    bird.vy = -400;
    beep(760, 0.05, 'triangle');
  }
  function setScore() {
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'flappy', best); }
  }
  function gameOver() {
    running = false; over = true;
    beepSeq([[392, 0.1, 'sawtooth'], [262, 0.25, 'sawtooth']]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">💥 Oiseau écrasé</div>
      <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  function step(dt) {
    if (!running || paused) return;
    const d = dt / 1000;
    bird.vy += 1300 * d;
    bird.y += bird.vy * d;
    spawnAcc -= dt;
    if (spawnAcc <= 0) {
      spawnAcc = 1500;
      const gap = 140;
      const top = 40 + Math.random() * (H - 160 - gap);
      pipes.push({ x: W, top, gap, passed: false });
      speed = Math.min(260, speed + 3);
    }
    for (const p of pipes) p.x -= speed * d;
    pipes = pipes.filter((p) => p.x > -60);
    for (const p of pipes) {
      if (!p.passed && p.x + 50 < BIRD_X) { p.passed = true; score++; setScore(); beep(880, 0.07, 'triangle'); }
      // collision tuyau
      if (BIRD_X + BIRD_R > p.x && BIRD_X - BIRD_R < p.x + 50) {
        if (bird.y - BIRD_R < p.top || bird.y + BIRD_R > p.top + p.gap) { gameOver(); return; }
      }
    }
    if (bird.y - BIRD_R < 0) { bird.y = BIRD_R; bird.vy = 0; }
    if (bird.y + BIRD_R > H - 30) { gameOver(); return; }
  }

  function draw() {
    // ciel
    const grad = ctx2d.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0b1030');
    grad.addColorStop(1, '#0b0e1a');
    ctx2d.fillStyle = grad;
    ctx2d.fillRect(0, 0, W, H);
    // sol
    ctx2d.fillStyle = '#1a2233';
    ctx2d.fillRect(0, H - 30, W, 30);
    // tuyaux
    for (const p of pipes) {
      ctx2d.fillStyle = '#22c55e';
      ctx2d.fillRect(p.x, 0, 50, p.top);
      ctx2d.fillRect(p.x, p.top + p.gap, 50, H - p.top - p.gap - 30);
      ctx2d.fillStyle = '#16a34a';
      ctx2d.fillRect(p.x - 3, p.top - 14, 56, 14);
      ctx2d.fillRect(p.x - 3, p.top + p.gap, 56, 14);
    }
    // oiseau
    ctx2d.save();
    ctx2d.translate(BIRD_X, bird.y);
    ctx2d.rotate(clamp(bird.vy / 500, -0.4, 0.9));
    ctx2d.fillStyle = '#facc15';
    ctx2d.beginPath(); ctx2d.arc(0, 0, BIRD_R, 0, Math.PI * 2); ctx2d.fill();
    ctx2d.fillStyle = '#fff';
    ctx2d.beginPath(); ctx2d.arc(5, -4, 4, 0, Math.PI * 2); ctx2d.fill();
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.beginPath(); ctx2d.arc(6, -4, 2, 0, Math.PI * 2); ctx2d.fill();
    ctx2d.fillStyle = '#fb923c';
    ctx2d.beginPath(); ctx2d.moveTo(10, 0); ctx2d.lineTo(18, 2); ctx2d.lineTo(10, 5); ctx2d.closePath(); ctx2d.fill();
    ctx2d.restore();
  }

  const ctrl = loop(step, draw);
  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else if (paused) paused = false; else flap(); return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (ev.dir && ev.dir.y < 0 && running && !paused) flap();
  });
  const onTap = () => { if (!running) newGame(); else if (!paused) flap(); };
  canvas.addEventListener('pointerdown', onTap);
  gk.newBtn.addEventListener('click', newGame);

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🐤 Flappy</div>
    <div class="gk-ov-sub">Espace ou clic pour faire voler l'oiseau entre les tuyaux.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => { ctrl.stop(); offKeys(); canvas.removeEventListener('pointerdown', onTap); gk.newBtn.removeEventListener('click', newGame); };
}
