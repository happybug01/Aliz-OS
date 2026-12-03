import { newGame, guess, masked, normalizeLetter, WORDS, GALLOWS } from '../core/hangman.js';
import { loadJson, saveJson } from '../core/datastore.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-hangman fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <div class="fx-score">Vies <b class="fx-lives">❤️❤️❤️❤️❤️❤️</b></div>
      <div class="fx-score">Gagnées <b class="fx-wins">0</b></div>
      <span class="fx-spacer"></span>
      <button class="fe-btn fx-new">🔄 Nouveau mot</button>
    </div>
    <div class="fx-hang-stage">
      <pre class="fx-gallows"></pre>
      <div class="fx-hang-right">
        <div class="fx-word fx-mono"></div>
        <div class="fx-hang-status fx-muted"></div>
      </div>
    </div>
    <div class="fx-keyboard"></div>
  `;
  body.appendChild(app);

  const livesEl = app.querySelector('.fx-lives');
  const winsEl = app.querySelector('.fx-wins');
  const gallowsEl = app.querySelector('.fx-gallows');
  const wordEl = app.querySelector('.fx-word');
  const statusEl = app.querySelector('.fx-hang-status');
  const kbEl = app.querySelector('.fx-keyboard');

  let wins = Number(loadJson(winCtx.vfs, 'hangman', { wins: 0 }).wins) || 0;
  winsEl.textContent = String(wins);
  let state = newGame();

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  for (const l of letters) {
    const b = document.createElement('button');
    b.className = 'fe-btn fx-key';
    b.textContent = l;
    b.dataset.k = l;
    b.addEventListener('click', () => doGuess(l));
    kbEl.appendChild(b);
  }

  function render() {
    wordEl.textContent = masked(state);
    livesEl.textContent = '❤️'.repeat(Math.max(0, state.lives)) + '🖤'.repeat(Math.max(0, state.maxLives - state.lives));
    gallowsEl.textContent = GALLOWS[Math.min(GALLOWS.length - 1, state.maxLives - state.lives)] || '';
    kbEl.querySelectorAll('.fx-key').forEach((b) => {
      const k = b.dataset.k;
      b.disabled = state.found.includes(k) || state.status !== 'playing';
      if (state.found.includes(k)) b.classList.add('hit');
    });
    if (state.status === 'won') {
      statusEl.textContent = `🎉 Gagné ! Le mot était ${state.word}`;
      wins += 1;
      winsEl.textContent = String(wins);
      saveJson(winCtx.vfs, 'hangman', { wins });
      winCtx.changed();
    } else if (state.status === 'lost') {
      statusEl.textContent = `💀 Perdu… le mot était ${state.word}`;
    } else {
      statusEl.textContent = `${state.lives} vie(s) restante(s)`;
    }
  }

  function doGuess(l) {
    const r = guess(state, l);
    if (r.already || state.status !== 'playing') { render(); return; }
    if (r.correct) winCtx.notify(`${normalizeLetter(l)} est dans le mot`, 'success', 1200);
    render();
  }

  app.addEventListener('keydown', (e) => {
    if (/^[a-zA-Zàâäéèêëîïôöùûüç]$/.test(e.key)) doGuess(e.key);
  });
  app.querySelector('.fx-new').addEventListener('click', () => { state = newGame(); render(); });

  render();
}
