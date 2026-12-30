import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../platform/types';
import {
  buildAnimatedRowsSnapshot,
  computeRankedWinners,
  createDefaultTakeFiveSettings,
  createFullDeck,
  createInitialTakeFiveGame,
  dealTakeFiveHand,
  findLowestBullheadRowIndex,
  findTargetRowIndex,
  getBullheads,
  resolveTakeFivePlays,
  shouldFinishGameAfterHand,
  sumBullheads,
} from './takeFiveLogic';

const makePlayers = (count: number): PlayerState[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `玩家${i + 1}`,
    color: 'red',
    score: 0,
    ready: true,
    online: true,
    joinedAt: i + 1,
    totalResponseMs: 0,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,
  }));

describe('takeFiveLogic', () => {
  it('computes exact standard bullhead counts for 1..104', () => {
    expect(getBullheads(55)).toBe(7);
    expect(getBullheads(11)).toBe(5);
    expect(getBullheads(99)).toBe(5);
    expect(getBullheads(10)).toBe(3);
    expect(getBullheads(100)).toBe(3);
    expect(getBullheads(5)).toBe(2);
    expect(getBullheads(15)).toBe(2);
    expect(getBullheads(1)).toBe(1);
    expect(getBullheads(104)).toBe(1);
    const deck = createFullDeck();
    expect(deck).toHaveLength(104);
    expect(sumBullheads(deck)).toBe(171);
  });

  it('deals 10 sorted cards per player and 4 sorted starter rows (max 10 players = 104 cards)', () => {
    const ids = Array.from({ length: 10 }, (_, i) => `u${i}`);
    const { rows, hands } = dealTakeFiveHand(ids);
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r[0])).toEqual([...rows.map((r) => r[0])].sort((a, b) => a - b));
    const seen = new Set<number>(rows.map((r) => r[0]));
    for (const id of ids) {
      expect(hands[id]).toHaveLength(10);
      expect(hands[id]).toEqual([...hands[id]].sort((a, b) => a - b));
      for (const c of hands[id]) seen.add(c);
    }
    expect(seen.size).toBe(104);
  });

  it('finds closest smaller row tail or returns -1 when smaller than all rows', () => {
    const rows = [[10], [25], [40], [80]];
    expect(findTargetRowIndex(rows, 5)).toBe(-1);
    expect(findTargetRowIndex(rows, 12)).toBe(0);
    expect(findTargetRowIndex(rows, 39)).toBe(1);
    expect(findTargetRowIndex(rows, 100)).toBe(3);
  });

  it('resolves normal placements and 6th-card busts accurately', () => {
    const { state } = createInitialTakeFiveGame(makePlayers(3), createDefaultTakeFiveSettings(), 1000);
    const startRows = [
      [10, 12, 14, 16, 18], // 5 cards -> next card busts! (sum = 5)
      [30],
      [60],
      [90],
    ];
    const res = resolveTakeFivePlays({
      startRows,
      players: state.players,
      plays: [
        { uid: 'p2', card: 35 },
        { uid: 'p1', card: 20 }, // 6th card on row 0 -> eats 10,12,14,16,18 = 3+1+1+1+1 = 7
        { uid: 'p3', card: 95 },
      ],
      animPrefix: 't1',
    });

    expect(res.pausedChooser).toBeNull();
    expect(res.steps.map((s) => s.kind)).toEqual(['bust_6th', 'place', 'place']);
    expect(res.nextRows[0]).toEqual([20]);
    expect(res.nextRows[1]).toEqual([30, 35]);
    expect(res.nextRows[3]).toEqual([90, 95]);
    expect(res.players.p1.penalty).toBe(7);
    expect(res.players.p2.penalty).toBe(0);

    // Animated snapshot matches step-by-step progression
    expect(buildAnimatedRowsSnapshot(startRows, res.steps, 0)).toEqual(startRows);
    expect(buildAnimatedRowsSnapshot(startRows, res.steps, 1)[0]).toEqual([20]);
    expect(buildAnimatedRowsSnapshot(startRows, res.steps, 1)[1]).toEqual([30]);
    expect(buildAnimatedRowsSnapshot(startRows, res.steps, 3)).toEqual(res.nextRows);
  });

  it('pauses on lowest card below all rows and resumes after forcedFirstRowIndex', () => {
    const { state } = createInitialTakeFiveGame(makePlayers(2), createDefaultTakeFiveSettings(), 1000);
    const startRows = [[10, 55], [30], [50], [70]]; // row 1 has lowest bullheads (3 vs 8)
    expect(findLowestBullheadRowIndex(startRows)).toBe(1);

    const paused = resolveTakeFivePlays({
      startRows,
      players: state.players,
      plays: [
        { uid: 'p1', card: 4 },
        { uid: 'p2', card: 45 },
      ],
      animPrefix: 't2',
    });
    expect(paused.pausedChooser).toEqual({ uid: 'p1', card: 4 });
    expect(paused.revealedPlays[0].status).toBe('active');

    const resumed = resolveTakeFivePlays({
      startRows,
      players: state.players,
      plays: [
        { uid: 'p1', card: 4 },
        { uid: 'p2', card: 45 },
      ],
      animPrefix: 't2',
      forcedFirstRowIndex: 1,
    });
    expect(resumed.pausedChooser).toBeNull();
    expect(resumed.steps[0].kind).toBe('choose_row');
    expect(resumed.steps[0].rowIndex).toBe(1);
    expect(resumed.players.p1.penalty).toBe(3);
    expect(resumed.nextRows[0]).toEqual([10, 55]);
    // Card 45 now fits after 4 (tail=4) because row 1 became [4] (4 < 45 < 50)
    expect(resumed.nextRows[1]).toEqual([4, 45]);
  });

  it('determines winners by lowest penalty and honors single vs classic66 finish rules', () => {
    const { state } = createInitialTakeFiveGame(makePlayers(3), { mode: 'classic66', targetPenalty: 66 }, 1000);
    state.players.p1.penalty = 12;
    state.players.p2.penalty = 4;
    state.players.p3.penalty = 4;
    expect(shouldFinishGameAfterHand(state)).toBe(false);
    expect(computeRankedWinners(state.players)).toEqual(['p2', 'p3']);

    state.players.p1.penalty = 66;
    expect(shouldFinishGameAfterHand(state)).toBe(true);
  });

  it('handles Firebase RTDB stripped empty arrays/objects without crashing', () => {
    const { state } = createInitialTakeFiveGame(makePlayers(2), createDefaultTakeFiveSettings(), 1000);
    // Simulate RTDB removing empty arrays/objects
    const strippedState = {
      ...state,
      revealedPlays: undefined as unknown as typeof state.revealedPlays,
      resolveSteps: undefined as unknown as typeof state.resolveSteps,
      winnerIds: undefined as unknown as typeof state.winnerIds,
    };
    const res = resolveTakeFivePlays({
      startRows: [[10], [20], [30], [40]],
      players: strippedState.players,
      plays: [
        { uid: 'p1', card: 50 },
        { uid: 'p2', card: 99 },
      ],
      animPrefix: 'rtdb',
    });
    expect(res.steps.length).toBeGreaterThan(0);
    expect(() =>
      buildAnimatedRowsSnapshot(strippedState.preResolveRows, undefined as unknown as typeof res.steps, 2)
    ).not.toThrow();
  });
});
