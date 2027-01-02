import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildHistoryEntryFromRoom,
  buildHistoryId,
} from '../platform/gameHistory';
import { getGameModule } from '../platform/gameModules';
import { getGameMeta } from '../platform/gameRegistry';
import { buildGameFeedClearPatch } from '../platform/plazaRewards';
import type { ChairDef, RoomPropDef } from '../platform/roomGeometry';
import { NEWYEAR_ROOM_CODE, type AppThemeId } from '../platform/theme';
import { useWakeLock } from '../platform/useWakeLock';
import type {
  GardenPlotActionResult,
  PlayerLobbyPose,
  PlayerState,
  RoomAdapter,
  RoomData,
} from '../platform/types';
import type { MusicGameState, MusicTrack } from '../games/music-quiz/types';
import type { QuizGameState, QuizQuestion } from '../games/quick-quiz/types';
import { GameSpectatorModal } from './GameSpectatorModal';
import { LobbyRoomStage } from './LobbyRoomStage';
import { NewYearFloatingChat } from './NewYearFloatingChat';
import { NewYearStreamBar } from './NewYearStreamBar';
import { WaitingRoomView } from './WaitingRoomView';

export interface WaitingStageState {
  hostStarting: boolean;
  canAddBot: boolean;
  wardrobeLockOwner: PlayerState | null;
  readyCount: number;
  totalReadyTarget: number;
  canStartGame: boolean;
  startBlockedReason: string | null;
  gameIcon: string;
  gameTitle: string;
  codeCopied: boolean;
  inviteCopied: boolean;
  canNativeShare: boolean;
  isCurrentReady?: boolean;
  nyCountdownTargetAt?: number | null;
}

export interface PlazaPlayerUpdateOptions {
  plazaPtsDelta?: number;
  addOutfitId?: string;
  addTrailId?: string;
  addPetId?: string;
}

export interface WaitingStageHandlers {
  onAddBot: () => void;
  onMovePose: (pose: PlayerLobbyPose) => void;
  onChairClick: (chair: ChairDef) => void;
  onWardrobeClick: (prop: RoomPropDef) => void;
  onArcadeClick: (prop: RoomPropDef) => void;
  onCancelPendingProp?: () => void;
  onStartGame: () => void;
  onCopyCode: () => void;
  onCopyInviteUrl: () => void;
  onNativeShare: () => void;
  onLeaveClick: () => void;
  onPlayerClick: (player: PlayerState) => void;
  onToggleReady?: () => void;
  onStartTrialCountdown?: () => void;
  onTriggerNewYearAction?: (action: 'firework' | 'cheers' | 'hotpot' | 'fortune') => void;
  onGardenPlotAction?: (
    plotIndex: number,
    action: 'plant' | 'water' | 'harvest',
    options?: { cropId?: string; growMs?: number; waterBoostMs?: number }
  ) => Promise<GardenPlotActionResult>;
  onUpdatePlazaPlayer?: (
    patch: Partial<PlayerState>,
    opts?: PlazaPlayerUpdateOptions
  ) => void;
  onSubmitHotpotDrop?: (
    ingredientId: string,
    pts: number,
    pose: PlayerLobbyPose
  ) => void;
  onLogCatAction?: (action: 'feed' | 'wand') => void;
}

interface RoomStageShellProps {
  room: RoomData;
  currentUserId: string;
  customQuestions: QuizQuestion[] | null;
  musicTracks: MusicTrack[] | null;
  adapter: RoomAdapter;
  onCustomQuestionsLoaded: (questions: QuizQuestion[] | null) => void;
  onMusicTracksLoaded: (tracks: MusicTrack[] | null) => void;
  onLeave: () => Promise<void>;
  onForceDisconnect?: (reason: string) => void;
  /** Host-only secret bank questions loaded inside #/admin session (never passed to normal players) */
  secretBankQuestions?: QuizQuestion[] | null;
  secretBankEnabled?: boolean;
  onSecretBankEnabledChange?: (enabled: boolean) => void;
  theme?: AppThemeId;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export const RoomStageShell: React.FC<RoomStageShellProps> = ({
  room,
  currentUserId,
  customQuestions,
  musicTracks,
  adapter,
  onCustomQuestionsLoaded,
  onMusicTracksLoaded,
  onLeave,
  onForceDisconnect,
  secretBankQuestions = null,
  secretBankEnabled = false,
  onSecretBankEnabledChange,
  theme = 'default',
}) => {
  const gameId = room.meta.gameId;
  const gameModule = getGameModule(gameId);
  const isMusicQuiz = gameId === 'music-quiz';
  const isCardGame = !gameModule.usesStage;
  const [spectatorOpen, setSpectatorOpen] = useState(false);
  const [returnedHistoryId, setReturnedHistoryId] = useState<string | null>(null);
  const status = room.meta.status;
  const isWaiting = status === 'waiting';
  const isPlaying = status === 'playing';
  const rawPlayingIds = room.meta.playingPlayerIds;
  const playingIdSet = useMemo(() => {
    if (!isPlaying && status !== 'finished') return null;
    if (!Array.isArray(rawPlayingIds) || rawPlayingIds.length === 0) return null;
    return new Set(rawPlayingIds);
  }, [isPlaying, status, rawPlayingIds]);
  const isSpectatingInWaiting =
    playingIdSet !== null && !playingIdSet.has(currentUserId);
  if (spectatorOpen && !isSpectatingInWaiting) {
    setSpectatorOpen(false);
  }
  const currentHistoryKey = room.meta.historyId ?? 'finished';
  if (returnedHistoryId !== null && status !== 'finished') {
    setReturnedHistoryId(null);
  }
  const isLocallyReturnedToWaiting =
    status === 'finished' && returnedHistoryId === currentHistoryKey;
  const effectiveIsWaiting =
    isWaiting || isSpectatingInWaiting || isLocallyReturnedToWaiting;
  const showStage = effectiveIsWaiting || (isPlaying && !isCardGame);
  const isStrictHost = Boolean(room.meta.strictHost);

  const gameMeta = getGameMeta(room.meta.gameId);
  const maxPlayers = room.meta.maxPlayers || 8;
  const players = useMemo(
    () =>
      Object.values(room.players || {})
        .filter((p): p is PlayerState => Boolean(p && typeof p.id === 'string' && p.id))
        .sort((a, b) => {
          if ((a.joinedAt || 0) !== (b.joinedAt || 0)) {
            return (a.joinedAt || 0) - (b.joinedAt || 0);
          }
          return a.id.localeCompare(b.id);
        }),
    [room.players]
  );
  const gamePlayers = useMemo(
    () => (playingIdSet ? players.filter((p) => playingIdSet.has(p.id)) : players),
    [players, playingIdSet]
  );
  const gameRoom = useMemo<RoomData>(() => {
    if (!playingIdSet) return room;
    const filtered: Record<string, PlayerState> = {};
    for (const p of gamePlayers) {
      filtered[p.id] = p;
    }
    return { ...room, players: filtered };
  }, [room, playingIdSet, gamePlayers]);

  // Portal container for game slim top status/countdown bars
  const [topBarEl, setTopBarEl] = useState<HTMLDivElement | null>(null);

  // Waiting-room dynamic display state + ref-backed callbacks (no re-render loops)
  const [waitingState, setWaitingState] = useState<WaitingStageState | null>(
    null
  );
  const waitingHandlersRef = useRef<WaitingStageHandlers | null>(null);
  const nextActionRef = useRef<(() => void) | null>(null);

  // Live audio/timer state pushed from active game views (scoped per playing session)
  const isPlayingMeta = room.meta.status === 'playing';
  const liveSessionKey = isPlayingMeta
    ? `${room.meta.gameId}:${room.meta.historyId ?? ''}`
    : 'waiting';
  const [turntableState, setTurntableState] = useState<{
    session: string;
    spinning: boolean;
  }>({ session: 'waiting', spinning: false });
  const [remainingState, setRemainingState] = useState<{
    session: string;
    sec: number | undefined;
  }>({ session: 'waiting', sec: undefined });
  const isTurntableSpinning =
    isPlayingMeta && turntableState.session === liveSessionKey
      ? turntableState.spinning
      : false;
  const liveRemainingSec =
    isPlayingMeta && remainingState.session === liveSessionKey
      ? remainingState.sec
      : undefined;
  // Host-only shuffled question order for strictHost rooms (kept out of public RTDB settings)
  const [hostQuestionOrder, setHostQuestionOrder] = useState<string[]>([]);

  // Preserve host identity (never kick players or transfer host on offline) in New Year rooms
  const isPreserveHost =
    theme === 'newyear' ||
    Boolean(room.meta.preserveHost) ||
    room.meta.code === NEWYEAR_ROOM_CODE;
  const isCurrentHostNow = currentUserId === room.meta.hostId;
  const [keepAwakeOverride, setKeepAwakeOverride] = useState<boolean | null>(null);
  const keepAwakeEnabled =
    theme === 'newyear' && (keepAwakeOverride ?? isCurrentHostNow);
  const wakeLock = useWakeLock(keepAwakeEnabled);

  // Host offline detection: preserveHost rooms keep everyone & wait; strictHost disconnects; normal hands over after 8s
  const hostPlayer = room.players?.[room.meta.hostId];
  const isHostOffline =
    Boolean(room.meta.hostId) &&
    (!hostPlayer || hostPlayer.online === false);
  const nextHostCandidate = useMemo(() => {
    if (isStrictHost || isPreserveHost) return null;
    if (playingIdSet !== null) {
      const onlineInGame = gamePlayers.filter(
        (p) => !p.isBot && p.online !== false && p.id !== room.meta.hostId
      );
      if (onlineInGame.length > 0) return onlineInGame[0];
      if (isPlaying) return null;
    }
    const onlineReal = players.filter(
      (p) => !p.isBot && p.online !== false && p.id !== room.meta.hostId
    );
    return onlineReal[0] || null;
  }, [players, gamePlayers, playingIdSet, isPlaying, room.meta.hostId, isStrictHost, isPreserveHost]);

  const nextHostCandidateId = nextHostCandidate?.id ?? null;

  useEffect(() => {
    if (!isHostOffline || isPreserveHost) return;

    if (isStrictHost) {
      if (currentUserId === room.meta.hostId) return;
      const timer = window.setTimeout(() => {
        adapter.clearLocalPresence?.();
        if (onForceDisconnect) {
          onForceDisconnect('房主已離線，本場房間已關閉');
        } else {
          void onLeave();
        }
      }, 1200);
      return () => window.clearTimeout(timer);
    }

    if (!nextHostCandidateId) return;
    if (currentUserId !== nextHostCandidateId) return;
    const expectedOfflineHostId = room.meta.hostId;
    const timer = window.setTimeout(() => {
      void adapter
        .claimHostIfOffline(
          room.meta.code,
          currentUserId,
          expectedOfflineHostId
        )
        .catch(() => {});
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [
    isHostOffline,
    isPreserveHost,
    isStrictHost,
    nextHostCandidateId,
    currentUserId,
    room.meta.code,
    room.meta.hostId,
    adapter,
    onForceDisconnect,
    onLeave,
  ]);

  const handleRegisterNextAction = useCallback(
    (fn: (() => void) | null) => {
      nextActionRef.current = fn;
    },
    []
  );

  const handleWaitingStateChange = useCallback(
    (next: WaitingStageState, handlers: WaitingStageHandlers) => {
      waitingHandlersRef.current = handlers;
      setWaitingState((prev) => {
        if (
          prev &&
          prev.hostStarting === next.hostStarting &&
          prev.canAddBot === next.canAddBot &&
          prev.wardrobeLockOwner?.id === next.wardrobeLockOwner?.id &&
          prev.readyCount === next.readyCount &&
          prev.totalReadyTarget === next.totalReadyTarget &&
          prev.canStartGame === next.canStartGame &&
          prev.startBlockedReason === next.startBlockedReason &&
          prev.gameIcon === next.gameIcon &&
          prev.gameTitle === next.gameTitle &&
          prev.codeCopied === next.codeCopied &&
          prev.inviteCopied === next.inviteCopied &&
          prev.canNativeShare === next.canNativeShare &&
          prev.isCurrentReady === next.isCurrentReady &&
          prev.nyCountdownTargetAt === next.nyCountdownTargetAt
        ) {
          return prev;
        }
        return next;
      });
    },
    []
  );

  const handleTurntableSpinningChange = useCallback(
    (spinning: boolean) => {
      setTurntableState({ session: liveSessionKey, spinning });
    },
    [liveSessionKey]
  );

  const handleRemainingSecChange = useCallback(
    (sec: number | undefined) => {
      setRemainingState({ session: liveSessionKey, sec });
    },
    [liveSessionKey]
  );

  // Derive frame-0 playing stage props directly from RTDB room snapshot so there is ZERO flicker
  const musicState = isMusicQuiz
    ? (room.state as unknown as MusicGameState | undefined)
    : undefined;
  const quizState = !isMusicQuiz
    ? (room.state as unknown as QuizGameState | undefined)
    : undefined;

  const nonHostPlayers = useMemo(
    () => players.filter((p) => p.id !== room.meta.hostId && p.online !== false),
    [players, room.meta.hostId]
  );
  const readyNonHostCount = useMemo(
    () => nonHostPlayers.filter((p) => p.ready).length,
    [nonHostPlayers]
  );

  const autoNextRound =
    (room.meta.settings as { autoNextRound?: boolean } | undefined)
      ?.autoNextRound ?? true;

  const playingStageProps = useMemo(() => {
    if (!isPlaying) return null;

    if (isMusicQuiz && musicState) {
      const isVersus = musicState.mode === 'versus';
      const pickerId = isVersus ? musicState.pickerId || null : null;
      const solveBucket = `r${musicState.roundIndex}`;
      const roundSolves = room.actions?.[solveBucket] as
        | Record<string, unknown>
        | undefined;
      const solvedPlayerIds = roundSolves
        ? Object.keys(roundSolves).filter((uid) => uid !== pickerId)
        : [];
      const totalGuessers = isVersus
        ? Math.max(1, gamePlayers.length - (pickerId ? 1 : 0))
        : gamePlayers.length;

      let artworkUrl: string | null = null;
      if (musicState.phase === 'reveal') {
        artworkUrl =
          musicState.currentTrack?.artworkUrl ||
          musicTracks?.find((t) => t.id === musicState.trackId)?.artworkUrl ||
          null;
      }

      const stageMode: 'picking' | 'question' | 'reveal' =
        musicState.phase === 'picking'
          ? 'picking'
          : musicState.phase === 'reveal'
            ? 'reveal'
            : 'question';

      const fallbackLimitSec =
        stageMode === 'picking'
          ? musicState.pickTimeLimitSec || 45
          : musicState.timeLimitSec || 30;
      const fallbackRemaining = Math.max(
        0,
        Math.ceil(
          (fallbackLimitSec * 1000 -
            (adapter.getServerNow() - (musicState.roundStartedAt || 0))) /
            1000
        )
      );

      const isReveal = stageMode === 'reveal';
      const hasTargetWinner =
        isVersus &&
        gamePlayers.some((p) => (p.score || 0) >= (musicState.targetScore || 3000));
      const isEnding =
        hasTargetWinner ||
        (!isVersus && musicState.roundIndex + 1 >= musicState.totalRounds);

      const countdownSec =
        isReveal && autoNextRound && liveRemainingSec !== undefined
          ? liveRemainingSec
          : null;

      return {
        stageMode,
        pickerId,
        totalGuessers,
        answeredPlayerIds: solvedPlayerIds,
        roundResults: musicState.lastRoundResults ?? null,
        remainingSec: liveRemainingSec ?? fallbackRemaining,
        correctOptionLabel: '🎵',
        tableTheme: 'turntable' as const,
        isTurntableSpinning: stageMode === 'question' && isTurntableSpinning,
        turntableArtworkUrl: artworkUrl,
        nextActionLabel: isReveal
          ? isEnding
            ? countdownSec !== null
              ? `查看排名 (${countdownSec}s)`
              : '查看排名 🏆'
            : isVersus
              ? countdownSec !== null
                ? `下一輪 (${countdownSec}s)`
                : '下一輪'
              : countdownSec !== null
                ? `下一首 (${countdownSec}s)`
                : '下一首'
          : null,
        nextActionHighlight: isReveal && isEnding,
        nextWaitingText: isReveal
          ? countdownSec !== null
            ? isEnding
              ? `${countdownSec}s 後查看排名...`
              : isVersus
                ? `${countdownSec}s 後自動下一輪...`
                : `${countdownSec}s 後自動下一首...`
            : isEnding
              ? '等待房主看排名...'
              : isVersus
                ? '等待房主下一輪...'
                : '等待房主下一首...'
          : null,
      };
    }

    if (!isMusicQuiz && quizState) {
      const roundBucket = `r${quizState.roundIndex}`;
      const roundActions = room.actions?.[roundBucket] as
        | Record<string, unknown>
        | undefined;
      const answeredPlayerIds = roundActions ? Object.keys(roundActions) : [];
      const stageMode: 'question' | 'reveal' =
        quizState.phase === 'reveal' ? 'reveal' : 'question';
      const fallbackRemaining = Math.max(
        0,
        Math.ceil(
          ((quizState.timeLimitSec || 30) * 1000 -
            (adapter.getServerNow() - (quizState.roundStartedAt || 0))) /
            1000
        )
      );
      const correctIdx =
        typeof quizState.lastCorrectIndex === 'number'
          ? quizState.lastCorrectIndex
          : -1;
      const isReveal = stageMode === 'reveal';
      const isLastRound = quizState.roundIndex + 1 >= quizState.totalRounds;
      const countdownSec =
        isReveal && autoNextRound && liveRemainingSec !== undefined
          ? liveRemainingSec
          : null;

      return {
        stageMode,
        pickerId: null,
        totalGuessers: gamePlayers.length,
        answeredPlayerIds,
        roundResults: quizState.lastRoundResults ?? null,
        remainingSec: liveRemainingSec ?? fallbackRemaining,
        correctOptionLabel: OPTION_LABELS[correctIdx] || '',
        tableTheme: 'default' as const,
        isTurntableSpinning: false,
        turntableArtworkUrl: null,
        nextActionLabel: isReveal
          ? isLastRound
            ? countdownSec !== null
              ? `查看排名 (${countdownSec}s)`
              : '查看排名 🏆'
            : countdownSec !== null
              ? `下一題 (${countdownSec}s)`
              : '下一題'
          : null,
        nextActionHighlight: isReveal && isLastRound,
        nextWaitingText: isReveal
          ? countdownSec !== null
            ? isLastRound
              ? `${countdownSec}s 後查看排名...`
              : `${countdownSec}s 後自動下一題...`
            : isLastRound
              ? '等待房主看排名...'
              : '等待房主下一題...'
          : null,
      };
    }

    return {
      stageMode: 'question' as const,
      pickerId: null,
      totalGuessers: gamePlayers.length,
      answeredPlayerIds: [] as string[],
      roundResults: null,
      remainingSec: undefined,
      correctOptionLabel: '',
      tableTheme: (isMusicQuiz ? 'turntable' : 'default') as
        | 'default'
        | 'turntable',
      isTurntableSpinning: false,
      turntableArtworkUrl: null,
      nextActionLabel: null as string | null,
      nextActionHighlight: false,
      nextWaitingText: null as string | null,
    };
  }, [
    isPlaying,
    isMusicQuiz,
    musicState,
    quizState,
    room.actions,
    gamePlayers,
    musicTracks,
    adapter,
    liveRemainingSec,
    isTurntableSpinning,
    autoNextRound,
  ]);

  // Stable ref-backed callback wrappers for waiting room & game table actions
  const stageCallbacks = useMemo(
    () => ({
      onAddBot: () => waitingHandlersRef.current?.onAddBot(),
      onMovePose: (pose: PlayerLobbyPose) =>
        waitingHandlersRef.current?.onMovePose(pose),
      onChairClick: (chair: ChairDef) =>
        waitingHandlersRef.current?.onChairClick(chair),
      onWardrobeClick: (prop: RoomPropDef) =>
        waitingHandlersRef.current?.onWardrobeClick(prop),
      onArcadeClick: (prop: RoomPropDef) =>
        waitingHandlersRef.current?.onArcadeClick(prop),
      onCancelPendingProp: () =>
        waitingHandlersRef.current?.onCancelPendingProp?.(),
      onStartGame: () => waitingHandlersRef.current?.onStartGame(),
      onCopyCode: () => waitingHandlersRef.current?.onCopyCode(),
      onCopyInviteUrl: () => waitingHandlersRef.current?.onCopyInviteUrl(),
      onNativeShare: () => waitingHandlersRef.current?.onNativeShare(),
      onLeaveClick: () => waitingHandlersRef.current?.onLeaveClick(),
      onPlayerClick: (player: PlayerState) =>
        waitingHandlersRef.current?.onPlayerClick(player),
      onNextAction: () => nextActionRef.current?.(),
      onToggleReady: () => waitingHandlersRef.current?.onToggleReady?.(),
      onStartTrialCountdown: () =>
        waitingHandlersRef.current?.onStartTrialCountdown?.(),
      onTriggerNewYearAction: (
        action: 'firework' | 'cheers' | 'hotpot' | 'fortune'
      ) => waitingHandlersRef.current?.onTriggerNewYearAction?.(action),
      onGardenPlotAction: (
        plotIndex: number,
        action: 'plant' | 'water' | 'harvest',
        options?: { cropId?: string; growMs?: number; waterBoostMs?: number }
      ) =>
        waitingHandlersRef.current?.onGardenPlotAction
          ? waitingHandlersRef.current.onGardenPlotAction(plotIndex, action, options)
          : Promise.resolve({ ok: false, reason: 'missing' as const }),
      onUpdatePlazaPlayer: (
        patch: Partial<PlayerState>,
        opts?: PlazaPlayerUpdateOptions
      ) => waitingHandlersRef.current?.onUpdatePlazaPlayer?.(patch, opts),
      onSubmitHotpotDrop: (
        ingredientId: string,
        pts: number,
        pose: PlayerLobbyPose
      ) => waitingHandlersRef.current?.onSubmitHotpotDrop?.(ingredientId, pts, pose),
      onLogCatAction: (action: 'feed' | 'wand') =>
        waitingHandlersRef.current?.onLogCatAction?.(action),
    }),
    []
  );

  return (
    <div
      className={`mx-auto w-full space-y-2 transition-[max-width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:space-y-3 ${
        effectiveIsWaiting || isCardGame ? 'max-w-5xl pb-8' : 'max-w-4xl pb-4'
      }`}
    >
      {/* Collapsible & closable multi-channel YouTube livestream bar (New Year theme only) */}
      {theme === 'newyear' && (
        <NewYearStreamBar
          isMusicQuizPlaying={
            isPlaying && !isSpectatingInWaiting && room.meta.gameId === 'music-quiz'
          }
          wakeLockControl={{
            supported: wakeLock.supported,
            enabled: keepAwakeEnabled,
            active: wakeLock.active,
            onToggle: () =>
              setKeepAwakeOverride((prev) => !(prev ?? isCurrentHostNow)),
          }}
        />
      )}

      {/* Portal slot for slim playing-mode top status bar */}
      <div
        ref={setTopBarEl}
        className={isPlaying && !isSpectatingInWaiting ? 'empty:hidden' : 'hidden'}
      />

      {isHostOffline && isPreserveHost && currentUserId !== room.meta.hostId && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-amber-900 shadow-sm">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-amber-500" />
          <span>
            {isPlaying && !isSpectatingInWaiting
              ? '房主暫時離線，遊戲暫停等待房主回來繼續...'
              : '房主暫時離線中，等待房主回來（可繼續煮火鍋、釣魚與聊天）'}
          </span>
        </div>
      )}

      {isHostOffline && !isPreserveHost && isStrictHost && currentUserId !== room.meta.hostId && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-900 shadow-sm">
          <span className="inline-block h-2 w-2 animate-ping rounded-full bg-rose-500" />
          <span>房主已離線，房間即將關閉...</span>
        </div>
      )}

      {isHostOffline && !isPreserveHost && !isStrictHost && nextHostCandidate && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-amber-900 shadow-sm">
          <span className="inline-block h-2 w-2 animate-ping rounded-full bg-amber-500" />
          <span>
            房主已離線，即將自動移交房主權限給「{nextHostCandidate.name}」...
          </span>
        </div>
      )}

      {/* Single Persistent LobbyRoomStage — NEVER unmounts between waiting / picking / question / reveal */}
      {showStage && (
        <LobbyRoomStage
          roomCode={room.meta.code}
          players={effectiveIsWaiting ? players : gamePlayers}
          maxPlayers={
            !effectiveIsWaiting && isPlaying
              ? Math.max(maxPlayers, gamePlayers.length)
              : maxPlayers
          }
          hostId={room.meta.hostId}
          currentUserId={currentUserId}
          stageMode={effectiveIsWaiting ? 'waiting' : playingStageProps?.stageMode || 'question'}
          hostStarting={effectiveIsWaiting ? (waitingState?.hostStarting ?? false) : false}
          canAddBot={effectiveIsWaiting ? (waitingState?.canAddBot ?? false) : false}
          onAddBot={stageCallbacks.onAddBot}
          onMovePose={stageCallbacks.onMovePose}
          onChairClick={stageCallbacks.onChairClick}
          getNow={() => adapter.getServerNow()}
          wardrobeLockOwner={effectiveIsWaiting ? (waitingState?.wardrobeLockOwner ?? null) : null}
          onWardrobeClick={stageCallbacks.onWardrobeClick}
          onArcadeClick={stageCallbacks.onArcadeClick}
          onCancelPendingProp={stageCallbacks.onCancelPendingProp}
          onPlayerClick={stageCallbacks.onPlayerClick}
          kickEvent={effectiveIsWaiting ? (room.meta.kickEvent ?? null) : null}
          readyCount={effectiveIsWaiting ? (waitingState?.readyCount ?? readyNonHostCount) : readyNonHostCount}
          totalReadyTarget={effectiveIsWaiting ? (waitingState?.totalReadyTarget ?? nonHostPlayers.length) : nonHostPlayers.length}
          canStartGame={effectiveIsWaiting ? (waitingState?.canStartGame ?? false) : false}
          startBlockedReason={effectiveIsWaiting ? (waitingState?.startBlockedReason ?? null) : null}
          onStartGame={stageCallbacks.onStartGame}
          gameIcon={waitingState?.gameIcon ?? gameMeta.icon}
          gameTitle={waitingState?.gameTitle ?? gameMeta.title}
          codeCopied={waitingState?.codeCopied ?? false}
          inviteCopied={waitingState?.inviteCopied ?? false}
          canNativeShare={waitingState?.canNativeShare ?? false}
          onCopyCode={stageCallbacks.onCopyCode}
          onCopyInviteUrl={stageCallbacks.onCopyInviteUrl}
          onNativeShare={stageCallbacks.onNativeShare}
          onLeaveClick={stageCallbacks.onLeaveClick}
          pickerId={playingStageProps?.pickerId ?? null}
          totalGuessers={playingStageProps?.totalGuessers}
          answeredPlayerIds={playingStageProps?.answeredPlayerIds}
          roundResults={playingStageProps?.roundResults ?? null}
          remainingSec={playingStageProps?.remainingSec}
          correctOptionLabel={playingStageProps?.correctOptionLabel}
          tableTheme={playingStageProps?.tableTheme ?? 'default'}
          isTurntableSpinning={playingStageProps?.isTurntableSpinning ?? false}
          turntableArtworkUrl={playingStageProps?.turntableArtworkUrl ?? null}
          nextActionLabel={playingStageProps?.nextActionLabel ?? null}
          nextActionHighlight={playingStageProps?.nextActionHighlight ?? false}
          nextWaitingText={playingStageProps?.nextWaitingText ?? null}
          onNextAction={stageCallbacks.onNextAction}
          theme={theme}
          playingPlayerIds={
            isPlaying && isSpectatingInWaiting
              ? room.meta.playingPlayerIds ?? null
              : null
          }
          isCurrentReady={waitingState?.isCurrentReady ?? false}
          onToggleReady={
            isSpectatingInWaiting || isLocallyReturnedToWaiting
              ? undefined
              : stageCallbacks.onToggleReady
          }
          nyCountdownTargetAt={waitingState?.nyCountdownTargetAt ?? null}
          onStartTrialCountdown={stageCallbacks.onStartTrialCountdown}
          onTriggerNewYearAction={stageCallbacks.onTriggerNewYearAction}
          gardenPlots={room.meta.gardenPlots ?? null}
          hotpotFeed={
            (room.feed?.hotpot as Record<string, Record<string, unknown>> | undefined) ??
            null
          }
          catFeed={
            (room.feed?.cat as Record<string, Record<string, unknown>> | undefined) ??
            null
          }
          onGardenPlotAction={stageCallbacks.onGardenPlotAction}
          onUpdatePlazaPlayer={stageCallbacks.onUpdatePlazaPlayer}
          onSubmitHotpotDrop={stageCallbacks.onSubmitHotpotDrop}
          onLogCatAction={stageCallbacks.onLogCatAction}
        />
      )}

      {isLocallyReturnedToWaiting && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/95 px-3.5 py-2 text-xs font-bold text-amber-900 shadow-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 shrink-0 animate-ping rounded-full bg-amber-500" />
            <span>等待房主重開房間，重開後將自動進入新一局...</span>
          </div>
          <button
            type="button"
            onClick={() => setReturnedHistoryId(null)}
            className="shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3 py-1 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100"
          >
            查看結算
          </button>
        </div>
      )}

      {/* Active View Body (modals/notices in waiting, question/guess UI in playing, scoreboard in finished) */}
      {effectiveIsWaiting ? (
        <WaitingRoomView
          room={room}
          currentUserId={currentUserId}
          customQuestions={customQuestions}
          musicTracks={musicTracks}
          onCustomQuestionsLoaded={onCustomQuestionsLoaded}
          onMusicTracksLoaded={onMusicTracksLoaded}
          adapter={adapter}
          onLeave={onLeave}
          externalStage
          onStageStateChange={handleWaitingStateChange}
          secretBankQuestions={secretBankQuestions}
          secretBankEnabled={secretBankEnabled}
          onSecretBankEnabledChange={onSecretBankEnabledChange}
          onHostQuestionOrderChange={setHostQuestionOrder}
          theme={theme}
          isSpectating={isSpectatingInWaiting}
          onOpenSpectator={() => setSpectatorOpen(true)}
        />
      ) : (
        <Suspense
          fallback={
            <div className="rounded-3xl border border-stone-200/80 bg-white/90 p-8 text-center text-sm font-black text-stone-600 shadow-lg">
              正在載入 {gameMeta.icon} {gameMeta.title}...
            </div>
          }
        >
          {(() => {
            const onReturnToWaiting = async () => {
              if (room.meta.hostId !== currentUserId) return;
              if (gameModule.hasPrivateState && adapter.clearRoomPrivateData) {
                await adapter.clearRoomPrivateData(room.meta.code).catch(() => {});
              }
              await adapter.patchRoom(
                room.meta.code,
                gameModule.buildReturnToWaitingPatch(room, adapter.getServerNow())
              );
            };
            const onReplay = gameModule.prepareStartPatch
              ? async () => {
                  if (room.meta.hostId !== currentUserId || !gameModule.prepareStartPatch) return;
                  const activeCount = gamePlayers.filter(
                    (p) => p.online !== false || p.isBot
                  ).length;
                  const validation = gameModule.validateStart(activeCount);
                  if (!validation.ok) {
                    window.alert(validation.reason || '人數不符合開局條件');
                    return;
                  }
                  const startedAt = adapter.getServerNow();
                  const prepared = await gameModule.prepareStartPatch({
                    participants: gamePlayers,
                    settings: (room.meta.settings ?? {}) as Record<string, unknown>,
                    startedAt,
                    serverTimestamp: adapter.getServerTimestamp(),
                  });
                  if (adapter.clearRoomPrivateData) {
                    await adapter.clearRoomPrivateData(room.meta.code).catch(() => {});
                  }
                  if (prepared.clearDrawStrokes && adapter.clearDrawStrokes) {
                    await adapter.clearDrawStrokes(room.meta.code).catch(() => {});
                  }
                  if (prepared.privateStates && adapter.patchPrivateStates) {
                    await adapter.patchPrivateStates(room.meta.code, prepared.privateStates);
                  }
                  const newHistoryId = buildHistoryId(room.meta.code, startedAt);
                  const updates: Record<string, unknown> = {
                    'meta/status': 'playing',
                    'meta/historyId': newHistoryId,
                    actions: null,
                    ...buildGameFeedClearPatch(room.feed),
                    state: prepared.gameState,
                  };
                  for (const p of gamePlayers) {
                    updates[`players/${p.id}/score`] = 0;
                    updates[`players/${p.id}/correctCount`] = 0;
                    updates[`players/${p.id}/streak`] = 0;
                    updates[`players/${p.id}/maxStreak`] = 0;
                    updates[`players/${p.id}/totalResponseMs`] = 0;
                  }
                  await adapter.patchRoom(room.meta.code, updates);
                  if (adapter.recordHistory) {
                    void adapter
                      .recordHistory(
                        buildHistoryEntryFromRoom(
                          {
                            ...gameRoom,
                            meta: {
                              ...gameRoom.meta,
                              status: 'playing',
                              historyId: newHistoryId,
                            },
                          },
                          { id: newHistoryId, createdAt: startedAt, updatedAt: startedAt }
                        )
                      )
                      .catch(() => {});
                  }
                }
              : undefined;
            const node = gameModule.renderGameView({
              room: gameRoom,
              currentUserId,
              adapter,
              onLeave,
              onReturnToWaiting,
              onReturnToRoom:
                status === 'finished' && room.meta.hostId !== currentUserId
                  ? () => setReturnedHistoryId(currentHistoryKey)
                  : undefined,
              onReplay,
              topBarEl,
              customQuestions,
              musicTracks,
              onTurntableSpinningChange: handleTurntableSpinningChange,
              onRemainingSecChange: handleRemainingSecChange,
              onRegisterNextAction: handleRegisterNextAction,
              secretBankQuestions,
              secretBankEnabled,
              hostQuestionOrder,
              onHostQuestionOrderChange: setHostQuestionOrder,
              theme,
            });
            return isCardGame ? (
              <React.Fragment key={`${gameId}:${room.meta.historyId ?? 'active'}`}>
                {node}
              </React.Fragment>
            ) : (
              node
            );
          })()}
        </Suspense>
      )}

      {/* Read-only Spectator Modal for New Year plaza players */}
      <GameSpectatorModal
        open={spectatorOpen && isSpectatingInWaiting}
        onClose={() => setSpectatorOpen(false)}
        room={gameRoom}
        currentUserId={currentUserId}
        adapter={adapter}
        customQuestions={customQuestions}
        musicTracks={musicTracks}
        theme={theme}
      />

      {/* Persistent draggable room-wide floating chat (New Year theme only) */}
      {theme === 'newyear' && (
        <NewYearFloatingChat
          roomCode={room.meta.code}
          currentUserId={currentUserId}
          currentUserName={room.players?.[currentUserId]?.name || '玩家'}
          currentUserColor={room.players?.[currentUserId]?.color}
          adapter={adapter}
          isGamePlaying={isPlaying && !isSpectatingInWaiting}
        />
      )}
    </div>
  );
};
