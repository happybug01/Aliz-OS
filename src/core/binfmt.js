// ---- Analyse de binaires « exécutables » Windows/macOS (.exe/.dll/.dmg/.msi) ----
// Aucun navigateur ne peut exécuter un PE Windows ou un DMG macOS : on les analyse
// (en-têtes, imports, plist, signatures) et on produit un rapport d'audit clair.

import { computeScore, levelFromScore } from './security.js';

function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
function u64(b, o) { return u32(b, o) + u32(b, o + 4) * 0x100000000; }
function cstr(b, o, max = 256) {
  let s = '';
  for (let i = 0; i < max && b[o + i] >= 0x20 && b[o + i] < 0x7f; i++) s += String.fromCharCode(b[o + i]);
  return s;
}

export function detectFormat(filename, bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const name = String(filename || '').toLowerCase();
  if (name.endsWith('.exe') || name.endsWith('.dll') || name.endsWith('.sys')) return 'pe';
  if (name.endsWith('.dmg')) return 'dmg';
  if (name.endsWith('.msi')) return 'msi';
  if (name.endsWith('.apk') || name.endsWith('.zip')) return 'zip';
  if (b.length > 4 && b[0] === 0x4d && b[1] === 0x5a) return 'pe'; // MZ
  if (b.length > 4 && (u32(b, 0) === 0xfeedface || u32(b, 0) === 0xfeedfacf || u32(b, 0) === 0xcafebabe || u32(b, 0) === 0xcefaedfe || u32(b, 0) === 0xcffaedfe)) return 'macho';
  if (b.length > 4 && b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) return 'elf';
  if (b.length > 4 && u32(b, 0) === 0x6b6f6c79) return 'dmg'; // "koly" en tête (rare)
  if (b.length > 512 && cstr(b, b.length - 512, 4) === 'koly') return 'dmg'; // trailer koly
  if (b.length > 4 && b[0] === 0x64 && b[1] === 0x65 && b[2] === 0x78) return 'dex';
  if (b.length > 8 && u32(b, 0) === 0x04034b50) return 'zip';
  if (b.length > 4 && u32(b, 0) === 0xd0cf11e0) return 'msi'; // OLE compound
  return 'unknown';
}

// ---------- PE (Windows .exe/.dll) ----------
const MACHINES = { 0x14c: 'x86 (32 bits)', 0x8664: 'x64 (64 bits)', 0x1c0: 'ARM', 0xaa64: 'ARM64' };
const SUBSYSTEMS = { 1: 'natif', 2: 'GUI (fenêtré)', 3: 'console', 5: 'OS/2', 7: 'POSIX', 9: 'Windows CE', 10: 'EFI', 14: 'Xbox' };
const NETWORK_DLLS = ['wininet.dll', 'urlmon.dll', 'ws2_32.dll', 'winhttp.dll', 'mswsock.dll', 'rasapi32.dll'];
const CRYPTO_DLLS = ['crypt32.dll', 'bcrypt.dll', 'ncrypt.dll', 'advapi32.dll'];
const RISKY_IMPORTS = ['CreateProcess', 'ShellExecute', 'WinExec', 'SetWindowsHookEx', 'WriteProcessMemory', 'VirtualAllocEx', 'LoadLibrary', 'URLDownloadToFile', 'InternetOpen'];

export function analyzePe(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.length < 0x40 || b[0] !== 0x4d || b[1] !== 0x5a) throw new Error('Pas un PE (MZ) valide');
  const peOff = u32(b, 0x3c);
  if (u32(b, peOff) !== 0x00004550) throw new Error('Signature PE introuvable');
  const machine = u16(b, peOff + 4);
  const numSections = u16(b, peOff + 6);
  const optSize = u16(b, peOff + 20);
  const characteristics = u16(b, peOff + 22);
  const opt = peOff + 24;
  const magic = u16(b, opt);
  const is64 = magic === 0x20b;
  const subsystem = u16(b, opt + (is64 ? 68 : 68));
  const numDirs = u32(b, opt + (is64 ? 108 : 92));
  const dirs = opt + (is64 ? 112 : 96);
  const sectionsOff = opt + optSize;
  // mapping RVA -> offset via les sections
  const sections = [];
  for (let i = 0; i < numSections && sectionsOff + i * 40 + 40 <= b.length; i++) {
    const s = sectionsOff + i * 40;
    sections.push({
      name: cstr(b, s, 8),
      vSize: u32(b, s + 8),
      vAddr: u32(b, s + 12),
      rawSize: u32(b, s + 16),
      rawPtr: u32(b, s + 20)
    });
  }
  const rva2off = (rva) => {
    for (const s of sections) {
      if (rva >= s.vAddr && rva < s.vAddr + Math.max(s.vSize, s.rawSize)) return s.rawPtr + (rva - s.vAddr);
    }
    return rva; // peut être un offset direct
  };
  // imports (data directory #1)
  const dlls = [];
  const imports = [];
  if (numDirs > 1) {
    const impRva = u32(b, dirs + 8);
    const impSize = u32(b, dirs + 12);
    if (impRva && impSize) {
      let d = rva2off(impRva);
      for (let i = 0; d + 20 <= b.length && i < 200; i++, d += 20) {
        const nameRva = u32(b, d + 12);
        if (!nameRva) break;
        const dll = cstr(b, rva2off(nameRva)).toLowerCase();
        if (!dll) continue;
        dlls.push(dll);
        const thunkRva = u32(b, d) || u32(b, d + 16);
        if (thunkRva) {
          let t = rva2off(thunkRva);
          const thunkSize = is64 ? 8 : 4;
          for (let k = 0; t + thunkSize <= b.length && k < 500; k++, t += thunkSize) {
            const val = is64 ? u64(b, t) : u32(b, t);
            if (!val) break;
            if (!(val & (is64 ? 0x8000000000000000 : 0x80000000))) {
              const fn = cstr(b, rva2off(val) + 2, 128);
              if (fn) imports.push(fn);
            }
          }
        }
      }
    }
  }
  // CLR (.NET) : data directory #14
  const isDotNet = numDirs > 14 && u32(b, dirs + 14 * 8) !== 0;
  // overlay (données après la dernière section)
  let maxEnd = 0;
  for (const s of sections) maxEnd = Math.max(maxEnd, s.rawPtr + s.rawSize);
  const overlay = b.length > maxEnd + 64 ? b.length - maxEnd : 0;
  const packer = sections.some((s) => /^upx/i.test(s.name)) ? 'UPX' : (sections.some((s) => /^\.aspack|^\.adata/i.test(s.name)) ? 'Aspack' : null);

  // risques
  const findings = [];
  const netDlls = dlls.filter((d) => NETWORK_DLLS.includes(d));
  if (netDlls.length) findings.push({ severity: 'high', msg: `DLL réseau importée : ${netDlls.join(', ')} — l’exécutable peut contacter Internet` });
  const cryptoDlls = dlls.filter((d) => CRYPTO_DLLS.includes(d));
  if (cryptoDlls.length) findings.push({ severity: 'low', msg: `DLL crypto : ${cryptoDlls.join(', ')}` });
  const risky = imports.filter((f) => RISKY_IMPORTS.some((r) => f.startsWith(r)));
  if (risky.length) findings.push({ severity: 'high', msg: `API dangereuses importées : ${[...new Set(risky)].slice(0, 6).join(', ')}` });
  if (packer) findings.push({ severity: 'critical', msg: `Binaire packé (${packer}) — code probablement obfusqué` });
  if (overlay > 4096) findings.push({ severity: 'medium', msg: `${overlay} octets en overlay (données cachées après les sections)` });
  if (isDotNet) findings.push({ severity: 'low', msg: 'Assemblage .NET (IL) — non exécutable dans un navigateur non plus' });
  if (characteristics & 0x2000) findings.push({ severity: 'medium', msg: 'DLL (bibliothèque partagée), pas un programme' });
  // URLs en clair dans le binaire
  const urls = [...new Set([...cstrScan(b)].filter((s) => /^https?:\/\//i.test(s)).slice(0, 5))];
  if (urls.length) findings.push({ severity: 'medium', msg: `URL intégrées : ${urls.join(', ')}` });

  const score = computeScore(findings);
  return {
    kind: 'pe',
    arch: MACHINES[machine] || `machine 0x${machine.toString(16)}`,
    subsystem: SUBSYSTEMS[subsystem] || `sous-système ${subsystem}`,
    is64,
    isDotNet,
    packer,
    dllCount: dlls.length,
    dlls: dlls.slice(0, 20),
    imports: [...new Set(imports)].slice(0, 30),
    overlay,
    size: b.length,
    findings,
    score,
    level: levelFromScore(score, findings)
  };
}

function cstrScan(b) {
  const out = new Set();
  let cur = '';
  for (let i = 0; i < b.length; i++) {
    const c = b[i];
    if (c >= 0x20 && c < 0x7f) cur += String.fromCharCode(c);
    else { if (cur.length >= 8) out.add(cur); cur = ''; }
  }
  return out;
}

// ---------- DMG (macOS) ----------
export function analyzeDmg(bytes, filename) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const findings = [];
  // trailer koly (512 derniers octets)
  const trailer = b.length >= 512 ? b.subarray(b.length - 512) : b;
  const hasKoly = cstr(trailer, 0, 4) === 'koly';
  // plist XML embarqué (souvent dans le trailer ou référencé)
  let plist = '';
  const xmlStart = indexOfAscii(b, '<?xml');
  if (xmlStart >= 0) {
    const end = indexOfAscii(b, '</plist>', xmlStart);
    if (end > xmlStart) plist = new TextDecoder('utf-8').decode(b.subarray(xmlStart, end + 8));
  }
  const plistGet = (key) => {
    const m = plist.match(new RegExp('<key>' + key + '</key>\\s*<string>([^<]+)</string>'));
    return m ? m[1] : null;
  };
  const name = plistGet('CFBundleName') || plistGet('CFBundleDisplayName') || (filename || '').replace(/\.dmg$/i, '');
  // signatures Mach-O embarquées
  let macho = 0;
  for (let i = 0; i + 4 <= b.length; i++) {
    const v = u32(b, i);
    if (v === 0xfeedface || v === 0xfeedfacf || v === 0xcefaedfe || v === 0xcffaedfe) macho++;
  }
  // bundles .app embarqués
  const apps = [...new Set([...cstrScan(b)].filter((s) => /\.app([\/\\]|$)/.test(s)).map((s) => s.replace(/[\/\\].*$/, '.app')).slice(0, 10))];
  const compressed = plist.includes('UDZO') || plist.includes('adc') || cstr(trailer, 4, 4) === '0002';
  if (macho > 0) findings.push({ severity: 'high', msg: `${macho} binaire(s) Mach-O macOS détecté(s) — non exécutables dans un navigateur` });
  if (apps.length) findings.push({ severity: 'medium', msg: `bundle(s) .app embarqué(s) : ${apps.join(', ')}` });
  if (compressed) findings.push({ severity: 'low', msg: 'image compressée (UDZO/adc) — métadonnées lues, blocs non décompressés' });
  const score = computeScore(findings);
  return {
    kind: 'dmg',
    hasKoly,
    name,
    size: b.length,
    compressed,
    machoCount: macho,
    appBundles: apps,
    plistKeys: plist ? ['CFBundleName', 'CFBundleIdentifier', 'CFBundleShortVersionString'].map((k) => [k, plistGet(k)]).filter(([, v]) => v) : [],
    findings,
    score,
    level: levelFromScore(score, findings)
  };
}

function indexOfAscii(b, s, from = 0) {
  const needle = new TextEncoder().encode(s);
  outer: for (let i = from; i + needle.length <= b.length; i++) {
    for (let j = 0; j < needle.length; j++) if (b[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
}

// ---------- rapport unifié ----------
export function analyzeBinary(filename, bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const fmt = detectFormat(filename, b);
  let report;
  if (fmt === 'pe') report = analyzePe(b);
  else if (fmt === 'dmg') report = analyzeDmg(b, filename);
  else if (fmt === 'msi') {
    report = { kind: 'msi', size: b.length, findings: [{ severity: 'high', msg: 'Installateur MSI (OLE compound) Windows — non exécutable dans un navigateur' }], score: 0, level: 'danger' };
  } else if (fmt === 'macho') {
    report = { kind: 'macho', size: b.length, findings: [{ severity: 'high', msg: 'Binaire Mach-O macOS natif — non exécutable dans un navigateur' }], score: 0, level: 'danger' };
  } else if (fmt === 'elf') {
    report = { kind: 'elf', size: b.length, findings: [{ severity: 'high', msg: 'Binaire ELF Linux natif — non exécutable dans un navigateur' }], score: 0, level: 'danger' };
  } else if (fmt === 'dex') {
    report = { kind: 'dex', size: b.length, findings: [{ severity: 'high', msg: 'Bytecode dex Android — non exécutable dans un navigateur' }], score: 0, level: 'danger' };
  } else {
    report = { kind: 'unknown', size: b.length, findings: [{ severity: 'medium', msg: 'Format non reconnu — aucune analyse possible' }], score: 50, level: 'warning' };
  }
  report.format = fmt;
  report.filename = filename;
  report.runnable = false;
  report.verdict = '❌ Non exécutable dans un navigateur — Aliz-OS n’exécute que du JavaScript. Rapport d’audit ci-dessous (analyse seule, rien n’est lancé).';
  return report;
}

export const BINARY_EXTENSIONS = ['.exe', '.dll', '.sys', '.dmg', '.msi', '.app'];
