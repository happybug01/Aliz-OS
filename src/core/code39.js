// Aliz-OS v1.22.0 — génération de codes-barres CODE39 (avec caractère de contrôle).
// Pur : testable en Node (table standard + checksum mod 43).

// Table standard CODE39 : 9 éléments par caractère (1 = large), séparés d'un espace fin après chaque caractère.
export const CODE39_PATTERNS = Object.freeze({
  '0': '000110100', '1': '100100001', '2': '001100001', '3': '101100000', '4': '000110001',
  '5': '100110000', '6': '001110000', '7': '000100101', '8': '100100100', '9': '001100100',
  'A': '100001001', 'B': '001001001', 'C': '101001000', 'D': '000011001', 'E': '100011000',
  'F': '001011000', 'G': '000001101', 'H': '100001100', 'I': '001001100', 'J': '000011100',
  'K': '100000011', 'L': '001000011', 'M': '101000010', 'N': '000010011', 'O': '100010010',
  'P': '001010010', 'Q': '000000111', 'R': '100000110', 'S': '001000110', 'T': '000010110',
  'U': '110000001', 'V': '011000001', 'W': '111000000', 'X': '010010001', 'Y': '110010000',
  'Z': '011010000', '-': '010000101', '.': '110000100', ' ': '011000100', '$': '010101000',
  '/': '010100010', '+': '010001010', '%': '000101010', '*': '010010100'
});

export const CODE39_VALUES = Object.freeze((() => {
  const v = {};
  '0123456789'.split('').forEach((c, i) => { v[c] = i; });
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c, i) => { v[c] = 10 + i; });
  v['-'] = 36; v['.'] = 37; v[' '] = 38; v['$'] = 39; v['/'] = 40; v['+'] = 41; v['%'] = 42;
  return v;
})());

export const ALLOWED_RE = /^[0-9A-Z\-\. \$+\/%]+$/;

export function validateInput(text) {
  return typeof text === 'string' && text.length > 0 && text.length <= 80 && ALLOWED_RE.test(text);
}

// Caractère de contrôle (checksum mod 43), ex. "CODE39" -> "W".
export function checksumChar(text) {
  let sum = 0;
  for (const ch of text) sum += CODE39_VALUES[ch] ?? 0;
  const keys = Object.keys(CODE39_VALUES);
  return keys[sum % 43];
}

// Chaîne binaire complète (avec * de début/fin et checksum), 1 = barre noire.
// Chaque caractère = 9 modules + 1 module d'espace inter-caractères.
export function encodeToBits(text, withChecksum = true) {
  const clean = String(text).toUpperCase();
  const full = `*${clean}${withChecksum ? checksumChar(clean) : ''}*`;
  let bits = '';
  for (const ch of full) {
    const pat = CODE39_PATTERNS[ch];
    if (!pat) return null;
    bits += pat + '0';
  }
  return bits;
}

// Les éléments alternent barre/espace en commençant par une barre ; 1 = large (3 modules), 0 = fin (1).
export function elementsFromBits(bits) {
  const out = [];
  let x = 0;
  for (let i = 0; i < bits.length; i++) {
    const w = bits[i] === '1' ? 3 : 1;
    out.push({ bar: i % 2 === 0, x, w });
    x += w;
  }
  return out;
}

export function barsFromBits(bits) {
  return elementsFromBits(bits).filter((e) => e.bar);
}

// Largeur totale en modules (utile pour dimensionner le rendu).
export function moduleCount(text, withChecksum = true) {
  const bits = encodeToBits(text, withChecksum);
  if (!bits) return 0;
  let w = 0;
  for (const b of bits) w += b === '1' ? 3 : 1;
  return w;
}
