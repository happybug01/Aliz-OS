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
