// ---- Sokoban (5 niveaux) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest } from '../core/gamekit.js';

export const LEVELS = [
  [
    '########',
    '#......#',
    '#..$...#',
    '#..@..##',
    '#..$...#',
    '########'
  ],
  [
    '#######',
    '#.....#',
    '#.##..#',
    '#.$@$.#',
    '#.##..#',
    '#.....#',
    '#######'
  ],
  [
    '########',
    '#..#...#',
    '#..$.#.#',
    '#.$@$.##',
    '#..#...#',
    '########'
  ],
  [
    '#########',
    '#.......#',
    '#.##.##.#',
    '#.$...$.#',
    '#..@....#',
    '#.##.##.#',
    '#.......#',
    '#########'
  ],
  [
    '##########',
    '#....#...#',
    '#.$$...#.#',
    '#..##.$#.#',
    '##.@..$#.#',
    '#..##..#.#',
    '#....#...#',
    '##########'
  ]
];

export function parseLevel(rows) {
  const h = rows.length, w = rows[0].length;
  const walls = [], boxes = new Set(), targets = new Set();
  let player = null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === '#') walls.push(x + ',' + y);
      else if (ch === '$') boxes.add(x + ',' + y);
      else if (ch === '.') targets.add(x + ',' + y);
      else if (ch === '@') player = { x, y };
      else if (ch === '*') { boxes.add(x + ',' + y); targets.add(x + ',' + y); }
    }
  }
  return { w, h, walls: new Set(walls), boxes, targets, player };
}
// tente de déplacer le joueur ; renvoie {moved, pushed}
export function tryMove(st, dx, dy) {
  const nx = st.player.x + dx, ny = st.player.y + dy;
  const k = nx + ',' + ny;
  if (st.walls.has(k)) return { moved: false, pushed: false };
  if (st.boxes.has(k)) {
    const bx = nx + dx, by = ny + dy;
    const bk = bx + ',' + by;
    if (st.walls.has(bk) || st.boxes.has(bk)) return { moved: false, pushed: false };
    st.boxes.delete(k);
    st.boxes.add(bk);
    st.player.x = nx; st.player.y = ny;
    return { moved: true, pushed: true };
  }
  st.player.x = nx; st.player.y = ny;
  return { moved: true, pushed: false };
}
export function isWon(st) {
  for (const t of st.targets) if (!st.boxes.has(t)) return false;
  return true;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Sokoban', icon: '📦', dom: true, pad: true,
    hint: 'Poussez chaque 📦 sur une cible ◻. Flèches/ZQSD/swipe/pavé · Z = annuler · R = recommencer le niveau · N = niveau suivant.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'sokoban');
  gk.setBest(best);
  let level, st, moves, history, running;

  function loadLevel(i) {
    level = ((i % LEVELS.length) + LEVELS.length) % LEVELS.length;
    const parsed = parseLevel(LEVELS[level]);
    st = { ...parsed, boxes: new Set(parsed.boxes) };
    moves = 0; history = [];
    running = true;
    gk.hideOverlay();
    render();
  }
  function render() {
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${st.w},1fr)`;
    board.style.gridTemplateRows = `repeat(${st.h},1fr)`;
    for (let y = 0; y < st.h; y++) {
      for (let x = 0; x < st.w; x++) {
        const k = x + ',' + y;
        const c = document.createElement('div');
        c.className = 'gk-cell no-click';
        c.style.minHeight = '30px';
        c.style.fontSize = '18px';
        if (st.walls.has(k)) { c.style.background = '#1e2a5e'; c.style.borderColor = 'transparent'; }
        else if (st.targets.has(k)) c.style.background = 'rgba(250,204,21,.14)';
        if (st.boxes.has(k)) c.textContent = st.targets.has(k) ? '✅' : '📦';
        else if (st.player.x === x && st.player.y === y) c.textContent = '🧑';
        else if (st.targets.has(k)) c.textContent = '◻';
        board.appendChild(c);
      }
    }
    gk.hintEl.innerHTML = `Niveau <b>${level + 1}/${LEVELS.length}</b> · Coups : <b>${moves}</b> · Z annuler · R recommencer · Score <b>${gk.scoreEl.textContent}</b>`;
  }
  function move(dx, dy) {
    if (!running) return;
    const before = JSON.stringify({ p: st.player, b: [...st.boxes] });
    const r = tryMove(st, dx, dy);
    if (!r.moved) { beep(200, 0.05, 'sawtooth'); return; }
    moves++;
    history.push(before);
    beep(r.pushed ? 300 : 550, 0.04, r.pushed ? 'square' : 'triangle');
    render();
    if (isWon(st)) {
      running = false;
      const pts = 100 + Math.max(0, 200 - moves * 4);
      const score = (Number(gk.scoreEl.textContent) || 0) + pts;
      gk.setScore(score);
      if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'sokoban', best); }
      beepSeq([[523, 0.08], [659, 0.08], [784, 0.12]]);
      const last = level >= LEVELS.length - 1;
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🏆 Niveau ${level + 1} réussi en ${moves} coups !</div>
        <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">${last ? '↺ Tout recommencer' : '▶ Niveau suivant'} (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', () => loadLevel(last ? 0 : level + 1));
    }
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok' && !running) loadLevel(level + 1);
    if (ev.key === 'z' || ev.key === 'Z') {
      const prev = history.pop();
      if (prev && running) {
        const p = JSON.parse(prev);
        st.player = p.p;
        st.boxes = new Set(p.b);
        moves = Math.max(0, moves - 1);
        beep(400, 0.04, 'square');
        render();
      }
      return;
    }
    if (ev.key === 'r' || ev.key === 'R') { loadLevel(level); return; }
    if (ev.key === 'n' || ev.key === 'N') { loadLevel(level + 1); return; }
    if (ev.dir && running) move(ev.dir.x, ev.dir.y);
  });
  const offPad = gk.padEl ? (() => {
    // pavé directionnel simple
    gk.padEl.innerHTML = `<div class="gk-dpad">
      <span></span><button class="fe-btn gk-m" type="button" data-d="0,-1">▲</button><span></span>
      <button class="fe-btn gk-m" type="button" data-d="-1,0">◀</button><span></span>
      <button class="fe-btn gk-m" type="button" data-d="1,0">▶</button>
      <span></span><button class="fe-btn gk-m" type="button" data-d="0,1">▼</button><span></span>
    </div>`;
    const fns = [];
    gk.padEl.querySelectorAll('[data-d]').forEach((b) => {
      const fn = (ev) => { ev.preventDefault(); const [x, y] = b.dataset.d.split(',').map(Number); move(x, y); };
      b.addEventListener('pointerdown', fn);
      fns.push(() => b.removeEventListener('pointerdown', fn));
    });
    return () => fns.forEach((f) => f());
  })() : () => {};
  gk.newBtn.addEventListener('click', () => loadLevel(level));
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">📦 Sokoban</div>
    <div class="gk-ov-sub">${LEVELS.length} niveaux. Poussez toutes les caisses sur les cibles sans les coincer.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', () => loadLevel(0));
  loadLevel(0);

  return () => { offKeys(); offPad(); gk.newBtn.removeEventListener('click', () => {}); };
}
