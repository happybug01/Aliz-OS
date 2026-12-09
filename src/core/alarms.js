// Aliz-OS v1.22.0 — alarmes (réveil) multiples, stockées dans les réglages.
// Pur : testable en Node avec une horloge injectée.

export function sanitizeAlarm(a, idGen = null) {
  if (!a || typeof a !== 'object') return null;
  const id = typeof a.id === 'string' && /^[a-z0-9-]{2,40}$/i.test(a.id) ? a.id : (idGen ? idGen() : `al-${Math.random().toString(36).slice(2, 10)}`);
  const hh = Math.floor(Number(a.hh));
  const mm = Math.floor(Number(a.mm));
  if (!Number.isFinite(hh) || hh < 0 || hh > 23 || !Number.isFinite(mm) || mm < 0 || mm > 59) return null;
  const label = typeof a.label === 'string' ? a.label.slice(0, 60) : '';
  const days = Array.isArray(a.days) ? a.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).slice(0, 7) : [];
  return { id, hh, mm, label, days, enabled: a.enabled !== false, lastFired: typeof a.lastFired === 'string' ? a.lastFired : '' };
}

export function sanitizeAlarms(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const a of list) {
    const s = sanitizeAlarm(a);
    if (s && !seen.has(s.id)) { seen.add(s.id); out.push(s); }
  }
  return out.slice(0, 20);
}

function dayKeyOf(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Prochaine occurrence (strictement après `now`) d'une alarme activée.
export function nextTrigger(alarm, now = new Date()) {
  if (!alarm || alarm.enabled === false) return null;
  for (let add = 0; add <= 8; add++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, alarm.hh, alarm.mm, 0, 0);
    if (d <= now) continue;
    if (alarm.days && alarm.days.length > 0 && !alarm.days.includes(d.getDay())) continue;
    return d;
  }
  return null;
}

// Alarmes déclenchées à l'instant `now` (minute courante) et pas encore tirées aujourd'hui.
export function dueAlarms(alarms, now = new Date()) {
  const dk = dayKeyOf(now);
  const out = [];
  for (const a of alarms || []) {
    if (!a || a.enabled === false) continue;
    if (a.hh !== now.getHours() || a.mm !== now.getMinutes()) continue;
    if (a.days && a.days.length > 0 && !a.days.includes(now.getDay())) continue;
    if (a.lastFired === dk) continue;
    out.push(a);
  }
  return out;
}

export function markFired(alarm, now = new Date()) {
  alarm.lastFired = dayKeyOf(now);
  return alarm;
}

export function fmtAlarm(a) {
  return `${String(a.hh).padStart(2, '0')}:${String(a.mm).padStart(2, '0')}`;
}

export const WEEKDAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
