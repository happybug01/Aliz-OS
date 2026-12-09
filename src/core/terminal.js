import { normalizePath, joinPath, lookup, list, readFile, writeFile, mkdir, remove, exists, stat } from './vfs.js';
import { VfsError } from './vfs.js';
import { moveToTrash, listTrash, restoreFromTrash, purgeTrash } from './trash.js';
import { isValidAppId } from './apps.js';
import { isValidWallpaper, getWallpaper, THEMES, WALLPAPERS, formatDateLong } from './settings.js';
import { OS_VERSION } from './seed.js';
// v1.22.0
import { grepVfs } from './grep.js';
import { zipDir, zipNameFor } from './zipfs.js';
// v1.23.0 — Aliz-DB + événements fichiers (automatisations)
import { sanitizeDb, exec, formatTable } from './sql.js';
import { loadJson, saveJson } from './datastore.js';

export class TerminalError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'TerminalError';
    this.code = code;
  }
}

export function createSession(home = '/') {
  return { cwd: normalizePath(home).join('/') ? '/' + normalizePath(home).join('/') : '/' };
}

export function resolvePath(session, arg) {
  if (!arg) return session.cwd;
  if (arg.startsWith('/')) return '/' + normalizePath(arg).join('/');
  return joinPath(session.cwd, arg);
}

export function splitArgs(line) {
  const args = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      if (cur !== '') {
        args.push(cur);
        cur = '';
      }
      continue;
    }
    cur += ch;
  }
  if (quote) throw new TerminalError('CITATION', 'Guillemets non fermés');
  if (cur !== '') args.push(cur);
  return args;
}



const COMMANDS = {
  help: {
    usage: 'help',
    desc: 'Afficher la liste des commandes',
    run: () => ({
      out: Object.values(COMMANDS)
        .map((c) => `  ${c.usage.padEnd(22)} ${c.desc}`)
        .join('\n')
    })
  },
  ls: {
    usage: 'ls [chemin]',
    desc: 'Lister le contenu d\'un dossier',
    run: (args, ctx) => {
      const long = args.includes('-l');
      const paths = args.filter((a) => !a.startsWith('-'));
      const target = resolvePath(ctx.session, paths[0]);
      const entries = list(ctx.vfs, target);
      if (entries.length === 0) return { out: '' };
      if (long) {
        return {
          out: entries
            .map((e) => `${e.type === 'dir' ? 'd' : '-'}${String(e.size).padStart(8)}  ${new Date(e.modifiedAt).toISOString().slice(0, 16).replace('T', ' ')}  ${e.name}${e.type === 'dir' ? '/' : ''}`)
            .join('\n')
        };
      }
      return { out: entries.map((e) => (e.type === 'dir' ? e.name + '/' : e.name)).join('  ') };
    }
  },
  cd: {
    usage: 'cd <chemin>',
    desc: 'Changer de dossier courant',
    run: (args, ctx) => {
      if (args.length === 0) {
        ctx.session.cwd = '/';
        return { out: '' };
      }
      const target = resolvePath(ctx.session, args[0]);
      const node = lookup(ctx.vfs, target);
      if (node.type !== 'dir') throw new VfsError('ENOTDIR', `« ${args[0]} » n'est pas un dossier`);
      ctx.session.cwd = target === '' ? '/' : target;
      return { out: '' };
    }
  },
  pwd: {
    usage: 'pwd',
    desc: 'Afficher le dossier courant',
    run: (_args, ctx) => ({ out: ctx.session.cwd || '/' })
  },
  cat: {
    usage: 'cat <fichier>',
    desc: 'Afficher le contenu d\'un fichier',
    run: (args, ctx) => {
      if (args.length === 0) throw new TerminalError('USAGE', 'Usage : cat <fichier>');
      return { out: readFile(ctx.vfs, resolvePath(ctx.session, args[0])) };
    }
  },
  echo: {
    usage: 'echo <texte...> [> fichier]',
    desc: 'Afficher du texte, ou l\'écrire dans un fichier avec >',
    run: (args, ctx) => {
      const gt = args.indexOf('>');
      if (gt === -1) return { out: args.join(' ') };
      const text = args.slice(0, gt).join(' ');
      const file = args[gt + 1];
      if (!file) throw new TerminalError('USAGE', 'Usage : echo texte > fichier');
      const p = resolvePath(ctx.session, file);
      const existed = exists(ctx.vfs, p);
      writeFile(ctx.vfs, p, text + '\n');
      ctx.emit && ctx.emit(existed ? 'file-modified' : 'file-created', { path: p });
      return { out: '' };
    }
  },
  mkdir: {
    usage: 'mkdir <dossier>',
    desc: 'Créer un dossier',
    run: (args, ctx) => {
      if (args.length === 0) throw new TerminalError('USAGE', 'Usage : mkdir <dossier>');
      const p = resolvePath(ctx.session, args[0]);
      mkdir(ctx.vfs, p, { recursive: args.includes('-p') });
      ctx.emit && ctx.emit('file-created', { path: p });
      return { out: '' };
    }
  },
  touch: {
    usage: 'touch <fichier>',
    desc: 'Créer un fichier vide (ou mettre à jour sa date)',
    run: (args, ctx) => {
      if (args.length === 0) throw new TerminalError('USAGE', 'Usage : touch <fichier>');
      const p = resolvePath(ctx.session, args[0]);
      if (!exists(ctx.vfs, p)) writeFile(ctx.vfs, p, '');
      return { out: '' };
    }
  },
  rm: {
    usage: 'rm [-f] <chemin>',
    desc: 'Mettre à la corbeille (rm -f = supprimer définitivement)',
    run: (args, ctx) => {
      const force = args.includes('-f');
      const paths = args.filter((a) => !a.startsWith('-'));
      if (paths.length === 0) throw new TerminalError('USAGE', 'Usage : rm [-f] <chemin>');
      const target = resolvePath(ctx.session, paths[0]);
      if (force) {
        remove(ctx.vfs, target);
        ctx.emit && ctx.emit('file-deleted', { path: target });
        return { out: `Supprimé définitivement : ${target}` };
      }
      const res = moveToTrash(ctx.vfs, target);
      ctx.emit && ctx.emit('file-deleted', { path: target });
      return { out: `Mis à la corbeille : ${target} (restaurable avec « restore ${res.trashName} »)` };
    }
  },
  trash: {
    usage: 'trash',
    desc: 'Lister la corbeille',
    run: (_args, ctx) => {
      const items = listTrash(ctx.vfs);
      if (items.length === 0) return { out: 'Corbeille vide 🧹' };
      return {
        out: items
          .map((i) => `  ${i.name.padEnd(28)} ← ${i.original || '?'}${i.deletedAt ? `  (${new Date(i.deletedAt).toLocaleString('fr-FR')})` : ''}`)
          .join('\n')
      };
    }
  },
  restore: {
    usage: 'restore <nom-dans-la-corbeille>',
    desc: 'Restaurer un élément de la corbeille à sa place d\'origine',
    run: (args, ctx) => {
      if (args.length === 0) throw new TerminalError('USAGE', 'Usage : restore <nom>');
      const back = restoreFromTrash(ctx.vfs, args[0]);
      ctx.emit && ctx.emit('file-created', { path: back });
      return { out: `Restauré : ${back}` };
    }
  },
  purge: {
    usage: 'purge [nom]',
    desc: 'Supprimer définitivement un élément de la corbeille (ou tout vider)',
    run: (args, ctx) => {
      const n = purgeTrash(ctx.vfs, args[0] || undefined);
      return { out: args[0] ? `Supprimé définitivement : ${args[0]}` : `Corbeille vidée (${n} élément${n > 1 ? 's' : ''})` };
    }
  },
  stat: {
    usage: 'stat <chemin>',
    desc: 'Informations sur un fichier ou dossier',
    run: (args, ctx) => {
      if (args.length === 0) throw new TerminalError('USAGE', 'Usage : stat <chemin>');
      const s = stat(ctx.vfs, resolvePath(ctx.session, args[0]));
      return {
        out: [
          `  nom    : ${s.name || '/'}${s.type === 'dir' ? '/' : ''}`,
          `  type   : ${s.type === 'dir' ? 'dossier' : 'fichier'}`,
          `  taille : ${s.size} o`,
          s.type === 'dir' ? `  contenu: ${s.children} élément(s)` : '',
          `  modifié : ${new Date(s.modifiedAt).toLocaleString('fr-FR')}`
        ].filter(Boolean).join('\n')
      };
    }
  },
  whoami: {
    usage: 'whoami',
    desc: 'Afficher l\'utilisateur courant',
    run: (_args, ctx) => ({ out: ctx.settings.userName })
  },
  date: {
    usage: 'date',
    desc: 'Afficher la date et l\'heure',
    run: (_args, ctx) => ({ out: formatDateLong(new Date(ctx.now())) + ' — ' + new Date(ctx.now()).toLocaleTimeString('fr-FR') })
  },
  clear: {
    usage: 'clear',
    desc: 'Effacer le terminal',
    run: () => ({ clear: true })
  },
  about: {
    usage: 'about',
    desc: 'À propos d\'Aliz-OS',
    run: () => ({ out: `Aliz-OS v${OS_VERSION} — un système d'exploitation dans votre navigateur.\nSauvegardez avec « save » puis retrouvez tout sur une autre machine.` })
  },
  version: {
    usage: 'version',
    desc: 'Version d\'Aliz-OS',
    run: () => ({ out: `Aliz-OS v${OS_VERSION} (format de sauvegarde v1)` })
  },
  open: {
    usage: 'open <application>',
    desc: 'Ouvrir une application (files, notepad, terminal, calculator, settings, about)',
    run: (args, ctx) => {
      if (args.length === 0 || !isValidAppId(args[0])) {
        throw new TerminalError('USAGE', 'Usage : open <files|notepad|terminal|calculator|settings|about>');
      }
      ctx.openApp(args[0]);
      return { out: `Ouverture de ${args[0]}…` };
    }
  },
  theme: {
    usage: 'theme',
    desc: 'Thème — Aliz-OS est verrouillé en mode sombre',
    run: (args, ctx) => {
      if (args.length > 0 && args[0] !== 'sombre') return { out: `Aliz-OS est verrouillé en mode sombre ✦ (demandé : ${args[0]})` };
      return { out: `Thème : sombre (forcé) — ${THEMES.map((t) => t.id).join(', ')}` };
    }
  },
  wallpaper: {
    usage: 'wallpaper [id]',
    desc: 'Changer ou lister les fonds d\'écran',
    run: (args, ctx) => {
      if (args.length === 0) {
        return { out: `Fond actuel : ${getWallpaper(ctx.settings.wallpaper).label}\nDisponibles : ${WALLPAPERS.map((w) => w.id).join(', ')}` };
      }
      if (!isValidWallpaper(args[0])) throw new TerminalError('USAGE', `Fond inconnu : ${args[0]} (${WALLPAPERS.map((w) => w.id).join(', ')})`);
      ctx.setSetting('wallpaper', args[0]);
      return { out: `Fond d'écran : ${getWallpaper(args[0]).label}` };
    }
  },
  save: {
    usage: 'save',
    desc: 'Télécharger le fichier de sauvegarde .alizeos.json',
    run: (_args, ctx) => {
      ctx.exportSave();
      return { out: 'Sauvegarde téléchargée ✔' };
    }
  },
  alizefetch: {
    usage: 'alizefetch',
    desc: 'Résumé système façon neofetch',
    run: (_args, ctx) => {
      const counts = ctx.stats();
      return {
        out: [
          `   ✦  Aliz-OS v${OS_VERSION}`,
          `   OS        : Aliz-OS (navigateur, sauvegarde v1)`,
          `   Utilisateur: ${ctx.settings.userName}`,
          `   Thème     : ${ctx.settings.theme} / ${getWallpaper(ctx.settings.wallpaper).label}`,
          `   Fichiers  : ${counts.files} fichier(s), ${counts.dirs} dossier(s)`,
          `   Stockage  : ${ctx.formatBytes(ctx.vfsSize())}`,
          `   Sauvegarde auto : ${ctx.settings.autosave ? 'activée' : 'désactivée'}`
        ].join('\n')
      };
    }
  },
  // v1.22.0 — recherche plein texte dans le VFS
  grep: {
    usage: 'grep <texte> [chemin] [-i]',
    desc: 'Rechercher du texte dans le contenu des fichiers (récursif)',
    run: (args, ctx) => {
      const ci = args.includes('-i');
      const paths = args.filter((a) => !a.startsWith('-'));
      if (paths.length === 0) throw new TerminalError('USAGE', 'Usage : grep <texte> [chemin] [-i]');
      const q = paths[0];
      const dir = resolvePath(ctx.session, paths[1] || '.');
      const results = grepVfs(ctx.vfs, q, { dir, caseSensitive: !ci });
      if (!results.length) return { out: `aucun résultat pour « ${q} » dans ${dir}` };
      const lines = [];
      for (const r of results.slice(0, 30)) {
        for (const m of r.matches.slice(0, 3)) {
          lines.push(`${r.path}:${m.lineNo}: ${m.line.trim().slice(0, 120)}`);
        }
      }
      const total = results.reduce((s, r) => s + r.matches.length, 0);
      lines.push(`— ${total} occurrence(s) dans ${results.length} fichier(s)`);
      return { out: lines.join('\n') };
    }
  },
  // v1.23.0 — mini base SQL embarquée
  sql: {
    usage: 'sql <requête…>',
    desc: 'Exécuter une requête SQL (Aliz-DB) : SELECT/INSERT/CREATE/UPDATE/DELETE/SHOW TABLES',
    run: (args, ctx) => {
      const q = args.join(' ').trim();
      if (!q) throw new TerminalError('USAGE', 'Usage : sql SELECT * FROM ma_table');
      let db = sanitizeDb(loadJson(ctx.vfs, 'aldb', null));
      const r = exec(db, q);
      if (['create', 'drop', 'insert', 'update', 'delete'].includes(r.statement)) {
        saveJson(ctx.vfs, 'aldb', db);
        if (ctx.changed) ctx.changed();
      }
      return { out: formatTable(r) };
    }
  },
  // v1.22.0 — exporter un dossier en .zip (téléchargé)
  zip: {
    usage: 'zip <dossier>',
    desc: 'Exporter un dossier du VFS en fichier .zip téléchargé',
    run: (args, ctx) => {
      if (args.length === 0) throw new TerminalError('USAGE', 'Usage : zip <dossier>');
      const dir = resolvePath(ctx.session, args[0]);
      const bytes = zipDir(ctx.vfs, dir);
      const name = zipNameFor(dir);
      if (typeof ctx.downloadZip === 'function') ctx.downloadZip(name, bytes);
      else return { out: `⚠️ téléchargement indisponible ici — ${name} (${bytes.length} o) prêt, utilisez l’Explorateur 📦` };
      return { out: `📦 ${name} exporté (${bytes.length} o) — téléchargé sur cette machine.` };
    }
  }
};

export function listCommands() {
  return Object.keys(COMMANDS);
}

export function runCommand(line, ctx) {
  const trimmed = line.trim();
  if (trimmed === '') return { out: '' };
  const args = splitArgs(trimmed);
  const name = args.shift();
  const cmd = COMMANDS[name];
  if (!cmd) throw new TerminalError('COMMANDE_INCONNUE', `Commande inconnue : ${name} (essayez « help »)`);
  return cmd.run(args, ctx);
}

export function promptLabel(ctx) {
  const cwd = ctx.session.cwd === '/' ? '~' : '~' + ctx.session.cwd;
  return `${ctx.settings.userName.toLowerCase().replace(/\s+/g, '')}@alizeos:${cwd}$`;
}
