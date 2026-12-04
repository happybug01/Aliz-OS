// ---- Runner (saut d'obstacles) ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, clamp, randInt } from '../core/gamekit.js';

const W = 440, H = 240, GROUND = H - 40;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Runner', icon: '🏃', canvasW: W, canvasH: H, pad: true,
    hint: 'Espace / ↑ / clic pour sauter (double saut possible). Évitez les obstacles !'
  });
  const { canvas, ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'runner');
  gk.setBest(best);
  let player, obstacles, speed, dist, score, running, paused, over, spawnAcc, jumps;

  function newGame() {
    player = { y: GROUND - 30, vy: 0, h: 30, w: 24, onGround: true };
    obstacles = [];
    speed = 220; dist = 0; score = 0; spawnAcc = 900; jumps = 0;
    running = true; paused = false; over = false;
    gk.hideOverlay(); gk.setScore(0);
  }
  function jump() {
    if (!running || paused) return;
    if (player.onGround) { player.vy = -560; player.onGround = false; jumps = 1; beep(660, 0.05, 'triangle'); }
    else if (jumps < 2) { player.vy = -480; jumps = 2; beep(760, 0.05, 'triangle'); }
  }
  function setScore() {
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'runner', best); }
  }
  function gameOver() {
    running = false; over = true;
    beepSeq([[330, 0.12, 'sawtooth'], [220, 0.3, 'sawtooth']]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">💥 Course terminée</div>
      <div class="gk-ov-score">Score <b>${score}</b> (${Math.round(dist)} m) · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  function step(dt) {
    if (!running || paused) return;
    const d = dt / 1000;
    speed = Math.min(520, speed + 6 * d);
    dist += speed * d;
    score = Math.floor(dist / 12);
    setScore();
    // physique
    player.vy += 1700 * d;
    player.y += player.vy * d;
    if (player.y >= GROUND - player.h) { player.y = GROUND - player.h; player.vy = 0; player.onGround = true; jumps = 0; }
    // obstacles
    spawnAcc -= dt;
    if (spawnAcc <= 0) {
      spawnAcc = 500 + randInt(700) * (220 / speed);
      const h = 22 + randInt(26);
      obstacles.push({ x: W, y: GROUND - h, w: 16 + randInt(18), h });
    }
    for (const o of obstacles) o.x -= speed * d;
    obstacles = obstacles.filter((o) => o.x + o.w > -10);
    for (const o of obstacles) {
      if (player.x < o.x + o.w && player.x + player.w > o.x && player.y < o.y + o.h && player.y + player.h > o.y) {
        gameOver();
        return;
      }
    }
  }
  let px = 30;
  function draw() {
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.fillRect(0, 0, W, H);
    ctx2d.fillStyle = '#1a2233';
    ctx2d.fillRect(0, GROUND, W, H - GROUND);
    ctx2d.strokeStyle = 'rgba(255,255,255,.2)';
    ctx2d.beginPath(); ctx2d.moveTo(0, GROUND); ctx2d.lineTo(W, GROUND); ctx2d.stroke();
    // obstacles
    ctx2d.fillStyle = '#fb7185';
    for (const o of obstacles) ctx2d.fillRect(o.x, o.y, o.w, o.h);
    // joueur
    ctx2d.fillStyle = '#4ade80';
    ctx2d.fillRect(px, player.y, player.w, player.h);
    ctx2d.fillStyle = '#052e16';
    ctx2d.fillRect(px + player.w - 8, player.y + 6, 4, 4);
  }

  const ctrl = loop(step, draw);
  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else if (paused) paused = false; else jump(); return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (ev.dir && ev.dir.y < 0) jump();
  });
  const onTap = () => { if (!running) newGame(); else jump(); };
  canvas.addEventListener('pointerdown', onTap);
  gk.newBtn.addEventListener('click', newGame);

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏃 Runner</div>
    <div class="gk-ov-sub">Sautez les obstacles (double saut autorisé). La vitesse augmente sans cesse.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => { ctrl.stop(); offKeys(); canvas.removeEventListener('pointerdown', onTap); gk.newBtn.removeEventListener('click', newGame); };
}
