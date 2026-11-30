import { evaluate, formatResult, CalcError } from '../core/calculator.js';

const KEYS = [
  'C', '⌫', '(', ')',
  '7', '8', '9', '/',
  '4', '5', '6', '*',
  '1', '2', '3', '-',
  '0', ',', '^', '+',
  '%', '.', '±', '='
];

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-calc';
  app.innerHTML = `
    <div class="calc-display">
      <div class="calc-history" aria-live="polite"></div>
      <div class="calc-screen">0</div>
    </div>
    <div class="calc-keys"></div>
    <div class="calc-log" aria-label="Historique des calculs"></div>
  `;
  body.appendChild(app);
  const screen = app.querySelector('.calc-screen');
  const historyEl = app.querySelector('.calc-history');
  const keysEl = app.querySelector('.calc-keys');

  let expr = '';
  let lastResult = null;
  const log = [];
  const logEl = app.querySelector('.calc-log');

  function render() {
    screen.textContent = expr === '' ? (lastResult !== null ? formatResult(lastResult) : '0') : expr;
    screen.classList.toggle('is-result', expr === '' && lastResult !== null);
  }

  function press(key) {
    if (key === 'C') {
      expr = '';
      lastResult = null;
      historyEl.textContent = '';
    } else if (key === '⌫') {
      expr = expr.slice(0, -1);
      if (expr === '') lastResult = null;
    } else if (key === '±') {
      if (expr !== '') expr = expr.startsWith('-') ? expr.slice(1) : `-(${expr})`;
    } else if (key === '=') {
      if (expr === '') return;
      try {
        const value = evaluate(expr);
        historyEl.textContent = `${expr} =`;
        log.unshift({ expr, value });
        if (log.length > 8) log.length = 8;
        renderLog();
        expr = '';
        lastResult = value;
      } catch (err) {
        if (err instanceof CalcError) {
          historyEl.textContent = `${expr} → ${err.message}`;
          winCtx.notify(err.message, 'error', 2600);
        }
        expr = '';
        lastResult = null;
      }
    } else {
      if (expr === '' && lastResult !== null && /[0-9,(]/.test(key)) {
        expr = '';
        lastResult = null;
      }
      if (key === '.') key = ',';
      expr += key;
    }
    render();
  }

  function renderLog() {
    logEl.innerHTML = '';
    for (const item of log) {
      const b = document.createElement('button');
      b.className = 'calc-log-item';
      b.textContent = `${item.expr} = ${formatResult(item.value)}`;
      b.title = 'Réutiliser ce résultat';
      b.addEventListener('click', () => {
        expr = '';
        lastResult = item.value;
        render();
      });
      logEl.appendChild(b);
    }
  }

  for (const key of KEYS) {
    const btn = document.createElement('button');
    btn.className = `calc-key calc-key-${key.replace(/[^a-z0-9]/gi, '')}`;
    btn.textContent = key;
    if (key === '=') btn.classList.add('calc-eq');
    if (key === 'C') btn.classList.add('calc-clear');
    btn.addEventListener('click', () => press(key));
    keysEl.appendChild(btn);
  }

  const onKey = (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key;
    const map = { Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C', Delete: 'C', ',': ',', '.': ',' };
    if (/[0-9+\-*/%^()]/.test(k)) press(k);
    else if (k in map) {
      ev.preventDefault();
      press(map[k]);
    }
  };
  app.tabIndex = -1;
  app.addEventListener('keydown', onKey);
  app.addEventListener('pointerdown', () => app.focus());
  render();

  return () => {};
}
