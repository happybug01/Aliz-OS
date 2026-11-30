export class MinesError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'MinesError';
    this.code = code;
  }
}

export const LEVELS = Object.freeze({
  facile: { id: 'facile', label: 'Facile 9×9 — 10 mines', rows: 9, cols: 9, mines: 10 },
  moyen: { id: 'moyen', label: 'Moyen 16×16 — 40 mines', rows: 16, cols: 16, mines: 40 },
  difficile: { id: 'difficile', label: 'Difficile 16×30 — 99 mines', rows: 16, cols: 30, mines: 99 }
});

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function idx(game, x, y) {
  return y * game.cols + x;
}

function inBounds(game, x, y) {
  return x >= 0 && y >= 0 && x < game.cols && y < game.rows;
}

function neighbors(game, x, y) {
  const out = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (inBounds(game, x + dx, y + dy)) out.push([x + dx, y + dy]);
    }
  }
  return out;
}

function placeMines(game, safeX, safeY) {
  const random = game.random;
  const forbidden = new Set([idx(game, safeX, safeY)]);
  for (const [nx, ny] of neighbors(game, safeX, safeY)) forbidden.add(idx(game, nx, ny));
  const total = game.rows * game.cols;
  const available = [];
  for (let i = 0; i < total; i++) if (!forbidden.has(i)) available.push(i);
  if (game.mines > available.length) throw new MinesError('TROP_DE_MINES', 'Pas assez de cases sûres pour placer les mines');
  for (let m = 0; m < game.mines; m++) {
    const pick = Math.floor(random() * available.length);
    const cell = available.splice(pick, 1)[0];
    game.cells[cell].mine = true;
  }
  for (let y = 0; y < game.rows; y++) {
    for (let x = 0; x < game.cols; x++) {
      const c = game.cells[idx(game, x, y)];
      if (c.mine) continue;
      c.adjacent = neighbors(game, x, y).filter(([nx, ny]) => game.cells[idx(game, nx, ny)].mine).length;
    }
  }
}

export function createGame(level = 'facile', opts = {}) {
  const cfg = LEVELS[level];
  if (!cfg) throw new MinesError('NIVEAU_INCONNU', `Niveau inconnu : ${level}`);
  const random = opts.random || Math.random;
  const cells = [];
  for (let i = 0; i < cfg.rows * cfg.cols; i++) {
    cells.push({ mine: false, revealed: false, flagged: false, adjacent: 0 });
  }
  return {
    level,
    rows: cfg.rows,
    cols: cfg.cols,
    mines: cfg.mines,
    cells,
    random,
    status: 'ready',
    revealedCount: 0,
    flagCount: 0,
    minesPlaced: false
  };
}

export function reveal(game, x, y) {
  if (game.status === 'won' || game.status === 'lost') return game;
  if (!inBounds(game, x, y)) throw new MinesError('HORS_LIMITES', `Case hors limites : ${x},${y}`);
  const cell = game.cells[idx(game, x, y)];
  if (cell.flagged || cell.revealed) return game;
  if (!game.minesPlaced) {
    placeMines(game, x, y);
    game.minesPlaced = true;
    game.status = 'playing';
  }
  if (cell.mine) {
    cell.revealed = true;
    game.status = 'lost';
    for (const c of game.cells) if (c.mine) c.revealed = true;
    return game;
  }
  const stack = [[x, y]];
  while (stack.length > 0) {
    const [cx, cy] = stack.pop();
    const c = game.cells[idx(game, cx, cy)];
    if (c.revealed || c.flagged || c.mine) continue;
    c.revealed = true;
    game.revealedCount += 1;
    if (c.adjacent === 0) {
      for (const [nx, ny] of neighbors(game, cx, cy)) {
        const nc = game.cells[idx(game, nx, ny)];
        if (!nc.revealed && !nc.flagged && !nc.mine) stack.push([nx, ny]);
      }
    }
  }
  if (game.revealedCount === game.rows * game.cols - game.mines) {
    game.status = 'won';
    for (const c of game.cells) if (c.mine) c.flagged = true;
    game.flagCount = game.mines;
  }
  return game;
}

export function toggleFlag(game, x, y) {
  if (game.status === 'won' || game.status === 'lost') return game;
  if (!inBounds(game, x, y)) throw new MinesError('HORS_LIMITES', `Case hors limites : ${x},${y}`);
  const cell = game.cells[idx(game, x, y)];
  if (cell.revealed) return game;
  cell.flagged = !cell.flagged;
  game.flagCount += cell.flagged ? 1 : -1;
  return game;
}

export function minesRemaining(game) {
  return game.mines - game.flagCount;
}

export function cellAt(game, x, y) {
  if (!inBounds(game, x, y)) throw new MinesError('HORS_LIMITES', `Case hors limites : ${x},${y}`);
  return game.cells[idx(game, x, y)];
}
