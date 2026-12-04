// ---- Snake v2 : logique pure du jeu (testable dans Node) ----
// Améliorations vs l'ancienne version : file d'entrées (pas de demi-tour mortel),
// vitesse qui accélère avec le score, pomme bonus limitée dans le temps, collision
// propre avec la queue, victoire si la grille est pleine.

export const BASE_MS = 170;   // intervalle de départ
export const MIN_MS = 62;     // intervalle max (fin de partie rapide)
export const SCORE_FOOD = 10;
export const SCORE_BONUS = 50;
export const BONUS_EVERY = 5; // une pomme bonus tous les 5 points de nourriture... (score/50)
export const BONUS_TTL = 45;  // en pas de jeu

export function speedFor(score) {
  return Math.max(MIN_MS, BASE_MS - Math.floor(score / SCORE_FOOD) * 6);
}

export function createGame(cols = 20, rows = 20, rng = Math.random) {
  const cx = Math.floor(cols / 2);
  const cy = Math.floor(rows / 2);
  const g = {
    cols, rows, rng,
    snake: [
      { x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }, { x: cx - 3, y: cy }
    ],
    prev: null,
    dir: { x: 1, y: 0 },
    queue: [],
    food: null,
    bonus: null,
    bonusTtl: 0,
    score: 0,
    alive: true,
    won: false,
    stepMs: BASE_MS
  };
  g.food = spawnFree(g, null);
  return g;
}

function freeCells(g, extra) {
  const occ = new Set(g.snake.map((s) => s.x + ',' + s.y));
  if (g.food) occ.add(g.food.x + ',' + g.food.y);
  if (g.bonus) occ.add(g.bonus.x + ',' + g.bonus.y);
  if (extra) occ.add(extra.x + ',' + extra.y);
  const cells = [];
  for (let y = 0; y < g.rows; y++) {
    for (let x = 0; x < g.cols; x++) if (!occ.has(x + ',' + y)) cells.push({ x, y });
  }
  return cells;
}

export function spawnFree(g, extra) {
  const cells = freeCells(g, extra);
  if (!cells.length) return null;
  return cells[Math.floor(g.rng() * cells.length)];
}

// ajoute une direction à la file (ignore les demi-tours et les doublons)
export function queueDir(g, x, y) {
  const last = g.queue.length ? g.queue[g.queue.length - 1] : g.dir;
  if ((x === -last.x && y === -last.y) || (x === last.x && y === last.y)) return false;
  if (g.queue.length < 3) g.queue.push({ x, y });
  return true;
}

// avance d'un pas ; renvoie { died, ate, bonus, won }
export function step(g) {
  if (!g.alive) return { died: false, ate: false, bonus: false, won: false };
  g.prev = g.snake.map((s) => ({ x: s.x, y: s.y }));
  if (g.queue.length) g.dir = g.queue.shift();
  const head = { x: g.snake[0].x + g.dir.x, y: g.snake[0].y + g.dir.y };
  if (head.x < 0 || head.y < 0 || head.x >= g.cols || head.y >= g.rows) {
    g.alive = false;
    g.deathCause = 'mur';
    return { died: true, ate: false, bonus: false, won: false };
  }
  const willGrow = (g.food && head.x === g.food.x && head.y === g.food.y) ||
    (g.bonus && head.x === g.bonus.x && head.y === g.bonus.y);
  const body = willGrow ? g.snake : g.snake.slice(0, -1); // la queue bouge si on ne grandit pas
  if (body.some((s) => s.x === head.x && s.y === head.y)) {
    g.alive = false;
    g.deathCause = 'soi';
    return { died: true, ate: false, bonus: false, won: false };
  }
  g.snake.unshift(head);
  let ate = false, bonus = false;
  if (g.food && head.x === g.food.x && head.y === g.food.y) {
    ate = true;
    g.score += SCORE_FOOD;
    g.food = null;
  }
  if (g.bonus && head.x === g.bonus.x && head.y === g.bonus.y) {
    bonus = true;
    g.score += SCORE_BONUS;
    g.bonus = null;
  }
  if (!willGrow) g.snake.pop();
  if (g.bonus) {
    g.bonusTtl -= 1;
    if (g.bonusTtl <= 0) g.bonus = null;
  }
  if (!g.food) {
    g.food = spawnFree(g, null);
    if (!g.food) { g.won = true; g.alive = true; }
  }
  if (!g.bonus && g.score > 0 && g.score % (SCORE_FOOD * BONUS_EVERY) === 0 && g.food) {
    const b = spawnFree(g, g.food);
    if (b) { g.bonus = b; g.bonusTtl = BONUS_TTL; }
  }
  g.stepMs = speedFor(g.score);
  return { died: false, ate, bonus, won: g.won };
}
