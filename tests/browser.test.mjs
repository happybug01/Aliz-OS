import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeUrl, SEARCH_ENGINE, HOME_URL, isFramingBlocked, BLOCKED_HOSTS,
  createHistory, historyPush, historyBack, historyForward, historyCurrent,
  addBookmark, removeBookmark, hasBookmark, sanitizeBookmarks, BrowserError
} from '../src/core/browser.js';

test('normalizeUrl : URL complète, domaine nu, IP/localhost, recherche, protocoles refusés', () => {
  assert.deepEqual(normalizeUrl('https://example.com/a?b=1'), { type: 'url', url: 'https://example.com/a?b=1' });
  assert.deepEqual(normalizeUrl('example.com'), { type: 'url', url: 'https://example.com/' });
  assert.deepEqual(normalizeUrl('localhost:8080/x'), { type: 'url', url: 'http://localhost:8080/x' });
  const s = normalizeUrl('bonjour le monde');
  assert.equal(s.type, 'search');
  assert.ok(s.url.includes(encodeURIComponent('bonjour le monde')));
  assert.equal(normalizeUrl('alizeos://start').type, 'internal');
  assert.throws(() => normalizeUrl('ftp://x'), BrowserError);
  assert.throws(() => normalizeUrl('   '), BrowserError);
});

test('le moteur de recherche par défaut doit être affichable en cadre (X-Frame-Options)', () => {
  assert.ok(SEARCH_ENGINE.startsWith('https://www.bing.com/search?q='), 'Bing n\'envoie ni X-Frame-Options ni frame-ancestors (vérifié)');
  assert.equal(isFramingBlocked(SEARCH_ENGINE + 'test'), false, 'le moteur de recherche ne doit pas être bloqué');
});

test('isFramingBlocked : hôtes connus bloquants détectés, sous-domaines OK, faux positifs évités', () => {
  assert.equal(isFramingBlocked('https://www.google.com/search?q=x'), true);
  assert.equal(isFramingBlocked('https://google.com'), true);
  assert.equal(isFramingBlocked('https://youtube.com/watch?v=1'), true);
  assert.equal(isFramingBlocked('https://developer.mozilla.org/fr/docs'), true);
  assert.equal(isFramingBlocked('https://github.com/happybug01/Aliz-OS'), true);
  assert.equal(isFramingBlocked('https://duckduckgo.com/html/?q=x'), true);
  assert.equal(isFramingBlocked('https://fr.wikipedia.org'), false);
  assert.equal(isFramingBlocked('https://example.com'), false);
  assert.equal(isFramingBlocked('https://www.bing.com/search?q=x'), false);
  assert.equal(isFramingBlocked('https://notgoogle.com'), false);
  assert.equal(isFramingBlocked('https://google.com.evil.example'), false);
  assert.equal(isFramingBlocked('pas une url'), false);
  assert.ok(BLOCKED_HOSTS.length >= 15);
});

test('historique de navigation : push/back/forward, troncature, plafond 100', () => {
  const h = createHistory();
  assert.equal(historyCurrent(h), null);
  historyPush(h, 'https://a'); historyPush(h, 'https://b'); historyPush(h, 'https://c');
  assert.equal(historyCurrent(h), 'https://c');
  assert.equal(historyBack(h), 'https://b');
  assert.equal(historyBack(h), 'https://a');
  assert.equal(historyBack(h), null);
  assert.equal(historyForward(h), 'https://b');
  historyPush(h, 'https://d');
  assert.equal(historyForward(h), null);
  assert.deepEqual(h.stack, ['https://a', 'https://b', 'https://d']);
  for (let i = 0; i < 150; i++) historyPush(h, `https://x${i}`);
  assert.ok(h.stack.length <= 100);
});

test('favoris : ajout sans doublon, suppression, sanitize', () => {
  const bm = { list: [] };
  assert.equal(addBookmark(bm, 'A', 'https://a'), true);
  assert.equal(addBookmark(bm, 'A bis', 'https://a'), false);
  assert.equal(hasBookmark(bm, 'https://a'), true);
  addBookmark(bm, '', 'https://b');
  assert.equal(bm.list[0].name, 'https://b');
  assert.equal(removeBookmark(bm, 'https://a'), true);
  assert.equal(removeBookmark(bm, 'https://a'), false);
  const clean = sanitizeBookmarks([{ name: 'x', url: 'https://x' }, { url: 'javascript:alert(1)' }, null, { url: 'https://x' }]);
  assert.deepEqual(clean, [{ name: 'x', url: 'https://x' }]);
});

test('HOME_URL interne', () => {
  assert.equal(HOME_URL, 'alizeos://start');
});
