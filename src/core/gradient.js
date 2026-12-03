import { hexToRgb, rgbToHex } from './colors.js';

export function normalizeStop(stop) {
  const color = String(stop?.color || '').trim();
  if (!/^#[0-9a-fA-F]{3}$|^#[0-9a-fA-F]{6}$/.test(color)) throw new Error(`Couleur invalide : ${color}`);
  const pos = Math.min(100, Math.max(0, Number(stop?.pos)));
  if (!Number.isFinite(pos)) throw new Error('Position invalide');
  return { color: color.toLowerCase(), pos };
}

export function sanitizeStops(stops) {
  const arr = Array.isArray(stops) ? stops : [];
  const clean = arr.map(normalizeStop).slice(0, 3);
  if (clean.length < 2) throw new Error('Il faut au moins 2 couleurs');
  clean.sort((a, b) => a.pos - b.pos);
  return clean;
}

export function buildLinearGradient(stops, angleDeg = 90) {
  const stopsClean = sanitizeStops(stops);
  const angle = ((Number(angleDeg) % 360) + 360) % 360;
  const parts = stopsClean.map((s) => `${s.color} ${s.pos}%`);
  return `linear-gradient(${angle}deg, ${parts.join(', ')})`;
}

export function mixHex(hex1, hex2, t) {
  const a = hexToRgb(hex1);
  const b = hexToRgb(hex2);
  const k = Math.min(1, Math.max(0, Number(t)));
  return rgbToHex(a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k);
}

export function previewStops(stops, steps = 12) {
  const clean = sanitizeStops(stops);
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const pos = (100 * i) / steps;
    let lo = clean[0];
    let hi = clean[clean.length - 1];
    for (let s = 0; s < clean.length - 1; s++) {
      if (pos >= clean[s].pos && pos <= clean[s + 1].pos) { lo = clean[s]; hi = clean[s + 1]; break; }
    }
    const span = hi.pos - lo.pos || 1;
    const t = (pos - lo.pos) / span;
    out.push({ pos, color: mixHex(lo.color, hi.color, t) });
  }
  return out;
}
