export const OFFLINE_ACTION_GRACE_MS = 5_000;

/**
 * Evicts only the oldest entries (FIFO) from a dedup Set once it exceeds `maxSize`,
 * preventing duplicate replay of still-in-flight RTDB actions caused by `.clear()`.
 */
export function pruneProcessedIds(
  set: Set<string>,
  maxSize = 200,
  trimCount = Math.floor(maxSize / 2)
): void {
  if (set.size <= maxSize) return;
  let removed = 0;
  for (const id of set) {
    set.delete(id);
    removed += 1;
    if (removed >= trimCount) break;
  }
}

/**
 * Tracks how long a player has been continuously offline (`online === false`).
 * Clears the timer the moment they come back online, and returns true once they
 * have stayed offline for at least `graceMs` so games can auto-act/skip smoothly.
 */
export function isPlayerOfflinePastGrace(
  offlineSinceMap: Map<string, number>,
  uid: string,
  isOffline: boolean,
  now: number,
  graceMs = OFFLINE_ACTION_GRACE_MS
): boolean {
  if (!isOffline) {
    offlineSinceMap.delete(uid);
    return false;
  }
  const since = offlineSinceMap.get(uid);
  if (since === undefined) {
    offlineSinceMap.set(uid, now);
    return false;
  }
  return now - since >= graceMs;
}
