import { coin, rollMany, randInt, shuffle, pick, parseList, DICE } from '../core/random.js';
import { copyText } from '../core/clipboard.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-random fx-app';
  app.innerHTML = `
    <div class="fx-random-out fx-mono"></div>
    <div class="fx-toolbar">
      <button class="fe-btn fx-coin">🪙 Pile ou face</button>
      <select class="fx-input fx-dice"></select>
      <button class="fe-btn fx-roll">🎲 Lancer</button>
      <input class="fx-input fx-n" type="number" value="1" min="1" max="100" style="width:60px" aria-label="nombre de dés">
      <button class="fe-btn fx-copy">📋</button>
    </div>
    <div class="fx-toolbar">
      <input class="fx-input fx-range-min" type="number" value="1" style="width:80px" aria-label="min">
      <span class="fx-muted">à</span>
      <input class="fx-input fx-range-max" type="number" value="100" style="width:80px" aria-label="max">
      <button class="fe-btn fx-randint">🔢 Nombre</button>
    </div>
    <textarea class="fx-input fx-list" rows="4" placeholder="Tirage au sort : un élément par ligne (ou séparés par , ; )"></textarea>
    <div class="fx-toolbar">
      <button class="fe-btn fx-pick">🎯 Tirer</button>
      <button class="fe-btn fx-shuffle">🔀 Mélanger</button>
    </div>
  `;
  body.appendChild(app);

  const out = app.querySelector('.fx-random-out');
  const diceSel = app.querySelector('.fx-dice');
  for (const d of DICE) {
    const o = document.createElement('option');
    o.value = d;
    o.textContent = `D${d}`;
    diceSel.appendChild(o);
  }
  diceSel.value = '6';

  function show(v) { out.textContent = String(v); }

  app.querySelector('.fx-coin').addEventListener('click', () => show(coin()));
  app.querySelector('.fx-roll').addEventListener('click', () => {
    const n = Number(app.querySelector('.fx-n').value) || 1;
    const rolls = rollMany(n, diceSel.value);
    show(rolls.join('  ') + (n > 1 ? `   (Σ ${rolls.reduce((a, b) => a + b, 0)})` : ''));
  });
  app.querySelector('.fx-randint').addEventListener('click', () => {
    try { show(randInt(app.querySelector('.fx-range-min').value, app.querySelector('.fx-range-max').value)); }
    catch (e) { winCtx.notify(e.message, 'error'); }
  });
  app.querySelector('.fx-pick').addEventListener('click', () => {
    try { show(pick(parseList(app.querySelector('.fx-list').value))); }
    catch (e) { winCtx.notify(e.message, 'error'); }
  });
  app.querySelector('.fx-shuffle').addEventListener('click', () => {
    const list = parseList(app.querySelector('.fx-list').value);
    if (!list.length) { winCtx.notify('Liste vide', 'error'); return; }
    show(shuffle(list).join(' · '));
  });
  app.querySelector('.fx-copy').addEventListener('click', () => {
    if (!out.textContent) return;
    copyText(winCtx.clipboard, out.textContent);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(out.textContent).catch(() => {});
    winCtx.notify('Copié', 'success');
  });

  show(coin());
}
