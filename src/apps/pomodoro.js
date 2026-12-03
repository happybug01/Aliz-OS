import { loadJson, saveJson } from '../core/datastore.js';
import { createSession, sanitizeSession, start, pause, reset, tick, remaining, progress, formatClock } from '../core/pomodoro.js';

const PHASE_LABEL = { work: '🍅 Concentration', short: '☕ Pause courte', long: '🌴 Longue pause' };

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-pomodoro fx-app';
  app.innerHTML = `
    <div class="fx-pomo-stage">
      <div class="fx-pomo-phase"></div>
      <div class="fx-pomo-clock">25:00</div>
      <div class="fx-pomo-bar"><i></i></div>
      <div class="fx-pomo-cycles"></div>
      <div class="fx-toolbar fx-pomo-controls">
        <button class="fe-btn fx-start">▶ Démarrer</button>
        <button class="fe-btn fx-reset">↺ Recommencer</button>
      </div>
      <details class="fx-pomo-settings">
        <summary>Réglages</summary>
        <div class="fx-pomo-opts">
          <label>Focus (min)<input class="fx-input fx-o-work" type="number" min="1" max="120" value="25"></label>
          <label>Pause (min)<input class="fx-input fx-o-short" type="number" min="1" max="60" value="5"></label>
          <label>Longue pause<input class="fx-input fx-o-long" type="number" min="5" max="60" value="15"></label>
          <label>Cycles<input class="fx-input fx-o-cycles" type="number" min="1" max="10" value="4"></label>
          <button class="fe-btn fx-apply">Appliquer</button>
        </div>
      </details>
    </div>
  `;
  body.appendChild(app);

  let s = sanitizeSession(loadJson(winCtx.vfs, 'pomodoro', null)) || createSession();
  if (!Number.isFinite(s.remaining) || s.remaining <= 0) s = createSession(s);

  const clockEl = app.querySelector('.fx-pomo-clock');
  const phaseEl = app.querySelector('.fx-pomo-phase');
  const barEl = app.querySelector('.fx-pomo-bar i');
  const cyclesEl = app.querySelector('.fx-pomo-cycles');
  const startBtn = app.querySelector('.fx-start');

  let audioCtx = null;
  function beep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.frequency.value = 880;
      o.type = 'sine';
      g.gain.setValueAtTime(0.15, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);
      o.connect(g).connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + 0.6);
    } catch { /* audio indisponible */ }
  }

  function persist() {
    saveJson(winCtx.vfs, 'pomodoro', s);
    winCtx.changed();
  }

  function render() {
    phaseEl.textContent = PHASE_LABEL[s.phase] || s.phase;
    clockEl.textContent = formatClock(remaining(s));
    barEl.style.width = `${Math.round(progress(s) * 100)}%`;
    startBtn.textContent = s.running ? '⏸ Pause' : '▶ Démarrer';
    cyclesEl.innerHTML = '';
    for (let i = 1; i <= s.cycles; i++) {
      const dot = document.createElement('i');
      if (i < s.cycle) dot.className = 'done';
      else if (i === s.cycle) dot.className = 'cur';
      cyclesEl.appendChild(dot);
    }
    const comp = document.createElement('span');
    comp.className = 'fx-muted';
    comp.textContent = ` ${s.completed} session(s) faite(s)`;
    cyclesEl.appendChild(comp);
  }

  const timer = setInterval(() => {
    const r = tick(s, Date.now());
    if (r.event) {
      beep();
      winCtx.notify(r.event === 'work-done' ? '🍅 Session terminée ! Pause…' : '☕ Pause terminée, au travail !', 'info', 6000);
      persist();
    }
    render();
  }, 500);

  startBtn.addEventListener('click', () => {
    if (s.running) pause(s, Date.now());
    else start(s, Date.now());
    persist();
    render();
  });
  app.querySelector('.fx-reset').addEventListener('click', () => { reset(s); persist(); render(); });
  app.querySelector('.fx-apply').addEventListener('click', () => {
    const o = {
      work: app.querySelector('.fx-o-work').value,
      short: app.querySelector('.fx-o-short').value,
      long: app.querySelector('.fx-o-long').value,
      cycles: app.querySelector('.fx-o-cycles').value
    };
    s = reset(sanitizeSession({ ...s, ...o, remaining: undefined }));
    s.remaining = s.work * 60;
    persist();
    render();
  });

  render();
  return () => clearInterval(timer);
}
