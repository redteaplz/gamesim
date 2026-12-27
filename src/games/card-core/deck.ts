/**
 * Shared deck & turn helpers reusable across all turn-based card games in gamesim.
 */

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function randomPick<T>(items: readonly T[]): T | null {
  if (items.length === 0) return null;
  return items[Math.floor(Math.random() * items.length)] ?? null;
}

/**
 * Evenly deals `cardsPerPlayer` items from a deck to each player ID.
 */
export function dealCards<T>(
  deck: readonly T[],
  playerIds: readonly string[],
  cardsPerPlayer: number
): { hands: Record<string, T[]>; remaining: T[] } {
  const hands: Record<string, T[]> = {};
  let cursor = 0;
  for (const uid of playerIds) {
    hands[uid] = deck.slice(cursor, cursor + cardsPerPlayer);
    cursor += cardsPerPlayer;
  }
  return {
    hands,
    remaining: deck.slice(cursor),
  };
}

export function nextTurnIndex(
  currentIdx: number,
  playerCount: number,
  direction: 1 | -1 = 1
): number {
  if (playerCount <= 0) return 0;
  return (currentIdx + direction + playerCount) % playerCount;
}

export function countBy<T extends string>(items: readonly T[]): Record<T, number> {
  const out = {} as Record<T, number>;
  for (const item of items) {
    out[item] = (out[item] || 0) + 1;
  }
  return out;
}
