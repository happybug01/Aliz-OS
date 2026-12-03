export const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';

export const LANGS = Object.freeze([
  { code: 'auto', label: 'Auto-détecter' },
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'Anglais' },
  { code: 'es', label: 'Espagnol' },
  { code: 'de', label: 'Allemand' },
  { code: 'it', label: 'Italien' },
  { code: 'pt', label: 'Portugais' },
  { code: 'nl', label: 'Néerlandais' },
  { code: 'ru', label: 'Russe' },
  { code: 'ar', label: 'Arabe' },
  { code: 'ja', label: 'Japonais' },
  { code: 'zh-CN', label: 'Chinois' },
  { code: 'ko', label: 'Coréen' },
  { code: 'tr', label: 'Turc' }
]);

export function isValidLang(code) {
  return LANGS.some((l) => l.code === code);
}

export function langLabel(code) {
  const l = LANGS.find((x) => x.code === code);
  return l ? l.label : code;
}

export function buildUrl(text, from, to) {
  if (!isValidLang(from) || !isValidLang(to)) throw new Error('Langue inconnue');
  const pair = from === 'auto' ? `auto|${to}` : `${from}|${to}`;
  return `${MYMEMORY_URL}?q=${encodeURIComponent(String(text))}&langpair=${encodeURIComponent(pair)}`;
}

export function parseMyMemory(json) {
  if (!json || typeof json !== 'object') throw new Error('Réponse invalide');
  if (json.responseStatus && Number(json.responseStatus) !== 200) {
    throw new Error(`Traduction refusée (${json.responseStatus})`);
  }
  const data = json.responseData || {};
  const text = String(data.translatedText || '');
  if (!text) throw new Error('Traduction vide');
  return { text, detected: data.detectedLanguage ? String(data.detectedLanguage.language || '') : '' };
}
