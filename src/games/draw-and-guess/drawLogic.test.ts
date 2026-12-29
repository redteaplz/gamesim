import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../platform/types';
import {
  buildTurnOrder,
  buildWordHint,
  calculateDrawerBonusPerSolve,
  calculateGuesserPoints,
  checkGuessMatch,
  normalizeGuessText,
  pickNextHintIndex,
} from './drawLogic';

function makePlayer(id: string, online = true): PlayerState {
  return {
    id,
    name: id,
    color: 'sky',
    hat: null,
    score: 0,
    online,
    ready: true,
    joinedAt: 1,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,
    totalResponseMs: 0,
  };
}

describe('drawLogic', () => {
  it('normalizes guesses and detects exact / close / miss', () => {
    expect(normalizeGuessText('  珍 珠 奶 茶 ！ ')).toBe('珍珠奶茶');
    expect(checkGuessMatch('珍珠奶茶', '珍珠奶茶')).toBe('exact');
    expect(checkGuessMatch('珍珠奶', '珍珠奶茶')).toBe('close');
    expect(checkGuessMatch('火山爆發', '珍珠奶茶')).toBe('miss');
  });

  it('builds hints and never reveals the last hidden character', () => {
    expect(buildWordHint('珍珠奶茶', [0, 2])).toBe('珍 _ 奶 _');
    expect(pickNextHintIndex('貓咪', [0])).toBeNull();
    const nextIdx = pickNextHintIndex('珍珠奶茶', [0, 2]);
    expect([1, 3]).toContain(nextIdx);
  });

  it('scores faster/earlier guessers higher and scales drawer bonus', () => {
    const first = calculateGuesserPoints(5_000, 60, 1);
    const second = calculateGuesserPoints(15_000, 60, 2);
    expect(first).toBeGreaterThan(second);
    expect(calculateDrawerBonusPerSolve(1)).toBe(120);
    expect(calculateDrawerBonusPerSolve(3)).toBe(95);
    expect(calculateDrawerBonusPerSolve(10)).toBe(45);
  });

  it('builds turn order from online players repeated by roundsPerPlayer', () => {
    const order = buildTurnOrder(
      [makePlayer('a'), makePlayer('b'), makePlayer('c', false)],
      2
    );
    expect(order).toHaveLength(4);
    expect(order).not.toContain('c');
    expect(order.filter((id) => id === 'a')).toHaveLength(2);
    expect(order.filter((id) => id === 'b')).toHaveLength(2);
  });
});
