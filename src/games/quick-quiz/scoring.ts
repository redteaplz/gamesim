import type { QuizAnswerAction, QuizQuestion, QuizRoundResultItem } from './types';
import type { PlayerState } from '../../platform/types';

export const BASE_CORRECT_POINTS = 200;
export const MAX_SPEED_BONUS = 600;
export const SPEED_CURVE_EXPONENT = 1.8;
export const RANK_BONUSES = [200, 120, 60, 25];

/**
 * High-discrimination speed-based scoring formula (max 1,000 pts):
 * - Wrong or timed out: 0 pts
 * - Correct: 200 base + up to 600 convex speed bonus ((1 - t/T)^1.8)
 *            + top-4 correct speed rank bonus (+200 / +120 / +60 / +25)
 */
export function calculateSpeedScore(
  isCorrect: boolean,
  elapsedMs: number,
  timeLimitSec: number,
  solveRank?: number | null // 1-based rank among correct answers
): number {
  if (!isCorrect) return 0;
  const limitMs = Math.max(1000, timeLimitSec * 1000);
  const ratio = Math.min(1, Math.max(0, 1 - elapsedMs / limitMs));
  const speedBonus = MAX_SPEED_BONUS * Math.pow(ratio, SPEED_CURVE_EXPONENT);
  const rankBonus =
    typeof solveRank === 'number' && solveRank >= 1
      ? (RANK_BONUSES[solveRank - 1] ?? 0)
      : 0;
  return Math.round(BASE_CORRECT_POINTS + speedBonus + rankBonus);
}

export function evaluateRound(
  players: Record<string, PlayerState>,
  rawActions: Record<string, unknown> | null,
  question: QuizQuestion,
  timeLimitSec: number,
  roundStartedAt?: number
): {
  results: QuizRoundResultItem[];
  playerPatches: Record<string, Partial<PlayerState>>;
} {
  const results: QuizRoundResultItem[] = [];
  const playerPatches: Record<string, Partial<PlayerState>> = {};
  const limitMs = timeLimitSec * 1000;

  // First pass: collect answers, normalized elapsedMs, and correctness
  const entries = Object.values(players).map((player) => {
    const action = rawActions?.[player.id] as QuizAnswerAction | undefined;
    const hasAnswered = Boolean(
      action &&
        typeof action.optionIndex === 'number' &&
        action.optionIndex >= 0 &&
        action.optionIndex <= 3
    );
    const optionIndex = hasAnswered ? action!.optionIndex : null;
    const rawElapsed =
      hasAnswered &&
      typeof roundStartedAt === 'number' &&
      typeof action!.answeredAt === 'number'
        ? action!.answeredAt - roundStartedAt
        : hasAnswered && typeof action!.elapsedMs === 'number'
          ? action!.elapsedMs
          : limitMs;
    const elapsedMs = hasAnswered
      ? Math.min(limitMs, Math.max(0, Math.round(rawElapsed)))
      : null;
    const isCorrect = optionIndex === question.correctIndex;
    return { player, hasAnswered, optionIndex, elapsedMs, isCorrect };
  });

  // Assign competition rank (1, 1, 3...) among correct answers sorted by elapsedMs
  const correctSorted = entries
    .filter((e) => e.isCorrect && e.elapsedMs !== null)
    .sort((a, b) => (a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity));
  const rankByPlayer = new Map<string, number>();
  let prevElapsed: number | null = null;
  let prevRank = 0;
  correctSorted.forEach((item, idx) => {
    const rank =
      prevElapsed !== null && item.elapsedMs === prevElapsed
        ? prevRank
        : idx + 1;
    rankByPlayer.set(item.player.id, rank);
    prevElapsed = item.elapsedMs;
    prevRank = rank;
  });

  // Second pass: compute scores & player stat patches
  for (const { player, hasAnswered, optionIndex, elapsedMs, isCorrect } of entries) {
    const solveRank = isCorrect ? (rankByPlayer.get(player.id) ?? null) : null;
    const pointsEarned =
      hasAnswered && elapsedMs !== null
        ? calculateSpeedScore(isCorrect, elapsedMs, timeLimitSec, solveRank)
        : 0;
    const newScore = (player.score || 0) + pointsEarned;
    const newStreak = isCorrect ? (player.streak || 0) + 1 : 0;
    const newMaxStreak = Math.max(player.maxStreak || 0, newStreak);
    const newCorrectCount = (player.correctCount || 0) + (isCorrect ? 1 : 0);
    const newTotalResponseMs =
      (player.totalResponseMs || 0) + (isCorrect && elapsedMs !== null ? elapsedMs : 0);

    results.push({
      playerId: player.id,
      optionIndex,
      isCorrect,
      elapsedMs,
      pointsEarned,
      solveRank,
    });

    playerPatches[player.id] = {
      score: newScore,
      streak: newStreak,
      maxStreak: newMaxStreak,
      correctCount: newCorrectCount,
      totalResponseMs: newTotalResponseMs,
    };
  }

  // Sort fastest correct answers first for round highlight
  results.sort((a, b) => {
    if (a.isCorrect !== b.isCorrect) return a.isCorrect ? -1 : 1;
    if (b.pointsEarned !== a.pointsEarned) return b.pointsEarned - a.pointsEarned;
    return (a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity);
  });

  return { results, playerPatches };
}
