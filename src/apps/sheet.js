import { exists, readFile, writeFile, mkdir } from '../core/vfs.js';
import { createGrid, parseCsv, toCsv, setCell, getRaw, getValue, rcToRef, colName } from '../core/sheet.js';

export function mount(body, winCtx, opts = {}) {
  const app = document.createElement('div');
  app.className = 'app-sheet fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <button class="fe-btn fx-new">📄 Nouveau</button>
      <button class="fe-btn fx-open">📂 Ouvrir CSV…</button>
      <button class="fe-btn fx-save-csv">💾 Export CSV</button>
      <span class="fx-spacer"></span>
      <span class="fx-muted fx-cell-ref">A1</span>
      <input class="fx-input fx-formula fx-grow" placeholder="valeur ou =formule (ex: =SUM(A1:A3))" aria-label="Barre de formule">
    </div>
    <div class="fx-sheet-wrap"><table class="fx-sheet-table"></table></div>
  `;
  body.appendChild(app);

  const table = app.querySelector('.fx-sheet-table');
  const formulaEl = app.querySelector('.fx-formula');
  const refEl = app.querySelector('.fx-cell-ref');
  let grid = createGrid(30, 12);
  let selected = { r: 1, c: 1 };
  let currentPath = null;

  function render() {
    table.innerHTML = '';
    const head = document.createElement('tr');
    head.appendChild(document.createElement('th'));
    for (let c = 1; c <= grid.cols; c++) {
      const th = document.createElement('th');
      th.textContent = colName(c);
      head.appendChild(th);
    }
    table.appendChild(head);
    for (let r = 1; r <= grid.rows; r++) {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.textContent = r;
      tr.appendChild(th);
      for (let c = 1; c <= grid.cols; c++) {
        const td = document.createElement('td');
        const ref = rcToRef(r, c);
        const raw = getRaw(grid, ref);
        let val = '';
        if (raw !== '') {
          try { val = String(getValue(grid, ref)); } catch { val = raw; td.classList.add('err'); }
        }
        td.textContent = val;
        if (raw.startsWith('=')) td.classList.add('formula');
        if (r === selected.r && c === selected.c) td.classList.add('sel');
        td.dataset.ref = ref;
        td.addEventListener('click', () => select(r, c));
        td.addEventListener('dblclick', () => { select(r, c); formulaEl.focus(); formulaEl.select(); });
        tr.appendChild(td);
      }
      table.appendChild(tr);
    }
  }

  function select(r, c) {
    selected = { r, c };
    const ref = rcToRef(r, c);
    refEl.textContent = ref;
    formulaEl.value = getRaw(grid, ref);
    render();
  }

  function commit() {
    const ref = rcToRef(selected.r, selected.c);
    try {
      setCell(grid, ref, formulaEl.value);
      if (currentPath) winCtx.setTitle(`Tableur — ${currentPath.split('/').pop()}`);
      render();
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  }

  function move(dr, dc) {
    select(Math.min(grid.rows, Math.max(1, selected.r + dr)), Math.min(grid.cols, Math.max(1, selected.c + dc)));
  }

  formulaEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { commit(); move(1, 0); e.preventDefault(); }
    else if (e.key === 'Tab') { commit(); move(0, 1); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { commit(); move(1, 0); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { commit(); move(-1, 0); e.preventDefault(); }
  });
  formulaEl.addEventListener('blur', commit);

  table.addEventListener('keydown', (e) => {
    const map = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] };
    if (map[e.key]) { move(...map[e.key]); e.preventDefault(); }
    else if (e.key === 'Enter') { move(1, 0); e.preventDefault(); }
    else if (e.key.length === 1) { formulaEl.focus(); }
  });

  app.querySelector('.fx-new').addEventListener('click', () => { grid = createGrid(30, 12); currentPath = null; select(1, 1); winCtx.setTitle('Tableur'); });
  app.querySelector('.fx-open').addEventListener('click', () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.csv,text/csv';
    inp.addEventListener('change', () => {
      const f = inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        grid = parseCsv(String(rd.result || ''));
        currentPath = `/Documents/${f.name.replace(/\.csv$/i, '')}.csv`;
        select(1, 1);
        winCtx.setTitle(`Tableur — ${f.name}`);
        winCtx.notify(`${f.name} importé`, 'success');
      };
      rd.readAsText(f);
    });
    inp.click();
  });
  app.querySelector('.fx-save-csv').addEventListener('click', () => {
    const csv = toCsv(grid);
    if (!exists(winCtx.vfs, '/Documents')) mkdir(winCtx.vfs, '/Documents', { recursive: true });
    const name = currentPath || '/Documents/tableur.csv';
    try {
      writeFile(winCtx.vfs, name, csv);
      winCtx.changed();
      currentPath = name;
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name.split('/').pop();
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      winCtx.notify(`Exporté : ${name} (+ téléchargement)`, 'success');
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  });

  if (opts.file && exists(winCtx.vfs, opts.file)) {
    grid = parseCsv(readFile(winCtx.vfs, opts.file));
    currentPath = opts.file;
    winCtx.setTitle(`Tableur — ${opts.file.split('/').pop()}`);
  }
  render();
  select(1, 1);
}
