import { generatePassword, entropyBits, strengthLabel, sanitizeOptions } from '../core/passwords.js';
import { copyText } from '../core/clipboard.js';
import { loadJson, saveJson } from '../core/datastore.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-passgen fx-app';
  app.innerHTML = `
    <div class="fx-pass-out fx-mono" title="Cliquez pour copier"></div>
    <div class="fx-strength"><i></i><span class="fx-muted"></span></div>
    <div class="fx-toolbar fx-pass-opts">
      <label>Longueur <b class="fx-len-label">16</b><input type="range" class="fx-len" min="8" max="64" value="16"></label>
      <label><input type="checkbox" class="fx-o lower" checked> a-z</label>
      <label><input type="checkbox" class="fx-o upper" checked> A-Z</label>
      <label><input type="checkbox" class="fx-o digits" checked> 0-9</label>
      <label><input type="checkbox" class="fx-o symbols"> !@#</label>
    </div>
    <div class="fx-toolbar">
      <button class="fe-btn fx-gen">🎲 Générer</button>
      <button class="fe-btn fx-copy">📋 Copier</button>
    </div>
    <div class="fx-muted">Générateur local (crypto) — aucun mot de passe ne quitte l'OS.</div>
  `;
  body.appendChild(app);

  const out = app.querySelector('.fx-pass-out');
  const bar = app.querySelector('.fx-strength i');
  const label = app.querySelector('.fx-strength span');
  const lenEl = app.querySelector('.fx-len');
  const lenLabel = app.querySelector('.fx-len-label');

  const prefs = loadJson(winCtx.vfs, 'passgen', {});
  lenEl.value = prefs.length || 16;
  lenLabel.textContent = lenEl.value;
  app.querySelector('.lower').checked = prefs.lower !== false;
  app.querySelector('.upper').checked = prefs.upper !== false;
  app.querySelector('.digits').checked = prefs.digits !== false;
  app.querySelector('.symbols').checked = !!prefs.symbols;

  function opts() {
    return sanitizeOptions({
      length: Number(lenEl.value),
      lower: app.querySelector('.lower').checked,
      upper: app.querySelector('.upper').checked,
      digits: app.querySelector('.digits').checked,
      symbols: app.querySelector('.symbols').checked
    });
  }

  function persist() {
    saveJson(winCtx.vfs, 'passgen', { ...opts() });
    winCtx.changed();
  }

  function gen() {
    const o = opts();
    const p = generatePassword(o);
    out.textContent = p;
    const bits = entropyBits(o);
    label.textContent = `${Math.round(bits)} bits — ${strengthLabel(bits)}`;
    bar.style.width = `${Math.min(100, Math.round((bits / 128) * 100))}%`;
    bar.dataset.level = bits < 40 ? 'low' : bits < 60 ? 'mid' : bits < 90 ? 'good' : 'max';
    persist();
  }

  app.querySelector('.fx-gen').addEventListener('click', gen);
  out.addEventListener('click', () => { if (out.textContent) app.querySelector('.fx-copy').click(); });
  app.querySelector('.fx-copy').addEventListener('click', () => {
    if (!out.textContent) return;
    copyText(winCtx.clipboard, out.textContent);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(out.textContent).catch(() => {});
    winCtx.notify('Mot de passe copié', 'success');
  });
  lenEl.addEventListener('input', () => { lenLabel.textContent = lenEl.value; gen(); });
  app.querySelectorAll('.fx-o').forEach((c) => c.addEventListener('change', gen));

  gen();
}
