export function createClipboard(max = 25) {
  return { items: [], max };
}

export function copyText(clip, text) {
  const t = String(text ?? '');
  if (t === '') return false;
  clip.items = clip.items.filter((i) => i !== t);
  clip.items.unshift(t);
  if (clip.items.length > clip.max) clip.items.length = clip.max;
  return true;
}

export function pasteText(clip, index = 0) {
  return clip.items[index] || null;
}

export function clipboardHistory(clip) {
  return [...clip.items];
}

export function clearClipboard(clip) {
  clip.items = [];
}

export function sanitizeClipboard(input) {
  if (!Array.isArray(input)) return [];
  return input.filter((i) => typeof i === 'string').slice(0, 25).map((s) => s.slice(0, 5000));
}
