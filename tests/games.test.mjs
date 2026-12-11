// ---- v1.18.0 : Snake refait + 30 nouveaux jeux ----
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const GAME_IDS = [
  'tetris', 'breakout', 'pong', 'invaders', 'asteroids', 'flappy', 'pacman', 'runner', 'aim', 'maze',
  'memory', 'morpion', 'connect4', 'simon', 'whack', 'mastermind', 'reversi', 'taquin', 'lightsout', 'sokoban',
  'battleship', 'blackjack', 'yatzy', 'rps', 'higherlower', 'reaction', 'typing', 'quiz', 'flood', 'wordsearch'
];

test('v1.18.0 : les 30 jeux sont dans le catalogue (catégorie Jeux) et chaque module existe + exporte mount()', async () => {
  const { APPS } = await import('../src/core/apps.js');
  assert.equal(GAME_IDS.length, 30, 'exactement 30 nouveaux jeux');
  for (const id of GAME_IDS) {
    const entry = APPS.find((a) => a.id === id);
    assert.ok(entry, `entrée APPS pour ${id}`);
    assert.equal(entry.category, 'Jeux', `${id} en catégorie Jeux`);
    assert.equal(entry.desktop, false, `${id} pas d'icône Bureau`);
    const mod = await import(`../src/apps/${id}.js`);
    assert.equal(typeof mod.mount, 'function', `${id}.js exporte mount()`);
  }
  // le catalogue total passe de 42 à 72 apps
  assert.equal(APPS.length, 83, '79 + 3 (v1.23.0) + 1 compat (v1.24.0) = 83');
});

test('snake v2 : logique pure — déplacement, file d\u2019entrées, pas de demi-tour, mort sur mur, score, vitesse, bonus', async () => {
  const snake = await import('../src/core/snake.js');
  // rng déterministe : toujours la 1re cellule libre
  let i = 0;
  const cells = [];
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) cells.push({ x, y });
  const rng = () => { const c = cells[i++ % cells.length]; return (cells.indexOf(c)) / cells.length; };
  const g = snake.createGame(20, 20, () => 0.5);
  assert.equal(g.snake.length, 4);
  assert.equal(g.dir.x, 1);
  // demi-tour interdit
  assert.equal(snake.queueDir(g, -1, 0), false, 'pas de demi-tour');
  assert.equal(snake.queueDir(g, 1, 0), false, 'pas de doublon même direction');
  assert.equal(snake.queueDir(g, 0, -1), true, 'changement de direction accepté');
  const r1 = snake.step(g);
  assert.equal(r1.died, false);
  assert.deepEqual(g.dir, { x: 0, y: -1 }, 'la file a été consommée');
  // mur = mort
  const g2 = snake.createGame(6, 6, () => 0.99);
  // force la nourriture loin et avance vers la droite jusqu'au mur
  g2.food = { x: 0, y: 0 };
  let died = false;
  for (let k = 0; k < 20 && !died; k++) died = snake.step(g2).died;
  assert.ok(died, 'mort au mur');
  // manger = +10 et croissance
  const g3 = snake.createGame(10, 10, () => 0.5);
  g3.food = { x: g3.snake[0].x + 1, y: g3.snake[0].y };
  const len = g3.snake.length;
  const r3 = snake.step(g3);
  assert.ok(r3.ate, 'pomme mangée');
  assert.equal(g3.score, snake.SCORE_FOOD);
  assert.equal(g3.snake.length, len + 1, 'le serpent grandit');
  // vitesse qui accélère
  assert.ok(snake.speedFor(0) > snake.speedFor(200), 'plus de score = plus rapide');
  assert.ok(snake.speedFor(100000) >= snake.MIN_MS, 'vitesse plancher');
  // collision avec soi-même
  const g4 = snake.createGame(8, 8, () => 0.5);
  g4.snake = [{ x: 4, y: 4 }, { x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }];
  g4.dir = { x: 0, y: 0 };
  g4.queue = [];
  g4.food = { x: 0, y: 0 };
  snake.queueDir(g4, 0, 1); // vers le bas -> case (4,5) occupée par la queue? non, queue = (3,5). Testons (5,4)->... on met dir vers la gauche: (-1,0) -> (3,4) libre... choisissons (0,1): head (4,5) = body[3] -> si on ne grandit pas, la queue (3,5) part, body exclut la queue -> (4,5) est dans le body -> mort
  const r4 = snake.step(g4);
  assert.ok(r4.died, 'collision avec son propre corps');
});

test('jeux : logique pure exportée — tetris, mastermind, reversi, taquin, flood, wordsearch, maze, yatzy, quiz, rps, morpion, connect4, lightsout, sokoban, battleship, blackjack, typing, higherlower, pacman', async () => {
  const tetris = await import('../src/apps/tetris.js');
  let g = Array.from({ length: tetris.ROWS }, () => Array(tetris.COLS).fill(0));
  assert.ok(!tetris.collides(g, tetris.makePiece('I', 0, 0)), 'I en haut à gauche OK');
  assert.ok(tetris.collides(g, tetris.makePiece('I', -1, 0)), 'hors limites = collision');
  g[0][0] = 'I';
  assert.ok(tetris.collides(g, tetris.makePiece('O', 0, 0)), 'case occupée = collision');
  const full = Array.from({ length: tetris.ROWS }, (_, r) => (r === tetris.ROWS - 1 ? Array(tetris.COLS).fill('I') : Array(tetris.COLS).fill(0)));
  const cl = tetris.clearLines(full);
  assert.equal(cl.n, 1, '1 ligne pleine nettoyée');
  const rot = tetris.rotateMatrix([[1, 0], [0, 1]]);
  assert.deepEqual(rot, [[0, 1], [1, 0]], 'rotation 90°');

  const mm = await import('../src/apps/mastermind.js');
  assert.deepEqual(mm.scoreGuess([0, 1, 2, 3], [0, 1, 2, 3]), [4, 0], '4 noirs');
  assert.deepEqual(mm.scoreGuess([0, 1, 2, 3], [3, 2, 1, 0]), [0, 4], '4 blancs');
  assert.deepEqual(mm.scoreGuess([0, 1, 2, 3], [0, 0, 2, 2]), [2, 0], '2 noirs');

  const rev = await import('../src/apps/reversi.js');
  const b0 = rev.initialBoard();
  const mv = rev.validMoves(b0, 'X');
  assert.equal(mv.length, 4, '4 coups possibles au départ pour X');
  const b1 = b0.map((r) => r.slice());
  assert.equal(rev.applyMove(b1, 2, 3, 'X'), 1, '1 jeton retourné');
  assert.equal(b1[3][3], 'X', 'retourné');
  const ai = rev.aiMove(b0.map((r) => r.slice()), 'O');
  assert.ok(ai && rev.validMoves(b0, 'O').some(([r, c]) => r === ai[0] && c === ai[1]), 'l\u2019IA joue un coup valide');

  const taquin = await import('../src/apps/taquin.js');
  const t = taquin.shuffledTiles(16, 200, () => 0.42);
  assert.equal(t.length, 16);
  assert.ok(!taquin.isSolved(t), 'mélangé non résolu');
  assert.ok(taquin.isSolved(Array.from({ length: 16 }, (_, i) => (i + 1) % 16)), 'grille identité résolue');

  const flood = await import('../src/apps/flood.js');
  const fg = Array.from({ length: flood.N }, () => Array(flood.N).fill(0));
  fg[5][5] = 1; // une seule case d'une autre couleur, isolée au milieu
  const cells = flood.floodCells(fg, 0, 0, 2);
  assert.equal(cells.size, flood.N * flood.N - 1, 'inondation = toutes les cases connectées de la couleur cible');
  assert.ok(!cells.has('5,5'), 'case d\u2019une autre couleur exclue');
  const fg2 = flood.applyFlood(fg, cells, 2);
  assert.equal(fg2[0][0], 2, 'case inondée changée');
  assert.equal(fg2[5][5], 1, 'case non atteinte inchangée');
  assert.ok(flood.isFilled(Array.from({ length: 3 }, () => Array(3).fill(1))), 'grille uniforme = remplie');
  assert.ok(!flood.isFilled(fg), 'grille non uniforme = pas remplie');

  const ws = await import('../src/apps/wordsearch.js');
  let n = 3;
  const rngW = () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
  const p = ws.genPuzzle(ws.WORDS, rngW);
  assert.ok(p, 'puzzle généré');
  assert.equal(Object.keys(p.placed).length, ws.WORDS.length, '8 mots placés');
  for (const w of ws.WORDS) {
    const cells = p.placed[w];
    const word = cells.map(([x, y]) => p.grid[y][x]).join('');
    const rev = [...cells].reverse().map(([x, y]) => p.grid[y][x]).join('');
    assert.ok(word === w || rev === w, `le mot ${w} est lisible dans la grille`);
  }
  const line = ws.lineBetween([0, 0], [3, 3]);
  assert.equal(line.length, 4, 'ligne diagonale 4 cellules');
  assert.equal(ws.lineBetween([0, 0], [3, 2]), null, 'non aligné -> null');

  const maze = await import('../src/apps/maze.js');
  const mg = maze.genMaze(21, 15, () => 0.7);
  const path = maze.solvePath(mg, 1, 1, 19, 13);
  assert.ok(path && path.length > 10, 'labyrinthe résoluble (BFS trouve un chemin)');

  const yatzy = await import('../src/apps/yatzy.js');
  assert.equal(yatzy.scoreCat([5, 5, 5, 5, 5], 'yatzy'), 50);
  assert.equal(yatzy.scoreCat([1, 2, 3, 4, 5], 'largeStraight'), 40);
  assert.equal(yatzy.scoreCat([1, 1, 1, 2, 2], 'fullHouse'), 7);
  assert.equal(yatzy.scoreCat([1, 1, 2, 2, 3], 'fullHouse'), 0, '2+2+1 n2019est pas un full');
  assert.equal(yatzy.scoreCat([6, 6, 6, 1, 2], 'sixes'), 18);
  assert.equal(yatzy.scoreCat([1, 1, 1, 2, 2], 'threeKind'), 7);
  assert.equal(yatzy.CATS.length, 13, '13 catégories');

  const quiz = await import('../src/apps/quiz.js');
  assert.ok(quiz.QUESTIONS.length >= 20, 'banque de questions FR');
  for (const q of quiz.QUESTIONS) {
    assert.equal(q[1].length, 4, '4 options');
    assert.ok(q[2] >= 0 && q[2] < 4, 'index de bonne réponse valide');
    assert.ok(q[1][q[2]].length > 0);
  }

  const rps = await import('../src/apps/rps.js');
  assert.equal(rps.winnerOf('rock', 'scissors'), 1);
  assert.equal(rps.winnerOf('scissors', 'paper'), 1);
  assert.equal(rps.winnerOf('paper', 'rock'), 1);
  assert.equal(rps.winnerOf('rock', 'rock'), 0);
  assert.equal(rps.winnerOf('rock', 'paper'), -1);

  const morpion = await import('../src/apps/morpion.js');
  assert.equal(morpion.winner(['X','X','X',null,null,null,null,null,null]), 'X');
  const bm = morpion.bestMove([null, null, null, null, 'O', null, null, null, 'X'], 'O');
  assert.ok(bm !== null && bm !== 4 && bm !== 8, 'l\u2019IA bloque ou gagne');

  const c4 = await import('../src/apps/connect4.js');
  const cb = Array.from({ length: c4.CH }, () => Array(c4.CW).fill(null));
  for (let r = 0; r < 4; r++) cb[c4.CH - 1 - r][3] = 'X'; // rows 5,4,3,2 col 3
  assert.ok(c4.checkWin(cb, 'X'), '4 alignés verticalement détectés');
  assert.ok(!c4.checkWin(cb, 'O'), 'O n\u2019a rien aligné');
  const cbFull = cb.map((r) => r.slice());
  for (let r = 0; r < c4.CH; r++) cbFull[r][3] = 'X';
  assert.equal(c4.dropRow(cbFull, 3), -1, 'colonne pleine');
  // 3 jetons seulement : pas encore gagné -> l'IA doit bloquer la colonne 3
  const cb3 = Array.from({ length: c4.CH }, () => Array(c4.CW).fill(null));
  for (let r = 0; r < 3; r++) cb3[c4.CH - 1 - r][3] = 'X';
  assert.ok(!c4.checkWin(cb3, 'X'), '3 jetons = pas encore gagné');
  const ai4 = c4.aiMove(cb3.map((r) => r.slice()), 'O');
  assert.equal(ai4, 3, 'l\u2019IA bloque la colonne 3');

  const lo = await import('../src/apps/lightsout.js');
  const lg = Array.from({ length: lo.N }, () => Array(lo.N).fill(false));
  const lg2 = lo.toggle(lg, 2, 2);
  assert.ok(lg2[2][2] && lg2[1][2] && lg2[3][2] && lg2[2][1] && lg2[2][3], 'croix allumée');
  assert.equal(lg2[0][0], false, 'coin non touché');
  assert.equal(lo.toggle(lo.toggle(lg, 2, 2), 2, 2).flat().filter(Boolean).length, 0, 'double clic = retour à zéro');

  const soko = await import('../src/apps/sokoban.js');
  const st = soko.parseLevel(['#####', '#@$.#', '#   #', '#####']);
  assert.ok(st.player && st.player.x === 1 && st.player.y === 1 && st.boxes.has('2,1') && st.targets.has('3,1') && st.walls.has('0,0'), 'niveau parsé');
  const mvA = soko.tryMove(st, 0, -1); // vers le haut : mur
  assert.equal(mvA.moved, false, 'mur bloque');
  const st2 = { ...st, boxes: new Set(st.boxes), player: { ...st.player } };
  const mvB = soko.tryMove(st2, 1, 0); // droite : pousse la caisse sur la cible
  assert.equal(mvB.pushed, true, 'caisse poussée');
  assert.ok(st2.boxes.has('3,1') && soko.isWon(st2), 'caisse sur la cible = niveau gagné');

  const bs = await import('../src/apps/battleship.js');
  let sb = 11;
  const rngB = () => { sb = (sb * 1103515245 + 12345) % 2147483648; return sb / 2147483648; };
  const ships = bs.placeShips(rngB);
  let count = 0;
  for (const row of ships) for (const v of row) if (v) count++;
  assert.equal(count, 17, '5+4+3+3+2 = 17 cases de bateaux');
  assert.ok(bs.allSunk(ships, new Set(Object.keys({}).length ? [] : allCells(ships))), 'tous touchés = coulé');
  function allCells(sh) {
    const s = new Set();
    for (let r = 0; r < bs.N; r++) for (let c = 0; c < bs.N; c++) if (sh[r][c]) s.add(r + ',' + c);
    return s;
  }

  const bj = await import('../src/apps/blackjack.js');
  assert.equal(bj.handValue([{ r: 'A', s: '♠' }, { r: 'R', s: '♥' }]), 21, 'As + Roi = 21');
  assert.equal(bj.handValue([{ r: 'A', s: '♠' }, { r: 'A', s: '♥' }, { r: '9', s: '♦' }]), 21, '2 As + 9 = 21 (As souple)');
  assert.equal(bj.handValue([{ r: 'A', s: '♠' }, { r: 'A', s: '♥' }, { r: 'A', s: '♦' }, { r: '9', s: '♣' }]), 12, '3 As + 9 = 12');
  assert.equal(bj.makeDeck().length, 52, '52 cartes');

  const ty = await import('../src/apps/typing.js');
  assert.ok(ty.calcWpm('un deux trois quatre cinq', 30000) === 10, '5 mots en 30 s = 10 mpm');
  assert.equal(ty.calcAcc('abc', 'abc'), 100);
  assert.equal(ty.calcAcc('abc', 'abd'), 66.7);

  const hl = await import('../src/apps/higherlower.js');
  assert.equal(hl.hintFor(500, 500).dist, 0);
  assert.ok(hl.hintFor(500, 510).text.includes('plus petit'));
  assert.ok(hl.hintFor(500, 490).text.includes('plus grand'));
  assert.ok(hl.hintFor(500, 495).text.includes('brûlant'));

  const pac = await import('../src/apps/pacman.js');
  assert.ok(pac.MAZE.every((r) => r.length === pac.MW), 'labyrinthe 19 colonnes partout');
  assert.ok(pac.countDots() > 150, 'beaucoup de points');
  assert.ok(pac.isWall(0, 0) && !pac.isWall(1, 1), 'murs/libre');
});

test('v1.18.0 : wiring — gamekit, snake refait, bust v1.18.0', async () => {
  const gk = await readFile(join(ROOT, 'src/core/gamekit.js'), 'utf8');
  assert.ok(gk.includes('export function shell') && gk.includes('export function keys') && gk.includes('export function loop'), 'gamekit shell/keys/loop');
  assert.ok(!/document\.|window\./.test(gk.split('export function')[0]), 'gamekit sans DOM au niveau module (importable dans Node)');
  const snakeApp = await readFile(join(ROOT, 'src/apps/snake.js'), 'utf8');
  assert.ok(snakeApp.includes('lerpPos') && snakeApp.includes('bonus') && snakeApp.includes('queueDir'), 'snake v2 : interpolation + bonus + file d\u2019entrées');
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('gamekit.js?v=1.24.0') && idx.includes('tetris.js?v=1.24.0') && idx.includes('wordsearch.js?v=1.24.0'), 'nouveaux modules dans l\u2019import map');
  const css = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  assert.ok(css.includes('.gk-overlay') && css.includes('.gk-dpad'), 'styles gamekit');
});

test('v1.21.0 : publier des JEUX dans le Store — modèles de jeu autonomes + catégorie Jeux + boutons Jouer', async () => {
  const { TEMPLATES } = await import('../src/apps/devstudio.js');
  const { validateAppSource } = await import('../src/core/publisher.js');
  const store = await import('../src/core/store.js');
  // helper isGame
  assert.equal(store.GAME_CATEGORY, 'Jeux');
  assert.ok(store.isGame({ category: 'Jeux' }) && !store.isGame({ category: 'Dev' }) && !store.isGame(null));
  // au moins 2 modèles de jeu, marqués kind:'game'
  const gameTpls = TEMPLATES.filter((t) => t.kind === 'game');
  assert.ok(gameTpls.length >= 2, '≥2 modèles de jeu (clic + snake)');
  for (const t of gameTpls) {
    assert.ok(t.code.includes('export function mount'), `${t.id} : exporte mount`);
    assert.ok(!/^\s*import\s/m.test(t.code), `${t.id} : AUTONOME — pas d'import (les apps publiées tournent en Blob URL)`);
    assert.equal(validateAppSource(t.code), null, `${t.id} : source valide`);
    assert.ok(t.code.includes('requestAnimationFrame'), `${t.id} : boucle de jeu rAF`);
    assert.ok(t.code.includes('return () =>'), `${t.id} : cleanup retourné (convention Aliz-OS)`);
  }
  assert.ok(gameTpls.some((t) => t.id === 'jeu-snake') && gameTpls.some((t) => t.id === 'jeu-clic'));
  // câblage Studio Dev
  const dev = await readFile(join(ROOT, 'src/apps/devstudio.js'), 'utf8');
  assert.ok(dev.includes('dev-new-game') && dev.includes('Nouveau jeu'), 'bouton « 🎮 Nouveau jeu »');
  assert.ok(dev.includes("form.cat.value = 'Jeux'"), 'le nouveau jeu part en catégorie Jeux');
  assert.ok(dev.includes("kind === 'game' ? ogGames : ogApps"), 'optgroup Jeux dans les modèles');
  // câblage Store
  const st = await readFile(join(ROOT, 'src/apps/store.js'), 'utf8');
  assert.ok(st.includes('isGame') && st.includes('▶ Jouer'), 'boutons « ▶ Jouer » sur les cartes/fiche des jeux');
  assert.ok(st.includes('Jeux publiés par la communauté'), 'section accueil « 🎮 Jeux publiés par la communauté »');
  assert.ok(st.includes("isGame(def) ? '🎮 ' : ''"), 'badge 🎮 sur les cartes de jeux');
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('store.js?v=1.24.0'), 'bust v1.21.0');
});
