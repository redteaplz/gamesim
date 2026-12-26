import React from 'react';
import { motion } from 'framer-motion';
import type { FortuneEffect } from '../platform/types';

export const FORTUNE_DRAW_MS = 950;
export const FORTUNE_EFFECT_MS = 5000;
export const FORTUNE_COST_PTS = 20;
export const GACHAPON_COST_PTS = 50;

export interface FortuneOutcomeDef {
  id: FortuneEffect;
  name: string;
  weight: number;
  emote: string;
  bubbleHint: string;
  badgeClass: string;
  buffKind: 'good' | 'bad';
  buffLabel: string;
  buffDurationMs: number;
}

export const NEWYEAR_FORTUNES: FortuneOutcomeDef[] = [
  {
    id: 'fortune_daji',
    name: '大吉・2027 暴富',
    weight: 0.2,
    emote: '🧧 抽中大吉！釣魚種菜稀有率飆升💰',
    bubbleHint: '好籤 Buff 60 秒：後院釣魚／種菜更容易出稀有食材！',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    buffKind: 'good',
    buffLabel: '大吉・稀有↑',
    buffDurationMs: 60_000,
  },
  {
    id: 'fortune_love',
    name: '上吉・桃花爆棚',
    weight: 0.18,
    emote: '🧧 上吉！好運連連釣魚種菜加倍💖',
    bubbleHint: '好籤 Buff 55 秒：後院釣魚／種菜更容易出稀有食材！',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    buffKind: 'good',
    buffLabel: '上吉・稀有↑',
    buffDurationMs: 55_000,
  },
  {
    id: 'fortune_lucky',
    name: '吉・歐氣滿滿',
    weight: 0.2,
    emote: '🧧 吉！歐氣加持去釣魚種菜吧✨',
    bubbleHint: '好籤 Buff 50 秒：後院釣魚／種菜更容易出稀有食材！',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
    buffKind: 'good',
    buffLabel: '吉・稀有↑',
    buffDurationMs: 50_000,
  },
  {
    id: 'fortune_chill',
    name: '小吉・吃飽睡好',
    weight: 0.14,
    emote: '🧧 小吉！手氣小旺去釣魚種菜🍲',
    bubbleHint: '好籤 Buff 45 秒：後院釣魚／種菜更容易出稀有食材！',
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-200',
    buffKind: 'good',
    buffLabel: '小吉・稀有↑',
    buffDurationMs: 45_000,
  },
  {
    id: 'fortune_bad',
    name: '凶・水逆空手',
    weight: 0.28,
    emote: '💀 抽到凶籤…45 秒內釣魚空手、種菜無稀有！',
    bubbleHint: '壞籤 Buff 45 秒：釣魚會空手，種菜不會出現稀有作物！',
    badgeClass: 'bg-stone-200 text-stone-800 border-stone-400',
    buffKind: 'bad',
    buffLabel: '凶籤・水逆',
    buffDurationMs: 45_000,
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

export function isFortuneEffect(ef: unknown): ef is FortuneEffect {
  return (
    ef === 'fortune_daji' ||
    ef === 'fortune_love' ||
    ef === 'fortune_lucky' ||
    ef === 'fortune_chill' ||
    ef === 'fortune_bad'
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
