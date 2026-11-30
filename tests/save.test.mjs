import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_APP_ID, SAVE_VERSION, SAVE_EXTENSION, SaveError, checksum, canonicalize, exportSave, importSave, buildSaveFileName, buildState, isSaveFileName } from '../src/core/save.js';
import { createSettings, DEFAULT_SETTINGS } from '../src/core/settings.js';
import { seedVfs } from '../src/core/seed.js';
import { writeFile, mkdir, readFile } from '../src/core/vfs.js';

const T = Date.UTC(2026, 0, 15, 10, 30, 5);

function sampleState() {
  const fs = seedVfs({ now: T });
  mkdir(fs, '/Documents/Test', { now: T });
  writeFile(fs, '/Documents/Test/note.txt', 'contenu de test\nligne 2', { now: T });
  const settings = createSettings({ userName: 'Alice', theme: 'clair', wallpaper: 'ocean', accent: '#22d3ee' });
  return buildState(settings, fs);
}

test('exportSave produit un JSON pretty avec app, version, savedAt et checksum', () => {
  const json = exportSave(sampleState(), { now: T });
  const parsed = JSON.parse(json);
  assert.equal(parsed.app, SAVE_APP_ID);
  assert.equal(parsed.version, SAVE_VERSION);
  assert.equal(parsed.savedAt, new Date(T).toISOString());
  assert.match(parsed.checksum, /^[0-9a-f]{16}$/);
  assert.ok(json.includes('\n  '), 'JSON indenté');
});

test('aller-retour export → import rend exactement le même état', () => {
  const state = sampleState();
  const restored = importSave(exportSave(state, { now: T }));
  assert.equal(restored.version, SAVE_VERSION);
  assert.equal(restored.savedAt, new Date(T).toISOString());
  assert.deepEqual(restored.settings, state.settings);
  assert.deepEqual(restored.fs, state.fs);
  assert.equal(readFile(restored.fs, '/Documents/Test/note.txt'), 'contenu de test\nligne 2');
});

test('checksum est déterministe et sensible à tout changement', () => {
  const a = checksum(canonicalize({ a: 1, b: 2 }));
  const b = checksum(canonicalize({ b: 2, a: 1 }));
  assert.equal(a, b, 'indépendant de l\'ordre des clés (canonicalize)');
  assert.notEqual(a, checksum(canonicalize({ a: 1, b: 3 })));
  assert.notEqual(a, checksum(canonicalize({ a: 1, b: 2, c: null })));
  assert.match(checksum('x'), /^[0-9a-f]{16}$/);
});

test('importSave rejette : vide, JSON invalide, mauvaise app, mauvaises versions, checksum corrompu', () => {
  const good = exportSave(sampleState(), { now: T });
  assert.throws(() => importSave(''), (e) => e.code === 'VIDE');
  assert.throws(() => importSave('   '), (e) => e.code === 'VIDE');
  assert.throws(() => importSave('{pas du json'), (e) => e.code === 'JSON_INVALIDE');
  assert.throws(() => importSave('[1,2]'), (e) => e.code === 'FORMAT_INVALIDE');

  const badApp = JSON.parse(good);
  badApp.app = 'autre';
  assert.throws(() => importSave(JSON.stringify(badApp)), (e) => e.code === 'MAUVAISE_APP');

  for (const v of [0, -1, 1.5, 'x', null]) {
    const p = JSON.parse(good);
    p.version = v;
    assert.throws(() => importSave(JSON.stringify(p)), (e) => e.code === 'VERSION_INVALIDE');
  }
  const future = JSON.parse(good);
  future.version = SAVE_VERSION + 1;
  assert.throws(() => importSave(JSON.stringify(future)), (e) => e.code === 'VERSION_TROP_RECENTE');

  const noSum = JSON.parse(good);
  delete noSum.checksum;
  assert.throws(() => importSave(JSON.stringify(noSum)), (e) => e.code === 'CHECKSUM_INVALIDE');

  const tampered = JSON.parse(good);
  tampered.state.fs.children[0].name = 'Piraté';
  assert.throws(() => importSave(JSON.stringify(tampered)), (e) => e.code === 'CHECKSUM_CORROMPU');

  const noState = JSON.parse(good);
  delete noState.state;
  assert.throws(() => importSave(JSON.stringify(noState)), (e) => e.code === 'ETAT_ABSENT');

  const badFs = JSON.parse(good);
  badFs.state.fs = { type: 'file', name: '', content: 'x' };
  badFs.checksum = checksum(canonicalize(badFs.state));
  assert.throws(() => importSave(JSON.stringify(badFs)), (e) => e.code === 'FS_INVALIDE');
});

test('importSave recalcule correctement le checksum d\'un état valide mais re-signé', () => {
  const state = sampleState();
  const parsed = JSON.parse(exportSave(state, { now: T }));
  parsed.state.settings.userName = 'Bob';
  parsed.checksum = checksum(canonicalize(parsed.state));
  const restored = importSave(JSON.stringify(parsed));
  assert.equal(restored.settings.userName, 'Bob');
});

test('importSave assainit les réglages invalides vers les défauts', () => {
  const state = sampleState();
  const parsed = JSON.parse(exportSave(state, { now: T }));
  parsed.state.settings = { userName: 'x'.repeat(200), theme: 'fluo', wallpaper: 'mars', accent: 'rouge', autosave: 'oui', clock24h: 1, extra: true };
  parsed.checksum = checksum(canonicalize(parsed.state));
  const restored = importSave(JSON.stringify(parsed));
  assert.deepEqual(restored.settings, DEFAULT_SETTINGS);
});

test('isSaveFileName reconnaît les fichiers de sauvegarde (glisser-déposer)', () => {
  assert.equal(isSaveFileName('alizeos-sauvegarde-20260630-120000.alizeos.json'), true);
  assert.equal(isSaveFileName('ma-sauvegarde.alizeos'), true);
  assert.equal(isSaveFileName('ALIZEOS.JSON'), true);
  assert.equal(isSaveFileName('photo.png'), false);
  assert.equal(isSaveFileName('notes.json'), false, 'un .json quelconque n\'est pas une sauvegarde (vérifiée au contenu)');
  assert.equal(isSaveFileName(''), false);
  assert.equal(isSaveFileName(null), false);
});

test('buildSaveFileName a le bon format et l\'extension .alizeos.json', () => {
  const name = buildSaveFileName(new Date(2026, 2, 7, 9, 5, 3));
  assert.match(name, /^alizeos-sauvegarde-20260307-090503/);
  assert.ok(name.endsWith(SAVE_EXTENSION));
  assert.ok(buildSaveFileName().endsWith(SAVE_EXTENSION));
});

test('une sauvegarde exportée depuis une session A restaure la session B identique', () => {
  const a = sampleState();
  const json = exportSave(a, { now: T });
  writeFile(a.fs, '/Documents/Test/note.txt', 'changé après export', { now: T });
  const b = importSave(json);
  assert.equal(readFile(b.fs, '/Documents/Test/note.txt'), 'contenu de test\nligne 2');
});
