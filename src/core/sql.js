// Aliz-OS v1.23.0 — Aliz-DB : mini moteur SQL embarqué (pur, testable sous Node).
// Sous-ensemble : CREATE TABLE / DROP TABLE / INSERT / SELECT (JOIN, WHERE, ORDER BY, LIMIT, COUNT(*))
//               / UPDATE / DELETE / SHOW TABLES.
// db = { tables: { name: { cols: [{name, type}], rows: [{col: value}] } } }

export class SqlError extends Error {
  constructor(message, pos = null) {
    super(pos != null ? `${message} (position ${pos})` : message);
    this.name = 'SqlError';
    this.pos = pos;
  }
}

const KEYWORDS = new Set([
  'select', 'from', 'where', 'insert', 'into', 'values', 'update', 'set', 'delete',
  'create', 'table', 'drop', 'show', 'tables', 'join', 'inner', 'on', 'order', 'by',
  'limit', 'asc', 'desc', 'and', 'or', 'not', 'like', 'in', 'is', 'null', 'as',
  'count', 'distinct', 'text', 'integer', 'real', 'boolean', 'true', 'false'
]);

// ---------------- lexer ----------------
export function tokenize(sql) {
  const tokens = [];
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '-' && sql[i + 1] === '-') { while (i < n && sql[i] !== '\n') i++; continue; }
    if (c === '/' && sql[i + 1] === '*') { const end = sql.indexOf('*/', i + 2); i = end < 0 ? n : end + 2; continue; }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(sql[j])) j++;
      const word = sql.slice(i, j);
      tokens.push({ type: KEYWORDS.has(word.toLowerCase()) ? 'kw' : 'ident', value: word, pos: i });
      i = j; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(sql[i + 1] || ''))) {
      let j = i;
      while (j < n && /[0-9.]/.test(sql[j])) j++;
      const num = sql.slice(i, j);
      if (!/^\d*\.?\d+$/.test(num)) throw new SqlError(`Nombre invalide « ${num} »`, i);
      tokens.push({ type: 'num', value: Number(num), pos: i });
      i = j; continue;
    }
    if (c === "'") {
      let j = i + 1;
      let str = '';
      while (j < n) {
        if (sql[j] === "'" && sql[j + 1] === "'") { str += "'"; j += 2; continue; }
        if (sql[j] === "'") break;
        str += sql[j]; j++;
      }
      if (j >= n) throw new SqlError('Chaîne non terminée', i);
      tokens.push({ type: 'str', value: str, pos: i });
      i = j + 1; continue;
    }
    const two = sql.slice(i, i + 2);
    if (['<=', '>=', '!=', '<>'].includes(two)) { tokens.push({ type: 'op', value: two === '<>' ? '!=' : two, pos: i }); i += 2; continue; }
    if ('(),;=<>+-*/.'.includes(c)) { tokens.push({ type: c === '*' ? 'star' : 'op', value: c, pos: i }); i++; continue; }
    throw new SqlError(`Caractère inattendu « ${c} »`, i);
  }
  tokens.push({ type: 'eof', value: '', pos: n });
  return tokens;
}

// ---------------- parser ----------------
class Parser {
  constructor(tokens) { this.t = tokens; this.i = 0; }
  peek() { return this.t[this.i]; }
  next() { return this.t[this.i++]; }
  expect(type, value) {
    const tok = this.next();
    if (tok.type !== type || (value && tok.value.toLowerCase() !== value)) {
      throw new SqlError(`Attendu ${value || type}, reçu « ${tok.value || 'fin'} »`, tok.pos);
    }
    return tok;
  }
  kw(value) { // consomme si keyword
    const tok = this.peek();
    if (tok.type === 'kw' && tok.value.toLowerCase() === value) { this.i++; return true; }
    return false;
  }
  isKw(value) { const tok = this.peek(); return tok.type === 'kw' && tok.value.toLowerCase() === value; }
  ident() {
    const tok = this.next();
    if (tok.type !== 'ident') throw new SqlError(`Identifiant attendu, reçu « ${tok.value || 'fin'} »`, tok.pos);
    return tok.value;
  }
  // expr := orExpr ; orExpr := andExpr (OR andExpr)* ; andExpr := notExpr (AND notExpr)*
  // notExpr := NOT notExpr | comparison
  // comparison := additive (compOp additive | LIKE str | IN (list) | IS [NOT] NULL)?
  // additive := mult (('+'|'-') mult)* ; mult := unary (('*'|'/') unary)* ; unary := '-' unary | primary
  // primary := num | str | TRUE | FALSE | NULL | ident[.ident] | COUNT(*) | '(' expr ')'
  parseExpr() { return this.parseOr(); }
  parseOr() {
    let left = this.parseAnd();
    while (this.kw('or')) left = { kind: 'or', left, right: this.parseAnd() };
    return left;
  }
  parseAnd() {
    let left = this.parseNot();
    while (this.kw('and')) left = { kind: 'and', left, right: this.parseNot() };
    return left;
  }
  parseNot() {
    if (this.kw('not')) return { kind: 'not', expr: this.parseNot() };
    return this.parseComparison();
  }
  parseComparison() {
    const left = this.parseAdditive();
    const tok = this.peek();
    if (tok.type === 'op' && ['=', '!=', '<', '<=', '>', '>='].includes(tok.value)) {
      this.next();
      return { kind: 'cmp', op: tok.value, left, right: this.parseAdditive() };
    }
    if (this.kw('like')) return { kind: 'like', left, pattern: this.parseAdditive() };
    if (this.kw('in')) {
      this.expect('op', '(');
      const list = [];
      if (!(this.peek().type === 'op' && this.peek().value === ')')) {
        list.push(this.parseExpr());
        while (this.peek().value === ',') { this.next(); list.push(this.parseExpr()); }
      }
      this.expect('op', ')');
      return { kind: 'in', left, list, negated: false };
    }
    if (this.kw('is')) {
      const neg = this.kw('not');
      this.expect('kw', 'null');
      return { kind: 'isnull', left, negated: neg };
    }
    return left;
  }
  parseAdditive() {
    let left = this.parseMult();
    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.next().value;
      left = { kind: 'arith', op, left, right: this.parseMult() };
    }
    return left;
  }
  parseMult() {
    let left = this.parseUnary();
    while (this.peek().value === '*' || this.peek().value === '/') {
      const op = this.next().value;
      left = { kind: 'arith', op, left, right: this.parseUnary() };
    }
    return left;
  }
  parseUnary() {
    if (this.peek().type === 'op' && this.peek().value === '-') { this.next(); return { kind: 'neg', expr: this.parseUnary() }; }
    return this.parsePrimary();
  }
  parsePrimary() {
    const tok = this.peek();
    if (tok.type === 'num') { this.next(); return { kind: 'lit', value: tok.value }; }
    if (tok.type === 'str') { this.next(); return { kind: 'lit', value: tok.value }; }
    if (tok.type === 'kw' && tok.value.toLowerCase() === 'true') { this.next(); return { kind: 'lit', value: true }; }
    if (tok.type === 'kw' && tok.value.toLowerCase() === 'false') { this.next(); return { kind: 'lit', value: false }; }
    if (tok.type === 'kw' && tok.value.toLowerCase() === 'null') { this.next(); return { kind: 'lit', value: null }; }
    if (tok.type === 'op' && tok.value === '(') {
      this.next();
      const e = this.parseExpr();
      this.expect('op', ')');
      return e;
    }
    if (tok.type === 'ident' || (tok.type === 'kw' && tok.value.toLowerCase() === 'count')) {
      const name = this.next().value;
      if (this.peek().value === '.' && this.t[this.i + 1] && this.t[this.i + 1].type === 'ident') {
        this.next();
        const col = this.next().value;
        return { kind: 'col', table: name, name: col };
      }
      if (name.toLowerCase() === 'count' && this.peek().value === '(') {
        this.next();
        if (this.peek().value === '*') { this.next(); } else { this.parseExpr(); }
        this.expect('op', ')');
        return { kind: 'count' };
      }
      return { kind: 'col', table: null, name };
    }
    throw new SqlError(`Expression inattendue « ${tok.value || 'fin'} »`, tok.pos);
  }
  parseSelectList() {
    const items = [];
    if (this.peek().value === '*') { this.next(); items.push({ kind: 'star' }); }
    else {
      for (;;) {
        if (this.isKw('count')) {
          const e = this.parsePrimary();
          items.push({ kind: 'expr', expr: e, alias: null });
        } else {
          const e = this.parsePrimary();
          if (e.kind !== 'col' && e.kind !== 'lit') throw new SqlError('Colonne attendue dans SELECT', this.peek().pos);
          items.push({ kind: 'expr', expr: e, alias: null });
        }
        if (this.kw('as')) items[items.length - 1].alias = this.ident();
        else if (this.peek().type === 'ident') items[items.length - 1].alias = this.ident();
        if (this.peek().value === ',') { this.next(); continue; }
        break;
      }
    }
    return items;
  }
  parseStatement() {
    if (this.kw('select')) return this.parseSelect();
    if (this.kw('insert')) return this.parseInsert();
    if (this.kw('create')) return this.parseCreate();
    if (this.kw('drop')) return this.parseDrop();
    if (this.kw('update')) return this.parseUpdate();
    if (this.kw('delete')) return this.parseDelete();
    if (this.kw('show')) return this.parseShow();
    const tok = this.peek();
    throw new SqlError(`Instruction inconnue « ${tok.value || 'fin'} »`, tok.pos);
  }
  parseSelect() {
    const select = this.parseSelectList();
    this.expect('kw', 'from');
    const from = this.ident();
    let alias = null;
    if (this.peek().type === 'ident') alias = this.ident();
    let join = null;
    if (this.kw('join') || this.kw('inner')) {
      if (this.t[this.i - 1].value.toLowerCase() === 'inner') this.kw('join');
      const jt = this.ident();
      let jalias = null;
      if (this.peek().type === 'ident') jalias = this.ident();
      this.expect('kw', 'on');
      const on = this.parseExpr();
      join = { table: jt, alias: jalias, on };
    }
    let where = null;
    if (this.kw('where')) where = this.parseExpr();
    let orderBy = null;
    if (this.kw('order')) {
      this.expect('kw', 'by');
      orderBy = [];
      for (;;) {
        const e = this.parsePrimary();
        let dir = 'asc';
        if (this.kw('asc')) dir = 'asc';
        else if (this.kw('desc')) dir = 'desc';
        orderBy.push({ expr: e, dir });
        if (this.peek().value === ',') { this.next(); continue; }
        break;
      }
    }
    let limit = null;
    if (this.kw('limit')) {
      const tok = this.expect('num');
      limit = tok.value;
    }
    return { type: 'select', select, from, alias, join, where, orderBy, limit };
  }
  parseInsert() {
    this.expect('kw', 'into');
    const table = this.ident();
    let cols = null;
    if (this.peek().value === '(') {
      this.next();
      cols = [];
      for (;;) { cols.push(this.ident()); if (this.peek().value === ',') { this.next(); continue; } break; }
      this.expect('op', ')');
    }
    this.expect('kw', 'values');
    const rows = [];
    for (;;) {
      this.expect('op', '(');
      const vals = [];
      for (;;) { vals.push(this.parseExpr()); if (this.peek().value === ',') { this.next(); continue; } break; }
      this.expect('op', ')');
      rows.push(vals);
      if (this.peek().value === ',') { this.next(); continue; }
      break;
    }
    return { type: 'insert', table, cols, rows };
  }
  parseCreate() {
    this.expect('kw', 'table');
    const name = this.ident();
    this.expect('op', '(');
    const cols = [];
    for (;;) {
      const colName = this.ident();
      const typeTok = this.next();
      if (typeTok.type !== 'kw' || !['text', 'integer', 'real', 'boolean'].includes(typeTok.value.toLowerCase())) {
        throw new SqlError(`Type attendu (TEXT/INTEGER/REAL/BOOLEAN), reçu « ${typeTok.value} »`, typeTok.pos);
      }
      cols.push({ name: colName, type: typeTok.value.toLowerCase() });
      if (this.peek().value === ',') { this.next(); continue; }
      break;
    }
    this.expect('op', ')');
    return { type: 'create', name, cols };
  }
  parseDrop() {
    this.expect('kw', 'table');
    const name = this.ident();
    return { type: 'drop', name };
  }
  parseUpdate() {
    const table = this.ident();
    this.expect('kw', 'set');
    const sets = [];
    for (;;) {
      const col = this.ident();
      this.expect('op', '=');
      sets.push({ col, value: this.parseExpr() });
      if (this.peek().value === ',') { this.next(); continue; }
      break;
    }
    let where = null;
    if (this.kw('where')) where = this.parseExpr();
    return { type: 'update', table, sets, where };
  }
  parseDelete() {
    this.expect('kw', 'from');
    const table = this.ident();
    let where = null;
    if (this.kw('where')) where = this.parseExpr();
    return { type: 'delete', table, where };
  }
  parseShow() {
    this.expect('kw', 'tables');
    return { type: 'show' };
  }
}

// ---------------- évaluation ----------------
function likeToRegex(pattern) {
  const esc = String(pattern).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  return new RegExp(`^${esc}$`, 'i');
}

function coerce(type, value) {
  if (value === null || value === undefined) return null;
  switch (type) {
    case 'integer': { const n = Number(value); return Number.isInteger(n) ? n : (Number.isFinite(n) ? Math.trunc(n) : null); }
    case 'real': { const n = Number(value); return Number.isFinite(n) ? n : null; }
    case 'boolean': return value === true || value === 'true' || value === 1;
    default: return String(value);
  }
}

function evalExpr(expr, row, tables) {
  switch (expr.kind) {
    case 'lit': return expr.value;
    case 'col': {
      if (expr.table) {
        const t = tables[String(expr.table).toLowerCase()];
        if (t && Object.prototype.hasOwnProperty.call(t, expr.name)) return t[expr.name];
        throw new SqlError(`Colonne inconnue ${expr.table}.${expr.name}`);
      }
      // non qualifié : cherche dans la ligne fusionnée (les clés de la ligne jointe sont préfixées si conflit)
      if (Object.prototype.hasOwnProperty.call(row, expr.name)) return row[expr.name];
      // sinon recherche dans toutes les tables de la ligne (clés préfixées table.col)
      for (const k of Object.keys(row)) {
        if (k.endsWith('.' + expr.name)) return row[k];
      }
      throw new SqlError(`Colonne inconnue « ${expr.name} »`);
    }
    case 'count': return row.__count;
    case 'neg': { const v = evalExpr(expr.expr, row, tables); return v == null ? null : -v; }
    case 'arith': {
      const a = evalExpr(expr.left, row, tables);
      const b = evalExpr(expr.right, row, tables);
      if (a == null || b == null) return null;
      if (expr.op === '+') return a + b;
      if (expr.op === '-') return a - b;
      if (expr.op === '*') return a * b;
      if (expr.op === '/') return b === 0 ? null : a / b;
      return null;
    }
    case 'and': {
      const a = evalExpr(expr.left, row, tables);
      if (a === false) return false;
      if (a == null) return null;
      const b = evalExpr(expr.right, row, tables);
      if (b === false) return false;
      if (b == null) return null;
      return true;
    }
    case 'or': {
      const a = evalExpr(expr.left, row, tables);
      if (a === true) return true;
      const b = evalExpr(expr.right, row, tables);
      if (b === true) return true;
      if (a == null || b == null) return null;
      return false;
    }
    case 'not': {
      const v = evalExpr(expr.expr, row, tables);
      return v == null ? null : !v;
    }
    case 'cmp': {
      const a = evalExpr(expr.left, row, tables);
      const b = evalExpr(expr.right, row, tables);
      if (a == null || b == null) return null;
      const na = Number(a); const nb = Number(b);
      const x = (Number.isFinite(na) && Number.isFinite(nb) && a !== '' && b !== '') ? na : a;
      const y = (Number.isFinite(na) && Number.isFinite(nb) && a !== '' && b !== '') ? nb : b;
      switch (expr.op) {
        case '=': return x === y;
        case '!=': return x !== y;
        case '<': return x < y;
        case '<=': return x <= y;
        case '>': return x > y;
        case '>=': return x >= y;
      }
      return null;
    }
    case 'like': {
      const v = evalExpr(expr.left, row, tables);
      const p = evalExpr(expr.pattern, row, tables);
      if (v == null || p == null) return null;
      return likeToRegex(p).test(String(v));
    }
    case 'in': {
      const v = evalExpr(expr.left, row, tables);
      if (v == null) return null;
      let found = false; let hasNull = false;
      for (const item of expr.list) {
        const iv = evalExpr(item, row, tables);
        if (iv == null) { hasNull = true; continue; }
        if (iv === v) found = true;
      }
      if (found) return true;
      return hasNull ? null : false;
    }
    case 'isnull': {
      const v = evalExpr(expr.left, row, tables);
      return expr.negated ? v !== null : v === null;
    }
    default: throw new SqlError(`Expression non supportée: ${expr.kind}`);
  }
}

function getTable(db, name) {
  const t = db.tables[name.toLowerCase()];
  if (!t) throw new SqlError(`Table inconnue « ${name} »`);
  return t;
}

// ---------------- exécution ----------------
export function createDb() {
  return { tables: {} };
}

export function sanitizeDb(input) {
  const out = createDb();
  if (!input || typeof input !== 'object' || !input.tables) return out;
  for (const [name, t] of Object.entries(input.tables)) {
    if (!/^[a-z_][a-z0-9_]{0,40}$/i.test(name)) continue;
    if (!t || !Array.isArray(t.cols) || !Array.isArray(t.rows)) continue;
    const cols = t.cols.filter((c) => c && typeof c.name === 'string' && /^[a-z_][a-z0-9_]{0,40}$/i.test(c.name))
      .slice(0, 50).map((c) => ({ name: c.name, type: ['text', 'integer', 'real', 'boolean'].includes(c.type) ? c.type : 'text' }));
    if (!cols.length) continue;
    const rows = t.rows.slice(0, 100000).map((r) => {
      const o = {};
      for (const c of cols) if (r && Object.prototype.hasOwnProperty.call(r, c.name)) o[c.name] = r[c.name];
      return o;
    });
    out.tables[name.toLowerCase()] = { cols, rows };
  }
  return out;
}

export function exec(db, sql) {
  if (typeof sql !== 'string' || !sql.trim()) throw new SqlError('Requête vide');
  const p = new Parser(tokenize(sql));
  const st = p.parseStatement();
  if (p.peek().type === 'op' && p.peek().value === ';') p.next();
  if (p.peek().type !== 'eof') throw new SqlError(`Jeton inattendu « ${p.peek().value} »`, p.peek().pos);
  switch (st.type) {
    case 'show': {
      const rows = Object.entries(db.tables).map(([name, t]) => ({ table: name, colonnes: t.cols.length, lignes: t.rows.length }));
      return { ok: true, statement: 'show', columns: ['table', 'colonnes', 'lignes'], rows, rowCount: rows.length };
    }
    case 'create': {
      const key = st.name.toLowerCase();
      if (db.tables[key]) throw new SqlError(`La table « ${st.name} » existe déjà`);
      if (!st.cols.length) throw new SqlError('La table doit avoir au moins une colonne');
      db.tables[key] = { cols: st.cols, rows: [] };
      return { ok: true, statement: 'create', message: `Table « ${st.name} » créée (${st.cols.map((c) => c.name).join(', ')})` };
    }
    case 'drop': {
      const key = st.name.toLowerCase();
      if (!db.tables[key]) throw new SqlError(`Table inconnue « ${st.name} »`);
      delete db.tables[key];
      return { ok: true, statement: 'drop', message: `Table « ${st.name} » supprimée` };
    }
    case 'insert': {
      const t = getTable(db, st.table);
      let count = 0;
      for (const vals of st.rows) {
        const row = {};
        const cols = st.cols || t.cols.map((c) => c.name);
        if (vals.length !== cols.length) throw new SqlError(`INSERT: ${vals.length} valeur(s) pour ${cols.length} colonne(s)`);
        cols.forEach((c, i) => {
          const decl = t.cols.find((x) => x.name === c);
          if (!decl) throw new SqlError(`Colonne inconnue « ${c} »`);
          row[c] = coerce(decl.type, evalExpr(vals[i], {}, {}));
        });
        t.rows.push(row);
        count++;
      }
      return { ok: true, statement: 'insert', rowCount: count, message: `${count} ligne(s) insérée(s)` };
    }
    case 'select': {
      const t1 = getTable(db, st.from);
      const n1 = (st.alias || st.from).toLowerCase();
      let rows = t1.rows.map((r) => ({ ...r, __tables: { [n1]: r } }));
      let t2 = null; let n2 = null;
      if (st.join) {
        t2 = getTable(db, st.join.table);
        n2 = (st.join.alias || st.join.table).toLowerCase();
        const joined = [];
        for (const r1 of rows) {
          for (const r2 of t2.rows) {
            const merged = { ...r1 };
            for (const [k, v] of Object.entries(r2)) {
              if (k === '__tables') continue;
              if (Object.prototype.hasOwnProperty.call(merged, k)) merged[`${n2}.${k}`] = v;
              else merged[k] = v;
            }
            merged.__tables = { ...(r1.__tables || {}), [n2]: r2 };
            joined.push(merged);
          }
        }
        rows = joined.filter((m) => {
          const tables = {};
          for (const [tn, r] of Object.entries(m.__tables || {})) tables[tn] = r;
          return !!evalExpr(st.join.on, m, tables);
        });
      }
      if (st.where) {
        rows = rows.filter((r) => {
          const tables = {};
          for (const [tn, rr] of Object.entries(r.__tables || {})) tables[tn] = rr;
          return !!evalExpr(st.where, r, tables);
        });
      }
      // ORDER BY + LIMIT s'appliquent AVANT la projection (peuvent référencer des colonnes non sélectionnées)
      if (st.orderBy) {
        for (const ob of [...st.orderBy].reverse()) {
          rows.sort((a, b) => {
            const tablesA = a.__tables || {}; const tablesB = b.__tables || {};
            const va = evalExpr(ob.expr, a, tablesA);
            const vb = evalExpr(ob.expr, b, tablesB);
            if (va == null && vb == null) return 0;
            if (va == null) return 1;
            if (vb == null) return -1;
            const na = Number(va); const nb = Number(vb);
            const cmp = (Number.isFinite(na) && Number.isFinite(nb)) ? na - nb : String(va).localeCompare(String(vb));
            return ob.dir === 'desc' ? -cmp : cmp;
          });
        }
      }
      if (st.limit != null) rows = rows.slice(0, Math.max(0, Math.floor(st.limit)));
      // projection
      const isStar = st.select.length === 1 && st.select[0].kind === 'star';
      const hasCount = st.select.some((s) => s.expr && s.expr.kind === 'count');
      let columns; let outRows;
      if (hasCount && !isStar) {
        columns = st.select.map((s) => s.alias || (s.expr.kind === 'count' ? 'count' : s.expr.name || '?'));
        const o = {};
        for (const s of st.select) {
          const key = s.alias || (s.expr.kind === 'count' ? 'count' : s.expr.name || '?');
          if (s.expr.kind === 'count') o[key] = rows.length;
          else o[key] = rows.length ? evalExpr(s.expr, rows[0], rows[0].__tables || {}) : null;
        }
        outRows = [o];
      } else {
        columns = isStar ? t1.cols.map((c) => c.name) : st.select.map((s) => s.alias || (s.expr.kind === 'col' ? s.expr.name : '?'));
        outRows = rows.map((r) => {
          if (isStar) {
            const o = {};
            for (const c of t1.cols) o[c.name] = r[c.name] ?? null;
            if (t2) for (const c of t2.cols) o[`${n2}.${c.name}`] = r[`${n2}.${c.name}`] ?? r[c.name] ?? null;
            return o;
          }
          const o = {};
          const tables = r.__tables || {};
          for (const s of st.select) {
            const key = s.alias || (s.expr.kind === 'col' ? s.expr.name : '?');
            o[key] = evalExpr(s.expr, r, tables);
          }
          return o;
        });
      }
      return { ok: true, statement: 'select', columns, rows: outRows, rowCount: outRows.length };
    }
    case 'update': {
      const t = getTable(db, st.table);
      let count = 0;
      for (const r of t.rows) {
        if (st.where && !evalExpr(st.where, r, {})) continue;
        for (const s of st.sets) {
          const decl = t.cols.find((c) => c.name === s.col);
          if (!decl) throw new SqlError(`Colonne inconnue « ${s.col} »`);
          r[s.col] = coerce(decl.type, evalExpr(s.value, r, {}));
        }
        count++;
      }
      return { ok: true, statement: 'update', rowCount: count, message: `${count} ligne(s) modifiée(s)` };
    }
    case 'delete': {
      const t = getTable(db, st.table);
      const before = t.rows.length;
      if (st.where) t.rows = t.rows.filter((r) => !evalExpr(st.where, r, {}));
      else t.rows = [];
      return { ok: true, statement: 'delete', rowCount: before - t.rows.length, message: `${before - t.rows.length} ligne(s) supprimée(s)` };
    }
    default:
      throw new SqlError(`Instruction non supportée: ${st.type}`);
  }
}

// Exécute plusieurs requêtes séparées par ;
export function execScript(db, script) {
  const results = [];
  const parts = splitStatements(script);
  for (const part of parts) {
    if (!part.trim()) continue;
    try { results.push(exec(db, part)); }
    catch (err) { results.push({ ok: false, error: err.message }); throw err; }
  }
  return results;
}

export function splitStatements(script) {
  const out = [];
  let cur = '';
  let inStr = false;
  for (let i = 0; i < script.length; i++) {
    const c = script[i];
    if (inStr) {
      cur += c;
      if (c === "'" && script[i + 1] === "'") { cur += script[i + 1]; i++; continue; }
      if (c === "'") inStr = false;
      continue;
    }
    if (c === "'") { inStr = true; cur += c; continue; }
    if (c === ';' && !inStr) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

export function formatTable(result) {
  if (!result.ok) return `Erreur : ${result.error || result.message}`;
  if (!result.columns) return result.message || 'OK';
  const cols = result.columns;
  const rows = result.rows.map((r) => cols.map((c) => {
    const v = r[c];
    return v === null || v === undefined ? 'NULL' : String(v);
  }));
  const widths = cols.map((c, i) => Math.max(c.length, ...rows.map((r) => r[i].length), 3));
  const line = (cells) => ' ' + cells.map((c, i) => c.padEnd(widths[i])).join(' | ') + ' ';
  const sep = '+' + widths.map((w) => '-'.repeat(w + 2)).join('+') + '+';
  return [sep, line(cols), sep, ...rows.map(line), sep, `${result.rowCount} ligne(s)`].join('\n');
}
