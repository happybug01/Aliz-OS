import { deserializeVfs } from './vfs.js';
import { sanitizeSettings, DEFAULT_SETTINGS } from './settings.js';

export const SAVE_APP_ID = 'alizeos';
export const SAVE_VERSION = 1;
export const SAVE_EXTENSION = '.alizeos.json';

export class SaveError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SaveError';
    this.code = code;
  }
}

export function checksum(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export function canonicalize(value) {
  return stableStringify(value);
}

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export function buildState(settings, fs) {
  return { settings: { ...settings }, fs };
}

export function exportSave(state, opts = {}) {
  const savedAt = opts.now ? new Date(opts.now).toISOString() : new Date().toISOString();
  const body = {
    app: SAVE_APP_ID,
    version: SAVE_VERSION,
    savedAt,
    state: {
      settings: sanitizeSettings(state.settings || DEFAULT_SETTINGS),
      fs: state.fs
    }
  };
  const sum = checksum(stableStringify(body.state));
  return JSON.stringify({ ...body, checksum: sum }, null, 2);
}

export function importSave(json) {
  if (typeof json !== 'string' || json.trim().length === 0) {
    throw new SaveError('VIDE', 'Le fichier de sauvegarde est vide');
  }
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    throw new SaveError('JSON_INVALIDE', 'Le fichier n\'est pas un JSON valide');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new SaveError('FORMAT_INVALIDE', 'Format de sauvegarde invalide');
  }
  if (data.app !== SAVE_APP_ID) {
    throw new SaveError('MAUVAISE_APP', `Ce fichier n'est pas une sauvegarde AlizéOS (app: ${String(data.app)})`);
  }
  if (typeof data.version !== 'number' || !Number.isInteger(data.version) || data.version < 1) {
    throw new SaveError('VERSION_INVALIDE', 'Version de sauvegarde invalide');
  }
  if (data.version > SAVE_VERSION) {
    throw new SaveError('VERSION_TROP_RECENTE', `Version ${data.version} trop récente (supportée : ≤ ${SAVE_VERSION})`);
  }
  if (typeof data.checksum !== 'string' || !/^[0-9a-f]{16}$/.test(data.checksum)) {
    throw new SaveError('CHECKSUM_INVALIDE', 'Empreinte absente ou invalide');
  }
  if (!data.state || typeof data.state !== 'object') {
    throw new SaveError('ETAT_ABSENT', 'La sauvegarde ne contient aucun état');
  }
  const actual = checksum(stableStringify(data.state));
  if (actual !== data.checksum) {
    throw new SaveError('CHECKSUM_CORROMPU', 'Empreinte incorrecte : le fichier a été modifié ou est corrompu');
  }
  let fs;
  try {
    fs = deserializeVfs(data.state.fs);
  } catch (err) {
    throw new SaveError('FS_INVALIDE', `Système de fichiers invalide dans la sauvegarde : ${err.message}`);
  }
  const settings = sanitizeSettings(data.state.settings);
  return {
    version: data.version,
    savedAt: typeof data.savedAt === 'string' ? data.savedAt : null,
    settings,
    fs
  };
}

export function isSaveFileName(name) {
  return /(^|\.)alizeos(\.json)?$/i.test(String(name || ''));
}

export function buildSaveFileName(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
  return `alizeos-sauvegarde-${stamp}${SAVE_EXTENSION}`;
}
