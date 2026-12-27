import { shuffle } from '../card-core/deck';
import type {
  HouseCard,
  NinjaCardDef,
  NinjaCardInstance,
  NinjaCardType,
  NinjaPhaseKind,
  NinjaSettings,
  NinjaSpeechBubble,
} from './types';

export const NINJA_HOST_KEY = '__host__';

export const NIGHT_PHASES: Array<{
  id: NinjaPhaseKind;
  label: string;
  emoji: string;
  desc: string;
}> = [
  { id: 'spy', label: '密探', emoji: '🕵️', desc: '偷看 1 名玩家的流派牌' },
  { id: 'mystic', label: '隱士', emoji: '🔮', desc: '偷看 1 名玩家的流派與 1 張忍者牌' },
  { id: 'trickster', label: '騙徒', emoji: '🎭', desc: '各具奇招，依順位 1→6 攪局' },
  { id: 'blind_assassin', label: '盲眼刺客', emoji: '🗡️', desc: '直接指定擊殺 1 名玩家' },
  { id: 'shinobi', label: '上忍', emoji: '🥷', desc: '先看流派牌，再決定是否擊殺' },
];

export const DEFAULT_NINJA_SETTINGS: NinjaSettings = {
  targetScore: 10,
  actionTimeSec: 25,
  autoNextRound: true,
};

export function createDefaultNinjaSettings(): NinjaSettings {
  return { ...DEFAULT_NINJA_SETTINGS };
}

export const NINJA_CARD_DEFS: Record<NinjaCardType, NinjaCardDef> = {
  spy: {
    type: 'spy',
    name: '密探',
    shortDesc: '查看 1 名玩家的流派牌。',
    timing: 'spy',
    priority: 0,
    emoji: '🕵️',
    accent: 'from-sky-600 to-cyan-700',
  },
  mystic: {
    type: 'mystic',
    name: '隱士',
    shortDesc: '查看 1 名玩家的流派牌與隨機 1 張忍者牌。',
    timing: 'mystic',
    priority: 0,
    emoji: '🔮',
    accent: 'from-violet-600 to-indigo-700',
  },
  shapeshifter: {
    type: 'shapeshifter',
    name: '易容者',
    shortDesc: '偷看 2 名玩家的流派牌，可秘密對調！',
    timing: 'trickster',
    priority: 1,
    emoji: '🎭',
    accent: 'from-amber-500 to-orange-600',
  },
  gravedigger: {
    type: 'gravedigger',
    name: '盜墓者',
    shortDesc: '查看 2 張棄牌堆忍者牌，選 1 張收入手牌。',
    timing: 'trickster',
    priority: 2,
    emoji: '⚰️',
    accent: 'from-stone-600 to-amber-800',
  },
  troublemaker: {
    type: 'troublemaker',
    name: '攪局者',
    shortDesc: '偷看 1 名玩家的流派牌，可強制翻開公開！',
    timing: 'trickster',
    priority: 3,
    emoji: '📢',
    accent: 'from-pink-600 to-rose-600',
  },
  spirit_merchant: {
    type: 'spirit_merchant',
    name: '靈魂商人',
    shortDesc: '偷看 1 名玩家流派與 1 枚榮譽標記，可與他交換。',
    timing: 'trickster',
    priority: 4,
    emoji: '🏮',
    accent: 'from-teal-600 to-emerald-700',
  },
  thief: {
    type: 'thief',
    name: '竊賊',
    shortDesc: '公開自己的流派，偷走分數更高者 1 枚標記！',
    timing: 'trickster',
    priority: 5,
    emoji: '🦝',
    accent: 'from-orange-600 to-red-700',
  },
  judge: {
    type: 'judge',
    name: '審判者',
    shortDesc: '公開自己的流派，直接指定擊殺 1 名玩家！',
    timing: 'trickster',
    priority: 6,
    emoji: '⚖️',
    accent: 'from-red-700 to-rose-900',
  },
  blind_assassin: {
    type: 'blind_assassin',
    name: '盲眼刺客',
    shortDesc: '不看身分，直接擊殺 1 名玩家。',
    timing: 'blind_assassin',
    priority: 0,
    emoji: '🗡️',
    accent: 'from-rose-600 to-red-800',
  },
  shinobi: {
    type: 'shinobi',
    name: '上忍',
    shortDesc: '偷看 1 名玩家流派後，再決定是否擊殺！',
    timing: 'shinobi',
    priority: 0,
    emoji: '🥷',
    accent: 'from-slate-700 to-indigo-950',
  },
  mirror_monk: {
    type: 'mirror_monk',
    name: '還施僧',
    shortDesc: '【反制】被擊殺時可反彈殺死攻擊者！',
    timing: 'react',
    priority: 0,
    emoji: '🪞',
    accent: 'from-cyan-500 to-sky-700',
  },
  martyr: {
    type: 'martyr',
    name: '殉道者',
    shortDesc: '【反制】被擊殺時可額外抽 1 枚榮譽標記！',
    timing: 'react',
    priority: 0,
    emoji: '🕯️',
    accent: 'from-amber-400 to-yellow-600',
  },
  mastermind: {
    type: 'mastermind',
    name: '首腦',
    shortDesc: '【揭示】若本輪存活，所屬流派直接獲勝！',
    timing: 'reveal',
    priority: 0,
    emoji: '👑',
    accent: 'from-yellow-500 to-amber-700',
  },
};

/** Builds the exact authentic 33-card Ninja deck */
export function buildNinjaDeck(): NinjaCardInstance[] {
  const deck: NinjaCardInstance[] = [];
  const pushSix = (type: NinjaCardType, timing: NinjaCardInstance['timing']) => {
    for (let p = 1; p <= 6; p++) {
      deck.push({ id: `${type}_${p}`, type, priority: p, timing });
    }
  };
  pushSix('spy', 'spy');
  pushSix('mystic', 'mystic');
  pushSix('blind_assassin', 'blind_assassin');
  pushSix('shinobi', 'shinobi');

  const tricksters: NinjaCardType[] = [
    'shapeshifter',
    'gravedigger',
    'troublemaker',
    'spirit_merchant',
    'thief',
    'judge',
  ];
  tricksters.forEach((type, idx) => {
    deck.push({ id: `${type}_${idx + 1}`, type, priority: idx + 1, timing: 'trickster' });
  });

  deck.push({ id: 'mirror_monk_0', type: 'mirror_monk', priority: 0, timing: 'react' });
  deck.push({ id: 'martyr_0', type: 'martyr', priority: 0, timing: 'react' });
  deck.push({ id: 'mastermind_0', type: 'mastermind', priority: 0, timing: 'reveal' });

  return shuffle(deck);
}

/** Builds balanced House cards for N players (odd counts include Ronin) */
export function buildHouseDeck(playerCount: number): HouseCard[] {
  const n = Math.max(3, Math.min(11, playerCount));
  const pairs = Math.floor(n / 2);
  const cards: HouseCard[] = [];
  for (let r = 1; r <= pairs; r++) {
    cards.push({
      id: `lotus_${r}`,
      house: 'lotus',
      rank: r,
      label: `蓮花 ${r}`,
    });
    cards.push({
      id: `crane_${r}`,
      house: 'crane',
      rank: r,
      label: `仙鶴 ${r}`,
    });
  }
  if (n % 2 === 1) {
    cards.push({
      id: 'ronin_x',
      house: 'ronin',
      rank: 99,
      label: '浪人 X',
    });
  }
  return shuffle(cards);
}

/** Builds the 35-token Honor bag (balanced 2 / 3 / 4 pts) */
export function buildHonorTokenBag(): number[] {
  const bag = [
    ...Array<number>(15).fill(2),
    ...Array<number>(12).fill(3),
    ...Array<number>(8).fill(4),
  ];
  return shuffle(bag);
}

export function houseLabel(house: HouseCard['house']): string {
  if (house === 'lotus') return '蓮花派';
  if (house === 'crane') return '仙鶴派';
  return '浪人';
}

export const NINJA_QUICK_CHATS: Array<{
  id: string;
  text: string;
  tone: NinjaSpeechBubble['tone'];
}> = [
  { id: 'c1', text: '我是蓮花派 🪷', tone: 'lotus' },
  { id: 'c2', text: '我是仙鶴派 🦢', tone: 'crane' },
  { id: 'c3', text: '別殺我，我是小號！', tone: 'neutral' },
  { id: 'c4', text: '我看到他是敵人！', tone: 'warn' },
  { id: 'c5', text: '他跟我同隊，別動他', tone: 'neutral' },
  { id: 'c6', text: '別亂信上面說的 😈', tone: 'warn' },
];
