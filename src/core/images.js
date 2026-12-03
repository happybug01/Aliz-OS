export const IMAGE_EXT = Object.freeze(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.avif', '.svg']);

export function isImagePath(p) {
  const lower = String(p || '').toLowerCase();
  return IMAGE_EXT.some((e) => lower.endsWith(e));
}

export function listImageFiles(entries) {
  return (Array.isArray(entries) ? entries : []).filter((e) => e && e.type === 'file' && isImagePath(e.name));
}

export function isDataUrlImage(content) {
  return typeof content === 'string' && content.startsWith('data:image/');
}
