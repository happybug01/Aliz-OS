import { ZONES, formatInZone, zoneLabel } from '../core/timezones.js';
import { loadJson, saveJson } from '../core/datastore.js';

const EXTRA_ZONES = [
  { id: 'Africa/Algiers', label: 'Alger' },
  { id: 'Africa/Tunis', label: 'Tunis' },
  { id: 'America/Toronto', label: 'Toronto' },
  { id: 'America/Mexico_City', label: 'Mexico' },
  { id: 'Asia/Shanghai', label: 'Pékin' },
  { id: 'Asia/Kolkata', label: 'Bombay' },
  { id: 'Pacific/Auckland', label: 'Auckland' },
  { id: 'Europe/Berlin', label: 'Berlin' },
  { id: 'Europe/Madrid', label: 'Madrid' },
  { id: 'Europe/Moscow', label: 'Moscou' }
];

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-worldclock fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <select class="fx-input fx-grow fx-add-zone"></select>
      <button class="fe-btn fx-add-btn">＋ Ajouter</button>
    </div>
    <div class="fx-list fx-clock-list"></div>
  `;
  body.appendChild(app);

  const sel = app.querySelector('.fx-add-zone');
  const listEl = app.querySelector('.fx-clock-list');
  const all = [...ZONES, ...EXTRA_ZONES];
  for (const z of all) {
    const o = document.createElement('option');
    o.value = z.id;
    o.textContent = z.label;
    sel.appendChild(o);
  }

  let zones = loadJson(winCtx.vfs, 'clocks', ['Europe/Paris', 'America/New_York', 'Asia/Tokyo']);
  if (!Array.isArray(zones) || !zones.length) zones = ['Europe/Paris'];
  zones = zones.filter((z) => all.some((x) => x.id === z)).slice(0, 12);

  function persist() {
    saveJson(winCtx.vfs, 'clocks', zones);
    winCtx.changed();
  }

  function render() {
    const now = new Date();
    listEl.innerHTML = '';
    for (const z of zones) {
      const row = document.createElement('div');
      row.className = 'fx-item fx-clock-row';
      row.innerHTML = `<span class="fx-grow"><strong></strong><span class="fx-muted"></span></span><span class="fx-clock-time"></span><button class="fe-btn fx-del" title="Retirer">✕</button>`;
      row.querySelector('strong').textContent = zoneLabel(z) || z;
      row.querySelector('.fx-muted').textContent = z;
      row.querySelector('.fx-clock-time').textContent = formatInZone(now, z, winCtx.settings.clock24h);
      row.querySelector('.fx-del').addEventListener('click', () => {
        zones = zones.filter((x) => x !== z);
        persist();
        render();
      });
      listEl.appendChild(row);
    }
  }

  app.querySelector('.fx-add-btn').addEventListener('click', () => {
    const z = sel.value;
    if (!zones.includes(z)) {
      zones.push(z);
      persist();
      render();
    }
  });

  render();
  const timer = setInterval(() => {
    const now = new Date();
    listEl.querySelectorAll('.fx-clock-row').forEach((row, i) => {
      if (zones[i]) row.querySelector('.fx-clock-time').textContent = formatInZone(now, zones[i], winCtx.settings.clock24h);
    });
  }, 1000);
  return () => clearInterval(timer);
}
