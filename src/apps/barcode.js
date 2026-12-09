// Aliz-OS v1.22.0 — 🔳 Générateur de codes-barres CODE39 (SVG/PNG téléchargeables).
import { validateInput, checksumChar, encodeToBits, barsFromBits, moduleCount } from '../core/code39.js';
import { downloadTextFile, downloadBytes } from '../ui/saveui.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-barcode fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <input class="fx-input bc-text" placeholder="Texte à encoder (A-Z, 0-9, - . espace $ / + %)" maxlength="80" value="ALIZ-OS" aria-label="Texte du code-barres">
      <button class="fe-btn bc-gen primary">🔳 Générer</button>
      <span class="fx-spacer"></span>
      <label class="fx-muted"><input type="checkbox" class="bc-check" checked> contrôle</label>
    </div>
    <div class="bc-out fx-empty">Le code-barres apparaîtra ici.</div>
    <div class="fx-toolbar bc-actions" hidden>
      <span class="fx-muted bc-info"></span>
      <span class="fx-spacer"></span>
      <button class="fe-btn bc-svg">⬇ SVG</button>
      <button class="fe-btn bc-png">⬇ PNG</button>
      <button class="fe-btn bc-copy">📋 Copier le SVG</button>
    </div>
  `;
  body.appendChild(app);

  const input = app.querySelector('.bc-text');
  const out = app.querySelector('.bc-out');
  const actions = app.querySelector('.bc-actions');
  const info = app.querySelector('.bc-info');
  let lastSvg = '';
  let lastPng = null;
  let lastName = 'code39';

  function buildSvg(text, withChecksum) {
    const bits = encodeToBits(text, withChecksum);
    if (!bits) return null;
    const bars = barsFromBits(bits);
    const totalW = moduleCount(text, withChecksum);
    const H = 80;
    const parts = bars.map((b) => `<rect x="${b.x}" y="0" width="${b.w}" height="${H}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${H + 24}" viewBox="0 0 ${totalW} ${H + 24}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${parts}</g><text x="${totalW / 2}" y="${H + 17}" font-family="monospace" font-size="13" text-anchor="middle" fill="#000">*${text.toUpperCase()}${withChecksum ? checksumChar(text) : ''}*</text></svg>`;
  }

  function generate() {
    const text = input.value.trim().toUpperCase();
    const withChecksum = app.querySelector('.bc-check').checked;
    if (!validateInput(text)) {
      winCtx.notify('Texte invalide : CODE39 accepte A-Z, 0-9, - . espace $ / + % (80 max).', 'error');
      return;
    }
    const svg = buildSvg(text, withChecksum);
    if (!svg) { winCtx.notify('Encodage impossible.', 'error'); return; }
    lastSvg = svg;
    lastName = `code39-${text.replace(/[^A-Z0-9]/gi, '_')}`;
    out.innerHTML = svg;
    out.classList.remove('fx-empty');
    actions.hidden = false;
    info.textContent = `${text.length} caractère(s) + contrôle « ${checksumChar(text)} » · ${moduleCount(text, withChecksum)} modules`;
    // PNG via canvas
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = img.width * 2;
      cv.height = img.height * 2;
      const c2 = cv.getContext('2d');
      c2.fillStyle = '#fff';
      c2.fillRect(0, 0, cv.width, cv.height);
      c2.drawImage(img, 0, 0, cv.width, cv.height);
      cv.toBlob((blob) => {
        if (blob) blob.arrayBuffer().then((ab) => { lastPng = new Uint8Array(ab); });
      }, 'image/png');
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    winCtx.notify(`Code-barres généré : ${lastName} 🔳`, 'success');
  }

  app.querySelector('.bc-gen').addEventListener('click', generate);
  input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') generate(); });
  app.querySelector('.bc-svg').addEventListener('click', () => downloadTextFile(`${lastName}.svg`, lastSvg, 'image/svg+xml'));
  app.querySelector('.bc-png').addEventListener('click', () => {
    if (lastPng) downloadBytes(`${lastName}.png`, lastPng, 'image/png');
    else winCtx.notify('PNG pas encore prêt, réessayez dans une seconde.', 'info');
  });
  app.querySelector('.bc-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(lastSvg);
      winCtx.notify('SVG copié dans le presse-papiers 📋', 'success');
    } catch {
      winCtx.notify('Copie impossible (presse-papiers refusé).', 'error');
    }
  });

  generate();
  return () => {};
}
