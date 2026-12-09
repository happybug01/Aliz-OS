// Aliz-OS v1.22.0 — tests des 15 nouvelles fonctions (logique pure).
import test from 'node:test';
import assert from 'node:assert/strict';

import { defaultWidgets, sanitizeWidgets, sanitizeStickies, sanitizeIconPositions, clampPos, gridSlot, quoteOfDay, STICKY_COLORS } from '../src/core/deskitems.js';
import { sanitizeLockedApps, isAppLocked, checkAppLockPin, toggleAppLock } from '../src/core/applock.js';
import { parseCombo, formatCombo, sanitizeAppShortcuts, findShortcutForEvent, conflictsWithGlobal, eventMatchesCombo } from '../src/core/appshortcuts.js';
import { hashPin, newSalt } from '../src/core/pin.js';
import { zipDir, unzipIntoVfs, listZipEntries, collectDirFiles, zipNameFor } from '../src/core/zipfs.js';
import { grepText, grepVfs, grepRegex } from '../src/core/grep.js';
import { describeFile, kindForPath, countWords, formatSize } from '../src/core/preview.js';
import { createUsage, sanitizeUsage, recordOpen, tick, totalMinutes, topApps, lastDays, dayKey, fmtMinutes } from '../src/core/usage.js';
import { sanitizeAlarms, nextTrigger, dueAlarms, markFired, fmtAlarm } from '../src/core/alarms.js';
import { createDoc, addStroke, undo, clearDoc, serializeDoc, deserializeDoc } from '../src/core/paint.js';
import { validateInput, checksumChar, encodeToBits, moduleCount, barsFromBits, CODE39_PATTERNS } from '../src/core/code39.js';
import { ACHIEVEMENTS, createStats, sanitizeStats, recordPlay, recordScore, newlyUnlocked, allProgress, sanitizeUnlocked } from '../src/core/achievements.js';
import { createRoot, writeFile, mkdir } from '../src/core/vfs.js';
import { DEFAULT_SETTINGS, sanitizeSettings, effectiveWidgets, setSetting } from '../src/core/settings.js';
import { APPS, isValidAppId } from '../src/core/apps.js';

// ---------- deskitems ----------
test('deskitems: widgets par défaut + sanitize', () => {
  const d = defaultWidgets();
  assert.ok(d.length >= 2);
  assert.deepEqual(sanitizeWidgets('nope'), []);
  const w = sanitizeWidgets([{ id: 'w1', type: 'clock', x: -50, y: 99999 }, { type: 'bad' }, { id: 'w1', type: 'quote' }]);
  assert.equal(w.length, 1);
  assert.equal(w[0].x, 0);
  assert.ok(w[0].y <= 4096 - 110);
});

test('deskitems: stickies + positions + clamp + grid + citation', () => {
  const s = sanitizeStickies([{ id: 's1', text: 'hello', color: '#fde68a', x: 10, y: 20 }, { text: 'x', color: 'red' }]);
  assert.equal(s.length, 2);
  assert.ok(STICKY_COLORS.includes(s[1].color));
  assert.ok(s[1].id.startsWith('s-'));
  const p = sanitizeIconPositions({ files: { x: 5, y: 6 }, bad: 'x', ok2: { x: -3, y: 1e9 } });
  assert.deepEqual(p.files, { x: 5, y: 6 });
  assert.deepEqual(p.ok2, { x: 0, y: 8192 - 120 });
  assert.equal(clampPos({ x: 9999, y: -5 }, 800, 600, 100, 100).x, 700);
  const g = gridSlot(0);
  assert.ok(g.x >= 0 && g.y >= 0);
  assert.equal(typeof quoteOfDay(new Date('2026-01-01')), 'string');
  assert.equal(quoteOfDay(new Date('2026-01-01')), quoteOfDay(new Date('2026-01-01T10:00:00')));
});

// ---------- applock ----------
test('applock: sanitize + toggle + check PIN', () => {
  assert.deepEqual(sanitizeLockedApps(['files', 'files', 42, 'vault']), ['files', 'vault']);
  const settings = { lockedApps: ['vault'] };
  assert.ok(isAppLocked(settings, 'vault'));
  assert.ok(!isAppLocked(settings, 'files'));
  const afterAdd = toggleAppLock(settings, 'files');
  assert.deepEqual(afterAdd, ['vault', 'files']);
  assert.deepEqual(toggleAppLock({ lockedApps: afterAdd }, 'vault'), ['files']);
  const salt = newSalt();
  const s = { pinEnabled: true, pinSalt: salt, pinHash: hashPin('1234', salt) };
  assert.deepEqual(checkAppLockPin(s, '1234'), { ok: true });
  assert.equal(checkAppLockPin(s, '0000').reason, 'WRONG_PIN');
  assert.equal(checkAppLockPin(s, 'ab').reason, 'BAD_FORMAT');
  assert.equal(checkAppLockPin({ pinEnabled: false }, '1234').reason, 'NO_PIN');
});

// ---------- appshortcuts ----------
test('appshortcuts: parse/format + conflits + sanitize + match event', () => {
  const c = parseCombo('Ctrl+Alt+C');
  assert.deepEqual(c, { ctrl: true, alt: true, shift: false, meta: false, key: 'c' });
  assert.equal(formatCombo(c), 'Ctrl+Alt+C');
  assert.equal(parseCombo('C'), null); // pas de modificateur
  assert.equal(parseCombo('Ctrl+'), null);
  assert.equal(parseCombo('Ctrl+Alt+C+X'), null);
  assert.ok(conflictsWithGlobal(parseCombo('Ctrl+K')));
  assert.ok(!conflictsWithGlobal(parseCombo('Ctrl+Alt+P')));
  const map = sanitizeAppShortcuts({ 'Ctrl+Alt+C': 'calculator', 'ctrl+alt+c': 'files', 'Ctrl+K': 'store', 'bogus': 'x', 'Ctrl+Alt+Z': 42 }, ['calculator', 'files']);
  assert.deepEqual(map, { 'Ctrl+Alt+C': 'calculator' });
  const ev = { key: 'c', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false };
  assert.equal(findShortcutForEvent(map, ev).appId, 'calculator');
  assert.equal(findShortcutForEvent(map, { key: 'c', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }), null);
  assert.ok(eventMatchesCombo(ev, parseCombo('Ctrl+Alt+C')));
});

// ---------- zipfs ----------
test('zipfs: zipDir -> listZipEntries -> unzipIntoVfs roundtrip', async () => {
  const root = createRoot();
  mkdir(root, '/projet/b', { recursive: true });
  writeFile(root, '/projet/a.txt', 'bonjour');
  writeFile(root, '/projet/b/c.txt', 'nested éèê');
  const files = collectDirFiles(root, '/projet');
  assert.equal(files.length, 2);
  const zip = zipDir(root, '/projet');
  assert.ok(zip instanceof Uint8Array);
  const entries = listZipEntries(zip);
  assert.deepEqual(entries.map((e) => e.name).sort(), ['a.txt', 'b/c.txt']);
  const root2 = createRoot();
  const written = await unzipIntoVfs(root2, zip, '/import');
  assert.deepEqual(written.sort(), ['/import/a.txt', '/import/b/c.txt']);
  const { readFile } = await import('../src/core/vfs.js');
  assert.equal(readFile(root2, '/import/b/c.txt'), 'nested éèê');
  assert.equal(zipNameFor('/Documents'), 'Documents.zip');
  assert.equal(zipNameFor('/'), 'alizeos.zip');
});

// ---------- grep ----------
test('grep: grepText lignes/colonnes, casse, regex, grepVfs', () => {
  const text = 'foo bar\nFOO baz\nrien\nfoo foo';
  const m = grepText(text, 'foo');
  assert.equal(m.length, 2); // 'foo bar' + 'foo foo' (casse respectée par défaut)
  assert.deepEqual(m[0], { lineNo: 1, line: 'foo bar', col: 1 });
  assert.equal(grepText(text, 'foo', { caseSensitive: false }).length, 3); // + 'FOO baz'
  assert.equal(grepText(text, 'foo', { caseSensitive: true }).length, 2);
  assert.equal(grepText('abc', '').length, 0);
  const r = grepRegex('x=42 y=7', '=\\d+');
  assert.equal(r.length, 1);
  const root = createRoot();
  writeFile(root, '/a.txt', 'alize dans a');
  mkdir(root, '/d');
  writeFile(root, '/d/b.txt', 'rien ici');
  writeFile(root, '/d/c.txt', 'ALIZE dans c');
  const res = grepVfs(root, 'alize', { caseSensitive: false });
  assert.deepEqual(res.map((x) => x.path).sort(), ['/a.txt', '/d/c.txt']);
  assert.equal(res[0].matches[0].lineNo, 1);
});

// ---------- preview ----------
test('preview: kindForPath + describeFile + compteurs', () => {
  assert.equal(kindForPath('/x.PNG'), 'image');
  assert.equal(kindForPath('/x.mp3'), 'audio');
  assert.equal(kindForPath('/x.md'), 'text');
  assert.equal(kindForPath('/save.alizeos.json'), 'save');
  assert.equal(kindForPath('/x.bin'), 'binary');
  assert.equal(countWords('un deux  trois'), 3);
  const d = describeFile('/Documents/note.md', 'l1\nl2\nl3', { size: 9, modifiedAt: 123 });
  assert.equal(d.kind, 'text');
  assert.equal(d.lines, 3);
  assert.equal(d.size, 9);
  assert.equal(d.chars, 8);
  assert.equal(d.words, 3);
  assert.equal(d.preview, 'l1\nl2\nl3');
  assert.equal(formatSize(512), '512 o');
  assert.equal(formatSize(2048), '2.0 Ko');
  assert.equal(formatSize(5 * 1024 * 1024), '5.00 Mo');
});

// ---------- usage ----------
test('usage: record/tick/top/lastDays/fmt', () => {
  let u = createUsage();
  const now = new Date('2026-03-10T12:00:00');
  recordOpen(u, 'snake', now);
  recordOpen(u, 'snake', now);
  recordOpen(u, 'tetris', now);
  tick(u, 'snake', 120, now);
  tick(u, 'tetris', 60, now);
  assert.equal(u.opens.snake, 2);
  assert.equal(totalMinutes(u), 3);
  assert.equal(dayKey(now), '2026-03-10');
  const top = topApps(u, 1);
  assert.equal(top[0].appId, 'snake');
  assert.equal(top[0].minutes, 2);
  const days = lastDays(u, 3, now);
  assert.equal(days.length, 3);
  assert.equal(days[2].minutes, 3);
  assert.equal(days[2].day, '2026-03-10');
  assert.equal(fmtMinutes(0.5), '30 s');
  assert.equal(fmtMinutes(42), '42 min');
  assert.equal(fmtMinutes(90), '1 h 30');
  const s = sanitizeUsage({ opens: { a: 2, b: -1 }, minutes: { a: 5 }, days: { '2026-03-10': { a: 5 }, bad: { x: 1 } } });
  assert.deepEqual(s.opens, { a: 2 });
  assert.equal(s.days['2026-03-10'].a, 5);
  assert.ok(!s.days.bad);
});

// ---------- alarms ----------
test('alarms: sanitize + nextTrigger + dueAlarms + markFired', () => {
  const list = sanitizeAlarms([
    { id: 'a1', hh: 7, mm: 30, label: 'Réveil', enabled: true },
    { id: 'a2', hh: 25, mm: 0 }, // invalide
    { hh: 8, mm: 0, days: [1, 3, 5] }
  ]);
  assert.equal(list.length, 2);
  assert.equal(fmtAlarm(list[0]), '07:30');
  const now = new Date(2026, 2, 10, 7, 0, 0); // mardi 10 mars 2026 07:00
  const next = nextTrigger(list[0], now);
  assert.equal(next.getHours(), 7);
  assert.equal(next.getMinutes(), 30);
  assert.equal(next.getDate(), 10);
  const mondayAlarm = list[1]; // days [1,3,5] ; 10 mars 2026 = mardi (2)
  const nextMon = nextTrigger(mondayAlarm, now);
  assert.equal(nextMon.getDay(), 3); // mercredi 11 mars
  const at = new Date(2026, 2, 10, 7, 30, 15);
  const due = dueAlarms(list, at);
  assert.equal(due.length, 1);
  assert.equal(due[0].id, 'a1');
  markFired(due[0], at);
  assert.equal(dueAlarms(list, at).length, 0); // pas deux fois le même jour
  assert.equal(dueAlarms(list, new Date(2026, 2, 11, 7, 30, 0)).length, 1);
  assert.equal(dueAlarms([{ ...list[0], enabled: false }], at).length, 0);
});

// ---------- paint ----------
test('paint: strokes, undo, serialize roundtrip', () => {
  const doc = createDoc(400, 300);
  addStroke(doc, { color: '#ff0000', size: 5, points: [[0, 0], [10, 10], [400, 300]] });
  addStroke(doc, { color: '#000', size: 2, erase: true, points: [[1, 1]] });
  assert.equal(doc.strokes.length, 2);
  assert.equal(doc.strokes[0].points[2][0], 400); // clamp ok
  undo(doc);
  assert.equal(doc.strokes.length, 1);
  const str = serializeDoc(doc);
  const doc2 = deserializeDoc(str);
  assert.equal(doc2.strokes.length, 1);
  assert.equal(doc2.w, 400);
  clearDoc(doc2);
  assert.equal(doc2.strokes.length, 0);
  assert.equal(deserializeDoc('pas du json').strokes.length, 0);
  addStroke(doc, null);
  addStroke(doc, { points: [] });
  assert.equal(doc.strokes.length, 1);
});

// ---------- code39 ----------
test('code39: validation + checksum + encode + bars', () => {
  assert.ok(validateInput('HELLO-39'));
  assert.ok(!validateInput('abc')); // minuscules non supportées par CODE39
  assert.ok(!validateInput(''));
  assert.ok(!validateInput('a$b!'));
  assert.equal(checksumChar('CODE39'), 'W'); // 12+24+13+14+3+9 = 75, 75 mod 43 = 32 = 'W'
  const bits = encodeToBits('A');
  assert.ok(bits.startsWith(CODE39_PATTERNS['*'] + '0'));
  assert.ok(bits.endsWith(CODE39_PATTERNS['*'] + '0'));
  assert.ok(bits.includes(CODE39_PATTERNS.A + '0' + CODE39_PATTERNS[checksumChar('A')] + '0'));
  assert.equal(encodeToBits('a!'), null);
  const mc = moduleCount('A');
  const bars = barsFromBits(encodeToBits('A'));
  const sumW = bars.reduce((s, b) => s + b.w, 0);
  assert.ok(mc > sumW); // il reste les espaces
  assert.ok(bars.every((b) => b.w === 1 || b.w === 3));
  assert.ok(bars[0].x === 0);
});

// ---------- achievements ----------
test('achievements: record + débloquages + progress', () => {
  const stats = createStats();
  recordPlay(stats, 'snake');
  recordPlay(stats, 'snake');
  recordScore(stats, 'snake', 120);
  recordScore(stats, 'snake', 80); // pas de régression
  assert.equal(stats.best.snake, 120);
  assert.equal(stats.totalBest, 120);
  assert.equal(stats.gamesPlayed.length, 1);
  let unlocked = newlyUnlocked(stats, []).map((d) => d.id);
  assert.ok(unlocked.includes('first-game'));
  assert.ok(unlocked.includes('snake-100'));
  assert.ok(!unlocked.includes('snake-500'));
  recordScore(stats, 'snake', 600);
  unlocked = newlyUnlocked(stats, unlocked).map((d) => d.id);
  assert.ok(unlocked.includes('snake-500'));
  const all = allProgress(stats, ['first-game'], { totalGames: 2 });
  const first = all.find((a) => a.def.id === 'first-game');
  assert.ok(first.unlocked && first.done);
  const allg = all.find((a) => a.def.id === 'all-games');
  assert.equal(allg.target, 2);
  assert.equal(allg.done, false);
  assert.deepEqual(sanitizeUnlocked(['first-game', 'nope']), ['first-game']);
  const s = sanitizeStats({ gamesPlayed: ['a', 1], best: { snake: 10, x: 'y' }, totalBest: 5 });
  assert.deepEqual(s.gamesPlayed, ['a']);
  assert.deepEqual(s.best, { snake: 10 });
  assert.equal(ACHIEVEMENTS.length >= 6, true);
});

// ---------- settings v1.22.0 ----------
test('settings: nouvelles clés par défaut + sanitize + setSetting', () => {
  const d = sanitizeSettings({});
  assert.deepEqual(d.lockedApps, []);
  assert.deepEqual(d.appShortcuts, {});
  assert.equal(d.widgets, null);
  assert.deepEqual(d.stickies, []);
  assert.deepEqual(d.iconPositions, {});
  assert.deepEqual(d.alarms, []);
  assert.equal(d.usage, null);
  const s = sanitizeSettings({
    lockedApps: ['vault', 'vault'],
    appShortcuts: { 'Ctrl+Alt+X': 'snake', 'Ctrl+K': 'store' },
    widgets: [{ id: 'w1', type: 'clock', x: 1, y: 2 }],
    stickies: [{ id: 's1', text: 'hi', color: '#fde68a', x: 3, y: 4 }],
    iconPositions: { files: { x: 10, y: 20 } },
    alarms: [{ id: 'a1', hh: 6, mm: 0 }],
    usage: { opens: { snake: 3 }, minutes: { snake: 12 }, days: { '2026-03-10': { snake: 12 } } }
  });
  assert.deepEqual(s.lockedApps, ['vault']);
  assert.deepEqual(s.appShortcuts, { 'Ctrl+Alt+X': 'snake' }); // Ctrl+K = conflit global
  assert.equal(s.widgets.length, 1);
  assert.equal(s.stickies.length, 1);
  assert.deepEqual(s.iconPositions.files, { x: 10, y: 20 });
  assert.equal(s.alarms.length, 1);
  assert.equal(s.usage.opens.snake, 3);
  // effectiveWidgets : null -> défauts ; [] -> vide ; peuplé -> tel quel
  assert.ok(effectiveWidgets({ widgets: null }).length >= 2);
  assert.deepEqual(effectiveWidgets({ widgets: [] }), []);
  assert.equal(effectiveWidgets({ widgets: [{ id: 'w', type: 'quote', x: 0, y: 0 }] }).length, 1);
  const st = { ...DEFAULT_SETTINGS };
  setSetting(st, 'alarms', [{ id: 'z', hh: 9, mm: 15 }]);
  assert.equal(st.alarms[0].hh, 9);
});

// ---------- catalogue apps v1.22.0 ----------
test('apps: les 7 nouvelles apps sont enregistrées et valides', () => {
  const ids = ['activite', 'paint', 'photobooth', 'screenshot', 'barcode', 'succes', 'aide'];
  for (const id of ids) {
    assert.ok(APPS.some((a) => a.id === id), `app manquante: ${id}`);
    assert.ok(isValidAppId(id, APPS), `id invalide: ${id}`);
  }
  const a = APPS.find((x) => x.id === 'paint');
  assert.equal(a.category, 'Média');
});
