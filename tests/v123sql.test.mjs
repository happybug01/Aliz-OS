// v1.23.0 — tests du mini moteur SQL (Aliz-DB).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb, sanitizeDb, exec, execScript, splitStatements, formatTable, tokenize, SqlError } from '../src/core/sql.js';

function seed(db) {
  exec(db, "CREATE TABLE films (titre TEXT, annee INTEGER, note REAL, vu BOOLEAN)");
  exec(db, "INSERT INTO films (titre, annee, note, vu) VALUES ('Aliz', 2026, 9.5, true), ('OS', 2025, 8, false), ('Nav', 2024, 7.25, true)");
  exec(db, "CREATE TABLE realisateurs (nom TEXT, film TEXT)");
  exec(db, "INSERT INTO realisateurs (nom, film) VALUES ('Moi', 'Aliz'), ('Toi', 'OS')");
}

test('sql: create + insert + select *', () => {
  const db = createDb();
  const r = exec(db, "CREATE TABLE t (a TEXT, b INTEGER)");
  assert.ok(r.ok && /créée/.test(r.message));
  const ins = exec(db, "INSERT INTO t (a, b) VALUES ('x', 1), ('y', 2)");
  assert.equal(ins.rowCount, 2);
  const sel = exec(db, 'SELECT * FROM t');
  assert.deepEqual(sel.columns, ['a', 'b']);
  assert.deepEqual(sel.rows, [{ a: 'x', b: 1 }, { a: 'y', b: 2 }]);
});

test('sql: WHERE avec AND/OR/comparaisons/LIKE/IN/IS NULL + arithmétique', () => {
  const db = createDb(); seed(db);
  assert.equal(exec(db, "SELECT titre FROM films WHERE annee >= 2025 AND vu = true").rows.length, 1);
  assert.equal(exec(db, "SELECT titre FROM films WHERE annee < 2025 OR note > 9").rows.length, 2);
  assert.deepEqual(exec(db, "SELECT titre FROM films WHERE titre LIKE 'O%'").rows.map(r=>r.titre), ['OS']);
  assert.deepEqual(exec(db, "SELECT titre FROM films WHERE annee IN (2024, 2026) ORDER BY annee DESC").rows.map(r=>r.titre), ['Aliz', 'Nav']);
  assert.equal(exec(db, "SELECT titre FROM films WHERE note * 2 > 15").rows.length, 2);
  assert.equal(exec(db, "SELECT titre FROM films WHERE vu IS NOT NULL").rows.length, 3);
  exec(db, "INSERT INTO films (titre, annee, note, vu) VALUES ('Nul', 2020, NULL, false)");
  assert.deepEqual(exec(db, "SELECT titre FROM films WHERE note IS NULL").rows.map(r=>r.titre), ['Nul']);
});

test('sql: ORDER BY multi + LIMIT + alias + COUNT(*)', () => {
  const db = createDb(); seed(db);
  const r = exec(db, "SELECT titre AS nom, annee FROM films ORDER BY annee DESC, titre ASC LIMIT 2");
  assert.deepEqual(r.columns, ['nom', 'annee']);
  assert.deepEqual(r.rows.map(x=>x.nom), ['Aliz', 'OS']);
  const c = exec(db, "SELECT COUNT(*) FROM films");
  assert.equal(c.rows[0].count, 3);
});

test('sql: JOIN ... ON + colonnes qualifiées', () => {
  const db = createDb(); seed(db);
  const r = exec(db, "SELECT f.titre, r.nom FROM films f JOIN realisateurs r ON r.film = f.titre WHERE f.annee >= 2025 ORDER BY f.titre");
  assert.deepEqual(r.rows, [{ titre: 'Aliz', nom: 'Moi' }, { titre: 'OS', nom: 'Toi' }]);
  const r2 = exec(db, "SELECT f.titre FROM films f JOIN realisateurs r ON r.film = f.titre WHERE f.annee >= 2026");
  assert.deepEqual(r2.rows, [{ titre: 'Aliz' }]);
});

test('sql: UPDATE + DELETE avec WHERE', () => {
  const db = createDb(); seed(db);
  const u = exec(db, "UPDATE films SET note = 10 WHERE titre = 'OS'");
  assert.equal(u.rowCount, 1);
  assert.equal(exec(db, "SELECT note FROM films WHERE titre='OS'").rows[0].note, 10);
  const d = exec(db, "DELETE FROM films WHERE annee < 2025");
  assert.equal(d.rowCount, 1);
  assert.equal(exec(db, "SELECT COUNT(*) FROM films").rows[0].count, 2);
});

test('sql: DROP + SHOW TABLES + coercion de types', () => {
  const db = createDb(); seed(db);
  const s = exec(db, 'SHOW TABLES');
  assert.equal(s.rows.length, 2);
  exec(db, 'DROP TABLE realisateurs');
  assert.throws(() => exec(db, 'SELECT * FROM realisateurs'), /inconnue/i);
  exec(db, "INSERT INTO films (titre, annee) VALUES ('Coerce', '2027')");
  const r = exec(db, "SELECT annee FROM films WHERE titre='Coerce'");
  assert.equal(r.rows[0].annee, 2027); // '2027' -> INTEGER
});

test('sql: erreurs avec position + script multi-requêtes + formatTable + sanitizeDb', () => {
  const db = createDb();
  assert.throws(() => exec(db, 'SELECT FROM'), SqlError);
  assert.throws(() => exec(db, "SELECT * FROM nowhere"), /inconnue/i);
  assert.throws(() => tokenize("SELECT 'abc"), /non terminée/);
  const res = execScript(db, "CREATE TABLE a (x INTEGER); INSERT INTO a (x) VALUES (1); INSERT INTO a (x) VALUES (2); SELECT * FROM a;");
  assert.equal(res.length, 4);
  assert.equal(res[3].rows.length, 2);
  assert.deepEqual(splitStatements("SELECT 'a;b'; SELECT 1"), ["SELECT 'a;b'", ' SELECT 1']);
  const txt = formatTable(res[3]);
  assert.ok(txt.includes('x') && txt.includes('2 ligne(s)'));
  const s = sanitizeDb({ tables: { ok: { cols: [{ name: 'a', type: 'integer' }], rows: [{ a: 1 }] }, 'bad name!': { cols: [], rows: [] } } });
  assert.ok(s.tables.ok && !s.tables['bad name!']);
  assert.equal(s.tables.ok.rows[0].a, 1);
});

test('sql: échappement guillemets + commentaires + point-virgule dans chaîne', () => {
  const db = createDb();
  exec(db, "CREATE TABLE t (s TEXT)");
  exec(db, "INSERT INTO t (s) VALUES ('l''été; ok') -- commentaire");
  assert.equal(exec(db, 'SELECT s FROM t').rows[0].s, "l'été; ok");
});
