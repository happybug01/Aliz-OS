import { formatClock, formatDateLong } from '../core/settings.js';
import { listWindows } from '../core/wm.js';
import { getApp } from '../core/apps.js';

export function mountTaskbar(ctx, container) {
  const bar = document.createElement('div');
  bar.className = 'taskbar';
  bar.innerHTML = `
    <button class="taskbar-start" aria-label="Menu Démarrer" title="Menu Démarrer">
      <span class="start-logo">✦</span>
    </button>
    <div class="taskbar-tasks" role="toolbar" aria-label="Fenêtres ouvertes"></div>
    <div class="taskbar-right">
      <span class="taskbar-save" title="Sauvegarde automatique"></span>
      <div class="taskbar-clock"><span class="clock-time"></span><span class="clock-date"></span></div>
    </div>
  `;
  container.appendChild(bar);

  const tasksEl = bar.querySelector('.taskbar-tasks');
  const startBtn = bar.querySelector('.taskbar-start');
  const timeEl = bar.querySelector('.clock-time');
  const dateEl = bar.querySelector('.clock-date');
  const saveEl = bar.querySelector('.taskbar-save');

  startBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    ctx.toggleStartMenu();
  });

  function updateWindows() {
    tasksEl.innerHTML = '';
    for (const win of listWindows(ctx.wm)) {
      const app = getApp(win.appId);
      const btn = document.createElement('button');
      btn.className = 'task-btn';
      if (win.id === ctx.wm.activeId && win.state !== 'minimized') btn.classList.add('active');
      if (win.state === 'minimized') btn.classList.add('minimized');
      btn.innerHTML = `<span class="task-btn-icon">${app.icon}</span><span class="task-btn-title"></span>`;
      btn.querySelector('.task-btn-title').textContent = win.title;
      btn.title = win.title;
      btn.addEventListener('click', () => ctx.focusOrRestore(win.id));
      tasksEl.appendChild(btn);
    }
  }

  function tick() {
    const now = new Date();
    timeEl.textContent = formatClock(now, ctx.settings.clock24h).slice(0, 5);
    dateEl.textContent = now.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function setSavedIndicator(label) {
    saveEl.textContent = label || '';
  }

  tick();
  const timer = setInterval(tick, 1000);

  return {
    updateWindows,
    tick,
    setSavedIndicator,
    destroy: () => clearInterval(timer)
  };
}
