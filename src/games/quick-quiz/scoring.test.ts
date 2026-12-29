import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../platform/types';
import {
  getQuestionDifficulty,
  resolveSelectedDifficulties,
} from './difficulty';
import { calculateSpeedScore, evaluateRound } from './scoring';
import type { QuizQuestion } from './types';

function makePlayer(id: string, overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    id,
    name: id,
    color: 'red',
    hat: null,
    score: 0,
    online: true,
    ready: true,
    joinedAt: 1,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,
    totalResponseMs: 0,
    ...overrides,
  };
}

const sampleQuestion: QuizQuestion = {
  id: 'q_test_1',
  prompt: '台灣最高的山是哪一座？',
  options: ['玉山', '雪山', '合歡山', '阿里山'],
  correctIndex: 0,
  difficulty: 1,
};

describe('quick-quiz scoring & difficulty', () => {
  it('awards 0 for wrong answers and higher score for faster correct answers', () => {
    expect(calculateSpeedScore(false, 500, 20, 1)).toBe(0);
    const instant = calculateSpeedScore(true, 0, 20, 1);
    const mid = calculateSpeedScore(true, 10_000, 20, 2);
    const late = calculateSpeedScore(true, 19_000, 20, 4);
    expect(instant).toBe(1000);
    expect(instant).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(late);
    expect(late).toBeGreaterThan(200);
  });

  it('tracks competition rank, streaks, maxStreak, and resets streak on wrong/timeout', () => {
    const players: Record<string, PlayerState> = {
      a: makePlayer('a', { streak: 2, maxStreak: 2 }),
      b: makePlayer('b', { streak: 2, maxStreak: 3 }),
      c: makePlayer('c', { streak: 4, maxStreak: 4 }),
      d: makePlayer('d', { streak: 1, maxStreak: 1 }),
    };

    const { results, playerPatches } = evaluateRound(
      players,
      {
        a: { optionIndex: 0, answeredAt: 11_000 },
        b: { optionIndex: 0, answeredAt: 11_000 }, // tie for 1st
        c: { optionIndex: 2, answeredAt: 12_000 }, // wrong
        // d timed out
      },
      sampleQuestion,
      20,
      10_000
    );

    const resA = results.find((r) => r.playerId === 'a')!;
    const resB = results.find((r) => r.playerId === 'b')!;
    expect(resA.solveRank).toBe(1);
    expect(resB.solveRank).toBe(1);
    expect(playerPatches.a.streak).toBe(3);
    expect(playerPatches.a.maxStreak).toBe(3);
    expect(playerPatches.b.streak).toBe(3);
    expect(playerPatches.b.maxStreak).toBe(3);
    expect(playerPatches.c.streak).toBe(0);
    expect(playerPatches.c.maxStreak).toBe(4);
    expect(playerPatches.d.streak).toBe(0);
    expect(playerPatches.d.score).toBe(0);
  });

  it('normalizes difficulty selection and reads explicit question difficulty', () => {
    expect(getQuestionDifficulty(sampleQuestion)).toBe(1);
    expect(resolveSelectedDifficulties(undefined)).toEqual([1, 2, 3]);
    expect(resolveSelectedDifficulties({ difficulties: [2, 1, 2] })).toEqual([1, 2]);
    expect(resolveSelectedDifficulties({ difficulties: [] })).toEqual([1, 2, 3]);
  });
});
