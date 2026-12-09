// Aliz-OS v1.23.0 — 🗄️ Aliz-DB : mini moteur SQL embarqué (app + persistance VFS).
import { loadJson, saveJson } from '../core/datastore.js';
import { createDb, sanitizeDb, exec, execScript, splitStatements, formatTable, SqlError } from '../core/sql.js';

const EXAMPLES = [
  "CREATE TABLE films (titre TEXT, annee INTEGER, note REAL)",
  "INSERT INTO films (titre, annee, note) VALUES ('Aliz-OS', 2026, 10), ('Navigateur', 2025, 8.5)",
  "SELECT * FROM films",
  "SELECT titre, note FROM films WHERE annee >= 2025 ORDER BY note DESC LIMIT 10",
  "SELECT f.titre, r.nom FROM films f JOIN realisateurs r ON r.film = f.titre",
  "UPDATE films SET note = 9 WHERE titre = 'Navigateur'",
  "DELETE FROM films WHERE annee < 2024",
  "SELECT COUNT(*) FROM films",
  "SHOW TABLES",
  "DROP TABLE films"
];

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-aldb fx-app';
  app.innerHTML = `
    <aside class="db-side">
      <div class="fx-toolbar"><b>🗄️ Aliz-DB</b><span class="fx-spacer"></span><button class="fe-btn db-refresh" title="Recharger le schéma">↻</button></div>
      <div class="db-tables fx-list"></div>
      <div class="fx-toolbar db-ex">
        <select class="db-examples fx-grow"><option value="">Exemples…</option></select>
      </div>
    </aside>
    <div class="db-main">
      <div class="fx-toolbar">
        <span class="fx-muted">SQL</span>
        <button class="fe-btn db-run primary" title="Exécuter (Ctrl+Entrée)">▶ Exécuter</button>
        <button class="fe-btn db-clear">🧹 Effacer</button>
        <span class="fx-spacer"></span>
        <span class="fx-muted db-status"></span>
      </div>
      <textarea class="db-sql" spellcheck="false" placeholder="SELECT * FROM ma_table;"></textarea>
      <div class="db-out" tabindex="0"></div>
    </div>
  `;
  body.appendChild(app);

  let db = sanitizeDb(loadJson(winCtx.vfs, 'aldb', null));
  // premier lancement : base de démo
  if (!Object.keys(db.tables).length) {
    try {
      exec(db, 'CREATE TABLE films (titre TEXT, annee INTEGER, note REAL, vu BOOLEAN)');
      exec(db, "INSERT INTO films (titre, annee, note, vu) VALUES ('Aliz-OS', 2026, 10, true), ('Navigateur', 2025, 8.5, true), ('Terminal', 2024, 7, false)");
      exec(db, 'CREATE TABLE realisateurs (nom TEXT, film TEXT)');
      exec(db, "INSERT INTO realisateurs (nom, film) VALUES ('happybug01', 'Aliz-OS')");
      saveJson(winCtx.vfs, 'aldb', db);
      winCtx.changed();
    } catch { /* noop */ }
  }

  const tablesEl = app.querySelector('.db-tables');
  const sqlEl = app.querySelector('.db-sql');
  const outEl = app.querySelector('.db-out');
  const statusEl = app.querySelector('.db-status');

  function persist() {
    saveJson(winCtx.vfs, 'aldb', db);
    winCtx.changed();
  }

  function renderTables() {
    tablesEl.innerHTML = '';
    const names = Object.keys(db.tables);
    if (!names.length) {
      const d = document.createElement('div');
      d.className = 'fx-empty';
      d.textContent = 'Aucune table — CREATE TABLE …';
      tablesEl.appendChild(d);
      return;
    }
    for (const name of names) {
      const t = db.tables[name];
      const row = document.createElement('button');
      row.className = 'fx-item db-table';
      row.innerHTML = `<span>🗃️</span><span class="fx-grow"></span><span class="fx-muted">${t.rows.length} lignes</span>`;
      row.querySelector('.fx-grow').textContent = name;
      row.title = t.cols.map((c) => `${c.name} ${c.type}`).join(', ');
      row.addEventListener('click', () => { sqlEl.value = `SELECT * FROM ${name} LIMIT 100;`; run(); });
      tablesEl.appendChild(row);
    }
  }

  function print(text, cls = '') {
    const div = document.createElement('pre');
    div.className = `db-line ${cls}`;
    div.textContent = text;
    outEl.appendChild(div);
    outEl.scrollTop = outEl.scrollHeight;
  }

  function run() {
    const script = sqlEl.value;
    if (!script.trim()) return;
    outEl.innerHTML = '';
    let mutated = false;
    for (const part of splitStatements(script)) {
      if (!part.trim()) continue;
      try {
        const r = exec(db, part);
        mutated = mutated || ['create', 'drop', 'insert', 'update', 'delete'].includes(r.statement);
        if (r.columns) print(formatTable(r));
        else print(r.message || 'OK', 'db-ok');
        statusEl.textContent = `${r.statement} — ${r.rowCount ?? ''} ligne(s)`;
      } catch (err) {
        print(`❌ ${err instanceof SqlError ? err.message : String(err)}`, 'db-err');
        statusEl.textContent = 'erreur';
        winCtx.notify(`SQL : ${err.message}`, 'error');
        break;
      }
    }
    if (mutated) { persist(); renderTables(); winCtx.notify('Base mise à jour 💾', 'save'); }
    winCtx.setTitle(`Aliz-DB (${Object.keys(db.tables).length} tables)`);
  }

  app.querySelector('.db-run').addEventListener('click', run);
  app.querySelector('.db-clear').addEventListener('click', () => { sqlEl.value = ''; outEl.innerHTML = ''; });
  app.querySelector('.db-refresh').addEventListener('click', () => { db = sanitizeDb(loadJson(winCtx.vfs, 'aldb', null)); renderTables(); });
  sqlEl.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') { ev.preventDefault(); run(); }
    ev.stopPropagation();
  });
  const ex = app.querySelector('.db-examples');
  for (const e of EXAMPLES) {
    const o = document.createElement('option');
    o.value = e;
    o.textContent = e.length > 60 ? e.slice(0, 57) + '…' : e;
    ex.appendChild(o);
  }
  ex.addEventListener('change', () => {
    if (ex.value) {
      sqlEl.value = (sqlEl.value ? sqlEl.value.replace(/;?\s*$/, ';\n') : '') + ex.value + ';';
      ex.value = '';
      sqlEl.focus();
    }
  });

  sqlEl.value = "SELECT * FROM films;\nSHOW TABLES;";
  renderTables();
  run();
  winCtx.setTitle(`Aliz-DB (${Object.keys(db.tables).length} tables)`);
  return () => {};
}
