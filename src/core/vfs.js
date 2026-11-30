export class VfsError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'VfsError';
    this.code = code;
  }
}

const now = (opts) => (opts && typeof opts.now === 'number' ? opts.now : Date.now());

export function createRoot() {
  return { type: 'dir', name: '', children: [], createdAt: Date.now(), modifiedAt: Date.now() };
}

export function normalizePath(path) {
  if (typeof path !== 'string') {
    throw new VfsError('EINVAL', 'Chemin invalide : doit être une chaîne');
  }
  const segments = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (segments.length === 0) continue;
      segments.pop();
      continue;
    }
    if (part.includes('\0')) throw new VfsError('EINVAL', `Caractère interdit dans le chemin : ${part}`);
    segments.push(part);
  }
  return segments;
}

export function joinPath(...parts) {
  return '/' + normalizePath(parts.join('/')).join('/');
}

function childOf(dir, name) {
  return dir.children.find((c) => c.name === name) || null;
}

export function lookup(root, path) {
  const segments = normalizePath(path);
  let node = root;
  for (const seg of segments) {
    if (node.type !== 'dir') throw new VfsError('ENOTDIR', `« ${seg} » : un composant du chemin n'est pas un dossier`);
    node = childOf(node, seg);
    if (!node) throw new VfsError('ENOENT', `Introuvable : ${joinPath(...segments.slice(0, segments.indexOf(seg) + 1)) || '/'}`);
  }
  return node;
}

function parentOf(root, path) {
  const segments = normalizePath(path);
  if (segments.length === 0) throw new VfsError('EINVAL', 'Impossible d\'obtenir le parent de la racine');
  const name = segments[segments.length - 1];
  const parent = segments.length === 1 ? root : lookup(root, '/' + segments.slice(0, -1).join('/'));
  if (parent.type !== 'dir') throw new VfsError('ENOTDIR', 'Le parent n\'est pas un dossier');
  return { parent, name };
}

export function exists(root, path) {
  try {
    lookup(root, path);
    return true;
  } catch (err) {
    if (err instanceof VfsError && err.code === 'ENOENT') return false;
    throw err;
  }
}

export function stat(root, path) {
  const node = lookup(root, path);
  return {
    name: node.name,
    type: node.type,
    size: node.type === 'file' ? node.content.length : 0,
    children: node.type === 'dir' ? node.children.length : 0,
    createdAt: node.createdAt,
    modifiedAt: node.modifiedAt
  };
}

export function mkdir(root, path, opts = {}) {
  const segments = normalizePath(path);
  if (segments.length === 0) {
    if (opts.recursive) return lookup(root, '/');
    throw new VfsError('EEXIST', 'La racine existe déjà');
  }
  let node = root;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const next = childOf(node, seg);
    if (next) {
      if (next.type !== 'dir') throw new VfsError('ENOTDIR', `« ${seg} » existe déjà et n'est pas un dossier`);
      if (i === segments.length - 1) {
        if (!opts.recursive) throw new VfsError('EEXIST', `Le dossier « ${seg} » existe déjà`);
      }
      node = next;
      continue;
    }
    if (i < segments.length - 1 && !opts.recursive) {
      throw new VfsError('ENOENT', `Dossier parent introuvable pour « ${seg} »`);
    }
    const t = now(opts);
    const created = { type: 'dir', name: seg, children: [], createdAt: t, modifiedAt: t };
    node.children.push(created);
    node.modifiedAt = t;
    node = created;
  }
  return node;
}

export function writeFile(root, path, content, opts = {}) {
  if (typeof content !== 'string') throw new VfsError('EINVAL', 'Le contenu doit être une chaîne');
  const { parent, name } = parentOf(root, path);
  if (name === '') throw new VfsError('EINVAL', 'Nom de fichier invalide');
  const existing = childOf(parent, name);
  const t = now(opts);
  if (existing) {
    if (existing.type !== 'file') throw new VfsError('EISDIR', `« ${name} » est un dossier`);
    existing.content = content;
    existing.modifiedAt = t;
    parent.modifiedAt = t;
    return existing;
  }
  const file = { type: 'file', name, content, createdAt: t, modifiedAt: t };
  parent.children.push(file);
  parent.modifiedAt = t;
  return file;
}

export function readFile(root, path) {
  const node = lookup(root, path);
  if (node.type !== 'file') throw new VfsError('EISDIR', `« ${path} » est un dossier`);
  return node.content;
}

export function list(root, path = '/') {
  const node = lookup(root, path);
  if (node.type !== 'file') {
    return node.children
      .map((c) => ({
        name: c.name,
        type: c.type,
        size: c.type === 'file' ? c.content.length : 0,
        modifiedAt: c.modifiedAt
      }))
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name, 'fr');
      });
  }
  throw new VfsError('ENOTDIR', `« ${path} » n'est pas un dossier`);
}

export function remove(root, path) {
  const { parent, name } = parentOf(root, path);
  const node = childOf(parent, name);
  if (!node) throw new VfsError('ENOENT', `Introuvable : ${path}`);
  parent.children = parent.children.filter((c) => c !== node);
  parent.modifiedAt = Date.now();
  return node;
}

export function rename(root, srcPath, dstPath, opts = {}) {
  const segments = normalizePath(srcPath);
  if (segments.length === 0) throw new VfsError('EINVAL', 'Impossible de renommer la racine');
  const src = parentOf(root, srcPath);
  const node = childOf(src.parent, src.name);
  if (!node) throw new VfsError('ENOENT', `Introuvable : ${srcPath}`);
  const dst = parentOf(root, dstPath);
  const dstFull = joinPath(...normalizePath(dstPath));
  if (node.type === 'dir') {
    const srcFull = joinPath(...segments);
    if (dstFull === srcFull || dstFull.startsWith(srcFull + '/')) {
      throw new VfsError('EINVAL', 'Impossible de déplacer un dossier dans lui-même');
    }
  }
  if (childOf(dst.parent, dst.name)) throw new VfsError('EEXIST', `« ${dst.name} » existe déjà`);
  src.parent.children = src.parent.children.filter((c) => c !== node);
  node.name = dst.name;
  node.modifiedAt = now(opts);
  dst.parent.children.push(node);
  dst.parent.modifiedAt = node.modifiedAt;
  src.parent.modifiedAt = node.modifiedAt;
  return node;
}

export function treeSize(root) {
  let total = 0;
  const walk = (node) => {
    if (node.type === 'file') total += node.content.length;
    else for (const c of node.children) walk(c);
  };
  walk(root);
  return total;
}

export function countNodes(root) {
  let files = 0;
  let dirs = 0;
  const walk = (node) => {
    if (node.type === 'file') files += 1;
    else {
      dirs += 1;
      for (const c of node.children) walk(c);
    }
  };
  walk(root);
  return { files, dirs: Math.max(0, dirs - 1) };
}

export function serializeVfs(root) {
  return JSON.parse(JSON.stringify(root));
}

function validateNode(node, path, depth) {
  if (depth > 64) throw new VfsError('EINVAL', 'Arborescence trop profonde');
  if (!node || typeof node !== 'object') throw new VfsError('EINVAL', `Nœud invalide à ${path}`);
  if (node.type !== 'dir' && node.type !== 'file') throw new VfsError('EINVAL', `Type invalide à ${path}`);
  if (typeof node.name !== 'string') throw new VfsError('EINVAL', `Nom invalide à ${path}`);
  if (node.type === 'file') {
    if (typeof node.content !== 'string') throw new VfsError('EINVAL', `Contenu invalide à ${path}`);
    return;
  }
  if (!Array.isArray(node.children)) throw new VfsError('EINVAL', `children invalide à ${path}`);
  const names = new Set();
  for (const child of node.children) {
    if (names.has(child && child.name)) throw new VfsError('EINVAL', `Nom dupliqué « ${child && child.name} » à ${path}`);
    names.add(child && child.name);
    validateNode(child, `${path}/${child && child.name}`, depth + 1);
  }
}

export function deserializeVfs(data) {
  if (!data || typeof data !== 'object') throw new VfsError('EINVAL', 'Données de système de fichiers invalides');
  const root = JSON.parse(JSON.stringify(data));
  validateNode(root, '', 0);
  if (root.type !== 'dir') throw new VfsError('EINVAL', 'La racine doit être un dossier');
  return root;
}
