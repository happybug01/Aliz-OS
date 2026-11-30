import { createGame, reveal, toggleFlag, minesRemaining, cellAt, LEVELS } from '../core/mines.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-mines';
  app.innerHTML = `
    <div class="mi-toolbar">
      <select class="mi-level" aria-label="Niveau"></select>
      <button class="fe-btn mi-restart" title="Nouvelle partie">🙂</button>
      <span class="mi-stats"><span class="mi-mines">💣 10</span><span class="mi-time">⏱ 0s</span></span>
    </div>
    <div class="mi-board" role="grid" aria-label="Plateau du démineur"></div>
    <div class="mi-status">Premier clic en sécurité. Clic droit = drapeau 🚩</div>
  `;
  body.appendChild(app);

  const levelSel = app.querySelector('.mi-level');
  const board = app.querySelector('.mi-board');
  const statsMines = app.querySelector('.mi-mines');
  const statsTime = app.querySelector('.mi-time');
  const status = app.querySelector('.mi-status');
  const restartBtn = app.querySelector('.mi-restart');

  let game = null;
  let startedAt = null;
  let timer = null;

  for (const [id, cfg] of Object.entries(LEVELS)) {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = cfg.label;
    levelSel.appendChild(o);
  }

  function stopTimer() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function elapsed() {
    return startedAt === null ? 0 : Math.floor((Date.now() - startedAt) / 1000);
  }

  function startTimer() {
    stopTimer();
    timer = setInterval(() => {
      statsTime.textContent = `⏱ ${elapsed()}s`;
    }, 500);
  }

  const CELL_SIZE = { facile: 32, moyen: 25, difficile: 20 };

  function newGame() {
    stopTimer();
    game = createGame(levelSel.value);
    startedAt = null;
    statsTime.textContent = '⏱ 0s';
    status.textContent = 'Premier clic en sécurité. Clic droit = drapeau 🚩';
    status.className = 'mi-status';
    board.style.setProperty('--mi-cell', `${CELL_SIZE[game.level] || 26}px`);
    render();
  }

  function render() {
    statsMines.textContent = `💣 ${minesRemaining(game)}`;
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${game.cols}, var(--mi-cell, 26px))`;
    for (let y = 0; y < game.rows; y++) {
      for (let x = 0; x < game.cols; x++) {
        const cell = cellAt(game, x, y);
        const b = document.createElement('button');
        b.className = 'mi-cell';
        b.dataset.x = String(x);
        b.dataset.y = String(y);
        b.setAttribute('role', 'gridcell');
        if (cell.revealed) {
          b.classList.add('revealed');
          if (cell.mine) {
            b.classList.add('mine');
            b.textContent = '💥';
          } else if (cell.adjacent > 0) {
            b.classList.add(`n${cell.adjacent}`);
            b.textContent = String(cell.adjacent);
          }
        } else if (cell.flagged) {
          b.classList.add('flagged');
          b.textContent = '🚩';
        }
        b.addEventListener('click', () => onReveal(x, y));
        b.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          onFlag(x, y);
        });
        board.appendChild(b);
      }
    }
  }

  function onReveal(x, y) {
    if (!game || game.status === 'won' || game.status === 'lost') return;
    if (game.status === 'ready') {
      startedAt = Date.now();
      startTimer();
    }
    reveal(game, x, y);
    afterMove();
  }

  function onFlag(x, y) {
    if (!game || game.status === 'won' || game.status === 'lost') return;
    toggleFlag(game, x, y);
    render();
  }

  function afterMove() {
    render();
    if (game.status === 'won') {
      stopTimer();
      status.textContent = `🎉 Gagné en ${elapsed()}s ! Nouvelle partie ?`;
      status.classList.add('won');
      winCtx.notify(`Démineur : partie gagnée en ${elapsed()}s 🎉`, 'success');
    } else if (game.status === 'lost') {
      stopTimer();
      status.textContent = `💥 Perdu en ${elapsed()}s. Nouvelle partie ?`;
      status.classList.add('lost');
    }
  }

  levelSel.addEventListener('change', newGame);
  restartBtn.addEventListener('click', newGame);
  restartBtn.textContent = '🙂';

  newGame();
  return () => stopTimer();
}
