// ---- Plus ou moins (deviner un nombre 1-1000) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt } from '../core/gamekit.js';

export function hintFor(secret, guess) {
  if (guess === secret) return { text: '🎯 Exact !', dist: 0 };
  const d = Math.abs(secret - guess);
  const dir = guess < secret ? 'plus grand 🔼' : 'plus petit 🔽';
  const heat = d <= 10 ? '🔥 brûlant' : d <= 50 ? '🌡️ chaud' : d <= 150 ? '😐 tiède' : '❄️ froid';
  return { text: `${dir} — ${heat}`, dist: d };
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Plus ou moins', icon: '🔮', dom: true,
    hint: 'Devinez le nombre entre 1 et 1000 en 12 essais max. Indices de chaleur 🔥→❄️. Entrée = valider.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'higherlower');
  gk.setBest(best);
  let secret, tries, maxTries, running, history;

  function newGame() {
    secret = 1 + randInt(1000);
    tries = 0; maxTries = 12; running = true; history = [];
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    board.style.display = 'flex';
    board.style.flexDirection = 'column';
    board.style.gap = '8px';
    const row = document.createElement('div');
    row.className = 'gk-row';
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.min = '1'; inp.max = '1000';
    inp.placeholder = 'Votre proposition (1-1000)';
    inp.className = 'gk-input';
    inp.style.cssText = 'background:var(--panel-2);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:8px 10px;font-size:15px;width:180px;';
    const go = document.createElement('button');
    go.className = 'fe-btn primary';
    go.type = 'button';
    go.textContent = '✔ Valider';
    const submit = () => {
      const v = Number(inp.value);
      if (!Number.isInteger(v) || v < 1 || v > 1000) { beep(200, 0.06, 'sawtooth'); return; }
      guess(v);
    };
    go.addEventListener('click', submit);
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.stopPropagation(); submit(); } });
    row.appendChild(inp, go);
    board.appendChild(row);
    const hist = document.createElement('div');
    hist.className = 'gk-board';
    hist.style.gridTemplateColumns = 'repeat(2,1fr)';
    for (const h of history.slice().reverse()) {
      const c = document.createElement('div');
      c.className = 'gk-cell no-click';
      c.style.fontSize = '12.5px';
      c.textContent = `${h.v} → ${h.hint}`;
      hist.appendChild(c);
    }
    board.appendChild(hist);
    gk.hintEl.innerHTML = `Essais restants : <b>${maxTries - tries}</b>/${maxTries} · Score <b>${gk.scoreEl.textContent}</b> · Record <b>${best}</b>`;
    if (running) setTimeout(() => inp.focus(), 30);
  }
  function guess(v) {
    if (!running) return;
    tries++;
    const h = hintFor(secret, v);
    history.push({ v, hint: h.text });
    if (v === secret) {
      running = false;
      const score = (maxTries - tries + 1) * 100;
      gk.setScore(score);
      if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'higherlower', best); }
      beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.18]]);
      render();
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🎯 Trouvé en ${tries} essai(s) !</div>
        <div class="gk-ov-score">Le nombre était <b>${secret}</b> · Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    } else if (tries >= maxTries) {
      running = false;
      beepSeq([[330, 0.12, 'sawtooth'], [220, 0.3, 'sawtooth']]);
      render();
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">❌ Perdu</div>
        <div class="gk-ov-score">Le nombre était <b>${secret}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
    } else {
      beep(v < secret ? 740 : 420, 0.06, 'triangle');
      render();
    }
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok' && !running) newGame(); });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🔮 Plus ou moins</div>
    <div class="gk-ov-sub">Un nombre entre 1 et 1000, 12 essais, des indices 🔥 brûlant → ❄️ froid.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
