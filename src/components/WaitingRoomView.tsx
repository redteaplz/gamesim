import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Edit3,
  Link2,
  Loader2,
  LogOut,
  Mic2,
  Music,
  Palette,
  Play,
  Search,
  Share2,
  SlidersHorizontal,
  Smile,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CUSTOM_PLAYLIST_ID,
  deduplicateTracks,
  loadPresetPlaylist,
  loadSavedCustomPlaylist,
  PRESET_PLAYLISTS,
  saveCustomPlaylist,
  shuffleTracks,
} from '../games/music-quiz/itunesApi';
import { PlaylistEditorModal } from '../games/music-quiz/PlaylistEditorModal';
import type {
  MusicGameMode,
  MusicGameState,
  MusicQuizSettings,
  MusicTrack,
} from '../games/music-quiz/types';
import {
  buildBankQuestionIds,
  CUSTOM_BANK_ID,
  DEFAULT_BANK_ID,
  getAllQuestionBanks,
  getBankById,
  loadCustomQuestions,
  MIXED_BANK_ID,
  resolveQuestionsFromSettings,
  saveCustomQuestions,
  shuffleIds,
} from '../games/quick-quiz/questionBanks';
import { QuestionEditorModal } from '../games/quick-quiz/QuestionEditorModal';
import type {
  QuizGameState,
  QuizQuestion,
  QuizSettings,
} from '../games/quick-quiz/types';
import { getGameMeta } from '../platform/gameRegistry';
import { pickSeatForPlayer, randomFloorSpot } from '../platform/roomGeometry';
import type {
  PlayerLobbyPose,
  RoomAdapter,
  RoomData,
} from '../platform/types';
import {
  AVATAR_OPTIONS,
  generateId,
  getSuitColor,
  sfx,
  SUIT_COLOR_OPTIONS,
} from '../platform/utils';
import { LobbyRoomStage } from './LobbyRoomStage';

interface WaitingRoomViewProps {
  room: RoomData;
  currentUserId: string;
  currentAvatar: string;
  currentColor: string;
  customQuestions: QuizQuestion[] | null;
  musicTracks: MusicTrack[] | null;
  onCustomQuestionsLoaded: (questions: QuizQuestion[] | null) => void;
  onMusicTracksLoaded: (tracks: MusicTrack[] | null) => void;
  onAvatarChange: (avatar: string) => void;
  onColorChange: (color: string) => void;
  adapter: RoomAdapter;
  onLeave: () => Promise<void>;
}

const BOT_NAMES = [
  '阿哲',
  '小美',
  '大明',
  '琳琳',
  '阿凱',
  '小宇',
  '安安',
  '小花',
  '阿豪',
  '晴晴',
];

function buildInviteUrl(code: string): string {
  if (typeof window === 'undefined') return `?room=${code}`;
  const url = new URL(window.location.href);
  url.hash = '';
  url.search = '';
  url.searchParams.set('room', code.toUpperCase());
  return url.toString();
}

export const WaitingRoomView: React.FC<WaitingRoomViewProps> = ({
  room,
  currentUserId,
  currentAvatar,
  currentColor,
  customQuestions,
  musicTracks,
  onCustomQuestionsLoaded,
  onMusicTracksLoaded,
  onAvatarChange,
  onColorChange,
  adapter,
  onLeave,
}) => {
  const isHost = room.meta.hostId === currentUserId;
  const isMusicQuiz = room.meta.gameId === 'music-quiz';
  const gameMeta = getGameMeta(room.meta.gameId);
  const maxPlayers = room.meta.maxPlayers || 8;
  const players = Object.values(room.players || {}).sort((a, b) => {
    if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
    return a.id.localeCompare(b.id);
  });
  const me = room.players?.[currentUserId];
  const myAvatar = me?.avatar || currentAvatar;
  const myColor = me?.color || currentColor;
  const myReady = Boolean(me?.ready);

  const quizSettings = room.meta.settings as unknown as QuizSettings;
  const musicSettings = room.meta.settings as unknown as MusicQuizSettings;

  const nonHostPlayers = players.filter((p) => p.id !== room.meta.hostId);
  const readyNonHostCount = nonHostPlayers.filter((p) => p.ready).length;
  const allOthersReady = nonHostPlayers.every((p) => p.ready);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [loadingPlaylistId, setLoadingPlaylistId] = useState<string | null>(null);
  const [customVersion, setCustomVersion] = useState(0);
  const [hostStarting, setHostStarting] = useState(false);

  const inviteUrl = useMemo(
    () => buildInviteUrl(room.meta.code),
    [room.meta.code]
  );
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Quick Quiz state helpers
  const banks = useMemo(() => {
    void customVersion;
    return getAllQuestionBanks();
  }, [customVersion]);
  const activeBankId = quizSettings.bankId || DEFAULT_BANK_ID;
  const activeBank = getBankById(activeBankId);
  const activeBankLabel = quizSettings.bankName || activeBank.name;
  const resolvedQuestions = useMemo(
    () =>
      isMusicQuiz
        ? []
        : resolveQuestionsFromSettings(quizSettings, customQuestions),
    [isMusicQuiz, quizSettings, customQuestions]
  );
  const maxQuestionCount =
    quizSettings.totalAvailable ||
    quizSettings.questionIds?.length ||
    resolvedQuestions.length ||
    10;

  // Music Quiz state helpers
  const musicMode: MusicGameMode = musicSettings?.mode || 'playlist';
  const targetScore = musicSettings?.targetScore || 3000;
  const pickTimeLimitSec = musicSettings?.pickTimeLimitSec || 45;
  const needsMorePlayers =
    isMusicQuiz && musicMode === 'versus' && players.length < 2;
  const activeMusicTracks = musicTracks || [];
  const maxMusicCount =
    musicSettings.totalAvailable ||
    musicSettings.trackIds?.length ||
    activeMusicTracks.length ||
    0;
  const savedCustomPlaylistCount = useMemo(() => {
    void customVersion;
    return loadSavedCustomPlaylist().length;
  }, [customVersion]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        return true;
      } catch {
        return false;
      }
    }
  };

  const handleCopyCode = async () => {
    const ok = await copyText(room.meta.code);
    if (ok) {
      setCopiedCode(true);
      sfx.click();
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleCopyInviteUrl = async () => {
    const ok = await copyText(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      sfx.submit();
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: `派對遊戲｜${gameMeta.title}`,
        text: `快來加入我的「${gameMeta.title}」房間（房號：${room.meta.code}）！`,
        url: inviteUrl,
      });
    } catch {
      // user canceled share
    }
  };

  const handleSelectAvatar = async (emoji: string) => {
    sfx.click();
    onAvatarChange(emoji);
    await adapter.updatePlayer(room.meta.code, currentUserId, { avatar: emoji });
  };

  const handleSelectColor = async (colorId: string) => {
    sfx.click();
    onColorChange(colorId);
    await adapter.updatePlayer(room.meta.code, currentUserId, { color: colorId });
  };

  const handleMovePose = (pose: PlayerLobbyPose) => {
    void adapter.updatePlayer(room.meta.code, currentUserId, { pos: pose });
  };

  const handleToggleReady = async () => {
    if (isHost) return;
    const nextReady = !myReady;
    if (nextReady) {
      sfx.ready();
      const seat = pickSeatForPlayer(currentUserId, players, maxPlayers);
      await adapter.updatePlayer(room.meta.code, currentUserId, {
        ready: true,
        pos: {
          x: seat.x,
          y: Math.round((seat.y - 1.5) * 10) / 10,
          c: seat.id,
          pr: null,
          em: null,
          t: adapter.getServerNow(),
        },
      });
    } else {
      sfx.click();
      await adapter.updatePlayer(room.meta.code, currentUserId, {
        ready: false,
      });
    }
  };

  // --- Quick Quiz Settings Handlers ---
  const handleUpdateQuizSettings = async (patch: Partial<QuizSettings>) => {
    if (!isHost) return;
    const next: QuizSettings = {
      ...quizSettings,
      ...patch,
    };
    delete next.questions;
    await adapter.updateSettings(
      room.meta.code,
      next as unknown as Record<string, unknown>
    );
  };

  const handleSelectBank = async (bankId: string) => {
    if (!isHost) return;
    sfx.click();
    if (bankId === CUSTOM_BANK_ID) {
      const savedCustom = loadCustomQuestions();
      if (savedCustom.length === 0) {
        setEditorOpen(true);
        return;
      }
      await adapter.saveCustomQuiz(room.meta.code, savedCustom);
      onCustomQuestionsLoaded(savedCustom);
      await handleUpdateQuizSettings({
        bankId: CUSTOM_BANK_ID,
        bankName: '自訂題庫',
        questionIds: savedCustom.map((q) => q.id),
        totalAvailable: savedCustom.length,
        customVersion: Date.now(),
        questionCount: Math.min(10, savedCustom.length),
      });
      return;
    }

    const bank = getBankById(bankId);
    const nextIds = buildBankQuestionIds(bankId, bankId === MIXED_BANK_ID);
    await handleUpdateQuizSettings({
      bankId,
      bankName: bank.name,
      questionIds: nextIds,
      totalAvailable: nextIds.length,
      questionCount: Math.min(10, nextIds.length),
    });
  };

  const handleSaveQuestions = async (questions: QuizQuestion[]) => {
    saveCustomQuestions(questions);
    setCustomVersion((v) => v + 1);
    onCustomQuestionsLoaded(questions);
    await adapter.saveCustomQuiz(room.meta.code, questions);
    await handleUpdateQuizSettings({
      bankId: CUSTOM_BANK_ID,
      bankName: '自訂題庫',
      questionIds: questions.map((q) => q.id),
      totalAvailable: questions.length,
      customVersion: Date.now(),
      questionCount:
        Math.min(quizSettings.questionCount || 10, questions.length) ||
        questions.length,
    });
  };

  // --- Music Quiz Settings Handlers ---
  const handleUpdateMusicSettings = async (
    patch: Partial<MusicQuizSettings>
  ) => {
    if (!isHost) return;
    const next: MusicQuizSettings = {
      ...musicSettings,
      ...patch,
    };
    await adapter.updateSettings(
      room.meta.code,
      next as unknown as Record<string, unknown>
    );
  };

  const handleSelectPlaylist = async (playlistId: string) => {
    if (!isHost || loadingPlaylistId) return;
    sfx.click();

    if (playlistId === CUSTOM_PLAYLIST_ID) {
      const saved = loadSavedCustomPlaylist();
      if (saved.length === 0) {
        setPlaylistModalOpen(true);
        return;
      }
      await adapter.saveCustomQuiz(room.meta.code, saved);
      onMusicTracksLoaded(saved);
      await handleUpdateMusicSettings({
        playlistId: CUSTOM_PLAYLIST_ID,
        playlistName: '自訂歌單',
        trackIds: saved.map((t) => t.id),
        totalAvailable: saved.length,
        playlistVersion: Date.now(),
        roundCount: Math.min(10, saved.length),
      });
      return;
    }

    const preset = PRESET_PLAYLISTS.find((p) => p.id === playlistId);
    if (!preset) return;
    setLoadingPlaylistId(playlistId);
    try {
      const loaded = await loadPresetPlaylist(playlistId);
      if (loaded.length > 0) {
        await adapter.saveCustomQuiz(room.meta.code, loaded);
        onMusicTracksLoaded(loaded);
        await handleUpdateMusicSettings({
          playlistId: preset.id,
          playlistName: preset.name,
          trackIds: loaded.map((t) => t.id),
          totalAvailable: loaded.length,
          playlistVersion: Date.now(),
          roundCount: Math.min(10, loaded.length),
        });
      }
    } finally {
      setLoadingPlaylistId(null);
    }
  };

  const handleSaveCustomPlaylist = async (tracks: MusicTrack[]) => {
    saveCustomPlaylist(tracks);
    setCustomVersion((v) => v + 1);
    onMusicTracksLoaded(tracks);
    await adapter.saveCustomQuiz(room.meta.code, tracks);
    await handleUpdateMusicSettings({
      playlistId: CUSTOM_PLAYLIST_ID,
      playlistName: '自訂歌單',
      trackIds: tracks.map((t) => t.id),
      totalAvailable: tracks.length,
      playlistVersion: Date.now(),
      roundCount:
        Math.min(musicSettings.roundCount || 10, tracks.length) || tracks.length,
    });
  };

  // --- Local Bot Spawner ---
  const handleAddBot = async () => {
    if (!adapter.addBotPlayer || players.length >= maxPlayers) return;
    sfx.click();
    const existingNames = new Set(players.map((p) => p.name));
    const pickName =
      BOT_NAMES.find((n) => !existingNames.has(n)) ||
      `模擬玩家 ${players.length + 1}`;
    const avatar =
      AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)];
    const color =
      SUIT_COLOR_OPTIONS[Math.floor(Math.random() * SUIT_COLOR_OPTIONS.length)]
        .id;
    const botId = generateId('bot');
    const spawn = randomFloorSpot();
    const now = adapter.getServerNow();

    const botState = {
      id: botId,
      name: pickName,
      avatar,
      color,
      isBot: true,
      score: 0,
      online: true,
      ready: false,
      joinedAt: now,
      pos: { x: spawn.x, y: spawn.y, c: null, pr: null, em: null, t: now },
      correctCount: 0,
      streak: 0,
      maxStreak: 0,
      totalResponseMs: 0,
    };

    await adapter.addBotPlayer(room.meta.code, botState);

    window.setTimeout(() => {
      const seat = pickSeatForPlayer(
        botId,
        [...players, botState],
        maxPlayers
      );
      void adapter.updatePlayer(room.meta.code, botId, {
        ready: true,
        pos: {
          x: seat.x,
          y: Math.round((seat.y - 1.5) * 10) / 10,
          c: seat.id,
          pr: null,
          em: null,
          t: adapter.getServerNow(),
        },
      });
    }, 1600);
  };

  // --- Start Game (supports Quick Quiz & Music Quiz playlist/versus) ---
  const canStartContent = isMusicQuiz
    ? musicMode === 'versus' || maxMusicCount > 0
    : resolvedQuestions.length > 0;

  const handleStartGame = async () => {
    if (
      !isHost ||
      !allOthersReady ||
      hostStarting ||
      !canStartContent ||
      needsMorePlayers
    ) {
      return;
    }

    sfx.submit();
    setHostStarting(true);

    // Sync host sitting down on a free chair so ALL players see the host sit
    const hostSeat = pickSeatForPlayer(currentUserId, players, maxPlayers);
    await adapter.updatePlayer(room.meta.code, currentUserId, {
      pos: {
        x: hostSeat.x,
        y: Math.round((hostSeat.y - 1.5) * 10) / 10,
        c: hostSeat.id,
        pr: null,
        em: '開始囉！🚀',
        t: adapter.getServerNow(),
      },
    });

    await new Promise((resolve) => window.setTimeout(resolve, 720));

    if (isMusicQuiz) {
      if (musicMode === 'versus') {
        const turnOrder = players.map((p) => p.id);
        const startState: MusicGameState = {
          mode: 'versus',
          phase: 'picking',
          roundIndex: 0,
          totalRounds: 99,
          timeLimitSec: musicSettings.timeLimitSec || 30,
          pickTimeLimitSec,
          targetScore,
          roundStartedAt: adapter.getServerNow(),
          pickerId: turnOrder[0],
          turnOrder,
          usedTrackIds: [],
          usedTrackSignatures: [],
          currentTrack: null,
          trackId: null,
          lastRoundResults: null,
        };

        const updates: Record<string, unknown> = {
          'meta/status': 'playing',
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
        setHostStarting(false);
        return;
      }

      const uniqueTracks = deduplicateTracks(activeMusicTracks);
      const baseIds =
        uniqueTracks.length > 0
          ? uniqueTracks.map((t) => t.id)
          : Array.from(new Set(musicSettings.trackIds || []));
      const shuffledIds = shuffleTracks(baseIds);
      const totalRounds = Math.min(
        musicSettings.roundCount || 10,
        shuffledIds.length
      );

      const startState: MusicGameState = {
        mode: 'playlist',
        phase: 'question',
        roundIndex: 0,
        totalRounds,
        timeLimitSec: musicSettings.timeLimitSec || 30,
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
      setHostStarting(false);
      return;
    }

    // Quick Quiz Start: always shuffle full bank so order is random & subset is randomly sampled
    let orderedIds: string[];
    if (activeBankId === CUSTOM_BANK_ID) {
      const sourceIds =
        customQuestions && customQuestions.length > 0
          ? customQuestions.map((q) => q.id)
          : quizSettings.questionIds && quizSettings.questionIds.length > 0
            ? quizSettings.questionIds
            : resolvedQuestions.map((q) => q.id);
      orderedIds = shuffleIds(sourceIds);
    } else {
      orderedIds = buildBankQuestionIds(activeBankId, true);
    }

    const totalRounds = Math.min(
      quizSettings.questionCount || 10,
      orderedIds.length
    );

    const startState: QuizGameState = {
      phase: 'question',
      roundIndex: 0,
      totalRounds,
      timeLimitSec: quizSettings.timeLimitSec || 30,
      roundStartedAt: adapter.getServerNow(),
      questionId: orderedIds[0],
      lastRoundResults: null,
      lastCorrectIndex: null,
    };

    const updates: Record<string, unknown> = {
      'meta/status': 'playing',
      'meta/settings/questionIds': orderedIds,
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
    setHostStarting(false);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-10">
      {/* Room Header + Share Link Bar */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 rounded-3xl border border-rose-200/70 bg-white/95 p-5 shadow-xl shadow-rose-100/50 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="min-w-0">
          <div
            className={`mb-1 inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-extrabold ${
              isMusicQuiz
                ? 'bg-violet-100 text-violet-700'
                : 'bg-rose-100 text-rose-700'
            }`}
          >
            {gameMeta.icon} {gameMeta.title}・等待大廳（{maxPlayers} 人座）
          </div>
          <h2 className="text-xl font-black text-stone-900 sm:text-2xl">
            分享網址或房號，邀請朋友進房集合！
          </h2>
          <p className="mt-0.5 truncate text-xs text-stone-500" title={inviteUrl}>
            邀請連結：<span className="font-mono text-stone-600">{inviteUrl}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyInviteUrl()}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-black shadow-md transition active:scale-95 ${
              copiedLink
                ? 'bg-emerald-600 text-white'
                : isMusicQuiz
                  ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white hover:brightness-105'
                  : 'bg-gradient-to-r from-rose-500 to-amber-500 text-white hover:brightness-105'
            }`}
          >
            {copiedLink ? (
              <>
                <Check className="h-4 w-4" /> 已複製邀請網址！
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" /> 複製邀請網址
              </>
            )}
          </button>

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              title="系統分享"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3.5 py-3 text-xs font-extrabold text-stone-700 transition hover:bg-stone-50"
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">分享</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyCode()}
            title="點擊複製房號"
            className="flex items-center gap-2 rounded-2xl border border-stone-900 bg-stone-900 px-3.5 py-2.5 text-white transition hover:bg-stone-800 active:scale-95"
          >
            <div className="text-left leading-tight">
              <div className="text-[9px] font-bold tracking-wider text-stone-400">
                房號
              </div>
              <div className="font-mono text-base font-black tracking-[0.18em]">
                {room.meta.code}
              </div>
            </div>
            {copiedCode ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <Copy className="h-4 w-4 text-stone-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void onLeave()}
            title="離開房間"
            className="rounded-2xl border border-stone-200 bg-white p-3 text-stone-500 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main Visual Room Stage + Appearance Picker + Compact Roster */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <LobbyRoomStage
            roomCode={room.meta.code}
            players={players}
            maxPlayers={maxPlayers}
            hostId={room.meta.hostId}
            currentUserId={currentUserId}
            stageMode="waiting"
            hostStarting={hostStarting}
            canAddBot={isHost && adapter.mode === 'local'}
            onAddBot={() => void handleAddBot()}
            onMovePose={handleMovePose}
          />

          {/* In-Room Appearance Picker: Color + Avatar */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 }}
            className="space-y-4 rounded-3xl border border-stone-200/80 bg-white/95 p-4 shadow-md sm:p-5"
          >
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-xs font-extrabold text-stone-900 sm:text-sm">
                  <Palette className="h-4 w-4 text-rose-500" /> 選擇角色顏色
                </h3>
                <span className="text-xs font-bold text-stone-500">
                  {getSuitColor(myColor, currentUserId).name}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {SUIT_COLOR_OPTIONS.map((c) => {
                  const isSelected = myColor === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      title={c.name}
                      onClick={() => void handleSelectColor(c.id)}
                      className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${
                        isSelected
                          ? 'scale-110 border-stone-900 ring-2 ring-rose-300'
                          : 'border-stone-900/20 hover:scale-105'
                      }`}
                      style={{
                        background: `linear-gradient(145deg, ${c.body} 55%, ${c.shade} 100%)`,
                      }}
                    >
                      {isSelected && (
                        <Check
                          className={`h-4 w-4 stroke-[3] ${
                            c.id === 'cream' || c.id === 'yellow'
                              ? 'text-stone-900'
                              : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-stone-100" />

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-xs font-extrabold text-stone-900 sm:text-sm">
                  <Smile className="h-4 w-4 text-rose-500" /> 更換角色頭像
                </h3>
                <span className="text-xs font-bold text-stone-500">
                  {myAvatar} {me?.name || ''}
                </span>
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {AVATAR_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void handleSelectAvatar(emoji)}
                    className={`flex h-9 items-center justify-center rounded-xl text-lg transition ${
                      myAvatar === emoji
                        ? 'scale-105 bg-rose-100 ring-2 ring-rose-500'
                        : 'bg-stone-50 hover:bg-stone-100'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Compact Player Chips Roster */}
          <div className="rounded-3xl border border-stone-200/80 bg-white/90 px-4 py-3.5 shadow-sm sm:px-5">
            <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-stone-600">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-rose-500" /> 房內名單（
                {players.length} / {maxPlayers}）
              </span>
              {nonHostPlayers.length > 0 && (
                <span className="text-[11px] font-bold text-emerald-700">
                  已準備 {readyNonHostCount} / {nonHostPlayers.length}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {players.map((p) => {
                const isRoomHost = p.id === room.meta.hostId;
                const isMe = p.id === currentUserId;
                const suit = getSuitColor(p.color, p.id);
                return (
                  <div
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                      isMe
                        ? 'border-rose-300 bg-rose-50 text-rose-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-stone-900/20"
                      style={{ backgroundColor: suit.body }}
                    />
                    <span>{p.avatar}</span>
                    {isRoomHost && (
                      <Crown className="h-3 w-3 text-amber-500" />
                    )}
                    <span>{p.name}</span>
                    {isRoomHost ? (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-black text-amber-800">
                        房主
                      </span>
                    ) : p.ready ? (
                      <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-black text-white">
                        READY
                      </span>
                    ) : (
                      <span className="rounded bg-stone-200 px-1.5 py-0.5 text-[9px] font-bold text-stone-500">
                        未準備
                      </span>
                    )}
                    {isHost && p.isBot && (
                      <button
                        type="button"
                        onClick={() =>
                          void adapter.removePlayer(room.meta.code, p.id)
                        }
                        className="ml-0.5 rounded-full p-0.5 text-stone-400 hover:bg-rose-100 hover:text-rose-600"
                        title="移除模擬玩家"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Game-Specific Settings & Ready/Start CTA */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="flex flex-col justify-between gap-5 rounded-3xl border border-stone-200/80 bg-white/95 p-5 shadow-md lg:col-span-5 xl:col-span-4"
        >
          {isMusicQuiz ? (
            /* ========== MUSIC QUIZ SETTINGS ========== */
            <div className="space-y-4">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                <Music className="h-4 w-4 text-violet-500" /> 玩法與猜歌設定
              </h3>

              {/* Mode Switcher: Playlist vs Versus */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                  <span>遊戲模式</span>
                  <span className="rounded-lg bg-violet-100 px-2 py-0.5 text-[11px] font-extrabold text-violet-700">
                    {musicMode === 'versus' ? '🎤 互相出題' : '📚 題庫出題'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      sfx.click();
                      void handleUpdateMusicSettings({ mode: 'playlist' });
                    }}
                    className={`flex flex-col items-start gap-0.5 rounded-2xl border p-2.5 text-left transition ${
                      musicMode === 'playlist'
                        ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:opacity-55'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-black">
                      <Music className="h-3.5 w-3.5" /> 題庫出題
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        musicMode === 'playlist'
                          ? 'text-stone-300'
                          : 'text-stone-400'
                      }`}
                    >
                      歌單播歌・全員搶答
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      sfx.click();
                      void handleUpdateMusicSettings({
                        mode: 'versus',
                        targetScore: musicSettings.targetScore || 3000,
                        pickTimeLimitSec: musicSettings.pickTimeLimitSec || 45,
                      });
                    }}
                    className={`flex flex-col items-start gap-0.5 rounded-2xl border p-2.5 text-left transition ${
                      musicMode === 'versus'
                        ? 'border-violet-700 bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-sm'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:opacity-55'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-black">
                      <Mic2 className="h-3.5 w-3.5" /> 互相出題
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        musicMode === 'versus'
                          ? 'text-violet-100'
                          : 'text-stone-400'
                      }`}
                    >
                      輪流挑歌・達標結算
                    </span>
                  </button>
                </div>
              </div>

              {musicMode === 'versus' ? (
                /* ---- Versus Mode Settings ---- */
                <>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                      <span className="inline-flex items-center gap-1">
                        <Target className="h-3.5 w-3.5 text-violet-500" />{' '}
                        結算目標分數
                      </span>
                      <span className="rounded-lg bg-violet-100 px-2 py-0.5 font-black text-violet-700 tabular-nums">
                        {targetScore.toLocaleString()} 分
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {[2000, 3000, 5000, 8000, 10000].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          disabled={!isHost}
                          onClick={() => {
                            sfx.click();
                            void handleUpdateMusicSettings({
                              targetScore: pts,
                            });
                          }}
                          className={`rounded-xl py-2 text-[11px] font-extrabold tabular-nums transition ${
                            targetScore === pts
                              ? 'bg-stone-900 text-white'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:opacity-50'
                          }`}
                        >
                          {pts >= 10000 ? '1萬' : `${pts / 1000}k`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                      <span>每首搶答時間</span>
                      <span className="rounded-lg bg-amber-100 px-2 py-0.5 font-black text-amber-800 tabular-nums">
                        {musicSettings.timeLimitSec || 30} 秒
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[15, 20, 30].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() =>
                            void handleUpdateMusicSettings({
                              timeLimitSec: sec,
                            })
                          }
                          className={`rounded-xl py-2 text-xs font-extrabold transition ${
                            (musicSettings.timeLimitSec || 30) === sec
                              ? 'bg-stone-900 text-white'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:opacity-50'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                      <span>每輪挑歌時間</span>
                      <span className="rounded-lg bg-stone-100 px-2 py-0.5 font-black text-stone-700 tabular-nums">
                        {pickTimeLimitSec} 秒
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[30, 45, 60].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() =>
                            void handleUpdateMusicSettings({
                              pickTimeLimitSec: sec,
                            })
                          }
                          className={`rounded-xl py-2 text-xs font-extrabold transition ${
                            pickTimeLimitSec === sec
                              ? 'bg-stone-900 text-white'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:opacity-50'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1 rounded-2xl border border-violet-200/80 bg-violet-50/70 p-3 text-xs leading-relaxed text-stone-600">
                    <div>
                      <strong className="text-stone-900">
                        🎤 互相出題規則（至少 2 人開局）：
                      </strong>
                    </div>
                    <ul className="list-disc space-y-0.5 pl-4 text-[11px]">
                      <li>
                        玩家輪流從 <strong>iTunes</strong> 搜歌出題，其餘玩家聽前奏搶答。
                      </li>
                      <li>
                        有人猜中時，出題者獲得{' '}
                        <strong className="text-emerald-700">+300～+700</strong>{' '}
                        分；若<strong>無人猜中</strong>，出題者扣{' '}
                        <strong className="text-rose-600">-200</strong> 分！
                      </li>
                      <li>
                        任一玩家達到{' '}
                        <strong className="text-violet-800">
                          {targetScore.toLocaleString()} 分
                        </strong>{' '}
                        即立即結算最終排名。
                      </li>
                    </ul>
                  </div>
                </>
              ) : (
                /* ---- Playlist Mode Settings ---- */
                <>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                      <span>選擇歌單</span>
                      <span className="rounded-lg bg-violet-100 px-2 py-0.5 text-[11px] font-extrabold text-violet-700">
                        🎵 {musicSettings.playlistName || '華語金曲'}（
                        {maxMusicCount} 首）
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_PLAYLISTS.map((p) => {
                        const isSelected = musicSettings.playlistId === p.id;
                        const isLoadingThis = loadingPlaylistId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={!isHost || loadingPlaylistId !== null}
                            onClick={() => void handleSelectPlaylist(p.id)}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                              isSelected
                                ? 'border-stone-900 bg-stone-900 text-white'
                                : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:opacity-55'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              {isLoadingThis ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <span>{p.icon}</span>
                              )}
                              <span>{p.name}</span>
                            </span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        disabled={!isHost || loadingPlaylistId !== null}
                        onClick={() =>
                          void handleSelectPlaylist(CUSTOM_PLAYLIST_ID)
                        }
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          musicSettings.playlistId === CUSTOM_PLAYLIST_ID
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:opacity-55'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>🔍</span>
                          <span>自訂歌單</span>
                        </span>
                        <span
                          className={`text-[10px] ${
                            musicSettings.playlistId === CUSTOM_PLAYLIST_ID
                              ? 'text-stone-300'
                              : 'text-stone-400'
                          }`}
                        >
                          {savedCustomPlaylistCount > 0
                            ? `${savedCustomPlaylistCount}首`
                            : '搜歌'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {maxMusicCount > 0 && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                        <span>猜歌曲數</span>
                        <span className="rounded-lg bg-violet-100 px-2 py-0.5 font-black text-violet-700 tabular-nums">
                          {Math.min(
                            musicSettings.roundCount || 10,
                            maxMusicCount
                          )}{' '}
                          首
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={maxMusicCount}
                        value={Math.min(
                          musicSettings.roundCount || 10,
                          maxMusicCount
                        )}
                        disabled={!isHost}
                        onChange={(e) =>
                          void handleUpdateMusicSettings({
                            roundCount: Number(e.target.value),
                          })
                        }
                        className="w-full accent-violet-500 disabled:opacity-50"
                      />
                    </div>
                  )}

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                      <span>每首作答時間</span>
                      <span className="rounded-lg bg-amber-100 px-2 py-0.5 font-black text-amber-800 tabular-nums">
                        {musicSettings.timeLimitSec || 30} 秒
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[15, 20, 30].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() =>
                            void handleUpdateMusicSettings({
                              timeLimitSec: sec,
                            })
                          }
                          className={`rounded-xl py-2 text-xs font-extrabold transition ${
                            (musicSettings.timeLimitSec || 30) === sec
                              ? 'bg-stone-900 text-white'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:opacity-50'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-3 text-xs leading-relaxed text-stone-600">
                    <strong className="text-stone-900">Gartic 搶答規則：</strong>
                    聽 30 秒高音質試聽片段，直接在輸入框打字猜歌名！猜中會
                    <strong>自動保密</strong>並依速度與名次計分（第 1 名額外 +100
                    分），倒數過程會逐步揭曉歌手與字元提示。
                  </div>

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => setPlaylistModalOpen(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-4 py-2.5 text-xs font-extrabold text-violet-800 transition hover:border-violet-400 hover:bg-violet-50/60"
                    >
                      <Search className="h-3.5 w-3.5 text-violet-600" />
                      線上搜歌 / 編輯歌單（目前 {maxMusicCount} 首）
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            /* ========== QUICK QUIZ SETTINGS ========== */
            <div className="space-y-4">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                <SlidersHorizontal className="h-4 w-4 text-rose-500" /> 題庫與遊戲設定
              </h3>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5 text-rose-500" /> 題庫分類
                  </span>
                  <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-extrabold text-stone-700">
                    {activeBank.icon} {activeBankLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {banks.map((bank) => {
                    const isSelected = activeBankId === bank.id;
                    return (
                      <button
                        key={bank.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() => void handleSelectBank(bank.id)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          isSelected
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-rose-300 hover:bg-rose-50/40 disabled:opacity-55'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>{bank.icon}</span>
                          <span>{bank.name}</span>
                        </span>
                        <span
                          className={`text-[10px] ${
                            isSelected ? 'text-stone-300' : 'text-stone-400'
                          }`}
                        >
                          {bank.isCustom
                            ? bank.questions.length > 0
                              ? `${bank.questions.length}題`
                              : '編輯'
                            : `${bank.questions.length}題`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                  <span>總題數</span>
                  <span className="rounded-lg bg-rose-100 px-2 py-0.5 font-black text-rose-700 tabular-nums">
                    {Math.min(quizSettings.questionCount, maxQuestionCount)} 題
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={maxQuestionCount}
                  value={Math.min(quizSettings.questionCount, maxQuestionCount)}
                  disabled={!isHost}
                  onChange={(e) =>
                    void handleUpdateQuizSettings({
                      questionCount: Number(e.target.value),
                    })
                  }
                  className="w-full accent-rose-500 disabled:opacity-50"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                  <span>每題作答時間</span>
                  <span className="rounded-lg bg-amber-100 px-2 py-0.5 font-black text-amber-800 tabular-nums">
                    {quizSettings.timeLimitSec} 秒
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[15, 20, 30, 45].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        void handleUpdateQuizSettings({ timeLimitSec: sec })
                      }
                      className={`rounded-xl py-2 text-xs font-extrabold transition ${
                        quizSettings.timeLimitSec === sec
                          ? 'bg-stone-900 text-white'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:opacity-50'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-stone-100 bg-stone-50 p-3 text-xs leading-relaxed text-stone-600">
                <strong className="text-stone-900">計分規則：</strong>
                答對獲得 <strong>500</strong> 基本分＋最多 <strong>500</strong>{' '}
                速度加分（越快作答分數越高，最高 <strong>1,000</strong> 分/題）。
              </div>

              {isHost && (
                <button
                  type="button"
                  onClick={() => setEditorOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-extrabold text-stone-800 transition hover:border-rose-300 hover:bg-rose-50/50"
                >
                  <Edit3 className="h-3.5 w-3.5 text-rose-500" />
                  自訂 / 編輯目前題庫（{maxQuestionCount} 題）
                </button>
              )}
            </div>
          )}

          {/* Host Start Button vs Player Ready Toggle */}
          {isHost ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={
                  !allOthersReady ||
                  hostStarting ||
                  !canStartContent ||
                  needsMorePlayers ||
                  (musicMode === 'playlist' && loadingPlaylistId !== null)
                }
                onClick={() => void handleStartGame()}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-black text-white shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:from-stone-300 disabled:to-stone-300 disabled:shadow-none ${
                  isMusicQuiz
                    ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 shadow-violet-200'
                    : 'bg-gradient-to-r from-rose-500 to-amber-500 shadow-rose-200'
                }`}
              >
                <Play className="h-5 w-5 fill-current" />
                {hostStarting
                  ? '入座中，即將開始...'
                  : needsMorePlayers
                    ? `互相出題至少需 2 位玩家（目前 ${players.length} 人）`
                    : !canStartContent
                      ? isMusicQuiz
                        ? '請先加入至少 1 首歌曲'
                        : '請先設定題庫'
                      : allOthersReady
                        ? '開始遊戲！'
                        : `等待所有人準備（${readyNonHostCount}/${nonHostPlayers.length}）`}
              </button>
              {needsMorePlayers ? (
                <p className="text-center text-[11px] font-semibold text-amber-600">
                  {adapter.mode === 'local'
                    ? '請點上方「投放模擬玩家」或分享連結邀請朋友加入（至少 2 人）'
                    : '請分享邀請連結或房號，至少 2 位玩家才能進行互相出題'}
                </p>
              ) : (
                !allOthersReady && (
                  <p className="text-center text-[11px] font-semibold text-stone-400">
                    所有其他玩家按下「準備完成」坐好後即可開始
                  </p>
                )
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void handleToggleReady()}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-black shadow-lg transition active:scale-[0.98] ${
                  myReady
                    ? 'border-2 border-emerald-500 bg-emerald-50 text-emerald-800 shadow-emerald-100 hover:bg-emerald-100'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-200 hover:brightness-105'
                }`}
              >
                <CheckCircle2 className="h-5 w-5" />
                {myReady ? '已準備就緒（點擊取消）' : '準備完成並入座！'}
              </button>
              <p className="text-center text-[11px] font-semibold text-stone-400">
                {myReady
                  ? '已坐好等待房主開始遊戲'
                  : '按下後角色會自動坐到椅子上並同步顯示 READY'}
              </p>
            </div>
          )}
        </motion.div>
      </div>

      {!isMusicQuiz && (
        <QuestionEditorModal
          open={editorOpen}
          bankName={activeBankLabel}
          questions={resolvedQuestions}
          onClose={() => setEditorOpen(false)}
          onSave={(qs) => void handleSaveQuestions(qs)}
        />
      )}

      {isMusicQuiz && (
        <PlaylistEditorModal
          open={playlistModalOpen}
          playlistName={musicSettings.playlistName}
          tracks={activeMusicTracks}
          onClose={() => setPlaylistModalOpen(false)}
          onSave={(tracks) => void handleSaveCustomPlaylist(tracks)}
        />
      )}
    </div>
  );
};
