import type { GameModuleMeta } from './types';

export const GAME_REGISTRY: GameModuleMeta[] = [
  {
    id: 'quick-quiz',
    title: '婚禮快問快答',
    subtitle: '限時搶答・速度計分・頒獎台排名',
    description:
      '預設 10 題、每題 30 秒，越快答對分數越高！支援自訂題庫與 JSON 匯入，最適合婚宴與派對暖場。',
    icon: '💍',
    minPlayers: 1,
    maxPlayers: 100,
    durationLabel: '約 5–8 分鐘',
    status: 'available',
    accent: 'from-rose-500 to-amber-500',
  },
  {
    id: 'music-quiz',
    title: '猜歌大賽',
    subtitle: '聽前奏搶答・歌單自訂',
    description:
      '播放指定秒數歌曲片段，以伺服器時間戳決定搶答順序，支援多人即時比拚。',
    icon: '🎵',
    minPlayers: 2,
    maxPlayers: 30,
    durationLabel: '約 10 分鐘',
    status: 'coming_soon',
    accent: 'from-violet-500 to-fuchsia-500',
  },
  {
    id: 'undercover',
    title: '誰是臥底',
    subtitle: '桌遊模擬・即時投票',
    description:
      '自動私密派發詞彙，輪流發言描述並進行即時投票淘汰，找出隱藏在人群中的臥底。',
    icon: '🕵️',
    minPlayers: 4,
    maxPlayers: 16,
    durationLabel: '約 10–15 分鐘',
    status: 'coming_soon',
    accent: 'from-emerald-500 to-teal-500',
  },
];

export function getGameMeta(gameId: string): GameModuleMeta {
  return GAME_REGISTRY.find((g) => g.id === gameId) || GAME_REGISTRY[0];
}
