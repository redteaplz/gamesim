import React, { Suspense, useMemo, useState } from 'react';
import { Crown, Eye, Users, X } from 'lucide-react';
import {
  LazyDrawGuessTabletopView,
  LazyDrawGuessView,
  LazyMusicQuizView,
  LazyNightOfTheNinjaTabletopView,
  LazyNightOfTheNinjaView,
  LazyOneNightWerewolfTabletopView,
  LazyOneNightWerewolfView,
  LazyQuickQuizView,
  LazyTakeFiveTabletopView,
  LazyTakeFiveView,
  LazyTimeBombTabletopView,
  LazyTimeBombView,
} from '../platform/gameLazyViews';
import { getGameMeta } from '../platform/gameRegistry';
import type { AppThemeId } from '../platform/theme';
import type { PlayerState, RoomAdapter, RoomData } from '../platform/types';
import type { MusicTrack } from '../games/music-quiz/types';
import type { QuizQuestion } from '../games/quick-quiz/types';
import { CrewmateBody } from './CrewmateAvatar';

interface GameSpectatorModalProps {
  open: boolean;
  onClose: () => void;
  /** Game-scoped room (players filtered to playingPlayerIds) */
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  customQuestions?: QuizQuestion[] | null;
  musicTracks?: MusicTrack[] | null;
  theme?: AppThemeId;
}

/**
 * Full-screen read-only spectator viewer that renders the ACTUAL game view for any
 * active game and lets New Year plaza spectators switch freely between players'
 * perspectives (including private hands/roles/intel when allowed by RTDB rules).
 *
 * Strictly read-only: host loops and all write actions stay disabled via `readOnly`.
 */
export const GameSpectatorModal: React.FC<GameSpectatorModalProps> = ({
  open,
  onClose,
  room,
  currentUserId,
  adapter,
  customQuestions = null,
  musicTracks = null,
  theme = 'default',
}) => {
  const gameId = room.meta.gameId;
  const gameMeta = getGameMeta(gameId);
  const status = room.meta.status;
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  const gamePlayers = useMemo<PlayerState[]>(() => {
    const raw = Object.values(room.players || {}).filter(
      (p): p is PlayerState => Boolean(p && typeof p.id === 'string' && p.id)
    );
    return raw.sort((a, b) => {
      if (a.id === room.meta.hostId) return -1;
      if (b.id === room.meta.hostId) return 1;
      if ((a.joinedAt || 0) !== (b.joinedAt || 0)) {
        return (a.joinedAt || 0) - (b.joinedAt || 0);
      }
      return a.id.localeCompare(b.id);
    });
  }, [room.players, room.meta.hostId]);

  const effectiveUid = useMemo(() => {
    if (selectedUid && gamePlayers.some((p) => p.id === selectedUid)) {
      return selectedUid;
    }
    return gamePlayers[0]?.id ?? currentUserId;
  }, [selectedUid, gamePlayers, currentUserId]);

  const activePlayer = gamePlayers.find((p) => p.id === effectiveUid) ?? null;

  // Optional live status badge shown next to a player chip in the perspective bar
  const getPerspectiveBadge = (uid: string): string | null => {
    const st = (room.state ?? null) as Record<string, unknown> | null;
    if (!st) return null;
    if (gameId === 'draw-and-guess' && st.drawerId === uid) return '畫家';
    if (gameId === 'music-quiz' && st.pickerId === uid) return '出題';
    if (gameId === 'time-bomb' && st.activeCutterId === uid) return '剪線';
    if (gameId === 'take-five' && st.pendingChooserUid === uid) return '選列';
    return null;
  };

  if (!open) return null;

  const noopAsync = async () => {};

  const renderActualGameView = () => {
    if (status === 'waiting' || !room.state) {
      return (
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-8 text-center text-sm font-bold text-stone-600">
          目前沒有正在進行的對局。
        </div>
      );
    }

    const viewKey = `${gameId}:${effectiveUid}`;
    const fallback = (
      <div className="rounded-2xl border border-stone-200 bg-stone-900 p-8 text-center text-sm font-bold text-amber-100">
        正在載入 {gameMeta.icon} {gameMeta.title} 的即時畫面...
      </div>
    );

    const viewNode = (() => {
      switch (gameId) {
        case 'take-five': {
          const View =
            theme === 'tabletop' ? LazyTakeFiveTabletopView : LazyTakeFiveView;
          return (
            <View
              key={viewKey}
              room={room}
              currentUserId={effectiveUid}
              adapter={adapter}
              onBackToLobby={onClose}
              readOnly
            />
          );
        }
        case 'one-night-werewolf': {
          const View =
            theme === 'tabletop'
              ? LazyOneNightWerewolfTabletopView
              : LazyOneNightWerewolfView;
          return (
            <View
              key={viewKey}
              room={room}
              currentUserId={effectiveUid}
              adapter={adapter}
              onBackToLobby={onClose}
              readOnly
            />
          );
        }
        case 'time-bomb': {
          const View =
            theme === 'tabletop' ? LazyTimeBombTabletopView : LazyTimeBombView;
          return (
            <View
              key={viewKey}
              room={room}
              currentUserId={effectiveUid}
              adapter={adapter}
              onBackToLobby={onClose}
              readOnly
            />
          );
        }
        case 'night-of-the-ninja': {
          const View =
            theme === 'tabletop'
              ? LazyNightOfTheNinjaTabletopView
              : LazyNightOfTheNinjaView;
          return (
            <View
              key={viewKey}
              room={room}
              currentUserId={effectiveUid}
              adapter={adapter}
              onBackToLobby={onClose}
              readOnly
            />
          );
        }
        case 'draw-and-guess': {
          const View =
            theme === 'tabletop' ? LazyDrawGuessTabletopView : LazyDrawGuessView;
          return (
            <View
              key={viewKey}
              room={room}
              currentUserId={effectiveUid}
              adapter={adapter}
              onBackToLobby={noopAsync}
              onLeave={async () => onClose()}
              readOnly
            />
          );
        }
        case 'music-quiz':
          return (
            <LazyMusicQuizView
              key={viewKey}
              room={room}
              currentUserId={effectiveUid}
              tracks={musicTracks}
              adapter={adapter}
              onBackToLobby={onClose}
              theme={theme}
              readOnly
            />
          );
        default:
          return (
            <LazyQuickQuizView
              key={viewKey}
              room={room}
              currentUserId={effectiveUid}
              customQuestions={customQuestions}
              adapter={adapter}
              onBackToLobby={onClose}
              theme={theme}
              readOnly
            />
          );
      }
    })();

    return <Suspense fallback={fallback}>{viewNode}</Suspense>;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[140] flex items-center justify-center bg-stone-950/75 p-2 backdrop-blur-sm sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-amber-300/50 bg-stone-100 shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-3.5 py-2.5 text-white sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-stone-950">
              <Eye className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-black">
                觀察者模式 — {gameMeta.icon} {gameMeta.title}
                {activePlayer && (
                  <span className="ml-2 rounded-full bg-sky-400/20 px-2 py-0.5 text-[10px] font-black text-sky-200">
                    視角：{activePlayer.name}
                  </span>
                )}
              </div>
              <div className="truncate text-[10px] font-bold text-stone-300">
                直接顯示實際遊戲畫面（唯讀，不會觸發任何操作或房主流程）
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-black text-white transition hover:bg-white/25"
          >
            <X className="h-3.5 w-3.5" />
            返回廣場
          </button>
        </div>

        {/* Perspective Switcher Bar */}
        {gamePlayers.length > 0 && status !== 'waiting' && (
          <div className="flex shrink-0 items-center gap-2 overflow-x-auto overflow-y-hidden border-b border-stone-200 bg-white px-3 py-2 sm:px-4">
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-black text-stone-500">
              <Users className="h-3.5 w-3.5" />
              切換視角：
            </span>
            {gamePlayers.map((p) => {
              const active = p.id === effectiveUid;
              const badge = getPerspectiveBadge(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedUid(p.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-black transition active:scale-95 ${
                    active
                      ? 'border-amber-500 bg-amber-400 text-stone-950 shadow-sm'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-300 hover:bg-amber-50'
                  }`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full">
                    <span className="scale-[0.72]">
                      <CrewmateBody color={p.color} hat={p.hat} seed={p.id} compact />
                    </span>
                  </span>
                  <span className="max-w-[84px] truncate">{p.name}</span>
                  {p.id === room.meta.hostId && (
                    <Crown
                      className={`h-3 w-3 shrink-0 ${
                        active ? 'text-stone-900' : 'text-amber-500'
                      }`}
                    />
                  )}
                  {p.isBot && (
                    <span className="rounded-full bg-black/10 px-1 text-[9px] font-black">
                      BOT
                    </span>
                  )}
                  {badge && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                        active
                          ? 'bg-stone-900 text-amber-300'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Actual Game Screen */}
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5 sm:p-4">
          {renderActualGameView()}
        </div>
      </div>
    </div>
  );
};
