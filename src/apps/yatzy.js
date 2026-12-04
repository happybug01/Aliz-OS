// ---- Yatzy (5 dés) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt, shuffle } from '../core/gamekit.js';

export const CATS = [
  ['ones', 'As (1)'], ['twos', '2'], ['threes', '3'], ['fours', '4'], ['fives', '5'], ['sixes', '6'],
  ['threeKind', 'Brelan'], ['fourKind', 'Carré'], ['fullHouse', 'Full'], ['smallStraight', 'Petite suite'], ['largeStraight', 'Grande suite'],
  ['yatzy', 'Yatzy (5 identiques)'], ['chance', 'Chance (somme)']
];
export function rollDie() { return 1 + randInt(6); }
export function scoreCat(dice, cat) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) counts[d]++;
  const sum = dice.reduce((a, b) => a + b, 0);
  switch (cat) {
    case 'ones': return counts[1] * 1;
    case 'twos': return counts[2] * 2;
    case 'threes': return counts[3] * 3;
    case 'fours': return counts[4] * 4;
    case 'fives': return counts[5] * 5;
    case 'sixes': return counts[6] * 6;
    case 'threeKind': return counts.some((c) => c >= 3) ? sum : 0;
    case 'fourKind': return counts.some((c) => c >= 4) ? sum : 0;
    case 'fullHouse': return counts.includes(3) && counts.includes(2) ? sum : 0;
    case 'smallStraight': { const s = new Set(dice); return [1, 2, 3, 4].every((v) => s.has(v)) || [2, 3, 4, 5].every((v) => s.has(v)) || [3, 4, 5, 6].every((v) => s.has(v)) ? 30 : 0; }
    case 'largeStraight': { const s = new Set(dice); return (s.size === 5 && (([1, 2, 3, 4, 5].every((v) => s.has(v))) || ([2, 3, 4, 5, 6].every((v) => s.has(v))))) ? 40 : 0; }
    case 'yatzy': return counts.some((c) => c === 5) ? 50 : 0;
    case 'chance': return sum;
    default: return 0;
  }
}
const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Yatzy', icon: '🎲', dom: true,
    hint: 'Lancez les dés (3 lancers max par tour), verrouillez ceux à garder (clic), puis choisissez une catégorie. 13 tours.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'yatzy');
  gk.setBest(best);
  let dice, held, rollsLeft, round, scores, running;

  function newGame() {
    dice = [1, 2, 3, 4, 5];
    held = [false, false, false, false, false];
    rollsLeft = 3;
    round = 0;
    scores = {};
    running = true;
    gk.hideOverlay();
    render();
  }
  function roll() {
    if (!running || rollsLeft <= 0) return;
    dice = dice.map((d, i) => (held[i] ? d : rollDie()));
    rollsLeft--;
    beep(500 + randInt(200), 0.05, 'square');
    render();
  }
  function toggleHold(i) {
    if (!running || rollsLeft <= 0) return;
    held[i] = !held[i];
    beep(700, 0.03, 'triangle', 0.03);
    render();
  }
  function pickCat(cat) {
    if (!running || scores[cat] !== undefined) return;
    scores[cat] = scoreCat(dice, cat);
    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    gk.setScore(total);
    if (total > best) { best = total; gk.setBest(best); saveBest(winCtx, 'yatzy', best); }
    beep(880, 0.07, 'triangle');
    round++;
    if (round >= CATS.length) {
      running = false;
      beepSeq(total >= 200 ? [[523, 0.08], [659, 0.08], [784, 0.12]] : [[392, 0.15, 'sawtooth']]);
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏁 Partie terminée</div>
        <div class="gk-ov-score">Score total <b>${total}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
      return;
    }
    dice = [1, 2, 3, 4, 5];
    held = [false, false, false, false, false];
    rollsLeft = 3;
    render();
  }
  function render() {
    board.innerHTML = '';
    board.style.display = 'flex';
    board.style.flexDirection = 'column';
    board.style.gap = '8px';
    // dés
    const diceRow = document.createElement('div');
    diceRow.className = 'gk-row';
    dice.forEach((d, i) => {
      const b = document.createElement('button');
      b.className = 'gk-cell' + (held[i] ? ' on' : '');
      b.type = 'button';
      b.style.cssText = 'font-size:34px;min-height:64px;width:64px;' + (held[i] ? 'outline:2px solid var(--accent);' : '');
      b.textContent = FACES[d] + (held[i] ? ' 🔒' : '');
      b.title = 'Verrouiller ce dé';
      b.addEventListener('click', () => toggleHold(i));
      diceRow.appendChild(b);
    });
    const rollBtn = document.createElement('button');
    rollBtn.className = 'fe-btn primary';
    rollBtn.type = 'button';
    rollBtn.textContent = `🎲 Lancer (${rollsLeft} restant${rollsLeft > 1 ? 's' : ''})`;
    rollBtn.addEventListener('click', roll);
    diceRow.appendChild(rollBtn);
    board.appendChild(diceRow);
    // score actuel des dés
    const cur = document.createElement('div');
    cur.className = 'gk-chip';
    cur.textContent = 'Dés : ' + dice.join(' ');
    board.appendChild(cur);
    // catégories
    const catGrid = document.createElement('div');
    catGrid.className = 'gk-board';
    catGrid.style.gridTemplateColumns = 'repeat(2,1fr)';
    for (const [key, label] of CATS) {
      const b = document.createElement('button');
      b.className = 'gk-cell';
      b.type = 'button';
      b.style.justifyContent = 'space-between';
      b.style.fontSize = '12.5px';
      const done = scores[key] !== undefined;
      b.innerHTML = `<span>${label}</span><b>${done ? scores[key] : scoreCat(dice, key)}</b>`;
      b.disabled = done || !running;
      if (done) b.classList.add('dim');
      b.addEventListener('click', () => pickCat(key));
      catGrid.appendChild(b);
    }
    board.appendChild(catGrid);
    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    gk.hintEl.innerHTML = `Tour <b>${round + 1}/${CATS.length}</b> · Total <b>${total}</b> · Record <b>${best}</b>`;
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else roll(); }
    if (ev.key && /^[1-5]$/.test(ev.key)) toggleHold(Number(ev.key) - 1);
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🎲 Yatzy</div>
    <div class="gk-ov-sub">13 catégories, 3 lancers par tour, verrouillez vos dés. Visez le Yatzy (50 pts) !</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
