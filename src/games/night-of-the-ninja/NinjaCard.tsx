import React from 'react';
import { motion } from 'framer-motion';
import { HelpCircle } from 'lucide-react';
import { renderHouseIcon, renderNinjaCardIcon } from '../card-core/TabletopIcons';
import { NINJA_CARD_DEFS } from './cards';
import type { HouseCard, NinjaCardInstance } from './types';

export const HouseCardView: React.FC<{
  card: HouseCard | null;
  size?: 'sm' | 'md';
  privateHint?: { house: 'lotus' | 'crane' | 'ronin'; rank?: string | null } | null;
}> = ({ card, size = 'md', privateHint }) => {
  const isSm = size === 'sm';
  if (!card) {
    if (privateHint) {
      const hintPalette =
        privateHint.house === 'lotus'
          ? 'border-teal-300/90 bg-teal-950/90 text-teal-100'
          : privateHint.house === 'crane'
            ? 'border-rose-300/90 bg-rose-950/90 text-rose-100'
            : 'border-amber-300/90 bg-amber-950/90 text-amber-100';
      return (
        <div
          className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed font-black shadow-sm ${hintPalette} ${
            isSm ? 'h-10 w-9 text-xs' : 'h-14 w-12 text-xs'
          }`}
          title="私密已知流派"
        >
          {renderHouseIcon(privateHint.house, isSm ? 'h-3.5 w-3.5' : 'h-4.5 w-4.5')}
          {privateHint.rank && (
            <span className="mt-0.5 leading-none tabular-nums">{privateHint.rank}</span>
          )}
        </div>
      );
    }
    return (
      <div
        className={`card-back-lacquer flex items-center justify-center rounded-lg border border-amber-300/45 font-black text-amber-200/80 shadow-sm ${
          isSm ? 'h-10 w-9' : 'h-14 w-12'
        }`}
        title="未公開流派"
      >
        <HelpCircle className={isSm ? 'h-4 w-4' : 'h-5 w-5'} />
      </div>
    );
  }

  const palette =
    card.house === 'lotus'
      ? 'border-amber-200/80 bg-gradient-to-br from-teal-600 to-cyan-900 text-teal-50'
      : card.house === 'crane'
        ? 'border-amber-200/80 bg-gradient-to-br from-rose-600 to-red-900 text-rose-50'
        : 'border-amber-200/90 bg-gradient-to-br from-amber-500 to-orange-800 text-amber-50';

  const rankText = card.house === 'ronin' ? '浪' : String(card.rank);

  return (
    <div
      className={`card-physical flex flex-col items-center justify-center rounded-lg border-2 font-black ${palette} ${
        isSm ? 'h-10 w-9 text-xs' : 'h-14 w-12 text-xs'
      }`}
      title={card.label}
    >
      {renderHouseIcon(card.house, isSm ? 'h-3.5 w-3.5' : 'h-4.5 w-4.5')}
      <span className="mt-0.5 leading-none tabular-nums">{rankText}</span>
    </div>
  );
};

export const NinjaCardView: React.FC<{
  card: NinjaCardInstance;
  selected?: boolean;
  interactive?: boolean;
  disabled?: boolean;
  compact?: boolean;
  fluid?: boolean;
  highlighted?: boolean;
  statusLabel?: string;
  onClick?: () => void;
}> = ({
  card,
  selected = false,
  interactive = false,
  disabled = false,
  compact = false,
  fluid = false,
  highlighted = false,
  statusLabel,
  onClick,
}) => {
  const def = NINJA_CARD_DEFS[card.type];
  const canClick = interactive && !disabled;

  return (
    <motion.button
      type="button"
      disabled={!canClick}
      onClick={canClick ? onClick : undefined}
      whileHover={canClick ? { y: -4, scale: 1.02 } : undefined}
      whileTap={canClick ? { scale: 0.96 } : undefined}
      className={`card-physical relative flex flex-col items-start justify-between overflow-hidden rounded-2xl border-2 text-left transition ${
        highlighted
          ? `foil-edge bg-gradient-to-br text-white ${def.accent}`
          : compact
            ? 'border-stone-300 bg-white text-stone-900'
            : `bg-gradient-to-br text-white ${def.accent}`
      } ${
        compact
          ? 'min-h-[78px] w-full p-2.5'
          : fluid
            ? 'min-h-[112px] w-full p-2 sm:min-h-[132px] sm:p-2.5'
            : 'min-h-[128px] w-[108px] p-2.5 sm:min-h-[138px] sm:w-[116px]'
      } ${
        selected
          ? 'border-amber-300 ring-2 ring-amber-300/90 -translate-y-1 shadow-lg shadow-amber-400/25'
          : highlighted
            ? 'border-amber-300/80'
            : compact
              ? 'border-stone-300'
              : 'border-amber-200/35'
      } ${canClick ? 'cursor-pointer' : 'cursor-default'} ${
        disabled ? 'opacity-55' : ''
      }`}
    >
      {/* Top Row: Vector Crest + Priority Number */}
      <div className="flex w-full items-center justify-between gap-1">
        <span
          className={`inline-flex items-center justify-center rounded-lg ${
            compact && !highlighted ? 'bg-stone-100 p-1 text-stone-800' : 'text-amber-100'
          }`}
        >
          {renderNinjaCardIcon(card.type, compact ? 'h-4.5 w-4.5' : 'h-5 w-5')}
        </span>
        {card.priority > 0 && (
          <span
            className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-xs font-black tabular-nums ${
              compact && !highlighted
                ? 'bg-stone-900 text-amber-200'
                : 'bg-black/45 text-amber-200 ring-1 ring-amber-300/50'
            }`}
          >
            {card.priority}
          </span>
        )}
      </div>

      <div className="mt-1.5 w-full min-w-0">
        <div
          className={`truncate font-black leading-tight ${
            compact ? 'text-[13.5px]' : 'text-[14px]'
          }`}
        >
          {def.name}
        </div>
        {statusLabel && (
          <div
            className={`mt-0.5 truncate text-xs font-bold leading-tight ${
              compact && !highlighted ? 'text-stone-500' : 'text-amber-200/90'
            }`}
          >
            {statusLabel}
          </div>
        )}
        {!compact && (
          <p className="mt-1 line-clamp-3 text-xs font-semibold leading-snug text-white/90">
            {def.shortDesc}
          </p>
        )}
      </div>

      {selected && (
        <span className="absolute bottom-1.5 right-1.5 rounded-full bg-amber-300 px-2 py-0.5 text-xs font-black leading-none text-slate-950">
          已選
        </span>
      )}
    </motion.button>
  );
};
