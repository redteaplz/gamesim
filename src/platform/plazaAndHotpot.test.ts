import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildGameFeedClearPatch,
  buildReturnToWaitingPlayersPatch,
  buildTop3PlazaPtsPatch,
} from './plazaRewards';
import type { PlayerState, RoomData } from './types';
import {
  DREAM_INGREDIENTS,
  getIngredientById,
  getIngredientPoints,
  HOTPOT_INGREDIENTS,
  pickIngredientBySource,
} from '../components/hotpot/hotpotData';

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

describe('plazaRewards & hotpotData', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('awards +100 / +80 / +50 plazaPts to top 3 players with score > 0', () => {
    const patch = buildTop3PlazaPtsPatch([
      makePlayer('p1', { score: 900, plazaPts: 20 }),
      makePlayer('p2', { score: 700, plazaPts: 0 }),
      makePlayer('p3', { score: 500 }),
      makePlayer('p4', { score: 0, plazaPts: 10 }),
      makePlayer('p5', { score: 800, online: false }),
    ]);

    expect(patch).toEqual({
      'players/p1/plazaPts': 120,
      'players/p2/plazaPts': 80,
      'players/p3/plazaPts': 50,
    });
  });

  it('preserves hotpot and cat feed buckets when clearing transient game feeds', () => {
    const patch = buildGameFeedClearPatch({
      hotpot: { a: 1 },
      cat: { b: 2 },
      '0': { msg: 'hi' },
      music: { hint: 1 },
    });

    expect(patch).toEqual({
      'feed/0': null,
      'feed/music': null,
    });
  });

  it('preserves r/carry/hp on return to waiting while resetting ready/seat and clearing playingPlayerIds', () => {
    const drop = { i: 'wagyu', t: 10 };
    const room = {
      meta: { code: 'TEST', hostId: 'h1', status: 'playing', playingPlayerIds: ['h1', 'p1'] },
      players: {
        h1: makePlayer('h1', { pos: { x: 20, y: 30, c: 1, em: '🔥', r: 'garden', carry: 'wagyu', hp: drop, t: 10 } }),
        p1: makePlayer('p1', { ready: true, pos: { x: 40, y: 50, c: 2, em: 'hi', r: 'garden', carry: 'taro', hp: drop, t: 10 } }),
      },
    } as unknown as RoomData;

    const patch = buildReturnToWaitingPlayersPatch(room, 999);
    expect(patch['meta/playingPlayerIds']).toBeNull();
    expect(patch['players/h1/pos/em']).toBeNull();
    expect(patch['players/p1/ready']).toBe(false);
    expect(patch['players/p1/pos']).toMatchObject({
      c: null,
      r: 'garden',
      carry: 'taro',
      hp: drop,
      t: 999,
    });
  });

  it('enforces unified ingredient point values (dream=80, fine=30, regular=10, mine=0)', () => {
    expect(DREAM_INGREDIENTS).toHaveLength(8);
    for (const item of HOTPOT_INGREDIENTS) {
      if (item.tier === 'dream') expect(getIngredientPoints(item)).toBe(80);
      else if (item.tier === 'mine') expect(getIngredientPoints(item)).toBe(0);
      else if (item.fine) expect(getIngredientPoints(item)).toBe(30);
      else expect(getIngredientPoints(item)).toBe(10);
    }
    expect(getIngredientById('dragon_bone_broth')?.source).toBe('dog_trade');
    expect(getIngredientById('fresh_beef')?.fine).toBe(true);
    expect(getIngredientById('baby_bok_choy')?.fine).toBe(true);
  });

  it('keeps mine probability bands strictly fixed even when dream ingredients are already collected', () => {
    // Fish without buff: 0.00..0.16 dream -> falls back to non-dream common (NOT mine) when already collected
    vi.spyOn(Math, 'random').mockReturnValue(0.05);
    expect(pickIngredientBySource('fish', null, ['ise_lobster']).tier).toBe('common');

    // Fish without buff: 0.16..0.30 is ALWAYS pufferfish mine regardless of collected dreams
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    expect(pickIngredientBySource('fish', null, []).id).toBe('pufferfish');
    expect(pickIngredientBySource('fish', null, ['ise_lobster', 'magikarp']).id).toBe('pufferfish');

    // Garden without buff: 0.00..0.14 falls back to common when gold_cabbage collected
    vi.spyOn(Math, 'random').mockReturnValue(0.08);
    expect(pickIngredientBySource('garden', null, ['gold_cabbage']).tier).toBe('common');

    // Garden without buff: 0.14..0.30 is ALWAYS a mine
    vi.spyOn(Math, 'random').mockReturnValue(0.25);
    expect(pickIngredientBySource('garden', null, []).tier).toBe('mine');
    expect(pickIngredientBySource('garden', null, ['gold_cabbage', 'matsutake']).tier).toBe('mine');
  });

  it('uses equal 25% probabilities for 大吉/小吉/小凶/大凶 with lucky god and imp buffs', async () => {
    const { NEWYEAR_FORTUNES } = await import('../components/newYearDecorData');
    expect(NEWYEAR_FORTUNES).toHaveLength(4);
    expect(NEWYEAR_FORTUNES.map((f) => [f.name, f.weight, f.buffKind])).toEqual([
      ['大吉', 0.25, 'good'],
      ['小吉', 0.25, null],
      ['小凶', 0.25, null],
      ['大凶', 0.25, 'bad'],
    ]);
    const total = NEWYEAR_FORTUNES.reduce((sum, f) => sum + f.weight, 0);
    expect(total).toBeCloseTo(1, 5);
  });
});
