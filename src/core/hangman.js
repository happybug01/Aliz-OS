export const WORDS = Object.freeze([
  'ALIZEOS', 'NAVIGATEUR', 'ORDINATEUR', 'CLAVIER', 'SOURIS', 'ECRAN', 'FENETRE', 'DOSSIER', 'FICHIER', 'MEMOIRE',
  'DISQUE', 'IMPRIMANTE', 'LOGICIEL', 'MATERIEL', 'INTERNET', 'SERVEUR', 'RESEAU', 'MOTDEPASSE',
  'PYRAMIDE', 'AVENTURE', 'BIBLIOTHEQUE', 'CHOCOLAT', 'CROISSANT', 'FROMAGE', 'BAGUETTE', 'ESCARGOT', 'LUMIERE', 'ETOILE',
  'PLANETE', 'GALAXIE', 'SOLEIL', 'LUNE', 'NUAGE', 'ORAGE', 'ARCENCIEL', 'MONTAGNE', 'OCEAN', 'RIVIERE', 'FORET',
  'DESERT', 'VOLCAN', 'GLACIER', 'TORNADE', 'ECLAIR', 'POUSSIERE', 'SABLE', 'ROCHER', 'FEUILLE', 'FLEUR', 'ARBRE'
]);

export function normalizeLetter(ch) {
  return String(ch || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 1);
}

export function normalizeWord(w) {
  return String(w || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function newGame(rng = Math.random, lives = 6) {
  const word = normalizeWord(WORDS[Math.floor(rng() * WORDS.length)]);
  return { word, found: [], lives, maxLives: lives, status: 'playing' };
}

export function guess(state, letter) {
  const l = normalizeLetter(letter);
  if (!l || !/^[A-Z]$/.test(l) || state.status !== 'playing') return { state, correct: false, already: true };
  if (state.found.includes(l)) return { state, correct: false, already: true };
  const correct = state.word.includes(l);
  if (correct) state.found.push(l);
  else state.lives -= 1;
  if (state.word.split('').every((c) => state.found.includes(c))) state.status = 'won';
  else if (state.lives <= 0) state.status = 'lost';
  return { state, correct, already: false };
}

export function masked(state) {
  return state.word.split('').map((c) => (state.found.includes(c) ? c : ' _ ')).join('');
}

export const GALLOWS = ['🪵', '🪵\n |', '🪵\n |\n O', '🪵\n |\n O\n/|', '🪵\n |\n O\n/|\\', '🪵\n |\n O\n/|\\\n |', '🪵\n |\n O\n/|\\\n |\n/ \\'];
