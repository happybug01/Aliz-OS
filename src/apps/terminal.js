import { createSession, runCommand, promptLabel, TerminalError } from '../core/terminal.js';
import { countNodes, treeSize } from '../core/vfs.js';
import { formatBytes } from '../core/settings.js';
import { VfsError } from '../core/vfs.js';

export function mount(body, winCtx) {
  const app = document.createElement('div');
  app.className = 'app-terminal';
  app.innerHTML = `
    <div class="term-output" aria-live="polite"></div>
    <div class="term-inputline">
      <span class="term-prompt"></span>
      <input class="term-input" type="text" autocomplete="off" spellcheck="false" aria-label="Commande" />
    </div>
  `;
  body.appendChild(app);
  const output = app.querySelector('.term-output');
  const input = app.querySelector('.term-input');
  const promptEl = app.querySelector('.term-prompt');

  const session = createSession('/');
  const history = [];
  let histIdx = -1;

  const termCtx = {
    vfs: winCtx.vfs,
    session,
    settings: winCtx.settings,
    now: () => Date.now(),
    openApp: (id) => winCtx.openApp(id),
    exportSave: () => winCtx.exportSaveNow(),
    setSetting: (k, v) => {
      winCtx.setSetting(k, v);
      termCtx.settings = winCtx.settings;
    },
    stats: () => countNodes(winCtx.vfs),
    vfsSize: () => treeSize(winCtx.vfs),
    formatBytes
  };

  function print(text, cls = '') {
    const div = document.createElement('div');
    div.className = `term-line ${cls}`;
    div.textContent = text;
    output.appendChild(div);
    output.scrollTop = output.scrollHeight;
  }

  function printCmd(line) {
    print(`${promptLabel(termCtx)} ${line}`, 'term-echo');
  }

  function refreshPrompt() {
    promptEl.textContent = promptLabel(termCtx) + ' ';
  }

  function exec(line) {
    printCmd(line);
    try {
      const res = runCommand(line, termCtx);
      if (res.clear) output.innerHTML = '';
      if (res.out) print(res.out);
    } catch (err) {
      const msg = err instanceof TerminalError || err instanceof VfsError ? err.message : String(err);
      print(`erreur : ${msg}`, 'term-error');
    }
    refreshPrompt();
  }

  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      const line = input.value;
      input.value = '';
      if (line.trim() !== '') {
        history.push(line);
        histIdx = history.length;
      }
      exec(line);
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (histIdx > 0) {
        histIdx -= 1;
        input.value = history[histIdx];
      }
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (histIdx < history.length - 1) {
        histIdx += 1;
        input.value = history[histIdx];
      } else {
        histIdx = history.length;
        input.value = '';
      }
    } else if (ev.key === 'l' && ev.ctrlKey) {
      ev.preventDefault();
      output.innerHTML = '';
    }
    ev.stopPropagation();
  });

  app.addEventListener('pointerdown', () => input.focus());

  print('AlizéOS — terminal v1. Tapez « help » pour la liste des commandes.', 'term-dim');
  refreshPrompt();
  setTimeout(() => input.focus(), 50);

  return () => {};
}
