import React from 'react';
import { motion } from 'framer-motion';
import { NINJA_CARD_DEFS } from './cards';
import type { HouseCard, NinjaCardInstance } from './types';

export const HouseCardView: React.FC<{
  card: HouseCard | null;
  size?: 'sm' | 'md';
}> = ({ card, size = 'md' }) => {
  const isSm = size === 'sm';
  if (!card) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg border border-amber-300/40 bg-gradient-to-br from-slate-800 to-indigo-950 font-black text-amber-300/70 shadow-sm ${
          isSm ? 'h-9 w-7 text-[10px]' : 'h-14 w-11 text-xs'
        }`}
        title="未公開流派"
      >
        ？
      </div>
    );
  }

  const palette =
    card.house === 'lotus'
      ? 'border-teal-300 bg-gradient-to-br from-teal-600 to-cyan-800 text-teal-50'
      : card.house === 'crane'
        ? 'border-rose-300 bg-gradient-to-br from-rose-600 to-red-800 text-rose-50'
        : 'border-amber-300 bg-gradient-to-br from-amber-500 to-orange-700 text-amber-50';

  const emblem = card.house === 'lotus' ? '🪷' : card.house === 'crane' ? '🦢' : '⚔️';
  const rankText = card.house === 'ronin' ? '浪' : String(card.rank);

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg border-2 font-black shadow-md ${palette} ${
        isSm ? 'h-10 w-8 text-[9px]' : 'h-15 w-12 text-[10px]'
      }`}
      title={card.label}
    >
      <span className={isSm ? 'text-xs leading-none' : 'text-base leading-none'}>
        {emblem}
      </span>
      <span className={isSm ? 'mt-0.5 text-[9px] leading-none' : 'mt-1 text-xs leading-none'}>
        {rankText}
      </span>
    </div>
  );
};

export const NinjaCardView: React.FC<{
  card: NinjaCardInstance;
  selected?: boolean;
  interactive?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
}> = ({
  card,
  selected = false,
  interactive = false,
  disabled = false,
  compact = false,
  onClick,
}) => {
  const def = NINJA_CARD_DEFS[card.type];
  const canClick = interactive && !disabled;

  return (
    <motion.button
      type="button"
      disabled={!canClick}
      onClick={canClick ? onClick : undefined}
      whileHover={canClick ? { y: -6, scale: 1.03 } : undefined}
      whileTap={canClick ? { scale: 0.96 } : undefined}
      className={`relative flex flex-col items-start justify-between overflow-hidden rounded-2xl border-2 bg-gradient-to-br text-left text-white shadow-md transition ${
        def.accent
      } ${
        compact
          ? 'h-20 w-18 p-2'
          : 'h-32 w-26 p-2.5 sm:h-34 sm:w-28'
      } ${
        selected
          ? 'border-amber-300 ring-2 ring-amber-300/90 -translate-y-1.5 shadow-lg shadow-amber-400/25'
          : 'border-white/25'
      } ${canClick ? 'cursor-pointer' : 'cursor-default'} ${
        disabled ? 'opacity-55' : ''
      }`}
    >
      {/* Priority number badge */}
      {card.priority > 0 && (
        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/45 font-mono text-[11px] font-black text-amber-200 ring-1 ring-amber-300/50">
          {card.priority}
        </span>
      )}

      <span className={compact ? 'text-xl leading-none' : 'text-2xl leading-none'}>
        {def.emoji}
      </span>

      <div className="w-full">
        <div className={`font-black leading-tight ${compact ? 'text-[10.5px]' : 'text-xs'}`}>
          {def.name}
        </div>
        {!compact && (
          <p className="mt-1 line-clamp-3 text-[9.5px] font-semibold leading-snug text-white/88">
            {def.shortDesc}
          </p>
        )}
      </div>

      {selected && (
        <span className="absolute bottom-1 right-1.5 rounded-full bg-amber-300 px-1.5 py-0.5 text-[8.5px] font-black text-slate-950">
          已選
        </span>
      )}
    </motion.button>
  );
};
