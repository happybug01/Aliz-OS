// ---- Astéroïdes ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, clamp, randInt } from '../core/gamekit.js';

const W = 440, H = 400;

function makeAsteroid(x, y, r, rng) {
  const pts = [];
  const n = 9 + randInt(4, rng);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.75 + rng() * 0.5);
    pts.push({ a, rr });
  }
  const sp = 30 + rng() * 60;
  const dir = rng() * Math.PI * 2;
  return { x, y, r, pts, vx: Math.cos(dir) * sp, vy: Math.sin(dir) * sp };
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Astéroïdes', icon: '☄️', canvasW: W, canvasH: H, pad: true,
    hint: '←/→ tourner · ↑/Z accélérer · Espace tirer · P pause. 3 vies, les astéroïdes se divisent !'
  });
  const { ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'asteroids');
  gk.setBest(best);
  let ship, bullets, asteroids, score, lives, running, paused, over, invuln, rng;

  function newGame() {
    rng = Math.random;
    ship = { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, cool: 0 };
    bullets = [];
    asteroids = [0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI * 2;
      return makeAsteroid(W / 2 + Math.cos(a) * 150, H / 2 + Math.sin(a) * 120, 34, rng);
    });
    score = 0; lives = 3; invuln = 2000;
    running = true; paused = false; over = false;
    gk.hideOverlay(); setScore();
    gk.hintEl.innerHTML = `Vies ${'♥'.repeat(lives)}`;
  }
  function setScore() {
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'asteroids', best); }
  }
  function gameOver() {
    running = false; over = true;
    beepSeq([[330, 0.15, 'sawtooth'], [220, 0.3, 'sawtooth']]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">💥 Vaisseau détruit</div>
      <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }
  function wrap(o) {
    if (o.x < -40) o.x = W + 40; if (o.x > W + 40) o.x = -40;
    if (o.y < -40) o.y = H + 40; if (o.y > H + 40) o.y = -40;
  }
  function hitShip() {
    if (invuln > 0) return;
    lives--;
    beep(140, 0.25, 'sawtooth');
    gk.hintEl.innerHTML = `Vies ${'♥'.repeat(Math.max(0, lives))}`;
    if (lives <= 0) { gameOver(); return; }
    ship.x = W / 2; ship.y = H / 2; ship.vx = ship.vy = 0; ship.a = -Math.PI / 2;
    invuln = 2500;
  }

  let keyState = { left: false, right: false, up: false };
  function step(dt) {
    if (!running || paused) return;
    const d = dt / 1000;
    if (invuln > 0) invuln -= dt;
    ship.cool = Math.max(0, ship.cool - dt);
    if (keyState.left) ship.a -= 3.4 * d;
    if (keyState.right) ship.a += 3.4 * d;
    if (keyState.up) {
      ship.vx += Math.cos(ship.a) * 190 * d;
      ship.vy += Math.sin(ship.a) * 190 * d;
    }
    ship.vx *= Math.pow(0.4, d); ship.vy *= Math.pow(0.4, d);
    ship.x += ship.vx * d; ship.y += ship.vy * d;
    wrap(ship);
    for (const b of bullets) { b.x += b.vx * d; b.y += b.vy * d; b.ttl -= dt; wrap(b); }
    bullets = bullets.filter((b) => b.ttl > 0);
    for (const a of asteroids) { a.x += a.vx * d; a.y += a.vy * d; wrap(a); }
    // balles / astéroïdes
    for (const b of bullets) {
      for (const a of asteroids) {
        if (a.dead) continue;
        if (Math.hypot(b.x - a.x, b.y - a.y) < a.r) {
          a.dead = true; b.ttl = 0;
          score += a.r > 30 ? 20 : a.r > 16 ? 50 : 100;
          setScore();
          beep(200, 0.08, 'sawtooth');
          if (a.r > 16) {
            for (let i = 0; i < 2; i++) asteroids.push({ ...makeAsteroid(a.x, a.y, a.r / 2, rng), dead: false });
          }
          break;
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead);
    if (!asteroids.length) {
      for (let i = 0; i < 3 + Math.min(3, Math.floor(score / 500)); i++) {
        asteroids.push(makeAsteroid(randInt(W, rng), randInt(H, rng), 34, rng));
      }
    }
    // vaisseau / astéroïdes
    for (const a of asteroids) {
      if (Math.hypot(ship.x - a.x, ship.y - a.y) < a.r + 8) { hitShip(); break; }
    }
  }
  function fire() {
    if (ship.cool > 0 || !running || paused) return;
    ship.cool = 220;
    bullets.push({ x: ship.x + Math.cos(ship.a) * 14, y: ship.y + Math.sin(ship.a) * 14, vx: Math.cos(ship.a) * 420 + ship.vx, vy: Math.sin(ship.a) * 420 + ship.vy, ttl: 900 });
    beep(1100, 0.04, 'square');
  }
  function drawAsteroid(a) {
    ctx2d.strokeStyle = '#9ca3af';
    ctx2d.lineWidth = 1.5;
    ctx2d.beginPath();
    for (let i = 0; i < a.pts.length; i++) {
      const p = a.pts[i];
      const x = a.x + Math.cos(p.a) * p.rr, y = a.y + Math.sin(p.a) * p.rr;
      if (i === 0) ctx2d.moveTo(x, y); else ctx2d.lineTo(x, y);
    }
    ctx2d.closePath(); ctx2d.stroke();
  }
  function draw() {
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.fillRect(0, 0, W, H);
    for (const a of asteroids) drawAsteroid(a);
    ctx2d.fillStyle = '#fff';
    for (const b of bullets) { ctx2d.beginPath(); ctx2d.arc(b.x, b.y, 2, 0, Math.PI * 2); ctx2d.fill(); }
    if (running && (invuln <= 0 || Math.floor(invuln / 120) % 2 === 0)) {
      ctx2d.strokeStyle = '#4ade80';
      ctx2d.lineWidth = 2;
      ctx2d.beginPath();
      ctx2d.moveTo(ship.x + Math.cos(ship.a) * 14, ship.y + Math.sin(ship.a) * 14);
      ctx2d.lineTo(ship.x + Math.cos(ship.a + 2.5) * 10, ship.y + Math.sin(ship.a + 2.5) * 10);
      ctx2d.lineTo(ship.x + Math.cos(ship.a - 2.5) * 10, ship.y + Math.sin(ship.a - 2.5) * 10);
      ctx2d.closePath(); ctx2d.stroke();
    }
  }

  const ctrl = loop(step, draw);
  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else fire(); return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (!ev.dir) return;
    if (ev.dir.x < 0) keyState.left = true;
    else if (ev.dir.x > 0) keyState.right = true;
    else if (ev.dir.y < 0) keyState.up = true;
  });
  window.addEventListener('keyup', keyUp);
  function keyUp(ev) {
    if (ev.key === 'ArrowLeft' || ev.key === 'q' || ev.key === 'Q' || ev.key === 'a' || ev.key === 'A') keyState.left = false;
    if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') keyState.right = false;
    if (ev.key === 'ArrowUp' || ev.key === 'z' || ev.key === 'Z' || ev.key === 'w' || ev.key === 'W') keyState.up = false;
  }
  gk.newBtn.addEventListener('click', newGame);

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">☄️ Astéroïdes</div>
    <div class="gk-ov-sub">Détruisez tous les astéroïdes — ils se divisent en plus petits.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => {
    ctrl.stop(); offKeys();
    window.removeEventListener('keyup', keyUp);
    gk.newBtn.removeEventListener('click', newGame);
  };
}
