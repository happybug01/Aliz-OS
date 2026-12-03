import { APPS, listDesktopApps } from '../core/apps.js';
import { allApps } from '../core/publisher.js';
import { loadStoreState } from '../core/store.js';
import { getWallpaper } from '../core/settings.js';
import { writeFile, joinPath, mkdir } from '../core/vfs.js';
import { readFileAsText } from './saveui.js';
import { isSaveFileName } from '../core/save.js';
import { showContextMenu, closeContextMenu } from './contextmenu.js';

export function mountDesktop(ctx, container) {
  const wallpaper = document.createElement('div');
  wallpaper.className = 'wallpaper';
  const icons = document.createElement('div');
  icons.className = 'desktop-icons';
  container.appendChild(wallpaper);
  container.appendChild(icons);

  function applyWallpaper() {
    const wp = getWallpaper(ctx.settings.wallpaper);
    wallpaper.className = `wallpaper ${wp.className}`;
    if (wp.id === 'custom' && ctx.settings.customWallpaper) {
      wallpaper.style.backgroundImage = `url("${ctx.settings.customWallpaper}")`;
      wallpaper.style.backgroundSize = 'cover';
      wallpaper.style.backgroundPosition = 'center';
    } else {
      wallpaper.style.backgroundImage = '';
      wallpaper.style.backgroundSize = '';
    }
  }

  function renderIcons() {
    icons.innerHTML = '';
    const catalog = allApps(ctx.vfs, APPS);
    for (const app of listDesktopApps(loadStoreState(ctx.vfs, catalog), catalog)) {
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
      if (ctx.deviceMode === 'mobile') {
        btn.addEventListener('click', () => ctx.openApp(app.id));
      }
      btn.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') ctx.openApp(app.id);
      });
      btn.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        showContextMenu(ev.clientX, ev.clientY, [
          { icon: '▶️', label: `Ouvrir ${app.name}`, action: () => ctx.openApp(app.id) }
        ]);
      });
      let pressTimer = null;
      btn.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType !== 'touch') return;
        pressTimer = setTimeout(() => {
          showContextMenu(ev.clientX, ev.clientY, [
            { icon: '▶️', label: `Ouvrir ${app.name}`, action: () => ctx.openApp(app.id) }
          ]);
        }, 550);
      });
      btn.addEventListener('pointerup', () => clearTimeout(pressTimer));
      btn.addEventListener('pointercancel', () => clearTimeout(pressTimer));
      btn.addEventListener('pointermove', () => clearTimeout(pressTimer));
      icons.appendChild(btn);
    }
  }

  container.addEventListener('contextmenu', (ev) => {
    if (ev.target === wallpaper || ev.target === icons) {
      ev.preventDefault();
      showContextMenu(ev.clientX, ev.clientY, [
        { icon: '📄', label: 'Nouveau fichier', action: () => ctx.newFileOnDesktop() },
        { icon: '📁', label: 'Nouveau dossier', action: () => ctx.newDirOnDesktop() },
        '-',
        { icon: '🖼️', label: 'Changer le fond d\'écran…', action: () => ctx.openApp('gallery') },
        { icon: '🔍', label: 'Recherche universelle', action: () => ctx.toggleSpotlight() },
        { icon: '💾', label: 'Télécharger la sauvegarde', action: () => ctx.exportSaveNow() },
        '-',
        { icon: '⚙️', label: 'Paramètres', action: () => ctx.openApp('settings') }
      ]);
    }
  });

  container.addEventListener('pointerdown', () => closeContextMenu());

  function dismissSelection(ev) {
    if (ev.target === icons || ev.target === wallpaper) {
      icons.querySelectorAll('.desktop-icon.selected').forEach((e) => e.classList.remove('selected'));
    }
  }
  container.addEventListener('mousedown', dismissSelection);

  async function dropFiles(ev) {
    const files = ev.dataTransfer && ev.dataTransfer.files ? [...ev.dataTransfer.files] : [];
    if (files.length === 0) return;
    const saveFile = files.find((f) => isSaveFileName(f.name));
    if (saveFile) {
      if (window.confirm(`Restaurer la sauvegarde « ${saveFile.name} » ? Tout l'état actuel sera remplacé.`)) {
        await ctx.restoreSaveFile(saveFile);
      }
      return;
    }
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
