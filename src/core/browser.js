export class BrowserError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'BrowserError';
    this.code = code;
  }
}

export const SEARCH_ENGINE = 'https://www.bing.com/search?q=';
export const HOME_URL = 'alizeos://start';

export const READER_PREFIX = 'https://r.jina.ai/';

export function readerUrl(url) {
  return READER_PREFIX + String(url);
}

export const BLOCKED_HOSTS = [
  'google.com', 'amazon.com', 'youtube.com', 'youtu.be', 'facebook.com', 'instagram.com', 'x.com', 'twitter.com',
  'tiktok.com', 'linkedin.com', 'reddit.com', 'pinterest.com', 'twitch.tv', 'discord.com',
  'whatsapp.com', 'telegram.org', 'open.spotify.com', 'spotify.com', 'netflix.com',
  'apple.com', 'microsoft.com', 'outlook.live.com', 'live.com', 'login.live.com', 'yahoo.com',
  'yandex.com', 'baidu.com', 'vk.com', 'ok.ru', 'mail.ru', 'aliexpress.com',
  'store.steampowered.com', 'steamcommunity.com', 'epicgames.com', 'roblox.com', 'soundcloud.com',
  'dailymotion.com', 'developer.mozilla.org', 'github.com', 'gitlab.com', 'radiofrance.fr',
  'openstreetmap.org', 'duckduckgo.com', 'startpage.com', 'ecosia.org', 'qwant.com',
  'mojeek.com', 'search.brave.com', 'search.yahoo.com'
];

export const BLOCKED_HOST_PATTERNS = [
  /^google\.[a-z]{2,}(\.[a-z]{2})?$/,
  /^amazon\.[a-z]{2,}(\.[a-z]{2})?$/
];

export function isFramingBlocked(url) {
  let host;
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return false;
    host = u.hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host.startsWith('www.')) host = host.slice(4);
  if (BLOCKED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return true;
  return BLOCKED_HOST_PATTERNS.some((re) => re.test(host));
}

const URL_RE = /^[a-z][a-z0-9+.-]*:\/\//i;

export function normalizeUrl(input) {
  const raw = String(input || '').trim();
  if (raw === '') throw new BrowserError('VIDE', 'Adresse vide');
  if (raw.startsWith('alizeos://')) return { type: 'internal', url: raw };
  if (URL_RE.test(raw)) {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) throw new BrowserError('PROTOCOLE', `Protocole non supporté : ${u.protocol}`);
    return { type: 'url', url: u.toString() };
  }
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(raw) || /^localhost(:\d+)?(\/.*)?$/.test(raw)) {
    return { type: 'url', url: new URL(`http://${raw}`).toString() };
  }
  if (/^[^\s]+\.[^\s]{2,}(\/.*)?$/.test(raw)) {
    return { type: 'url', url: new URL(`https://${raw}`).toString() };
  }
  return { type: 'search', url: SEARCH_ENGINE + encodeURIComponent(raw) };
}

export const SEARCH_APIS = [
  {
    name: 'DuckDuckGo',
    run: async (q, f) => {
      const r = await f(`https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1`, { headers: { accept: 'application/json' } });
      if (!r.ok) return [];
      const d = await r.json();
      const out = [];
      if (d.AbstractURL && d.AbstractText) out.push({ title: d.Heading || q, url: d.AbstractURL, snippet: d.AbstractText });
      for (const t of d.RelatedTopics || []) {
        for (const it of t.Topics || [t]) {
          if (it.FirstURL && it.Text) out.push({ title: it.Text, url: it.FirstURL, snippet: it.Text });
        }
      }
      return out;
    }
  },
  {
    name: 'Wikipédia',
    run: async (q, f) => {
      const r = await f(`https://fr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=10&format=json&origin=*`, { headers: { accept: 'application/json' } });
      if (!r.ok) return [];
      const d = await r.json();
      return (d.query?.search || []).map((x) => ({
        title: x.title,
        url: `https://fr.wikipedia.org/wiki/${encodeURIComponent(String(x.title).replace(/ /g, '_'))}`,
        snippet: String(x.snippet || '').replace(/<[^>]+>/g, '')
      }));
    }
  }
];

function withTimeout(promise, ms) {
  let t;
  const timeout = new Promise((_, rej) => {
    t = setTimeout(() => rej(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(t));
}

export async function searchWeb(query, fetchImpl, timeoutMs = 8000) {
  const f = fetchImpl || ((...a) => fetch(...a));
  const seen = new Set();
  const results = [];
  for (const api of SEARCH_APIS) {
    try {
      const items = await withTimeout(api.run(query, f), timeoutMs);
      for (const it of items) {
        if (!it || !/^https?:\/\//.test(it.url) || !it.title || seen.has(it.url)) continue;
        seen.add(it.url);
        results.push({ title: String(it.title).slice(0, 140), url: it.url, snippet: String(it.snippet || '').slice(0, 220) });
        if (results.length >= 16) break;
      }
    } catch { /* API suivante */ }
    if (results.length >= 8) break;
  }
  return results;
}

export function youtubeVideoCards(results) {
  const seen = new Set();
  const out = [];
  for (const r of results || []) {
    const emb = r && r.url ? youtubeEmbedUrl(r.url) : null;
    if (!emb) continue;
    const id = emb.split('/embed/')[1];
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ title: r.title || id, url: `https://www.youtube.com/watch?v=${id}`, id, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` });
    if (out.length >= 12) break;
  }
  return out;
}

export function bingVideosUrl(query) {
  return `https://www.bing.com/videos/search?q=${encodeURIComponent(query)}`;
}

export function youtubeHubQuery(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null;
  if (u.pathname === '/' || u.pathname === '') return { home: true };
  if (u.pathname === '/results') return { q: u.searchParams.get('search_query') || '' };
  return null;
}

export function youtubeEmbedUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
  let id = null;
  if (host === 'youtu.be') {
    id = u.pathname.split('/')[1] || null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]+)/);
      if (m) id = m[2];
    }
  }
  if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

export function tabHost(url) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase() : '';
  } catch {
    return '';
  }
}

export function tabTitle(url) {
  if (url === HOME_URL) return 'Accueil';
  const str = String(url);
  if (str.startsWith('alizeos://recherche')) {
    try {
      return '🔍 ' + (new URL(str).searchParams.get('q') || '').slice(0, 28);
    } catch { /* ignore */ }
  }
  if (str.startsWith('alizeos://')) return 'Accueil';
  return tabHost(url) || str;
}

export function faviconUrl(url) {
  const h = tabHost(url);
  return h ? `https://icons.duckduckgo.com/ip3/${h}.ico` : '';
}

export function securityLevel(url) {
  if (String(url).startsWith('alizeos://')) return 'internal';
  try {
    return new URL(url).protocol === 'https:' ? 'https' : 'http';
  } catch {
    return 'internal';
  }
}

export function createTabs() {
  return { list: [], activeId: null, nextId: 1 };
}

export function openTab(tabs, url) {
  const t = { id: tabs.nextId++, url, history: createHistory(), reader: false };
  historyPush(t.history, url);
  tabs.list.push(t);
  tabs.activeId = t.id;
  return t;
}

export function getActiveTab(tabs) {
  return tabs.list.find((t) => t.id === tabs.activeId) || null;
}

export function activateTab(tabs, id) {
  if (tabs.list.some((t) => t.id === id)) tabs.activeId = id;
  return getActiveTab(tabs);
}

export function closeTab(tabs, id) {
  const i = tabs.list.findIndex((t) => t.id === id);
  if (i === -1) return getActiveTab(tabs);
  tabs.list.splice(i, 1);
  if (tabs.activeId === id) {
    const next = tabs.list[Math.min(i, tabs.list.length - 1)] || null;
    tabs.activeId = next ? next.id : null;
  }
  return getActiveTab(tabs);
}

export function createHistory() {
  return { stack: [], index: -1 };
}

export function historyPush(h, url) {
  h.stack = h.stack.slice(0, h.index + 1);
  if (h.stack[h.stack.length - 1] !== url) h.stack.push(url);
  if (h.stack.length > 100) h.stack.shift();
  h.index = h.stack.length - 1;
  return h;
}

export function historyBack(h) {
  if (h.index <= 0) return null;
  h.index -= 1;
  return h.stack[h.index];
}

export function historyForward(h) {
  if (h.index >= h.stack.length - 1) return null;
  h.index += 1;
  return h.stack[h.index];
}

export function historyCurrent(h) {
  return h.index >= 0 ? h.stack[h.index] : null;
}

export function createBookmarks() {
  return { list: [] };
}

export function addBookmark(bm, name, url) {
  const n = String(name || '').trim() || url;
  if (bm.list.some((b) => b.url === url)) return false;
  bm.list.unshift({ name: n.slice(0, 80), url: String(url).slice(0, 2048) });
  if (bm.list.length > 100) bm.list.length = 100;
  return true;
}

export function removeBookmark(bm, url) {
  const before = bm.list.length;
  bm.list = bm.list.filter((b) => b.url !== url);
  return bm.list.length !== before;
}

export function hasBookmark(bm, url) {
  return bm.list.some((b) => b.url === url);
}

export function sanitizeBookmarks(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const out = [];
  for (const b of input.slice(0, 100)) {
    if (!b || typeof b.url !== 'string' || !/^https?:\/\//i.test(b.url) || seen.has(b.url)) continue;
    seen.add(b.url);
    out.push({ name: String(b.name || b.url).slice(0, 80), url: b.url.slice(0, 2048) });
  }
  return out;
}
