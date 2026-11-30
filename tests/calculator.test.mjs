import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CalcError, evaluate, formatResult } from '../src/core/calculator.js';

test('opérations de base et priorité des opérateurs', () => {
  assert.equal(evaluate('2+3'), 5);
  assert.equal(evaluate('2+3*4'), 14);
  assert.equal(evaluate('(2+3)*4'), 20);
  assert.equal(evaluate('10-4-3'), 3);
  assert.equal(evaluate('100/10/2'), 5);
  assert.equal(evaluate('2*3+4*5'), 26);
});

test('parenthèses imbriquées, unaires, puissance (associatif à droite)', () => {
  assert.equal(evaluate('((1+2)*(3+4))'), 21);
  assert.equal(evaluate('-(3+4)'), -7);
  assert.equal(evaluate('--5'), 5);
  assert.equal(evaluate('-2^2'), -4);
  assert.equal(evaluate('2^3^2'), 512);
  assert.equal(evaluate('(2^3)^2'), 64);
});

test('décimales avec point ou virgule (français), modulo', () => {
  assert.equal(evaluate('0.1+0.2'), 0.3);
  assert.equal(evaluate('1,5 * 2'), 3);
  assert.equal(evaluate('10 % 3'), 1);
  assert.equal(evaluate('2.5*4'), 10);
});

test('espaces et tabulations ignorés', () => {
  assert.equal(evaluate('  2 +\t3  '), 5);
});

test('division et modulo par zéro', () => {
  assert.throws(() => evaluate('1/0'), (e) => e instanceof CalcError && e.code === 'DIVISION_PAR_ZERO');
  assert.throws(() => evaluate('1%0'), (e) => e.code === 'DIVISION_PAR_ZERO');
  assert.throws(() => evaluate('5/(2-2)'), (e) => e.code === 'DIVISION_PAR_ZERO');
});

test('entrées invalides rejetées', () => {
  assert.throws(() => evaluate(''), (e) => e.code === 'ENTREE_INVALIDE');
  assert.throws(() => evaluate('   '), (e) => e.code === 'ENTREE_INVALIDE');
  assert.throws(() => evaluate('2+'), (e) => e.code === 'ENTREE_INVALIDE');
  assert.throws(() => evaluate('*3'), (e) => e.code === 'ENTREE_INVALIDE');
  assert.throws(() => evaluate('(2+3'), (e) => e.code === 'PARENTHESE');
  assert.throws(() => evaluate('2+3)'), (e) => e.code === 'ENTREE_INVALIDE');
  assert.throws(() => evaluate('2..5+1'), (e) => e.code === 'ENTREE_INVALIDE');
  assert.throws(() => evaluate('2a+1'), (e) => e.code === 'ENTREE_INVALIDE');
  assert.throws(() => evaluate('alert(1)'), (e) => e.code === 'ENTREE_INVALIDE');
  assert.throws(() => evaluate('1 2'), (e) => e.code === 'ENTREE_INVALIDE');
});

test('résultats nettoyés des artefacts flottants', () => {
  assert.equal(evaluate('0.1+0.2'), 0.3);
  assert.equal(evaluate('1/3*3'), 1);
  assert.equal(formatResult(0.30000000000000004), '0.3');
  assert.equal(formatResult(1e21), '1e+21');
});

test('grands calculs et dépassement', () => {
  assert.equal(evaluate('999999*999999'), 999998000001);
  assert.throws(() => evaluate('10^10^10'), (e) => e.code === 'DEPASSEMENT');
});
