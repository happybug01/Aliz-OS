const KEY = 'alizeos:autosave:v1';

function ls() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadAutosave() {
  const store = ls();
  if (!store) return null;
  try {
    return store.getItem(KEY);
  } catch {
    return null;
  }
}

export function writeAutosave(json) {
  const store = ls();
  if (!store) return false;
  try {
    store.setItem(KEY, json);
    return true;
  } catch {
    return false;
  }
}

export function clearAutosave() {
  const store = ls();
  if (!store) return;
  try {
    store.removeItem(KEY);
  } catch {
    /* quota ou mode privé : on ignore */
  }
}

export const AUTOSAVE_KEY = KEY;
