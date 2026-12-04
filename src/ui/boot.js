import { formatClock, formatDateLong } from '../core/settings.js';
import { OS_VERSION } from '../core/seed.js';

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
    b.innerHTML = `<span class="lock-picker-avatar"></span><span class="fx-grow"><b class="lock-picker-name"></b><span class="fx-muted lock-picker-meta">${a.hasPin ? '🔒 code PIN' : 'sans PIN'} · créé le ${a.createdAt}</span></span>`;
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
