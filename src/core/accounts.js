// ---- Système de comptes Aliz-OS : récupérer son OS ----
// 1) Comptes LOCAUX (multi-profils dans ce navigateur, localStorage) avec code PIN optionnel :
//    chaque compte a sa propre sauvegarde complète (.alizeos.json) dans un « slot ».
// 2) Sync Gist GitHub PRIVÉ : l'utilisateur colle SON propre token GitHub (scope « gist »)
//    et l'OS envoie / récupère la sauvegarde dans un Gist privé → récupération entre machines.
//    Le token n'est jamais envoyé ailleurs qu'à api.github.com.

import { newSalt, hashPin, verifyPin, isValidPin } from './pin.js';

const INDEX_KEY = 'alizeos:accounts:v1';
const CURRENT_KEY = 'alizeos:current-account:v1';
const SAVE_PREFIX = 'alizeos:account:';
const SAVE_SUFFIX = ':save';
const GH_TOKEN_KEY = 'alizeos:gh-token';
export const GIST_FILE = 'alizeos.json';
export const GIST_DESC = 'Aliz-OS — sauvegarde de compte (privée)';

function ls() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readJson(key, fallback) {
  const s = ls();
  if (!s) return fallback;
  try {
    const v = s.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  const s = ls();
  if (!s) return false;
  try {
    s.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// sous-ensemble « synchro distante » autorisé sur un compte (gist privé chiffré ou non)
export function sanitizeRemote(r) {
  if (!r || typeof r !== 'object') return null;
  const gistId = String(r.gistId || '');
  if (!/^[a-f0-9]{20,}$/i.test(gistId)) return null;
  return {
    gistId,
    enc: !!r.enc,
    token: typeof r.token === 'string' ? r.token : '',
    pw: typeof r.pw === 'string' ? r.pw : '',
    autoSync: r.autoSync !== false,
    lastSync: typeof r.lastSync === 'string' ? r.lastSync : '',
    lastError: typeof r.lastError === 'string' ? r.lastError : ''
  };
}

export function sanitizeAccount(a) {
  if (!a || typeof a !== 'object') return null;
  const id = String(a.id || '');
  const name = String(a.name || '').trim().slice(0, 30);
  if (!/^acc-[a-z0-9]{6,24}$/.test(id) || !name) return null;
  const acc = {
    id,
    name,
    createdAt: String(a.createdAt || new Date().toISOString().slice(0, 10)).slice(0, 10),
    hasPin: !!a.hash,
    salt: typeof a.salt === 'string' ? a.salt : '',
    hash: typeof a.hash === 'string' ? a.hash : ''
  };
  const remote = sanitizeRemote(a.remote);
  if (remote) acc.remote = remote;
  return acc;
}

// fusionne un patch (ex : { remote: {...} }) dans un compte existant
export function updateAccount(id, patch) {
  const all = listAccounts();
  const i = all.findIndex((a) => a.id === id);
  if (i < 0) return null;
  const merged = { ...all[i], ...(patch || {}) };
  const clean = sanitizeAccount(merged);
  if (!clean) return null;
  if (patch && patch.remote !== undefined) {
    const remote = sanitizeRemote(patch.remote);
    if (remote) clean.remote = remote;
    else delete clean.remote;
  }
  all[i] = clean;
  writeJson(INDEX_KEY, all);
  return clean;
}

export function listAccounts() {
  const arr = readJson(INDEX_KEY, []);
  return (Array.isArray(arr) ? arr : []).map(sanitizeAccount).filter(Boolean);
}

export function getAccount(id) {
  return listAccounts().find((a) => a.id === id) || null;
}

export function createAccount(name, pin) {
  const clean = String(name || '').trim().slice(0, 30);
  if (!clean) throw new Error('Donnez un nom au compte.');
  if (pin != null && pin !== '' && !isValidPin(pin)) throw new Error('Code PIN invalide (4 à 8 chiffres).');
  const id = 'acc-' + Math.random().toString(36).slice(2, 10);
  const acc = {
    id,
    name: clean,
    createdAt: new Date().toISOString().slice(0, 10),
    hasPin: !!pin,
    salt: '',
    hash: ''
  };
  if (pin) {
    acc.salt = newSalt();
    acc.hash = hashPin(pin, acc.salt);
  }
  const all = listAccounts();
  all.push(acc);
  writeJson(INDEX_KEY, all);
  return acc;
}

export function deleteAccount(id) {
  const all = listAccounts().filter((a) => a.id !== id);
  writeJson(INDEX_KEY, all);
  const s = ls();
  if (s) {
    try { s.removeItem(SAVE_PREFIX + id + SAVE_SUFFIX); } catch { /* noop */ }
  }
  if (getCurrentAccountId() === id) setCurrentAccount(null);
  return true;
}

export function verifyAccountPin(acc, pin) {
  if (!acc || !acc.hasPin) return true;
  return verifyPin(String(pin || ''), acc.salt, acc.hash);
}

export function getCurrentAccountId() {
  const s = ls();
  if (!s) return null;
  try {
    const v = s.getItem(CURRENT_KEY);
    return v && v !== 'null' ? v : null;
  } catch {
    return null;
  }
}

export function setCurrentAccount(id) {
  const s = ls();
  if (!s) return false;
  try {
    if (id && !getAccount(id)) throw new Error('Compte inconnu : ' + id);
    s.setItem(CURRENT_KEY, id || 'null');
    return true;
  } catch {
    return false;
  }
}

export function getCurrentAccount() {
  const id = getCurrentAccountId();
  return id ? getAccount(id) : null;
}

// ---- slots de sauvegarde par compte ----
export function saveSlot(id, json) {
  const s = ls();
  if (!s || !getAccount(id)) return false;
  try {
    s.setItem(SAVE_PREFIX + id + SAVE_SUFFIX, String(json));
    return true;
  } catch {
    return false;
  }
}

export function loadSlot(id) {
  const s = ls();
  if (!s) return null;
  try {
    return s.getItem(SAVE_PREFIX + id + SAVE_SUFFIX);
  } catch {
    return null;
  }
}

export function hasSlot(id) {
  return !!loadSlot(id);
}

// ---- token GitHub (stocké localement si l'utilisateur coche « se souvenir ») ----
export function saveGhToken(token) {
  const s = ls();
  if (!s) return false;
  try { s.setItem(GH_TOKEN_KEY, String(token || '')); return true; } catch { return false; }
}
export function loadGhToken() {
  const s = ls();
  if (!s) return '';
  try { return s.getItem(GH_TOKEN_KEY) || ''; } catch { return ''; }
}
export function clearGhToken() {
  const s = ls();
  if (s) { try { s.removeItem(GH_TOKEN_KEY); } catch { /* noop */ } }
}

export function isTokenShapeValid(token) {
  const t = String(token || '').trim();
  return /^(gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{22,})$/.test(t);
}

// ---- sync Gist GitHub privé (jamais de serveur tiers : api.github.com uniquement) ----
const API = 'https://api.github.com';

function authHeaders(token) {
  return {
    Authorization: `Bearer ${String(token).trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}

async function checkResp(resp, what) {
  if (resp.ok) return resp;
  let msg = `${what} a échoué (HTTP ${resp.status})`;
  try {
    const data = await resp.json();
    if (data && data.message) msg = `${what} : ${data.message} (HTTP ${resp.status})`;
  } catch { /* garde le message par défaut */ }
  if (resp.status === 401) msg = 'Token GitHub invalide ou expiré (401) — recréez un token avec le scope « gist ».';
  if (resp.status === 403) msg = 'Accès refusé (403) — vérifiez le scope « gist » du token et vos limites de débit.';
  if (resp.status === 404) msg = 'Gist introuvable (404) — vérifiez l’identifiant.';
  const err = new Error(msg);
  err.status = resp.status;
  throw err;
}

// trouve le gist Aliz-OS de l'utilisateur (description marquée), ou null
export async function gistFind(token, fetchImpl = fetch) {
  if (!isTokenShapeValid(token)) throw new Error('Format de token invalide (attendu : ghp_… / gho_… / github_pat_…).');
  const resp = await checkResp(await fetchImpl(`${API}/gists?per_page=100`, { headers: authHeaders(token) }), 'Liste des gists');
  const gists = await resp.json();
  const found = (Array.isArray(gists) ? gists : []).find((g) => g && g.description && g.description.includes('Aliz-OS') && g.files && g.files[GIST_FILE]);
  return found ? { id: found.id, updatedAt: found.updated_at, url: found.html_url } : null;
}

// envoie la sauvegarde (crée le gist privé s'il n'existe pas)
export async function gistPush(token, json, gistId, fetchImpl = fetch) {
  if (!isTokenShapeValid(token)) throw new Error('Format de token invalide (attendu : ghp_… / gho_… / github_pat_…).');
  const body = {
    description: GIST_DESC,
    public: false,
    files: { [GIST_FILE]: { content: String(json) } }
  };
  let resp;
  if (gistId) {
    resp = await checkResp(await fetchImpl(`${API}/gists/${gistId}`, {
      method: 'PATCH',
      headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }), 'Mise à jour du gist');
  } else {
    resp = await checkResp(await fetchImpl(`${API}/gists`, {
      method: 'POST',
      headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }), 'Création du gist');
  }
  const data = await resp.json();
  return { id: data.id, url: data.html_url, updatedAt: data.updated_at };
}

// récupère la sauvegarde depuis le gist
export async function gistPull(token, gistId, fetchImpl = fetch) {
  if (!isTokenShapeValid(token)) throw new Error('Format de token invalide (attendu : ghp_… / gho_… / github_pat_…).');
  const resp = await checkResp(await fetchImpl(`${API}/gists/${gistId}`, { headers: authHeaders(token) }), 'Lecture du gist');
  const data = await resp.json();
  const file = data && data.files && data.files[GIST_FILE];
  if (!file || !file.content) throw new Error('Ce gist ne contient pas de fichier alizeos.json.');
  return { json: file.content, updatedAt: data.updated_at, url: data.html_url };
}
