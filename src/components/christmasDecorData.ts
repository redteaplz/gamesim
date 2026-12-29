import type { GiftEffect } from '../platform/types';

export const GIFT_UNWRAP_MS = 950;
export const GIFT_EFFECT_MS = 5000;

export interface GiftOutcomeDef {
  id: GiftEffect;
  name: string;
  weight: number;
  emote: string;
  bubbleHint: string;
  badgeClass: string;
}

export const CHRISTMAS_GIFTS: GiftOutcomeDef[] = [
  {
    id: 'gift_snow',
    name: '冰晶雪球',
    weight: 0.3,
    emote: '🎁 拆到冰晶雪球！❄️',
    bubbleHint: '周身環繞冰藍雪花與微光，持續 5 秒',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  {
    id: 'gift_candy',
    name: '拐杖糖能量',
    weight: 0.3,
    emote: '🎁 拆到拐杖糖！嗨起來🍬',
    bubbleHint: '糖果能量爆發、開心彈跳熱舞與彩紙',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  {
    id: 'gift_star',
    name: '黃金聖誕星',
    weight: 0.25,
    emote: '🎁 抽中黃金聖誕星！🌟',
    bubbleHint: '金色光環加身、漂浮發光超閃耀',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  {
    id: 'gift_coal',
    name: '神秘煤炭',
    weight: 0.15,
    emote: '🎁 竟然是...一塊煤炭！？🪨',
    bubbleHint: '可愛的烏雲冒煙驚嚇彩蛋',
    badgeClass: 'bg-stone-200 text-stone-800 border-stone-300',
  },
];

export function isGiftEffect(ef: unknown): ef is GiftEffect {
  return (
    ef === 'gift_snow' ||
    ef === 'gift_candy' ||
    ef === 'gift_star' ||
    ef === 'gift_coal'
  );
}

export function pickRandomGift(): GiftOutcomeDef {
  const roll = Math.random();
  let acc = 0;
  for (const gift of CHRISTMAS_GIFTS) {
    acc += gift.weight;
    if (roll < acc) return gift;
  }
  return CHRISTMAS_GIFTS[0];
}

export function getGiftEmote(ef: GiftEffect): string {
  return CHRISTMAS_GIFTS.find((g) => g.id === ef)?.emote || '🎁 拆到聖誕禮物！';
}
