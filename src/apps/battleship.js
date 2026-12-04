// ---- Bataille navale contre l'IA ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, randInt, shuffle } from '../core/gamekit.js';

export const N = 10;
export const SHIPS = [5, 4, 3, 3, 2];

export function placeShips(rng = Math.random) {
  // renvoie une grille NxN avec 'S' aux cases des bateaux
  const g = Array.from({ length: N }, () => Array(N).fill(0));
  for (const len of SHIPS) {
    let placed = false;
    while (!placed) {
      const horiz = rng() < 0.5;
      const r = randInt(N, rng), c = randInt(N, rng);
      const cells = [];
      for (let i = 0; i < len; i++) cells.push(horiz ? [r, c + i] : [r + i, c]);
      if (cells.some(([rr, cc]) => rr >= N || cc >= N || g[rr][cc])) continue;
      for (const [rr, cc] of cells) g[rr][cc] = 1;
      placed = true;
    }
  }
  return g;
}
export function allSunk(ships, hits) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (ships[r][c] && !hits.has(r + ',' + c)) return false;
  return true;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Bataille navale', icon: '🚢', dom: true,
    hint: 'Phase 1 : placez vos bateaux (placement auto). Phase 2 : cliquez une case de la grille ENNEMIE pour tirer. 💥 touché, 🌊 à l\'eau.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'battleship');
  gk.setBest(best);
  let myShips, enemyShips, myHits, enemyHits, phase, myTurn, running, score, sunkCount;

  function newGame() {
    myShips = placeShips();
    enemyShips = placeShips();
    myHits = new Set();      // tirs du joueur sur l'ennemi
    enemyHits = new Set();   // tirs ennemis sur moi
    phase = 'place';
    myTurn = true;
    running = true; score = 0; sunkCount = 0;
    gk.hideOverlay();
    render();
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🚢 Bataille navale</div>
      <div class="gk-ov-sub">5 bateaux (5, 4, 3, 3, 2). Placement automatique, puis à vous de tirer !</div>
      <button class="fe-btn primary gk-start" type="button">🛠 Placer mes bateaux et commencer</button></div>`);
    overlay.querySelector('.gk-start').addEventListener('click', () => { phase = 'battle'; gk.hideOverlay(); render(); });
  }
  function render() {
    board.innerHTML = '';
    board.style.gridTemplateColumns = 'auto 1fr 1fr';
    const lab = (t) => { const d = document.createElement('div'); d.className = 'gk-chip'; d.textContent = t; return d; };
    board.appendChild(lab('Vous'));
    const mine = document.createElement('div');
    mine.className = 'gk-board';
    mine.style.gridTemplateColumns = `repeat(${N},1fr)`;
    mine.style.maxWidth = '240px';
    board.appendChild(mine);
    board.appendChild(lab('Ennemi'));
    const theirs = document.createElement('div');
    theirs.className = 'gk-board';
    theirs.style.gridTemplateColumns = `repeat(${N},1fr)`;
    theirs.style.maxWidth = '240px';
    board.appendChild(theirs);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        // ma grille
        const a = document.createElement('div');
        a.className = 'gk-cell no-click';
        a.style.minHeight = '20px';
        a.style.fontSize = '11px';
        a.style.padding = '0';
        const k = r + ',' + c;
        if (enemyHits.has(k)) a.textContent = myShips[r][c] ? '💥' : '🌊';
        else if (myShips[r][c]) a.textContent = '🚢';
        mine.appendChild(a);
      }
      for (let c = 0; c < N; c++) {
        const b = document.createElement('button');
        b.className = 'gk-cell';
        b.style.minHeight = '20px';
        b.style.fontSize = '11px';
        b.style.padding = '0';
        const k = r + ',' + c;
        if (myHits.has(k)) {
          b.classList.add('no-click');
          b.textContent = enemyShips[r][c] ? '💥' : '🌊';
          b.style.background = enemyShips[r][c] ? 'rgba(248,113,113,.4)' : 'rgba(59,130,246,.3)';
        } else if (phase === 'battle' && myTurn) {
          b.addEventListener('click', () => playerFire(r, c));
        } else {
          b.classList.add('no-click');
        }
        theirs.appendChild(b);
      }
    }
    const myLeft = countAlive(myShips, enemyHits);
    const enLeft = countAlive(enemyShips, myHits);
    gk.hintEl.innerHTML = `Vos bateaux restants : <b>${myLeft}</b> · Ennemis restants : <b>${enLeft}</b> · Score <b>${score}</b>${phase === 'battle' ? ` · Tour : ${myTurn ? '🎯 vous tirez' : '⏳ l\u2019IA tire'}` : ''}`;
  }
  function countAlive(ships, hits) {
    let cells = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (ships[r][c] && !hits.has(r + ',' + c)) cells++;
    return cells;
  }
  function playerFire(r, c) {
    if (!running || phase !== 'battle' || !myTurn) return;
    const k = r + ',' + c;
    if (myHits.has(k)) return;
    myHits.add(k);
    const hit = !!enemyShips[r][c];
    if (hit) { beep(900, 0.08, 'square'); score += 20; }
    else { beep(300, 0.08, 'triangle'); score = Math.max(0, score - 2); }
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'battleship', best); }
    render();
    if (allSunk(enemyShips, myHits)) return end(true);
    myTurn = false;
    render();
    setTimeout(enemyFire, 650);
  }
  function enemyFire() {
    if (!running) return;
    // IA : tir au hasard, avec mémoire des tirs (simple : random non joué, sinon "chasse" autour des touchés)
    const k = pickTarget();
    enemyHits.add(k);
    const [r, c] = k.split(',').map(Number);
    const hit = !!myShips[r][c];
    beep(hit ? 700 : 250, 0.08, hit ? 'square' : 'triangle');
    render();
    if (allSunk(myShips, enemyHits)) return end(false);
    myTurn = true;
    render();
  }
  function pickTarget() {
    // si un bateau est touché sans couler -> tirer à côté
    for (const k of enemyHits) {
      const [r, c] = k.split(',').map(Number);
      if (!myShips[r][c]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dy, nc = c + dx;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && !enemyHits.has(nr + ',' + nc)) return nr + ',' + nc;
      }
    }
    const free = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!enemyHits.has(r + ',' + c)) free.push(r + ',' + c);
    return free[randInt(free.length)];
  }
  function end(win) {
    running = false;
    score += win ? 300 : 0;
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'battleship', best); }
    if (win) beepSeq([[523, 0.08], [659, 0.08], [784, 0.1], [1047, 0.2]]);
    else beepSeq([[330, 0.12, 'sawtooth'], [220, 0.3, 'sawtooth']]);
    render();
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${win ? '🏆 Flotte ennemie coulée !' : '💥 Votre flotte a coulé'}</div>
      <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  const offKeys = keys((ev) => { if (ev.action === 'ok' && !running) newGame(); });
  gk.newBtn.addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
