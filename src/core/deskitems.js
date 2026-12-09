// Aliz-OS v1.22.0 — éléments du bureau : widgets, post-it, positions d'icônes.
// Pur (pas de DOM) : testable en Node.

export const WIDGET_TYPES = Object.freeze([
  { id: 'clock', icon: '🕐', label: 'Horloge' },
  { id: 'weather', icon: '🌤️', label: 'Météo' },
  { id: 'quote', icon: '💬', label: 'Citation' },
  { id: 'battery', icon: '🔋', label: 'Batterie' }
]);

export const QUOTES = Object.freeze([
  'Le meilleur moment pour planter un arbre était il y a 20 ans. Le deuxième est maintenant.',
  'Un OS dans le navigateur, c’est un peu de la magie.',
  'Fait vaut mieux que parfait.',
  'Chaque bug est une fonctionnalité qui n’a pas encore trouvé sa doc.',
  'Le code est comme l’humour : quand il faut l’expliquer, il est mauvais.',
  'Simplicité est la sophistication suprême. — L. de Vinci',
  'Il n’y a que deux choses difficiles : la mise en cache… et nommer les choses.',
  'La théorie, c’est quand on sait tout et que rien ne marche. La pratique, c’est l’inverse.'
]);

export const STICKY_COLORS = Object.freeze(['#fde68a', '#bbf7d0', '#bfdbfe', '#fecaca', '#e9d5ff', '#fbcfe8']);

export function defaultWidgets() {
  return [
    { id: 'w-clock', type: 'clock', x: 16, y: 16 },
    { id: 'w-quote', type: 'quote', x: 16, y: 150 }
  ];
}

let seq = 0;
export function nextId(prefix = 'w') {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}`;
}

export function isWidgetType(v) {
  return WIDGET_TYPES.some((t) => t.id === v);
}

export function clampPos(pos, vw, vh, w = 180, h = 110) {
  const x = Math.round(typeof pos.x === 'number' && Number.isFinite(pos.x) ? pos.x : 0);
  const y = Math.round(typeof pos.y === 'number' && Number.isFinite(pos.y) ? pos.y : 0);
  return {
    x: Math.max(0, Math.min(x, Math.max(0, vw - w))),
    y: Math.max(0, Math.min(y, Math.max(0, vh - h)))
  };
}

export function sanitizeWidget(w) {
  if (!w || typeof w !== 'object') return null;
  if (!isWidgetType(w.type)) return null;
  const id = typeof w.id === 'string' && /^[a-z0-9-]{2,40}$/i.test(w.id) ? w.id : nextId('w');
  const pos = clampPos(w, 4096, 4096, 400, 400);
  return { id, type: w.type, x: pos.x, y: pos.y };
}

export function sanitizeWidgets(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const w of list) {
    const s = sanitizeWidget(w);
    if (s && !seen.has(s.id)) { seen.add(s.id); out.push(s); }
  }
  return out.slice(0, 12);
}

export function sanitizeSticky(s) {
  if (!s || typeof s !== 'object') return null;
  const id = typeof s.id === 'string' && /^[a-z0-9-]{2,40}$/i.test(s.id) ? s.id : nextId('s');
  const text = typeof s.text === 'string' ? s.text.slice(0, 2000) : '';
  const color = STICKY_COLORS.includes(s.color) ? s.color : STICKY_COLORS[0];
  const pos = clampPos(s, 4096, 4096, 320, 320);
  return { id, text, color, x: pos.x, y: pos.y };
}

export function sanitizeStickies(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const s of list) {
    const v = sanitizeSticky(s);
    if (v && !seen.has(v.id)) { seen.add(v.id); out.push(v); }
  }
  return out.slice(0, 24);
}

export function sanitizeIconPositions(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
  const out = {};
  for (const [appId, pos] of Object.entries(map)) {
    if (typeof appId !== 'string' || appId.length > 60) continue;
    if (!pos || typeof pos !== 'object') continue;
    const p = clampPos(pos, 8192, 8192, 120, 120);
    out[appId] = { x: p.x, y: p.y };
  }
  return out;
}

// Grille par défaut des icônes (colonne de gauche), utilisée quand aucune position n'est enregistrée.
export function gridSlot(index, vw = 1280, colW = 96, rowH = 96, margin = 12) {
  const cols = Math.max(1, Math.floor((vw - margin * 2) / colW));
  const col = Math.floor(index / Math.max(1, Math.floor((900) / rowH))); // colonne verticale à gauche
  const row = index % Math.max(1, Math.floor(900 / rowH));
  void cols;
  return { x: margin + col * colW, y: margin + row * rowH };
}

export function quoteOfDay(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000);
  return QUOTES[((day % QUOTES.length) + QUOTES.length) % QUOTES.length];
}
