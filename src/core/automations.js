// Aliz-OS v1.23.0 — ⚡ Automatisations : moteur de règles « quand (déclencheur) → alors (actions) ».
// Pur : testable sous Node (les effets de bord passent par un ctx injecté).
//
// rule = {
//   id, name, enabled,
//   trigger: { type: 'app-opened'|'file-created'|'file-modified'|'file-deleted'|'alarm'|'daily'|'startup'|'manual',
//              appId?, path?, time? 'HH:MM' },
//   actions: [ { type: 'notify', text } | { type: 'open-app', appId } | { type: 'run-cmd', cmd }
//              | { type: 'move-file', from, to } | { type: 'copy-file', from, to }
//              | { type: 'save' } | { type: 'lock' } | { type: 'sound' } ]
// }
// event = { type, appId?, path?, at? (Date), label? }

export const TRIGGER_TYPES = Object.freeze([
  { id: 'startup', icon: '🚀', label: 'Au démarrage de l’OS' },
  { id: 'app-opened', icon: '📲', label: 'À l’ouverture d’une app…' },
  { id: 'file-created', icon: '📄', label: 'Quand un fichier est créé…' },
  { id: 'file-modified', icon: '✏️', label: 'Quand un fichier est modifié…' },
  { id: 'file-deleted', icon: '🗑️', label: 'Quand un fichier est supprimé…' },
  { id: 'alarm', icon: '⏰', label: 'Quand une alarme sonne…' },
  { id: 'daily', icon: '🌅', label: 'Tous les jours à…' },
  { id: 'manual', icon: '▶️', label: 'Lancement manuel (bouton Tester)' }
]);

export const ACTION_TYPES = Object.freeze([
  { id: 'notify', icon: '🔔', label: 'Afficher une notification' },
  { id: 'open-app', icon: '📲', label: 'Ouvrir une application' },
  { id: 'run-cmd', icon: '⌨️', label: 'Exécuter une commande terminal' },
  { id: 'move-file', icon: '📦', label: 'Déplacer un fichier' },
  { id: 'copy-file', icon: '🗂️', label: 'Copier un fichier' },
  { id: 'save', icon: '💾', label: 'Télécharger la sauvegarde .alizeos.json' },
  { id: 'lock', icon: '🔒', label: 'Verrouiller la session' },
  { id: 'sound', icon: '🔊', label: 'Jouer un son' }
]);

let seq = 0;
export function nextRuleId() {
  seq += 1;
  return `rule-${Date.now().toString(36)}-${seq.toString(36)}`;
}

export function sanitizeTrigger(t) {
  if (!t || typeof t !== 'object') return null;
  const type = TRIGGER_TYPES.find((x) => x.id === t.type);
  if (!type) return null;
  const out = { type: type.id };
  if (typeof t.appId === 'string' && /^[a-z0-9_-]{1,60}$/i.test(t.appId)) out.appId = t.appId;
  if (typeof t.path === 'string' && t.path.startsWith('/') && t.path.length <= 300) out.path = t.path;
  if (typeof t.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)) out.time = t.time;
  return out;
}

export function sanitizeAction(a) {
  if (!a || typeof a !== 'object') return null;
  const type = ACTION_TYPES.find((x) => x.id === a.type);
  if (!type) return null;
  const out = { type: type.id };
  if (typeof a.text === 'string') out.text = a.text.slice(0, 300);
  if (typeof a.appId === 'string' && /^[a-z0-9_-]{1,60}$/i.test(a.appId)) out.appId = a.appId;
  if (typeof a.cmd === 'string') out.cmd = a.cmd.slice(0, 300);
  if (typeof a.from === 'string' && a.from.startsWith('/')) out.from = a.from.slice(0, 300);
  if (typeof a.to === 'string' && a.to.startsWith('/')) out.to = a.to.slice(0, 300);
  // validation par type
  switch (out.type) {
    case 'notify': if (!out.text) return null; break;
    case 'open-app': if (!out.appId) return null; break;
    case 'run-cmd': if (!out.cmd) return null; break;
    case 'move-file': case 'copy-file': if (!out.from || !out.to) return null; break;
    default: break;
  }
  return out;
}

export function sanitizeRule(r) {
  if (!r || typeof r !== 'object') return null;
  const trigger = sanitizeTrigger(r.trigger);
  if (!trigger) return null;
  const actions = Array.isArray(r.actions) ? r.actions.map(sanitizeAction).filter(Boolean).slice(0, 10) : [];
  if (!actions.length) return null;
  return {
    id: typeof r.id === 'string' && /^[a-z0-9-]{2,40}$/i.test(r.id) ? r.id : nextRuleId(),
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 80) : 'Règle sans nom',
    enabled: r.enabled !== false,
    trigger,
    actions,
    lastDaily: typeof r.lastDaily === 'string' && /^\d+-\d+-\d+$/.test(r.lastDaily) ? r.lastDaily : undefined
  };
}

// Marque une règle « daily » comme déclenchée ce jour-là (à persister par l'appelant).
export function markDaily(rule, at = new Date()) {
  rule.lastDaily = `${at.getFullYear()}-${at.getMonth()}-${at.getDate()}`;
  return rule;
}

export function sanitizeRules(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const r of list) {
    const s = sanitizeRule(r);
    if (s && !seen.has(s.id)) { seen.add(s.id); out.push(s); }
  }
  return out.slice(0, 50);
}

// Un événement correspond-il au déclencheur d'une règle ?
export function matchTrigger(rule, event) {
  if (!rule || !event || rule.enabled === false) return false;
  const t = rule.trigger;
  if (t.type !== event.type) return false;
  if (t.type === 'app-opened' && t.appId && t.appId !== event.appId) return false;
  if (['file-created', 'file-modified', 'file-deleted'].includes(t.type)) {
    if (t.path) {
      const p = String(event.path || '');
      if (t.path.endsWith('/') ? !p.startsWith(t.path) : p !== t.path) return false;
    }
  }
  if (t.type === 'daily' && t.time) {
    const at = event.at instanceof Date ? event.at : new Date();
    const hhmm = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
    if (hhmm !== t.time) return false;
    // pas deux fois le même jour (persisté dans la règle)
    const dayKey = `${at.getFullYear()}-${at.getMonth()}-${at.getDate()}`;
    if (rule.lastDaily === dayKey) return false;
  }
  if (t.type === 'alarm' && event.label && t.path && event.label !== t.path) return false;
  return true;
}

// Règles déclenchées par un événement.
export function rulesForEvent(rules, event) {
  return (rules || []).filter((r) => matchTrigger(r, event));
}

// Exécute les actions d'une règle via le ctx (effets de bord injectés).
// ctx = { notify, openApp, runCmd, moveFile, copyFile, save, lock, sound, vfs, settings, now() }
// Retourne [{ action, ok, detail? }]
export async function runActions(rule, ctx) {
  const results = [];
  for (const a of rule.actions) {
    try {
      switch (a.type) {
        case 'notify':
          ctx.notify?.(a.text, 'info', 6000);
          results.push({ action: a, ok: true });
          break;
        case 'open-app':
          ctx.openApp?.(a.appId);
          results.push({ action: a, ok: true });
          break;
        case 'run-cmd': {
          const out = await ctx.runCmd?.(a.cmd);
          results.push({ action: a, ok: true, detail: typeof out === 'string' ? out.slice(0, 200) : '' });
          break;
        }
        case 'move-file': {
          const ok = ctx.moveFile?.(a.from, a.to);
          results.push({ action: a, ok: !!ok });
          break;
        }
        case 'copy-file': {
          const ok = ctx.copyFile?.(a.from, a.to);
          results.push({ action: a, ok: !!ok });
          break;
        }
        case 'save':
          await ctx.save?.();
          results.push({ action: a, ok: true });
          break;
        case 'lock':
          ctx.lock?.();
          results.push({ action: a, ok: true });
          break;
        case 'sound':
          ctx.sound?.();
          results.push({ action: a, ok: true });
          break;
        default:
          results.push({ action: a, ok: false, detail: 'action inconnue' });
      }
    } catch (err) {
      results.push({ action: a, ok: false, detail: err.message });
    }
  }
  return results;
}

// Journal d'exécution (persisté côté app) : { at, ruleId, ruleName, event, results }
export function sanitizeLog(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((e) => e && typeof e === 'object' && typeof e.at === 'string').slice(0, 100);
}

export function describeTrigger(trigger) {
  const t = TRIGGER_TYPES.find((x) => x.id === trigger.type);
  let s = `${t ? t.icon : '⚡'} ${t ? t.label : trigger.type}`;
  if (trigger.appId) s += ` « ${trigger.appId} »`;
  if (trigger.path) s += ` « ${trigger.path} »`;
  if (trigger.time) s += ` ${trigger.time}`;
  return s;
}

export function describeAction(a) {
  const t = ACTION_TYPES.find((x) => x.id === a.type);
  let s = `${t ? t.icon : '▸'} ${t ? t.label : a.type}`;
  if (a.text) s += ` : « ${a.text} »`;
  if (a.appId) s += ` : ${a.appId}`;
  if (a.cmd) s += ` : ${a.cmd}`;
  if (a.from && a.to) s += ` : ${a.from} → ${a.to}`;
  return s;
}
