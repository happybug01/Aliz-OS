import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SettingsError, DEFAULT_SETTINGS, THEMES, WALLPAPERS, ACCENTS, UI_SCALES,
  createSettings, sanitizeSettings, setSetting, isValidTheme, isValidWallpaper,
  getWallpaper, formatClock, formatDateLong, formatBytes, resolveTheme,
  detectDeviceMode, formatUptime
, isValidBlockedMode } from '../src/core/settings.js';

test('DEFAULT_SETTINGS est gelé et createSettings retourne les défauts', () => {
  assert.equal(Object.isFrozen(DEFAULT_SETTINGS), true);
  assert.deepEqual(createSettings(), DEFAULT_SETTINGS);
  assert.deepEqual(createSettings({}), DEFAULT_SETTINGS);
  assert.deepEqual(createSettings(null), DEFAULT_SETTINGS);
});

test('sanitizeSettings valide chaque champ et ignore les inconnus', () => {
  const s = sanitizeSettings({ userName: '  Ada  ', theme: 'clair', wallpaper: 'ocean', accent: '#22d3ee', autosave: false, clock24h: false, uiScale: 1.1, deviceMode: 'mobile', dnd: true, hacker: true });
  assert.equal(s.userName, 'Ada');
  assert.equal(s.theme, 'sombre', 'clair n\'est plus valide — sombre forcé');
  assert.equal(s.wallpaper, 'ocean');
  assert.equal(s.accent, '#22d3ee');
  assert.equal(s.autosave, false);
  assert.equal(s.clock24h, false);
  assert.equal(s.uiScale, 1.1);
  assert.equal(s.deviceMode, 'mobile');
  assert.equal(s.dnd, true);
  assert.deepEqual(s.bookmarks, []);
  assert.deepEqual(s.recentFiles, []);
  assert.throws(() => setSetting({}, 'inconnu', 1), (e) => e instanceof SettingsError && e.code === 'CLE_INCONNUE');
});

test('mode sombre forcé : zoom, mode appareil, PIN, favoris, fond perso', () => {
  assert.equal(THEMES.length, 1, 'un seul thème proposé');
  assert.ok(THEMES.some((t) => t.id === 'sombre'));
  assert.equal(resolveTheme({ theme: 'auto' }, new Date(2026, 5, 15, 14, 0)), 'sombre', '14h → toujours sombre (forcé)');
  assert.equal(resolveTheme({ theme: 'clair' }, new Date(2026, 5, 15, 14, 0)), 'sombre', 'clair ignoré');
  assert.equal(resolveTheme({ theme: 'sombre' }, new Date(2026, 5, 15, 23, 0)), 'sombre');
  const s = sanitizeSettings({ uiScale: 9, deviceMode: 'tablette', pinEnabled: true, pinHash: 'zzzz', bookmarks: [{ name: 'X', url: 'https://x.fr' }], recentFiles: ['/a.txt'], customWallpaper: 'data:image/png;base64,AAAA' });
  assert.equal(s.uiScale, DEFAULT_SETTINGS.uiScale, 'zoom invalide → défaut');
  assert.equal(s.deviceMode, 'auto', 'mode invalide → défaut');
  assert.equal(s.pinEnabled, true);
  assert.equal(s.pinHash, '', 'hash invalide rejeté');
  assert.deepEqual(s.bookmarks, [{ name: 'X', url: 'https://x.fr' }]);
  assert.deepEqual(s.recentFiles, ['/a.txt']);
  assert.equal(s.customWallpaper, 'data:image/png;base64,AAAA');
  assert.equal(sanitizeSettings({ customWallpaper: 'http://evil' }).customWallpaper, '');
  assert.ok(WALLPAPERS.some((w) => w.id === 'custom'));
  assert.ok(UI_SCALES.includes(1));
  assert.deepEqual(detectDeviceMode('auto', { pointerCoarse: true, width: 1280 }), 'mobile');
  assert.deepEqual(detectDeviceMode('auto', { pointerCoarse: false, width: 380 }), 'mobile');
  assert.deepEqual(detectDeviceMode('auto', { pointerCoarse: false, width: 1280 }), 'pc');
  assert.equal(detectDeviceMode('pc', { pointerCoarse: true }), 'pc', 'préférence explicite prioritaire');
  assert.equal(detectDeviceMode('auto', { force: 'mobile' }), 'mobile');
  assert.equal(formatUptime(0), '0s');
  assert.equal(formatUptime(65000), '1m 05s');
  assert.equal(formatUptime(3661000), '1h 01m 01s');
});

test('sanitizeSettings retombe sur les défauts pour les valeurs invalides', () => {
  const s = sanitizeSettings({ userName: '', theme: 'fluo', wallpaper: 'mars', accent: 'rouge', autosave: 'oui', clock24h: 1, userName2: 'x' });
  assert.deepEqual(s, DEFAULT_SETTINGS);
  assert.equal(sanitizeSettings({ userName: 'x'.repeat(41) }).userName, DEFAULT_SETTINGS.userName);
});

test('setSetting met à jour et valide', () => {
  const s = createSettings();
  setSetting(s, 'theme', 'clair');
  assert.equal(s.theme, 'sombre', 'clair refusé — sombre forcé');
  setSetting(s, 'theme', 'fluo');
  assert.equal(s.theme, DEFAULT_SETTINGS.theme);
  setSetting(s, 'wallpaper', 'sunset');
  assert.equal(s.wallpaper, 'sunset');
});

test('listes de thèmes / fonds / accents cohérentes', () => {
  assert.ok(THEMES.some((t) => t.id === 'sombre'));
  assert.ok(!THEMES.some((t) => t.id === 'clair'), 'plus de thème clair');
  assert.ok(WALLPAPERS.length >= 5);
  for (const w of WALLPAPERS) {
    assert.ok(w.id && w.label && w.className.startsWith('wp-'));
    assert.equal(isValidWallpaper(w.id), true);
    assert.equal(getWallpaper(w.id).id, w.id);
  }
  assert.equal(getWallpaper('inconnu').id, WALLPAPERS[0].id);
  assert.equal(DEFAULT_SETTINGS.blockedMode, 'reader', 'sites bloqués → lecteur DANS l\'OS par défaut (on ne quitte pas Aliz-OS)');
  assert.equal(sanitizeSettings({ blockedMode: 'tab' }).blockedMode, 'tab');
  assert.equal(sanitizeSettings({ blockedMode: 'fluo' }).blockedMode, 'reader', 'valeur invalide → défaut');
  assert.ok(isValidBlockedMode('ask') && !isValidBlockedMode('x'));
  assert.equal(isValidTheme('sombre'), true);
  assert.equal(isValidTheme('clair'), false, 'clair n\'est plus un thème valide');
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
