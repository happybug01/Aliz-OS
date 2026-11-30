import { THEMES, WALLPAPERS, ACCENTS, formatBytes } from '../core/settings.js';
import { treeSize, countNodes } from '../core/vfs.js';
import { pickSaveFile, importSaveFile } from '../ui/saveui.js';
import { loadAutosave } from '../ui/storage.js';
import { importSave } from '../core/save.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-settings';
  app.innerHTML = `
    <nav class="st-nav">
      <button data-tab="profil" class="st-tab active">👤 Profil</button>
      <button data-tab="apparence" class="st-tab">🎨 Apparence</button>
      <button data-tab="sauvegarde" class="st-tab">💾 Sauvegarde</button>
      <button data-tab="systeme" class="st-tab">🖥️ Système</button>
    </nav>
    <div class="st-panels">
      <section class="st-panel" data-panel="profil">
        <h2>Profil</h2>
        <label class="st-field">
          <span>Nom d'utilisateur</span>
          <input class="st-username" type="text" maxlength="40" />
        </label>
        <p class="st-hint">Ce nom apparaît sur l'écran de verrouillage, dans le menu Démarrer et dans le terminal.</p>
      </section>
      <section class="st-panel" data-panel="apparence" hidden>
        <h2>Apparence</h2>
        <div class="st-field"><span>Thème</span><div class="st-segmented st-themes"></div></div>
        <div class="st-field"><span>Fond d'écran</span><div class="st-wallpapers"></div></div>
        <div class="st-field"><span>Couleur d'accent</span><div class="st-accents"></div></div>
        <label class="st-field st-toggle">
          <span>Horloge au format 24 h</span>
          <input class="st-clock24" type="checkbox" />
        </label>
      </section>
      <section class="st-panel" data-panel="sauvegarde" hidden>
        <h2>Sauvegarde portable</h2>
        <p class="st-hint">Téléchargez un fichier <code>.alizeos.json</code> contenant tout votre bureau (fichiers, réglages, thème). Sur une autre machine, choisissez « Restaurer une sauvegarde » : tout revient exactement comme vous l'avez laissé. Le fichier est signé (empreinte) et versionné ; un fichier modifié est rejeté.</p>
        <div class="st-actions">
          <button class="st-btn primary st-export">⬇️ Télécharger la sauvegarde</button>
          <button class="st-btn st-import">⬆️ Restaurer une sauvegarde…</button>
        </div>
        <div class="st-field"><span>Dernier enregistrement automatique</span><span class="st-lastsave">—</span></div>
        <label class="st-field st-toggle">
          <span>Sauvegarde automatique dans ce navigateur</span>
          <input class="st-autosave" type="checkbox" />
        </label>
        <div class="st-field"><span>Espace utilisé (disque virtuel)</span><span class="st-usage">—</span></div>
        <div class="st-danger-zone">
          <h3>Zone dangereuse</h3>
          <button class="st-btn danger st-reset">🗑️ Réinitialiser AlizéOS</button>
          <p class="st-hint">Efface la sauvegarde automatique de ce navigateur et recharge un système neuf. Pensez à télécharger votre sauvegarde avant !</p>
        </div>
      </section>
      <section class="st-panel" data-panel="systeme" hidden>
        <h2>Système</h2>
        <div class="st-field"><span>Version</span><span>AlizéOS 1.0.0</span></div>
        <div class="st-field"><span>Format de sauvegarde</span><span>v1 (.alizeos.json)</span></div>
        <div class="st-field"><span>Fichiers / dossiers</span><span class="st-counts">—</span></div>
        <div class="st-field"><span>Navigateur</span><span class="st-browser"></span></div>
      </section>
    </div>
  `;
  body.appendChild(app);

  const tabs = app.querySelectorAll('.st-tab');
  const panels = app.querySelectorAll('.st-panel');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.toggle('active', t === tab));
      panels.forEach((p) => {
        p.hidden = p.dataset.panel !== tab.dataset.tab;
      });
    });
  });

  const usernameInput = app.querySelector('.st-username');
  usernameInput.value = winCtx.settings.userName;
  let usernameTimer = null;
  usernameInput.addEventListener('input', () => {
    clearTimeout(usernameTimer);
    usernameTimer = setTimeout(() => {
      winCtx.setSetting('userName', usernameInput.value);
    }, 350);
  });

  const themesEl = app.querySelector('.st-themes');
  for (const t of THEMES) {
    const b = document.createElement('button');
    b.className = 'st-seg' + (winCtx.settings.theme === t.id ? ' active' : '');
    b.textContent = t.label;
    b.addEventListener('click', () => {
      winCtx.setSetting('theme', t.id);
      themesEl.querySelectorAll('.st-seg').forEach((x) => x.classList.toggle('active', x === b));
    });
    themesEl.appendChild(b);
  }

  const wallpapersEl = app.querySelector('.st-wallpapers');
  for (const w of WALLPAPERS) {
    const b = document.createElement('button');
    b.className = `st-wall ${w.className}` + (winCtx.settings.wallpaper === w.id ? ' active' : '');
    b.title = w.label;
    b.innerHTML = `<span></span>`;
    b.querySelector('span').textContent = w.label;
    b.addEventListener('click', () => {
      winCtx.setSetting('wallpaper', w.id);
      wallpapersEl.querySelectorAll('.st-wall').forEach((x) => x.classList.toggle('active', x === b));
    });
    wallpapersEl.appendChild(b);
  }

  const accentsEl = app.querySelector('.st-accents');
  for (const a of ACCENTS) {
    const b = document.createElement('button');
    b.className = 'st-accent' + (winCtx.settings.accent === a ? ' active' : '');
    b.style.background = a;
    b.title = a;
    b.addEventListener('click', () => {
      winCtx.setSetting('accent', a);
      accentsEl.querySelectorAll('.st-accent').forEach((x) => x.classList.toggle('active', x === b));
    });
    accentsEl.appendChild(b);
  }

  const clockToggle = app.querySelector('.st-clock24');
  clockToggle.checked = winCtx.settings.clock24h;
  clockToggle.addEventListener('change', () => winCtx.setSetting('clock24h', clockToggle.checked));

  const autosaveToggle = app.querySelector('.st-autosave');
  autosaveToggle.checked = winCtx.settings.autosave;
  autosaveToggle.addEventListener('change', () => winCtx.setSetting('autosave', autosaveToggle.checked));

  function refreshSaveInfo() {
    const raw = loadAutosave();
    if (raw) {
      try {
        const parsed = importSave(raw);
        app.querySelector('.st-lastsave').textContent = parsed.savedAt
          ? new Date(parsed.savedAt).toLocaleString('fr-FR')
          : 'oui';
      } catch {
        app.querySelector('.st-lastsave').textContent = 'présente mais illisible';
      }
    } else {
      app.querySelector('.st-lastsave').textContent = 'aucune (sauvegarde auto désactivée ou jamais modifiée)';
    }
    const counts = countNodes(winCtx.vfs);
    app.querySelector('.st-usage').textContent = `${formatBytes(treeSize(winCtx.vfs))} — ${counts.files} fichier(s), ${counts.dirs} dossier(s)`;
    app.querySelector('.st-counts').textContent = `${counts.files} fichier(s), ${counts.dirs} dossier(s)`;
  }

  app.querySelector('.st-export').addEventListener('click', () => winCtx.exportSaveNow());
  app.querySelector('.st-import').addEventListener('click', async () => {
    try {
      const file = await pickSaveFile();
      const restored = await importSaveFile(winCtx, file);
      winCtx.notify(`Sauvegarde « ${file.name} » restaurée (${restored.savedAt || 'date inconnue'}) — rechargement…`, 'save', 6000);
      setTimeout(() => winCtx.restart(), 900);
    } catch (err) {
      winCtx.notify(err.message, 'error', 7000);
    }
  });

  app.querySelector('.st-reset').addEventListener('click', () => {
    if (!window.confirm('Réinitialiser AlizéOS ? La sauvegarde automatique de ce navigateur sera effacée.')) return;
    if (!window.confirm('Vraiment tout effacer ? (Téléchargez d\'abord votre sauvegarde si besoin.)')) return;
    winCtx.resetSession();
  });

  app.querySelector('.st-browser').textContent = typeof navigator !== 'undefined' ? navigator.userAgent : 'inconnu';

  refreshSaveInfo();
  return () => clearTimeout(usernameTimer);
}
