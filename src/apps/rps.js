// ---- Pierre-feuille-ciseaux ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, pick } from '../core/gamekit.js';

export const CHOICES = [
  ['rock', '✊ Pierre'],
  ['paper', '✋ Feuille'],
  ['scissors', '✌️ Ciseaux']
];
export function winnerOf(a, b) {
  if (a === b) return 0;
  if ((a === 'rock' && b === 'scissors') || (a === 'paper' && b === 'rock') || (a === 'scissors' && b === 'paper')) return 1;
  return -1;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Pierre-feuille-ciseaux', icon: '✂️', dom: true,
    hint: '10 manches contre l\'IA. 1/2/3 ou cliquez. Gagné +10, match nul +3.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'rps');
  gk.setBest(best);
  let round, myW, aiW, draws, score, running, last;

  function newGame() {
    round = 0; myW = 0; aiW = 0; draws = 0; score = 0; running = true; last = null;
    gk.hideOverlay(); gk.setScore(0);
    render();
  }
  function render() {
    board.innerHTML = '';
    board.style.display = 'flex';
    board.style.flexDirection = 'column';
    board.style.gap = '10px';
    const status = document.createElement('div');
    status.className = 'gk-ov-score';
    status.style.textAlign = 'center';
    status.innerHTML = last
      ? `Manche ${round}/10 : vous ${last[0]} vs IA ${last[1]} → <b>${last[2] === 1 ? 'gagné +10' : last[2] === 0 ? 'nul +3' : 'perdu'}</b>`
      : `Manche ${round + 1}/10 — à vous de jouer !`;
    board.appendChild(status);
    const row = document.createElement('div');
    row.className = 'gk-row';
    CHOICES.forEach(([key, label], i) => {
      const b = document.createElement('button');
      b.className = 'fe-btn';
      b.type = 'button';
      b.style.cssText = 'font-size:16px;padding:10px 14px;';
      b.textContent = `${label} (${i + 1})`;
      b.addEventListener('click', () => play(key));
      row.appendChild(b);
    });
    board.appendChild(row);
    const sc = document.createElement('div');
    sc.className = 'gk-row';
    for (const [t, v] of [['🏆 Vous', myW], ['🤖 IA', aiW], ['🤝 Nuls', draws]]) {
      const c = document.createElement('span');
      c.className = 'gk-chip';
      c.textContent = `${t} : ${v}`;
      sc.appendChild(c);
    }
    board.appendChild(sc);
    gk.hintEl.innerHTML = `Score <b>${score}</b> · Record <b>${best}</b>`;
  }
  function play(mine) {
    if (!running) return;
    const theirs = pick(CHOICES)[0];
    const w = winnerOf(mine, theirs);
    last = [CHOICES.find((c) => c[0] === mine)[1], CHOICES.find((c) => c[0] === theirs)[1], w];
    if (w === 1) { myW++; score += 10; beepSeq([[660, 0.05], [880, 0.08]]); }
    else if (w === 0) { draws++; score += 3; beep(660, 0.07, 'triangle'); }
    else { aiW++; beepSeq([[330, 0.1, 'sawtooth']]); }
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'rps', best); }
    round++;
    render();
    if (round >= 10) {
      running = false;
      const title = myW > aiW ? '🏆 Vous gagnez le match !' : aiW > myW ? '🤖 L\u2019IA gagne le match' : '🤝 Match nul général';
      if (myW > aiW) beepSeq([[523, 0.08], [784, 0.14]]);
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${title}</div>
        <div class="gk-ov-score">${myW} — ${aiW} (${draws} nuls) · Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    }
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok' && !running) newGame();
    if (ev.key && ['1', '2', '3'].includes(ev.key) && running) play(CHOICES[Number(ev.key) - 1][0]);
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">✂️ Pierre-feuille-ciseaux</div>
    <div class="gk-ov-sub">10 manches contre l'IA. La pierre bat les ciseaux, la feuille bat la pierre, les ciseaux battent la feuille.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
