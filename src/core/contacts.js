export function sanitizeContact(c, fallbackId = '') {
  if (!c || typeof c !== 'object') return null;
  const name = String(c.name || '').trim().slice(0, 80);
  if (!name) return null;
  const email = String(c.email || '').trim().slice(0, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return {
    id: String(c.id || fallbackId),
    name,
    phone: String(c.phone || '').trim().slice(0, 30),
    email,
    note: String(c.note || '').trim().slice(0, 500)
  };
}

export function sanitizeContacts(input) {
  const arr = Array.isArray(input) ? input : [];
  const out = [];
  const seen = new Set();
  for (const c of arr) {
    const s = sanitizeContact(c);
    if (!s || !s.id || seen.has(s.id)) continue;
    seen.add(s.id);
    out.push(s);
  }
  return out.slice(0, 1000);
}

export function searchContacts(list, q) {
  const needle = String(q || '').trim().toLowerCase();
  const arr = sanitizeContacts(list);
  if (!needle) return sortContacts(arr);
  return sortContacts(arr.filter((c) => [c.name, c.phone, c.email, c.note].join(' ').toLowerCase().includes(needle)));
}

export function sortContacts(list) {
  return sanitizeContacts(list).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

let counter = 0;
export function nextContactId(now = Date.now()) {
  counter = (counter + 1) % 1296;
  return `c${now.toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
}

export function upsertContact(list, contact, now = Date.now()) {
  const arr = sanitizeContacts(list);
  const clean = sanitizeContact(contact, nextContactId(now));
  if (!clean) throw new Error('Contact invalide (nom requis, email valide)');
  const idx = arr.findIndex((c) => c.id === clean.id);
  if (idx >= 0) arr[idx] = clean;
  else arr.push(clean);
  return arr;
}

export function removeContact(list, id) {
  return sanitizeContacts(list).filter((c) => c.id !== id);
}

export function initials(name) {
  return String(name || '?').trim().split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase() || '?';
}
