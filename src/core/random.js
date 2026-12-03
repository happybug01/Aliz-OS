export function coin(rng = Math.random) {
  return rng() < 0.5 ? 'Pile' : 'Face';
}

export function randInt(min, max, rng = Math.random) {
  const a = Math.ceil(Number(min));
  const b = Math.floor(Number(max));
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) throw new Error('Intervalle invalide');
  return a + Math.floor(rng() * (b - a + 1));
}

export function roll(sides, rng = Math.random) {
  const n = Math.floor(Number(sides));
  if (!Number.isFinite(n) || n < 2) throw new Error('Un dé a au moins 2 faces');
  return randInt(1, n, rng);
}

export function rollMany(count, sides, rng = Math.random) {
  const c = Math.min(100, Math.max(1, Math.floor(Number(count)) || 1));
  return Array.from({ length: c }, () => roll(sides, rng));
}

export function shuffle(arr, rng = Math.random) {
  const out = [...(Array.isArray(arr) ? arr : [])];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pick(arr, rng = Math.random) {
  const a = Array.isArray(arr) ? arr : [];
  if (!a.length) throw new Error('Liste vide');
  return a[Math.floor(rng() * a.length)];
}

export function parseList(text) {
  return String(text || '')
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 200);
}

export const DICE = [4, 6, 8, 10, 12, 20, 100];
