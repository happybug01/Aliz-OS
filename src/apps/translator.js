import { LANGS, buildUrl, parseMyMemory, langLabel } from '../core/translator.js';
import { loadJson, saveJson } from '../core/datastore.js';
import { copyText } from '../core/clipboard.js';

function withTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); })]).finally(() => clearTimeout(t));
}

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-translator fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <select class="fx-input fx-from"></select>
      <button class="fe-btn fx-swap" title="Inverser les langues">⇄</button>
      <select class="fx-input fx-to"></select>
      <span class="fx-spacer"></span>
      <button class="fe-btn fx-copy">📋 Copier le résultat</button>
    </div>
    <div class="fx-trans-cols">
      <textarea class="fx-input fx-ta fx-src" placeholder="Texte à traduire…" aria-label="Texte source"></textarea>
      <textarea class="fx-input fx-ta fx-dst" placeholder="Traduction…" readonly aria-label="Traduction"></textarea>
    </div>
    <div class="fx-toolbar">
      <button class="fe-btn fx-go">🌐 Traduire</button>
      <span class="fx-muted fx-status"></span>
    </div>
    <div class="fx-muted">Traduction via l'API gratuite MyMemory (CORS). Détection auto si « Auto-détecter ».</div>
  `;
  body.appendChild(app);

  const fromSel = app.querySelector('.fx-from');
  const toSel = app.querySelector('.fx-to');
  const src = app.querySelector('.fx-src');
  const dst = app.querySelector('.fx-dst');
  const status = app.querySelector('.fx-status');

  for (const l of LANGS) {
    const o1 = document.createElement('option');
    o1.value = l.code;
    o1.textContent = l.label;
    fromSel.appendChild(o1);
    toSel.appendChild(o1.cloneNode(true));
  }
  const prefs = loadJson(winCtx.vfs, 'translator', { from: 'auto', to: 'en' });
  fromSel.value = LANGS.some((l) => l.code === prefs.from) ? prefs.from : 'auto';
  toSel.value = LANGS.some((l) => l.code === prefs.to) ? prefs.to : 'en';

  function persist() {
    saveJson(winCtx.vfs, 'translator', { from: fromSel.value, to: toSel.value });
    winCtx.changed();
  }

  async function translate() {
    const text = src.value.trim();
    if (!text) return;
    status.textContent = 'traduction…';
    try {
      const r = await withTimeout(fetch(buildUrl(text, fromSel.value, toSel.value), { headers: { accept: 'application/json' } }), 10000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const res = parseMyMemory(await r.json());
      dst.value = res.text;
      status.textContent = res.detected ? `détecté : ${langLabel(res.detected)}` : 'OK';
    } catch (err) {
      status.textContent = `erreur : ${err.message}`;
      dst.value = '';
    }
  }

  app.querySelector('.fx-go').addEventListener('click', translate);
  src.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') translate(); });
  app.querySelector('.fx-swap').addEventListener('click', () => {
    const f = fromSel.value;
    fromSel.value = toSel.value === 'auto' ? 'auto' : toSel.value;
    toSel.value = f === 'auto' ? 'en' : f;
    const t = src.value;
    src.value = dst.value;
    dst.value = t;
    persist();
  });
  app.querySelector('.fx-copy').addEventListener('click', () => {
    if (!dst.value) return;
    copyText(winCtx.clipboard, dst.value);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(dst.value).catch(() => {});
    winCtx.notify('Traduction copiée', 'success');
  });
  fromSel.addEventListener('change', persist);
  toSel.addEventListener('change', persist);
}
