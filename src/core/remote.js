// ---- Compte Aliz-OS multi-appareils : connexion depuis un autre appareil + synchro auto ----
// Architecture sans serveur : la sauvegarde vit dans un Gist GitHub PRIVÉ de l'utilisateur
// (token perso, scope « gist »). En option, la sauvegarde est CHIFFRÉE côté client en
// AES-GCM-256 (clé dérivée du mot de passe de synchro par PBKDF2-SHA-256) : le contenu du
// gist est alors illisible même pour GitHub. api.github.com est le seul domaine contacté.

import { gistFind, gistPush, gistPull, isTokenShapeValid, GIST_FILE } from './accounts.js';
import { importSave } from './save.js';

const te = new TextEncoder();
const td = new TextDecoder();

export const ENC_ALG = 'AES-GCM-256';
export const KDF_ITER = 150000;

function b64(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}

function unb64(str) {
  const bin = atob(String(str));
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

async function deriveKey(password, salt, iter) {
  const km = await crypto.subtle.importKey('raw', te.encode(String(password)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter },
    km,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

// chiffre une sauvegarde .alizeos.json -> enveloppe JSON (champ `enc`)
export async function encryptSave(json, password, iter = KDF_ITER) {
  if (!password) throw new Error('Mot de passe de synchro requis pour chiffrer.');
  let savedAt = null;
  try { savedAt = JSON.parse(json).savedAt || null; } catch { /* inchangé */ }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iter);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(String(json)));
  return JSON.stringify({
    app: 'alizeos',
    v: 1,
    enc: ENC_ALG,
    savedAt,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iter, salt: b64(salt) },
    iv: b64(iv),
    ct: b64(ct)
  });
}

// déchiffre une enveloppe ; renvoie la chaîne telle quelle si elle n'est pas chiffrée
export async function decryptSave(payloadStr, password) {
  let env;
  try { env = JSON.parse(payloadStr); } catch { return String(payloadStr); }
  if (!env || env.enc !== ENC_ALG) return String(payloadStr);
  if (!password) {
    const err = new Error('Mot de passe de synchro requis (sauvegarde chiffrée).');
    err.code = 'ENC_PASSWORD_REQUIRED';
    throw err;
  }
  try {
    const key = await deriveKey(password, unb64(env.kdf.salt), env.kdf.iter);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, key, unb64(env.ct));
    return td.decode(pt);
  } catch {
    throw new Error('Mot de passe de synchro incorrect (ou sauvegarde chiffrée avec un autre mot de passe).');
  }
}

export function isEncryptedPayload(str) {
  try {
    const e = JSON.parse(str);
    return !!(e && e.enc === ENC_ALG && e.ct && e.iv && e.kdf);
  } catch {
    return false;
  }
}

// date de sauvegarde d'un JSON de save (clair) ou d'une enveloppe chiffrée, sans déchiffrer
export function payloadSavedAt(str) {
  try {
    const d = JSON.parse(str);
    if (d && typeof d.savedAt === 'string') return d.savedAt;
  } catch { /* noop */ }
  return null;
}

// identité GitHub du token (pour nommer le profil local)
export async function ghUser(token, fetchImpl = fetch) {
  if (!isTokenShapeValid(token)) throw new Error('Format de token invalide (attendu : ghp_… / gho_… / github_pat_…).');
  const resp = await fetchImpl('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${String(token).trim()}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    }
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  return data && data.login ? String(data.login) : null;
}

// ---- login sur un AUTRE appareil : récupère + valide la sauvegarde distante ----
// opts: { token, gistId?, password?, fetchImpl? } -> { saveJson, gistId, enc, savedAt, userName, url }
export async function remoteLogin({ token, gistId, password, fetchImpl } = {}) {
  let id = gistId && /^[a-f0-9]{20,}$/i.test(String(gistId)) ? String(gistId) : null;
  if (!id) {
    const found = await gistFind(token, fetchImpl);
    if (!found) throw new Error('Aucun gist Aliz-OS trouvé sur ce compte GitHub — connectez-vous d\'abord depuis l\'autre appareil.');
    id = found.id;
  }
  const r = await gistPull(token, id, fetchImpl);
  let json = r.json;
  const enc = isEncryptedPayload(json);
  if (enc) json = await decryptSave(json, password); // lève ENC_PASSWORD_REQUIRED ou « mot de passe incorrect »
  const parsed = importSave(json); // vérifie app + version + empreinte
  return {
    saveJson: json,
    gistId: id,
    enc,
    savedAt: parsed.savedAt,
    userName: parsed.settings && parsed.settings.userName ? String(parsed.settings.userName) : null,
    url: r.url
  };
}

// ---- push d'une sauvegarde (chiffrée si password fourni) ----
export async function remotePush({ token, gistId, saveJson, password, fetchImpl } = {}) {
  const payload = password ? await encryptSave(saveJson, password) : String(saveJson);
  const r = await gistPush(token, payload, gistId, fetchImpl);
  return { id: r.id, updatedAt: r.updatedAt, url: r.url, enc: !!password };
}

// ---- métadonnées distantes SANS déchiffrer (pour comparer les dates au démarrage) ----
export async function remotePullMeta({ token, gistId, fetchImpl } = {}) {
  const r = await gistPull(token, gistId, fetchImpl);
  return {
    json: r.json,
    updatedAt: r.updatedAt,
    url: r.url,
    enc: isEncryptedPayload(r.json),
    savedAt: payloadSavedAt(r.json)
  };
}

export { GIST_FILE };
