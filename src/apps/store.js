import { APPS } from '../core/apps.js';
import { allApps, unpublishApp, invalidateLoaderCache, resolvePublishedLoader, bumpDownload, buildPreviewSrcdoc, publishApp, findPublished, COMMUNITY_CATEGORY } from '../core/publisher.js';
import { loadStoreState, saveStoreState, isInstalled, canUninstall, install, uninstall, categories, searchCatalog, byCategory, featured, isGame } from '../core/store.js';
import { metaFor, SORTS, sortCatalog, isUpdateAvailable, recordInstall, recordUpdate, relatedApps, starsLabel, effectiveRating, userReviewsFor, addUserReview, seedShippedVersions } from '../core/storeMeta.js';
import { scanAppCode, levelLabel, levelClass, LEVELS } from '../core/security.js';
import { OSS_ALL, OSS_CATEGORY, ossAppDef, ossRemoteAppDef, jsdelivrEntryUrl, isRemoteEntry } from '../core/ossstore.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-store fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="st-logo">🛍️</span>
      <strong class="st-title">Store Aliz-OS</strong>
      <input class="fx-input fx-grow st-search" placeholder="Rechercher une application…" aria-label="Rechercher dans le Store">
      <select class="fx-input st-sort" aria-label="Trier par"></select>
      <button class="fe-btn st-dev" title="Créer et publier vos propres applications">👨‍💻 Espace dev</button>
      <button class="fe-btn st-refresh" title="Rafraîchir le catalogue">↻</button>
      <span class="fx-muted st-count"></span>
    </div>
    <div class="fx-toolbar st-cats"></div>
    <div class="st-body"></div>
  `;
  body.appendChild(app);

  const searchEl = app.querySelector('.st-search');
  const sortEl = app.querySelector('.st-sort');
  const countEl = app.querySelector('.st-count');
  const catsEl = app.querySelector('.st-cats');
  const bodyEl = app.querySelector('.st-body');

  for (const s of SORTS) {
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = s.label;
    sortEl.appendChild(o);
  }

  // Catalogue fusionné : apps officielles + apps publiées par l'utilisateur
  const catalog = () => allApps(winCtx.vfs, APPS);
  let state = loadStoreState(winCtx.vfs, catalog());
  const seeded = seedShippedVersions(state, catalog());
  if (seeded !== state) { state = seeded; saveStoreState(winCtx.vfs, state, catalog()); }
  let cat = 'Tous';
  let sort = 'relevance';
  let view = null; // appId affiché en détail, ou null

  function persist() {
    saveStoreState(winCtx.vfs, state, catalog());
    winCtx.changed();
    winCtx.refreshApps?.();
  }

  async function doInstall(id) {
    const def = catalog().find((a) => a.id === id);
    try {
      if (def && def.published) {
        await resolvePublishedLoader(winCtx.vfs, id);
        // garde-fou : scan de sécurité du code publié avant installation
        const scan = scanAppCode(def.code || '');
        if (scan.level === LEVELS.DANGER) {
          const top = scan.findings.slice(0, 3).map((f) => `• ${f.line ? 'ligne ' + f.line + ' : ' : ''}${f.msg}`).join('\n');
          if (!window.confirm(`🚨 Scan de sécurité : « ${def.name} » est classée « dangereuse » (score ${scan.score}/100) :\n${top}\n\nInstaller quand même ?`)) {
            winCtx.notify('Installation annulée — app signalée 🛡️', 'info');
            render(); // réactive le bouton Installer
            return;
          }
        } else if (scan.level === LEVELS.WARN) {
          winCtx.notify(`⚠️ « ${def.name} » : ${scan.totalFindings} avertissement(s) de sécurité (score ${scan.score}/100)`, 'info', 6000);
        }
        bumpDownload(winCtx.vfs, id); // stat « téléchargements » de la fiche
      } else {
        await import(`../apps/${id}.js`);
      }
      state = recordInstall(install(state, id, catalog()), id, catalog());
      persist();
      winCtx.notify(`« ${def ? def.name : id} » installée ✅ (v${metaFor(id, catalog()).version})`, 'success');
      render();
    } catch (err) {
      winCtx.notify(`Installation impossible : ${err.message}`, 'error');
      render(); // réactive le bouton Installer
    }
  }

  function doUninstall(id) {
    const def = catalog().find((a) => a.id === id);
    try {
      state = uninstall(state, id, catalog());
    } catch (err) {
      winCtx.notify(err.message, 'error');
      return;
    }
    for (const w of [...(winCtx.wm?.windows || [])]) {
      if (w.appId === id) {
        try { winCtx.closeWindow(w.id); } catch { /* déjà fermée */ }
      }
    }
    const v = { ...state.versions };
    delete v[id];
    state = { ...state, versions: v };
    persist();
    winCtx.notify(`« ${def.name} » désinstallée`, 'info');
    render();
  }

  function doUpdate(id) {
    state = recordUpdate(state, id, catalog());
    persist();
    winCtx.notify(`« ${catalog().find((a) => a.id === id)?.name} » mise à jour en v${metaFor(id, catalog()).version} 🔄`, 'success');
    render();
  }

  // Supprime complètement une app publiée (code retiré de la sauvegarde)
  function doUnpublish(id) {
    const def = catalog().find((a) => a.id === id);
    if (!def || !def.published) return;
    if (!window.confirm(`Supprimer « ${def.name} » du Store ? Son code sera retiré de votre sauvegarde.`)) return;
    unpublishApp(winCtx.vfs, id);
    invalidateLoaderCache(id);
    state = { ...state, installed: state.installed.filter((x) => x !== id), versions: { ...state.versions } };
    delete state.versions[id];
    persist();
    for (const w of [...(winCtx.wm?.windows || [])]) {
      if (w.appId === id) { try { winCtx.closeWindow(w.id); } catch { /* déjà fermée */ } }
    }
    winCtx.notify(`« ${def.name} » supprimée du Store 🗑`, 'info');
    view = null;
    render();
  }

  function starsMini(rating) {
    return `<span class="st-stars-mini" title="${rating}/5">${starsLabel(rating)}</span>`;
  }

  function card(def, installed) {
    const meta = metaFor(def.id, catalog());
    const upd = installed && isUpdateAvailable(state, def.id, catalog());
    const metaLine = meta.rating > 0
      ? `${starsMini(meta.rating)} <span class="fx-muted">${meta.rating} (${meta.ratingsCount}) · ${meta.downloads.toLocaleString('fr-FR')} dl · ${meta.sizeKb} Ko</span>`
      : `<span class="st-pub">🆕 Nouveau</span> <span class="fx-muted">${meta.downloads.toLocaleString('fr-FR')} dl · ${meta.sizeKb} Ko</span>`;
    const el = document.createElement('div');
    el.className = 'st-card';
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.innerHTML = `
      <div class="st-card-icon">${def.icon}</div>
      <div class="st-card-main fx-grow">
        <div class="st-card-name"></div>
        <div class="st-card-cat fx-muted">${isGame(def) ? '🎮 ' : ''}${def.category || ''} · v${meta.version}${def.published ? ` · <span class="st-pub">🧑‍💻 ${def.publisher || ''}</span>` : ''}${def.published && def.verified ? ' <span class="sec-verified" title="Audit automatisé Aliz-OS réussi — badge vérifié">✅</span>' : ''}${def.published && def.scan ? ` · <span class="sec-badge ${levelClass(def.scan.level)}" title="Scan de sécurité : ${levelLabel(def.scan.level)} — ${def.scan.score}/100">${def.scan.level === 'safe' ? '🛡️' : def.scan.level === 'warning' ? '⚠️' : '🚨'}${def.scan.score}</span>` : ''}</div>
        <div class="st-card-desc fx-muted"></div>
        <div class="st-card-meta">${metaLine}${upd ? ' <span class="st-maj">MAJ dispo</span>' : ''}</div>
      </div>
      <div class="st-card-actions"></div>
    `;
    el.querySelector('.st-card-name').textContent = def.name;
    el.querySelector('.st-card-desc').textContent = def.desc || def.hint || '';
    const actions = el.querySelector('.st-card-actions');
    const stop = (e) => e.stopPropagation();
    if (installed) {
      const open = document.createElement('button');
      open.className = 'fe-btn st-open' + (isGame(def) ? ' primary' : '');
      open.textContent = isGame(def) ? '▶ Jouer' : '▶ Ouvrir';
      open.addEventListener('click', (e) => { stop(e); winCtx.openApp(def.id); });
      actions.appendChild(open);
      if (upd) {
        const maj = document.createElement('button');
        maj.className = 'fe-btn st-update';
        maj.textContent = `🔄 v${meta.version}`;
        maj.addEventListener('click', (e) => { stop(e); doUpdate(def.id); });
        actions.appendChild(maj);
      }
      if (canUninstall(def.id)) {
        const del = document.createElement('button');
        del.className = 'fe-btn st-uninstall';
        del.textContent = '🗑 Désinstaller';
        del.addEventListener('click', (e) => { stop(e); doUninstall(def.id); });
        actions.appendChild(del);
      } else {
        const badge = document.createElement('span');
        badge.className = 'st-badge-core fx-muted';
        badge.textContent = 'système';
        actions.appendChild(badge);
      }
    } else {
      const btn = document.createElement('button');
      btn.className = 'fe-btn st-install' + (isGame(def) ? ' primary' : '');
      if (isGame(def)) {
        // v1.21.0 : un jeu se lance en un clic — installer PUIS jouer
        btn.textContent = '▶ Jouer';
        btn.addEventListener('click', (e) => {
          stop(e);
          btn.disabled = true; btn.textContent = '…';
          doInstall(def.id);
          setTimeout(() => {
            const st2 = loadStoreState(winCtx.vfs, catalog());
            if (isInstalled(st2, def.id)) winCtx.openApp(def.id);
          }, 800);
        });
      } else {
        btn.textContent = '⬇ Installer';
        btn.addEventListener('click', (e) => { stop(e); btn.disabled = true; btn.textContent = '…'; doInstall(def.id); });
      }
      actions.appendChild(btn);
    }
    el.addEventListener('click', () => { view = def.id; render(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { view = def.id; render(); } });
    return el;
  }

  // v1.24.0 — Store open-source : vraies apps web open-source (GitHub) installables dans l'OS
  async function doInstallOss(entry, btn) {
    const remote = isRemoteEntry(entry);
    btn.disabled = true; btn.textContent = remote ? '⏳ Épinglage…' : '⏳ Téléchargement…';
    try {
      let def;
      if (remote) {
        // app hébergée par l'auteur : on épingle l'URL (chargée ensuite dans une iframe sandboxée)
        def = ossRemoteAppDef(entry);
      } else {
        const r = await fetch(jsdelivrEntryUrl(entry));
        if (!r.ok) throw new Error(`jsDelivr HTTP ${r.status}`);
        const html = await r.text();
        if (!html || html.length < 100 || !/<html|<!doctype/i.test(html)) throw new Error('HTML invalide (entrée introuvable ?)');
        def = ossAppDef(entry, html, scanAppCode); // scan de sécurité sur le HTML téléchargé
      }
      let app = findPublished(winCtx.vfs, entry.id);
      if (!app) app = publishApp(winCtx.vfs, def);
      state = install(state, app.id, catalog());
      persist();
      bumpDownload(winCtx.vfs, app.id);
      winCtx.notify(`🌍 « ${app.name} » installée — ${entry.license}${remote ? ' · 🌐 en ligne' : ' · embarquée 📦'}`, 'success', 6000);
      render();
      setTimeout(() => winCtx.openApp(app.id), 500);
    } catch (e) {
      btn.disabled = false; btn.textContent = '⬇ Installer';
      winCtx.notify(`🌍 Échec de l’installation de « ${entry.name} » : ${e.message}`, 'error', 7000);
    }
  }

  function ossCard(entry) {
    const el = document.createElement('div');
    el.className = 'st-card st-oss-card';
    const done = isInstalled(state, entry.id);
    el.innerHTML = `
      <div class="st-card-icon">${entry.icon}</div>
      <div class="st-card-main fx-grow">
        <div class="st-card-name"></div>
        <div class="st-card-desc"></div>
        <div class="st-card-meta">🌍 open-source · <b>${entry.license}</b> · <span class="fx-muted">${isRemoteEntry(entry) ? '🌐 en ligne · ' + String(entry.url).replace(/^https?:\/\//, '').split('/')[0] : '📦 embarquée · github.com/' + entry.repo + '@' + entry.ref}</span></div>
      </div>
      <div class="st-card-actions"></div>`;
    el.querySelector('.st-card-name').textContent = entry.name;
    el.querySelector('.st-card-desc').textContent = entry.desc;
    const actions = el.querySelector('.st-card-actions');
    if (done) {
      const open = document.createElement('button');
      open.className = 'fe-btn st-open primary';
      open.textContent = '▶ Ouvrir';
      open.addEventListener('click', (e) => { e.stopPropagation(); winCtx.openApp(entry.id); });
      actions.appendChild(open);
      const del = document.createElement('button');
      del.className = 'fe-btn st-uninstall';
      del.textContent = '🗑';
      del.title = 'Désinstaller';
      del.addEventListener('click', (e) => { e.stopPropagation(); doUninstall(entry.id); });
      actions.appendChild(del);
    } else {
      const btn = document.createElement('button');
      btn.className = 'fe-btn st-install primary';
      btn.textContent = '⬇ Installer';
      btn.addEventListener('click', (e) => { e.stopPropagation(); doInstallOss(entry, btn); });
      actions.appendChild(btn);
    }
    return el;
  }

  function renderOssList(q) {
    const needle = String(q || '').trim().toLowerCase();
    const list = OSS_ALL.filter((a) => !needle || `${a.name} ${a.desc} ${a.repo || ''} ${a.url || ''} ${a.license}`.toLowerCase().includes(needle));
    const sec = document.createElement('div');
    sec.className = 'st-section-title';
    sec.textContent = `🌍 Applications open-source du web (${list.length}) — GitHub + jsDelivr, licence affichée, exécutées en sandbox`;
    bodyEl.appendChild(sec);
    const grid = document.createElement('div');
    grid.className = 'st-grid st-available-grid';
    for (const a of list) grid.appendChild(ossCard(a));
    if (!list.length) grid.innerHTML = '<div class="fx-empty">Aucune app open-source ne correspond</div>';
    bodyEl.appendChild(grid);
    const note = document.createElement('div');
    note.className = 'fx-muted';
    note.style.cssText = 'margin:10px 4px;font-size:12px';
    note.textContent = 'Règle de l’OS : seules les licences libres (MIT, ISC, BSD, Apache-2.0, CC0, GPL…) sont proposées. Le code téléchargé est audité (scan de sécurité) puis embarqué dans votre OS et tourne dans une machine virtuelle iframe (sandbox) — vos données restent chez vous.';
    bodyEl.appendChild(note);
  }

  function renderList() {
    const q = searchEl.value;
    const filtered = sortCatalog(byCategory(searchCatalog(catalog(), q), cat), sort, q, catalog());
    const installed = filtered.filter((a) => isInstalled(state, a.id));
    const available = filtered.filter((a) => !isInstalled(state, a.id));
    countEl.textContent = `${installed.length} installée(s) · ${available.length} disponible(s)`;

    catsEl.innerHTML = '';
    for (const c of [...new Set(['Tous', OSS_CATEGORY, COMMUNITY_CATEGORY, ...categories(catalog())])]) {
      const b = document.createElement('button');
      b.className = 'fe-btn st-cat' + (c === cat ? ' current' : '');
      b.textContent = c;
      b.addEventListener('click', () => { cat = c; render(); });
      catsEl.appendChild(b);
    }

    bodyEl.innerHTML = '';
    // v1.24.0 : catégorie « 🌍 Open-source » = vraies apps web open-source (GitHub, MIT/ISC…) installables
    if (cat === OSS_CATEGORY) { renderOssList(q); return; }
    // v1.21.0 : jeux publiés par la communauté mis en avant sur l'accueil
    const communityGames = catalog().filter((a) => a.published && isGame(a) && (!q || `${a.name} ${a.desc || ''} ${a.hint || ''}`.toLowerCase().includes(q.toLowerCase())));
    if (cat === 'Tous' && communityGames.length) {
      const gw = document.createElement('div');
      gw.className = 'st-featured';
      gw.innerHTML = '<div class="st-section-title">🎮 Jeux publiés par la communauté (Studio Dev)</div>';
      const grow = document.createElement('div');
      grow.className = 'st-featured-row';
      for (const g of communityGames.slice(0, 12)) grow.appendChild(card(g, isInstalled(state, g.id)));
      gw.appendChild(grow);
      bodyEl.appendChild(gw);
    }
    const feats = featured(catalog()).filter((a) => !q || `${a.name} ${a.desc}`.toLowerCase().includes(q.toLowerCase()));
    if (cat === 'Tous' && sort === 'relevance' && feats.length) {
      const fw = document.createElement('div');
      fw.className = 'st-featured';
      fw.innerHTML = '<div class="st-section-title">⭐ À la une</div>';
      const row = document.createElement('div');
      row.className = 'st-featured-row';
      for (const f of feats) row.appendChild(card(f, isInstalled(state, f.id)));
      fw.appendChild(row);
      bodyEl.appendChild(fw);
    }

    // v1.24.0 : mise en avant des apps open-source non installées sur l'accueil
    const ossLeft = OSS_ALL.filter((a) => !isInstalled(state, a.id) && (!q || `${a.name} ${a.desc}`.toLowerCase().includes(q.toLowerCase())));
    if (cat === 'Tous' && ossLeft.length) {
      const ow = document.createElement('div');
      ow.className = 'st-featured';
      ow.innerHTML = '<div class="st-section-title">🌍 Apps open-source du web (GitHub, MIT/ISC…) — installables en 1 clic</div>';
      const row = document.createElement('div');
      row.className = 'st-featured-row';
      for (const a of ossLeft.slice(0, 8)) row.appendChild(ossCard(a));
      ow.appendChild(row);
      bodyEl.appendChild(ow);
    }

    const secI = document.createElement('div');
    secI.className = 'st-section-title';
    secI.textContent = `📦 Installées (${installed.length})`;
    bodyEl.appendChild(secI);
    const gridI = document.createElement('div');
    gridI.className = 'st-grid st-installed-grid';
    for (const a of installed) gridI.appendChild(card(a, true));
    if (!installed.length) gridI.innerHTML = '<div class="fx-empty">Aucune app dans cette sélection</div>';
    bodyEl.appendChild(gridI);

    const secA = document.createElement('div');
    secA.className = 'st-section-title';
    secA.textContent = `⬇ Disponibles dans le Store (${available.length})`;
    bodyEl.appendChild(secA);
    const gridA = document.createElement('div');
    gridA.className = 'st-grid st-available-grid';
    for (const a of available) gridA.appendChild(card(a, false));
    if (!available.length) gridA.innerHTML = '<div class="fx-empty">Tout est déjà installé 🎉</div>';
    bodyEl.appendChild(gridA);
  }

  function renderDetail() {
    const def = catalog().find((a) => a.id === view);
    if (!def) { view = null; render(); return; }
    const meta = metaFor(def.id, catalog());
    const installed = isInstalled(state, def.id);
    const upd = installed && isUpdateAvailable(state, def.id, catalog());
    const uReviews = userReviewsFor(winCtx.vfs, def.id);
    const eff = effectiveRating(meta, uReviews);
    const rel = relatedApps(def.id, catalog(), 4);
    const starsLine = eff.count > 0
      ? `${starsLabel(eff.rating)} <b>${eff.rating}</b> <span class="fx-muted">(${eff.count} avis)</span>`
      : '<span class="fx-muted">Pas encore noté — soyez le premier ⭐</span>';

    bodyEl.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'st-detail';
    wrap.innerHTML = `
      <div class="fx-toolbar">
        <button class="fe-btn st-back">‹ Retour</button>
        <span class="fx-spacer"></span>
        <span class="fx-muted">${def.category} · ${meta.publisher}</span>${def.published && def.verified ? '<span class="sec-verified big">✅ Vérifié par Aliz-OS</span>' : ''}
      </div>
      <div class="st-detail-head">
        <div class="st-detail-icon">${def.icon}</div>
        <div class="fx-grow">
          <div class="st-detail-name"></div>
          <div class="st-detail-sub fx-muted"></div>
          <div class="st-detail-stars">${starsLine} · ${meta.downloads.toLocaleString('fr-FR')} téléchargements · ${meta.sizeKb} Ko</div>
          <div class="st-detail-actions"></div>
        </div>
      </div>
      <p class="st-detail-desc"></p>
      <div class="st-security"></div>
      <div class="st-section-title">🖼 Aperçu</div>
      <div class="st-shots"></div>
      <div class="st-section-title">🆕 Nouveautés (v${meta.version} · publiée le ${meta.releasedAt})${upd ? ' <span class="st-maj">mise à jour disponible</span>' : ''}</div>
      <ul class="st-changelog"></ul>
      <div class="st-section-title">💬 Avis</div>
      <div class="st-reviews"></div>
      <div class="st-review-form">
        <div class="fx-toolbar">
          <span class="fx-muted">Votre avis :</span>
          <span class="st-pick-stars"></span>
        </div>
        <textarea class="fx-input st-review-text" rows="2" maxlength="300" placeholder="Écrivez votre avis…"></textarea>
        <div class="fx-toolbar"><button class="fe-btn st-send-review">Publier l'avis</button><span class="fx-muted st-review-hint"></span></div>
      </div>
      <div class="st-section-title">👉 Vous aimerez aussi</div>
      <div class="st-grid st-related"></div>
    `;
    wrap.querySelector('.st-detail-name').textContent = def.name;
    wrap.querySelector('.st-detail-sub').textContent = `${isGame(def) ? '🎮 Jeu · ' : ''}${def.hint}`;
    wrap.querySelector('.st-detail-desc').textContent = meta.longDesc;

    // bloc sécurité : app officielle = auditée ; app publiée = scan du code (persisté ou recalculé)
    const secEl = wrap.querySelector('.st-security');
    if (!def.published) {
      secEl.innerHTML = '<div class="sec-badge sec-safe big">🛡️ App officielle Aliz-OS Labs — code audité</div>';
    } else {
      const scan = def.scan && def.scan.score !== undefined ? def.scan : scanAppCode(def.code || '');
      const full = scanAppCode(def.code || '');
      secEl.innerHTML = `
        <div class="sec-head">
          <span class="sec-badge ${levelClass(scan.level)} big">${levelLabel(scan.level)}</span>
          ${def.verified ? `<span class="sec-verified big">✅ Vérifié par Aliz-OS</span>` : ''}
          <b>Score de sécurité : ${scan.score}/100</b>
          <span class="fx-muted">scanné le ${scan.at || '—'} · ${scan.findings || full.totalFindings} signalement(s) · éditeur : ${def.publisher || 'Moi'}</span>
        </div>
        ${def.verified ? `<div class="fx-muted">✅ Audit automatisé Aliz-OS réussi le ${def.verified.at} — score ${def.verified.score}/100, aucun signalement grave. Badge « vérifié » attribué.</div>` : ''}
        <div class="dev-scan-bar"><div class="dev-scan-bar-fill ${levelClass(scan.level)}" style="width:${scan.score}%"></div></div>
        ${full.totalFindings ? `<details class="sec-report"><summary>🔍 Voir le rapport de scan (${full.totalFindings} signalements)</summary><div class="dev-scan-findings">${full.findings.slice(0, 12).map((f) => `<div class="dev-scan-finding sev-${f.severity}">${f.line ? 'ligne ' + f.line + ' — ' : ''}${f.msg}</div>`).join('')}</div></details>` : '<div class="fx-muted">Aucun pattern à risque détecté.</div>'}
      `;
    }
    wrap.querySelector('.st-back').addEventListener('click', () => { view = null; render(); });

    // actions
    const actions = wrap.querySelector('.st-detail-actions');
    if (installed) {
      const open = document.createElement('button');
      open.className = 'fe-btn st-open' + (isGame(def) ? ' primary' : '');
      open.textContent = isGame(def) ? '▶ Jouer maintenant' : '▶ Ouvrir';
      open.addEventListener('click', () => winCtx.openApp(def.id));
      actions.appendChild(open);
      if (upd) {
        const maj = document.createElement('button');
        maj.className = 'fe-btn st-update';
        maj.textContent = `🔄 Mettre à jour (v${meta.version})`;
        maj.addEventListener('click', () => doUpdate(def.id));
        actions.appendChild(maj);
      }
      if (canUninstall(def.id)) {
        const del = document.createElement('button');
        del.className = 'fe-btn st-uninstall';
        del.textContent = '🗑 Désinstaller';
        del.addEventListener('click', () => doUninstall(def.id));
        actions.appendChild(del);
      }
    } else {
      const btn = document.createElement('button');
      btn.className = 'fe-btn st-install';
      btn.textContent = `⬇ Installer (v${meta.version}, ${meta.sizeKb} Ko)`;
      btn.addEventListener('click', () => { btn.disabled = true; doInstall(def.id); });
      actions.appendChild(btn);
    }
    if (def.published) {
      const del = document.createElement('button');
      del.className = 'fe-btn st-uninstall dev-del';
      del.textContent = '🗑 Supprimer du Store';
      del.title = 'Retire définitivement cette app publiée (code inclus)';
      del.addEventListener('click', () => doUnpublish(def.id));
      actions.appendChild(del);
    }

    // aperçu : app publiée -> 1 panneau LIVE (iframe sandboxé) + panneaux stylisés ; sinon 3 panneaux
    const shots = wrap.querySelector('.st-shots');
    const tints = ['rgba(124,108,255,.35)', 'rgba(34,211,238,.3)', 'rgba(244,114,182,.3)'];
    let shotCount = 3;
    if (def.published && def.code) {
      shotCount = 2;
      const live = document.createElement('div');
      live.className = 'st-shot st-shot-live';
      live.innerHTML = `<span class="st-shot-ic">${def.icon}</span><span class="st-shot-name"></span><span class="st-live-badge">▶ EN DIRECT</span>`;
      live.querySelector('.st-shot-name').textContent = `${def.name} — aperçu live`;
      const ifr = document.createElement('iframe');
      ifr.className = 'st-shot-frame';
      ifr.setAttribute('sandbox', 'allow-scripts');
      ifr.title = `Aperçu en direct de ${def.name}`;
      ifr.srcdoc = buildPreviewSrcdoc(def.code);
      live.appendChild(ifr);
      shots.appendChild(live);
    }
    for (let i = 0; i < shotCount; i++) {
      const s = document.createElement('div');
      s.className = 'st-shot';
      s.style.background = `linear-gradient(135deg, ${tints[i]}, rgba(11,14,26,.9))`;
      s.innerHTML = `<span class="st-shot-ic">${def.icon}</span><span class="st-shot-name"></span>`;
      s.querySelector('.st-shot-name').textContent = `${def.name} — écran ${i + 1}`;
      shots.appendChild(s);
    }

    // changelog
    const cl = wrap.querySelector('.st-changelog');
    for (const c of meta.changelog) {
      const li = document.createElement('li');
      li.textContent = c;
      cl.appendChild(li);
    }

    // avis
    const revEl = wrap.querySelector('.st-reviews');
    const all = [...uReviews, ...meta.reviews];
    if (!all.length) revEl.innerHTML = '<div class="fx-empty">Soyez le premier à donner votre avis !</div>';
    for (const r of all) {
      const d = document.createElement('div');
      d.className = 'st-review';
      d.innerHTML = `<div class="st-review-head"><b class="st-review-user"></b><span class="st-stars">${starsLabel(r.stars)}</span><span class="fx-muted st-review-date">${r.date}</span></div><div class="st-review-body"></div>`;
      d.querySelector('.st-review-user').textContent = r.user;
      d.querySelector('.st-review-body').textContent = r.text;
      revEl.appendChild(d);
    }

    // formulaire d'avis
    let picked = 5;
    const pickStars = wrap.querySelector('.st-pick-stars');
    function renderPick() {
      pickStars.innerHTML = '';
      for (let i = 1; i <= 5; i++) {
        const b = document.createElement('button');
        b.className = 'st-star-btn' + (i <= picked ? ' on' : '');
        b.textContent = '★';
        b.addEventListener('click', () => { picked = i; renderPick(); });
        pickStars.appendChild(b);
      }
    }
    renderPick();
    wrap.querySelector('.st-send-review').addEventListener('click', () => {
      const text = wrap.querySelector('.st-review-form .st-review-text').value.trim();
      if (!text) { winCtx.notify('Écrivez d\u2019abord un avis', 'error'); return; }
      addUserReview(winCtx.vfs, def.id, picked, text, winCtx.settings?.userName || 'Moi');
      winCtx.changed();
      winCtx.notify('Avis publié ⭐', 'success');
      render();
    });

    // recommandations
    const relEl = wrap.querySelector('.st-related');
    for (const r of rel) {
      const m = metaFor(r.id, catalog());
      const mini = document.createElement('div');
      mini.className = 'st-card st-mini';
      mini.setAttribute('role', 'button');
      mini.tabIndex = 0;
      mini.innerHTML = `<div class="st-card-icon">${r.icon}</div><div class="st-card-main fx-grow"><div class="st-card-name"></div><div class="st-card-meta">${starsMini(m.rating)} <span class="fx-muted">${m.rating}</span></div></div>`;
      mini.querySelector('.st-card-name').textContent = r.name;
      const go = () => { view = r.id; render(); };
      mini.addEventListener('click', go);
      mini.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      relEl.appendChild(mini);
    }

    bodyEl.appendChild(wrap);
  }

  function render() {
    bodyEl.scrollTop = 0;
    state = loadStoreState(winCtx.vfs, catalog()); // recharge : apps publiées / install changeant ailleurs
    if (view) renderDetail();
    else renderList();
  }

  searchEl.addEventListener('input', () => { view = null; render(); });
  sortEl.addEventListener('change', () => { sort = sortEl.value; view = null; render(); });
  app.querySelector('.st-dev').addEventListener('click', () => winCtx.openApp('devstudio'));
  app.querySelector('.st-refresh').addEventListener('click', () => render());
  render();
}
