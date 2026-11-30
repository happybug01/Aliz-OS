export function filterEntries(entries, query) {
  const q = String(query || '').trim().toLowerCase();
  if (q === '') return [...entries];
  return entries.filter((e) => e.name.toLowerCase().includes(q));
}

export function sortEntries(entries, key = 'name', asc = true) {
  const arr = [...entries];
  const dir = asc ? 1 : -1;
  const by = {
    name: (a, b) => a.name.localeCompare(b.name, 'fr'),
    size: (a, b) => a.size - b.size || a.name.localeCompare(b.name, 'fr'),
    date: (a, b) => a.modifiedAt - b.modifiedAt || a.name.localeCompare(b.name, 'fr'),
    type: (a, b) => (a.type === b.type ? a.name.localeCompare(b.name, 'fr') : a.type === 'dir' ? -1 : 1)
  }[key] || ((a, b) => a.name.localeCompare(b.name, 'fr'));
  arr.sort((a, b) => by(a, b) * dir);
  if (key !== 'type') {
    arr.sort((a, b) => (a.type === b.type ? 0 : a.type === 'dir' ? -1 : 1));
  }
  return arr;
}

export function countByType(entries) {
  let files = 0;
  let dirs = 0;
  for (const e of entries) (e.type === 'dir' ? dirs++ : files++);
  return { files, dirs };
}
