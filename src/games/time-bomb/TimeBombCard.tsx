import React from 'react';
import { motion } from 'framer-motion';
import type { TimeBombCardKind, TimeBombRole } from './types';

interface CardSlotProps {
  revealed: TimeBombCardKind | null;
  interactive?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  index?: number;
  highlightCut?: boolean;
  onClick?: () => void;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-14 w-10 rounded-lg',
  md: 'h-18 w-12.5 rounded-xl sm:h-20 sm:w-14',
  lg: 'h-48 w-34 rounded-3xl',
};

export const WireCardBack: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({
  size = 'md',
}) => {
  const isLg = size === 'lg';
  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden border-2 border-amber-300/70 bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 shadow-md ${
        isLg ? 'rounded-3xl' : 'rounded-[inherit]'
      }`}
    >
      {/* Subtle diagonal hatch pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-18"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, #f59e0b 0, #f59e0b 1px, transparent 1px, transparent 8px)',
        }}
      />
      {/* Brass clockwork border frame */}
      <div
        className={`relative flex flex-col items-center justify-center border border-amber-400/50 bg-slate-900/70 ${
          isLg ? 'h-38 w-24 rounded-2xl' : 'h-[76%] w-[74%] rounded-md'
        }`}
      >
        <svg
          viewBox="0 0 36 36"
          className={isLg ? 'h-14 w-14' : size === 'sm' ? 'h-6 w-6' : 'h-7 w-7'}
          aria-hidden="true"
        >
          {/* Styled clock/fuse motif */}
          <circle
            cx="18"
            cy="20"
            r="11"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2.2"
          />
          <line
            x1="18"
            y1="20"
            x2="18"
            y2="13"
            stroke="#fbbf24"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="18"
            y1="20"
            x2="23"
            y2="22"
            stroke="#fde68a"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M18 9 C18 5, 22 4, 24 6"
            fill="none"
            stroke="#fb7185"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="24.5" cy="6" r="2" fill="#facc15" />
        </svg>
        {isLg && (
          <span className="mt-2 text-[11px] font-black tracking-[0.2em] text-amber-300">
            WIRE
          </span>
        )}
      </div>
    </div>
  );
};

export const WireCardFace: React.FC<{
  kind: TimeBombCardKind;
  size?: 'sm' | 'md' | 'lg';
}> = ({ kind, size = 'md' }) => {
  const isLg = size === 'lg';
  const iconCls = isLg ? 'h-20 w-20' : size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';

  if (kind === 'defuse') {
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden border-2 border-sky-300 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white shadow-md ${
          isLg ? 'rounded-3xl' : 'rounded-[inherit]'
        }`}
      >
        <svg viewBox="0 0 48 48" className={iconCls} aria-hidden="true">
          <path
            d="M8 24 H18 M30 24 H40"
            stroke="#e0f2fe"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <circle cx="18" cy="24" r="3" fill="#bae6fd" />
          <circle cx="30" cy="24" r="3" fill="#bae6fd" />
          <path
            d="M19 13 L29 24 L19 35"
            fill="none"
            stroke="#facc15"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="24" r="19" fill="none" stroke="#bae6fd" strokeWidth="1.8" opacity="0.5" />
        </svg>
        <span
          className={`font-black tracking-wide text-sky-50 ${
            isLg ? 'mt-2 text-lg' : size === 'sm' ? 'text-[8px]' : 'mt-0.5 text-[9px]'
          }`}
        >
          解除線
        </span>
        {isLg && (
          <span className="mt-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
            拆彈進度 +1
          </span>
        )}
      </div>
    );
  }

  if (kind === 'bomb') {
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden border-2 border-amber-300 bg-gradient-to-br from-rose-600 via-red-700 to-stone-950 text-white shadow-lg ${
          isLg ? 'rounded-3xl' : 'rounded-[inherit]'
        }`}
      >
        <svg viewBox="0 0 48 48" className={iconCls} aria-hidden="true">
          <circle cx="23" cy="28" r="13" fill="#18181b" stroke="#fca5a5" strokeWidth="2.2" />
          <path
            d="M18 22 C19 19, 22 18, 25 19"
            fill="none"
            stroke="#71717a"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <rect x="20" y="12" width="6" height="4.5" rx="1.5" fill="#d97706" />
          <path
            d="M23 12 C24 7, 30 6, 33 10"
            fill="none"
            stroke="#fcd34d"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <polygon
            points="35,4 37,9 42,9 38,12 40,17 35,14 30,17 32,12 28,9 33,9"
            fill="#facc15"
          />
        </svg>
        <span
          className={`font-black tracking-wide text-amber-200 ${
            isLg ? 'mt-2 text-xl' : size === 'sm' ? 'text-[8px]' : 'mt-0.5 text-[9px]'
          }`}
        >
          炸彈
        </span>
        {isLg && (
          <span className="mt-1 rounded-full bg-amber-400/25 px-2.5 py-0.5 text-[11px] font-bold text-amber-100">
            💥 引爆失敗！
          </span>
        )}
      </div>
    );
  }

  // safe / decoy wire
  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50 to-stone-100 text-emerald-900 shadow-sm ${
        isLg ? 'rounded-3xl' : 'rounded-[inherit]'
      }`}
    >
      <svg viewBox="0 0 48 48" className={iconCls} aria-hidden="true">
        <path
          d="M6 26 Q15 16 24 26 T42 26"
          fill="none"
          stroke="#10b981"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity="0.7"
        />
        <circle cx="24" cy="24" r="16" fill="none" stroke="#34d399" strokeWidth="2" strokeDasharray="4 4" />
        <path
          d="M17 24 L22 29 L32 18"
          fill="none"
          stroke="#059669"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`font-black tracking-wide text-emerald-800 ${
          isLg ? 'mt-2 text-lg' : size === 'sm' ? 'text-[8px]' : 'mt-0.5 text-[9px]'
        }`}
      >
        安全線
      </span>
      {isLg && (
        <span className="mt-1 rounded-full bg-emerald-200/70 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
          虛驚一場
        </span>
      )}
    </div>
  );
};

export const TimeBombCardSlot: React.FC<CardSlotProps> = ({
  revealed,
  interactive = false,
  disabled = false,
  size = 'md',
  index = 0,
  highlightCut = false,
  onClick,
}) => {
  const canClick = interactive && !disabled && revealed === null;

  return (
    <motion.button
      type="button"
      disabled={!canClick}
      onClick={canClick ? onClick : undefined}
      initial={{ opacity: 0, y: 8, scale: 0.92 }}
      animate={{
        opacity: 1,
        y: highlightCut ? -5 : 0,
        scale: highlightCut ? 1.06 : 1,
      }}
      whileHover={canClick ? { y: -7, scale: 1.08 } : undefined}
      whileTap={canClick ? { scale: 0.94 } : undefined}
      transition={{
        type: 'spring',
        stiffness: 380,
        damping: 24,
        delay: Math.min(0.18, index * 0.03),
      }}
      aria-label={revealed ? `已剪開：${revealed}` : `剪開第 ${index + 1} 張線`}
      className={`group relative shrink-0 focus:outline-none ${SIZE_CLASSES[size]} ${
        canClick
          ? 'cursor-pointer ring-amber-400/90 hover:ring-2 hover:shadow-lg hover:shadow-amber-400/35'
          : 'cursor-default'
      } ${highlightCut ? 'ring-2 ring-amber-300 shadow-lg' : ''}`}
    >
      {revealed ? (
        <WireCardFace kind={revealed} size={size} />
      ) : (
        <WireCardBack size={size} />
      )}
      {canClick && (
        <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 opacity-0 shadow transition group-hover:opacity-100">
          ✂️
        </span>
      )}
    </motion.button>
  );
};

export const RolePill: React.FC<{
  role: TimeBombRole;
  compact?: boolean;
}> = ({ role, compact = false }) => {
  const isDefuser = role === 'defuser';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-black ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs'
      } ${
        isDefuser
          ? 'border-sky-300 bg-sky-100 text-sky-900'
          : 'border-rose-300 bg-rose-100 text-rose-900'
      }`}
    >
      <span>{isDefuser ? '🛡️' : '💣'}</span>
      <span>{isDefuser ? '拆彈小組' : '爆破客'}</span>
    </span>
  );
};
