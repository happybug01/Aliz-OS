// ---- v1.20.0 : UI du premier démarrage — accueil (Invité / Découvrir),
// visite guidée animée avec surlignage des éléments, puis face de configuration du compte. ----
import { OS_VERSION } from '../core/seed.js';
import { STEPS } from '../core/onboarding.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---------- 1) écran d'accueil : 2 choix ----------
export function showWelcome(container) {
  return new Promise((resolve) => {
    const ov = el('div', 'ob-welcome');
    ov.innerHTML = `
      <div class="ob-welcome-bg"></div>
      <div class="ob-welcome-card">
        <div class="ob-logo">✦</div>
        <h1 class="ob-h1">Bienvenue dans <span class="ob-accent">Aliz-OS</span></h1>
        <p class="ob-sub">Un système d’exploitation complet, exécuté par votre navigateur — v${OS_VERSION}</p>
        <div class="ob-choices">
          <button class="ob-choice ob-guest" type="button">
            <span class="ob-choice-ic">👤</span>
            <span class="ob-choice-t">Invité</span>
            <span class="ob-choice-d">Je commence tout de suite, sans compte</span>
          </button>
          <button class="ob-choice ob-tour" type="button">
            <span class="ob-choice-ic">🎬</span>
            <span class="ob-choice-t">Découvrir Aliz-OS</span>
            <span class="ob-choice-d">Visite guidée animée (~1 min), puis configuration de mon compte</span>
          </button>
        </div>
        <p class="ob-foot">✨ Premier démarrage détecté — cet écran n’apparaît qu’une seule fois.</p>
      </div>`;
    container.appendChild(ov);
    const done = (mode) => {
      if (ov.dataset.done) return;
      ov.dataset.done = '1';
      ov.classList.add('ob-leave');
      setTimeout(() => { ov.remove(); resolve(mode); }, 420);
    };
    ov.querySelector('.ob-guest').addEventListener('click', () => done('guest'));
    ov.querySelector('.ob-tour').addEventListener('click', () => done('tour'));
  });
}

// ---------- 2) visite guidée animée ----------
export function runTour(container, ctx, opts = {}) {
  return new Promise((resolve) => {
    let i = 0;
    let finished = false;
    const demoWins = [];

    const ov = el('div', 'ob-tour');
    const ring = el('div', 'ob-ring');
    ring.hidden = true;
    const card = el('div', 'ob-card');
    ov.appendChild(ring);
    ov.appendChild(card);
    container.appendChild(ov);

    function cleanupStep() {
      // fermer ce que la visite a ouvert (menu, spotlight, fenêtres démo)
      try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch { /* noop */ }
      for (const id of demoWins.splice(0)) { try { ctx.closeWindow(id); } catch { /* déjà fermé */ } }
      document.querySelectorAll('.ob-hl').forEach((e) => e.classList.remove('ob-hl'));
      ring.hidden = true;
    }

    function placeRing() {
      const step = STEPS[i];
      const t = step.target ? document.querySelector(step.target) : null;
      if (!t) { ring.hidden = true; return; }
      t.classList.add('ob-hl');
      // si la cible vit dans un overlay (spotlight), on relève aussi l'overlay
      const host = t.closest('.spotlight-overlay');
      if (host) host.classList.add('ob-hl');
      const r = t.getBoundingClientRect();
      ring.style.left = `${r.left - 6}px`;
      ring.style.top = `${r.top - 6}px`;
      ring.style.width = `${r.width + 12}px`;
      ring.style.height = `${r.height + 12}px`;
      ring.hidden = false;
    }

    function renderCard() {
      const step = STEPS[i];
      const last = i === STEPS.length - 1;
      card.innerHTML = `
        <div class="ob-progress"><div class="ob-progress-fill" style="width:${((i + 1) / STEPS.length) * 100}%"></div></div>
        <div class="ob-dots">${STEPS.map((s, k) => `<span class="ob-dot${k === i ? ' on' : ''}${k < i ? ' done' : ''}"></span>`).join('')}</div>
        <h2 class="ob-title"></h2>
        <p class="ob-text"></p>
        <div class="ob-actions">
          ${opts.replay ? '' : '<button class="fe-btn ob-skip" type="button">Passer la visite</button>'}
          <span class="fx-spacer"></span>
          <span class="ob-stepnum fx-muted">${i + 1}/${STEPS.length}</span>
          <button class="fe-btn primary ob-next" type="button">${last ? 'Terminer 🎉' : 'Suivant →'}</button>
        </div>`;
      card.querySelector('.ob-title').textContent = step.title;
      card.querySelector('.ob-text').textContent = step.text;
      const skip = card.querySelector('.ob-skip');
      if (skip) skip.addEventListener('click', () => finish());
      card.querySelector('.ob-next').addEventListener('click', () => {
        if (last) finish();
        else { i++; enterStep(); }
      });
    }

    async function enterStep() {
      cleanupStep();
      const step = STEPS[i];
      try {
        if (step.action === 'openStart') ctx.toggleStartMenu?.();
        else if (step.action === 'openSpotlight') ctx.toggleSpotlight?.();
        else if (step.action === 'openClock') { const w = ctx.openApp?.('clock'); if (w && w.id != null) demoWins.push(w.id); }
        else if (step.action === 'openStore') { const w = ctx.openApp?.('store'); if (w && w.id != null) demoWins.push(w.id); }
      } catch { /* démo impossible : on continue */ }
      await sleep(420); // laisser le DOM se mettre à jour
      placeRing();
      renderCard();
    }

    function finish() {
      if (finished) return;
      finished = true;
      cleanupStep();
      ov.classList.add('ob-leave');
      setTimeout(() => { ov.remove(); resolve(); }, 380);
    }

    window.addEventListener('resize', placeRing);
    ov.addEventListener('transitionend', () => {});
    enterStep();
    // sécurité : la visite ne bloque jamais indéfiniment
    setTimeout(() => finish(), 10 * 60 * 1000);
  });
}

// ---------- 3) face de configuration du compte (fin de la visite / style Windows) ----------
export function showAccountSetup(container, ctx, { onCreateAccount } = {}) {
  return new Promise((resolve) => {
    const ov = el('div', 'ob-account');
    const defaultName = (ctx.settings && ctx.settings.userName) || 'Utilisateur';
    ov.innerHTML = `
      <div class="ob-welcome-bg"></div>
      <div class="ob-acct-card">
        <div class="ob-logo small">👤</div>
        <h2 class="ob-h2">Configurez votre compte Aliz-OS</h2>
        <p class="ob-sub">Un compte local protège votre session (code PIN optionnel) et permet de la retrouver grâce à la synchro Gist privée ou à la sauvegarde <code>.alizeos.json</code>.</p>
        <label class="ob-field">Nom affiché
          <input class="fx-input ob-name" maxlength="40" placeholder="Votre nom" />
        </label>
        <label class="ob-field ob-pin-wrap">
          <input type="checkbox" class="ob-pin-check" /> Protéger l’accès par un code PIN (4-8 chiffres)
        </label>
        <label class="ob-field ob-pin-field" hidden>Code PIN
          <input class="fx-input ob-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="••••" autocomplete="off" />
        </label>
        <div class="ob-error" hidden></div>
        <div class="ob-actions">
          <button class="fe-btn ob-guest2" type="button">🚪 Rester invité</button>
          <span class="fx-spacer"></span>
          <button class="fe-btn primary ob-create" type="button">✔ Créer mon compte et terminer</button>
        </div>
      </div>`;
    container.appendChild(ov);
    const nameEl = ov.querySelector('.ob-name');
    const pinCheck = ov.querySelector('.ob-pin-check');
    const pinField = ov.querySelector('.ob-pin-field');
    const pinEl = ov.querySelector('.ob-pin');
    const errEl = ov.querySelector('.ob-error');
    nameEl.value = defaultName && defaultName !== 'Invité' ? defaultName : 'Utilisateur';
    pinCheck.addEventListener('change', () => { pinField.hidden = !pinCheck.checked; if (pinCheck.checked) pinEl.focus(); });
    const done = (val) => {
      ov.classList.add('ob-leave');
      setTimeout(() => { ov.remove(); resolve(val); }, 380);
    };
    const showErr = (m) => { errEl.hidden = false; errEl.textContent = '❌ ' + m; };
    ov.querySelector('.ob-create').addEventListener('click', () => {
      const name = nameEl.value.trim();
      if (!name) { showErr('Donnez un nom à votre compte.'); nameEl.focus(); return; }
      let pin = null;
      if (pinCheck.checked) {
        pin = pinEl.value;
        if (!/^\d{4,8}$/.test(pin)) { showErr('Le code PIN doit faire 4 à 8 chiffres.'); pinEl.focus(); return; }
      }
      try {
        const acc = typeof onCreateAccount === 'function' ? onCreateAccount(name, pin) : { name };
        ctx.notify?.(`👤 Compte « ${acc.name || name} » créé — bienvenue !`, 'success', 6000);
        done({ account: acc });
      } catch (e) {
        showErr(e.message || String(e));
      }
    });
    ov.querySelector('.ob-guest2').addEventListener('click', () => {
      ctx.notify?.('👋 Mode invité — aucune donnée compte créée', 'info', 5000);
      done({ guest: true });
    });
    setTimeout(() => nameEl.focus(), 350);
  });
}
