export const APPS = Object.freeze([
  { id: 'files', name: 'Explorateur', icon: '📁', w: 780, h: 500, singleton: true, desktop: true, hint: 'Gérez vos fichiers virtuels' },
  { id: 'notepad', name: 'Bloc-notes', icon: '📝', w: 660, h: 480, singleton: false, desktop: true, hint: 'Prenez des notes, sauvegardez-les dans vos documents' },
  { id: 'terminal', name: 'Terminal', icon: '⌨️', w: 700, h: 440, singleton: true, desktop: true, hint: 'Ligne de commande AlizéOS (help)' },
  { id: 'calculator', name: 'Calculatrice', icon: '🧮', w: 340, h: 470, singleton: false, desktop: true, hint: 'Calculatrice avec priorité des opérateurs' },
  { id: 'settings', name: 'Paramètres', icon: '⚙️', w: 740, h: 540, singleton: true, desktop: true, hint: 'Apparence, profil et sauvegardes' },
  { id: 'about', name: 'À propos', icon: 'ℹ️', w: 440, h: 380, singleton: true, desktop: false, hint: 'Informations sur AlizéOS' }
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
