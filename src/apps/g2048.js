import { newGame, move, canMove } from '../core/g2048.js';
import { loadJson, saveJson } from '../core/datastore.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-g2048 fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <div class="fx-score">Score <b class="fx-score-val">0</b></div>
      <div class="fx-score">Record <b class="fx-best-val">0</b></div>
      <span class="fx-spacer"></span>
      <button class="fe-btn fx-new">Nouvelle partie</button>
    </div>
    <div class="fx-g2048-board" tabindex="0" aria-label="Plateau 2048 — flèches du clavier">
      <div class="fx-g2048-grid"></div>
      <div class="fx-g2048-overlay" hidden></div>
    </div>
    <div class="fx-g2048-pad">
      <button class="fe-btn fx-m" data-d="up">▲</button>
      <button class="fe-btn fx-m" data-d="left">◀</button>
      <button class="fe-btn fx-m" data-d="down">▼</button>
      <button class="fe-btn fx-m" data-d="right">▶</button>
    </div>
    <div class="fx-muted">Flèches du clavier ou boutons. Fusionnez les tuiles identiques pour atteindre 2048 !</div>
  `;
  body.appendChild(app);

  const board = app.querySelector('.fx-g2048-board');
  const gridEl = app.querySelector('.fx-g2048-grid');
  const overlay = app.querySelector('.fx-g2048-overlay');
  const scoreEl = app.querySelector('.fx-score-val');
  const bestEl = app.querySelector('.fx-best-val');

  let best = Number(loadJson(winCtx.vfs, 'g2048', { best: 0 }).best) || 0;
  bestEl.textContent = String(best);
  let state = newGame(4);

  function render() {
    scoreEl.textContent = String(state.score);
    if (state.score > best) {
      best = state.score;
      bestEl.textContent = String(best);
      saveJson(winCtx.vfs, 'g2048', { best });
      winCtx.changed();
    }
    gridEl.innerHTML = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = state.grid[r][c];
        const cell = document.createElement('div');
        cell.className = `fx-g2048-cell${v ? ` v${v > 2048 ? 'x' : v}` : ''}`;
        cell.textContent = v || '';
        gridEl.appendChild(cell);
      }
    }
    if (state.won && !overlay.dataset.wonShown) {
      overlay.dataset.wonShown = '1';
      overlay.hidden = false;
      overlay.innerHTML = `<div><strong>🎉 2048 !</strong><p class="fx-muted">Continuez ou recommencez</p><button class="fe-btn fx-overlay-close">Continuer</button></div>`;
      overlay.querySelector('.fx-overlay-close').addEventListener('click', () => { overlay.hidden = true; });
    } else if (state.over) {
      overlay.hidden = false;
      overlay.innerHTML = `<div><strong>💥 Partie terminée</strong><p class="fx-muted">Score : ${state.score}</p><button class="fe-btn fx-overlay-new">Rejouer</button></div>`;
      overlay.querySelector('.fx-overlay-new').addEventListener('click', () => { state = newGame(4); overlay.hidden = true; delete overlay.dataset.wonShown; render(); });
    } else if (!state.won) {
      overlay.hidden = true;
    }
  }

  function doMove(dir) {
    if (state.over) return;
    move(state, dir);
    render();
    board.focus();
  }

  const keymap = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', z: 'up', s: 'down', q: 'left', d: 'right' };
  app.addEventListener('keydown', (e) => {
    const k = keymap[e.key] || keymap[e.key.toLowerCase()];
    if (k) { e.preventDefault(); doMove(k); }
  });
  app.querySelectorAll('.fx-m').forEach((b) => b.addEventListener('click', () => doMove(b.dataset.d)));
  app.querySelector('.fx-new').addEventListener('click', () => { state = newGame(4); overlay.hidden = true; delete overlay.dataset.wonShown; render(); });

  // swipe tactile
  let tx = 0;
  let ty = 0;
  board.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  board.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    doMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });

  render();
  board.focus();
}
