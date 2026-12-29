import type { DrawGuessSettings } from '../games/draw-and-guess/types';
import type { NinjaSettings } from '../games/night-of-the-ninja/types';
import type { WerewolfSettings } from '../games/one-night-werewolf/types';
import type { TakeFiveSettings } from '../games/take-five/types';
import type { TimeBombSettings } from '../games/time-bomb/types';

export const DEFAULT_TAKE_FIVE_SETTINGS: TakeFiveSettings = {
  mode: 'single',
  turnTimeSec: 30,
  targetPenalty: 66,
};

export function createDefaultTakeFiveSettings(): TakeFiveSettings {
  return { ...DEFAULT_TAKE_FIVE_SETTINGS };
}

export const DEFAULT_TIME_BOMB_SETTINGS: TimeBombSettings = {
  turnTimeSec: 45,
  uncertainRolePool: true,
  autoNextRound: true,
  roundBriefSec: 8,
};

export function createDefaultTimeBombSettings(): TimeBombSettings {
  return { ...DEFAULT_TIME_BOMB_SETTINGS };
}

export const DEFAULT_NINJA_SETTINGS: NinjaSettings = {
  targetScore: 10,
  actionTimeSec: 25,
  autoNextRound: true,
};

export function createDefaultNinjaSettings(): NinjaSettings {
  return { ...DEFAULT_NINJA_SETTINGS };
}

export const DEFAULT_WEREWOLF_SETTINGS: WerewolfSettings = {
  nightTimeSec: 45,
  discussionTimeSec: 180,
  voteTimeSec: 30,
  presetId: 'standard',
};

export function createDefaultWerewolfSettings(): WerewolfSettings {
  return { ...DEFAULT_WEREWOLF_SETTINGS };
}

export const VALID_DRAW_BANK_IDS = [
  'daily',
  'food',
  'animals',
  'actions',
  'places',
  'pop',
  'idioms',
] as const;

export const DEFAULT_DRAW_BANK_IDS = ['daily', 'food', 'animals', 'actions'];

export function createDefaultDrawGuessSettings(): DrawGuessSettings {
  return {
    bankIds: [...DEFAULT_DRAW_BANK_IDS],
    roundsPerPlayer: 2,
    drawTimeSec: 80,
    chooseTimeSec: 12,
    hintEnabled: true,
    autoNextRound: true,
  };
}

export function resolveDrawBankIds(bankIds?: string[] | null): string[] {
  const valid = new Set<string>(VALID_DRAW_BANK_IDS);
  const filtered = (bankIds || []).filter((id) => valid.has(id));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : [...DEFAULT_DRAW_BANK_IDS];
}
