import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bomb, Check, Sparkles, X } from 'lucide-react';
import { renderExtraIngredientSvg } from './IngredientSvgIcons';
import type {
  GardenPlotActionResult,
  GardenPlotRecord,
  NyBuffState,
  PlayerState,
  SoupEffectId,
} from '../platform/types';
import { estimateWalkWaitMs } from '../platform/roomGeometry';
import { sfx } from '../platform/utils';
import {
  GARDEN_PLOT_COUNT,
  getGardenBedRect,
  getGardenCampfirePos,
  getGardenPlotRects,
  getGardenPondMetrics,
  getGardenTrashPos,
} from '../stage/pixi/drawGarden';
import type { GardenVisualState } from '../stage/pixi/types';

export type IngredientTier = 'dream' | 'mine' | 'common';

export interface HotpotIngredientDef {
  id: string;
  name: string;
  emoji: string;
  tier: IngredientTier;
  source: 'fish' | 'garden' | 'gacha' | 'cat_trade' | 'dog_trade';
  effectId?: SoupEffectId;
  effectLabel?: string;
  rare?: boolean;
  /** Fine-grade common ingredient (counted in general total, worth 30 pts) */
  fine?: boolean;
  points?: number;
}

export const DREAM_INGREDIENT_COUNT = 8;

export const HOTPOT_INGREDIENTS: HotpotIngredientDef[] = [
  // === 8 Dream (Rare) Ingredients (unified 80 pts) ===
  {
    id: 'ise_lobster',
    name: '伊勢龍蝦',
    emoji: '🦞',
    tier: 'dream',
    rare: true,
    source: 'fish',
    effectId: 'chest_lobster',
    effectLabel: '胸前有隻龍蝦',
    points: 80,
  },
  {
    id: 'sake',
    name: '高級燒酒',
    emoji: '🍶',
    tier: 'dream',
    rare: true,
    source: 'gacha',
    effectId: 'wobble',
    effectLabel: '走路搖晃',
    points: 80,
  },
  {
    id: 'wagyu',
    name: '黑毛和牛',
    emoji: '🥩',
    tier: 'dream',
    rare: true,
    source: 'gacha',
    effectId: 'giant',
    effectLabel: '變大',
    points: 80,
  },
  {
    id: 'gold_cabbage',
    name: '黃金高麗菜',
    emoji: '✨🥬',
    tier: 'dream',
    rare: true,
    source: 'garden',
    effectId: 'glow',
    effectLabel: '發光',
    points: 80,
  },
  {
    id: 'matsutake',
    name: '松茸',
    emoji: '🍄‍🟫',
    tier: 'dream',
    rare: true,
    source: 'garden',
    effectId: 'death_chance',
    effectLabel: '機率死亡',
    points: 80,
  },
  {
    id: 'dragon_bone_broth',
    name: '龍骨湯底',
    emoji: '🍲',
    tier: 'dream',
    rare: true,
    source: 'dog_trade',
    effectId: 'tentacles',
    effectLabel: '龍骨精華',
    points: 80,
  },
  {
    id: 'magikarp',
    name: '超級鯉魚王',
    emoji: '🐠',
    tier: 'dream',
    rare: true,
    source: 'fish',
    effectId: 'bounce',
    effectLabel: '彈跳',
    points: 80,
  },
  {
    id: 'king_crab',
    name: '帝王蟹',
    emoji: '🦀',
    tier: 'dream',
    rare: true,
    source: 'cat_trade',
    effectId: 'cat_form',
    effectLabel: '變成貓咪',
    points: 80,
  },

  // === 5 Mine Ingredients (clears all collected dream ingredients + full-room broadcast) ===
  {
    id: 'taro',
    name: '芋頭',
    emoji: '🍠',
    tier: 'mine',
    source: 'garden',
    points: 0,
  },
  {
    id: 'cat_food',
    name: '貓罐頭',
    emoji: '🥫',
    tier: 'mine',
    source: 'gacha',
    points: 0,
  },
  {
    id: 'dog_food',
    name: '狗骨頭',
    emoji: '🦴',
    tier: 'mine',
    source: 'gacha',
    points: 0,
  },
  {
    id: 'poison_potato',
    name: '有毒馬鈴薯',
    emoji: '🥔',
    tier: 'mine',
    source: 'garden',
    points: 0,
  },
  {
    id: 'pufferfish',
    name: '河豚',
    emoji: '🐡',
    tier: 'mine',
    source: 'fish',
    points: 0,
  },

  // === Fine Common Ingredients (counted in general total, worth 30 pts) ===
  { id: 'baby_bok_choy', name: '奶油白菜', emoji: '🥬', tier: 'common', fine: true, source: 'garden', points: 30 },
  { id: 'fresh_beef', name: '溫體牛肉', emoji: '🥩', tier: 'common', fine: true, source: 'fish', points: 30 },

  // === 11 Regular Common Ingredients (counted in general total, worth 10 pts) ===
  { id: 'cabbage', name: '高麗菜', emoji: '🥬', tier: 'common', source: 'garden', points: 10 },
  { id: 'mushroom', name: '金針菇', emoji: '🍄', tier: 'common', source: 'garden', points: 10 },
  { id: 'corn', name: '玉米', emoji: '🌽', tier: 'common', source: 'garden', points: 10 },
  { id: 'carrot', name: '紅蘿蔔', emoji: '🥕', tier: 'common', source: 'garden', points: 10 },
  { id: 'hotpot_mix', name: '火鍋料', emoji: '🍢', tier: 'common', source: 'garden', points: 10 },
  { id: 'pork', name: '梅花豬', emoji: '🥓', tier: 'common', source: 'gacha', points: 10 },
  { id: 'chicken_cube', name: '雞湯塊', emoji: '🧈', tier: 'common', source: 'gacha', points: 10 },
  { id: 'sea_bream', name: '鯛魚', emoji: '🐟', tier: 'common', source: 'fish', points: 10 },
  { id: 'shrimp', name: '蝦子', emoji: '🦐', tier: 'common', source: 'fish', points: 10 },
  { id: 'clam', name: '蛤蠣', emoji: '🦪', tier: 'common', source: 'fish', points: 10 },
  { id: 'squid', name: '魷魚', emoji: '🦑', tier: 'common', source: 'fish', points: 10 },
];

export const DREAM_INGREDIENTS: HotpotIngredientDef[] = HOTPOT_INGREDIENTS.filter(
  (item) => item.tier === 'dream'
);

export const MINE_INGREDIENTS: HotpotIngredientDef[] = HOTPOT_INGREDIENTS.filter(
  (item) => item.tier === 'mine'
);

export const COMMON_INGREDIENTS: HotpotIngredientDef[] = HOTPOT_INGREDIENTS.filter(
  (item) => item.tier === 'common'
);

/**
 * Renders an ingredient icon: custom SVG artwork for taro, poison_potato, and mushroom (enoki)
 * (cleanly replacing plain emojis), emoji for all others.
 */
export const IngredientIcon: React.FC<{
  id: string;
  emoji: string;
  className?: string;
}> = ({ id, emoji, className = 'inline-block h-[1.15em] w-[1.15em] align-[-0.18em]' }) => {
  if (id === 'taro') {
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        aria-hidden="true"
      >
        {/* Little green taro sprout */}
        <path d="M16 9 C13 4, 8 4, 9 8 C11 10, 14 10, 16 9 Z" fill="#4ade80" stroke="#166534" strokeWidth="1.2" />
        <path d="M16 9 C19 3, 24 4, 23 8 C21 10, 18 10, 16 9 Z" fill="#22c55e" stroke="#166534" strokeWidth="1.2" />
        {/* Plump taro tuber body */}
        <ellipse cx="16" cy="19.5" rx="9.5" ry="10.5" fill="#7c5678" stroke="#3b233a" strokeWidth="1.8" />
        {/* Horizontal fibrous taro rings */}
        <path d="M8 15.5 Q16 17.5 24 15.5" fill="none" stroke="#4f304c" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <path d="M7.5 20 Q16 22 24.5 20" fill="none" stroke="#4f304c" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <path d="M9.5 24.5 Q16 26 22.5 24.5" fill="none" stroke="#4f304c" strokeWidth="1.1" strokeLinecap="round" opacity="0.6" />
        {/* Creamy lavender cut flesh slice */}
        <ellipse cx="12.5" cy="19" rx="4.2" ry="5.2" fill="#e9d5ff" stroke="#6b21a8" strokeWidth="1.2" />
        {/* Taro purple speckles inside flesh */}
        <circle cx="11.5" cy="17.2" r="0.7" fill="#7e22ce" opacity="0.75" />
        <circle cx="13.5" cy="19.2" r="0.75" fill="#7e22ce" opacity="0.75" />
        <circle cx="12" cy="21.5" r="0.65" fill="#7e22ce" opacity="0.65" />
      </svg>
    );
  }
  if (id === 'poison_potato') {
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        aria-hidden="true"
      >
        {/* Toxic curved sprout */}
        <path d="M16 9 Q15 4 19 3.5" fill="none" stroke="#84cc16" strokeWidth="2" strokeLinecap="round" />
        <circle cx="19.5" cy="3.5" r="1.5" fill="#a3e635" stroke="#3f6212" strokeWidth="0.9" />
        {/* Lumpy greenish-olive potato body */}
        <path
          d="M11 10 C17 7.5, 25 10.5, 25.5 18 C26 24.5, 21 28.5, 14.5 28 C8.5 27.5, 5.5 23, 6.5 16.5 C7 13, 8.5 11, 11 10 Z"
          fill="#a3b14d"
          stroke="#365314"
          strokeWidth="1.8"
        />
        {/* Soft highlight */}
        <ellipse cx="12.5" cy="14" rx="3.2" ry="1.8" transform="rotate(-20 12.5 14)" fill="#d9f99d" opacity="0.55" />
        {/* Dark toxic blotches / eyes */}
        <circle cx="18.5" cy="16" r="2.2" fill="#581c87" opacity="0.82" />
        <circle cx="12" cy="22.5" r="2.4" fill="#3f6212" opacity="0.85" />
        <circle cx="20.5" cy="23.5" r="1.5" fill="#6b21a8" opacity="0.78" />
        <circle cx="14.8" cy="18.5" r="1.1" fill="#4d7c0f" opacity="0.9" />
      </svg>
    );
  }
  if (id === 'mushroom') {
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        aria-hidden="true"
      >
        {/* Root base clump */}
        <path
          d="M10.5 24 C10.5 27.8, 12.2 29, 16 29 C19.8 29, 21.5 27.8, 21.5 24 C21.5 22.8, 19.5 22, 16 22 C12.5 22, 10.5 22.8, 10.5 24 Z"
          fill="#e7d3b7"
          stroke="#785a3a"
          strokeWidth="1.5"
        />
        {/* Subtle shading at bottom of clump */}
        <path d="M12.5 26.8 Q16 27.9 19.5 26.8" fill="none" stroke="#9c7a54" strokeWidth="1" strokeLinecap="round" opacity="0.65" />
        {/* Slender fanning white enoki stems */}
        <path d="M13 24 C11.8 18.5, 9.8 14, 7.6 10.2" fill="none" stroke="#785a3a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M13 24 C11.8 18.5, 9.8 14, 7.6 10.2" fill="none" stroke="#fffdf7" strokeWidth="2" strokeLinecap="round" />

        <path d="M14.4 24 C13.5 17.5, 12.3 12.5, 11.4 7.8" fill="none" stroke="#785a3a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M14.4 24 C13.5 17.5, 12.3 12.5, 11.4 7.8" fill="none" stroke="#fefce8" strokeWidth="2" strokeLinecap="round" />

        <path d="M16 24 C16 17.5, 15.8 11.5, 16 6.2" fill="none" stroke="#785a3a" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M16 24 C16 17.5, 15.8 11.5, 16 6.2" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" />

        <path d="M17.6 24 C18.5 17.5, 19.7 12.5, 20.6 7.8" fill="none" stroke="#785a3a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M17.6 24 C18.5 17.5, 19.7 12.5, 20.6 7.8" fill="none" stroke="#fefce8" strokeWidth="2" strokeLinecap="round" />

        <path d="M19 24 C20.2 18.5, 22.2 14, 24.4 10.2" fill="none" stroke="#785a3a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M19 24 C20.2 18.5, 22.2 14, 24.4 10.2" fill="none" stroke="#fffdf7" strokeWidth="2" strokeLinecap="round" />

        {/* Small front shorter stem */}
        <path d="M15.2 24.2 C14.6 19.8, 14 16.5, 13.7 13.5" fill="none" stroke="#785a3a" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M15.2 24.2 C14.6 19.8, 14 16.5, 13.7 13.5" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />

        <path d="M17 24.2 C17.8 20.2, 18.5 17, 18.8 14.2" fill="none" stroke="#785a3a" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M17 24.2 C17.8 20.2, 18.5 17, 18.8 14.2" fill="none" stroke="#fefce8" strokeWidth="1.8" strokeLinecap="round" />

        {/* Tiny cute round creamy-tan enoki caps */}
        <ellipse cx="7.4" cy="9.6" rx="2.5" ry="2" fill="#f5e6c8" stroke="#785a3a" strokeWidth="1.2" />
        <ellipse cx="11.3" cy="7.2" rx="2.6" ry="2.1" fill="#faefd9" stroke="#785a3a" strokeWidth="1.2" />
        <ellipse cx="16" cy="5.5" rx="2.9" ry="2.3" fill="#fffaf0" stroke="#785a3a" strokeWidth="1.3" />
        <ellipse cx="20.7" cy="7.2" rx="2.6" ry="2.1" fill="#faefd9" stroke="#785a3a" strokeWidth="1.2" />
        <ellipse cx="24.6" cy="9.6" rx="2.5" ry="2" fill="#f5e6c8" stroke="#785a3a" strokeWidth="1.2" />
        <ellipse cx="13.7" cy="12.9" rx="2.2" ry="1.8" fill="#fffaf0" stroke="#785a3a" strokeWidth="1.1" />
        <ellipse cx="18.9" cy="13.6" rx="2.2" ry="1.8" fill="#f5e6c8" stroke="#785a3a" strokeWidth="1.1" />
      </svg>
    );
  }
  if (id === 'chicken_cube') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Isometric golden bouillon cube */}
        <polygon points="16,5 27,11 16,17 5,11" fill="#fde047" stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="5,11 16,17 16,27 5,21" fill="#f59e0b" stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="27,11 16,17 16,27 27,21" fill="#d97706" stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
        <ellipse cx="16" cy="10.8" rx="4.5" ry="1.9" fill="#fef9c3" opacity="0.7" />
        <circle cx="10.5" cy="18.5" r="1" fill="#fef08a" opacity="0.75" />
        <circle cx="21.5" cy="19.5" r="1" fill="#78350f" opacity="0.45" />
      </svg>
    );
  }
  if (id === 'baby_bok_choy') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Creamy jade leaves */}
        <ellipse cx="11" cy="10.5" rx="5.5" ry="7.2" transform="rotate(-22 11 10.5)" fill="#4ade80" stroke="#166534" strokeWidth="1.5" />
        <ellipse cx="21" cy="10.5" rx="5.5" ry="7.2" transform="rotate(22 21 10.5)" fill="#22c55e" stroke="#166534" strokeWidth="1.5" />
        <ellipse cx="16" cy="9.2" rx="5.2" ry="6.8" fill="#86efac" stroke="#166534" strokeWidth="1.4" />
        {/* Crisp creamy-white bulb stems */}
        <path d="M9.5 16 C8.5 23, 11 28, 16 28 C21 28, 23.5 23, 22.5 16 C20 14.8, 12 14.8, 9.5 16 Z" fill="#fefce8" stroke="#65a30d" strokeWidth="1.5" />
        <path d="M13 16.2 C12.5 21, 13.5 24.5, 16 26.5" fill="none" stroke="#d9f99d" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M19 16.2 C19.5 21, 18.5 24.5, 16 26.5" fill="none" stroke="#d9f99d" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'fresh_beef') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Ruby-red Taiwanese fresh beef slice with silky marbling */}
        <path d="M5.5 17 C5 10.5, 11.5 6.5, 19.5 8 C26 9.2, 28 14.5, 25.5 20.5 C23 26.2, 14 26.5, 9 23.5 C6.5 22, 5.8 19.8, 5.5 17 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.6" />
        <path d="M8.5 16.5 C8.5 12, 13 9.5, 18.8 10.8 C23.2 11.8, 24.5 15.2, 22.8 19.2 C21 23, 14.5 23.2, 10.8 21.2 Z" fill="#ef4444" />
        {/* Delicate pink-white marbling ribbons */}
        <path d="M10 15.2 Q15 13 21.5 14.5" fill="none" stroke="#fecdd3" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M11 19 Q16.5 16.5 21 19.2" fill="none" stroke="#ffe4e6" strokeWidth="1.3" strokeLinecap="round" />
        <ellipse cx="14.5" cy="12.2" rx="2.6" ry="1.1" transform="rotate(-12 14.5 12.2)" fill="#fff1f2" opacity="0.7" />
      </svg>
    );
  }
  if (id === 'cat_food') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Soft drop bottom rim */}
        <ellipse cx="16" cy="24.5" rx="11.5" ry="4.2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
        {/* Warm coral-orange tin body */}
        <path
          d="M4.5 11.2 L4.5 24.5 C4.5 26.8 9.6 28.7 16 28.7 C22.4 28.7 27.5 26.8 27.5 24.5 L27.5 11.2 Z"
          fill="#fb923c"
          stroke="#7c2d12"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Subtle shading stripe on right side */}
        <path
          d="M22.2 12.2 L22.2 27.5 C25.2 26.8 27 25.7 27 24.4 L27 11.4 Z"
          fill="#ea580c"
          opacity="0.65"
        />
        {/* Cream wrap label band */}
        <path
          d="M5.2 15.2 C5.2 17.2 10 18.7 16 18.7 C22 18.7 26.8 17.2 26.8 15.2 L26.8 21.8 C26.8 23.8 22 25.3 16 25.3 C10 25.3 5.2 23.8 5.2 21.8 Z"
          fill="#fff7ed"
          stroke="#9a3412"
          strokeWidth="0.9"
        />
        {/* Cute sky-blue fish emblem on label */}
        <ellipse cx="14.2" cy="21.5" rx="4.4" ry="2.2" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.9" />
        <polygon points="18.2,21.5 21.8,19.4 21.8,23.6" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.85" strokeLinejoin="round" />
        <circle cx="12.2" cy="21.1" r="0.65" fill="#fff" />
        {/* Tiny cat ear silhouette accent on left */}
        <circle cx="8.6" cy="20.4" r="1.4" fill="#fb923c" opacity="0.85" />
        {/* Metallic silver top rim */}
        <ellipse cx="16" cy="11.2" rx="11.5" ry="4.4" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
        {/* Inner top lid recess */}
        <ellipse cx="16" cy="11.1" rx="9.1" ry="3.1" fill="#f1f5f9" stroke="#64748b" strokeWidth="1" />
        {/* Lid score arc & sheen */}
        <path d="M9.5 11.4 Q16 13.6 22.5 11.4" fill="none" stroke="#94a3b8" strokeWidth="0.9" strokeLinecap="round" />
        {/* Pull-tab ring on top */}
        <ellipse cx="17.8" cy="10.4" rx="3.4" ry="1.5" fill="none" stroke="#475569" strokeWidth="1.35" />
        <circle cx="13.8" cy="10.6" r="1.15" fill="#94a3b8" stroke="#334155" strokeWidth="0.9" />
        {/* Left vertical glossy highlight on can */}
        <path d="M7.6 15.6 L7.6 23.2" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      </svg>
    );
  }
  const extraSvg = renderExtraIngredientSvg(id, className);
  if (extraSvg) return extraSvg;
  return <>{emoji}</>;
};

export function getIngredientById(id: string | null | undefined): HotpotIngredientDef | null {
  if (!id) return null;
  return HOTPOT_INGREDIENTS.find((item) => item.id === id) ?? null;
}

export function getIngredientPoints(ingredient: HotpotIngredientDef | null | undefined): number {
  if (!ingredient) return 0;
  if (typeof ingredient.points === 'number') return ingredient.points;
  return ingredient.tier === 'dream' ? 80 : ingredient.tier === 'mine' ? 0 : ingredient.fine ? 30 : 10;
}

export function getGachaIngredients(): HotpotIngredientDef[] {
  return HOTPOT_INGREDIENTS.filter((item) => item.source === 'gacha');
}

function pickFromNonDreamPool(
  source: 'fish' | 'garden'
): HotpotIngredientDef {
  const fineItems = HOTPOT_INGREDIENTS.filter(
    (i) => i.source === source && i.tier === 'common' && i.fine
  );
  const regularItems = HOTPOT_INGREDIENTS.filter(
    (i) => i.source === source && i.tier === 'common' && !i.fine
  );
  // 20% chance for fine (+30pt) ingredient inside non-dream/non-mine pool
  if (fineItems.length > 0 && Math.random() < 0.2) {
    return fineItems[Math.floor(Math.random() * fineItems.length)];
  }
  return regularItems[Math.floor(Math.random() * regularItems.length)];
}

export function pickGachaIngredient(
  collectedDreamIds?: string[],
  preferredTier?: 'dream' | 'common' | 'mine'
): HotpotIngredientDef {
  const collected = new Set(collectedDreamIds ?? []);
  const commons = HOTPOT_INGREDIENTS.filter((i) => i.tier === 'common' && !i.fine);
  const uncollectedDreams = HOTPOT_INGREDIENTS.filter(
    (i) => i.source === 'gacha' && i.tier === 'dream' && !collected.has(i.id)
  );
  const catFood = getIngredientById('cat_food')!;
  const dogFood = getIngredientById('dog_food')!;
  const pickPetFood = () => (Math.random() < 0.5 ? catFood : dogFood);

  if (preferredTier === 'mine') {
    return pickPetFood();
  }
  if (preferredTier === 'dream') {
    if (uncollectedDreams.length > 0) {
      return uncollectedDreams[Math.floor(Math.random() * uncollectedDreams.length)];
    }
    return commons[Math.floor(Math.random() * commons.length)];
  }
  if (preferredTier === 'common') {
    return commons[Math.floor(Math.random() * commons.length)];
  }

  // Default weighted roll: 5% dream, 35% pet food (cat/dog), 60% regular common
  const r = Math.random();
  if (r < 0.05 && uncollectedDreams.length > 0) {
    return uncollectedDreams[Math.floor(Math.random() * uncollectedDreams.length)];
  }
  if (r < 0.4) {
    return pickPetFood();
  }
  return commons[Math.floor(Math.random() * commons.length)];
}

export function pickIngredientBySource(
  source: 'fish' | 'garden' | 'box',
  buffKind?: 'good' | 'bad' | null,
  collectedDreamIds?: string[]
): HotpotIngredientDef {
  const collected = new Set(collectedDreamIds ?? []);
  const r = Math.random();
  if (source === 'fish') {
    const hasLobster = collected.has('ise_lobster');
    const hasMagikarp = collected.has('magikarp');
    if (buffKind === 'bad') {
      // 小凶 debuff: fishing catches nothing (handled in handleFishClick)
      return pickFromNonDreamPool('fish');
    }
    if (buffKind === 'good') {
      // Fixed probability bands: Magikarp 28%, Lobster 22%, Pufferfish FIXED 12%, Non-dream pool 38%
      // Already-collected dream rolls fall back to non-dream pool (NEVER mine!)
      if (r < 0.28) {
        return !hasMagikarp ? getIngredientById('magikarp')! : pickFromNonDreamPool('fish');
      }
      if (r < 0.5) {
        return !hasLobster ? getIngredientById('ise_lobster')! : pickFromNonDreamPool('fish');
      }
      if (r < 0.62) {
        return getIngredientById('pufferfish')!;
      }
      return pickFromNonDreamPool('fish');
    }
    // No buff fixed bands: Lobster 16%, Pufferfish FIXED 14%, Non-dream pool 70%
    if (r < 0.16) {
      return !hasLobster ? getIngredientById('ise_lobster')! : pickFromNonDreamPool('fish');
    }
    if (r < 0.3) {
      return getIngredientById('pufferfish')!;
    }
    return pickFromNonDreamPool('fish');
  }

  // Garden farm plots — strictly fixed mine bands!
  const gardenMines = HOTPOT_INGREDIENTS.filter(
    (i) => i.source === 'garden' && i.tier === 'mine'
  );
  const pickGardenMine = () =>
    gardenMines[Math.floor(Math.random() * gardenMines.length)];
  const hasGoldCabbage = collected.has('gold_cabbage');
  const hasMatsutake = collected.has('matsutake');

  if (buffKind === 'bad') {
    // 小凶 debuff fixed bands: Matsutake 35%, Mine FIXED 30%, Non-dream pool 35%
    if (r < 0.35) {
      return !hasMatsutake ? getIngredientById('matsutake')! : pickFromNonDreamPool('garden');
    }
    if (r < 0.65) {
      return pickGardenMine();
    }
    return pickFromNonDreamPool('garden');
  }
  if (buffKind === 'good') {
    // 大吉 buff fixed bands: Gold Cabbage 32%, Mine FIXED 10%, Non-dream pool 58%
    if (r < 0.32) {
      return !hasGoldCabbage ? getIngredientById('gold_cabbage')! : pickFromNonDreamPool('garden');
    }
    if (r < 0.42) {
      return pickGardenMine();
    }
    return pickFromNonDreamPool('garden');
  }
  // No buff fixed bands: Gold Cabbage 14%, Mine FIXED 16%, Non-dream pool 70%
  if (r < 0.14) {
    return !hasGoldCabbage ? getIngredientById('gold_cabbage')! : pickFromNonDreamPool('garden');
  }
  if (r < 0.3) {
    return pickGardenMine();
  }
  return pickFromNonDreamPool('garden');
}

export interface HotpotLogEntry {
  id: string;
  playerName: string;
  ingredient: HotpotIngredientDef;
  at: number;
}

interface NewYearHotpotCenterProps {
  carriedIngredient: HotpotIngredientDef | null;
  collectedDreamIds: string[];
  commonCount: number;
  commonCounts?: Record<string, number>;
  specialLogs: HotpotLogEntry[];
  allDrops?: HotpotLogEntry[];
  clockNow?: number;
  splashTick: number;
  interactionLocked?: boolean;
  onDrop: () => void;
  onRequestDropWalk?: (onArrived: () => void) => void;
  onDrinkSoup: () => void;
  onLockedInteract?: () => void;
}

export const NewYearHotpotCenter: React.FC<NewYearHotpotCenterProps> = ({
  carriedIngredient,
  collectedDreamIds,
  commonCount,
  commonCounts = {},
  specialLogs,
  allDrops,
  clockNow,
  splashTick,
  interactionLocked = false,
  onDrop,
  onRequestDropWalk,
  onDrinkSoup,
  onLockedInteract,
}) => {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [confirmDropItem, setConfirmDropItem] = useState<HotpotIngredientDef | null>(null);
  const [activeDrop, setActiveDrop] = useState<{
    key: string;
    ingredient: HotpotIngredientDef;
  } | null>(null);
  const dropSource = allDrops && allDrops.length > 0 ? allDrops : specialLogs;
  const lastDropIdRef = useRef<string | null>(dropSource[0]?.id ?? null);
  const clockNowRef = useRef<number>(clockNow ?? Date.now());
  useEffect(() => {
    clockNowRef.current = clockNow ?? Date.now();
  }, [clockNow]);

  useEffect(() => {
    if (!carriedIngredient) setConfirmDropItem(null);
  }, [carriedIngredient]);

  const collectedSet = useMemo(() => new Set(collectedDreamIds), [collectedDreamIds]);
  const dreamCount = collectedSet.size;
  const isGoldenPot = dreamCount >= DREAM_INGREDIENT_COUNT;
  const prevDreamCountRef = useRef<number>(dreamCount);
  const [dragonBurstKey, setDragonBurstKey] = useState(0);

  // Trigger the dramatic Cooking Master Boy dragon & light burst ONCE when hitting 8/8!
  useEffect(() => {
    const prev = prevDreamCountRef.current;
    prevDreamCountRef.current = dreamCount;
    if (prev < DREAM_INGREDIENT_COUNT && dreamCount >= DREAM_INGREDIENT_COUNT) {
      setDragonBurstKey((k) => k + 1);
      const timer = window.setTimeout(() => {
        setDragonBurstKey(0);
      }, 5400);
      return () => window.clearTimeout(timer);
    }
    if (dreamCount < DREAM_INGREDIENT_COUNT && dragonBurstKey !== 0) {
      setDragonBurstKey(0);
    }
  }, [dreamCount, dragonBurstKey]);

  // Trigger drop-in splash animation whenever ANY new ingredient (common, dream, or mine) arrives
  useEffect(() => {
    const latest = dropSource[0];
    if (!latest || latest.id === lastDropIdRef.current) return;
    lastDropIdRef.current = latest.id;
    // Skip stale historical drops when returning from the backyard garden
    if (
      latest.at !== Number.MAX_SAFE_INTEGER &&
      Math.abs(clockNowRef.current - latest.at) > 15_000
    ) {
      return;
    }
    setActiveDrop({ key: latest.id, ingredient: latest.ingredient });
    const timer = window.setTimeout(() => {
      setActiveDrop((cur) => (cur?.key === latest.id ? null : cur));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [dropSource]);

  // Dynamic broth evolution: clear (清湯) -> amber (暖香高湯) -> creamy white (濃白龍骨湯) -> boiling gold (滾沸金湯)
  const hasDragonBone = collectedSet.has('dragon_bone_broth');
  const brothStage: 0 | 1 | 2 | 3 = isGoldenPot
    ? 3
    : hasDragonBone || dreamCount >= 4 || commonCount >= 10
      ? 2
      : dreamCount >= 1 || commonCount >= 3
        ? 1
        : 0;
  const soupPalette =
    brothStage === 3
      ? { top: '#fde047', mid: '#f59e0b', deep: '#b45309', highlight: '#fefce8', steamClass: 'bg-yellow-200/95', steamCount: 6, steamDur: 1.55, bubbleDur: 0.95 }
      : brothStage === 2
        ? { top: '#fef3c7', mid: '#f5e1b8', deep: '#b89460', highlight: '#fffdf7', steamClass: 'bg-white/90', steamCount: 5, steamDur: 1.85, bubbleDur: 1.2 }
        : brothStage === 1
          ? { top: '#fdba74', mid: '#ea580c', deep: '#9a3412', highlight: '#ffedd5', steamClass: 'bg-amber-50/80', steamCount: 4, steamDur: 2.1, bubbleDur: 1.4 }
          : { top: '#fef9c3', mid: '#e9c88a', deep: '#a47e45', highlight: '#fffef5', steamClass: 'bg-amber-50/55', steamCount: 3, steamDur: 2.55, bubbleDur: 1.85 };

  const handlePotClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (interactionLocked) {
      onLockedInteract?.();
      return;
    }
    if (carriedIngredient) {
      sfx.click();
      const targetItem = carriedIngredient;
      if (onRequestDropWalk) {
        onRequestDropWalk(() => setConfirmDropItem(targetItem));
      } else {
        setConfirmDropItem(targetItem);
      }
      return;
    }
    sfx.click();
    setSummaryOpen(true);
  };

  return (
    <>
      <div
        className="pointer-events-auto absolute left-1/2 top-[56%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
        style={{ zIndex: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Sculpted Shared Hotpot (sized to leave generous walking space for up to 30 players) */}
        <button
          type="button"
          onClick={handlePotClick}
          title={
            carriedIngredient &&
            carriedIngredient.id !== 'cat_food' &&
            carriedIngredient.id !== 'dog_food'
              ? `丟入 ${carriedIngredient.name}`
              : '查看夢幻火鍋進度'
          }
          aria-label={
            carriedIngredient &&
            carriedIngredient.id !== 'cat_food' &&
            carriedIngredient.id !== 'dog_food'
              ? `丟入 ${carriedIngredient.name}`
              : '查看夢幻火鍋進度'
          }
          className={`group relative flex h-20 w-24 cursor-pointer items-center justify-center transition-transform duration-200 hover:scale-[1.05] active:scale-95 sm:h-24 sm:w-[120px] ${
            isGoldenPot
              ? 'drop-shadow-[0_0_22px_rgba(250,204,21,0.95)]'
              : carriedIngredient &&
                  carriedIngredient.id !== 'cat_food' &&
                  carriedIngredient.id !== 'dog_food'
                ? 'drop-shadow-[0_0_18px_rgba(251,191,36,0.85)]'
                : ''
          }`}
        >
          {/* Ambient Hearth Firelight Glow on Floor */}
          <motion.div
            animate={{ scale: [0.96, 1.06, 0.96], opacity: isGoldenPot ? [0.65, 0.9, 0.65] : [0.42, 0.62, 0.42] }}
            transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
            className={`pointer-events-none absolute bottom-0.5 h-8 w-22 rounded-[50%] blur-md sm:h-10 sm:w-28 ${
              isGoldenPot ? 'bg-yellow-400/75' : 'bg-orange-500/50'
            }`}
          />

          {/* Cooking Master Boy (中華一番) One-Shot Golden Light Burst & Soaring Golden Dragon when hitting 8/8! */}
          {dragonBurstKey > 0 && (
            <>
              {/* Blinding rotating golden sunburst rays radiating from the pot */}
              <motion.div
                key={`rays-${dragonBurstKey}`}
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.4, rotate: 0 }}
                animate={{
                  opacity: [0, 0.96, 0.88, 0],
                  scale: [0.4, 1.15, 1.08, 1.22],
                  rotate: 160,
                }}
                transition={{ duration: 5.0, times: [0, 0.14, 0.72, 1], ease: 'easeOut' }}
                className="pointer-events-none absolute left-1/2 top-[34%] h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-[340px] sm:w-[340px]"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.92) 0deg 8deg, rgba(250,204,21,0.06) 8deg 22.5deg)',
                  maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 12%, rgba(0,0,0,0.68) 46%, rgba(0,0,0,0) 72%)',
                  WebkitMaskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 12%, rgba(0,0,0,0.68) 46%, rgba(0,0,0,0) 72%)',
                }}
              />
              {/* Intense white-gold core flash rising from soup */}
              <motion.div
                key={`pillar-${dragonBurstKey}`}
                aria-hidden="true"
                initial={{ opacity: 0, scaleX: 0.5 }}
                animate={{ opacity: [0, 1, 0.75, 0], scaleX: [0.5, 1.2, 1.0, 0.7] }}
                transition={{ duration: 4.6, times: [0, 0.15, 0.68, 1], ease: 'easeOut' }}
                className="pointer-events-none absolute bottom-[52%] left-1/2 h-36 w-20 -translate-x-1/2 rounded-full bg-gradient-to-t from-yellow-300/95 via-amber-100/75 to-transparent blur-md sm:h-48 sm:w-28"
              />
              {/* Soaring Golden Eastern Dragon (金龍昇天) erupting from the pot! */}
              <motion.svg
                key={`dragon-${dragonBurstKey}`}
                aria-hidden="true"
                viewBox="0 0 220 200"
                initial={{ y: 20, x: -4, opacity: 0, scale: 0.62 }}
                animate={{
                  y: [20, -24, -30, -48],
                  x: [-4, 8, -6, 2],
                  opacity: [0, 1, 1, 0],
                  scale: [0.62, 1.06, 1.1, 0.92],
                }}
                transition={{
                  duration: 5.0,
                  times: [0, 0.22, 0.74, 1],
                  ease: 'easeOut',
                }}
                className="pointer-events-none absolute -top-24 left-1/2 z-20 h-40 w-44 -translate-x-1/2 overflow-visible drop-shadow-[0_0_16px_rgba(250,204,21,0.95)] sm:-top-32 sm:h-52 sm:w-56"
              >
                <defs>
                  <linearGradient id="nyGoldDragonBody" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="45%" stopColor="#facc15" />
                    <stop offset="85%" stopColor="#fef08a" />
                    <stop offset="100%" stopColor="#ffffff" />
                  </linearGradient>
                  <linearGradient id="nyGoldDragonMane" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#dc2626" />
                    <stop offset="100%" stopColor="#f97316" />
                  </linearGradient>
                </defs>
                {/* Swirling auspicious clouds around base */}
                <path
                  d="M68 158 C56 156, 54 142, 68 140 C72 130, 92 128, 98 140 C110 138, 114 156, 98 158 Z"
                  fill="#fef9c3"
                  opacity="0.72"
                />
                <path
                  d="M126 146 C116 144, 116 132, 128 130 C134 122, 150 122, 154 132 C164 134, 162 146, 150 146 Z"
                  fill="#fef3c7"
                  opacity="0.68"
                />
                {/* Dragon serpentine body outline & glowing gold fill */}
                <path
                  d="M108 176 C84 158, 146 140, 126 112 C106 84, 58 96, 74 64 C84 44, 116 38, 138 50"
                  fill="none"
                  stroke="#92400e"
                  strokeWidth="22"
                  strokeLinecap="round"
                />
                <path
                  d="M108 176 C84 158, 146 140, 126 112 C106 84, 58 96, 74 64 C84 44, 116 38, 138 50"
                  fill="none"
                  stroke="url(#nyGoldDragonBody)"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                {/* Belly cream highlight ribbon */}
                <path
                  d="M108 175 C87 158, 144 140, 126 114 C107 87, 63 97, 77 67 C86 48, 115 43, 136 52"
                  fill="none"
                  stroke="#fffbeb"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray="6 5"
                  opacity="0.88"
                />
                {/* Flame-red dorsal spine fins */}
                <path d="M122 126 L136 119 L127 110 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1" />
                <path d="M103 95 L112 82 L117 94 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1" />
                <path d="M74 74 L63 63 L77 62 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1" />
                <path d="M98 46 L94 31 L107 41 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1" />
                {/* Cute fierce Eastern dragon claws */}
                <path d="M120 112 L134 110 M131 107 L137 110 L132 114" fill="none" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M78 78 L92 84 M88 81 L94 85 L88 88" fill="none" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                {/* Ornate Golden Dragon Head */}
                <g transform="translate(136, 48)">
                  {/* Flowing crimson mane behind head */}
                  <path d="M-8 -10 L-22 -24 L-12 -6 L-24 -8 L-10 4 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1.2" strokeLinejoin="round" />
                  {/* Antlers */}
                  <path d="M-4 -11 L-12 -28 L-18 -26 M-12 -28 L-9 -34" fill="none" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 -12 L2 -30 L-3 -33 M2 -30 L9 -33" fill="none" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  {/* Snout & upper jaw */}
                  <path d="M-12 -8 C-2 -18, 16 -14, 24 -3 L29 1 L18 5 L6 3 L-6 10 Z" fill="url(#nyGoldDragonBody)" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" />
                  {/* Open roaring lower jaw */}
                  <path d="M-2 7 L20 12 L16 17 L-5 13 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="1.6" strokeLinejoin="round" />
                  {/* Roaring crimson mouth & golden fangs */}
                  <path d="M4 3 L19 6 L16 12 L2 9 Z" fill="#991b1b" />
                  <path d="M12 4 L14 8 L16 5 Z M15 11 L17 7 L18 11 Z" fill="#ffffff" />
                  {/* Fierce glowing amber eye */}
                  <ellipse cx="7" cy="-4" rx="4" ry="2.8" fill="#fef08a" stroke="#78350f" strokeWidth="1.2" />
                  <circle cx="8" cy="-4" r="1.4" fill="#dc2626" />
                  {/* Flowing golden dragon whiskers */}
                  <path d="M22 0 Q38 -12 48 -2" fill="none" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M20 4 Q36 10 46 2" fill="none" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
                </g>
                {/* Glowing Dragon Pearl (龍珠) */}
                <circle cx="192" cy="40" r="9.5" fill="#fef08a" opacity="0.55" />
                <circle cx="192" cy="40" r="5.8" fill="#ffffff" stroke="#f59e0b" strokeWidth="1.8" />
                {/* Ascending gold sparkles */}
                <path d="M52 108 L55 114 L61 117 L55 120 L52 126 L49 120 L43 117 L49 114 Z" fill="#ffffff" />
                <path d="M168 92 L170 96 L174 98 L170 100 L168 104 L166 100 L162 98 L166 96 Z" fill="#fef08a" />
                <path d="M62 28 L64 33 L69 35 L64 37 L62 42 L60 37 L55 35 L60 33 Z" fill="#fef08a" />
              </motion.svg>
            </>
          )}

          {/* Curved Rising Steam Plumes (density scales with broth stage) */}
          <div className="pointer-events-none absolute -top-4 inset-x-0 flex justify-center gap-1.5 sm:-top-5 sm:gap-2">
            {Array.from({ length: soupPalette.steamCount }).map((_, idx) => (
              <motion.span
                key={`${brothStage}-${idx}`}
                animate={{
                  y: brothStage === 3 ? [6, -20] : brothStage === 2 ? [6, -17] : [6, -13],
                  x: [0, idx % 2 === 0 ? 3.5 : -3.5, 0],
                  opacity: [0, activeDrop ? 0.92 : brothStage >= 2 ? 0.8 : 0.56, 0],
                  scale: [0.7, activeDrop ? 1.4 : brothStage === 3 ? 1.32 : brothStage === 2 ? 1.2 : 1.05],
                }}
                transition={{
                  repeat: Infinity,
                  duration: soupPalette.steamDur + (idx % 3) * 0.25,
                  delay: idx * 0.32,
                  ease: 'easeOut',
                }}
                className={`block h-5 w-2 rounded-full blur-[2px] sm:h-6 sm:w-2.5 ${soupPalette.steamClass}`}
              />
            ))}
          </div>

          {/* Main Pot Container (with juicy squash & stretch on drop) */}
          <motion.div
            key={splashTick}
            initial={splashTick > 0 ? { scaleX: 1.08, scaleY: 0.91, y: 2 } : false}
            animate={{ scaleX: 1, scaleY: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 15 }}
            className="relative h-full w-full"
          >
            {/* Finely Illustrated 2.5D Silver Cast-Iron Hotpot (SVG) */}
            <svg
              viewBox="0 0 220 170"
              className="h-full w-full overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.52)]"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="nyWoodMat" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stopColor="#854d27" />
                  <stop offset="70%" stopColor="#5c3116" />
                  <stop offset="100%" stopColor="#35190b" />
                </radialGradient>
                <linearGradient id="nyPotBody" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="22%" stopColor="#94a3b8" />
                  <stop offset="46%" stopColor="#e2e8f0" />
                  <stop offset="68%" stopColor="#94a3b8" />
                  <stop offset="88%" stopColor="#475569" />
                  <stop offset="100%" stopColor="#334155" />
                </linearGradient>
                <linearGradient id="nyPotShade" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
                  <stop offset="50%" stopColor="#cbd5e1" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.52" />
                </linearGradient>
                <linearGradient id="nySteelRim" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="35%" stopColor="#cbd5e1" />
                  <stop offset="70%" stopColor="#64748b" />
                  <stop offset="100%" stopColor="#e2e8f0" />
                </linearGradient>
                <radialGradient id="nyBroth" cx="46%" cy="42%" r="58%">
                  <stop offset="0%" stopColor={soupPalette.highlight} />
                  <stop offset="35%" stopColor={soupPalette.top} />
                  <stop offset="76%" stopColor={soupPalette.mid} />
                  <stop offset="100%" stopColor={soupPalette.deep} />
                </radialGradient>
                <linearGradient id="nyBand" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="28%" stopColor="#e2e8f0" />
                  <stop offset="50%" stopColor="#f8fafc" />
                  <stop offset="74%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
                <linearGradient id="nyLadle" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="60%" stopColor="#94a3b8" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
              </defs>

              <ellipse cx="110" cy="144" rx="92" ry="20" fill="url(#nyWoodMat)" stroke="#2c1509" strokeWidth="2.5" />
              <ellipse cx="110" cy="142" rx="84" ry="15" fill="none" stroke="#c28d5b" strokeWidth="1" opacity="0.32" />

              <path
                d="M44 128 C44 146, 176 146, 176 128 L170 112 L50 112 Z"
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="2.4"
              />
              {[68, 92, 116, 140].map((vx) => (
                <rect key={vx} x={vx} y="124" width="12" height="6" rx="3" fill={isGoldenPot ? '#facc15' : '#f97316'} opacity="0.9">
                  <animate
                    attributeName="opacity"
                    values="0.55;1;0.65;0.95;0.55"
                    dur="1.6s"
                    begin={`${(vx % 7) * 0.15}s`}
                    repeatCount="indefinite"
                  />
                </rect>
              ))}

              <g>
                <path d="M36 74 C12 72, 10 98, 38 98" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
                <path d="M36 74 C12 72, 10 98, 38 98" fill="none" stroke="url(#nySteelRim)" strokeWidth="7.5" strokeLinecap="round" />
                <circle cx="38" cy="75" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
                <circle cx="40" cy="96" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
              </g>
              <g>
                <path d="M184 74 C208 72, 210 98, 182 98" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
                <path d="M184 74 C208 72, 210 98, 182 98" fill="none" stroke="url(#nySteelRim)" strokeWidth="7.5" strokeLinecap="round" />
                <circle cx="182" cy="75" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
                <circle cx="180" cy="96" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
              </g>

              <path d="M32 68 C26 116, 56 132, 110 132 C164 132, 194 116, 188 68 Z" fill="url(#nyPotBody)" stroke="#0f172a" strokeWidth="2.6" />
              <path d="M32 68 C26 116, 56 132, 110 132 C164 132, 194 116, 188 68 Z" fill="url(#nyPotShade)" />
              <path d="M35 89 Q110 112 185 89 L182 101 Q110 123 38 101 Z" fill="url(#nyBand)" opacity="0.82" />
              <path d="M35 89 Q110 112 185 89" fill="none" stroke="#f8fafc" strokeWidth="1.4" opacity="0.85" />
              <path d="M38 101 Q110 123 182 101" fill="none" stroke="#334155" strokeWidth="1.3" opacity="0.7" />
              {[56, 82, 110, 138, 164].map((rx) => (
                <circle
                  key={rx}
                  cx={rx}
                  cy={rx === 110 ? 105 : Math.abs(rx - 110) < 35 ? 103.5 : 99.5}
                  r="1.9"
                  fill="#f8fafc"
                  stroke="#334155"
                  strokeWidth="0.8"
                  opacity="0.9"
                />
              ))}
              <path d="M54 78 C50 100, 60 114, 74 120" fill="none" stroke="#ffffff" strokeWidth="4.8" strokeLinecap="round" opacity="0.34" />
              <path d="M84 82 C82 101, 86 115, 92 123" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.24" />

              <g transform="rotate(28 164 46)">
                <rect x="156" y="14" width="8" height="56" rx="4" fill="url(#nyLadle)" stroke="#334155" strokeWidth="1.5" />
                <circle cx="160" cy="18" r="2.2" fill="#1e293b" />
              </g>

              <ellipse cx="110" cy="66" rx="82" ry="38" fill="#1e293b" stroke="url(#nySteelRim)" strokeWidth="5.8" />
              <ellipse cx="110" cy="66" rx="75" ry="33" fill="#0f172a" />
              <ellipse cx="110" cy="67" rx="72" ry="30.5" fill="url(#nyBroth)" />
              <path d="M56 58 Q110 38 164 58" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.32" />
              <ellipse
                cx="110"
                cy="67"
                rx="56"
                ry="22"
                fill="none"
                stroke={isGoldenPot ? '#fef08a' : '#ffffff'}
                strokeWidth={isGoldenPot ? '2' : '1'}
                opacity={isGoldenPot ? '0.68' : '0.22'}
              />
            </svg>

            {/* Simmer Bubbles Positioned Inside Soup Surface */}
            <div className="pointer-events-none absolute left-1/2 top-[39.5%] flex h-[34%] w-[64%] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
              {[
                { left: '16%', top: '34%', d: 0, minStage: 0 },
                { left: '78%', top: '28%', d: 0.45, minStage: 0 },
                { left: '54%', top: '76%', d: 0.9, minStage: 0 },
                { left: '28%', top: '72%', d: 1.25, minStage: 1 },
                { left: '46%', top: '26%', d: 0.65, minStage: 2 },
                { left: '68%', top: '58%', d: 1.05, minStage: 2 },
              ]
                .filter((b) => brothStage >= b.minStage)
                .map((b, i) => (
                  <motion.span
                    key={i}
                    animate={{ scale: [0.5, 1.35, 0.5], opacity: [0.3, 0.92, 0.3] }}
                    transition={{ repeat: Infinity, duration: soupPalette.bubbleDur, delay: b.d }}
                    className={`pointer-events-none absolute h-2 w-2 rounded-full shadow-xs ${
                      brothStage === 3
                        ? 'bg-yellow-100'
                        : brothStage === 2
                          ? 'bg-white/95'
                          : 'bg-amber-50/85'
                    }`}
                    style={{ left: b.left, top: b.top }}
                  />
                ))}
            </div>

            {/* Active Ingredient Drop-In Splash Animation */}
            <AnimatePresence>
              {activeDrop && (
                <div
                  key={activeDrop.key}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <motion.span
                    initial={{ y: -52, scale: 1.2, rotate: -26, opacity: 1 }}
                    animate={{
                      y: [-52, -6, -16, -4],
                      scale: [1.2, 0.95, 0.8, 0.2],
                      rotate: [-26, 6, 12, 18],
                      opacity: [1, 1, 0.95, 0],
                    }}
                    transition={{ duration: 0.62, times: [0, 0.42, 0.65, 1], ease: 'easeIn' }}
                    className="absolute top-[36%] text-2xl leading-none drop-shadow-[0_0_12px_rgba(251,191,36,1)] sm:text-3xl"
                  >
                    <IngredientIcon
                      id={activeDrop.ingredient.id}
                      emoji={activeDrop.ingredient.emoji}
                      className="inline-block h-6 w-6 sm:h-7 sm:w-7"
                    />
                  </motion.span>
                  <motion.span
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: [0.3, 1.5], opacity: [0, 0.95, 0] }}
                    transition={{ duration: 0.65, delay: 0.22, ease: 'easeOut' }}
                    className={`absolute top-[39%] h-5 w-12 -translate-y-1/2 rounded-[50%] border-2 sm:h-6 sm:w-16 ${
                      activeDrop.ingredient.tier === 'mine' ? 'border-rose-400' : 'border-amber-200'
                    }`}
                  />
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        </button>

      </div>

      {/* Hotpot Content & Drink Soup Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {summaryOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSummaryOpen(false)}
                className="fixed inset-0 z-[120] flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.92, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 8 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  onClick={(e) => e.stopPropagation()}
                  className={`flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border bg-white shadow-2xl ${
                    isGoldenPot ? 'border-yellow-400 ring-2 ring-yellow-200/80' : 'border-amber-300/60'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between border-b px-5 py-3.5 ${
                      isGoldenPot
                        ? 'border-yellow-200 bg-gradient-to-r from-yellow-100 via-amber-100 to-yellow-50'
                        : 'border-amber-100 bg-gradient-to-r from-amber-50 to-rose-50'
                    }`}
                  >
                    <div>
                      <h3 className="text-base font-black text-stone-900">
                        {isGoldenPot ? '✨ 金色夢幻圍爐鍋' : '🍲 夢幻圍爐鍋進度'}
                      </h3>
                      <p className="text-[11px] font-semibold text-stone-600">
                        已收集夢幻食材{' '}
                        <strong className="text-amber-700">
                          {dreamCount}/{DREAM_INGREDIENT_COUNT}
                        </strong>
                        {' · '}一般食材共 <strong className="text-stone-800">{commonCount}</strong> 份
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSummaryOpen(false)}
                      className="cursor-pointer rounded-xl p-1.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-700"
                      aria-label="關閉火鍋紀錄"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto p-4">
                    {/* Drink Soup Action Button */}
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDrinkSoup();
                          setSummaryOpen(false);
                        }}
                        className={`w-full cursor-pointer rounded-2xl py-2.5 text-sm font-black shadow-md transition active:scale-[0.98] ${
                          isGoldenPot
                            ? 'bg-gradient-to-r from-yellow-400 via-amber-500 to-orange-500 text-stone-950 hover:brightness-105'
                            : dreamCount >= 2
                              ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white hover:brightness-105'
                              : 'bg-stone-800 text-amber-100 hover:bg-stone-700'
                        }`}
                      >
                        {dreamCount < 2
                          ? '🥣 喝一口湯（一般湯頭）'
                          : dreamCount >= 8
                            ? '🌸 喝湯隨機觸發 4 種夢幻特效！'
                            : `🥣 喝湯隨機觸發 ${Math.floor(dreamCount / 2)} 種特效！`}
                      </button>
                      <div className="flex flex-wrap items-center justify-center gap-1 text-[10px] font-bold">
                        {[
                          { min: 2, label: '✨ 2個發光' },
                          { min: 4, label: '🍄 4個變大' },
                          { min: 6, label: '🐱 6個變貓咪' },
                          { min: 8, label: '🌸 8個開心小花' },
                        ].map((tier) => (
                          <span
                            key={tier.min}
                            className={`rounded-full px-2 py-0.5 ${
                              dreamCount >= tier.min
                                ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                                : 'bg-stone-100 text-stone-400'
                            }`}
                          >
                            {tier.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* 8 Dream Ingredients Checklist */}
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs font-black text-stone-700">
                        <span>夢幻食材清單（集齊 8 種變金鍋！）</span>
                        <span className="font-mono text-amber-700">
                          {dreamCount}/{DREAM_INGREDIENT_COUNT}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {DREAM_INGREDIENTS.map((ing) => {
                          const has = collectedSet.has(ing.id);
                          return (
                            <div
                              key={ing.id}
                              className={`flex flex-col rounded-xl border px-2.5 py-2 text-left transition ${
                                has
                                  ? 'border-amber-400 bg-amber-50/90 text-amber-950 shadow-xs'
                                  : 'items-center justify-center border-dashed border-stone-200 bg-stone-50/70 text-stone-400'
                              }`}
                            >
                              {has ? (
                                <div className="flex min-h-[30px] items-center justify-between gap-1 text-xs font-black">
                                  <span className="truncate">
                                    <span>{ing.emoji}</span> {ing.name}
                                  </span>
                                  <Check className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                                </div>
                              ) : (
                                <div className="flex min-h-[30px] items-center justify-center text-base font-black text-stone-400">
                                  ?
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Common Ingredients Quantity Breakdown */}
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs font-black text-stone-700">
                        <span>一般食材數量</span>
                        <span className="font-mono text-stone-600">
                          共 {commonCount} 份
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                        {COMMON_INGREDIENTS.map((ing) => {
                          const qty = commonCounts[ing.id] ?? 0;
                          return (
                            <div
                              key={ing.id}
                              className={`flex items-center justify-between rounded-xl border px-2 py-1.5 text-[11px] font-bold ${
                                qty > 0
                                  ? 'border-stone-300 bg-white text-stone-800 shadow-2xs'
                                  : 'border-dashed border-stone-200 bg-stone-50/70 text-stone-400'
                              }`}
                            >
                              <span className="truncate">
                                <IngredientIcon id={ing.id} emoji={ing.emoji} /> {ing.name}
                              </span>
                              <span className="ml-1 shrink-0 font-mono text-[10px] font-black tabular-nums">
                                ×{qty}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Special Ingredient Logs only (no common spam) */}
                    <div>
                      <div className="mb-2 text-xs font-black text-stone-700">
                        特殊食材投放紀錄
                      </div>
                      {specialLogs.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-3 text-center text-xs font-bold text-stone-400">
                          尚未有人投入特殊食材～
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {specialLogs.slice(0, 15).map((entry) => {
                            const isMine = entry.ingredient.tier === 'mine';
                            return (
                              <div
                                key={entry.id}
                                className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-xs font-bold ${
                                  isMine
                                    ? 'border-rose-300 bg-rose-50 text-rose-900'
                                    : 'border-amber-300 bg-amber-50/90 text-amber-950'
                                }`}
                              >
                                <span className="truncate">
                                  <strong className="text-stone-900">{entry.playerName}</strong>{' '}
                                  放進了{' '}
                                  <span className={isMine ? 'text-rose-700' : 'text-amber-700'}>
                                    <IngredientIcon
                                      id={entry.ingredient.id}
                                      emoji={entry.ingredient.emoji}
                                    />{' '}
                                    {entry.ingredient.name}
                                  </span>
                                  {isMine && (
                                    <span className="ml-1 text-[10px] font-black text-rose-600">
                                      （清空重置）
                                    </span>
                                  )}
                                </span>
                                {isMine ? (
                                  <Bomb className="ml-1.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                                ) : (
                                  <Sparkles className="ml-1.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Confirm Hotpot Drop Modal (prevents accidentally dropping pet items into hotpot) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {confirmDropItem && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setConfirmDropItem(null)}
                className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/55 p-4 backdrop-blur-xs"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.92, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 8 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-xs overflow-hidden rounded-3xl border border-amber-300/70 bg-white shadow-2xl"
                >
                  <div className="bg-gradient-to-r from-amber-50 to-orange-50 px-5 pt-5 pb-4 text-center">
                    <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-amber-200/70">
                      <IngredientIcon
                        id={confirmDropItem.id}
                        emoji={confirmDropItem.emoji}
                        className="h-9 w-9 text-3xl"
                      />
                    </div>
                    <h3 className="text-base font-black text-stone-900">
                      確定要丟進火鍋嗎？
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-stone-600">
                      準備把「<strong className="text-amber-700">{confirmDropItem.name}</strong>」投入圍爐火鍋
                    </p>
                    {(confirmDropItem.id === 'cat_food' ||
                      confirmDropItem.id === 'sea_bream') && (
                      <p className="mt-2 rounded-xl border border-amber-200 bg-amber-100/80 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                        🐱 提示：這份物品也可以拿去餵廣場的橘貓喔！
                      </p>
                    )}
                    {(confirmDropItem.id === 'dog_food' ||
                      confirmDropItem.id === 'fresh_beef') && (
                      <p className="mt-2 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-sky-800">
                        🐶 提示：這份物品也可以拿去餵廣場的邊牧小狗喔！
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 border-t border-stone-100 bg-white px-4 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setConfirmDropItem(null);
                      }}
                      className="flex-1 cursor-pointer rounded-2xl border border-stone-200 bg-stone-100 py-2 text-xs font-black text-stone-700 transition hover:bg-stone-200 active:scale-[0.98]"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDropItem(null);
                        onDrop();
                      }}
                      className="flex-1 cursor-pointer rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 py-2 text-xs font-black text-white shadow-sm transition hover:brightness-105 active:scale-[0.98]"
                    >
                      確定下鍋
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};

export const HotpotToastStack: React.FC<{ logs: HotpotLogEntry[] }> = ({ logs }) => {
  const recent = logs.slice(0, 3);
  if (recent.length === 0) return null;
  return (
    <div
      className="pointer-events-none absolute left-1/2 top-[34%] flex -translate-x-1/2 flex-col items-center gap-1"
      style={{ zIndex: 325 }}
    >
      <AnimatePresence>
        {recent.map((entry) => {
          const isMine = entry.ingredient.tier === 'mine';
          const isDream = entry.ingredient.tier === 'dream';
          return (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.92 }}
              transition={{ duration: 0.22 }}
              className={`whitespace-nowrap rounded-full border px-3 py-0.5 text-[10px] font-black shadow-md sm:text-xs ${
                isMine
                  ? 'border-rose-200 bg-rose-700 text-white ring-2 ring-rose-300/80'
                  : isDream
                    ? 'border-amber-200 bg-gradient-to-r from-amber-500 to-rose-500 text-white ring-2 ring-amber-200/80'
                    : 'border-amber-200/80 bg-stone-950/85 text-amber-100'
              }`}
            >
              {isMine ? '💣 ' : isDream ? '🌟 ' : '🍲 '}
              {entry.playerName} 丟進了{' '}
              <IngredientIcon
                id={entry.ingredient.id}
                emoji={entry.ingredient.emoji}
              />{' '}
              {entry.ingredient.name}
              {isMine ? '（鍋底清空！）' : '！'}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

const GARDEN_GROW_MS = 4000;
const GARDEN_WATER_BOOST_MS = 650;

interface NewYearGardenOverlayProps {
  playersInGarden: PlayerState[];
  currentUserId: string;
  carriedIngredient: HotpotIngredientDef | null;
  collectedDreamIds?: string[];
  nyBuff?: NyBuffState | null;
  gardenPlots?: Record<string, GardenPlotRecord | null> | null;
  getNow?: () => number;
  onGardenPlotAction?: (
    plotIndex: number,
    action: 'plant' | 'water' | 'harvest',
    options?: { cropId?: string; growMs?: number; waterBoostMs?: number }
  ) => Promise<GardenPlotActionResult>;
  onAcquireIngredient: (
    ingredient: HotpotIngredientDef,
    pos?: { x: number; y: number }
  ) => void;
  onDiscardIngredient?: (standPos?: { x: number; y: number }) => void;
  onReturnToPlaza: () => void;
  onWalkTo?: (xPct: number, yPct: number) => void;
  getLivePlayerPos?: () => { x: number; y: number } | null;
  walkCancelTick?: number;
  interactionLocked?: boolean;
  onLockedInteract?: () => void;
  onFishStateChange?: (fish: 'waiting' | 'bite' | null, standPos?: { x: number; y: number }) => void;
  onGardenStateChange?: (state: GardenVisualState) => void;
  onGardenBurst?: (xPct: number, yPct: number, kind: 'plant' | 'harvest' | 'fish' | 'box') => void;
  onGardenPlotAnim?: (
    plotIdx: number,
    kind: 'plant' | 'water' | 'harvest',
    cropId?: string | null
  ) => void;
  onCampfireDance?: (pos: { x: number; y: number }) => void;
}

export const NewYearGardenOverlay: React.FC<NewYearGardenOverlayProps> = ({
  playersInGarden,
  currentUserId,
  carriedIngredient,
  collectedDreamIds = [],
  nyBuff = null,
  gardenPlots = null,
  getNow,
  onGardenPlotAction,
  onAcquireIngredient,
  onDiscardIngredient,
  onReturnToPlaza: _onReturnToPlaza,
  onWalkTo,
  getLivePlayerPos,
  walkCancelTick = 0,
  interactionLocked = false,
  onLockedInteract,
  onFishStateChange,
  onGardenStateChange,
  onGardenBurst,
  onGardenPlotAnim,
  onCampfireDance,
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 800, h: 520 });
  const [fishState, setFishState] = useState<'idle' | 'waiting' | 'bite'>('idle');
  const [notice, setNotice] = useState<string>('');
  const [nowMs, setNowMs] = useState(() => (getNow ? getNow() : Date.now()));
  const [pendingPlotIdx, setPendingPlotIdx] = useState<number | null>(null);
  const fishTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const pendingActionTimerRef = useRef<number | null>(null);
  const prevPlotsRef = useRef<Array<GardenPlotRecord | null>>(
    Array.from({ length: GARDEN_PLOT_COUNT }, () => null)
  );
  const initializedPlotsRef = useRef(false);
  const getNowRef = useRef<() => number>(getNow ?? Date.now);
  const collectedDreamIdsRef = useRef<string[]>(collectedDreamIds);
  const lastGardenEmitKeyRef = useRef<string>('');
  useEffect(() => {
    getNowRef.current = getNow ?? Date.now;
  }, [getNow]);
  useEffect(() => {
    collectedDreamIdsRef.current = collectedDreamIds;
  }, [collectedDreamIds]);

  const cancelPendingWalkAction = () => {
    if (pendingActionTimerRef.current !== null) {
      window.clearTimeout(pendingActionTimerRef.current);
      pendingActionTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (walkCancelTick > 0) {
      cancelPendingWalkAction();
    }
  }, [walkCancelTick]);

  const plots = useMemo(() => {
    return Array.from({ length: GARDEN_PLOT_COUNT }, (_, idx) => {
      const rec = gardenPlots?.[String(idx)] ?? null;
      if (!rec || rec.status === 'empty' || !rec.cropId) {
        return {
          status: 'empty' as const,
          readyAt: 0,
          crop: null as HotpotIngredientDef | null,
          t: rec?.t ?? 0,
        };
      }
      const crop = getIngredientById(rec.cropId);
      const readyAt = typeof rec.readyAt === 'number' ? rec.readyAt : 0;
      const isMature = rec.status === 'ready' || (rec.status === 'growing' && nowMs >= readyAt);
      return {
        status: (isMature ? 'ready' : 'growing') as 'growing' | 'ready',
        readyAt,
        crop,
        t: rec.t ?? 0,
      };
    });
  }, [gardenPlots, nowMs]);

  const pondMetrics = useMemo(
    () => getGardenPondMetrics(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );
  const bedRect = useMemo(
    () => getGardenBedRect(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );
  const trashPos = useMemo(
    () => getGardenTrashPos(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );
  const plotRects = useMemo(
    () => getGardenPlotRects(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );

  useEffect(() => {
    if (!initializedPlotsRef.current) {
      for (let idx = 0; idx < GARDEN_PLOT_COUNT; idx++) {
        prevPlotsRef.current[idx] = gardenPlots?.[String(idx)] ?? null;
      }
      initializedPlotsRef.current = true;
      return;
    }

    for (let idx = 0; idx < GARDEN_PLOT_COUNT; idx++) {
      const prev = prevPlotsRef.current[idx];
      const cur = gardenPlots?.[String(idx)] ?? null;
      if (!cur || cur.t === prev?.t) continue;

      const r = plotRects[idx];
      const plotXPct = r ? (r.cx / stageSize.w) * 100 : (bedRect.cx / stageSize.w) * 100;
      const plotYPct = r ? (r.cy / stageSize.h) * 100 : (bedRect.cy / stageSize.h) * 100;

      if ((!prev || prev.status === 'empty') && cur.status === 'growing') {
        onGardenBurst?.(plotXPct, plotYPct, 'plant');
        onGardenPlotAnim?.(idx, 'plant', cur.cropId);
      } else if (
        prev?.status === 'growing' &&
        cur.status === 'growing' &&
        typeof prev.readyAt === 'number' &&
        typeof cur.readyAt === 'number' &&
        cur.readyAt < prev.readyAt - 100
      ) {
        onGardenPlotAnim?.(idx, 'water', cur.cropId);
      } else if (prev && prev.status !== 'empty' && cur.status === 'empty') {
        onGardenBurst?.(plotXPct, plotYPct, 'harvest');
        onGardenPlotAnim?.(idx, 'harvest', prev.cropId);
      }
      prevPlotsRef.current[idx] = cur;
    }
  }, [gardenPlots, plotRects, bedRect, stageSize.w, stageSize.h, onGardenBurst, onGardenPlotAnim]);

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      setStageSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 2400);
  };

  const getLivePlayerPosRef = useRef(getLivePlayerPos);
  useEffect(() => {
    getLivePlayerPosRef.current = getLivePlayerPos;
  }, [getLivePlayerPos]);

  const runAfterWalk = (
    targetX: number,
    targetY: number,
    action: () => void | Promise<void>,
    walkHint?: string,
    options?: { arrivalRadius?: number; minMaxWaitMs?: number }
  ) => {
    const arrivalRadius = options?.arrivalRadius ?? 4.5;
    cancelPendingWalkAction();
    const livePos = getLivePlayerPosRef.current?.();
    const me = playersInGarden.find((p) => p.id === currentUserId);
    const curX = livePos?.x ?? me?.pos?.x ?? null;
    const curY = livePos?.y ?? me?.pos?.y ?? null;
    const dist =
      curX !== null && curY !== null ? Math.hypot(targetX - curX, targetY - curY) : Infinity;

    if (!onWalkTo || dist <= arrivalRadius) {
      void action();
      return;
    }

    onWalkTo(targetX, targetY);
    if (walkHint) showNotice(walkHint);

    // Poll actual rendered PixiJS position so fishing/trash/plot/campfire never trigger prematurely
    const walkStartedAt = Date.now();
    const fallbackWait =
      curX !== null && curY !== null
        ? estimateWalkWaitMs(curX, curY, targetX, targetY, { openPlaza: true, maxMs: 7500 })
        : 2200;
    const maxWaitMs = Math.max(options?.minMaxWaitMs ?? 4000, fallbackWait + 3200);

    const checkArrival = () => {
      const pos = getLivePlayerPosRef.current?.();
      if (pos) {
        const d = Math.hypot(targetX - pos.x, targetY - pos.y);
        if (d <= arrivalRadius) {
          pendingActionTimerRef.current = null;
          void action();
          return;
        }
        if (Date.now() - walkStartedAt >= maxWaitMs) {
          pendingActionTimerRef.current = null;
          if (d <= Math.max(10, arrivalRadius + 4)) {
            void action();
          }
          return;
        }
        pendingActionTimerRef.current = window.setTimeout(checkArrival, 80);
        return;
      }
      if (Date.now() - walkStartedAt >= fallbackWait) {
        pendingActionTimerRef.current = null;
        void action();
        return;
      }
      pendingActionTimerRef.current = window.setTimeout(checkArrival, 80);
    };
    pendingActionTimerRef.current = window.setTimeout(checkArrival, 120);
  };

  useEffect(() => {
    if (!onGardenStateChange) return;
    const visualPlots = plots.map((p) => {
      if (p.status === 'growing') {
        const elapsed = GARDEN_GROW_MS - Math.max(0, p.readyAt - nowMs);
        return {
          status: 'growing' as const,
          progress: Math.max(0.05, Math.min(0.99, elapsed / GARDEN_GROW_MS)),
          cropId: p.crop?.id ?? null,
        };
      }
      return {
        status: p.status,
        progress: p.status === 'ready' ? 1 : 0,
        cropId: p.crop?.id ?? null,
      };
    });
    const pondFallbackX = Math.min(92, ((pondMetrics.cx + pondMetrics.rx * 0.92 + 12) / stageSize.w) * 100);
    const pondFallbackY = Math.min(88, (pondMetrics.cy / stageSize.h) * 100 + 4);
    const activeFishers: Array<{
      id: string;
      xPct: number;
      yPct: number;
      state: 'waiting' | 'bite';
    }> = [];
    for (const p of playersInGarden) {
      const fState = p.id === currentUserId ? (fishState === 'idle' ? null : fishState) : (p.pos?.fish ?? null);
      if (fState === 'waiting' || fState === 'bite') {
        activeFishers.push({
          id: p.id,
          xPct: typeof p.pos?.x === 'number' ? p.pos.x : pondFallbackX,
          yPct: typeof p.pos?.y === 'number' ? p.pos.y : pondFallbackY,
          state: fState,
        });
      }
    }
    if (
      (fishState === 'waiting' || fishState === 'bite') &&
      !activeFishers.some((f) => f.id === currentUserId)
    ) {
      activeFishers.push({
        id: currentUserId,
        xPct: pondFallbackX,
        yPct: pondFallbackY,
        state: fishState,
      });
    }
    const fisherKey = activeFishers
      .map((f) => `${f.id}:${f.state}:${Math.round(f.xPct)}:${Math.round(f.yPct)}`)
      .join('|');
    const emitKey = `${fishState}#${fisherKey}#${visualPlots
      .map((vp) => `${vp.status}:${vp.cropId ?? ''}:${Math.round(vp.progress * 10)}`)
      .join(',')}`;
    if (emitKey === lastGardenEmitKeyRef.current) return;
    lastGardenEmitKeyRef.current = emitKey;
    onGardenStateChange({
      plots: visualPlots,
      fishState,
      activeFishers,
      boxCooldownPct: 0,
    });
  }, [
    plots,
    fishState,
    playersInGarden,
    currentUserId,
    pondMetrics.cx,
    pondMetrics.cy,
    pondMetrics.rx,
    stageSize.w,
    stageSize.h,
    nowMs,
    onGardenStateChange,
  ]);

  useEffect(() => {
    if (interactionLocked && fishState !== 'idle') {
      if (fishTimerRef.current) {
        window.clearTimeout(fishTimerRef.current);
        fishTimerRef.current = null;
      }
      setFishState('idle');
      onFishStateChange?.(null);
    }
  }, [interactionLocked, fishState, onFishStateChange]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(getNowRef.current());
    }, 250);
    return () => {
      window.clearInterval(id);
      if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      cancelPendingWalkAction();
    };
  }, []);

  const handlePlotClick = (idx: number) => {
    if (interactionLocked) {
      onLockedInteract?.();
      return;
    }
    if (pendingPlotIdx === idx) return;
    const plot = plots[idx];
    if (!onGardenPlotAction) return;

    if (plot.status === 'ready' && plot.crop && carriedIngredient) {
      sfx.wrong();
      showNotice(`手上已拿著「${carriedIngredient.name}」，先回廣場下鍋吧！`);
      return;
    }

    const rect = plotRects[idx];
    const targetX = rect
      ? Math.max(6, Math.min(94, ((rect.x + rect.w / 2) / stageSize.w) * 100))
      : Math.max(6, Math.min(94, (bedRect.cx / stageSize.w) * 100 + (idx % 2 === 0 ? -8 : 8)));
    const targetY = rect
      ? Math.max(24, Math.min(90, ((rect.y + rect.h) / stageSize.h) * 100 + 4))
      : Math.max(24, Math.min(90, (bedRect.cy / stageSize.h) * 100 + (idx < 2 ? -6 : 6)));

    const walkHint =
      plot.status === 'empty'
        ? '🚶 走去菜圃播種...'
        : plot.status === 'growing'
          ? '🚶 走去菜圃澆水...'
          : '🚶 走去菜圃採收...';

    const executePlotAction = async () => {
      if (plot.status === 'empty') {
        const curBuff = nyBuff && nyBuff.until > getNowRef.current() ? nyBuff : null;
        const nextCrop = pickIngredientBySource(
          'garden',
          curBuff?.kind ?? null,
          collectedDreamIdsRef.current
        );
        setPendingPlotIdx(idx);
        try {
          const res = await onGardenPlotAction(idx, 'plant', {
            cropId: nextCrop.id,
            growMs: GARDEN_GROW_MS,
          });
          if (!res.ok) {
            sfx.wrong();
            showNotice('這塊地剛剛已經有人先種囉！');
            return;
          }
          sfx.click();
          showNotice('🌱 已播種！成熟後採收才會揭曉是什麼食材喔～');
        } finally {
          setPendingPlotIdx(null);
        }
        return;
      }

      if (plot.status === 'growing') {
        setPendingPlotIdx(idx);
        try {
          const res = await onGardenPlotAction(idx, 'water', {
            waterBoostMs: GARDEN_WATER_BOOST_MS,
          });
          if (!res.ok) return;
          sfx.click();
          const nextReadyAt = res.plot?.readyAt ?? plot.readyAt;
          const remain = Math.max(1, Math.ceil((nextReadyAt - getNowRef.current()) / 1000));
          showNotice(`💧 澆水啦！再 ${remain} 秒就可以採收～`);
        } finally {
          setPendingPlotIdx(null);
        }
        return;
      }

      if (plot.status === 'ready') {
        if (carriedIngredient) {
          sfx.wrong();
          showNotice(`手上已拿著「${carriedIngredient.name}」，先回廣場下鍋吧！`);
          return;
        }
        setPendingPlotIdx(idx);
        try {
          const res = await onGardenPlotAction(idx, 'harvest');
          if (!res.ok) {
            sfx.wrong();
            showNotice(
              res.reason === 'already_harvested'
                ? '😢 晚了一步，被別人先採走了！'
                : '作物還不能採收喔！'
            );
            return;
          }
          // Roll crop at harvest time using the harvester's current buff/debuff
          const curBuff = nyBuff && nyBuff.until > getNowRef.current() ? nyBuff : null;
          const wonCrop = pickIngredientBySource(
            'garden',
            curBuff?.kind ?? null,
            collectedDreamIdsRef.current
          );
          sfx.powerup();
          onAcquireIngredient(wonCrop, { x: targetX, y: targetY });
          onGardenPlotAnim?.(idx, 'harvest', wonCrop.id);
          showNotice(
            wonCrop.id === 'taro'
              ? '火鍋會加芋頭嗎'
              : `採收了 ${wonCrop.emoji} ${wonCrop.name}！快回廣場下鍋吧`
          );
        } finally {
          setPendingPlotIdx(null);
        }
      }
    };

    runAfterWalk(targetX, targetY, executePlotAction, walkHint);
  };

  const pondCenterXPct = (pondMetrics.cx / stageSize.w) * 100;
  const pondCenterYPct = (pondMetrics.cy / stageSize.h) * 100;
  const pondStandXPct = Math.min(92, ((pondMetrics.cx + pondMetrics.rx * 0.92 + 12) / stageSize.w) * 100);
  const pondStandYPct = Math.min(88, pondCenterYPct + 4);
  const trashCenterXPct = (trashPos.cx / stageSize.w) * 100;
  const trashCenterYPct = (trashPos.cy / stageSize.h) * 100;

  const handleFishClick = () => {
    if (interactionLocked) {
      onLockedInteract?.();
      return;
    }
    if (fishState === 'idle') {
      if (carriedIngredient) {
        sfx.wrong();
        showNotice(`手上已拿著「${carriedIngredient.name}」，先回廣場下鍋吧！`);
        return;
      }
      runAfterWalk(
        pondStandXPct,
        pondStandYPct,
        () => {
          sfx.click();
          onGardenBurst?.(pondCenterXPct, pondCenterYPct, 'fish');
          setFishState('waiting');
          onFishStateChange?.('waiting', { x: pondStandXPct, y: pondStandYPct });
          showNotice('🎣 拋竿中... 看到驚嘆號就點一下收竿！');
          const delay = 1400 + Math.random() * 1400;
          fishTimerRef.current = window.setTimeout(() => {
            setFishState('bite');
            onFishStateChange?.('bite', { x: pondStandXPct, y: pondStandYPct });
            sfx.ready();
          }, delay);
        },
        '🚶 走去魚池釣魚...'
      );
      return;
    }
    cancelPendingWalkAction();
    if (fishState === 'waiting') {
      if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
      setFishState('idle');
      onFishStateChange?.(null, { x: pondStandXPct, y: pondStandYPct });
      showNotice('再等一下魚才上鉤喔～');
      return;
    }
    if (fishState === 'bite') {
      const curBuff = nyBuff && nyBuff.until > getNowRef.current() ? nyBuff : null;
      if (curBuff?.kind === 'bad') {
        setFishState('idle');
        onFishStateChange?.(null, { x: pondStandXPct, y: pondStandYPct });
        sfx.wrong();
        onGardenBurst?.(pondCenterXPct, pondCenterYPct, 'fish');
        showNotice('💀 小凶水逆中！釣竿晃了半天什麼都沒釣到…');
        return;
      }
      const catchItem = pickIngredientBySource(
        'fish',
        curBuff?.kind ?? null,
        collectedDreamIdsRef.current
      );
      setFishState('idle');
      onFishStateChange?.(null, { x: pondStandXPct, y: pondStandYPct });
      sfx.powerup();
      onGardenBurst?.(pondCenterXPct, pondCenterYPct, 'fish');
      onAcquireIngredient(catchItem, { x: pondStandXPct, y: pondStandYPct });
      showNotice(`🎣 釣到了 ${catchItem.emoji} ${catchItem.name}！快回廣場下鍋吧`);
    }
  };

  const handleTrashClick = () => {
    if (interactionLocked) {
      onLockedInteract?.();
      return;
    }
    if (!carriedIngredient) {
      sfx.click();
      showNotice('🗑️ 垃圾桶：手上拿著不要的食材時點我就能丟棄喔！');
      return;
    }
    const trashX = Math.max(6, Math.min(94, trashCenterXPct - (trashPos.isCompact ? 9 : 4.5)));
    const trashY = Math.max(24, Math.min(90, trashCenterYPct + 4));
    const discarded = carriedIngredient;
    runAfterWalk(
      trashX,
      trashY,
      () => {
        sfx.click();
        onGardenBurst?.(trashCenterXPct, trashCenterYPct, 'box');
        onDiscardIngredient?.({ x: trashX, y: trashY });
        showNotice(`🗑️ 已丟棄 ${discarded.emoji} ${discarded.name}`);
      },
      '🚶 走去垃圾桶丟棄食材...'
    );
  };

  const activeBuff = nyBuff && nyBuff.until > nowMs ? nyBuff : null;
  void activeBuff;

  return (
    <div
      ref={overlayRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: 25 }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-[20%] flex justify-center px-3">
        <AnimatePresence mode="wait">
          {notice && (
            <motion.span
              key={notice}
              initial={{ opacity: 0, y: -6, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.94 }}
              className="rounded-full border border-amber-300/70 bg-stone-950/85 px-3.5 py-1 text-[11px] font-black text-amber-200 shadow-lg backdrop-blur-xs"
            >
              {notice}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* 1. Fish Pond Hitbox (pixel-aligned to drawGarden.ts getGardenPondMetrics) */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          handleFishClick();
        }}
        style={{
          left: `${pondMetrics.cx}px`,
          top: `${pondMetrics.cy}px`,
          width: `${pondMetrics.rx * 2 + (pondMetrics.isCompact ? 12 : 18)}px`,
          height: `${pondMetrics.ry * 2 + (pondMetrics.isCompact ? 10 : 14)}px`,
        }}
        className={`pointer-events-auto group absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-end rounded-[50%] pb-1 transition-shadow ${
          fishState === 'bite' ? 'ring-2 ring-amber-300/80' : 'hover:ring-2 hover:ring-sky-200/50'
        }`}
        title="點擊後院魚池釣魚"
      >
        {fishState === 'bite' && (
          <motion.span
            initial={{ scale: 0.5, y: 6 }}
            animate={{ scale: [1, 1.18, 1], y: [0, -6, 0] }}
            transition={{ repeat: Infinity, duration: 0.45 }}
            className="mb-auto mt-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-stone-950 shadow-lg sm:mt-3 sm:px-2.5 sm:text-[11px]"
          >
            ❗️ 快收竿！
          </motion.span>
        )}
        <span className="rounded-full bg-stone-950/65 px-2 py-0.5 text-[9.5px] font-black text-sky-100 shadow-xs backdrop-blur-[2px] transition group-hover:bg-stone-950/85 sm:px-2.5 sm:text-[10px]">
          {fishState === 'bite'
            ? '點擊拉起！'
            : fishState === 'waiting'
              ? '等魚上鉤...'
              : '🎣 魚池・釣魚'}
        </span>
      </button>

      {/* 2. 6 Shared Garden Plot Hitboxes */}
      {plotRects.map((rect, idx) => {
        const plot = plots[idx];
        const remain = Math.max(1, Math.ceil((plot.readyAt - nowMs) / 1000));
        return (
          <button
            key={idx}
            type="button"
            disabled={pendingPlotIdx === idx}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              void handlePlotClick(idx);
            }}
            style={{
              left: `${rect.x}px`,
              top: `${rect.y}px`,
              width: `${rect.w}px`,
              height: `${rect.h}px`,
            }}
            className={`pointer-events-auto group absolute flex cursor-pointer items-end justify-center rounded-[7px] pb-0.5 transition-shadow disabled:cursor-wait ${
              plot.status === 'ready'
                ? 'hover:ring-2 hover:ring-amber-300/80'
                : plot.status === 'growing'
                  ? 'hover:ring-2 hover:ring-sky-300/80'
                  : 'hover:ring-2 hover:ring-emerald-200/60'
            }`}
            title={
              plot.status === 'ready'
                ? '搶先採收神秘作物'
                : plot.status === 'growing'
                  ? `點擊澆水加速（剩 ${remain} 秒）`
                  : '點擊播種'
            }
          >
            <span
              className={`rounded-full px-1.5 py-[1px] text-[8.5px] font-black leading-tight shadow-xs backdrop-blur-[2px] sm:text-[9.5px] ${
                plot.status === 'ready'
                  ? 'bg-amber-400/95 text-stone-950'
                  : plot.status === 'growing'
                    ? 'bg-stone-950/65 text-sky-100'
                    : 'bg-stone-950/45 text-amber-100/90 opacity-85 group-hover:opacity-100'
              }`}
            >
              {plot.status === 'ready'
                ? '❓ 採收'
                : plot.status === 'growing'
                  ? `💧 ${remain}s`
                  : '播種'}
            </span>
          </button>
        );
      })}
      <span
        style={{
          left: `${bedRect.cx}px`,
          top: `${Math.max(4, bedRect.y - (bedRect.isCompact ? 22 : 30))}px`,
        }}
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-stone-950/70 px-2.5 py-0.5 text-[9.5px] font-black text-amber-200 shadow-xs backdrop-blur-[2px] sm:text-[10px]"
      >
        🌱 跨年共用菜圃（採收揭曉）
      </span>

      {/* 3. Garden Trash Can Hitbox (stationary, covers full lid-to-base art & stops pointerdown) */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          handleTrashClick();
        }}
        style={{
          left: `${trashPos.cx}px`,
          top: `${trashPos.cy - (trashPos.isCompact ? 2 : 3)}px`,
        }}
        className={`pointer-events-auto group absolute h-16 w-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-2xl transition-shadow sm:h-[70px] sm:w-[62px] ${
          carriedIngredient
            ? 'hover:ring-2 hover:ring-rose-300/80'
            : 'hover:ring-2 hover:ring-stone-300/50'
        }`}
        aria-label={
          carriedIngredient
            ? `丟棄「${carriedIngredient.name}」`
            : '垃圾桶'
        }
        title={
          carriedIngredient
            ? `丟棄「${carriedIngredient.name}」`
            : '垃圾桶：手上拿著不要的食材時點我丟棄'
        }
      />
      <span
        style={{
          left: `${trashPos.cx}px`,
          top: `${trashPos.cy + (trashPos.isCompact ? 27 : 31)}px`,
        }}
        className={`pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-black shadow-xs backdrop-blur-[2px] sm:px-2 sm:text-[10px] ${
          carriedIngredient
            ? 'bg-rose-600/90 text-white'
            : 'bg-stone-950/65 text-stone-200'
        }`}
      >
        {carriedIngredient ? '🗑️ 丟棄' : '🗑️ 垃圾桶'}
      </span>

      {/* 4. Interactive Campfire Hitbox (walk to circle spot & dance!) */}
      {(() => {
        const firePos = getGardenCampfirePos(stageSize.w, stageSize.h);
        const fireCenterXPct = (firePos.cx / stageSize.w) * 100;
        const fireCenterYPct = (firePos.cy / stageSize.h) * 100;
        const handleCampfireClick = () => {
          if (interactionLocked) {
            onLockedInteract?.();
            return;
          }
          // Pick a cozy ring spot around the campfire so multiple players form a circle without stepping in flames
          let hash = 0;
          for (let i = 0; i < currentUserId.length; i++) {
            hash = (hash * 31 + currentUserId.charCodeAt(i)) | 0;
          }
          const ang =
            ((Math.abs(hash) % 8) / 8) * Math.PI * 2 +
            (Math.random() - 0.5) * 0.45;
          const rxPct = firePos.isCompact ? 15 : 10.5;
          const ryPct = firePos.isCompact ? 9 : 8;
          const danceX = Math.max(8, Math.min(92, fireCenterXPct + Math.cos(ang) * rxPct));
          const danceY = Math.max(25, Math.min(82, fireCenterYPct + Math.sin(ang) * ryPct));
          runAfterWalk(
            danceX,
            danceY,
            () => {
              sfx.click();
              onCampfireDance?.({ x: danceX, y: danceY });
              showNotice('💃 在營火旁開心跳舞中！點其他地方即可停止');
            },
            '🚶 走去營火旁準備跳舞...',
            { arrivalRadius: 8.5, minMaxWaitMs: 6500 }
          );
        };
        return (
          <>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleCampfireClick();
              }}
              style={{
                left: `${firePos.cx}px`,
                top: `${firePos.cy - (firePos.isCompact ? 2 : 4)}px`,
              }}
              className="pointer-events-auto absolute h-14 w-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full transition-shadow hover:ring-2 hover:ring-amber-300/75 sm:h-16 sm:w-24"
              aria-label="點擊營火在旁邊跳舞"
              title="點擊營火在旁邊跳舞"
            />
            <span
              style={{
                left: `${firePos.cx}px`,
                top: `${firePos.cy + (firePos.isCompact ? 22 : 28)}px`,
              }}
              className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-stone-950/65 px-2 py-0.5 text-[9px] font-black text-amber-200 shadow-xs backdrop-blur-[2px] sm:text-[10px]"
            >
              🔥 營火・跳舞
            </span>
          </>
        );
      })()}

    </div>
  );
};
