import { THEMES, WALLPAPERS, ACCENTS, UI_SCALES, DEVICE_MODES, BLOCKED_MODES, formatBytes } from '../core/settings.js';
import { treeSize, countNodes } from '../core/vfs.js';
import { pickSaveFile, importSaveFile } from '../ui/saveui.js';
import { loadAutosave } from '../ui/storage.js';
import { importSave } from '../core/save.js';
import { OS_VERSION } from '../core/seed.js';
import { isValidPin, newSalt, hashPin, verifyPin } from '../core/pin.js';
import * as accounts from '../core/accounts.js';
import { exportSave } from '../core/save.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-settings';
  app.innerHTML = `
    <nav class="st-nav">
      <button data-tab="profil" class="st-tab active">👤 Profil</button>
      <button data-tab="apparence" class="st-tab">🎨 Apparence</button>
      <button data-tab="navigateur" class="st-tab">🌐 Navigateur</button>
      <button data-tab="securite" class="st-tab">🔐 Sécurité</button>
      <button data-tab="sauvegarde" class="st-tab">💾 Sauvegarde</button>
      <button data-tab="compte" class="st-tab">🔑 Compte</button>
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
      <section class="st-panel" data-panel="navigateur" hidden>
        <h2>Navigateur</h2>
        <div class="st-field"><span>Sites bloqués (X-Frame-Options)</span><div class="st-segmented st-blockedmode"></div></div>
        <p class="st-hint">Google, YouTube, GitHub, Facebook… interdisent l'affichage dans un cadre. <strong>Lecteur dans l'OS</strong> (recommandé) : le contenu du site est lu via un lecteur externe (r.jina.ai) et affiché <strong>dans Aliz-OS</strong>, vous ne quittez jamais le système. <strong>Nouvel onglet</strong> : le site s'ouvre dans un vrai onglet de votre navigateur. <strong>Demander</strong> : choix à chaque fois.</p>
        <div class="st-field"><span>Moteur de recherche</span><span>Bing (affichable en cadre)</span></div>
        <div class="st-field"><span>Favoris</span><span>bouton ☆ dans la barre d'adresse du Navigateur</span></div>
      </section>
      <section class="st-panel" data-panel="securite" hidden>
        <h2>Sécurité</h2>
        <label class="st-field st-toggle">
          <span>Verrouillage par code (écran de verrouillage)</span>
          <input class="st-pin-enabled" type="checkbox" />
        </label>
        <div class="st-actions st-pin-actions" hidden>
          <button class="st-btn st-pin-set">🔑 Définir / changer le code</button>
          <span class="st-hint">Le code (4 à 8 chiffres) est stocké uniquement sous forme de hash salé dans la sauvegarde.</span>
        </div>
        <label class="st-field st-toggle">
          <span>Ne pas déranger (masque les notifications sauf erreurs)</span>
          <input class="st-dnd" type="checkbox" />
        </label>
      </section>
      <section class="st-panel" data-panel="apparence" hidden>
        <h2>Apparence</h2>
        <div class="st-field"><span>Thème <span class="st-hint">(sombre forcé — Aliz-OS est conçu pour le sombre)</span></span><div class="st-segmented st-themes"></div></div>
        <div class="st-field"><span>Fond d'écran</span><div class="st-wallpapers"></div></div>
        <div class="st-field"><span>Couleur d'accent</span><div class="st-accents"></div></div>
        <div class="st-field"><span>Zoom de l'interface</span><div class="st-segmented st-scales"></div></div>
        <div class="st-field"><span>Mode d'affichage (PC / mobile)</span><div class="st-segmented st-devices"></div></div>
        <label class="st-field st-toggle">
          <span>Horloge au format 24 h</span>
          <input class="st-clock24" type="checkbox" />
        </label>
        <p class="st-hint">Le mode <strong>PC</strong> optimise clavier/souris (raccourcis, snap des fenêtres, aperçus au survol) ; le mode <strong>mobile</strong> agrandit les cibles tactiles et ouvre les fenêtres en plein écran. « Auto » détecte l'appareil (ou forcez avec <code>?device=pc</code> / <code>?device=mobile</code> dans l'URL).</p>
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
          <button class="st-btn danger st-reset">🗑️ Réinitialiser Aliz-OS</button>
          <p class="st-hint">Efface la sauvegarde automatique de ce navigateur et recharge un système neuf. Pensez à télécharger votre sauvegarde avant !</p>
        </div>
      </section>
      <section class="st-panel" data-panel="compte" hidden>
        <h2>🔑 Compte & récupération</h2>
        <p class="st-hint">Un <b>compte local</b> garde une sauvegarde complète de votre Aliz-OS dans ce navigateur (protégée par code PIN en option) : reconnectez-vous dessus à tout moment, même hors ligne. La <b>synchro Gist GitHub</b> envoie votre <code>.alizeos.json</code> dans un Gist <b>privé</b> de VOTRE compte GitHub (vous collez votre propre token, scope « gist ») : ainsi vous récupérez votre OS sur n'importe quelle machine.</p>
        <div class="st-field"><span>Compte actuel</span><span class="st-cur-account">—</span></div>
        <h3>Comptes locaux</h3>
        <div class="st-account-list"></div>
        <div class="st-actions">
          <input class="st-newacc-name" type="text" maxlength="30" placeholder="Nom du compte" />
          <input class="st-newacc-pin" type="password" inputmode="numeric" maxlength="8" placeholder="PIN (optionnel)" />
          <button class="st-btn primary st-newacc">＋ Créer un compte</button>
        </div>
        <p class="st-hint">Créer un compte enregistre la session actuelle dans son propre emplacement.</p>
        <h3>☁️ Synchro GitHub (Gist privé)</h3>
        <div class="st-field"><span>Token GitHub (scope « gist »)</span><input class="st-gh-token" type="password" placeholder="ghp_… / github_pat_…" autocomplete="off" /></div>
        <label class="st-field st-toggle"><span>Se souvenir du token dans ce navigateur</span><input class="st-gh-remember" type="checkbox" /></label>
        <div class="st-field"><span>Gist détecté</span><span class="st-gh-gist">—</span></div>
        <div class="st-actions">
          <button class="st-btn primary st-gh-push">💾 Envoyer ma sauvegarde sur GitHub</button>
          <button class="st-btn st-gh-pull">📥 Récupérer depuis GitHub</button>
          <button class="st-btn st-gh-find">🔍 Détecter mon gist</button>
        </div>
        <div class="st-gh-status st-hint"></div>
        <p class="st-hint">⚠️ Le token sert uniquement à appeler <code>api.github.com</code> (jamais envoyé ailleurs). Le gist créé est <b>privé</b>. Sans compte, la sauvegarde portable <code>.alizeos.json</code> (onglet Sauvegarde) fait le même travail manuellement.</p>
      </section>
      <section class="st-panel" data-panel="systeme" hidden>
        <h2>Système</h2>
        <div class="st-field"><span>Version</span><span>Aliz-OS v${OS_VERSION}</span></div>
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

  const scalesEl = app.querySelector('.st-scales');
  for (const sc of UI_SCALES) {
    const b = document.createElement('button');
    b.className = 'st-seg' + (winCtx.settings.uiScale === sc ? ' active' : '');
    b.textContent = `${Math.round(sc * 100)} %`;
    b.addEventListener('click', () => {
      winCtx.setSetting('uiScale', sc);
      scalesEl.querySelectorAll('.st-seg').forEach((x) => x.classList.toggle('active', x === b));
    });
    scalesEl.appendChild(b);
  }

  const devicesEl = app.querySelector('.st-devices');
  for (const d of DEVICE_MODES) {
    const b = document.createElement('button');
    b.className = 'st-seg' + (winCtx.settings.deviceMode === d ? ' active' : '');
    b.textContent = d === 'auto' ? 'Auto' : d === 'pc' ? '💻 PC' : '📱 Mobile';
    b.addEventListener('click', () => {
      winCtx.setSetting('deviceMode', d);
      devicesEl.querySelectorAll('.st-seg').forEach((x) => x.classList.toggle('active', x === b));
      winCtx.notify(`Mode d'affichage : ${d === 'auto' ? 'automatique' : d}`, 'info', 3000);
    });
    devicesEl.appendChild(b);
  }

  const pinToggle = app.querySelector('.st-pin-enabled');
  const pinActions = app.querySelector('.st-pin-actions');
  pinToggle.checked = winCtx.settings.pinEnabled;
  pinActions.hidden = !winCtx.settings.pinEnabled;
  pinToggle.addEventListener('change', () => {
    if (pinToggle.checked && !winCtx.settings.pinHash) {
      const code = window.prompt('Choisissez un code de verrouillage (4 à 8 chiffres) :');
      if (!code || !isValidPin(code)) {
        winCtx.notify('Code invalide : 4 à 8 chiffres requis', 'error');
        pinToggle.checked = false;
        return;
      }
      const confirm = window.prompt('Confirmez le code :');
      if (confirm !== code) {
        winCtx.notify('Les codes ne correspondent pas', 'error');
        pinToggle.checked = false;
        return;
      }
      const salt = newSalt();
      winCtx.setSetting('pinSalt', salt);
      winCtx.setSetting('pinHash', hashPin(code, salt));
      winCtx.setSetting('pinEnabled', true);
      winCtx.notify('Code de verrouillage défini 🔐', 'success');
    } else {
      winCtx.setSetting('pinEnabled', pinToggle.checked);
      if (!pinToggle.checked) {
        winCtx.setSetting('pinHash', '');
        winCtx.setSetting('pinSalt', '');
      }
    }
    pinActions.hidden = !winCtx.settings.pinEnabled;
  });
  app.querySelector('.st-pin-set').addEventListener('click', () => {
    const code = window.prompt('Nouveau code (4 à 8 chiffres) :');
    if (!code || !isValidPin(code)) {
      if (code !== null) winCtx.notify('Code invalide : 4 à 8 chiffres requis', 'error');
      return;
    }
    const confirm = window.prompt('Confirmez le code :');
    if (confirm !== code) {
      winCtx.notify('Les codes ne correspondent pas', 'error');
      return;
    }
    const salt = newSalt();
    winCtx.setSetting('pinSalt', salt);
    winCtx.setSetting('pinHash', hashPin(code, salt));
    winCtx.notify('Code changé 🔐', 'success');
  });

  const dndToggle = app.querySelector('.st-dnd');
  dndToggle.checked = winCtx.settings.dnd;
  dndToggle.addEventListener('change', () => winCtx.setSetting('dnd', dndToggle.checked));

  const autosaveToggle = app.querySelector('.st-autosave');
  autosaveToggle.checked = winCtx.settings.autosave;
  autosaveToggle.addEventListener('change', () => winCtx.setSetting('autosave', autosaveToggle.checked));

  const blockedModeEl = app.querySelector('.st-blockedmode');
  for (const m of BLOCKED_MODES) {
    const b = document.createElement('button');
    b.className = 'st-seg' + (winCtx.settings.blockedMode === m.id ? ' active' : '');
    b.textContent = m.label;
    b.addEventListener('click', () => {
      winCtx.setSetting('blockedMode', m.id);
      blockedModeEl.querySelectorAll('.st-seg').forEach((x) => x.classList.toggle('active', x === b));
    });
    blockedModeEl.appendChild(b);
  }

  // ---- panneau Compte : comptes locaux + synchro Gist GitHub ----
  function renderAccounts() {
    const cur = accounts.getCurrentAccount();
    app.querySelector('.st-cur-account').textContent = cur
      ? `👤 ${cur.name}${cur.hasPin ? ' 🔒' : ''} (${cur.id})`
      : 'aucun — session par défaut de ce navigateur';
    const listEl = app.querySelector('.st-account-list');
    listEl.innerHTML = '';
    const all = accounts.listAccounts();
    if (!all.length) {
      listEl.innerHTML = '<p class="st-hint">Aucun compte local pour le moment.</p>';
      return;
    }
    for (const a of all) {
      const row = document.createElement('div');
      row.className = 'st-account-row';
      row.innerHTML = `<span class="st-account-avatar"></span><span class="fx-grow"><b class="st-account-name"></b><span class="st-hint">${a.hasPin ? '🔒 code PIN' : 'sans PIN'} · créé le ${a.createdAt} · ${accounts.hasSlot(a.id) ? '💾 sauvegarde présente' : '⚠️ sans sauvegarde'}${a.id === (cur && cur.id) ? ' · <b>actif</b>' : ''}</span></span><span class="st-account-actions"></span>`;
      row.querySelector('.st-account-avatar').textContent = (a.name.trim()[0] || 'A').toUpperCase();
      row.querySelector('.st-account-name').textContent = a.name;
      const actions = row.querySelector('.st-account-actions');
      const connect = document.createElement('button');
      connect.className = 'st-btn primary';
      connect.textContent = '🔓 Se connecter';
      connect.addEventListener('click', () => {
        if (a.hasPin) {
          const pin = window.prompt(`Code PIN du compte « ${a.name} » :`);
          if (pin === null) return;
          if (!accounts.verifyAccountPin(a, pin)) {
            winCtx.notify('Code PIN incorrect.', 'error');
            return;
          }
        }
        accounts.setCurrentAccount(a.id);
        winCtx.notify(`Connexion au compte « ${a.name} »… rechargement`, 'info', 3000);
        setTimeout(() => location.reload(), 600);
      });
      const del = document.createElement('button');
      del.className = 'st-btn danger';
      del.textContent = '🗑';
      del.title = 'Supprimer ce compte et sa sauvegarde';
      del.addEventListener('click', () => {
        if (!window.confirm(`Supprimer le compte « ${a.name} » ET sa sauvegarde locale ?`)) return;
        accounts.deleteAccount(a.id);
        winCtx.notify(`Compte « ${a.name} » supprimé`, 'info');
        renderAccounts();
      });
      actions.append(connect, del);
      listEl.appendChild(row);
    }
  }
  renderAccounts();

  app.querySelector('.st-newacc').addEventListener('click', () => {
    const name = app.querySelector('.st-newacc-name').value;
    const pin = app.querySelector('.st-newacc-pin').value;
    try {
      const acc = accounts.createAccount(name, pin || null);
      // enregistre la session actuelle dans le slot du nouveau compte
      const json = exportSave({ settings: winCtx.settings, fs: winCtx.vfs });
      accounts.saveSlot(acc.id, json);
      app.querySelector('.st-newacc-name').value = '';
      app.querySelector('.st-newacc-pin').value = '';
      winCtx.notify(`Compte « ${acc.name} » créé 💾 (session actuelle copiée dedans)`, 'success', 6000);
      renderAccounts();
    } catch (e) {
      winCtx.notify(e.message, 'error');
    }
  });

  // synchro Gist
  const ghTokenEl = app.querySelector('.st-gh-token');
  const ghStatus = app.querySelector('.st-gh-status');
  ghTokenEl.value = accounts.loadGhToken();
  app.querySelector('.st-gh-remember').checked = !!accounts.loadGhToken();
  function ghToken() {
    const t = ghTokenEl.value.trim();
    if (app.querySelector('.st-gh-remember').checked) accounts.saveGhToken(t);
    else accounts.clearGhToken();
    return t;
  }
  function ghStatusSet(msg, ok) {
    ghStatus.textContent = msg;
    ghStatus.style.color = ok === true ? '#4ade80' : ok === false ? '#ff8fa3' : '';
  }
  app.querySelector('.st-gh-find').addEventListener('click', async () => {
    ghStatusSet('Détection du gist Aliz-OS…');
    try {
      const found = await accounts.gistFind(ghToken());
      if (found) {
        ghStatusSet(`✅ Gist trouvé : ${found.id} (modifié le ${found.updatedAt}) — ${found.url}`, true);
        app.querySelector('.st-gh-gist').textContent = found.id;
      } else {
        ghStatusSet('Aucun gist Aliz-OS trouvé — il sera créé au premier envoi.', false);
        app.querySelector('.st-gh-gist').textContent = 'sera créé au premier envoi';
      }
    } catch (e) {
      ghStatusSet('❌ ' + e.message, false);
    }
  });
  app.querySelector('.st-gh-push').addEventListener('click', async () => {
    ghStatusSet('Envoi de la sauvegarde vers GitHub…');
    try {
      const json = exportSave({ settings: winCtx.settings, fs: winCtx.vfs });
      const gistId = app.querySelector('.st-gh-gist').textContent.match(/^[a-f0-9]{20,}$/) ? app.querySelector('.st-gh-gist').textContent : null;
      const r = await accounts.gistPush(ghToken(), json, gistId);
      ghStatusSet(`✅ Sauvegarde envoyée dans le gist privé ${r.id} (${r.updatedAt}) — ${r.url}`, true);
      app.querySelector('.st-gh-gist').textContent = r.id;
      winCtx.notify('☁️ Sauvegarde envoyée sur GitHub (gist privé)', 'success', 6000);
    } catch (e) {
      ghStatusSet('❌ ' + e.message, false);
    }
  });
  app.querySelector('.st-gh-pull').addEventListener('click', async () => {
    ghStatusSet('Récupération depuis GitHub…');
    try {
      const gistId = app.querySelector('.st-gh-gist').textContent.match(/^[a-f0-9]{20,}$/) ? app.querySelector('.st-gh-gist').textContent : null;
      let id = gistId;
      if (!id) {
        const found = await accounts.gistFind(ghToken());
        if (!found) throw new Error('Aucun gist Aliz-OS trouvé sur ce compte GitHub.');
        id = found.id;
        app.querySelector('.st-gh-gist').textContent = id;
      }
      const r = await accounts.gistPull(ghToken(), id);
      const restored = winCtx.restoreSaveJson(r.json); // vérifie empreinte + version, écrit le slot
      ghStatusSet(`✅ Sauvegarde récupérée (gist ${id}, modifiée le ${r.updatedAt}) — rechargement…`, true);
      winCtx.notify(`☁️ Compte « ${restored.settings.userName || '…'} » restauré depuis GitHub — rechargement…`, 'save', 6000);
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      ghStatusSet('❌ ' + e.message, false);
    }
  });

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
    if (!window.confirm('Réinitialiser Aliz-OS ? La sauvegarde automatique de ce navigateur sera effacée.')) return;
    if (!window.confirm('Vraiment tout effacer ? (Téléchargez d\'abord votre sauvegarde si besoin.)')) return;
    winCtx.resetSession();
  });

  app.querySelector('.st-browser').textContent = typeof navigator !== 'undefined' ? navigator.userAgent : 'inconnu';

  refreshSaveInfo();
  return () => clearTimeout(usernameTimer);
}
