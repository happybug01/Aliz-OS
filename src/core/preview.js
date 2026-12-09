// Aliz-OS v1.22.0 — aperçu rapide (Quick Look) : décrit un fichier VFS sans l'ouvrir.
// Pur : testable en Node.

export const TEXT_EXT = /\.(txt|md|markdown|json|js|mjs|cjs|css|html|htm|csv|log|xml|svg|py|sh|yaml|yml|ini|env|gitignore)$/i;
export const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|ico|avif)$/i;
export const AUDIO_EXT = /\.(mp3|ogg|wav|m4a|flac|opus)$/i;
export const VIDEO_EXT = /\.(mp4|webm|mov|mkv)$/i;
export const ARCHIVE_EXT = /\.(zip|apk|jar|gz|tgz)$/i;

export function kindForPath(path) {
  const p = String(path || '').toLowerCase();
  if (IMAGE_EXT.test(p)) return 'image';
  if (AUDIO_EXT.test(p)) return 'audio';
  if (VIDEO_EXT.test(p)) return 'video';
  if (ARCHIVE_EXT.test(p)) return 'archive';
  if (p.endsWith('.alizeos.json') || p.endsWith('.alizapp.json')) return 'save';
  if (TEXT_EXT.test(p)) return 'text';
  return 'binary';
}

export function countWords(text) {
  const m = String(text).match(/\S+/g);
  return m ? m.length : 0;
}

// describeFile(path, content, statLike) -> méta + aperçu tronqué
export function describeFile(path, content, statLike = {}) {
  const kind = kindForPath(path);
  const size = typeof statLike.size === 'number' ? statLike.size : (typeof content === 'string' ? content.length : 0);
  const base = {
    path: String(path),
    name: String(path).split('/').pop() || path,
    kind,
    ext: (String(path).match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase(),
    size,
    modifiedAt: statLike.modifiedAt || null,
    createdAt: statLike.createdAt || null
  };
  if (kind === 'text' || kind === 'save') {
    const text = String(content ?? '');
    const lines = text.length === 0 ? 0 : text.split('\n').length;
    return {
      ...base,
      lines,
      chars: text.length,
      words: countWords(text),
      preview: text.slice(0, 1200)
    };
  }
  if (kind === 'image') {
    return { ...base, preview: typeof content === 'string' && content.startsWith('data:image/') ? content.slice(0, 200000) : null };
  }
  return { ...base, preview: null };
}

export function formatSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}
