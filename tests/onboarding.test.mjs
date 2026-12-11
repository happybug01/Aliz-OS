// ---- v1.20.0 : onboarding « premier démarrage façon Windows » ----
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function fakeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _map: m
  };
}

test('onboarding : détection du vrai premier démarrage', async () => {
  const ob = await import('../src/core/onboarding.js');
  const st = fakeStorage();
  assert.equal(ob.shouldShowOnboarding(st, {}), true, 'rien en localStorage = premier démarrage');
  assert.equal(ob.shouldShowOnboarding(st, { hasAccounts: true }), false, 'un compte existe = plus de 1er démarrage');
  assert.equal(ob.shouldShowOnboarding(st, { hasSave: true }), false, 'une sauvegarde existe = plus de 1er démarrage');
  ob.markOnboarded(st, ob.ONBOARD_GUEST);
  assert.equal(ob.shouldShowOnboarding(st, {}), false, 'flag posé = plus affiché');
  assert.equal(ob.getOnboardingMode(st), 'guest');
  ob.markOnboarded(st, ob.ONBOARD_TOUR);
  assert.equal(ob.getOnboardingMode(st), 'tour');
  ob.clearOnboarding(st);
  assert.equal(ob.shouldShowOnboarding(st, {}), true, 'clearOnboarding réaffiche l\u2019accueil');
  assert.equal(ob.getOnboardingMode(st), null);
  // storage défaillant -> false (ne bloque jamais le boot)
  const broken = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } };
  assert.equal(ob.shouldShowOnboarding(broken, {}), false);
  assert.equal(ob.markOnboarded(broken, 'tour'), true, 'markOnboarded ne jette pas');
});

test('onboarding : étapes de la visite valides (10 étapes, surlignage, actions démo)', async () => {
  const ob = await import('../src/core/onboarding.js');
  assert.ok(ob.validateSteps(), 'STEPS valides');
  assert.equal(ob.STEPS.length, 10);
  assert.equal(ob.STEPS[ob.STEPS.length - 1].id, 'fin', 'dernière étape = fin');
  const ids = new Set(ob.STEPS.map((s) => s.id));
  assert.equal(ids.size, ob.STEPS.length, 'ids uniques');
  assert.ok(ob.STEPS.some((s) => s.action === 'openStart'), 'étape menu Démarrer');
  assert.ok(ob.STEPS.some((s) => s.action === 'openSpotlight'), 'étape spotlight Ctrl+K');
  assert.ok(ob.STEPS.some((s) => s.action === 'openClock') && ob.STEPS.some((s) => s.action === 'openStore'), 'étapes fenêtres démo (horloge + Store)');
  for (const s of ob.STEPS) {
    assert.ok(s.title.length > 3 && s.text.length > 20, `étape ${s.id} : titre + texte FR consistant`);
    if (s.target) assert.ok(/^[.#][\w-]+$/.test(s.target), `cible ${s.target} = sélecteur simple valide`);
  }
  // cible réelle : .window existe bien dans l'OS (fenêtres), .taskbar, .desktop-icons, .startmenu, .spotlight
  const desktop = await readFile(join(ROOT, 'src/ui/desktop.js'), 'utf8');
  assert.ok(desktop.includes('desktop-icons'), '.desktop-icons existe');
  const startmenu = await readFile(join(ROOT, 'src/ui/startmenu.js'), 'utf8');
  assert.ok(startmenu.includes("'startmenu'"), '.startmenu existe');
  const spotlight = await readFile(join(ROOT, 'src/ui/spotlight.js'), 'utf8');
  assert.ok(spotlight.includes('class="spotlight"'), '.spotlight existe');
  const windows = await readFile(join(ROOT, 'src/ui/windows.js'), 'utf8');
  assert.ok(windows.includes("'window'"), '.window existe');
});

test('v1.20.0 : câblage — main.js (accueil 2 choix, skip lock au 1er boot, visite + compte), UI, À propos, CSS, bust', async () => {
  const main = await readFile(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(main.includes('shouldShowOnboarding') && main.includes('showWelcome'), 'main.js : accueil au 1er boot');
  assert.ok(main.includes('bootMode = await showWelcome(app)'), '2 choix : guest | tour');
  assert.ok(main.includes('markOnboarded(localStorage, bootMode)'), 'flag posé (une seule fois)');
  assert.ok(main.includes('await showLockScreen(app, ctx.settings.userName, lockOpts());\n  }\n\n  desktop = mountDesktop'), 'lock screen seulement si PAS premier boot');
  assert.ok(main.includes('await runTour(app, ctx);') && main.includes('await showAccountSetup(app, ctx,'), 'mode tour : visite guidée puis configuration du compte');
  assert.ok(main.includes('ctx.replayTour = () => runTour(app, ctx, { replay: true })'), 'rejouable depuis À propos');
  assert.ok(main.includes('createAccount(name, pin)') && main.includes('saveSlot(acc.id, exportSave('), 'création du compte + slot de sauvegarde');
  const ui = await readFile(join(ROOT, 'src/ui/onboarding.js'), 'utf8');
  assert.ok(ui.includes('export function showWelcome') && ui.includes('export function runTour') && ui.includes('export function showAccountSetup'), 'UI onboarding : welcome + tour + compte');
  assert.ok(ui.includes('ob-guest') && ui.includes('ob-tour'), 'accueil : bouton Invité + bouton Découvrir');
  assert.ok(ui.includes('ob-ring') && ui.includes('ob-hl'), 'visite : anneau de surlignage animé');
  assert.ok(ui.includes('ob-create') && ui.includes('ob-pin-check'), 'face compte : création + PIN optionnel');
  const about = await readFile(join(ROOT, 'src/apps/about.js'), 'utf8');
  assert.ok(about.includes('about-tour') && about.includes('replayTour'), 'À propos : « Revoir la visite guidée »');
  const css = await readFile(join(ROOT, 'styles/features.css'), 'utf8');
  for (const c of ['.ob-welcome', '.ob-ring', '.ob-card', '.ob-acct-card', 'ob-ring-pulse', 'ob-card-in']) assert.ok(css.includes(c), 'CSS ' + c);
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('onboarding.js?v=1.24.0'), 'import map à jour (bust v1.20.0)');
});
