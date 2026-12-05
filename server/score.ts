export function pointsFor(
  correct: boolean,
  elapsedMs: number,
  durationMs: number,
  isDouble: boolean,
) {
  if (!correct || durationMs <= 0) return 0;
  const remain = Math.min(durationMs, Math.max(0, durationMs - elapsedMs));
  const base = isDouble ? 2000 : 1000;
  const bonus = Math.round((base * 0.5 * remain) / durationMs);
  return base + bonus;
}
