export const CATEGORIES = {
  longueur: {
    label: 'Longueur', base: 'm',
    units: { mm: { label: 'mm', f: 0.001 }, cm: { label: 'cm', f: 0.01 }, m: { label: 'm', f: 1 }, km: { label: 'km', f: 1000 }, in: { label: 'pouce', f: 0.0254 }, ft: { label: 'pied', f: 0.3048 }, mi: { label: 'mile', f: 1609.344 } }
  },
  masse: {
    label: 'Masse', base: 'g',
    units: { mg: { label: 'mg', f: 0.001 }, g: { label: 'g', f: 1 }, kg: { label: 'kg', f: 1000 }, t: { label: 't', f: 1e6 }, oz: { label: 'oz', f: 28.349523125 }, lb: { label: 'lb', f: 453.59237 } }
  },
  volume: {
    label: 'Volume', base: 'l',
    units: { ml: { label: 'ml', f: 0.001 }, l: { label: 'l', f: 1 }, m3: { label: 'm³', f: 1000 }, tsp: { label: 'c. à café', f: 0.00492892159375 }, tbsp: { label: 'c. à soupe', f: 0.0147867647813 }, gal: { label: 'gal US', f: 3.785411784 } }
  },
  donnees: {
    label: 'Données', base: 'o',
    units: { bit: { label: 'bit', f: 0.125 }, o: { label: 'o', f: 1 }, ko: { label: 'Ko', f: 1024 }, Mo: { label: 'Mo', f: 1024 ** 2 }, Go: { label: 'Go', f: 1024 ** 3 }, To: { label: 'To', f: 1024 ** 4 } }
  },
  vitesse: {
    label: 'Vitesse', base: 'm/s',
    units: { ms: { label: 'm/s', f: 1 }, kmh: { label: 'km/h', f: 1 / 3.6 }, mph: { label: 'mph', f: 0.44704 }, nd: { label: 'nœud', f: 0.514444 } }
  },
  duree: {
    label: 'Durée', base: 's',
    units: { ms: { label: 'ms', f: 0.001 }, s: { label: 's', f: 1 }, min: { label: 'min', f: 60 }, h: { label: 'h', f: 3600 }, j: { label: 'jour', f: 86400 }, sem: { label: 'sem.', f: 604800 } }
  },
  temperature: {
    label: 'Température', base: 'C',
    units: { C: { label: '°C' }, F: { label: '°F' }, K: { label: 'K' } }
  }
};

export function listCategories() {
  return Object.entries(CATEGORIES).map(([id, c]) => ({ id, label: c.label, units: Object.entries(c.units).map(([uid, u]) => ({ id: uid, label: u.label || uid })) }));
}

function toCelsius(v, unit) {
  if (unit === 'C') return v;
  if (unit === 'F') return (v - 32) * 5 / 9;
  if (unit === 'K') return v - 273.15;
  throw new Error(`Unité inconnue : ${unit}`);
}

function fromCelsius(c, unit) {
  if (unit === 'C') return c;
  if (unit === 'F') return c * 9 / 5 + 32;
  if (unit === 'K') return c + 273.15;
  throw new Error(`Unité inconnue : ${unit}`);
}

export function convert(value, from, to, categoryId) {
  const cat = CATEGORIES[categoryId];
  if (!cat) throw new Error(`Catégorie inconnue : ${categoryId}`);
  if (!cat.units[from] || !cat.units[to]) throw new Error('Unité inconnue');
  const v = Number(value);
  if (!Number.isFinite(v)) throw new Error('Valeur non numérique');
  if (categoryId === 'temperature') return fromCelsius(toCelsius(v, from), to);
  return v * cat.units[from].f / cat.units[to].f;
}

export function formatResult(v) {
  if (!Number.isFinite(v)) return String(v);
  const abs = Math.abs(v);
  if (abs !== 0 && (abs >= 1e9 || abs < 1e-6)) return v.toExponential(4);
  return String(Math.round(v * 1e6) / 1e6);
}
