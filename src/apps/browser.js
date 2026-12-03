import { normalizeUrl, historyPush, historyBack, historyForward, addBookmark, removeBookmark, hasBookmark, HOME_URL, isFramingBlocked, createTabs, openTab, getActiveTab, activateTab, closeTab, tabTitle, faviconUrl, securityLevel, readerUrl, youtubeEmbedUrl, youtubeHubQuery, youtubeVideoCards, bingVideosUrl, searchWeb, searchYoutube, SEARCH_ENGINE } from '../core/browser.js';

const HOME_SRCDOC = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{font-family:system-ui,sans-serif;background:linear-gradient(160deg,#0b0e1a,#141a38);color:#eef1ff;min-height:100vh;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center}
h1{font-size:34px;margin:0}.star{color:#7c6cff}
p{color:#9aa3c0;max-width:520px;line-height:1.5}
form{display:flex;gap:8px;width:min(480px,90%)}input{flex:1;height:42px;border-radius:10px;border:1px solid #ffffff2e;background:#ffffff10;color:#fff;padding:0 14px;font-size:14px;outline:none}
button{height:42px;border-radius:10px;border:none;background:#7c6cff;color:#fff;padding:0 18px;font-size:14px;cursor:pointer;font-weight:600}
.links{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:560px}
a{color:#c7cdea;background:#ffffff10;border:1px solid #ffffff1e;padding:8px 14px;border-radius:99px;text-decoration:none;font-size:13px}
a:hover{background:#ffffff22}
.small{font-size:12px;color:#5b6480}
</style></head><body>
<h1><span class="star">✦</span> Aliz-OS <span style="font-size:16px;color:#9aa3c0">Navigateur</span></h1>
<p>Page de démarrage d'Aliz-OS. Tapez une adresse ou des mots-clés dans la barre d'adresse, ou choisissez un raccourci :</p>
<form id="f"><input id="q" placeholder="Rechercher sur le web…" autofocus><button>Chercher</button></form>
<div class="links">
<a href="https://fr.wikipedia.org" data-nav>Wikipédia</a>
<a href="https://news.ycombinator.com" data-nav>Hacker News</a>
<a href="https://www.bing.com/search?q=alizéos" data-nav>Bing</a>
<a href="https://archive.org" data-nav>Internet Archive</a>
<a href="https://search.marginalia.nu" data-nav>Marginalia</a>
<a href="https://searx.be" data-nav>SearXNG</a>
<a href="https://www.youtube.com" data-nav>▶️ YouTube</a>
</div>
<div class="small">Astuce : Ctrl+K recherche dans tout Aliz-OS (apps + fichiers). Certains grands sites (Google, YouTube, GitHub…) interdisent l'affichage en cadre : utilisez ↗ pour les ouvrir dans un onglet.</div>
<script>
document.getElementById('f').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('q').value.trim();if(q)parent.postMessage({type:'alizeos-nav',url:q},'*')});
document.querySelectorAll('[data-nav]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();parent.postMessage({type:'alizeos-nav',url:a.getAttribute('href')},'*')}));
</script></body></html>`;

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function openedSrcdoc(title, url) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{font-family:system-ui,sans-serif;background:linear-gradient(160deg,#0b0e1a,#141a38);color:#eef1ff;min-height:100vh;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center}
.big{font-size:42px}.h{font-size:21px;margin:0;font-weight:700}
p{color:#9aa3c0;max-width:480px;line-height:1.55;margin:0}
code{background:#ffffff14;padding:3px 9px;border-radius:6px;font-size:12px;color:#c7cdea;word-break:break-all}
</style></head><body>
<div class="big">↗</div>
<div class="h">${esc(title)} s'ouvre dans un nouvel onglet</div>
<p>Ce site bloque l'affichage dans un cadre (X-Frame-Options / frame-ancestors) : Aliz-OS l'a donc ouvert dans un <strong>vrai onglet de votre navigateur</strong>.</p>
<p><code>${esc(url)}</code></p>
</body></html>`;
}

function hubSrcdoc(q) {
  const qEsc = esc(q);
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{font-family:system-ui,sans-serif;background:linear-gradient(160deg,#0b0e1a,#1a1030);color:#eef1ff;min-height:100vh;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center}
.y{font-size:44px}.h{font-size:26px;margin:0;font-weight:800}
p{color:#9aa3c0;max-width:520px;line-height:1.55;margin:0}
code{background:#ffffff14;padding:2px 7px;border-radius:6px;font-size:12px;color:#c7cdea}
form{display:flex;gap:8px;width:min(480px,92%)}input{flex:1;height:42px;border-radius:10px;border:1px solid #ffffff2e;background:#ffffff10;color:#fff;padding:0 14px;font-size:14px;outline:none}
button{height:42px;border-radius:10px;border:none;background:#7c6cff;color:#fff;padding:0 18px;font-size:14px;cursor:pointer;font-weight:600}
.small{font-size:12px;color:#5b6480}.ext{background:#ffffff10;border:1px solid #ffffff2e;height:auto;padding:8px 14px;border-radius:10px}
</style></head><body>
<div class="y">▶️</div>
<div class="h">YouTube dans Aliz-OS</div>
<p>YouTube interdit l'affichage de ses pages dans un cadre, mais <strong>les vidéos se lisent ici, dans l'OS</strong> : collez un lien <code>youtube.com/watch?v=…</code> ou <code>youtu.be/…</code> dans la barre d'adresse.</p>
<form id="f"><input id="q" placeholder="Rechercher une vidéo…" value="${qEsc}" autofocus><button>Rechercher</button></form>
<p class="small">Recherche via Bing (affichable dans l'OS) : <code>site:youtube.com …</code><br>
<button class="ext" id="ext">↗ Ouvrir youtube.com dans un nouvel onglet</button></p>
<script>
document.getElementById('f').addEventListener('submit', function (e) {
  e.preventDefault();
  var q = document.getElementById('q').value.trim();
  if (!q) return;
  var u = q;
  var isLink = u.indexOf('youtube.com') !== -1 || u.indexOf('youtu.be') !== -1;
  if (isLink && u.indexOf('http://') !== 0 && u.indexOf('https://') !== 0) u = 'https://' + u;
  if (isLink) {
    parent.postMessage({ type: 'alizeos-nav', url: u }, '*');
  } else {
    parent.postMessage({ type: 'alizeos-ytsearch', q: q }, '*');
  }
});
document.getElementById('ext').addEventListener('click', function () {
  parent.postMessage({ type: 'alizeos-ext', url: 'https://www.youtube.com/' }, '*');
});
<\/script></body></html>`;
}

function resultsSrcdoc(query, results) {
  const rows = results.map((r) => {
    let host = '';
    try { host = new URL(r.url).hostname; } catch { /* ignore */ }
    return `<div class="row"><a class="r" href="${esc(r.url)}" data-url="${esc(r.url)}">
      <div class="rt">${esc(r.title)}</div><div class="ru">${esc(host)}</div>
      ${r.snippet ? `<div class="rs">${esc(r.snippet)}</div>` : ''}</a>
      <button class="rx" data-url="${esc(r.url)}" title="Ouvrir dans un nouvel onglet ↗">↗</button></div>`;
  }).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{font-family:system-ui,sans-serif;background:linear-gradient(160deg,#0b0e1a,#141a38);color:#eef1ff;margin:0;min-height:100vh;padding:22px 26px}
.h{font-size:20px;font-weight:800;margin:0 0 4px}.h .q{color:#7c6cff}
.sub{color:#9aa3c0;font-size:12.5px;margin:0 0 18px}
.row{display:flex;align-items:flex-start;gap:8px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:12px 14px;margin-bottom:10px}
.row:hover{background:rgba(255,255,255,.09)}
.r{flex:1;color:inherit;text-decoration:none;min-width:0}
.rt{font-weight:700;font-size:14.5px;color:#c7cdea}
.ru{font-size:11.5px;color:#7c6cff;font-family:monospace;margin:2px 0}
.rs{font-size:12.5px;color:#9aa3c0;line-height:1.45}
.rx{flex:none;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);color:#c7cdea;border-radius:8px;padding:4px 9px;cursor:pointer;font-size:12px}
.foot{margin-top:16px;font-size:12px;color:#5b6480}
.foot a{color:#7c6cff}
</style></head><body>
<h1 class="h">🔍 Résultats pour <span class="q">${esc(query)}</span></h1>
<p class="sub">${results.length} résultat(s) extraits en direct de Bing (via r.jina.ai) · les liens s'ouvrent <strong>dans Aliz-OS</strong></p>
${rows}
<p class="foot">Voir tous les résultats sur <a href="${esc(SEARCH_ENGINE + encodeURIComponent(query))}" data-url="${esc(SEARCH_ENGINE + encodeURIComponent(query))}" class="r">Bing dans le cadre</a> · Astuce : un lien <code>youtube.com/watch?v=…</code> se lit en vidéo dans l'OS ▶️</p>
<script>
document.querySelectorAll('a.r').forEach(function (a) {
  a.addEventListener('click', function (e) { e.preventDefault(); parent.postMessage({ type: 'alizeos-nav', url: a.getAttribute('data-url') }, '*'); });
});
document.querySelectorAll('.rx').forEach(function (b) {
  b.addEventListener('click', function () { parent.postMessage({ type: 'alizeos-ext', url: b.getAttribute('data-url') }, '*'); });
});
<\/script></body></html>`;
}

function videosSrcdoc(query, cards) {
  const grid = cards.map((c) => `
    <a class="card r" href="${esc(c.url)}" data-url="${esc(c.url)}">
      <span class="th"><img src="${esc(c.thumb)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('nothumb')"><span class="play">▶</span></span>
      <span class="ct">${esc(c.title)}</span>
      <span class="cu">youtube.com/watch?v=${esc(c.id)}</span>
    </a>`).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{font-family:system-ui,sans-serif;background:linear-gradient(160deg,#0b0e1a,#1a1030);color:#eef1ff;margin:0;min-height:100vh;padding:22px 26px}
.h{font-size:20px;font-weight:800;margin:0 0 4px}.h .q{color:#ff4d4d}
.sub{color:#9aa3c0;font-size:12.5px;margin:0 0 18px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
.card{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:14px;overflow:hidden;color:inherit;text-decoration:none;display:flex;flex-direction:column}
.card:hover{background:rgba(255,255,255,.1);border-color:rgba(255,77,77,.5)}
.th{position:relative;display:block;aspect-ratio:16/9;background:#000}
.th img{width:100%;height:100%;object-fit:cover;display:block}
.th.nothumb img{display:none}
.play{position:absolute;inset:0;display:grid;place-items:center;font-size:30px;color:#fff;text-shadow:0 2px 12px #000;opacity:.9}
.ct{font-size:13px;font-weight:600;padding:9px 11px 2px;line-height:1.35;color:#eef1ff}
.cu{font-size:10.5px;color:#9aa3c0;font-family:monospace;padding:0 11px 10px}
.actions{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}
.btn{background:#7c6cff;color:#fff;border:none;border-radius:10px;padding:10px 16px;font-size:13px;font-weight:700;cursor:pointer;text-decoration:none;display:inline-block}
.btn.alt{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);color:#c7cdea;font-weight:600}
.foot{font-size:12px;color:#5b6480;margin-top:8px}.foot a{color:#7c6cff}
.empty{color:#9aa3c0;font-size:13px;background:rgba(255,255,255,.05);border:1px dashed rgba(255,255,255,.15);border-radius:12px;padding:14px}
</style></head><body>
<h1 class="h">▶️ Vidéos YouTube pour <span class="q">${esc(query)}</span></h1>
<p class="sub">${cards.length ? cards.length + ' vidéo(s) trouvée(s) — cliquez : la lecture se fait DANS Aliz-OS ▶️' : 'Recherche de vidéos YouTube…'}</p>
${cards.length ? `<div class="grid">${grid}</div>` : '<div class="empty">Aucun lien vidéo direct trouvé via l\'API — utilisez le bouton ci-dessous pour les résultats vidéo complets (Bing Vidéo, affiché dans le cadre).</div>'}
<div class="actions">
  <a class="btn r" data-url="${esc(bingVideosUrl(query))}" href="${esc(bingVideosUrl(query))}">▶ Résultats vidéo complets (Bing, dans le cadre)</a>
  <button class="btn alt" id="web">🔍 Résultats web dans l'OS</button>
</div>
<p class="foot">Astuce : collez directement un lien <code>youtube.com/watch?v=…</code> dans la barre d'adresse → la vidéo se lit ici. <a href="${esc(SEARCH_ENGINE + encodeURIComponent(query))}" data-url="${esc(SEARCH_ENGINE + encodeURIComponent(query))}" class="r">Bing web dans le cadre</a></p>
<script>
document.querySelectorAll('a.r').forEach(function (a) {
  a.addEventListener('click', function (e) { e.preventDefault(); parent.postMessage({ type: 'alizeos-nav', url: a.getAttribute('data-url') }, '*'); });
});
document.getElementById('web').addEventListener('click', function () {
  parent.postMessage({ type: 'alizeos-search', q: ${JSON.stringify(query)} }, '*');
});
<\/script></body></html>`;
}

export function mount(body, winCtx, opts = {}) {
  const app = document.createElement('div');
  app.className = 'app-browser';
  app.innerHTML = `
    <div class="br-tabs"><div class="br-tablist" role="tablist"></div><button class="br-btn br-newtab" title="Nouvel onglet">+</button></div>
    <div class="br-toolbar">
      <button class="br-btn br-back" title="Retour">←</button>
      <button class="br-btn br-fwd" title="Avant">→</button>
      <button class="br-btn br-reload" title="Recharger">↻</button>
      <button class="br-btn br-home" title="Page de démarrage">🏠</button>
      <span class="br-sec" title=""></span><input class="br-address" type="text" spellcheck="false" placeholder="Adresse ou recherche…" aria-label="Adresse" />
      <button class="br-btn br-star" title="Ajouter aux favoris">☆</button>
      <button class="br-btn br-ext" title="Ouvrir dans un nouvel onglet du navigateur hôte">↗</button>
    </div>
    <div class="br-bookmarks"></div>
    <div class="br-view"><iframe class="br-frame" title="Contenu web" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"></iframe>
      <div class="br-loading" hidden><span class="br-spin"></span><span>Chargement de la page…</span></div>
      <div class="br-blocked" hidden>
        <div class="br-blocked-card">
          <div class="br-blocked-title">Ce site bloque l'affichage dans un cadre</div>
          <div class="br-blocked-msg">C'est une protection du site lui-même (X-Frame-Options / frame-ancestors), pas un bug d'Aliz-OS. Ouvrez-le dans un vrai onglet :</div>
          <div class="br-blocked-url"></div>
          <div class="br-blocked-actions">
            <button class="br-btn br-blocked-reader">📖 Lire dans l'OS (lecteur)</button>
            <button class="br-btn br-blocked-open">↗ Ouvrir dans un nouvel onglet</button>
            <button class="br-btn br-blocked-retry">Réessayer dans le cadre brut</button>
          </div>
        </div>
      </div>
    </div>
    <div class="br-status"><span class="br-url"></span><button class="br-reader" hidden title="Le contenu est lu via r.jina.ai — cliquez pour ouvrir le site dans un nouvel onglet ↗">📖 mode lecture (r.jina.ai) · ↗</button><span class="br-hint">Certains sites bloquent les cadres → lecteur intégré ou ↗</span></div>
  `;
  body.appendChild(app);

  const frame = app.querySelector('.br-frame');
  const address = app.querySelector('.br-address');
  const backBtn = app.querySelector('.br-back');
  const fwdBtn = app.querySelector('.br-fwd');
  const reloadBtn = app.querySelector('.br-reload');
  const homeBtn = app.querySelector('.br-home');
  const starBtn = app.querySelector('.br-star');
  const extBtn = app.querySelector('.br-ext');
  const bookmarksEl = app.querySelector('.br-bookmarks');
  const urlEl = app.querySelector('.br-url');
  const blockedEl = app.querySelector('.br-blocked');
  const blockedTitleEl = app.querySelector('.br-blocked-title');
  const blockedUrlEl = app.querySelector('.br-blocked-url');
  const loadingEl = app.querySelector('.br-loading');
  const readerEl = app.querySelector('.br-reader');
  const tablistEl = app.querySelector('.br-tablist');
  const secEl = app.querySelector('.br-sec');

  const tabs = createTabs();
  let current = HOME_URL;
  let loadTimer = null;
  let forceFrame = false;
  let blockedByList = false;

  function showBlocked(reason) {
    clearTimeout(loadTimer);
    loadingEl.hidden = true;
    blockedEl.hidden = false;
    blockedTitleEl.textContent = reason;
    blockedUrlEl.textContent = current === HOME_URL ? '' : current;
    app.querySelector('.br-blocked-reader').focus();
  }

  function bookmarks() {
    return winCtx.settings.bookmarks || [];
  }

  function go(input) {
    let res;
    try {
      res = normalizeUrl(input);
    } catch (err) {
      winCtx.notify(err.message, 'error');
      return;
    }
    forceFrame = false;
    if (res.type === 'search') {
      renderSearch(String(input).trim());
      return;
    }
    load(res.type === 'internal' ? HOME_URL : res.url, true);
  }

  async function renderYoutubeSearch(query, push = true) {
    const tab = activeTab();
    current = 'alizeos://recherche?q=' + encodeURIComponent('▶ ' + query);
    if (tab) {
      tab.url = current;
      if (push) historyPush(tab.history, current);
    }
    address.value = query;
    urlEl.textContent = `Vidéos YouTube pour « ${query} »`;
    readerEl.hidden = true;
    blockedEl.hidden = true;
    loadingEl.hidden = false;
    renderTabs();
    let cards = youtubeVideoCards(await searchYoutube(query, undefined, 4500));
    if (!cards.length) {
      let results = [];
      try {
        results = await searchWeb(query + ' youtube video', undefined, 5000);
      } catch {
        results = [];
      }
      cards = youtubeVideoCards(results);
    }
    loadingEl.hidden = true;
    const t2 = activeTab();
    if (t2 && t2.url === current) {
      frame.removeAttribute('src');
      frame.srcdoc = videosSrcdoc(query, cards);
    }
  }

  async function renderSearch(query, push = true) {
    const tab = activeTab();
    current = 'alizeos://recherche?q=' + encodeURIComponent(query);
    if (tab) {
      tab.url = current;
      if (push) historyPush(tab.history, current);
    }
    address.value = query;
    urlEl.textContent = `Résultats pour « ${query} »`;
    readerEl.hidden = true;
    blockedEl.hidden = true;
    loadingEl.hidden = false;
    renderTabs();
    const h = tab ? tab.history : { index: -1, stack: [] };
    backBtn.disabled = h.index <= 0;
    fwdBtn.disabled = h.index >= h.stack.length - 1;
    let results = [];
    let done = false;
    const safety = setTimeout(() => {
      if (!done) loadingEl.hidden = true;
    }, 15000);
    try {
      results = await searchWeb(query);
    } catch {
      results = [];
    } finally {
      done = true;
      clearTimeout(safety);
      loadingEl.hidden = true;
    }
    if (!results || results.length === 0) {
      load(SEARCH_ENGINE + encodeURIComponent(query), true);
      return;
    }
    const t2 = activeTab();
    if (t2 && t2.url === current) {
      frame.removeAttribute('src');
      frame.srcdoc = resultsSrcdoc(query, results);
    }
  }

  function activeTab() {
    return getActiveTab(tabs);
  }

  function load(url, push = true) {
    if (String(url).startsWith('alizeos://recherche')) {
      let q = '';
      try { q = decodeURIComponent(new URL(url).searchParams.get('q') || ''); } catch { /* ignore */ }
      renderSearch(q, false);
      return;
    }
    const tab = activeTab();
    current = url;
    if (tab) {
      tab.url = url;
      if (push) historyPush(tab.history, url);
    }
    clearTimeout(loadTimer);
    blockedByList = false;
    if (tab) tab.reader = false;
    if (url === HOME_URL) {
      frame.removeAttribute('src');
      frame.srcdoc = HOME_SRCDOC;
      loadingEl.hidden = true;
      blockedEl.hidden = true;
    } else if (!forceFrame && !youtubeEmbedUrl(url) && !youtubeHubQuery(url) && isFramingBlocked(url)) {
      blockedByList = true;
      frame.removeAttribute('srcdoc');
      frame.removeAttribute('src');
      const mode = winCtx.settings.blockedMode || 'reader';
      if (mode === 'reader') {
        loadReader(url);
      } else if (mode === 'tab') {
        const w = window.open(url, '_blank', 'noopener');
        if (w) {
          frame.srcdoc = openedSrcdoc(tabTitle(url), url);
          loadingEl.hidden = true;
          blockedEl.hidden = true;
          winCtx.notify(`↗ ${tabTitle(url)} ouvert dans un nouvel onglet (le site bloque les cadres)`, 'info', 7000);
        } else {
          showBlocked('Ce site bloque l\'affichage dans un cadre (X-Frame-Options) — popup refusée, choisissez le lecteur 📖 ou ↗.');
        }
      } else {
        showBlocked('Ce site bloque l\'affichage dans un cadre (X-Frame-Options / frame-ancestors).');
      }
    } else {
      const yt = youtubeEmbedUrl(url);
      const hub = youtubeHubQuery(url);
      if (hub) {
        frame.removeAttribute('src');
        frame.srcdoc = hubSrcdoc(hub.q || '');
        loadingEl.hidden = true;
        blockedEl.hidden = true;
      } else {
        frame.removeAttribute('srcdoc');
        frame.src = yt || url;
        blockedEl.hidden = true;
        loadingEl.hidden = false;
        loadTimer = setTimeout(() => {
          showBlocked(yt ? 'La lecture vidéo YouTube a échoué — cliquez sur ↗ pour ouvrir dans un onglet.' : 'Chargement trop long ou page indisponible — ce site bloque peut-être les cadres.');
        }, 15000);
      }
    }
    address.value = url === HOME_URL ? 'alizeos://start' : url;
    const sec = securityLevel(url);
    secEl.textContent = sec === 'https' ? '🔒' : sec === 'http' ? '⚠' : '✦';
    secEl.title = sec === 'https' ? 'Connexion sécurisée (HTTPS)' : sec === 'http' ? 'Connexion non chiffrée (HTTP)' : 'Page interne Aliz-OS';
    urlEl.textContent = url === HOME_URL ? 'Page de démarrage Aliz-OS' : url;
    starBtn.textContent = hasBookmark({ list: bookmarks() }, url) ? '★' : '☆';
    const h = tab ? tab.history : { index: -1, stack: [] };
    backBtn.disabled = h.index <= 0;
    fwdBtn.disabled = h.index >= h.stack.length - 1;
    renderBookmarks();
    renderTabs();
    readerEl.hidden = !(tab && tab.reader);
  }

  function loadReader(url) {
    const t = activeTab();
    if (t) t.reader = true;
    blockedByList = false;
    frame.removeAttribute('srcdoc');
    frame.src = readerUrl(url);
    blockedEl.hidden = true;
    loadingEl.hidden = false;
    loadTimer = setTimeout(() => {
      showBlocked('Le lecteur intégré n\'a pas répondu — essayez ↗ (nouvel onglet) ou réessayez.');
    }, 25000);
  }

  function renderTabs() {
    tablistEl.innerHTML = '';
    for (const t of tabs.list) {
      const b = document.createElement('button');
      b.className = 'br-tab' + (t.id === tabs.activeId ? ' active' : '');
      b.setAttribute('role', 'tab');
      b.title = t.url;
      if (t.url === HOME_URL || t.url.startsWith('alizeos://')) {
        const home = document.createElement('span');
        home.className = 'br-tab-icon br-tab-icon-home';
        home.textContent = t.url.startsWith('alizeos://recherche') ? '🔍' : '✦';
        b.appendChild(home);
      } else {
        const img = document.createElement('img');
        img.className = 'br-tab-icon';
        img.alt = '';
        img.src = faviconUrl(t.url);
        img.addEventListener('error', () => {
          const fb = document.createElement('span');
          fb.className = 'br-tab-icon br-tab-icon-home';
          fb.textContent = '🌐';
          img.replaceWith(fb);
        });
        b.appendChild(img);
      }
      const title = document.createElement('span');
      title.className = 'br-tab-title';
      title.textContent = tabTitle(t.url);
      b.appendChild(title);
      const x = document.createElement('span');
      x.className = 'br-tab-close';
      x.textContent = '✕';
      x.title = 'Fermer cet onglet';
      x.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeOneTab(t.id);
      });
      b.appendChild(x);
      b.addEventListener('click', () => switchTab(t.id));
      tablistEl.appendChild(b);
    }
  }

  function switchTab(id) {
    const t = activateTab(tabs, id);
    if (t) load(t.url, false);
  }

  function closeOneTab(id) {
    const wasActive = tabs.activeId === id;
    const next = closeTab(tabs, id);
    if (tabs.list.length === 0) {
      openTab(tabs, HOME_URL);
      load(HOME_URL, false);
    } else if (wasActive && next) {
      load(next.url, false);
    } else {
      renderTabs();
    }
  }

  function renderBookmarks() {
    bookmarksEl.innerHTML = '';
    const bms = bookmarks();
    if (bms.length === 0) {
      const hint = document.createElement('span');
      hint.className = 'br-bm-hint';
      hint.textContent = 'Favoris : cliquez sur ☆ pour ajouter la page courante';
      bookmarksEl.appendChild(hint);
      return;
    }
    for (const b of bms) {
      const chip = document.createElement('button');
      chip.className = 'br-bm';
      chip.textContent = b.name;
      chip.title = b.url;
      chip.addEventListener('click', () => load(b.url));
      chip.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        if (removeBookmark({ list: winCtx.settings.bookmarks }, b.url)) {
          winCtx.setSetting('bookmarks', winCtx.settings.bookmarks.filter((x) => x.url !== b.url));
          winCtx.notify(`Favori supprimé : ${b.name}`, 'info');
        }
      });
      bookmarksEl.appendChild(chip);
    }
  }

  address.addEventListener('focus', () => address.select());
  address.addEventListener('click', () => address.select());
  address.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      go(address.value);
    }
    ev.stopPropagation();
  });
  backBtn.addEventListener('click', () => {
    const tab = activeTab();
    const url = tab && historyBack(tab.history);
    if (url) load(url, false);
  });
  fwdBtn.addEventListener('click', () => {
    const tab = activeTab();
    const url = tab && historyForward(tab.history);
    if (url) load(url, false);
  });
  app.querySelector('.br-newtab').addEventListener('click', () => {
    openTab(tabs, HOME_URL);
    load(HOME_URL);
  });
  reloadBtn.addEventListener('click', () => load(current, false));
  homeBtn.addEventListener('click', () => load(HOME_URL));
  starBtn.addEventListener('click', () => {
    if (current === HOME_URL) {
      winCtx.notify('La page de démarrage ne va pas dans les favoris', 'info');
      return;
    }
    const bms = bookmarks();
    if (hasBookmark({ list: bms }, current)) {
      winCtx.setSetting('bookmarks', bms.filter((x) => x.url !== current));
      winCtx.notify('Favori supprimé', 'info');
    } else {
      const name = window.prompt('Nom du favori :', address.value.replace(/^https?:\/\//, '').split('/')[0]);
      if (name === null) return;
      addBookmark({ list: bms }, name || current, current);
      winCtx.setSetting('bookmarks', [...bms]);
      winCtx.notify(`Favori ajouté : ${name || current}`, 'success');
    }
    starBtn.textContent = hasBookmark({ list: bookmarks() }, current) ? '★' : '☆';
    renderBookmarks();
  });
  extBtn.addEventListener('click', () => {
    if (current !== HOME_URL) window.open(current, '_blank', 'noopener');
  });

  window.addEventListener('message', onMsg);
  function onMsg(ev) {
    if (ev.data && ev.data.type === 'alizeos-nav') go(ev.data.url);
    if (ev.data && ev.data.type === 'alizeos-ext' && typeof ev.data.url === 'string' && (ev.data.url.indexOf('https://') === 0 || ev.data.url.indexOf('http://') === 0)) {
      window.open(ev.data.url, '_blank', 'noopener');
    }
    if (ev.data && ev.data.type === 'alizeos-search' && typeof ev.data.q === 'string' && ev.data.q.trim()) {
      renderSearch(ev.data.q.trim());
    }
    if (ev.data && ev.data.type === 'alizeos-ytsearch' && typeof ev.data.q === 'string' && ev.data.q.trim()) {
      renderYoutubeSearch(ev.data.q.trim());
    }
  }

  app.querySelector('.br-blocked-open').addEventListener('click', () => {
    if (current !== HOME_URL) window.open(current, '_blank', 'noopener');
  });
  app.querySelector('.br-blocked-retry').addEventListener('click', () => {
    forceFrame = true;
    load(current, false);
  });
  app.querySelector('.br-blocked-reader').addEventListener('click', () => {
    loadReader(current);
  });
  readerEl.addEventListener('click', () => {
    if (current !== HOME_URL) window.open(current, '_blank', 'noopener');
  });

  frame.addEventListener('load', () => {
    clearTimeout(loadTimer);
    loadingEl.hidden = true;
    if (!blockedByList) blockedEl.hidden = true;
  });

  openTab(tabs, opts.url || HOME_URL);
  load(getActiveTab(tabs).url, false);

  return () => window.removeEventListener('message', onMsg);
}
