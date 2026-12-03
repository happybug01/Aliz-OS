export const WMO = Object.freeze({
  0: ['☀️', 'Ciel dégagé'], 1: ['🌤️', 'Principalement clair'], 2: ['⛅', 'Partiellement nuageux'], 3: ['☁️', 'Couvert'],
  45: ['🌫️', 'Brouillard'], 48: ['🌫️', 'Brouillard givrant'],
  51: ['🌦️', 'Bruine légère'], 53: ['🌦️', 'Bruine'], 55: ['🌧️', 'Bruine forte'],
  56: ['🌨️', 'Bruine verglaçante'], 57: ['🌨️', 'Bruine verglaçante forte'],
  61: ['🌧️', 'Pluie légère'], 63: ['🌧️', 'Pluie modérée'], 65: ['🌧️', 'Pluie forte'],
  66: ['🌨️', 'Pluie verglaçante'], 67: ['🌨️', 'Pluie verglaçante forte'],
  71: ['🌨️', 'Neige légère'], 73: ['🌨️', 'Neige modérée'], 75: ['❄️', 'Neige forte'], 77: ['❄️', 'Grains de neige'],
  80: ['🌦️', 'Averses légères'], 81: ['🌧️', 'Averses'], 82: ['🌧️', 'Fortes averses'],
  85: ['🌨️', 'Averses de neige'], 86: ['🌨️', 'Fortes averses de neige'],
  95: ['⛈️', 'Orage'], 96: ['⛈️', 'Orage avec grêle légère'], 99: ['⛈️', 'Orage fort avec grêle']
});

export function wmoInfo(code) {
  return WMO[code] || ['🌡️', 'Conditions inconnues'];
}

export function sanitizeCityName(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').slice(0, 60);
}

export function parseGeocode(json) {
  const results = json && Array.isArray(json.results) ? json.results : [];
  return results.slice(0, 8).map((r) => ({
    name: String(r.name || ''),
    country: String(r.country || r.country_code || ''),
    admin1: String(r.admin1 || ''),
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    label: [r.name, r.admin1, r.country].filter(Boolean).join(', ')
  })).filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude) && r.name);
}

export function parseForecast(json) {
  const cur = json && json.current;
  const d = json && json.daily;
  if (!cur || !d || !Array.isArray(d.time)) return null;
  const daily = d.time.map((t, i) => ({
    date: String(t),
    tmin: Number(d.temperature_2m_min?.[i]),
    tmax: Number(d.temperature_2m_max?.[i]),
    code: Number(d.weathercode?.[i]),
    precip: Number(d.precipitation_probability_max?.[i] ?? d.precipitation_sum?.[i])
  }));
  return {
    current: {
      temp: Number(cur.temperature_2m),
      code: Number(cur.weathercode),
      wind: Number(cur.wind_speed_10m),
      humidity: Number(cur.relative_humidity_2m),
      time: String(cur.time || '')
    },
    daily: daily.slice(0, 7)
  };
}

export const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
export const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export function geocodeUrl(city) {
  return `${GEOCODE_URL}?name=${encodeURIComponent(city)}&count=8&language=fr&format=json`;
}

export function forecastUrl(lat, lon) {
  return `${FORECAST_URL}?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weathercode,wind_speed_10m&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`;
}
