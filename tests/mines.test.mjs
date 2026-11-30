import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, reveal, toggleFlag, minesRemaining, cellAt, mulberry32, LEVELS, MinesError } from '../src/core/mines.js';

test('niveaux valides et création', () => {
  for (const id of Object.keys(LEVELS)) {
    const g = createGame(id, { random: mulberry32(42) });
    assert.equal(g.cells.length, g.rows * g.cols);
    assert.equal(g.status, 'ready');
    assert.equal(g.minesPlaced, false);
  }
  assert.throws(() => createGame('expert'), (e) => e instanceof MinesError && e.code === 'NIVEAU_INCONNU');
});

test('le premier clic ne peut jamais toucher une mine (ni ses voisins)', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const g = createGame('facile', { random: mulberry32(seed) });
    reveal(g, 4, 4);
    assert.equal(g.status, 'playing');
    assert.equal(cellAt(g, 4, 4).mine, false);
    let mines = 0;
    for (const c of g.cells) if (c.mine) mines += 1;
    assert.equal(mines, g.mines);
  }
});

test('révéler une zone sans mine fait un flood fill', () => {
  const g = createGame('facile', { random: mulberry32(7) });
  reveal(g, 0, 0);
  assert.ok(g.revealedCount > 1, 'flood fill a révélé plusieurs cases');
  for (const c of g.cells) if (c.revealed) assert.equal(c.mine, false);
});

test('drapeau : poser/retirer, compteur, impossible sur case révélée', () => {
  const g = createGame('facile', { random: mulberry32(9) });
  toggleFlag(g, 0, 0);
  assert.equal(cellAt(g, 0, 0).flagged, true);
  assert.equal(minesRemaining(g), g.mines - 1);
  reveal(g, 0, 0);
  assert.equal(cellAt(g, 0, 0).revealed, false, 'le drapeau protège la case');
  toggleFlag(g, 0, 0);
  assert.equal(minesRemaining(g), g.mines);
  reveal(g, 1, 1);
  if (cellAt(g, 1, 1).revealed) {
    toggleFlag(g, 1, 1);
    assert.equal(cellAt(g, 1, 1).flagged, false, 'pas de drapeau sur case révélée');
  }
});

test('perdre sur une mine révèle toutes les mines', () => {
  const g = createGame('facile', { random: mulberry32(3) });
  reveal(g, 4, 4);
  const mineCell = g.cells.findIndex((c) => c.mine);
  const mx = mineCell % g.cols;
  const my = Math.floor(mineCell / g.cols);
  reveal(g, mx, my);
  assert.equal(g.status, 'lost');
  for (const c of g.cells) if (c.mine) assert.equal(c.revealed, true);
});

test('gagner en révélant toutes les cases sans mine', () => {
  const g = createGame('facile', { random: mulberry32(11) });
  reveal(g, 4, 4);
  for (let y = 0; y < g.rows; y++) {
    for (let x = 0; x < g.cols; x++) {
      if (!cellAt(g, x, y).mine) reveal(g, x, y);
    }
  }
  assert.equal(g.status, 'won');
  assert.equal(g.revealedCount, g.rows * g.cols - g.mines);
  assert.equal(g.flagCount, g.mines, 'toutes les mines sont marquées à la victoire');
});

test('après victoire ou défaite, plus rien ne se passe', () => {
  const g = createGame('facile', { random: mulberry32(5) });
  reveal(g, 4, 4);
  const mineCell = g.cells.findIndex((c) => c.mine);
  reveal(g, mineCell % g.cols, Math.floor(mineCell / g.cols));
  const before = g.revealedCount;
  reveal(g, 0, 0);
  toggleFlag(g, 0, 0);
  assert.equal(g.revealedCount, before);
  assert.equal(g.status, 'lost');
});

test('cases hors limites rejetées', () => {
  const g = createGame('facile', { random: mulberry32(1) });
  assert.throws(() => reveal(g, -1, 0), (e) => e.code === 'HORS_LIMITES');
  assert.throws(() => toggleFlag(g, 0, 99), (e) => e.code === 'HORS_LIMITES');
  assert.throws(() => cellAt(g, 9, 0), (e) => e.code === 'HORS_LIMITES');
});

test('déterminisme avec la même graine', () => {
  const a = createGame('moyen', { random: mulberry32(123) });
  const b = createGame('moyen', { random: mulberry32(123) });
  reveal(a, 8, 8);
  reveal(b, 8, 8);
  assert.deepEqual(
    a.cells.map((c) => c.mine),
    b.cells.map((c) => c.mine)
  );
});
