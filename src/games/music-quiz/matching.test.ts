import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../platform/types';
import {
  buildMaskedTitle,
  calculateMusicScore,
  DJ_BASE_REWARD,
  DJ_PER_SOLVER_BONUS,
  DJ_ZERO_SOLVER_PENALTY,
  evaluateMusicGuess,
  evaluateMusicRound,
  getTrackSignature,
  normalizeText,
  stripTrackSubtitles,
} from './matching';
import type { MusicTrack } from './types';

function makePlayer(id: string, overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    id,
    name: id,
    color: 'blue',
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

const sampleTrack: MusicTrack = {
  id: 't1',
  trackName: '晴天 (Remastered 2024)',
  artistName: '周杰倫',
  aliases: ['Sunny Day'],
  previewUrl: 'https://example.com/a.m4a',
  artworkUrl: 'https://example.com/a.jpg',
};

describe('music-quiz matching & DJ scoring', () => {
  it('strips subtitles, normalizes punctuation/case/variants, and deduplicates signatures', () => {
    expect(stripTrackSubtitles('晴天 (feat. 嘉賓) [Live]')).toBe('晴天');
    expect(normalizeText('臺北！Hello World~')).toBe('台北helloworld');
    expect(
      getTrackSignature({ trackName: '晴天 (Single)', artistName: '周杰倫' })
    ).toBe(getTrackSignature({ trackName: '晴天 [Remastered]', artistName: '周杰倫' }));
  });

  it('classifies exact, alias, artist_match, close, and miss guesses accurately', () => {
    expect(evaluateMusicGuess('晴天', sampleTrack)).toBe('correct');
    expect(evaluateMusicGuess('sunny day!', sampleTrack)).toBe('correct');
    expect(evaluateMusicGuess('周杰倫', sampleTrack)).toBe('artist_match');
    expect(evaluateMusicGuess('晴天氣', sampleTrack)).toBe('close');
    expect(evaluateMusicGuess('完全不相干的歌曲', sampleTrack)).toBe('miss');
  });

  it('builds progressive masked titles for levels 0, 1, and 2', () => {
    const lv0 = buildMaskedTitle('告白氣球嗎', 0);
    const lv1 = buildMaskedTitle('告白氣球嗎', 1);
    const lv2 = buildMaskedTitle('告白氣球嗎', 2);
    expect(lv0.charCount).toBe(5);
    expect(lv0.masked).toBe('_ _ _ _ _');
    expect(lv1.masked.startsWith('告')).toBe(true);
    expect(lv2.masked).toContain('氣');
  });

  it('computes versus DJ reward when solved and penalty when nobody solves', () => {
    const players: Record<string, PlayerState> = {
      dj: makePlayer('dj', { score: 500 }),
      p1: makePlayer('p1'),
      p2: makePlayer('p2'),
    };

    const solvedRound = evaluateMusicRound(
      players,
      { p1: { solved: true, answeredAt: 12_000 } },
      30,
      'dj',
      10_000
    );
    expect(solvedRound.playerPatches.dj.score).toBe(500 + DJ_BASE_REWARD);
    expect(solvedRound.playerPatches.p1.score).toBe(calculateMusicScore(2000, 30, 1));
    expect(solvedRound.playerPatches.p1.streak).toBe(1);

    const twoSolvedRound = evaluateMusicRound(
      players,
      {
        p1: { solved: true, answeredAt: 12_000 },
        p2: { solved: true, answeredAt: 14_000 },
      },
      30,
      'dj',
      10_000
    );
    expect(twoSolvedRound.playerPatches.dj.score).toBe(500 + DJ_BASE_REWARD + DJ_PER_SOLVER_BONUS);

    const zeroRound = evaluateMusicRound(players, {}, 30, 'dj', 10_000);
    expect(zeroRound.playerPatches.dj.score).toBe(500 + DJ_ZERO_SOLVER_PENALTY);
  });
});
