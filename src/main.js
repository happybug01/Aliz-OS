import { createWm, switchDesktop as wmSwitchDesktop, closeWindow as wmCloseWindow, focusWindow as wmFocusWindow, listWindows } from './core/wm.js';
import { createSettings, setSetting as applySetting, getWallpaper, resolveTheme, detectDeviceMode, formatClock } from './core/settings.js';
import { seedVfs, OS_VERSION } from './core/seed.js';
import { exportSave, importSave, SaveError } from './core/save.js';
import { APPS, getApp, isValidAppId, listApps } from './core/apps.js';
import { allApps } from './core/publisher.js';
import { loadStoreState, saveStoreState, isInstalled, install as storeInstall } from './core/store.js';
import { loadAutosave, writeAutosave, clearAutosave, AUTOSAVE_KEY } from './ui/storage.js';
import { listAccounts, getCurrentAccount, getCurrentAccountId, setCurrentAccount, saveSlot, loadSlot, hasSlot, createAccount, updateAccount, verifyAccountPin } from './core/accounts.js';
import { remoteLogin, remotePush, remotePullMeta, ghUser, isEncryptedPayload, decryptSave } from './core/remote.js';
import { showBootScreen, showLockScreen, showShutdownScreen } from './ui/boot.js';
import { shouldShowOnboarding, markOnboarded, ONBOARD_TOUR } from './core/onboarding.js';
import { showWelcome, runTour, showAccountSetup } from './ui/onboarding.js';
import { mountDesktop } from './ui/desktop.js';
import { mountTaskbar } from './ui/taskbar.js';
import { mountStartMenu } from './ui/startmenu.js';
import { mountWindows } from './ui/windows.js';
import { mountToasts } from './ui/toasts.js';
import { mountSpotlight } from './ui/spotlight.js';
import { mountProgress } from './ui/progress.js';
import { exportCurrentSave, importSaveFile } from './ui/saveui.js';
import { isSaveFileName } from './core/save.js';
import { createClipboard, copyText } from './core/clipboard.js';
import { addRecent } from './core/recent.js';
import { matches, SHORTCUTS } from './core/shortcuts.js';
import { verifyPin } from './core/pin.js';
import { writeFile, mkdir, joinPath, exists } from './core/vfs.js';
// v1.22.0
import { isAppLocked, checkAppLockPin } from './core/applock.js';
import { findShortcutForEvent } from './core/appshortcuts.js';
import { createUsage, sanitizeUsage, recordOpen, tick } from './core/usage.js';
import { sanitizeAlarms, dueAlarms, markFired, fmtAlarm } from './core/alarms.js';
import { beepSeq } from './core/gamekit.js';
// v1.23.0 — automatisations + terminal caché pour les commandes
import { sanitizeRules, rulesForEvent, runActions, markDaily } from './core/automations.js';
import { createSession, runCommand } from './core/terminal.js';
import { rename, readFile } from './core/vfs.js';
import { loadJson, saveJson } from './core/datastore.js';

const TASKBAR_H = () => (document.body.classList.contains('mobile') ? 64 : 52);

function loadInitialState() {
  // 1) compte actif : sa propre sauvegarde
  const accId = getCurrentAccountId();
  if (accId && hasSlot(accId)) {
    const raw = loadSlot(accId);
    try {
      const restored = importSave(raw);
      return { settings: restored.settings, vfs: restored.fs, fromSave: true, accountId: accId };
    } catch (err) {
      console.warn('Sauvegarde du compte illisible, repli sur l’autosave :', err);
    }
  }
  // 2) repli : autosave classique
  const raw = loadAutosave();
  if (raw) {
    try {
      const restored = importSave(raw);
      return { settings: restored.settings, vfs: restored.fs, fromSave: true, accountId: null };
    } catch (err) {
      console.warn('Sauvegarde auto illisible, démarrage à neuf :', err);
    }
  }
  return { settings: createSettings(), vfs: seedVfs(), fromSave: false, accountId: null };
}

function resolveDeviceMode(settings) {
  const params = new URLSearchParams(location.search);
  const force = params.get('device');
  return detectDeviceMode(settings.deviceMode, {
    force,
    pointerCoarse: window.matchMedia && window.matchMedia('(pointer: coarse)').matches,
    width: window.innerWidth
  });
}

async function start() {
  const app = document.getElementById('app');
  const initial = loadInitialState();
  const currentAccount = initial.accountId ? getCurrentAccount() : null;

  const bootEl = showBootScreen(app);
  await new Promise((r) => setTimeout(r, 1500));
  bootEl.classList.add('boot-leave');
  await new Promise((r) => setTimeout(r, 450));
  bootEl.remove();

  const ctx = {
    settings: initial.settings,
    vfs: initial.vfs,
    wm: createWm(),
    appOpts: {},
    deviceMode: resolveDeviceMode(initial.settings),
    bootAt: Date.now(),
    clipboard: createClipboard(),
    viewport: () => ({ w: window.innerWidth, h: Math.max(300, window.innerHeight - TASKBAR_H() - (document.body.classList.contains('mobile') ? 30 : 0)) }),
    notify: () => {},
    openApp: () => {},
    openFile: () => {},
    focusOrRestore: () => {},
    closeWindow: () => {},
    switchDesktop: () => {},
    toggleStartMenu: () => {},
    toggleSpotlight: () => {},
    exportSaveNow: () => {},
    lock: () => {},
    restart: () => {},
    shutdown: () => {},
    resetSession: () => {},
    setSetting: () => {},
    changed: () => {},
    newFileOnDesktop: () => {},
    newDirOnDesktop: () => {}
  };
  ctx.deviceMode = resolveDeviceMode(ctx.settings);
  ctx.accountId = initial.accountId || null;
  ctx.account = currentAccount;
  ctx.switchAccount = (id) => {
    if (setCurrentAccount(id)) location.reload();
  };
  // connexion à un compte distant depuis un autre appareil : lit le gist privé (déchiffre si besoin),
  // crée/récupère le profil local correspondant, enregistre la sauvegarde dans son slot, puis recharge
  ctx.remoteLogin = async ({ token, gistId, password, remember, name, code }) => {
    const r = await remoteLogin({ token, gistId, password, code });
    let ghLogin = null;
    try { ghLogin = await ghUser(token); } catch { /* nom facultatif */ }
    const accName = (name || r.userName || (ghLogin ? '@' + ghLogin : '') || 'Compte Aliz-OS').slice(0, 30);
    let acc = listAccounts().find((a) => a.remote && a.remote.gistId === r.gistId) || null;
    if (!acc) acc = createAccount(accName, null);
    updateAccount(acc.id, {
      remote: {
        gistId: r.gistId,
        enc: r.enc,
        token: remember ? String(token) : '',
        pw: remember ? String(password || '') : '',
        autoSync: true,
        lastSync: new Date().toISOString(),
        lastError: ''
      }
    });
    saveSlot(acc.id, r.saveJson);
    setCurrentAccount(acc.id);
    return r;
  };
  // synchro distante du compte actif
  function remoteOf() {
    const acc = getCurrentAccount();
    return acc && acc.remote ? { acc, remote: acc.remote } : null;
  }
  async function remotePushNow() {
    const ctxR = remoteOf();
    if (!ctxR || !ctxR.remote.token || ctxR.remote.autoSync === false) return false;
    if (ctxR.remote.enc && !ctxR.remote.pw) return false; // besoin du mot de passe, demandé via l'UI
    try {
      const json = exportSave({ settings: ctx.settings, fs: ctx.vfs });
      const res = await remotePush({
        token: ctxR.remote.token,
        gistId: ctxR.remote.gistId,
        saveJson: json,
        password: ctxR.remote.enc ? ctxR.remote.pw : null
      });
      updateAccount(ctxR.acc.id, { remote: { ...ctxR.remote, lastSync: new Date().toISOString(), lastError: '' } });
      ctx.account = getCurrentAccount();
      return res;
    } catch (err) {
      updateAccount(ctxR.acc.id, { remote: { ...ctxR.remote, lastError: err.message } });
      ctx.account = getCurrentAccount();
      return false;
    }
  }
  let remotePushTimer = null;
  function scheduleRemotePush() {
    const ctxR = remoteOf();
    if (!ctxR || !ctxR.remote.token || ctxR.remote.autoSync === false) return;
    if (ctxR.remote.enc && !ctxR.remote.pw) return;
    clearTimeout(remotePushTimer);
    remotePushTimer = setTimeout(() => { remotePushNow(); }, 15000);
  }
  // au démarrage (après déverrouillage) : si la version distante est plus récente, on la restaure
  async function remotePullOnBoot() {
    const ctxR = remoteOf();
    if (!ctxR || !ctxR.remote.token || ctxR.remote.autoSync === false) return;
    try {
      const meta = await remotePullMeta({ token: ctxR.remote.token, gistId: ctxR.remote.gistId });
      const localJson = ctx.accountId ? loadSlot(ctx.accountId) : loadAutosave();
      let localSavedAt = null;
      try { localSavedAt = localJson ? JSON.parse(localJson).savedAt : null; } catch { /* noop */ }
      if (meta.savedAt && (!localSavedAt || meta.savedAt > localSavedAt)) {
        const r = await remoteLogin({
          token: ctxR.remote.token,
          gistId: ctxR.remote.gistId,
          password: ctxR.remote.enc ? ctxR.remote.pw : null
        });
        ctx.restoreSaveJson(r.saveJson);
        updateAccount(ctxR.acc.id, { remote: { ...ctxR.remote, lastSync: new Date().toISOString(), lastError: '' } });
        ctx.account = getCurrentAccount();
        ctx.notify('☁️ Version plus récente récupérée sur GitHub — rechargement…', 'save', 6000);
        setTimeout(() => location.reload(), 900);
      } else {
        updateAccount(ctxR.acc.id, { remote: { ...ctxR.remote, lastSync: new Date().toISOString(), lastError: '' } });
        ctx.account = getCurrentAccount();
      }
    } catch (err) {
      updateAccount(ctxR.acc.id, { remote: { ...ctxR.remote, lastError: err.message } });
      ctx.account = getCurrentAccount();
      if (err && err.code === 'ENC_PASSWORD_REQUIRED') {
        ctx.notify('🔐 Synchro chiffrée : entrez le mot de passe de synchro dans Paramètres → 🔑 Compte', 'info', 8000);
      }
    }
  }
  // restaure une sauvegarde fournie en JSON (ex : récupérée d'un Gist) puis recharge
  ctx.restoreSaveJson = (json) => {
    const restored = importSave(String(json)); // vérifie empreinte + version
    const normalized = exportSave({ settings: restored.settings, fs: restored.fs });
    if (ctx.accountId) saveSlot(ctx.accountId, normalized);
    writeAutosave(normalized);
    return restored;
  };
  document.body.classList.add(ctx.deviceMode === 'mobile' ? 'mobile' : 'desktop');

  let saveTimer = null;
  function persistNow() {
    if (!ctx.settings.autosave) return false;
    const json = exportSave({ settings: ctx.settings, fs: ctx.vfs });
    // compte actif -> slot du compte ; sinon autosave classique
    const ok = ctx.accountId ? saveSlot(ctx.accountId, json) : writeAutosave(json);
    if (ok && taskbar) taskbar.setSavedIndicator(`💾 ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`);
    if (ok) scheduleRemotePush(); // synchro auto vers le gist privé (différée)
    return ok;
  }

  ctx.changed = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 400);
  };

  let desktop, taskbar, startmenu, toasts, spotlight, windows;

  function applyChrome() {
    const theme = resolveTheme(ctx.settings);
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty('--accent', ctx.settings.accent);
    document.documentElement.style.fontSize = `${ctx.settings.uiScale * 16}px`;
    document.body.classList.toggle('mobile', ctx.deviceMode === 'mobile');
    document.body.classList.toggle('desktop', ctx.deviceMode === 'pc');
    if (desktop) desktop.applyWallpaper();
    if (taskbar) taskbar.refreshChrome();
  }

  ctx.setSetting = (key, value) => {
    applySetting(ctx.settings, key, value);
    if (key === 'deviceMode') ctx.deviceMode = resolveDeviceMode(ctx.settings);
    if (key === 'dnd' && toasts) toasts.setDnd(ctx.settings.dnd);
    applyChrome();
    ctx.changed();
    if (startmenu) startmenu.refresh();
    if (taskbar) taskbar.tick();
  };

  ctx.exportSaveNow = async () => {
    persistNow();
    try {
      await exportCurrentSave(ctx);
    } catch (err) {
      toasts.notify(`Export impossible : ${err.message}`, 'error');
    }
  };

  ctx.restoreSaveFile = async (file) => {
    try {
      const restored = await importSaveFile(ctx, file);
      toasts.notify(`Sauvegarde « ${file.name} » restaurée — rechargement…`, 'save', 6000);
      setTimeout(() => ctx.restart(), 1200);
      return restored;
    } catch (err) {
      toasts.notify(err.message, 'error', 8000);
      return null;
    }
  };

  ctx.resetSession = () => {
    clearAutosave();
    sessionStorage.clear();
    location.reload();
  };

  ctx.restart = () => {
    persistNow();
    location.reload();
  };

  ctx.shutdown = () => {
    persistNow();
    const root = document.getElementById('app');
    root.innerHTML = '';
    showShutdownScreen(root, () => location.reload());
  };

  const lockOpts = () => {
    // v1.20.0 : le code demandé au verrouillage est celui du compte actif s'il en a un,
    // sinon le code PIN global des réglages (rétro-compatible)
    const acc = ctx.account || getCurrentAccount();
    const accHasPin = !!(acc && acc.hasPin && acc.hash);
    return {
    pinRequired: accHasPin || (ctx.settings.pinEnabled && !!ctx.settings.pinHash),
    onVerify: (pin) => (accHasPin ? verifyAccountPin(acc, pin) : verifyPin(pin, ctx.settings.pinSalt, ctx.settings.pinHash)),
    accountName: ctx.account ? ctx.account.name : null,
    accounts: listAccounts(),
    onSwitchAccount: (id) => ctx.switchAccount(id),
    onRemoteLogin: (payload) => ctx.remoteLogin(payload)
    };
  };

  ctx.lock = async () => {
    persistNow();
    await showLockScreen(app, ctx.settings.userName, lockOpts());
  };

  ctx.newFileOnDesktop = () => {
    const name = window.prompt('Nom du fichier sur le Bureau :', 'note.txt');
    if (!name || !name.trim()) return;
    try {
      writeFile(ctx.vfs, joinPath('/Bureau', name.trim()), '');
      ctx.changed();
      ctx.notify(`Fichier créé sur le Bureau : ${name.trim()}`, 'success');
    } catch (err) {
      ctx.notify(err.message, 'error');
    }
  };

  ctx.newDirOnDesktop = () => {
    const name = window.prompt('Nom du dossier sur le Bureau :', 'Nouveau dossier');
    if (!name || !name.trim()) return;
    try {
      mkdir(ctx.vfs, joinPath('/Bureau', name.trim()));
      ctx.changed();
      ctx.notify(`Dossier créé sur le Bureau : ${name.trim()}`, 'success');
    } catch (err) {
      ctx.notify(err.message, 'error');
    }
  };

  ctx.openFile = (path) => {
    if (!exists(ctx.vfs, path)) {
      toasts.notify(`Introuvable : ${path}`, 'error');
      return;
    }
    const recent = { list: ctx.settings.recentFiles || [] };
    addRecent(recent, path);
    ctx.setSetting('recentFiles', recent.list);
    const base = path.split('/').pop();
    // v1.24.0 : si l'appli d'ouverture n'est pas installée (Store), on l'installe à la volée
    const openWith = (appId) => {
      const catalog = allApps(ctx.vfs, APPS);
      if (!isInstalled(loadStoreState(ctx.vfs, catalog), appId)) {
        saveStoreState(ctx.vfs, storeInstall(loadStoreState(ctx.vfs, catalog), appId, catalog));
        ctx.changed();
        toasts.notify(`« ${catalog.find((a) => a.id === appId)?.name || appId} » installée depuis le Store 📦`, 'success');
      }
      ctx.openApp(appId, { file: path, title: base });
    };
    if (/\.(mp3|wav|ogg|m4a|flac|aac|opus|weba)$/i.test(path)) {
      openWith('audio');
    } else if (/\.(png|jpe?g|gif|webp|bmp|avif|svg)$/i.test(path)) {
      openWith('images');
    } else if (/\.md$/i.test(path)) {
      openWith('mdeditor');
    } else if (/\.csv$/i.test(path)) {
      openWith('sheet');
    } else if (/\.(txt|json|js|mjs|css|html|log|xml)$/i.test(path)) {
      openWith('notepad');
    } else {
      ctx.openApp('files');
      toasts.notify(`${path} — ouvrez-le depuis l'Explorateur`, 'info', 5000);
    }
  };

  // v1.20.0 — premier démarrage façon Windows : accueil « Invité / Découvrir » (une seule fois)
  const firstBoot = shouldShowOnboarding(localStorage, {
    hasAccounts: listAccounts().length > 0,
    hasSave: !!localStorage.getItem(AUTOSAVE_KEY) || listAccounts().some((a) => hasSlot(a.id))
  });
  let bootMode = null;
  if (firstBoot) {
    bootMode = await showWelcome(app); // 'guest' | 'tour'
    markOnboarded(localStorage, bootMode);
  } else {
    await showLockScreen(app, ctx.settings.userName, lockOpts());
  }

  desktop = mountDesktop(ctx, app);
  toasts = mountToasts(app);
  ctx.notifications = toasts;
  ctx.notify = toasts.notify;
  toasts.setDnd(ctx.settings.dnd);
  ctx.progress = mountProgress(app);
  taskbar = mountTaskbar(ctx, app);
  startmenu = mountStartMenu(ctx, app);
  spotlight = mountSpotlight(ctx, app);
  windows = mountWindows(ctx, app, { onChange: () => taskbar.updateWindows() });
  // v1.22.0 : handle de débogage/e2e (console : __aliz.openApp('clock'))
  window.__aliz = ctx;
  // v1.23.0 : déclencheur « démarrage » des automatisations
  setTimeout(() => { try { ctx.emit('startup'); } catch { /* noop */ } }, 1500);

  // appelé par le Store après install/désinstall
  ctx.refreshApps = () => {
    try { startmenu?.refresh(); } catch { /* noop */ }
    try { desktop?.refresh(); } catch { /* noop */ }
  };

  ctx.openApp = (appId, opts = {}) => {
    const catalog = allApps(ctx.vfs, APPS);
    if (!isValidAppId(appId, catalog)) {
      toasts.notify(`Application inconnue : ${appId}`, 'error');
      return null;
    }
    if (!isInstalled(loadStoreState(ctx.vfs, catalog), appId)) {
      const def = catalog.find((a) => a.id === appId);
      toasts.notify(`« ${def ? def.name : appId} » n'est pas installée — ouvrez le Store 🛍️`, 'info', 6000);
      return null;
    }
    // v1.22.0 — verrouillage d'app par PIN (app lock)
    if (isAppLocked(ctx.settings, appId)) {
      if (!(ctx.settings.pinEnabled && ctx.settings.pinHash && ctx.settings.pinSalt)) {
        toasts.notify('🔐 App verrouillée, mais aucun code PIN n’est défini (Paramètres → Sécurité).', 'error', 7000);
        return null;
      }
      const def = catalog.find((a) => a.id === appId);
      const pin = window.prompt(`🔐 « ${def ? def.name : appId} » est verrouillée.\nCode PIN :`);
      if (pin === null) return null;
      const res = checkAppLockPin(ctx.settings, pin);
      if (!res.ok) {
        toasts.notify(res.reason === 'WRONG_PIN' ? 'Code incorrect ❌' : 'Code invalide ❌', 'error');
        return null;
      }
    }
    // v1.22.0 — statistiques d'utilisation
    try {
      ctx.settings.usage = sanitizeUsage(ctx.settings.usage || createUsage());
      recordOpen(ctx.settings.usage, appId);
      ctx.changed();
    } catch { /* noop */ }
    const w = windows.open(appId, opts);
    // v1.23.0 — déclencheur « app ouverte » pour les automatisations
    if (w) ctx.emit && ctx.emit('app-opened', { appId });
    return w;
  };
  ctx.focusOrRestore = (id) => windows.focusOrRestore(id);
  ctx.closeWindow = (id) => windows.close(id);
  ctx.switchDesktop = (i) => {
    wmSwitchDesktop(ctx.wm, i);
    windows.sync();
    taskbar.updateWindows();
    taskbar.renderDesktops();
  };
  ctx.toggleStartMenu = () => startmenu.toggle();
  ctx.toggleSpotlight = () => spotlight.toggle();

  // v1.22.0 — suivi d'activité (30 s crédités à l'app de la fenêtre active) + alarmes
  setInterval(() => {
    try {
      const u = (ctx.settings.usage = sanitizeUsage(ctx.settings.usage || createUsage()));
      const active = ctx.wm.activeId != null ? listWindows(ctx.wm).find((w) => w.id === ctx.wm.activeId) : null;
      if (active && active.appId) { tick(u, active.appId, 30); ctx.changed(); }
    } catch { /* noop */ }
  }, 30000);
  setInterval(() => {
    try {
      const alarms = sanitizeAlarms(ctx.settings.alarms || []);
      const due = dueAlarms(alarms, new Date());
      if (due.length) {
        for (const a of due) {
          markFired(a, new Date());
          ctx.notify(`⏰ Alarme ${fmtAlarm(a)}${a.label ? ` — ${a.label}` : ''}`, 'info', 9000);
          try { beepSeq([[880, 110], [1046, 110], [1318, 220]]); } catch { /* noop */ }
          // v1.23.0 — déclencheur « alarme » pour les automatisations
          try { ctx.emit && ctx.emit('alarm', { label: a.label || fmtAlarm(a) }); } catch { /* noop */ }
        }
        ctx.settings.alarms = alarms;
        ctx.changed();
      }
    } catch { /* noop */ }
    // v1.23.0 : déclencheur « tous les jours à HH:MM » (dédupliqué via lastDaily persisté)
    try { ctx.emit && ctx.emit('daily'); } catch { /* noop */ }
  }, 20000);

  // v1.23.0 — ⚡ automatisations : moteur de règles « quand → alors »
  const hiddenSession = createSession('/');
  const hiddenTermCtx = {
    vfs: ctx.vfs,
    session: hiddenSession,
    settings: ctx.settings,
    now: () => Date.now(),
    openApp: (id) => ctx.openApp(id),
    exportSave: () => ctx.exportSaveNow(),
    setSetting: (k, v) => ctx.setSetting(k, v),
    stats: () => ({ files: 0, dirs: 0 }),
    vfsSize: () => 0,
    formatBytes: (n) => `${n} o`,
    emit: (t2, d) => ctx.emit && ctx.emit(t2, d)
  };
  ctx.runCommandLine = (cmd) => {
    const res = runCommand(String(cmd), hiddenTermCtx);
    return res && res.out ? String(res.out) : '';
  };
  ctx.automationCtx = {
    notify: (m, type, timeout) => ctx.notify(m, type, timeout),
    openApp: (id) => ctx.openApp(id),
    runCmd: (cmd) => Promise.resolve(ctx.runCommandLine(cmd)),
    moveFile: (from, to) => {
      try { rename(ctx.vfs, from, to); ctx.changed(); return true; } catch { return false; }
    },
    copyFile: (from, to) => {
      try { writeFile(ctx.vfs, to, readFile(ctx.vfs, from)); ctx.changed(); return true; } catch { return false; }
    },
    save: () => ctx.exportSaveNow(),
    lock: () => ctx.lock(),
    sound: () => { try { beepSeq([[660, 120], [880, 220]]); } catch { /* noop */ } }
  };
  ctx.emit = async (type, data = {}) => {
    try {
      const rules = sanitizeRules(loadJson(ctx.vfs, 'automations', []));
      const event = { type, ...data, at: new Date() };
      const matched = rulesForEvent(rules, event);
      if (!matched.length) return;
      let rulesChanged = false;
      for (const rule of matched) {
        if (rule.trigger.type === 'daily') { markDaily(rule, event.at); rulesChanged = true; }
        const results = await runActions(rule, ctx.automationCtx);
        const log = (loadJson(ctx.vfs, 'automations-log', []) || []).slice(0, 99);
        log.unshift({
          at: event.at.toISOString(), ruleId: rule.id, ruleName: rule.name, eventType: type,
          results: results.map((r) => ({ action: r.action, ok: r.ok, detail: r.detail }))
        });
        saveJson(ctx.vfs, 'automations-log', log);
        const okN = results.filter((r) => r.ok).length;
        ctx.notify(`⚡ Règle « ${rule.name} » : ${okN}/${results.length} action(s)`, 'info', 5000);
      }
      if (rulesChanged) saveJson(ctx.vfs, 'automations', rules);
      ctx.changed();
    } catch (err) {
      console.warn('[automations]', err);
    }
  };

  // v1.20.0 : rejouer la visite guidée depuis « À propos »
  ctx.replayTour = () => runTour(app, ctx, { replay: true });
  if (bootMode === ONBOARD_TOUR) {
    // la visite se déroule une fois le bureau monté (elle ouvre des vrais éléments)
    await runTour(app, ctx);
    await showAccountSetup(app, ctx, {
      onCreateAccount: (name, pin) => {
        const acc = createAccount(name, pin);
        setCurrentAccount(acc.id);
        ctx.accountId = acc.id;
        ctx.account = acc;
        try { saveSlot(acc.id, exportSave({ settings: ctx.settings, fs: ctx.vfs })); } catch { /* noop */ }
        persistNow();
        return acc;
      }
    });
  }

  applyChrome();
  taskbar.updateWindows();
  taskbar.tick();

  // synchro distante au démarrage (non bloquante) : récupère la version GitHub si plus récente
  remotePullOnBoot();

  if (initial.fromSave) {
    toasts.notify('Session précédente restaurée depuis la sauvegarde automatique 💾', 'save', 5200);
  } else {
    toasts.notify(`Bienvenue dans Aliz-OS ${OS_VERSION}, ${ctx.settings.userName} ✦ — Ctrl+K pour tout chercher`, 'info', 6000);
  }

  window.addEventListener('resize', () => {
    for (const win of ctx.wm.windows) {
      if (win.state === 'maximized') {
        win.w = ctx.viewport().w;
        win.h = ctx.viewport().h;
      }
    }
    windows.sync();
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (startmenu.isOpen()) startmenu.close();
      if (spotlight.isOpen()) spotlight.close();
      return;
    }
    for (const [combo, action] of Object.entries(SHORTCUTS)) {
      if (!matches(ev, combo)) continue;
      const id = action.id;
      if (id === 'startmenu') {
        ev.preventDefault();
        startmenu.toggle();
      } else if (id === 'spotlight') {
        ev.preventDefault();
        spotlight.toggle();
      } else if (id === 'close-window') {
        if (ctx.wm.activeId !== null) {
          ev.preventDefault();
          windows.close(ctx.wm.activeId);
        }
      } else if (id === 'alt-tab' || id === 'alt-tab-back') {
        ev.preventDefault();
        const wins = listWindows(ctx.wm).filter((w) => w.state !== 'minimized' && w.desktop === ctx.wm.desktops.current);
        if (wins.length < 2) break;
        const idx = wins.findIndex((w) => w.id === ctx.wm.activeId);
        const next = id === 'alt-tab' ? wins[(idx + 1) % wins.length] : wins[(idx - 1 + wins.length) % wins.length];
        wmFocusWindow(ctx.wm, next.id);
        windows.sync();
      } else if (id.startsWith('desktop-')) {
        ev.preventDefault();
        ctx.switchDesktop(Number(id.split('-')[1]) - 1);
      } else if (id === 'new-notepad') {
        ev.preventDefault();
        ctx.openApp('notepad');
      } else if (id === 'save') {
        ev.preventDefault();
        ctx.exportSaveNow();
      }
      break;
    }
    // v1.22.0 — raccourcis personnalisés vers des applications (Paramètres)
    if (!ev.defaultPrevented) {
      const hit = findShortcutForEvent(ctx.settings.appShortcuts || {}, ev);
      if (hit) {
        ev.preventDefault();
        ctx.openApp(hit.appId);
      }
    }
  });

  window.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.startsWith('Arrow')) {
      const active = ctx.wm.windows.find((w) => w.id === ctx.wm.activeId);
      if (!active) return;
      ev.preventDefault();
      import('./core/wm.js').then(({ snapWindow }) => {
        const zone = ev.key === 'ArrowLeft' ? 'left' : ev.key === 'ArrowRight' ? 'right' : 'max';
        snapWindow(ctx.wm, active.id, zone, ctx.viewport());
        windows.sync();
      });
    }
  });

  setInterval(() => {
    if (ctx.settings.theme === 'auto') applyChrome();
  }, 60000);

  if (new URLSearchParams(location.search).has('demo')) {
    ctx.openApp('browser');
    setTimeout(() => ctx.openApp('files'), 350);
    setTimeout(() => ctx.openApp('notepad', { file: '/Documents/Bienvenue.txt' }), 700);
  }
}

function installErrorReporter() {
  const show = (msg) => {
    console.error('[Aliz-OS]', msg);
    const app = document.getElementById('app');
    if (!app) return;
    let banner = document.getElementById('alize-error-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'alize-error-banner';
      banner.className = 'error-banner';
      document.body.appendChild(banner);
    }
    banner.textContent = `⚠ Erreur : ${msg}`;
    banner.hidden = false;
    setTimeout(() => {
      banner.hidden = true;
    }, 12000);
  };
  window.addEventListener('error', (ev) => show(String((ev.error && ev.error.message) || ev.message)));
  window.addEventListener('unhandledrejection', (ev) => show(String((ev.reason && ev.reason.message) || ev.reason)));
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  installErrorReporter();
  const launch = () => {
    start().catch((err) => {
      console.error(err);
      const app = document.getElementById('app');
      if (app) {
        const msg = String((err && err.message) || err).replace(/[<>&"]/g, '');
        app.innerHTML = `
          <div class="boot-error">
            <div class="boot-error-title">⚠ Erreur de démarrage</div>
            <div class="boot-error-msg"></div>
            <div class="boot-error-actions">
              <button class="st-btn primary" id="alize-retry">↻ Recharger</button>
              <button class="st-btn danger" id="alize-reset">🗑️ Réinitialiser la sauvegarde locale et recharger</button>
            </div>
            <div class="boot-error-hint">Si le problème persiste, videz le cache du navigateur (rechargement forcé) — GitHub Pages peut servir une ancienne version jusqu'à 10 min.</div>
          </div>`;
        app.querySelector('.boot-error-msg').textContent = msg;
        app.querySelector('#alize-retry').addEventListener('click', () => location.reload());
        app.querySelector('#alize-reset').addEventListener('click', () => {
          clearAutosave();
          location.reload();
        });
      }
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', launch);
  } else {
    launch();
  }
}

export { loadInitialState, SaveError };
