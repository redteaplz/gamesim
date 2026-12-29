import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Eye, Timer, Trophy, X } from 'lucide-react';
import { getGameMeta } from '../platform/gameRegistry';
import type { RoomAdapter, RoomData } from '../platform/types';
import { CrewmateBody } from './CrewmateAvatar';
import type { TimeBombGameState } from '../games/time-bomb/types';

const LazyOneNightWerewolfView = lazy(() =>
  import('../games/one-night-werewolf/OneNightWerewolfView').then((m) => ({
    default: m.OneNightWerewolfView,
  }))
);
const LazyTakeFiveView = lazy(() =>
  import('../games/take-five/TakeFiveView').then((m) => ({
    default: m.TakeFiveView,
  }))
);
const LazyDrawCanvas = lazy(() =>
  import('../games/draw-and-guess/DrawCanvas').then((m) => ({
    default: m.DrawCanvas,
  }))
);
import type { NinjaGameState } from '../games/night-of-the-ninja/types';
import type { DrawGuessGameState, DrawStroke } from '../games/draw-and-guess/types';
import type { MusicGameState } from '../games/music-quiz/types';
import {
  ensureQuestionBanksLoaded,
  resolveQuestionById,
  resolveSelectedBankIds,
} from '../games/quick-quiz/questionBanks';
import type { QuizGameState, QuizQuestion } from '../games/quick-quiz/types';

interface GameSpectatorModalProps {
  open: boolean;
  onClose: () => void;
  /** Game-scoped room (players filtered to playingPlayerIds) */
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  customQuestions?: QuizQuestion[] | null;
}

/**
 * Strictly read-only live spectator viewer for New Year plaza players who stayed behind
 * while others play a game. Displays ONLY public state (never subscribes to privateStates
 * or exposes secret hands/roles!).
 */
export const GameSpectatorModal: React.FC<GameSpectatorModalProps> = ({
  open,
  onClose,
  room,
  currentUserId,
  adapter,
  customQuestions = null,
}) => {
  const gameId = room.meta.gameId;
  const gameMeta = getGameMeta(gameId);
  const status = room.meta.status;
  const [drawStrokes, setDrawStrokes] = useState<DrawStroke[]>([]);
  const [, setQuizBanksTick] = useState(0);

  useEffect(() => {
    if (!open || gameId !== 'quick-quiz') return;
    const settings = (room.meta.settings ?? {}) as { bankId?: string; bankIds?: string[] };
    const bankIds = resolveSelectedBankIds(settings);
    let cancelled = false;
    void ensureQuestionBanksLoaded(bankIds).then(() => {
      if (!cancelled) setQuizBanksTick((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [open, gameId, room.meta.settings]);

  const canSubDraw = open && gameId === 'draw-and-guess' && Boolean(adapter.subscribeDrawStrokes);
  useEffect(() => {
    if (!canSubDraw || !adapter.subscribeDrawStrokes) return;
    return adapter.subscribeDrawStrokes(room.meta.code, (map) => {
      if (!map) {
        setDrawStrokes([]);
        return;
      }
      const list = Object.values(map)
        .filter((s) => Boolean(s && typeof s.id === 'string' && Array.isArray(s.points)))
        .map((s) => s as unknown as DrawStroke)
        .sort((a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0));
      setDrawStrokes(list);
    });
  }, [canSubDraw, adapter, room.meta.code]);

  const rankedPlayers = useMemo(() => {
    return Object.values(room.players || {})
      .filter(Boolean)
      .sort((a, b) => (b.score || 0) - (a.score || 0));
  }, [room.players]);

  if (!open) return null;

  const renderContent = () => {
    if (status === 'waiting' || !room.state) {
      return (
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6 text-center text-sm font-bold text-stone-600">
          目前沒有正在進行的對局。
        </div>
      );
    }

    if (gameId === 'take-five') {
      return (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-amber-300/40 bg-emerald-950 p-6 text-center text-xs font-bold text-amber-100">
              正在載入牛頭王牌桌...
            </div>
          }
        >
          <LazyTakeFiveView
            room={room}
            currentUserId={currentUserId}
            adapter={adapter}
            onBackToLobby={onClose}
            readOnly
          />
        </Suspense>
      );
    }

    if (gameId === 'one-night-werewolf') {
      return (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-indigo-300/30 bg-slate-950 p-6 text-center text-xs font-bold text-indigo-100">
              正在載入狼人盤面...
            </div>
          }
        >
          <LazyOneNightWerewolfView
            room={room}
            currentUserId={currentUserId}
            adapter={adapter}
            onBackToLobby={onClose}
            readOnly
          />
        </Suspense>
      );
    }

    if (gameId === 'time-bomb') {
      const tb = room.state as unknown as TimeBombGameState;
      return (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-950 p-4 text-emerald-50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-black">
              🧨 第 {tb.round}/{tb.maxRounds} 回合（{tb.phase === 'finished' ? '已結束' : '推理剪線中'}）
            </span>
            <span className="rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-xs font-black text-emerald-200">
              解除線 {tb.defuseFound}/{tb.defuseTotal}
            </span>
          </div>
          {tb.winnerTeam && (
            <div className="rounded-xl border border-amber-300/60 bg-amber-400/20 p-2.5 text-center text-xs font-black text-amber-200">
              🏆 {tb.winnerTeam === 'defuser' ? '拆彈小組獲勝！' : '爆破客獲勝！'}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {tb.playerOrder.map((pid) => {
              const p = tb.players[pid];
              if (!p) return null;
              const isCutter = tb.phase !== 'finished' && tb.activeCutterId === pid;
              return (
                <div
                  key={pid}
                  className={`rounded-xl border p-2.5 ${
                    isCutter ? 'border-amber-300 bg-amber-500/15' : 'border-white/15 bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 shrink-0">
                      <CrewmateBody color={p.color} hat={p.hat} seed={p.id} compact />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-black">
                        {p.name} {isCutter ? '✂️' : ''}
                      </div>
                      {tb.phase === 'finished' && p.revealedRole && (
                        <div className="text-[10px] font-bold text-amber-300">
                          {p.revealedRole === 'defuser' ? '🛡️ 拆彈小組' : '💣 爆破客'}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {p.slots.map((s, idx) => (
                      <span
                        key={idx}
                        className={`inline-flex h-7 w-6 items-center justify-center rounded-md border text-xs font-black ${
                          s.revealed === 'defuse'
                            ? 'border-sky-300 bg-sky-500/35 text-sky-100'
                            : s.revealed === 'bomb'
                              ? 'border-rose-300 bg-rose-600/50 text-white'
                              : s.revealed === 'safe'
                                ? 'border-stone-400 bg-stone-600/50 text-stone-200'
                                : 'border-white/25 bg-black/35 text-white/50'
                        }`}
                      >
                        {s.revealed === 'defuse'
                          ? '藍'
                          : s.revealed === 'bomb'
                            ? '💣'
                            : s.revealed === 'safe'
                              ? '安'
                              : '?'}
                      </span>
                    ))}
                  </div>
                  {p.claim?.text && (
                    <div className="mt-1.5 truncate rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-bold text-emerald-100">
                      「{p.claim.text}」
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (gameId === 'night-of-the-ninja') {
      const nj = room.state as unknown as NinjaGameState;
      const order = nj.playerOrder || Object.keys(nj.players || {});
      const phaseLabel =
        nj.phase === 'finished'
          ? '已結束'
          : nj.phase === 'draft_1' || nj.phase === 'draft_2'
            ? '輪抽選牌中'
            : nj.phase === 'round_reveal'
              ? '回合結算'
              : '行動結算中';
      return (
        <div className="space-y-3 rounded-2xl border border-indigo-300/40 bg-indigo-950 p-4 text-indigo-50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-black">
              🥷 第 {nj.round} 輪（{phaseLabel}）
            </span>
            <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-black text-amber-200">
              目標 {nj.targetScore} 分
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {order.map((pid) => {
              const p = nj.players?.[pid];
              if (!p) return null;
              return (
                <div
                  key={pid}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                    p.alive ? 'border-white/15 bg-white/5' : 'border-rose-400/30 bg-rose-950/35 opacity-75'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="h-7 w-7 shrink-0">
                      <CrewmateBody color={p.color} hat={p.hat} seed={p.id} compact />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-black">{p.name}</div>
                      <div className="text-[10px] font-bold text-indigo-200">
                        {p.alive ? '存活' : '💀 已倒下'}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-black text-amber-200">
                    {nj.phase === 'finished' && typeof p.finalScore === 'number'
                      ? `${p.finalScore} 分`
                      : `${p.tokenCount ?? 0} 枚`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (gameId === 'draw-and-guess') {
      const dg = room.state as unknown as DrawGuessGameState;
      const drawerName = dg.drawerId ? room.players?.[dg.drawerId]?.name : '';
      return (
        <div className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-stone-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-black">
              🎨 第 {(dg.roundIndex ?? 0) + 1}/{dg.totalRounds ?? 0} 輪
            </span>
            <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-xs font-black text-white">
              畫家：{drawerName || '選題中'}
            </span>
          </div>
          {dg.revealedHint && (
            <div className="rounded-xl border border-sky-200 bg-white px-3 py-2 text-center text-sm font-black tracking-widest text-sky-900">
              提示：{dg.revealedHint}
            </div>
          )}
          <div className="overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-inner">
            <Suspense
              fallback={
                <div className="flex h-48 items-center justify-center text-xs font-bold text-sky-700">
                  正在載入畫板...
                </div>
              }
            >
              <LazyDrawCanvas
                canDraw={false}
                strokes={canSubDraw ? drawStrokes : []}
                drawVersion={dg.drawVersion ?? 0}
                currentUserId={currentUserId}
                onEmitStroke={() => {}}
                onUndo={() => {}}
                onClear={() => {}}
              />
            </Suspense>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {rankedPlayers.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-2"
              >
                <span className="truncate text-xs font-black">
                  #{idx + 1} {p.name}
                </span>
                <span className="text-xs font-black text-sky-700 tabular-nums">{p.score || 0}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (gameId === 'music-quiz') {
      const ms = room.state as unknown as MusicGameState;
      const pickerName = ms.pickerId ? room.players?.[ms.pickerId]?.name : null;
      return (
        <div className="space-y-3 rounded-2xl border border-violet-200 bg-violet-50/70 p-4 text-stone-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-black">
              🎵 {ms.mode === 'versus' ? '互相出題模式' : `第 ${ms.roundIndex + 1}/${ms.totalRounds} 首`}
            </span>
            <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-black text-white">
              {ms.phase === 'picking'
                ? `${pickerName || '出題者'} 挑歌中`
                : ms.phase === 'reveal'
                  ? '揭曉答案'
                  : '搶答猜歌中'}
            </span>
          </div>
          {ms.phase === 'reveal' && ms.currentTrack?.trackName && (
            <div className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-center text-xs font-black text-violet-900">
              正確歌曲：{ms.currentTrack.trackName}
              {ms.currentTrack.artistName ? ` — ${ms.currentTrack.artistName}` : ''}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {rankedPlayers.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-2"
              >
                <span className="truncate text-xs font-black">
                  #{idx + 1} {p.name}
                </span>
                <span className="text-xs font-black text-violet-700 tabular-nums">{p.score || 0}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // Default: Quick Quiz live public status
    const qz = room.state as unknown as QuizGameState;
    const roundActions = (room.actions?.[`r${qz.roundIndex}`] as Record<string, unknown> | undefined) ?? {};
    const answeredCount = Object.keys(roundActions).length;
    const activeQuestion =
      qz.currentQuestion ??
      (qz.questionId ? resolveQuestionById(qz.questionId, customQuestions) : null);
    return (
      <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-stone-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-black">
            ⚡ 第 {qz.roundIndex + 1}/{qz.totalRounds} 題（{qz.phase === 'reveal' ? '公佈答案' : '作答中'}）
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-black text-white">
            <Timer className="h-3 w-3" /> 已答 {answeredCount}/{rankedPlayers.length}
          </span>
        </div>
        {activeQuestion && (
          <div className="rounded-xl border border-rose-200 bg-white p-3">
            <div className="text-sm font-black text-stone-900">{activeQuestion.prompt}</div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {activeQuestion.options.map((opt, idx) => {
                const isCorrect = qz.phase === 'reveal' && qz.lastCorrectIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                      isCorrect
                        ? 'border-emerald-400 bg-emerald-100 text-emerald-900'
                        : 'border-stone-200 bg-stone-50 text-stone-700'
                    }`}
                  >
                    {['A', 'B', 'C', 'D'][idx]}. {opt}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {rankedPlayers.map((p, idx) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-2"
            >
              <span className="flex min-w-0 items-center gap-1 truncate text-xs font-black">
                {idx === 0 && <Trophy className="h-3 w-3 shrink-0 text-amber-500" />}
                <span className="truncate">#{idx + 1} {p.name}</span>
              </span>
              <span className="text-xs font-black text-rose-600 tabular-nums">{p.score || 0}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[140] flex items-center justify-center bg-stone-950/70 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-amber-300/50 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 bg-stone-900 px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-stone-950">
              <Eye className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-black">
                觀察者模式 — {gameMeta.icon} {gameMeta.title}
              </div>
              <div className="text-[10px] font-bold text-stone-300">
                即時觀看公開對局進度（僅顯示公開資訊，不會洩漏隱藏身分或手牌）
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-black text-white hover:bg-white/25"
          >
            <X className="h-3.5 w-3.5" />
            返回廣場
          </button>
        </div>
        <div className="overflow-y-auto p-3 sm:p-4">{renderContent()}</div>
      </div>
    </div>
  );
};
