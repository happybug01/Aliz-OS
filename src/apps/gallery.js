import { WALLPAPERS, getWallpaper } from '../core/settings.js';
import { readFileAsText } from '../ui/saveui.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-gallery';
  app.innerHTML = `
    <div class="ga-head">
      <h2>🖼️ Fonds d'écran</h2>
      <span class="ga-hint">Cliquez sur un aperçu pour l'appliquer au bureau. Actuel : <strong class="ga-current"></strong></span>
      <button class="st-btn ga-upload">⬆️ Importer une image comme fond…</button>
    </div>
    <div class="ga-grid"></div>
  `;
  body.appendChild(app);
  const grid = app.querySelector('.ga-grid');
  const current = app.querySelector('.ga-current');

  app.querySelector('.ga-upload').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        if (dataUrl.length > 380000) {
          winCtx.notify('Image trop lourde (max ~380 Ko en dataURL)', 'error');
          return;
        }
        winCtx.setSetting('customWallpaper', dataUrl);
        winCtx.setSetting('wallpaper', 'custom');
        winCtx.notify('Fond d\'écran personnalisé appliqué ✨', 'success');
        render();
      };
      reader.readAsDataURL(file);
    };
    input.click();
  });

  function render() {
    current.textContent = getWallpaper(winCtx.settings.wallpaper).label;
    grid.innerHTML = '';
    for (const w of WALLPAPERS) {
      const b = document.createElement('button');
      b.className = `ga-card ${w.className}` + (winCtx.settings.wallpaper === w.id ? ' active' : '');
      if (w.id === 'custom') {
        if (winCtx.settings.customWallpaper) {
          b.style.backgroundImage = `url("${winCtx.settings.customWallpaper}")`;
          b.style.backgroundSize = 'cover';
          b.style.backgroundPosition = 'center';
        } else {
          b.classList.add('ga-custom-empty');
        }
      }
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
