// Aliz-OS v1.24.0 — 🧩 Compatibilité : fait tourner les VRAIS jeux/apps existants dans l'OS.
// - .swf (Adobe Flash)  → émulateur Ruffle (WASM) dans une machine virtuelle sandboxée
// - .exe/.com MS-DOS + bundles .jsdos → js-dos (DOSBox WASM), bundle construit à la volée
// - .apk Android      → rapport d'analyse (permissions, manifeste) + extraction app web hybride
// - .exe Windows PE, .dmg, .msi, .iso, ROM consoles, .jar Java → rapport d'audit (jamais exécutés)
import { readFile, writeFile, exists, mkdir, joinPath } from '../core/vfs.js';
import { walkFiles } from '../core/datastore.js';
import { parseZip, extractEntry, buildZipStored, parseUsesSdk, analyzePermissions, compatReport } from '../core/apk.js';
import { analyzeBinary, analyzePe } from '../core/binfmt.js';
import {
  detectCompat, planFor, classifyZipEntries, CATALOG, sanitizeCatalog, RUNNERS,
  CANDIDATE_EXTS, bytesToLatin1, latin1ToBytes, buildDosBundle, makeDemoSwf, BUNDLED,
} from '../core/compat.js';

const RUFFLE_CDN = RUNNERS.ruffle.cdn;
// js-dos v7 charge wdosbox.js/wasm RELATIVEMENT à l'URL de la page : on sert donc
// js-dos depuis vendor/ (même origine) et wdosbox.* depuis la racine du site.
const JSDOS_CDN = RUNNERS.jsdos.vendor || RUNNERS.jsdos.cdn;

function ruffleDoc(gameUrl) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#000;overflow:hidden}
#p{width:100%;height:100%}#err{position:fixed;inset:auto 0 0 0;background:#2a1020;color:#ffd7e0;
font:13px system-ui;padding:10px;text-align:center}
</style></head><body><div id="p"></div>
<div id="err" hidden>⚠️ Émulateur Flash (Ruffle) indisponible — connexion Internet requise pour le charger une fois, ou réessayez.</div>
<script src="${RUFFLE_CDN}" onerror="document.getElementById('err').hidden=false"><\/script>
<script>
window.addEventListener('load', function () {
  try {
    window.RufflePlayer = window.RufflePlayer || {};
    var ruffle = window.RufflePlayer.newest();
    var player = ruffle.createPlayer();
    player.style.width = '100%'; player.style.height = '100%';
    document.getElementById('p').appendChild(player);
    player.load(${JSON.stringify(gameUrl)});
  } catch (e) { document.getElementById('err').hidden = false; }
});
<\/script></body></html>`;
}

function jsdosDoc(gameUrl) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#000;overflow:hidden}
#dos{width:100%;height:100%}#err{position:fixed;inset:auto 0 0 0;background:#2a1020;color:#ffd7e0;
font:13px system-ui;padding:10px;text-align:center}
</style></head><body><div id="dos"></div>
<div id="err" hidden>⚠️ Émulateur DOS (js-dos) indisponible — connexion Internet requise pour le charger une fois, ou réessayez.</div>
<script src="${JSDOS_CDN}" onerror="document.getElementById('err').hidden=false"><\/script>
<script>
window.addEventListener('load', function () {
  try {
    var d = Dos(document.getElementById('dos'));
    Promise.resolve(d).then(function (ci) { ci.run(${JSON.stringify(gameUrl)}); });
  } catch (e) { document.getElementById('err').hidden = false; }
});
<\/script></body></html>`;
}

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-compat fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="fx-title">🧩 Compatibilité</span>
      <span class="fx-spacer"></span>
      <button class="fe-btn cp-tab active" data-tab="catalog">🗂️ Catalogue</button>
      <button class="fe-btn cp-tab" data-tab="files">📁 Mes fichiers</button>
      <button class="fe-btn cp-tab" data-tab="sessions">🖥️ Machines <span class="cp-badge" hidden></span></button>
      <button class="fe-btn cp-import" title="Importer un fichier binaire (.swf/.exe/.apk/…)">⬆️ Importer</button>
    </div>
    <div class="cp-body">
      <section class="cp-pane cp-catalog active"></section>
      <section class="cp-pane cp-files">
        <div class="cp-drop">⬇️ Glissez-déposez un vrai fichier ici (.swf · .exe DOS/Windows · .apk · .jar · .iso · .rom…)</div>
        <div class="fx-toolbar"><b class="fx-muted">Fichiers de votre disque virtuel :</b>
          <button class="fe-btn cp-demo" title="Générer un mini SWF de test">🧪 Démo SWF</button></div>
        <div class="cp-filelist fx-list"></div>
      </section>
      <section class="cp-pane cp-sessions">
        <p class="fx-muted cp-sesshint">Machines virtuelles en cours d’exécution (Ruffle / js-dos). Chaque session tourne dans un bac à sable (iframe sandboxée) : le jeu ne voit ni vos fichiers ni le reste de l’OS.</p>
        <div class="cp-sesslist fx-list"></div>
      </section>
    </div>
    <div class="cp-analysis" hidden>
      <div class="fx-toolbar"><b class="cp-a-title"></b><span class="cp-a-badge fe-btn"></span><span class="fx-spacer"></span>
        <button class="st-btn primary cp-a-run" hidden>▶ Lancer</button>
        <button class="st-btn cp-a-save" title="Garder le fichier binaire dans /Téléchargements">💾 Garder dans /Téléchargements</button>
        <button class="st-btn cp-a-close">✕</button></div>
      <div class="cp-a-label fx-muted"></div>
      <p class="cp-a-expl"></p>
      <pre class="cp-a-report"></pre>
    </div>
    <div class="cp-stage" hidden>
      <div class="cp-stage-bar"><b class="cp-stage-title"></b><span class="fx-spacer"></span>
        <button class="fe-btn cp-full" title="Plein écran">⛶</button>
        <button class="fe-btn cp-quit" title="Quitter la machine virtuelle">✕ Quitter</button></div>
      <iframe class="cp-frame" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-downloads" referrerpolicy="no-referrer"></iframe>
    </div>
  `;
  body.appendChild(app);

  const $ = (s, r = app) => r.querySelector(s);
  const $$ = (s, r = app) => [...r.querySelectorAll(s)];
  const catalog = sanitizeCatalog(CATALOG);
  const sessions = []; // {id, title, blobs:[], iframe}
  let current = null;
  let seq = 0;
  let pending = null; // {name, bytes, files?, entry?}

  // ---------- onglets ----------
  $$('.cp-tab').forEach((b) => b.addEventListener('click', () => {
    $$('.cp-tab').forEach((x) => x.classList.toggle('active', x === b));
    $$('.cp-pane').forEach((p) => p.classList.remove('active'));
    $(`.cp-pane.cp-${b.dataset.tab}`).classList.add('active');
  }));

  // ---------- catalogue ----------
  function renderCatalog() {
    const pane = $('.cp-catalog');
    pane.innerHTML = '';
    // 🎁 bibliothèque intégrée (fournie avec l'OS, hors-ligne)
    if (BUNDLED.length) {
      const h = document.createElement('h3');
      h.className = 'cp-bundled-h';
      h.textContent = '🎁 Bibliothèque intégrée — fournie avec l’OS (hors-ligne)';
      pane.appendChild(h);
    }
    for (const c of BUNDLED) {
      const card = document.createElement('div');
      card.className = 'cp-card cp-bundled';
      card.innerHTML = `
        <div class="cp-card-ico">${c.type === 'jeu' ? '🎮' : '📱'}</div>
        <div class="cp-card-main">
          <b>${c.title}</b>
          <span class="fx-muted">${c.author} · ${c.year} · 📦 dans l’OS</span>
          <span class="cp-card-note">${c.note}</span>
          <span class="cp-card-badge">${RUNNERS[c.runner].label} · Licence : ${c.license}</span>
        </div>
        <div class="cp-card-act"></div>`;
      const b = document.createElement('button');
      b.className = 'st-btn primary';
      b.textContent = '▶ Lancer';
      b.addEventListener('click', () => launchBundled(c));
      $('.cp-card-act', card).appendChild(b);
      pane.appendChild(card);
    }
    const h2 = document.createElement('h3');
    h2.className = 'cp-bundled-h';
    h2.textContent = '🗂️ Catalogue — vrais jeux & applications existants';
    pane.appendChild(h2);
    for (const c of catalog) {
      const card = document.createElement('div');
      card.className = 'cp-card';
      card.innerHTML = `
        <div class="cp-card-ico">${c.type === 'jeu' ? '🎮' : '📱'}</div>
        <div class="cp-card-main">
          <b>${c.title}</b>
          <span class="fx-muted">${c.author}${c.year ? ' · ' + c.year : ''}${c.sizeHint ? ' · ' + c.sizeHint : ''}</span>
          <span class="cp-card-note">${c.note}</span>
          <span class="cp-card-badge">${RUNNERS[c.runner].label}</span>
        </div>
        <div class="cp-card-act"></div>`;
      const act = $('.cp-card-act', card);
      if (c.get === 'url') {
        const b = document.createElement('button');
        b.className = 'st-btn primary';
        b.textContent = '▶ Lancer';
        b.addEventListener('click', () => launchFromUrl(c));
        act.appendChild(b);
      } else {
        const b = document.createElement('button');
        b.className = 'st-btn';
        b.textContent = '📂 Choisir le fichier…';
        b.addEventListener('click', () => pickFile(c));
        act.appendChild(b);
      }
      pane.appendChild(card);
    }
  }

  async function fetchBytes(url) {
    const r = await fetch(url, { referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error(`HTTP ${r.status} pour ${url}`);
    return new Uint8Array(await r.arrayBuffer());
  }

  // lance un jeu de la bibliothèque intégrée : fichiers servis par le site (./jeux/...), hors-ligne
  async function launchBundled(entry) {
    winCtx.notify(`📦 Lancement depuis la bibliothèque intégrée : « ${entry.title} »…`, 'info');
    try {
      const files = [];
      for (const rel of entry.files) {
        const r = await fetch('./' + rel); // même origine — aucun CDN externe
        if (!r.ok) throw new Error(`HTTP ${r.status} pour ./${rel}`);
        const bytes = new Uint8Array(await r.arrayBuffer());
        files.push({ name: rel.split('/').pop(), bytes });
      }
      const first = files[0];
      const plan = planFor(first.name, first.bytes, zipEntriesOf(first.name, first.bytes));
      pending = { name: first.name, bytes: first.bytes, files, entry, plan };
      showAnalysis(pending);
    } catch (err) {
      winCtx.notify(`Bibliothèque intégrée illisible : ${err.message}`, 'error');
    }
  }

  async function launchFromUrl(entry) {
    winCtx.notify(`⬇️ Téléchargement de « ${entry.title} »…`, 'info');
    try {
      const files = [];
      for (const u of entry.urls) {
        const name = decodeURIComponent(u.split('/').pop().split('?')[0]);
        const bytes = await fetchBytes(u);
        files.push({ name, bytes });
        winCtx.notify(`⬇️ ${name} reçu (${bytes.length} o)`, 'info');
      }
      const first = files[0];
      const plan = planFor(first.name, first.bytes, zipEntriesOf(first.name, first.bytes));
      pending = { name: first.name, bytes: first.bytes, files, entry, plan };
      showAnalysis(pending);
    } catch (err) {
      winCtx.notify(`Téléchargement impossible : ${err.message}`, 'error');
    }
  }

  function pickFile(entry) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = entry.accept || '*/*';
    input.multiple = entry.format === 'dos'; // ex. WOLF3D.EXE + .WL1 ensemble
    input.onchange = async () => {
      const list = [...(input.files || [])];
      if (!list.length) return;
      const files = [];
      for (const f of list) files.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
      const first = files[0];
      const plan = planFor(first.name, first.bytes, zipEntriesOf(first.name, first.bytes));
      pending = { name: first.name, bytes: first.bytes, files, entry, plan };
      showAnalysis(pending);
    };
    input.click();
  }

  function zipEntriesOf(name, bytes) {
    try {
      const det = detectCompat(name, bytes);
      if (['zip', 'apk', 'jar', 'jsdos'].includes(det.format)) return parseZip(bytes).map((e) => e.name);
    } catch { /* pas un zip lisible */ }
    return null;
  }

  // ---------- analyse / rapport ----------
  async function reportLines(p) {
    const lines = [];
    lines.push(`Fichier : ${p.name}  (${p.bytes.length} o)`);
    lines.push(`Format détecté : ${p.plan.label} — ${p.plan.detail}`);
    lines.push(`Runner : ${RUNNERS[p.plan.runner].label}`);
    lines.push('');
    lines.push(p.plan.explanation);
    lines.push('');
    try {
      if (['zip', 'apk', 'jar', 'jsdos'].includes(p.plan.format)) {
        const entries = parseZip(p.bytes);
        lines.push(`ZIP : ${entries.length} entrée(s)`);
        lines.push(...entries.slice(0, 25).map((e) => `  • ${e.name} (${e.size} o)`));
        if (entries.length > 25) lines.push(`  … et ${entries.length - 25} autre(s)`);
        if (p.plan.format === 'apk') {
          const man = entries.find((e) => e.name === 'AndroidManifest.xml');
          if (man) {
            const mb = await extractEntry(p.bytes, man);
            const sdk = parseUsesSdk(mb);
            lines.push(`Manifeste : minSdk=${sdk.minSdk} targetSdk=${sdk.targetSdk}`);
            const perms = analyzePermissions(mb);
            lines.push(`Permissions (${perms.length}) : ${perms.slice(0, 12).join(', ') || 'aucune'}`);
            lines.push(`Compatibilité : ${compatReport(sdk.minSdk, sdk.targetSdk)}`);
            const www = entries.find((e) => /^assets\/www\/index\.html$/i.test(e.name));
            lines.push(www ? '🌐 App web hybride détectée (assets/www/index.html) — extractible en app Aliz-OS.' : 'App native Android (pas de assets/www) : rapport seul.');
          }
        }
      } else if (p.plan.format === 'pe') {
        const pe = analyzePe(p.bytes);
        lines.push(`PE : machine=${pe.machine || '?'} subsystem=${pe.subsystem || '?'} sections=${(pe.sections || []).length}`);
        if (pe.imports) lines.push(`Imports (${pe.imports.length}) : ${pe.imports.slice(0, 10).join(', ')}`);
      }
      const audit = analyzeBinary(p.name, p.bytes);
      lines.push('');
      lines.push(`Verdict : ${audit.verdict}`);
      for (const f of audit.findings || []) lines.push(`  [${f.severity}] ${f.msg}`);
      lines.push(`Score de sécurité : ${audit.score}/100 (${audit.level})`);
    } catch (err) {
      lines.push(`(détail d’analyse indisponible : ${err.message})`);
    }
    return lines.join('\n');
  }

  function showAnalysis(p) {
    const box = $('.cp-analysis');
    box.hidden = false;
    $('.cp-a-title', box).textContent = p.name;
    const badge = $('.cp-a-badge', box);
    badge.textContent = RUNNERS[p.plan.runner].label;
    $('.cp-a-label', box).textContent = `${p.plan.label} — ${p.plan.detail}`;
    $('.cp-a-expl', box).textContent = p.plan.explanation;
    const runBtn = $('.cp-a-run', box);
    runBtn.hidden = !p.plan.canRun;
    runBtn.onclick = () => { runPending(); };
    $('.cp-a-save', box).onclick = () => savePending();
    $('.cp-a-close', box).onclick = () => { box.hidden = true; pending = null; };
    $('.cp-a-report', box).textContent = 'Analyse…';
    reportLines(p).then((t) => { if (pending === p) $('.cp-a-report', box).textContent = t; });
  }

  function savePending() {
    if (!pending) return;
    try {
      const dir = '/Téléchargements';
      if (!exists(winCtx.vfs, dir)) mkdir(winCtx.vfs, dir, { recursive: true });
      writeFile(winCtx.vfs, joinPath(dir, pending.name), bytesToLatin1(pending.bytes));
      winCtx.emit && winCtx.emit('file-created', { path: joinPath(dir, pending.name) });
      winCtx.changed();
      winCtx.notify(`💾 ${pending.name} gardé dans ${dir} (binaire latin1, fidèle)`, 'success');
    } catch (err) {
      winCtx.notify(`Sauvegarde impossible : ${err.message}`, 'error');
    }
  }

  // ---------- exécution dans une machine virtuelle ----------
  function runPending() {
    const p = pending;
    if (!p || !p.plan.canRun) return;
    let blobs = [];
    let srcdoc;
    let title = p.entry ? p.entry.title : p.name;
    if (p.plan.runner === 'ruffle') {
      const url = URL.createObjectURL(new Blob([p.bytes], { type: 'application/x-shockwave-flash' }));
      blobs.push(url);
      srcdoc = ruffleDoc(url);
    } else if (p.plan.runner === 'jsdos') {
      let blobBytes;
      if (p.plan.format === 'jsdos') {
        blobBytes = p.bytes; // bundle prêt à l'emploi
      } else {
        // binaire(s) MS-DOS → bundle construit à la volée
        const files = p.files && p.files.length ? p.files : [{ name: p.name, bytes: p.bytes }];
        const main = (p.entry && p.entry.bundleMain) || p.name;
        blobBytes = buildZipStored(buildDosBundle(files.map((f) => ({ name: f.name, data: f.bytes })), main));
      }
      const url = URL.createObjectURL(new Blob([blobBytes], { type: 'application/zip' }));
      blobs.push(url);
      srcdoc = jsdosDoc(url);
    } else if (p.plan.runner === 'apk') {
      winCtx.notify('📱 APK analysé (voir rapport) — l’app web hybride, si présente, peut être extraite depuis l’Explorateur.', 'info');
      return;
    } else {
      winCtx.notify('Ce format ne peut pas être exécuté ici — voir le rapport.', 'warning');
      return;
    }
    openSession(title, srcdoc, blobs);
    $('.cp-analysis').hidden = true;
  }

  function openSession(title, srcdoc, blobs) {
    const stage = $('.cp-stage');
    const frame = $('.cp-frame');
    $('.cp-stage-title').textContent = `🖥️ ${title}`;
    frame.srcdoc = srcdoc;
    stage.hidden = false;
    const s = { id: ++seq, title, blobs, frame };
    sessions.push(s);
    current = s;
    renderSessions();
    winCtx.notify(`🖥️ Machine virtuelle lancée : ${title}`, 'success');
  }

  function renderSessions() {
    const list = $('.cp-sesslist');
    list.innerHTML = '';
    const badge = $('.cp-badge');
    badge.hidden = sessions.length === 0;
    badge.textContent = String(sessions.length);
    if (!sessions.length) {
      list.innerHTML = '<p class="fx-muted">Aucune machine virtuelle en cours. Lancez un jeu du catalogue !</p>';
      return;
    }
    for (const s of sessions) {
      const row = document.createElement('div');
      row.className = 'fx-row cp-sess';
      row.innerHTML = `<span>🖥️ <b></b></span><span class="fx-spacer"></span>
        <button class="fe-btn cp-sess-view">👁 Voir</button>
        <button class="fe-btn cp-sess-stop">✕ Arrêter</button>`;
      $('b', row).textContent = s.title;
      $('.cp-sess-view', row).onclick = () => {
        current = s;
        $('.cp-stage-title').textContent = `🖥️ ${s.title}`;
        $('.cp-stage').hidden = false;
      };
      $('.cp-sess-stop', row).onclick = () => stopSession(s.id);
      list.appendChild(row);
    }
  }

  function stopSession(id) {
    const i = sessions.findIndex((s) => s.id === id);
    if (i < 0) return;
    const s = sessions[i];
    sessions.splice(i, 1);
    for (const u of s.blobs) { try { URL.revokeObjectURL(u); } catch {} }
    if (current === s) {
      current = sessions[sessions.length - 1] || null;
      if (!current) $('.cp-stage').hidden = true;
    }
    renderSessions();
  }

  $('.cp-quit').addEventListener('click', () => { if (current) stopSession(current.id); });
  $('.cp-full').addEventListener('click', () => {
    const f = $('.cp-frame');
    if (f.requestFullscreen) f.requestFullscreen().catch(() => {});
  });

  // ---------- mes fichiers ----------
  function renderFileList() {
    const list = $('.cp-filelist');
    list.innerHTML = '';
    const files = walkFiles(winCtx.vfs, '/').filter((f) => CANDIDATE_EXTS.includes((f.path.slice(f.path.lastIndexOf('.')) || '').toLowerCase()));
    if (!files.length) {
      list.innerHTML = '<p class="fx-muted">Aucun fichier exécutable/jeu dans le disque virtuel — importez-en un (⬆️) ou glissez-le ici.</p>';
      return;
    }
    for (const f of files.slice(0, 60)) {
      const row = document.createElement('button');
      row.className = 'fx-row cp-file';
      row.innerHTML = `<span>📄 <b></b></span><span class="fx-muted">${f.size} o</span><span class="fx-spacer"></span><span class="fe-btn">Analyser ▶</span>`;
      $('b', row).textContent = f.path;
      row.onclick = () => {
        try {
          const bytes = latin1ToBytes(readFile(winCtx.vfs, f.path));
          const name = f.path.split('/').pop();
          const plan = planFor(name, bytes, zipEntriesOf(name, bytes));
          pending = { name, bytes, plan };
          showAnalysis(pending);
        } catch (err) {
          winCtx.notify(`Lecture impossible : ${err.message}`, 'error');
        }
      };
      list.appendChild(row);
    }
  }

  async function importFile(file) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const dir = '/Téléchargements';
      if (!exists(winCtx.vfs, dir)) mkdir(winCtx.vfs, dir, { recursive: true });
      const path = joinPath(dir, file.name);
      writeFile(winCtx.vfs, path, bytesToLatin1(bytes)); // binaire fidèle (latin1), contrairement à readAsText
      winCtx.emit && winCtx.emit('file-created', { path });
      winCtx.changed();
      winCtx.notify(`⬆️ ${file.name} importé en binaire dans ${dir}`, 'success');
      renderFileList();
      const plan = planFor(file.name, bytes, zipEntriesOf(file.name, bytes));
      pending = { name: file.name, bytes, plan };
      showAnalysis(pending);
    } catch (err) {
      winCtx.notify(`Import impossible : ${err.message}`, 'error');
    }
  }

  $('.cp-import').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => { if (input.files && input.files[0]) importFile(input.files[0]); };
    input.click();
  });

  const drop = $('.cp-drop');
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) importFile(f);
  });

  $('.cp-demo').addEventListener('click', () => {
    const bytes = makeDemoSwf();
    const plan = planFor('demo.swf', bytes);
    pending = { name: 'demo.swf (généré)', bytes, plan };
    showAnalysis(pending);
  });

  renderCatalog();
  renderFileList();
  renderSessions();

  return function cleanup() {
    for (const s of [...sessions]) stopSession(s.id);
  };
}
