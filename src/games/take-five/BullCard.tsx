import React from 'react';
import { getBullheads } from './takeFiveLogic';

interface BullTierStyle {
  frame: string;
  bg: string;
  num: string;
  badge: string;
  pip: string;
  ring: string;
}

const BULL_TIER_STYLES: Record<number, BullTierStyle> = {
  1: {
    frame: 'border-sky-300',
    bg: 'bg-gradient-to-b from-sky-50 via-white to-slate-100',
    num: 'text-slate-800',
    badge: 'bg-sky-100 text-sky-800',
    pip: '#0284c7',
    ring: 'ring-sky-400',
  },
  2: {
    frame: 'border-emerald-400',
    bg: 'bg-gradient-to-b from-emerald-50 via-white to-teal-100',
    num: 'text-emerald-900',
    badge: 'bg-emerald-100 text-emerald-800',
    pip: '#059669',
    ring: 'ring-emerald-400',
  },
  3: {
    frame: 'border-amber-400',
    bg: 'bg-gradient-to-b from-amber-50 via-yellow-50 to-amber-100',
    num: 'text-amber-950',
    badge: 'bg-amber-200/90 text-amber-950',
    pip: '#d97706',
    ring: 'ring-amber-400',
  },
  5: {
    frame: 'border-rose-400',
    bg: 'bg-gradient-to-b from-orange-50 via-rose-50 to-rose-100',
    num: 'text-rose-950',
    badge: 'bg-rose-200 text-rose-950',
    pip: '#e11d48',
    ring: 'ring-rose-500',
  },
  7: {
    frame: 'border-red-600',
    bg: 'bg-gradient-to-b from-amber-200 via-red-600 to-rose-900',
    num: 'text-white drop-shadow-xs',
    badge: 'bg-amber-300 text-red-950',
    pip: '#fde047',
    ring: 'ring-amber-400',
  },
};

export const BullHeadIcon: React.FC<{ className?: string; color?: string }> = ({
  className = 'h-3 w-3',
  color = 'currentColor',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Curved horns */}
    <path
      d="M4 5.5C3.5 9 5.5 11 8 11.2M20 5.5C20.5 9 18.5 11 16 11.2"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    {/* Bull head shield */}
    <path
      d="M7.5 10.5H16.5L15.4 17.6C15.2 19 13.8 20 12 20C10.2 20 8.8 19 8.6 17.6L7.5 10.5Z"
      fill={color}
    />
    {/* Eyes & nose dots (cutout effect via low opacity white/dark) */}
    <circle cx="10.1" cy="13.5" r="0.95" fill="rgba(255,255,255,0.85)" />
    <circle cx="13.9" cy="13.5" r="0.95" fill="rgba(255,255,255,0.85)" />
    <circle cx="10.9" cy="17.2" r="0.8" fill="rgba(0,0,0,0.28)" />
    <circle cx="13.1" cy="17.2" r="0.8" fill="rgba(0,0,0,0.28)" />
  </svg>
);

export interface BullCardProps {
  card: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  highlighted?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

export const BullCard: React.FC<BullCardProps> = ({
  card,
  size = 'md',
  selected = false,
  highlighted = false,
  danger = false,
  disabled = false,
  onClick,
  className = '',
}) => {
  const bulls = getBullheads(card);
  const style = BULL_TIER_STYLES[bulls] ?? BULL_TIER_STYLES[1];
  const isSeven = bulls === 7;

  const sizeClass =
    size === 'xs'
      ? 'h-12 w-10 rounded-lg px-0.5 py-0.5 border'
      : size === 'sm'
        ? 'h-16 w-12 sm:h-[72px] sm:w-14 rounded-xl px-1 py-1 border-2'
        : size === 'lg'
          ? 'h-24 w-[70px] rounded-2xl px-1.5 py-1.5 border-2'
          : 'h-[74px] w-[54px] sm:h-[86px] sm:w-[64px] rounded-xl px-1 py-1 border-2';

  const numClass =
    size === 'xs'
      ? 'text-sm leading-none'
      : size === 'sm'
        ? 'text-lg sm:text-xl leading-none'
        : size === 'lg'
          ? 'text-2xl leading-none'
          : 'text-xl sm:text-2xl leading-none';

  const pipSize = size === 'xs' ? 'h-2.5 w-2.5' : size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3';

  const inner = (
    <>
      {/* Top corner indicator */}
      <div className="flex w-full items-center justify-between">
        <span
          className={`text-[8px] font-black leading-none ${
            isSeven ? 'text-amber-200' : 'text-stone-400'
          }`}
        >
          {card}
        </span>
        <span
          className={`inline-flex items-center gap-0.5 rounded-full px-1 py-0.5 text-[8px] font-black leading-none ${style.badge}`}
        >
          {bulls}
        </span>
      </div>

      {/* Center large number */}
      <div className={`font-black tabular-nums tracking-tight ${numClass} ${style.num}`}>
        {card}
      </div>

      {/* Bottom bullhead pips */}
      <div className="flex max-w-full flex-wrap items-center justify-center gap-0.5">
        {bulls <= 3 ? (
          Array.from({ length: bulls }).map((_, idx) => (
            <BullHeadIcon key={idx} className={pipSize} color={style.pip} />
          ))
        ) : (
          <div className="inline-flex items-center gap-0.5">
            <BullHeadIcon className={pipSize} color={style.pip} />
            <span
              className={`text-[9px] font-black leading-none ${
                isSeven ? 'text-amber-200' : 'text-rose-700'
              }`}
            >
              ×{bulls}
            </span>
          </div>
        )}
      </div>
    </>
  );

  const sharedCls = `relative flex shrink-0 select-none flex-col items-center justify-between shadow-sm transition-transform ${sizeClass} ${style.frame} ${style.bg} ${
    selected
      ? `ring-4 ${style.ring} -translate-y-2 shadow-lg`
      : highlighted
        ? 'ring-4 ring-amber-400 shadow-lg scale-105'
        : danger
          ? 'ring-2 ring-rose-400/80'
          : ''
  } ${
    onClick && !disabled
      ? 'cursor-pointer hover:-translate-y-1 active:scale-95'
      : disabled
        ? 'opacity-55 cursor-not-allowed'
        : ''
  } ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={sharedCls}
        aria-label={`卡牌 ${card}（${bulls} 顆牛頭）`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div className={sharedCls} aria-label={`卡牌 ${card}（${bulls} 顆牛頭）`}>
      {inner}
    </div>
  );
};
