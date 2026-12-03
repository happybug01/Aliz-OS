export const CHARSETS = Object.freeze({
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~'
});

const clamp = (v, min, max, dflt) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
};

export function sanitizeOptions(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const use = {
    lower: o.lower !== false,
    upper: o.upper !== false,
    digits: o.digits !== false,
    symbols: !!o.symbols
  };
  if (!use.lower && !use.upper && !use.digits && !use.symbols) use.lower = true;
  return { length: clamp(o.length, 8, 64, 16), ...use };
}

export function charsetSize(opts) {
  const o = sanitizeOptions(opts);
  let n = 0;
  if (o.lower) n += CHARSETS.lower.length;
  if (o.upper) n += CHARSETS.upper.length;
  if (o.digits) n += CHARSETS.digits.length;
  if (o.symbols) n += CHARSETS.symbols.length;
  return n;
}

export function entropyBits(opts) {
  const o = sanitizeOptions(opts);
  return o.length * Math.log2(charsetSize(o));
}

export function strengthLabel(bits) {
  if (bits < 40) return 'Faible';
  if (bits < 60) return 'Moyen';
  if (bits < 90) return 'Bon';
  return 'Très fort';
}

export function generatePassword(opts = {}, rng = Math.random) {
  const o = sanitizeOptions(opts);
  const sets = [];
  if (o.lower) sets.push(CHARSETS.lower);
  if (o.upper) sets.push(CHARSETS.upper);
  if (o.digits) sets.push(CHARSETS.digits);
  if (o.symbols) sets.push(CHARSETS.symbols);
  const all = sets.join('');
  const pick = (s) => s[Math.floor(rng() * s.length)];
  const chars = sets.map(pick);
  while (chars.length < o.length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
