import type { GameModuleMeta } from './types';

export const GAME_REGISTRY: GameModuleMeta[] = [
  {
    id: 'quick-quiz',
    title: '快問快答',
    subtitle: '多題庫搶答・速度計分・排名頒獎台',
    description:
      '內建常識、動漫、音樂、小學等多分類題庫，多主題隨機出題！預設 10 題、每題 30 秒，越快答對分數越高。',
    icon: '⚡',
    minPlayers: 1,
    maxPlayers: 16,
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
    id: 'the-ship',
    title: '幽靈郵輪',
    subtitle: '暗殺推理・扇形視野・變裝社交',
    description:
      '7 房郵輪潛行對決！依循目標卡找出獵物並避開扇形視野與監視器，透過社交辨識、自訂變裝、免費搜尋武器與管理需求賺取賞金。',
    icon: '🚢',
    minPlayers: 2,
    maxPlayers: 16,
    durationLabel: '約 5–10 分鐘',
    status: 'available',
    accent: 'from-slate-700 to-teal-600',
  },
];

export function getGameMeta(gameId: string): GameModuleMeta {
  return GAME_REGISTRY.find((g) => g.id === gameId) || GAME_REGISTRY[0];
}
