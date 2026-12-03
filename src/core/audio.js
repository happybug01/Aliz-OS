export const AUDIO_EXT = Object.freeze(['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac', '.opus', '.weba']);

export function isAudioPath(p) {
  const lower = String(p || '').toLowerCase();
  return AUDIO_EXT.some((e) => lower.endsWith(e));
}

export function formatDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function listAudioFiles(entries) {
  return (Array.isArray(entries) ? entries : []).filter((e) => e && e.type === 'file' && isAudioPath(e.name));
}
