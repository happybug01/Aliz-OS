import { formatClock, formatDateLong } from '../core/settings.js';
import { OS_VERSION } from '../core/seed.js';
import { decodePairing } from '../core/remote.js';

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function showBootScreen(container) {
  const overlay = el('div', 'boot-overlay');
  overlay.innerHTML = `
    <div class="boot-logo"><span class="boot-star">✦</span></div>
    <div class="boot-name">Aliz-OS</div>
    <div class="boot-tag">votre système d'exploitation dans le navigateur — v${OS_VERSION}</div>
    <div class="boot-bar"><div class="boot-bar-fill"></div></div>
  `;
  container.appendChild(overlay);
  return overlay;
}

export function showLockScreen(container, userName, opts = {}) {
  const overlay = el('div', 'lock-overlay');
  const pinRequired = !!opts.pinRequired;
  overlay.innerHTML = `
    <div class="lock-clock"></div>
    <div class="lock-date"></div>
    <div class="lock-user">
      <div class="lock-avatar"></div>
      <div class="lock-name"></div>
      <div class="lock-account"></div>
    </div>
    ${pinRequired ? `
      <form class="lock-pin-form">
        <input class="lock-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="Code à 4-8 chiffres" autocomplete="off" aria-label="Code de déverrouillage" />
        <div class="lock-pin-error" hidden>Code incorrect</div>
      </form>
    ` : ''}
    <div class="lock-hint">${pinRequired ? 'Entrez votre code pour déverrouiller' : 'Touchez l\'écran ou appuyez sur une touche pour déverrouiller'}</div>
    <div class="lock-version">Aliz-OS v${OS_VERSION}</div>
  `;
  overlay.querySelector('.lock-name').textContent = userName;
  overlay.querySelector('.lock-avatar').textContent = (userName.trim()[0] || 'A').toUpperCase();
  // compte actif + sélecteur de compte
  const accEl = overlay.querySelector('.lock-account');
  const accounts = Array.isArray(opts.accounts) ? opts.accounts : [];
  if (opts.accountName) {
    const cur = accounts.find((a) => a.name === opts.accountName);
    accEl.innerHTML = `👤 <b class="lock-acc-name"></b>${cur && cur.hasPin ? ' 🔒' : ''}`;
    accEl.querySelector('.lock-acc-name').textContent = opts.accountName;
  }
  if (accounts.length > 0 && typeof opts.onSwitchAccount === 'function') {
    const sw = document.createElement('button');
    sw.className = 'lock-switch fe-btn';
    sw.type = 'button';
    sw.textContent = accounts.length > 1 || opts.accountName ? 'Changer de compte' : 'Comptes…';
    sw.addEventListener('click', (ev) => {
      ev.stopPropagation();
      showAccountPicker(overlay, accounts, opts.accountName, opts.onSwitchAccount);
    });
    accEl.appendChild(sw);
  }
  // connexion à un compte Aliz-OS depuis un AUTRE appareil (sync Gist privé, chiffré en option)
  if (typeof opts.onRemoteLogin === 'function') {
    const rl = document.createElement('button');
    rl.className = 'lock-remote-btn fe-btn';
    rl.type = 'button';
    rl.textContent = '🌐 Se connecter à mon compte Aliz-OS (autre appareil)…';
    rl.addEventListener('click', (ev) => {
      ev.stopPropagation();
      showRemoteLogin(overlay, opts.onRemoteLogin);
    });
    overlay.appendChild(rl);
  }
  container.appendChild(overlay);

  const tick = () => {
    const now = new Date();
    overlay.querySelector('.lock-clock').textContent = formatClock(now, true).slice(0, 5);
    overlay.querySelector('.lock-date').textContent = formatDateLong(now);
  };
  tick();
  const timer = setInterval(tick, 1000);

  return new Promise((resolve) => {
    let unlocked = false;
    const finish = () => {
      if (unlocked) return;
      unlocked = true;
      clearInterval(timer);
      overlay.removeEventListener('click', onUnlockClick);
      window.removeEventListener('keydown', onKey);
      overlay.classList.add('lock-leave');
      setTimeout(() => {
        overlay.remove();
        resolve();
      }, 480);
    };
    const tryPin = () => {
      const input = overlay.querySelector('.lock-pin');
      const errEl = overlay.querySelector('.lock-pin-error');
      if (!input) return true;
      const ok = opts.onVerify ? opts.onVerify(input.value) : true;
      if (ok) return true;
      errEl.hidden = false;
      input.value = '';
      input.focus();
      return false;
    };
    const onUnlockClick = (ev) => {
      if (pinRequired && ev.target.closest('.lock-pin-form')) return;
      if (!pinRequired || tryPin()) finish();
    };
    const onKey = (ev) => {
      if (pinRequired && ev.target.classList && ev.target.classList.contains('lock-pin')) return;
      if (!pinRequired || tryPin()) finish();
    };
    if (pinRequired) {
      const form = overlay.querySelector('.lock-pin-form');
      const input = overlay.querySelector('.lock-pin');
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        if (tryPin()) finish();
      });
      setTimeout(() => input.focus(), 60);
    }
    overlay.addEventListener('click', onUnlockClick);
    window.addEventListener('keydown', onKey);
  });
}

export function showShutdownScreen(container, onPowerOn) {
  const overlay = el('div', 'shutdown-overlay');
  overlay.innerHTML = `
    <button class="power-btn" aria-label="Allumer" title="Allumer">
      <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M12 3v8"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>
      </svg>
    </button>
    <div class="shutdown-text">Aliz-OS est éteint</div>
  `;
  container.appendChild(overlay);
  overlay.querySelector('.power-btn').addEventListener('click', () => {
    overlay.remove();
    if (onPowerOn) onPowerOn();
  });
  return overlay;
}

// Modale de connexion distante (autre appareil) au-dessus de l'écran de verrouillage :
// token GitHub (scope gist) + gist (auto-détecté) + mot de passe de synchro si chiffré.
function showRemoteLogin(lockOverlay, onLogin) {
  if (lockOverlay.querySelector('.lock-remote')) return;
  const m = el('div', 'lock-remote');
  m.innerHTML = `
    <div class="lock-remote-title">🌐 Connexion à un compte Aliz-OS</div>
    <p class="lock-remote-hint">Depuis un autre appareil : collez votre <b>code de pairage</b> (affiché dans Paramètres → 🔑 Compte sur l'autre appareil) ou l'<b>ID du compte</b>, plus le <b>mot de passe de synchro</b> si la sauvegarde est chiffrée. Le contenu du gist GitHub reste chiffré AES — rien n'est envoyé ailleurs qu'à <code>api.github.com</code>.</p>
    <input class="lr-code" type="text" placeholder="Code de pairage ALIZ1.… ou ID / URL du gist" autocomplete="off" />
    <input class="lr-pw" type="password" placeholder="Mot de passe de synchro (si chiffré)" autocomplete="off" />
    <details class="lr-adv">
      <summary>Options avancées (token GitHub, gist, nom du profil)</summary>
      <input class="lr-token" type="password" placeholder="Token GitHub — ghp_… / github_pat_… (permet aussi l'envoi)" autocomplete="off" />
      <input class="lr-gist" type="text" placeholder="ID du gist (laissé vide = détection auto)" autocomplete="off" />
      <input class="lr-name" type="text" maxlength="30" placeholder="Nom du profil local (optionnel)" autocomplete="off" />
    </details>
    <label class="lock-remote-remember"><input class="lr-remember" type="checkbox" /> Mémoriser sur cet appareil (synchro automatique ensuite)</label>
    <div class="lock-remote-actions">
      <button class="fe-btn primary lr-go" type="button">Se connecter</button>
      <button class="fe-btn lr-close" type="button">✖ Annuler</button>
    </div>
    <div class="lock-remote-status"></div>
  `;
  // un code de pairage ALIZ1.… pré-remplit tout tout seul
  m.querySelector('.lr-code').addEventListener('input', (ev) => {
    const v = ev.target.value.trim();
    if (!v.startsWith('ALIZ1.')) return;
    const d = decodePairing(v);
    if (!d) return;
    if (d.gistId && !m.querySelector('.lr-gist').value) m.querySelector('.lr-gist').value = d.gistId;
    if (d.password && !m.querySelector('.lr-pw').value) m.querySelector('.lr-pw').value = d.password;
    if (d.token && !m.querySelector('.lr-token').value) m.querySelector('.lr-token').value = d.token;
    if (d.name && !m.querySelector('.lr-name').value) m.querySelector('.lr-name').value = d.name;
  });
  const status = m.querySelector('.lock-remote-status');
  const setStatus = (txt, ok) => {
    status.textContent = txt;
    status.style.color = ok === true ? '#4ade80' : ok === false ? '#ff8fa3' : '';
  };
  m.querySelector('.lr-close').addEventListener('click', (ev) => { ev.stopPropagation(); m.remove(); });
  m.addEventListener('click', (ev) => ev.stopPropagation());
  m.querySelector('.lr-go').addEventListener('click', async (ev) => {
    ev.stopPropagation();
    const go = m.querySelector('.lr-go');
    go.disabled = true;
    setStatus('Connexion à GitHub et lecture de la sauvegarde…');
    try {
      await onLogin({
        code: m.querySelector('.lr-code').value.trim(),
        token: m.querySelector('.lr-token').value.trim(),
        gistId: m.querySelector('.lr-gist').value.trim(),
        password: m.querySelector('.lr-pw').value,
        remember: m.querySelector('.lr-remember').checked,
        name: m.querySelector('.lr-name').value.trim()
      });
      setStatus('✅ Connecté — chargement de votre Aliz-OS…', true);
      setTimeout(() => location.reload(), 700);
    } catch (err) {
      setStatus('❌ ' + (err && err.message ? err.message : String(err)), false);
      go.disabled = false;
    }
  });
  lockOverlay.appendChild(m);
  setTimeout(() => m.querySelector('.lr-token')?.focus(), 60);
}

// Petite fenêtre de sélection de compte au-dessus de l'écran de verrouillage
function showAccountPicker(lockOverlay, accounts, currentName, onSwitch) {
  if (lockOverlay.querySelector('.lock-picker')) return;
  const picker = el('div', 'lock-picker');
  picker.innerHTML = `
    <div class="lock-picker-title">👤 Choisir un compte</div>
    <div class="lock-picker-list"></div>
    <button class="fe-btn lock-picker-close" type="button">✖ Fermer</button>
  `;
  const list = picker.querySelector('.lock-picker-list');
  for (const a of accounts) {
    const b = document.createElement('button');
    b.className = 'lock-picker-acc' + (a.name === currentName ? ' current' : '');
    b.type = 'button';
    b.innerHTML = `<span class="lock-picker-avatar"></span><span class="fx-grow"><b class="lock-picker-name"></b><span class="fx-muted lock-picker-meta">${a.hasPin ? '🔒 code PIN' : 'sans PIN'} · créé le ${a.createdAt}${a.remote ? ` · ☁️ synchro${a.remote.enc ? ' 🔐' : ''}` : ''}</span></span>`;
    b.querySelector('.lock-picker-avatar').textContent = (a.name.trim()[0] || 'A').toUpperCase();
    b.querySelector('.lock-picker-name').textContent = a.name;
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      onSwitch(a.id);
    });
    list.appendChild(b);
  }
  picker.querySelector('.lock-picker-close').addEventListener('click', (ev) => {
    ev.stopPropagation();
    picker.remove();
  });
  picker.addEventListener('click', (ev) => ev.stopPropagation());
  lockOverlay.appendChild(picker);
}
