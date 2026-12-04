// ---- Import de fichiers « type APK » (.apk / .zip) ----
// Un .apk Android natif (classes.dex) ne peut PAS s'exécuter dans un navigateur
// (pas de machine virtuelle Android) : on l'analyse (manifeste, permissions)
// et on produit un rapport de sécurité.
// Une app HYBRIDE web (Cordova/Capacitor : assets/www/index.html) est, elle,
// convertible : on extrait ses fichiers texte dans le VFS et on génère une app
// Aliz-OS qui les exécute dans une iframe sandboxée.

import { computeScore, levelFromScore } from './security.js';

// ---------- Compatibilité : niveaux API Android ----------
// Support long Aliz-OS : de Android 7 (API 24) jusqu'à la dernière version connue.
export const SUPPORTED_MIN_API = 24; // Android 7.0 Nougat
export const LATEST_KNOWN_API = 36;  // Android 16
export const API_LEVELS = {
  21: 'Android 5.0 Lollipop', 22: 'Android 5.1 Lollipop', 23: 'Android 6.0 Marshmallow',
  24: 'Android 7.0 Nougat', 25: 'Android 7.1 Nougat', 26: 'Android 8.0 Oreo', 27: 'Android 8.1 Oreo',
  28: 'Android 9 Pie', 29: 'Android 10', 30: 'Android 11', 31: 'Android 12', 32: 'Android 12L',
  33: 'Android 13', 34: 'Android 14', 35: 'Android 15', 36: 'Android 16'
};
export function apiLabel(level) {
  if (!Number.isFinite(level) || level < 1) return 'inconnu';
  if (API_LEVELS[level]) return `${API_LEVELS[level]} (API ${level})`;
  if (level > LATEST_KNOWN_API) return `Android récent (API ${level}, > ${LATEST_KNOWN_API})`;
  return `API ${level}`;
}
export function compatReport(minSdk, targetSdk) {
  const min = Number.isFinite(minSdk) ? minSdk : null;
  const tgt = Number.isFinite(targetSdk) ? targetSdk : null;
  const supported = min === null ? true : min >= SUPPORTED_MIN_API;
  return {
    minSdk: min,
    targetSdk: tgt,
    minLabel: min === null ? 'non détecté' : apiLabel(min),
    targetLabel: tgt === null ? 'non détecté' : apiLabel(tgt),
    supported,
    minSupportedText: `Minimum supporté : Android 7 (API ${SUPPORTED_MIN_API})`,
    rangeText: `Android 7 (API ${SUPPORTED_MIN_API}) → ${apiLabel(LATEST_KNOWN_API)}`,
    verdict: !min ? '✅ Compatibilité non déclarée — support Android 7 → dernière version'
      : supported ? `✅ Supporté : minSdk ${apiLabel(min)} (≥ Android 7) — testé jusqu’à ${apiLabel(LATEST_KNOWN_API)}`
      : `⚠️ APK très ancien : minSdk ${apiLabel(min)} (< API 24, pré-Android 7) — analysé, mais contenu possiblement obsolète`
  };
}

// ---------- mini-lecteur AXML binaire : extrait <uses-sdk minSdkVersion targetSdkVersion> ----------
function parseStringPool(b, chunkOff) {
  const headerSize = u16(b, chunkOff + 2);
  const size = u32(b, chunkOff + 4);
  const stringCount = u32(b, chunkOff + 8);
  const flags = u32(b, chunkOff + 16);
  const stringsStart = u32(b, chunkOff + 20);
  const isUtf8 = (flags & 0x100) !== 0;
  const offsetsBase = chunkOff + headerSize;
  const strings = [];
  for (let i = 0; i < stringCount; i++) {
    const off = u32(b, offsetsBase + i * 4);
    const p = chunkOff + stringsStart + off;
    if (isUtf8) {
      let len = b[p];
      let q = p + 1;
      if (len & 0x80) { len = ((len & 0x7f) << 8) | b[q]; q++; }
      // deuxième longueur (octets) — on saute la première (caractères)
      let bytesLen = b[q];
      q++;
      if (bytesLen & 0x80) { bytesLen = ((bytesLen & 0x7f) << 8) | b[q]; q++; }
      strings.push(new TextDecoder('utf-8').decode(b.subarray(q, q + bytesLen)));
    } else {
      let len = u16(b, p);
      let q = p + 2;
      if (len & 0x8000) { len = ((len & 0x7fff) << 16) | u16(b, q); q += 2; }
      let s = '';
      for (let k = 0; k < len; k++) s += String.fromCharCode(u16(b, q + k * 2));
      strings.push(s);
    }
  }
  return { strings, end: chunkOff + size };
}

// Renvoie { minSdk, targetSdk } trouvés dans le <uses-sdk> du manifeste binaire
export function parseUsesSdk(manifestBytes) {
  const b = manifestBytes instanceof Uint8Array ? manifestBytes : new Uint8Array(manifestBytes);
  if (b.length < 8 || u16(b, 0) !== 0x0003) return { minSdk: null, targetSdk: null };
  let off = 8;
  let strings = [];
  // string pool (0x0001) puis éventuellement resource map (0x0180)
  while (off + 8 <= b.length) {
    const type = u16(b, off);
    const size = u32(b, off + 4);
    if (size < 8 || off + size > b.length) break;
    if (type === 0x0001) {
      const sp = parseStringPool(b, off);
      strings = sp.strings;
      off = sp.end;
      continue;
    }
    if (type === 0x0102) { // start element
      const nameIdx = u32(b, off + 20);
      const attrStart = u16(b, off + 24);
      const attrSize = u16(b, off + 26) || 16;
      const attrCount = u16(b, off + 28);
      const name = strings[nameIdx] || '';
      if (name === 'uses-sdk') {
        const out = { minSdk: null, targetSdk: null };
        for (let i = 0; i < attrCount; i++) {
          const a = off + 16 + attrStart + i * attrSize;
          const aName = strings[u32(b, a + 4)] || '';
          const dataType = b[a + 15];
          const data = u32(b, a + 16);
          if (aName === 'minSdkVersion' && (dataType === 0x10 || dataType === 0x11)) out.minSdk = data;
          if (aName === 'targetSdkVersion' && (dataType === 0x10 || dataType === 0x11)) out.targetSdk = data;
        }
        return out;
      }
    }
    off += size;
  }
  return { minSdk: null, targetSdk: null };
}

// ---------- ZIP (lecture seule) ----------
function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

export function parseZip(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (b.length < 22) throw new Error('Fichier trop petit pour être un ZIP/APK');
  // End Of Central Directory (cherché dans les 64 derniers Ko)
  let eocd = -1;
  const from = Math.max(0, b.length - 65557);
  for (let i = b.length - 22; i >= from; i--) {
    if (u32(b, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Signature ZIP introuvable — ce n’est pas un .apk/.zip valide');
  const count = u16(b, eocd + 10);
  let off = u32(b, eocd + 16);
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (u32(b, off) !== 0x02014b50) throw new Error('Central directory corrompue');
    const method = u16(b, off + 10);
    const compSize = u32(b, off + 20);
    const size = u32(b, off + 24);
    const nameLen = u16(b, off + 28);
    const extraLen = u16(b, off + 30);
    const commentLen = u16(b, off + 32);
    const localOff = u32(b, off + 42);
    const name = new TextDecoder('utf-8').decode(b.subarray(off + 46, off + 46 + nameLen));
    entries.push({ name, method, compSize, size, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export async function extractEntry(buf, entry) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const o = entry.localOff;
  if (u32(b, o) !== 0x04034b50) throw new Error('Local header corrompu pour ' + entry.name);
  const nameLen = u16(b, o + 26);
  const extraLen = u16(b, o + 28);
  const data = b.subarray(o + 30 + nameLen + extraLen, o + 30 + nameLen + extraLen + entry.compSize);
  if (entry.method === 0) return data;
  if (entry.method === 8) {
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([data]).stream().pipeThrough(ds);
    const out = await new Response(stream).arrayBuffer();
    return new Uint8Array(out);
  }
  throw new Error(`Méthode de compression ${entry.method} non supportée pour ${entry.name}`);
}

// ---------- extraction de chaînes (ASCII + UTF-16LE, comme dans l’AXML binaire) ----------
export function extractStrings(bytes, minLen = 4) {
  const out = new Set();
  let cur = '';
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i];
    if (c >= 0x20 && c < 0x7f) { cur += String.fromCharCode(c); }
    else { if (cur.length >= minLen) out.add(cur); cur = ''; }
  }
  if (cur.length >= minLen) out.add(cur);
  // UTF-16LE : octet bas printable, octet haut nul
  cur = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const lo = bytes[i];
    const hi = bytes[i + 1];
    if (hi === 0 && lo >= 0x20 && lo < 0x7f) cur += String.fromCharCode(lo);
    else { if (cur.length >= minLen) out.add(cur); cur = ''; }
  }
  if (cur.length >= minLen) out.add(cur);
  return [...out];
}

// ---------- risques des permissions Android ----------
export const PERMISSION_RISKS = {
  'android.permission.INTERNET': { sev: 'medium', msg: 'accès Internet' },
  'android.permission.ACCESS_NETWORK_STATE': { sev: 'low', msg: 'état du réseau' },
  'android.permission.READ_CONTACTS': { sev: 'high', msg: 'lecture des contacts' },
  'android.permission.WRITE_CONTACTS': { sev: 'high', msg: 'écriture des contacts' },
  'android.permission.READ_SMS': { sev: 'critical', msg: 'lecture des SMS' },
  'android.permission.SEND_SMS': { sev: 'critical', msg: 'envoi de SMS (coût possible)' },
  'android.permission.RECORD_AUDIO': { sev: 'high', msg: 'microphone' },
  'android.permission.CAMERA': { sev: 'high', msg: 'caméra' },
  'android.permission.ACCESS_FINE_LOCATION': { sev: 'high', msg: 'localisation précise (GPS)' },
  'android.permission.ACCESS_COARSE_LOCATION': { sev: 'medium', msg: 'localisation approximative' },
  'android.permission.READ_EXTERNAL_STORAGE': { sev: 'medium', msg: 'lecture du stockage' },
  'android.permission.WRITE_EXTERNAL_STORAGE': { sev: 'medium', msg: 'écriture du stockage' },
  'android.permission.CALL_PHONE': { sev: 'high', msg: 'appels téléphoniques' },
  'android.permission.READ_PHONE_STATE': { sev: 'high', msg: 'état du téléphone / IMEI' },
  'android.permission.SYSTEM_ALERT_WINDOW': { sev: 'medium', msg: 'fenêtres par-dessus les autres apps' },
  'android.permission.REQUEST_INSTALL_PACKAGES': { sev: 'high', msg: 'installation d’autres paquets' }
};

export function analyzePermissions(perms) {
  const findings = [];
  for (const p of perms) {
    const risk = PERMISSION_RISKS[p];
    findings.push({
      rule: 'perm',
      severity: risk ? risk.sev : 'low',
      msg: `${p}${risk ? ' — ' + risk.msg : ' — permission personnalisée/inconnue'}`
    });
  }
  const score = computeScore(findings);
  const level = levelFromScore(score, findings);
  return { findings, score, level };
}

// ---------- analyse d’un APK ----------
const TEXT_EXT = ['.html', '.htm', '.css', '.js', '.mjs', '.json', '.svg', '.txt', '.xml', '.md', '.map', '.webmanifest'];

export async function parseApk(buf) {
  const entries = parseZip(buf);
  const names = entries.map((e) => e.name);
  const isApk = names.includes('AndroidManifest.xml');
  const hasDex = names.includes('classes.dex');
  const manifestEntry = entries.find((e) => e.name === 'AndroidManifest.xml');
  const dexEntry = entries.find((e) => e.name === 'classes.dex');

  // chaînes du manifeste + dex pour retrouver package, version, permissions
  let strings = [];
  let shortStrings = [];
  if (manifestEntry) {
    const mb = await extractEntry(buf, manifestEntry);
    strings = strings.concat(extractStrings(mb, 6));
    shortStrings = extractStrings(mb, 3); // pour attraper les versions courtes ("1.4")
  }
  if (dexEntry) strings = strings.concat(extractStrings(await extractEntry(buf, dexEntry), 6));

  const perms = [...new Set(strings.filter((s) => /^android\.permission\.[A-Z0-9_]+$/.test(s)))];
  const pkgCandidates = strings.filter((s) => /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,}$/.test(s) && !/^(android|java|kotlin|javax|com\.android|androidx)\./.test(s));
  const pkg = pkgCandidates.sort((a, b) => b.length - a.length)[0] || null;
  const versions = shortStrings.filter((s) => /^\d+\.\d+(\.\d+)?$/.test(s));
  // SDK min/cible depuis le <uses-sdk> binaire du manifeste
  let sdk = { minSdk: null, targetSdk: null };
  if (manifestEntry) sdk = parseUsesSdk(await extractEntry(buf, manifestEntry));

  // app hybride web ? (Cordova/Capacitor)
  const indexEntry = entries.find((e) => /^assets\/(www\/)?index\.html$/.test(e.name));
  const webRoot = indexEntry ? indexEntry.name.replace(/index\.html$/, '') : null;

  const report = {
    isApk,
    type: isApk ? (webRoot ? 'hybrid-web' : 'android-native') : 'zip',
    package: pkg,
    version: versions[0] || null,
    permissions: perms,
    fileCount: entries.length,
    hasDex,
    webRoot,
    sdk,
    compat: compatReport(sdk.minSdk, sdk.targetSdk),
    permAnalysis: analyzePermissions(perms)
  };

  if (webRoot) {
    const files = [];
    for (const e of entries) {
      if (!e.name.startsWith(webRoot) || e.name.endsWith('/')) continue;
      const ext = '.' + (e.name.split('.').pop() || '').toLowerCase();
      if (!TEXT_EXT.includes(ext)) continue; // binaire ignoré (images, fontes…)
      const data = await extractEntry(buf, e);
      const text = new TextDecoder('utf-8').decode(data);
      if (text.includes('�')) continue; // probablement binaire
      files.push({ path: e.name.slice(webRoot.length), content: text });
    }
    report.webFiles = files;
    report.indexHtml = (files.find((f) => f.path === 'index.html') || {}).content || '';
  }
  return report;
}

// ---------- wrapper généré pour une app hybride convertie ----------
// Les fichiers extraits vivent dans le VFS sous /Applications/<id>/www ;
// le wrapper les lit, réécrit les URL relatives en blob: et affiche le tout
// dans une iframe sandboxée.
export function buildHybridAppCode(appId) {
  const base = '/Applications/' + appId + '/www';
  return [
    '// App convertie depuis un paquet .apk hybride (assets/www) — générée par Aliz-OS',
    'export function mount(body, winCtx) {',
    '  const BASE = ' + JSON.stringify(base) + ';',
    '  if (!winCtx.vfs) { body.innerHTML = "<p style=\\"padding:16px\\">Aperçu indisponible : les fichiers de l’app sont dans le VFS.</p>"; return; }',
    '  const files = {};',
    '  (function walk(node, path) {',
    '    if (!node) return;',
    '    if (node.type === "file") { files[path] = node.content; return; }',
    '    for (const c of (node.children || [])) walk(c, path + "/" + c.name);',
    '  })(winCtx.vfs, "");',
    '  const html = files[BASE + "/index.html"];',
    '  if (!html) { body.innerHTML = "<p style=\'padding:16px\'>❌ index.html introuvable dans le paquet extrait.</p>"; return; }',
    '  const dec = new TextDecoder("utf-8");',
    '  const rewritten = html.replace(/(\\s(?:src|href)\\s*=\\s*)(["\'])([^"\']+)\\2/gi, (m, pre, q, url) => {',
    '    if (/^(https?:|data:|blob:|#|mailto:|tel:)/i.test(url)) return m;',
    '    const clean = url.split("#")[0].split("?")[0].replace(/^\\.?\\//, "");',
    '    const p = BASE + "/" + clean;',
    '    if (files[p] === undefined) return m;',
    '    const ext = p.split(".").pop().toLowerCase();',
    '    const type = { css: "text/css", js: "text/javascript", json: "application/json", svg: "image/svg+xml", html: "text/html" }[ext] || "application/octet-stream";',
    '    try { return pre + q + URL.createObjectURL(new Blob([files[p]], { type })) + q; } catch (e) { return m; }',
    '  });',
    '  const frame = document.createElement("iframe");',
    '  frame.setAttribute("sandbox", "allow-scripts");',
    '  frame.style.cssText = "width:100%;height:100%;border:0;background:#fff";',
    '  frame.srcdoc = rewritten;',
    '  body.style.margin = "0"; body.style.height = "100%"; body.style.overflow = "hidden";',
    '  body.appendChild(frame);',
    '  winCtx.setTitle("🌐 App importée");',
    '}'
  ].join('\n');
}

// ---------- écriture ZIP minimale (méthode « stored », pour fabriquer des exemples) ----------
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

// files: [{ name, data: Uint8Array|string }] -> Uint8Array (ZIP stored)
export function buildZipStored(files) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const nameB = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const lh = new Uint8Array(30);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(8, 20, true);
    dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
    dv.setUint16(26, nameB.length, true);
    parts.push(lh, nameB, data);
    const ch = new Uint8Array(46);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(8, 20, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameB.length, true); cv.setUint32(42, offset, true);
    central.push(ch, nameB);
    offset += 30 + nameB.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + cdSize + 22);
  let o = 0;
  for (const p of [...parts, ...central, eocd]) { out.set(p, o); o += p.length; }
  return out;
}
