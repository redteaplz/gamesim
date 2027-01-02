import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Eye, EyeOff, X } from 'lucide-react';

export interface HudActionButton {
  key: string;
  label: string;
  title: string;
  icon: React.ReactNode;
  onClick: () => void;
  badge?: number;
  tone?: 'default' | 'danger' | 'accent';
}

interface GameHudBarProps {
  leftPill: React.ReactNode;
  leftTone?: 'dark' | 'sky' | 'indigo' | 'emerald' | 'amber';
  centerText?: React.ReactNode;
  timerSec?: number | null;
  timerDisplay?: string;
  timerUrgent?: boolean;
  actions?: HudActionButton[];
  variant?: 'light' | 'dark';
}

const LEFT_TONE_MAP: Record<NonNullable<GameHudBarProps['leftTone']>, string> = {
  dark: 'bg-slate-900 text-amber-300',
  sky: 'bg-sky-100 text-sky-900',
  indigo: 'bg-indigo-100 text-indigo-950',
  emerald: 'bg-emerald-100 text-emerald-950',
  amber: 'bg-amber-400 text-slate-950',
};

/**
 * Unified slim single-line top status bar shared across all games.
 * Keeps mobile headers compact (~48px) while preserving larger 13px typography.
 */
export const GameHudBar: React.FC<GameHudBarProps> = ({
  leftPill,
  leftTone = 'dark',
  centerText,
  timerSec,
  timerDisplay,
  timerUrgent,
  actions = [],
  variant = 'light',
}) => {
  const isDark = variant === 'dark';
  const showTimer = timerDisplay !== undefined || (timerSec !== null && timerSec !== undefined);
  const urgent = timerUrgent ?? (typeof timerSec === 'number' && timerSec <= 8);

  return (
    <div
      className={`flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border px-3 py-1.5 shadow-xs ${
        isDark
          ? 'border-white/15 bg-slate-950/75 text-white backdrop-blur-md'
          : 'border-stone-200/90 bg-white/95 text-stone-900 backdrop-blur'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1 text-[13px] font-black whitespace-nowrap ${LEFT_TONE_MAP[leftTone]}`}
        >
          {leftPill}
        </span>
        {centerText !== undefined && centerText !== null && (
          <span
            className={`truncate text-[13px] font-bold ${
              isDark ? 'text-white/80' : 'text-stone-600'
            }`}
          >
            {centerText}
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {showTimer && (
          <span
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-mono text-[13px] font-black tabular-nums ${
              urgent
                ? 'animate-pulse bg-rose-600 text-white'
                : isDark
                  ? 'border border-white/15 bg-black/40 text-amber-300'
                  : 'bg-stone-100 text-stone-900'
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            {timerDisplay ?? `${timerSec}s`}
          </span>
        )}

        {actions.map((act) => {
          const toneCls =
            act.tone === 'danger'
              ? isDark
                ? 'border-rose-400/40 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
              : act.tone === 'accent'
                ? 'border-amber-300 bg-amber-400/20 text-amber-900 hover:bg-amber-400/30'
                : isDark
                  ? 'border-white/15 bg-white/10 text-white/90 hover:bg-white/20'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100';
          return (
            <button
              key={act.key}
              type="button"
              onClick={act.onClick}
              title={act.title}
              aria-label={act.title}
              className={`relative inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 text-[13px] font-bold transition active:scale-95 ${toneCls}`}
            >
              {act.icon}
              <span className="hidden sm:inline">{act.label}</span>
              {act.badge !== undefined && act.badge > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black leading-none text-white tabular-nums">
                  {act.badge > 99 ? '99+' : act.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export interface DockTabItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  active?: boolean;
  onClick: () => void;
}

/**
 * Unified bottom dock trigger bar for mobile-first tabletop games.
 * Keeps secondary panels (chat, intel notes, quick claims) collapsed by default.
 */
export const TabletopDockBar: React.FC<{
  items: DockTabItem[];
  variant?: 'light' | 'dark';
}> = ({ items, variant = 'light' }) => {
  const isDark = variant === 'dark';
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-[90] flex items-center gap-1.5 border-t px-2.5 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] shadow-[0_-6px_24px_rgba(15,23,42,0.16)] backdrop-blur-md sm:static sm:inset-auto sm:z-auto sm:rounded-2xl sm:border sm:p-1.5 sm:shadow-sm ${
        isDark
          ? 'border-white/15 bg-slate-950/92 text-white sm:bg-slate-950/80'
          : 'border-stone-200/95 bg-white/96 text-stone-900 sm:bg-white/95'
      }`}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={item.onClick}
          className={`relative inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-[13.5px] font-black whitespace-nowrap transition active:scale-95 ${
            item.active
              ? 'border-amber-400 bg-amber-400 text-slate-950 shadow-xs'
              : isDark
                ? 'border-white/12 bg-white/8 text-white hover:bg-white/15'
                : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
          }`}
        >
          {item.icon}
          <span>{item.label}</span>
          {item.badge !== undefined && item.badge > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-xs font-black leading-none text-white tabular-nums">
              {item.badge > 99 ? '99+' : item.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
};

interface TabletopSheetProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  accentClass?: string;
  children: React.ReactNode;
  maxHeightClass?: string;
}

/**
 * Mobile bottom-sheet / desktop centered modal rendered via portal.
 * Prevents nested overflow clipping and keeps active game screens within one viewport.
 */
export const TabletopSheet: React.FC<TabletopSheetProps> = ({
  open,
  onClose,
  title,
  accentClass = 'bg-slate-900 text-amber-200',
  children,
  maxHeightClass = 'max-h-[78dvh]',
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[150] flex items-end justify-center bg-stone-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 40, opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-stone-200/80 bg-white text-stone-900 shadow-2xl sm:rounded-3xl ${maxHeightClass}`}
          >
            <div className={`flex shrink-0 items-center justify-between gap-2 px-4 py-3 ${accentClass}`}>
              <h3 className="flex min-w-0 items-center gap-2 text-[15px] font-black">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉視窗"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 text-[14px] leading-relaxed">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

interface HoldToPeekButtonProps {
  revealed: boolean;
  onChange: (revealed: boolean) => void;
  hiddenLabel?: string;
  revealedContent: React.ReactNode;
  revealedClassName?: string;
}

/**
 * Tap-to-toggle button for revealing/hiding secret identities on mobile tabletop views.
 * Avoids press-and-hold where the user's finger obscures the card underneath.
 */
export const HoldToPeekButton: React.FC<HoldToPeekButtonProps> = ({
  revealed,
  onChange,
  hiddenLabel = '點一下查看身分',
  revealedContent,
  revealedClassName = 'bg-teal-800 border-teal-950 text-white',
}) => {
  return (
    <button
      type="button"
      aria-pressed={revealed}
      title={revealed ? '點一下隱藏身分' : hiddenLabel}
      onClick={() => onChange(!revealed)}
      onContextMenu={(e) => e.preventDefault()}
      className={`hold-peek-surface inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-[13.5px] font-black shadow-sm transition active:scale-[0.98] ${
        revealed
          ? `${revealedClassName} -translate-y-0.5`
          : 'border-amber-400/70 bg-slate-900 text-amber-200 hover:bg-slate-800'
      }`}
    >
      {revealed ? (
        <>
          <Eye className="h-4 w-4 shrink-0" />
          <span className="truncate">{revealedContent}</span>
        </>
      ) : (
        <>
          <EyeOff className="h-4 w-4 shrink-0" />
          <span>{hiddenLabel}</span>
        </>
      )}
    </button>
  );
};

/**
 * Miniature staggered face-down discard stack placed on tabletop centers.
 */
export const DiscardPileButton: React.FC<{
  count: number;
  label?: string;
  sublabel?: string;
  onClick: () => void;
  backClassName?: string;
}> = ({
  count,
  label = '棄牌疊',
  sublabel = '點擊看紀錄',
  onClick,
  backClassName = 'card-back-lacquer',
}) => (
  <button
    type="button"
    onClick={onClick}
    className="group relative inline-flex cursor-pointer items-center gap-2.5 rounded-2xl border border-amber-300/30 bg-black/40 px-3 py-1.5 text-left transition hover:bg-black/55 active:scale-95"
  >
    <span className="relative h-9 w-8 shrink-0">
      <span
        className={`${backClassName} absolute inset-0 -translate-x-1 translate-y-0.5 -rotate-12 rounded-md border border-amber-200/40 shadow`}
      />
      <span
        className={`${backClassName} absolute inset-0 translate-x-0.5 rotate-6 rounded-md border border-amber-200/50 shadow`}
      />
      <span className="foil-edge absolute inset-0 -rotate-2 flex items-center justify-center rounded-md border border-amber-300/85 bg-gradient-to-br from-indigo-900 to-slate-950 text-[13px] font-black text-amber-200 shadow-md tabular-nums transition group-hover:-translate-y-0.5">
        {count}
      </span>
    </span>
    <span className="leading-tight">
      <span className="block text-[13px] font-black text-amber-200">{label}</span>
      <span className="block text-xs font-semibold text-white/70">{sublabel}</span>
    </span>
  </button>
);

export const StackedTokenChips: React.FC<{
  count: number;
  colorClass?: string;
}> = ({ count, colorClass = 'bg-amber-400 text-slate-950 border-amber-100/70' }) => {
  if (count <= 0) {
    return <span className="text-xs font-bold opacity-60 tabular-nums">0</span>;
  }
  const stackCount = Math.min(count, 3);
  return (
    <span className="inline-flex items-center -space-x-1.5 align-middle">
      {Array.from({ length: stackCount }).map((_, idx) => (
        <span
          key={idx}
          style={{ zIndex: idx }}
          className={`token-chip inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border text-[11px] font-black leading-none tabular-nums ${colorClass}`}
        >
          {idx === stackCount - 1 ? count : ''}
        </span>
      ))}
    </span>
  );
};
