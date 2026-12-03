import { CURRENCIES, sanitizeRates, convert, formatMoney } from '../core/currency.js';
import { loadJson, saveJson } from '../core/datastore.js';

const API = 'https://open.er-api.com/v6/latest/EUR';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-currency fx-app';
  app.innerHTML = `
    <div class="fx-units-row">
      <input class="fx-input fx-amount" type="number" step="any" value="100" aria-label="Montant">
      <select class="fx-input fx-from"></select>
    </div>
    <div class="fx-units-row">
      <div class="fx-units-result fx-grow"><span class="fx-res-val">—</span></div>
      <select class="fx-input fx-to"></select>
    </div>
    <div class="fx-toolbar">
      <button class="fe-btn fx-convert">Convertir</button>
      <button class="fe-btn fx-refresh" title="Rafraîchir les taux">🔄 Taux</button>
      <span class="fx-spacer"></span>
      <span class="fx-muted fx-src">taux de secours (hors ligne)</span>
    </div>
    <div class="fx-muted fx-units-hint">Taux en direct via open.er-api.com (gratuit, CORS). Sans réseau : taux de secours intégrés.</div>
  `;
  body.appendChild(app);

  const amountEl = app.querySelector('.fx-amount');
  const fromSel = app.querySelector('.fx-from');
  const toSel = app.querySelector('.fx-to');
  const resEl = app.querySelector('.fx-res-val');
  const srcEl = app.querySelector('.fx-src');

  for (const c of CURRENCIES) {
    const o1 = document.createElement('option');
    o1.value = c.code;
    o1.textContent = c.label;
    fromSel.appendChild(o1);
    toSel.appendChild(o1.cloneNode(true));
  }
  const prefs = loadJson(winCtx.vfs, 'currency', { from: 'EUR', to: 'MAD' });
  fromSel.value = CURRENCIES.some((c) => c.code === prefs.from) ? prefs.from : 'EUR';
  toSel.value = CURRENCIES.some((c) => c.code === prefs.to) ? prefs.to : 'USD';

  let rates = sanitizeRates(loadJson(winCtx.vfs, 'rates', null));
  if (rates.offline) srcEl.textContent = 'taux de secours (hors ligne)';
  else srcEl.textContent = `taux du ${new Date(rates.at).toLocaleString('fr-FR')}`;

  function persist() {
    saveJson(winCtx.vfs, 'currency', { from: fromSel.value, to: toSel.value });
    saveJson(winCtx.vfs, 'rates', rates);
    winCtx.changed();
  }

  function doConvert() {
    try {
      const v = convert(amountEl.value, fromSel.value, toSel.value, rates);
      resEl.textContent = formatMoney(v, toSel.value);
    } catch (err) {
      resEl.textContent = `Erreur : ${err.message}`;
    }
  }

  async function refresh() {
    srcEl.textContent = 'chargement des taux…';
    try {
      const r = await fetch(API, { headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      if (d.result !== 'success' || !d.rates) throw new Error('réponse invalide');
      rates = sanitizeRates({ rates: d.rates, at: Date.parse(d.time_last_update_utc) || Date.now() });
      srcEl.textContent = `taux du ${new Date(rates.at).toLocaleString('fr-FR')} (en direct)`;
      persist();
    } catch {
      rates = sanitizeRates(null);
      srcEl.textContent = 'taux de secours (API inaccessible)';
      persist();
    }
    doConvert();
  }

  app.querySelector('.fx-convert').addEventListener('click', doConvert);
  app.querySelector('.fx-refresh').addEventListener('click', refresh);
  amountEl.addEventListener('input', doConvert);
  fromSel.addEventListener('change', () => { persist(); doConvert(); });
  toSel.addEventListener('change', () => { persist(); doConvert(); });

  doConvert();
  refresh();
}
