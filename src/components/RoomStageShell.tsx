import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { getGameMeta } from '../platform/gameRegistry';
import {
  buildGameFeedClearPatch,
  buildReturnToWaitingPlayersPatch,
} from '../platform/plazaRewards';
import type { ChairDef, RoomPropDef } from '../platform/roomGeometry';
import type { AppThemeId } from '../platform/theme';
import type {
  GardenPlotActionResult,
  PlayerLobbyPose,
  PlayerState,
  RoomAdapter,
  RoomData,
} from '../platform/types';
import type { MusicGameState, MusicTrack } from '../games/music-quiz/types';
import { MusicQuizView } from '../games/music-quiz/MusicQuizView';
import type { QuizGameState, QuizQuestion } from '../games/quick-quiz/types';
import { QuickQuizView } from '../games/quick-quiz/QuickQuizView';
import { TimeBombView } from '../games/time-bomb/TimeBombView';
import { NightOfTheNinjaView } from '../games/night-of-the-ninja/NightOfTheNinjaView';
import { DrawGuessView } from '../games/draw-and-guess/DrawGuessView';
import { OneNightWerewolfView } from '../games/one-night-werewolf/OneNightWerewolfView';
import { GameSpectatorModal } from './GameSpectatorModal';
import { LobbyRoomStage } from './LobbyRoomStage';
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
  const isMusicQuiz = gameId === 'music-quiz';
  const isTimeBomb = gameId === 'time-bomb';
  const isNinja = gameId === 'night-of-the-ninja';
  const isDrawGuess = gameId === 'draw-and-guess';
  const isWerewolf = gameId === 'one-night-werewolf';
  const isCardGame = isTimeBomb || isNinja || isDrawGuess || isWerewolf;
  const [spectatorOpen, setSpectatorOpen] = useState(false);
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
  const effectiveIsWaiting = isWaiting || isSpectatingInWaiting;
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

  // Live audio/timer state pushed from active game views
  const [isTurntableSpinning, setIsTurntableSpinning] = useState(false);
  const [liveRemainingSec, setLiveRemainingSec] = useState<number | undefined>(
    undefined
  );
  // Reset cached live timer & turntable when returning to waiting room
  const isPlayingMeta = room.meta.status === 'playing';
  useEffect(() => {
    if (!isPlayingMeta) {
      setLiveRemainingSec(undefined);
      setIsTurntableSpinning(false);
    }
  }, [isPlayingMeta]);
  // Host-only shuffled question order for strictHost rooms (kept out of public RTDB settings)
  const [hostQuestionOrder, setHostQuestionOrder] = useState<string[]>([]);

  // Host offline detection: strictHost rooms disconnect everyone; normal rooms hand over after 8s
  const hostPlayer = room.players?.[room.meta.hostId];
  const isHostOffline =
    Boolean(room.meta.hostId) &&
    (!hostPlayer || hostPlayer.online === false);
  const nextHostCandidate = useMemo(() => {
    if (isStrictHost) return null;
    const onlineReal = players.filter(
      (p) => !p.isBot && p.online !== false && p.id !== room.meta.hostId
    );
    return onlineReal[0] || null;
  }, [players, room.meta.hostId, isStrictHost]);

  const nextHostCandidateId = nextHostCandidate?.id ?? null;

  useEffect(() => {
    if (!isHostOffline) return;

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

  const handleTurntableSpinningChange = useCallback((spinning: boolean) => {
    setIsTurntableSpinning(spinning);
  }, []);

  const handleRemainingSecChange = useCallback((sec: number | undefined) => {
    setLiveRemainingSec(sec);
  }, []);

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

      const autoNextRound =
        (room.meta.settings as { autoNextRound?: boolean } | undefined)
          ?.autoNextRound ?? true;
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
      const autoNextRound =
        (room.meta.settings as { autoNextRound?: boolean } | undefined)
          ?.autoNextRound ?? true;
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
      {/* Portal slot for slim playing-mode top status bar */}
      <div
        ref={setTopBarEl}
        className={isPlaying && !isSpectatingInWaiting ? 'empty:hidden' : 'hidden'}
      />

      {isHostOffline && isStrictHost && currentUserId !== room.meta.hostId && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-900 shadow-sm">
          <span className="inline-block h-2 w-2 animate-ping rounded-full bg-rose-500" />
          <span>房主已離線，房間即將關閉...</span>
        </div>
      )}

      {isHostOffline && !isStrictHost && nextHostCandidate && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-amber-900 shadow-sm">
          <span className="inline-block h-2 w-2 animate-ping rounded-full bg-amber-500" />
          <span>
            房主已離線，即將自動移交房主權限給「{nextHostCandidate.name}」...
          </span>
        </div>
      )}

      {isSpectatingInWaiting && (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-400/50 bg-stone-950/85 px-3.5 py-2 text-xs font-extrabold text-amber-200 shadow-sm backdrop-blur-xs">
          <span>🎮</span>
          <span>
            {gameMeta.title} 進行中（{gamePlayers.length} 人已入場）— 你可繼續留在廣場／菜園自由活動！
          </span>
          <button
            type="button"
            onClick={() => setSpectatorOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-black text-stone-950 shadow-xs transition hover:bg-amber-300"
          >
            <Eye className="h-3 w-3" /> 觀察模式
          </button>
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
          playingPlayerIds={isPlaying ? room.meta.playingPlayerIds ?? null : null}
          isCurrentReady={waitingState?.isCurrentReady ?? false}
          onToggleReady={
            isSpectatingInWaiting ? undefined : stageCallbacks.onToggleReady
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
        (() => {
          switch (gameId) {
            case 'one-night-werewolf':
              return (
                <OneNightWerewolfView
                  room={gameRoom}
                  currentUserId={currentUserId}
                  adapter={adapter}
                  onBackToLobby={() => void onLeave()}
                />
              );
            case 'time-bomb':
              return (
                <TimeBombView
                  room={gameRoom}
                  currentUserId={currentUserId}
                  adapter={adapter}
                  onBackToLobby={() => void onLeave()}
                />
              );
            case 'night-of-the-ninja':
              return (
                <NightOfTheNinjaView
                  room={gameRoom}
                  currentUserId={currentUserId}
                  adapter={adapter}
                  onBackToLobby={() => void onLeave()}
                />
              );
            case 'draw-and-guess':
              return (
                <DrawGuessView
                  room={gameRoom}
                  currentUserId={currentUserId}
                  adapter={adapter}
                  onBackToLobby={async () => {
                    if (room.meta.hostId === currentUserId) {
                      if (adapter.clearRoomPrivateData) {
                        await adapter.clearRoomPrivateData(room.meta.code).catch(() => {});
                      }
                      await adapter.patchRoom(room.meta.code, {
                        'meta/status': 'waiting',
                        state: null,
                        ...buildGameFeedClearPatch(room.feed),
                        ...buildReturnToWaitingPlayersPatch(room, adapter.getServerNow()),
                        actions: null,
                      });
                    }
                  }}
                  onLeave={onLeave}
                />
              );
            case 'music-quiz':
              return (
                <MusicQuizView
                  room={gameRoom}
                  currentUserId={currentUserId}
                  tracks={musicTracks}
                  adapter={adapter}
                  onBackToLobby={() => void onLeave()}
                  hideStage
                  topBarTarget={topBarEl}
                  onTurntableSpinningChange={handleTurntableSpinningChange}
                  onRemainingSecChange={handleRemainingSecChange}
                  onRegisterNextAction={handleRegisterNextAction}
                />
              );
            default:
              return (
                <QuickQuizView
                  room={gameRoom}
                  currentUserId={currentUserId}
                  customQuestions={customQuestions}
                  adapter={adapter}
                  onBackToLobby={() => void onLeave()}
                  hideStage
                  topBarTarget={topBarEl}
                  onRemainingSecChange={handleRemainingSecChange}
                  onRegisterNextAction={handleRegisterNextAction}
                  secretBankQuestions={secretBankQuestions}
                  secretBankEnabled={secretBankEnabled}
                  hostQuestionOrder={hostQuestionOrder}
                  onHostQuestionOrderChange={setHostQuestionOrder}
                />
              );
          }
        })()
      )}

      {/* Read-only Spectator Modal for New Year plaza players */}
      <GameSpectatorModal
        open={spectatorOpen && isSpectatingInWaiting}
        onClose={() => setSpectatorOpen(false)}
        room={gameRoom}
        currentUserId={currentUserId}
        adapter={adapter}
      />
    </div>
  );
};
