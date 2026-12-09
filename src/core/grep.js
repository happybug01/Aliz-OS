// Aliz-OS v1.22.0 — recherche plein texte dans le contenu des fichiers du VFS (grep).
// Pur : testable en Node.

import { list, readFile, joinPath } from './vfs.js';

// Cherche `query` dans `text`. Retourne [{ lineNo, line, col }].
export function grepText(text, query, opts = {}) {
  if (typeof text !== 'string' || !query) return [];
  const needle = opts.caseSensitive === false ? String(query).toLowerCase() : String(query);
  const max = opts.maxMatches || 200;
  const out = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length && out.length < max; i++) {
    const line = lines[i];
    const hay = opts.caseSensitive === false ? line.toLowerCase() : line;
    const col = hay.indexOf(needle);
    if (col >= 0) out.push({ lineNo: i + 1, line: line.slice(0, 300), col: col + 1 });
  }
  return out;
}

export function grepRegex(text, pattern, opts = {}) {
  if (typeof text !== 'string' || !pattern) return [];
  let re;
  try {
    re = new RegExp(pattern, opts.caseSensitive === false ? 'i' : '');
  } catch {
    return [];
  }
  const max = opts.maxMatches || 200;
  const out = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length && out.length < max; i++) {
    const m = re.exec(lines[i]);
    if (m) out.push({ lineNo: i + 1, line: lines[i].slice(0, 300), col: (m.index ?? 0) + 1 });
  }
  return out;
}

// Parcourt le VFS et cherche dans tous les fichiers texte.
// Retourne [{ path, matches: [...] }].
export function grepVfs(root, query, opts = {}) {
  const maxFiles = opts.maxFiles || 500;
  const results = [];
  const walk = (dir) => {
    if (results.length >= (opts.maxResults || 50)) return;
    let entries = [];
    try { entries = list(root, dir); } catch { return; }
    for (const e of entries) {
      if (results.length >= (opts.maxResults || 50)) return;
      const p = joinPath(dir, e.name);
      if (e.type === 'dir') { walk(p); continue; }
      if (e.size > (opts.maxFileSize || 512 * 1024)) continue;
      let content;
      try { content = readFile(root, p); } catch { continue; }
      if (typeof content !== 'string' || content.includes('\0')) continue; // ignore binaire
      const matches = opts.regex ? grepRegex(content, query, opts) : grepText(content, query, opts);
      if (matches.length > 0) {
        results.push({ path: p, size: e.size, matches });
        if (results.length >= maxFiles) return;
      }
    }
  };
  walk(opts.dir || '/');
  return results;
}
