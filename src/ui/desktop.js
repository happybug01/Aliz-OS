import { listDesktopApps } from '../core/apps.js';
import { getWallpaper } from '../core/settings.js';

export function mountDesktop(ctx, container) {
  const wallpaper = document.createElement('div');
  wallpaper.className = 'wallpaper';
  const icons = document.createElement('div');
  icons.className = 'desktop-icons';
  container.appendChild(wallpaper);
  container.appendChild(icons);

  function applyWallpaper() {
    wallpaper.className = `wallpaper ${getWallpaper(ctx.settings.wallpaper).className}`;
  }

  function renderIcons() {
    icons.innerHTML = '';
    for (const app of listDesktopApps()) {
      const btn = document.createElement('button');
      btn.className = 'desktop-icon';
      btn.dataset.appId = app.id;
      btn.title = `${app.name} — ${app.hint}`;
      btn.innerHTML = `<span class="desktop-icon-glyph">${app.icon}</span><span class="desktop-icon-label"></span>`;
      btn.querySelector('.desktop-icon-label').textContent = app.name;
      btn.addEventListener('click', () => {
        icons.querySelectorAll('.desktop-icon.selected').forEach((e) => e.classList.remove('selected'));
        btn.classList.add('selected');
      });
      btn.addEventListener('dblclick', () => ctx.openApp(app.id));
      btn.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') ctx.openApp(app.id);
      });
      icons.appendChild(btn);
    }
  }

  function dismissSelection(ev) {
    if (ev.target === icons || ev.target === wallpaper) {
      icons.querySelectorAll('.desktop-icon.selected').forEach((e) => e.classList.remove('selected'));
    }
  }
  container.addEventListener('mousedown', dismissSelection);

  applyWallpaper();
  renderIcons();

  return {
    applyWallpaper,
    refresh: renderIcons
  };
}
