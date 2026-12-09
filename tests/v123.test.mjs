// v1.23.0 — tests des 3 grosses nouveautés : timeline vidéo, automatisations (+ wiring apps catalogue).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createProject, addClip, removeClip, moveClip, trimClip, splitClip, clipsAt, fadeAlpha,
  framePlan, totalDuration, getClip, sanitizeProject, serializeProject, deserializeProject, fmtTimecode
} from '../src/core/videoedit.js';
import {
  sanitizeRules, sanitizeRule, matchTrigger, rulesForEvent, runActions, describeTrigger, describeAction,
  TRIGGER_TYPES, ACTION_TYPES, nextRuleId, markDaily
} from '../src/core/automations.js';
import { APPS, isValidAppId } from '../src/core/apps.js';

// ---------------- Studio Vidéo : modèle ----------------
test('videoedit: pistes par défaut + ajout + durée totale + anti-chevauchement', () => {
  const p = createProject('Test', 1920, 1080, 24);
  assert.equal(p.tracks.length, 3);
  assert.equal(p.fps, 24);
  const c1 = addClip(p, 't-video', { start: 0, dur: 4, src: '/Videos/a.mp4', kind: 'video' });
  const c2 = addClip(p, 't-video', { start: 1, dur: 2, src: '/Videos/b.mp4', kind: 'video' });
  assert.equal(c2.start, 4, 'poussé après c1');
  assert.equal(totalDuration(p), 6);
  const t1 = addClip(p, 't-text', { start: 2, dur: 1, kind: 'text', text: 'Titre' });
  assert.equal(t1.style.size, 48);
  assert.throws(() => addClip(p, 't-audio', { start: 0, dur: 1, kind: 'video' }), /piste/);
});

test('videoedit: move/trim/split/remove + clipsAt + framePlan + fondu', () => {
  const p = createProject();
  const a = addClip(p, 't-video', { start: 0, dur: 5, src: '/v/a.mp4', kind: 'video' });
  const b = addClip(p, 't-video', { start: 5, dur: 5, src: '/v/b.mp4', kind: 'video' });
  moveClip(p, a.id, 8); // b est à 5..10 -> a poussé à 10
  assert.equal(a.start, 10);
  trimClip(p, a.id, { dur: 2 });
  assert.equal(a.dur, 2);
  const parts = splitClip(p, b.id, 2);
  assert.equal(parts.length, 2);
  assert.equal(b.dur, 2);
  assert.equal(parts[1].start, 7);
  assert.equal(parts[1].in, 2);
  assert.equal(totalDuration(p), 12);
  const at = clipsAt(p, 10.5);
  assert.equal(at.length, 1);
  assert.equal(at[0].id, a.id);
  assert.equal(at[0].localT, 0.5);
  // plan de frame : a à 10..12 avec fondu vers rien, b à 5..7 et b2 à 7..10
  const plan = framePlan(p, 6);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].kind, 'video');
  assert.equal(plan[0].srcTime, 6 - 5); // in=0 + localT=1... b.start=5 -> localT=1 -> srcTime=1
  assert.equal(plan[0].srcTime, 1);
  const f = fadeAlpha(p, b, 6.75, 0.5); // b = 5..7 après split, fondu sur les 0,5 dernières s
  assert.ok(f.alpha === 0.5 && f.hasNext);
  removeClip(p, a.id);
  assert.equal(getClip(p, a.id), null);
  assert.equal(totalDuration(p), 10);
});

test('videoedit: sanitize/serialize roundtrip + fmtTimecode', () => {
  const p = createProject('Film', 640, 360, 30);
  addClip(p, 't-video', { start: 0, dur: 3, src: '/x.png', kind: 'image' });
  addClip(p, 't-text', { start: 1, dur: 2, kind: 'text', text: 'Hello', style: { color: '#ff0000', size: 60, x: 100, y: 50 } });
  const p2 = deserializeProject(serializeProject(p));
  assert.equal(p2.name, 'Film');
  assert.equal(p2.tracks.length, 3);
  assert.equal(totalDuration(p2), 3);
  const txt = p2.tracks.find((t) => t.kind === 'text').clips[0];
  assert.equal(txt.text, 'Hello');
  assert.equal(txt.style.color, '#ff0000');
  const dirty = sanitizeProject({ tracks: [{ kind: 'video', clips: [{ start: -5, dur: 2, kind: 'video', src: '/a' }, { bogus: true }] }], bogus: 1 });
  assert.equal(dirty.tracks.length >= 1, true);
  assert.equal(dirty.tracks[0].clips.length, 1);
  assert.equal(dirty.tracks[0].clips[0].start, 0);
  assert.equal(fmtTimecode(61.5, 30), '01:01.15');
  assert.equal(deserializeProject('pas json').name, 'Nouveau projet');
});

// ---------------- Automatisations ----------------
test('automations: sanitize rules/triggers/actions + matchTrigger', () => {
  const rules = sanitizeRules([
    { id: 'r1', name: 'Bienvenue', enabled: true, trigger: { type: 'startup' }, actions: [{ type: 'notify', text: 'Salut !' }] },
    { id: 'r2', name: 'Store', trigger: { type: 'app-opened', appId: 'store' }, actions: [{ type: 'open-app', appId: 'aide' }, { type: 'run-cmd', cmd: 'ls /' }] },
    { id: 'r3', trigger: { type: 'bogus' }, actions: [{ type: 'notify', text: 'x' }] }, // rejetée
    { name: 'sans actions', trigger: { type: 'startup' }, actions: [] }, // rejetée
    { id: 'r4', name: 'Fichiers', trigger: { type: 'file-created', path: '/Documents/' }, actions: [{ type: 'move-file', from: '/Documents/a.txt', to: '/Bureau/a.txt' }] },
    { id: 'r5', name: 'Jour', trigger: { type: 'daily', time: '08:30' }, actions: [{ type: 'sound' }] },
    { id: 'r6', trigger: { type: 'file-created' }, actions: [{ type: 'notify' }] } // action sans texte -> rejetée
  ]);
  assert.equal(rules.length, 4);
  assert.ok(rules.every((r) => r.id && r.actions.length >= 1));
  // match
  assert.equal(rulesForEvent(rules, { type: 'startup' }).length, 1);
  assert.equal(rulesForEvent(rules, { type: 'app-opened', appId: 'store' }).map(r=>r.id).join(), 'r2');
  assert.equal(rulesForEvent(rules, { type: 'app-opened', appId: 'files' }).length, 0);
  assert.equal(rulesForEvent(rules, { type: 'file-created', path: '/Documents/x.md' }).map(r=>r.id).join(), 'r4');
  assert.equal(rulesForEvent(rules, { type: 'file-created', path: '/Images/x.png' }).length, 0);
  assert.equal(rulesForEvent(rules, { type: 'file-deleted', path: '/Documents/x.md' }).length, 0);
  // daily : même minute OK, puis markDaily (persisté) bloque le reste de la journée
  const at = new Date(2026, 5, 15, 8, 30, 0);
  const r5 = rules.find((r) => r.id === 'r5');
  assert.equal(rulesForEvent(rules, { type: 'daily', at }).length, 1);
  markDaily(r5, at);
  assert.equal(rulesForEvent(rules, { type: 'daily', at: new Date(2026, 5, 15, 8, 30, 30) }).length, 0);
  assert.equal(rulesForEvent(rules, { type: 'daily', at: new Date(2026, 5, 15, 9, 0, 0) }).length, 0);
  assert.equal(rulesForEvent(rules, { type: 'daily', at: new Date(2026, 5, 16, 8, 30, 0) }).length, 1);
  // lastDaily survit à la sanitisation (persistance)
  const again = sanitizeRules([r5]);
  assert.equal(again[0].lastDaily, r5.lastDaily);
  assert.equal(rulesForEvent(again, { type: 'daily', at }).length, 0);
  // disabled
  rules[0].enabled = false;
  assert.equal(rulesForEvent(rules, { type: 'startup' }).length, 0);
});

test('automations: runActions avec ctx mocké (toutes les actions)', async () => {
  const calls = [];
  const ctx = {
    notify: (t) => calls.push(['notify', t]),
    openApp: (id) => calls.push(['openApp', id]),
    runCmd: async (c) => { calls.push(['runCmd', c]); return 'ok-out'; },
    moveFile: (f, t) => { calls.push(['move', f, t]); return true; },
    copyFile: (f, t) => { calls.push(['copy', f, t]); return false; },
    save: async () => { calls.push(['save']); },
    lock: () => calls.push(['lock']),
    sound: () => calls.push(['sound'])
  };
  const rule = sanitizeRule({
    name: 'Tout', trigger: { type: 'manual' },
    actions: [
      { type: 'notify', text: 'hello' }, { type: 'open-app', appId: 'store' }, { type: 'run-cmd', cmd: 'ls' },
      { type: 'move-file', from: '/a', to: '/b' }, { type: 'copy-file', from: '/a', to: '/c' },
      { type: 'save' }, { type: 'lock' }, { type: 'sound' }, { type: 'notify' } // sans texte -> filtrée
    ]
  });
  assert.equal(rule.actions.length, 8);
  const res = await runActions(rule, ctx);
  assert.equal(res.length, 8);
  assert.equal(res.filter((r) => r.ok).length, 7); // copy-file renvoie false
  assert.deepEqual(calls.map((c) => c[0]), ['notify', 'openApp', 'runCmd', 'move', 'copy', 'save', 'lock', 'sound']);
  // runCmd en erreur -> ok:false mais on continue
  const ctx2 = { runCmd: async () => { throw new Error('boom'); }, notify: () => {} };
  const r2 = await runActions(sanitizeRule({ trigger: { type: 'manual' }, actions: [{ type: 'run-cmd', cmd: 'x' }, { type: 'notify', text: 'après' }] }), ctx2);
  assert.equal(r2[0].ok, false);
  assert.equal(r2[1].ok, true);
});

test('automations: describe + catalogues + sanitizeRule id auto', () => {
  assert.ok(TRIGGER_TYPES.length >= 7 && ACTION_TYPES.length >= 7);
  const r = sanitizeRule({ trigger: { type: 'daily', time: '07:00' }, actions: [{ type: 'notify', text: 'debout' }] });
  assert.ok(r.id.startsWith('rule-'));
  assert.ok(describeTrigger(r.trigger).includes('07:00'));
  assert.ok(describeAction({ type: 'open-app', appId: 'store' }).includes('store'));
  assert.equal(nextRuleId() !== nextRuleId(), true);
});

// ---------------- catalogue v1.23.0 ----------------
test('apps: les 3 grosses apps v1.23.0 sont enregistrées', () => {
  for (const id of ['videostudio', 'aldb', 'automator']) {
    assert.ok(APPS.some((a) => a.id === id), `app ${id} manquante`);
    assert.ok(isValidAppId(id, APPS));
  }
  assert.equal(APPS.find((a) => a.id === 'videostudio').category, 'Média');
  assert.equal(APPS.find((a) => a.id === 'aldb').category, 'Système');
  assert.equal(APPS.find((a) => a.id === 'automator').category, 'Système');
});
