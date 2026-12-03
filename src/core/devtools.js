const te = new TextEncoder();
const td = new TextDecoder();

export function b64Encode(str) {
  const bytes = te.encode(String(str));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export function b64Decode(b64) {
  const bin = atob(String(b64).trim());
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return td.decode(bytes);
}

export function urlEncode(s) {
  return encodeURIComponent(String(s));
}

export function urlDecode(s) {
  try {
    return decodeURIComponent(String(s));
  } catch {
    throw new Error('URL invalide');
  }
}

export function jsonFormat(s) {
  const parsed = JSON.parse(String(s));
  return JSON.stringify(parsed, null, 2);
}

export function tsToDate(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n)) throw new Error('Timestamp invalide');
  return new Date(n).toISOString();
}

export function dateToTs(iso) {
  const t = Date.parse(String(iso));
  if (Number.isNaN(t)) throw new Error('Date invalide');
  return t;
}

export function uuid() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', te.encode(String(text)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function diffLines(a, b) {
  const la = String(a ?? '').split('\n');
  const lb = String(b ?? '').split('\n');
  const max = 4000;
  const A = la.slice(0, max);
  const B = lb.slice(0, max);
  const n = A.length;
  const m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push({ type: 'same', text: A[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', text: A[i] }); i++; }
    else { out.push({ type: 'add', text: B[j] }); j++; }
  }
  while (i < n) { out.push({ type: 'del', text: A[i++] }); }
  while (j < m) { out.push({ type: 'add', text: B[j++] }); }
  return out;
}
