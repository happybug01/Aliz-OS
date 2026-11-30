import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createStopwatch, startStopwatch, stopStopwatch, toggleStopwatch, resetStopwatch, stopwatchValue,
  createCountdown, startCountdown, pauseCountdown, resetCountdown, tickCountdown,
  formatDuration, formatCountdown
} from '../src/core/clock.js';

test('chronomètre : start/stop/accumulate/reset', () => {
  const sw = createStopwatch();
  assert.equal(stopwatchValue(sw, 0), 0);
  startStopwatch(sw, 1000);
  assert.equal(sw.running, true);
  assert.equal(stopwatchValue(sw, 3500), 2500);
  stopStopwatch(sw, 4000);
  assert.equal(sw.running, false);
  assert.equal(stopwatchValue(sw, 99999), 3000);
  startStopwatch(sw, 10000);
  assert.equal(stopwatchValue(sw, 11000), 4000, 'accumulation après reprise');
  resetStopwatch(sw);
  assert.equal(stopwatchValue(sw, 50000), 0);
  toggleStopwatch(sw, 100);
  assert.equal(sw.running, true);
  toggleStopwatch(sw, 200);
  assert.equal(sw.running, false);
  assert.equal(stopwatchValue(sw, 0), 100);
});

test('minuteur : décompte, pause, fin, reset', () => {
  const cd = createCountdown(10);
  assert.equal(cd.remaining, 10);
  startCountdown(cd, 0);
  tickCountdown(cd, 4000);
  assert.equal(cd.remaining, 6);
  assert.equal(cd.finished, false);
  pauseCountdown(cd, 6000);
  assert.equal(cd.remaining, 4);
  assert.equal(cd.running, false);
  startCountdown(cd, 10000);
  tickCountdown(cd, 14000);
  assert.equal(cd.remaining, 0);
  assert.equal(cd.finished, true);
  assert.equal(cd.running, false);
  tickCountdown(cd, 99999);
  assert.equal(cd.remaining, 0);
  resetCountdown(cd);
  assert.equal(cd.remaining, 10);
  assert.equal(cd.finished, false);
  assert.throws(() => createCountdown(0), /Durée invalide/);
  assert.throws(() => createCountdown(-5), /Durée invalide/);
  assert.throws(() => createCountdown(NaN), /Durée invalide/);
});

test('formatDuration et formatCountdown', () => {
  assert.equal(formatDuration(0), '00:00.00');
  assert.equal(formatDuration(61_500), '01:01.50');
  assert.equal(formatDuration(3_661_250), '01:01:01.25');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(3661), '01:01:01');
  assert.equal(formatCountdown(-3), '00:00');
});
