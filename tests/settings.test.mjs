import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SettingsError, DEFAULT_SETTINGS, THEMES, WALLPAPERS, ACCENTS,
  createSettings, sanitizeSettings, setSetting, isValidTheme, isValidWallpaper,
  getWallpaper, formatClock, formatDateLong, formatBytes
} from '../src/core/settings.js';

test('DEFAULT_SETTINGS est gelé et createSettings retourne les défauts', () => {
  assert.equal(Object.isFrozen(DEFAULT_SETTINGS), true);
  assert.deepEqual(createSettings(), DEFAULT_SETTINGS);
  assert.deepEqual(createSettings({}), DEFAULT_SETTINGS);
  assert.deepEqual(createSettings(null), DEFAULT_SETTINGS);
});

test('sanitizeSettings valide chaque champ et ignore les inconnus', () => {
  const s = sanitizeSettings({ userName: '  Ada  ', theme: 'clair', wallpaper: 'ocean', accent: '#22d3ee', autosave: false, clock24h: false, hacker: true });
  assert.deepEqual(s, { userName: 'Ada', theme: 'clair', wallpaper: 'ocean', accent: '#22d3ee', autosave: false, clock24h: false });
  assert.throws(() => setSetting({}, 'inconnu', 1), (e) => e instanceof SettingsError && e.code === 'CLE_INCONNUE');
});

test('sanitizeSettings retombe sur les défauts pour les valeurs invalides', () => {
  const s = sanitizeSettings({ userName: '', theme: 'fluo', wallpaper: 'mars', accent: 'rouge', autosave: 'oui', clock24h: 1, userName2: 'x' });
  assert.deepEqual(s, DEFAULT_SETTINGS);
  assert.equal(sanitizeSettings({ userName: 'x'.repeat(41) }).userName, DEFAULT_SETTINGS.userName);
});

test('setSetting met à jour et valide', () => {
  const s = createSettings();
  setSetting(s, 'theme', 'clair');
  assert.equal(s.theme, 'clair');
  setSetting(s, 'theme', 'fluo');
  assert.equal(s.theme, DEFAULT_SETTINGS.theme);
  setSetting(s, 'wallpaper', 'sunset');
  assert.equal(s.wallpaper, 'sunset');
});

test('listes de thèmes / fonds / accents cohérentes', () => {
  assert.ok(THEMES.some((t) => t.id === 'sombre'));
  assert.ok(THEMES.some((t) => t.id === 'clair'));
  assert.ok(WALLPAPERS.length >= 5);
  for (const w of WALLPAPERS) {
    assert.ok(w.id && w.label && w.className.startsWith('wp-'));
    assert.equal(isValidWallpaper(w.id), true);
    assert.equal(getWallpaper(w.id).id, w.id);
  }
  assert.equal(getWallpaper('inconnu').id, WALLPAPERS[0].id);
  assert.equal(isValidTheme('sombre'), true);
  assert.equal(isValidTheme('fluo'), false);
  assert.ok(ACCENTS.includes(DEFAULT_SETTINGS.accent));
});

test('formatClock 24h et 12h', () => {
  const d = new Date(2026, 5, 15, 14, 5, 9);
  assert.equal(formatClock(d, true), '14:05:09');
  assert.equal(formatClock(d, false), '02:05:09PM');
  const matin = new Date(2026, 5, 15, 0, 0, 0);
  assert.equal(formatClock(matin, false), '12:00:00AM');
  const midi = new Date(2026, 5, 15, 12, 0, 0);
  assert.equal(formatClock(midi, false), '12:00:00PM');
});

test('formatDateLong en français et formatBytes', () => {
  const d = new Date(2026, 5, 15);
  const s = formatDateLong(d);
  assert.match(s, /2026/);
  assert.equal(formatBytes(0), '0 o');
  assert.equal(formatBytes(512), '512 o');
  assert.equal(formatBytes(2048), '2.0 Ko');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.00 Mo');
});
