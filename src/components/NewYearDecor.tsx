import React from 'react';
import { motion } from 'framer-motion';
import type { FortuneEffect } from '../platform/types';

export const FORTUNE_DRAW_MS = 950;
export const FORTUNE_EFFECT_MS = 5000;
export const FORTUNE_PET_DELAY_MS = 2200;
export const FORTUNE_COST_PTS = 0;
export const FORTUNE_COOLDOWN_MS = 60_000;
export const GACHAPON_COST_PTS = 10;

export const LUCKY_BLESSINGS = [
  '歐氣爆棚！',
  '桃花滿滿！',
  '財源廣進！',
  '心想事成！',
  '貴人相助！',
  '平安喜樂！',
];

export function pickRandomBlessing(): string {
  return LUCKY_BLESSINGS[Math.floor(Math.random() * LUCKY_BLESSINGS.length)];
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
    weight: 0.2,
    emote: '🧧 大吉！小福神降臨，幸運 Buff 60 秒✨',
    bubbleHint: '幸運 Buff 60 秒：小福神護體，好運滿滿！',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    buffKind: 'good',
    buffLabel: '大吉・幸運',
    buffDurationMs: 60_000,
  },
  {
    id: 'fortune_lucky',
    name: '小吉',
    weight: 0.3,
    emote: '🧧 小吉！歐氣爆棚！',
    bubbleHint: '今日祝福籤，心情愉悅好運來～',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
    buffKind: null,
    buffLabel: '',
    buffDurationMs: 0,
  },
  {
    id: 'fortune_bad',
    name: '小凶',
    weight: 0.2,
    emote: '😈 小凶！小惡魔附身，水逆 Debuff 60 秒！',
    bubbleHint: '水逆 Debuff 60 秒：小惡魔附身中！',
    badgeClass: 'bg-stone-200 text-stone-800 border-stone-400',
    buffKind: 'bad',
    buffLabel: '小凶・水逆',
    buffDurationMs: 60_000,
  },
  {
    id: 'fortune_great_bad',
    name: '大凶',
    weight: 0.3,
    emote: '💀 大凶！天雷劈頂當場陣亡…5 秒後復活！',
    bubbleHint: '抽到大凶直接死亡，5 秒後復活！',
    badgeClass: 'bg-rose-200 text-rose-900 border-rose-400',
    buffKind: 'death',
    buffLabel: '',
    buffDurationMs: 5_000,
  },
];

export interface NyRareOutfitDef {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  swatchClass: string;
}

export const NY_RARE_OUTFITS: NyRareOutfitDef[] = [
  {
    id: 'royal_gold',
    name: '財神紅金袍',
    emoji: '🧧',
    desc: '喜氣紅底金邊唐裝盤扣，跨年必穿！',
    swatchClass: 'from-red-600 via-red-700 to-amber-500',
  },
  {
    id: 'starlight_tux',
    name: '星空燕尾服',
    emoji: '🌌',
    desc: '午夜藍金星禮服配白領結，優雅登場。',
    swatchClass: 'from-indigo-900 via-slate-900 to-amber-400',
  },
  {
    id: 'sakura_kimono',
    name: '櫻花羽織',
    emoji: '🌸',
    desc: '粉嫩櫻花和服配酒紅腰帶，日系氛圍。',
    swatchClass: 'from-pink-300 via-rose-400 to-rose-700',
  },
  {
    id: 'cyber_neon',
    name: '跨年霓虹衣',
    emoji: '⚡',
    desc: '酷炫電光青紫條紋外套，派對焦點！',
    swatchClass: 'from-slate-900 via-cyan-500 to-fuchsia-500',
  },
  {
    id: 'jade_cloud',
    name: '翡翠祥雲裝',
    emoji: '🐉',
    desc: '碧綠翡翠祥雲滾邊袍，貴氣又清新。',
    swatchClass: 'from-emerald-600 via-teal-600 to-amber-300',
  },
];

export function getNyOutfitById(id: string | null | undefined): NyRareOutfitDef | null {
  if (!id) return null;
  return NY_RARE_OUTFITS.find((o) => o.id === id) ?? null;
}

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
    costPts: 25,
    desc: '走動時踩出淡淡的冬日雪地腳印。',
    badgeClass: 'from-sky-100 to-slate-200 text-sky-900',
  },
  {
    id: 'star_dust',
    name: '星屑拖尾',
    emoji: '✨',
    costPts: 35,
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
    costPts: 35,
    desc: '邊走邊飄落旋轉的粉嫩櫻花花瓣。',
    badgeClass: 'from-pink-100 to-fuchsia-100 text-pink-900',
  },
];

export type NyShopPetId = 'shiba' | 'kitty' | 'snowman' | 'ingot';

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
    id: 'snowman',
    name: '迷你雪人',
    emoji: '⛄',
    costPts: 50,
    desc: '圍著紅圍巾的可愛小雪人蹦跳跟隨。',
    badgeClass: 'from-sky-100 to-cyan-100 text-sky-900',
  },
  {
    id: 'shiba',
    name: '迷你柴犬',
    emoji: '🐕',
    costPts: 60,
    desc: '圓滾滾赤柴晃著捲尾巴緊跟在你身後！',
    badgeClass: 'from-amber-100 to-orange-200 text-amber-900',
  },
  {
    id: 'kitty',
    name: '幸運三花',
    emoji: '🐈',
    costPts: 60,
    desc: '軟萌三花小貓坐著雲朵輕輕飄隨。',
    badgeClass: 'from-orange-100 to-rose-100 text-orange-900',
  },
  {
    id: 'ingot',
    name: '發財元寶',
    emoji: '💰',
    costPts: 70,
    desc: '閃閃發光的 Q 版小元寶守護你的好運！',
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
  const roll = Math.random();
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

const LANTERN_POSITIONS = [
  { x: 6, y: 28, size: 'lg', delay: 0 },
  { x: 16, y: 46, size: 'sm', delay: 0.35 },
  { x: 26, y: 50, size: 'lg', delay: 0.7 },
  { x: 37, y: 36, size: 'sm', delay: 0.15 },
  { x: 48, y: 48, size: 'lg', delay: 0.5 },
  { x: 59, y: 40, size: 'sm', delay: 0.85 },
  { x: 70, y: 50, size: 'lg', delay: 0.25 },
  { x: 81, y: 44, size: 'sm', delay: 0.6 },
  { x: 92, y: 28, size: 'lg', delay: 0.9 },
];

export const NewYearLanternGarland: React.FC = () => (
  <div
    className="pointer-events-none absolute inset-x-0 top-0 h-7 overflow-visible sm:h-8"
    style={{ zIndex: 4 }}
    aria-hidden="true"
  >
    <svg
      viewBox="0 0 100 20"
      preserveAspectRatio="none"
      className="h-full w-full"
    >
      <path
        d="M0 3 Q25 16 50 5 Q75 16 100 3"
        fill="none"
        stroke="#f59e0b"
        strokeWidth="0.55"
        opacity="0.72"
      />
    </svg>
    {LANTERN_POSITIONS.map((l, i) => {
      const isLarge = l.size === 'lg';
      return (
        <motion.span
          key={i}
          animate={{ rotate: [-6, 6, -6], opacity: [0.88, 1, 0.88] }}
          transition={{
            repeat: Infinity,
            duration: 3.2 + (i % 3) * 0.45,
            delay: l.delay,
            ease: 'easeInOut',
          }}
          style={{
            left: `${l.x}%`,
            top: `${l.y}%`,
            transformOrigin: 'top center',
          }}
          className="absolute -translate-x-1/2"
        >
          <span
            className={`relative block rounded-[45%] border border-amber-300/80 shadow-[0_0_10px_rgba(251,146,60,0.65)] ${
              isLarge
                ? 'h-3 w-2.5 bg-gradient-to-b from-red-500 via-rose-600 to-amber-500 sm:h-4 sm:w-3.5'
                : 'h-2.5 w-2 bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 sm:h-3 sm:w-2.5'
            }`}
          >
            <span className="absolute -bottom-1 left-1/2 h-1.5 w-[1.5px] -translate-x-1/2 bg-amber-300/90" />
          </span>
        </motion.span>
      );
    })}
  </div>
);

export const NewYearBannerEmblem: React.FC<{ className?: string }> = ({
  className = 'h-7 w-7',
}) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="14" fill="#991b1b" stroke="#fbbf24" strokeWidth="2.2" />
    <circle cx="16" cy="16" r="10.5" fill="none" stroke="#fde68a" strokeWidth="0.9" strokeDasharray="2 2" />
    <text
      x="16"
      y="20.5"
      textAnchor="middle"
      fill="#fef08a"
      fontSize="12"
      fontWeight="900"
      fontFamily="sans-serif"
    >
      27
    </text>
  </svg>
);
