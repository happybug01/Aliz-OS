export function rulerTicks(sizePx, minor = 10, major = 100, offset = 0) {
  const size = Math.max(0, Math.floor(Number(sizePx) || 0));
  if (size <= 0) return [];
  const ticks = [];
  for (let x = 0; x <= size; x += minor) {
    const isMajor = ((x + offset) % major) === 0;
    ticks.push({ x, major: isMajor, label: isMajor ? String(x + offset) : null });
  }
  return ticks;
}

export function clampPos(v, max, handleSize = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(Math.max(0, max), Math.max(0, n)) - 0;
}
