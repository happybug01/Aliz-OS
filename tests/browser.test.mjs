import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeUrl, SEARCH_ENGINE, HOME_URL, isFramingBlocked, BLOCKED_HOSTS, BLOCKED_HOST_PATTERNS,
  createHistory, historyPush, historyBack, historyForward, historyCurrent,
  addBookmark, removeBookmark, hasBookmark, sanitizeBookmarks, BrowserError,
  createTabs, openTab, getActiveTab, activateTab, closeTab, tabHost, tabTitle, faviconUrl, securityLevel, readerUrl, READER_PREFIX, youtubeEmbedUrl, youtubeHubQuery, youtubeVideoCards, bingVideosUrl, searchWeb, searchYoutube, SEARCH_APIS, PIPED_APIS, parseSerpMarkdown, decodeBingRedirect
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
  assert.equal(isFramingBlocked('https://google.fr/search?q=x'), true, 'pattern google.* (TLD)');
  assert.equal(isFramingBlocked('https://mail.google.com'), true, 'sous-domaine google');
  assert.equal(isFramingBlocked('https://www.amazon.co.uk'), true, 'pattern amazon.*');
  assert.equal(isFramingBlocked('https://amazon.evil.example'), false);
  assert.equal(isFramingBlocked('https://youtube.com'), true);
  assert.equal(isFramingBlocked('https://youtu.be/abc'), true);
  assert.equal(isFramingBlocked('alizeos://start'), false, 'URL interne jamais bloquée');
  assert.ok(BLOCKED_HOSTS.length >= 25);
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

test('readerUrl : préfixe lecteur framable (r.jina.ai renvoie text/plain sans X-Frame-Options)', () => {
  assert.equal(readerUrl('https://example.com/a'), 'https://r.jina.ai/https://example.com/a');
  assert.ok(READER_PREFIX.startsWith('https://r.jina.ai/'));
});

test('youtubeEmbedUrl : watch/shorts/youtu.be → embed framable (youtube-nocookie, sans X-Frame-Options — vérifié)', () => {
  const E = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
  assert.equal(youtubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), E);
  assert.equal(youtubeEmbedUrl('https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s'), E);
  assert.equal(youtubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ'), E);
  assert.equal(youtubeEmbedUrl('https://www.youtube.com/shorts/aqz-KE-bpKQ'), 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ');
  assert.equal(youtubeEmbedUrl('https://www.youtube.com/embed/dQw4w9WgXcQ'), E);
  assert.equal(youtubeEmbedUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ'), E);
  assert.equal(youtubeEmbedUrl('https://www.youtube.com/'), null, 'page d\'accueil : pas d\'embed → lecteur/onglet');
  assert.equal(youtubeEmbedUrl('https://www.youtube.com/feed/subscriptions'), null);
  assert.equal(youtubeEmbedUrl('https://example.com/watch?v=abcdefgh'), null);
  assert.equal(youtubeEmbedUrl('alizeos://start'), null);
  assert.equal(youtubeEmbedUrl('https://youtu.be/'), null);
  assert.equal(youtubeEmbedUrl('https://www.youtube.com/watch?v=x'), null, 'id trop court rejeté');
});

test('youtubeHubQuery : accueil et résultats → hub dans l\'OS, le reste → null', () => {
  assert.deepEqual(youtubeHubQuery('https://www.youtube.com/'), { home: true });
  assert.deepEqual(youtubeHubQuery('https://youtube.com'), { home: true });
  assert.deepEqual(youtubeHubQuery('https://m.youtube.com/'), { home: true });
  assert.deepEqual(youtubeHubQuery('https://www.youtube.com/results?search_query=alizeos'), { q: 'alizeos' });
  assert.equal(youtubeHubQuery('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), null, 'les vidéos passent par l\'embed, pas le hub');
  assert.equal(youtubeHubQuery('https://example.com/'), null);
  assert.equal(youtubeHubQuery('alizeos://start'), null);
});

test('searchWeb : DDG + Wikipédia (CORS), dédoublonnage, plafond, repli à vide', async () => {
  const mock = (map) => async (url) => {
    for (const [k, v] of Object.entries(map)) {
      if (String(url).includes(k)) return { ok: true, json: async () => v };
    }
    return { ok: false, json: async () => ({}) };
  };
  const ddg = { AbstractText: 'résumé', AbstractURL: 'https://exemple.com/a', Heading: 'Exemple', RelatedTopics: [{ FirstURL: 'https://exemple.com/a', Text: 'doublon' }, { Text: 'sans url' }, { FirstURL: 'https://youtu.be/xyz', Text: 'vidéo' }] };
  const wiki = { query: { search: [{ title: 'Navigateur web', snippet: '<b>Un</b> navigateur' }, { title: 'Exemple', snippet: '' }] } };
  const r1 = await searchWeb('test', mock({ 'api.duckduckgo.com': ddg, 'fr.wikipedia.org': wiki }));
  assert.ok(r1.some((r) => r.url === 'https://exemple.com/a' && r.title === 'Exemple'), 'résumé DDG en tête');
  assert.equal(r1.filter((r) => r.url === 'https://exemple.com/a').length, 1, 'pas de doublon');
  assert.ok(r1.some((r) => r.url === 'https://fr.wikipedia.org/wiki/Navigateur_web'), 'résultat Wikipédia');
  assert.ok(r1.every((r) => /^https?:\/\//.test(r.url) && r.title), 'que des liens http(s) avec titre');
  assert.ok(r1.find((r) => r.url === 'https://fr.wikipedia.org/wiki/Navigateur_web').snippet === 'Un navigateur', 'snippet nettoyé du HTML');
  const r2 = await searchWeb('x', mock({ 'api.duckduckgo.com': ddg })); // wiki 404 -> ignorée
  assert.ok(r2.length >= 2);
  const r3 = await searchWeb('x', async () => { throw new Error('offline'); });
  assert.deepEqual(r3, [], 'tout en panne -> liste vide (repli Bing dans le cadre)');
  const t0 = Date.now();
  const r4 = await searchWeb('x', () => new Promise(() => {}), 60); // API qui ne répond JAMAIS
  assert.deepEqual(r4, [], 'API bloquée -> timeout -> liste vide (le spinner ne reste jamais figé)');
  assert.ok(Date.now() - t0 < 2000, 'le timeout coupe vite');
  assert.ok(SEARCH_APIS.length >= 6, 'SERP r\u00e9elles (Bing/DDG/SearXNG/Startpage/Ecosia/Mojeek via r.jina.ai) en priorit\u00e9 + replis');
});

test('decodeBingRedirect : redirect ck/a u=a1 base64url -> vraie URL, sinon null', () => {
  const b64url = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const enc = (u) => `https://www.bing.com/ck/a?!&&p=abc&u=a1${b64url(u)}&ntb=1`;
  assert.equal(decodeBingRedirect(enc('https://mistral.ai/')), 'https://mistral.ai/');
  assert.equal(decodeBingRedirect(enc('https://fr.wikipedia.org/wiki/Aliz-OS')), 'https://fr.wikipedia.org/wiki/Aliz-OS', 'UTF-8 décodé');
  assert.equal(decodeBingRedirect('https://www.bing.com/search?q=x'), null, 'pas un redirect ck/a');
  assert.equal(decodeBingRedirect('https://example.com/'), null, 'pas bing');
  assert.equal(decodeBingRedirect('https://www.bing.com/ck/a?!&&p=abc&ntb=1'), null, 'sans u=a1');
});

test('parseSerpMarkdown : extrait les vrais résultats d\'un SERP Bing (liens ck/a, fil d\'Ariane, Read more, nav)', () => {
  const b64url = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const ck = (u) => `https://www.bing.com/ck/a?!&&p=abc&u=a1${b64url(u)}&ntb=1`;
  const md = [
    'Title: mistral ai - Bing',
    '',
    '[Skip to content](https://www.bing.com/search?q=mistral+ai#)',
    '![Image 1: Close](https://r.bing.com/rp/x.svg)',
    '*   [All](https://www.bing.com/?scope=web&FORM=HDRSC1)',
    '*   [Images](https://www.bing.com/ck/a?!&&p=abc&u=a1' + b64url('/images/search?q=x') + '&ntb=1)',
    '[Résultats classés par pertinence · En savoir plus](https://help.bing.microsoft.com/#apex/18/fr/10020/-1)',
    '1.   [![Image 12](https://th.bing.com/th/id/x) mistral.ai https://mistral.ai]( ' + ck('https://mistral.ai/') + ')',
    '## [**Mistral** | #1 in Sovereign AI]( ' + ck('https://mistral.ai/') + ')',
    '',
    'Mistral AI builds frontier open-weight models you own. …[Lire la suite]( ' + ck('https://mistral.ai/') + ')',
    '2.   [![Image 13](https://th.bing.com/th/id/y) en.wikipedia.org https://en.wikipedia.org › wiki › Mistral_AI]( ' + ck('https://en.wikipedia.org/wiki/Mistral_AI') + ')',
    '## [**Mistral** AI - **Wikipedia**]( ' + ck('https://en.wikipedia.org/wiki/Mistral_AI') + ')',
    '',
    'Mistral AI SAS is a French artificial intelligence company. …[Read more]( ' + ck('https://en.wikipedia.org/wiki/Mistral_AI') + ')',
    '3.   #### Pagination'
  ].join('\n');
  const r = parseSerpMarkdown(md, 16);
  assert.equal(r.length, 2, 'nav/fil d\'Ariane/Read more filtrés, dédoublonnés par URL');
  assert.equal(r[0].url, 'https://mistral.ai/');
  assert.equal(r[0].title, 'Mistral | #1 in Sovereign AI', 'titre nettoyé du gras markdown, pas le fil d\'Ariane');
  assert.match(r[0].snippet, /frontier open-weight models/, 'snippet réel extrait');
  assert.equal(r[1].url, 'https://en.wikipedia.org/wiki/Mistral_AI');
  assert.match(r[1].snippet, /French artificial intelligence/);
  assert.ok(r.every((x) => /^https?:\/\//.test(x.url) && x.title && !/bing\.com/.test(x.url)), 'que des liens externes');
  assert.deepEqual(parseSerpMarkdown(''), []);
  assert.deepEqual(parseSerpMarkdown('pas de lien ici'), []);
  const many = parseSerpMarkdown(Array.from({ length: 30 }, (_, i) => `## [Result number ${i}](https://site${i}.example/page)`).join('\n'), 16);
  assert.equal(many.length, 16, 'plafond respecté');
});

test('parseSerpMarkdown : SERP DuckDuckGo (liens l/?uddg=)', () => {
  const md = [
    '[DuckDuckGo](https://duckduckgo.com/)',
    '[Example result](//duckduckgo.com/l/?uddg=' + encodeURIComponent('https://example.com/page') + '&rut=abc)',
    'A great snippet about the example page.',
    '[Second](https://duckduckgo.com/l/?uddg=' + encodeURIComponent('https://deuxieme.fr/') + ')'
  ].join('\n');
  const r = parseSerpMarkdown(md);
  assert.equal(r.length, 2);
  assert.equal(r[0].url, 'https://example.com/page');
  assert.equal(r[0].title, 'Example result');
  assert.match(r[0].snippet, /great snippet/);
  assert.equal(r[1].url, 'https://deuxieme.fr/');
});

test('searchYoutube : API Piped (CORS *) en chaîne, parsing des streams, repli vide', async () => {
  const pipedOk = { items: [
    { type: 'stream', url: '/watch?v=abc123', title: 'Tuto Python 1' },
    { type: 'channel', url: '/channel/UCxyz', title: 'chaîne (ignorée)' },
    { type: 'stream', url: '/watch?v=def456', title: 'Tuto Python 2' },
    { type: 'stream', url: '/watch?v=abc123', title: 'doublon (ignoré)' },
    { type: 'stream', url: '/watch?list=PL1&v=ghi789', title: 'Tuto Python 3' },
    { type: 'stream', url: '/watch?v=jkl012', title: 'Tuto Python 4' },
    { type: 'stream', url: '/watch?v=mno345', title: 'Tuto Python 5' }
  ] };
  const mock = async (url) => {
    if (String(url).includes('piped.private.coffee')) return { ok: false, json: async () => ({}) }; // 1ère instance en panne
    if (String(url).includes('/search?')) return { ok: true, json: async () => pipedOk };
    return { ok: false, json: async () => ({}) };
  };
  const r = await searchYoutube('tuto python', mock, 2000);
  assert.equal(r.length, 5, 'streams uniquement, dédoublés');
  assert.deepEqual(r.map((x) => x.url), ['https://www.youtube.com/watch?v=abc123', 'https://www.youtube.com/watch?v=def456', 'https://www.youtube.com/watch?v=ghi789', 'https://www.youtube.com/watch?v=jkl012', 'https://www.youtube.com/watch?v=mno345']);
  assert.equal(r[0].title, 'Tuto Python 1');
  const cards = youtubeVideoCards(r);
  assert.equal(cards.length, 5);
  assert.ok(cards[0].thumb.includes('i.ytimg.com/vi/abc123'));
  const r2 = await searchYoutube('x', async () => { throw new Error('offline'); }, 500);
  assert.deepEqual(r2, [], 'toutes les instances HS -> liste vide');
  const few = await searchYoutube('x', async (url) => String(url).includes('/search?') ? { ok: true, json: async () => ({ items: [{ type: 'stream', url: '/watch?v=1', title: 'un seul' }] }) } : { ok: false }, 500);
  assert.deepEqual(few, [], 'moins de 4 résultats -> on essaie l\'instance suivante puis vide');
  assert.ok(PIPED_APIS.length >= 3);
});

test('searchWeb : source SERP r.jina.ai en priorité (mock), repli API ensuite', async () => {
  const b64url = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const ck = (u) => `https://www.bing.com/ck/a?u=a1${b64url(u)}`;
  const serpMd = '## [Vrai résultat Bing]( ' + ck('https://vrai.example/page') + ')\n\nLe contenu réel de la page…';
  const mock = async (url) => {
    if (String(url).includes('r.jina.ai')) return { ok: true, text: async () => serpMd };
    if (String(url).includes('api.duckduckgo.com')) return { ok: true, json: async () => ({ AbstractText: 'résumé', AbstractURL: 'https://exemple.com/a', Heading: 'Exemple', RelatedTopics: [] }) };
    return { ok: false, json: async () => ({}), text: async () => '' };
  };
  const r = await searchWeb('test', mock, 3000);
  assert.equal(r[0].url, 'https://vrai.example/page', 'résultat SERP réel en tête');
  assert.equal(r[0].title, 'Vrai résultat Bing');
});

test('tabTitle : onglet de recherche interne', () => {
  assert.equal(tabTitle('alizeos://recherche?q=alizeos'), '🔍 alizeos');
  assert.equal(tabTitle(HOME_URL), 'Accueil');
});

test('youtubeVideoCards : extrait les vidéos YouTube des résultats (id + miniature + lien watch)', () => {
  const cards = youtubeVideoCards([
    { title: 'Vidéo 1', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    { title: 'Vidéo 1 bis', url: 'https://youtu.be/dQw4w9WgXcQ' },
    { title: 'Article', url: 'https://fr.wikipedia.org/wiki/X' },
    { title: 'Vidéo 2', url: 'https://www.youtube.com/shorts/aqz-KE-bpKQ' }
  ]);
  assert.equal(cards.length, 2, 'dédoublonnage + filtrage non-YouTube');
  assert.deepEqual(cards[0], { title: 'Vidéo 1', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', id: 'dQw4w9WgXcQ', thumb: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg' });
  assert.equal(cards[1].id, 'aqz-KE-bpKQ');
  assert.equal(bingVideosUrl('salut le monde'), 'https://www.bing.com/videos/search?q=salut%20le%20monde');
  assert.deepEqual(youtubeVideoCards([]), []);
  assert.deepEqual(youtubeVideoCards(null), []);
});

test('HOME_URL interne', () => {
  assert.equal(HOME_URL, 'alizeos://start');
});

test('onglets : ouverture, activation, fermeture avec réattribution de l\'actif', () => {
  const tabs = createTabs();
  const t1 = openTab(tabs, HOME_URL);
  const t2 = openTab(tabs, 'https://example.com');
  assert.equal(tabs.list.length, 2);
  assert.equal(tabs.activeId, t2.id, 'le nouvel onglet devient actif');
  assert.equal(getActiveTab(tabs).url, 'https://example.com');
  assert.deepEqual(t2.history.stack, ['https://example.com']);
  activateTab(tabs, t1.id);
  assert.equal(getActiveTab(tabs).id, t1.id);
  const after = closeTab(tabs, t1.id);
  assert.equal(after.id, t2.id, 'fermeture de l\'onglet actif → le voisin devient actif');
  assert.equal(tabs.list.length, 1);
  const last = closeTab(tabs, t2.id);
  assert.equal(last, null);
  assert.equal(tabs.list.length, 0);
  closeTab(tabs, 999);
  assert.equal(tabs.list.length, 0, 'fermer un id inconnu ne change rien');
});

test('onglets : titres, favicons, niveau de sécurité', () => {
  assert.equal(tabHost('https://fr.wikipedia.org/wiki/X'), 'fr.wikipedia.org');
  assert.equal(tabHost('alizeos://start'), '');
  assert.equal(tabTitle(HOME_URL), 'Accueil');
  assert.equal(tabTitle('https://example.com/a'), 'example.com');
  assert.equal(faviconUrl('https://example.com'), 'https://icons.duckduckgo.com/ip3/example.com.ico');
  assert.equal(faviconUrl(HOME_URL), '');
  assert.equal(securityLevel('https://example.com'), 'https');
  assert.equal(securityLevel('http://localhost:8080'), 'http');
  assert.equal(securityLevel(HOME_URL), 'internal');
});
