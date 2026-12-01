import { normalizeUrl, historyPush, historyBack, historyForward, addBookmark, removeBookmark, hasBookmark, HOME_URL, isFramingBlocked, createTabs, openTab, getActiveTab, activateTab, closeTab, tabTitle, faviconUrl, securityLevel, readerUrl, youtubeEmbedUrl, youtubeHubQuery } from '../core/browser.js';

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
<h1><span class="star">✦</span> AlizéOS <span style="font-size:16px;color:#9aa3c0">Navigateur</span></h1>
<p>Page de démarrage d'AlizéOS. Tapez une adresse ou des mots-clés dans la barre d'adresse, ou choisissez un raccourci :</p>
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
<div class="small">Astuce : Ctrl+K recherche dans tout AlizéOS (apps + fichiers). Certains grands sites (Google, YouTube, GitHub…) interdisent l'affichage en cadre : utilisez ↗ pour les ouvrir dans un onglet.</div>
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
<p>Ce site bloque l'affichage dans un cadre (X-Frame-Options / frame-ancestors) : AlizéOS l'a donc ouvert dans un <strong>vrai onglet de votre navigateur</strong>.</p>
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
<div class="h">YouTube dans AlizéOS</div>
<p>YouTube interdit l'affichage de ses pages dans un cadre, mais <strong>les vidéos se lisent ici, dans l'OS</strong> : collez un lien <code>youtube.com/watch?v=…</code> ou <code>youtu.be/…</code> dans la barre d'adresse.</p>
<form id="f"><input id="q" placeholder="Rechercher une vidéo…" value="${qEsc}" autofocus><button>Rechercher</button></form>
<p class="small">Recherche via Bing (affichable dans l'OS) : <code>site:youtube.com …</code><br>
<button class="ext" id="ext">↗ Ouvrir youtube.com dans un nouvel onglet</button></p>
<script>
document.getElementById('f').addEventListener('submit', function (e) {
  e.preventDefault();
  var q = document.getElementById('q').value.trim();
  if (q) parent.postMessage({ type: 'alizeos-nav', url: 'https://www.bing.com/search?q=' + encodeURIComponent('site:youtube.com ' + q) }, '*');
});
document.getElementById('ext').addEventListener('click', function () {
  parent.postMessage({ type: 'alizeos-ext', url: 'https://www.youtube.com/' }, '*');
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
          <div class="br-blocked-msg">C'est une protection du site lui-même (X-Frame-Options / frame-ancestors), pas un bug d'AlizéOS. Ouvrez-le dans un vrai onglet :</div>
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
    load(res.type === 'internal' ? HOME_URL : res.url, true);
  }

  function activeTab() {
    return getActiveTab(tabs);
  }

  function load(url, push = true) {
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
    secEl.title = sec === 'https' ? 'Connexion sécurisée (HTTPS)' : sec === 'http' ? 'Connexion non chiffrée (HTTP)' : 'Page interne AlizéOS';
    urlEl.textContent = url === HOME_URL ? 'Page de démarrage AlizéOS' : url;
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
      if (t.url === HOME_URL) {
        const home = document.createElement('span');
        home.className = 'br-tab-icon br-tab-icon-home';
        home.textContent = '✦';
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
    if (ev.data && ev.data.type === 'alizeos-ext' && typeof ev.data.url === 'string' && /^https?:\/\//.test(ev.data.url)) {
      window.open(ev.data.url, '_blank', 'noopener');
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
