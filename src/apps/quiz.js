// ---- Quiz culture G (banque FR embarquée) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, shuffle, pick } from '../core/gamekit.js';

export const QUESTIONS = [
  ['Quelle est la capitale de la France ?', ['Paris', 'Lyon', 'Marseille', 'Bruxelles'], 0],
  ['Combien de continents y a-t-il sur Terre ?', ['5', '6', '7', '8'], 2],
  ['Quel est le plus grand océan ?', ['Atlantique', 'Indien', 'Pacifique', 'Arctique'], 2],
  ['En quelle année a eu lieu la Révolution française ?', ['1789', '1848', '1914', '1492'], 0],
  ['Quel animal est surnommé « le roi des animaux » ?', ['Le tigre', 'L\u2019éléphant', 'Le lion', 'L\u2019ours'], 2],
  ['Combien font 7 × 8 ?', ['54', '56', '63', '48'], 1],
  ['Quelle planète est la plus proche du Soleil ?', ['Vénus', 'Mars', 'Mercure', 'Terre'], 2],
  ['Qui a peint la Joconde ?', ['Van Gogh', 'Picasso', 'Léonard de Vinci', 'Monet'], 2],
  ['Quel est le symbole chimique de l\u2019or ?', ['Ag', 'Au', 'Fe', 'O'], 1],
  ['Combien de joueurs dans une équipe de football ?', ['9', '10', '11', '12'], 2],
  ['Quelle est la langue la plus parlée au monde ?', ['Anglais', 'Espagnol', 'Mandarin', 'Hindi'], 2],
  ['En quelle année l\u2019homme a-t-il marché sur la Lune ?', ['1959', '1969', '1979', '1989'], 1],
  ['Quel gaz respirons-nous principalement ?', ['Oxygène pur', 'Azote', 'CO2', 'Hydrogène'], 1],
  ['Combien de côtés a un hexagone ?', ['5', '6', '7', '8'], 1],
  ['Quelle est la capitale du Japon ?', ['Osaka', 'Kyoto', 'Tokyo', 'Séoul'], 2],
  ['Quel instrument a 88 touches ?', ['L\u2019orgue', 'L\u2019accordéon', 'Le piano', 'La harpe'], 2],
  ['Combien de minutes dans une heure ?', ['30', '45', '60', '90'], 2],
  ['Quel est le plus grand mammifère ?', ['L\u2019éléphant', 'La baleine bleue', 'La girafe', 'L\u2019hippopotame'], 1],
  ['Quelle couleur obtient-on en mélangeant bleu et jaune ?', ['Orange', 'Vert', 'Violet', 'Marron'], 1],
  ['Combien de jours dans une année bissextile ?', ['364', '365', '366', '367'], 2],
  ['Qui a écrit « Les Misérables » ?', ['Émile Zola', 'Victor Hugo', 'Molière', 'Baudelaire'], 1],
  ['Quel est le plus long fleuve du monde ?', ['Le Nil', 'L\u2019Amazone', 'Le Danube', 'Le Mississippi'], 1],
  ['Combien de couleurs dans un arc-en-ciel ?', ['5', '6', '7', '8'], 2],
  ['Quel sport se joue à Roland-Garros ?', ['Le golf', 'Le tennis', 'Le rugby', 'Le cricket'], 1]
];

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Quiz', icon: '❓', dom: true,
    hint: '3 vies ❤️. Bonne réponse +100 × série. Mauvaise réponse = -1 ❤️. 10 questions par partie.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'quiz');
  gk.setBest(best);
  let deck, qi, lives, streak, score, running, answered;

  function newGame() {
    deck = shuffle(QUESTIONS).slice(0, 10);
    qi = 0; lives = 3; streak = 0; score = 0; running = true; answered = false;
    gk.hideOverlay(); gk.setScore(0);
    renderQ();
  }
  function renderQ() {
    board.innerHTML = '';
    board.style.display = 'flex';
    board.style.flexDirection = 'column';
    board.style.gap = '10px';
    const [q, opts, correct] = deck[qi];
    const head = document.createElement('div');
    head.style.cssText = 'font-size:17px;font-weight:700;';
    head.textContent = `Question ${qi + 1}/10 — ${q}`;
    board.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'gk-board';
    grid.style.gridTemplateColumns = 'repeat(2,1fr)';
    shuffle(opts.map((o, i) => ({ o, ok: i === correct }))).forEach(({ o, ok }, i) => {
      const b = document.createElement('button');
      b.className = 'gk-cell';
      b.type = 'button';
      b.textContent = `${i + 1}. ${o}`;
      b.disabled = answered;
      b.addEventListener('click', () => answer(b, ok));
      grid.appendChild(b);
    });
    board.appendChild(grid);
    gk.hintEl.innerHTML = `❤️ ${'❤️'.repeat(lives)}${'🖤'.repeat(3 - lives)} · Série x${streak} · Score <b>${score}</b> · Record <b>${best}</b>`;
  }
  function answer(btn, ok) {
    if (!running || answered) return;
    answered = true;
    if (ok) {
      streak++;
      const pts = 100 * Math.min(5, 1 + Math.floor(streak / 2));
      score += pts;
      btn.classList.add('hit');
      beepSeq([[660, 0.05], [880, 0.08]]);
    } else {
      streak = 0;
      lives--;
      btn.classList.add('miss');
      beepSeq([[330, 0.1, 'sawtooth']]);
      // révèle la bonne réponse
      board.querySelectorAll('.gk-cell').forEach((b) => {
        const [q, opts, correct] = deck[qi];
        if (b.textContent.includes(opts[correct])) b.classList.add('hit');
      });
    }
    gk.setScore(score);
    if (score > best) { best = score; gk.setBest(best); saveBest(winCtx, 'quiz', best); }
    gk.hintEl.innerHTML = `❤️ ${'❤️'.repeat(Math.max(0, lives))} · Série x${streak} · Score <b>${score}</b> · Record <b>${best}</b>`;
    setTimeout(() => {
      qi++;
      answered = false;
      if (lives <= 0 || qi >= deck.length) return end();
      renderQ();
    }, 1100);
  }
  function end() {
    running = false;
    if (lives > 0) beepSeq([[523, 0.08], [659, 0.08], [784, 0.12]]);
    gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">${lives > 0 ? '🏁 Quiz terminé !' : '💀 Plus de vies'}</div>
      <div class="gk-ov-score">${qi} question(s) · Score <b>${score}</b> · Record <b>${best}</b></div>
      <button class="fe-btn primary gk-replay" type="button">↺ Rejouer (Entrée)</button></div>`);
    overlay.querySelector('.gk-replay').addEventListener('click', newGame);
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok' && !running) newGame();
    if (ev.key && ['1', '2', '3', '4'].includes(ev.key) && running && !answered) {
      const cells = board.querySelectorAll('.gk-cell');
      const [q, opts, correct] = deck[qi];
      const shuffled = shuffle(opts.map((o, i) => ({ o, ok: i === correct })));
      // attention : l'ordre affiché est celui du render ; on retrouve le bouton par index
      const idx = Number(ev.key) - 1;
      if (cells[idx]) answer(cells[idx], shuffled[idx].ok);
    }
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">❓ Quiz</div>
    <div class="gk-ov-sub">${QUESTIONS.length} questions de culture générale, 10 par partie, 3 vies.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
