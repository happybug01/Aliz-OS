// ---- Space Invaders ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, clamp, randInt } from '../core/gamekit.js';

const W = 440, H = 420, ROWS_A = 4, COLS_A = 9;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Space Invaders', icon: '👾', canvasW: W, canvasH: H, pad: true,
    hint: '←/→ déplacer le canon · Espace = tirer · P = pause. Protégez les boucliers 🛡️ !'
  });
  const { ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'invaders');
  gk.setBest(best);
  let player, bullets, alienBullets, aliens, alienDir, alienStepMs, alienAcc, shields, score, lives, wave, running, paused, over, fireCd;

  function buildAliens() {
    const arr = [];
    for (let r = 0; r < ROWS_A; r++) {
      for (let c = 0; c < COLS_A; c++) {
        arr.push({ x: 40 + c * 42, y: 60 + r * 34, alive: true, row: r });
      }
    }
    return arr;
  }
  function newGame() {
    player = { x: W / 2 - 14, w: 28 };
    bullets = []; alienBullets = [];
    aliens = buildAliens();
    alienDir = 1; alienStepMs = Math.max(120, 420 - wave * 30); alienAcc = 0; fireCd = 0;
    shields = [];
    for (let i = 0; i < 4; i++) {
      const blocks = [];
      const bx = 50 + i * 100;
      for (let x = 0; x < 5; x++) for (let y = 0; y < 3; y++) blocks.push({ x: bx + x * 7, y: H - 70 + y * 7, hp: 3 });
      shields.push(blocks);
    }
    score = wave === 0 ? 0 : score;
    lives = 3; running = true; paused = false; over = false;
    gk.hideOverlay();
    gk.hintEl.innerHTML = `Vies ${'♥'.repeat(lives)} · Vague ${wave + 1} · Score ${score}`;
    setScore();
  }
  function setScore() {
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'invaders', best); }
  }
  function gameOver(win) {
    running = false; over = true;
    if (win) beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.2]]);
    else beepSeq([[330, 0.15, 'sawtooth'], [220, 0.3, 'sawtooth']]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${win ? '🏆 Terre sauvée !' : '👾 Invasion réussie…'}</div>
      <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', () => { wave = 0; score = 0; newGame(); });
  }

  function alienBounds() {
    let minX = W, maxX = 0, maxY = 0;
    for (const a of aliens) {
      if (!a.alive) continue;
      minX = Math.min(minX, a.x); maxX = Math.max(maxX, a.x + 28); maxY = Math.max(maxY, a.y + 20);
    }
    return { minX, maxX, maxY };
  }

  function step(dt) {
    if (!running || paused) return;
    const d = dt / 1000;
    fireCd = Math.max(0, fireCd - dt);
    // joueur
    player.x = clamp(player.x + keyDir * 300 * d, 4, W - 4 - player.w);
    // tirs joueur
    for (const b of bullets) { b.y -= 380 * d; }
    bullets = bullets.filter((b) => b.y > -10);
    // tirs aliens
    for (const b of alienBullets) { b.y += 200 * d; }
    alienBullets = alienBullets.filter((b) => b.y < H + 10);
    // déplacement aliens (pas à pas)
    alienAcc += dt;
    const aliveCount = aliens.filter((a) => a.alive).length;
    const stepMs = Math.max(60, alienStepMs * (aliveCount / (ROWS_A * COLS_A)));
    while (alienAcc >= stepMs) {
      alienAcc -= stepMs;
      const { minX, maxX, maxY } = alienBounds();
      if (minX <= 6 && alienDir < 0) { alienDir = 1; aliens.forEach((a) => { a.y += 16; }); }
      else if (maxX >= W - 6 && alienDir > 0) { alienDir = -1; aliens.forEach((a) => { a.y += 16; }); }
      else aliens.forEach((a) => { a.x += alienDir * 14; });
      if (maxY + 20 >= H - 90) { gameOver(false); return; }
      // tir alien aléatoire
      if (Math.random() < 0.012 && aliveCount) {
        const shooters = aliens.filter((a) => a.alive);
        const s = shooters[randInt(shooters.length)];
        alienBullets.push({ x: s.x + 14, y: s.y + 22 });
      }
    }
    // collisions balles joueur / aliens
    for (const b of bullets) {
      for (const a of aliens) {
        if (a.alive && b.x > a.x && b.x < a.x + 28 && b.y > a.y && b.y < a.y + 20) {
          a.alive = false; b.y = -99;
          score += (ROWS_A - a.row) * 10 + 10;
          beep(880, 0.05, 'square');
          setScore();
          break;
        }
      }
    }
    bullets = bullets.filter((b) => b.y > -10);
    // balles / boucliers
    for (const b of [...bullets, ...alienBullets]) {
      for (const sh of shields) {
        for (const blk of sh) {
          if (blk.hp > 0 && b.x > blk.x && b.x < blk.x + 7 && b.y > blk.y && b.y < blk.y + 7) {
            blk.hp--;
            b.y = b.y < H / 2 ? -99 : H + 99;
          }
        }
      }
    }
    bullets = bullets.filter((b) => b.y > -10);
    alienBullets = alienBullets.filter((b) => b.y < H + 10);
    // balles aliens / joueur
    for (const b of alienBullets) {
      if (b.x > player.x && b.x < player.x + player.w && b.y > H - 46 && b.y < H - 20) {
        b.y = H + 99;
        lives--;
        beep(160, 0.2, 'sawtooth');
        gk.hintEl.innerHTML = `Vies ${'♥'.repeat(Math.max(0, lives))} · Vague ${wave + 1} · Score ${score}`;
        if (lives <= 0) { gameOver(false); return; }
      }
    }
    alienBullets = alienBullets.filter((b) => b.y < H + 10);
    // vague suivante
    if (aliveCount === 0) { wave++; score += 100; setScore(); newGame(); }
  }

  function fire() {
    if (fireCd > 0 || bullets.length >= 2) return;
    fireCd = 260;
    bullets.push({ x: player.x + player.w / 2, y: H - 48 });
    beep(980, 0.05, 'square');
  }

  function draw() {
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.fillRect(0, 0, W, H);
    // aliens
    for (const a of aliens) {
      if (!a.alive) continue;
      ctx2d.fillStyle = a.row === 0 ? '#c084fc' : a.row < 2 ? '#22d3ee' : '#34d399';
      ctx2d.fillRect(a.x, a.y, 28, 20);
      ctx2d.fillStyle = '#0b0e1a';
      ctx2d.fillRect(a.x + 6, a.y + 6, 4, 4);
      ctx2d.fillRect(a.x + 18, a.y + 6, 4, 4);
    }
    // boucliers
    for (const sh of shields) {
      for (const blk of sh) {
        if (blk.hp <= 0) continue;
        ctx2d.fillStyle = `rgba(74,222,128,${blk.hp / 3})`;
        ctx2d.fillRect(blk.x, blk.y, 7, 7);
      }
    }
    // balles
    ctx2d.fillStyle = '#fff';
    for (const b of bullets) ctx2d.fillRect(b.x - 1.5, b.y - 6, 3, 10);
    ctx2d.fillStyle = '#fb7185';
    for (const b of alienBullets) ctx2d.fillRect(b.x - 1.5, b.y, 3, 10);
    // canon
    ctx2d.fillStyle = '#4ade80';
    ctx2d.fillRect(player.x, H - 44, player.w, 12);
    ctx2d.fillRect(player.x + player.w / 2 - 3, H - 52, 6, 10);
  }

  const ctrl = loop(step, draw);
  let keyDir = 0;
  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) { wave = 0; score = 0; newGame(); } else if (paused) paused = false; else fire(); return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (ev.dir) keyDir = ev.dir.x;
  });
  gk.newBtn.addEventListener('click', () => { wave = 0; score = 0; newGame(); });

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">👾 Space Invaders</div>
    <div class="gk-ov-sub">3 vies, boucliers destructibles, vagues de plus en plus rapides.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  wave = 0; score = 0;
  newGame();
  draw();

  return () => { ctrl.stop(); offKeys(); gk.newBtn.removeEventListener('click', () => {}); };
}
