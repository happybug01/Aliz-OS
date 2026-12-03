import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, contrastRatio, wcagLabel, bestTextColor, SWATCHES } from '../core/colors.js';
import { copyText } from '../core/clipboard.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-colors fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <input type="color" class="fx-color-input fx-pick" value="#7c6cff" aria-label="Pipette couleur">
      <input class="fx-input fx-mono fx-hex" value="#7c6cff" spellcheck="false" aria-label="Code hex">
      <button class="fe-btn fx-copy">📋 Copier</button>
    </div>
    <div class="fx-colors-preview"></div>
    <div class="fx-colors-sliders">
      <label>R <input type="range" class="fx-r" min="0" max="255" value="124"><b class="fx-r-v">124</b></label>
      <label>G <input type="range" class="fx-g" min="0" max="255" value="108"><b class="fx-g-v">108</b></label>
      <label>B <input type="range" class="fx-b" min="0" max="255" value="255"><b class="fx-b-v">255</b></label>
      <label>H <input type="range" class="fx-h" min="0" max="360" value="248"><b class="fx-h-v">248</b></label>
      <label>S <input type="range" class="fx-s" min="0" max="100" value="100"><b class="fx-s-v">100</b></label>
      <label>L <input type="range" class="fx-l" min="0" max="100" value="65"><b class="fx-l-v">65</b></label>
    </div>
    <div class="fx-colors-out fx-mono"></div>
    <div class="fx-toolbar fx-colors-contrast">
      <input type="color" class="fx-color-input fx-bg2" value="#0b0e1a" aria-label="Couleur de fond">
      <span class="fx-muted fx-contrast-val"></span>
    </div>
    <div class="fx-colors-swatches"></div>
  `;
  body.appendChild(app);

  const pick = app.querySelector('.fx-pick');
  const hexEl = app.querySelector('.fx-hex');
  const preview = app.querySelector('.fx-colors-preview');
  const out = app.querySelector('.fx-colors-out');
  const bg2 = app.querySelector('.fx-bg2');
  const contrastVal = app.querySelector('.fx-contrast-val');
  const sliders = {};
  for (const k of ['r', 'g', 'b', 'h', 's', 'l']) {
    sliders[k] = app.querySelector(`.fx-${k}`);
    sliders[k + 'v'] = app.querySelector(`.fx-${k}-v`);
  }

  let mode = 'hex';

  function render(hex) {
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    pick.value = hex;
    hexEl.value = hex;
    preview.style.background = hex;
    preview.style.color = bestTextColor(hex);
    preview.textContent = hex;
    for (const k of ['r', 'g', 'b']) { sliders[k].value = rgb[k]; sliders[k + 'v'].textContent = rgb[k]; }
    for (const k of ['h', 's', 'l']) { sliders[k].value = hsl[k === 'h' ? 'h' : k]; sliders[k + 'v'].textContent = hsl[k]; }
    out.textContent = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})  ·  hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
    const ratio = contrastRatio(hex, bg2.value);
    contrastVal.textContent = `contraste vs ${bg2.value} : ${ratio.toFixed(2)}:1 — WCAG ${wcagLabel(ratio).trim()}`;
  }

  function fromRgb() {
    const hex = rgbToHex(sliders.r.value, sliders.g.value, sliders.b.value);
    mode = 'rgb';
    render(hex);
  }
  function fromHsl() {
    const rgb = hslToRgb(sliders.h.value, sliders.s.value, sliders.l.value);
    mode = 'hsl';
    render(rgbToHex(rgb.r, rgb.g, rgb.b));
  }

  pick.addEventListener('input', () => { mode = 'hex'; render(pick.value); });
  hexEl.addEventListener('input', () => {
    try { render(hexEl.value.trim()); } catch { /* en cours de frappe */ }
  });
  for (const k of ['r', 'g', 'b']) sliders[k].addEventListener('input', fromRgb);
  for (const k of ['h', 's', 'l']) sliders[k].addEventListener('input', fromHsl);
  bg2.addEventListener('input', () => render(pick.value));
  app.querySelector('.fx-copy').addEventListener('click', () => {
    copyText(winCtx.clipboard, pick.value);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(pick.value).catch(() => {});
    winCtx.notify(`${pick.value} copié`, 'success');
  });
  const sw = app.querySelector('.fx-colors-swatches');
  for (const s of SWATCHES) {
    const b = document.createElement('button');
    b.className = 'fx-swatch';
    b.style.background = s;
    b.title = s;
    b.addEventListener('click', () => render(s));
    sw.appendChild(b);
  }

  render('#7c6cff');
}
