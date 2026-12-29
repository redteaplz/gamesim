import { randomFloorSpot } from './roomGeometry';
import type { PlayerState, RoomData } from './types';

/** Plaza points rewarded to top 3 finishers of Quick Quiz, Music Quiz, and Draw & Guess */
export const TOP3_PLAZA_PTS = [100, 80, 50] as const;

/**
 * Builds an RTDB patch awarding plazaPts (+100 / +80 / +50) to the top 3 players
 * who scored > 0 points. Safe to merge inside the host's finish `patchRoom` call
 * so awards happen exactly once per game.
 */
export function buildTop3PlazaPtsPatch(
  players: PlayerState[]
): Record<string, number> {
  const ranked = [...players]
    .filter(
      (p) =>
        Boolean(p && typeof p.id === 'string' && p.id) &&
        p.online !== false &&
        (p.score ?? 0) > 0
    )
    .sort((a, b) => {
      if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
      return (a.totalResponseMs || 0) - (b.totalResponseMs || 0);
    });

  const patch: Record<string, number> = {};
  ranked.slice(0, 3).forEach((p, idx) => {
    const cur = typeof p.plazaPts === 'number' ? p.plazaPts : 0;
    patch[`players/${p.id}/plazaPts`] = cur + TOP3_PLAZA_PTS[idx];
  });
  return patch;
}

const PERSISTENT_FEED_BUCKETS = new Set(['hotpot', 'cat']);

/**
 * Builds an RTDB patch clearing transient game feed buckets (e.g. guess chat / music hints)
 * while strictly preserving persistent New Year plaza buckets (`hotpot`, `cat`).
 */
export function buildGameFeedClearPatch(
  feed?: Record<string, unknown> | null
): Record<string, null> {
  if (!feed || typeof feed !== 'object') return {};
  const patch: Record<string, null> = {};
  for (const key of Object.keys(feed)) {
    if (!PERSISTENT_FEED_BUCKETS.has(key)) {
      patch[`feed/${key}`] = null;
    }
  }
  return patch;
}

/**
 * Builds an RTDB patch resetting all non-host non-bot players' ready state and chair seat
 * when returning from any game back to the waiting lobby, preventing stale auto-ready states.
 */
export function buildReturnToWaitingPlayersPatch(
  room: RoomData,
  nowTs: number
): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    'meta/playingPlayerIds': null,
    'meta/playingPlayerMap': null,
    [`players/${room.meta.hostId}/pos/em`]: null,
  };
  for (const p of Object.values(room.players || {})) {
    if (!p || !p.id || p.id === room.meta.hostId || p.isBot) continue;
    const spot = randomFloorSpot();
    patch[`players/${p.id}/ready`] = false;
    patch[`players/${p.id}/pos`] = {
      x: spot.x,
      y: spot.y,
      c: null,
      pr: null,
      em: null,
      ef: null,
      ...(p.pos?.r !== undefined ? { r: p.pos.r } : {}),
      ...(p.pos?.carry !== undefined ? { carry: p.pos.carry } : {}),
      ...(p.pos?.hp !== undefined ? { hp: p.pos.hp } : {}),
      t: nowTs,
    };
  }
  return patch;
}
