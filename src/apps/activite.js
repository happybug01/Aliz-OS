// Aliz-OS v1.22.0 — 📊 Activité : statistiques d'utilisation de l'OS (ouvertures, temps par app).
import { allApps } from '../core/publisher.js';
import { APPS } from '../core/apps.js';
import { sanitizeUsage, createUsage, totalMinutes, totalOpens, topApps, lastDays, fmtMinutes } from '../core/usage.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-activite fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="fx-title">📊 Activité</span>
      <span class="fx-spacer"></span>
      <button class="fe-btn ac-reset" title="Remettre les compteurs à zéro">🧹 Réinitialiser</button>
    </div>
    <div class="ac-cards">
      <div class="ac-card"><div class="ac-num ac-opens">0</div><div class="ac-label">ouvertures d'apps</div></div>
      <div class="ac-card"><div class="ac-num ac-time">0</div><div class="ac-label">temps total dans l'OS</div></div>
      <div class="ac-card"><div class="ac-num ac-apps">0</div><div class="ac-label">apps utilisées</div></div>
    </div>
    <div class="ac-section"><h3>7 derniers jours</h3><canvas class="ac-chart" width="560" height="150"></canvas></div>
    <div class="ac-section"><h3>Apps les plus utilisées</h3><div class="ac-top fx-list"></div></div>
  `;
  body.appendChild(app);

  const catalog = allApps(winCtx.vfs, APPS);
  const nameOf = (id) => catalog.find((a) => a.id === id)?.name || id;
  const iconOf = (id) => catalog.find((a) => a.id === id)?.icon || '📦';

  function usage() {
    return sanitizeUsage(winCtx.settings.usage || createUsage());
  }

  function render() {
    const u = usage();
    app.querySelector('.ac-opens').textContent = String(totalOpens(u));
    app.querySelector('.ac-time').textContent = fmtMinutes(totalMinutes(u));
    app.querySelector('.ac-apps').textContent = String(Object.keys(u.minutes || {}).length);

    // graphique 7 jours
    const cv = app.querySelector('.ac-chart');
    const ctx2d = cv.getContext('2d');
    const days = lastDays(u, 7);
    const max = Math.max(1, ...days.map((d) => d.minutes));
    ctx2d.clearRect(0, 0, cv.width, cv.height);
    const bw = cv.width / days.length;
    days.forEach((d, i) => {
      const h = Math.round((d.minutes / max) * (cv.height - 34));
      const x = i * bw + 6;
      const y = cv.height - 26 - h;
      ctx2d.fillStyle = 'var(--accent)';
      ctx2d.globalAlpha = d.day === days[days.length - 1].day ? 1 : 0.65;
      ctx2d.fillRect(x, y, bw - 12, Math.max(2, h));
      ctx2d.globalAlpha = 1;
      ctx2d.fillStyle = 'var(--text-dim)';
      ctx2d.font = '10px system-ui';
      ctx2d.textAlign = 'center';
      ctx2d.fillText(d.label, x + (bw - 12) / 2, cv.height - 12);
      if (d.minutes >= 1) ctx2d.fillText(fmtMinutes(d.minutes), x + (bw - 12) / 2, y - 4);
    });

    // top apps
    const topEl = app.querySelector('.ac-top');
    topEl.innerHTML = '';
    const top = topApps(u, 8);
    if (!top.length) {
      const empty = document.createElement('div');
      empty.className = 'fx-empty';
      empty.textContent = 'Aucune activité enregistrée pour l’instant — lancez des applications !';
      topEl.appendChild(empty);
      return;
    }
    for (const t of top) {
      const row = document.createElement('div');
      row.className = 'fx-item';
      const share = totalMinutes(u) > 0 ? Math.round((t.minutes / totalMinutes(u)) * 100) : 0;
      row.innerHTML = `<span>${iconOf(t.appId)}</span><span class="fx-grow"></span><span class="ac-bar"><i style="width:${share}%"></i></span><b></b><span class="fx-muted">${t.opens}×</span>`;
      row.children[1].textContent = nameOf(t.appId);
      row.querySelector('b').textContent = fmtMinutes(t.minutes);
      topEl.appendChild(row);
    }
  }

  app.querySelector('.ac-reset').addEventListener('click', () => {
    if (!window.confirm('Remettre toutes les statistiques d’utilisation à zéro ?')) return;
    winCtx.settings.usage = createUsage();
    winCtx.changed();
    winCtx.notify('Statistiques réinitialisées 🧹', 'success');
    render();
  });

  render();
  return () => {};
}
