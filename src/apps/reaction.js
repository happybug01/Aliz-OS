// ---- Test de réflexes ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest } from '../core/gamekit.js';

const ROUNDS = 5;

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Réflexes', icon: '⚡', dom: true,
    hint: 'Cliquez/touchez (ou Espace) DÈS que le panneau devient VERT. Trop tôt = pénalité. 5 manches.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'reaction');
  gk.setBest(best);
  let state, round, results, waitT, running;

  function newGame() {
    round = 0; results = []; running = true;
    gk.hideOverlay();
    nextRound();
  }
  function nextRound() {
    state = 'wait';
    waitT = 900 + Math.random() * 2600;
    render();
  }
  function render() {
    board.innerHTML = '';
    const area = document.createElement('button');
    area.type = 'button';
    area.className = 'gk-cell';
    area.id = 'gk-react';
    area.style.cssText = `min-height:220px;font-size:20px;font-weight:700;border-radius:14px;width:100%;background:${state === 'go' ? '#14532d' : state === 'early' ? '#7f1d1d' : '#3f3f46'};color:#fff;border:none;`;
    area.textContent = state === 'go' ? '⚡ CLIQUEZ !' : state === 'early' ? '😬 Trop tôt ! Réessayez (Espace)' : state === 'done' ? `Manche ${round}/${ROUNDS} : ${results[round - 1]} ms` : `Manche ${round + 1}/${ROUNDS} — attendez le VERT…`;
    area.addEventListener('pointerdown', onTap);
    board.appendChild(area);
    const sc = document.createElement('div');
    sc.className = 'gk-row';
    results.forEach((r, i) => {
      const c = document.createElement('span');
      c.className = 'gk-chip';
      c.textContent = `${i + 1}: ${r} ms`;
      sc.appendChild(c);
    });
    board.appendChild(sc);
    gk.hintEl.innerHTML = `Score <b>${gk.scoreEl.textContent}</b> · Record <b>${best}</b> (plus haut = mieux)`;
  }
  function onTap() {
    if (!running) { newGame(); return; }
    if (state === 'wait') {
      state = 'early';
      beep(180, 0.2, 'sawtooth');
      render();
      setTimeout(nextRound, 900);
    } else if (state === 'go') {
      const ms = Math.round(performance.now() - goAt);
      results.push(ms);
      round++;
      beep(900, 0.06, 'triangle');
      if (round >= ROUNDS) return end();
      state = 'done';
      render();
      setTimeout(nextRound, 1100);
    } else if (state === 'early' || state === 'done') {
      // relance la manche
    }
  }
  let goAt = 0;
  function end() {
    running = false;
    state = 'end';
    const avg = Math.round(results.reduce((a, b) => a + b, 0) / results.length);
    const score = results.reduce((a, ms) => a + Math.max(0, 1000 - ms), 0);
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'reaction', best); }
    beepSeq([[523, 0.08], [784, 0.14]]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">⚡ Résultats</div>
      <div class="gk-ov-score">Moyenne <b>${avg} ms</b> (${results.join(', ')} ms) · Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    render();
  }

  const ctrl = loop((dt) => {
    if (!running || state !== 'wait') return;
    waitT -= dt;
    if (waitT <= 0) {
      state = 'go';
      goAt = performance.now();
      beep(1046, 0.12, 'square');
      render();
    }
  }, null);

  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else onTap(); }
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">⚡ Test de réflexes</div>
    <div class="gk-ov-sub">5 manches : cliquez dès que c'est vert. Un clic trop tôt annule la manche.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { ctrl.stop(); offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
