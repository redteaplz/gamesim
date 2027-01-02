import type { FortuneEffect } from '../platform/types';
import { secureRandom } from '../platform/utils';

export const FORTUNE_DRAW_MS = 950;
export const FORTUNE_EFFECT_MS = 5000;
export const FORTUNE_PET_DELAY_MS = 2200;
export const FORTUNE_COST_PTS = 0;
export const FORTUNE_COOLDOWN_MS = 60_000;
export const GACHAPON_COST_PTS = 10;

export const LUCKY_BLESSINGS = [
  '平安順心，凡事吉兆！',
  '微笑迎好運，小確幸常伴～',
  '今天適合與朋友開懷大笑！',
  '心想事成，好運慢慢靠近中！',
  '貴人就在身邊，放心出發吧！',
  '吃飽睡好，煩惱通通退散！',
];

export const MINOR_CAUTION_TIPS = [
  '出門記得檢查鑰匙與錢包喔！',
  '講話前先深呼吸，避免踩到小雷～',
  '今天手滑機率略高，飲料要拿穩！',
  '別太熬夜，早點休息運氣更好！',
  '下決定前多想三秒，穩紮穩打最安心！',
  '注意保暖別著涼，喝杯熱茶轉轉運！',
];

export function pickRandomBlessing(): string {
  return LUCKY_BLESSINGS[Math.floor(secureRandom() * LUCKY_BLESSINGS.length)];
}

export function pickRandomCaution(): string {
  return MINOR_CAUTION_TIPS[Math.floor(secureRandom() * MINOR_CAUTION_TIPS.length)];
}

export interface FortuneOutcomeDef {
  id: FortuneEffect;
  name: string;
  weight: number;
  emote: string;
  bubbleHint: string;
  badgeClass: string;
  buffKind: 'good' | 'bad' | 'death' | null;
  buffLabel: string;
  buffDurationMs: number;
}

export const NEWYEAR_FORTUNES: FortuneOutcomeDef[] = [
  {
    id: 'fortune_daji',
    name: '大吉',
    weight: 0.25,
    emote: '🧧 大吉！福神降臨 60 秒，釣到稀有魚類機率增加✨',
    bubbleHint: '福神護體 60 秒：釣到稀有魚類機率增加！',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    buffKind: 'good',
    buffLabel: '大吉・福神',
    buffDurationMs: 60_000,
  },
  {
    id: 'fortune_lucky',
    name: '小吉',
    weight: 0.25,
    emote: '🧧 小吉！平安順心，凡事吉兆！',
    bubbleHint: '今日小確幸祝福籤，願你心情愉悅～',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
    buffKind: null,
    buffLabel: '',
    buffDurationMs: 0,
  },
  {
    id: 'fortune_bad',
    name: '小凶',
    weight: 0.25,
    emote: '🎐 小凶！出門記得檢查隨身物品～',
    bubbleHint: '小小提醒籤，放慢腳步就平安順遂！',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
    buffKind: null,
    buffLabel: '',
    buffDurationMs: 0,
  },
  {
    id: 'fortune_great_bad',
    name: '大凶',
    weight: 0.25,
    emote: '😈 大凶！小惡魔附身 60 秒：釣魚不佳，但採收有驚喜！',
    bubbleHint: '小惡魔附身 60 秒：釣魚釣不到好東西，但採收會有意想不到的收穫！',
    badgeClass: 'bg-rose-200 text-rose-900 border-rose-400',
    buffKind: 'bad',
    buffLabel: '大凶・小惡魔',
    buffDurationMs: 60_000,
  },
];

export {
  ANIME_OUTFITS as NY_RARE_OUTFITS,
  getAnimeOutfitById as getNyOutfitById,
  type AnimeOutfitDef as NyRareOutfitDef,
  OUTFIT_DUPLICATE_REFUND_PTS,
  rollGachaOutfit,
} from './animeOutfits';

export type NyTrailId = 'snow_step' | 'star_dust' | 'paw_print' | 'petal_trail';

export interface NyTrailItemDef {
  id: NyTrailId;
  name: string;
  emoji: string;
  costPts: number;
  desc: string;
  badgeClass: string;
}

export const NY_TRAIL_ITEMS: NyTrailItemDef[] = [
  {
    id: 'snow_step',
    name: '雪地腳印',
    emoji: '👣',
    costPts: 30,
    desc: '走動時踩出淡淡的冬日雪地腳印。',
    badgeClass: 'from-sky-100 to-slate-200 text-sky-900',
  },
  {
    id: 'star_dust',
    name: '星屑拖尾',
    emoji: '✨',
    costPts: 30,
    desc: '踏出的每一步都閃耀細碎金銀星屑。',
    badgeClass: 'from-amber-100 to-yellow-200 text-amber-900',
  },
  {
    id: 'paw_print',
    name: '小肉球印',
    emoji: '🐾',
    costPts: 30,
    desc: '在地上留下粉嫩可愛的貓咪肉球印！',
    badgeClass: 'from-rose-100 to-pink-200 text-rose-900',
  },
  {
    id: 'petal_trail',
    name: '花瓣拖尾',
    emoji: '🌸',
    costPts: 30,
    desc: '邊走邊飄落旋轉的粉嫩櫻花花瓣。',
    badgeClass: 'from-pink-100 to-fuchsia-100 text-pink-900',
  },
];

export type NyShopPetId = 'shiba' | 'kitty' | 'fox' | 'duck';

export interface NyPetItemDef {
  id: NyShopPetId;
  name: string;
  emoji: string;
  costPts: number;
  desc: string;
  badgeClass: string;
}

export const NY_PET_ITEMS: NyPetItemDef[] = [
  {
    id: 'fox',
    name: '小狐狸',
    emoji: '🦊',
    costPts: 50,
    desc: '蓬鬆大尾巴的小狐狸在身後輕快小跑！',
    badgeClass: 'from-orange-100 to-amber-200 text-orange-900',
  },
  {
    id: 'shiba',
    name: '迷你柴犬',
    emoji: '🐕',
    costPts: 50,
    desc: '圓滾滾赤柴晃著捲尾巴緊跟在你身後！',
    badgeClass: 'from-amber-100 to-orange-200 text-amber-900',
  },
  {
    id: 'kitty',
    name: '幸運三花',
    emoji: '🐈',
    costPts: 50,
    desc: '軟萌三花小貓踩著小碎步跟在身後散步！',
    badgeClass: 'from-orange-100 to-rose-100 text-orange-900',
  },
  {
    id: 'duck',
    name: '黃色小鴨',
    emoji: '🐤',
    costPts: 50,
    desc: '圓嘟嘟小黃鴨搖搖擺擺地跟著你趴趴走！',
    badgeClass: 'from-yellow-100 to-amber-200 text-amber-900',
  },
];

export function isFortuneEffect(ef: unknown): ef is FortuneEffect {
  return (
    ef === 'fortune_daji' ||
    ef === 'fortune_love' ||
    ef === 'fortune_lucky' ||
    ef === 'fortune_chill' ||
    ef === 'fortune_bad' ||
    ef === 'fortune_great_bad'
  );
}

export function pickRandomFortune(): FortuneOutcomeDef {
  const roll = secureRandom();
  let acc = 0;
  for (const fortune of NEWYEAR_FORTUNES) {
    acc += fortune.weight;
    if (roll < acc) return fortune;
  }
  return NEWYEAR_FORTUNES[0];
}

export const NEWYEAR_HOTPOT_INGREDIENTS = [
  '🍲 下鍋！丟了一顆貢丸',
  '🍲 下鍋！塞了滿滿高麗菜',
  '🍲 下鍋！這塊和牛先別搶！',
  '🍲 下鍋！金針菇明天見～',
  '🍲 下鍋！王子麵要爛囉',
  '🍲 下鍋！蛋餃＋蝦滑完美！',
];

/** Exact Taiwan midnight: 2027-01-01 00:00:00 UTC+8 */
export const NEWYEAR_2027_TAIWAN_MS = Date.UTC(2026, 11, 31, 16, 0, 0);

export function formatCountdownParts(remainMs: number): {
  days: number;
  hours: string;
  minutes: string;
  seconds: string;
  totalSec: number;
} {
  const safeMs = Math.max(0, remainMs);
  const totalSec = Math.ceil(safeMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    days,
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    totalSec,
  };
}
