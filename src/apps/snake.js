import { newGame, step, setDir } from '../core/snake.js';
import { loadJson, saveJson } from '../core/datastore.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-snake fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <div class="fx-score">Score <b class="fx-score-val">0</b></div>
      <div class="fx-score">Record <b class="fx-best-val">0</b></div>
      <span class="fx-spacer"></span>
      <button class="fe-btn fx-new">Nouvelle partie</button>
    </div>
    <div class="fx-snake-wrap">
      <canvas class="fx-snake-canvas" width="320" height="320" aria-label="Jeu Snake"></canvas>
      <div class="fx-g2048-overlay fx-snake-overlay" hidden></div>
    </div>
    <div class="fx-g2048-pad">
      <button class="fe-btn fx-m" data-d="0,-1">▲</button>
      <button class="fe-btn fx-m" data-d="-1,0">◀</button>
      <button class="fe-btn fx-m" data-d="0,1">▼</button>
      <button class="fe-btn fx-m" data-d="1,0">▶</button>
    </div>
    <div class="fx-muted">Flèches / ZQSD / WASD ou boutons. Mangez les pommes 🍎, évitez les murs et votre queue !</div>
  `;
  body.appendChild(app);

  const canvas = app.querySelector('.fx-snake-canvas');
  const ctx2d = canvas.getContext('2d');
  const overlay = app.querySelector('.fx-snake-overlay');
  const scoreEl = app.querySelector('.fx-score-val');
  const bestEl = app.querySelector('.fx-best-val');

  let best = Number(loadJson(winCtx.vfs, 'snake', { best: 0 }).best) || 0;
  bestEl.textContent = String(best);
  let state = newGame(16, 16);
  let timer = null;

  function draw() {
    const n = state.w;
    const size = canvas.width / n;
    ctx2d.fillStyle = '#0d1020';
    ctx2d.fillRect(0, 0, canvas.width, canvas.height);
    ctx2d.strokeStyle = 'rgba(255,255,255,.05)';
    for (let i = 1; i < n; i++) {
      ctx2d.beginPath(); ctx2d.moveTo(i * size, 0); ctx2d.lineTo(i * size, canvas.height); ctx2d.stroke();
      ctx2d.beginPath(); ctx2d.moveTo(0, i * size); ctx2d.lineTo(canvas.width, i * size); ctx2d.stroke();
    }
    if (state.food) {
      ctx2d.fillStyle = '#fb7185';
      ctx2d.beginPath();
      ctx2d.arc(state.food.x * size + size / 2, state.food.y * size + size / 2, size * 0.35, 0, Math.PI * 2);
      ctx2d.fill();
    }
    state.snake.forEach((s, i) => {
      ctx2d.fillStyle = i === 0 ? '#34d399' : `rgba(52,211,153,${1 - i / (state.snake.length + 4)})`;
      ctx2d.fillRect(s.x * size + 1, s.y * size + 1, size - 2, size - 2);
    });
  }

  function render() {
    scoreEl.textContent = String(state.score);
    if (state.score > best) {
      best = state.score;
      bestEl.textContent = String(best);
      saveJson(winCtx.vfs, 'snake', { best });
      winCtx.changed();
    }
    draw();
    if (!state.alive) {
      overlay.hidden = false;
      overlay.innerHTML = `<div><strong>💥 Game over</strong><p class="fx-muted">Score : ${state.score} — record : ${best}</p><button class="fe-btn fx-overlay-new">Rejouer</button></div>`;
      overlay.querySelector('.fx-overlay-new').addEventListener('click', restart);
    }
  }

  function tickOnce() {
    if (!state.alive) return;
    step(state);
    render();
    if (!state.alive) {
      clearInterval(timer);
      timer = null;
      winCtx.notify(`Snake terminé — score ${state.score}`, 'info', 4000);
    }
  }

  function start() {
    clearInterval(timer);
    timer = setInterval(tickOnce, 130);
  }

  function restart() {
    state = newGame(16, 16);
    overlay.hidden = true;
    render();
    start();
  }

  const keymap = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    z: [0, -1], s: [0, 1], q: [-1, 0], d: [1, 0], w: [0, -1], a: [-1, 0]
  };
  app.addEventListener('keydown', (e) => {
    const k = keymap[e.key] || keymap[e.key.toLowerCase()];
    if (k) { e.preventDefault(); setDir(state, k[0], k[1]); }
  });
  app.querySelectorAll('.fx-m').forEach((b) => b.addEventListener('click', () => {
    const [dx, dy] = b.dataset.d.split(',').map(Number);
    setDir(state, dx, dy);
  }));
  app.querySelector('.fx-new').addEventListener('click', restart);

  let tx = 0;
  let ty = 0;
  const wrap = app.querySelector('.fx-snake-wrap');
  wrap.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  wrap.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(state, dx > 0 ? 1 : -1, 0);
    else setDir(state, 0, dy > 0 ? 1 : -1);
  });

  render();
  start();
  return () => clearInterval(timer);
}
