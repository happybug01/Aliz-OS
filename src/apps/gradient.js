import { buildLinearGradient, previewStops } from '../core/gradient.js';
import { copyText } from '../core/clipboard.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-gradient fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <input type="color" class="fx-color-input fx-c1" value="#7c6cff">
      <input type="color" class="fx-color-input fx-c2" value="#22d3ee">
      <input type="color" class="fx-color-input fx-c3" value="#f472b6" title="3e couleur (optionnelle)">
      <label class="fx-muted">angle <input type="range" class="fx-angle" min="0" max="360" value="90"> <b class="fx-angle-v">90</b>°</label>
    </div>
    <div class="fx-gradient-preview"></div>
    <div class="fx-toolbar">
      <label class="fx-muted"><input type="checkbox" class="fx-use3"> utiliser la 3e couleur</label>
      <span class="fx-spacer"></span>
      <button class="fe-btn fx-copy-css">📋 Copier le CSS</button>
    </div>
    <pre class="fx-gradient-css fx-mono"></pre>
    <div class="fx-gradient-bar"></div>
  `;
  body.appendChild(app);

  const c1 = app.querySelector('.fx-c1');
  const c2 = app.querySelector('.fx-c2');
  const c3 = app.querySelector('.fx-c3');
  const angle = app.querySelector('.fx-angle');
  const angleV = app.querySelector('.fx-angle-v');
  const use3 = app.querySelector('.fx-use3');
  const preview = app.querySelector('.fx-gradient-preview');
  const cssEl = app.querySelector('.fx-gradient-css');
  const bar = app.querySelector('.fx-gradient-bar');

  function stops() {
    const arr = [{ color: c1.value, pos: 0 }, { color: c2.value, pos: 100 }];
    if (use3.checked) arr.push({ color: c3.value, pos: 55 });
    return arr;
  }

  function render() {
    const a = Number(angle.value);
    angleV.textContent = a;
    const css = buildLinearGradient(stops(), a);
    preview.style.background = css;
    cssEl.textContent = `background: ${css};`;
    bar.style.background = css;
    const prev = previewStops(stops());
    bar.innerHTML = prev.map((p) => `<i style="width:${100 / (prev.length - 1)}%;background:${p.color}" title="${p.color}"></i>`).join('');
  }

  for (const el of [c1, c2, c3, angle, use3]) el.addEventListener('input', render);
  app.querySelector('.fx-copy-css').addEventListener('click', () => {
    copyText(winCtx.clipboard, cssEl.textContent);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(cssEl.textContent).catch(() => {});
    winCtx.notify('CSS copié', 'success');
  });

  render();
}
