import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  History,
  ScrollText,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import { sfx } from '../../platform/utils';
import { renderNinjaCardIcon } from '../card-core/TabletopIcons';
import { NINJA_CARD_DEFS } from './cards';
import type { NinjaFxEvent, NinjaPhaseSummary } from './types';

interface NinjaFxOverlayProps {
  fx: NinjaFxEvent | null | undefined;
}

/**
 * Full-screen non-blocking visual cue overlay for Night of the Ninja:
 * - kill: diagonal katana slash, crimson vignette, micro shake, bold seal stamp
 * - reflect: silver-cyan mirror counter-slash
 * - swap_house / swap_token: twin lacquer cards flying in opposite crossing arcs
 * - steal_token: honor token arcing from target to thief
 */
export const NinjaFxOverlay: React.FC<NinjaFxOverlayProps> = ({ fx }) => {
  const seenIdRef = useRef<string | null>(fx?.id ?? null);
  const [activeFx, setActiveFx] = useState<NinjaFxEvent | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!fx?.id || fx.id === seenIdRef.current) return;
    seenIdRef.current = fx.id;
    // Ignore stale FX events older than 12s when rejoining late
    if (Date.now() - fx.at > 12_000) return;

    setActiveFx(fx);
    if (fx.kind === 'kill' || fx.kind === 'reflect') {
      sfx.wrong();
    } else {
      sfx.click();
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    const duration = fx.kind === 'kill' ? 1650 : 1850;
    timerRef.current = window.setTimeout(() => {
      setActiveFx(null);
      timerRef.current = null;
    }, duration);
  }, [fx]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (typeof document === 'undefined') return null;

  const isSlash = activeFx?.kind === 'kill' || activeFx?.kind === 'reflect';
  const isReflect = activeFx?.kind === 'reflect';
  const isSwap =
    activeFx?.kind === 'swap_house' || activeFx?.kind === 'swap_token';
  const isSteal = activeFx?.kind === 'steal_token';
  const leftName = activeFx?.swapNames?.[0] || '玩家 A';
  const rightName = activeFx?.swapNames?.[1] || '玩家 B';

  return createPortal(
    <AnimatePresence>
      {activeFx && (
        <motion.div
          key={activeFx.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="pointer-events-none fixed inset-0 z-[180] flex items-center justify-center overflow-hidden px-4"
        >
          {/* Backdrop Flash */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={
              isSlash
                ? { opacity: [0, 0.72, 0.42, 0.55, 0] }
                : { opacity: [0, 0.58, 0.5, 0] }
            }
            transition={{ duration: isSlash ? 1.55 : 1.75, ease: 'easeOut' }}
            className={
              isReflect
                ? 'absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.38),rgba(2,6,23,0.88)_65%)]'
                : isSlash
                  ? 'absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(225,29,72,0.45),rgba(10,5,10,0.9)_65%)]'
                  : 'absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.32),rgba(12,10,24,0.84)_68%)]'
            }
          />

          {/* Slash FX (Kill / Mirror Monk Reflect) */}
          {isSlash && (
            <motion.div
              initial={{ x: 0, y: 0 }}
              animate={{
                x: [0, -10, 10, -7, 7, -3, 0],
                y: [0, 4, -4, 3, -2, 0, 0],
              }}
              transition={{ duration: 0.42, delay: 0.14 }}
              className="relative flex w-full max-w-md flex-col items-center justify-center"
            >
              {/* Diagonal Katana Slash Arc SVG */}
              <svg
                viewBox="0 0 400 220"
                className="pointer-events-none absolute h-[240px] w-[420px] overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="ninjaSlashGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={isReflect ? '#22d3ee' : '#fb7185'} stopOpacity="0" />
                    <stop offset="45%" stopColor={isReflect ? '#ecfeff' : '#fff1f2'} stopOpacity="1" />
                    <stop offset="75%" stopColor={isReflect ? '#38bdf8' : '#f43f5e'} stopOpacity="0.95" />
                    <stop offset="100%" stopColor={isReflect ? '#0284c7' : '#881337'} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <motion.path
                  d={
                    isReflect
                      ? 'M 30 30 Q 200 110 370 190'
                      : 'M 20 190 Q 200 96 385 26'
                  }
                  fill="none"
                  stroke="url(#ninjaSlashGrad)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                  transition={{ duration: 0.55, times: [0, 0.35, 1], ease: 'easeOut' }}
                  style={{
                    filter: isReflect
                      ? 'drop-shadow(0 0 18px rgba(56,189,248,0.95))'
                      : 'drop-shadow(0 0 18px rgba(244,63,94,0.95))',
                  }}
                />
                <motion.path
                  d={
                    isReflect
                      ? 'M 40 36 Q 200 110 362 184'
                      : 'M 36 184 Q 200 100 372 32'
                  }
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                  transition={{ duration: 0.42, times: [0, 0.4, 1], ease: 'easeOut' }}
                />
                {isReflect && (
                  <motion.circle
                    cx="200"
                    cy="110"
                    r="62"
                    fill="none"
                    stroke="#67e8f9"
                    strokeWidth="3"
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: [0.3, 1.25, 1.55], opacity: [0, 0.9, 0] }}
                    transition={{ duration: 0.7 }}
                    style={{ transformOrigin: '200px 110px' }}
                  />
                )}
              </svg>

              {/* Ink Seal Crest */}
              <motion.div
                initial={{ scale: 1.9, rotate: -14, opacity: 0 }}
                animate={{ scale: [1.9, 0.94, 1], rotate: [-14, -4, -3], opacity: 1 }}
                transition={{ duration: 0.36, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className={`relative flex items-center gap-2 rounded-2xl border-2 px-6 py-3 shadow-2xl ${
                  isReflect
                    ? 'border-cyan-200 bg-slate-950/90 text-cyan-100 shadow-cyan-500/40'
                    : 'border-rose-300 bg-stone-950/92 text-rose-50 shadow-rose-600/50'
                }`}
              >
                {isReflect ? (
                  <Shield className="h-7 w-7 text-cyan-300" />
                ) : (
                  <Swords className="h-7 w-7 text-rose-400" />
                )}
                <span className="text-3xl font-black tracking-[0.2em]">
                  {isReflect ? '反殺' : '斬殺'}
                </span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.26 }}
                className="relative mt-3 rounded-full border border-white/20 bg-black/75 px-4 py-1.5 text-center text-sm font-black text-white shadow-lg"
              >
                {activeFx.subtitle}
              </motion.div>
            </motion.div>
          )}

          {/* Card / Token Swap FX */}
          {(isSwap || isSteal) && (
            <div className="relative flex w-full max-w-md flex-col items-center justify-center">
              <div className="relative flex h-[156px] w-[280px] items-center justify-center">
                {/* Central golden pulse ring */}
                <motion.div
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: [0.3, 1.4, 1.7], opacity: [0, 0.85, 0] }}
                  transition={{ duration: 0.9, delay: 0.35 }}
                  className="absolute h-28 w-28 rounded-full border-2 border-amber-300/80"
                />

                {/* Left card / token arcing right */}
                <motion.div
                  initial={{ x: -92, y: 0, rotate: -10, scale: 0.9, opacity: 0 }}
                  animate={
                    isSteal
                      ? { x: [-92, 0, 88], y: [0, -28, 0], scale: [0.85, 1.15, 0.95], opacity: [0, 1, 1] }
                      : {
                          x: [-92, 0, 92],
                          y: [0, -34, 0],
                          rotate: [-10, 12, 8],
                          opacity: [0, 1, 1],
                        }
                  }
                  transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute flex h-[92px] w-[66px] flex-col items-center justify-center rounded-xl border-2 border-amber-300 bg-gradient-to-br from-[#3b1f2b] via-[#26121b] to-[#12090e] shadow-xl shadow-amber-500/30"
                >
                  <span className="text-[10px] font-black tracking-widest text-amber-200/80">
                    {activeFx.kind === 'swap_house' ? '流派' : '標記'}
                  </span>
                  <div className="mt-1 h-7 w-7 rounded-full border border-amber-300/70 bg-amber-400/20 flex items-center justify-center text-sm font-black text-amber-200">
                    {activeFx.kind === 'swap_house' ? '秘' : '榮'}
                  </div>
                </motion.div>

                {/* Right card arcing left (for swaps) */}
                {isSwap && (
                  <motion.div
                    initial={{ x: 92, y: 0, rotate: 10, scale: 0.9, opacity: 0 }}
                    animate={{
                      x: [92, 0, -92],
                      y: [0, 34, 0],
                      rotate: [10, -12, -8],
                      opacity: [0, 1, 1],
                    }}
                    transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute flex h-[92px] w-[66px] flex-col items-center justify-center rounded-xl border-2 border-sky-300 bg-gradient-to-br from-[#12263f] via-[#0d1a2c] to-[#080f1a] shadow-xl shadow-sky-500/30"
                  >
                    <span className="text-[10px] font-black tracking-widest text-sky-200/80">
                      {activeFx.kind === 'swap_house' ? '流派' : '標記'}
                    </span>
                    <div className="mt-1 h-7 w-7 rounded-full border border-sky-300/70 bg-sky-400/20 flex items-center justify-center text-sm font-black text-sky-200">
                      {activeFx.kind === 'swap_house' ? '秘' : '榮'}
                    </div>
                  </motion.div>
                )}

                {/* Swap center badge */}
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: [0, 1.15, 1], opacity: 1 }}
                  transition={{ duration: 0.32, delay: 0.38 }}
                  className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-200 bg-stone-950/90 text-amber-300 shadow-lg"
                >
                  <ArrowLeftRight className="h-5 w-5" />
                </motion.div>

                {/* Name tags pinned at left & right */}
                <span className="absolute -bottom-1 left-2 max-w-[110px] truncate rounded-full border border-amber-300/40 bg-black/75 px-2.5 py-0.5 text-xs font-black text-amber-100">
                  {leftName}
                </span>
                <span className="absolute -bottom-1 right-2 max-w-[110px] truncate rounded-full border border-sky-300/40 bg-black/75 px-2.5 py-0.5 text-xs font-black text-sky-100">
                  {rightName}
                </span>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.2 }}
                className="mt-4 flex flex-col items-center gap-1 text-center"
              >
                <div className="rounded-2xl border border-amber-300/70 bg-stone-950/92 px-5 py-2 text-lg font-black tracking-wide text-amber-200 shadow-xl">
                  {activeFx.title}
                </div>
                <div className="rounded-full border border-white/15 bg-black/70 px-3.5 py-1 text-xs font-bold text-white/95">
                  {activeFx.subtitle}
                </div>
              </motion.div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

interface NinjaPhaseSummaryBarProps {
  summary: NinjaPhaseSummary | null | undefined;
  currentRound: number;
  variant?: 'tabletop' | 'classic';
  onOpenHistory?: () => void;
}

/**
 * Prominent banner pinned on the Ninja table showing every card revealed
 * during the most recent night phase so players never lose track of who played what.
 */
export const NinjaPhaseSummaryBar: React.FC<NinjaPhaseSummaryBarProps> = ({
  summary,
  currentRound,
  variant = 'tabletop',
  onOpenHistory,
}) => {
  if (!summary || summary.round !== currentRound) return null;

  const isTabletop = variant === 'tabletop';
  return (
    <motion.button
      key={summary.id}
      type="button"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      onClick={onOpenHistory}
      className={`group relative z-20 flex w-full items-center gap-2 rounded-2xl border px-3 py-2 text-left transition ${
        isTabletop
          ? 'border-amber-300/50 bg-slate-950/80 text-amber-50 hover:border-amber-300/80 hover:bg-slate-900/90'
          : 'border-amber-300/45 bg-black/60 text-amber-50 hover:bg-black/75'
      } ${onOpenHistory ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <div className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-[11px] font-black text-amber-200 ring-1 ring-amber-300/35">
        <History className="h-3 w-3 shrink-0" />
        <span>上階段・{summary.label}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {summary.plays.length === 0 ? (
          <span className="text-xs font-bold text-white/65">本階段無人出牌</span>
        ) : (
          summary.plays.map((p, idx) => {
            const def = NINJA_CARD_DEFS[p.card.type];
            return (
              <span
                key={`${p.playerId}-${p.card.id}-${idx}`}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200/30 bg-white/10 px-2 py-0.5 text-xs font-black text-white shadow-2xs"
              >
                <span className="max-w-[72px] truncate text-amber-200">
                  {p.playerName}
                </span>
                {isTabletop ? (
                  renderNinjaCardIcon(p.card.type, 'h-3 w-3 text-amber-100')
                ) : (
                  <span className="text-[11px]">{def.emoji}</span>
                )}
                <span>
                  {def.name}
                  {p.card.priority ? `(${p.card.priority})` : ''}
                </span>
              </span>
            );
          })
        )}
      </div>
    </motion.button>
  );
};

export interface NinjaPhaseModalProps {
  summary: NinjaPhaseSummary | null | undefined;
  currentRound: number;
  activePlayerName?: string | null;
  activeCardId?: string | null;
  isPhaseResolving: boolean;
  suppressed?: boolean;
  forceOpen?: boolean;
  onCloseForce?: () => void;
  variant?: 'tabletop' | 'classic';
}

const AUTO_CLOSE_MS = 5200;

/**
 * Floating modal that pops up whenever a night phase enters resolution,
 * showing every card revealed in that phase and stepping through the
 * ordered public effects ("who → target → effect").
 * Never leaks secret peeked info and auto-yields while the local player must act.
 */
export const NinjaPhaseModal: React.FC<NinjaPhaseModalProps> = ({
  summary,
  currentRound,
  activePlayerName,
  activeCardId,
  isPhaseResolving,
  suppressed = false,
  forceOpen = false,
  onCloseForce,
  variant = 'tabletop',
}) => {
  const seenIdRef = useRef<string | null>(summary?.id ?? null);
  const [autoOpen, setAutoOpen] = useState(false);
  const [closingAt, setClosingAt] = useState<number | null>(null);
  const autoCloseRef = useRef<number | null>(null);

  const clearAutoClose = () => {
    if (autoCloseRef.current !== null) {
      window.clearTimeout(autoCloseRef.current);
      autoCloseRef.current = null;
    }
    setClosingAt(null);
  };

  // Auto-open when a brand new phase summary arrives for the current round
  useEffect(() => {
    if (!summary?.id || summary.round !== currentRound) {
      if (!summary) {
        setAutoOpen(false);
        clearAutoClose();
      }
      return;
    }
    if (summary.id === seenIdRef.current) return;
    seenIdRef.current = summary.id;
    clearAutoClose();
    if (Array.isArray(summary.plays) && summary.plays.length > 0) {
      setAutoOpen(true);
    }
  }, [summary, currentRound]);

  // Start a gentle auto-close countdown once the phase finishes resolving
  useEffect(() => {
    if (!autoOpen || forceOpen || isPhaseResolving || suppressed) {
      clearAutoClose();
      return;
    }
    setClosingAt(Date.now() + AUTO_CLOSE_MS);
    autoCloseRef.current = window.setTimeout(() => {
      setAutoOpen(false);
      setClosingAt(null);
      autoCloseRef.current = null;
    }, AUTO_CLOSE_MS);
    return () => {
      if (autoCloseRef.current !== null) {
        window.clearTimeout(autoCloseRef.current);
        autoCloseRef.current = null;
      }
    };
  }, [autoOpen, forceOpen, isPhaseResolving, suppressed, summary?.id]);

  useEffect(() => {
    return () => {
      if (autoCloseRef.current !== null) {
        window.clearTimeout(autoCloseRef.current);
      }
    };
  }, []);

  if (typeof document === 'undefined') return null;

  const isValidSummary = Boolean(summary && summary.round === currentRound);
  const isVisible = isValidSummary && (forceOpen || (autoOpen && !suppressed));
  const plays = Array.isArray(summary?.plays) ? summary.plays : [];
  const actions = Array.isArray(summary?.actions) ? summary.actions : [];
  const resolvedCardIds = new Set(actions.map((a) => a.card.id));
  const isTabletop = variant === 'tabletop';

  const handleClose = () => {
    clearAutoClose();
    setAutoOpen(false);
    if (forceOpen && onCloseForce) onCloseForce();
  };

  return createPortal(
    <AnimatePresence>
      {isVisible && summary && (
        <motion.div
          key={`phase-modal-${summary.id}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={handleClose}
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4"
        >
          <motion.div
            initial={{ scale: 0.94, y: 16, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 12, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-amber-300/45 bg-[#111827] text-white shadow-2xl shadow-black/60"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-200/15 bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/40">
                  <ScrollText className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold tracking-wider text-amber-200/80">
                    第 {summary.round} 夜・階段結算
                  </div>
                  <h3 className="truncate text-[16px] font-black text-amber-100">
                    {summary.label}階段・出牌與效果
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="關閉階段視窗"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/90 transition hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              {/* Section 1: Cards played this phase */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h4 className="text-[13px] font-black text-amber-200">
                    本階段出牌總覽
                  </h4>
                  <span className="text-xs font-bold text-slate-400 tabular-nums">
                    共 {plays.length} 張
                  </span>
                </div>
                {plays.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 py-3 text-center text-[13px] font-bold text-slate-400">
                    本階段無人出牌
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {plays.map((p, idx) => {
                      const def = NINJA_CARD_DEFS[p.card.type];
                      const isDone = resolvedCardIds.has(p.card.id);
                      const isActive = isPhaseResolving && activeCardId === p.card.id;
                      return (
                        <div
                          key={`${p.playerId}-${p.card.id}-${idx}`}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[13px] font-black transition ${
                            isActive
                              ? 'border-amber-300 bg-amber-400/25 text-amber-50 ring-2 ring-amber-300/60'
                              : isDone
                                ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-100'
                                : 'border-white/15 bg-white/8 text-slate-100'
                          }`}
                        >
                          <span className="max-w-[76px] truncate text-amber-200">
                            {p.playerName}
                          </span>
                          {isTabletop ? (
                            renderNinjaCardIcon(p.card.type, 'h-3.5 w-3.5 shrink-0')
                          ) : (
                            <span className="text-xs leading-none">{def.emoji}</span>
                          )}
                          <span>
                            {def.name}
                            {p.card.priority > 0 ? `(${p.card.priority})` : ''}
                          </span>
                          {isDone && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Section 2: Ordered action sequence */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h4 className="text-[13px] font-black text-amber-200">
                    依序行動與效果
                  </h4>
                  <span className="text-xs font-bold text-slate-400">
                    依順位公開結算
                  </span>
                </div>
                <div className="space-y-2">
                  {actions.map((act, idx) => {
                    const def = NINJA_CARD_DEFS[act.card.type];
                    const toneClass =
                      act.tone === 'kill'
                        ? 'border-rose-400/45 bg-rose-950/55 text-rose-50'
                        : act.tone === 'reveal'
                          ? 'border-sky-400/45 bg-sky-950/55 text-sky-50'
                          : act.tone === 'trick'
                            ? 'border-amber-300/40 bg-amber-950/40 text-amber-50'
                            : 'border-white/15 bg-white/7 text-slate-100';
                    return (
                      <motion.div
                        key={act.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2 }}
                        className={`flex items-start gap-2.5 rounded-2xl border px-3 py-2.5 ${toneClass}`}
                      >
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-black tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-black">
                            <span className="text-amber-200">{act.actorName}</span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-1.5 py-0.5 text-[11px]">
                              {isTabletop ? (
                                renderNinjaCardIcon(act.card.type, 'h-3 w-3')
                              ) : (
                                <span>{def.emoji}</span>
                              )}
                              {def.name}
                            </span>
                            {act.targetNames.length > 0 && (
                              <>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="text-white">
                                  {act.targetNames.join('、')}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-[12.5px] font-semibold opacity-90">
                            {act.effectLabel}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}

                  {isPhaseResolving && activePlayerName && (
                    <div className="flex items-center gap-2 rounded-2xl border border-dashed border-amber-300/45 bg-amber-400/10 px-3 py-2.5 text-[13px] font-bold text-amber-100">
                      <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-amber-300" />
                      <span>等待 {activePlayerName} 選擇行動目標...</span>
                    </div>
                  )}

                  {!isPhaseResolving && actions.length === 0 && plays.length > 0 && (
                    <div className="rounded-xl border border-dashed border-white/15 py-3 text-center text-[13px] font-bold text-slate-400">
                      尚無可顯示的行動結果
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="relative shrink-0 border-t border-white/10 bg-slate-950/60 px-4 py-3">
              {closingAt !== null && !forceOpen && (
                <motion.div
                  key={`progress-${closingAt}`}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: AUTO_CLOSE_MS / 1000, ease: 'linear' }}
                  style={{ transformOrigin: 'left center' }}
                  className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-amber-400/90"
                />
              )}
              <button
                type="button"
                onClick={handleClose}
                className="w-full cursor-pointer rounded-2xl bg-amber-400 py-2.5 text-[14px] font-black text-slate-950 shadow-md transition hover:bg-amber-300 active:scale-[0.98]"
              >
                {isPhaseResolving ? '先收起（背景持續結算）' : '知道了，繼續'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
