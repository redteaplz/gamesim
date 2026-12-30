import type { SoupEffectId } from '../../platform/types';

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

  // Default weighted roll: 5% dream, 20% sea_bream/fresh_beef, 75% regular common (no pet food)
  const r = Math.random();
  if (r < 0.05 && uncollectedDreams.length > 0) {
    return uncollectedDreams[Math.floor(Math.random() * uncollectedDreams.length)];
  }
  if (r < 0.25) {
    const seaBream = getIngredientById('sea_bream')!;
    const freshBeef = getIngredientById('fresh_beef')!;
    return Math.random() < 0.5 ? seaBream : freshBeef;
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
      // 大凶 debuff: fishing catches nothing good (handled in handleFishClick)
      return pickFromNonDreamPool('fish');
    }
    if (buffKind === 'good') {
      // 大吉 buff fixed bands: Magikarp 28%, Lobster 22%, Pufferfish FIXED 12%, Non-dream pool 38%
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
    // 大凶 debuff fixed bands: Matsutake 35%, Mine FIXED 30%, Non-dream pool 35%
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
