const clampInt = (v, min, max, dflt) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
};

export function sanitizeSession(input) {
  const s = input && typeof input === 'object' ? input : {};
  return {
    work: clampInt(s.work, 1, 120, 25),
    short: clampInt(s.short, 1, 60, 5),
    long: clampInt(s.long, 5, 60, 15),
    cycles: clampInt(s.cycles, 1, 10, 4),
    phase: ['work', 'short', 'long'].includes(s.phase) ? s.phase : 'work',
    cycle: clampInt(s.cycle, 1, 10, 1),
    remaining: clampInt(s.remaining, 0, 120 * 60, 25 * 60),
    running: !!s.running,
    endAt: Number.isFinite(s.endAt) ? s.endAt : null,
    completed: clampInt(s.completed, 0, 1000, 0)
  };
}

export function createSession(opts = {}) {
  const s = sanitizeSession({ ...opts, remaining: undefined });
  s.remaining = s.work * 60;
  return s;
}

export function phaseMinutes(s, phase = s.phase) {
  if (phase === 'work') return s.work;
  if (phase === 'short') return s.short;
  return s.long;
}

export function start(s, now = Date.now()) {
  if (s.running) return s;
  s.running = true;
  s.endAt = now + s.remaining * 1000;
  return s;
}

export function pause(s, now = Date.now()) {
  if (s.running) {
    s.remaining = Math.max(0, Math.round((s.endAt - now) / 1000));
    s.running = false;
    s.endAt = null;
  }
  return s;
}

export function reset(s) {
  s.phase = 'work';
  s.cycle = 1;
  s.remaining = s.work * 60;
  s.running = false;
  s.endAt = null;
  return s;
}

export function remaining(s, now = Date.now()) {
  if (s.running && s.endAt) return Math.max(0, Math.round((s.endAt - now) / 1000));
  return s.remaining;
}

export function progress(s, now = Date.now()) {
  const total = phaseMinutes(s) * 60;
  if (!total) return 0;
  return Math.min(1, Math.max(0, 1 - remaining(s, now) / total));
}

export function tick(s, now = Date.now()) {
  if (!s.running || !s.endAt || now < s.endAt) return { state: s, event: null };
  const finished = s.phase;
  if (finished === 'work') {
    s.completed += 1;
    const lastCycle = s.cycle >= s.cycles;
    s.phase = lastCycle ? 'long' : 'short';
  } else {
    if (finished === 'long') s.cycle = 1;
    else s.cycle = Math.min(s.cycles, s.cycle + 1);
    s.phase = 'work';
  }
  s.remaining = phaseMinutes(s) * 60;
  s.endAt = now + s.remaining * 1000;
  return { state: s, event: finished === 'work' ? 'work-done' : 'break-done' };
}

export function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
