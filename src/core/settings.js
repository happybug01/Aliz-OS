import { sanitizeBookmarks } from './browser.js';
import { sanitizeRecent } from './recent.js';
// v1.22.0
import { sanitizeWidgets, sanitizeStickies, sanitizeIconPositions, defaultWidgets } from './deskitems.js';
import { sanitizeLockedApps } from './applock.js';
import { sanitizeAppShortcuts } from './appshortcuts.js';
import { sanitizeAlarms } from './alarms.js';
import { sanitizeUsage } from './usage.js';

export class SettingsError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SettingsError';
    this.code = code;
  }
}

export const THEMES = [
  { id: 'sombre', label: 'Sombre (forcé)' }
];

export const WALLPAPERS = [
  { id: 'alize', label: 'Aliz-OS', className: 'wp-alize' },
  { id: 'sunset', label: 'Coucher de soleil', className: 'wp-sunset' },
  { id: 'ocean', label: 'Océan', className: 'wp-ocean' },
  { id: 'forest', label: 'Forêt', className: 'wp-forest' },
  { id: 'candy', label: 'Bonbon', className: 'wp-candy' },
  { id: 'mono', label: 'Minuit', className: 'wp-mono' },
  { id: 'custom', label: 'Personnalisé', className: 'wp-custom' }
];

export const ACCENTS = ['#7c6cff', '#22d3ee', '#f472b6', '#34d399', '#fbbf24', '#fb7185'];

export const UI_SCALES = [0.9, 1, 1.1, 1.25];
export const DEVICE_MODES = ['auto', 'pc', 'mobile'];

export const DEFAULT_SETTINGS = Object.freeze({
  userName: 'Invité',
  theme: 'sombre',
  wallpaper: 'alize',
  accent: '#7c6cff',
  autosave: true,
  clock24h: true,
  uiScale: 1,
  deviceMode: 'auto',
  dnd: false,
  pinEnabled: false,
  pinSalt: '',
  pinHash: '',
  bookmarks: [],
  recentFiles: [],
  customWallpaper: '',
  blockedMode: 'reader',
  // v1.22.0
  lockedApps: [],
  appShortcuts: {},
  widgets: null,      // null = widgets par défaut au premier rendu
  stickies: [],
  iconPositions: {},
  alarms: [],
  usage: null         // null = createUsage() au premier usage
});

export const BLOCKED_MODES = [
  { id: 'reader', label: 'Lecteur dans l\'OS' },
  { id: 'tab', label: 'Nouvel onglet' },
  { id: 'ask', label: 'Demander' }
];

export function isValidBlockedMode(v) {
  return BLOCKED_MODES.some((m) => m.id === v);
}

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 40;

export function isValidTheme(v) {
  return THEMES.some((t) => t.id === v);
}

export function isValidWallpaper(v) {
  return WALLPAPERS.some((w) => w.id === v);
}

export function resolveTheme(settings, date = new Date()) {
  return 'sombre';
}

export function sanitizeSettings(input) {
  const out = { ...DEFAULT_SETTINGS, bookmarks: [], recentFiles: [] };
  if (!input || typeof input !== 'object') return out;
  if (isNonEmptyString(input.userName)) out.userName = input.userName.trim();
  if (isValidTheme(input.theme)) out.theme = input.theme;
  if (isValidWallpaper(input.wallpaper)) out.wallpaper = input.wallpaper;
  if (typeof input.accent === 'string' && ACCENTS.includes(input.accent)) out.accent = input.accent;
  if (typeof input.autosave === 'boolean') out.autosave = input.autosave;
  if (typeof input.clock24h === 'boolean') out.clock24h = input.clock24h;
  if (UI_SCALES.includes(input.uiScale)) out.uiScale = input.uiScale;
  if (DEVICE_MODES.includes(input.deviceMode)) out.deviceMode = input.deviceMode;
  if (typeof input.dnd === 'boolean') out.dnd = input.dnd;
  if (typeof input.pinEnabled === 'boolean') out.pinEnabled = input.pinEnabled;
  if (typeof input.pinSalt === 'string' && input.pinSalt.length <= 64) out.pinSalt = input.pinSalt;
  if (typeof input.pinHash === 'string' && /^[0-9a-f]{32}$/.test(input.pinHash)) out.pinHash = input.pinHash;
  out.bookmarks = sanitizeBookmarks(input.bookmarks);
  out.recentFiles = sanitizeRecent(input.recentFiles);
  if (typeof input.customWallpaper === 'string' && input.customWallpaper.startsWith('data:image/') && input.customWallpaper.length < 400000) {
    out.customWallpaper = input.customWallpaper;
  }
  if (isValidBlockedMode(input.blockedMode)) out.blockedMode = input.blockedMode;
  // v1.22.0
  out.lockedApps = sanitizeLockedApps(input.lockedApps);
  out.appShortcuts = sanitizeAppShortcuts(input.appShortcuts, null);
  out.widgets = input.widgets == null ? null : sanitizeWidgets(input.widgets);
  out.stickies = sanitizeStickies(input.stickies);
  out.iconPositions = sanitizeIconPositions(input.iconPositions);
  out.alarms = sanitizeAlarms(input.alarms);
  out.usage = input.usage == null ? null : sanitizeUsage(input.usage);
  return out;
}

export function createSettings(overrides = {}) {
  return sanitizeSettings(overrides);
}

export function setSetting(settings, key, value) {
  if (!(key in DEFAULT_SETTINGS)) {
    throw new SettingsError('CLE_INCONNUE', `Réglage inconnu : ${key}`);
  }
  const next = sanitizeSettings({ ...settings, [key]: value });
  Object.assign(settings, next);
  return settings;
}

export function getWallpaper(id) {
  return WALLPAPERS.find((w) => w.id === id) || WALLPAPERS[0];
}

// v1.22.0 : widgets effectifs (défaut si jamais définis)
export function effectiveWidgets(settings) {
  if (Array.isArray(settings.widgets) && settings.widgets.length > 0) return settings.widgets;
  if (Array.isArray(settings.widgets)) return settings.widgets; // liste vide choisie volontairement
  return defaultWidgets();
}

export function detectDeviceMode(pref, env = {}) {
  if (pref === 'pc' || pref === 'mobile') return pref;
  if (env.force) return env.force;
  const coarse = typeof env.pointerCoarse === 'boolean' ? env.pointerCoarse : false;
  const width = typeof env.width === 'number' ? env.width : 1280;
  return coarse || width < 820 ? 'mobile' : 'pc';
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

export function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}h ${p(m)}m ${p(sec)}s` : m > 0 ? `${m}m ${p(sec)}s` : `${sec}s`;
}
