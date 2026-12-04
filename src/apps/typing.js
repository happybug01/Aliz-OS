// ---- Vitesse de frappe ----
import { shell, keys, loop, beep, beepSeq, loadBest, saveBest } from '../core/gamekit.js';

export const TEXTS = [
  'Le renard brun rapide saute par-dessus le chien paresseux.',
  'Aliz-OS est un systeme d\u2019exploitation complet qui tourne directement dans votre navigateur.',
  'La programmation, c\u2019est l\u2019art de transformer un cafe en code fonctionnel.',
  'Chaque fenetre ouverte dans Aliz-OS partage la meme sauvegarde portable au format JSON signe.',
  'Les meilleurs jeux sont ceux que l\u2019on rejoue aussitot la partie terminee.'
];
export function calcWpm(text, ms) {
  const words = text.trim().split(/\s+/).length;
  return Math.round((words / (ms / 60000)) * 10) / 10;
}
export function calcAcc(expected, typed) {
  let ok = 0;
  const n = Math.min(expected.length, typed.length);
  for (let i = 0; i < n; i++) if (expected[i] === typed[i]) ok++;
  return Math.round((ok / expected.length) * 1000) / 10;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Vitesse de frappe', icon: '⌨️', dom: true,
    hint: 'Recopiez le texte exactement (3 textes). WPM = mots/minute, précision en %. Espace après chaque mot compte.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'typing');
  gk.setBest(best);
  let textIdx, startT, done, results;

  function newGame() {
    textIdx = 0; results = []; done = false;
    gk.hideOverlay();
    render();
  }
  function currentText() { return TEXTS[textIdx % TEXTS.length]; }
  function render() {
    board.innerHTML = '';
    board.style.display = 'flex';
    board.style.flexDirection = 'column';
    board.style.gap = '10px';
    const box = document.createElement('div');
    box.style.cssText = 'background:var(--panel-2);border:1px solid var(--border);border-radius:10px;padding:12px;font-size:17px;line-height:1.7;';
    // texte avec lettres colorées selon la saisie
    const inp = box._inp;
    box.textContent = currentText();
    board.appendChild(box);
    const row = document.createElement('div');
    row.className = 'gk-row';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'gk-input';
    input.placeholder = 'Recopiez le texte ici…';
    input.style.cssText = 'flex:1;min-width:220px;background:var(--panel-2);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:9px 10px;font-size:15px;';
    box._inp = input;
    if (!startT) startT = performance.now();
    input.addEventListener('input', () => {
      const typed = input.value;
      const expected = currentText();
      // coloration
      box.textContent = '';
      for (let i = 0; i < expected.length; i++) {
        const sp = document.createElement('span');
        sp.textContent = expected[i];
        if (i < typed.length) sp.style.color = typed[i] === expected[i] ? '#4ade80' : '#fb7185';
        else sp.style.color = 'var(--text-dim)';
        box.appendChild(sp);
      }
      if (typed.length >= expected.length) finishText();
    });
    row.appendChild(input);
    board.appendChild(row);
    const prog = document.createElement('div');
    prog.className = 'gk-chip';
    prog.textContent = `Texte ${textIdx + 1}/${TEXTS.length} · résultats : ${results.map((r) => r.wpm + ' mpm').join(', ') || '—'}`;
    board.appendChild(prog);
    gk.hintEl.innerHTML = `Score <b>${gk.scoreEl.textContent}</b> · Record <b>${best}</b>`;
    setTimeout(() => input.focus(), 30);
  }
  function finishText() {
    const ms = performance.now() - startT;
    const expected = currentText();
    const typed = board.querySelector('input').value;
    const wpm = calcWpm(expected, ms);
    const acc = calcAcc(expected, typed);
    results.push({ wpm, acc });
    beep(880, 0.06, 'triangle');
    textIdx++;
    if (textIdx >= TEXTS.length) return end();
    startT = null;
    render();
  }
  function end() {
    done = true;
    const avgWpm = Math.round(results.reduce((a, r) => a + r.wpm, 0) / results.length);
    const avgAcc = Math.round(results.reduce((a, r) => a + r.acc, 0) / results.length * 10) / 10;
    const score = Math.round(avgWpm * 2 + avgAcc);
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'typing', best); }
    beepSeq([[523, 0.08], [659, 0.08], [784, 0.12]]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏁 Terminé !</div>
      <div class="gk-ov-score">${avgWpm} mots/min · précision ${avgAcc} % · Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok' && done) newGame(); });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">⌨️ Vitesse de frappe</div>
    <div class="gk-ov-sub">Recopiez 3 textes le plus vite et le plus juste possible.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
