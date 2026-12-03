import { collectSysInfo } from '../core/sysinfo.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-sysinfo fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="st-logo">🖥️</span><strong>Informations système</strong>
      <span class="fx-spacer"></span>
      <button class="fe-btn fx-refresh">🔄 Actualiser</button>
    </div>
    <div class="fx-list fx-sysinfo-list"></div>
  `;
  body.appendChild(app);
  const list = app.querySelector('.fx-sysinfo-list');

  function row(k, v) {
    return `<div class="fx-item fx-sysinfo-row"><span class="fx-muted st-k">${k}</span><span class="fx-grow fx-mono st-v"></span></div>`;
  }

  function render() {
    const info = collectSysInfo(navigator, window);
    const rows = [
      ['Système d’exploitation', info.platform],
      ['Navigateur (UA)', info.userAgent],
      ['Langue', [info.language, ...info.languages].filter(Boolean).join(', ')],
      ['Cœurs CPU', info.hardwareConcurrency ?? '—'],
      ['RAM (deviceMemory)', info.deviceMemoryGB ? `${info.deviceMemoryGB} Go` : '—'],
      ['Écran', info.screen ? `${info.screen.w}×${info.screen.h} · ${info.screen.colorDepth} bits · ratio ${info.screen.pixelRatio}` : '—'],
      ['Fenêtre', info.viewport ? `${info.viewport.w}×${info.viewport.h}` : '—'],
      ['Connexion', info.online === null ? '—' : info.online ? 'en ligne 🟢' : 'hors ligne 🔴'],
      ['Cookies', info.cookieEnabled === null ? '—' : info.cookieEnabled ? 'activés' : 'bloqués'],
      ['Tactile', info.touch === null ? '—' : info.touch ? `${'oui'}` : 'non'],
      ['WebGL', info.webgl]
    ];
    list.innerHTML = rows.map(([k, v]) => row(k, v)).join('');
    list.querySelectorAll('.st-v').forEach((el, i) => { el.textContent = String(rows[i][1]); });
    if (navigator.getBattery) {
      navigator.getBattery().then((b) => {
        const el = document.createElement('div');
        el.className = 'fx-item fx-sysinfo-row';
        el.innerHTML = `<span class="fx-muted st-k">Batterie</span><span class="fx-grow fx-mono">${Math.round(b.level * 100)}% ${b.charging ? '⚡ en charge' : '🔋'}</span>`;
        list.appendChild(el);
      }).catch(() => {});
    }
  }

  app.querySelector('.fx-refresh').addEventListener('click', render);
  render();
}
