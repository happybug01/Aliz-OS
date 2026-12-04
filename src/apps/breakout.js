// ---- Casse-briques (Breakout) ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, clamp } from '../core/gamekit.js';

const W = 400, H = 480, PADDLE_W = 68, PADDLE_H = 12, BALL_R = 6;
const BRICK_ROWS = 5, BRICK_COLS = 8;

export function launchAngle(hit) { // hit ∈ [-1, 1] -> angle en radians depuis la verticale
  return clamp(hit, -1, 1) * (Math.PI / 3);
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Casse-briques', icon: '🧱', canvasW: W, canvasH: H,
    hint: 'Souris / tactile / ← → pour déplacer la raquette. Espace = lancer la balle. P = pause.'
  });
  const { canvas, ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'breakout');
  gk.setBest(best);
  let paddle, ball, bricks, lives, score, running, paused, over, stuck;

  function newGame() {
    paddle = { x: W / 2 - PADDLE_W / 2, y: H - 26, w: PADDLE_W };
    ball = { x: W / 2, y: H - 40, vx: 0, vy: 0, stuck: true };
    bricks = [];
    const bw = (W - 40) / BRICK_COLS;
    const colors = ['#fb7185', '#fb923c', '#facc15', '#34d399', '#22d3ee'];
    for (let r = 0; r < BRICK_ROWS; r++) {
      for (let c = 0; c < BRICK_COLS; c++) bricks.push({ x: 20 + c * bw, y: 46 + r * 22, w: bw - 4, h: 18, color: colors[r], alive: true });
    }
    lives = 3; score = 0; stuck = true; running = true; paused = false; over = false;
    gk.hideOverlay(); gk.setScore(0);
  }
  function setScore() {
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'breakout', best); }
  }
  function launch() {
    if (!stuck) return;
    stuck = false;
    const a = (Math.random() - 0.5) * 0.6;
    const sp = 240;
    ball.vx = Math.sin(a) * sp;
    ball.vy = -Math.cos(a) * sp;
    beep(520, 0.06, 'triangle');
  }
  function gameOver(win) {
    running = false; over = true;
    if (win) beepSeq([[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.15]]);
    else beepSeq([[392, 0.12, 'sawtooth'], [262, 0.25, 'sawtooth']]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${win ? '🏆 Toutes les briques !' : '💥 Partie terminée'}</div>
      <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  function step(dt) {
    if (!running || paused) return;
    if (stuck) { ball.x = paddle.x + paddle.w / 2; ball.y = paddle.y - BALL_R - 1; return; }
    const sp = Math.hypot(ball.vx, ball.vy) || 240;
    const n = Math.max(1, Math.ceil((sp * dt / 1000) / (BALL_R / 2)));
    for (let i = 0; i < n; i++) {
      ball.x += (ball.vx * dt / 1000) / n;
      ball.y += (ball.vy * dt / 1000) / n;
      if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); beep(300, 0.03, 'square'); }
      if (ball.x > W - BALL_R) { ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx); beep(300, 0.03, 'square'); }
      if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); beep(300, 0.03, 'square'); }
      // raquette
      if (ball.vy > 0 && ball.y + BALL_R >= paddle.y && ball.y + BALL_R <= paddle.y + PADDLE_H + 6 &&
          ball.x >= paddle.x - BALL_R && ball.x <= paddle.x + paddle.w + BALL_R) {
        const hit = clamp((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -1, 1);
        const a = launchAngle(hit);
        const cur = Math.min(460, sp + 6);
        ball.vx = Math.sin(a) * cur;
        ball.vy = -Math.cos(a) * cur;
        ball.y = paddle.y - BALL_R;
        beep(620, 0.04, 'triangle');
      }
      // briques
      for (const b of bricks) {
        if (!b.alive) continue;
        if (ball.x + BALL_R > b.x && ball.x - BALL_R < b.x + b.w && ball.y + BALL_R > b.y && ball.y - BALL_R < b.y + b.h) {
          b.alive = false;
          score += 10;
          setScore();
          beep(760, 0.05, 'triangle');
          ball.vy = -ball.vy;
          break;
        }
      }
    }
    if (ball.y > H + BALL_R) {
      lives--;
      beep(180, 0.2, 'sawtooth');
      if (lives <= 0) { setScore(); gameOver(false); return; }
      stuck = true;
      ball.vx = ball.vy = 0;
    }
    if (bricks.every((b) => !b.alive)) { setScore(); gameOver(true); }
  }

  function draw() {
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.fillRect(0, 0, W, H);
    for (const b of bricks) {
      if (!b.alive) continue;
      ctx2d.fillStyle = b.color;
      ctx2d.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx2d.fillStyle = '#e5e7eb';
    ctx2d.fillRect(paddle.x, paddle.y, paddle.w, PADDLE_H);
    ctx2d.beginPath(); ctx2d.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx2d.fillStyle = '#fff'; ctx2d.fill();
    ctx2d.fillStyle = '#9ca3af';
    ctx2d.font = '12px sans-serif';
    ctx2d.textAlign = 'left';
    ctx2d.fillText(`Vies ${'♥'.repeat(Math.max(0, lives))}`, 10, 20);
  }

  const ctrl = loop(step, draw);
  const keySpeed = 320;
  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else if (stuck) launch(); else { paused = !paused; } return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (ev.dir && running && !paused) paddle.x = clamp(paddle.x + ev.dir.x * keySpeed * 0.016, 0, W - paddle.w);
  });
  const move = (clientX) => {
    const r = canvas.getBoundingClientRect();
    paddle.x = clamp((clientX - r.left) * (W / r.width) - paddle.w / 2, 0, W - paddle.w);
  };
  const onMove = (ev) => { if (running && !paused) move(ev.clientX); };
  const onTouch = (ev) => { if (ev.touches.length && running && !paused) move(ev.touches[0].clientX); };
  const onTap = (ev) => { if (!running) newGame(); else if (stuck) launch(); };
  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('touchmove', onTouch, { passive: true });
  canvas.addEventListener('click', onTap);
  gk.newBtn.addEventListener('click', newGame);

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🧱 Casse-briques</div>
    <div class="gk-ov-sub">3 vies. Souris/tactile/flèches pour la raquette, Espace pour lancer.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => {
    ctrl.stop(); offKeys();
    canvas.removeEventListener('mousemove', onMove);
    canvas.removeEventListener('touchmove', onTouch);
    canvas.removeEventListener('click', onTap);
    gk.newBtn.removeEventListener('click', newGame);
  };
}
