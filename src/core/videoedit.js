// Aliz-OS v1.23.0 — Studio Vidéo : modèle de timeline PURE (testable sous Node).
// project = {
//   name, w, h, fps,
//   tracks: [ { id, kind: 'video'|'audio'|'text', label, clips: [clip] } ],
//   duration (calculé)
// }
// clip = { id, trackId, start (s), dur (s), src (chemin VFS), in (point d'entrée source, s),
//          kind: 'video'|'image'|'audio'|'text', text?, style? {color,size,x,y}, volume? }

export function createProject(name = 'Nouveau projet', w = 1280, h = 720, fps = 30) {
  return {
    name,
    w: clampInt(w, 160, 3840, 1280),
    h: clampInt(h, 120, 2160, 720),
    fps: clampInt(fps, 1, 60, 30),
    tracks: [
      { id: 't-video', kind: 'video', label: 'Vidéo', clips: [] },
      { id: 't-audio', kind: 'audio', label: 'Audio', clips: [] },
      { id: 't-text', kind: 'text', label: 'Textes', clips: [] }
    ]
  };
}

function clampInt(v, min, max, dft) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : dft;
}

let seq = 0;
export function nextClipId(prefix = 'c') {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}`;
}

export function totalDuration(project) {
  let max = 0;
  for (const t of project.tracks) for (const c of t.clips) max = Math.max(max, c.start + c.dur);
  return round3(max);
}

export function getTrack(project, trackId) {
  return project.tracks.find((t) => t.id === trackId) || null;
}

// Ajoute un clip sur une piste (clampé à ne pas chevaucher un autre clip de la même piste).
export function addClip(project, trackId, clip) {
  const track = getTrack(project, trackId);
  if (!track) throw new Error(`Piste inconnue: ${trackId}`);
  if (!clip || typeof clip !== 'object') throw new Error('Clip invalide');
  const kindOk = { video: ['video', 'image'], audio: ['audio'], text: ['text'] }[track.kind] || [clip.kind];
  if (!kindOk.includes(clip.kind)) throw new Error(`Un clip « ${clip.kind} » ne va pas sur une piste « ${track.kind} »`);
  const c = {
    id: typeof clip.id === 'string' && clip.id ? clip.id : nextClipId(),
    trackId,
    start: Math.max(0, round3(Number(clip.start) || 0)),
    dur: Math.max(0.1, round3(Number(clip.dur) || 1)),
    src: typeof clip.src === 'string' ? clip.src.slice(0, 300) : '',
    in: Math.max(0, round3(Number(clip.in) || 0)),
    kind: clip.kind,
    text: typeof clip.text === 'string' ? clip.text.slice(0, 200) : '',
    style: clip.style && typeof clip.style === 'object'
      ? {
          color: typeof clip.style.color === 'string' ? clip.style.color.slice(0, 20) : '#ffffff',
          size: clampInt(clip.style.size, 8, 200, 48),
          x: clampInt(clip.style.x, 0, 3840, Math.round(project.w / 2)),
          y: clampInt(clip.style.y, 0, 2160, Math.round(project.h / 2))
        }
      : { color: '#ffffff', size: 48, x: Math.round(project.w / 2), y: Math.round(project.h / 2) },
    volume: typeof clip.volume === 'number' ? Math.max(0, Math.min(1, clip.volume)) : 1
  };
  // anti-chevauchement : pousse à droite le clip suivant s'il y en a un
  for (const other of track.clips) {
    if (other.id === c.id) continue;
    const oEnd = other.start + other.dur;
    if (c.start < oEnd && other.start < c.start + c.dur) {
      c.start = round3(oEnd);
    }
  }
  track.clips.push(c);
  track.clips.sort((a, b) => a.start - b.start);
  return c;
}

export function removeClip(project, clipId) {
  for (const t of project.tracks) {
    const i = t.clips.findIndex((c) => c.id === clipId);
    if (i >= 0) { t.clips.splice(i, 1); return true; }
  }
  return false;
}

export function getClip(project, clipId) {
  for (const t of project.tracks) {
    const c = t.clips.find((x) => x.id === clipId);
    if (c) return c;
  }
  return null;
}

// Déplace un clip sur la timeline (clampé dans [0, …] et sans chevauchement).
export function moveClip(project, clipId, newStart) {
  const c = getClip(project, clipId);
  if (!c) return null;
  const track = getTrack(project, c.trackId);
  let s = Math.max(0, round3(newStart));
  for (const other of track.clips) {
    if (other.id === c.id) continue;
    const oEnd = other.start + other.dur;
    if (s < oEnd && other.start < s + c.dur) s = round3(oEnd);
  }
  c.start = s;
  track.clips.sort((a, b) => a.start - b.start);
  return c;
}

// Trim : ajuste le point d'entrée et/ou la durée (jamais négatif).
export function trimClip(project, clipId, { in: newIn, dur: newDur } = {}) {
  const c = getClip(project, clipId);
  if (!c) return null;
  if (typeof newIn === 'number' && Number.isFinite(newIn)) c.in = Math.max(0, round3(newIn));
  if (typeof newDur === 'number' && Number.isFinite(newDur)) c.dur = Math.max(0.1, round3(newDur));
  return c;
}

// Découpe un clip en deux au temps t (t relatif au début du clip).
export function splitClip(project, clipId, at) {
  const c = getClip(project, clipId);
  if (!c) return null;
  const rel = Math.max(0.05, Math.min(c.dur - 0.05, round3(at)));
  const second = { ...c, id: nextClipId(), start: round3(c.start + rel), dur: round3(c.dur - rel), in: round3(c.in + rel) };
  c.dur = rel;
  const track = getTrack(project, c.trackId);
  track.clips.push(second);
  track.clips.sort((a, b) => a.start - b.start);
  return [c, second];
}

// Clips actifs à l'instant t (pour le rendu / la lecture).
export function clipsAt(project, t) {
  const out = [];
  for (const track of project.tracks) {
    for (const c of track.clips) {
      if (t >= c.start && t < c.start + c.dur) out.push({ ...c, trackKind: track.kind, localT: round3(t - c.start) });
    }
  }
  return out;
}

// Fondu enchaîné entre le clip et le suivant sur la même piste : alpha du clip courant à l'instant t.
export function fadeAlpha(project, clip, t, fadeDur = 0.5) {
  const track = getTrack(project, clip.trackId);
  const end = clip.start + clip.dur;
  const next = track.clips.find((c) => c.id !== clip.id && c.start >= end - 1e-9 && c.start < end + 0.5 + 1e-9 && Math.abs(c.start - end) < fadeDur);
  const localT = t - clip.start;
  let alpha = 1;
  if (localT >= clip.dur - fadeDur) alpha = Math.min(1, Math.max(0, (clip.dur - localT) / fadeDur));
  return { alpha: round3(alpha), hasNext: !!next };
}

// Plan de rendu d'une frame à l'instant t : liste d'opérations de dessin (pur).
export function framePlan(project, t) {
  const ops = [];
  const layers = [...project.tracks].sort((a, b) => (a.kind === 'text' ? 1 : 0) - (b.kind === 'text' ? 1 : 0));
  for (const track of layers) {
    for (const c of track.clips) {
      if (t < c.start || t >= c.start + c.dur) continue;
      const localT = round3(t - c.start);
      const fade = track.kind === 'video' ? fadeAlpha(project, c, t) : { alpha: 1, hasNext: false };
      ops.push({
        clipId: c.id,
        kind: c.kind,
        trackKind: track.kind,
        src: c.src,
        srcTime: round3(c.in + localT),
        alpha: fade.alpha,
        text: c.text,
        style: c.style,
        volume: c.volume
      });
    }
  }
  return ops;
}

// ---------------- (dé)sérialisation ----------------
export function sanitizeProject(input) {
  if (!input || typeof input !== 'object') return createProject();
  const p = createProject(typeof input.name === 'string' ? input.name.slice(0, 80) : 'Projet', input.w, input.h, input.fps);
  if (Array.isArray(input.tracks)) {
    p.tracks = [];
    for (const t of input.tracks.slice(0, 12)) {
      if (!t || !['video', 'audio', 'text'].includes(t.kind)) continue;
      const track = { id: typeof t.id === 'string' && t.id ? t.id : `t-${t.kind}-${p.tracks.length}`, kind: t.kind, label: String(t.label || t.kind).slice(0, 30), clips: [] };
      p.tracks.push(track); // d'abord la piste, ensuite les clips (addClip a besoin de la piste)
      if (Array.isArray(t.clips)) {
        for (const c of t.clips.slice(0, 200)) {
          try { addClip(p, track.id, { ...c, trackId: track.id }); } catch { /* clip invalide ignoré */ }
        }
      }
    }
  }
  if (!p.tracks.length) p.tracks = createProject().tracks;
  return p;
}

export function serializeProject(project) {
  return JSON.stringify({
    name: project.name, w: project.w, h: project.h, fps: project.fps,
    tracks: project.tracks.map((t) => ({ id: t.id, kind: t.kind, label: t.label, clips: t.clips }))
  });
}

export function deserializeProject(str) {
  try { return sanitizeProject(JSON.parse(str)); } catch { return createProject(); }
}

export function fmtTimecode(t, fps = 30) {
  const s = Math.max(0, Number(t) || 0);
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const f = Math.floor((s % 1) * fps);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(f).padStart(2, '0')}`;
}

function round3(v) { return Math.round(v * 1000) / 1000; }
