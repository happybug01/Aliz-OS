import { loadJson, saveJson } from './datastore.js';
import { APPS } from './apps.js';

// Métadonnées "store" générées de façon déterministe à partir de l'id de l'app,
// + métadonnées explicites pour les apps mises en avant.
const EXPLICIT = {
  store: { publisher: 'Aliz-OS Labs', version: '1.7.0', rating: 4.9, ratingsCount: 1284, downloads: 9999, sizeKb: 12, releasedAt: '2026-12-03', featured: true,
    longDesc: 'Le magasin d\u2019applications d\u2019Aliz-OS : recherchez, filtrez par catégorie, découvrez les apps à la une, lisez les avis, et installez/désinstallez en un clic. L\u2019état est sauvegardé dans votre fichier .alizeos.json.',
    changelog: ['1.7.0 — pages détaillées (avis, notes, changelog, recommandations), tri, badges de mise à jour', '1.6.0 — première version du Store (catalogue, catégories, install/désinstall)'],
    reviews: [
      { user: 'Léa', stars: 5, date: '2026-12-03', text: 'Enfin un vrai store dans un OS navigateur ! Les catégories rendent la recherche rapide.' },
      { user: 'Karim', stars: 5, date: '2026-12-02', text: 'Installer/désinstaller marche nickel, et tout part dans la sauvegarde.' }
    ] },
  weather: { rating: 4.7, ratingsCount: 832, downloads: 5120, sizeKb: 9, version: '1.5.0', releasedAt: '2026-12-01',
    longDesc: 'Météo en direct (open-meteo) : recherche de ville, géolocalisation 📍, conditions actuelles et prévisions sur 7 jours avec icônes WMO.',
    changelog: ['1.5.0 — prévisions 7 jours + géolocalisation', '1.4.0 — recherche de villes (géocodage)'],
    reviews: [{ user: 'Sofia', stars: 5, date: '2026-12-01', text: 'Les prévisions 7 jours sont fiables et l\u2019UI est superbe.' }] },
  vault: { rating: 4.8, ratingsCount: 655, downloads: 3980, sizeKb: 14, version: '1.5.0', releasedAt: '2026-12-01',
    longDesc: 'Coffre-fort local : vos identifiants chiffrés en AES-256-GCM (PBKDF2 150 000 itérations) avec un mot de passe maître. Rien ne quitte l\u2019OS.',
    changelog: ['1.5.0 — génération de mot de passe intégrée, copie rapide', '1.4.0 — chiffrement AES-256-GCM + verrouillage'],
    reviews: [{ user: 'Yanis', stars: 5, date: '2026-11-30', text: 'Le chiffrement AES-GCM local me rassure vraiment.' }] },
  g2048: { rating: 4.6, ratingsCount: 1204, downloads: 8700, sizeKb: 8, version: '1.5.0', releasedAt: '2026-12-01',
    longDesc: 'Le célèbre 2048, jouable au clavier (flèches/ZQSD) ou au tactile (swipe). Record sauvegardé.',
    changelog: ['1.5.0 — support tactile (swipe)', '1.4.0 — record persistant'],
    reviews: [{ user: 'Nina', stars: 4, date: '2026-11-29', text: 'Addictif. Le swipe sur mobile est top.' }] }
};

const FIRST = ['Léa', 'Karim', 'Sofia', 'Yanis', 'Nina', 'Hugo', 'Inès', 'Marc', 'Awa', 'Tom', 'Sarah', 'Yan', 'Emma', 'Lucas', 'Chloé', 'Adam'];
const COMMENTS = [
  'Simple, rapide, et ça reste dans l\u2019OS — parfait.',
  'L\u2019interface sombre est superbe.',
  'Fonctionne même hors ligne, pratique.',
  'Petit mais efficace.',
  'Je l\u2019utilise tous les jours.',
  'Bien expliqué, bien fait.',
  '5 étoiles méritées.',
  'Quelques bugs au début, corrigés depuis.',
  'L\u2019app que j\u2019attendais dans un OS web.',
  'Clair et direct, j\u2019adore.'
];

function hashId(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) >>> 0;
}

function pickN(arr, h, n) {
  const out = [];
  let x = h;
  for (let i = 0; i < n; i++) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    out.push(arr[x % arr.length]);
  }
  return out;
}

// Accepte un id (cherché dans catalog) ou directement une définition d'app.
// Les apps publiées par l'utilisateur (def.published) ont des métadonnées
// dérivées de leur définition (éditeur = publisher, note 0 = « Nouveau »).
export function metaFor(appIdOrDef, catalog = APPS) {
  const app = typeof appIdOrDef === 'object' && appIdOrDef !== null
    ? appIdOrDef
    : catalog.find((a) => a.id === appIdOrDef);
  if (!app) throw new Error(`Application inconnue : ${appIdOrDef}`);
  const appId = app.id;
  let explicit = EXPLICIT[appId] || null;
  if (!explicit && app.published) {
    explicit = {
      publisher: app.publisher || 'Moi',
      version: app.version || '1.0.0',
      rating: 0,
      ratingsCount: 0,
      downloads: app.downloads || 0,
      sizeKb: Math.max(1, Math.round((app.code || '').length / 1024)),
      releasedAt: app.createdAt || new Date().toISOString().slice(0, 10),
      longDesc: app.desc || app.hint || '',
      changelog: Array.isArray(app.changelog) && app.changelog.length
        ? app.changelog.map((e) => `${e.version} — ${e.note || 'mise à jour'}${e.date ? ` (${e.date})` : ''}`)
        : [`${app.version || '1.0.0'} — publiée par ${app.publisher || 'Moi'} dans le Store`],
      reviews: []
    };
  }
  explicit = explicit || {};
  const h = hashId(appId);
  const rating = explicit.rating ?? Math.round((3.6 + ((h % 14) / 10)) * 10) / 10; // 3.6..5.0
  const ratingsCount = explicit.ratingsCount ?? 40 + (h % 1500);
  const downloads = explicit.downloads ?? 200 + (h % 9000);
  const version = explicit.version ?? `1.${(h % 4)}.${(h % 9)}`;
  const sizeKb = explicit.sizeKb ?? 6 + (h % 30);
  const daysAgo = 1 + (h % 340);
  const releasedAt = explicit.releasedAt ?? new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);
  const reviews = explicit.reviews ?? pickN(FIRST, h, 3).map((user, i) => ({
    user,
    stars: 4 + ((h >> (i + 1)) % 2),
    date: new Date(Date.now() - (daysAgo - i * 7) * 86400000).toISOString().slice(0, 10),
    text: COMMENTS[(h + i * 3) % COMMENTS.length]
  }));
  const changelog = explicit.changelog ?? [
    `${version} — version actuelle`,
    `1.${Math.max(0, parseInt(version.split('.')[1], 10) - 1)}.0 — améliorations et corrections`
  ];
  return {
    publisher: explicit.publisher ?? 'Aliz-OS Labs',
    security: app.published
      ? (app.scan || app.verified ? { ...(app.scan || {}), official: false, verified: app.verified || null } : null)
      : { official: true, level: 'safe', score: 100, at: '—', verified: { at: '—', score: 100 } },
    version,
    rating,
    ratingsCount,
    downloads,
    sizeKb,
    releasedAt,
    longDesc: explicit.longDesc ?? `${app.name} — ${app.hint}. Application officielle Aliz-OS, 100 % locale, aucune donnée ne quitte votre navigateur.`,
    changelog,
    reviews
  };
}

// ---- avis laissés par l'utilisateur (persistés dans le VFS) ----
export const REVIEWS_FILE = 'reviews';

export function sanitizeUserReviews(input) {
  const arr = input && Array.isArray(input.reviews) ? input.reviews : [];
  const out = [];
  const seen = new Set();
  for (const r of arr) {
    if (!r || typeof r !== 'object') continue;
    const appId = String(r.appId || '');
    const stars = Math.round(Number(r.stars));
    const text = String(r.text || '').trim().slice(0, 300);
    const key = `${appId}|${text}`;
    if (!APPS.some((a) => a.id === appId) || !Number.isFinite(stars) || stars < 1 || stars > 5 || !text || seen.has(key)) continue;
    seen.add(key);
    out.push({ appId, user: String(r.user || 'Moi').slice(0, 30), stars, text, date: String(r.date || new Date().toISOString().slice(0, 10)) });
  }
  return { reviews: out.slice(0, 200) };
}

export function loadUserReviews(vfs) {
  return sanitizeUserReviews(loadJson(vfs, REVIEWS_FILE, { reviews: [] }));
}

export function addUserReview(vfs, appId, stars, text, user = 'Moi') {
  const data = loadUserReviews(vfs);
  const clean = sanitizeUserReviews({ reviews: [...data.reviews, { appId, stars, text, user, date: new Date().toISOString().slice(0, 10) }] });
  saveJson(vfs, REVIEWS_FILE, clean);
  return clean;
}

export function userReviewsFor(vfs, appId) {
  return loadUserReviews(vfs).reviews.filter((r) => r.appId === appId);
}

export function effectiveRating(meta, userReviews) {
  const all = [...(meta.reviews || []).map((r) => r.stars), ...userReviews.map((r) => r.stars)];
  if (!all.length) return { rating: meta.rating, count: meta.ratingsCount };
  const avg = all.reduce((s, x) => s + x, 0) / all.length;
  return { rating: Math.round(avg * 10) / 10, count: meta.ratingsCount + userReviews.length };
}

// ---- tri / classements ----
export const SORTS = Object.freeze([
  { id: 'relevance', label: 'Pertinence' },
  { id: 'popular', label: '🔥 Populaires' },
  { id: 'rated', label: '⭐ Mieux notés' },
  { id: 'recent', label: '🆕 Nouveautés' }
]);

export function sortCatalog(list, mode = 'relevance', q = '', catalog = APPS) {
  const arr = [...list];
  const needle = String(q || '').trim().toLowerCase();
  if (mode === 'popular') arr.sort((a, b) => metaFor(b.id, catalog).downloads - metaFor(a.id, catalog).downloads);
  else if (mode === 'rated') arr.sort((a, b) => metaFor(b.id, catalog).rating - metaFor(a.id, catalog).rating);
  else if (mode === 'recent') arr.sort((a, b) => metaFor(b.id, catalog).releasedAt.localeCompare(metaFor(a.id, catalog).releasedAt));
  else if (needle) {
    arr.sort((a, b) => {
      const sa = `${a.name} ${a.hint}`.toLowerCase().includes(needle) ? 0 : 1;
      const sb = `${b.name} ${b.hint}`.toLowerCase().includes(needle) ? 0 : 1;
      return sa - sb;
    });
  }
  return arr;
}

// ---- mises à jour ----
export function sanitizeVersions(input) {
  const out = {};
  if (input && typeof input === 'object') {
    for (const [k, v] of Object.entries(input)) {
      if (APPS.some((a) => a.id === k) && typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v)) out[k] = v;
    }
  }
  return out;
}

export function isUpdateAvailable(state, appId, catalog = APPS) {
  const installed = state?.versions?.[appId];
  if (!installed) return false;
  return compareVersions(metaFor(appId, catalog).version, installed) > 0;
}

export function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

export function recordInstall(state, appId, catalog = APPS) {
  return { ...state, versions: { ...sanitizeVersions(state?.versions), [appId]: metaFor(appId, catalog).version } };
}

export function recordUpdate(state, appId, catalog = APPS) {
  return recordInstall(state, appId, catalog);
}

// Enregistre la version courante pour les apps déjà installées qui n'en ont pas
// (les apps préinstallées arrivent avec l'OS) : une future version supérieure
// de l'app déclenchera alors le badge « MAJ dispo ».
export function seedShippedVersions(state, catalog = APPS) {
  const versions = sanitizeVersions(state?.versions);
  let changed = false;
  for (const id of state?.installed || []) {
    if (!versions[id] && catalog.some((a) => a.id === id)) {
      versions[id] = metaFor(id, catalog).version;
      changed = true;
    }
  }
  return changed ? { ...state, versions } : state;
}

// ---- recommandations ----
export function relatedApps(appId, catalog = APPS, n = 4) {
  const app = catalog.find((a) => a.id === appId);
  if (!app) return [];
  return catalog
    .filter((a) => a.id !== appId && a.category === app.category)
    .sort((a, b) => metaFor(b.id, catalog).rating - metaFor(a.id, catalog).rating)
    .slice(0, n);
}

export function starsLabel(rating) {
  const full = Math.round(rating);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}
