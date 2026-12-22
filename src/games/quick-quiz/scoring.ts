import type { QuizAnswerAction, QuizQuestion, QuizRoundResultItem } from './types';
import type { PlayerState } from '../../platform/types';

export const BASE_CORRECT_POINTS = 500;
export const MAX_SPEED_BONUS = 500;

/**
 * Speed-based scoring formula:
 * - Wrong or timed out: 0 pts
 * - Correct: 500 base + up to 500 speed bonus linearly decaying over timeLimitSec
 *   (Instant answer = 1,000 pts, buzzer beater = 500 pts)
 */
export function calculateSpeedScore(
  isCorrect: boolean,
  elapsedMs: number,
  timeLimitSec: number
): number {
  if (!isCorrect) return 0;
  const limitMs = Math.max(1000, timeLimitSec * 1000);
  const ratio = Math.min(1, Math.max(0, 1 - elapsedMs / limitMs));
  return Math.round(BASE_CORRECT_POINTS + MAX_SPEED_BONUS * ratio);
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

  for (const player of Object.values(players)) {
    const action = rawActions?.[player.id] as QuizAnswerAction | undefined;
    const hasAnswered =
      action &&
      typeof action.optionIndex === 'number' &&
      action.optionIndex >= 0 &&
      action.optionIndex <= 3;
    const optionIndex = hasAnswered ? action.optionIndex : null;
    const rawElapsed =
      hasAnswered &&
      typeof roundStartedAt === 'number' &&
      typeof action.answeredAt === 'number'
        ? action.answeredAt - roundStartedAt
        : hasAnswered && typeof action.elapsedMs === 'number'
          ? action.elapsedMs
          : limitMs;
    const elapsedMs = hasAnswered
      ? Math.min(limitMs, Math.max(0, Math.round(rawElapsed)))
      : null;
    const isCorrect = optionIndex === question.correctIndex;
    const pointsEarned =
      hasAnswered && elapsedMs !== null
        ? calculateSpeedScore(isCorrect, elapsedMs, timeLimitSec)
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
