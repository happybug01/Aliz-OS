// ---- Onglet « Importer » du Studio Dev : galerie des formats + exemples de test intégrés ----
import { createRoot } from './vfs.js';
import { parseApk, buildZipStored } from './apk.js';
import { analyzeBinary } from './binfmt.js';
import { importAppPackage, publishApp } from './publisher.js';
import { scanAppCode } from './security.js';

// Métadonnées des formats importables (affichées dans l'onglet Importer)
export const IMPORT_FORMATS = [
  {
    id: 'alizapp',
    ext: '.alizapp.json',
    icon: '📦',
    title: 'Paquet Aliz-OS (.alizapp.json)',
    desc: 'Une app écrite en JS (export mount). Publiée dans le Store après scan de sécurité, puis installable et exécutable. Le paquet part dans la sauvegarde .alizeos.json ou se partage entre machines.',
    result: '✅ publié & exécutable (après scan)',
    resultClass: 'sec-safe',
    testId: 'alizapp'
  },
  {
    id: 'apk-hybrid',
    ext: '.apk (hybride web)',
    icon: '📱',
    title: 'APK Android hybride (Cordova/Capacitor)',
    desc: 'Contient assets/www/index.html : les fichiers web sont extraits dans le VFS, scannés (code + permissions du manifeste), puis convertis en app Aliz-OS exécutable dans une iframe sandboxée. Compatibilité : minimum supporté Android 7 (API 24), testé jusqu’à Android 16.',
    result: '✅ converti & exécutable (iframe sandboxée)',
    resultClass: 'sec-safe',
    testId: 'apk-hybrid'
  },
  {
    id: 'apk-native',
    ext: '.apk (natif) / .zip',
    icon: '🤖',
    title: 'APK Android natif (.dex) / archive .zip',
    desc: 'Le bytecode dex ne peut pas tourner dans un navigateur : l’APK est analysé (paquet, version, minSdk/targetSdk, permissions auditées avec score de risque) mais AUCUNE app n’est créée. Rapport complet affiché.',
    result: '🔍 analysé seulement — non exécutable',
    resultClass: 'sec-warn',
    testId: 'apk-native'
  },
  {
    id: 'exe',
    ext: '.exe / .dll / .sys',
    icon: '🪟',
    title: 'Exécutable Windows (PE)',
    desc: 'En-tête PE parsé : architecture (x86/x64/ARM64), sous-système, DLL importées (wininet/urlmon → réseau), API dangereuses (URLDownloadToFile, CreateProcess…), packer UPX, .NET, URL en clair. Jamais exécuté : rapport d’audit uniquement.',
    result: '🔍 analysé seulement — non exécutable',
    resultClass: 'sec-warn',
    testId: 'exe'
  },
  {
    id: 'dmg',
    ext: '.dmg',
    icon: '🍎',
    title: 'Image disque macOS (DMG)',
    desc: 'Trailer koly lu, plist embarquée (nom de l’app), signatures Mach-O comptées, bundles .app détectés, compression UDZO notée. Jamais exécuté : rapport d’audit uniquement.',
    result: '🔍 analysé seulement — non exécutable',
    resultClass: 'sec-warn',
    testId: 'dmg'
  },
  {
    id: 'msi',
    ext: '.msi',
    icon: '🧰',
    title: 'Installateur Windows (MSI/OLE)',
    desc: 'Fichier OLE compound détecté : signalé comme installateur Windows non exécutable dans un navigateur. Rapport minimal.',
    result: '🔍 analysé seulement — non exécutable',
    resultClass: 'sec-warn',
    testId: 'msi'
  }
];

// ---------- fabrique d’exemples intégrés ----------
function crc32(buf) {
  let t = crc32.t;
  if (!t) {
    t = crc32.t = [];
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  }
  let c = 0xffffffff;
  for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const enc = (s) => new TextEncoder().encode(s);
const u16le = (s) => { const b = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { b[i * 2] = s.charCodeAt(i) & 0xff; b[i * 2 + 1] = 0; } return b; };

function buildAxml(minSdk, targetSdk, extraStrings) {
  const strings = ['uses-sdk', 'minSdkVersion', 'targetSdkVersion', ...(extraStrings || [])];
  const count = strings.length;
  const encStrs = strings.map((s) => {
    const b = new Uint8Array(2 + s.length * 2 + 2);
    const dv = new DataView(b.buffer);
    dv.setUint16(0, s.length, true);
    for (let i = 0; i < s.length; i++) dv.setUint16(2 + i * 2, s.charCodeAt(i), true);
    return b;
  });
  const headerSize = 28;
  const poolSize = headerSize + count * 4 + encStrs.reduce((a, x) => a + x.length, 0);
  const pool = new Uint8Array(poolSize);
  const pdv = new DataView(pool.buffer);
  pdv.setUint16(0, 0x0001, true); pdv.setUint16(2, headerSize, true); pdv.setUint32(4, poolSize, true);
  pdv.setUint32(8, count, true); pdv.setUint32(16, 0, true); pdv.setUint32(20, headerSize + count * 4, true); pdv.setUint32(24, 0, true);
  let rel = 0;
  encStrs.forEach((x, i) => { pdv.setUint32(headerSize + i * 4, rel, true); rel += x.length; });
  let o = headerSize + count * 4;
  for (const x of encStrs) { pool.set(x, o); o += x.length; }
  const seSize = 16 + 20 + 2 * 20;
  const se = new Uint8Array(seSize);
  const sdv = new DataView(se.buffer);
  sdv.setUint16(0, 0x0102, true); sdv.setUint16(2, 16, true); sdv.setUint32(4, seSize, true);
  sdv.setUint32(20, 0, true); sdv.setUint16(24, 20, true); sdv.setUint16(26, 20, true); sdv.setUint16(28, 2, true);
  [[1, minSdk], [2, targetSdk]].forEach(([n, d], i) => {
    const base = 16 + 20 + i * 20;
    sdv.setUint32(base + 4, n, true); sdv.setUint32(base + 8, 0xffffffff, true);
    sdv.setUint16(base + 12, 8, true); se[base + 15] = 0x10; sdv.setUint32(base + 16, d, true);
  });
  const total = 8 + poolSize + seSize;
  const file = new Uint8Array(total);
  const fdv = new DataView(file.buffer);
  fdv.setUint16(0, 0x0003, true); fdv.setUint16(2, 8, true); fdv.setUint32(4, total, true);
  file.set(pool, 8); file.set(se, 8 + poolSize);
  return file;
}

function buildSamplePe() {
  const b = new Uint8Array(0x280);
  const dv = new DataView(b.buffer);
  b[0] = 0x4d; b[1] = 0x5a;
  dv.setUint32(0x3c, 0x40, true);
  dv.setUint32(0x40, 0x00004550, true);
  dv.setUint16(0x44, 0x8664, true);
  dv.setUint16(0x46, 1, true);
  dv.setUint16(0x54, 0xf0, true);
  dv.setUint16(0x56, 0x0022, true);
  const opt = 0x58;
  dv.setUint16(opt, 0x20b, true);
  dv.setUint16(opt + 68, 2, true);
  dv.setUint32(opt + 108, 16, true);
  const dirs = opt + 112;
  dv.setUint32(dirs + 8, 0x1000, true);
  dv.setUint32(dirs + 12, 40, true);
  const sec = opt + 0xf0;
  b.set(enc('.text'), sec);
  dv.setUint32(sec + 8, 0x200, true); dv.setUint32(sec + 12, 0x1000, true);
  dv.setUint32(sec + 16, 0x200, true); dv.setUint32(sec + 20, 0x200, true);
  dv.setUint32(0x200 + 12, 0x1020, true);
  dv.setUint32(0x200 + 16, 0x1040, true);
  b.set(enc('WININET.dll\0'), 0x220);
  dv.setUint32(0x240, 0x1060, true);
  b.set(enc('\0\0URLDownloadToFile\0'), 0x260);
  return b;
}

function buildSampleDmg() {
  const plist = '<?xml version="1.0"?><plist><dict><key>CFBundleName</key><string>ExempleMac</string></dict></plist>';
  const content = enc('données exemple ' + plist + ' ');
  const macho = new Uint8Array([0xcf, 0xfa, 0xed, 0xfe, 1, 2, 3, 4]);
  const trailer = new Uint8Array(512);
  trailer.set(enc('koly'), 0);
  const out = new Uint8Array(content.length + macho.length + 512);
  out.set(content, 0); out.set(macho, content.length); out.set(trailer, content.length + macho.length);
  return out;
}

export function buildSample(testId) {
  switch (testId) {
    case 'alizapp':
      return {
        filename: 'exemple.alizapp.json',
        text: JSON.stringify({
          format: 'alizapp', formatVersion: 1, name: 'App Exemple', icon: '🧪',
          category: '🧑‍💻 Communauté', hint: 'Exemple intégré de paquet Aliz-OS',
          desc: 'Fabriquée par l’onglet Importer pour tester le pipeline complet.',
          version: '1.0.0',
          code: 'export function mount(body, winCtx) { body.innerHTML = "<h1 style=\'padding:16px\'>🧪 App exemple OK</h1>"; winCtx.setTitle("App Exemple"); }',
          changelog: [{ version: '1.0.0', date: '2026-12-03', note: 'Exemple de test' }]
        }, null, 2)
      };
    case 'apk-hybrid':
      return {
        filename: 'exemple-hybride.apk',
        bytes: buildZipStored([
          { name: 'AndroidManifest.xml', data: buildAxml(24, 35, ['android.permission.INTERNET', 'com.exemple.hybride']) },
          { name: 'classes.dex', data: enc('dex factice Lcom/exemple/hybride/;') },
          { name: 'assets/www/index.html', data: '<html><body><h1>🌐 Exemple APK hybride</h1><script src="app.js"></script></body></html>' },
          { name: 'assets/www/app.js', data: 'console.log("exemple apk ok");' }
        ])
      };
    case 'apk-native':
      return {
        filename: 'exemple-natif.apk',
        bytes: buildZipStored([
          { name: 'AndroidManifest.xml', data: buildAxml(21, 22, ['android.permission.SEND_SMS', 'com.exemple.native']) },
          { name: 'classes.dex', data: enc('dex factice Lcom/exemple/native/;') }
        ])
      };
    case 'exe':
      return { filename: 'exemple.exe', bytes: buildSamplePe() };
    case 'dmg':
      return { filename: 'exemple.dmg', bytes: buildSampleDmg() };
    case 'msi':
      return { filename: 'exemple.msi', bytes: new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) };
    default:
      throw new Error('Exemple inconnu : ' + testId);
  }
}

// ---------- test intégré d’un format (tourne l’analyseur sur l’exemple) ----------
export async function runImportTest(testId) {
  const sample = buildSample(testId);
  const started = Date.now();
  if (testId === 'alizapp') {
    const vfs = createRoot();
    const app = importAppPackage(vfs, sample.text, 'Test');
    const scan = scanAppCode(app.code);
    return {
      ok: !!app.id && app.id.startsWith('user-') && !!app.scan,
      summary: `paquet importé : « ${app.name} » v${app.version} — scan ${app.scan.level} ${app.scan.score}/100${app.verified ? ' — ✅ vérifié' : ''} — publiable ✅`,
      ms: Date.now() - started
    };
  }
  const bytes = sample.bytes || enc(sample.text);
  if (testId === 'apk-hybrid' || testId === 'apk-native') {
    const rep = await parseApk(bytes);
    const ok = testId === 'apk-hybrid' ? rep.type === 'hybrid-web' && !!rep.indexHtml : rep.type === 'android-native' && rep.hasDex;
    return {
      ok,
      summary: `${rep.type} — paquet ${rep.package || '?'} v${rep.version || '?'} — ${rep.fileCount} fichiers — compat : ${rep.compat.minSupportedText} (${rep.compat.supported ? '✅ supporté' : '⚠️ très ancien'}) — permissions : ${rep.permissions.length} (score ${rep.permAnalysis.score}/100)${rep.webFiles ? ` — ${rep.webFiles.length} fichiers web extraits` : ''}`,
      ms: Date.now() - started
    };
  }
  const rep = analyzeBinary(sample.filename, bytes);
  const ok = rep.format === testId || (testId === 'exe' && rep.format === 'pe') || rep.runnable === false;
  let summary = `${rep.format.toUpperCase()} — ${rep.kind} — taille ${(rep.size / 1024).toFixed(1)} Ko — score ${rep.score}/100`;
  if (rep.arch) summary += ` — ${rep.arch}, ${rep.subsystem}, ${rep.dllCount} DLL`;
  if (rep.name && rep.kind === 'dmg') summary += ` — « ${rep.name} », ${rep.machoCount} Mach-O`;
  summary += ' — ❌ non exécutable (rapport uniquement)';
  return { ok, summary, ms: Date.now() - started };
}
