import { clipboardHistory, copyText, pasteText, clearClipboard } from '../core/clipboard.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-clipboard fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <strong>Historique du presse-papiers</strong>
      <span class="fx-spacer"></span>
      <button class="fe-btn fx-clear-all">🗑 Tout vider</button>
    </div>
    <div class="fx-list fx-clip-list"></div>
    <div class="fx-muted">Astuce : dans toute l'OS, <b>Ctrl+C</b> copie dans ce presse-papiers.</div>
  `;
  body.appendChild(app);
  const list = app.querySelector('.fx-clip-list');

  function render() {
    const items = clipboardHistory(winCtx.clipboard);
    list.innerHTML = '';
    if (!items.length) {
      const e = document.createElement('div');
      e.className = 'fx-empty';
      e.textContent = 'Aucune copie pour l’instant — copiez du texte (Ctrl+C) dans n’importe quelle app';
      list.appendChild(e);
      return;
    }
    items.forEach((t, i) => {
      const row = document.createElement('button');
      row.className = 'fx-item fx-clip-item';
      const span = document.createElement('span');
      span.className = 'fx-grow fx-mono';
      span.textContent = t.length > 120 ? t.slice(0, 120) + '…' : t;
      const cp = document.createElement('span');
      cp.className = 'fx-muted';
      cp.textContent = '📋 recopier';
      row.append(span, cp);
      row.title = t;
      row.addEventListener('click', () => {
        copyText(winCtx.clipboard, t);
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(t).catch(() => {});
        winCtx.notify('Recopié dans le presse-papiers', 'success');
      });
      list.appendChild(row);
    });
  }

  app.querySelector('.fx-clear-all').addEventListener('click', () => {
    clearClipboard(winCtx.clipboard);
    render();
    winCtx.notify('Presse-papiers vidé', 'info');
  });

  render();
}
