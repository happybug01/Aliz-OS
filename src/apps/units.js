import { CATEGORIES, listCategories, convert, formatResult } from '../core/units.js';
import { loadJson, saveJson } from '../core/datastore.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-units fx-app';
  app.innerHTML = `
    <select class="fx-input fx-cat" aria-label="Catégorie"></select>
    <div class="fx-units-row">
      <input class="fx-input fx-value" type="number" step="any" value="1" aria-label="Valeur">
      <select class="fx-input fx-from"></select>
      <button class="fe-btn fx-swap" title="Inverser">⇄</button>
      <select class="fx-input fx-to"></select>
    </div>
    <div class="fx-units-result"><span class="fx-res-val"></span> <span class="fx-res-unit"></span></div>
    <div class="fx-muted fx-units-hint">Longueur, masse, volume, données, vitesse, durée, température (°C/°F/K).</div>
  `;
  body.appendChild(app);

  const catSel = app.querySelector('.fx-cat');
  const valEl = app.querySelector('.fx-value');
  const fromSel = app.querySelector('.fx-from');
  const toSel = app.querySelector('.fx-to');
  const resVal = app.querySelector('.fx-res-val');
  const resUnit = app.querySelector('.fx-res-unit');

  let prefs = loadJson(winCtx.vfs, 'units', { cat: 'longueur', from: null, to: null });

  for (const c of listCategories()) {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = c.label;
    catSel.appendChild(o);
  }
  catSel.value = CATEGORIES[prefs.cat] ? prefs.cat : 'longueur';

  function fillUnits() {
    const cat = CATEGORIES[catSel.value];
    fromSel.innerHTML = '';
    toSel.innerHTML = '';
    const ids = Object.keys(cat.units);
    for (const id of ids) {
      const fo = document.createElement('option');
      fo.value = id;
      fo.textContent = cat.units[id].label || id;
      fromSel.appendChild(fo);
      toSel.appendChild(fo.cloneNode(true));
    }
    fromSel.value = prefs.from && cat.units[prefs.from] ? prefs.from : ids[2] || ids[0];
    toSel.value = prefs.to && cat.units[prefs.to] ? prefs.to : ids[0];
    if (fromSel.value === toSel.value && ids.length > 1) toSel.value = ids[1];
  }

  function doConvert() {
    try {
      const v = convert(valEl.value, fromSel.value, toSel.value, catSel.value);
      resVal.textContent = formatResult(v);
      resUnit.textContent = CATEGORIES[catSel.value].units[toSel.value].label || toSel.value;
    } catch (err) {
      resVal.textContent = '—';
      resUnit.textContent = err.message;
    }
  }

  function persist() {
    prefs = { cat: catSel.value, from: fromSel.value, to: toSel.value };
    saveJson(winCtx.vfs, 'units', prefs);
    winCtx.changed();
  }

  catSel.addEventListener('change', () => { fillUnits(); persist(); doConvert(); });
  valEl.addEventListener('input', doConvert);
  fromSel.addEventListener('change', () => { persist(); doConvert(); });
  toSel.addEventListener('change', () => { persist(); doConvert(); });
  app.querySelector('.fx-swap').addEventListener('click', () => {
    const f = fromSel.value;
    fromSel.value = toSel.value;
    toSel.value = f;
    persist();
    doConvert();
  });

  fillUnits();
  doConvert();
}
