const MOD_ORDER = ['Ctrl', 'Alt', 'Shift', 'Meta'];

export function normalizeCombo(combo) {
  const parts = String(combo).split('+').map((p) => p.trim()).filter(Boolean);
  const mods = new Set();
  let key = '';
  for (const p of parts) {
    const c = p[0].toUpperCase() + p.slice(1).toLowerCase();
    if (c === 'Ctrl' || c === 'Control') mods.add('Ctrl');
    else if (c === 'Alt' || c === 'Option') mods.add('Alt');
    else if (c === 'Shift') mods.add('Shift');
    else if (c === 'Meta' || c === 'Cmd' || c === 'Super' || c === 'Win') mods.add('Meta');
    else key = p.length === 1 ? p.toUpperCase() : (/^[A-Za-z]+$/.test(p) && /[A-Z]/.test(p.slice(1)) ? p : c);
  }
  if (!key) return null;
  return [...MOD_ORDER.filter((m) => mods.has(m)), key].join('+');
}

export function eventToCombo(ev) {
  const key = ev.key.length === 1 ? ev.key.toUpperCase() : ev.key;
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(ev.key)) return null;
  return normalizeCombo(`${ev.ctrlKey ? 'Ctrl+' : ''}${ev.altKey ? 'Alt+' : ''}${ev.shiftKey ? 'Shift+' : ''}${ev.metaKey ? 'Meta+' : ''}${key}`);
}

export function matches(ev, combo) {
  const target = normalizeCombo(combo);
  if (!target) return false;
  return eventToCombo(ev) === target;
}

export const SHORTCUTS = Object.freeze({
  'Ctrl+Space': { id: 'startmenu', desc: 'Ouvrir / fermer le menu Démarrer' },
  'Ctrl+K': { id: 'spotlight', desc: 'Recherche universelle' },
  'Alt+Tab': { id: 'alt-tab', desc: 'Fenêtre suivante' },
  'Alt+Shift+Tab': { id: 'alt-tab-back', desc: 'Fenêtre précédente' },
  'Ctrl+W': { id: 'close-window', desc: 'Fermer la fenêtre active' },
  'Ctrl+Shift+ArrowLeft': { id: 'snap-left', desc: 'Aimanter la fenêtre à gauche' },
  'Ctrl+Shift+ArrowRight': { id: 'snap-right', desc: 'Aimanter la fenêtre à droite' },
  'Ctrl+Shift+ArrowUp': { id: 'snap-max', desc: 'Aimanter la fenêtre en plein écran' },
  'Ctrl+1': { id: 'desktop-1', desc: 'Bureau virtuel 1' },
  'Ctrl+2': { id: 'desktop-2', desc: 'Bureau virtuel 2' },
  'Ctrl+3': { id: 'desktop-3', desc: 'Bureau virtuel 3' },
  'Ctrl+4': { id: 'desktop-4', desc: 'Bureau virtuel 4' },
  'Ctrl+Shift+N': { id: 'new-notepad', desc: 'Nouveau document Bloc-notes' },
  'Ctrl+Alt+S': { id: 'save', desc: 'Télécharger la sauvegarde .alizeos.json' }
});

export function shortcutList() {
  return Object.entries(SHORTCUTS).map(([combo, s]) => ({ combo, ...s }));
}
