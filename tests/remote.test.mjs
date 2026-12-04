// ---- v1.16.0 : compte multi-appareils — chiffrement AES-GCM + login/push/pull distants ----
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// localStorage minimal avant d'importer accounts.js
const __ls = new Map();
globalThis.localStorage = {
  getItem: (k) => (__ls.has(k) ? __ls.get(k) : null),
  setItem: (k, v) => { __ls.set(k, String(v)); },
  removeItem: (k) => { __ls.delete(k); }
};

const { exportSave, importSave } = await import('../src/core/save.js');
const { seedVfs } = await import('../src/core/seed.js');
const { writeFile } = await import('../src/core/vfs.js');
const { createSettings } = await import('../src/core/settings.js');
const accounts = await import('../src/core/accounts.js');
const remote = await import('../src/core/remote.js');

const TOKEN = 'ghp_' + 'a'.repeat(36);
const GIST_ID = 'abcdef0123456789abcdef';

function makeSave(marker, userName) {
  const vfs = seedVfs();
  writeFile(vfs, '/Bureau/MARQUEUR.txt', marker);
  return exportSave({ settings: { ...createSettings(), userName }, fs: vfs }, { now: '2026-12-04T10:00:00.000Z' });
}

function mockFetch(state) {
  return async (url, opts = {}) => {
    const u = String(url);
    const method = (opts.method || 'GET').toUpperCase();
    const jsonResp = (body, status = 200) => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
      text: async () => JSON.stringify(body)
    });
    if (u.endsWith('/user')) return jsonResp({ login: 'alice-gh' });
    if (u.includes('/gists?per_page=100')) return jsonResp(state.gists);
    if (u.includes('/gists/') && method === 'GET') {
      const id = u.split('/gists/')[1];
      const g = state.gists.find((x) => x.id === id);
      if (!g) return jsonResp({ message: 'Not Found' }, 404);
      return jsonResp({ id: g.id, html_url: g.html_url, updated_at: g.updated_at, files: { 'alizeos.json': { content: state.content } } });
    }
    if (u.endsWith('/gists') && method === 'POST') {
      const body = JSON.parse(opts.body);
      assert.equal(body.public, false, 'gist toujours privé');
      state.content = body.files['alizeos.json'].content;
      state.gists.push({ id: GIST_ID, html_url: 'https://gist.github.com/alice-gh/' + GIST_ID, updated_at: '2026-12-04T10:05:00Z', description: body.description, files: { 'alizeos.json': {} } });
      return jsonResp({ id: GIST_ID, html_url: 'https://gist.github.com/alice-gh/' + GIST_ID, updated_at: '2026-12-04T10:05:00Z' }, 201);
    }
    if (u.includes('/gists/') && method === 'PATCH') {
      const body = JSON.parse(opts.body);
      assert.equal(body.public, false);
      state.content = body.files['alizeos.json'].content;
      return jsonResp({ id: GIST_ID, html_url: 'https://gist.github.com/alice-gh/' + GIST_ID, updated_at: '2026-12-04T10:06:00Z' });
    }
    return jsonResp({ message: 'no mock ' + method + ' ' + u }, 500);
  };
}

test('remote : chiffrement AES-GCM — aller-retour + mauvais mot de passe + altération', async () => {
  const json = makeSave('FICHIER_A', 'Alice');
  const env = await remote.encryptSave(json, 's3cret');
  assert.ok(remote.isEncryptedPayload(env), 'enveloppe reconnue comme chiffrée');
  assert.ok(!env.includes('FICHIER_A'), 'le contenu clair n\'apparaît pas dans l\'enveloppe');
  assert.ok(!env.includes('"app":"alizeos"') || JSON.parse(env).app === 'alizeos', 'app présent, contenu chiffré');
  const back = await remote.decryptSave(env, 's3cret');
  assert.equal(back, json, 'aller-retour identique');
  const parsed = importSave(back);
  assert.equal(parsed.settings.userName, 'Alice');
  await assert.rejects(() => remote.decryptSave(env, 'mauvais'), /incorrect/i);
  // enveloppe non chiffrée -> renvoyée telle quelle
  assert.equal(await remote.decryptSave(json, 'x'), json);
  assert.ok(!remote.isEncryptedPayload(json));
  // altération du ciphertext -> erreur
  const e = JSON.parse(env);
  e.ct = e.ct.slice(0, -4) + 'AAAA';
  await assert.rejects(() => remote.decryptSave(JSON.stringify(e), 's3cret'), /incorrect/i);
  // sans mot de passe -> code ENC_PASSWORD_REQUIRED
  await assert.rejects(() => remote.decryptSave(env, ''), (err) => err.code === 'ENC_PASSWORD_REQUIRED');
});

test('remote : payloadSavedAt lit la date sans déchiffrer', async () => {
  const json = makeSave('X', 'A');
  assert.equal(remote.payloadSavedAt(json), '2026-12-04T10:00:00.000Z');
  const env = await remote.encryptSave(json, 'pw');
  assert.equal(remote.payloadSavedAt(env), '2026-12-04T10:00:00.000Z', 'savedAt en clair dans l\'enveloppe');
  assert.equal(remote.payloadSavedAt('pas du json'), null);
});

test('remote : remotePush chiffre si mot de passe, gist privé, puis remoteLogin lit tout', async () => {
  __ls.clear();
  const state = { gists: [], content: null };
  const f = mockFetch(state);
  const json = makeSave('FICHIER_SYNC', 'AliceDist');
  // push chiffré (crée le gist)
  const pushed = await remote.remotePush({ token: TOKEN, gistId: null, saveJson: json, password: 's3cret', fetchImpl: f });
  assert.equal(pushed.id, GIST_ID);
  assert.equal(pushed.enc, true);
  assert.ok(remote.isEncryptedPayload(state.content), 'contenu du gist chiffré');
  // meta sans déchiffrer
  const meta = await remote.remotePullMeta({ token: TOKEN, gistId: GIST_ID, fetchImpl: f });
  assert.equal(meta.enc, true);
  assert.equal(meta.savedAt, '2026-12-04T10:00:00.000Z');
  // login depuis un autre appareil (détection auto du gist + déchiffrement)
  const login = await remote.remoteLogin({ token: TOKEN, gistId: '', password: 's3cret', fetchImpl: f });
  assert.equal(login.gistId, GIST_ID, 'gist auto-détecté');
  assert.equal(login.enc, true);
  assert.equal(login.userName, 'AliceDist');
  assert.equal(login.saveJson, json);
  // mauvais mot de passe -> erreur claire
  await assert.rejects(() => remote.remoteLogin({ token: TOKEN, password: 'nope', fetchImpl: f }), /incorrect/i);
  // chiffré sans mot de passe -> code dédié
  await assert.rejects(() => remote.remoteLogin({ token: TOKEN, fetchImpl: f }), (err) => err.code === 'ENC_PASSWORD_REQUIRED');
  // push en clair (sans mot de passe)
  const state2 = { gists: [{ id: GIST_ID, html_url: 'u', updated_at: 't', description: 'Aliz-OS — sauvegarde de compte (privée)', files: { 'alizeos.json': {} } }], content: null };
  const f2 = mockFetch(state2);
  await remote.remotePush({ token: TOKEN, gistId: GIST_ID, saveJson: json, password: null, fetchImpl: f2 });
  assert.ok(!remote.isEncryptedPayload(state2.content), 'gist en clair si pas de mot de passe');
  const login2 = await remote.remoteLogin({ token: TOKEN, gistId: GIST_ID, fetchImpl: f2 });
  assert.equal(login2.enc, false);
  assert.equal(login2.saveJson, json);
});

test('remote : login sans gist trouvé -> erreur claire ; token invalide -> erreur claire', async () => {
  const f = mockFetch({ gists: [], content: null });
  await assert.rejects(() => remote.remoteLogin({ token: TOKEN, fetchImpl: f }), /Aucun gist/i);
  await assert.rejects(() => remote.remoteLogin({ token: 'mauvais', fetchImpl: f }), /token invalide/i);
  await assert.rejects(() => remote.remotePush({ token: 'mauvais', saveJson: '{}', fetchImpl: f }), /token invalide/i);
});

test('remote : ghUser renvoie le login GitHub', async () => {
  const f = mockFetch({ gists: [], content: null });
  assert.equal(await remote.ghUser(TOKEN, f), 'alice-gh');
});

test('accounts : sanitizeAccount conserve `remote`, updateAccount fusionne, champs nettoyés', () => {
  __ls.clear();
  const a = accounts.createAccount('Dist', null);
  const upd = accounts.updateAccount(a.id, {
    remote: { gistId: GIST_ID, enc: true, token: TOKEN, pw: 's3cret', autoSync: true, lastSync: '2026-12-04T10:00:00Z', lastError: '', hack: '<script>' }
  });
  assert.equal(upd.remote.gistId, GIST_ID);
  assert.equal(upd.remote.enc, true);
  assert.equal(upd.remote.token, TOKEN);
  assert.ok(!('hack' in upd.remote), 'champs inconnus rejetés');
  // gistId invalide -> remote ignoré
  const upd2 = accounts.updateAccount(a.id, { remote: { gistId: 'xyz!!', enc: true } });
  assert.equal(upd2.remote, undefined, 'remote invalide supprimé');
  // remote undefined -> détaché
  accounts.updateAccount(a.id, { remote: { gistId: GIST_ID, enc: false, autoSync: true } });
  assert.ok(accounts.getAccount(a.id).remote);
  accounts.updateAccount(a.id, { remote: undefined });
  assert.equal(accounts.getAccount(a.id).remote, undefined);
  // sanitizeAccount seul
  const s = accounts.sanitizeAccount({ id: a.id, name: 'Dist', remote: { gistId: GIST_ID, enc: true, token: 't', pw: '', autoSync: false } });
  assert.equal(s.remote.autoSync, false);
  assert.equal(accounts.sanitizeAccount({ id: a.id, name: 'Dist', remote: { gistId: '!!' } }).remote, undefined);
});

test('v1.16.0 : wiring — remote.js, modale de login au lock, autosync dans main, panneau synchro dans settings', async () => {
  const rem = await readFile(join(ROOT, 'src/core/remote.js'), 'utf8');
  assert.ok(rem.includes('AES-GCM') && rem.includes('PBKDF2'), 'chiffrement AES-GCM/PBKDF2');
  assert.ok(rem.includes('export async function remoteLogin') && rem.includes('export async function remotePush'), 'login/push distants');
  const boot = await readFile(join(ROOT, 'src/ui/boot.js'), 'utf8');
  assert.ok(boot.includes('lock-remote-btn') && boot.includes('onRemoteLogin') && boot.includes('showRemoteLogin'), 'modale de connexion distante au verrouillage');
  const main = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(main.includes('ctx.remoteLogin') && main.includes('remotePullOnBoot') && main.includes('scheduleRemotePush'), 'login + synchro auto (push différé, pull au boot)');
  const set = await readFile(join(ROOT, 'src/apps/settings.js'), 'utf8');
  assert.ok(set.includes('st-remote-box') && set.includes('st-rsync-push') && set.includes('st-rsync-pull') && set.includes('st-gh-pw'), 'panneau synchro + chiffrement manuel');
  const css = await readFile(join(ROOT, 'styles/base.css'), 'utf8');
  assert.ok(css.includes('.lock-remote'), 'styles modale lock');
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('remote.js?v=1.18.0'), 'remote.js dans l\'import map cache-busté');
});

test('v1.17.0 : code de pairage ALIZ1.… — encode/décode, pré-remplissage au lock, login sans token (gist public)', async () => {
  // encode/décode aller-retour (mdp avec accents/emoji)
  const code = remote.encodePairing({ gistId: GIST_ID, password: 's3cret é🔐', token: TOKEN, name: 'Alice Dist' });
  assert.ok(code.startsWith('ALIZ1.'), 'préfixe ALIZ1.');
  const d = remote.decodePairing(code);
  assert.equal(d.gistId, GIST_ID);
  assert.equal(d.password, 's3cret é🔐');
  assert.equal(d.token, TOKEN);
  assert.equal(d.name, 'Alice Dist');
  assert.equal(remote.decodePairing('ALIZ1.!!!pas-base64!!!'), null, 'code invalide -> null');
  assert.equal(remote.decodePairing('autre chose'), null, 'mauvais préfixe -> null');
  assert.equal(remote.decodePairing('ALIZ1.' + Buffer.from('{"g":"!!"}').toString('base64')), null, 'gist invalide -> null');
  assert.throws(() => remote.encodePairing({ gistId: 'xxx' }), /invalide/i);

  // login avec UNIQUEMENT le code (pas de token passé explicitement) : lecture publique du gist
  const json = makeSave('FICHIER_PAIR', 'AlicePair');
  const env = await remote.encryptSave(json, 'pw-pair');
  const state = { gists: [], content: env, publicGist: true };
  const fPub = async (url, opts = {}) => {
    const u = String(url);
    const auth = opts.headers && opts.headers.Authorization;
    const jsonResp = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
    if (u.includes('/gists/') && !auth) {
      if (!state.publicGist) return jsonResp({ message: 'Not Found' }, 404);
      return jsonResp({ id: GIST_ID, html_url: 'u', updated_at: 't', files: { 'alizeos.json': { content: state.content } } });
    }
    return jsonResp({ message: 'no mock' }, 500);
  };
  const pairCode = remote.encodePairing({ gistId: GIST_ID, password: 'pw-pair', token: '', name: '' });
  const login = await remote.remoteLogin({ code: pairCode, fetchImpl: fPub });
  assert.equal(login.gistId, GIST_ID);
  assert.equal(login.enc, true);
  assert.equal(login.userName, 'AlicePair');
  assert.equal(login.saveJson, json);

  // gist privé + pas de token -> erreur claire demandant le token
  state.publicGist = false;
  await assert.rejects(() => remote.remoteLogin({ code: pairCode, fetchImpl: fPub }), /token GitHub/i);

  // login avec code + token explicite prioritaire (gist privé, lecture authentifiée)
  const fPriv = async (url, opts = {}) => {
    const jsonResp = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
    if (String(url).includes('/gists/')) return jsonResp({ id: GIST_ID, html_url: 'u', updated_at: 't', files: { 'alizeos.json': { content: state.content } } });
    return jsonResp({ message: 'x' }, 500);
  };
  const login2 = await remote.remoteLogin({ code: pairCode, token: TOKEN, fetchImpl: fPriv });
  assert.equal(login2.saveJson, json, 'code + token : lecture authentifiée OK');

  // le champ « code » accepte aussi un ID de gist nu ou une URL gist.github.com/…/<id>
  const login3 = await remote.remoteLogin({ code: GIST_ID, password: 'pw-pair', fetchImpl: fPriv });
  assert.equal(login3.saveJson, json, 'ID de gist nu dans le champ code');
  const login4 = await remote.remoteLogin({ code: 'https://gist.github.com/alice-gh/' + GIST_ID, password: 'pw-pair', fetchImpl: fPriv });
  assert.equal(login4.saveJson, json, 'URL de gist dans le champ code');

  // wiring v1.17.0
  const boot = await readFile(join(ROOT, 'src/ui/boot.js'), 'utf8');
  assert.ok(boot.includes('lr-code') && boot.includes('decodePairing') && boot.includes('lr-adv'), 'champ code unique + auto-remplissage + options avancées repliées');
  const set = await readFile(join(ROOT, 'src/apps/settings.js'), 'utf8');
  assert.ok(set.includes('st-pair-code') && set.includes('st-gh-pair') && set.includes('encodePairing'), 'génération du code de pairage dans Paramètres');
  const rem = await readFile(join(ROOT, 'src/core/remote.js'), 'utf8');
  assert.ok(rem.includes("PAIRING_PREFIX = 'ALIZ1.'") && rem.includes('gistPullPublic'), 'encode/decode + lecture publique sans token');
});
