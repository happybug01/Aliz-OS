import { formatClock } from '../core/settings.js';
import { ZONES, formatInZone, zoneLabel } from '../core/timezones.js';
import {
  createStopwatch, toggleStopwatch, resetStopwatch, stopwatchValue,
  createCountdown, startCountdown, pauseCountdown, resetCountdown, tickCountdown,
  formatDuration, formatCountdown
} from '../core/clock.js';
// v1.22.0 — alarmes multiples
import { sanitizeAlarms, fmtAlarm, WEEKDAYS } from '../core/alarms.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-clock';
  app.innerHTML = `
    <nav class="ck-tabs">
      <button class="ck-tab active" data-tab="horloge">🕐 Horloge</button>
      <button class="ck-tab" data-tab="chrono">⏱ Chronomètre</button>
      <button class="ck-tab" data-tab="minuteur">⏳ Minuteur</button>
      <button class="ck-tab" data-tab="monde">🌍 Monde</button>
      <button class="ck-tab" data-tab="alarmes">⏰ Alarmes</button>
    </nav>
    <div class="ck-panels">
      <section class="ck-panel" data-panel="horloge">
        <div class="ck-big"></div>
        <div class="ck-date"></div>
      </section>
      <section class="ck-panel" data-panel="chrono" hidden>
        <div class="ck-big ck-mono" data-chrono>00:00.00</div>
        <div class="ck-actions">
          <button class="st-btn primary ck-chrono-toggle">▶ Démarrer</button>
          <button class="st-btn ck-chrono-reset">↺ Réinitialiser</button>
        </div>
      </section>
      <section class="ck-panel ck-monde" data-panel="monde" hidden>
        <div class="ck-worldlist"></div>
      </section>
      <section class="ck-panel ck-alarmes" data-panel="alarmes" hidden>
        <div class="ck-set">
          <input class="al-time" type="time" value="07:30" aria-label="Heure de l'alarme" />
          <input class="al-label fx-input" placeholder="Libellé (ex. Réveil)" maxlength="60" aria-label="Libellé" />
          <button class="st-btn al-add">➕ Ajouter</button>
        </div>
        <div class="al-days fx-toolbar"></div>
        <div class="al-list fx-list"></div>
      </section>
      <section class="ck-panel" data-panel="minuteur" hidden>
        <div class="ck-set">
          <input class="ck-min" type="number" min="1" max="600" value="5" aria-label="Minutes" />
          <span>min</span>
          <button class="st-btn ck-set-now">Appliquer</button>
        </div>
        <div class="ck-big ck-mono" data-minuteur>05:00</div>
        <div class="ck-actions">
          <button class="st-btn primary ck-cd-toggle">▶ Démarrer</button>
          <button class="st-btn ck-cd-reset">↺ Réinitialiser</button>
        </div>
      </section>
    </div>
  `;
  body.appendChild(app);

  const tabs = app.querySelectorAll('.ck-tab');
  const panels = app.querySelectorAll('.ck-panel');
  tabs.forEach((t) => t.addEventListener('click', () => {
    tabs.forEach((x) => x.classList.toggle('active', x === t));
    panels.forEach((p) => { p.hidden = p.dataset.panel !== t.dataset.tab; });
  }));

  const bigClock = app.querySelector('.ck-big');
  const dateEl = app.querySelector('.ck-date');
  const worldEl = app.querySelector('.ck-worldlist');
  for (const z of ZONES) {
    const row = document.createElement('div');
    row.className = 'ck-world';
    row.innerHTML = `<span class="ck-world-city"></span><span class="ck-world-time" data-tz="${z.id}"></span>`;
    row.querySelector('.ck-world-city').textContent = z.label;
    worldEl.appendChild(row);
  }
  const clockTimer = setInterval(() => {
    const now = new Date();
    bigClock.textContent = formatClock(now, winCtx.settings.clock24h).slice(0, 5);
    dateEl.textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    worldEl.querySelectorAll('.ck-world-time').forEach((el2) => {
      el2.textContent = formatInZone(now, el2.dataset.tz, winCtx.settings.clock24h);
    });
  }, 250);
  clockTimer.unref?.();

  const sw = createStopwatch();
  const chronoEl = app.querySelector('[data-chrono]');
  const chronoToggle = app.querySelector('.ck-chrono-toggle');
  const chronoReset = app.querySelector('.ck-chrono-reset');
  let swTimer = null;
  function renderSw() {
    chronoEl.textContent = formatDuration(stopwatchValue(sw, Date.now()));
  }
  chronoToggle.addEventListener('click', () => {
    toggleStopwatch(sw, Date.now());
    chronoToggle.textContent = sw.running ? '⏸ Pause' : '▶ Démarrer';
    if (sw.running) {
      swTimer = setInterval(renderSw, 50);
    } else {
      clearInterval(swTimer);
      swTimer = null;
      renderSw();
    }
  });
  chronoReset.addEventListener('click', () => {
    resetStopwatch(sw);
    clearInterval(swTimer);
    swTimer = null;
    chronoToggle.textContent = '▶ Démarrer';
    renderSw();
  });
  renderSw();

  let cd = createCountdown(300);
  const minEl = app.querySelector('[data-minuteur]');
  const cdToggle = app.querySelector('.ck-cd-toggle');
  const cdReset = app.querySelector('.ck-cd-reset');
  const minInput = app.querySelector('.ck-min');
  const setNow = app.querySelector('.ck-set-now');
  let cdTimer = null;
  function renderCd() {
    minEl.textContent = formatCountdown(cd.remaining);
    minEl.classList.toggle('finished', cd.finished);
  }
  function syncCdButton() {
    cdToggle.textContent = cd.running ? '⏸ Pause' : (cd.finished ? '↺ Relancer' : '▶ Démarrer');
  }
  cdToggle.addEventListener('click', () => {
    const now = Date.now();
    if (cd.finished) resetCountdown(cd);
    if (cd.running) pauseCountdown(cd, now);
    else startCountdown(cd, now);
    syncCdButton();
    if (cd.running) {
      cdTimer = setInterval(() => {
        tickCountdown(cd, Date.now());
        renderCd();
        syncCdButton();
        if (cd.finished) {
          clearInterval(cdTimer);
          cdTimer = null;
          winCtx.notify('⏳ Minuteur terminé !', 'save', 6000);
        }
      }, 250);
    } else {
      clearInterval(cdTimer);
      cdTimer = null;
      renderCd();
    }
  });
  cdReset.addEventListener('click', () => {
    clearInterval(cdTimer);
    cdTimer = null;
    resetCountdown(cd);
    renderCd();
    syncCdButton();
  });
  setNow.addEventListener('click', () => {
    const mins = Number(minInput.value);
    if (!Number.isFinite(mins) || mins < 1) return;
    clearInterval(cdTimer);
    cdTimer = null;
    cd = createCountdown(Math.min(600, Math.round(mins)) * 60);
    renderCd();
    syncCdButton();
  });
  renderCd();
  syncCdButton();

  // ---- v1.22.0 : alarmes multiples (déclenchement géré par main.js) ----
  let alDays = []; // vide = tous les jours
  const alList = app.querySelector('.al-list');
  const alDaysEl = app.querySelector('.al-days');
  WEEKDAYS.forEach((label, i) => {
    const b = document.createElement('button');
    b.className = 'fe-btn al-day';
    b.type = 'button';
    b.textContent = label;
    b.title = 'Limiter à ce jour (sinon : tous les jours)';
    b.addEventListener('click', () => {
      const j = alDays.indexOf(i);
      if (j >= 0) alDays.splice(j, 1); else alDays.push(i);
      b.classList.toggle('current', j < 0);
    });
    alDaysEl.appendChild(b);
  });
  const getAlarms = () => sanitizeAlarms(winCtx.settings.alarms || []);
  const saveAlarms = (list) => { winCtx.settings.alarms = sanitizeAlarms(list); winCtx.changed(); };
  function renderAlarms() {
    const list = getAlarms();
    alList.innerHTML = '';
    if (!list.length) {
      const d = document.createElement('div');
      d.className = 'fx-empty';
      d.textContent = 'Aucune alarme — ajoutez-en une ci-dessus (elle sonnera même fenêtre fermée, avec une notification 🔔).';
      alList.appendChild(d);
      return;
    }
    for (const a of list) {
      const row = document.createElement('div');
      row.className = 'fx-item al-row' + (a.enabled ? '' : ' disabled');
      row.innerHTML = `<button class="fe-btn al-toggle" title="Activer/désactiver">${a.enabled ? '🔔' : '🔕'}</button><b class="al-time-txt"></b><span class="fx-grow al-label-txt"></span><span class="fx-muted al-days-txt"></span><button class="fe-btn al-del" title="Supprimer">✕</button>`;
      row.querySelector('.al-time-txt').textContent = fmtAlarm(a);
      row.querySelector('.al-label-txt').textContent = a.label || '(sans libellé)';
      row.querySelector('.al-days-txt').textContent = a.days && a.days.length ? a.days.map((d) => WEEKDAYS[d]).join(' ') : 'tous les jours';
      row.querySelector('.al-toggle').addEventListener('click', () => {
        const cur = getAlarms();
        const x = cur.find((z) => z.id === a.id);
        if (x) x.enabled = !x.enabled;
        saveAlarms(cur);
        renderAlarms();
      });
      row.querySelector('.al-del').addEventListener('click', () => {
        saveAlarms(getAlarms().filter((z) => z.id !== a.id));
        renderAlarms();
      });
      alList.appendChild(row);
    }
  }
  app.querySelector('.al-add').addEventListener('click', () => {
    const t = app.querySelector('.al-time').value || '07:30';
    const [hh, mm] = t.split(':').map(Number);
    if (!Number.isInteger(hh) || !Number.isInteger(mm)) return;
    const label = app.querySelector('.al-label').value.trim();
    const list = getAlarms();
    list.push({ id: `al-${Date.now().toString(36)}`, hh, mm, label, days: [...alDays], enabled: true });
    saveAlarms(list);
    winCtx.notify(`⏰ Alarme ${fmtAlarm({ hh, mm })} ajoutée`, 'success');
    renderAlarms();
  });
  renderAlarms();

  return () => {
    clearInterval(clockTimer);
    if (swTimer) clearInterval(swTimer);
    if (cdTimer) clearInterval(cdTimer);
  };
}
