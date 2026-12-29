import type { WerewolfRoleId, WerewolfTeam } from './types';

export interface WerewolfRoleMeta {
  id: WerewolfRoleId;
  name: string;
  emoji: string;
  team: WerewolfTeam;
  teamLabel: string;
  /** Wake-up priority order (lower runs first; null = does not wake up) */
  nightOrder: number | null;
  actionType:
    | 'none'
    | 'wolf'
    | 'minion'
    | 'mason'
    | 'seer'
    | 'robber'
    | 'troublemaker'
    | 'drunk'
    | 'insomniac';
  shortDesc: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export const WEREWOLF_ROLES: Record<WerewolfRoleId, WerewolfRoleMeta> = {
  werewolf: {
    id: 'werewolf',
    name: '狼人',
    emoji: '🐺',
    team: 'werewolf',
    teamLabel: '狼人陣營',
    nightOrder: 1,
    actionType: 'wolf',
    shortDesc: '夜晚確認狼隊友；若是場上唯一狼人，可偷看 1 張中央底牌。',
    accentBg: 'bg-rose-950/80',
    accentText: 'text-rose-200',
    accentBorder: 'border-rose-500/60',
  },
  minion: {
    id: 'minion',
    name: '爪牙',
    emoji: '😈',
    team: 'werewolf',
    teamLabel: '狼人陣營',
    nightOrder: 2,
    actionType: 'minion',
    shortDesc: '知道狼人是誰，但狼人不知道你。只要狼人沒被處決就算你贏（就算你死了）。',
    accentBg: 'bg-purple-950/80',
    accentText: 'text-purple-200',
    accentBorder: 'border-purple-500/60',
  },
  mason: {
    id: 'mason',
    name: '守衛',
    emoji: '🛡️',
    team: 'village',
    teamLabel: '村民陣營',
    nightOrder: 3,
    actionType: 'mason',
    shortDesc: '夜晚與另一位守衛互相確認身分（若只有你醒來，代表另一張在中央）。',
    accentBg: 'bg-sky-950/80',
    accentText: 'text-sky-200',
    accentBorder: 'border-sky-500/60',
  },
  seer: {
    id: 'seer',
    name: '預言家',
    emoji: '🔮',
    team: 'village',
    teamLabel: '村民陣營',
    nightOrder: 4,
    actionType: 'seer',
    shortDesc: '夜晚可選擇查看「1 位其他玩家的牌」或「2 張中央底牌」。',
    accentBg: 'bg-indigo-950/80',
    accentText: 'text-indigo-200',
    accentBorder: 'border-indigo-400/60',
  },
  robber: {
    id: 'robber',
    name: '強盜',
    emoji: '🦝',
    team: 'village',
    teamLabel: '村民陣營',
    nightOrder: 5,
    actionType: 'robber',
    shortDesc: '夜晚可與 1 位其他玩家交換身分牌，並查看自己獲得的新身分。',
    accentBg: 'bg-amber-950/80',
    accentText: 'text-amber-200',
    accentBorder: 'border-amber-400/60',
  },
  troublemaker: {
    id: 'troublemaker',
    name: '搗蛋鬼',
    emoji: '🃏',
    team: 'village',
    teamLabel: '村民陣營',
    nightOrder: 6,
    actionType: 'troublemaker',
    shortDesc: '夜晚偷偷交換「另外 2 位玩家」的身分牌（不能看內容）。',
    accentBg: 'bg-fuchsia-950/80',
    accentText: 'text-fuchsia-200',
    accentBorder: 'border-fuchsia-400/60',
  },
  drunk: {
    id: 'drunk',
    name: '酒鬼',
    emoji: '🍺',
    team: 'village',
    teamLabel: '村民陣營',
    nightOrder: 7,
    actionType: 'drunk',
    shortDesc: '夜晚盲換自己與 1 張中央底牌（不能偷看新身分）。',
    accentBg: 'bg-orange-950/80',
    accentText: 'text-orange-200',
    accentBorder: 'border-orange-400/60',
  },
  insomniac: {
    id: 'insomniac',
    name: '失眠者',
    emoji: '🦉',
    team: 'village',
    teamLabel: '村民陣營',
    nightOrder: 8,
    actionType: 'insomniac',
    shortDesc: '天亮前醒來，查看自己被換牌後的「最終身分」。',
    accentBg: 'bg-teal-950/80',
    accentText: 'text-teal-200',
    accentBorder: 'border-teal-400/60',
  },
  hunter: {
    id: 'hunter',
    name: '獵人',
    emoji: '🏹',
    team: 'village',
    teamLabel: '村民陣營',
    nightOrder: null,
    actionType: 'none',
    shortDesc: '夜晚無行動。若你在投票中被處決，你投票指認的玩家也會一起出局！',
    accentBg: 'bg-emerald-950/80',
    accentText: 'text-emerald-200',
    accentBorder: 'border-emerald-400/60',
  },
  tanner: {
    id: 'tanner',
    name: '皮匠',
    emoji: '💀',
    team: 'tanner',
    teamLabel: '皮匠陣營',
    nightOrder: null,
    actionType: 'none',
    shortDesc: '你只想尋死！唯有你在投票中被處決時，你才會單獨獲勝。',
    accentBg: 'bg-stone-800/90',
    accentText: 'text-yellow-200',
    accentBorder: 'border-yellow-500/60',
  },
  villager: {
    id: 'villager',
    name: '村民',
    emoji: '🧑',
    team: 'village',
    teamLabel: '村民陣營',
    nightOrder: null,
    actionType: 'none',
    shortDesc: '沒有特殊夜晚能力，靠白天對話與推理找出潛伏的狼人！',
    accentBg: 'bg-slate-800/90',
    accentText: 'text-slate-200',
    accentBorder: 'border-slate-500/60',
  },
};

export const WEREWOLF_PRESET_LABELS: Record<
  'standard' | 'chaos' | 'tanner',
  { label: string; desc: string }
> = {
  standard: {
    label: '經典平衡',
    desc: '雙狼、預言家、強盜、搗蛋鬼、失眠者與村民，最適合新手與聚會。',
  },
  chaos: {
    label: '混亂換牌',
    desc: '加入酒鬼、爪牙、搗蛋鬼、強盜與守衛，全場身分大洗牌超爆笑！',
  },
  tanner: {
    label: '皮匠亂鬥',
    desc: '加入只想被處決的「皮匠」與「獵人」，真假狼人更難分辨！',
  },
};

/**
 * Builds a balanced deck of exactly (playerCount + 3) cards for 3..10 players.
 */
export function buildWerewolfDeck(
  playerCount: number,
  presetId: 'standard' | 'chaos' | 'tanner'
): WerewolfRoleId[] {
  const target = Math.max(6, Math.min(13, playerCount + 3)); // 3..10 players -> 6..13 cards
  let pool: WerewolfRoleId[];

  if (presetId === 'chaos') {
    pool = [
      'werewolf',
      'werewolf',
      'seer',
      'robber',
      'troublemaker',
      'drunk',
      'insomniac',
      'minion',
      'mason',
      'mason',
      'hunter',
      'villager',
      'villager',
    ];
  } else if (presetId === 'tanner') {
    pool = [
      'werewolf',
      'werewolf',
      'seer',
      'robber',
      'troublemaker',
      'tanner',
      'hunter',
      'insomniac',
      'minion',
      'drunk',
      'villager',
      'villager',
      'villager',
    ];
  } else {
    pool = [
      'werewolf',
      'werewolf',
      'seer',
      'robber',
      'troublemaker',
      'insomniac',
      'villager',
      'drunk',
      'minion',
      'hunter',
      'mason',
      'mason',
      'villager',
    ];
  }

  return pool.slice(0, target);
}

export const WEREWOLF_CLAIM_PRESETS: string[] = [
  '我認預言家🔮',
  '我認強盜🦝',
  '我認搗蛋鬼🃏',
  '我認失眠者🦉',
  '我認村民🧑',
  '我被換牌了！',
  '別投我，投狼人',
];
