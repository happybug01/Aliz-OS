export function createRecent(max = 10) {
  return { list: [], max };
}

export function addRecent(recent, path, opts = {}) {
  const p = String(path || '');
  if (!p.startsWith('/')) return recent;
  recent.list = [p, ...recent.list.filter((x) => x !== p)];
  if (recent.list.length > recent.max) recent.list.length = recent.max;
  return recent;
}

export function sanitizeRecent(input, max = 10) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const out = [];
  for (const p of input) {
    if (typeof p === 'string' && p.startsWith('/') && p.length < 512 && !seen.has(p)) {
      seen.add(p);
      out.push(p);
    }
    if (out.length >= max) break;
  }
  return out;
}
