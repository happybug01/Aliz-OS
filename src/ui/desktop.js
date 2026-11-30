import { listDesktopApps } from '../core/apps.js';
import { getWallpaper } from '../core/settings.js';
import { writeFile, joinPath } from '../core/vfs.js';
import { readFileAsText } from './saveui.js';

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

  async function dropFiles(ev) {
    const files = ev.dataTransfer && ev.dataTransfer.files ? [...ev.dataTransfer.files] : [];
    if (files.length === 0) return;
    let done = 0;
    for (const file of files) {
      try {
        const text = await readFileAsText(file);
        writeFile(ctx.vfs, joinPath('/Téléchargements', file.name), text);
        done += 1;
      } catch (err) {
        ctx.notify(`Import impossible : ${file.name} (${err.message})`, 'error');
      }
    }
    if (done > 0) {
      ctx.changed();
      ctx.notify(`${done} fichier${done > 1 ? 's' : ''} déposé${done > 1 ? 's' : ''} dans /Téléchargements ⬇️`, 'save');
    }
  }

  container.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    wallpaper.classList.add('drop-target');
  });
  container.addEventListener('dragleave', () => wallpaper.classList.remove('drop-target'));
  container.addEventListener('drop', (ev) => {
    ev.preventDefault();
    wallpaper.classList.remove('drop-target');
    dropFiles(ev);
  });

  applyWallpaper();
  renderIcons();

  return {
    applyWallpaper,
    refresh: renderIcons
  };
}
