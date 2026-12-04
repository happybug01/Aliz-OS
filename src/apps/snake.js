// ---- Snake v2 : rendu fluide (interpolation entre les pas), vitesse progressive,
// pomme bonus, swipe tactile + pavé directionnel, pause, records. ----
import { createGame, queueDir, step } from '../core/snake.js';
import { shell, keys, dpad, swipe, loop, beep, beepSeq, loadBest, saveBest, clamp } from '../core/gamekit.js';

const COLS = 20, ROWS = 20, SIZE = 400;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Snake', icon: '🐍', canvasW: SIZE, canvasH: SIZE, pad: true,
    hint: 'Flèches / ZQSD / WASD ou swipe / pavé tactile. Espace = pause. Mangez les pommes 🍎 (+10), les ⭐ bonus (+50, avant qu\u2019elle disparaisse). Murs et queue = mort.'
  });
  const { canvas, ctx2d, overlay } = gk;
  const cell = SIZE / COLS;

  let game = createGame(COLS, ROWS);
  let best = loadBest(winCtx, 'snake');
  gk.setBest(best);
  let acc = 0, last = 0, running = false, paused = false, over = false;

  function setScore() {
    gk.setScore(game.score);
    if (game.score > best) { best = game.score; gk.setBest(best); saveBest(winCtx, 'snake', best); }
  }

  function start() {
    game = createGame(COLS, ROWS);
    acc = 0; over = false; paused = false; running = true;
    gk.hideOverlay();
    setScore();
    beepSeq([[523, 0.07], [659, 0.07], [784, 0.1]]);
  }

  function gameOver() {
    over = true; running = false;
    beepSeq([[392, 0.12, 'sawtooth'], [311, 0.12, 'sawtooth'], [233, 0.25, 'sawtooth']]);
    gk.showOverlay(`
      <div class="gk-ov-card">
        <div class="gk-ov-title">${game.won ? '🏆 Grille pleine, bravo !' : '💀 Partie terminée' + (game.deathCause === 'mur' ? ' — mur 🧱' : game.deathCause === 'soi' ? ' — votre queue 🐍' : '')}</div>
        <div class="gk-ov-score">Score <b>${game.score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button>
      </div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', start);
  }

  function togglePause() {
    if (over || !running) return;
    paused = !paused;
    if (paused) {
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">⏸ Pause</div>
        <button class="fe-btn primary gk-resume" type="button">▶ Reprendre (Espace)</button></div>`);
      overlay.querySelector('.gk-resume').addEventListener('click', togglePause);
    } else gk.hideOverlay();
  }

  // --- rendu interpolé entre prev et snake ---
  function lerpPos(i, t) {
    const cur = game.snake[i];
    const prev = game.prev ? game.prev[i] : cur;
    // gère le wrap de la tête quand la queue avance (évite le faux aller-retour)
    let dx = cur.x - prev.x, dy = cur.y - prev.y;
    if (Math.abs(dx) > 1) dx = 0;
    if (Math.abs(dy) > 1) dy = 0;
    return { x: prev.x + dx * t, y: prev.y + dy * t };
  }

  function draw(t) {
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.fillRect(0, 0, SIZE, SIZE);
    ctx2d.strokeStyle = 'rgba(255,255,255,.045)';
    ctx2d.lineWidth = 1;
    for (let i = 1; i < COLS; i++) {
      ctx2d.beginPath(); ctx2d.moveTo(i * cell, 0); ctx2d.lineTo(i * cell, SIZE); ctx2d.stroke();
      ctx2d.beginPath(); ctx2d.moveTo(0, i * cell); ctx2d.lineTo(SIZE, i * cell); ctx2d.stroke();
    }
    // pomme
    if (game.food) {
      const fx = game.food.x * cell + cell / 2, fy = game.food.y * cell + cell / 2;
      const pulse = 1 + Math.sin(performance.now() / 180) * 0.08;
      ctx2d.fillStyle = '#fb7185';
      ctx2d.beginPath(); ctx2d.arc(fx, fy, cell * 0.34 * pulse, 0, Math.PI * 2); ctx2d.fill();
      ctx2d.strokeStyle = '#4ade80'; ctx2d.lineWidth = 2;
      ctx2d.beginPath(); ctx2d.moveTo(fx, fy - cell * 0.3); ctx2d.quadraticCurveTo(fx + 3, fy - cell * 0.5, fx + 5, fy - cell * 0.45); ctx2d.stroke();
    }
    // bonus ⭐ avec anneau de temps restant
    if (game.bonus) {
      const bx = game.bonus.x * cell + cell / 2, by = game.bonus.y * cell + cell / 2;
      ctx2d.fillStyle = '#fbbf24';
      ctx2d.beginPath(); ctx2d.arc(bx, by, cell * 0.32, 0, Math.PI * 2); ctx2d.fill();
      ctx2d.fillStyle = '#92400e';
      ctx2d.font = `${Math.round(cell * 0.5)}px sans-serif`;
      ctx2d.textAlign = 'center'; ctx2d.textBaseline = 'middle';
      ctx2d.fillText('★', bx, by + 1);
      ctx2d.strokeStyle = 'rgba(251,191,36,.7)';
      ctx2d.lineWidth = 2.5;
      ctx2d.beginPath();
      ctx2d.arc(bx, by, cell * 0.44, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2) * clamp(game.bonusTtl / 45, 0, 1));
      ctx2d.stroke();
    }
    // serpent (dégradé tête -> queue)
    for (let i = game.snake.length - 1; i >= 0; i--) {
      const p = lerpPos(i, t);
      const f = 1 - i / (game.snake.length + 6);
      ctx2d.fillStyle = i === 0 ? '#4ade80' : `rgba(52,211,153,${0.35 + 0.65 * f})`;
      const pad = i === 0 ? 1 : 2;
      roundRect(ctx2d, p.x * cell + pad, p.y * cell + pad, cell - pad * 2, cell - pad * 2, i === 0 ? 6 : 4);
      ctx2d.fill();
    }
    // yeux de la tête
    const h = lerpPos(0, t);
    const hx = h.x * cell + cell / 2, hy = h.y * cell + cell / 2;
    const d = game.dir;
    const ex = d.y !== 0 ? 4 : d.x * 3, ey = d.x !== 0 ? 4 : d.y * 3;
    ctx2d.fillStyle = '#052e16';
    ctx2d.beginPath(); ctx2d.arc(hx - ex + d.x * 3, hy - ey + d.y * 3, 2.2, 0, Math.PI * 2); ctx2d.fill();
    ctx2d.beginPath(); ctx2d.arc(hx + ex + d.x * 3, hy + ey + d.y * 3, 2.2, 0, Math.PI * 2); ctx2d.fill();
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  const ctrl = loop((dt) => {
    if (!running || paused) { last = performance.now(); return; }
    acc += dt;
    let guard = 0;
    while (acc >= game.stepMs && guard++ < 8) {
      acc -= game.stepMs;
      const r = step(game);
      if (r.ate) { beep(880, 0.06, 'triangle'); setScore(); }
      if (r.bonus) { beepSeq([[988, 0.06], [1319, 0.09]]); setScore(); }
      if (r.died) { setScore(); gameOver(); break; }
      if (r.won) { setScore(); gameOver(); break; }
    }
  }, (t) => {
    // t = fraction d'interpolation 0..1
    const now = performance.now();
    draw(running && !paused ? clamp(acc / game.stepMs, 0, 1) : 1);
    void now; void t;
  });

  // --- entrées ---
  const offKeys = keys((ev) => {
    if (ev.action === 'ok') {
      if (over || !running) start();
      else togglePause();
      return;
    }
    if (ev.action === 'pause') { togglePause(); return; }
    if (ev.dir && running && !paused && !over) queueDir(game, ev.dir.x, ev.dir.y);
  });
  const offDpad = dpad(gk.padEl, {
    onDir: (d) => { if (running && !paused && !over) queueDir(game, d.x, d.y); },
    onOk: () => { if (over || !running) start(); else togglePause(); }
  });
  const offSwipe = swipe(gk.stage, (d) => { if (running && !paused && !over) queueDir(game, d.x, d.y); });
  gk.newBtn.addEventListener('click', start);
  gk.pauseBtn.addEventListener('click', togglePause);

  // écran d'accueil
  gk.showOverlay(`
    <div class="gk-ov-card">
      <div class="gk-ov-title">🐍 Snake</div>
      <div class="gk-ov-sub">${COLS}×${ROWS} — vitesse progressive, ⭐ bonus, record local.</div>
      <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button>
    </div>`);
  overlay.querySelector('.gk-start').addEventListener('click', start);

  draw(1);

  return () => {
    ctrl.stop();
    offKeys();
    offDpad();
    offSwipe();
    gk.newBtn.removeEventListener('click', start);
    gk.pauseBtn.removeEventListener('click', togglePause);
  };
}
