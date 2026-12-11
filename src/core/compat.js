// 🧩 Aliz-Compat — couche de compatibilité (v1.24.0)
// Détecte les VRAIS formats de fichiers existants (SWF Flash, binaires MS-DOS .exe/.com,
// bundles .jsdos, WAD DOOM, APK Android, JAR Java, ISO, ROM de consoles, PE Windows,
// DMG macOS, MSI/OLE, ELF Linux, Mach-O, DEX…) et choisit un « runner » :
// émulateur WASM chargé à la demande (Ruffle pour Flash, js-dos pour MS-DOS),
// analyse APK, ou rapport détaillé quand un navigateur ne PEUT PAS exécuter le format.
// Module PUR (aucun DOM) → testé sous Node.

function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

// ---------- conversions binaire <-> chaîne latin1 (le VFS ne stocke que des chaînes) ----------
export function bytesToLatin1(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  const CH = 8192;
  for (let i = 0; i < b.length; i += CH) s += String.fromCharCode.apply(null, b.subarray(i, i + CH));
  return s;
}
export function latin1ToBytes(str) {
  const s = String(str || '');
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
  return b;
}

// ---------- runners (émulateurs WASM chargés à la demande depuis un CDN) ----------
export const RUNNERS = {
  ruffle: { id: 'ruffle', label: 'Ruffle — émulateur Adobe Flash (WASM)', cdn: 'https://cdn.jsdelivr.net/npm/@ruffle-rs/ruffle@0.8.0/ruffle.js', kind: 'emulate' },
  jsdos: { id: 'jsdos', label: 'js-dos — DOSBox en WASM', cdn: 'https://cdn.jsdelivr.net/npm/js-dos@7/dist/js-dos.js', vendor: './vendor/jsdos/js-dos.js', kind: 'emulate' },
  apk: { id: 'apk', label: 'Analyseur APK (permissions + app web hybride)', kind: 'analyze' },
  report: { id: 'report', label: 'Rapport d’analyse (non exécutable dans un navigateur)', kind: 'report' },
};

export const ROM_CONSOLES = {
  '.nes': 'NES (Nintendo, 1985)', '.fds': 'Famicom Disk System',
  '.gba': 'Game Boy Advance', '.gbc': 'Game Boy Color', '.gb': 'Game Boy',
  '.sfc': 'Super Nintendo (SNES)', '.smc': 'Super Nintendo (SNES)',
  '.z64': 'Nintendo 64', '.nds': 'Nintendo DS',
  '.bin': 'Mega Drive / générique', '.md': 'Mega Drive', '.cue': 'CD (image .cue)',
};

export const CANDIDATE_EXTS = [
  '.swf', '.exe', '.com', '.bat', '.jsdos', '.apk', '.jar', '.zip', '.wad', '.iso',
  '.dmg', '.msi', '.elf', ...Object.keys(ROM_CONSOLES),
];

const FMT_LABELS = {
  swf: 'SWF — Adobe Flash', jsdos: 'Bundle js-dos (.jsdos)', apk: 'APK — application Android',
  jar: 'JAR — application Java', zip: 'ZIP', wad: 'WAD — données DOOM',
  dos: 'Binaire MS-DOS (.exe/.com/.bat)', pe: 'PE — exécutable Windows',
  dmg: 'DMG — image disque macOS', msi: 'MSI/OLE — installateur Windows',
  elf: 'ELF — binaire Linux', macho: 'Mach-O — binaire macOS/iOS', dex: 'DEX — bytecode Android',
  iso: 'ISO — image disque (CD/DVD)', rom: 'ROM de console', unknown: 'Format inconnu',
};

function peIsWindows(b) {
  if (b.length < 0x40) return false;
  const lfanew = u32(b, 0x3c);
  return lfanew > 0 && lfanew + 4 <= b.length && u32(b, lfanew) === 0x00004550; // "PE\0\0"
}

// ---------- détection par octets magiques + extension ----------
export function detectCompat(name, bytes) {
  const b = bytes instanceof Uint8Array ? bytes : latin1ToBytes(String(bytes || ''));
  const n = String(name || '').toLowerCase();
  const dot = n.lastIndexOf('.');
  const ext = dot >= 0 ? n.slice(dot) : '';
  const size = `${b.length} o`;
  if (b.length >= 4 && (b[0] === 0x46 || b[0] === 0x43 || b[0] === 0x5a) && b[1] === 0x57 && b[2] === 0x53) {
    // FWS (non compressé) / CWS (zlib) / ZWS (LZMA)
    const kind = b[0] === 0x43 ? 'compressé zlib (CWS)' : b[0] === 0x5a ? 'compressé LZMA (ZWS)' : 'non compressé (FWS)';
    return { format: 'swf', label: FMT_LABELS.swf, detail: `version SWF ${b[3]}, ${kind}, ${size}` };
  }
  if (b.length >= 4 && u32(b, 0) === 0x04034b50) {
    if (ext === '.apk') return { format: 'apk', label: FMT_LABELS.apk, detail: size };
    if (ext === '.jar') return { format: 'jar', label: FMT_LABELS.jar, detail: size };
    if (ext === '.jsdos') return { format: 'jsdos', label: FMT_LABELS.jsdos, detail: size };
    return { format: 'zip', label: FMT_LABELS.zip, detail: size + ' (sous-type à classifier via classifyZipEntries)' };
  }
  if (ext === '.apk') return { format: 'apk', label: FMT_LABELS.apk, detail: size + ' (PK attendu)' };
  if (ext === '.jar') return { format: 'jar', label: FMT_LABELS.jar, detail: size + ' (PK attendu)' };
  if (ext === '.jsdos') return { format: 'jsdos', label: FMT_LABELS.jsdos, detail: size + ' (PK attendu)' };
  if (b.length >= 4 && b[0] === 0x4d && b[1] === 0x5a) {
    if (peIsWindows(b)) return { format: 'pe', label: FMT_LABELS.pe, detail: `MZ+PE (Windows), ${size}` };
    return { format: 'dos', label: FMT_LABELS.dos, detail: `MZ simple (MS-DOS), ${size}` };
  }
  if (ext === '.exe' && b.length > 2) return { format: peIsWindows(b) ? 'pe' : 'dos', label: peIsWindows(b) ? FMT_LABELS.pe : FMT_LABELS.dos, detail: size };
  if (ext === '.com' || ext === '.bat') return { format: 'dos', label: FMT_LABELS.dos, detail: size };
  if (b.length >= 4 && (b[0] === 0x49 || b[0] === 0x50) && b[1] === 0x57 && b[2] === 0x41 && b[3] === 0x44) {
    return { format: 'wad', label: FMT_LABELS.wad, detail: `${b[0] === 0x49 ? 'IWAD' : 'PWAD'} (moteur DOOM), ${size}` };
  }
  if (b.length > 0x8006 && b[0x8001] === 0x43 && b[0x8002] === 0x44 && b[0x8003] === 0x30 && b[0x8004] === 0x30 && b[0x8005] === 0x31) {
    return { format: 'iso', label: FMT_LABELS.iso, detail: 'ISO9660, ' + size };
  }
  if (ext === '.iso') return { format: 'iso', label: FMT_LABELS.iso, detail: size };
  if (b.length >= 4 && u32(b, 0) === 0xd0cf11e0) return { format: 'msi', label: FMT_LABELS.msi, detail: 'OLE compound (MSI/Office), ' + size };
  if (ext === '.msi') return { format: 'msi', label: FMT_LABELS.msi, detail: size };
  if (b.length >= 4 && b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) return { format: 'elf', label: FMT_LABELS.elf, detail: size };
  if (b.length >= 4 && (u32(b, 0) === 0xfeedface || u32(b, 0) === 0xfeedfacf || u32(b, 0) === 0xcefaedfe || u32(b, 0) === 0xcffaedfe || u32(b, 0) === 0xcafebabe)) return { format: 'macho', label: FMT_LABELS.macho, detail: size };
  if (b.length >= 4 && b[0] === 0x64 && b[1] === 0x65 && b[2] === 0x78) return { format: 'dex', label: FMT_LABELS.dex, detail: size };
  if (ext === '.dmg' || (b.length > 512 && b[b.length - 512] === 0x6b && b[b.length - 511] === 0x6f && b[b.length - 510] === 0x6c && b[b.length - 509] === 0x79)) {
    return { format: 'dmg', label: FMT_LABELS.dmg, detail: 'trailer koly, ' + size };
  }
  if (ROM_CONSOLES[ext]) return { format: 'rom', label: `ROM — ${ROM_CONSOLES[ext]}`, detail: size };
  return { format: 'unknown', label: FMT_LABELS.unknown, detail: size };
}

// ---------- sous-classification d'un ZIP/APK/JAR par ses entrées ----------
export function classifyZipEntries(names) {
  const list = (names || []).map((s) => String(s).toLowerCase());
  if (list.some((n) => n === 'androidmanifest.xml')) return 'apk';
  if (list.some((n) => n === 'meta-inf/manifest.mf')) return 'jar';
  if (list.some((n) => n.endsWith('.jsdos'))) return 'jsdos';
  return 'zip';
}

// ---------- plan d'exécution ----------
export function planFor(name, bytes, opts = {}) {
  let det = detectCompat(name, bytes);
  let format = det.format;
  if (format === 'zip' && Array.isArray(opts.zipEntries)) {
    const c = classifyZipEntries(opts.zipEntries);
    if (c !== 'zip') { format = c; det = { format, label: FMT_LABELS[c] || c, detail: det.detail }; }
  }
  const base = { format, label: det.label, detail: det.detail, name: String(name || '') };
  switch (format) {
    case 'swf':
      return { ...base, runner: 'ruffle', canRun: true, title: 'Jeu/animation Flash (.swf)',
        explanation: 'Format Adobe Flash : exécuté par l’émulateur Ruffle (WASM), chargé à la demande depuis le CDN, dans une machine virtuelle sandboxée de l’OS.' };
    case 'jsdos':
      return { ...base, runner: 'jsdos', canRun: true, title: 'Bundle js-dos (.jsdos)',
        explanation: 'Bundle prêt à l’emploi : lancé directement par js-dos (DOSBox compilé en WASM, chargé à la demande).' };
    case 'dos':
      return { ...base, runner: 'jsdos', canRun: true, title: 'Binaire MS-DOS',
        explanation: 'Vrai programme DOS : Aliz-Compat construit un bundle js-dos à la volée (fichiers + configuration autoexec) et le lance dans DOSBox-WASM.' };
    case 'apk':
      return { ...base, runner: 'apk', canRun: true, title: 'Application Android réelle (.apk)',
        explanation: 'Un .apk natif ne tourne pas dans un navigateur : Aliz-Compat produit le rapport d’analyse (manifeste, permissions, score de sécurité) et peut extraire une app web hybride (assets/www) en fichiers Aliz-OS.' };
    case 'jar':
      return { ...base, runner: 'report', canRun: false, title: 'Application Java (.jar)',
        explanation: 'Un .jar a besoin d’une JVM : impossible dans un navigateur. Rapport d’analyse (entrées, classes, manifeste) fourni à la place.' };
    case 'rom':
      return { ...base, runner: 'report', canRun: false, title: base.label,
        explanation: 'ROM de console : le jeu existe mais exige son émulateur de console et VOTRE copie légale de la ROM. Aliz-Compat identifie la console et produit le rapport ; l’exécution console n’est pas émulée ici.' };
    case 'wad':
      return { ...base, runner: 'report', canRun: false, title: 'WAD DOOM',
        explanation: 'Fichier de données du moteur DOOM : à lancer AVEC l’exécutable DOS (voir « DOOM — fichiers DOS » dans le catalogue) qui construira le bundle js-dos complet.' };
    case 'pe':
      return { ...base, runner: 'report', canRun: false, title: 'Exécutable Windows (.exe PE)',
        explanation: 'Aucun navigateur ne peut exécuter un PE Windows : rapport d’audit complet (machine, sous-système, sections, imports, score de sécurité) — comme Wine refuserait, mais documenté.' };
    default:
      return { ...base, runner: 'report', canRun: false, title: det.label,
        explanation: 'Ce format n’est pas exécutable dans un navigateur : rapport d’analyse produit à la place (type détecté, taille, extension).' };
  }
}

// ---------- construction d'un bundle js-dos à la volée ----------
export function jsdosConf(main) {
  const m = String(main || 'GAME.EXE').toUpperCase().replace(/[^A-Z0-9._-]/g, '');
  return [
    '# bundle js-dos généré par Aliz-Compat',
    '[dosbox]',
    'machine=svga_s3',
    'memsize=16',
    '[cpu]',
    'core=auto',
    'cycles=max',
    '[autoexec]',
    'mount c .',
    'c:',
    m,
    'exit',
    '',
  ].join('\n');
}
export function jsdosMeta(main) {
  return JSON.stringify({ type: 'dosbox', main: String(main || 'GAME.EXE').toUpperCase() }, null, 1);
}
// files: [{name, data(string|Uint8Array)}] → entrées pour buildZipStored (apk.js)
// format bundle v7 : .jsdos/jsdos.json + .jsdos/dosbox.conf (plus les variantes legacy v6)
export function buildDosBundle(files, main) {
  const entries = (files || []).map((f) => ({ name: String(f.name), data: f.data }));
  entries.push({ name: '.jsdos/jsdos.json', data: jsdosMeta(main) });
  entries.push({ name: '.jsdos/dosbox.conf', data: jsdosConf(main) });
  entries.push({ name: 'game.jsdos', data: jsdosMeta(main) }); // legacy v6
  entries.push({ name: 'jsdos.conf', data: jsdosConf(main) });   // legacy v6
  return entries;
}

// ---------- petit SWF de démonstration généré (pour tester Ruffle hors ligne côté format) ----------
export function makeDemoSwf(rgb = [0x24, 0x2a, 0x5e]) {
  const rect = [0x00];                       // RECT Nbits=0
  const rate = [0x00, 0x18];                 // 24 fps (8.8)
  const frames = [0x01, 0x00];               // 1 frame
  const setBg = [0x43, 0x02, rgb[0], rgb[1], rgb[2]]; // tag 9 (SetBackgroundColor) len 3
  const showFrame = [0x40, 0x00];            // tag 1 len 0
  const end = [0x00, 0x00];                  // tag 0
  const body = [...rect, ...rate, ...frames, ...setBg, ...showFrame, ...end];
  const len = 8 + body.length;
  return new Uint8Array([0x46, 0x57, 0x53, 6, len & 0xff, (len >> 8) & 0xff, (len >> 16) & 0xff, (len >> 24) & 0xff, ...body]);
}

// ---------- catalogue de VRAIS jeux & applications existants ----------
// get:'url' → téléchargeable directement (shareware/freeware librement distribuable, CORS ok)
// get:'file' → l'utilisateur fournit SON fichier (licence : fournir sa propre copie légale)
export const CATALOG = [
  {
    id: 'doom-shareware', title: 'DOOM — épisode 1 (shareware v1.9)', year: 1993, author: 'id Software',
    type: 'jeu', format: 'jsdos', runner: 'jsdos', get: 'url',
    urls: ['https://raw.githubusercontent.com/hudoborodov/doom_val/HEAD/doom-shareware.jsdos'],
    sizeHint: '2,4 Mo', note: 'Shareware DOOM 1.9 (librement redistribuable par id Software) : bundle js-dos prêt à l’emploi, lancé tel quel dans DOSBox-WASM.',
  },
  {
    id: 'doom-dos-files', title: 'DOOM — fichiers DOS (DOOM.EXE + DOOM1.WAD)', year: 1993, author: 'id Software',
    type: 'jeu', format: 'dos', runner: 'jsdos', get: 'url', bundleMain: 'DOOM.EXE',
    urls: [
      'https://raw.githubusercontent.com/actes2/dos-js_doom_shareware/HEAD/doom/DOOM1.WAD',
      'https://raw.githubusercontent.com/actes2/dos-js_doom_shareware/HEAD/doom/doom.exe',
    ],
    sizeHint: '4,9 Mo', note: 'Les 2 fichiers originaux : Aliz-Compat construit le bundle js-dos à la volée (zip + game.jsdos + jsdos.conf).',
  },
  {
    id: 'swf-demo', title: 'flash.swf — plus petit SWF valide (démo)', year: 2014, author: 'mathiasbynens/small',
    type: 'jeu', format: 'swf', runner: 'ruffle', get: 'url',
    urls: ['https://raw.githubusercontent.com/mathiasbynens/small/master/flash.swf'],
    sizeHint: '22 o', note: 'Vérifie que l’émulateur Flash (Ruffle) fonctionne dans Aliz-OS.',
  },
  {
    id: 'flash-user', title: 'Vos jeux Adobe Flash (.swf)', year: 1996, author: 'vos jeux (ex. Newgrounds, Kongregate… collections publiques flashresurrection / caioreix/flash-games)',
    type: 'jeu', format: 'swf', runner: 'ruffle', get: 'file', accept: '.swf',
    note: 'Importez un vrai .swf : il tourne dans Ruffle (WASM) comme au bon vieux temps de Flash.',
  },
  {
    id: 'wolf3d', title: 'Wolfenstein 3D — shareware (1992)', year: 1992, author: 'id Software',
    type: 'jeu', format: 'dos', runner: 'jsdos', get: 'file', accept: '.exe,.wl1,.wl6,.sod', bundleMain: 'WOLF3D.EXE',
    note: 'Fournissez WOLF3D.EXE + les fichiers .WL1 (épisode shareware) : bundle js-dos construit à la volée.',
  },
  {
    id: 'keen', title: 'Commander Keen — shareware (1990)', year: 1990, author: 'id Software',
    type: 'jeu', format: 'dos', runner: 'jsdos', get: 'file', accept: '.exe,.ck*', bundleMain: 'KEEN1.EXE',
    note: 'KEEN1.EXE + données .CK1 : même principe, DOSBox-WASM.',
  },
  {
    id: 'duke3d', title: 'Duke Nukem 3D — shareware (1996)', year: 1996, author: '3D Realms',
    type: 'jeu', format: 'dos', runner: 'jsdos', get: 'file', accept: '.exe,.grp', bundleMain: 'DUKE3D.EXE',
    note: 'DUKE3D.EXE + DUKE3D.GRP (shareware) : DOSBox-WASM.',
  },
  {
    id: 'mario-nes', title: 'Super Mario Bros. (NES, 1985)', year: 1985, author: 'Nintendo',
    type: 'jeu', format: 'rom', runner: 'report', get: 'file', accept: '.nes',
    note: 'ROM NES identifiée + rapport. L’exécution console n’est pas émulée ici — et il vous faut VOTRE copie légale de la ROM.',
  },
  {
    id: 'zelda-nes', title: 'The Legend of Zelda (NES, 1986)', year: 1986, author: 'Nintendo',
    type: 'jeu', format: 'rom', runner: 'report', get: 'file', accept: '.nes',
    note: 'ROM NES : détection console + rapport (émulation console non embarquée).',
  },
  {
    id: 'pokemon-rouge', title: 'Pokémon Rouge (Game Boy, 1996)', year: 1998, author: 'Game Freak / Nintendo',
    type: 'jeu', format: 'rom', runner: 'report', get: 'file', accept: '.gbc,.gb',
    note: 'ROM Game Boy : console identifiée + rapport. Copie légale requise.',
  },
  {
    id: 'sonic-md', title: 'Sonic the Hedgehog (Mega Drive, 1991)', year: 1991, author: 'Sonic Team / Sega',
    type: 'jeu', format: 'rom', runner: 'report', get: 'file', accept: '.bin,.md,.cue',
    note: 'ROM Mega Drive : détection + rapport.',
  },
  {
    id: 'app-7zip', title: '7-Zip (Windows .exe)', year: 1999, author: 'Igor Pavlov',
    type: 'app', format: 'pe', runner: 'report', get: 'file', accept: '.exe,.dll,.msi',
    note: 'Vrai installateur Windows : rapport PE complet (machine, sections, imports, score de sécurité). Non exécutable dans un navigateur.',
  },
  {
    id: 'app-notepadpp', title: 'Notepad++ (Windows .exe)', year: 2003, author: 'Don Ho',
    type: 'app', format: 'pe', runner: 'report', get: 'file', accept: '.exe',
    note: 'Rapport d’audit PE de l’installeur.',
  },
  {
    id: 'app-mspaint', title: 'Paint (mspaint.exe, Windows)', year: 1985, author: 'Microsoft',
    type: 'app', format: 'pe', runner: 'report', get: 'file', accept: '.exe',
    note: 'binaire système Windows : analysé, jamais exécuté (un navigateur ne lance pas de PE).',
  },
  {
    id: 'app-minecraft-classic', title: 'Minecraft Classic 0.30 (.jar Java)', year: 2009, author: 'Mojang',
    type: 'app', format: 'jar', runner: 'report', get: 'file', accept: '.jar',
    note: 'JAR Java = JVM requise : impossible dans un navigateur. Rapport (manifeste, classes) fourni.',
  },
  {
    id: 'app-android', title: 'Une vraie application Android (.apk)', year: 2008, author: 'vos apps (F-Droid, APK purs…)',
    type: 'app', format: 'apk', runner: 'apk', get: 'file', accept: '.apk',
    note: 'Rapport d’analyse (manifeste AXML, permissions, score) + extraction des apps web hybrides (assets/www) en fichiers Aliz-OS.',
  },
  {
    id: 'iso-windows', title: 'ISO d’installation Windows / Linux', year: 2021, author: 'Microsoft / communauté',
    type: 'app', format: 'iso', runner: 'report', get: 'file', accept: '.iso',
    note: 'Image disque ISO9660 : listée et rapportée, jamais « installée » (impossible et dangereux dans un navigateur).',
  },
  {
    id: 'dmg-mac', title: 'Application macOS (.dmg)', year: 2001, author: 'Apple / éditeur',
    type: 'app', format: 'dmg', runner: 'report', get: 'file', accept: '.dmg',
    note: 'Image macOS (trailer koly) : analysée (plist embarquées) puis rapport — jamais exécutée.',
  },
];

export function catalogEntry(id) {
  return CATALOG.find((c) => c.id === id) || null;
}

// ---------- bibliothèque intégrée : jeux fournis AVEC l'OS (fichiers du site, hors-ligne) ----------
// Règle de licence : uniquement gratuit + librement redistribuable (open-source, freeware,
// shareware explicitement redistribuable). Voir jeux/README.md.
export const BUNDLED = [
  {
    id: 'bundled-doom', title: 'DOOM — épisode 1 (shareware v1.9)', year: 1993, author: 'id Software',
    type: 'jeu', format: 'jsdos', runner: 'jsdos', files: ['jeux/doom-shareware.jsdos'],
    license: 'Shareware id Software (redistribution libre non commerciale)',
    note: '📦 Fourni avec l’OS (2,4 Mo, servi par le site, jouable hors-ligne) — bundle js-dos → DOSBox WASM.',
  },
  {
    id: 'bundled-swf-demo', title: 'flash-demo.swf — plus petit SWF valide', year: 2014, author: 'mathiasbynens/small',
    type: 'jeu', format: 'swf', runner: 'ruffle', files: ['jeux/flash-demo.swf'],
    license: 'CC0 (domaine public)',
    note: '📦 Fourni avec l’OS — vérifie Ruffle (WASM) dans la machine virtuelle.',
  },
];

export function sanitizeCatalog(list) {
  const seen = new Set();
  return (list || []).filter((c) => {
    if (!c || typeof c.id !== 'string' || seen.has(c.id)) return false;
    seen.add(c.id);
    return typeof c.title === 'string' && c.title && (c.type === 'jeu' || c.type === 'app') &&
      typeof c.runner === 'string' && RUNNERS[c.runner] && (c.get === 'url' ? Array.isArray(c.urls) && c.urls.length > 0 : c.get === 'file');
  });
}
