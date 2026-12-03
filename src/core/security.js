// ---- Scan de sécurité du code des apps publiées (équivalent « Play Protect » embarqué) ----
// Analyse statique par règles : exécution dynamique, code externe, réseau,
// exfiltration, obfuscation… Renvoie un score 0-100, un niveau et des findings avec n° de ligne.

export const LEVELS = Object.freeze({ SAFE: 'safe', WARN: 'warning', DANGER: 'danger' });

const SEV_WEIGHT = { critical: 40, high: 25, medium: 12, low: 5 };

export function computeScore(findings) {
  let penalty = 0;
  for (const f of findings || []) penalty += SEV_WEIGHT[f.severity] || 0;
  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

// Niveau final : un seul signalement « critical » suffit à classer en danger
export function levelFromScore(score, findings) {
  if ((findings || []).some((f) => f.severity === 'critical')) return LEVELS.DANGER;
  return score >= 80 ? LEVELS.SAFE : score >= 50 ? LEVELS.WARN : LEVELS.DANGER;
}

// Badge « ✅ Vérifié par Aliz-OS » : audit automatisé réussi
// (niveau safe, score >= 90, aucun signalement critical/high)
export function isVerifiedScan(scan) {
  if (!scan || scan.level !== LEVELS.SAFE) return false;
  if ((scan.score ?? 100) < 90) return false;
  return !(scan.findingsList || []).some((f) => f.severity === 'critical' || f.severity === 'high');
}

export function sanitizeVerified(input) {
  if (!input || typeof input !== 'object') return null;
  const score = Math.max(0, Math.min(100, parseInt(input.score, 10)));
  if (!Number.isFinite(score)) return null;
  return { at: String(input.at || new Date().toISOString().slice(0, 10)).slice(0, 10), score };
}

// sev: critical | high | medium | low
const RULES = [
  { id: 'eval', re: /\beval\s*\(/g, sev: 'critical', msg: 'eval() exécute du code dynamique (string → code)' },
  { id: 'new-function', re: /new\s+Function\s*\(/g, sev: 'critical', msg: 'new Function() exécute du code dynamique' },
  { id: 'dyn-import', re: /import\s*\(\s*['"`]https?:\/\//g, sev: 'high', msg: 'import() dynamique depuis Internet — code externe non audité' },
  { id: 'ext-module', re: /(?:\bfrom\s*|\bimport\s*)['"`]https?:\/\//g, sev: 'high', msg: 'module externe chargé depuis Internet' },
  { id: 'sendbeacon', re: /navigator\.sendBeacon\s*\(/g, sev: 'high', msg: 'sendBeacon peut exfiltrer des données en arrière-plan' },
  { id: 'atob', re: /\batob\s*\(/g, sev: 'high', msg: 'atob() — décodage potentiellement de code obfusqué' },
  { id: 'http', re: /['"`]http:\/\//g, sev: 'medium', msg: 'URL en clair http:// — trafic non chiffré' },
  { id: 'ws', re: /new\s+WebSocket\s*\(/g, sev: 'medium', msg: 'WebSocket — canal temps réel vers un serveur externe' },
  { id: 'xhr', re: /new\s+XMLHttpRequest\s*\(/g, sev: 'low', msg: 'XMLHttpRequest vers le réseau' },
  { id: 'fetch', re: /\bfetch\s*\(/g, sev: 'low', msg: 'fetch() réseau (vérifier la destination + CORS)' },
  { id: 'cookie', re: /document\.cookie/g, sev: 'medium', msg: 'accès aux cookies du navigateur' },
  { id: 'nav', re: /location\.(?:href|replace|assign)\s*[=(]/g, sev: 'medium', msg: 'navigation forcée (peut sortir de l’OS)' },
  { id: 'write', re: /document\.write\s*\(/g, sev: 'medium', msg: 'document.write — peut réécrire toute la page' },
  { id: 'obf-x', re: /\\x[0-9a-fA-F]{2}/g, sev: 'medium', msg: 'échappements \\x… — possible code obfusqué' },
  { id: 'fromcharcode', re: /String\.fromCharCode\s*\(/g, sev: 'medium', msg: 'fromCharCode — possible obfuscation' },
  { id: 'storage', re: /\blocalStorage\s*\./g, sev: 'low', msg: 'localStorage — hors sauvegarde .alizeos.json' },
  { id: 'indexeddb', re: /\bindexedDB\s*\./g, sev: 'low', msg: 'indexedDB — hors sauvegarde .alizeos.json' },
  { id: 'winopen', re: /window\.open\s*\(/g, sev: 'low', msg: 'ouverture de fenêtre externe' },
  { id: 'iframe', re: /<iframe[\s>]/gi, sev: 'low', msg: 'iframe intégrée (contenu externe possible)' },
  { id: 'script-inj', re: /innerHTML\s*=\s*[^;]*<script/gi, sev: 'high', msg: 'injection de <script> via innerHTML' }
];

const MAX_LINE = 1500; // ligne très longue = probable minification/obfuscation

export function scanAppCode(code) {
  const c = String(code || '');
  const findings = [];
  const lineOf = (idx) => c.slice(0, idx).split('\n').length;
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    let m;
    let count = 0;
    while ((m = rule.re.exec(c))) {
      count++;
      if (findings.length < 30) {
        findings.push({ rule: rule.id, severity: rule.sev, line: lineOf(m.index), msg: rule.msg });
      }
      if (count >= 10) break; // on compte mais on ne spamme pas
    }
    if (count > 10) findings.push({ rule: rule.id, severity: rule.sev, line: 0, msg: rule.msg + ` (×${count} au total)` });
  }
  // heuristique obfuscation : ligne interminable
  const lines = c.split('\n');
  lines.forEach((ln, i) => {
    if (ln.length > MAX_LINE) {
      findings.push({ rule: 'long-line', severity: 'medium', line: i + 1, msg: `ligne de ${ln.length} caractères — code probablement minifié/obfusqué` });
    }
  });
  const total = findings.length;
  const score = computeScore(findings);
  const level = levelFromScore(score, findings);
  return { score, level, findings, findingsList: findings, totalFindings: total, scannedAt: new Date().toISOString().slice(0, 10) };
}

export function sanitizeScan(input) {
  if (!input || typeof input !== 'object') return null;
  const score = Math.max(0, Math.min(100, parseInt(input.score, 10)));
  if (!Number.isFinite(score)) return null;
  const level = Object.values(LEVELS).includes(input.level) ? input.level : (score >= 80 ? LEVELS.SAFE : score >= 50 ? LEVELS.WARN : LEVELS.DANGER);
  return {
    score,
    level,
    at: String(input.at || input.scannedAt || new Date().toISOString().slice(0, 10)).slice(0, 10),
    findings: Math.max(0, parseInt(input.findings ?? input.totalFindings, 10) || 0)
  };
}

export function levelLabel(level) {
  if (level === LEVELS.SAFE) return '🛡️ Sans danger';
  if (level === LEVELS.WARN) return '⚠️ Avertissements';
  return '🚨 Dangereux';
}

export function levelClass(level) {
  if (level === LEVELS.SAFE) return 'sec-safe';
  if (level === LEVELS.WARN) return 'sec-warn';
  return 'sec-danger';
}
