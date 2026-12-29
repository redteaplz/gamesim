import type { GameModuleMeta } from './types';

export const GAME_REGISTRY: GameModuleMeta[] = [
  {
    id: 'quick-quiz',
    title: '快問快答',
    subtitle: '多題庫搶答・速度計分・排名頒獎台',
    description:
      '內建常識、動漫、國小、國中、高中、電玩、台劇、港劇、棒球、NBA 10 組題庫與簡單／中等／困難篩選，越快答對分數越高！',
    icon: '⚡',
    minPlayers: 1,
    maxPlayers: 30,
    durationLabel: '約 5–8 分鐘',
    status: 'available',
    accent: 'from-rose-500 to-amber-500',
  },
  {
    id: 'music-quiz',
    title: '猜歌大賽',
    subtitle: 'Gartic 打字搶答・30 秒試聽・線上搜歌',
    description:
      '播放 30 秒高音質試聽片段，即時打字猜歌名搶分！支援漸進提示、預設歌單與線上自由搜歌。',
    icon: '🎵',
    minPlayers: 1,
    maxPlayers: 30,
    durationLabel: '約 6–10 分鐘',
    status: 'available',
    accent: 'from-violet-500 to-fuchsia-500',
  },
  {
    id: 'time-bomb',
    title: '拆彈危機',
    subtitle: '隱藏陣營・剪線推理・驚爆倫敦風',
    description:
      '拆彈小組 vs 爆破客！每人每輪面朝下發放引線牌（5→4→3→2 張），靠報牌與吹牛互相試探，輪流剪斷對手的線——集齊解除線獲勝，剪中炸彈即爆！（BETA）',
    icon: '🧨',
    minPlayers: 4,
    maxPlayers: 8,
    durationLabel: '約 5–10 分鐘',
    status: 'available',
    beta: true,
    accent: 'from-emerald-700 to-amber-500',
  },
  {
    id: 'night-of-the-ninja',
    title: '忍者之夜',
    subtitle: '輪抽暗殺・隱藏流派・騙徒奇招',
    description:
      '蓮花派 vs 仙鶴派（奇數加入浪人）！完整 33 張忍者牌，輪抽選牌後依順位結算，存活階級最高流派贏得榮譽標記，先得 10 分奪冠！（BETA）',
    icon: '🥷',
    minPlayers: 4,
    maxPlayers: 11,
    durationLabel: '約 10–20 分鐘',
    status: 'available',
    beta: true,
    accent: 'from-indigo-800 to-amber-500',
  },
  {
    id: 'draw-and-guess',
    title: '你畫我猜',
    subtitle: 'Gartic 畫板搶答・7 組預設題庫・漸進提示',
    description:
      '輪流擔任畫家從 3 題中挑選 1 題即時作畫，支援畫筆、橡皮擦、油漆桶與復原！其他人打字搶答，越早猜中分數越高。',
    icon: '🎨',
    minPlayers: 2,
    maxPlayers: 30,
    durationLabel: '約 6–12 分鐘',
    status: 'available',
    accent: 'from-sky-500 to-emerald-500',
  },
  {
    id: 'one-night-werewolf',
    title: '一夜終極狼人',
    subtitle: '單夜換牌・嘴砲推理・同時投票',
    description:
      '只有一個夜晚！預言家、強盜、搗蛋鬼、酒鬼、失眠者與狼人交鋒，身分牌可能已被偷偷調換，天亮討論後一票定勝負！（BETA）',
    icon: '🐺',
    minPlayers: 3,
    maxPlayers: 10,
    durationLabel: '約 5–8 分鐘',
    status: 'available',
    beta: true,
    accent: 'from-indigo-900 to-purple-700',
  },
  {
    id: 'take-five',
    title: '誰是牛頭王',
    subtitle: '同時蓋牌・逐張落牌・閃避爆列吃牛頭',
    description:
      '經典 104 張數字牌！全員同時暗出一張，依小到大逐張排進 4 列；不小心排到第 6 張或比所有列都小，就準備吃掉整列牛頭吧！（BETA）',
    icon: '🐮',
    minPlayers: 2,
    maxPlayers: 10,
    durationLabel: '約 5–10 分鐘',
    status: 'available',
    beta: true,
    accent: 'from-amber-600 to-rose-600',
  },
];

export function getGameMeta(gameId: string): GameModuleMeta {
  return GAME_REGISTRY.find((g) => g.id === gameId) || GAME_REGISTRY[0];
}
