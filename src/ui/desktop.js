import { APPS, listDesktopApps } from '../core/apps.js';
import { allApps } from '../core/publisher.js';
import { loadStoreState } from '../core/store.js';
import { getWallpaper } from '../core/settings.js';
import { writeFile, joinPath, mkdir } from '../core/vfs.js';
import { readFileAsText } from './saveui.js';
import { isSaveFileName } from '../core/save.js';
import { showContextMenu, closeContextMenu } from './contextmenu.js';
// v1.22.0 — bureau personnalisable : icônes déplaçables, widgets, post-it
import {
  WIDGET_TYPES, sanitizeWidgets, sanitizeStickies,
  clampPos, gridSlot, quoteOfDay, nextId, STICKY_COLORS
} from '../core/deskitems.js';
import { effectiveWidgets } from '../core/settings.js';
import { loadJson } from '../core/datastore.js';

const WMO_ICON = { 0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️', 45: '🌫️', 48: '🌫️', 51: '🌦️', 53: '🌦️', 55: '🌧️', 61: '🌧️', 63: '🌧️', 65: '🌧️', 66: '🌨️', 67: '🌨️', 71: '❄️', 73: '❄️', 75: '❄️', 77: '❄️', 80: '🌦️', 81: '🌧️', 82: '🌧️', 85: '🌨️', 86: '🌨️', 95: '⛈️', 96: '⛈️', 99: '⛈️' };

export function mountDesktop(ctx, container) {
  const wallpaper = document.createElement('div');
  wallpaper.className = 'wallpaper';
  const icons = document.createElement('div');
  icons.className = 'desktop-icons';
  // v1.22.0 : couches widgets + post-it
  const widgetsEl = document.createElement('div');
  widgetsEl.className = 'desktop-widgets';
  const stickiesEl = document.createElement('div');
  stickiesEl.className = 'desktop-stickies';
  container.appendChild(wallpaper);
  container.appendChild(icons);
  container.appendChild(widgetsEl);
  container.appendChild(stickiesEl);
  const timers = { clock: null, weather: null };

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

  // v1.22.0 : rends un élément déplaçable (souris uniquement ; le tactile garde appui long)
  function makeDraggable(el, getPos, onDrop) {
    let drag = null;
    el.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'touch' || ev.button !== 0) return;
      if (ev.target.closest('button')) return;
      const p = getPos();
      drag = { sx: ev.clientX, sy: ev.clientY, ox: p.x, oy: p.y, moved: false, pos: null };
    });
    el.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      const dx = ev.clientX - drag.sx;
      const dy = ev.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true;
      if (drag.moved) {
        const pw = el.parentElement ? el.parentElement.clientWidth : container.clientWidth;
        const ph = el.parentElement ? el.parentElement.clientHeight : container.clientHeight;
        drag.pos = clampPos({ x: drag.ox + dx, y: drag.oy + dy }, pw || 1280, ph || 720, 96, 96);
        el.style.left = `${drag.pos.x}px`;
        el.style.top = `${drag.pos.y}px`;
        el.classList.add('dragging');
      }
    });
    const end = () => {
      if (drag && drag.moved && drag.pos) {
        el.classList.remove('dragging');
        el.dataset.dragged = '1';
        setTimeout(() => { delete el.dataset.dragged; }, 0);
        onDrop(drag.pos);
      }
      drag = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  function renderIcons() {
    icons.innerHTML = '';
    const catalog = allApps(ctx.vfs, APPS);
    const apps = listDesktopApps(loadStoreState(ctx.vfs, catalog), catalog);
    const positions = ctx.settings.iconPositions || {};
    apps.forEach((app, i) => {
      const btn = document.createElement('button');
      btn.className = 'desktop-icon';
      btn.dataset.appId = app.id;
      btn.title = `${app.name} — ${app.hint}`;
      // v1.22.0 : position persistée, sinon grille par défaut
      const p = positions[app.id] || gridSlot(i, container.clientWidth || 1280);
      btn.style.position = 'absolute';
      btn.style.left = `${p.x}px`;
      btn.style.top = `${p.y}px`;
      btn.innerHTML = `<span class="desktop-icon-glyph">${app.icon}</span><span class="desktop-icon-label"></span>`;
      btn.querySelector('.desktop-icon-label').textContent = app.name;
      btn.addEventListener('click', () => {
        if (btn.dataset.dragged) return;
        icons.querySelectorAll('.desktop-icon.selected').forEach((e) => e.classList.remove('selected'));
        btn.classList.add('selected');
      });
      btn.addEventListener('dblclick', () => {
        if (btn.dataset.dragged) return;
        ctx.openApp(app.id);
      });
      // v1.22.0 : drag & drop de l'icône
      makeDraggable(btn, () => positions[app.id] || gridSlot(i, container.clientWidth || 1280), (pos) => {
        ctx.settings.iconPositions = { ...(ctx.settings.iconPositions || {}), [app.id]: pos };
        ctx.changed();
      });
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
    });
  }

  // ---- v1.22.0 : widgets ----
  function addWidget(type) {
    const list = [...effectiveWidgets(ctx.settings)];
    const w = { id: nextId('w'), type, x: 16 + (list.length % 4) * 200, y: 16 + (list.length % 3) * 130 };
    list.push(w);
    ctx.settings.widgets = sanitizeWidgets(list);
    ctx.changed();
    renderWidgets();
  }

  async function renderWeatherWidget(body) {
    const prefs = loadJson(ctx.vfs, 'weather', { city: 'Paris' });
    body.innerHTML = `<span class="fx-muted">Météo : ${prefs.city || '—'}…</span>`;
    try {
      const geo = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(prefs.city || 'Paris')}&count=1&language=fr&format=json`)).json();
      const g = geo.results && geo.results[0];
      if (!g) throw new Error('ville introuvable');
      const f = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`)).json();
      const c = f.current;
      body.innerHTML = `<div class="wg-weather"><span class="wg-wicon">${WMO_ICON[c.weather_code] || '🌡️'}</span><div><b>${Math.round(c.temperature_2m)}°C</b><div class="fx-muted">${g.name} · min ${Math.round(f.daily.temperature_2m_min[0])}° / max ${Math.round(f.daily.temperature_2m_max[0])}°</div></div></div>`;
    } catch {
      body.innerHTML = `<span class="fx-muted">${prefs.city || '—'} — ouvrez l’app Météo 🌤️ pour charger les prévisions.</span>`;
    }
  }

  function renderBatteryWidget(body) {
    if (navigator.getBattery) {
      navigator.getBattery().then((b) => {
        const upd = () => { body.innerHTML = `<div class="wg-batt">${b.charging ? '🔌' : '🔋'} <b>${Math.round(b.level * 100)} %</b>${b.charging ? ' <span class="fx-muted">(en charge)</span>' : ''}</div>`; };
        upd();
        b.addEventListener('levelchange', upd);
        b.addEventListener('chargingchange', upd);
      }).catch(() => { body.textContent = '🔋 —'; });
    } else {
      body.textContent = '🔋 non disponible';
    }
  }

  function renderWidgets() {
    widgetsEl.innerHTML = '';
    const list = effectiveWidgets(ctx.settings);
    for (const w of list) {
      const type = WIDGET_TYPES.find((t) => t.id === w.type);
      const el = document.createElement('div');
      el.className = 'widget';
      el.dataset.wid = w.id;
      el.style.left = `${w.x}px`;
      el.style.top = `${w.y}px`;
      el.innerHTML = `<div class="widget-head"><span>${type ? type.icon : '▣'} ${type ? type.label : w.type}</span><button class="widget-x" title="Retirer le widget">✕</button></div><div class="widget-body"></div>`;
      const body = el.querySelector('.widget-body');
      if (w.type === 'clock') {
        body.innerHTML = `<div class="wg-clock">${new Date().toLocaleTimeString('fr-FR')}</div><div class="fx-muted">${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>`;
      } else if (w.type === 'quote') {
        body.textContent = `💬 ${quoteOfDay()}`;
      } else if (w.type === 'weather') {
        renderWeatherWidget(body);
      } else if (w.type === 'battery') {
        renderBatteryWidget(body);
      }
      makeDraggable(el, () => w, (pos) => {
        const cur = effectiveWidgets(ctx.settings).map((x) => (x.id === w.id ? { ...x, ...pos } : x));
        ctx.settings.widgets = sanitizeWidgets(cur);
        ctx.changed();
      });
      el.querySelector('.widget-x').addEventListener('click', (ev) => {
        ev.stopPropagation();
        ctx.settings.widgets = sanitizeWidgets(effectiveWidgets(ctx.settings).filter((x) => x.id !== w.id));
        ctx.changed();
        renderWidgets();
      });
      widgetsEl.appendChild(el);
    }
    if (timers.clock) clearInterval(timers.clock);
    timers.clock = setInterval(() => {
      const now = new Date().toLocaleTimeString('fr-FR');
      widgetsEl.querySelectorAll('.widget').forEach((el) => {
        const w = effectiveWidgets(ctx.settings).find((x) => x.id === el.dataset.wid);
        if (w && w.type === 'clock') {
          const c = el.querySelector('.wg-clock');
          if (c) c.textContent = now;
        }
      });
    }, 1000);
  }

  // ---- v1.22.0 : post-it ----
  function addSticky() {
    const list = [...(ctx.settings.stickies || [])];
    const s = { id: nextId('s'), text: 'Écrivez ici…', color: STICKY_COLORS[list.length % STICKY_COLORS.length], x: 240 + (list.length % 5) * 40, y: 120 + (list.length % 4) * 40 };
    list.push(s);
    ctx.settings.stickies = sanitizeStickies(list);
    ctx.changed();
    renderStickies();
  }

  function renderStickies() {
    stickiesEl.innerHTML = '';
    for (const s of (ctx.settings.stickies || [])) {
      const el = document.createElement('div');
      el.className = 'sticky';
      el.dataset.sid = s.id;
      el.style.background = s.color;
      el.style.left = `${s.x}px`;
      el.style.top = `${s.y}px`;
      el.innerHTML = `<div class="sticky-head"><button class="sticky-color" title="Changer la couleur">🎨</button><button class="sticky-x" title="Supprimer le post-it">✕</button></div><div class="sticky-text" contenteditable="true" spellcheck="false"></div>`;
      const txt = el.querySelector('.sticky-text');
      txt.textContent = s.text;
      txt.addEventListener('input', () => {
        const cur = (ctx.settings.stickies || []).map((x) => (x.id === s.id ? { ...x, text: txt.textContent.slice(0, 2000) } : x));
        ctx.settings.stickies = sanitizeStickies(cur);
        ctx.changed();
      });
      makeDraggable(el.querySelector('.sticky-head'), () => s, (pos) => {
        const cur = (ctx.settings.stickies || []).map((x) => (x.id === s.id ? { ...x, ...pos } : x));
        ctx.settings.stickies = sanitizeStickies(cur);
        ctx.changed();
        // repositionne sans tout re-rendre (le texte saisi serait perdu sinon)
        el.style.left = `${pos.x}px`;
        el.style.top = `${pos.y}px`;
      });
      el.querySelector('.sticky-color').addEventListener('click', (ev) => {
        ev.stopPropagation();
        const i = STICKY_COLORS.indexOf(s.color);
        const color = STICKY_COLORS[(i + 1) % STICKY_COLORS.length];
        ctx.settings.stickies = sanitizeStickies((ctx.settings.stickies || []).map((x) => (x.id === s.id ? { ...x, color } : x)));
        ctx.changed();
        el.style.background = color;
      });
      el.querySelector('.sticky-x').addEventListener('click', (ev) => {
        ev.stopPropagation();
        ctx.settings.stickies = sanitizeStickies((ctx.settings.stickies || []).filter((x) => x.id !== s.id));
        ctx.changed();
        renderStickies();
      });
      stickiesEl.appendChild(el);
    }
  }

  container.addEventListener('contextmenu', (ev) => {
    if (!ev.target.closest('button, input, textarea, a, [contenteditable]')) {
      ev.preventDefault();
      showContextMenu(ev.clientX, ev.clientY, [
        { icon: '📄', label: 'Nouveau fichier', action: () => ctx.newFileOnDesktop() },
        { icon: '📁', label: 'Nouveau dossier', action: () => ctx.newDirOnDesktop() },
        '-',
        { icon: '🕐', label: 'Widget : Horloge', action: () => addWidget('clock') },
        { icon: '🌤️', label: 'Widget : Météo', action: () => addWidget('weather') },
        { icon: '💬', label: 'Widget : Citation du jour', action: () => addWidget('quote') },
        { icon: '🔋', label: 'Widget : Batterie', action: () => addWidget('battery') },
        { icon: '📝', label: 'Nouveau post-it', action: () => addSticky() },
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

  // v1.24.0 — geste tactile : swipe horizontal sur le bureau = changer de bureau virtuel
  // (les boutons .taskbar-desktops restent visibles en mobile, le swipe en plus)
  let swipeStart = null;
  container.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType !== 'touch') return;
    if (ev.target.closest('button, input, textarea, a, .window, .widget, .sticky, [contenteditable]')) return;
    swipeStart = { x: ev.clientX, y: ev.clientY, t: Date.now() };
  });
  container.addEventListener('pointerup', (ev) => {
    if (!swipeStart || ev.pointerType !== 'touch') { swipeStart = null; return; }
    const dx = ev.clientX - swipeStart.x;
    const dy = ev.clientY - swipeStart.y;
    const elapsed = Date.now() - swipeStart.t;
    swipeStart = null;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5 || elapsed > 800) return; // swipe horizontal franc et rapide
    const cur = ctx.wm && ctx.wm.desktops ? ctx.wm.desktops.current : 0;
    const n = 4;
    const next = dx < 0 ? (cur + 1) % n : (cur - 1 + n) % n;
    ctx.switchDesktop(next);
    if (typeof ctx.notify === 'function') ctx.notify(`🖥️ Bureau ${next + 1}/${n}`, 'info', 1500);
  });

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
  renderWidgets();
  renderStickies();

  return {
    applyWallpaper,
    refresh: () => { renderIcons(); renderWidgets(); renderStickies(); }
  };
}
