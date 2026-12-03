import { FEEDS, parseRssItems, parseJinaFeed, rssViaReader, cleanText } from '../core/news.js';
import { loadJson, saveJson } from '../core/datastore.js';

function withTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); })]).finally(() => clearTimeout(t));
}

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-news fx-app';
  app.innerHTML = `
    <div class="fx-toolbar fx-feed-tabs"></div>
    <div class="fx-toolbar">
      <button class="fe-btn fx-refresh">🔄 Actualiser</button>
      <span class="fx-muted fx-status"></span>
    </div>
    <div class="fx-list fx-news-list"></div>
  `;
  body.appendChild(app);

  const tabsEl = app.querySelector('.fx-feed-tabs');
  const listEl = app.querySelector('.fx-news-list');
  const statusEl = app.querySelector('.fx-status');

  let current = loadJson(winCtx.vfs, 'news', { feed: FEEDS[0].id }).feed || FEEDS[0].id;
  if (!FEEDS.some((f) => f.id === current)) current = FEEDS[0].id;

  for (const f of FEEDS) {
    const b = document.createElement('button');
    b.className = 'fe-btn fx-tab' + (f.id === current ? ' current' : '');
    b.textContent = f.name;
    b.addEventListener('click', () => {
      current = f.id;
      saveJson(winCtx.vfs, 'news', { feed: current });
      winCtx.changed();
      tabsEl.querySelectorAll('.fx-tab').forEach((x) => x.classList.toggle('current', x.textContent === f.name));
      load();
    });
    tabsEl.appendChild(b);
  }

  async function load() {
    const feed = FEEDS.find((f) => f.id === current) || FEEDS[0];
    statusEl.textContent = `chargement de ${feed.name}…`;
    listEl.innerHTML = '<div class="fx-empty">Chargement…</div>';
    let items = [];
    let via = '';
    try {
      const r = await withTimeout(fetch(rssViaReader(feed.url), { headers: { accept: 'text/plain' } }), 12000);
      if (r.ok) {
        items = parseJinaFeed(await r.text(), 25);
        via = 'via lecteur r.jina.ai';
      }
    } catch { /* repli direct */ }
    if (!items.length) {
      try {
        const r = await withTimeout(fetch(feed.url), 8000);
        if (r.ok) {
          items = parseRssItems(await r.text(), 25);
          via = 'RSS direct (CORS)';
        }
      } catch { /* CORS bloqué */ }
    }
    if (!items.length) {
      statusEl.textContent = 'flux inaccessible depuis le navigateur (CORS) — réessayez plus tard';
      listEl.innerHTML = '<div class="fx-empty">Aucun article. Le flux peut être inaccessible (CORS) ; le lecteur r.jina.ai est aussi limité en requêtes gratuites.</div>';
      return;
    }
    statusEl.textContent = `${items.length} articles — ${via}`;
    listEl.innerHTML = '';
    for (const it of items) {
      const row = document.createElement('button');
      row.className = 'fx-item fx-news-item';
      row.innerHTML = `<span class="fx-grow"><strong></strong><span class="fx-muted"></span></span><span class="fx-muted">↗</span>`;
      row.querySelector('strong').textContent = it.title;
      const meta = [it.pubDate ? new Date(it.pubDate).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '', it.desc].filter(Boolean).join(' — ');
      row.querySelector('.fx-muted').textContent = meta.slice(0, 200);
      row.title = it.link;
      row.addEventListener('click', () => winCtx.openApp('browser', { url: it.link }));
      listEl.appendChild(row);
    }
  }

  app.querySelector('.fx-refresh').addEventListener('click', load);
  load();
}
