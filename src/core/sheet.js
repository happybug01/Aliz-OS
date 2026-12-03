export function colName(c) {
  let n = c;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function refToRC(ref) {
  const m = String(ref).toUpperCase().match(/^([A-Z]{1,3})([0-9]{1,4})$/);
  if (!m) return null;
  let c = 0;
  for (const ch of m[1]) c = c * 26 + (ch.charCodeAt(0) - 64);
  return { c, r: parseInt(m[2], 10) };
}

export function rcToRef(r, c) {
  return `${colName(c)}${r}`;
}

export function createGrid(rows = 20, cols = 12) {
  return { rows: Math.min(200, Math.max(2, rows | 0)), cols: Math.min(50, Math.max(2, cols | 0)), cells: {} };
}

export function setCell(grid, ref, value) {
  const rc = refToRC(ref);
  if (!rc || rc.r < 1 || rc.r > grid.rows || rc.c < 1 || rc.c > grid.cols) throw new Error(`Cellule invalide : ${ref}`);
  const v = String(value ?? '');
  if (v === '') delete grid.cells[rcToRef(rc.r, rc.c)];
  else grid.cells[rcToRef(rc.r, rc.c)] = v.slice(0, 1000);
  return grid;
}

export function getRaw(grid, ref) {
  const rc = refToRC(ref);
  if (!rc) return '';
  return grid.cells[rcToRef(rc.r, rc.c)] ?? '';
}

const FUNCS = {
  SUM: (a) => a.reduce((s, x) => s + x, 0),
  AVG: (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0),
  AVERAGE: (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0),
  MOYENNE: (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0),
  MIN: (a) => (a.length ? Math.min(...a) : 0),
  MAX: (a) => (a.length ? Math.max(...a) : 0),
  COUNT: (a) => a.length,
  NB: (a) => a.length,
  PROD: (a) => a.reduce((s, x) => s * x, 1),
  PRODUIT: (a) => a.reduce((s, x) => s * x, 1)
};

function expandRange(a, b) {
  const ra = refToRC(a);
  const rb = refToRC(b);
  if (!ra || !rb) throw new Error('Plage invalide');
  const out = [];
  for (let r = Math.min(ra.r, rb.r); r <= Math.max(ra.r, rb.r); r++) {
    for (let c = Math.min(ra.c, rb.c); c <= Math.max(ra.c, rb.c); c++) out.push(rcToRef(r, c));
  }
  return out;
}

function numericOf(grid, ref, seen) {
  const v = getValue(grid, ref, seen);
  if (typeof v === 'number') return v;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

export function getValue(grid, ref, seen = new Set()) {
  const rc = refToRC(ref);
  if (!rc) return '';
  const key = rcToRef(rc.r, rc.c);
  const raw = grid.cells[key];
  if (raw === undefined) return '';
  if (raw.startsWith('=')) {
    if (seen.has(key)) throw new Error('Référence circulaire');
    seen.add(key);
    try {
      return evalFormula(raw, grid, seen);
    } finally {
      seen.delete(key);
    }
  }
  if (raw.trim() !== '' && Number.isFinite(Number(raw))) return Number(raw);
  return raw;
}

export function evalFormula(expr, grid, seen = new Set()) {
  let e = String(expr).trim().replace(/^=/, '').trim();
  const m = e.match(/^([A-Za-zÀ-ÿ]+)\((.*)\)$/s);
  if (m) {
    const fn = FUNCS[m[1].toUpperCase()];
    if (!fn) throw new Error(`Fonction inconnue : ${m[1]}`);
    const args = m[2].split(/[;,]/).map((s) => s.trim()).filter(Boolean);
    const values = [];
    for (const arg of args) {
      const range = arg.match(/^([A-Za-z]{1,3}\d{1,4})\s*:\s*([A-Za-z]{1,3}\d{1,4})$/);
      if (range) {
        for (const ref of expandRange(range[1], range[2])) values.push(numericOf(grid, ref, seen));
      } else if (refToRC(arg)) {
        values.push(numericOf(grid, arg, seen));
      } else {
        const n = Number(arg);
        if (!Number.isFinite(n)) throw new Error(`Argument invalide : ${arg}`);
        values.push(n);
      }
    }
    return fn(values);
  }
  const replaced = e.replace(/\b([A-Za-z]{1,3})(\d{1,4})\b/g, (all, col, row) => {
    const rc = refToRC(all);
    if (!rc || rc.r > grid.rows || rc.c > grid.cols) return '0';
    return String(numericOf(grid, all, seen));
  });
  if (!/^[\d+\-*/().\s]+$/.test(replaced)) throw new Error('Expression invalide (caractères non autorisés)');
  if (replaced.trim() === '') return 0;
  return Function(`"use strict"; return (${replaced});`)();
}

export function toCsv(grid) {
  const lines = [];
  for (let r = 1; r <= grid.rows; r++) {
    const row = [];
    for (let c = 1; c <= grid.cols; c++) {
      let v = getRaw(grid, rcToRef(r, c));
      if (/[",\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
      row.push(v);
    }
    if (row.some((x) => x !== '')) lines.push(row.join(','));
  }
  return lines.join('\n');
}

export function parseCsv(text) {
  const grid = createGrid(200, 26);
  const rows = [];
  let cur = [''];
  let inQ = false;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQ) {
      if (ch === '"') {
        if (s[i + 1] === '"') { cur[cur.length - 1] += '"'; i++; }
        else inQ = false;
      } else cur[cur.length - 1] += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') cur.push('');
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      rows.push(cur);
      cur = [''];
    } else cur[cur.length - 1] += ch;
  }
  if (cur.some((x) => x !== '') || rows.length === 0) rows.push(cur);
  rows.slice(0, grid.rows).forEach((row, ri) => {
    row.slice(0, grid.cols).forEach((v, ci) => {
      if (v !== '') setCell(grid, rcToRef(ri + 1, ci + 1), v);
    });
  });
  return grid;
}
