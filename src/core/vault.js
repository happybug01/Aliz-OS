const te = new TextEncoder();
const td = new TextDecoder();

export function b64EncodeBuffer(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function b64DecodeToBuffer(b64) {
  const bin = atob(String(b64));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export const KDF_ITERATIONS = 150000;

export async function deriveKey(master, saltB64, subtle) {
  const sub = subtle || globalThis.crypto.subtle;
  const salt = b64DecodeToBuffer(saltB64);
  const base = await sub.importKey('raw', te.encode(String(master)), 'PBKDF2', false, ['deriveKey']);
  return sub.deriveKey(
    { name: 'PBKDF2', salt, iterations: KDF_ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptJson(master, obj, subtle) {
  const sub = subtle || globalThis.crypto.subtle;
  const salt = b64EncodeBuffer(globalThis.crypto.getRandomValues(new Uint8Array(16)));
  const iv = b64EncodeBuffer(globalThis.crypto.getRandomValues(new Uint8Array(12)));
  const key = await deriveKey(master, salt, sub);
  const ct = await sub.encrypt({ name: 'AES-GCM', iv: b64DecodeToBuffer(iv) }, key, te.encode(JSON.stringify(obj)));
  return { v: 1, alg: 'AES-256-GCM', kdf: `PBKDF2-SHA256-${KDF_ITERATIONS}`, salt, iv, data: b64EncodeBuffer(ct) };
}

export async function decryptJson(master, envelope, subtle) {
  if (!isVaultEnvelope(envelope)) throw new Error('Coffre invalide');
  const sub = subtle || globalThis.crypto.subtle;
  const key = await deriveKey(master, envelope.salt, sub);
  const pt = await sub.decrypt({ name: 'AES-GCM', iv: b64DecodeToBuffer(envelope.iv) }, key, b64DecodeToBuffer(envelope.data));
  return JSON.parse(td.decode(pt));
}

export function isVaultEnvelope(x) {
  return !!x && typeof x === 'object' && x.v === 1 && x.alg === 'AES-256-GCM' &&
    typeof x.salt === 'string' && typeof x.iv === 'string' && typeof x.data === 'string';
}

export function sanitizeEntries(list) {
  const arr = Array.isArray(list) ? list : [];
  const out = [];
  const seen = new Set();
  for (const e of arr) {
    if (!e || typeof e !== 'object') continue;
    const title = String(e.title || '').trim().slice(0, 120);
    const id = String(e.id || '');
    if (!title || !id || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      title,
      user: String(e.user || '').slice(0, 120),
      pass: String(e.pass || '').slice(0, 300),
      url: String(e.url || '').slice(0, 300),
      note: String(e.note || '').slice(0, 1000)
    });
  }
  return out.slice(0, 500);
}

let counter = 0;
export function nextEntryId(now = Date.now()) {
  counter = (counter + 1) % 1296;
  return `e${now.toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
}
