import { createSession, runCommand, promptLabel, TerminalError, listCommands, resolvePath } from '../core/terminal.js';
import { list } from '../core/vfs.js';
import { countNodes, treeSize } from '../core/vfs.js';
import { formatBytes } from '../core/settings.js';
import { VfsError } from '../core/vfs.js';
import { downloadBytes } from '../ui/saveui.js'; // v1.22.0 : commande zip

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
    formatBytes,
    // v1.22.0 : la commande `zip` télécharge le .zip
    downloadZip: (name, bytes) => downloadBytes(name, bytes, 'application/zip'),
    // v1.23.0 : événements fichiers -> automatisations
    emit: (t, d) => winCtx.emit && winCtx.emit(t, d),
    changed: () => winCtx.changed()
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
    } else if (ev.key === 'Tab') {
      ev.preventDefault();
      complete();
    }
    ev.stopPropagation();
  });

  function complete() {
    const line = input.value;
    const parts = line.split(/\s+/);
    const last = parts[parts.length - 1] || '';
    const isCmd = parts.length === 1 && !line.endsWith(' ');
    if (isCmd) {
      const matches = listCommands().filter((c) => c.startsWith(last));
      if (matches.length === 1) input.value = matches[0] + ' ';
      else if (matches.length > 1) print(matches.join('  '), 'term-dim');
      return;
    }
    try {
      const base = resolvePath(termCtx.session, last.includes('/') ? last.slice(0, last.lastIndexOf('/') + 1) || '/' : '');
      const frag = last.split('/').pop();
      const entries = list(termCtx.vfs, base === '' ? '/' : base).filter((e) => e.name.startsWith(frag) && !e.name.startsWith('.'));
      if (entries.length === 1) {
        const prefix = last.includes('/') ? last.slice(0, last.lastIndexOf('/') + 1) : '';
        input.value = parts.slice(0, -1).concat(prefix + entries[0].name + (entries[0].type === 'dir' ? '/' : '')).join(' ');
      } else if (entries.length > 1) {
        print(entries.map((e) => e.name + (e.type === 'dir' ? '/' : '')).join('  '), 'term-dim');
      }
    } catch {
      /* dossier illisible : on ignore */
    }
  }

  app.addEventListener('pointerdown', () => input.focus());

  print('Aliz-OS — terminal v1. Tapez « help » pour la liste des commandes.', 'term-dim');
  refreshPrompt();
  setTimeout(() => input.focus(), 50);

  return () => {};
}
