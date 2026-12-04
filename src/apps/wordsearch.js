// ---- Mots mêlés (grille de lettres, mots FR cachés) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt, pick } from '../core/gamekit.js';

export const WORDS = ['CHAT', 'CHIEN', 'MAISON', 'SOLEIL', 'LIVRE', 'ARBRE', 'FLEUR', 'TABLE'];
export const N = 12;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function emptyGrid(n = N) {
  return Array.from({ length: n }, () => Array(n).fill(''));
}
export function placeWords(grid, words, rng = Math.random) {
  // place chaque mot dans une direction aléatoire si la place est libre ; renvoie {word: [cells]}
  const placed = {};
  const g = grid.map((r) => r.slice());
  for (const w of words) {
    let ok = false;
    for (let attempt = 0; attempt < 60 && !ok; attempt++) {
      const [dx, dy] = DIRS8[Math.floor(rng() * DIRS8.length)];
      const sx = Math.floor(rng() * N), sy = Math.floor(rng() * N);
      const cells = [];
      let fits = true;
      for (let i = 0; i < w.length; i++) {
        const x = sx + dx * i, y = sy + dy * i;
        if (x < 0 || y < 0 || x >= N || y >= N) { fits = false; break; }
        if (g[y][x] !== '' && g[y][x] !== w[i]) { fits = false; break; }
        cells.push([x, y]);
      }
      if (fits) {
        for (let i = 0; i < w.length; i++) {
          const [x, y] = cells[i];
          g[y][x] = w[i];
        }
        placed[w] = cells;
        ok = true;
      }
    }
    if (!ok) return null; // échec de placement
  }
  return { grid: g, placed };
}
export function fillRandom(grid, rng = Math.random) {
  const g = grid.map((r) => r.slice());
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x] === '') g[y][x] = LETTERS[Math.floor(rng() * 26)];
  return g;
}
export function genPuzzle(words = WORDS, rng = Math.random) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const r = placeWords(emptyGrid(), words, rng);
    if (r) return { grid: fillRandom(r.grid, rng), placed: r.placed };
  }
  return null;
}
// extrait la ligne droite entre deux cellules (8 directions) ou null
export function lineBetween(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.max(Math.abs(dx), Math.abs(dy));
  if (len === 0) return null;
  const sx = Math.sign(dx), sy = Math.sign(dy);
  if (Math.abs(dx) !== Math.abs(dy) && dx !== 0 && dy !== 0) return null; // pas aligné
  const cells = [];
  for (let i = 0; i <= len; i++) cells.push([a[0] + sx * i, a[1] + sy * i]);
  return cells;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Mots mêlés', icon: '🔎', dom: true, boardCols: N, boardRows: N,
    hint: 'Cliquez la PREMIÈRE lettre d\'un mot puis la DERNIÈRE (ligne droite, 8 directions). Trouvez les 8 mots de la liste !'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'wordsearch');
  gk.setBest(best);
  let puzzle, found, sel, running, tries;

  function newGame() {
    puzzle = genPuzzle();
    found = new Set();
    sel = null;
    tries = 0;
    running = true;
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    board.style.gap = '2px';
    const foundCells = new Set();
    for (const w of found) for (const [x, y] of puzzle.placed[w]) foundCells.add(x + ',' + y);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const c = document.createElement('button');
        c.className = 'gk-cell';
        c.type = 'button';
        c.style.cssText = 'min-height:0;aspect-ratio:1;padding:0;font-size:13px;font-weight:700;font-family:var(--mono);';
        c.textContent = puzzle.grid[y][x];
        if (foundCells.has(x + ',' + y)) { c.style.background = 'rgba(74,222,128,.4)'; }
        if (sel && sel[0] === x && sel[1] === y) { c.style.outline = '2px solid var(--accent)'; }
        c.addEventListener('click', () => clickCell(x, y));
        board.appendChild(c);
      }
    }
    // liste des mots
    let list = board.parentElement.querySelector('.gk-wordlist');
    if (!list) {
      list = document.createElement('div');
      list.className = 'gk-row gk-wordlist';
      list.style.marginTop = '6px';
      board.parentElement.appendChild(list);
      gk._wordlist = list;
    }
    list.innerHTML = '';
    for (const w of WORDS) {
      const c = document.createElement('span');
      c.className = 'gk-chip';
      if (found.has(w)) { c.style.textDecoration = 'line-through'; c.style.opacity = '.6'; }
      c.textContent = w;
      list.appendChild(c);
    }
    gk.hintEl.innerHTML = `Mots trouvés : <b>${found.size}/${WORDS.length}</b> · Essais : ${tries} · Score <b>${gk.scoreEl.textContent}</b>`;
  }
  function clickCell(x, y) {
    if (!running) return;
    if (!sel) { sel = [x, y]; beep(600, 0.03, 'triangle', 0.03); render(); return; }
    const cells = lineBetween(sel, [x, y]);
    sel = null;
    if (!cells) { beep(200, 0.05, 'sawtooth'); render(); return; }
    tries++;
    let word = cells.map(([cx, cy]) => puzzle.grid[cy][cx]).join('');
    let rev = [...cells].reverse();
    let wordRev = rev.map(([cx, cy]) => puzzle.grid[cy][cx]).join('');
    const hit = WORDS.find((w) => !found.has(w) && (w === word || w === wordRev));
    if (hit) {
      found.add(hit);
      beepSeq([[660, 0.05], [880, 0.08]]);
      if (found.size === WORDS.length) {
        running = false;
        const score = Math.max(100, 1000 - tries * 30);
        gk.setScore(score);
        if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'wordsearch', best); }
        beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.18]]);
        gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏆 Tous les mots trouvés !</div>
          <div class="gk-ov-score">${tries} essais · Score <b>${score}</b> · Record <b>${best}</b></div>
          <button class="fe-btn primary gk-replay" type="button">↺ Nouvelle grille (Entrée)</button></div>`);
        overlay.querySelector('.gk-replay').addEventListener('click', newGame);
      }
    } else {
      beep(240, 0.07, 'sawtooth');
    }
    render();
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok' && !running) newGame(); });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🔎 Mots mêlés</div>
    <div class="gk-ov-sub">8 mots français cachés dans une grille ${N}×${N}, en ligne droite (8 directions).</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => {
    offKeys();
    gk.newBtn.removeEventListener('click', newGame);
    if (gk._wordlist) gk._wordlist.remove();
  };
}
