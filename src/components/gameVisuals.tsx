import React from 'react';
import { Flame, Music, Palette, Swords, Zap } from 'lucide-react';
import type { GameModuleMeta } from '../platform/types';

export interface GameVisualMeta {
  gradient: string;
  tagline: string;
  playerRangeLabel: string;
  renderIcon: () => React.ReactNode;
}

export function getGameVisual(game: GameModuleMeta): GameVisualMeta {
  switch (game.id) {
    case 'quick-quiz':
      return {
        gradient: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400',
        tagline: '越快答對分越高',
        playerRangeLabel: '1–30 人',
        renderIcon: () => (
          <Zap
            className="h-6 w-6 fill-amber-200 text-amber-100 drop-shadow-xs"
            strokeWidth={2.2}
          />
        ),
      };
    case 'music-quiz':
      return {
        gradient: 'bg-gradient-to-br from-violet-600 via-purple-500 to-fuchsia-500',
        tagline: '聽片段搶猜歌名',
        playerRangeLabel: '1–30 人',
        renderIcon: () => (
          <Music className="h-6 w-6 text-white drop-shadow-xs" strokeWidth={2.4} />
        ),
      };
    case 'time-bomb':
      return {
        gradient: 'bg-gradient-to-br from-emerald-700 via-teal-600 to-amber-500',
        tagline: '隱藏陣營・剪線推理',
        playerRangeLabel: '4–8 人',
        renderIcon: () => (
          <Flame
            className="h-6 w-6 text-amber-200 drop-shadow-xs"
            strokeWidth={2.3}
          />
        ),
      };
    case 'night-of-the-ninja':
      return {
        gradient: 'bg-gradient-to-br from-indigo-900 via-slate-800 to-amber-500',
        tagline: '輪抽暗殺・隱藏流派',
        playerRangeLabel: '4–11 人',
        renderIcon: () => (
          <Swords
            className="h-6 w-6 text-amber-200 drop-shadow-xs"
            strokeWidth={2.3}
          />
        ),
      };
    case 'draw-and-guess':
      return {
        gradient: 'bg-gradient-to-br from-sky-500 via-cyan-500 to-emerald-500',
        tagline: '你畫我猜・7 組題庫',
        playerRangeLabel: '2–30 人',
        renderIcon: () => (
          <Palette className="h-6 w-6 text-white drop-shadow-xs" strokeWidth={2.3} />
        ),
      };
    default:
      return {
        gradient: `bg-gradient-to-br ${game.accent}`,
        tagline: game.subtitle,
        playerRangeLabel: `${game.minPlayers}–${game.maxPlayers} 人`,
        renderIcon: () => <span className="text-2xl leading-none">{game.icon}</span>,
      };
  }
}
