// Aliz-OS v1.22.0 — 📚 Aide : documentation embarquée (docs/*.md servies par GitHub Pages)
// + raccourcis clavier + crédits.
import { renderMarkdown } from '../core/markdown.js';
import { shortcutList } from '../core/shortcuts.js';
import { OS_VERSION } from '../core/seed.js';

const FALLBACK = `# Aide Aliz-OS

Bienvenue dans **Aliz-OS v${OS_VERSION}** !

- **Ctrl+Espace** : menu Démarrer · **Ctrl+K** : recherche universelle
- **Alt+Tab** : changer de fenêtre · **Ctrl+W** : fermer · **Ctrl+1..4** : bureaux virtuels
- **Ctrl+Alt+S** : télécharger la sauvegarde \`.alizeos.json\`
- Clic droit sur le bureau : menu contextuel

La documentation complète est dans le dépôt GitHub (\`docs/\`) — ouvrez https://github.com/happybug01/Aliz-OS/tree/main/docs
`;

function docsBase() {
  // racine du site (fonctionne sur alizos.jo3.org/ ET happybug01.github.io/Aliz-OS/)
  return location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
}

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-aide fx-app';
  app.innerHTML = `
    <nav class="ck-tabs aide-tabs">
      <button class="ck-tab active" data-tab="doc">📖 Fonctionnalités</button>
      <button class="ck-tab" data-tab="raccourcis">⌨️ Raccourcis</button>
      <button class="ck-tab" data-tab="apropos">ℹ️ À propos</button>
    </nav>
    <section class="aide-panel" data-panel="doc"><div class="aide-doc md-body">Chargement de la documentation…</div></section>
    <section class="aide-panel" data-panel="raccourcis" hidden><div class="fx-list aide-shortcuts"></div></section>
    <section class="aide-panel" data-panel="apropos" hidden>
      <div class="aide-about">
        <div class="aide-logo">✦</div>
        <h2>Aliz-OS <span class="fx-muted">v${OS_VERSION}</span></h2>
        <p>Système d’exploitation complet dans le navigateur — zéro dépendance, zéro build.</p>
        <p class="fx-muted">Site : alizos.jo3.org · miroir : happybug01.github.io/Aliz-OS · dépôt : github.com/happybug01/Aliz-OS</p>
      </div>
    </section>
  `;
  body.appendChild(app);

  const tabs = app.querySelectorAll('.ck-tab');
  tabs.forEach((t) => t.addEventListener('click', () => {
    tabs.forEach((x) => x.classList.toggle('active', x === t));
    app.querySelectorAll('.aide-panel').forEach((p) => { p.hidden = p.dataset.panel !== t.dataset.tab; });
  }));

  // doc markdown servie par le site (docs/FEATURES.md)
  const docEl = app.querySelector('.aide-doc');
  fetch(`${docsBase()}docs/FEATURES.md?t=${Date.now()}`)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((md) => { docEl.innerHTML = renderMarkdown(md); })
    .catch(() => { docEl.innerHTML = renderMarkdown(FALLBACK); });

  // raccourcis
  const sc = app.querySelector('.aide-shortcuts');
  for (const s of shortcutList()) {
    const row = document.createElement('div');
    row.className = 'fx-item';
    row.innerHTML = `<span class="fx-grow"></span><kbd></kbd>`;
    row.querySelector('.fx-grow').textContent = s.desc || s.id;
    row.querySelector('kbd').textContent = s.combo;
    sc.appendChild(row);
  }

  winCtx.setTitle(`Aide — Aliz-OS v${OS_VERSION}`);
  return () => {};
}
