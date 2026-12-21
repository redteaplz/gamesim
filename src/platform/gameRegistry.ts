import type { GameModuleMeta } from './types';

export const GAME_REGISTRY: GameModuleMeta[] = [
  {
    id: 'quick-quiz',
    title: '快問快答',
    subtitle: '多題庫搶答・速度計分・排名頒獎台',
    description:
      '內建常識、動漫、音樂等多分類題庫並支援自訂題目！預設 10 題、每題 30 秒，越快答對分數越高。',
    icon: '⚡',
    minPlayers: 1,
    maxPlayers: 100,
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
    maxPlayers: 16,
    durationLabel: '約 6–10 分鐘',
    status: 'available',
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
