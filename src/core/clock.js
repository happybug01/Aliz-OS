export function createStopwatch() {
  return { elapsed: 0, running: false, startedAt: null };
}

export function startStopwatch(sw, now) {
  if (sw.running) return sw;
  sw.running = true;
  sw.startedAt = now;
  return sw;
}

export function stopStopwatch(sw, now) {
  if (!sw.running) return sw;
  sw.elapsed += now - sw.startedAt;
  sw.startedAt = null;
  sw.running = false;
  return sw;
}

export function toggleStopwatch(sw, now) {
  return sw.running ? stopStopwatch(sw, now) : startStopwatch(sw, now);
}

export function resetStopwatch(sw) {
  sw.elapsed = 0;
  sw.running = false;
  sw.startedAt = null;
  return sw;
}

export function stopwatchValue(sw, now) {
  return sw.elapsed + (sw.running && sw.startedAt !== null ? now - sw.startedAt : 0);
}

export function createCountdown(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    throw new Error('Durée invalide');
  }
  return { total: Math.round(totalSeconds), remaining: Math.round(totalSeconds), running: false, startedAt: null, base: Math.round(totalSeconds), finished: false };
}

export function startCountdown(cd, now) {
  if (cd.finished || cd.running) return cd;
  cd.running = true;
  cd.startedAt = now;
  cd.base = cd.remaining;
  return cd;
}

export function pauseCountdown(cd, now) {
  if (!cd.running) return cd;
  tickCountdown(cd, now);
  cd.running = false;
  cd.startedAt = null;
  return cd;
}

export function resetCountdown(cd) {
  cd.remaining = cd.total;
  cd.base = cd.total;
  cd.running = false;
  cd.startedAt = null;
  cd.finished = false;
  return cd;
}

export function tickCountdown(cd, now) {
  if (!cd.running || cd.startedAt === null) return cd;
  const elapsed = Math.floor((now - cd.startedAt) / 1000);
  const left = Math.max(0, cd.base - elapsed);
  cd.remaining = left;
  if (left <= 0) {
    cd.running = false;
    cd.startedAt = null;
    cd.finished = true;
  }
  return cd;
}

export function formatDuration(ms) {
  const totalCs = Math.max(0, Math.floor(ms / 10));
  const cs = totalCs % 100;
  const totalS = Math.floor(totalCs / 100);
  const s = totalS % 60;
  const m = Math.floor(totalS / 60) % 60;
  const h = Math.floor(totalS / 3600);
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${p(h)}:${p(m)}:${p(s)}.${p(cs)}` : `${p(m)}:${p(s)}.${p(cs)}`;
}

export function formatCountdown(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${p(h)}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}
