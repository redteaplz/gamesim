import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Link2, Share2 } from 'lucide-react';
import type { AppThemeId } from '../../platform/theme';
import type { LobbyRoomMapId } from '../../platform/types';
import { sfx } from '../../platform/utils';
import { ChristmasWallLights, ChristmasWreath } from '../ChristmasDecor';
import { NewYearBannerEmblem, NewYearLanternGarland } from '../NewYearDecor';
import { SpaceViewport } from '../SpaceViewport';
import type { StageMode } from '../LobbyRoomStage';

interface NyCountdownParts {
  totalSec: number;
  days: number;
  hours: string;
  minutes: string;
  seconds: string;
}

interface StageHeaderWallProps {
  theme: AppThemeId;
  isXmas: boolean;
  isNewYear: boolean;
  isWaiting: boolean;
  isPlayingStage: boolean;
  openPlaza: boolean;
  localRoom: LobbyRoomMapId;
  hostStarting: boolean;
  stageMode: StageMode;
  tableTheme: 'default' | 'turntable';
  roomCode: string;
  gameIcon?: string;
  gameTitle?: string;
  codeCopied: boolean;
  inviteCopied: boolean;
  canNativeShare: boolean;
  isCurrentHost: boolean;
  nyCountdown: NyCountdownParts;
  onStartTrialCountdown?: () => void;
  onCopyCode?: () => void;
  onCopyInviteUrl?: () => void;
  onNativeShare?: () => void;
  onLeaveClick?: () => void;
  onSwitchRoom: (target: LobbyRoomMapId) => void;
}

export const StageHeaderWall: React.FC<StageHeaderWallProps> = ({
  theme,
  isXmas,
  isNewYear,
  isWaiting,
  isPlayingStage,
  openPlaza,
  localRoom,
  hostStarting,
  stageMode,
  tableTheme,
  roomCode,
  gameIcon,
  gameTitle,
  codeCopied,
  inviteCopied,
  canNativeShare,
  isCurrentHost,
  nyCountdown,
  onStartTrialCountdown,
  onCopyCode,
  onCopyInviteUrl,
  onNativeShare,
  onLeaveClick,
  onSwitchRoom,
}) => (
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 border-b-4 transition-[height,background-color,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isNewYear
              ? 'border-[#d99b38] bg-gradient-to-b from-[#160f2b] via-[#31153b] to-[#4e1d36]'
              : isXmas
                ? 'border-[#d6b170] bg-gradient-to-b from-[#1a332b] via-[#244439] to-[#2e5548]'
                : 'border-[#d6c2ae] bg-gradient-to-b from-[#3b3348] via-[#4a405a] to-[#584c6b]'
          } ${isPlayingStage ? 'h-[13.5%]' : 'h-[16.5%]'}`}
          style={{ zIndex: 20 }}
        >
          {isXmas && <ChristmasWallLights />}
          {isNewYear && <NewYearLanternGarland />}
          <div className="flex h-full items-center justify-between gap-2 px-2.5 sm:px-7">
            <div className="flex shrink-0 items-center gap-1.5">
              <SpaceViewport side="left" theme={theme} />
              {isXmas && (
                <ChristmasWreath className="hidden h-7 w-7 drop-shadow-sm md:block" />
              )}
              {isNewYear && (
                <NewYearBannerEmblem className="hidden h-7 w-7 drop-shadow-sm md:block" />
              )}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {isPlayingStage ? (
                <motion.div
                  key={`wall-playing-${tableTheme}-${stageMode}`}
                  initial={{ opacity: 0, y: -6, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.92 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-0.5 backdrop-blur-xs sm:px-3.5 sm:py-1 ${
                    tableTheme === 'turntable'
                      ? 'border-fuchsia-300/45 bg-violet-950/65'
                      : 'border-amber-300/35 bg-stone-900/50'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 animate-pulse rounded-full ${
                      stageMode === 'reveal'
                        ? 'bg-emerald-400'
                        : stageMode === 'picking'
                          ? 'bg-violet-400'
                          : 'bg-amber-400'
                    }`}
                  />
                  <span
                    className={`font-mono text-[9px] font-black tracking-[0.2em] sm:text-[10px] ${
                      tableTheme === 'turntable'
                        ? 'text-fuchsia-200'
                        : 'text-amber-200'
                    }`}
                  >
                    {tableTheme === 'turntable'
                      ? stageMode === 'picking'
                        ? 'NOW PICKING'
                        : stageMode === 'reveal'
                          ? 'NOW REVEALING'
                          : 'NOW PLAYING'
                      : stageMode === 'reveal'
                        ? 'ANSWER REVEAL'
                        : 'LIVE TABLE'}
                  </span>
                </motion.div>
              ) : openPlaza ? (
                <motion.div
                  key="wall-newyear-countdown"
                  initial={{ opacity: 0, y: -6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.9 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  onClick={(e) => e.stopPropagation()}
                  className="pointer-events-auto flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-amber-300/75 bg-gradient-to-b from-[#1f102d]/95 via-[#2e1237]/95 to-[#180c24]/95 px-3 py-1 shadow-[0_0_20px_rgba(251,191,36,0.28)] backdrop-blur-xs sm:flex-row sm:gap-2.5 sm:px-4 sm:py-1.5"
                >
                  {nyCountdown.totalSec <= 0 ? (
                    <span className="whitespace-nowrap text-xs font-black tracking-wide text-amber-200 drop-shadow sm:text-sm">
                      🎆 2027 新年快樂！
                    </span>
                  ) : (
                    <div className="flex flex-col items-center sm:flex-row sm:gap-2">
                      <span className="whitespace-nowrap text-[9px] font-black tracking-[0.14em] text-amber-300/90 sm:text-[10px]">
                        2027 台灣跨年倒數
                      </span>
                      <div className="flex items-center gap-1 font-mono text-xs font-black tabular-nums text-amber-100 sm:text-sm">
                        {nyCountdown.days > 0 && (
                          <span className="whitespace-nowrap rounded-md border border-amber-300/35 bg-stone-950/75 px-1.5 py-0.5 text-amber-200">
                            {nyCountdown.days}天
                          </span>
                        )}
                        <span className="rounded-md border border-amber-300/35 bg-stone-950/75 px-1.5 py-0.5">
                          {nyCountdown.hours}
                        </span>
                        <span className="text-amber-400">:</span>
                        <span className="rounded-md border border-amber-300/35 bg-stone-950/75 px-1.5 py-0.5">
                          {nyCountdown.minutes}
                        </span>
                        <span className="text-amber-400">:</span>
                        <span className="rounded-md border border-rose-300/45 bg-rose-950/60 px-1.5 py-0.5 text-rose-100">
                          {nyCountdown.seconds}
                        </span>
                      </div>
                    </div>
                  )}
                  {isCurrentHost && onStartTrialCountdown && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onStartTrialCountdown();
                      }}
                      className="cursor-pointer whitespace-nowrap rounded-full bg-gradient-to-r from-amber-400 to-rose-500 px-2 py-0.5 text-[9px] font-black text-stone-950 shadow-xs transition hover:brightness-110 active:scale-95 sm:text-[10px]"
                    >
                      試放 10s
                    </button>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="wall-waiting-console"
                  initial={{ opacity: 0, y: -6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.9 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  onClick={(e) => e.stopPropagation()}
                  className="pointer-events-auto flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-amber-300/45 bg-stone-900/85 px-2 py-1 shadow-md backdrop-blur-xs sm:flex-row sm:gap-2.5 sm:px-3.5 sm:py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => onCopyCode?.()}
                    title="點擊複製房號"
                    className="group flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 transition hover:bg-white/10 active:scale-95"
                  >
                    {gameIcon && (
                      <span className="hidden text-xs sm:inline" title={gameTitle}>
                        {gameIcon}
                      </span>
                    )}
                    <span className="font-mono text-[10px] font-black tracking-[0.16em] text-amber-300 sm:text-xs">
                      ROOM {roomCode}
                    </span>
                    {codeCopied ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-2.5 w-2.5 text-amber-200/70 transition group-hover:text-amber-200 sm:h-3 sm:w-3" />
                    )}
                  </button>

                  <span className="hidden h-4 w-px bg-white/15 sm:block" />

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onCopyInviteUrl?.()}
                      className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-extrabold transition active:scale-95 sm:px-2.5 sm:py-1 sm:text-[10px] ${
                        inviteCopied
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-xs hover:brightness-110'
                      }`}
                    >
                      {inviteCopied ? (
                        <>
                          <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                          <span>已複製</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                          <span>複製網址</span>
                        </>
                      )}
                    </button>
                    {canNativeShare && (
                      <button
                        type="button"
                        onClick={() => onNativeShare?.()}
                        title="分享房間連結"
                        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-amber-100 transition hover:bg-white/20 active:scale-95 sm:h-6 sm:w-6"
                      >
                        <Share2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Right Wall Exit Door (Backyard Garden Entrance in New Year Open Plaza) */}
            <div className="flex h-full shrink-0 items-end justify-end gap-1.5">
              {isXmas && (
                <ChristmasWreath className="mb-1 hidden h-7 w-7 drop-shadow-sm md:block" />
              )}
              <button
                type="button"
                disabled={!isWaiting || hostStarting}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isWaiting || hostStarting) return;
                  if (openPlaza) {
                    onSwitchRoom(localRoom === 'garden' ? 'plaza' : 'garden');
                  } else {
                    onLeaveClick?.();
                  }
                }}
                title={
                  isWaiting
                    ? openPlaza
                      ? localRoom === 'garden'
                        ? '回到跨年圍爐廣場'
                        : '前往後院菜園釣魚種菜'
                      : '點擊離開大廳'
                    : '遊戲進行中'
                }
                aria-label={
                  isWaiting
                    ? openPlaza
                      ? localRoom === 'garden'
                        ? '回到跨年廣場'
                        : '前往後院菜園'
                      : '離開大廳'
                    : '門已上鎖'
                }
                className={`group relative flex flex-col items-center justify-end pb-[2px] transition duration-300 ${
                  isWaiting
                    ? 'pointer-events-auto cursor-pointer disabled:cursor-default disabled:opacity-60'
                    : 'pointer-events-none opacity-85'
                }`}
              >
                {openPlaza && isWaiting ? (
                  <>
                    <span
                      className={`mb-[1px] inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border px-1.5 py-[1px] text-[7px] font-black leading-none tracking-wide shadow-sm transition-all duration-300 sm:px-2 sm:py-[1.5px] sm:text-[8px] ${
                        localRoom === 'garden'
                          ? 'border-amber-200/90 bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950 shadow-[0_0_10px_rgba(251,191,36,0.65)] group-hover:brightness-110'
                          : 'border-lime-200/90 bg-gradient-to-r from-emerald-600 to-lime-600 text-white shadow-[0_0_10px_rgba(132,204,22,0.65)] group-hover:brightness-110'
                      }`}
                    >
                      <span>{localRoom === 'garden' ? '🍲 回廣場' : '🌿 去菜園'}</span>
                      <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                    </span>

                    <div
                      className={`relative h-9 w-10 overflow-hidden rounded-t-[18px] border-[2.5px] border-b-0 shadow-[0_-2px_10px_rgba(0,0,0,0.45)] transition-all duration-300 group-hover:scale-[1.04] sm:h-12 sm:w-12 sm:rounded-t-[20px] sm:border-[3px] md:h-[58px] md:w-14 ${
                        localRoom === 'garden'
                          ? 'border-[#b45309] bg-[#1e1033] shadow-[0_0_14px_rgba(251,191,36,0.35)] group-hover:border-amber-300 group-hover:shadow-[0_0_18px_rgba(251,191,36,0.6)]'
                          : 'border-[#7c4a21] bg-[#38bdf8] shadow-[0_0_14px_rgba(132,204,22,0.35)] group-hover:border-lime-200 group-hover:shadow-[0_0_18px_rgba(163,230,53,0.6)]'
                      }`}
                    >
                      {localRoom === 'garden' ? (
                        /* Miniature Twilight New Year Plaza Diorama inside Archway */
                        <svg viewBox="0 0 64 72" className="h-full w-full" aria-hidden="true">
                          <defs>
                            <linearGradient id="nyPortalSky" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#120b28" />
                              <stop offset="55%" stopColor="#3b1747" />
                              <stop offset="100%" stopColor="#7c2d3e" />
                            </linearGradient>
                            <linearGradient id="nyPortalFloor" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#5a3525" />
                              <stop offset="100%" stopColor="#382018" />
                            </linearGradient>
                          </defs>
                          <rect width="64" height="46" fill="url(#nyPortalSky)" />
                          {/* Stars & firework burst */}
                          <circle cx="14" cy="14" r="1.2" fill="#fde68a" />
                          <circle cx="48" cy="12" r="1" fill="#fef3c7" />
                          <circle cx="24" cy="22" r="0.9" fill="#fbcfe8" />
                          <g stroke="#facc15" strokeWidth="1.2" strokeLinecap="round">
                            <line x1="39" y1="20" x2="39" y2="14" />
                            <line x1="39" y1="20" x2="44" y2="16" />
                            <line x1="39" y1="20" x2="45" y2="22" />
                            <line x1="39" y1="20" x2="33" y2="17" />
                            <line x1="39" y1="20" x2="34" y2="24" />
                          </g>
                          <circle cx="39" cy="20" r="1.8" fill="#fef08a" />
                          {/* Warm plaza floor */}
                          <rect y="44" width="64" height="28" fill="url(#nyPortalFloor)" />
                          {/* Warm lantern glow */}
                          <ellipse cx="32" cy="48" rx="22" ry="9" fill="#f59e0b" opacity="0.28" />
                          {/* Steaming hotpot silhouette */}
                          <ellipse cx="32" cy="54" rx="13" ry="6" fill="#d97706" stroke="#451a03" strokeWidth="1.2" />
                          <ellipse cx="32" cy="52" rx="10" ry="3.8" fill="#fb7185" />
                          <path d="M27 47 Q29 43 27 39" fill="none" stroke="#fef3c7" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
                          <path d="M36 47 Q38 42 36 38" fill="none" stroke="#fef3c7" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
                          {/* Hanging mini festival lanterns */}
                          <ellipse cx="14" cy="11" rx="4.5" ry="5.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
                          <rect x="12" y="16.5" width="4" height="2" rx="0.6" fill="#fbbf24" />
                          <ellipse cx="50" cy="11" rx="4.5" ry="5.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
                          <rect x="48" y="16.5" width="4" height="2" rx="0.6" fill="#fbbf24" />
                          {/* Glowing stepping mat */}
                          <ellipse cx="32" cy="68" rx="14" ry="4" fill="#fbbf24" opacity="0.5" />
                        </svg>
                      ) : (
                        /* Miniature Sunlit Backyard Garden & Pond Diorama inside Archway */
                        <svg viewBox="0 0 64 72" className="h-full w-full" aria-hidden="true">
                          <defs>
                            <linearGradient id="gardenPortalSky" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#38bdf8" />
                              <stop offset="100%" stopColor="#bae6fd" />
                            </linearGradient>
                            <linearGradient id="gardenPortalGrass" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#84cc16" />
                              <stop offset="100%" stopColor="#4d7c0f" />
                            </linearGradient>
                          </defs>
                          {/* Sunny blue sky */}
                          <rect width="64" height="40" fill="url(#gardenPortalSky)" />
                          {/* Warm sun & tiny cloud */}
                          <circle cx="48" cy="14" r="6" fill="#fef08a" opacity="0.95" />
                          <g fill="#ffffff" opacity="0.9">
                            <circle cx="16" cy="16" r="4.5" />
                            <circle cx="21" cy="15" r="5.2" />
                            <circle cx="26" cy="17" r="3.8" />
                          </g>
                          {/* Rolling sunlit meadow */}
                          <path d="M0 36 Q18 28 36 35 Q52 29 64 36 L64 72 L0 72 Z" fill="url(#gardenPortalGrass)" />
                          {/* Mini wooden picket fence */}
                          <g fill="#fef3c7" stroke="#92400e" strokeWidth="0.8">
                            <rect x="4" y="34" width="4.5" height="9" rx="1" />
                            <rect x="11" y="33" width="4.5" height="10" rx="1" />
                            <rect x="48" y="33" width="4.5" height="10" rx="1" />
                            <rect x="55" y="34" width="4.5" height="9" rx="1" />
                          </g>
                          {/* Mini blue pond peeking on left */}
                          <ellipse cx="14" cy="53" rx="11" ry="5.5" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.2" />
                          <path d="M9 52 Q14 50 18 52" fill="none" stroke="#bae6fd" strokeWidth="1" strokeLinecap="round" />
                          {/* Mini garden plot & sprouts on right */}
                          <rect x="39" y="47" width="18" height="10" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1" />
                          <path d="M44 48 Q42 43 40 45 M44 48 Q46 43 48 45" fill="none" stroke="#4ade80" strokeWidth="1.6" strokeLinecap="round" />
                          <path d="M52 49 Q50 44 48 46 M52 49 Q54 44 56 46" fill="none" stroke="#86efac" strokeWidth="1.6" strokeLinecap="round" />
                          {/* Inviting stepping-stone path leading out */}
                          <ellipse cx="30" cy="67" rx="8.5" ry="3.4" fill="#fef3c7" stroke="#a8a29e" strokeWidth="0.8" />
                          <ellipse cx="31" cy="59" rx="6.5" ry="2.6" fill="#fef3c7" stroke="#a8a29e" strokeWidth="0.8" />
                          <ellipse cx="33" cy="52" rx="4.5" ry="1.9" fill="#fde68a" opacity="0.9" />
                          {/* Lush ivy vines & blossoms draping over the top arch */}
                          <path d="M2 20 Q8 4 32 3 Q56 4 62 20" fill="none" stroke="#15803d" strokeWidth="4.2" strokeLinecap="round" />
                          <circle cx="11" cy="11" r="2.6" fill="#4ade80" />
                          <circle cx="22" cy="5" r="2.8" fill="#22c55e" />
                          <circle cx="42" cy="5" r="2.8" fill="#22c55e" />
                          <circle cx="53" cy="11" r="2.6" fill="#4ade80" />
                          <circle cx="17" cy="7" r="1.8" fill="#fbcfe8" />
                          <circle cx="32" cy="4" r="2" fill="#fde047" />
                          <circle cx="47" cy="7" r="1.8" fill="#fda4af" />
                        </svg>
                      )}
                      {/* Slight inner wood arch shadow for depth */}
                      <div className="pointer-events-none absolute inset-0 rounded-t-[17px] shadow-[inset_0_4px_10px_rgba(0,0,0,0.28)] sm:rounded-t-[21px]" />
                      {/* Warm beckoning arrow indicator on hover */}
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/10 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                        <span className="rounded-full bg-stone-950/75 px-1.5 py-0.5 text-[9px] font-black text-amber-200 shadow">
                          進入 →
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <span
                      className={`mb-0.5 rounded-[3px] border px-1 py-[1px] font-mono text-[6px] font-black leading-none tracking-[0.14em] transition-all duration-300 sm:px-1.5 sm:text-[7px] ${
                        isWaiting
                          ? 'border-emerald-200/70 bg-emerald-600/95 text-emerald-50 shadow-[0_0_8px_rgba(16,185,129,0.75)] group-hover:border-rose-200 group-hover:bg-rose-500 group-hover:shadow-[0_0_10px_rgba(244,63,94,0.8)]'
                          : 'border-stone-400/50 bg-stone-800/80 text-stone-300 shadow-none'
                      }`}
                    >
                      {isWaiting ? 'EXIT' : 'LOCK'}
                    </span>

                    <div
                      className={`relative flex items-stretch overflow-hidden rounded-t-lg border-2 border-b-0 bg-stone-950 shadow-[0_-1px_6px_rgba(0,0,0,0.45)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:rounded-t-xl ${
                        isWaiting
                          ? 'h-10 w-9 border-[#9c92b0] group-hover:border-rose-300 sm:h-14 sm:w-12 md:h-16 md:w-14'
                          : 'h-8 w-8 border-[#7b6e91] sm:h-11 sm:w-10'
                      }`}
                    >
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-gradient-to-b from-stone-950 via-[#1b1427] to-[#2a1d3a] text-[10px] opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:text-xs">
                        <span className="translate-y-0.5 font-black text-rose-200">
                          ↗
                        </span>
                      </div>
                      <div
                        className={`relative flex w-1/2 flex-col items-center justify-between border-r border-stone-900/70 bg-gradient-to-b from-[#cfd6e3] via-[#a7b1c4] to-[#7d889d] py-1 transition-transform duration-200 ease-out sm:py-1.5 ${
                          isWaiting ? 'group-hover:-translate-x-[30%]' : ''
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full border border-stone-700/60 bg-gradient-to-b from-sky-200 to-indigo-900/80 shadow-inner sm:h-2.5 sm:w-2.5 ${
                            isWaiting ? 'opacity-100' : 'opacity-40'
                          }`}
                        />
                        <span
                          className={`mr-[1.5px] h-2.5 w-0.5 self-end rounded-full sm:h-3.5 ${
                            isWaiting ? 'bg-amber-300' : 'bg-rose-400/80'
                          }`}
                        />
                      </div>
                      <div
                        className={`relative flex w-1/2 flex-col items-center justify-between border-l border-white/25 bg-gradient-to-b from-[#c2cad8] via-[#9aa5b8] to-[#707b91] py-1 transition-transform duration-200 ease-out sm:py-1.5 ${
                          isWaiting ? 'group-hover:translate-x-[30%]' : ''
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full border border-stone-700/60 bg-gradient-to-b from-sky-200 to-indigo-900/80 shadow-inner sm:h-2.5 sm:w-2.5 ${
                            isWaiting ? 'opacity-100' : 'opacity-40'
                          }`}
                        />
                        <span
                          className={`ml-[1.5px] h-2.5 w-0.5 self-start rounded-full sm:h-3.5 ${
                            isWaiting ? 'bg-amber-300' : 'bg-rose-400/80'
                          }`}
                        />
                      </div>
                    </div>
                  </>
                )}
              </button>
            </div>
          </div>
          <div
            className={`absolute inset-x-0 bottom-0 h-1 ${
              isNewYear
                ? 'bg-[#fbbf24]'
                : isXmas
                  ? 'bg-[#ebd49f]'
                  : 'bg-[#ead9c8]'
            }`}
          />
        </div>
);
