export class SettingsError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SettingsError';
    this.code = code;
  }
}

export const THEMES = [
  { id: 'sombre', label: 'Sombre' },
  { id: 'clair', label: 'Clair' }
];

export const WALLPAPERS = [
  { id: 'alize', label: 'Alizé', className: 'wp-alize' },
  { id: 'sunset', label: 'Coucher de soleil', className: 'wp-sunset' },
  { id: 'ocean', label: 'Océan', className: 'wp-ocean' },
  { id: 'forest', label: 'Forêt', className: 'wp-forest' },
  { id: 'candy', label: 'Bonbon', className: 'wp-candy' },
  { id: 'mono', label: 'Minuit', className: 'wp-mono' }
];

export const ACCENTS = ['#7c6cff', '#22d3ee', '#f472b6', '#34d399', '#fbbf24', '#fb7185'];

export const DEFAULT_SETTINGS = Object.freeze({
  userName: 'Invité',
  theme: 'sombre',
  wallpaper: 'alize',
  accent: '#7c6cff',
  autosave: true,
  clock24h: true
});

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 40;

export function isValidTheme(v) {
  return THEMES.some((t) => t.id === v);
}

export function isValidWallpaper(v) {
  return WALLPAPERS.some((w) => w.id === v);
}

export function sanitizeSettings(input) {
  const out = { ...DEFAULT_SETTINGS };
  if (!input || typeof input !== 'object') return out;
  if (isNonEmptyString(input.userName)) out.userName = input.userName.trim();
  if (isValidTheme(input.theme)) out.theme = input.theme;
  if (isValidWallpaper(input.wallpaper)) out.wallpaper = input.wallpaper;
  if (typeof input.accent === 'string' && ACCENTS.includes(input.accent)) out.accent = input.accent;
  if (typeof input.autosave === 'boolean') out.autosave = input.autosave;
  if (typeof input.clock24h === 'boolean') out.clock24h = input.clock24h;
  return out;
}

export function createSettings(overrides = {}) {
  return sanitizeSettings(overrides);
}

export function setSetting(settings, key, value) {
  const next = sanitizeSettings({ ...settings, [key]: value });
  if (!(key in DEFAULT_SETTINGS)) {
    throw new SettingsError('CLE_INCONNUE', `Réglage inconnu : ${key}`);
  }
  if (JSON.stringify(settings[key]) === JSON.stringify(next[key]) && key in settings) {
    return settings;
  }
  Object.assign(settings, next);
  return settings;
}

export function getWallpaper(id) {
  return WALLPAPERS.find((w) => w.id === id) || WALLPAPERS[0];
}

export function formatClock(date, clock24h = true) {
  const h = clock24h ? date.getHours() : ((date.getHours() + 11) % 12) + 1;
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  const suffix = clock24h ? '' : date.getHours() < 12 ? 'AM' : 'PM';
  return `${String(h).padStart(2, '0')}:${m}:${s}${suffix}`;
}

export function formatDateLong(date) {
  return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}
