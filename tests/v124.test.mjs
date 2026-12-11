// v1.24.0 — couche de compatibilité Aliz-Compat : détection de vrais formats, runners, catalogue.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCompat, classifyZipEntries, planFor, RUNNERS, CATALOG, catalogEntry, sanitizeCatalog,
  bytesToLatin1, latin1ToBytes, jsdosConf, jsdosMeta, buildDosBundle, makeDemoSwf,
  CANDIDATE_EXTS, ROM_CONSOLES,
} from '../src/core/compat.js';
import { buildZipStored, parseZip } from '../src/core/apk.js';

const u8 = (...a) => new Uint8Array(a);
const str = (s) => latin1ToBytes(s);

test('détection SWF (FWS/CWS/ZWS)', () => {
  const fws = detectCompat('jeu.swf', str('FWS\x06' + 'x'.repeat(40)));
  assert.equal(fws.format, 'swf');
  assert.match(fws.detail, /version SWF 6/);
  const cws = detectCompat('a.swf', str('CWS\x09rest'));
  assert.equal(cws.format, 'swf');
  assert.match(cws.detail, /compressé/);
  assert.equal(detectCompat('x.dat', u8(1, 2, 3)).format, 'unknown');
});

test('détection PE Windows vs binaire MS-DOS (MZ)', () => {
  // vrai PE : MZ + e_lfanew -> "PE\0\0"
  const pe = u8(0x4d, 0x5a, ...new Array(0x3c - 2).fill(0), 0x80, 0, 0, 0, ...new Array(0x80 - 0x40).fill(0), 0x50, 0x45, 0, 0);
  assert.equal(detectCompat('7z.exe', pe).format, 'pe');
  // MZ simple (DOS, ex. DOOM.EXE) : pas de signature PE à e_lfanew
  const dos = u8(0x4d, 0x5a, ...new Array(58).fill(0), 0, 0, 0, 0);
  assert.equal(detectCompat('DOOM.EXE', dos).format, 'dos');
  assert.equal(detectCompat('A.COM', u8(0xeb, 0x10, 0x90)).format, 'dos');
  assert.equal(detectCompat('go.bat', str('@echo off')).format, 'dos');
});

test('détection WAD, ISO, OLE/MSI, ELF, Mach-O, DEX, DMG, ROM', () => {
  assert.equal(detectCompat('doom1.wad', str('IWAD' + 'x'.repeat(100))).format, 'wad');
  assert.equal(detectCompat('map.wad', str('PWADxxxx')).format, 'wad');
  const iso = new Uint8Array(0x8006); iso.set(str('CD001'), 0x8001);
  assert.equal(detectCompat('win.iso', iso).format, 'iso');
  assert.equal(detectCompat('x.msi', u8(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)).format, 'msi');
  assert.equal(detectCompat('prog', u8(0x7f, 0x45, 0x4c, 0x46, 2, 1)).format, 'elf');
  assert.equal(detectCompat('app', u8(0xce, 0xfa, 0xed, 0xfe)).format, 'macho');
  assert.equal(detectCompat('classes.dex', str('dex\n035\0')).format, 'dex');
  const dmg = new Uint8Array(600); dmg.set(str('koly'), 600 - 512);
  assert.equal(detectCompat('app.dmg', dmg).format, 'dmg');
  assert.equal(detectCompat('zelda.nes', u8(0x4e, 0x45, 0x53, 0x1a)).format, 'rom');
  assert.match(detectCompat('zelda.nes', u8(0x4e, 0x45, 0x53, 0x1a)).label, /NES/);
  assert.equal(detectCompat('poke.gbc', u8(1, 2, 3)).format, 'rom');
});

test('classifyZipEntries : apk / jar / jsdos / zip', () => {
  assert.equal(classifyZipEntries(['AndroidManifest.xml', 'classes.dex']), 'apk');
  assert.equal(classifyZipEntries(['META-INF/MANIFEST.MF', 'Main.class']), 'jar');
  assert.equal(classifyZipEntries(['game.jsdos', 'DOOM.EXE']), 'jsdos');
  assert.equal(classifyZipEntries(['readme.txt']), 'zip');
  assert.equal(classifyZipEntries([]), 'zip');
});

test('planFor : runners (swf→ruffle, dos/jsdos→jsdos, apk→apk, pe/rom/jar→report)', () => {
  assert.equal(planFor('jeu.swf', str('FWS\x06xxxx')).runner, 'ruffle');
  assert.equal(planFor('jeu.swf', str('FWS\x06xxxx')).canRun, true);
  assert.equal(planFor('DOOM.EXE', u8(0x4d, 0x5a, ...new Array(60).fill(0))).runner, 'jsdos');
  assert.equal(planFor('a.jsdos', u8(0x50, 0x4b, 3, 4)).runner, 'jsdos');
  assert.equal(planFor('app.apk', u8(0x50, 0x4b, 3, 4)).runner, 'apk');
  assert.equal(planFor('app.apk', u8(0x50, 0x4b, 3, 4)).canRun, true);
  // zip contenant AndroidManifest.xml → reclassé apk
  const p = planFor('x.zip', u8(0x50, 0x4b, 3, 4), { zipEntries: ['AndroidManifest.xml'] });
  assert.equal(p.format, 'apk');
  const pe = u8(0x4d, 0x5a, ...new Array(0x3c - 2).fill(0), 0x80, 0, 0, 0, ...new Array(0x40).fill(0), 0x50, 0x45, 0, 0);
  const pr = planFor('7z.exe', pe);
  assert.equal(pr.runner, 'report');
  assert.equal(pr.canRun, false);
  assert.match(pr.explanation, /navigateur/);
  assert.equal(planFor('zelda.nes', u8(1, 2)).runner, 'report');
  assert.equal(planFor('mc.jar', u8(0x50, 0x4b, 3, 4)).runner, 'report');
  assert.match(planFor('mc.jar', u8(0x50, 0x4b, 3, 4)).explanation, /JVM/);
});

test('latin1 round-trip binaire (stockage VFS en chaîne)', () => {
  const b = new Uint8Array(70000);
  for (let i = 0; i < b.length; i++) b[i] = i % 256;
  const back = latin1ToBytes(bytesToLatin1(b));
  assert.deepEqual(back, b);
  // JSON round-trip (sauvegarde .alizeos.json)
  assert.deepEqual(latin1ToBytes(JSON.parse(JSON.stringify(bytesToLatin1(b)))), b);
});

test('buildDosBundle : fichiers + métadonnées .jsdos v7 (+ legacy v6)', () => {
  const entries = buildDosBundle([{ name: 'DOOM.EXE', data: u8(0x4d, 0x5a) }, { name: 'DOOM1.WAD', data: str('IWADxxxx') }], 'doom.exe');
  assert.equal(entries.length, 6);
  const zip = buildZipStored(entries);
  const parsed = parseZip(zip);
  const names = parsed.map((e) => e.name);
  assert.ok(names.includes('DOOM.EXE') && names.includes('DOOM1.WAD'));
  assert.ok(names.includes('.jsdos/jsdos.json') && names.includes('.jsdos/dosbox.conf'), 'format v7');
  assert.ok(names.includes('game.jsdos') && names.includes('jsdos.conf'), 'legacy v6');
  assert.match(jsdosMeta('doom.exe'), /"main": "DOOM\.EXE"/);
  const conf = jsdosConf('doom.exe');
  assert.match(conf, /\[autoexec\]/);
  assert.match(conf, /DOOM\.EXE/);
  assert.match(conf, /mount c \./);
});

test('makeDemoSwf : SWF minimal valide détecté comme swf', () => {
  const swf = makeDemoSwf();
  assert.equal(swf[0], 0x46); assert.equal(swf[1], 0x57); assert.equal(swf[2], 0x53); // FWS
  const len = swf[4] | (swf[5] << 8) | (swf[6] << 16) | (swf[7] << 24);
  assert.equal(len, swf.length);
  assert.equal(detectCompat('demo.swf', swf).format, 'swf');
});

test('CATALOG : vrais jeux/apps existants, ids uniques, urls https, runners valides', () => {
  const clean = sanitizeCatalog(CATALOG);
  assert.equal(clean.length, CATALOG.length, 'toutes les entrées du catalogue sont valides');
  assert.ok(clean.length >= 15, 'au moins 15 vrais jeux/apps référencés');
  const ids = new Set(CATALOG.map((c) => c.id));
  assert.equal(ids.size, CATALOG.length, 'ids uniques');
  for (const c of CATALOG) {
    assert.ok(RUNNERS[c.runner], `runner valide pour ${c.id}`);
    assert.ok(c.type === 'jeu' || c.type === 'app');
    if (c.get === 'url') for (const u of c.urls) assert.match(u, /^https:\/\//, `url https pour ${c.id}`);
    assert.ok(c.note && c.note.length > 10, `note explicative pour ${c.id}`);
  }
  // les têtes d'affiche : DOOM jouable en un clic + Flash émulé
  const doom = catalogEntry('doom-shareware');
  assert.ok(doom && doom.runner === 'jsdos' && doom.urls[0].includes('doom'));
  const flash = catalogEntry('flash-user');
  assert.ok(flash && flash.runner === 'ruffle' && flash.get === 'file');
  // jeux/app réels nommés
  const titres = CATALOG.map((c) => c.title).join(' ');
  for (const t of ['DOOM', 'Wolfenstein', 'Mario', 'Pokémon', '7-Zip', 'Notepad', 'Minecraft', '.apk', '.dmg']) {
    assert.ok(titres.includes(t), `catalogue mentionne ${t}`);
  }
});

test('CANDIDATE_EXTS couvre les formats réels', () => {
  for (const e of ['.swf', '.exe', '.apk', '.jar', '.iso', '.dmg', '.wad', '.nes', '.gba']) {
    assert.ok(CANDIDATE_EXTS.includes(e), e);
    assert.ok(ROM_CONSOLES['.nes']);
  }
});

test('BUNDLED : bibliothèque intégrée valide (fichiers jeux/, runners, licences)', async () => {
  const { existsSync } = await import('node:fs');
  const { BUNDLED, RUNNERS } = await import('../src/core/compat.js');
  const path = await import('node:path');
  const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
  assert.ok(BUNDLED.length >= 2);
  const doom = BUNDLED.find((b) => b.id === 'bundled-doom');
  assert.ok(doom && doom.runner === 'jsdos' && doom.files[0].endsWith('.jsdos'));
  for (const b of BUNDLED) {
    assert.ok(RUNNERS[b.runner], `runner valide ${b.id}`);
    assert.ok(b.files.every((f) => f.startsWith('jeux/')), 'chemins jeux/');
    assert.ok(existsSync(path.join(ROOT, b.files[0])), `fichier embarqué: ${b.files[0]}`);
    assert.ok(/CC0|MIT|GPL|Shareware|Freeware|redistrib/i.test(b.license || ''), `licence ${b.id}`);
  }
});
