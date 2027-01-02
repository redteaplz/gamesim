import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Home,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { CrewmateBadge } from '../../components/CrewmateAvatar';
import { LobbyRoomStage } from '../../components/LobbyRoomStage';
import {
  buildHistoryEntryFromRoom,
  buildHistoryId,
  buildHistoryPlayersMap,
} from '../../platform/gameHistory';
import {
  buildReturnToWaitingPlayersPatch,
  buildTop3PlazaPtsPatch,
} from '../../platform/plazaRewards';
import type { PlayerState, RoomAdapter, RoomData } from '../../platform/types';
import { formatScore, formatSeconds, sfx } from '../../platform/utils';
import {
  buildMultiBankQuestionIds,
  buildPcshBank,
  CUSTOM_BANK_ID,
  ensureQuestionBanksLoaded,
  formatSelectedBankNames,
  MIXED_BANK_ID,
  resolveQuestionById,
  resolveQuestionsFromSettings,
  resolveSelectedBankIds,
  shuffleIds,
} from './questionBanks';
import {
  getQuestionDifficulty,
  QUIZ_DIFFICULTY_META,
  resolveSelectedDifficulties,
} from './difficulty';
import { evaluateRound } from './scoring';
import type {
  QuizAnswerAction,
  QuizGameState,
  QuizQuestion,
  QuizSettings,
  SanitizedQuizQuestion,
} from './types';

interface QuickQuizViewProps {
  room: RoomData;
  currentUserId: string;
  customQuestions: QuizQuestion[] | null;
  adapter: RoomAdapter;
  onBackToLobby: () => void;
  onReturnToRoom?: () => void;
  hideStage?: boolean;
  topBarTarget?: HTMLElement | null;
  onRemainingSecChange?: (sec: number | undefined) => void;
  onRegisterNextAction?: (fn: (() => void) | null) => void;
  secretBankQuestions?: QuizQuestion[] | null;
  secretBankEnabled?: boolean;
  hostQuestionOrder?: string[];
  onHostQuestionOrderChange?: (ids: string[]) => void;
  readOnly?: boolean;
  theme?: import('../../platform/theme').AppThemeId;
}

const OPTION_STYLES = [
  {
    label: 'A',
    base: 'bg-rose-50 border-rose-200 hover:border-rose-400 hover:bg-rose-100/70 text-rose-950',
    badge: 'bg-rose-500 text-white',
    bar: 'bg-rose-500',
  },
  {
    label: 'B',
    base: 'bg-amber-50 border-amber-200 hover:border-amber-400 hover:bg-amber-100/70 text-amber-950',
    badge: 'bg-amber-500 text-white',
    bar: 'bg-amber-500',
  },
  {
    label: 'C',
    base: 'bg-sky-50 border-sky-200 hover:border-sky-400 hover:bg-sky-100/70 text-sky-950',
    badge: 'bg-sky-500 text-white',
    bar: 'bg-sky-500',
  },
  {
    label: 'D',
    base: 'bg-emerald-50 border-emerald-200 hover:border-emerald-400 hover:bg-emerald-100/70 text-emerald-950',
    badge: 'bg-emerald-500 text-white',
    bar: 'bg-emerald-500',
  },
] as const;

export const QuickQuizView: React.FC<QuickQuizViewProps> = ({
  room,
  currentUserId,
  customQuestions,
  adapter,
  onBackToLobby,
  onReturnToRoom,
  hideStage = false,
  topBarTarget = null,
  onRemainingSecChange,
  onRegisterNextAction,
  secretBankQuestions = null,
  secretBankEnabled = false,
  hostQuestionOrder,
  onHostQuestionOrderChange,
  readOnly = false,
  theme = 'default',
}) => {
  const isHost = !readOnly && room.meta.hostId === currentUserId;
  const isStrictHost = Boolean(room.meta.strictHost);
  const gameState = room.state as unknown as QuizGameState | null;
  const settings = room.meta.settings as unknown as QuizSettings;
  const players = useMemo(
    () =>
      Object.values(room.players || {}).filter(
        (p): p is PlayerState => Boolean(p && typeof p.id === 'string' && p.id)
      ),
    [room.players]
  );
  const mergedExtraQuestions = useMemo(() => {
    const map = new Map<string, QuizQuestion>();
    for (const q of customQuestions || []) map.set(q.id, q);
    if (isHost && secretBankQuestions) {
      for (const q of secretBankQuestions) map.set(q.id, q);
    }
    return map.size > 0 ? Array.from(map.values()) : null;
  }, [customQuestions, isHost, secretBankQuestions]);
  const extraBanks = useMemo(() => {
    const pcsh = buildPcshBank(
      isHost && secretBankQuestions && secretBankQuestions.length > 0
        ? secretBankQuestions
        : customQuestions
    );
    return pcsh ? [pcsh] : [];
  }, [isHost, secretBankQuestions, customQuestions]);
  const useSecret = Boolean(
    isHost &&
      secretBankEnabled &&
      secretBankQuestions &&
      secretBankQuestions.length > 0 &&
      !resolveSelectedBankIds(settings, extraBanks).includes('pcsh')
  );
  const [banksTick, setBanksTick] = useState(0);
  useEffect(() => {
    const ids = resolveSelectedBankIds(settings, extraBanks);
    let cancelled = false;
    void ensureQuestionBanksLoaded(ids).then(() => {
      if (!cancelled) setBanksTick((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [settings, extraBanks]);

  const resolvedAllQuestions = useMemo(
    () => {
      void banksTick;
      return resolveQuestionsFromSettings(settings, mergedExtraQuestions);
    },
    [settings, mergedExtraQuestions, banksTick]
  );

  // Authoritative copy with correctIndex & explanation (used by host for scoring/reveal)
  const fullQuestion = useMemo<QuizQuestion | null>(() => {
    void banksTick;
    if (!gameState) return null;
    const hostQId =
      isHost && isStrictHost && hostQuestionOrder?.[gameState.roundIndex]
        ? hostQuestionOrder[gameState.roundIndex]
        : gameState.questionId;
    if (hostQId) {
      const byId = resolveQuestionById(hostQId, mergedExtraQuestions);
      if (byId) return byId;
    }
    if (
      gameState.currentQuestion &&
      'correctIndex' in gameState.currentQuestion &&
      typeof gameState.currentQuestion.correctIndex === 'number'
    ) {
      return gameState.currentQuestion;
    }
    if (isStrictHost) return null;
    return resolvedAllQuestions[gameState.roundIndex] || null;
  }, [
    gameState,
    isHost,
    isStrictHost,
    hostQuestionOrder,
    mergedExtraQuestions,
    resolvedAllQuestions,
    banksTick,
  ]);

  // Display question (prefers sanitized currentQuestion so guests never receive answers early)
  const currentQuestion = useMemo<SanitizedQuizQuestion | QuizQuestion | null>(() => {
    void banksTick;
    if (!gameState) return null;
    if (gameState.currentQuestion) return gameState.currentQuestion;
    if (fullQuestion) return fullQuestion;
    if (gameState.questionId) {
      const byId = resolveQuestionById(gameState.questionId, mergedExtraQuestions);
      if (byId) return byId;
    }
    return isStrictHost ? null : resolvedAllQuestions[gameState.roundIndex] || null;
  }, [gameState, fullQuestion, mergedExtraQuestions, isStrictHost, resolvedAllQuestions, banksTick]);

  const [now, setNow] = useState(() => adapter.getServerNow());
  const [autoNextRemainSec, setAutoNextRemainSec] = useState<number>(3);
  const [localChoice, setLocalChoice] = useState<{
    roundIndex: number;
    optionIndex: number;
    elapsedMs: number;
  } | null>(null);
  const revealingRef = useRef(false);
  const submittingRef = useRef(false);
  const autoNextFiredRoundRef = useRef<number | null>(null);
  const lastSoundPhaseRef = useRef<string>('');
  const lastUrgentSecRef = useRef<number>(-1);
  const autoNextRound = settings.autoNextRound ?? true;

  const roundBucket = gameState ? `r${gameState.roundIndex}` : '';
  const roundActions = useMemo(
    () =>
      (roundBucket ? room.actions?.[roundBucket] : undefined) as
        | Record<string, QuizAnswerAction>
        | undefined,
    [room.actions, roundBucket]
  );

  const activePlayers = useMemo(() => {
    const online = players.filter((p) => p.online !== false);
    return online.length > 0 ? online : players;
  }, [players]);

  const myAction = roundActions?.[currentUserId];
  const myLocalChoice =
    localChoice && localChoice.roundIndex === gameState?.roundIndex
      ? localChoice
      : null;
  const hasLockedAnswer = Boolean(myAction || myLocalChoice);
  const answeredCount = roundActions ? Object.keys(roundActions).length : 0;
  const activeAnsweredCount = roundActions
    ? activePlayers.filter((p) => Boolean(roundActions[p.id])).length
    : 0;

  // High-frequency timer tick during question phase
  useEffect(() => {
    if (!gameState || gameState.phase !== 'question') return;
    const id = window.setInterval(() => {
      setNow(adapter.getServerNow());
    }, 100);
    return () => window.clearInterval(id);
  }, [gameState?.phase, gameState?.roundIndex, adapter]);

  const elapsedMs = gameState
    ? Math.max(0, now - gameState.roundStartedAt)
    : 0;
  const timeLimitMs = (gameState?.timeLimitSec || 30) * 1000;
  const remainingMs = Math.max(0, timeLimitMs - elapsedMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressPct = Math.max(
    0,
    Math.min(100, (remainingMs / timeLimitMs) * 100)
  );

  useEffect(() => {
    if (!onRemainingSecChange) return;
    if (gameState?.phase === 'question') {
      onRemainingSecChange(remainingSec);
    } else if (gameState?.phase === 'reveal' && autoNextRound) {
      onRemainingSecChange(Math.max(1, autoNextRemainSec));
    } else {
      onRemainingSecChange(undefined);
    }
  }, [onRemainingSecChange, gameState?.phase, remainingSec, autoNextRound, autoNextRemainSec]);

  // Reset revealing lock & local choice on new round
  useEffect(() => {
    revealingRef.current = false;
    submittingRef.current = false;
    lastUrgentSecRef.current = -1;
    if (gameState?.phase === 'question') {
      setLocalChoice(null);
    }
  }, [gameState?.roundIndex, gameState?.phase]);

  // Subtle tick in last 5 seconds
  useEffect(() => {
    if (!gameState || gameState.phase !== 'question') return;
    if (
      remainingSec <= 5 &&
      remainingSec > 0 &&
      remainingSec !== lastUrgentSecRef.current
    ) {
      lastUrgentSecRef.current = remainingSec;
      sfx.tickUrgent();
    }
  }, [remainingSec, gameState?.phase]);

  // Play reveal / podium sounds once per phase transition
  useEffect(() => {
    if (!gameState) return;
    const key = `${gameState.roundIndex}_${gameState.phase}`;
    if (key === lastSoundPhaseRef.current) return;
    lastSoundPhaseRef.current = key;

    if (gameState.phase === 'reveal') {
      const mine = gameState.lastRoundResults?.find(
        (r) => r.playerId === currentUserId
      );
      if (mine?.isCorrect) sfx.correct();
      else sfx.wrong();
    } else if (gameState.phase === 'podium') {
      sfx.fanfare();
    }
  }, [gameState, currentUserId]);

  // Single atomic multi-path write for reveal reading secret submissions & server timestamps
  const handleReveal = async () => {
    if (!isHost || !gameState || !fullQuestion || gameState.phase !== 'question')
      return;
    if (revealingRef.current) return;
    revealingRef.current = true;

    try {
      const secretSubs = await adapter.loadQuizSubmissions(
        room.meta.code,
        roundBucket
      );
      const mergedActions: Record<string, unknown> = {
        ...(roundActions || {}),
        ...secretSubs,
      };
      const { results, playerPatches } = evaluateRound(
        room.players,
        mergedActions,
        fullQuestion,
        gameState.timeLimitSec,
        gameState.roundStartedAt
      );

      const nextState: QuizGameState = {
        ...gameState,
        phase: 'reveal',
        lastRoundResults: results,
        lastCorrectIndex: fullQuestion.correctIndex,
        lastExplanation: fullQuestion.explanation || null,
      };

      const updates: Record<string, unknown> = {
        state: nextState,
      };
      for (const [pid, patch] of Object.entries(playerPatches)) {
        for (const [field, val] of Object.entries(patch)) {
          updates[`players/${pid}/${field}`] = val;
        }
      }

      await adapter.patchRoom(room.meta.code, updates);
    } catch (err) {
      revealingRef.current = false;
      console.warn('QuickQuiz reveal failed:', err);
    }
  };

  const handleRevealRef = useRef(handleReveal);
  useEffect(() => {
    handleRevealRef.current = handleReveal;
  });

  // Host auto-reveals when timer expires or all ONLINE players answered (ref prevents stale closure!)
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'question') return;
    const allAnswered =
      activePlayers.length > 0 && activeAnsweredCount >= activePlayers.length;
    const autoReveal = settings.autoRevealWhenAllAnswered ?? true;
    if (remainingMs <= 0 || (autoReveal && allAnswered)) {
      const delay = allAnswered && remainingMs > 0 ? 600 : 0;
      const t = window.setTimeout(() => {
        void handleRevealRef.current();
      }, delay);
      return () => window.clearTimeout(t);
    }
  }, [
    isHost,
    gameState?.phase,
    gameState?.roundIndex,
    fullQuestion?.id,
    banksTick,
    remainingMs <= 0,
    activeAnsweredCount,
    activePlayers.length,
    settings.autoRevealWhenAllAnswered,
  ]);

  // Simulate bot answers in local mode (run by host)
  useEffect(() => {
    if (!isHost || !gameState || !fullQuestion || gameState.phase !== 'question')
      return;
    const bots = players.filter((p) => p.isBot && !roundActions?.[p.id]);
    if (bots.length === 0) return;

    const timers = bots.map((bot) => {
      const maxDelay = Math.max(1500, Math.min(12000, timeLimitMs * 0.6));
      const delay = 1400 + Math.random() * maxDelay;
      return window.setTimeout(() => {
        const isSmart = Math.random() < 0.72;
        const optIdx = isSmart
          ? fullQuestion.correctIndex
          : Math.floor(Math.random() * 4);
        void adapter
          .submitQuizAnswer(room.meta.code, roundBucket, bot.id, optIdx)
          .catch(() => {});
      }, delay);
    });

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [isHost, gameState?.roundIndex, gameState?.phase, fullQuestion?.id]);

  const handleSelectOption = async (optionIndex: number) => {
    if (
      readOnly ||
      !gameState ||
      gameState.phase !== 'question' ||
      hasLockedAnswer ||
      submittingRef.current
    ) {
      return;
    }
    if (remainingMs <= 0) return;
    submittingRef.current = true;
    sfx.submit();
    const serverNow = adapter.getServerNow();
    const estElapsedMs = Math.min(
      timeLimitMs,
      Math.max(0, serverNow - gameState.roundStartedAt)
    );
    setLocalChoice({
      roundIndex: gameState.roundIndex,
      optionIndex,
      elapsedMs: estElapsedMs,
    });
    try {
      await adapter.submitQuizAnswer(
        room.meta.code,
        roundBucket,
        currentUserId,
        optionIndex
      );
    } catch {
      setLocalChoice(null);
      submittingRef.current = false;
    }
  };

  const nextingRef = useRef(false);

  // Single atomic multi-path write for next round + prune previous round's actions & secret submissions
  const handleNext = async () => {
    if (!isHost || !gameState || gameState.phase !== 'reveal') return;
    if (nextingRef.current) return;
    nextingRef.current = true;
    autoNextFiredRoundRef.current = gameState.roundIndex;
    try {
    const prevBucket = `r${gameState.roundIndex}`;
    const nextIdx = gameState.roundIndex + 1;
    const orderedIds =
      isStrictHost && hostQuestionOrder && hostQuestionOrder.length > 0
        ? hostQuestionOrder
        : settings.questionIds && settings.questionIds.length > 0
          ? settings.questionIds
          : resolvedAllQuestions.map((q) => q.id);

    await adapter.clearQuizSubmissions(room.meta.code, prevBucket);

    if (nextIdx >= gameState.totalRounds || !orderedIds[nextIdx]) {
      const podiumState: QuizGameState = {
        ...gameState,
        phase: 'podium',
      };
      await adapter.patchRoom(room.meta.code, {
        [`actions/${prevBucket}`]: null,
        'meta/status': 'finished',
        state: podiumState,
        ...buildTop3PlazaPtsPatch(players),
      });
      if (room.meta.historyId && adapter.updateHistory) {
        const endedAt = adapter.getServerNow();
        const playersMap = buildHistoryPlayersMap(players);
        void adapter
          .updateHistory(room.meta.historyId, {
            status: 'finished',
            endedAt,
            updatedAt: endedAt,
            roundCountPlayed: gameState.roundIndex + 1,
            playerCount: Object.keys(playersMap).length,
            players: playersMap,
          })
          .catch(() => {});
      }
      return;
    }

    const nextQId = orderedIds[nextIdx];
    const nextFull = isStrictHost
      ? resolveQuestionById(nextQId, mergedExtraQuestions)
      : null;

    const nextState: QuizGameState = {
      phase: 'question',
      roundIndex: nextIdx,
      totalRounds: gameState.totalRounds,
      timeLimitSec: gameState.timeLimitSec,
      roundStartedAt: adapter.getServerTimestamp() as number,
      questionId: nextQId,
      ...(isStrictHost && nextFull
        ? {
            currentQuestion: {
              id: nextFull.id,
              prompt: nextFull.prompt,
              options: nextFull.options,
              difficulty: nextFull.difficulty ?? getQuestionDifficulty(nextFull),
            },
          }
        : {}),
      lastRoundResults: null,
      lastCorrectIndex: null,
      lastExplanation: null,
    };

    await adapter.patchRoom(room.meta.code, {
      [`actions/${prevBucket}`]: null,
      state: nextState,
    });
    } finally {
      nextingRef.current = false;
    }
  };

  const handleNextRef = useRef(handleNext);
  useEffect(() => {
    handleNextRef.current = handleNext;
  });
  useEffect(() => {
    if (!onRegisterNextAction) return;
    onRegisterNextAction(() => void handleNextRef.current());
    return () => onRegisterNextAction(null);
  }, [onRegisterNextAction]);

  // 3-second automatic next round countdown during reveal (host triggers advance once)
  useEffect(() => {
    if (!gameState || gameState.phase !== 'reveal' || !autoNextRound) {
      autoNextFiredRoundRef.current = null;
      return;
    }
    const targetRound = gameState.roundIndex;
    const deadline = Date.now() + 3000;
    const id = window.setInterval(() => {
      const remainMs = deadline - Date.now();
      if (remainMs <= 0) {
        window.clearInterval(id);
        setAutoNextRemainSec(0);
        if (isHost && autoNextFiredRoundRef.current !== targetRound) {
          autoNextFiredRoundRef.current = targetRound;
          void handleNextRef.current();
        }
      } else {
        setAutoNextRemainSec(Math.ceil(remainMs / 1000));
      }
    }, 150);
    return () => {
      window.clearInterval(id);
      setAutoNextRemainSec(3);
    };
  }, [gameState?.phase, gameState?.roundIndex, autoNextRound, isHost]);

  // Single atomic multi-path write for replay (always fresh random order & subset)
  const handleReplay = async () => {
    if (!isHost) return;
    const isCustomBank =
      settings.bankId === CUSTOM_BANK_ID &&
      Array.isArray(customQuestions) &&
      customQuestions.length > 0;
    const selectedBankIds = resolveSelectedBankIds(settings, extraBanks);
    const selectedDifficulties = resolveSelectedDifficulties(settings);
    const bankId = isCustomBank
      ? CUSTOM_BANK_ID
      : selectedBankIds.length === 1
        ? selectedBankIds[0]
        : MIXED_BANK_ID;
    const bankName = isCustomBank
      ? settings.bankName || '自訂題庫'
      : formatSelectedBankNames(selectedBankIds, extraBanks);
    const requestedCount = Math.min(50, Math.max(1, settings.questionCount || 10));
    if (!isCustomBank) {
      await ensureQuestionBanksLoaded(selectedBankIds);
    }
    const orderedIds = isCustomBank
      ? shuffleIds((customQuestions || []).map((q) => q.id)).slice(0, requestedCount)
      : buildMultiBankQuestionIds(
          selectedBankIds,
          useSecret ? secretBankQuestions : null,
          requestedCount,
          extraBanks,
          selectedDifficulties
        );

    if (orderedIds.length === 0) return;
    if (isStrictHost) {
      onHostQuestionOrderChange?.(orderedIds);
    }
    const totalRounds = Math.min(requestedCount, orderedIds.length);
    await adapter.clearQuizSubmissions(room.meta.code);

    const firstFull = isStrictHost
      ? resolveQuestionById(orderedIds[0], mergedExtraQuestions)
      : null;

    const startState: QuizGameState = {
      phase: 'question',
      roundIndex: 0,
      totalRounds,
      timeLimitSec: settings.timeLimitSec || 30,
      roundStartedAt: adapter.getServerTimestamp() as number,
      questionId: orderedIds[0],
      ...(isStrictHost && firstFull
        ? {
            currentQuestion: {
              id: firstFull.id,
              prompt: firstFull.prompt,
              options: firstFull.options,
              difficulty: firstFull.difficulty ?? getQuestionDifficulty(firstFull),
            },
          }
        : {}),
      lastRoundResults: null,
      lastCorrectIndex: null,
      lastExplanation: null,
    };

    const nowTs = adapter.getServerNow();
    const nextHistoryId = buildHistoryId(room.meta.code, nowTs);
    const updates: Record<string, unknown> = {
      'meta/status': 'playing',
      'meta/historyId': nextHistoryId,
      'meta/settings/bankId': bankId,
      'meta/settings/bankIds': selectedBankIds,
      'meta/settings/bankName': bankName,
      'meta/settings/difficulties': selectedDifficulties,
      'meta/settings/questionIds': isStrictHost ? [] : orderedIds,
      actions: null,
      state: startState,
    };
    for (const p of players) {
      updates[`players/${p.id}/score`] = 0;
      updates[`players/${p.id}/correctCount`] = 0;
      updates[`players/${p.id}/streak`] = 0;
      updates[`players/${p.id}/maxStreak`] = 0;
      updates[`players/${p.id}/totalResponseMs`] = 0;
    }

    await adapter.patchRoom(room.meta.code, updates);
    if (adapter.recordHistory) {
      const resetPlayers: Record<string, PlayerState> = {};
      for (const p of players) {
        resetPlayers[p.id] = {
          ...p,
          score: 0,
          correctCount: 0,
          streak: 0,
          maxStreak: 0,
          totalResponseMs: 0,
        };
      }
      void adapter
        .recordHistory(
          buildHistoryEntryFromRoom(
            {
              ...room,
              meta: {
                ...room.meta,
                historyId: nextHistoryId,
                settings: {
                  ...settings,
                  bankId,
                  bankIds: selectedBankIds,
                  bankName,
                },
              },
              players: resetPlayers,
            },
            {
              id: nextHistoryId,
              status: 'playing',
              createdAt: nowTs,
              startedAt: nowTs,
              updatedAt: nowTs,
            }
          )
        )
        .catch(() => {});
    }
  };

  // Single atomic multi-path write to return to waiting room (clears seats so ready state matches chair UI!)
  const handleReturnToWaiting = async () => {
    if (!isHost) return;
    await adapter.clearQuizSubmissions(room.meta.code);
    const nowTs = adapter.getServerNow();
    const updates: Record<string, unknown> = {
      actions: null,
      state: null,
      'meta/status': 'waiting',
      'meta/historyId': null,
      ...buildReturnToWaitingPlayersPatch(room, nowTs),
    };
    await adapter.patchRoom(room.meta.code, updates);
  };

  const rankedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.correctCount !== a.correctCount)
        return b.correctCount - a.correctCount;
      const aAvg = a.correctCount
        ? a.totalResponseMs / a.correctCount
        : Infinity;
      const bAvg = b.correctCount
        ? b.totalResponseMs / b.correctCount
        : Infinity;
      return aAvg - bAvg;
    });
  }, [players]);

  if (!gameState || (!currentQuestion && gameState.phase !== 'podium')) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
        <p className="text-sm font-semibold text-stone-500">正在同步題目狀態...</p>
      </div>
    );
  }

  // ===================== PODIUM VIEW =====================
  if (gameState.phase === 'podium') {
    const top3 = [rankedPlayers[1], rankedPlayers[0], rankedPlayers[2]];

    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 pb-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="overflow-hidden rounded-3xl border border-amber-200/70 bg-white/95 p-6 text-center shadow-xl shadow-rose-100/60 sm:p-8"
        >
          <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-extrabold text-amber-800">
            <Trophy className="h-3.5 w-3.5" /> 全部 {gameState.totalRounds} 題完成！
          </div>
          <h2 className="text-2xl font-black tracking-tight text-stone-900 sm:text-3xl">
            最終頒獎台 🏆
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            答對題數越多、反應越快，分數越高！
          </p>

          {/* Top 3 Podium */}
          <div className="mt-8 grid grid-cols-3 items-end gap-2 sm:gap-4">
            {top3.map((player, idx) => {
              const rank = idx === 0 ? 2 : idx === 1 ? 1 : 3;
              const heights =
                rank === 1
                  ? 'h-36 sm:h-44'
                  : rank === 2
                    ? 'h-28 sm:h-34'
                    : 'h-22 sm:h-28';
              const bgClass =
                rank === 1
                  ? 'from-amber-400 to-yellow-500 text-amber-950'
                  : rank === 2
                    ? 'from-stone-300 to-slate-300 text-stone-800'
                    : 'from-orange-300 to-amber-600/80 text-orange-950';
              const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉';

              if (!player) {
                return <div key={idx} className="h-24" />;
              }

              return (
                <motion.div
                  key={player.id}
                  initial={{ opacity: 0, y: 36 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    type: 'spring',
                    stiffness: 220,
                    damping: 18,
                    delay: rank === 1 ? 0.35 : rank === 2 ? 0.15 : 0.05,
                  }}
                  className="flex flex-col items-center"
                >
                  {rank === 1 && (
                    <Crown className="mb-1 h-6 w-6 text-amber-500 drop-shadow" />
                  )}
                  <div className="mb-1.5 pt-2">
                    <CrewmateBadge
                      color={player.color}
                      hat={player.hat}
                      seed={player.id}
                      size="lg"
                    />
                  </div>
                  <div className="max-w-full truncate px-1 text-xs font-extrabold text-stone-900 sm:text-sm">
                    {player.name}
                    {player.id === currentUserId ? '（你）' : ''}
                  </div>
                  <div className="mb-2 text-xs font-black text-rose-600 tabular-nums sm:text-sm">
                    {formatScore(player.score)} 分
                  </div>
                  <div
                    className={`flex w-full flex-col items-center justify-start rounded-t-2xl bg-gradient-to-b pt-3 shadow-inner ${heights} ${bgClass}`}
                  >
                    <span className="text-2xl sm:text-3xl">{medal}</span>
                    <span className="mt-1 text-xs font-black opacity-80">
                      第 {rank} 名
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Full Leaderboard Table */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-3xl border border-stone-200/80 bg-white/95 p-5 shadow-lg sm:p-6"
        >
          <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-stone-900">
            <Sparkles className="h-4 w-4 text-rose-500" /> 完整成績排行榜
          </h3>
          <div className="divide-y divide-stone-100">
            {rankedPlayers.map((p, i) => {
              const avgMs = p.correctCount
                ? p.totalResponseMs / p.correctCount
                : null;
              const isMe = p.id === currentUserId;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-3 transition ${
                    isMe ? 'bg-rose-50/80' : ''
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                      i === 0
                        ? 'bg-amber-100 text-amber-800'
                        : i === 1
                          ? 'bg-stone-200 text-stone-700'
                          : i === 2
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <CrewmateBadge
                    color={p.color}
                    hat={p.hat}
                    seed={p.id}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-stone-900">
                        {p.name}
                      </span>
                      {isMe && (
                        <span className="rounded-md bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          你
                        </span>
                      )}
                      {p.isBot && (
                        <span className="rounded-md bg-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                          模擬
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-medium text-stone-500">
                      <span>
                        答對 {p.correctCount}/{gameState.totalRounds} 題
                      </span>
                      {avgMs !== null && <span>平均 {formatSeconds(avgMs)}</span>}
                      {p.maxStreak >= 2 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600">
                          <Flame className="h-3 w-3" /> 最高 {p.maxStreak} 連對
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-black text-stone-900 tabular-nums">
                      {formatScore(p.score)}
                    </div>
                    <div className="text-[10px] font-semibold text-stone-400">
                      分
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* End-of-game waiting hint & Actions */}
        <div className="space-y-3">
          {!isHost && (
            <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              <span className="inline-block h-2 w-2 shrink-0 animate-ping rounded-full bg-amber-500" />
              <span>等待房主重開房間，重開後將自動進入新一局...</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            {isHost && (
              <>
                <button
                  onClick={() => void handleReplay()}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-200 transition hover:brightness-105 active:scale-95"
                >
                  <RotateCcw className="h-4 w-4" /> 再玩一局
                </button>
                <button
                  onClick={() => void handleReturnToWaiting()}
                  className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-5 py-3 text-sm font-bold text-stone-700 shadow-sm transition hover:bg-stone-50"
                >
                  回到等待室調整設定
                </button>
              </>
            )}
            {!isHost && !readOnly && onReturnToRoom && (
              <button
                type="button"
                onClick={onReturnToRoom}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-stone-200 bg-white px-5 py-3 text-sm font-bold text-stone-700 shadow-sm transition hover:bg-stone-50"
              >
                <ArrowLeft className="h-4 w-4" /> 回到房間
              </button>
            )}
            <button
              onClick={onBackToLobby}
              className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-5 py-3 text-sm font-bold text-stone-600 transition hover:bg-stone-50"
            >
              <Home className="h-4 w-4" /> 返回大廳
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===================== QUESTION & REVEAL VIEW =====================
  const activeQuestion = currentQuestion!;
  const isReveal = gameState.phase === 'reveal';
  const myResult = isReveal
    ? gameState.lastRoundResults?.find((r) => r.playerId === currentUserId)
    : undefined;
  const distribution = [0, 0, 0, 0];
  if (isReveal && gameState.lastRoundResults) {
    gameState.lastRoundResults.forEach((r) => {
      if (r.optionIndex !== null && r.optionIndex >= 0 && r.optionIndex <= 3) {
        distribution[r.optionIndex] += 1;
      }
    });
  }
  const totalVoters = players.length || 1;
  const answeredPlayerIds = roundActions ? Object.keys(roundActions) : [];
  const revealCorrectIndex =
    typeof gameState.lastCorrectIndex === 'number'
      ? gameState.lastCorrectIndex
      : -1;
  const correctOptionLabel = OPTION_STYLES[revealCorrectIndex]?.label || '';
  const revealExplanation =
    gameState.lastExplanation ?? fullQuestion?.explanation ?? null;

  const topBarNode = (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white/90 shadow-sm backdrop-blur"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[11px] font-black text-rose-700 sm:px-2.5 sm:text-xs">
            第 {gameState.roundIndex + 1}/{gameState.totalRounds} 題
          </span>
          {currentQuestion && (() => {
            const diffLevel =
              fullQuestion?.difficulty ??
              (currentQuestion as { difficulty?: 1 | 2 | 3 }).difficulty ??
              getQuestionDifficulty(currentQuestion);
            const meta = QUIZ_DIFFICULTY_META[diffLevel];
            return (
              <span
                className={`rounded-lg px-2 py-0.5 text-[10px] font-black sm:text-[11px] ${meta.cls}`}
              >
                {meta.label}
              </span>
            );
          })()}
          <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-600 sm:text-xs">
            <Users className="h-3 w-3" />
            {answeredCount}/{players.length} 已答
          </span>
          {(room.players?.[currentUserId]?.streak ?? 0) >= 3 && (
            <motion.span
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="inline-flex animate-pulse items-center gap-0.5 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 px-2 py-0.5 text-[10px] font-black text-white shadow-sm sm:text-[11px]"
            >
              <Flame className="h-3 w-3 fill-amber-200 text-amber-100" />
              {room.players?.[currentUserId]?.streak} 連勝！
            </motion.span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isReveal && (
            <div
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-black tabular-nums transition sm:px-2.5 sm:text-sm ${
                remainingSec <= 5
                  ? 'animate-pulse bg-rose-500 text-white'
                  : remainingSec <= 10
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-stone-100 text-stone-800'
              }`}
            >
              <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              {remainingSec}s
            </div>
          )}
          <div className="hidden items-center gap-1 text-xs font-bold text-stone-500 sm:inline-flex">
            房號
            <span className="rounded-lg bg-stone-900 px-2 py-0.5 font-mono text-white">
              {room.meta.code}
            </span>
          </div>
        </div>
      </div>
      {!isReveal && (
        <div className="h-1 w-full bg-stone-200/70">
          <div
            className={`h-full transition-all duration-100 ${
              remainingSec <= 5
                ? 'bg-rose-500'
                : remainingSec <= 10
                  ? 'bg-amber-500'
                  : 'bg-gradient-to-r from-rose-500 to-amber-500'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
    </motion.div>
  );

  return (
    <div
      className={
        hideStage
          ? 'space-y-2 pb-2 sm:space-y-3 sm:pb-4'
          : 'mx-auto w-full max-w-4xl space-y-2 pb-3 sm:space-y-3 sm:pb-5'
      }
    >
      {/* Slim Top Status Bar with Integrated Countdown Bar */}
      {topBarTarget ? createPortal(topBarNode, topBarTarget) : topBarNode}

      {/* Prominent Party Table Stage (skipped when hosted by persistent RoomStageShell) */}
      {!hideStage && (
        <LobbyRoomStage
          roomCode={room.meta.code}
          players={players}
          maxPlayers={room.meta.maxPlayers || Math.max(8, players.length)}
          hostId={room.meta.hostId}
          currentUserId={currentUserId}
          stageMode={isReveal ? 'reveal' : 'question'}
          answeredPlayerIds={answeredPlayerIds}
          roundResults={gameState.lastRoundResults}
          remainingSec={remainingSec}
          correctOptionLabel={correctOptionLabel}
          theme={theme}
        />
      )}

      {/* Compact Question & 2x2 Options Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${gameState.roundIndex}-${gameState.phase}`}
          initial={{ opacity: 0, y: 8, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className={
            theme === 'tabletop'
              ? 'rounded-2xl border border-stone-200/80 bg-white/95 p-3 shadow-lg shadow-rose-100/40 sm:rounded-3xl sm:p-5'
              : 'rounded-2xl border border-stone-200/80 bg-white/95 p-2.5 shadow-lg shadow-rose-100/40 sm:rounded-3xl sm:p-4'
          }
        >
          <div
            className={
              theme === 'tabletop'
                ? 'mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold text-stone-400 sm:mb-2'
                : 'mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold text-stone-400 sm:mb-1.5 sm:text-[11px]'
            }
          >
            {theme === 'tabletop' ? (
              <span className="inline-flex items-center gap-1 font-bold text-rose-500">
                <Zap className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">越快答對分數越高（最高 1,000 分）</span>
                <span className="sm:hidden">越快答對越高分</span>
              </span>
            ) : (
              <>
                <span className="hidden items-center gap-1 text-rose-500 sm:inline-flex">
                  <Zap className="h-3 w-3" /> 越快答對分數越高（最高 1,000 分）
                </span>
                <span className="font-bold text-rose-500 sm:hidden">
                  ⚡ 速度越快分數越高
                </span>
              </>
            )}
            {hasLockedAnswer && !isReveal && (
              <span
                className={
                  theme === 'tabletop'
                    ? 'shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700'
                    : 'shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700'
                }
              >
                已鎖定
                {myLocalChoice
                  ? `（${formatSeconds(myLocalChoice.elapsedMs)}）`
                  : ''}
              </span>
            )}
          </div>

          <h2
            className={
              theme === 'tabletop'
                ? 'text-[16px] font-black leading-snug text-stone-900 sm:text-xl'
                : 'text-xs font-black leading-snug text-stone-900 sm:text-base'
            }
          >
            {activeQuestion.prompt}
          </h2>

          {/* Compact / Thumb-Friendly 2x2 Options Grid */}
          <div
            className={
              theme === 'tabletop'
                ? 'mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-2.5'
                : 'mt-2 grid grid-cols-2 gap-1.5 sm:mt-3 sm:gap-2'
            }
          >
            {activeQuestion.options.map((opt, idx) => {
              const style = OPTION_STYLES[idx];
              const myOptionIdx = isReveal
                ? (myResult?.optionIndex ?? myLocalChoice?.optionIndex)
                : myLocalChoice?.optionIndex;
              const isSelected = myOptionIdx === idx;
              const isCorrectOption =
                isReveal && gameState.lastCorrectIndex === idx;
              const isWrongSelected = isReveal && isSelected && !isCorrectOption;
              const voteCount = distribution[idx];
              const votePct = Math.round((voteCount / totalVoters) * 100);

              let stateClasses: string = style.base;
              if (!isReveal && hasLockedAnswer) {
                stateClasses = isSelected
                  ? 'border-stone-900 bg-stone-900 text-white shadow-sm ring-2 ring-stone-200'
                  : 'border-stone-200 bg-stone-50 text-stone-400 opacity-60';
              } else if (isReveal) {
                if (isCorrectOption) {
                  stateClasses =
                    'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-100';
                } else if (isWrongSelected) {
                  stateClasses =
                    'border-rose-400 bg-rose-50 text-rose-900 ring-1 ring-rose-100';
                } else {
                  stateClasses =
                    'border-stone-200 bg-stone-50 text-stone-400 opacity-70';
                }
              }

              return (
                <motion.button
                  key={idx}
                  type="button"
                  whileTap={!isReveal && !hasLockedAnswer ? { scale: 0.97 } : undefined}
                  disabled={isReveal || hasLockedAnswer || remainingMs <= 0}
                  onClick={() => void handleSelectOption(idx)}
                  className={
                    theme === 'tabletop'
                      ? `relative min-h-[60px] overflow-hidden rounded-xl border-2 px-2.5 py-2.5 text-left transition sm:min-h-[68px] sm:rounded-2xl sm:px-3.5 sm:py-3 ${stateClasses}`
                      : `relative overflow-hidden rounded-xl border px-2 py-1.5 text-left transition sm:rounded-2xl sm:border-2 sm:px-3 sm:py-2 ${stateClasses}`
                  }
                >
                  {isReveal && (
                    <div
                      className={`absolute inset-y-0 left-0 opacity-15 transition-all duration-500 ${
                        isCorrectOption ? 'bg-emerald-500' : style.bar
                      }`}
                      style={{ width: `${votePct}%` }}
                    />
                  )}
                  <div
                    className={
                      theme === 'tabletop'
                        ? 'relative flex items-center gap-2'
                        : 'relative flex items-center gap-1.5 sm:gap-2'
                    }
                  >
                    <span
                      className={`${
                        theme === 'tabletop'
                          ? 'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-black shadow-2xs sm:h-7 sm:w-7 sm:text-[13px]'
                          : 'flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black shadow-2xs sm:h-6 sm:w-6 sm:rounded-lg sm:text-xs'
                      } ${
                        !isReveal && isSelected
                          ? 'bg-white text-stone-900'
                          : isReveal && isCorrectOption
                            ? 'bg-emerald-500 text-white'
                            : style.badge
                      }`}
                    >
                      {style.label}
                    </span>
                    <span
                      className={
                        theme === 'tabletop'
                          ? 'min-w-0 flex-1 text-[13.5px] font-bold leading-tight sm:text-[14.5px]'
                          : 'min-w-0 flex-1 text-[11px] font-bold leading-tight sm:text-xs'
                      }
                    >
                      {opt}
                    </span>
                    {isReveal && (
                      <div className="flex shrink-0 items-center gap-0.5 text-[10px] font-black">
                        {isCorrectOption && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        {isWrongSelected && (
                          <XCircle className="h-3.5 w-3.5 text-rose-500" />
                        )}
                        <span className="tabular-nums text-stone-600">
                          {voteCount}
                        </span>
                      </div>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Reveal Feedback Banner */}
          {isReveal && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mt-2.5 rounded-xl border p-2.5 ${
                myResult?.isCorrect
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
                  : 'border-rose-200 bg-rose-50/80 text-rose-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black">
                  {myResult?.isCorrect ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      {myResult.solveRank
                        ? `答對了！第 ${myResult.solveRank} 名，+${formatScore(myResult.pointsEarned)} 分`
                        : `答對了！+${formatScore(myResult.pointsEarned)} 分`}
                    </>
                  ) : myResult?.optionIndex == null ? (
                    <>
                      <Clock className="h-4 w-4 text-rose-500" />
                      時間到未作答（+0 分）
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 text-rose-500" />
                      可惜答錯了（+0 分）
                    </>
                  )}
                </div>
                {myResult?.elapsedMs !== null &&
                  myResult?.elapsedMs !== undefined && (
                    <span className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                      {formatSeconds(myResult.elapsedMs)}
                    </span>
                  )}
              </div>
              {revealExplanation && (
                <p className="mt-1 text-[11px] leading-snug text-stone-700">
                  💡 {revealExplanation}
                </p>
              )}
            </motion.div>
          )}

          {/* Waiting hint after answering */}
          {!isReveal && myAction && (
            <div className="mt-2 flex items-center justify-center gap-1.5 rounded-xl bg-stone-50 px-2.5 py-1.5 text-[11px] font-semibold text-stone-600">
              <span className="inline-block h-1.5 w-1.5 animate-ping rounded-full bg-rose-500" />
              已送出答案，等待其他玩家作答或倒數結束...
            </div>
          )}

          {/* Host Controls */}
          {((isHost && !isReveal) || (!hideStage && isReveal)) && (
            <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
              {isHost && !isReveal && (
                <button
                  onClick={() => void handleReveal()}
                  className="rounded-xl border border-stone-200 bg-white px-3 py-1 text-[11px] font-bold text-stone-700 transition hover:bg-stone-50"
                >
                  提前揭曉答案
                </button>
              )}
              {!hideStage && isHost && isReveal && (
                <button
                  onClick={() => void handleNext()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-rose-200 transition hover:brightness-105 active:scale-95"
                >
                  {gameState.roundIndex + 1 >= gameState.totalRounds
                    ? autoNextRound
                      ? `查看最終排名 (${Math.max(1, autoNextRemainSec)}s)`
                      : '查看最終排名'
                    : autoNextRound
                      ? `下一題 (${Math.max(1, autoNextRemainSec)}s)`
                      : '下一題'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              {!hideStage && !isHost && isReveal && (
                <span className="text-xs font-semibold text-stone-400">
                  {autoNextRound
                    ? `${Math.max(1, autoNextRemainSec)} 秒後自動切換...`
                    : '等待房主切換下一題...'}
                </span>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Round Ranking Strip */}
      {isReveal && gameState.lastRoundResults && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-stone-200/80 bg-white/95 p-4 shadow-md"
        >
          <h3 className="mb-2.5 text-xs font-extrabold text-stone-900 sm:text-sm">
            本題得分與目前排名
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {rankedPlayers.slice(0, 6).map((p: PlayerState, idx: number) => {
              const rr = gameState.lastRoundResults?.find(
                (r) => r.playerId === p.id
              );
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-stone-100 bg-stone-50/70 px-3 py-2"
                >
                  <span className="w-5 text-center text-xs font-black text-stone-400">
                    #{idx + 1}
                  </span>
                  <CrewmateBadge
                    color={p.color}
                    hat={p.hat}
                    seed={p.id}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-stone-900">
                      {p.name}
                    </div>
                    <div className="text-[11px] font-medium text-stone-500">
                      {rr?.isCorrect && typeof rr.elapsedMs === 'number'
                        ? `✓ ${formatSeconds(rr.elapsedMs)}`
                        : '—'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-stone-900 tabular-nums">
                      {formatScore(p.score)}
                    </div>
                    <div
                      className={`text-[10px] font-bold tabular-nums ${
                        rr && rr.pointsEarned > 0
                          ? 'text-emerald-600'
                          : 'text-stone-400'
                      }`}
                    >
                      {rr && rr.pointsEarned > 0
                        ? `+${formatScore(rr.pointsEarned)}`
                        : '+0'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
};
