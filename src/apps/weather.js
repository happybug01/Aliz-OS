import { geocodeUrl, forecastUrl, parseGeocode, parseForecast, wmoInfo, sanitizeCityName } from '../core/weather.js';
import { loadJson, saveJson } from '../core/datastore.js';

function withTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); })]).finally(() => clearTimeout(t));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-weather fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <input class="fx-input fx-grow fx-city" placeholder="Ville (ex: Paris, Casablanca, Montréal…)" aria-label="Ville">
      <button class="fe-btn fx-search">🔍</button>
      <button class="fe-btn fx-geo" title="Ma position (géolocalisation)">📍</button>
    </div>
    <div class="fx-city-results"></div>
    <div class="fx-weather-body"></div>
  `;
  body.appendChild(app);

  const cityEl = app.querySelector('.fx-city');
  const resultsEl = app.querySelector('.fx-city-results');
  const bodyEl = app.querySelector('.fx-weather-body');

  const prefs = loadJson(winCtx.vfs, 'weather', { city: 'Paris' });
  cityEl.value = prefs.city || 'Paris';

  async function searchCity() {
    const city = sanitizeCityName(cityEl.value);
    if (!city) return;
    resultsEl.innerHTML = '<div class="fx-empty">Recherche…</div>';
    try {
      const r = await withTimeout(fetch(geocodeUrl(city)), 8000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const places = parseGeocode(await r.json());
      resultsEl.innerHTML = '';
      if (!places.length) {
        resultsEl.innerHTML = '<div class="fx-empty">Aucune ville trouvée</div>';
        return;
      }
      for (const p of places) {
        const b = document.createElement('button');
        b.className = 'fx-item fx-city-pick';
        b.textContent = p.label;
        b.addEventListener('click', () => {
          saveJson(winCtx.vfs, 'weather', { city: p.name });
          winCtx.changed();
          resultsEl.innerHTML = '';
          loadWeather(p.name, p.latitude, p.longitude);
        });
        resultsEl.appendChild(b);
      }
    } catch (err) {
      resultsEl.innerHTML = `<div class="fx-empty">Erreur : ${esc(err.message)}</div>`;
    }
  }

  async function loadWeather(city, lat, lon) {
    bodyEl.innerHTML = '<div class="fx-empty">Chargement de la météo…</div>';
    try {
      const r = await withTimeout(fetch(forecastUrl(lat, lon)), 10000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const f = parseForecast(await r.json());
      if (!f) throw new Error('réponse invalide');
      const [icon, label] = wmoInfo(f.current.code);
      bodyEl.innerHTML = `
        <div class="fx-weather-now">
          <div class="fx-weather-ic">${icon}</div>
          <div>
            <div class="fx-weather-city">${esc(city)}</div>
            <div class="fx-weather-temp">${Math.round(f.current.temp)}°C</div>
            <div class="fx-muted">${esc(label)} · vent ${Math.round(f.current.wind)} km/h · humidité ${Math.round(f.current.humidity)}%</div>
          </div>
        </div>
        <div class="fx-weather-days"></div>
      `;
      const daysEl = bodyEl.querySelector('.fx-weather-days');
      for (const d of f.daily) {
        const [di, dl] = wmoInfo(d.code);
        const el = document.createElement('div');
        el.className = 'fx-day';
        const date = new Date(d.date + 'T12:00:00');
        el.innerHTML = `<span class="fx-day-name">${date.toLocaleDateString('fr-FR', { weekday: 'short' })}</span><span class="fx-day-ic">${di}</span><span class="fx-day-t">${Math.round(d.tmin)}° / ${Math.round(d.tmax)}°</span>${Number.isFinite(d.precip) ? `<span class="fx-muted">💧${Math.round(d.precip)}%</span>` : ''}`;
        el.title = dl;
        daysEl.appendChild(el);
      }
    } catch (err) {
      bodyEl.innerHTML = `<div class="fx-empty">Météo indisponible : ${esc(err.message)}<br><span class="fx-muted">API open-meteo (gratuite, CORS) — vérifiez la connexion.</span></div>`;
    }
  }

  app.querySelector('.fx-search').addEventListener('click', searchCity);
  cityEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchCity(); });

  async function loadDefault() {
    const city = sanitizeCityName(cityEl.value) || 'Paris';
    try {
      const r = await withTimeout(fetch(geocodeUrl(city)), 8000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const places = parseGeocode(await r.json());
      if (places.length) loadWeather(places[0].name, places[0].latitude, places[0].longitude);
      else bodyEl.innerHTML = '<div class="fx-empty">Ville introuvable</div>';
    } catch (err) {
      bodyEl.innerHTML = `<div class="fx-empty">Météo indisponible : ${esc(err.message)}</div>`;
    }
  }
  loadDefault();
  app.querySelector('.fx-geo').addEventListener('click', () => {
    if (!navigator.geolocation) { winCtx.notify('Géolocalisation non disponible', 'error'); return; }
    bodyEl.innerHTML = '<div class="fx-empty">Demande de position…</div>';
    navigator.geolocation.getCurrentPosition(
      (pos) => loadWeather('Ma position', pos.coords.latitude, pos.coords.longitude),
      (err) => { bodyEl.innerHTML = `<div class="fx-empty">Position refusée : ${esc(err.message)}</div>`; },
      { timeout: 8000 }
    );
  });

  // la recherche manuelle reste disponible via le bouton 🔍
}
