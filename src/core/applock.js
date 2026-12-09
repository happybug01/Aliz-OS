// Aliz-OS v1.22.0 — verrouillage d'applications par code PIN (app lock).
// Pur : testable en Node (la vérification du PIN réutilise core/pin.js).

import { verifyPin, isValidPin } from './pin.js';

export function sanitizeLockedApps(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const id of list) {
    if (typeof id === 'string' && /^[a-z0-9_-]{1,60}$/i.test(id) && !out.includes(id)) out.push(id);
  }
  return out.slice(0, 100);
}

export function isAppLocked(settings, appId) {
  const locked = settings && Array.isArray(settings.lockedApps) ? settings.lockedApps : [];
  return locked.includes(appId);
}

// Vérifie un PIN saisi contre le PIN global des réglages.
export function checkAppLockPin(settings, pin) {
  if (!settings || !settings.pinEnabled || !settings.pinHash || !settings.pinSalt) {
    return { ok: false, reason: 'NO_PIN' };
  }
  if (typeof pin !== 'string' || !isValidPin(pin)) return { ok: false, reason: 'BAD_FORMAT' };
  return verifyPin(pin, settings.pinSalt, settings.pinHash) ? { ok: true } : { ok: false, reason: 'WRONG_PIN' };
}

export function toggleAppLock(settings, appId) {
  const locked = sanitizeLockedApps(settings.lockedApps);
  const i = locked.indexOf(appId);
  if (i >= 0) locked.splice(i, 1); else locked.push(appId);
  return locked;
}
