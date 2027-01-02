import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  Disc3,
  Flame,
  Home,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  Shuffle,
  SkipForward,
  Sparkles,
  Target,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CrewmateBadge } from '../../components/CrewmateAvatar';
import { LobbyRoomStage } from '../../components/LobbyRoomStage';
import {
  buildHistoryEntryFromRoom,
  buildHistoryId,
  buildHistoryPlayersMap,
} from '../../platform/gameHistory';
import {
  buildGameFeedClearPatch,
  buildReturnToWaitingPlayersPatch,
  buildTop3PlazaPtsPatch,
} from '../../platform/plazaRewards';
import type { PlayerState, RoomAdapter, RoomData } from '../../platform/types';
import {
  formatScore,
  formatSeconds,
  generateId,
  sfx,
} from '../../platform/utils';
import {
  deduplicateTracks,
  DEFAULT_PLAYLIST_ID,
  loadPresetPlaylist,
  PRESET_PLAYLISTS,
  searchItunesTracks,
  shuffleTracks,
} from './itunesApi';
import {
  buildMaskedTitle,
  DJ_BASE_REWARD,
  DJ_MAX_REWARD,
  DJ_ZERO_SOLVER_PENALTY,
  evaluateMusicGuess,
  evaluateMusicRound,
  getTrackSignature,
  stripTrackSubtitles,
} from './matching';
import type {
  MusicGameState,
  MusicGuessFeedItem,
  MusicQuizSettings,
  MusicSolveAction,
  MusicTrack,
} from './types';

interface MusicQuizViewProps {
  room: RoomData;
  currentUserId: string;
  tracks: MusicTrack[] | null;
  adapter: RoomAdapter;
  onBackToLobby: () => void;
  onReturnToRoom?: () => void;
  hideStage?: boolean;
  topBarTarget?: HTMLElement | null;
  onTurntableSpinningChange?: (spinning: boolean) => void;
  onRemainingSecChange?: (sec: number | undefined) => void;
  onRegisterNextAction?: (fn: (() => void) | null) => void;
  readOnly?: boolean;
  theme?: import('../../platform/theme').AppThemeId;
}

const BOT_WRONG_GUESSES = [
  '這首好耳熟！',
  '前奏聽過耶',
  '是不是周杰倫？',
  '等等我想一下',
  '告白氣球',
  '小幸運',
  'Lemon',
  '晴天',
];

const QUICK_ARTISTS = [
  '周杰倫',
  '五月天',
  'YOASOBI',
  '告五人',
  '林俊傑',
  'Taylor Swift',
  '米津玄師',
];

export const MusicQuizView: React.FC<MusicQuizViewProps> = ({
  room,
  currentUserId,
  tracks,
  adapter,
  onBackToLobby,
  onReturnToRoom,
  hideStage = false,
  topBarTarget = null,
  onTurntableSpinningChange,
  onRemainingSecChange,
  onRegisterNextAction,
  readOnly = false,
  theme = 'default',
}) => {
  const isHost = !readOnly && room.meta.hostId === currentUserId;
  const isTabletop = theme === 'tabletop';
  const gameState = room.state as unknown as MusicGameState | null;
  const settings = room.meta.settings as unknown as MusicQuizSettings;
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
  const me = room.players?.[currentUserId];

  const isVersus = (gameState?.mode || settings.mode) === 'versus';
  const pickerId = isVersus ? gameState?.pickerId || null : null;
  const isPicker = Boolean(pickerId && pickerId === currentUserId);
  const pickerPlayer = pickerId ? room.players?.[pickerId] : undefined;
  const targetScore = gameState?.targetScore || settings.targetScore || 3000;

  const trackMap = useMemo(() => {
    const map = new Map<string, MusicTrack>();
    (tracks || []).forEach((t) => map.set(t.id, t));
    return map;
  }, [tracks]);

  const activeTrack = useMemo<MusicTrack | null>(() => {
    if (!gameState) return null;
    if (gameState.currentTrack) return gameState.currentTrack;
    if (gameState.trackId && trackMap.has(gameState.trackId)) {
      return trackMap.get(gameState.trackId) || null;
    }
    return (tracks || [])[gameState.roundIndex] || null;
  }, [gameState, trackMap, tracks]);

  // --- Shared game timer & guess state ---
  const [now, setNow] = useState(() => adapter.getServerNow());
  const [autoNextRemainSec, setAutoNextRemainSec] = useState<number>(3);
  const [guessInput, setGuessInput] = useState('');
  const [localNudge, setLocalNudge] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [hasAudioEnded, setHasAudioEnded] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioError, setAudioError] = useState(false);

  // --- Versus DJ song picker state ---
  const [pickQuery, setPickQuery] = useState('');
  const [pickResults, setPickResults] = useState<MusicTrack[]>([]);
  const [pickSearching, setPickSearching] = useState(false);
  const [pickError, setPickError] = useState('');
  const [selectedPickTrack, setSelectedPickTrack] = useState<MusicTrack | null>(
    null
  );
  const [pickAliases, setPickAliases] = useState('');
  const [previewingPickId, setPreviewingPickId] = useState<string | null>(null);
  const [submittingPick, setSubmittingPick] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pickAudioRef = useRef<HTMLAudioElement | null>(null);
  const feedListRef = useRef<HTMLDivElement | null>(null);
  const playedRoundKeyRef = useRef<string>('');
  const hasAudioEndedRef = useRef(false);
  const lastAudioRoundRef = useRef<string | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const mutedRef = useRef(false);
  const revealingRef = useRef(false);
  const skippingPickRef = useRef(false);
  const autoNextFiredRoundRef = useRef<number | null>(null);
  const lastSoundPhaseRef = useRef('');
  const lastUrgentSecRef = useRef(-1);
  const lastGuessSentAtRef = useRef(0);
  const autoNextRound = settings.autoNextRound ?? true;

  const solveBucket = gameState ? `r${gameState.roundIndex}` : '';
  const feedBucket = gameState ? `g${gameState.roundIndex}` : '';

  const roundSolves = useMemo(
    () =>
      (solveBucket ? room.actions?.[solveBucket] : undefined) as
        | Record<string, MusicSolveAction>
        | undefined,
    [room.actions, solveBucket]
  );

  const guessFeed = useMemo<MusicGuessFeedItem[]>(() => {
    const raw = (
      feedBucket
        ? (room.feed?.[feedBucket] ?? room.actions?.[feedBucket])
        : undefined
    ) as Record<string, MusicGuessFeedItem> | undefined;
    if (!raw) return [];
    return Object.values(raw)
      .filter((item): item is MusicGuessFeedItem => Boolean(item && item.text))
      .sort((a, b) => (a.at || 0) - (b.at || 0))
      .slice(-24);
  }, [room.feed, room.actions, feedBucket]);

  const activePlayers = useMemo(() => {
    const online = players.filter((p) => p.online !== false);
    return online.length > 0 ? online : players;
  }, [players]);

  const mySolve = roundSolves?.[currentUserId];
  const solvedPlayerIds = useMemo(
    () =>
      roundSolves
        ? Object.keys(roundSolves).filter((uid) => uid !== pickerId)
        : [],
    [roundSolves, pickerId]
  );
  const solvedCount = solvedPlayerIds.length;
  const activeSolvedCount = useMemo(
    () =>
      activePlayers.filter(
        (p) => p.id !== pickerId && Boolean(roundSolves?.[p.id])
      ).length,
    [activePlayers, pickerId, roundSolves]
  );
  const totalGuessers = isVersus
    ? Math.max(1, players.length - (pickerId ? 1 : 0))
    : players.length;
  const activeTotalGuessers = isVersus
    ? Math.max(
        1,
        activePlayers.filter((p) => p.id !== pickerId).length
      )
    : activePlayers.length;

  const usedTrackIdSet = useMemo(
    () => new Set(gameState?.usedTrackIds || []),
    [gameState?.usedTrackIds]
  );
  const usedTrackSigSet = useMemo(
    () => new Set(gameState?.usedTrackSignatures || []),
    [gameState?.usedTrackSignatures]
  );
  const isTrackAlreadyUsed = (t: MusicTrack): boolean => {
    const sig = getTrackSignature(t);
    return (
      usedTrackIdSet.has(t.id) || (Boolean(sig) && usedTrackSigSet.has(sig))
    );
  };

  const stopPickPreview = () => {
    if (pickAudioRef.current) {
      pickAudioRef.current.pause();
      pickAudioRef.current.currentTime = 0;
    }
    setPreviewingPickId(null);
  };

  // Timer tick during picking & question phases
  useEffect(() => {
    if (
      !gameState ||
      (gameState.phase !== 'question' && gameState.phase !== 'picking')
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setNow(adapter.getServerNow());
    }, 100);
    return () => window.clearInterval(id);
  }, [gameState?.phase, gameState?.roundIndex, adapter]);

  const elapsedMs = gameState
    ? Math.max(0, now - gameState.roundStartedAt)
    : 0;
  const activeLimitSec =
    gameState?.phase === 'picking'
      ? gameState.pickTimeLimitSec || settings.pickTimeLimitSec || 45
      : gameState?.timeLimitSec || 30;
  const timeLimitMs = activeLimitSec * 1000;
  const remainingMs = Math.max(0, timeLimitMs - elapsedMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressPct = Math.max(
    0,
    Math.min(100, (remainingMs / timeLimitMs) * 100)
  );

  useEffect(() => {
    if (!onTurntableSpinningChange) return;
    onTurntableSpinningChange(
      gameState?.phase === 'question' && isAudioPlaying
    );
  }, [onTurntableSpinningChange, gameState?.phase, isAudioPlaying]);

  useEffect(() => {
    if (!onRemainingSecChange) return;
    if (gameState?.phase === 'question' || gameState?.phase === 'picking') {
      onRemainingSecChange(remainingSec);
    } else if (gameState?.phase === 'reveal' && autoNextRound) {
      onRemainingSecChange(Math.max(1, autoNextRemainSec));
    } else {
      onRemainingSecChange(undefined);
    }
  }, [onRemainingSecChange, gameState?.phase, remainingSec, autoNextRound, autoNextRemainSec]);

  // Reset per-round local state
  useEffect(() => {
    revealingRef.current = false;
    skippingPickRef.current = false;
    lastUrgentSecRef.current = -1;
    setGuessInput('');
    setLocalNudge(null);
    setSelectedPickTrack(null);
    setPickAliases('');
    setPickError('');
    setSubmittingPick(false);
    stopPickPreview();
  }, [gameState?.roundIndex, gameState?.phase]);

  // Auto-scroll only the internal guess feed (never pulls the outer page)
  useEffect(() => {
    if (feedListRef.current) {
      feedListRef.current.scrollTop = feedListRef.current.scrollHeight;
    }
  }, [guessFeed.length]);

  // Sync round audio playback (plays once per round, never loops or replays;
  // resets round flags synchronously via refs before checking playability to prevent stale silent rounds)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.loop = false;

    const currentRound = gameState
      ? `${gameState.roundIndex}_${gameState.roundStartedAt}`
      : null;
    if (lastAudioRoundRef.current !== currentRound) {
      lastAudioRoundRef.current = currentRound;
      hasAudioEndedRef.current = false;
      playedRoundKeyRef.current = '';
      pendingSeekRef.current = null;
      setHasAudioEnded(false);
      setAudioError(false);
      setAutoplayBlocked(false);
    }

    if (
      !gameState ||
      !activeTrack ||
      gameState.phase === 'podium' ||
      gameState.phase === 'picking'
    ) {
      pendingSeekRef.current = null;
      audio.pause();
      setIsAudioPlaying(false);
      return;
    }

    if (gameState.phase === 'question') {
      const roundKey = `${gameState.roundIndex}_${gameState.roundStartedAt}_${activeTrack.id}`;
      if (hasAudioEndedRef.current || playedRoundKeyRef.current === roundKey) {
        return;
      }
      playedRoundKeyRef.current = roundKey;

      const startOffset = Math.min(
        24,
        Math.max(0, (adapter.getServerNow() - gameState.roundStartedAt) / 1000)
      );
      if (audio.src !== activeTrack.previewUrl) {
        audio.src = activeTrack.previewUrl;
        pendingSeekRef.current = startOffset > 2.5 ? startOffset : null;
        audio.load();
      } else if (
        audio.readyState >= 1 &&
        Math.abs(audio.currentTime - startOffset) > 2.5
      ) {
        try {
          audio.currentTime = startOffset;
        } catch {
          pendingSeekRef.current = startOffset;
        }
      }
      audio.loop = false;
      audio.muted = mutedRef.current;
      audio.volume = 0.72;
      setAudioError(false);

      const p = audio.play();
      if (p) {
        p.then(() => {
          setAutoplayBlocked(false);
          setAudioError(false);
          setIsAudioPlaying(true);
        }).catch((err: unknown) => {
          const errName =
            err && typeof err === 'object' && 'name' in err
              ? String((err as { name?: unknown }).name || '')
              : '';
          if (errName === 'AbortError') {
            // Normal interruption from src reload/pause; allow next call to proceed
            if (playedRoundKeyRef.current === roundKey) {
              playedRoundKeyRef.current = '';
            }
            return;
          }
          setIsAudioPlaying(false);
          if (errName === 'NotAllowedError') {
            setAutoplayBlocked(true);
          } else {
            setAudioError(true);
          }
        });
      }
    }
  }, [
    gameState?.roundIndex,
    gameState?.phase,
    gameState?.roundStartedAt,
    activeTrack?.id,
    activeTrack?.previewUrl,
    adapter,
  ]);

  useEffect(() => {
    mutedRef.current = muted;
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      pickAudioRef.current?.pause();
    };
  }, []);

  // Last 5-second tick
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

  // Reveal / podium sound cues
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

  const handleUnlockAudio = () => {
    const audio = audioRef.current;
    if (!audio || !activeTrack || !gameState) return;
    const syncOffset = Math.min(
      26,
      Math.max(0, (adapter.getServerNow() - gameState.roundStartedAt) / 1000)
    );
    const needReload = audio.src !== activeTrack.previewUrl || audioError;
    if (needReload) {
      audio.src = activeTrack.previewUrl;
      pendingSeekRef.current = syncOffset > 2.5 ? syncOffset : null;
      audio.load();
    } else if (audio.readyState >= 1) {
      try {
        audio.currentTime = syncOffset;
      } catch {
        pendingSeekRef.current = syncOffset;
      }
    }
    hasAudioEndedRef.current = false;
    setHasAudioEnded(false);
    setAudioError(false);
    audio.loop = false;
    audio.muted = false;
    mutedRef.current = false;
    setMuted(false);
    audio
      .play()
      .then(() => {
        setAutoplayBlocked(false);
        setAudioError(false);
        setIsAudioPlaying(true);
      })
      .catch((err: unknown) => {
        const errName =
          err && typeof err === 'object' && 'name' in err
            ? String((err as { name?: unknown }).name || '')
            : '';
        if (errName === 'NotAllowedError') {
          setAutoplayBlocked(true);
        } else if (errName !== 'AbortError') {
          setAudioError(true);
        }
        setIsAudioPlaying(false);
      });
  };

  // --- Versus DJ Picker Handlers ---
  const togglePickPreview = (t: MusicTrack) => {
    if (previewingPickId === t.id) {
      stopPickPreview();
      return;
    }
    if (!pickAudioRef.current) {
      pickAudioRef.current = new Audio();
      pickAudioRef.current.volume = 0.65;
      pickAudioRef.current.onended = () => setPreviewingPickId(null);
    }
    pickAudioRef.current.src = t.previewUrl;
    pickAudioRef.current.play().catch(() => {
      setPreviewingPickId(null);
    });
    setPreviewingPickId(t.id);
  };

  const runPickSearch = async (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    setPickError('');
    setPickSearching(true);
    try {
      const found = await searchItunesTracks(trimmed, 14);
      setPickResults(found);
      if (found.length === 0) {
        setPickError(`找不到「${trimmed}」的可試聽歌曲，換個關鍵字試試`);
      }
    } catch (err) {
      setPickError(err instanceof Error ? err.message : '搜尋失敗');
    } finally {
      setPickSearching(false);
    }
  };

  const launchTrackForGuessing = async (chosenTrack: MusicTrack) => {
    if (readOnly || !gameState || gameState.phase !== 'picking' || submittingPick) return;
    if (isTrackAlreadyUsed(chosenTrack)) {
      setPickError('這首歌本局已經播放過了，請改選其他歌曲！');
      return;
    }
    setSubmittingPick(true);
    stopPickPreview();
    sfx.submit();

    const extraAliases = pickAliases
      .split(/[,，、]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedAliases = Array.from(
      new Set([...(chosenTrack.aliases || []), ...extraAliases])
    );
    const finalTrack: MusicTrack = {
      id: chosenTrack.id,
      trackName: chosenTrack.trackName,
      artistName: chosenTrack.artistName,
      previewUrl: chosenTrack.previewUrl,
      ...(chosenTrack.artworkUrl ? { artworkUrl: chosenTrack.artworkUrl } : {}),
      ...(mergedAliases.length > 0 ? { aliases: mergedAliases } : {}),
    };

    const nextUsed = Array.from(
      new Set([...(gameState.usedTrackIds || []), finalTrack.id])
    );
    const sig = getTrackSignature(finalTrack);
    const nextUsedSigs = Array.from(
      new Set([...(gameState.usedTrackSignatures || []), ...(sig ? [sig] : [])])
    );

    const nextState: MusicGameState = {
      ...gameState,
      phase: 'question',
      roundStartedAt: adapter.getServerTimestamp() as number,
      trackId: finalTrack.id,
      currentTrack: finalTrack,
      usedTrackIds: nextUsed,
      usedTrackSignatures: nextUsedSigs,
      lastRoundResults: null,
    };

    try {
      const ok = await adapter.updateGameStateIfMatch(
        room.meta.code,
        gameState.roundIndex,
        'picking',
        nextState as unknown as Record<string, unknown>
      );
      if (!ok) {
        setPickError('本回合已切換或逾時跳過');
      }
    } catch {
      setPickError('送出歌曲失敗，請再試一次');
    } finally {
      setSubmittingPick(false);
    }
  };

  const handleRandomPick = async () => {
    if (readOnly || submittingPick) return;
    setPickError('');
    setPickSearching(true);
    try {
      const presetOrder = [
        DEFAULT_PLAYLIST_ID,
        ...PRESET_PLAYLISTS.map((p) => p.id).filter(
          (id) => id !== DEFAULT_PLAYLIST_ID
        ),
      ];
      let picked: MusicTrack | null = null;
      for (const pid of presetOrder) {
        const pool = await loadPresetPlaylist(pid);
        const unused = pool.filter((t) => !isTrackAlreadyUsed(t));
        if (unused.length > 0) {
          picked = unused[Math.floor(Math.random() * unused.length)];
          break;
        }
      }
      if (!picked) {
        setPickError('預設曲庫歌曲本局皆已播過，請手動搜尋其他歌曲');
        if (isHost && pickerPlayer?.isBot) {
          window.setTimeout(() => void handleSkipPickerRef.current(), 1200);
        }
        return;
      }
      await launchTrackForGuessing(picked);
    } catch {
      setPickError('隨機挑歌失敗，請手動搜尋');
      if (isHost && pickerPlayer?.isBot) {
        window.setTimeout(() => void handleSkipPickerRef.current(), 1200);
      }
    } finally {
      setPickSearching(false);
    }
  };

  // Compute next online DJ in versus mode relative to current pickerId's slot in turnOrder
  const getNextPickerId = (currentRoundIdx: number): string => {
    const activeIds = activePlayers.map((p) => p.id);
    const activeSet = new Set(activeIds);
    const fullOrder = gameState?.turnOrder && gameState.turnOrder.length > 0
      ? gameState.turnOrder
      : activeIds;
    const curId = gameState?.pickerId;
    const curIdx = curId ? fullOrder.indexOf(curId) : -1;
    if (curIdx >= 0) {
      for (let step = 1; step <= fullOrder.length; step++) {
        const cand = fullOrder[(curIdx + step) % fullOrder.length];
        if (activeSet.has(cand)) return cand;
      }
    }
    return activeIds[(currentRoundIdx + 1) % activeIds.length] || activeIds[0];
  };

  const handleSkipPicker = async () => {
    if (!isHost || !gameState || gameState.phase !== 'picking') return;
    if (skippingPickRef.current) return;
    skippingPickRef.current = true;

    const nextIdx = gameState.roundIndex + 1;
    const nextPickerId = getNextPickerId(gameState.roundIndex);
    const nextState: MusicGameState = {
      ...gameState,
      phase: 'picking',
      roundIndex: nextIdx,
      roundStartedAt: adapter.getServerTimestamp() as number,
      pickerId: nextPickerId,
      currentTrack: null,
      trackId: null,
      lastRoundResults: null,
    };
    try {
      await adapter.updateGameStateIfMatch(
        room.meta.code,
        gameState.roundIndex,
        'picking',
        nextState as unknown as Record<string, unknown>
      );
    } catch {
      skippingPickRef.current = false;
    }
  };

  const handleSkipPickerRef = useRef(handleSkipPicker);
  useEffect(() => {
    handleSkipPickerRef.current = handleSkipPicker;
  });

  // Host auto-skips if DJ times out picking a song (or ends gracefully if <2 active players handled below)
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'picking') return;
    if (isVersus && activePlayers.length < 2) return;
    if (remainingMs <= 0) {
      void handleSkipPickerRef.current();
    }
  }, [isHost, gameState?.phase, gameState?.roundIndex, remainingMs <= 0, isVersus, activePlayers.length]);

  const djOffline = !pickerPlayer || pickerPlayer.online === false;
  const pickerPlayerId = pickerPlayer?.id ?? null;

  // Host auto-skips departed or offline DJ after 3.5s so the match never stalls
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'picking' || !isVersus) {
      return;
    }
    if (activePlayers.length < 2) return;
    if (!djOffline) return;
    const t = window.setTimeout(() => {
      void handleSkipPickerRef.current();
    }, 3500);
    return () => window.clearTimeout(t);
  }, [isHost, gameState?.phase, gameState?.roundIndex, isVersus, djOffline, pickerPlayerId, activePlayers.length]);

  // Bot DJ auto-picks a song in local testing
  useEffect(() => {
    if (
      !isHost ||
      !gameState ||
      gameState.phase !== 'picking' ||
      !pickerPlayer?.isBot
    ) {
      return;
    }
    const t = window.setTimeout(() => {
      void handleRandomPick();
    }, 2000);
    return () => window.clearTimeout(t);
  }, [isHost, gameState?.phase, gameState?.roundIndex, pickerPlayer?.isBot]);

  // Single atomic multi-path write for reveal
  const handleReveal = async () => {
    if (!isHost || !gameState || gameState.phase !== 'question') return;
    if (revealingRef.current) return;
    revealingRef.current = true;

    try {
      const { results, playerPatches } = evaluateMusicRound(
        room.players,
        (roundSolves || null) as Record<string, unknown> | null,
        gameState.timeLimitSec,
        pickerId,
        gameState.roundStartedAt
      );

      const nextState: MusicGameState = {
        ...gameState,
        phase: 'reveal',
        lastRoundResults: results,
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
      console.warn('MusicQuiz reveal failed:', err);
    }
  };

  const handleRevealRef = useRef(handleReveal);
  useEffect(() => {
    handleRevealRef.current = handleReveal;
  });

  // Host auto-reveals when timer expires or all ONLINE non-DJ guessers solved (ref prevents stale closure!)
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'question') return;
    const allSolved =
      activeTotalGuessers > 0 && activeSolvedCount >= activeTotalGuessers;
    const autoReveal = settings.autoRevealWhenAllSolved ?? true;
    if (remainingMs <= 0 || (autoReveal && allSolved)) {
      const delay = allSolved && remainingMs > 0 ? 700 : 0;
      const t = window.setTimeout(() => {
        void handleRevealRef.current();
      }, delay);
      return () => window.clearTimeout(t);
    }
  }, [
    isHost,
    gameState?.phase,
    gameState?.roundIndex,
    remainingMs <= 0,
    activeSolvedCount,
    activeTotalGuessers,
    settings.autoRevealWhenAllSolved,
  ]);

  // Simulate bot guessers in local mode (excluding bot if it's the DJ)
  useEffect(() => {
    if (!isHost || !gameState || !activeTrack || gameState.phase !== 'question')
      return;
    const bots = players.filter(
      (p) => p.isBot && p.id !== pickerId && !roundSolves?.[p.id]
    );
    if (bots.length === 0) return;

    const timers: number[] = [];
    bots.forEach((bot) => {
      let wrongTimer: number | null = null;
      const willSolve = Math.random() < 0.72;
      const solveDelay = willSolve
        ? 5000 + Math.random() * Math.min(15000, timeLimitMs * 0.65)
        : Infinity;

      if (Math.random() < 0.55) {
        const wrongDelay = 2400 + Math.random() * 5500;
        if (wrongDelay < solveDelay - 300) {
          wrongTimer = window.setTimeout(() => {
            const msgId = generateId('m');
            const guessMsg: MusicGuessFeedItem = {
              id: msgId,
              uid: bot.id,
              name: bot.name,
              ...(bot.color ? { color: bot.color } : {}),
              ...(bot.hat ? { hat: bot.hat } : {}),
              text: BOT_WRONG_GUESSES[
                Math.floor(Math.random() * BOT_WRONG_GUESSES.length)
              ],
              kind: 'guess',
              at: adapter.getServerTimestamp() as number,
            };
            void adapter.submitFeedMessage(
              room.meta.code,
              feedBucket,
              msgId,
              guessMsg as unknown as Record<string, unknown>
            );
          }, wrongDelay);
          timers.push(wrongTimer);
        }
      }

      if (willSolve) {
        timers.push(
          window.setTimeout(() => {
            if (wrongTimer !== null) window.clearTimeout(wrongTimer);
            const ts = adapter.getServerTimestamp() as number;
            const msgId = generateId('m');
            const solveAction: MusicSolveAction = {
              solved: true,
              answeredAt: ts,
            };
            const solvedMsg: MusicGuessFeedItem = {
              id: msgId,
              uid: bot.id,
              name: bot.name,
              ...(bot.color ? { color: bot.color } : {}),
              ...(bot.hat ? { hat: bot.hat } : {}),
              text: '猜中了這首歌！🎉',
              kind: 'solved',
              at: ts,
            };
            void adapter.patchRoom(room.meta.code, {
              [`actions/${solveBucket}/${bot.id}`]: solveAction,
              [`feed/${feedBucket}/${msgId}`]: solvedMsg,
            });
          }, solveDelay)
        );
      }
    });

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [isHost, gameState?.roundIndex, gameState?.phase, pickerId, activeTrack?.id]);

  const handleSubmitGuess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      readOnly ||
      !gameState ||
      !activeTrack ||
      gameState.phase !== 'question' ||
      isPicker ||
      mySolve ||
      remainingMs <= 0
    ) {
      return;
    }

    const raw = guessInput.trim();
    if (!raw) return;

    const nowMs = Date.now();
    if (nowMs - lastGuessSentAtRef.current < 420) return;
    lastGuessSentAtRef.current = nowMs;

    setGuessInput('');
    const verdict = evaluateMusicGuess(raw, activeTrack);

    if (verdict === 'correct') {
      sfx.correct();
      setLocalNudge(null);
      const serverNow = adapter.getServerNow();
      const solveElapsed = Math.min(
        timeLimitMs,
        Math.max(0, serverNow - gameState.roundStartedAt)
      );
      const ts = adapter.getServerTimestamp() as number;
      const solveAction: MusicSolveAction = {
        solved: true,
        answeredAt: ts,
      };
      const msgId = generateId('m');
      const solvedMsg: MusicGuessFeedItem = {
        id: msgId,
        uid: currentUserId,
        name: me?.name || '玩家',
        ...(me?.color ? { color: me.color } : {}),
        ...(me?.hat ? { hat: me.hat } : {}),
        text: `猜中了這首歌！（${formatSeconds(solveElapsed)}）🎉`,
        kind: 'solved',
        at: ts,
      };
      await adapter.patchRoom(room.meta.code, {
        [`actions/${solveBucket}/${currentUserId}`]: solveAction,
        [`feed/${feedBucket}/${msgId}`]: solvedMsg,
      });
      return;
    }

    if (verdict === 'artist_match') {
      sfx.click();
      setLocalNudge('🎤 歌手猜對了！再猜猜這首歌的「歌名」吧！');
      return;
    }

    if (verdict === 'close') {
      sfx.click();
      setLocalNudge(`🔥 「${raw}」非常接近了！再微調幾個字試試！`);
      return;
    }

    setLocalNudge(null);
    const msgId = generateId('m');
    const guessMsg: MusicGuessFeedItem = {
      id: msgId,
      uid: currentUserId,
      name: me?.name || '玩家',
      ...(me?.color ? { color: me.color } : {}),
      ...(me?.hat ? { hat: me.hat } : {}),
      text: raw.slice(0, 32),
      kind: 'guess',
      at: adapter.getServerTimestamp() as number,
    };
    await adapter.submitFeedMessage(
      room.meta.code,
      feedBucket,
      msgId,
      guessMsg as unknown as Record<string, unknown>
    );
  };

  const hasTargetWinner = isVersus
    ? players.some((p) => (p.score || 0) >= targetScore) ||
      activePlayers.length < 2
    : false;

  const nextingRef = useRef(false);

  // Single atomic multi-path write for next round / finish + prune previous round's actions & feed
  const handleNext = async () => {
    if (!isHost || !gameState || gameState.phase !== 'reveal') return;
    if (nextingRef.current) return;
    nextingRef.current = true;
    autoNextFiredRoundRef.current = gameState.roundIndex;
    try {
    const prevSolve = `r${gameState.roundIndex}`;
    const prevFeed = `g${gameState.roundIndex}`;

    if (isVersus) {
      if (hasTargetWinner) {
        const podiumState: MusicGameState = {
          ...gameState,
          phase: 'podium',
        };
        await adapter.patchRoom(room.meta.code, {
          [`actions/${prevSolve}`]: null,
          [`actions/${prevFeed}`]: null,
          [`feed/${prevFeed}`]: null,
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

      const nextIdx = gameState.roundIndex + 1;
      const nextPickerId = getNextPickerId(gameState.roundIndex);
      const nextState: MusicGameState = {
        ...gameState,
        phase: 'picking',
        roundIndex: nextIdx,
        roundStartedAt: adapter.getServerTimestamp() as number,
        pickerId: nextPickerId,
        currentTrack: null,
        trackId: null,
        lastRoundResults: null,
      };
      await adapter.patchRoom(room.meta.code, {
        [`actions/${prevSolve}`]: null,
        [`actions/${prevFeed}`]: null,
        [`feed/${prevFeed}`]: null,
        state: nextState,
      });
      return;
    }

    // Playlist mode next round
    const nextIdx = gameState.roundIndex + 1;
    const trackIds =
      settings.trackIds && settings.trackIds.length > 0
        ? settings.trackIds
        : (tracks || []).map((t) => t.id);

    if (nextIdx >= gameState.totalRounds || !trackIds[nextIdx]) {
      const podiumState: MusicGameState = {
        ...gameState,
        phase: 'podium',
      };
      await adapter.patchRoom(room.meta.code, {
        [`actions/${prevSolve}`]: null,
        [`actions/${prevFeed}`]: null,
        [`feed/${prevFeed}`]: null,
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

    const nextState: MusicGameState = {
      mode: 'playlist',
      phase: 'question',
      roundIndex: nextIdx,
      totalRounds: gameState.totalRounds,
      timeLimitSec: gameState.timeLimitSec,
      roundStartedAt: adapter.getServerTimestamp() as number,
      trackId: trackIds[nextIdx],
      lastRoundResults: null,
    };

    await adapter.patchRoom(room.meta.code, {
      [`actions/${prevSolve}`]: null,
      [`actions/${prevFeed}`]: null,
      [`feed/${prevFeed}`]: null,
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

  const handleReplay = async () => {
    if (!isHost) return;
    const recordReplayHistory = (nextHistoryId: string, nowTs: number) => {
      if (!adapter.recordHistory) return;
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
              meta: { ...room.meta, historyId: nextHistoryId },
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
    };

    if (isVersus) {
      if (players.length < 2) return;
      const turnOrder = players.map((p) => p.id);
      const startState: MusicGameState = {
        mode: 'versus',
        phase: 'picking',
        roundIndex: 0,
        totalRounds: 99,
        timeLimitSec: settings.timeLimitSec || 30,
        pickTimeLimitSec: settings.pickTimeLimitSec || 45,
        targetScore: settings.targetScore || 3000,
        roundStartedAt: adapter.getServerTimestamp() as number,
        pickerId: turnOrder[0],
        turnOrder,
        usedTrackIds: [],
        usedTrackSignatures: [],
        currentTrack: null,
        trackId: null,
        lastRoundResults: null,
      };

      const nowTs = adapter.getServerNow();
      const nextHistoryId = buildHistoryId(room.meta.code, nowTs);
      const updates: Record<string, unknown> = {
        'meta/status': 'playing',
        'meta/historyId': nextHistoryId,
        actions: null,
        ...buildGameFeedClearPatch(room.feed),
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
      recordReplayHistory(nextHistoryId, nowTs);
      return;
    }

    const uniqueTracks = deduplicateTracks(tracks || []);
    const baseIds =
      uniqueTracks.length > 0
        ? uniqueTracks.map((t) => t.id)
        : Array.from(new Set(settings.trackIds || []));
    if (baseIds.length === 0) return;

    const shuffledIds = shuffleTracks(baseIds);
    const totalRounds = Math.min(settings.roundCount || 10, shuffledIds.length);

    const startState: MusicGameState = {
      mode: 'playlist',
      phase: 'question',
      roundIndex: 0,
      totalRounds,
      timeLimitSec: settings.timeLimitSec || 30,
      roundStartedAt: adapter.getServerTimestamp() as number,
      trackId: shuffledIds[0],
      lastRoundResults: null,
    };

    const nowTs = adapter.getServerNow();
    const nextHistoryId = buildHistoryId(room.meta.code, nowTs);
    const updates: Record<string, unknown> = {
      'meta/status': 'playing',
      'meta/historyId': nextHistoryId,
      'meta/settings/trackIds': shuffledIds,
      actions: null,
      ...buildGameFeedClearPatch(room.feed),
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
    recordReplayHistory(nextHistoryId, nowTs);
  };

  const handleReturnToWaiting = async () => {
    if (!isHost) return;
    const nowTs = adapter.getServerNow();
    const updates: Record<string, unknown> = {
      actions: null,
      ...buildGameFeedClearPatch(room.feed),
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

  const hiddenAudio = (
    <audio
      ref={audioRef}
      preload="auto"
      playsInline
      loop={false}
      onLoadedMetadata={(e) => {
        if (pendingSeekRef.current !== null) {
          try {
            e.currentTarget.currentTime = pendingSeekRef.current;
          } catch {
            // ignore
          }
          pendingSeekRef.current = null;
        }
      }}
      onPlay={() => {
        setIsAudioPlaying(true);
        setAutoplayBlocked(false);
        setAudioError(false);
      }}
      onPause={() => {
        setIsAudioPlaying(false);
      }}
      onEnded={() => {
        setIsAudioPlaying(false);
        hasAudioEndedRef.current = true;
        setHasAudioEnded(true);
      }}
      onError={() => {
        if (
          audioRef.current?.getAttribute('src') &&
          gameState?.phase === 'question'
        ) {
          setIsAudioPlaying(false);
          setAudioError(true);
        }
      }}
      className="hidden"
    />
  );

  let viewContent: React.ReactNode = null;

  if (
    !gameState ||
    (gameState.phase !== 'podium' &&
      gameState.phase !== 'picking' &&
      !activeTrack)
  ) {
    viewContent = (
      <div className="mx-auto max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
        <p className="text-sm font-semibold text-stone-500">正在載入歌單與音訊...</p>
      </div>
    );
  } else if (gameState.phase === 'podium') {
    // ===================== PODIUM VIEW =====================
    const top3 = [rankedPlayers[1], rankedPlayers[0], rankedPlayers[2]];

    viewContent = (
      <div className="mx-auto w-full max-w-3xl space-y-6 pb-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="overflow-hidden rounded-3xl border border-violet-200/70 bg-white/95 p-6 text-center shadow-xl shadow-violet-100/60 sm:p-8"
        >
          <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3.5 py-1 text-xs font-extrabold text-violet-800">
            <Trophy className="h-3.5 w-3.5" />
            {isVersus
              ? `達成目標 ${formatScore(targetScore)} 分・共進行 ${gameState.roundIndex + 1} 輪！`
              : `全部 ${gameState.totalRounds} 首猜歌完成！`}
          </div>
          <h2 className="text-2xl font-black tracking-tight text-stone-900 sm:text-3xl">
            歌王頒獎台 🏆
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            {isVersus
              ? '互相出題對決結束！恭喜率先突破目標分數的冠軍！'
              : '越快聽出歌名、搶先答對分數越高！'}
          </p>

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

              if (!player) return <div key={idx} className="h-24" />;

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
                  <div className="mb-2 text-xs font-black text-violet-600 tabular-nums sm:text-sm">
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

        {/* Full Leaderboard */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-3xl border border-stone-200/80 bg-white/95 p-5 shadow-lg sm:p-6"
        >
          <h3 className="mb-4 flex items-center gap-2 text-base font-extrabold text-stone-900">
            <Sparkles className="h-4 w-4 text-violet-500" /> 完整成績排行榜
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
                    isMe ? 'bg-violet-50/80' : ''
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
                        <span className="rounded-md bg-violet-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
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
                      <span>猜中 {p.correctCount} 首</span>
                      {avgMs !== null && <span>平均 {formatSeconds(avgMs)}</span>}
                      {p.maxStreak >= 2 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600">
                          <Flame className="h-3 w-3" /> 最高 {p.maxStreak} 連中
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
                  disabled={isVersus && players.length < 2}
                  onClick={() => void handleReplay()}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-violet-200 transition hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:from-stone-300 disabled:to-stone-300 disabled:shadow-none"
                >
                  <RotateCcw className="h-4 w-4" />{' '}
                  {isVersus && players.length < 2
                    ? '互相出題需至少 2 人'
                    : '再玩一局'}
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
  } else if (gameState.phase === 'picking') {
    // ===================== PICKING VIEW (VERSUS MODE) =====================
    const pickingTopBar = (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white/90 shadow-sm backdrop-blur"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="rounded-lg bg-violet-100 px-2 py-0.5 text-[11px] font-black text-violet-700 sm:px-2.5 sm:text-xs">
              🎤 第 {gameState.roundIndex + 1} 輪・互相出題
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800 sm:text-xs">
              <Target className="h-3 w-3" /> 目標 {formatScore(targetScore)} 分
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-black tabular-nums sm:px-2.5 sm:text-sm ${
              remainingSec <= 10
                ? 'animate-pulse bg-rose-500 text-white'
                : 'bg-stone-100 text-stone-800'
            }`}
          >
            <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            {remainingSec}s
          </div>
        </div>
        <div className="h-1 w-full bg-stone-200/70">
          <div
            className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-100"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </motion.div>
    );

    viewContent = (
      <div
        className={
          hideStage
            ? 'space-y-2 pb-4 sm:space-y-3'
            : 'mx-auto w-full max-w-4xl space-y-2 pb-4 sm:space-y-3'
        }
      >
        {/* Top Bar */}
        {topBarTarget
          ? createPortal(pickingTopBar, topBarTarget)
          : pickingTopBar}

        {isVersus && activePlayers.length < 2 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 shadow-sm">
            <span>⚠️ 目前線上玩家不足 2 人，互相出題已暫停。</span>
            {isHost && (
              <button
                type="button"
                onClick={() => void handleReturnToWaiting()}
                className="cursor-pointer rounded-xl bg-amber-600 px-3 py-1.5 text-[11px] font-black text-white transition hover:bg-amber-700"
              >
                返回等待大廳
              </button>
            )}
          </div>
        )}

        {/* Party Table Stage (skipped when hosted by persistent RoomStageShell) */}
        {!hideStage && (
          <LobbyRoomStage
            roomCode={room.meta.code}
            players={players}
            maxPlayers={room.meta.maxPlayers || Math.max(8, players.length)}
            hostId={room.meta.hostId}
            currentUserId={currentUserId}
            stageMode="picking"
            pickerId={pickerId}
            remainingSec={remainingSec}
            tableTheme="turntable"
            isTurntableSpinning={false}
            theme={theme}
          />
        )}

        {/* Picking Panel */}
        <div className="rounded-2xl border border-violet-200/80 bg-white/95 p-3.5 shadow-lg shadow-violet-100/40 sm:rounded-3xl sm:p-5">
          {isPicker ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-1.5 text-sm font-black text-stone-900 sm:text-base">
                    <Mic className="h-4 w-4 text-violet-600" />
                    輪到你出題了！從 iTunes 挑一首歌讓大家猜
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    有人猜中你得 +{DJ_BASE_REWARD}~{DJ_MAX_REWARD} 分；沒人猜中會扣{' '}
                    <strong className="text-rose-600">
                      {DJ_ZERO_SOLVER_PENALTY} 分
                    </strong>
                    ，記得挑大家有機會聽出來的歌！
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submittingPick || pickSearching}
                  onClick={() => void handleRandomPick()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-extrabold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50"
                >
                  <Shuffle className="h-3.5 w-3.5" /> 隨機幫我挑一首
                </button>
              </div>

              {/* Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runPickSearch(pickQuery);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={pickQuery}
                    onChange={(e) => setPickQuery(e.target.value)}
                    placeholder="搜尋歌手或歌名（例：周杰倫、YOASOBI、告五人）"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs font-bold text-stone-900 outline-none focus:border-violet-400 focus:bg-white sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={pickSearching || !pickQuery.trim()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-stone-800 disabled:opacity-40 sm:text-sm"
                >
                  {pickSearching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  搜尋
                </button>
              </form>

              {/* Quick Artist Chips */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_ARTISTS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => {
                      setPickQuery(kw);
                      void runPickSearch(kw);
                    }}
                    className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-bold text-stone-600 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                  >
                    {kw}
                  </button>
                ))}
              </div>

              {pickError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {pickError}
                </div>
              )}

              {/* Selected Track Confirmation Strip */}
              {selectedPickTrack && (
                <div className="space-y-2 rounded-2xl border-2 border-violet-400 bg-violet-50/70 p-3">
                  <div className="flex items-center gap-3">
                    {selectedPickTrack.artworkUrl ? (
                      <img
                        src={selectedPickTrack.artworkUrl}
                        alt=""
                        className="h-11 w-11 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-200 text-lg">
                        🎵
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-black text-stone-900">
                        {selectedPickTrack.trackName}
                      </div>
                      <div className="truncate text-xs font-semibold text-stone-600">
                        {selectedPickTrack.artistName}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={submittingPick}
                      onClick={() => void launchTrackForGuessing(selectedPickTrack)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:brightness-105 active:scale-95 disabled:opacity-50 sm:text-sm"
                    >
                      <Music className="h-4 w-4" /> 就決定這首！出題
                    </button>
                  </div>
                  <input
                    type="text"
                    value={pickAliases}
                    onChange={(e) => setPickAliases(e.target.value)}
                    placeholder="選填：補充可接受的別名，逗號分隔（例：中文歌名、簡稱）"
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs text-stone-700 outline-none focus:border-violet-400"
                  />
                </div>
              )}

              {/* Search Results */}
              {pickResults.length > 0 && (
                <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                  {pickResults.map((t) => {
                    const alreadyUsed = isTrackAlreadyUsed(t);
                    const isSelected = selectedPickTrack?.id === t.id;
                    const isPreview = previewingPickId === t.id;
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center gap-2.5 rounded-xl border p-2 transition ${
                          isSelected
                            ? 'border-violet-400 bg-violet-50'
                            : 'border-stone-200/80 bg-white hover:border-violet-200'
                        }`}
                      >
                        {t.artworkUrl ? (
                          <img
                            src={t.artworkUrl}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-100">
                            🎵
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-extrabold text-stone-900">
                            {t.trackName}
                          </div>
                          <div className="truncate text-[11px] font-medium text-stone-500">
                            {t.artistName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePickPreview(t)}
                          title="試聽"
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
                            isPreview
                              ? 'border-violet-500 bg-violet-500 text-white'
                              : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-violet-50'
                          }`}
                        >
                          {isPreview ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5 fill-current" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={alreadyUsed}
                          onClick={() => {
                            sfx.click();
                            setSelectedPickTrack(t);
                            setPickAliases('');
                          }}
                          className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${
                            alreadyUsed
                              ? 'bg-stone-100 text-stone-400'
                              : isSelected
                                ? 'bg-violet-600 text-white'
                                : 'bg-stone-900 text-white hover:bg-stone-800'
                          }`}
                        >
                          {alreadyUsed ? '已播過' : isSelected ? '已選取' : '選這首'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Waiting for DJ to pick */
            <div className="space-y-3 py-2 text-center">
              <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-violet-100 px-4 py-1.5 text-xs font-black text-violet-800">
                <span className="inline-block h-2 w-2 animate-ping rounded-full bg-violet-600" />
                <span>等待</span>
                {pickerPlayer && (
                  <CrewmateBadge
                    color={pickerPlayer.color}
                    hat={pickerPlayer.hat}
                    seed={pickerPlayer.id}
                    size="xs"
                  />
                )}
                <span>{pickerPlayer?.name || '出題者'} 從曲庫挑選歌曲出題...</span>
              </div>
              <p className="text-xs text-stone-500">
                出題完成後將立刻開始播放 30 秒前奏並進入 Gartic 搶答！
              </p>

              {/* Current Progress Toward Target Score */}
              <div className="mx-auto max-w-md space-y-1.5 pt-1 text-left">
                {rankedPlayers.slice(0, 5).map((p) => {
                  const pct = Math.min(
                    100,
                    Math.round(((p.score || 0) / targetScore) * 100)
                  );
                  return (
                    <div key={p.id} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-stone-700">
                        <span className="flex items-center gap-1.5">
                          <CrewmateBadge
                            color={p.color}
                            hat={p.hat}
                            seed={p.id}
                            size="xs"
                          />
                          <span>{p.name}</span>
                          {p.id === pickerId && (
                            <span className="rounded bg-violet-100 px-1 text-[9px] font-black text-violet-700">
                              本輪出題
                            </span>
                          )}
                        </span>
                        <span className="tabular-nums text-stone-500">
                          {formatScore(p.score)} / {formatScore(targetScore)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {isHost && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => void handleSkipPicker()}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-[11px] font-bold text-stone-500 transition hover:bg-stone-50"
                  >
                    <SkipForward className="h-3.5 w-3.5" /> 跳過換下一位出題
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  } else {
    // ===================== QUESTION & REVEAL VIEW =====================
  const track = activeTrack!;
  const isReveal = gameState.phase === 'reveal';
  const showArtistHint =
    !isReveal && remainingSec <= Math.round(gameState.timeLimitSec * 0.62);
  const titleHintLevel: 0 | 1 | 2 = isReveal
    ? 2
    : remainingSec <= Math.round(gameState.timeLimitSec * 0.25)
      ? 2
      : remainingSec <= Math.round(gameState.timeLimitSec * 0.42)
        ? 1
        : 0;
  const { masked, charCount } = buildMaskedTitle(track.trackName, titleHintLevel);
  const myResult = isReveal
    ? gameState.lastRoundResults?.find((r) => r.playerId === currentUserId)
    : undefined;
  const pickerResult =
    isReveal && pickerId
      ? gameState.lastRoundResults?.find((r) => r.playerId === pickerId)
      : undefined;
  const nextPickerPlayer = isVersus
    ? room.players?.[getNextPickerId(gameState.roundIndex)]
    : undefined;

  const questionTopBar = (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white/90 shadow-sm backdrop-blur"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="rounded-lg bg-violet-100 px-2 py-0.5 text-[11px] font-black text-violet-700 sm:px-2.5 sm:text-xs">
            {isVersus
              ? `🎤 第 ${gameState.roundIndex + 1} 輪`
              : `🎵 第 ${gameState.roundIndex + 1}/${gameState.totalRounds} 首`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-600 sm:text-xs">
            <Users className="h-3 w-3" />
            {solvedCount}/{totalGuessers} 猜中
          </span>
          {isVersus && (
            <span className="hidden items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800 sm:inline-flex">
              <Target className="h-3 w-3" /> 目標 {formatScore(targetScore)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? '取消靜音' : '靜音'}
            className="rounded-lg border border-stone-200 bg-stone-50 p-1 text-stone-600 transition hover:bg-stone-100"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-500" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-violet-600" />
            )}
          </button>
          {(room.players?.[currentUserId]?.streak ?? 0) >= 3 && (
            <span className="inline-flex animate-pulse items-center gap-0.5 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 px-2 py-0.5 text-[10px] font-black text-white shadow-sm sm:text-[11px]">
              🔥 {room.players?.[currentUserId]?.streak} 連勝！
            </span>
          )}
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
                  : 'bg-gradient-to-r from-violet-500 to-fuchsia-500'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
    </motion.div>
  );

  viewContent = (
    <div
      className={
        hideStage
          ? 'space-y-2 pb-2 sm:space-y-3 sm:pb-4'
          : 'mx-auto w-full max-w-4xl space-y-2 pb-3 sm:space-y-3 sm:pb-5'
      }
    >
      {/* Slim Top Status Bar */}
      {topBarTarget
        ? createPortal(questionTopBar, topBarTarget)
        : questionTopBar}

      {/* Prominent Party Table Stage (skipped when hosted by persistent RoomStageShell) */}
      {!hideStage && (
        <LobbyRoomStage
          roomCode={room.meta.code}
          players={players}
          maxPlayers={room.meta.maxPlayers || Math.max(8, players.length)}
          hostId={room.meta.hostId}
          currentUserId={currentUserId}
          stageMode={isReveal ? 'reveal' : 'question'}
          pickerId={pickerId}
          totalGuessers={totalGuessers}
          answeredPlayerIds={solvedPlayerIds}
          roundResults={gameState.lastRoundResults}
          remainingSec={remainingSec}
          correctOptionLabel="🎵"
          tableTheme="turntable"
          isTurntableSpinning={isAudioPlaying}
          turntableArtworkUrl={isReveal ? track.artworkUrl || null : null}
          theme={theme}
        />
      )}

      {/* Gartic-style Music Hint & Live Guess Panel */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${gameState.roundIndex}-${gameState.phase}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className={
            isTabletop
              ? 'rounded-3xl border-2 border-amber-400/35 bg-gradient-to-b from-[#1f1630] via-[#191228] to-[#120d1d] p-3 text-white shadow-xl sm:p-5'
              : 'rounded-2xl border border-stone-200/80 bg-white/95 p-3 shadow-lg shadow-violet-100/40 sm:rounded-3xl sm:p-4'
          }
        >
          {(autoplayBlocked || audioError) && !isReveal && !hasAudioEnded && (
            <button
              type="button"
              onClick={handleUnlockAudio}
              className="mb-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:brightness-105"
            >
              <Volume2 className="h-4 w-4 animate-bounce" />
              {audioError
                ? '音訊載入失敗，點一下重試播放'
                : '點一下開啟音樂播放（瀏覽器限制自動播放）'}
            </button>
          )}

          {!isReveal ? (
            <div className="space-y-2.5">
              {/* Now Playing + Progressive Masked Hint */}
              <div
                className={
                  isTabletop
                    ? 'flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/25 bg-white/8 px-3.5 py-2.5'
                    : 'flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-100 bg-gradient-to-r from-violet-50/90 to-fuchsia-50/70 px-3 py-2'
                }
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-950 text-amber-300 ring-2 ring-amber-300/35 shadow-sm ${
                      isAudioPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '4s' }}
                  >
                    <Disc3 className="h-5.5 w-5.5" />
                  </div>
                  <div>
                    <div
                      className={`flex flex-wrap items-center gap-1.5 font-bold ${
                        isTabletop ? 'text-xs text-amber-200' : 'text-[10px] text-violet-600'
                      }`}
                    >
                      <Music className="h-3.5 w-3.5" />
                      {isVersus && pickerPlayer && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 ${
                            isTabletop
                              ? 'bg-amber-400/20 text-amber-100'
                              : 'bg-violet-200/80 text-violet-900'
                          }`}
                        >
                          <span>出題者：</span>
                          <CrewmateBadge
                            color={pickerPlayer.color}
                            hat={pickerPlayer.hat}
                            seed={pickerPlayer.id}
                            size="xs"
                          />
                          <span>{pickerPlayer.name}</span>
                        </span>
                      )}
                      <span>
                        {isPicker
                          ? `你的題目（${charCount} 字）`
                          : `聽前奏猜歌名（${charCount} 字）`}
                      </span>
                      {showArtistHint && !isPicker && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                            isTabletop
                              ? 'bg-amber-400 text-stone-950'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          歌手提示：{track.artistName}
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-0.5 font-mono font-black tracking-widest ${
                        isTabletop
                          ? 'text-[17px] text-white sm:text-xl'
                          : 'text-sm text-stone-900 sm:text-base'
                      }`}
                    >
                      {isPicker
                        ? `${track.trackName} — ${track.artistName}`
                        : masked}
                    </div>
                  </div>
                </div>

                {hasAudioEnded && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                      isTabletop
                        ? 'bg-white/10 text-amber-100/80'
                        : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    已播放完畢
                  </span>
                )}
              </div>

              {/* Tabletop puts guess input directly below song card for zero-scroll mobile play */}
              {isTabletop && (
                <>
                  {localNudge && !mySolve && !isPicker && (
                    <div className="rounded-xl border border-amber-300/60 bg-amber-400/20 px-3 py-1.5 text-xs font-extrabold text-amber-100">
                      {localNudge}
                    </div>
                  )}
                  {isPicker ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-300/35 bg-white/10 px-3 py-2 text-xs font-extrabold text-amber-100">
                      <Mic className="h-4 w-4 text-amber-300" />
                      你是本輪出題者（{solvedCount}/{totalGuessers} 人已猜中）—{' '}
                      {solvedCount > 0
                        ? '已確定得分'
                        : `若無人猜中將扣 ${Math.abs(DJ_ZERO_SOLVER_PENALTY)} 分`}
                    </div>
                  ) : mySolve ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-2.5 text-xs font-extrabold text-emerald-100">
                      <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                      你已猜中「{stripTrackSubtitles(track.trackName)}」，等待其他玩家...
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void handleSubmitGuess(e)}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={guessInput}
                        onChange={(e) => setGuessInput(e.target.value)}
                        placeholder="輸入歌名搶答（支援簡繁容錯）"
                        disabled={remainingMs <= 0}
                        autoComplete="off"
                        className="min-h-[44px] min-w-0 flex-1 rounded-xl border-2 border-amber-300/40 bg-white/95 px-3.5 py-2 text-sm font-bold text-stone-900 outline-none transition focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        disabled={!guessInput.trim() || remainingMs <= 0}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2 text-sm font-black text-stone-950 shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-40"
                      >
                        <Send className="h-4 w-4" /> 搶答
                      </button>
                    </form>
                  )}
                </>
              )}

              {/* Live Gartic Guess Chat Feed */}
              <div
                ref={feedListRef}
                className={
                  isTabletop
                    ? 'max-h-24 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/30 px-2.5 py-2 sm:max-h-28'
                    : 'max-h-24 space-y-1 overflow-y-auto rounded-xl border border-stone-100 bg-stone-50/80 px-2.5 py-2 sm:max-h-28'
                }
              >
                {guessFeed.length === 0 ? (
                  <p
                    className={`py-1 text-center text-xs font-medium ${
                      isTabletop ? 'text-amber-100/65' : 'text-stone-400'
                    }`}
                  >
                    {isPicker
                      ? '大家正在猜你的歌！有人猜中你也能拿分'
                      : '輸入歌名搶答，猜中自動保密並計分'}
                  </p>
                ) : (
                  guessFeed.map((item) => {
                    const livePlayer = room.players?.[item.uid];
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs ${
                          item.kind === 'solved'
                            ? isTabletop
                              ? 'bg-emerald-500/25 font-extrabold text-emerald-100'
                              : 'bg-emerald-100/90 font-extrabold text-emerald-900'
                            : isTabletop
                              ? 'text-white/90'
                              : 'text-stone-700'
                        }`}
                      >
                        <CrewmateBadge
                          color={livePlayer?.color ?? item.color}
                          hat={livePlayer?.hat ?? item.hat}
                          seed={item.uid}
                          size="xs"
                        />
                        <span
                          className={`font-bold ${
                            isTabletop ? 'text-amber-200' : 'text-stone-900'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.kind === 'solved' ? (
                          <span className={isTabletop ? 'text-emerald-200' : 'text-emerald-700'}>
                            {item.text}
                          </span>
                        ) : (
                          <span
                            className={`truncate ${
                              isTabletop ? 'text-white/80' : 'text-stone-600'
                            }`}
                          >
                            ：{item.text}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Classic layout keeps input below feed for non-tabletop themes */}
              {!isTabletop && (
                <>
                  {localNudge && !mySolve && !isPicker && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800">
                      {localNudge}
                    </div>
                  )}

                  {isPicker ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-extrabold text-violet-900">
                      <Mic className="h-4 w-4 text-violet-600" />
                      你是本輪出題者（{solvedCount}/{totalGuessers} 人已猜中）—{' '}
                      {solvedCount > 0
                        ? '已確定得分！'
                        : `目前無人答對，若無人猜中將扣 ${Math.abs(DJ_ZERO_SOLVER_PENALTY)} 分`}
                    </div>
                  ) : mySolve ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-extrabold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      你已猜中「{stripTrackSubtitles(track.trackName)}」（
                      {formatSeconds(
                        Math.min(
                          timeLimitMs,
                          Math.max(
                            0,
                            typeof mySolve.answeredAt === 'number'
                              ? mySolve.answeredAt - gameState.roundStartedAt
                              : (mySolve.elapsedMs ?? 0)
                          )
                        )
                      )}
                      ），等待其他玩家作答...
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void handleSubmitGuess(e)}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={guessInput}
                        onChange={(e) => setGuessInput(e.target.value)}
                        placeholder="輸入歌名猜猜看（支援簡繁容錯，按 Enter 送出）"
                        disabled={remainingMs <= 0}
                        autoComplete="off"
                        className="min-w-0 flex-1 rounded-xl border-2 border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-900 outline-none transition focus:border-violet-500 focus:bg-white sm:text-sm"
                      />
                      <button
                        type="submit"
                        disabled={!guessInput.trim() || remainingMs <= 0}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2 text-xs font-black text-white shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-40 sm:text-sm"
                      >
                        <Send className="h-3.5 w-3.5" /> 搶答
                      </button>
                    </form>
                  )}
                </>
              )}

              {isHost && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleReveal()}
                    className={
                      isTabletop
                        ? 'rounded-xl border border-amber-300/35 bg-white/10 px-3 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-white/20'
                        : 'rounded-xl border border-stone-200 bg-white px-3 py-1 text-[11px] font-bold text-stone-600 transition hover:bg-stone-50'
                    }
                  >
                    提前揭曉歌名
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Reveal View */
            <div className="space-y-3">
              <div className="flex items-center gap-3.5 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-fuchsia-50 p-3">
                {track.artworkUrl ? (
                  <img
                    src={track.artworkUrl}
                    alt={track.trackName}
                    className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-md sm:h-20 sm:w-20"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-violet-200 text-3xl">
                    🎵
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-black uppercase tracking-wider text-violet-600">
                    正確答案
                  </div>
                  <div className="truncate text-base font-black text-stone-900 sm:text-xl">
                    {track.trackName}
                  </div>
                  <div className="truncate text-xs font-bold text-stone-600 sm:text-sm">
                    {track.artistName}
                  </div>
                  {track.aliases && track.aliases.length > 0 && (
                    <div className="mt-0.5 truncate text-[10px] text-stone-400">
                      可接受別名：{track.aliases.join(' / ')}
                    </div>
                  )}
                </div>
              </div>

              {/* DJ Score/Penalty Banner in Versus Mode */}
              {isVersus && pickerPlayer && pickerResult && (
                <div
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-black ${
                    pickerResult.pointsEarned > 0
                      ? 'border-violet-200 bg-violet-50 text-violet-900'
                      : 'border-rose-300 bg-rose-50 text-rose-900'
                  }`}
                >
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <span>
                      {pickerResult.pointsEarned > 0
                        ? '🎤 出題者'
                        : '💥 全場沒人答對！出題者'}
                    </span>
                    <CrewmateBadge
                      color={pickerPlayer.color}
                      hat={pickerPlayer.hat}
                      seed={pickerPlayer.id}
                      size="xs"
                    />
                    <span>
                      {pickerResult.pointsEarned > 0
                        ? `${pickerPlayer.name} 出題成功！獲得 +${formatScore(pickerResult.pointsEarned)} 分`
                        : `${pickerPlayer.name} 扣 ${formatScore(Math.abs(pickerResult.pointsEarned))} 分！`}
                    </span>
                  </span>
                </div>
              )}

              {/* Personal Score Feedback (for non-DJ guessers or playlist mode) */}
              {!isPicker && (
                <div
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-black ${
                    myResult?.isCorrect
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  <span>
                    {myResult?.isCorrect
                      ? `🎉 猜中了！第 ${myResult.solveRank} 名答對，獲得 +${formatScore(myResult.pointsEarned)} 分`
                      : '😵 這首沒猜中（+0 分）'}
                  </span>
                  {myResult?.elapsedMs != null && (
                    <span className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                      {formatSeconds(myResult.elapsedMs)}
                    </span>
                  )}
                </div>
              )}

              {!hideStage && (
                <div className="flex items-center justify-end gap-2">
                  {isHost ? (
                    <button
                      type="button"
                      onClick={() => void handleNext()}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition hover:brightness-105 active:scale-95 sm:text-sm ${
                        hasTargetWinner
                          ? 'bg-gradient-to-r from-amber-500 to-rose-500 shadow-amber-200'
                          : 'bg-gradient-to-r from-violet-500 to-fuchsia-500 shadow-violet-200'
                      }`}
                    >
                      {isVersus
                        ? hasTargetWinner
                          ? `🏆 已達 ${formatScore(targetScore)} 分！查看最終排名`
                          : `下一輪（換 ${nextPickerPlayer?.name || '下一位'} 出題）`
                        : gameState.roundIndex + 1 >= gameState.totalRounds
                          ? '查看最終排名'
                          : '下一首歌'}
                      {autoNextRound ? ` (${Math.max(1, autoNextRemainSec)}s)` : ''}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-stone-400">
                      {autoNextRound
                        ? `${Math.max(1, autoNextRemainSec)} 秒後自動切換...`
                        : hasTargetWinner
                          ? '🏆 已有玩家達標！等待房主進入頒獎台...'
                          : '等待房主切換下一輪...'}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Round Ranking Strip on Reveal */}
      {isReveal && gameState.lastRoundResults && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-stone-200/80 bg-white/95 p-4 shadow-md"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-stone-900 sm:text-sm">
              本輪得分與目前排名
            </h3>
            {isVersus && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-800">
                達標結算：{formatScore(targetScore)} 分
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {rankedPlayers.slice(0, 6).map((p: PlayerState, idx: number) => {
              const rr = gameState.lastRoundResults?.find(
                (r) => r.playerId === p.id
              );
              const pct = isVersus
                ? Math.min(100, Math.round(((p.score || 0) / targetScore) * 100))
                : null;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-stone-100 bg-stone-50/70 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5">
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
                      <div className="flex items-center gap-1 truncate text-xs font-bold text-stone-900">
                        <span className="truncate">{p.name}</span>
                        {rr?.isPicker && (
                          <span className="rounded bg-violet-100 px-1 text-[9px] font-black text-violet-700">
                            出題
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-stone-500">
                        {rr?.isPicker
                          ? rr.pointsEarned > 0
                            ? '🎤 出題得分'
                            : '💥 無人答對扣分'
                          : rr?.isCorrect && typeof rr.elapsedMs === 'number'
                            ? `✓ 第 ${rr.solveRank} 名（${formatSeconds(rr.elapsedMs)}）`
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
                            : rr && rr.pointsEarned < 0
                              ? 'text-rose-600'
                              : 'text-stone-400'
                        }`}
                      >
                        {rr && rr.pointsEarned > 0
                          ? `+${formatScore(rr.pointsEarned)}`
                          : rr && rr.pointsEarned < 0
                            ? `${rr.pointsEarned}`
                            : '+0'}
                      </div>
                    </div>
                  </div>
                  {pct !== null && (
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/70">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          pct >= 100
                            ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                            : 'bg-gradient-to-r from-violet-500 to-fuchsia-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
  }

  return (
    <>
      {hiddenAudio}
      {viewContent}
    </>
  );
};
