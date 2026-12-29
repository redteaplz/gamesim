import { describe, expect, it } from 'vitest';
import {
  isPlayerOfflinePastGrace,
  OFFLINE_ACTION_GRACE_MS,
  pruneProcessedIds,
} from './progressionSafety';

describe('progressionSafety', () => {
  it('prunes only the oldest FIFO entries while keeping recent IDs', () => {
    const set = new Set<string>(['a', 'b', 'c', 'd', 'e']);
    pruneProcessedIds(set, 4, 2);
    expect(Array.from(set)).toEqual(['c', 'd', 'e']);

    // No-op when within maxSize
    pruneProcessedIds(set, 4, 2);
    expect(Array.from(set)).toEqual(['c', 'd', 'e']);
  });

  it('tracks continuous offline duration and resets immediately on reconnect', () => {
    const map = new Map<string, number>();

    expect(isPlayerOfflinePastGrace(map, 'p1', true, 1000)).toBe(false);
    expect(isPlayerOfflinePastGrace(map, 'p1', true, 1000 + OFFLINE_ACTION_GRACE_MS - 1)).toBe(false);
    expect(isPlayerOfflinePastGrace(map, 'p1', true, 1000 + OFFLINE_ACTION_GRACE_MS)).toBe(true);

    // Reconnecting clears the grace timer
    expect(isPlayerOfflinePastGrace(map, 'p1', false, 9000)).toBe(false);
    expect(isPlayerOfflinePastGrace(map, 'p1', true, 9500)).toBe(false);
    expect(isPlayerOfflinePastGrace(map, 'p1', true, 9500 + OFFLINE_ACTION_GRACE_MS)).toBe(true);
  });
});
