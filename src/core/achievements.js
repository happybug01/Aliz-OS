// Aliz-OS v1.22.0 — succès (achievements) des jeux, stockés dans /.donnees/achievements.json.
// stats = { gamesPlayed: [gameId...], best: { gameId: score }, totalBest: n }
// Pur : testable en Node.

export const ACHIEVEMENTS = Object.freeze([
  { id: 'first-game', icon: '🎮', name: 'Premier pas', desc: 'Lancer un jeu', target: 1, stat: (s) => new Set(s.gamesPlayed || []).size },
  { id: 'gamer', icon: '🕹️', name: 'Joueur', desc: 'Jouer à 10 jeux différents', target: 10, stat: (s) => new Set(s.gamesPlayed || []).size },
  { id: 'arcade', icon: '👾', name: 'Rétro gamer', desc: 'Jouer à 30 jeux différents', target: 30, stat: (s) => new Set(s.gamesPlayed || []).size },
  { id: 'snake-100', icon: '🐍', name: 'Serpent de bronze', desc: 'Score de 100+ au Snake', target: 100, stat: (s) => s.best?.snake || 0 },
  { id: 'snake-500', icon: '🐍🏆', name: 'Maître du Snake', desc: 'Score de 500+ au Snake', target: 500, stat: (s) => s.best?.snake || 0 },
  { id: 'score-1000', icon: '⭐', name: 'Étoile montante', desc: 'Cumuler 1000 points de records', target: 1000, stat: (s) => s.totalBest || 0 },
  { id: 'score-5000', icon: '🌟', name: 'Légende de l’arcade', desc: 'Cumuler 5000 points de records', target: 5000, stat: (s) => s.totalBest || 0 },
  { id: 'all-games', icon: '🏅', name: 'Completionniste', desc: 'Lancer au moins un jeu de chaque catégorie (tous les jeux installés)', target: -1, stat: (s, ctx) => ctx && ctx.totalGames ? new Set(s.gamesPlayed || []).size : new Set(s.gamesPlayed || []).size, dynamicTarget: (ctx) => ctx?.totalGames || 0 }
]);

export function createStats() {
  return { gamesPlayed: [], best: {}, totalBest: 0 };
}

export function sanitizeStats(input) {
  const out = createStats();
  if (!input || typeof input !== 'object') return out;
  if (Array.isArray(input.gamesPlayed)) {
    out.gamesPlayed = input.gamesPlayed.filter((g) => typeof g === 'string' && g.length <= 60).slice(0, 200);
  }
  if (input.best && typeof input.best === 'object') {
    for (const [k, v] of Object.entries(input.best)) {
      if (typeof k === 'string' && k.length <= 60 && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        out.best[k] = Math.min(1e9, v);
      }
    }
  }
  if (typeof input.totalBest === 'number' && Number.isFinite(input.totalBest) && input.totalBest >= 0) {
    out.totalBest = Math.min(1e9, input.totalBest);
  }
  return out;
}

export function sanitizeUnlocked(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((id) => typeof id === 'string' && ACHIEVEMENTS.some((a) => a.id === id)).slice(0, ACHIEVEMENTS.length);
}

export function recordPlay(stats, gameId) {
  if (!gameId) return stats;
  if (!stats.gamesPlayed.includes(gameId)) stats.gamesPlayed.push(gameId);
  return stats;
}

export function recordScore(stats, gameId, score) {
  if (!gameId || typeof score !== 'number' || !Number.isFinite(score) || score < 0) return stats;
  const prev = stats.best[gameId] || 0;
  if (score > prev) {
    stats.best[gameId] = score;
    stats.totalBest = (stats.totalBest || 0) + (score - prev);
  }
  return stats;
}

export function progressOf(def, stats, ctx = {}) {
  const target = def.dynamicTarget ? def.dynamicTarget(ctx) : def.target;
  const current = Math.floor(def.stat(stats, ctx) || 0);
  return { current, target: Math.max(1, target), done: target > 0 && current >= target };
}

// Retourne les définitions nouvellement débloquées (diff unlocked vs calculés).
export function newlyUnlocked(stats, unlocked, ctx = {}) {
  const have = new Set(unlocked || []);
  const out = [];
  for (const def of ACHIEVEMENTS) {
    if (have.has(def.id)) continue;
    if (progressOf(def, stats, ctx).done) out.push(def);
  }
  return out;
}

export function allProgress(stats, unlocked, ctx = {}) {
  return ACHIEVEMENTS.map((def) => ({ def, ...progressOf(def, stats, ctx), unlocked: (unlocked || []).includes(def.id) }));
}
