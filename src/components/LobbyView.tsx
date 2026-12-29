import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  Link2,
  Lock,
  Music,
  Palette,
  Plus,
  Swords,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CrewmateBody } from './CrewmateAvatar';
import { GAME_REGISTRY } from '../platform/gameRegistry';
import type { AppThemeId } from '../platform/theme';
import type { GameModuleMeta } from '../platform/types';
import { sfx } from '../platform/utils';

interface LobbyViewProps {
  name: string;
  initialRoomCode?: string;
  onNameChange: (name: string) => void;
  onCreateRoom: (gameId: string, maxPlayers: number) => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  loading: boolean;
  theme?: AppThemeId;
  isLocalMode?: boolean;
  versionFooter?: React.ReactNode;
}

interface GameVisualMeta {
  gradient: string;
  tagline: string;
  playerRangeLabel: string;
  renderIcon: () => React.ReactNode;
}

function getGameVisual(game: GameModuleMeta): GameVisualMeta {
  switch (game.id) {
    case 'quick-quiz':
      return {
        gradient: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400',
        tagline: '越快答對分越高',
        playerRangeLabel: '1–30 人',
        renderIcon: () => (
          <Zap className="h-6 w-6 fill-amber-200 text-amber-100 drop-shadow-xs" strokeWidth={2.2} />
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
          <Flame className="h-6 w-6 text-amber-200 drop-shadow-xs" strokeWidth={2.3} />
        ),
      };
    case 'night-of-the-ninja':
      return {
        gradient: 'bg-gradient-to-br from-indigo-900 via-slate-800 to-amber-500',
        tagline: '輪抽暗殺・隱藏流派',
        playerRangeLabel: '4–11 人',
        renderIcon: () => (
          <Swords className="h-6 w-6 text-amber-200 drop-shadow-xs" strokeWidth={2.3} />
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

export const LobbyView: React.FC<LobbyViewProps> = ({
  name,
  initialRoomCode = '',
  onNameChange,
  onCreateRoom,
  onJoinRoom,
  loading,
  theme = 'default',
  isLocalMode = false,
  versionFooter,
}) => {
  const [joinCodeDraft, setJoinCodeDraft] = useState<{ base: string; val: string } | null>(null);
  const joinCode =
    joinCodeDraft && joinCodeDraft.base === initialRoomCode
      ? joinCodeDraft.val
      : initialRoomCode;
  const setJoinCode = (val: string) =>
    setJoinCodeDraft({ base: initialRoomCode, val });
  const [selectedGameId, setSelectedGameId] = useState('quick-quiz');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [capacityOpen, setCapacityOpen] = useState(false);

  const isXmas = theme === 'christmas';

  useEffect(() => {
    if (!pickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pickerOpen]);

  const selectedGame =
    GAME_REGISTRY.find((g) => g.id === selectedGameId) || GAME_REGISTRY[0];
  const selectedVisual = getGameVisual(selectedGame);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length < 2) return;
    sfx.click();
    void onJoinRoom(joinCode.trim().toUpperCase());
  };

  const handleCreateClick = () => {
    sfx.click();
    void onCreateRoom(selectedGameId, maxPlayers);
  };

  const joinReady = joinCode.trim().length >= 2 && !loading;

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className={`rounded-[32px] border bg-white/95 p-6 shadow-xl backdrop-blur sm:p-7 ${
          isXmas
            ? 'border-emerald-200/70 shadow-emerald-900/10'
            : 'border-rose-100/90 shadow-rose-200/45'
        }`}
      >
        {/* Hero Trio & Title */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-18 items-end justify-center gap-4 pt-3">
            <motion.div
              animate={{ y: [0, -3.5, 0] }}
              transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
              className="-rotate-4"
            >
              <CrewmateBody
                color="teal"
                hat={isXmas ? 'elf_hat' : 'cap'}
                seed="hero-left"
                facing="right"
              />
            </motion.div>
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{
                repeat: Infinity,
                duration: 2.5,
                delay: 0.35,
                ease: 'easeInOut',
              }}
              className="scale-115 pb-1"
            >
              <CrewmateBody
                color="amber"
                hat={isXmas ? 'santa_hat' : 'crown'}
                seed="hero-center"
                facing="right"
              />
            </motion.div>
            <motion.div
              animate={{ y: [0, -3.5, 0] }}
              transition={{
                repeat: Infinity,
                duration: 3,
                delay: 0.65,
                ease: 'easeInOut',
              }}
              className="rotate-4"
            >
              <CrewmateBody
                color="violet"
                hat={isXmas ? 'reindeer_antlers' : 'bow'}
                seed="hero-right"
                facing="left"
              />
            </motion.div>
          </div>

          <h1 className="text-[28px] leading-tight font-black tracking-tight text-stone-900 sm:text-3xl">
            揪朋友，開一局！
          </h1>
        </div>

        {/* Invite Banner when opened via share link */}
        {initialRoomCode && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
            <Link2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              已帶入邀請房號{' '}
              <code className="rounded bg-emerald-200/80 px-1.5 py-0.5 font-mono text-xs font-black text-emerald-950">
                {initialRoomCode}
              </code>
              ，輸入暱稱即可加入！
            </span>
          </div>
        )}

        {/* Nickname Input */}
        <div className="mt-5">
          <label
            htmlFor="lobby-nickname"
            className="mb-1.5 block text-xs font-black text-stone-900"
          >
            暱稱
          </label>
          <input
            id="lobby-nickname"
            type="text"
            maxLength={14}
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="朋友怎麼叫你？"
            className="w-full rounded-2xl border border-stone-200 bg-stone-50/40 px-4 py-3 text-sm font-bold text-stone-900 outline-none transition placeholder:font-medium placeholder:text-stone-400 focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
          />
        </div>

        {/* Join Room Row */}
        <form onSubmit={handleJoinSubmit} className="mt-3 flex items-stretch gap-2.5">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            value={joinCode}
            onChange={(e) =>
              setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))
            }
            placeholder="4 位房號"
            className="min-w-0 flex-1 rounded-2xl border border-stone-200 bg-stone-50/40 px-4 py-3 text-center font-mono text-base font-black tracking-[0.22em] text-stone-900 outline-none transition placeholder:font-sans placeholder:text-sm placeholder:font-semibold placeholder:tracking-normal placeholder:text-stone-400 focus:border-stone-800 focus:bg-white focus:ring-2 focus:ring-stone-200/70"
          />
          <button
            type="submit"
            disabled={!joinReady}
            className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-5 py-3 text-sm font-black text-white shadow-xs transition active:scale-95 disabled:cursor-not-allowed ${
              joinReady
                ? 'bg-stone-900 hover:bg-stone-800'
                : 'bg-stone-400/80'
            }`}
          >
            <span>加入</span>
            <ArrowRight className="h-4 w-4 stroke-[2.5]" />
          </button>
        </form>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-stone-200/80" />
          <span className="text-xs font-extrabold text-stone-500">或自己開房</span>
          <div className="h-px flex-1 bg-stone-200/80" />
        </div>

        {/* Selected Game Card (opens bottom sheet) */}
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setPickerOpen(true);
          }}
          className="group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-stone-200/90 bg-white p-3 text-left shadow-xs transition hover:border-rose-300 hover:shadow-sm active:scale-[0.99]"
        >
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${selectedVisual.gradient}`}
          >
            {selectedVisual.renderIcon()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-black text-stone-900 sm:text-[15px]">
                {selectedGame.title}
              </span>
              {selectedGame.beta && (
                <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-black tracking-wide text-amber-800 ring-1 ring-amber-300/70">
                  BETA
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] font-medium leading-snug text-stone-500 sm:text-xs">
              {selectedVisual.tagline}・{selectedGame.durationLabel}
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 pr-0.5 text-xs font-black text-rose-600 transition group-hover:translate-x-0.5">
            換遊戲
            <ChevronRight className="h-3.5 w-3.5 stroke-[2.8]" />
          </span>
        </button>

        {/* Primary Create Room Button */}
        <button
          type="button"
          onClick={handleCreateClick}
          disabled={loading}
          className={`mt-3.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-black text-white shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60 sm:text-[15px] ${
            isXmas
              ? 'bg-gradient-to-r from-rose-600 to-emerald-600 shadow-emerald-900/20'
              : 'bg-rose-600 shadow-rose-500/25 hover:bg-rose-700'
          }`}
        >
          <Plus className="h-4 w-4 stroke-[3]" />
          <span>開一間「{selectedGame.title}」</span>
        </button>

        {/* Collapsible Max Players Accordion */}
        <div className="mt-3 overflow-hidden rounded-2xl bg-stone-100/85 transition">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setCapacityOpen((prev) => !prev);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left transition hover:bg-stone-100"
          >
            <span className="text-xs font-extrabold text-stone-800 tabular-nums">
              人數上限：{maxPlayers} 人
            </span>
            <ChevronDown
              className={`h-4 w-4 text-stone-500 transition-transform duration-200 ${
                capacityOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <AnimatePresence initial={false}>
            {capacityOpen && (
              <motion.div
                key="capacity-slider"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="border-t border-stone-200/70 px-4 pt-3 pb-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3 text-rose-500" />
                      同時決定大廳椅子數量
                    </span>
                    <span className="font-black text-rose-600 tabular-nums">
                      {maxPlayers} 張椅子
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={30}
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full accent-rose-600"
                  />
                  <div className="mt-0.5 flex justify-between text-[10px] font-semibold text-stone-400">
                    <span>2 人</span>
                    <span>16 人</span>
                    <span>30 人</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Local Mode Notice */}
        {isLocalMode && (
          <p className="mt-4 text-center text-[11px] font-bold text-amber-700">
            目前是本機模式，只能在這個瀏覽器的分頁間連線
          </p>
        )}
      </motion.div>

      {/* Bottom Version Footer */}
      {versionFooter}

      {/* Game Selector Bottom Sheet / Modal */}
      <AnimatePresence>
        {pickerOpen && (
          <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
              key="picker-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setPickerOpen(false)}
              className="absolute inset-0 bg-stone-950/35 backdrop-blur-[1px]"
            />

            <motion.div
              key="picker-sheet"
              initial={{ y: '100%', opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.9 }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              role="dialog"
              aria-modal="true"
              aria-label="選擇遊戲"
              className="relative z-10 w-full max-w-[440px] rounded-t-[28px] bg-white px-5 pt-5 pb-6 shadow-2xl sm:rounded-[28px] sm:p-6"
              style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-black text-stone-900 sm:text-lg">
                  選擇遊戲
                </h2>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  aria-label="關閉"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3">
                {GAME_REGISTRY.map((game) => {
                  const isAvailable = game.status === 'available';
                  const isSelected = selectedGameId === game.id;
                  const visual = getGameVisual(game);
                  return (
                    <button
                      key={game.id}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => {
                        if (!isAvailable) return;
                        sfx.click();
                        setSelectedGameId(game.id);
                        setPickerOpen(false);
                      }}
                      className={`flex w-full items-center gap-3.5 rounded-2xl border-2 p-3.5 text-left transition ${
                        isAvailable
                          ? isSelected
                            ? 'cursor-pointer border-rose-500 bg-rose-50/25 shadow-xs'
                            : 'cursor-pointer border-stone-200 bg-white hover:border-rose-300'
                          : 'cursor-not-allowed border-dashed border-stone-200 bg-stone-50/70 opacity-60'
                      }`}
                    >
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${visual.gradient}`}
                      >
                        {visual.renderIcon()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-black text-stone-900 sm:text-[15px]">
                            {game.title}
                          </span>
                          {game.beta && (
                            <span className="inline-flex shrink-0 items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-black tracking-wide text-amber-800 ring-1 ring-amber-300/70">
                              BETA
                            </span>
                          )}
                          {!isAvailable && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                              <Lock className="h-2.5 w-2.5" /> 規劃中
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-stone-500">
                          {visual.tagline}
                        </div>
                        <div className="mt-0.5 text-[11px] font-medium text-stone-400">
                          {visual.playerRangeLabel}・{game.durationLabel}
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="h-5 w-5 shrink-0 stroke-[2.6] text-rose-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
