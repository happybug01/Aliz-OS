// ---- Pong (contre l'IA) ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest, clamp } from '../core/gamekit.js';

const W = 480, H = 320, P_H = 64, P_W = 10, BALL_R = 6, WIN_SCORE = 7;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Pong', icon: '🏓', canvasW: W, canvasH: H, pad: true,
    hint: '↑/↓ (ou Z/S, W/S) pour votre raquette à gauche. Espace = service. Premier à ' + WIN_SCORE + '.'
  });
  const { ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'pong');
  gk.setBest(best);
  let pl, ai, ball, scoreP, scoreA, running, paused, over, serveTimer;

  function newGame() {
    pl = { x: 14, y: H / 2 - P_H / 2 };
    ai = { x: W - 14 - P_W, y: H / 2 - P_H / 2 };
    scoreP = 0; scoreA = 0;
    running = true; paused = false; over = false;
    serveTimer = 900;
    ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    gk.hideOverlay();
    gk.hintEl.innerHTML = `Score — Vous <b>${scoreP}</b> : <b>${scoreA}</b> IA · premier à ${WIN_SCORE}`;
  }
  function serve(dir) {
    const sp = 220;
    const a = (Math.random() - 0.5) * 0.9;
    ball.vx = Math.cos(a) * sp * dir;
    ball.vy = Math.sin(a) * sp;
    ball.x = W / 2; ball.y = H / 2;
    beep(440, 0.06, 'triangle');
  }
  function setScore() {
    const s = scoreP * 100 - scoreA * 60;
    gk.setScore(Math.max(0, s));
    if (s > best) { best = s; gk.setBest(best); saveBest(winCtx, 'pong', best); }
    gk.hintEl.innerHTML = `Score — Vous <b>${scoreP}</b> : <b>${scoreA}</b> IA · premier à ${WIN_SCORE}`;
  }
  function end(win) {
    running = false; over = true;
    if (win) beepSeq([[523, 0.08], [659, 0.08], [784, 0.12], [1047, 0.2]]);
    else beepSeq([[392, 0.12, 'sawtooth'], [262, 0.3, 'sawtooth']]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${win ? '🏆 Vous gagnez !' : '🤖 L\u2019IA gagne'}</div>
      <div class="gk-ov-score">${scoreP} — ${scoreA} · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  function step(dt) {
    if (!running || paused) return;
    const d = dt / 1000;
    if (serveTimer > 0) {
      serveTimer -= dt;
      if (serveTimer <= 0) serve(Math.random() < 0.5 ? -1 : 1);
      return;
    }
    // IA : suit la balle avec vitesse limitée + erreur
    const aiTarget = ball.y - P_H / 2;
    const aiSpeed = 230 + scoreP * 12;
    const diff = aiTarget - ai.y;
    ai.y = clamp(ai.y + clamp(diff, -aiSpeed * d, aiSpeed * d) + (Math.random() - 0.5) * 6, 0, H - P_H);
    // balle
    ball.x += ball.vx * d;
    ball.y += ball.vy * d;
    if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); }
    if (ball.y > H - BALL_R) { ball.y = H - BALL_R; ball.vy = -Math.abs(ball.vy); }
    // raquettes
    for (const [p, isPlayer] of [[pl, true], [ai, false]]) {
      if (ball.x + BALL_R > p.x && ball.x - BALL_R < p.x + P_W && ball.y + BALL_R > p.y && ball.y - BALL_R < p.y + P_H) {
        const hit = clamp((ball.y - (p.y + P_H / 2)) / (P_H / 2), -1, 1);
        const sp = Math.min(480, Math.hypot(ball.vx, ball.vy) + 14);
        const dir = isPlayer ? 1 : -1;
        ball.vx = Math.cos(hit * 1.05) * sp * dir;
        ball.vy = Math.sin(hit * 1.05) * sp;
        ball.x = isPlayer ? p.x + P_W + BALL_R : p.x - BALL_R;
        beep(isPlayer ? 700 : 500, 0.04, 'triangle');
      }
    }
    // points
    if (ball.x < -BALL_R) { scoreA++; setScore(); serveTimer = 900; ball.vx = ball.vy = 0; if (scoreA >= WIN_SCORE) end(false); }
    if (ball.x > W + BALL_R) { scoreP++; setScore(); serveTimer = 900; ball.vx = ball.vy = 0; if (scoreP >= WIN_SCORE) end(true); }
  }

  function draw() {
    ctx2d.fillStyle = '#0b0e1a';
    ctx2d.fillRect(0, 0, W, H);
    ctx2d.strokeStyle = 'rgba(255,255,255,.15)';
    ctx2d.setLineDash([6, 8]);
    ctx2d.beginPath(); ctx2d.moveTo(W / 2, 0); ctx2d.lineTo(W / 2, H); ctx2d.stroke();
    ctx2d.setLineDash([]);
    ctx2d.fillStyle = '#4ade80';
    ctx2d.fillRect(pl.x, pl.y, P_W, P_H);
    ctx2d.fillStyle = '#f87171';
    ctx2d.fillRect(ai.x, ai.y, P_W, P_H);
    ctx2d.beginPath(); ctx2d.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx2d.fillStyle = '#fff'; ctx2d.fill();
    ctx2d.fillStyle = '#9ca3af';
    ctx2d.font = 'bold 26px sans-serif';
    ctx2d.textAlign = 'center';
    ctx2d.fillText(String(scoreP), W / 2 - 40, 36);
    ctx2d.fillText(String(scoreA), W / 2 + 40, 36);
  }

  const ctrl = loop(step, draw);
  let keyDir = 0;
  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else paused = !paused; return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (ev.dir) keyDir = ev.dir.y;
  });
  const offPad = (function () {
    if (!gk.padEl) return () => {};
    const { dpad } = { dpad: null };
    return () => {};
  })();
  // déplacement joueur continu via keyDir dans la boucle
  const moveCtrl = loop(() => {
    if (running && !paused) pl.y = clamp(pl.y + keyDir * 300 * (1 / 60), 0, H - P_H);
  }, null);
  gk.newBtn.addEventListener('click', newGame);

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏓 Pong</div>
    <div class="gk-ov-sub">Vous (vert, gauche) contre l'IA (rouge). Premier à ${WIN_SCORE} points.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => { ctrl.stop(); moveCtrl.stop(); offKeys(); offPad(); gk.newBtn.removeEventListener('click', newGame); };
}
