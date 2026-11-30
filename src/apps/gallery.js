import { WALLPAPERS, getWallpaper } from '../core/settings.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-gallery';
  app.innerHTML = `
    <div class="ga-head">
      <h2>🖼️ Fonds d'écran</h2>
      <span class="ga-hint">Cliquez sur un aperçu pour l'appliquer au bureau. Actuel : <strong class="ga-current"></strong></span>
    </div>
    <div class="ga-grid"></div>
  `;
  body.appendChild(app);
  const grid = app.querySelector('.ga-grid');
  const current = app.querySelector('.ga-current');

  function render() {
    current.textContent = getWallpaper(winCtx.settings.wallpaper).label;
    grid.innerHTML = '';
    for (const w of WALLPAPERS) {
      const b = document.createElement('button');
      b.className = `ga-card ${w.className}` + (winCtx.settings.wallpaper === w.id ? ' active' : '');
      b.innerHTML = `<span class="ga-label"></span>`;
      b.querySelector('.ga-label').textContent = w.label;
      b.addEventListener('click', () => {
        winCtx.setSetting('wallpaper', w.id);
        winCtx.notify(`Fond d'écran : ${w.label} ✨`, 'success');
        render();
      });
      grid.appendChild(b);
    }
  }

  render();
  return () => {};
}
