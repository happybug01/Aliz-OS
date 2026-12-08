// ---- v1.20.0 : premier démarrage façon « OOBE » (comme Windows) ----
// Logique pure (testable dans Node) : détection du premier lancement + étapes de la visite.

export const ONBOARD_KEY = 'alizeos:onboarded:v1';
export const ONBOARD_GUEST = 'guest'; // invité : on va droit au bureau
export const ONBOARD_TOUR = 'tour';   // découvrir : visite guidée + configuration du compte

// vrai premier démarrage = flag absent ET aucun compte ET aucune sauvegarde (auto ou slot)
export function shouldShowOnboarding(storage, { hasAccounts = false, hasSave = false } = {}) {
  try {
    if (storage.getItem(ONBOARD_KEY)) return false;
  } catch { return false; }
  if (hasAccounts || hasSave) return false;
  return true;
}

export function markOnboarded(storage, mode = ONBOARD_TOUR) {
  try {
    storage.setItem(ONBOARD_KEY, String(mode) + ':' + new Date().toISOString());
  } catch { /* stockage indisponible : on ignore */ }
  return true;
}

export function getOnboardingMode(storage) {
  try {
    const v = storage.getItem(ONBOARD_KEY);
    return v ? String(v).split(':')[0] : null;
  } catch { return null; }
}

export function clearOnboarding(storage) {
  try { storage.removeItem(ONBOARD_KEY); } catch { /* noop */ }
}

// étapes de la visite guidée — target = sélecteur CSS surligné, action = démo lancée avant l'étape
export const STEPS = [
  {
    id: 'welcome', target: null, action: null,
    title: 'Bienvenue dans Aliz-OS ✨',
    text: 'Un vrai système d’exploitation dans votre navigateur : fenêtres, bureaux virtuels, fichiers, apps, 30+ jeux et une sauvegarde portable .alizeos.json. Suivez la visite (~1 min) !'
  },
  {
    id: 'bureau', target: '.desktop-icons', action: null,
    title: '🖥️ Le Bureau',
    text: 'Chaque icône lance une application : double-cliquez (ou double-tapez au tactile) pour ouvrir. Essayez !'
  },
  {
    id: 'taskbar', target: '.taskbar', action: null,
    title: '📌 La barre des tâches',
    text: 'Menu Démarrer à gauche, applications ouvertes au centre (clic = réduire / restaurer), horloge, bureaux virtuels et notifications à droite.'
  },
  {
    id: 'startmenu', target: '.startmenu', action: 'openStart',
    title: '🚀 Le menu Démarrer',
    text: 'Toutes vos applications, la recherche, la sauvegarde 💾 (.alizeos.json) et l’arrêt du système. On l’ouvre pour vous :'
  },
  {
    id: 'spotlight', target: '.spotlight', action: 'openSpotlight',
    title: '🔎 Ctrl+K — recherche universelle',
    text: 'Applications, fichiers, commandes… depuis un seul champ. Tapez « snake » puis Entrée !'
  },
  {
    id: 'fenetre', target: '.window', action: 'openClock',
    title: '🪟 Les fenêtres',
    text: 'Déplacez-les par la barre de titre, redimensionnez par les bords, réduisez / agrandissez / fermez en haut à droite. On en ouvre une pour vous :'
  },
  {
    id: 'store', target: '.window', action: 'openStore',
    title: '🛍️ Le Store',
    text: '70+ applications installables en un clic, fiches avec avis, changelog et recommandations — plus vos propres apps publiées depuis le Studio Dev 👨‍💻.'
  },
  {
    id: 'jeux', target: '.taskbar', action: null,
    title: '🎮 30+ jeux intégrés',
    text: 'Tetris, Pac-Man, Pong, Morpion, Puissance 4, Sokoban, Blackjack, Quiz, Labyrinthe… au clavier comme au tactile, dans le menu Démarrer → catégorie Jeux.'
  },
  {
    id: 'parametres', target: '.desktop-icons', action: null,
    title: '⚙️ Paramètres, sauvegarde & compte',
    text: 'Paramètres : profil, code PIN, apparence… Menu Démarrer → 💾 Sauvegarder télécharge votre .alizeos.json signé, à restaurer sur n’importe quelle machine. Un compte + une synchro Gist privée vous permettent de récupérer votre OS partout.'
  },
  {
    id: 'fin', target: null, action: null,
    title: '🎉 C’est parti !',
    text: 'Dernière étape : créez votre compte Aliz-OS (nom + code PIN optionnel) pour protéger et sauvegarder votre session… ou restez invité.'
  }
];

export const STEP_ACTIONS = [null, 'openStart', 'openSpotlight', 'openClock', 'openStore'];

// invariants testés : ids uniques, dernière étape = 'fin', cibles/actions valides
export function validateSteps(steps = STEPS) {
  const ids = new Set();
  for (const s of steps) {
    if (!s || typeof s.id !== 'string' || !s.id) return false;
    if (ids.has(s.id)) return false;
    ids.add(s.id);
    if (typeof s.title !== 'string' || !s.title.trim()) return false;
    if (typeof s.text !== 'string' || !s.text.trim()) return false;
    if (s.target !== null && typeof s.target !== 'string') return false;
    if (!STEP_ACTIONS.includes(s.action)) return false;
  }
  return steps.length >= 6 && steps[steps.length - 1].id === 'fin';
}
