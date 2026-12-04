// ---- Mastermind (code de 4 couleurs) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7'];
// évalue une tentative : [noirs (bonne couleur bonne place), blancs (bonne couleur mauvaise place)]
export function scoreGuess(secret, guess) {
  let black = 0, white = 0;
  const sLeft = [], gLeft = [];
  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) black++;
    else { sLeft.push(secret[i]); gLeft.push(guess[i]); }
  }
  for (const g of gLeft) {
    const i = sLeft.indexOf(g);
    if (i >= 0) { white++; sLeft.splice(i, 1); }
  }
  return [black, white];
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Mastermind', icon: '🧩', dom: true,
    hint: 'Devinez le code de 4 couleurs (6 possibles) en 10 essais max. ● noir = bien placé, ○ blanc = mauvaise place.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'mastermind');
  gk.setBest(best);
  let secret, guess, tries, running, won;

  function newGame() {
    secret = Array.from({ length: 4 }, () => randInt(COLORS.length));
    guess = [0, 0, 0, 0];
    tries = 0;
    running = true; won = false;
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    board.style.gridTemplateColumns = 'auto 1fr';
    // ligne de saisie
    const rowLabel = document.createElement('div');
    rowLabel.className = 'gk-chip';
    rowLabel.textContent = 'Essai ' + (tries + 1) + '/10';
    board.appendChild(rowLabel);
    const row = document.createElement('div');
    row.className = 'gk-row';
    row.style.justifyContent = 'flex-start';
    guess.forEach((ci, i) => {
      const b = document.createElement('button');
      b.className = 'gk-cell';
      b.type = 'button';
      b.style.width = '40px';
      b.style.minHeight = '40px';
      b.style.background = COLORS[ci];
      b.title = 'Changer la couleur';
      b.addEventListener('click', () => { guess[i] = (guess[i] + 1) % COLORS.length; beep(500 + guess[i] * 40, 0.03, 'triangle', 0.03); render(); });
      row.appendChild(b);
    });
    const ok = document.createElement('button');
    ok.className = 'fe-btn primary';
    ok.type = 'button';
    ok.textContent = '✔ Valider';
    ok.addEventListener('click', submit);
    row.appendChild(ok);
    board.appendChild(row);
    // historique
    for (let t = tries - 1; t >= 0; t--) {
      const h = history[t];
      const lab = document.createElement('div');
      lab.className = 'gk-chip';
      lab.textContent = 'Essai ' + (t + 1);
      board.appendChild(lab);
      const hr = document.createElement('div');
      hr.className = 'gk-row';
      hr.style.justifyContent = 'flex-start';
      h.guess.forEach((ci) => {
        const d = document.createElement('span');
        d.style.cssText = `display:inline-block;width:22px;height:22px;border-radius:50%;background:${COLORS[ci]};border:1px solid var(--border-strong)`;
        hr.appendChild(d);
      });
      const fb = document.createElement('span');
      fb.className = 'gk-chip';
      fb.textContent = '●'.repeat(h.fb[0]) + '○'.repeat(h.fb[1]);
      hr.appendChild(fb);
      board.appendChild(hr);
    }
    gk.hintEl.innerHTML = `${10 - tries} essais restants · Score <b>${gk.scoreEl.textContent}</b>`;
  }
  let history = [];
  function submit() {
    if (!running) return;
    tries++;
    const fb = scoreGuess(secret, guess);
    history.push({ guess: guess.slice(), fb });
    beep(600, 0.05, 'triangle');
    if (fb[0] === 4) {
      running = false; won = true;
      const score = (11 - tries) * 100;
      gk.setScore(score);
      if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'mastermind', best); }
      beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.18]]);
      render();
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏆 Code trouvé en ${tries} essai(s) !</div>
        <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    } else if (tries >= 10) {
      running = false;
      beepSeq([[330, 0.12, 'sawtooth'], [220, 0.3, 'sawtooth']]);
      render();
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">❌ Perdu</div>
        <div class="gk-ov-score">Le code était : ${secret.map((c) => '●').join(' ')} (couleurs ${secret.map((c) => COLORS[c]).join(' ')})</div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    } else {
      render();
    }
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok') { if (!running) newGame(); else submit(); } });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🧩 Mastermind</div>
    <div class="gk-ov-sub">4 pastilles, 6 couleurs, 10 essais. Cliquez une pastille pour changer sa couleur.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
