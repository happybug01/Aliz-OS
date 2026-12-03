export function newGame(size = 4, rng = Math.random) {
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  const state = { size, grid, score: 0, won: false, over: false };
  addRandomTile(state, rng);
  addRandomTile(state, rng);
  return state;
}

export function emptyCells(state) {
  const out = [];
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c < state.size; c++) if (state.grid[r][c] === 0) out.push({ r, c });
  }
  return out;
}

export function addRandomTile(state, rng = Math.random) {
  const cells = emptyCells(state);
  if (!cells.length) return false;
  const cell = cells[Math.floor(rng() * cells.length)];
  state.grid[cell.r][cell.c] = rng() < 0.9 ? 2 : 4;
  return true;
}

function mergeLine(line) {
  const arr = line.filter((v) => v !== 0);
  const out = [];
  let gained = 0;
  for (let i = 0; i < arr.length; i++) {
    if (i + 1 < arr.length && arr[i] === arr[i + 1]) {
      out.push(arr[i] * 2);
      gained += arr[i] * 2;
      i++;
    } else {
      out.push(arr[i]);
    }
  }
  while (out.length < line.length) out.push(0);
  return { line: out, gained };
}

function linesOf(state, dir) {
  const n = state.size;
  const lines = [];
  if (dir === 'left' || dir === 'right') {
    for (let r = 0; r < n; r++) lines.push(state.grid[r].slice());
  } else {
    for (let c = 0; c < n; c++) {
      const col = [];
      for (let r = 0; r < n; r++) col.push(state.grid[r][c]);
      lines.push(col);
    }
  }
  if (dir === 'right' || dir === 'down') lines.forEach((l) => l.reverse());
  return lines;
}

function writeLines(state, dir, lines) {
  const n = state.size;
  if (dir === 'left' || dir === 'right') {
    for (let r = 0; r < n; r++) {
      let line = lines[r];
      if (dir === 'right') line = line.slice().reverse();
      state.grid[r] = line;
    }
  } else {
    for (let c = 0; c < n; c++) {
      let line = lines[c];
      if (dir === 'down') line = line.slice().reverse();
      for (let r = 0; r < n; r++) state.grid[r][c] = line[r];
    }
  }
}

export function move(state, dir, rng = Math.random) {
  if (state.over) return { state, moved: false, gained: 0 };
  if (!['left', 'right', 'up', 'down'].includes(dir)) throw new Error(`Direction invalide : ${dir}`);
  const before = JSON.stringify(state.grid);
  const lines = linesOf(state, dir);
  let gained = 0;
  const merged = lines.map((l) => {
    const res = mergeLine(l);
    gained += res.gained;
    return res.line;
  });
  writeLines(state, dir, merged);
  const moved = JSON.stringify(state.grid) !== before;
  if (moved) {
    state.score += gained;
    addRandomTile(state, rng);
    if (!state.won && state.grid.flat().includes(2048)) state.won = true;
  }
  if (!canMove(state)) state.over = true;
  return { state, moved, gained };
}

export function canMove(state) {
  if (emptyCells(state).length) return true;
  const n = state.size;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = state.grid[r][c];
      if (c + 1 < n && state.grid[r][c + 1] === v) return true;
      if (r + 1 < n && state.grid[r + 1][c] === v) return true;
    }
  }
  return false;
}
