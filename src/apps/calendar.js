import { loadJson, saveJson } from '../core/datastore.js';
import { MONTHS_FR, DAYS_FR, monthGrid, toISODate, sanitizeEvents, addEvent, removeEvent, eventsOn, eventDays } from '../core/calendar.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-calendar fx-app';
  app.innerHTML = `
    <div class="fx-cal-main">
      <div class="fx-toolbar">
        <button class="fe-btn fx-prev" title="Mois précédent">‹</button>
        <strong class="fx-cal-title fx-grow"></strong>
        <button class="fe-btn fx-next" title="Mois suivant">›</button>
        <button class="fe-btn fx-today">Aujourd'hui</button>
      </div>
      <div class="fx-cal-week"></div>
      <div class="fx-cal-grid"></div>
    </div>
    <div class="fx-cal-side">
      <div class="fx-side-date fx-muted"></div>
      <div class="fx-side-events"></div>
      <div class="fx-toolbar">
        <input class="fx-input fx-grow" placeholder="Nouvel événement…" maxlength="120">
        <button class="fe-btn fx-add-ev">＋</button>
      </div>
    </div>
  `;
  body.appendChild(app);

  const titleEl = app.querySelector('.fx-cal-title');
  const weekEl = app.querySelector('.fx-cal-week');
  const gridEl = app.querySelector('.fx-cal-grid');
  const sideDate = app.querySelector('.fx-side-date');
  const sideEvents = app.querySelector('.fx-side-events');
  const evInput = app.querySelector('.fx-input');

  const today = new Date();
  let view = { y: today.getFullYear(), m: today.getMonth() };
  let selected = toISODate(today);
  let events = sanitizeEvents(loadJson(winCtx.vfs, 'calendar', {}));

  for (const d of DAYS_FR) {
    const el = document.createElement('span');
    el.textContent = d;
    weekEl.appendChild(el);
  }

  function persist() {
    saveJson(winCtx.vfs, 'calendar', events);
    winCtx.changed();
  }

  function render() {
    titleEl.textContent = `${MONTHS_FR[view.m]} ${view.y}`;
    gridEl.innerHTML = '';
    for (const week of monthGrid(view.y, view.m)) {
      for (const cell of week) {
        const b = document.createElement('button');
        b.className = 'fx-cal-day';
        if (!cell.inMonth) b.classList.add('out');
        if (cell.iso === toISODate(today)) b.classList.add('today');
        if (cell.iso === selected) b.classList.add('selected');
        const n = eventsOn(events, cell.iso).length;
        b.innerHTML = `<span>${cell.day}</span>${n ? `<i class="fx-dot">${n}</i>` : ''}`;
        b.addEventListener('click', () => { selected = cell.iso; render(); });
        gridEl.appendChild(b);
      }
    }
    sideDate.textContent = selected === toISODate(today) ? `Aujourd'hui · ${selected}` : selected;
    sideEvents.innerHTML = '';
    const list = eventsOn(events, selected);
    if (!list.length) {
      const e = document.createElement('div');
      e.className = 'fx-empty';
      e.textContent = 'Aucun événement ce jour';
      sideEvents.appendChild(e);
    }
    list.forEach((txt, i) => {
      const row = document.createElement('div');
      row.className = 'fx-item';
      const s = document.createElement('span');
      s.className = 'fx-grow';
      s.textContent = txt;
      const del = document.createElement('button');
      del.className = 'fe-btn fx-del';
      del.textContent = '🗑';
      del.addEventListener('click', () => { events = removeEvent(events, selected, i); persist(); render(); });
      row.append(s, del);
      sideEvents.appendChild(row);
    });
  }

  app.querySelector('.fx-prev').addEventListener('click', () => { view.m--; if (view.m < 0) { view.m = 11; view.y--; } render(); });
  app.querySelector('.fx-next').addEventListener('click', () => { view.m++; if (view.m > 11) { view.m = 0; view.y++; } render(); });
  app.querySelector('.fx-today').addEventListener('click', () => { view = { y: today.getFullYear(), m: today.getMonth() }; selected = toISODate(today); render(); });
  function addEv() {
    try {
      events = addEvent(events, selected, evInput.value);
      evInput.value = '';
      persist();
      render();
    } catch (err) {
      winCtx.notify(err.message, 'error');
    }
  }
  app.querySelector('.fx-add-ev').addEventListener('click', addEv);
  evInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addEv(); });

  render();
}
