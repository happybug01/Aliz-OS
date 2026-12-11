export const APPS = Object.freeze([
  { id: 'files', name: 'Explorateur', icon: '📁', w: 780, h: 500, singleton: true, desktop: true, category: 'Système', hint: 'Gérez vos fichiers virtuels' },
  { id: 'notepad', name: 'Bloc-notes', icon: '📝', w: 660, h: 480, singleton: false, desktop: true, category: 'Productivité', hint: 'Prenez des notes, sauvegardez-les dans vos documents' },
  { id: 'terminal', name: 'Terminal', icon: '⌨️', w: 700, h: 440, singleton: true, desktop: true, category: 'Dev', hint: 'Ligne de commande Aliz-OS (help)' },
  { id: 'calculator', name: 'Calculatrice', icon: '🧮', w: 340, h: 470, singleton: false, desktop: true, category: 'Utilitaires', hint: 'Calculatrice avec priorité des opérateurs' },
  { id: 'settings', name: 'Paramètres', icon: '⚙️', w: 740, h: 540, singleton: true, desktop: true, category: 'Système', hint: 'Apparence, profil et sauvegardes' },
  { id: 'trash', name: 'Corbeille', icon: '🗑️', w: 620, h: 420, singleton: true, desktop: true, category: 'Système', hint: 'Restaurez ou videz la corbeille' },
  { id: 'mines', name: 'Démineur', icon: '💣', w: 420, h: 520, singleton: false, desktop: true, category: 'Jeux', hint: 'Le classique jeu du démineur' },
  { id: 'clock', name: 'Horloge', icon: '⏱️', w: 420, h: 480, singleton: false, desktop: true, category: 'Utilitaires', hint: 'Horloge, chronomètre et minuteur' },
  { id: 'gallery', name: 'Galerie', icon: '🖼️', w: 640, h: 460, singleton: true, desktop: true, category: 'Média', hint: 'Choisissez votre fond d\'écran' },
  { id: 'browser', name: 'Navigateur', icon: '🌐', w: 920, h: 620, singleton: true, desktop: true, category: 'Internet', hint: 'Navigateur web intégré : onglets, historique, favoris, recherche' },
  { id: 'moniteur', name: 'Moniteur', icon: '📊', w: 600, h: 500, singleton: true, desktop: false, category: 'Système', hint: 'Activité du système : fenêtres, disque, uptime' },
  { id: 'about', name: 'À propos', icon: 'ℹ️', w: 440, h: 380, singleton: true, desktop: false, category: 'Système', hint: 'Informations sur Aliz-OS' },
  { id: 'store', name: 'Store', icon: '🛍️', w: 880, h: 600, singleton: true, desktop: true, category: 'Système', featured: true, desc: 'Magasin d\'applications : installez et désinstallez des apps dans Aliz-OS.', hint: 'Installer / désinstaller des applications' },
  { id: 'todo', name: 'Tâches', icon: '✅', w: 440, h: 520, singleton: true, desktop: true, category: 'Productivité', hint: 'Liste de tâches persistante' },
  { id: 'calendar', name: 'Calendrier', icon: '📅', w: 660, h: 540, singleton: true, desktop: false, category: 'Productivité', hint: 'Mois et événements par jour' },
  { id: 'contacts', name: 'Contacts', icon: '👤', w: 640, h: 500, singleton: true, desktop: false, category: 'Productivité', hint: 'Carnet d’adresses local' },
  { id: 'pomodoro', name: 'Pomodoro', icon: '🍅', w: 400, h: 490, singleton: false, desktop: false, category: 'Productivité', hint: 'Minuteur de concentration (25/5/15)' },
  { id: 'mdeditor', name: 'Éditeur MD', icon: '📄', w: 860, h: 580, singleton: false, desktop: false, category: 'Productivité', desc: 'Éditeur Markdown avec aperçu en direct, sauvegarde en .md.', hint: 'Markdown avec aperçu en direct' },
  { id: 'sheet', name: 'Tableur', icon: '🧮', w: 800, h: 540, singleton: false, desktop: false, category: 'Productivité', desc: 'Tableur avec formules =SUM(A1:A3), import/export CSV.', hint: 'Formules =SUM(A1:A3)… et export CSV' },
  { id: 'units', name: 'Convertisseur', icon: '📏', w: 500, h: 430, singleton: true, desktop: false, category: 'Utilitaires', hint: 'Unités, température, données, vitesse…' },
  { id: 'currency', name: 'Devises', icon: '💱', w: 500, h: 430, singleton: true, desktop: false, category: 'Utilitaires', hint: 'Taux de change en direct (open.er-api.com)' },
  { id: 'devtools', name: 'Outils dev', icon: '🛠️', w: 700, h: 560, singleton: true, desktop: false, category: 'Dev', hint: 'Base64, SHA-256, JSON, URL, dates, UUID, diff' },
  { id: 'devstudio', name: 'Studio Dev', icon: '👨‍💻', w: 940, h: 660, singleton: true, desktop: false, category: 'Dev', featured: true, desc: 'Créez et publiez vos propres applications dans le Store : nom, icône, catégorie et code JS. Elles apparaissent dans la catégorie « Communauté » et partent dans votre sauvegarde .alizeos.json.', hint: 'Publier une app dans le Store' },
  { id: 'passgen', name: 'Générateur mdp', icon: '🔑', w: 460, h: 490, singleton: true, desktop: false, category: 'Sécurité', hint: 'Mots de passe forts générés localement (crypto)' },
  { id: 'vault', name: 'Coffre-fort', icon: '🔐', w: 680, h: 540, singleton: true, desktop: false, category: 'Sécurité', featured: true, desc: 'Mots de passe chiffrés AES-256-GCM (PBKDF2 150k, mot de passe maître).', hint: 'Chiffrement AES-256-GCM' },
  { id: 'weather', name: 'Météo', icon: '🌤️', w: 580, h: 560, singleton: true, desktop: true, category: 'Utilitaires', featured: true, desc: 'Prévisions 7 jours via open-meteo, géolocalisation possible.', hint: 'Prévisions 7 jours (open-meteo)' },
  { id: 'news', name: 'Actualités', icon: '📰', w: 760, h: 580, singleton: true, desktop: false, category: 'Productivité', hint: 'Flux RSS lus dans l’OS' },
  { id: 'worldclock', name: 'Horloge mondiale', icon: '🌍', w: 480, h: 470, singleton: true, desktop: false, category: 'Utilitaires', hint: 'Heure en direct dans les fuseaux du monde' },
  { id: 'translator', name: 'Traducteur', icon: '🗣️', w: 700, h: 480, singleton: true, desktop: false, category: 'Utilitaires', hint: 'Traduction (MyMemory, 14 langues, auto-détection)' },
  { id: 'audio', name: 'Lecteur audio', icon: '🎵', w: 580, h: 500, singleton: true, desktop: false, category: 'Média', hint: 'Lecture des fichiers audio du VFS' },
  { id: 'images', name: 'Visionneuse', icon: '🖼️', w: 780, h: 580, singleton: false, desktop: false, category: 'Média', hint: 'Images du VFS : grille, plein écran, zoom' },
  { id: 'g2048', name: '2048', icon: '🔢', w: 450, h: 580, singleton: false, desktop: false, category: 'Jeux', featured: true, hint: 'Le jeu 2048 (clavier + tactile)' },
  { id: 'snake', name: 'Snake', icon: '🐍', w: 430, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Le jeu du serpent' },
  { id: 'hangman', name: 'Pendu', icon: '🎯', w: 540, h: 580, singleton: false, desktop: false, category: 'Jeux', hint: 'Le jeu du pendu' },
  // --- v1.18.0 : 30 nouveaux jeux (catégorie Jeux, menu Démarrer, pas d'icône Bureau) ---
  { id: 'tetris', name: 'Tetris', icon: '🧊', w: 400, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Le grand classique des blocs qui tombent' },
  { id: 'breakout', name: 'Casse-briques', icon: '🧱', w: 440, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Raquette + balle : détruisez toutes les briques' },
  { id: 'pong', name: 'Pong', icon: '🏓', w: 520, h: 420, singleton: false, desktop: false, category: 'Jeux', hint: 'Le tout premier jeu vidéo, contre l\u2019IA' },
  { id: 'invaders', name: 'Space Invaders', icon: '👾', w: 480, h: 500, singleton: false, desktop: false, category: 'Jeux', hint: 'Défendez la Terre vague après vague' },
  { id: 'asteroids', name: 'Astéroïdes', icon: '☄️', w: 480, h: 480, singleton: false, desktop: false, category: 'Jeux', hint: 'Vaisseau spatial, astéroïdes qui se divisent' },
  { id: 'flappy', name: 'Flappy', icon: '🐤', w: 420, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Faites voler l\u2019oiseau entre les tuyaux' },
  { id: 'pacman', name: 'Pac-Man', icon: '🟡', w: 440, h: 520, singleton: false, desktop: false, category: 'Jeux', hint: 'Mangez tous les points, fuyez les fantômes' },
  { id: 'runner', name: 'Runner', icon: '🏃', w: 480, h: 330, singleton: false, desktop: false, category: 'Jeux', hint: 'Course infinie : sautez les obstacles (double saut)' },
  { id: 'aim', name: 'Cibles', icon: '🎯', w: 480, h: 440, singleton: false, desktop: false, category: 'Jeux', hint: 'Aim trainer : 30 s pour toucher un max de cibles' },
  { id: 'maze', name: 'Labyrinthe', icon: '🌀', w: 500, h: 430, singleton: false, desktop: false, category: 'Jeux', hint: 'Labyrinthe généré aléatoirement, trouvez la sortie' },
  { id: 'memory', name: 'Memory', icon: '🃏', w: 460, h: 520, singleton: false, desktop: false, category: 'Jeux', hint: 'Retrouvez les 8 paires d\u2019emoji' },
  { id: 'morpion', name: 'Morpion', icon: '❌', w: 400, h: 480, singleton: false, desktop: false, category: 'Jeux', hint: 'Tic-tac-toe contre une IA imbattable (minimax)' },
  { id: 'connect4', name: 'Puissance 4', icon: '🔴', w: 480, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Alignez 4 jetons contre l\u2019IA' },
  { id: 'simon', name: 'Simon', icon: '🎨', w: 420, h: 480, singleton: false, desktop: false, category: 'Jeux', hint: 'Reproduisez la séquence de couleurs et sons' },
  { id: 'whack', name: 'Tape-la-taupe', icon: '🔨', w: 440, h: 480, singleton: false, desktop: false, category: 'Jeux', hint: '30 s pour écraser un max de taupes' },
  { id: 'mastermind', name: 'Mastermind', icon: '🧩', w: 460, h: 620, singleton: false, desktop: false, category: 'Jeux', hint: 'Devinez le code de 4 couleurs en 10 essais' },
  { id: 'reversi', name: 'Reversi', icon: '⚫', w: 480, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Othello : retournez les jetons adverses' },
  { id: 'taquin', name: 'Taquin', icon: '🔢', w: 420, h: 500, singleton: false, desktop: false, category: 'Jeux', hint: 'Remettez les tuiles 1-15 dans l\u2019ordre' },
  { id: 'lightsout', name: 'Lights Out', icon: '💡', w: 460, h: 540, singleton: false, desktop: false, category: 'Jeux', hint: 'Éteignez toutes les lumières (effet croix)' },
  { id: 'sokoban', name: 'Sokoban', icon: '📦', w: 500, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Poussez les caisses sur les cibles (5 niveaux)' },
  { id: 'battleship', name: 'Bataille navale', icon: '🚢', w: 640, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Coulez la flotte ennemie' },
  { id: 'blackjack', name: 'Blackjack', icon: '🃏', w: 520, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Le 21 contre le croupier, avec jetons' },
  { id: 'yatzy', name: 'Yatzy', icon: '🎲', w: 520, h: 640, singleton: false, desktop: false, category: 'Jeux', hint: '5 dés, 13 catégories, visez le Yatzy' },
  { id: 'rps', name: 'Pierre-feuille-ciseaux', icon: '✂️', w: 460, h: 480, singleton: false, desktop: false, category: 'Jeux', hint: '10 manches contre l\u2019IA' },
  { id: 'higherlower', name: 'Plus ou moins', icon: '🔮', w: 460, h: 560, singleton: false, desktop: false, category: 'Jeux', hint: 'Devinez le nombre 1-1000 avec indices de chaleur' },
  { id: 'reaction', name: 'Réflexes', icon: '⚡', w: 460, h: 480, singleton: false, desktop: false, category: 'Jeux', hint: 'Cliquez dès que c\u2019est vert (5 manches)' },
  { id: 'typing', name: 'Vitesse de frappe', icon: '⌨️', w: 560, h: 480, singleton: false, desktop: false, category: 'Jeux', hint: 'Recopiez des textes : WPM + précision' },
  { id: 'quiz', name: 'Quiz', icon: '❓', w: 560, h: 520, singleton: false, desktop: false, category: 'Jeux', hint: 'Culture G : 10 questions, 3 vies' },
  { id: 'flood', name: 'Flood-it', icon: '🌊', w: 480, h: 600, singleton: false, desktop: false, category: 'Jeux', hint: 'Inondez toute la grille en ≤ 25 coups' },
  { id: 'wordsearch', name: 'Mots mêlés', icon: '🔎', w: 520, h: 620, singleton: false, desktop: false, category: 'Jeux', hint: 'Trouvez 8 mots cachés dans la grille' },
  // --- Apps disponibles uniquement dans le Store (preinstalled: false) ---
  { id: 'colors', name: 'Couleurs', icon: '🎨', w: 480, h: 540, singleton: true, desktop: false, category: 'Dev', preinstalled: false, featured: true, desc: 'Convertisseur HSL/RGB/hex, pipettes, contraste WCAG et couleur de texte idéale.', hint: 'HSL/RGB/hex + contraste WCAG' },
  { id: 'gradient', name: 'Dégradés', icon: '🌈', w: 640, h: 540, singleton: true, desktop: false, category: 'Dev', preinstalled: false, featured: true, desc: 'Générateur de dégradés CSS : 2-3 couleurs, angle, aperçu, export du code CSS.', hint: 'Générateur de dégradés CSS' },
  { id: 'sysinfo', name: 'Infos système', icon: '🖥️', w: 580, h: 540, singleton: true, desktop: false, category: 'Système', preinstalled: false, desc: 'Navigateur, matériel (cœurs, RAM), écran, WebGL, batterie, connexion…', hint: 'Navigateur, matériel, écran, WebGL' },
  { id: 'textstats', name: 'Stats texte', icon: '🔤', w: 540, h: 540, singleton: true, desktop: false, category: 'Utilitaires', preinstalled: false, desc: 'Caractères, mots, phrases, temps de lecture estimé et mots les plus fréquents.', hint: 'Mots, caractères, lecture' },
  { id: 'random', name: 'Aléatoire', icon: '🎲', w: 480, h: 500, singleton: true, desktop: false, category: 'Utilitaires', preinstalled: false, desc: 'Lancer de dés (D4 à D100), pile ou face, nombre aléatoire, tirage au sort dans une liste.', hint: 'Dés, pièces, nombres, tirage' },
  { id: 'clipboard', name: 'Presse-papiers', icon: '📋', w: 500, h: 520, singleton: true, desktop: false, category: 'Utilitaires', preinstalled: false, desc: 'Historique complet des copies de l’OS : recollez n’importe quelle entrée passée.', hint: 'Historique des copies' },
  { id: 'ruler', name: 'Règle d’écran', icon: '📐', w: 660, h: 380, singleton: true, desktop: false, category: 'Dev', preinstalled: false, desc: 'Règle graduée en pixels, horizontale ou verticale, déplaçable — pour mesurer l’écran.', hint: 'Règle graduée en px' },
  { id: 'imgresize', name: 'Redimensionner', icon: '🗜️', w: 640, h: 580, singleton: true, desktop: false, category: 'Média', preinstalled: false, desc: 'Redimensionne les images du système de fichiers (canvas), en gardant les proportions.', hint: 'Redimensionne les images du VFS' },
  // --- v1.22.0 : 7 nouvelles applications ---
  { id: 'paint', name: 'Paint', icon: '🎨', w: 880, h: 640, singleton: false, desktop: true, category: 'Média', desc: 'Dessinez au doigt/souris : couleurs, tailles, gomme, annulation — sauvegardez en PNG dans /Images.', hint: 'Dessiner et sauvegarder en PNG' },
  { id: 'photobooth', name: 'Photomaton', icon: '📸', w: 720, h: 560, singleton: false, desktop: false, category: 'Média', preinstalled: false, desc: 'Prenez des photos avec la webcam de la machine, enregistrées en PNG dans /Photos.', hint: 'Photos webcam -> /Photos' },
  { id: 'screenshot', name: 'Capture d’écran', icon: '🖻️', w: 760, h: 560, singleton: false, desktop: false, category: 'Utilitaires', preinstalled: false, desc: 'Capturez l’écran, un onglet ou une fenêtre (getDisplayMedia) en PNG.', hint: 'Screenshot de l’écran en PNG' },
  { id: 'barcode', name: 'Code-barres', icon: '🔳', w: 620, h: 480, singleton: false, desktop: false, category: 'Utilitaires', preinstalled: false, desc: 'Générez des codes-barres CODE39 (avec contrôle) en SVG/PNG téléchargeables.', hint: 'Générateur CODE39 (SVG/PNG)' },
  { id: 'activite', name: 'Activité', icon: '📊', w: 640, h: 560, singleton: true, desktop: false, category: 'Système', preinstalled: false, desc: 'Statistiques d’utilisation : ouvertures, temps par app, graphique des 7 derniers jours.', hint: 'Temps passé et stats d’utilisation' },
  { id: 'succes', name: 'Succès', icon: '🏆', w: 560, h: 560, singleton: true, desktop: false, category: 'Jeux', preinstalled: false, desc: 'Succès (achievements) débloqués en jouant aux jeux de l’OS, avec barres de progression.', hint: 'Trophées des jeux' },
  { id: 'aide', name: 'Aide', icon: '📚', w: 780, h: 600, singleton: true, desktop: false, category: 'Système', preinstalled: false, desc: 'Documentation embarquée (fonctionnalités), raccourcis clavier et crédits.', hint: 'Doc, raccourcis, à propos' },
  // --- v1.23.0 : 3 GROSSES nouveautés ---
  { id: 'videostudio', name: 'Studio Vidéo', icon: '🎬', w: 1060, h: 700, singleton: true, desktop: true, category: 'Média', featured: true, desc: 'Montage vidéo dans le navigateur : timeline multi-pistes, découpe, fondus, textes, audio — export WebM (MediaRecorder).', hint: 'Monter une vidéo et l’exporter en WebM' },
  { id: 'aldb', name: 'Aliz-DB', icon: '🗄️', w: 860, h: 600, singleton: true, desktop: false, category: 'Système', featured: true, desc: 'Mini moteur SQL embarqué : CREATE TABLE, INSERT, SELECT … JOIN … WHERE … ORDER BY … LIMIT, UPDATE, DELETE — persistant dans le VFS. Commande `sql` dans le terminal.', hint: 'Base de données SQL dans l’OS' },
  { id: 'automator', name: 'Automatisations', icon: '⚡', w: 760, h: 620, singleton: true, desktop: true, category: 'Système', featured: true, desc: 'Règles « quand → alors » : à l’ouverture d’une app, d’un fichier, à une alarme ou une heure fixe → notification, ouvrir une app, commande terminal, déplacer un fichier, sauvegarder…', hint: 'Automatiser l’OS (règles quand/alors)' },
  { id: 'compat', name: 'Compatibilité', icon: '🧩', w: 980, h: 640, singleton: true, desktop: true, category: 'Système', featured: true, desc: 'Couche de compatibilité pour les VRAIS jeux & apps existants : jeux Flash .swf (Ruffle WASM), jeux MS-DOS (.exe/.jsdos → DOSBox WASM, ex. DOOM shareware en 1 clic), analyse .apk/.exe Windows/.dmg/.iso/ROM avec rapport d’audit — le tout dans des machines virtuelles sandboxées.', hint: 'Faire tourner de vrais jeux existants (Flash, DOS…) dans l’OS' }
]);

// v1.24.0 — modèle « OS sobre + Store » :
// seules les applis DE BASE de l'OS (Explorateur, Terminal, Paramètres, Store…) et les applis
// phares faites par nous (Studio Dev, Coffre-fort, Studio Vidéo, Aliz-DB, Automatisations, Compatibilité…)
// restent PRÉINSTALLÉES (bureau + menu). Tout le reste (35 jeux, utilitaires, média, productivité…)
// passe dans le Store : preinstalled:false + desktop:false → installable à la demande.
export const BASE_APP_IDS = Object.freeze([
  // applis de base de l'OS (toujours installées, non désinstallables)
  'files', 'trash', 'terminal', 'notepad', 'calculator', 'settings', 'about',
  'store', 'moniteur', 'gallery', 'clock', 'browser',
  // applis phares faites par nous (v1.20.0 → v1.24.0)
  'devstudio', 'vault', 'videostudio', 'aldb', 'automator', 'compat',
]);
for (const a of APPS) {
  if (BASE_APP_IDS.includes(a.id)) a.base = true;
  else { a.preinstalled = false; a.desktop = false; }
}
export function isBaseApp(a) { return !!a && a.base === true; }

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

export function listApps(state, catalog = APPS) {
  const arr = state && Array.isArray(state.installed)
    ? catalog.filter((a) => state.installed.includes(a.id))
    : catalog.filter((a) => a.preinstalled !== false);
  return [...arr];
}

export function listDesktopApps(state, catalog = APPS) {
  return listApps(state, catalog).filter((a) => a.desktop);
}

export function isValidAppId(id, catalog = APPS) {
  return catalog.some((a) => a.id === id);
}
