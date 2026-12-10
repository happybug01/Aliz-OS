import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const V = pkg.version;

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

const modules = walk(join(ROOT, 'src')).map((p) => './' + relative(ROOT, p).split('\\').join('/'));
const imports = {};
for (const m of modules) imports[m] = `${m}?v=${V}`;

let html = readFileSync(join(ROOT, 'index.html'), 'utf8');

html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
html = html.replace(/<script type="module">\s*var V =[\s\S]*?<\/script>\s*/, '');

html = html.replace(
  // on capture le chemin SANS query existante (?v=...) pour ne pas accumuler les versions
  /<link rel="stylesheet" href="(\.\/styles\/[^"?]+)(?:\?[^"]*)?" \/>/g,
  (m, href) => `<link rel="stylesheet" href="${href}?v=${V}" />`
);

if (!html.includes('http-equiv="Cache-Control"')) {
  html = html.replace(
    /<meta name="viewport"[^>]*\/>/,
    (m) => m + `\n    <meta http-equiv="Cache-Control" content="no-cache" />`
  );
}

const loader = `<script type="importmap">
${JSON.stringify({ imports }, null, 2)}
    </script>
    <script type="module">
      var V = '${V}';
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }).catch(function () {});
      }
      if (window.caches) {
        caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); }).catch(function () {});
      }
      import('./src/main.js').catch(function (err) {
        var d = document.createElement('div');
        d.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#0b0e1a;color:#eef1ff;font:15px system-ui,sans-serif;text-align:center;padding:2rem;z-index:99999';
        var msg = String((err && err.message) || err).replace(/[<>&]/g, '');
        d.innerHTML = '<div><h1 style="margin:0 0 8px">\\u26a0 Aliz\\u00e9OS n\\'a pas pu d\\u00e9marrer</h1><p style="color:#9aa3c0;max-width:520px">' + msg + '</p><p>Rechargez la page (Ctrl+F5). Si le probl\\u00e8me persiste, videz le cache du navigateur.</p><button onclick="location.reload()" style="margin-top:12px;padding:10px 18px;border-radius:10px;border:0;background:#7c6cff;color:#fff;font:inherit;cursor:pointer">Recharger</button></div>';
        document.body.appendChild(d);
      });
    </script>`;

const oldSw = /<script>\s*if \('serviceWorker' in navigator[\s\S]*?<\/script>\s*<script type="module" src="\.\/src\/main\.js"><\/script>/;
if (oldSw.test(html)) {
  html = html.replace(oldSw, loader);
} else if (!html.includes('var V =')) {
  html = html.replace('</body>', '    ' + loader + '\n  </body>');
}

if (!html.includes('importmap')) throw new Error('importmap non injectée — index.html modifié ?');
if (html.includes('serviceWorker.register')) throw new Error('enregistrement SW encore présent');

writeFileSync(join(ROOT, 'index.html'), html);

const sw = join(ROOT, 'sw.js');
if (existsSync(sw)) rmSync(sw);

console.log(`bust OK — version ${V}, ${modules.length} modules versionnés, sw.js supprimé`);
