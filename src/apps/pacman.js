// ---- Pac-Man (labyrinthe fixe, 4 fantômes) ----
import { shell, keys, dpad, swipe, loop, beep, beepSeq, loadBest, saveBest, clamp, randInt, pick } from '../core/gamekit.js';

const RAW_MAZE = [
  '###################',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o##.###.#.###.##o#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  '####.#       #.####',
  '####.# ##-## #.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#.....P.....#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '#.######.#.######.#',
  '#.................#',
  '###################'
];
export const MAZE = RAW_MAZE.map((r) => r.padEnd(19, '#').slice(0, 19));
export const MW = MAZE[0].length, MH = MAZE.length; // 19 x 20

const CELL = 19;
const DIRS = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

export function isWall(x, y) {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
  return MAZE[y][x] === '#';
}
export function countDots() {
  let n = 0;
  for (const row of MAZE) for (const ch of row) if (ch === '.' || ch === 'o') n++;
  return n;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Pac-Man', icon: '🟡', canvasW: MW * CELL, canvasH: MH * CELL, pad: true,
    hint: 'Flèches / ZQSD / swipe / pavé. Mangez tous les points · les pastilles o rendent les fantômes mangeables (bleus).'
  });
  const { canvas, ctx2d, overlay } = gk;
  let best = loadBest(winCtx, 'pacman');
  gk.setBest(best);
  let pac, ghosts, dots, score, running, paused, over, frightT, mouthT;

  function newGame() {
    dots = new Set();
    for (let y = 0; y < MH; y++) {
      for (let x = 0; x < MW; x++) {
        const ch = MAZE[y][x];
        if (ch === '.' || ch === 'o') dots.add(x + ',' + y);
        if (ch === 'P') pac = { x: x + 0.5, y: y + 0.5, dir: { x: 0, y: 0 }, want: { x: 0, y: 0 } };
      }
    }
    ghosts = [
      { x: 9.5, y: 9.5, color: '#f87171', mode: 'chase', dir: { x: 0, y: -1 } },
      { x: 8.5, y: 11.5, color: '#f9a8d4', mode: 'random', dir: { x: 0, y: 0 } },
      { x: 10.5, y: 11.5, color: '#67e8f9', mode: 'chase', dir: { x: 0, y: 0 } },
      { x: 9.5, y: 12.5, color: '#fb923c', mode: 'random', dir: { x: 0, y: 0 } }
    ];
    score = 0; frightT = 0; mouthT = 0;
    running = true; paused = false; over = false;
    gk.hideOverlay(); gk.setScore(0);
  }
  function setScore() {
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'pacman', best); }
  }
  function gameOver(win) {
    running = false; over = true;
    if (win) beepSeq([[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.2]]);
    else beepSeq([[330, 0.15, 'sawtooth'], [220, 0.3, 'sawtooth']]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${win ? '🏆 Labyrinthe nettoyé !' : '👻 Mangé par un fantôme'}</div>
      <div class="gk-ov-score">Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }
  function atCenter(e) { return Math.abs(e.x - Math.floor(e.x) - 0.5) < 0.18 && Math.abs(e.y - Math.floor(e.y) - 0.5) < 0.18; }
  function cellOf(e) { return { x: Math.floor(e.x), y: Math.floor(e.y) }; }

  function moveEntity(e, speed, dt, chooseDir) {
    const d = dt / 1000;
    if (atCenter(e)) {
      const c = cellOf(e);
      e.x = c.x + 0.5; e.y = c.y + 0.5;
      if (chooseDir) chooseDir(c, e);
      const nd = e.dir;
      if (nd.x !== 0 || nd.y !== 0) {
        if (!isWall(c.x + nd.x, c.y + nd.y)) { /* ok */ }
        else e.dir = { x: 0, y: 0 };
      }
    }
    e.x += e.dir.x * speed * d;
    e.y += e.dir.y * speed * d;
    if (e.x < 0.5) e.x = MW - 0.5; // tunnel
    if (e.x > MW - 0.5) e.x = 0.5;
  }

  function step(dt) {
    if (!running || paused) return;
    mouthT += dt;
    if (frightT > 0) frightT -= dt;
    // pac-man
    moveEntity(pac, 6.2, dt, (c) => {
      if (pac.want.x !== 0 || pac.want.y !== 0) {
        if (!isWall(c.x + pac.want.x, c.y + pac.want.y)) pac.dir = pac.want;
      }
      if (pac.dir.x !== 0 || pac.dir.y !== 0) {
        if (isWall(c.x + pac.dir.x, c.y + pac.dir.y)) pac.dir = { x: 0, y: 0 };
      }
    });
    const pc = cellOf(pac);
    const key = pc.x + ',' + pc.y;
    if (dots.has(key)) {
      const ch = MAZE[pc.y][pc.x];
      dots.delete(key);
      if (ch === 'o') { frightT = 6000; score += 50; beepSeq([[1200, 0.06], [900, 0.06]]); }
      else { score += 10; beep(700 + Math.random() * 100, 0.03, 'triangle'); }
      setScore();
      if (dots.size === 0) { gameOver(true); return; }
    }
    // fantômes
    const frightened = frightT > 0;
    for (const g of ghosts) {
      const speed = frightened ? 3.4 : 4.6;
      moveEntity(g, speed, dt, (c) => {
        const opts = DIRS.filter((d) => !(d.x === -g.dir.x && d.y === -g.dir.y) && !isWall(c.x + d.x, c.y + d.y));
        if (!opts.length) { g.dir = { x: -g.dir.x, y: -g.dir.y }; return; }
        let choice;
        if (frightened || g.mode === 'random') choice = pick(opts);
        else {
          // poursuite simple de pac-man
          choice = opts[0];
          let bestD = Infinity;
          for (const o of opts) {
            const d = Math.hypot(c.x + o.x - pac.x, c.y + o.y - pac.y);
            if (d < bestD) { bestD = d; choice = o; }
          }
        }
        g.dir = choice;
      });
      // collision avec pac-man
      if (Math.hypot(g.x - pac.x, g.y - pac.y) < 0.6) {
        if (frightened) {
          score += 200;
          beepSeq([[1000, 0.05], [1400, 0.08]]);
          setScore();
          g.x = 9.5; g.y = 9.5; g.dir = { x: 0, y: -1 };
        } else { gameOver(false); return; }
      }
    }
  }

  function draw() {
    ctx2d.fillStyle = '#070a14';
    ctx2d.fillRect(0, 0, MW * CELL, MH * CELL);
    // murs
    for (let y = 0; y < MH; y++) {
      for (let x = 0; x < MW; x++) {
        if (MAZE[y][x] === '#') {
          ctx2d.fillStyle = '#1e2a5e';
          ctx2d.fillRect(x * CELL, y * CELL, CELL, CELL);
          ctx2d.strokeStyle = '#3b5bdb';
          ctx2d.strokeRect(x * CELL + 1.5, y * CELL + 1.5, CELL - 3, CELL - 3);
        }
      }
    }
    // points
    for (const k of dots) {
      const [x, y] = k.split(',').map(Number);
      const big = MAZE[y][x] === 'o';
      ctx2d.fillStyle = big ? '#fde68a' : '#fbbf24';
      ctx2d.beginPath();
      ctx2d.arc(x * CELL + CELL / 2, y * CELL + CELL / 2, big ? 5 : 2.6, 0, Math.PI * 2);
      ctx2d.fill();
    }
    // pac-man (bouche animée)
    const open = (Math.sin(mouthT / 90) * 0.5 + 0.5) * 0.9;
    const ang = Math.atan2(pac.dir.y, pac.dir.x);
    ctx2d.fillStyle = '#facc15';
    ctx2d.beginPath();
    ctx2d.moveTo(pac.x * CELL, pac.y * CELL);
    ctx2d.arc(pac.x * CELL, pac.y * CELL, CELL * 0.72, ang + 0.25 * open, ang - 0.25 * open + Math.PI * 2);
    ctx2d.closePath(); ctx2d.fill();
    // fantômes
    for (const g of ghosts) {
      const frightened = frightT > 0;
      ctx2d.fillStyle = frightened ? (frightT < 1500 && Math.floor(frightT / 200) % 2 === 0 ? '#e5e7eb' : '#3b82f6') : g.color;
      const gx = g.x * CELL, gy = g.y * CELL, r = CELL * 0.7;
      ctx2d.beginPath();
      ctx2d.arc(gx, gy - r * 0.15, r, Math.PI, 0);
      ctx2d.lineTo(gx + r, gy + r * 0.8);
      for (let i = 0; i < 3; i++) {
        ctx2d.lineTo(gx + r - (2 * i + 1) * (r / 3) * 0.5 - r / 3, gy + r * 0.5);
        ctx2d.lineTo(gx + r - (2 * i + 2) * (r / 3) * 0.5, gy + r * 0.8);
      }
      ctx2d.lineTo(gx - r, gy + r * 0.8);
      ctx2d.closePath(); ctx2d.fill();
      ctx2d.fillStyle = '#fff';
      ctx2d.beginPath(); ctx2d.arc(gx - r * 0.35, gy - r * 0.2, r * 0.22, 0, Math.PI * 2); ctx2d.fill();
      ctx2d.beginPath(); ctx2d.arc(gx + r * 0.35, gy - r * 0.2, r * 0.22, 0, Math.PI * 2); ctx2d.fill();
      ctx2d.fillStyle = '#1e3a8a';
      ctx2d.beginPath(); ctx2d.arc(gx - r * 0.35 + g.dir.x * 2, gy - r * 0.2 + g.dir.y * 2, r * 0.11, 0, Math.PI * 2); ctx2d.fill();
      ctx2d.beginPath(); ctx2d.arc(gx + r * 0.35 + g.dir.x * 2, gy - r * 0.2 + g.dir.y * 2, r * 0.11, 0, Math.PI * 2); ctx2d.fill();
    }
  }

  const ctrl = loop(step, draw);
  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else paused = !paused; return; }
    if (ev.action === 'pause') { if (running) paused = !paused; return; }
    if (ev.dir && running && !paused) pac.want = ev.dir;
  });
  const offPad = dpad(gk.padEl, { onDir: (d) => { if (running && !paused) pac.want = d; }, onOk: () => { if (!running) newGame(); else paused = !paused; } });
  const offSwipe = swipe(gk.stage, (d) => { if (running && !paused) pac.want = d; });
  gk.newBtn.addEventListener('click', newGame);

  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🟡 Pac-Man</div>
    <div class="gk-ov-sub">Mangez les 200+ points. Pastille « o » = fantômes bleus mangeables (+200).</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();
  draw();

  return () => { ctrl.stop(); offKeys(); offPad(); offSwipe(); gk.newBtn.removeEventListener('click', newGame); };
}
