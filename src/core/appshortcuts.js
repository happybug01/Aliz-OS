// Aliz-OS v1.22.0 — raccourcis clavier personnalisés vers des applications.
// Pur : testable en Node.

const MODS = ['ctrl', 'alt', 'shift', 'meta'];
const KEY_RE = /^[a-z0-9]$/i;

// "Ctrl+Alt+C" -> { ctrl:true, alt:true, shift:false, meta:false, key:'c' }
export function parseCombo(str) {
  if (typeof str !== 'string') return null;
  const parts = str.split('+').map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (parts.length < 2) return null;
  const combo = { ctrl: false, alt: false, shift: false, meta: false, key: '' };
  for (const p of parts) {
    if (MODS.includes(p)) combo[p] = true;
    else if (KEY_RE.test(p)) {
      if (combo.key) return null;
      combo.key = p.toLowerCase();
    } else if (p === 'space') {
      if (combo.key) return null;
      combo.key = ' ';
    } else {
      return null;
    }
  }
  if (!combo.key) return null;
  if (!combo.ctrl && !combo.alt && !combo.meta) return null; // au moins un modificateur
  return combo;
}

export function formatCombo(combo) {
  if (!combo || !combo.key) return '';
  const parts = [];
  if (combo.ctrl) parts.push('Ctrl');
  if (combo.alt) parts.push('Alt');
  if (combo.shift) parts.push('Shift');
  if (combo.meta) parts.push('Meta');
  parts.push(combo.key === ' ' ? 'Espace' : combo.key.toUpperCase());
  return parts.join('+');
}

// Un raccourci perso ne doit pas entrer en conflit avec les raccourcis globaux de l'OS.
import { SHORTCUTS } from './shortcuts.js';

export function conflictsWithGlobal(combo) {
  const fmt = formatCombo(combo).toLowerCase();
  return Object.keys(SHORTCUTS).some((k) => k.toLowerCase() === fmt);
}

export function eventMatchesCombo(ev, combo) {
  if (!combo || !combo.key) return false;
  const key = ev.key === ' ' ? ' ' : (ev.key || '').toLowerCase();
  return key === combo.key
    && !!ev.ctrlKey === !!combo.ctrl
    && !!ev.altKey === !!combo.alt
    && !!ev.shiftKey === !!combo.shift
    && !!ev.metaKey === !!combo.meta;
}

// map { "Ctrl+Alt+C": "calculator" } -> nettoyé, sans conflits internes ni globaux
export function sanitizeAppShortcuts(map, validAppIds = null) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
  const out = {};
  const usedCombos = new Set();
  const ids = validAppIds ? new Set(validAppIds) : null;
  for (const [comboStr, appId] of Object.entries(map)) {
    const combo = parseCombo(comboStr);
    if (!combo) continue;
    if (typeof appId !== 'string' || (ids && !ids.has(appId))) continue;
    const fmt = formatCombo(combo);
    if (usedCombos.has(fmt.toLowerCase())) continue;
    if (conflictsWithGlobal(combo)) continue;
    usedCombos.add(fmt.toLowerCase());
    out[fmt] = appId;
  }
  return out;
}

export function findShortcutForEvent(map, ev) {
  if (!map) return null;
  for (const [comboStr, appId] of Object.entries(map)) {
    const combo = parseCombo(comboStr);
    if (combo && eventMatchesCombo(ev, combo)) return { appId, combo: formatCombo(combo) };
  }
  return null;
}
