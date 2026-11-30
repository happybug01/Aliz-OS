export function score(query, text) {
  const q = String(query || '').trim().toLowerCase();
  const t = String(text || '').toLowerCase();
  if (q === '') return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  const words = t.split(/[\s\-_./]+/).filter(Boolean);
  if (words.some((w) => w.startsWith(q))) return 65;
  if (t.includes(q)) return 50;
  const initials = words.map((w) => w[0]).join('');
  if (initials.includes(q.replace(/\s+/g, ''))) return 30;
  return 0;
}

export function rank(query, candidates) {
  const q = String(query || '').trim().toLowerCase();
  return candidates
    .map((c) => {
      const fields = [c.title, c.hint, ...(c.keywords || []), c.id];
      const s = Math.max(...fields.map((f) => score(q, f)));
      return { item: c, score: s };
    })
    .filter((r) => r.score > 0 || q === '')
    .sort((a, b) => b.score - a.score || String(a.item.title).localeCompare(String(b.item.title), 'fr'))
    .map((r) => r.item);
}
