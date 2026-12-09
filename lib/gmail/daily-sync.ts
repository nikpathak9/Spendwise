const day = 86400000;
const indiaOffset = 330 * 60000;

export function nextDailySync(now: number) {
  return (Math.floor((now + indiaOffset) / day) + 1) * day - indiaOffset;
}
export function dailySyncDue(
  lastAttempt: string | null | undefined,
  now: number,
) {
  const previous = lastAttempt ? Date.parse(lastAttempt) : NaN;
  return Number.isFinite(previous) &&
    Math.floor((previous + indiaOffset) / day) >=
      Math.floor((now + indiaOffset) / day)
    ? nextDailySync(now)
    : now;
}
export type DailySyncCheckpoint = {
  attemptedAt?: string | null;
  lastChecked?: string | null;
  pending?: boolean;
  retryAfter?: string | null;
};
export function checkpointDue(
  checkpoint: DailySyncCheckpoint | undefined,
  now: number,
) {
  const retry = checkpoint?.retryAfter
    ? Date.parse(checkpoint.retryAfter)
    : NaN;
  if (retry > now) return retry;
  return checkpoint?.pending
    ? now
    : dailySyncDue(checkpoint?.attemptedAt || checkpoint?.lastChecked, now);
}
