import { createRoot, mkdir, writeFile } from './vfs.js';

export const OS_VERSION = '1.17.0';

export function seedVfs(opts = {}) {
  const root = createRoot();
  mkdir(root, '/Bureau', opts);
  mkdir(root, '/Documents', opts);
  mkdir(root, '/Documents/Projets', opts);
  mkdir(root, '/Téléchargements', opts);
  mkdir(root, '/Images', opts);
  mkdir(root, '/Corbeille', opts);

  writeFile(
    root,
    '/Documents/Bienvenue.txt',
    [
      'Bienvenue dans Aliz-OS !',
      '',
      'Ceci est un vrai système d\'exploitation qui tourne dans votre navigateur.',
      '',
      '- Vos fichiers vivent dans un système de fichiers virtuel.',
      '- Menu Démarrer → 💾 Sauvegarder télécharge un fichier .alizeos.json.',
      '- Sur une autre machine, ouvrez ce fichier dans Paramètres → Sauvegarde',
      '  et retrouvez ici chaque fichier, chaque réglage, tout.',
      '',
      'Astuce : ouvrez le Terminal et tapez « help » ou « alizefetch ».',
      ''
    ].join('\n'),
    opts
  );

  writeFile(
    root,
    '/Documents/Projets/Idées.txt',
    [
      'Idées de projets :',
      '',
      '1. Une todo-list synchronisée par fichier de sauvegarde',
      '2. Un tableau blanc dans le navigateur',
      '3. Un mini-lecteur de musique avec playlists exportables',
      ''
    ].join('\n'),
    opts
  );

  writeFile(
    root,
    '/Bureau/Lisez-moi.txt',
    [
      'Bureau virtuel d\'Aliz-OS.',
      'Double-cliquez sur une icône pour ouvrir l\'application.',
      'Les fenêtres se déplacent, se redimensionnent, se réduisent.',
      ''
    ].join('\n'),
    opts
  );

  writeFile(
    root,
    '/Images/à-propos-des-fonds.txt',
    [
      'Les fonds d\'écran d\'Aliz-OS sont des dégradés CSS générés procéduralement.',
      'Changez-les dans Paramètres → Apparence, ou avec « wallpaper <id> » dans le terminal.',
      ''
    ].join('\n'),
    opts
  );

  return root;
}
