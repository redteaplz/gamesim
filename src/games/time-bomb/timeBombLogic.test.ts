import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../platform/types';
import {
  applyTimeBombAction,
  buildInitialDeck,
  buildRolePool,
  createDefaultTimeBombSettings,
  createInitialTimeBombGame,
  getCardsPerPlayerForRound,
  tickTimeBomb,
} from './timeBombLogic';

function makePlayers(count: number): PlayerState[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `tb${i + 1}`,
    name: `拆彈手${i + 1}`,
    color: 'green',
    hat: null,
    score: 0,
    online: true,
    ready: true,
    joinedAt: i + 1,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,
    totalResponseMs: 0,
  }));
}

describe('timeBombLogic', () => {
  it('deals 5 -> 4 -> 3 -> 2 cards across rounds 1 to 4', () => {
    expect([1, 2, 3, 4].map(getCardsPerPlayerForRound)).toEqual([5, 4, 3, 2]);
  });

  it('builds balanced role pools and deck sizes for 4-8 players', () => {
    for (let count = 4; count <= 8; count += 1) {
      const { roles } = buildRolePool(count, false);
      expect(roles).toHaveLength(count);
      const { roles: uncertainRoles } = buildRolePool(count, true);
      expect(uncertainRoles.length).toBeGreaterThanOrEqual(count);
      const deck = buildInitialDeck(count);
      expect(deck).toHaveLength(count * 5);
      expect(deck.filter((c) => c === 'bomb')).toHaveLength(1);
      expect(deck.filter((c) => c === 'defuse')).toHaveLength(count);
    }
  });

  it('rejects self-cutting and lets bombers win if bomb is cut', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialTimeBombGame(
      players,
      createDefaultTimeBombSettings(),
      1000
    );

    // Move out of claim phase
    state.phase = 'playing';
    const cutter = state.activeCutterId;
    expect(
      applyTimeBombAction(state, hostSecret, privateStates, {
        uid: cutter,
        type: 'cut',
        targetId: cutter,
        slotIndex: 0,
      }, 2000)
    ).toBe(false);

    // Plant bomb into another player's slot 0
    const target = state.playerOrder.find((id) => id !== cutter)!;
    hostSecret.hiddenHands[target][0] = 'bomb';
    expect(
      applyTimeBombAction(state, hostSecret, privateStates, {
        uid: cutter,
        type: 'cut',
        targetId: target,
        slotIndex: 0,
      }, 2000)
    ).toBe(true);
    expect(state.phase).toBe('reveal');

    // Finish reveal -> bomber wins
    expect(tickTimeBomb(state, hostSecret, privateStates, state.phaseEndsAt + 1)).toBe(true);
    expect(state.phase).toBe('finished');
    expect(state.winnerTeam).toBe('bomber');
    expect(state.winReason).toBe('bomb');
  });

  it('lets defusers win immediately once all defuse wires are found', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialTimeBombGame(
      players,
      createDefaultTimeBombSettings(),
      1000
    );
    state.phase = 'playing';
    state.defuseFound = state.defuseTotal - 1;

    const cutter = state.activeCutterId;
    const target = state.playerOrder.find((id) => id !== cutter)!;
    hostSecret.hiddenHands[target][0] = 'defuse';

    expect(
      applyTimeBombAction(state, hostSecret, privateStates, {
        uid: cutter,
        type: 'cut',
        targetId: target,
        slotIndex: 0,
      }, 2000)
    ).toBe(true);
    expect(tickTimeBomb(state, hostSecret, privateStates, state.phaseEndsAt + 1)).toBe(true);
    expect(state.phase).toBe('finished');
    expect(state.winnerTeam).toBe('defuser');
    expect(state.winReason).toBe('defused');
  });

  it('lets bombers win when round 4 ends without finding all defuses', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialTimeBombGame(
      players,
      createDefaultTimeBombSettings(),
      1000
    );
    state.round = state.maxRounds;
    state.phase = 'playing';
    state.cutsThisRound = state.cutsPerRound - 1;
    state.defuseFound = 0;

    const cutter = state.activeCutterId;
    const target = state.playerOrder.find((id) => id !== cutter)!;
    hostSecret.hiddenHands[target][0] = 'safe';

    applyTimeBombAction(state, hostSecret, privateStates, {
      uid: cutter,
      type: 'cut',
      targetId: target,
      slotIndex: 0,
    }, 2000);
    tickTimeBomb(state, hostSecret, privateStates, state.phaseEndsAt + 1);
    expect(state.phase).toBe('finished');
    expect(state.winnerTeam).toBe('bomber');
    expect(state.winReason).toBe('timeout');
  });

  it('handles Firebase RTDB stripped empty history array on first cut', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialTimeBombGame(
      players,
      createDefaultTimeBombSettings(),
      1000
    );
    state.phase = 'playing';
    state.history = undefined as unknown as typeof state.history;
    const cutter = state.activeCutterId;
    const target = state.playerOrder.find((id) => id !== cutter)!;
    hostSecret.hiddenHands[target][0] = 'safe';

    const ok = applyTimeBombAction(
      state,
      hostSecret,
      privateStates,
      { uid: cutter, type: 'cut', targetId: target, slotIndex: 0 },
      2000
    );
    expect(ok).toBe(true);
    expect(state.history).toHaveLength(1);
  });

  it('advances cleanly instead of looping forever when no valid cut targets remain on timeout', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialTimeBombGame(
      players,
      createDefaultTimeBombSettings(),
      1000
    );
    state.phase = 'playing';
    state.round = 1;
    state.phaseEndsAt = 1500;
    const cutter = state.activeCutterId;
    for (const uid of state.playerOrder) {
      if (uid === cutter) continue;
      state.players[uid].slots = state.players[uid].slots.map((s) => ({
        ...s,
        revealed: 'safe',
      }));
    }

    expect(tickTimeBomb(state, hostSecret, privateStates, 2000)).toBe(true);
    expect(state.phase).toBe('round_end');
  });

  it('gives dealt slots a non-null idx and recovers cleanly if Firebase RTDB strips slots', async () => {
    const { getValidCutTargets, normalizeTimeBombState } = await import('./timeBombLogic');
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialTimeBombGame(
      players,
      createDefaultTimeBombSettings(),
      1000
    );

    // Every face-down slot has a non-null primitive idx so RTDB preserves the object
    for (const uid of state.playerOrder) {
      expect(state.players[uid].slots).toHaveLength(5);
      state.players[uid].slots.forEach((slot, i) => {
        expect(slot.idx).toBe(i);
      });
    }

    // Simulate older build whose slots were completely stripped by Firebase RTDB
    for (const uid of state.playerOrder) {
      state.players[uid].slots = undefined as unknown as typeof state.players[string]['slots'];
    }
    expect(getValidCutTargets(state, state.activeCutterId)).toEqual([]);

    const repaired = normalizeTimeBombState(state, hostSecret);
    expect(repaired).toBe(true);
    expect(getValidCutTargets(state, state.activeCutterId)).toHaveLength(15);

    // Advancing to round 2 must succeed without throwing even if slots were stripped again
    state.phase = 'round_end';
    state.phaseEndsAt = 1500;
    for (const uid of state.playerOrder) {
      state.players[uid].slots = undefined as unknown as typeof state.players[string]['slots'];
    }
    expect(() => tickTimeBomb(state, hostSecret, privateStates, 2000)).not.toThrow();
    expect(state.round).toBe(2);
    expect(state.players[state.playerOrder[0]].slots).toHaveLength(4);
    expect(state.players[state.playerOrder[0]].slots[0].idx).toBe(0);
  });
});
