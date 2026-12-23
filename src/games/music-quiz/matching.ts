import type { PlayerState } from '../../platform/types';
import type {
  MusicRoundResultItem,
  MusicSolveAction,
  MusicTrack,
} from './types';

export type GuessMatchResult = 'correct' | 'artist_match' | 'close' | 'miss';

const CHAR_EQUIV: Record<string, string> = {
  臺: '台',
  裡: '里',
  为: '為',
  爲: '為',
  妳: '你',
  牠: '他',
  著: '着',
};

/**
 * Strip subtitle suffixes like "(feat. ...)", "(Remastered)", "- Single", "[Live]"
 */
export function stripTrackSubtitles(title: string): string {
  return title
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/\s*（[^）]*）/g, '')
    .replace(/\s*【[^】]*】/g, '')
    .replace(/\s*[-–—]\s*(single|remaster|live|acoustic|version|ver\.?|remix|from .*).*$/i, '')
    .trim();
}

export function normalizeText(input: string): string {
  const mapped = input
    .normalize('NFKC')
    .toLowerCase()
    .split('')
    .map((ch) => CHAR_EQUIV[ch] || ch)
    .join('');

  return mapped
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .trim();
}

/**
 * Canonical signature for deduplicating identical songs across different iTunes track IDs
 * (e.g., Single vs. Album vs. Greatest Hits editions).
 */
export function getTrackSignature(
  track: Pick<MusicTrack, 'trackName' | 'artistName'>
): string {
  const title = normalizeText(stripTrackSubtitles(track.trackName));
  const artist = normalizeText(stripTrackSubtitles(track.artistName));
  return `${title}::${artist}`;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

function charOverlapRatio(a: string, b: string): number {
  if (!a || !b) return 0;
  const setA = new Set(a.split(''));
  let hits = 0;
  for (const ch of b) {
    if (setA.has(ch)) hits++;
  }
  return hits / Math.max(a.length, b.length);
}

export function evaluateMusicGuess(
  rawGuess: string,
  track: MusicTrack
): GuessMatchResult {
  const guess = normalizeText(rawGuess);
  if (!guess) return 'miss';

  const coreTitle = stripTrackSubtitles(track.trackName);
  const candidates = Array.from(
    new Set(
      [
        track.trackName,
        coreTitle,
        ...(track.aliases || []),
      ]
        .map(normalizeText)
        .filter(Boolean)
    )
  );

  // 1. Exact or very tight typo match on title / alias
  for (const target of candidates) {
    if (guess === target) return 'correct';
    if (target.length >= 4 && levenshtein(guess, target) <= 1) {
      return 'correct';
    }
    if (target.length >= 8 && levenshtein(guess, target) <= 2) {
      return 'correct';
    }
  }

  // 2. Check if user guessed the artist name (fun Gartic-style nudge!)
  const normArtist = normalizeText(stripTrackSubtitles(track.artistName));
  if (
    normArtist &&
    (guess === normArtist ||
      (normArtist.length >= 3 && levenshtein(guess, normArtist) <= 1))
  ) {
    return 'artist_match';
  }

  // 3. Check if guess is close to any title candidate
  for (const target of candidates) {
    if (target.length >= 2) {
      const dist = levenshtein(guess, target);
      if (dist <= 2 && guess.length >= 2) return 'close';
      if (
        (target.includes(guess) && guess.length >= Math.max(2, Math.ceil(target.length * 0.5))) ||
        (guess.includes(target) && target.length >= 2)
      ) {
        return 'close';
      }
      if (charOverlapRatio(guess, target) >= 0.65 && guess.length >= 2) {
        return 'close';
      }
    }
  }

  return 'miss';
}

/**
 * Gartic-style progressive masked title hint:
 * - revealChars = 0: "_ _ _ _"
 * - revealChars = 1: reveals 1st non-space character
 * - revealChars = 2: reveals 1st + middle character for longer titles
 */
export function buildMaskedTitle(title: string, revealLevel: 0 | 1 | 2): {
  masked: string;
  charCount: number;
} {
  const clean = stripTrackSubtitles(title) || title;
  const chars = Array.from(clean);
  const letterIndices: number[] = [];

  chars.forEach((ch, idx) => {
    if (/[\p{L}\p{N}]/u.test(ch)) {
      letterIndices.push(idx);
    }
  });

  const revealed = new Set<number>();
  if (revealLevel >= 1 && letterIndices.length >= 2) {
    revealed.add(letterIndices[0]);
  }
  if (revealLevel >= 2 && letterIndices.length >= 5) {
    revealed.add(letterIndices[Math.floor(letterIndices.length / 2)]);
  }

  const masked = chars
    .map((ch, idx) => {
      if (!/[\p{L}\p{N}]/u.test(ch)) return ch === ' ' ? '  ' : ch;
      return revealed.has(idx) ? ch : '_';
    })
    .join(' ');

  return { masked, charCount: letterIndices.length };
}

export const MUSIC_BASE_POINTS = 200;
export const MUSIC_MAX_SPEED_BONUS = 600;
export const MUSIC_SPEED_CURVE_EXPONENT = 1.8;
const RANK_BONUSES = [200, 120, 60, 25];

export function calculateMusicScore(
  elapsedMs: number,
  timeLimitSec: number,
  solveRank: number // 1-based
): number {
  const limitMs = Math.max(1000, timeLimitSec * 1000);
  const ratio = Math.min(1, Math.max(0, 1 - elapsedMs / limitMs));
  const speedBonus =
    MUSIC_MAX_SPEED_BONUS * Math.pow(ratio, MUSIC_SPEED_CURVE_EXPONENT);
  const rankBonus = RANK_BONUSES[solveRank - 1] ?? 0;
  return Math.round(MUSIC_BASE_POINTS + speedBonus + rankBonus);
}

export const DJ_BASE_REWARD = 300;
export const DJ_PER_SOLVER_BONUS = 100;
export const DJ_MAX_REWARD = 700;
export const DJ_ZERO_SOLVER_PENALTY = -200;

export function evaluateMusicRound(
  players: Record<string, PlayerState>,
  rawSolves: Record<string, unknown> | null,
  timeLimitSec: number,
  pickerId?: string | null,
  roundStartedAt?: number
): {
  results: MusicRoundResultItem[];
  playerPatches: Record<string, Partial<PlayerState>>;
} {
  const limitMs = timeLimitSec * 1000;
  const solvedList: { playerId: string; elapsedMs: number }[] = [];

  for (const player of Object.values(players)) {
    if (pickerId && player.id === pickerId) continue;
    const action = rawSolves?.[player.id] as MusicSolveAction | undefined;
    if (action?.solved) {
      const rawElapsed =
        typeof roundStartedAt === 'number' &&
        typeof action.answeredAt === 'number'
          ? action.answeredAt - roundStartedAt
          : typeof action.elapsedMs === 'number'
            ? action.elapsedMs
            : limitMs;
      solvedList.push({
        playerId: player.id,
        elapsedMs: Math.min(limitMs, Math.max(0, Math.round(rawElapsed))),
      });
    }
  }

  solvedList.sort((a, b) => a.elapsedMs - b.elapsedMs);
  const rankByPlayer = new Map<string, { rank: number; elapsedMs: number }>();
  let prevElapsed: number | null = null;
  let prevRank = 0;
  solvedList.forEach((item, idx) => {
    const rank =
      prevElapsed !== null && item.elapsedMs === prevElapsed
        ? prevRank
        : idx + 1;
    rankByPlayer.set(item.playerId, {
      rank,
      elapsedMs: item.elapsedMs,
    });
    prevElapsed = item.elapsedMs;
    prevRank = rank;
  });

  const solverCount = solvedList.length;
  const results: MusicRoundResultItem[] = [];
  const playerPatches: Record<string, Partial<PlayerState>> = {};

  for (const player of Object.values(players)) {
    const isPicker = Boolean(pickerId && player.id === pickerId);

    if (isPicker) {
      const djDelta =
        solverCount > 0
          ? Math.min(
              DJ_MAX_REWARD,
              DJ_BASE_REWARD + (solverCount - 1) * DJ_PER_SOLVER_BONUS
            )
          : DJ_ZERO_SOLVER_PENALTY;
      const newScore = Math.max(0, (player.score || 0) + djDelta);

      results.push({
        playerId: player.id,
        optionIndex: null,
        isCorrect: solverCount > 0,
        elapsedMs: null,
        pointsEarned: djDelta,
        solveRank: null,
        isPicker: true,
      });

      playerPatches[player.id] = {
        score: newScore,
      };
      continue;
    }

    const solved = rankByPlayer.get(player.id);
    const isCorrect = Boolean(solved);
    const pointsEarned = solved
      ? calculateMusicScore(solved.elapsedMs, timeLimitSec, solved.rank)
      : 0;

    const newScore = (player.score || 0) + pointsEarned;
    const newStreak = isCorrect ? (player.streak || 0) + 1 : 0;
    const newMaxStreak = Math.max(player.maxStreak || 0, newStreak);
    const newCorrectCount = (player.correctCount || 0) + (isCorrect ? 1 : 0);
    const newTotalResponseMs =
      (player.totalResponseMs || 0) + (solved ? solved.elapsedMs : 0);

    results.push({
      playerId: player.id,
      optionIndex: null,
      isCorrect,
      elapsedMs: solved ? solved.elapsedMs : null,
      pointsEarned,
      solveRank: solved ? solved.rank : null,
      isPicker: false,
    });

    playerPatches[player.id] = {
      score: newScore,
      streak: newStreak,
      maxStreak: newMaxStreak,
      correctCount: newCorrectCount,
      totalResponseMs: newTotalResponseMs,
    };
  }

  results.sort((a, b) => {
    if (Boolean(a.isPicker) !== Boolean(b.isPicker)) return a.isPicker ? 1 : -1;
    if (a.isCorrect !== b.isCorrect) return a.isCorrect ? -1 : 1;
    if (b.pointsEarned !== a.pointsEarned) return b.pointsEarned - a.pointsEarned;
    return (a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity);
  });

  return { results, playerPatches };
}
