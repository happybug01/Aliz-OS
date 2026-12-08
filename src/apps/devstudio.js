import { APPS } from '../core/apps.js';
import {
  COMMUNITY_CATEGORY, publishApp, updatePublishedApp, unpublishApp, loadPublished,
  validateAppSource, lintAppSource, compileAppSource, addRuntimeApp, invalidateLoaderCache, allApps,
  highlightJS, buildPreviewSrcdoc, exportApp, importAppPackage, slugify
} from '../core/publisher.js';
import { loadStoreState, saveStoreState, install, isInstalled, categories } from '../core/store.js';
import { downloadTextFile } from '../ui/saveui.js';
import { scanAppCode, levelLabel, levelClass, LEVELS, isVerifiedScan, computeScore } from '../core/security.js';
import { parseApk, buildHybridAppCode, PERMISSION_RISKS } from '../core/apk.js';
import { analyzeBinary, detectFormat, BINARY_EXTENSIONS } from '../core/binfmt.js';
import { IMPORT_FORMATS, runImportTest } from '../core/samples.js';
import { mkdir, writeFile } from '../core/vfs.js';

// ---- Modèles d'apps (pas de backticks imbriqués : concaténation) ----
function tpl(lines) { return lines.join('\n'); }

export const APP_TEMPLATE = tpl([
  '// Application Aliz-OS — exportez OBLIGATOIREMENT :',
  '//   export function mount(body, winCtx) { ... }',
  '// winCtx : notify(msg, type), setTitle(t), close(), openApp(id),',
  '//   changed() (déclenche la sauvegarde), settings, vfs, wm, clipboard',
  'export function mount(body, winCtx) {',
  "  body.innerHTML = '<div style=\"padding:18px\">' +",
  "    '<h2 style=\"margin:0 0 6px\">👋 Bonjour depuis mon app !</h2>' +",
  "    '<p>Compteur de clics : <button class=\"fe-btn\" id=\"c\">0</button></p>' +",
  "    '<p class=\"fx-muted\">Éditez ce code dans le Studio Dev, puis publiez 🚀</p>' +",
  "    '</div>';",
  '  let n = 0;',
  "  body.querySelector('#c').addEventListener('click', (e) => { n++; e.target.textContent = n; });",
  '}'
]);

export const TEMPLATES = [
  {
    id: 'jeu-clic', kind: 'game', name: '🎮 Clic express (cibles, 20 s)', icon: '🎯',
    code: tpl([
      'export function mount(body, winCtx) {',
      "  body.innerHTML = '<div style=\"padding:10px;text-align:center\">' +",
      "    '<div>Score : <b id=\"s\">0</b> · Record : <b id=\"b\">0</b> · Temps : <b id=\"t\">20</b>s — cliquez les cibles ! <button class=\"fe-btn\" id=\"go\">▶ Jouer</button></div>' +",
      "    '<canvas id=\"cv\" width=\"440\" height=\"300\" style=\"border:1px solid #333;border-radius:10px;background:#0b0e1a;touch-action:none\"></canvas></div>';",
      '  const cv = body.querySelector("#cv"), ctx = cv.getContext("2d");',
      '  let score = 0, left = 20000, raf = 0, tgt = null, running = false, last = 0;',
      '  const bestEl = body.querySelector("#b");',
      '  let best = Number(localStorage.getItem("jeu-clic-best") || 0); bestEl.textContent = best;',
      '  function draw() {',
      '    ctx.fillStyle = "#0b0e1a"; ctx.fillRect(0, 0, cv.width, cv.height);',
      '    if (tgt) { ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(tgt.x, tgt.y, tgt.r, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(tgt.x, tgt.y, tgt.r * 0.5, 0, 7); ctx.fill(); }',
      '  }',
      '  function loop(ts) {',
      '    if (!running) return;',
      '    const dt = Math.min(100, ts - last); last = ts; left -= dt;',
      '    body.querySelector("#t").textContent = Math.max(0, Math.ceil(left / 1000));',
      '    if (left <= 0) { running = false; if (score > best) { best = score; localStorage.setItem("jeu-clic-best", String(best)); bestEl.textContent = best; } body.querySelector("#go").hidden = false; draw(); return; }',
      '    if (tgt && ts - tgt.at > 900) tgt = null;',
      '    if (!tgt) { const r = 24; tgt = { x: r + Math.random() * (cv.width - 2 * r), y: r + Math.random() * (cv.height - 2 * r), r, at: ts }; }',
      '    draw(); raf = requestAnimationFrame(loop);',
      '  }',
      '  cv.addEventListener("pointerdown", (e) => {',
      '    if (!running || !tgt) return;',
      '    const r = cv.getBoundingClientRect();',
      '    const x = (e.clientX - r.left) * (cv.width / r.width), y = (e.clientY - r.top) * (cv.height / r.height);',
      '    if (Math.hypot(x - tgt.x, y - tgt.y) <= tgt.r) { score++; body.querySelector("#s").textContent = score; tgt = null; }',
      '  });',
      '  body.querySelector("#go").addEventListener("click", () => { score = 0; left = 20000; body.querySelector("#s").textContent = "0"; body.querySelector("#go").hidden = true; running = true; last = performance.now(); tgt = null; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); });',
      '  draw();',
      '  return () => { running = false; cancelAnimationFrame(raf); };',
      '}'
    ])
  },
  {
    id: 'jeu-snake', kind: 'game', name: '🐍 Mini Snake', icon: '🐍',
    code: tpl([
      'export function mount(body, winCtx) {',
      "  body.innerHTML = '<div style=\"padding:10px;text-align:center\">' +",
      "    '<div>Score : <b id=\"s\">0</b> · Flèches/ZQSD · Espace = pause · <button class=\"fe-btn\" id=\"go\">▶ Jouer</button></div>' +",
      "    '<canvas id=\"cv\" width=\"360\" height=\"360\" style=\"border:1px solid #333;border-radius:10px;background:#0b0e1a\"></canvas></div>';",
      '  const cv = body.querySelector("#cv"), ctx = cv.getContext("2d");',
      '  const N = 18, C = cv.width / N;',
      '  let snake, dir, queue, food, score, acc, last, running, paused, raf;',
      '  function place() { let p; do { p = { x: (Math.random() * N) | 0, y: (Math.random() * N) | 0 }; } while (snake.some((s) => s.x === p.x && s.y === p.y)); return p; }',
      '  function newGame() { snake = [{ x: 9, y: 9 }, { x: 8, y: 9 }, { x: 7, y: 9 }]; dir = { x: 1, y: 0 }; queue = []; score = 0; acc = 0; paused = false; food = place(); body.querySelector("#s").textContent = "0"; }',
      '  function step() {',
      '    if (queue.length) dir = queue.shift();',
      '    const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };',
      '    if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= N || snake.slice(0, -1).some((s) => s.x === h.x && s.y === h.y)) { running = false; body.querySelector("#go").hidden = false; return; }',
      '    snake.unshift(h);',
      '    if (h.x === food.x && h.y === food.y) { score += 10; body.querySelector("#s").textContent = score; food = place(); } else snake.pop();',
      '  }',
      '  function draw() {',
      '    ctx.fillStyle = "#0b0e1a"; ctx.fillRect(0, 0, cv.width, cv.height);',
      '    ctx.fillStyle = "#fb7185"; ctx.beginPath(); ctx.arc(food.x * C + C / 2, food.y * C + C / 2, C * 0.35, 0, 7); ctx.fill();',
      '    snake.forEach((s, i) => { ctx.fillStyle = i ? "#34d399" : "#4ade80"; ctx.fillRect(s.x * C + 1, s.y * C + 1, C - 2, C - 2); });',
      '  }',
      '  function loop(ts) {',
      '    if (!running) return;',
      '    const dt = Math.min(100, ts - last); last = ts;',
      '    if (!paused) { acc += dt; const ms = Math.max(70, 150 - score); while (acc >= ms) { acc -= ms; step(); if (!running) break; } }',
      '    draw(); raf = requestAnimationFrame(loop);',
      '  }',
      '  const KEY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], z: [0, -1], s: [0, 1], q: [-1, 0], a: [-1, 0], w: [0, -1], d: [1, 0] };',
      '  function onKey(e) { const k = KEY[e.key]; if (k) { e.preventDefault(); const l = queue.length ? queue[queue.length - 1] : dir; if (!(k[0] === -l.x && k[1] === -l.y) && !(k[0] === l.x && k[1] === l.y) && queue.length < 3) queue.push({ x: k[0], y: k[1] }); } else if (e.key === " ") { e.preventDefault(); if (running) paused = !paused; else start(); } }',
      '  function start() { newGame(); running = true; last = performance.now(); body.querySelector("#go").hidden = true; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }',
      '  body.querySelector("#go").addEventListener("click", start);',
      '  window.addEventListener("keydown", onKey);',
      '  newGame(); draw();',
      '  return () => { running = false; cancelAnimationFrame(raf); window.removeEventListener("keydown", onKey); };',
      '}'
    ])
  },
  { id: 'compteur', name: '🧮 Compteur', icon: '🧮', code: APP_TEMPLATE },
  {
    id: 'de', name: '🎲 Lancer de dé', icon: '🎲',
    code: tpl([
      'export function mount(body, winCtx) {',
      "  body.innerHTML = '<div style=\"padding:18px;text-align:center\">' +",
      "    '<div id=\"r\" style=\"font-size:56px\">🎲</div>' +",
      "    '<p><button class=\"fe-btn\" id=\"b\">Lancer le dé</button></p></div>';",
      "  body.querySelector('#b').addEventListener('click', () => {",
      "    const faces = ['⚀','⚁','⚂','⚃','⚄','⚅'];",
      "    body.querySelector('#r').textContent = faces[Math.floor(Math.random() * 6)];",
      '  });',
      '}'
    ])
  },
  {
    id: 'paint', name: '🎨 Mini Paint', icon: '🎨',
    code: tpl([
      'export function mount(body, winCtx) {',
      "  body.innerHTML = '<canvas id=\"cv\" width=\"520\" height=\"300\" style=\"border:1px solid #444;border-radius:8px;background:#fff;touch-action:none\"></canvas>';",
      "  const cv = body.querySelector('#cv');",
      '  const ctx = cv.getContext("2d");',
      '  ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.strokeStyle = "#7c6cff";',
      '  let drawing = false;',
      '  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };',
      '  cv.addEventListener("pointerdown", (e) => { drawing = true; ctx.beginPath(); const [x, y] = pos(e); ctx.moveTo(x, y); });',
      '  cv.addEventListener("pointermove", (e) => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); });',
      '  window.addEventListener("pointerup", () => { drawing = false; });',
      '}'
    ])
  },
  {
    id: 'cible', name: '🎯 Clic rapide', icon: '🎯',
    code: tpl([
      'export function mount(body, winCtx) {',
      "  body.innerHTML = '<div style=\"padding:14px\"><p>Score : <b id=\"s\">0</b> — cliquez la cible ! <button class=\"fe-btn\" id=\"again\" hidden>Rejouer</button></p>' +",
      "    '<div id=\"zone\" style=\"position:relative;height:260px;background:#141a30;border-radius:10px;overflow:hidden\"></div></div>';",
      '  const zone = body.querySelector("#zone");',
      '  let score = 0, left = 10, timer;',
      '  const s = body.querySelector("#s");',
      '  function place() {',
      '    zone.innerHTML = "";',
      "    const b = document.createElement('button');",
      "    b.textContent = '🎯'; b.style.cssText = 'position:absolute;font-size:40px;background:none;border:none;cursor:pointer';",
      '    b.style.left = Math.random() * (zone.clientWidth - 50) + "px";',
      '    b.style.top = Math.random() * (zone.clientHeight - 50) + "px";',
      '    b.addEventListener("click", () => { score++; s.textContent = score; place(); });',
      '    zone.appendChild(b);',
      '  }',
      '  place();',
      '  timer = setInterval(() => { left--; if (left <= 0) { clearInterval(timer); zone.innerHTML = "<p style=\\"padding:10px\\">⏰ Temps écoulé ! Score final : " + score + "</p>"; body.querySelector("#again").hidden = false; } }, 1000);',
      "  body.querySelector('#again').addEventListener('click', () => { score = 0; left = 10; s.textContent = 0; clearInterval(timer); place(); timer = setInterval(() => { left--; if (left <= 0) { clearInterval(timer); body.querySelector('#again').hidden = false; } }, 1000); body.querySelector('#again').hidden = true; });",
      '  return () => clearInterval(timer);',
      '}'
    ])
  },
  {
    id: 'carte', name: '🪪 Carte de visite', icon: '🪪',
    code: tpl([
      'export function mount(body, winCtx) {',
      "  const me = (winCtx.settings && winCtx.settings.userName) || 'Moi';",
      "  body.innerHTML = '<div style=\"margin:24px auto;max-width:320px;padding:20px;border-radius:16px;background:linear-gradient(135deg,#7c6cff,#22d3ee);color:#fff;text-align:center\">' +",
      "    '<div style=\"font-size:44px\">🪪</div><h2 style=\"margin:6px 0\">' + me + '</h2>' +",
      "    '<p style=\"margin:0;opacity:.9\">Développeur Aliz-OS — app publiée depuis le Studio Dev 👨‍💻</p></div>';",
      '  winCtx.setTitle("Carte de " + me);',
      '}'
    ])
  }
];

const EMOJIS = ['🧩', '🚀', '⭐', '🎮', '🧮', '📌', '💡', '🔧', '🎨', '🐱', '🌱', '⚡', '🎵', '📷'];

export function mount(body, winCtx) {
  const root = document.createElement('div');
  root.className = 'app-devstudio fx-app';
  root.innerHTML = `
    <div class="fx-toolbar">
      <span class="st-logo">👨‍💻</span>
      <strong class="st-title">Studio Dev</strong>
      <select class="fx-input dev-tpl" title="Partir d’un modèle"></select>
      <button class="fe-btn dev-pv-toggle" title="Afficher/masquer l’aperçu en direct">👁 Aperçu</button>
      <span class="dev-tabs">
        <button class="fe-btn dev-tab active" data-view="studio">✏️ Studio</button>
        <button class="fe-btn dev-tab" data-view="import">📥 Importer</button>
      </span>
      <input type="file" class="dev-file" accept=".json,.alizapp.json,.apk,.zip,.exe,.dll,.sys,.dmg,.msi,application/json,application/zip,application/vnd.android.package-archive,application/x-msdownload,application/x-apple-diskimage" hidden>
      <span class="fx-spacer"></span>
      <span class="fx-muted">publiez vos apps dans le Store 🛍️</span>
    </div>
    <div class="dev-main">
      <div class="dev-col">
        <div class="st-section-title">📦 Mes applications publiées</div>
        <div class="dev-list"></div>
        <div class="st-section-title">✏️ Éditeur d'application</div>
        <div class="dev-form">
          <div class="dev-grid">
            <label>Nom <input class="fx-input dev-name" maxlength="40" placeholder="Mon super app"></label>
            <label>Icône <input class="fx-input dev-icon" maxlength="8" value="🧩"></label>
            <label>Catégorie <select class="fx-input dev-cat"></select></label>
            <label>Version <input class="fx-input dev-version" maxlength="10" value="1.0.0"></label>
            <label>Largeur <input class="fx-input dev-w" type="number" min="320" max="1200" value="560"></label>
            <label>Hauteur <input class="fx-input dev-h" type="number" min="300" max="900" value="440"></label>
          </div>
          <div class="dev-emoji-row"></div>
          <label class="dev-field">Description courte <input class="fx-input dev-hint" maxlength="120" placeholder="Ce que fait votre app en une ligne"></label>
          <label class="dev-field">Description longue <textarea class="fx-input dev-desc" rows="2" maxlength="600" placeholder="Description détaillée affichée dans la fiche du Store…"></textarea></label>
          <label class="dev-field">Quoi de neuf dans cette version ? <input class="fx-input dev-note" maxlength="200" placeholder="ex : ajout d’un bouton, correction d’un bug…"></label>
          <div class="dev-field">
            <span class="fx-muted">Code de l'application (module ES — exportez <code>mount(body, winCtx)</code>)</span>
            <div class="dev-editor-wrap">
              <div class="dev-gutter" aria-hidden="true">1</div>
              <div class="dev-editor-scroll">
                <pre class="dev-highlight" aria-hidden="true"><code></code></pre>
                <textarea class="fx-input dev-code" rows="14" spellcheck="false" placeholder="export function mount(body, winCtx) { … }"></textarea>
              </div>
            </div>
            <div class="dev-lint" hidden></div>
            <div class="dev-scan" hidden></div>
          </div>
          <details class="dev-api">
            <summary>📖 Référence rapide de l’API <code>winCtx</code></summary>
            <ul>
              <li><code>winCtx.notify(msg, type)</code> — toast dans l’OS (type : info/success/error)</li>
              <li><code>winCtx.setTitle(t)</code> — change le titre de la fenêtre</li>
              <li><code>winCtx.close()</code> / <code>winCtx.openApp(id)</code> — fenêtres</li>
              <li><code>winCtx.changed()</code> — marque la session à sauvegarder (.alizeos.json)</li>
              <li><code>winCtx.settings</code> — réglages (userName, accent, …)</li>
              <li><code>winCtx.vfs</code> — système de fichiers virtuel (readFile/writeFile via core/vfs)</li>
              <li>retournez <code>() => …</code> depuis <code>mount</code> pour nettoyer à la fermeture</li>
            </ul>
          </details>
          <div class="dev-hint fx-muted">⚠️ Le code publié s'exécute dans votre navigateur, comme n'importe quelle page web : ne publiez/importez que du code de confiance. L'app est stockée dans votre sauvegarde <code>.alizeos.json</code> — exportez un paquet <code>.alizapp.json</code> pour la partager.</div>
          <div class="dev-error" hidden></div>
          <div class="fx-toolbar dev-actions">
            <button class="fe-btn dev-new">＋ Nouvelle app</button>
            <button class="fe-btn dev-new-game" title="Partir d'un modèle de jeu et publier dans la catégorie Jeux">🎮 Nouveau jeu</button>
            <button class="fe-btn dev-test">🧪 Tester (sans publier)</button>
            <button class="fe-btn dev-publish primary">📤 Publier dans le Store</button>
            <label class="dev-force-wrap" hidden><input type="checkbox" class="dev-force"> Publier malgré les risques 🚨</label>
            <button class="fe-btn dev-cancel" hidden>✖ Annuler</button>
            <span class="fx-muted dev-status"></span>
          </div>
        </div>
      </div>
      <div class="dev-pane-import" hidden>
        <div class="st-section-title">📥 Importer un fichier</div>
        <p class="fx-muted">Le fichier est analysé localement (rien ne quitte l’OS) : paquets Aliz-OS publiés après scan, APK hybrides convertis, APK natifs / .exe / .dmg / .msi audités sans être exécutés. 💡 <b>Tout ce que vous importez peut ensuite être rechargé dans l’onglet ✏️ Studio pour être codé/modifié</b> (bouton « ✏️ Ouvrir dans l’éditeur »).</p>
        <div class="fx-toolbar">
          <button class="fe-btn dev-import primary">📥 Choisir un fichier…</button>
          <button class="fe-btn dev-goto-studio">✏️ Aller coder (onglet Studio)</button>
          <span class="fx-muted">.alizapp.json · .apk · .zip · .exe · .dll · .dmg · .msi</span>
        </div>
        <div class="dev-apk-report" hidden></div>
        <div class="dev-import-result" hidden></div>
        <div class="st-section-title">🧪 Formats supportés — cliquez sur « Tester » pour lancer l’analyseur sur un exemple intégré</div>
        <div class="imp-grid"></div>
      </div>
      <div class="dev-preview-pane" hidden>
        <div class="fx-toolbar">
          <strong>👁 Aperçu en direct</strong>
          <span class="fx-muted dev-pv-status">…</span>
          <span class="fx-spacer"></span>
          <button class="fe-btn dev-pv-refresh" title="Relancer l’aperçu">↻</button>
        </div>
        <iframe class="dev-preview" sandbox="allow-scripts" title="Aperçu en direct de l’application"></iframe>
        <div class="dev-console-title">🖥 Console <button class="fe-btn dev-pv-clear" title="Vider la console">🧹</button></div>
        <div class="dev-console fx-muted"></div>
      </div>
    </div>
  `;
  body.appendChild(root);

  const listEl = root.querySelector('.dev-list');
  const form = {
    name: root.querySelector('.dev-name'),
    icon: root.querySelector('.dev-icon'),
    cat: root.querySelector('.dev-cat'),
    version: root.querySelector('.dev-version'),
    w: root.querySelector('.dev-w'),
    h: root.querySelector('.dev-h'),
    hint: root.querySelector('.dev-hint'),
    desc: root.querySelector('.dev-desc'),
    note: root.querySelector('.dev-note'),
    code: root.querySelector('.dev-code')
  };
  const tplEl = root.querySelector('.dev-tpl');
  const errEl = root.querySelector('.dev-error');
  const lintEl = root.querySelector('.dev-lint');
  const scanEl = root.querySelector('.dev-scan');
  const forceWrap = root.querySelector('.dev-force-wrap');
  const forceEl = root.querySelector('.dev-force');
  const statusEl = root.querySelector('.dev-status');
  const publishBtn = root.querySelector('.dev-publish');
  const cancelBtn = root.querySelector('.dev-cancel');
  const gutter = root.querySelector('.dev-gutter');
  const hlCode = root.querySelector('.dev-highlight code');
  const editorScroll = root.querySelector('.dev-editor-scroll');
  const pvPane = root.querySelector('.dev-preview-pane');
  const pvFrame = root.querySelector('.dev-preview');
  const pvStatus = root.querySelector('.dev-pv-status');
  const pvConsole = root.querySelector('.dev-console');
  const fileInput = root.querySelector('.dev-file');

  // modèles
  const tplPlaceholder = document.createElement('option');
  tplPlaceholder.value = '';
  tplPlaceholder.textContent = '🧩 Modèles…';
  tplEl.appendChild(tplPlaceholder);
  const ogGames = document.createElement('optgroup');
  ogGames.label = '🎮 Jeux (prêts à publier dans la catégorie Jeux)';
  const ogApps = document.createElement('optgroup');
  ogApps.label = '🧩 Applications';
  for (const t of TEMPLATES) {
    const o = document.createElement('option');
    o.value = t.id;
    o.textContent = t.name;
    (t.kind === 'game' ? ogGames : ogApps).appendChild(o);
  }
  tplEl.appendChild(ogApps);
  tplEl.appendChild(ogGames);
  tplEl.addEventListener('change', () => {
    const t = TEMPLATES.find((x) => x.id === tplEl.value);
    if (!t) return;
    if (form.code.value.trim() && form.code.value !== t.code && !window.confirm('Remplacer le code actuel par le modèle « ' + t.name + ' » ?')) {
      tplEl.value = '';
      return;
    }
    form.code.value = t.code;
    form.icon.value = t.icon;
    if (t.kind === 'game') form.cat.value = 'Jeux'; // un modèle de jeu part en catégorie Jeux
    if (!form.name.value.trim()) form.name.value = t.name.replace(/^[^\w\p{L}]+/u, '').trim() || 'Mon app';
    tplEl.value = '';
    syncEditor();
    schedulePreview();
  });

  for (const c of [COMMUNITY_CATEGORY, ...categories(APPS)]) {
    const o = document.createElement('option');
    o.value = c;
    o.textContent = c;
    form.cat.appendChild(o);
  }
  form.cat.value = COMMUNITY_CATEGORY;

  const emojiRow = root.querySelector('.dev-emoji-row');
  for (const e of EMOJIS) {
    const b = document.createElement('button');
    b.className = 'fe-btn dev-emoji';
    b.textContent = e;
    b.addEventListener('click', () => { form.icon.value = e; });
    emojiRow.appendChild(b);
  }

  // ---- éditeur : coloration + numéros de ligne + scroll synchronisé + lint ----
  function syncEditor() {
    const v = form.code.value;
    hlCode.innerHTML = highlightJS(v);
    const lines = v.split('\n').length;
    gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
    form.code.scrollTop = editorScroll.scrollTop;
    form.code.scrollLeft = editorScroll.scrollLeft;
    gutter.scrollTop = editorScroll.scrollTop;
    hlCode.parentElement.scrollTop = editorScroll.scrollTop;
    hlCode.parentElement.scrollLeft = editorScroll.scrollLeft;
    runLint();
  }
  let lastScan = null;
  function runLint() {
    const { error, warnings } = lintAppSource(form.code.value);
    lintEl.hidden = false;
    if (error) {
      lintEl.className = 'dev-lint dev-lint-err';
      lintEl.textContent = '❌ ' + error;
    } else if (warnings.length) {
      lintEl.className = 'dev-lint dev-lint-warn';
      lintEl.innerHTML = '';
      for (const w of warnings) {
        const d = document.createElement('div');
        d.textContent = `⚠️ ligne ${w.line} : ${w.msg}`;
        lintEl.appendChild(d);
      }
    } else {
      lintEl.className = 'dev-lint dev-lint-ok';
      lintEl.textContent = '✅ Aucun problème détecté';
    }
    // scan de sécurité (rapport façon « Play Protect »)
    lastScan = scanAppCode(form.code.value);
    renderScan(lastScan);
  }
  function renderScan(scan) {
    scanEl.hidden = false;
    scanEl.className = 'dev-scan ' + levelClass(scan.level);
    scanEl.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'dev-scan-head';
    head.innerHTML = `<b>🛡️ Scan de sécurité : ${levelLabel(scan.level)}</b><span class="dev-scan-score">${scan.score}/100</span>`;
    const barWrap = document.createElement('div');
    barWrap.className = 'dev-scan-bar';
    const bar = document.createElement('div');
    bar.className = 'dev-scan-bar-fill ' + levelClass(scan.level);
    bar.style.width = scan.score + '%';
    barWrap.appendChild(bar);
    scanEl.appendChild(head);
    scanEl.appendChild(barWrap);
    if (scan.findings.length) {
      const ul = document.createElement('div');
      ul.className = 'dev-scan-findings';
      for (const f of scan.findings.slice(0, 8)) {
        const d = document.createElement('div');
        d.className = 'dev-scan-finding sev-' + f.severity;
        d.textContent = `${f.line ? 'ligne ' + f.line + ' — ' : ''}${f.msg}`;
        ul.appendChild(d);
      }
      if (scan.totalFindings > 8) {
        const more = document.createElement('div');
        more.className = 'fx-muted';
        more.textContent = `… et ${scan.totalFindings - 8} autre(s) signalement(s)`;
        ul.appendChild(more);
      }
      scanEl.appendChild(ul);
    } else {
      const ok = document.createElement('div');
      ok.className = 'fx-muted';
      ok.textContent = 'Aucun pattern à risque détecté dans le code.';
      scanEl.appendChild(ok);
    }
    forceWrap.hidden = scan.level !== LEVELS.DANGER;
    if (scan.level !== LEVELS.DANGER) forceEl.checked = false;
  }
  let lintTimer = null;
  form.code.addEventListener('input', () => {
    syncEditor();
    clearTimeout(lintTimer);
    lintTimer = setTimeout(schedulePreview, 500);
  });
  form.code.addEventListener('scroll', () => {
    gutter.scrollTop = form.code.scrollTop;
    hlCode.parentElement.scrollTop = form.code.scrollTop;
    hlCode.parentElement.scrollLeft = form.code.scrollLeft;
  });
  form.code.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: t, value } = form.code;
      form.code.value = value.slice(0, s) + '  ' + value.slice(t);
      form.code.selectionStart = form.code.selectionEnd = s + 2;
      syncEditor();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const s = form.code.selectionStart;
      const lineStart = form.code.value.lastIndexOf('\n', s - 1) + 1;
      const indent = (form.code.value.slice(lineStart, s).match(/^[ \t]*/) || [''])[0];
      form.code.value = form.code.value.slice(0, s) + '\n' + indent + form.code.value.slice(form.code.selectionEnd);
      form.code.selectionStart = form.code.selectionEnd = s + 1 + indent.length;
      syncEditor();
    }
  });

  // ---- aperçu en direct + console ----
  let pvTimer = null;
  function schedulePreview() {
    if (pvPane.hidden) return;
    clearTimeout(pvTimer);
    pvTimer = setTimeout(refreshPreview, 400);
  }
  function refreshPreview() {
    if (pvPane.hidden) return;
    pvConsole.innerHTML = '';
    pvStatus.textContent = 'compilation…';
    pvFrame.srcdoc = buildPreviewSrcdoc(form.code.value);
  }
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object' || !d.__aliz) return;
    if (d.__aliz === 'pv-log') {
      const line = document.createElement('div');
      line.className = 'pv-line pv-' + (d.level || 'log');
      line.textContent = `[${d.level}] ${d.text}`;
      pvConsole.appendChild(line);
      pvConsole.scrollTop = pvConsole.scrollHeight;
    } else if (d.__aliz === 'pv-err') {
      const line = document.createElement('div');
      line.className = 'pv-line pv-error';
      line.textContent = `❌ ${d.msg} (ligne ${d.line || '?'})`;
      pvConsole.appendChild(line);
      pvStatus.textContent = '❌ erreur — voir la console';
      pvConsole.scrollTop = pvConsole.scrollHeight;
    } else if (d.__aliz === 'pv-ready') {
      pvStatus.textContent = '✅ aperçu prêt';
    }
  });
  root.querySelector('.dev-pv-toggle').addEventListener('click', () => {
    pvPane.hidden = !pvPane.hidden;
    root.querySelector('.dev-main').classList.toggle('with-preview', !pvPane.hidden);
    if (!pvPane.hidden) refreshPreview();
  });
  root.querySelector('.dev-pv-refresh').addEventListener('click', refreshPreview);
  root.querySelector('.dev-pv-clear').addEventListener('click', () => { pvConsole.innerHTML = ''; });

  // ---- import : paquet .alizapp.json OU fichier .apk/.zip ----
  const apkReportEl = root.querySelector('.dev-apk-report');
  function renderApkReport(report, filename) {
    apkReportEl.hidden = false;
    const typeBadge = report.type === 'hybrid-web'
      ? '<span class="sec-badge sec-safe">🌐 app hybride web (convertible)</span>'
      : report.type === 'android-native'
        ? '<span class="sec-badge sec-danger">🤖 APK Android natif — NON exécutable dans un navigateur</span>'
        : '<span class="sec-badge sec-warn">📦 archive ZIP</span>';
    const permRows = report.permissions.length
      ? report.permissions.map((p) => {
          const risk = PERMISSION_RISKS[p];
          return `<div class="dev-scan-finding sev-${risk ? risk.sev : 'low'}">🔑 ${p}${risk ? ' — ' + risk.msg : ''}</div>`;
        }).join('')
      : '<div class="fx-muted">Aucune permission déclarée.</div>';
    const compat = report.compat || { verdict: '—', minLabel: '—', targetLabel: '—', rangeText: '—' };
    apkReportEl.innerHTML = `
      <div class="dev-scan-head"><b>📦 Analyse de « ${filename} »</b>${typeBadge}</div>
      <div class="fx-muted">paquet : ${report.package || 'inconnu'} · version : ${report.version || '?'} · ${report.fileCount} fichiers${report.hasDex ? ' · classes.dex présent' : ''}</div>
      <div class="dev-scan-head"><span>🤖 Compatibilité : <b>${compat.rangeText}</b></span>${compat.supported ? '<span class="sec-badge sec-safe">✅ supporté</span>' : '<span class="sec-badge sec-warn">⚠️ très ancien</span>'}</div>
      <div class="fx-muted"><b>Minimum supporté : Android 7 (API 24)</b> · minSdk : ${compat.minLabel} · targetSdk : ${compat.targetLabel} — ${compat.verdict}</div>
      <div class="dev-scan-bar"><div class="dev-scan-bar-fill ${levelClass(report.permAnalysis.level)}" style="width:${report.permAnalysis.score}%"></div></div>
      <div><b>Permissions (${report.permissions.length}) — score ${report.permAnalysis.score}/100 :</b></div>
      <div class="dev-scan-findings">${permRows}</div>
      ${report.type === 'hybrid-web' ? `<div class="fx-muted">🌐 ${report.webFiles.length} fichiers web extraits (${webRootOf(report)}) → conversion en app Aliz-OS…</div>` : ''}
      ${report.type === 'android-native' ? '<div class="fx-muted">⚠️ Un APK natif contient du bytecode dex : aucun navigateur ne peut l’exécuter. Rapport d’audit généré ci-dessus ; aucune app créée.</div>' : ''}
    `;
    function webRootOf(r) { return r.webRoot || 'assets/www/'; }
  }

  async function importApkFile(f) {
    showError('');
    clearError();
    let report;
    try {
      report = await parseApk(await f.arrayBuffer());
    } catch (e) {
      showError('Lecture du fichier impossible : ' + (e.message || e));
      winCtx.notify('Import impossible : ' + (e.message || e), 'error');
      return;
    }
    renderApkReport(report, f.name);
    if (report.type !== 'hybrid-web') {
      winCtx.notify(`📦 « ${f.name} » analysé : ${report.isApk ? 'APK Android natif — non exécutable dans un navigateur (voir le rapport)' : 'archive ZIP non reconnue comme app'}`, 'info', 8000);
      return;
    }
    // app hybride : extraire les fichiers texte dans le VFS + wrapper généré
    const baseName = (f.name.replace(/\.(apk|zip)$/i, '') || 'App importée').slice(0, 36);
    const id = 'user-' + slugify(baseName) + '-' + Math.random().toString(36).slice(2, 8);
    const code = buildHybridAppCode(id);
    const base = '/Applications/' + id + '/www';
    try {
      mkdir(winCtx.vfs, base, { recursive: true });
      let jsAll = code;
      let written = 0;
      for (const wf of report.webFiles) {
        const parts = wf.path.split('/').filter(Boolean);
        const dir = parts.slice(0, -1).join('/');
        if (dir) mkdir(winCtx.vfs, base + '/' + dir, { recursive: true });
        writeFile(winCtx.vfs, base + '/' + parts.join('/'), wf.content);
        written++;
        if (parts[parts.length - 1].endsWith('.js')) jsAll += '\n// --- ' + wf.path + ' ---\n' + wf.content;
      }
      // scan = code du wrapper + JS extraits + permissions du manifeste
      const scan = scanAppCode(jsAll);
      for (const pf of report.permAnalysis.findings) scan.findings.push({ ...pf, line: 0 });
      scan.score = computeScore(scan.findings);
      scan.level = scan.score >= 80 ? LEVELS.SAFE : scan.score >= 50 ? LEVELS.WARN : LEVELS.DANGER;
      scan.totalFindings = scan.findings.length;
      if (scan.level === LEVELS.DANGER) {
        const top = scan.findings.slice(0, 3).map((x) => `• ${x.msg}`).join('\n');
        if (!window.confirm(`🚨 L’APK « ${f.name} » contient des signaux dangereux (score ${scan.score}/100) :\n${top}\n\nCréer quand même l’app importée ?`)) {
          winCtx.notify('Import APK annulé 🛡️', 'error');
          return;
        }
      }
      const app = publishApp(winCtx.vfs, {
        id,
        name: baseName,
        icon: '📦',
        category: COMMUNITY_CATEGORY,
        hint: `Convertie depuis ${f.name}${report.package ? ' (' + report.package + ')' : ''}`,
        desc: `App hybride importée depuis « ${f.name} » : ${written} fichiers web extraits dans le VFS, ${report.permissions.length} permission(s) analysée(s) (score ${report.permAnalysis.score}/100). Le contenu web tourne dans une iframe sandboxée.`,
        version: report.version || '1.0.0',
        publisher: winCtx.settings?.userName || 'Moi',
        w: 760,
        h: 560,
        code,
        scan,
        changelogNote: `Importée depuis le paquet ${f.name}`
      });
      invalidateLoaderCache(id);
      winCtx.changed();
      winCtx.refreshApps?.();
      winCtx.notify(`📦 « ${app.name} » convertie depuis ${f.name} et publiée ${app.verified ? '✅ vérifiée par Aliz-OS' : levelLabel(scan.level)}`, 'success', 7000);
      showImportResult(app, `APK hybride « ${f.name} » convertie en app`);
      renderList();
    } catch (e) {
      showError(e.message || String(e));
      winCtx.notify('Conversion APK impossible : ' + (e.message || e), 'error');
    }
  }

  // ---- binaires Windows/macOS (.exe/.dmg/…) : analyse, jamais exécutés ----
  const KIND_BADGES = {
    pe: '🪟 exécutable Windows (PE)', dmg: '🍎 image disque macOS (DMG)', msi: '🪟 installateur MSI',
    macho: '🍎 binaire Mach-O', elf: '🐧 binaire ELF Linux', dex: '🤖 bytecode dex', unknown: '❓ format inconnu'
  };
  async function importBinaryFile(f) {
    clearError();
    let report;
    try {
      report = analyzeBinary(f.name, new Uint8Array(await f.arrayBuffer()));
    } catch (e) {
      showError('Lecture impossible : ' + (e.message || e));
      winCtx.notify('Analyse impossible : ' + (e.message || e), 'error');
      return;
    }
    // panneau de rapport (réutilise la zone rapport APK)
    apkReportEl.hidden = false;
    const badge = KIND_BADGES[report.kind] || KIND_BADGES[report.format] || KIND_BADGES.unknown;
    const fields = [];
    if (report.arch) fields.push(`architecture : ${report.arch}`);
    if (report.subsystem) fields.push(`sous-système : ${report.subsystem}`);
    if (report.isDotNet) fields.push('assemblage .NET (IL)');
    if (report.packer) fields.push(`⚠️ packé : ${report.packer}`);
    if (report.dllCount !== undefined) fields.push(`${report.dllCount} DLL importée(s)${report.dlls?.length ? ' : ' + report.dlls.slice(0, 8).join(', ') : ''}`);
    if (report.imports?.length) fields.push(`API importées : ${report.imports.slice(0, 10).join(', ')}`);
    if (report.overlay) fields.push(`${report.overlay} o d’overlay`);
    if (report.name && report.kind === 'dmg') fields.push(`nom : ${report.name}`);
    if (report.machoCount) fields.push(`${report.machoCount} binaire(s) Mach-O embarqué(s)`);
    if (report.appBundles?.length) fields.push(`bundles .app : ${report.appBundles.join(', ')}`);
    if (report.compressed) fields.push('image compressée (UDZO/adc)');
    fields.push(`taille : ${(report.size / 1024).toFixed(1)} Ko`);
    apkReportEl.innerHTML = `
      <div class="dev-scan-head"><b>🖥 Analyse de « ${f.name} »</b><span class="sec-badge sec-danger">${badge} — ❌ non exécutable</span></div>
      <div class="fx-muted">${fields.join(' · ')}</div>
      <div class="dev-scan-bar"><div class="dev-scan-bar-fill ${levelClass(report.level)}" style="width:${report.score}%"></div></div>
      <div><b>Score de risque : ${report.score}/100 — ${levelLabel(report.level)}</b></div>
      <div class="dev-scan-findings">${(report.findings || []).map((x) => `<div class="dev-scan-finding sev-${x.severity}">${x.msg}</div>`).join('') || '<div class="fx-muted">Aucun signalement.</div>'}</div>
      <div class="fx-muted">${report.verdict}</div>
    `;
    winCtx.notify(`🖥 « ${f.name} » analysé : binaire ${report.format.toUpperCase()} non exécutable dans un navigateur — voir le rapport`, 'info', 8000);
  }

  // ---- onglets Studio / Importer ----
  const studioCol = root.querySelector('.dev-col');
  const importPane = root.querySelector('.dev-pane-import');
  function setView(view) {
    const isImport = view === 'import';
    importPane.hidden = !isImport;
    studioCol.style.display = isImport ? 'none' : '';
    if (!isImport) pvPane.hidden = true;
    root.querySelectorAll('.dev-tab').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  }
  root.querySelectorAll('.dev-tab').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  root.querySelector('.dev-goto-studio').addEventListener('click', () => setView('studio'));

  // galerie des formats importables + tests intégrés
  function renderImportGallery() {
    const grid = root.querySelector('.imp-grid');
    grid.innerHTML = '';
    for (const fmt of IMPORT_FORMATS) {
      const card = document.createElement('div');
      card.className = 'imp-card';
      card.innerHTML = `
        <div class="imp-head"><span class="imp-icon">${fmt.icon}</span><div class="fx-grow">
          <div class="imp-title"></div>
          <div class="fx-muted imp-ext">${fmt.ext}</div>
        </div><span class="sec-badge ${fmt.resultClass}">${fmt.result}</span></div>
        <p class="imp-desc"></p>
        <div class="fx-toolbar">
          <button class="fe-btn imp-test">🧪 Tester avec l’exemple intégré</button>
          <span class="fx-muted imp-test-status"></span>
        </div>
        <div class="imp-test-result" hidden></div>
      `;
      card.querySelector('.imp-title').textContent = fmt.title;
      card.querySelector('.imp-desc').textContent = fmt.desc;
      const btn = card.querySelector('.imp-test');
      const status = card.querySelector('.imp-test-status');
      const out = card.querySelector('.imp-test-result');
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        status.textContent = 'test en cours…';
        try {
          const r = await runImportTest(fmt.testId);
          out.hidden = false;
          out.className = 'imp-test-result ' + (r.ok ? 'ok' : 'ko');
          out.textContent = `${r.ok ? '✅ TEST OK' : '❌ TEST ÉCHOUÉ'} (${r.ms} ms) — ${r.summary}`;
          status.textContent = r.ok ? '✅ OK' : '❌ échec';
        } catch (e) {
          out.hidden = false;
          out.className = 'imp-test-result ko';
          out.textContent = '❌ ' + (e.message || e);
          status.textContent = '❌ erreur';
        } finally {
          btn.disabled = false;
        }
      });
      grid.appendChild(card);
    }
  }
  renderImportGallery();

  root.querySelector('.dev-import').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const f = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!f) return;
    hideImportResult();
    setView('import'); // affiche le rapport dans l’onglet Importer
    if (/\.(apk|zip)$/i.test(f.name)) {
      importApkFile(f);
      return;
    }
    if (BINARY_EXTENSIONS.some((ext) => f.name.toLowerCase().endsWith(ext)) || /\.(exe|dmg|msi|dll|sys)$/i.test(f.name)) {
      importBinaryFile(f);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const app = importAppPackage(winCtx.vfs, String(reader.result), winCtx.settings?.userName || 'Moi');
        // garde-fou import : paquet dangereux -> confirmation explicite, sinon on annule
        if (app.scan && app.scan.level === LEVELS.DANGER) {
          const top = (scanAppCode(app.code).findings.slice(0, 3).map((f) => `• ${f.line ? 'ligne ' + f.line + ' : ' : ''}${f.msg}`).join('\n')) || '';
          const okForce = window.confirm(`🚨 Ce paquet est classé « dangereux » (score ${app.scan.score}/100) :\n${top}\n\nL'importer quand même ?`);
          if (!okForce) {
            unpublishApp(winCtx.vfs, app.id);
            winCtx.notify('Import annulé : paquet dangereux 🚨', 'error');
            return;
          }
        } else if (app.scan && app.scan.level === LEVELS.WARN) {
          winCtx.notify(`⚠️ paquet importé avec avertissements de sécurité (score ${app.scan.score}/100)`, 'info', 6000);
        }
        winCtx.changed();
        winCtx.refreshApps?.();
        winCtx.notify(`📥 « ${app.name} » importée dans le Store (v${app.version}) ${app.verified ? '✅ vérifiée' : (app.scan ? levelLabel(app.scan.level) : '')}`, 'success', 6000);
        showImportResult(app, 'Paquet .alizapp.json importé');
        renderList();
      } catch (e) {
        showError(e.message || String(e));
        winCtx.notify('Import impossible : ' + (e.message || e), 'error');
      }
    };
    reader.readAsText(f);
  });

  let editingId = null;

  function shieldBadge(scan) {
    if (!scan) return '';
    const ic = scan.level === 'safe' ? '🛡️' : scan.level === 'warning' ? '⚠️' : '🚨';
    return `<span class="sec-badge ${levelClass(scan.level)}" title="Scan de sécurité : ${levelLabel(scan.level)} — ${scan.score}/100 (${scan.findings} signalements)">${ic}${scan.score}</span>`;
  }

  function showError(msg) {
    errEl.hidden = false;
    errEl.textContent = '❌ ' + msg;
  }
  function clearError() {
    errEl.hidden = true;
    errEl.textContent = '';
  }

  function readForm() {
    return {
      name: form.name.value.trim(),
      icon: form.icon.value.trim() || '🧩',
      category: form.cat.value,
      version: form.version.value.trim() || '1.0.0',
      w: parseInt(form.w.value, 10) || 560,
      h: parseInt(form.h.value, 10) || 440,
      hint: form.hint.value.trim(),
      desc: form.desc.value.trim(),
      changelogNote: form.note.value.trim(),
      code: form.code.value,
      scan: lastScan,
      publisher: winCtx.settings?.userName || 'Moi'
    };
  }

  function fillForm(def) {
    form.name.value = def.name || '';
    form.icon.value = def.icon || '🧩';
    form.cat.value = def.category || COMMUNITY_CATEGORY;
    form.version.value = def.version || '1.0.0';
    form.w.value = def.w || 560;
    form.h.value = def.h || 440;
    form.hint.value = def.hint || '';
    form.desc.value = def.desc || '';
    form.note.value = '';
    form.code.value = def.code || APP_TEMPLATE;
    syncEditor();
  }

  function resetForm() {
    editingId = null;
    fillForm({});
    publishBtn.textContent = '📤 Publier dans le Store';
    cancelBtn.hidden = true;
    statusEl.textContent = '';
    clearError();
  }

  // charge une app (publiée ou importée) dans l'éditeur et bascule sur l'onglet Studio
  function openInEditor(a, duplicate = false) {
    clearError();
    if (duplicate) {
      editingId = null;
      fillForm({ ...a, id: undefined, name: (String(a.name || 'App').slice(0, 34) + ' (copie)').slice(0, 40) });
      publishBtn.textContent = '📤 Publier dans le Store';
      cancelBtn.hidden = true;
      statusEl.textContent = '⧉ Copie de « ' + a.name + ' » — prête à être codée';
    } else {
      editingId = a.id;
      fillForm(a);
      publishBtn.textContent = '💾 Enregistrer les modifications';
      cancelBtn.hidden = false;
      statusEl.textContent = '✏️ Édition de « ' + a.name + ' »';
    }
    setView('studio');
    try { form.code.scrollIntoView({ block: 'center' }); } catch { /* noop */ }
    form.code.focus();
    schedulePreview();
  }

  // bannière de résultat d'import avec bouton « ouvrir dans l'éditeur »
  function showImportResult(app, label) {
    const box = root.querySelector('.dev-import-result');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = `
      <div class="imp-ok-head">✅ ${label} : <b class="imp-ok-name"></b> <span class="fx-muted">v${app.version || '1.0.0'}</span></div>
      <div class="fx-toolbar">
        <button class="fe-btn primary imp-edit" type="button">✏️ Ouvrir dans l’éditeur (coder)</button>
        <button class="fe-btn imp-goto-studio" type="button">✏️ Aller à l’onglet Studio</button>
      </div>`;
    box.querySelector('.imp-ok-name').textContent = app.name;
    box.querySelector('.imp-edit').addEventListener('click', () => openInEditor(app, false));
    box.querySelector('.imp-goto-studio').addEventListener('click', () => setView('studio'));
  }
  function hideImportResult() {
    const box = root.querySelector('.dev-import-result');
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }

  function renderList() {
    const catalog = allApps(winCtx.vfs, APPS);
    const state = loadStoreState(winCtx.vfs, catalog);
    const apps = loadPublished(winCtx.vfs).apps;
    listEl.innerHTML = '';
    if (!apps.length) {
      listEl.innerHTML = '<div class="fx-empty">Aucune app publiée pour le moment — choisissez un modèle puis publiez 👇 (ou importez un .alizapp.json)</div>';
      return;
    }
    for (const a of apps) {
      const row = document.createElement('div');
      row.className = 'dev-row';
      row.innerHTML = `
        <span class="st-card-icon">${a.icon}</span>
        <div class="fx-grow">
          <div class="dev-row-name"></div>
          <div class="fx-muted">${a.category} · v${a.version} · par ${a.publisher} · 📥 ${a.downloads || 0} dl${a.scan ? ' · ' + shieldBadge(a.scan) : ''}${a.verified ? ' · <span class="sec-verified">✅ vérifié par Aliz-OS</span>' : ''}${isInstalled(state, a.id) ? ' · ✅ installée' : ''}</div>
        </div>
        <div class="dev-row-actions"></div>
      `;
      row.querySelector('.dev-row-name').textContent = a.name;
      const actions = row.querySelector('.dev-row-actions');
      const mk = (label, cls, fn) => {
        const b = document.createElement('button');
        b.className = 'fe-btn ' + cls;
        b.textContent = label;
        b.addEventListener('click', fn);
        actions.appendChild(b);
        return b;
      };
      mk('▶ Tester', '', () => testApp(a.id));
      mk('🔍 Audit', '', () => {
        const scan = scanAppCode(a.code);
        const upd = updatePublishedApp(winCtx.vfs, a.id, { scan });
        invalidateLoaderCache(a.id);
        if (upd.verified) winCtx.notify(`✅ « ${a.name} » : audit Aliz-OS réussi (${scan.score}/100) — badge « vérifié » attribué`, 'success', 6000);
        else winCtx.notify(`🔍 audit « ${a.name} » : ${levelLabel(scan.level)} (${scan.score}/100, ${scan.totalFindings} signalements)`, scan.level === LEVELS.DANGER ? 'error' : 'info', 6000);
        renderList();
      });
      mk('✏️ Modifier', '', () => openInEditor(a, false));
      mk('⧉ Dupliquer', '', () => openInEditor(a, true));
      mk('📦 Exporter', '', () => {
        try {
          const pkg = exportApp(winCtx.vfs, a.id);
          downloadTextFile(slugify(a.name) + '.alizapp.json', JSON.stringify(pkg, null, 2));
          winCtx.notify(`📦 paquet « ${slugify(a.name)}.alizapp.json » téléchargé`, 'success');
        } catch (e) {
          winCtx.notify('Export impossible : ' + (e.message || e), 'error');
        }
      });
      mk('🗑 Supprimer', 'danger', () => deleteApp(a.id));
      listEl.appendChild(row);
    }
  }

  async function testApp(id) {
    clearError();
    try {
      let appId = id;
      if (!id) {
        const def = readForm();
        const err = validateAppSource(def.code);
        if (err) { showError(err); return; }
        if (!def.name) { showError('Donnez un nom à votre app.'); return; }
        await compileAppSource(def.code);
        const tmp = addRuntimeApp({ ...def, name: def.name + ' (test)' });
        appId = tmp.id;
        const catalog = allApps(winCtx.vfs, APPS);
        let st = loadStoreState(winCtx.vfs, catalog);
        if (!isInstalled(st, appId)) {
          st = install(st, appId, catalog);
          saveStoreState(winCtx.vfs, st, catalog);
        }
        winCtx.notify('🧪 Test lancé (app temporaire, non publiée)', 'info');
      }
      winCtx.openApp(appId);
    } catch (e) {
      showError(e.message || String(e));
      winCtx.notify('Échec du test : ' + (e.message || e), 'error');
    }
  }

  async function publish() {
    clearError();
    const def = readForm();
    if (!def.name) { showError('Donnez un nom à votre app.'); return; }
    const err = validateAppSource(def.code);
    if (err) { showError(err); return; }
    // garde-fou : scan de sécurité bloquant pour les apps dangereuses
    const scan = scanAppCode(def.code);
    lastScan = scan;
    renderScan(scan);
    if (scan.level === LEVELS.DANGER && !forceEl.checked) {
      showError(`🚨 Scan de sécurité : app classée « dangereuse » (score ${scan.score}/100, ${scan.totalFindings} signalements). Cochez « Publier malgré les risques » pour forcer la publication.`);
      winCtx.notify(`Publication bloquée : score de sécurité ${scan.score}/100 🚨`, 'error', 6000);
      return;
    }
    def.scan = scan;
    publishBtn.disabled = true;
    statusEl.textContent = 'Compilation…';
    try {
      await compileAppSource(def.code); // vérifie que le module s'importe et exporte mount
      if (editingId) {
        const updated = updatePublishedApp(winCtx.vfs, editingId, def);
        invalidateLoaderCache(editingId);
        winCtx.notify(`« ${updated.name} » mise à jour (v${updated.version}) 💾`, 'success');
      } else {
        const app = publishApp(winCtx.vfs, def);
        winCtx.notify(`${app.category === 'Jeux' ? '🎮' : '🚀'} « ${app.name} » publiée dans le Store (catégorie ${app.category})`, 'success', 6000);
      }
      winCtx.changed();
      winCtx.refreshApps?.();
      forceEl.checked = false;
      resetForm();
      renderList();
      schedulePreview();
    } catch (e) {
      showError(e.message || String(e));
      winCtx.notify('Publication impossible : ' + (e.message || e), 'error');
    } finally {
      publishBtn.disabled = false;
      statusEl.textContent = '';
    }
  }

  function deleteApp(id) {
    const def = loadPublished(winCtx.vfs).apps.find((a) => a.id === id);
    if (!def) return;
    if (!window.confirm(`Supprimer définitivement « ${def.name} » du Store ?`)) return;
    unpublishApp(winCtx.vfs, id);
    invalidateLoaderCache(id);
    const catalog = allApps(winCtx.vfs, APPS);
    let st = loadStoreState(winCtx.vfs, catalog);
    if (isInstalled(st, id)) {
      st = { ...st, installed: st.installed.filter((x) => x !== id), versions: { ...st.versions } };
      delete st.versions[id];
      saveStoreState(winCtx.vfs, st, catalog);
    }
    for (const w of [...(winCtx.wm?.windows || [])]) {
      if (w.appId === id) { try { winCtx.closeWindow(w.id); } catch { /* déjà fermée */ } }
    }
    if (editingId === id) resetForm();
    winCtx.changed();
    winCtx.refreshApps?.();
    winCtx.notify(`« ${def.name} » supprimée du Store 🗑`, 'info');
    renderList();
  }

  root.querySelector('.dev-new').addEventListener('click', resetForm);
  // v1.21.0 : nouveau JEU — catégorie Jeux + modèle de jeu autonome (sans import, compatible Blob URL)
  root.querySelector('.dev-new-game').addEventListener('click', () => {
    resetForm();
    form.cat.value = 'Jeux';
    form.icon.value = '🎮';
    form.w.value = 480;
    form.h.value = 520;
    const gt = TEMPLATES.find((t) => t.kind === 'game');
    if (gt) {
      form.code.value = gt.code;
      if (!form.name.value.trim()) form.name.value = gt.name.replace(/^[^\w\p{L}]+/u, '').trim();
    }
    statusEl.textContent = '🎮 Nouveau jeu — catégorie « Jeux », modèle prêt : codez, testez, publiez !';
    syncEditor();
    schedulePreview();
    form.code.focus();
  });
  root.querySelector('.dev-test').addEventListener('click', () => testApp(null));
  publishBtn.addEventListener('click', publish);
  cancelBtn.addEventListener('click', resetForm);

  resetForm();
  renderList();

  // Convention Aliz-OS : mount retourne une FONCTION de nettoyage (ou rien)
  return () => {
    clearTimeout(lintTimer);
    clearTimeout(pvTimer);
  };
}
