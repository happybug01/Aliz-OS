export const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const DAYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isISODate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function monthGrid(year, month, mondayFirst = true) {
  const first = new Date(year, month, 1);
  let offset = mondayFirst ? (first.getDay() + 6) % 7 : first.getDay();
  const start = new Date(year, month, 1 - offset);
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      week.push({ iso: toISODate(cur), day: cur.getDate(), inMonth: cur.getMonth() === month });
    }
    weeks.push(week);
  }
  return weeks;
}

export function sanitizeEvents(input) {
  const out = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const [k, v] of Object.entries(input)) {
    if (!isISODate(k)) continue;
    const arr = Array.isArray(v) ? v : [];
    const clean = arr.map((x) => String(x == null ? '' : x).trim().slice(0, 120)).filter(Boolean).slice(0, 20);
    if (clean.length) out[k] = clean;
  }
  return out;
}

export function addEvent(events, iso, text) {
  const s = sanitizeEvents(events);
  const t = String(text || '').trim().slice(0, 120);
  if (!t || !isISODate(iso)) throw new Error('Événement invalide');
  if (!s[iso]) s[iso] = [];
  if (s[iso].length >= 20) throw new Error('Maximum 20 événements par jour');
  s[iso].push(t);
  return s;
}

export function removeEvent(events, iso, index) {
  const s = sanitizeEvents(events);
  if (s[iso]) {
    s[iso].splice(index, 1);
    if (!s[iso].length) delete s[iso];
  }
  return s;
}

export function eventsOn(events, iso) {
  return sanitizeEvents(events)[iso] || [];
}

export function eventDays(events) {
  return Object.keys(sanitizeEvents(events)).sort();
}
