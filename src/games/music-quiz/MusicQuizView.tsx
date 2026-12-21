import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  Disc3,
  Flame,
  Home,
  Music,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LobbyRoomStage } from '../../components/LobbyRoomStage';
import type { PlayerState, RoomAdapter, RoomData } from '../../platform/types';
import {
  formatScore,
  formatSeconds,
  generateId,
  sfx,
} from '../../platform/utils';
import { shuffleTracks } from './itunesApi';
import {
  buildMaskedTitle,
  evaluateMusicGuess,
  evaluateMusicRound,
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

export const MusicQuizView: React.FC<MusicQuizViewProps> = ({
  room,
  currentUserId,
  tracks,
  adapter,
  onBackToLobby,
}) => {
  const isHost = room.meta.hostId === currentUserId;
  const gameState = room.state as unknown as MusicGameState | null;
  const settings = room.meta.settings as unknown as MusicQuizSettings;
  const players = useMemo(
    () => Object.values(room.players || {}),
    [room.players]
  );
  const me = room.players?.[currentUserId];

  const trackMap = useMemo(() => {
    const map = new Map<string, MusicTrack>();
    (tracks || []).forEach((t) => map.set(t.id, t));
    return map;
  }, [tracks]);

  const activeTrack = useMemo<MusicTrack | null>(() => {
    if (!gameState) return null;
    if (gameState.trackId && trackMap.has(gameState.trackId)) {
      return trackMap.get(gameState.trackId) || null;
    }
    return (tracks || [])[gameState.roundIndex] || null;
  }, [gameState, trackMap, tracks]);

  const [now, setNow] = useState(() => adapter.getServerNow());
  const [guessInput, setGuessInput] = useState('');
  const [localNudge, setLocalNudge] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const revealingRef = useRef(false);
  const lastSoundPhaseRef = useRef('');
  const lastUrgentSecRef = useRef(-1);
  const lastGuessSentAtRef = useRef(0);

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
    const raw = (feedBucket ? room.actions?.[feedBucket] : undefined) as
      | Record<string, MusicGuessFeedItem>
      | undefined;
    if (!raw) return [];
    return Object.values(raw)
      .sort((a, b) => a.at - b.at)
      .slice(-24);
  }, [room.actions, feedBucket]);

  const mySolve = roundSolves?.[currentUserId];
  const solvedPlayerIds = useMemo(
    () => (roundSolves ? Object.keys(roundSolves) : []),
    [roundSolves]
  );
  const solvedCount = solvedPlayerIds.length;

  // Timer tick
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

  // Reset per-round local states
  useEffect(() => {
    revealingRef.current = false;
    lastUrgentSecRef.current = -1;
    setGuessInput('');
    setLocalNudge(null);
  }, [gameState?.roundIndex, gameState?.phase]);

  // Auto-scroll guess feed
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [guessFeed.length]);

  // Sync audio playback with active round
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!gameState || !activeTrack || gameState.phase === 'podium') {
      audio.pause();
      setIsAudioPlaying(false);
      return;
    }

    if (gameState.phase === 'question') {
      if (audio.src !== activeTrack.previewUrl) {
        audio.src = activeTrack.previewUrl;
      }
      audio.muted = muted;
      audio.volume = 0.72;
      const startOffset = Math.min(24, Math.max(0, elapsedMs / 1000));
      if (Math.abs(audio.currentTime - startOffset) > 2.5) {
        try {
          audio.currentTime = startOffset;
        } catch {
          // ignore seek before metadata ready
        }
      }
      const p = audio.play();
      if (p) {
        p.then(() => {
          setAutoplayBlocked(false);
          setIsAudioPlaying(true);
        }).catch(() => {
          setAutoplayBlocked(true);
          setIsAudioPlaying(false);
        });
      }
    }
  }, [gameState?.roundIndex, gameState?.phase, activeTrack?.previewUrl]);

  // Sync mute flag
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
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
    if (!audio || !activeTrack) return;
    if (audio.src !== activeTrack.previewUrl) {
      audio.src = activeTrack.previewUrl;
    }
    audio.muted = false;
    setMuted(false);
    audio
      .play()
      .then(() => {
        setAutoplayBlocked(false);
        setIsAudioPlaying(true);
      })
      .catch(() => {});
  };

  const handleReplayPreview = () => {
    const audio = audioRef.current;
    if (!audio || !activeTrack) return;
    audio.src = activeTrack.previewUrl;
    audio.currentTime = 0;
    audio.muted = muted;
    audio
      .play()
      .then(() => {
        setAutoplayBlocked(false);
        setIsAudioPlaying(true);
      })
      .catch(() => {});
  };

  // Single atomic multi-path write for reveal
  const handleReveal = async () => {
    if (!isHost || !gameState || gameState.phase !== 'question') return;
    if (revealingRef.current) return;
    revealingRef.current = true;

    const { results, playerPatches } = evaluateMusicRound(
      room.players,
      (roundSolves || null) as Record<string, unknown> | null,
      gameState.timeLimitSec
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
  };

  // Host auto-reveals when timer expires or everyone solved
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'question') return;
    const allSolved = players.length > 0 && solvedCount >= players.length;
    const autoReveal = settings.autoRevealWhenAllSolved ?? true;
    if (remainingMs <= 0 || (autoReveal && allSolved)) {
      const delay = allSolved && remainingMs > 0 ? 700 : 0;
      const t = window.setTimeout(() => {
        void handleReveal();
      }, delay);
      return () => window.clearTimeout(t);
    }
  }, [
    isHost,
    gameState?.phase,
    gameState?.roundIndex,
    remainingMs <= 0,
    solvedCount,
    players.length,
    settings.autoRevealWhenAllSolved,
  ]);

  // Simulate bots in local mode
  useEffect(() => {
    if (!isHost || !gameState || !activeTrack || gameState.phase !== 'question')
      return;
    const bots = players.filter((p) => p.isBot && !roundSolves?.[p.id]);
    if (bots.length === 0) return;

    const timers: number[] = [];
    bots.forEach((bot) => {
      // Optional funny wrong guess first
      if (Math.random() < 0.55) {
        const wrongDelay = 2500 + Math.random() * 6000;
        timers.push(
          window.setTimeout(() => {
            const msgId = generateId('m');
            const guessMsg: MusicGuessFeedItem = {
              id: msgId,
              uid: bot.id,
              name: bot.name,
              avatar: bot.avatar,
              text: BOT_WRONG_GUESSES[
                Math.floor(Math.random() * BOT_WRONG_GUESSES.length)
              ],
              kind: 'guess',
              at: adapter.getServerNow(),
            };
            void adapter.submitAction(
              room.meta.code,
              feedBucket,
              msgId,
              guessMsg as unknown as Record<string, unknown>
            );
          }, wrongDelay)
        );
      }

      // Chance to solve
      if (Math.random() < 0.72) {
        const solveDelay = 5500 + Math.random() * Math.min(16000, timeLimitMs * 0.65);
        timers.push(
          window.setTimeout(() => {
            const serverNow = adapter.getServerNow();
            const msgId = generateId('m');
            const solveAction: MusicSolveAction = {
              solved: true,
              answeredAt: serverNow,
              elapsedMs: Math.round(solveDelay),
            };
            const solvedMsg: MusicGuessFeedItem = {
              id: msgId,
              uid: bot.id,
              name: bot.name,
              avatar: bot.avatar,
              text: '猜中了這首歌！🎉',
              kind: 'solved',
              at: serverNow,
            };
            void adapter.patchRoom(room.meta.code, {
              [`actions/${solveBucket}/${bot.id}`]: solveAction,
              [`actions/${feedBucket}/${msgId}`]: solvedMsg,
            });
          }, solveDelay)
        );
      }
    });

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [isHost, gameState?.roundIndex, gameState?.phase]);

  const handleSubmitGuess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !gameState ||
      !activeTrack ||
      gameState.phase !== 'question' ||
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
      const solveAction: MusicSolveAction = {
        solved: true,
        answeredAt: serverNow,
        elapsedMs: solveElapsed,
      };
      const msgId = generateId('m');
      const solvedMsg: MusicGuessFeedItem = {
        id: msgId,
        uid: currentUserId,
        name: me?.name || '玩家',
        avatar: me?.avatar || '🎵',
        text: `猜中了這首歌！（${formatSeconds(solveElapsed)}）🎉`,
        kind: 'solved',
        at: serverNow,
      };
      // Atomic write: never exposes the typed answer text to other players!
      await adapter.patchRoom(room.meta.code, {
        [`actions/${solveBucket}/${currentUserId}`]: solveAction,
        [`actions/${feedBucket}/${msgId}`]: solvedMsg,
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

    // Regular wrong guess -> broadcast to live Gartic guess feed
    setLocalNudge(null);
    const msgId = generateId('m');
    const guessMsg: MusicGuessFeedItem = {
      id: msgId,
      uid: currentUserId,
      name: me?.name || '玩家',
      avatar: me?.avatar || '🎵',
      text: raw.slice(0, 32),
      kind: 'guess',
      at: adapter.getServerNow(),
    };
    await adapter.submitAction(
      room.meta.code,
      feedBucket,
      msgId,
      guessMsg as unknown as Record<string, unknown>
    );
  };

  // Single atomic multi-path write for next round + prune previous round actions & guess feed
  const handleNext = async () => {
    if (!isHost || !gameState) return;
    const prevSolve = `r${gameState.roundIndex}`;
    const prevFeed = `g${gameState.roundIndex}`;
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
        'meta/status': 'finished',
        state: podiumState,
      });
      return;
    }

    const nextState: MusicGameState = {
      phase: 'question',
      roundIndex: nextIdx,
      totalRounds: gameState.totalRounds,
      timeLimitSec: gameState.timeLimitSec,
      roundStartedAt: adapter.getServerNow(),
      trackId: trackIds[nextIdx],
      lastRoundResults: null,
    };

    await adapter.patchRoom(room.meta.code, {
      [`actions/${prevSolve}`]: null,
      [`actions/${prevFeed}`]: null,
      state: nextState,
    });
  };

  const handleReplay = async () => {
    if (!isHost) return;
    const baseIds =
      settings.trackIds && settings.trackIds.length > 0
        ? settings.trackIds
        : (tracks || []).map((t) => t.id);
    if (baseIds.length === 0) return;

    const shuffledIds = shuffleTracks(baseIds);
    const totalRounds = Math.min(settings.roundCount || 10, shuffledIds.length);

    const startState: MusicGameState = {
      phase: 'question',
      roundIndex: 0,
      totalRounds,
      timeLimitSec: settings.timeLimitSec || 30,
      roundStartedAt: adapter.getServerNow(),
      trackId: shuffledIds[0],
      lastRoundResults: null,
    };

    const updates: Record<string, unknown> = {
      'meta/status': 'playing',
      'meta/settings/trackIds': shuffledIds,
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
  };

  const handleReturnToWaiting = async () => {
    if (!isHost) return;
    const updates: Record<string, unknown> = {
      actions: null,
      state: null,
      'meta/status': 'waiting',
      [`players/${room.meta.hostId}/pos/em`]: null,
    };
    for (const p of players) {
      if (p.id !== room.meta.hostId && !p.isBot) {
        updates[`players/${p.id}/ready`] = false;
      }
    }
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
      onEnded={() => setIsAudioPlaying(false)}
      className="hidden"
    />
  );

  if (!gameState || (!activeTrack && gameState.phase !== 'podium')) {
    return (
      <>
        {hiddenAudio}
        <div className="mx-auto max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
          <p className="text-sm font-semibold text-stone-500">正在載入歌單與音訊...</p>
        </div>
      </>
    );
  }

  // ===================== PODIUM VIEW =====================
  if (gameState.phase === 'podium') {
    const top3 = [rankedPlayers[1], rankedPlayers[0], rankedPlayers[2]];

    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 pb-10">
        {hiddenAudio}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="overflow-hidden rounded-3xl border border-violet-200/70 bg-white/95 p-6 text-center shadow-xl shadow-violet-100/60 sm:p-8"
        >
          <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3.5 py-1 text-xs font-extrabold text-violet-800">
            <Trophy className="h-3.5 w-3.5" /> 全部 {gameState.totalRounds} 首猜歌完成！
          </div>
          <h2 className="text-2xl font-black tracking-tight text-stone-900 sm:text-3xl">
            歌王頒獎台 🏆
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            越快聽出歌名、搶先答對分數越高！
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
                  <div className="mb-1 text-3xl sm:text-4xl">{player.avatar}</div>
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
                  <span className="text-2xl">{p.avatar}</span>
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
                      <span>
                        猜中 {p.correctCount}/{gameState.totalRounds} 首
                      </span>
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

        {/* Waiting hint & Actions */}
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
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-violet-200 transition hover:brightness-105 active:scale-95"
                >
                  <RotateCcw className="h-4 w-4" /> 再玩一局（隨機洗牌）
                </button>
                <button
                  onClick={() => void handleReturnToWaiting()}
                  className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-5 py-3 text-sm font-bold text-stone-700 shadow-sm transition hover:bg-stone-50"
                >
                  回到等待室換歌單
                </button>
              </>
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

  return (
    <div className="mx-auto w-full max-w-4xl space-y-2 pb-3 sm:space-y-3 sm:pb-5">
      {hiddenAudio}

      {/* Slim Top Status Bar with Countdown + Audio Toggle */}
      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white/90 shadow-sm backdrop-blur">
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="rounded-lg bg-violet-100 px-2 py-0.5 text-[11px] font-black text-violet-700 sm:px-2.5 sm:text-xs">
              🎵 第 {gameState.roundIndex + 1}/{gameState.totalRounds} 首
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-600 sm:text-xs">
              <Users className="h-3 w-3" />
              {solvedCount}/{players.length} 猜中
            </span>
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
      </div>

      {/* Prominent Party Table Stage */}
      <LobbyRoomStage
        roomCode={room.meta.code}
        players={players}
        maxPlayers={room.meta.maxPlayers || Math.max(8, players.length)}
        hostId={room.meta.hostId}
        currentUserId={currentUserId}
        stageMode={isReveal ? 'reveal' : 'question'}
        answeredPlayerIds={solvedPlayerIds}
        roundResults={gameState.lastRoundResults}
        remainingSec={remainingSec}
        correctOptionLabel="🎵"
      />

      {/* Gartic-style Music Hint & Live Guess Panel */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${gameState.roundIndex}-${gameState.phase}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl border border-stone-200/80 bg-white/95 p-3 shadow-lg shadow-violet-100/40 sm:rounded-3xl sm:p-4"
        >
          {/* Autoplay Unlock Banner (if browser blocked audio) */}
          {autoplayBlocked && !isReveal && (
            <button
              type="button"
              onClick={handleUnlockAudio}
              className="mb-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:brightness-105"
            >
              <Volume2 className="h-4 w-4 animate-bounce" />
              點一下開啟音樂播放（瀏覽器限制自動播放）
            </button>
          )}

          {!isReveal ? (
            <div className="space-y-2.5">
              {/* Now Playing + Progressive Gartic Masked Hint */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-100 bg-gradient-to-r from-violet-50/90 to-fuchsia-50/70 px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-900 text-violet-300 shadow-sm ${
                      isAudioPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '4s' }}
                  >
                    <Disc3 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-violet-600">
                      <Music className="h-3 w-3" />
                      <span>聽前奏猜歌名（{charCount} 字）</span>
                      {showArtistHint && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                          歌手提示：{track.artistName}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-black tracking-widest text-stone-900 sm:text-base">
                      {masked}
                    </div>
                  </div>
                </div>

                {!isAudioPlaying && !autoplayBlocked && (
                  <button
                    type="button"
                    onClick={handleReplayPreview}
                    className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-violet-700 shadow-xs ring-1 ring-violet-200 hover:bg-violet-50"
                  >
                    <Play className="h-3 w-3 fill-current" /> 重播片段
                  </button>
                )}
              </div>

              {/* Live Gartic Guess Chat Feed */}
              <div className="max-h-24 space-y-1 overflow-y-auto rounded-xl border border-stone-100 bg-stone-50/80 px-2.5 py-2 sm:max-h-28">
                {guessFeed.length === 0 ? (
                  <p className="py-1 text-center text-[11px] font-medium text-stone-400">
                    在下方輸入歌名搶答！猜錯會顯示在這裡，猜中會自動保密並加分 🎯
                  </p>
                ) : (
                  guessFeed.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs ${
                        item.kind === 'solved'
                          ? 'bg-emerald-100/90 font-extrabold text-emerald-900'
                          : 'text-stone-700'
                      }`}
                    >
                      <span>{item.avatar}</span>
                      <span className="font-bold text-stone-900">
                        {item.name}
                      </span>
                      {item.kind === 'solved' ? (
                        <span className="text-emerald-700">{item.text}</span>
                      ) : (
                        <span className="truncate text-stone-600">
                          ：{item.text}
                        </span>
                      )}
                    </div>
                  ))
                )}
                <div ref={feedEndRef} />
              </div>

              {/* Private Close / Artist Nudge (only shown locally, never spoils others) */}
              {localNudge && !mySolve && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800">
                  {localNudge}
                </div>
              )}

              {/* Guess Input Bar */}
              {mySolve ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-extrabold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  你已猜中「{stripTrackSubtitles(track.trackName)}」（
                  {formatSeconds(mySolve.elapsedMs)}），等待其他玩家作答...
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

              {isHost && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleReveal()}
                    className="rounded-xl border border-stone-200 bg-white px-3 py-1 text-[11px] font-bold text-stone-600 transition hover:bg-stone-50"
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
                <button
                  type="button"
                  onClick={handleReplayPreview}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-extrabold text-violet-700 shadow-xs hover:bg-violet-50"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> 重播
                </button>
              </div>

              {/* Personal Score Feedback */}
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

              <div className="flex items-center justify-end gap-2">
                {isHost ? (
                  <button
                    type="button"
                    onClick={() => void handleNext()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-violet-200 transition hover:brightness-105 active:scale-95 sm:text-sm"
                  >
                    {gameState.roundIndex + 1 >= gameState.totalRounds
                      ? '查看最終排名'
                      : '下一首歌'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-stone-400">
                    等待房主切換下一首...
                  </span>
                )}
              </div>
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
          <h3 className="mb-2.5 text-xs font-extrabold text-stone-900 sm:text-sm">
            本首得分與目前排名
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
                  <span className="text-xl">{p.avatar}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-stone-900">
                      {p.name}
                    </div>
                    <div className="text-[11px] font-medium text-stone-500">
                      {rr?.isCorrect && rr.elapsedMs !== null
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
