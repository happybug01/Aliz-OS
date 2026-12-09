// Aliz-OS v1.22.0 — modèle de dessin (Paint) : traits, annulation, (dé)sérialisation.
// Pur : testable en Node. Le rendu canvas se fait côté app.

export function createDoc(w = 800, h = 500) {
  return { w, h, strokes: [] };
}

export function addStroke(doc, stroke) {
  if (!doc || !stroke || !Array.isArray(stroke.points) || stroke.points.length === 0) return doc;
  const s = {
    color: typeof stroke.color === 'string' ? stroke.color.slice(0, 20) : '#000000',
    size: Math.max(1, Math.min(80, Number(stroke.size) || 4)),
    erase: !!stroke.erase,
    points: stroke.points.slice(0, 5000).map((p) => [
      Math.max(0, Math.min(doc.w, Number(p[0]) || 0)),
      Math.max(0, Math.min(doc.h, Number(p[1]) || 0))
    ])
  };
  doc.strokes.push(s);
  return doc;
}

export function undo(doc) {
  if (doc && doc.strokes.length > 0) doc.strokes.pop();
  return doc;
}

export function clearDoc(doc) {
  if (doc) doc.strokes = [];
  return doc;
}

export function serializeDoc(doc) {
  return JSON.stringify({ w: doc.w, h: doc.h, strokes: doc.strokes });
}

export function deserializeDoc(str, fallbackW = 800, fallbackH = 500) {
  try {
    const d = JSON.parse(str);
    if (!d || typeof d !== 'object') return createDoc(fallbackW, fallbackH);
    const doc = createDoc(Number(d.w) || fallbackW, Number(d.h) || fallbackH);
    if (Array.isArray(d.strokes)) {
      for (const s of d.strokes.slice(0, 2000)) {
        if (s && Array.isArray(s.points)) addStroke(doc, s);
      }
    }
    return doc;
  } catch {
    return createDoc(fallbackW, fallbackH);
  }
}

// Rendu sur un contexte 2D (canvas). Appelé par l'app Paint.
export function drawDoc(ctx2d, doc) {
  if (!ctx2d || !doc) return;
  ctx2d.save();
  ctx2d.clearRect(0, 0, doc.w, doc.h);
  ctx2d.fillStyle = '#ffffff';
  ctx2d.fillRect(0, 0, doc.w, doc.h);
  for (const s of doc.strokes) {
    ctx2d.strokeStyle = s.erase ? '#ffffff' : s.color;
    ctx2d.lineWidth = s.size;
    ctx2d.lineCap = 'round';
    ctx2d.lineJoin = 'round';
    ctx2d.beginPath();
    s.points.forEach((p, i) => (i === 0 ? ctx2d.moveTo(p[0], p[1]) : ctx2d.lineTo(p[0], p[1])));
    if (s.points.length === 1) ctx2d.lineTo(s.points[0][0] + 0.01, s.points[0][1] + 0.01);
    ctx2d.stroke();
  }
  ctx2d.restore();
}

export const PALETTE = Object.freeze([
  '#000000', '#ffffff', '#ef4444', '#f97316', '#facc15', '#22c55e', '#14b8a6',
  '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#78350f', '#9ca3af'
]);
