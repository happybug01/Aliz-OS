export function analyzeText(text) {
  const s = String(text || '');
  const chars = s.length;
  const charsNoSpaces = s.replace(/\s/g, '').length;
  const words = (s.match(/[\p{L}\p{N}'’-]+/gu) || []);
  const wordCount = words.length;
  const sentences = (s.match(/[^.!?…]+[.!?…]+["'”’]?/g) || []).length || (s.trim() ? 1 : 0);
  const lines = s === '' ? 0 : s.split('\n').length;
  const paragraphs = s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).length;
  const minutes = wordCount / 200;
  const freq = new Map();
  for (const w of words) {
    const k = w.toLowerCase();
    freq.set(k, (freq.get(k) || 0) + 1);
  }
  const topWords = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([word, count]) => ({ word, count }));
  return {
    chars,
    charsNoSpaces,
    words: wordCount,
    sentences,
    lines,
    paragraphs,
    readingTimeSec: Math.round(minutes * 60),
    readingTimeLabel: minutes < 1 ? `${Math.max(1, Math.round(minutes * 60))} s` : `${Math.round(minutes)} min`,
    topWords
  };
}
