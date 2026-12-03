export function fitSize(w, h, maxW, maxH) {
  const width = Number(w);
  const height = Number(h);
  const mw = Math.max(1, Math.floor(Number(maxW) || 1));
  const mh = Math.max(1, Math.floor(Number(maxH) || 1));
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new Error('Dimensions invalides');
  const scale = Math.min(1, mw / width, mh / height);
  return { w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)), scale };
}

export function parseSizeInput(s) {
  const m = String(s || '').trim().match(/^(\d{1,5})\s*[x×X]\s*(\d{1,5})$/);
  if (!m) throw new Error('Format attendu : 800x600');
  return { w: Number(m[1]), h: Number(m[2]) };
}
