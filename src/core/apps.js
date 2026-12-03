export const APPS = Object.freeze([
  { id: 'files', name: 'Explorateur', icon: '📁', w: 780, h: 500, singleton: true, desktop: true, hint: 'Gérez vos fichiers virtuels' },
  { id: 'notepad', name: 'Bloc-notes', icon: '📝', w: 660, h: 480, singleton: false, desktop: true, hint: 'Prenez des notes, sauvegardez-les dans vos documents' },
  { id: 'terminal', name: 'Terminal', icon: '⌨️', w: 700, h: 440, singleton: true, desktop: true, hint: 'Ligne de commande AlizéOS (help)' },
  { id: 'calculator', name: 'Calculatrice', icon: '🧮', w: 340, h: 470, singleton: false, desktop: true, hint: 'Calculatrice avec priorité des opérateurs' },
  { id: 'settings', name: 'Paramètres', icon: '⚙️', w: 740, h: 540, singleton: true, desktop: true, hint: 'Apparence, profil et sauvegardes' },
  { id: 'trash', name: 'Corbeille', icon: '🗑️', w: 620, h: 420, singleton: true, desktop: true, hint: 'Restaurez ou videz la corbeille' },
  { id: 'mines', name: 'Démineur', icon: '💣', w: 420, h: 520, singleton: false, desktop: true, hint: 'Le classique jeu du démineur' },
  { id: 'clock', name: 'Horloge', icon: '⏱️', w: 420, h: 480, singleton: false, desktop: true, hint: 'Horloge, chronomètre et minuteur' },
  { id: 'gallery', name: 'Galerie', icon: '🖼️', w: 640, h: 460, singleton: true, desktop: true, hint: 'Choisissez votre fond d\'écran' },
  { id: 'browser', name: 'Navigateur', icon: '🌐', w: 920, h: 620, singleton: true, desktop: true, hint: 'Navigateur web intégré : historique, favoris, page de démarrage' },
  { id: 'moniteur', name: 'Moniteur', icon: '📊', w: 600, h: 500, singleton: true, desktop: false, hint: 'Activité du système : fenêtres, disque, uptime' },
  { id: 'about', name: 'À propos', icon: 'ℹ️', w: 440, h: 380, singleton: true, desktop: false, hint: 'Informations sur AlizéOS' },
  { id: 'todo', name: 'Tâches', icon: '✅', w: 440, h: 520, singleton: true, desktop: true, hint: 'Liste de tâches persistante' },
  { id: 'calendar', name: 'Calendrier', icon: '📅', w: 660, h: 540, singleton: true, desktop: false, hint: 'Mois et événements par jour' },
  { id: 'contacts', name: 'Contacts', icon: '👤', w: 640, h: 500, singleton: true, desktop: false, hint: 'Carnet d’adresses local' },
  { id: 'pomodoro', name: 'Pomodoro', icon: '🍅', w: 400, h: 490, singleton: false, desktop: false, hint: 'Minuteur de concentration (25/5/15)' },
  { id: 'mdeditor', name: 'Éditeur MD', icon: '📝', w: 860, h: 580, singleton: false, desktop: false, hint: 'Markdown avec aperçu en direct' },
  { id: 'sheet', name: 'Tableur', icon: '🧮', w: 800, h: 540, singleton: false, desktop: false, hint: 'Tableur avec formules =SUM(A1:A3)… et export CSV' },
  { id: 'units', name: 'Convertisseur', icon: '📏', w: 500, h: 430, singleton: true, desktop: false, hint: 'Unités, température, données, vitesse…' },
  { id: 'currency', name: 'Devises', icon: '💱', w: 500, h: 430, singleton: true, desktop: false, hint: 'Taux de change en direct (open.er-api.com)' },
  { id: 'devtools', name: 'Outils dev', icon: '🛠️', w: 700, h: 560, singleton: true, desktop: false, hint: 'Base64, SHA-256, JSON, URL, dates, UUID, diff' },
  { id: 'passgen', name: 'Générateur mdp', icon: '🔑', w: 460, h: 490, singleton: true, desktop: false, hint: 'Mots de passe forts générés localement (crypto)' },
  { id: 'vault', name: 'Coffre-fort', icon: '🔐', w: 680, h: 540, singleton: true, desktop: false, hint: 'Mots de passe chiffrés AES-256-GCM (mot de passe maître)' },
  { id: 'weather', name: 'Météo', icon: '🌤️', w: 580, h: 560, singleton: true, desktop: true, hint: 'Prévisions 7 jours (open-meteo, géolocalisation possible)' },
  { id: 'news', name: 'Actualités', icon: '📰', w: 760, h: 580, singleton: true, desktop: false, hint: 'Flux RSS lus dans l’OS, ouverts dans le Navigateur' },
  { id: 'worldclock', name: 'Horloge mondiale', icon: '🌍', w: 480, h: 470, singleton: true, desktop: false, hint: 'Heure en direct dans les fuseaux du monde' },
  { id: 'translator', name: 'Traducteur', icon: '🗣️', w: 700, h: 480, singleton: true, desktop: false, hint: 'Traduction (MyMemory, 14 langues, auto-détection)' },
  { id: 'audio', name: 'Lecteur audio', icon: '🎵', w: 580, h: 500, singleton: true, desktop: false, hint: 'Lecture des fichiers audio du système de fichiers' },
  { id: 'images', name: 'Visionneuse', icon: '🖼️', w: 780, h: 580, singleton: false, desktop: false, hint: 'Images du VFS : grille, plein écran, zoom' },
  { id: 'g2048', name: '2048', icon: '🔢', w: 450, h: 580, singleton: false, desktop: false, hint: 'Le jeu 2048 (clavier + tactile)' },
  { id: 'snake', name: 'Snake', icon: '🐍', w: 430, h: 560, singleton: false, desktop: false, hint: 'Le jeu du serpent' },
  { id: 'hangman', name: 'Pendu', icon: '🎯', w: 540, h: 580, singleton: false, desktop: false, hint: 'Le jeu du pendu' }
]);

export class AppError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

export function getApp(id) {
  const app = APPS.find((a) => a.id === id);
  if (!app) throw new AppError('APP_INCONNUE', `Application inconnue : ${id}`);
  return app;
}

export function listApps() {
  return [...APPS];
}

export function listDesktopApps() {
  return APPS.filter((a) => a.desktop);
}

export function isValidAppId(id) {
  return APPS.some((a) => a.id === id);
}
