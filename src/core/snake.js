export function newGame(w = 16, h = 16, rng = Math.random) {
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const state = {
    w, h,
    snake: [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }],
    dir: { x: 1, y: 0 },
    pendingDir: { x: 1, y: 0 },
    food: null,
    alive: true,
    score: 0
  };
  state.food = placeFood(state, rng);
  return state;
}

export function placeFood(state, rng = Math.random) {
  const free = [];
  for (let x = 0; x < state.w; x++) {
    for (let y = 0; y < state.h; y++) {
      if (!state.snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(rng() * free.length)];
}

export function setDir(state, dx, dy) {
  if (state.dir.x === -dx && state.dir.y === -dy) return state;
  state.pendingDir = { x: dx, y: dy };
  return state;
}

export function step(state, rng = Math.random) {
  if (!state.alive) return state;
  state.dir = state.pendingDir;
  const head = { x: state.snake[0].x + state.dir.x, y: state.snake[0].y + state.dir.y };
  if (head.x < 0 || head.y < 0 || head.x >= state.w || head.y >= state.h) {
    state.alive = false;
    return state;
  }
  const willEat = state.food && head.x === state.food.x && head.y === state.food.y;
  const body = willEat ? state.snake : state.snake.slice(0, -1);
  if (body.some((s) => s.x === head.x && s.y === head.y)) {
    state.alive = false;
    return state;
  }
  state.snake.unshift(head);
  if (willEat) {
    state.score += 1;
    state.food = placeFood(state, rng);
  } else {
    state.snake.pop();
  }
  return state;
}
