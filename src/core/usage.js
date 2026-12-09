// Aliz-OS v1.22.0 — statistiques d'utilisation (activité) : ouvertures et temps par app.
// Stocké dans les réglages (settings.usage) -> part dans la sauvegarde .alizeos.json.
// Pur : testable en Node.

export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createUsage() {
  return { opens: {}, minutes: {}, days: {} };
}

export function sanitizeUsage(input) {
  const out = createUsage();
  if (!input || typeof input !== 'object') return out;
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  if (input.opens && typeof input.opens === 'object') {
    for (const [k, v] of Object.entries(input.opens)) {
      if (typeof k === 'string' && k.length <= 60 && num(v) > 0) out.opens[k] = Math.min(1e9, Math.floor(num(v)));
    }
  }
  if (input.minutes && typeof input.minutes === 'object') {
    for (const [k, v] of Object.entries(input.minutes)) {
      if (typeof k === 'string' && k.length <= 60) out.minutes[k] = Math.min(1e9, num(v));
    }
  }
  if (input.days && typeof input.days === 'object') {
    for (const [dk, apps] of Object.entries(input.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dk) || !apps || typeof apps !== 'object') continue;
      const entry = {};
      for (const [k, v] of Object.entries(apps)) {
        if (typeof k === 'string' && k.length <= 60) entry[k] = Math.min(1e9, num(v));
      }
      out.days[dk] = entry;
    }
  }
  return out;
}

export function recordOpen(usage, appId, now = new Date()) {
  if (!appId) return usage;
  usage.opens[appId] = (usage.opens[appId] || 0) + 1;
  const dk = dayKey(now);
  if (!usage.days[dk]) usage.days[dk] = {};
  return usage;
}

// Ajoute `secs` secondes d'utilisation de appId au jour courant (arrondi en minutes à l'enregistrement).
export function tick(usage, appId, secs, now = new Date()) {
  if (!appId || !(secs > 0)) return usage;
  const dk = dayKey(now);
  if (!usage.days[dk]) usage.days[dk] = {};
  usage.days[dk][appId] = (usage.days[dk][appId] || 0) + secs / 60;
  usage.minutes[appId] = (usage.minutes[appId] || 0) + secs / 60;
  return usage;
}

export function totalMinutes(usage) {
  return Object.values(usage.minutes || {}).reduce((s, v) => s + v, 0);
}

export function totalOpens(usage) {
  return Object.values(usage.opens || {}).reduce((s, v) => s + v, 0);
}

export function topApps(usage, n = 8) {
  return Object.entries(usage.minutes || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([appId, minutes]) => ({ appId, minutes, opens: usage.opens?.[appId] || 0 }));
}

// Derniers `days` jours : [{ day, minutes }] triés chronologiquement.
export function lastDays(usage, days = 7, now = new Date()) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const dk = dayKey(d);
    const apps = usage.days?.[dk] || {};
    const minutes = Object.values(apps).reduce((s, v) => s + v, 0);
    out.push({ day: dk, label: d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }), minutes });
  }
  return out;
}

export function fmtMinutes(min) {
  if (min < 1) return `${Math.round(min * 60)} s`;
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}
