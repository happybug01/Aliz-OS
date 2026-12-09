// Aliz-OS v1.22.0 — 🏆 Succès : achievements des jeux (progression + débloqués).
import { loadJson } from '../core/datastore.js';
import { ACHIEVEMENTS, sanitizeStats, sanitizeUnlocked, allProgress } from '../core/achievements.js';
import { APPS } from '../core/apps.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-succes fx-app';
  app.innerHTML = `
    <div class="fx-toolbar">
      <span class="fx-title">🏆 Succès</span>
      <span class="fx-spacer"></span>
      <span class="fx-muted sc-summary"></span>
    </div>
    <div class="fx-list sc-list"></div>
  `;
  body.appendChild(app);

  function render() {
    const raw = loadJson(winCtx.vfs, 'achievements', null) || {};
    const stats = sanitizeStats(raw.stats);
    const unlocked = sanitizeUnlocked(raw.unlocked);
    const totalGames = APPS.filter((a) => a.category === 'Jeux').length;
    const all = allProgress(stats, unlocked, { totalGames });
    const done = all.filter((a) => a.unlocked).length;
    app.querySelector('.sc-summary').textContent = `${done}/${all.length} débloqués · ${stats.gamesPlayed.length}/${totalGames} jeux joués · ${Math.round(stats.totalBest)} pts de records`;
    const list = app.querySelector('.sc-list');
    list.innerHTML = '';
    for (const a of all) {
      const pct = Math.min(100, Math.round((a.current / a.target) * 100));
      const row = document.createElement('div');
      row.className = `fx-item sc-item${a.unlocked ? ' unlocked' : ''}`;
      row.innerHTML = `
        <span class="sc-icon">${a.unlocked ? a.def.icon : '🔒'}</span>
        <span class="fx-grow"><b class="sc-name"></b><span class="fx-muted sc-desc"></span>
          <span class="sc-bar"><i style="width:${pct}%"></i></span>
        </span>
        <span class="fx-muted sc-prog">${a.unlocked ? '✅' : `${a.current}/${a.target}`}</span>
      `;
      row.querySelector('.sc-name').textContent = a.def.name;
      row.querySelector('.sc-desc').textContent = ` — ${a.def.desc}`;
      list.appendChild(row);
    }
    winCtx.setTitle(`Succès (${done}/${all.length})`);
  }

  render();
  const t = setInterval(render, 5000); // se rafraîchit si on joue dans une autre fenêtre
  return () => clearInterval(t);
}
