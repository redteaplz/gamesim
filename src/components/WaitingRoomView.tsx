import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Check,
  ChevronRight,
  Crown,
  Eye,
  Loader2,
  Lock,
  MessageCircle,
  Mic2,
  Music,
  Pencil,
  Search,
  Share2,
  Shirt,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import { getGameVisual } from './gameVisuals';
import { TabletopDockBar, TabletopSheet } from '../games/card-core/TabletopUI';
import { QuickChatPanel } from './waiting/QuickChatPanel';
import { KickConfirmModal, LeaveConfirmModal } from './waiting/WaitingRoomModals';
import {
  CUSTOM_PLAYLIST_ID,
  DEFAULT_PLAYLIST_ID,
  deduplicateTracks,
  loadPresetPlaylist,
  loadSavedCustomPlaylist,
  PRESET_PLAYLISTS,
  saveCustomPlaylist,
  shuffleTracks,
} from '../games/music-quiz/itunesApi';
import type {
  MusicGameMode,
  MusicGameState,
  MusicQuizSettings,
  MusicTrack,
} from '../games/music-quiz/types';
import {
  buildMultiBankQuestionIds,
  buildPcshBank,
  countAvailableQuestions,
  countQuestionsByDifficulty,
  CUSTOM_BANK_ID,
  DEFAULT_BANK_ID,
  ensureQuestionBanksLoaded,
  formatSelectedBankNames,
  getSelectableBuiltinBanks,
  MIXED_BANK_ID,
  PCSH_BANK_ID,
  QUESTION_BANK_META_MAP,
  resolveQuestionById,
  resolveQuestionsFromSettings,
  resolveSelectedBankIds,
} from '../games/quick-quiz/questionBanks';
import {
  ALL_QUIZ_DIFFICULTIES,
  formatSelectedDifficulties,
  getQuestionDifficulty,
  QUIZ_DIFFICULTY_META,
  resolveSelectedDifficulties,
} from '../games/quick-quiz/difficulty';
import type {
  QuizDifficulty,
  QuizGameState,
  QuizQuestion,
  QuizSettings,
} from '../games/quick-quiz/types';
import type { TimeBombSettings } from '../games/time-bomb/types';
import type { NinjaSettings } from '../games/night-of-the-ninja/types';
import type { DrawGuessSettings } from '../games/draw-and-guess/types';
import type { WerewolfSettings } from '../games/one-night-werewolf/types';
import type { TakeFiveSettings } from '../games/take-five/types';
import {
  createDefaultDrawGuessSettings,
  createDefaultNinjaSettings,
  createDefaultTakeFiveSettings,
  createDefaultTimeBombSettings,
  createDefaultWerewolfSettings,
  resolveDrawBankIds,
} from '../platform/defaultGameSettings';
import {
  buildHistoryEntryFromRoom,
  buildHistoryId,
  buildHistoryPlayersMap,
  sanitizeHistorySettings,
} from '../platform/gameHistory';
import { getGameModule } from '../platform/gameModules';
import { GAME_REGISTRY, getGameMeta } from '../platform/gameRegistry';

const LazyPlaylistEditorModal = lazy(() =>
  import('../games/music-quiz/PlaylistEditorModal').then((m) => ({
    default: m.PlaylistEditorModal,
  }))
);
import {
  estimateWalkWaitMs,
  generateChairs,
  pickSeatForPlayer,
  pushOutsideObstacles,
  randomFloorSpot,
  type ChairDef,
  type RoomPropDef,
  ROOM_PROPS,
} from '../platform/roomGeometry';
import type {
  KickEvent,
  PlayerLobbyPose,
  PlayerState,
  RoomAdapter,
  RoomData,
} from '../platform/types';
import {
  generateId,
  pickRandomUnusedColor,
  sfx,
} from '../platform/utils';
import { LobbyRoomStage } from './LobbyRoomStage';
import {
  FORTUNE_COOLDOWN_MS,
  FORTUNE_PET_DELAY_MS,
  NEWYEAR_HOTPOT_INGREDIENTS,
  pickRandomBlessing,
  pickRandomCaution,
  pickRandomFortune,
} from './newYearDecorData';
import type {
  WaitingStageHandlers,
  WaitingStageState,
} from './RoomStageShell';
import { WardrobeModal } from './WardrobeModal';
import { buildGameFeedClearPatch } from '../platform/plazaRewards';
import type { AppThemeId } from '../platform/theme';

interface WaitingRoomViewProps {
  room: RoomData;
  currentUserId: string;
  customQuestions: QuizQuestion[] | null;
  musicTracks: MusicTrack[] | null;
  onCustomQuestionsLoaded: (questions: QuizQuestion[] | null) => void;
  onMusicTracksLoaded: (tracks: MusicTrack[] | null) => void;
  adapter: RoomAdapter;
  onLeave: () => Promise<void>;
  externalStage?: boolean;
  onStageStateChange?: (
    state: WaitingStageState,
    handlers: WaitingStageHandlers
  ) => void;
  secretBankQuestions?: QuizQuestion[] | null;
  secretBankEnabled?: boolean;
  onSecretBankEnabledChange?: (enabled: boolean) => void;
  onHostQuestionOrderChange?: (ids: string[]) => void;
  theme?: AppThemeId;
  isSpectating?: boolean;
  onOpenSpectator?: () => void;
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
  customQuestions,
  musicTracks,
  onCustomQuestionsLoaded,
  onMusicTracksLoaded,
  adapter,
  onLeave,
  externalStage = false,
  onStageStateChange,
  secretBankQuestions = null,
  secretBankEnabled = false,
  onSecretBankEnabledChange,
  onHostQuestionOrderChange,
  theme = 'default',
  isSpectating = false,
  onOpenSpectator,
}) => {
  const isNewYear = theme === 'newyear' || theme === 'tabletop';
  const isHost = room.meta.hostId === currentUserId;
  const gameId = room.meta.gameId;
  const isMusicQuiz = gameId === 'music-quiz';
  const isTimeBomb = gameId === 'time-bomb';
  const isNinja = gameId === 'night-of-the-ninja';
  const isDrawGuess = gameId === 'draw-and-guess';
  const isWerewolf = gameId === 'one-night-werewolf';
  const isTakeFive = gameId === 'take-five';
  const gameMeta = getGameMeta(gameId);
  const maxPlayers = room.meta.maxPlayers || 8;
  const players = Object.values(room.players || {})
    .filter((p) => Boolean(p && typeof p.id === 'string' && p.id))
    .sort((a, b) => {
      if ((a.joinedAt || 0) !== (b.joinedAt || 0)) {
        return (a.joinedAt || 0) - (b.joinedAt || 0);
      }
      return a.id.localeCompare(b.id);
    });
  const me = room.players?.[currentUserId];
  const myReady = Boolean(me?.ready);

  const quizSettings = room.meta.settings as unknown as QuizSettings;
  const musicSettings = room.meta.settings as unknown as MusicQuizSettings;
  const timeBombSettings: TimeBombSettings = {
    ...createDefaultTimeBombSettings(),
    ...(isTimeBomb ? ((room.meta.settings || {}) as Partial<TimeBombSettings>) : {}),
  };
  const ninjaSettings: NinjaSettings = {
    ...createDefaultNinjaSettings(),
    ...(isNinja ? ((room.meta.settings || {}) as Partial<NinjaSettings>) : {}),
  };
  const drawGuessSettings: DrawGuessSettings = {
    ...createDefaultDrawGuessSettings(),
    ...(isDrawGuess ? ((room.meta.settings || {}) as Partial<DrawGuessSettings>) : {}),
  };
  const werewolfSettings: WerewolfSettings = {
    ...createDefaultWerewolfSettings(),
    ...(isWerewolf ? ((room.meta.settings || {}) as Partial<WerewolfSettings>) : {}),
  };
  const takeFiveSettings: TakeFiveSettings = {
    ...createDefaultTakeFiveSettings(),
    ...(isTakeFive ? ((room.meta.settings || {}) as Partial<TakeFiveSettings>) : {}),
  };

  const activePlayers = players.filter((p) => p.online !== false);
  const nonHostPlayers = players.filter((p) => p.id !== room.meta.hostId);
  const onlineNonHostPlayers = nonHostPlayers.filter(
    (p) => p.online !== false
  );
  const readyNonHostCount = onlineNonHostPlayers.filter((p) => p.ready).length;
  const allOthersReady = onlineNonHostPlayers.every((p) => p.ready);
  const readyParticipants = useMemo(() => {
    if (!isNewYear) return players;
    const host = players.find((p) => p.id === room.meta.hostId);
    const readyOthers = players.filter(
      (p) => p.id !== room.meta.hostId && p.online !== false && p.ready
    );
    return host ? [host, ...readyOthers] : readyOthers;
  }, [isNewYear, players, room.meta.hostId]);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const isTabletop = theme === 'tabletop';
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const [chatSheetOpen, setChatSheetOpen] = useState(false);
  const [draftGameId, setDraftGameId] = useState<string | null>(null);
  const [sharedPcshQuestions, setSharedPcshQuestions] = useState<QuizQuestion[]>([]);
  const [sharedBankStatus, setSharedBankStatus] = useState<
    'idle' | 'loading' | 'loaded' | 'empty' | 'error'
  >('idle');
  const prevGameIdRef = useRef<string>(room.meta.gameId);
  const [draftQuizSettings, setDraftQuizSettings] =
    useState<QuizSettings | null>(null);
  const [draftSecretEnabled, setDraftSecretEnabled] = useState<boolean | null>(
    null
  );
  const [draftMusicSettings, setDraftMusicSettings] =
    useState<MusicQuizSettings | null>(null);
  const [draftTimeBombSettings, setDraftTimeBombSettings] =
    useState<TimeBombSettings | null>(null);
  const [draftNinjaSettings, setDraftNinjaSettings] =
    useState<NinjaSettings | null>(null);
  const [draftDrawGuessSettings, setDraftDrawGuessSettings] =
    useState<DrawGuessSettings | null>(null);
  const [draftWerewolfSettings, setDraftWerewolfSettings] =
    useState<WerewolfSettings | null>(null);
  const [draftTakeFiveSettings, setDraftTakeFiveSettings] =
    useState<TakeFiveSettings | null>(null);
  const [draftMusicTracks, setDraftMusicTracks] = useState<MusicTrack[] | null>(
    null
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [gamePickerOpen, setGamePickerOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [kickTarget, setKickTarget] = useState<PlayerState | null>(null);
  const [isKicking, setIsKicking] = useState(false);
  const [wardrobeNotice, setWardrobeNotice] = useState('');
  const [settingsNotice, setSettingsNotice] = useState('');
  const [lockClockTick, setLockClockTick] = useState(0);
  const [loadingPlaylistId, setLoadingPlaylistId] = useState<string | null>(null);
  const [playlistProgress, setPlaylistProgress] = useState<{
    loaded: number;
    total: number;
  } | null>(null);
  const [customVersion, setCustomVersion] = useState(0);
  const [hostStarting, setHostStarting] = useState(false);
  const [chatCategoryId, setChatCategoryId] = useState<string>('greet');
  const [chatCooldown, setChatCooldown] = useState(false);
  const [lastSentChat, setLastSentChat] = useState<string | null>(null);
  const chatCooldownTimerRef = useRef<number | null>(null);
  const wardrobeNoticeTimerRef = useRef<number | null>(null);
  const settingsNoticeTimerRef = useRef<number | null>(null);
  const prevSettingsRef = useRef<Record<string, unknown> | null>(null);
  const wardrobeAcquiringRef = useRef(false);
  const pendingWardrobeTimerRef = useRef<number | null>(null);
  const pendingArcadeTimerRef = useRef<number | null>(null);
  const pendingWardrobeLockHeldRef = useRef(false);
  const offlineSinceRef = useRef<Map<string, number>>(new Map());
  const autoKickingIdsRef = useRef<Set<string>>(new Set());
  const playersRef = useRef<PlayerState[]>(players);
  useEffect(() => {
    playersRef.current = players;
  });

  // Watch synced room.meta.settings and notify all lobby players whenever the host modifies settings
  // Load shared 板橋高中 question bank for all hosts/players (from Firebase RTDB secretBanks/default)
  useEffect(() => {
    if (!adapter.loadSharedQuestionBank) return;
    let cancelled = false;
    setSharedBankStatus('loading');
    void adapter
      .loadSharedQuestionBank<QuizQuestion>()
      .then((loaded) => {
        if (cancelled) return;
        if (loaded === null) {
          setSharedBankStatus('error');
        } else if (loaded.length === 0) {
          setSharedBankStatus('empty');
        } else {
          setSharedPcshQuestions(loaded);
          setSharedBankStatus('loaded');
        }
      })
      .catch(() => {
        if (!cancelled) setSharedBankStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [adapter]);

  // Notice when host switches the active game inside the room
  useEffect(() => {
    const prevId = prevGameIdRef.current;
    prevGameIdRef.current = room.meta.gameId;
    if (prevId === room.meta.gameId || room.meta.status !== 'waiting') return;
    const nextMeta = getGameMeta(room.meta.gameId);
    setSettingsNotice(`房主已將遊戲切換為「${nextMeta.icon} ${nextMeta.title}」`);
    if (settingsNoticeTimerRef.current) {
      window.clearTimeout(settingsNoticeTimerRef.current);
    }
    settingsNoticeTimerRef.current = window.setTimeout(() => {
      setSettingsNotice('');
    }, 3600);
  }, [room.meta.gameId, room.meta.status]);

  const settingsSignature = JSON.stringify(room.meta.settings || {});
  useEffect(() => {
    const cur = JSON.parse(settingsSignature) as Record<string, unknown>;
    if (prevSettingsRef.current === null) {
      prevSettingsRef.current = { ...cur };
      return;
    }
    const prev = prevSettingsRef.current;
    prevSettingsRef.current = { ...cur };

    if (room.meta.status !== 'waiting') return;

    const changes: string[] = [];
    if (isTimeBomb) {
      if (prev.turnTimeSec !== cur.turnTimeSec && cur.turnTimeSec != null) {
        changes.push(
          cur.turnTimeSec === 0
            ? '每刀限時改為不限時'
            : `每刀限時改為 ${String(cur.turnTimeSec)} 秒`
        );
      }
      if (prev.roundBriefSec !== cur.roundBriefSec && cur.roundBriefSec != null) {
        changes.push(
          cur.roundBriefSec === 0
            ? '報牌時間改為直接開剪'
            : `報牌時間改為 ${String(cur.roundBriefSec)} 秒`
        );
      }
      if (prev.uncertainRolePool !== cur.uncertainRolePool) {
        changes.push(
          cur.uncertainRolePool
            ? '經典不確定身分池改為開啟'
            : '經典不確定身分池改為關閉'
        );
      }
    } else if (isNinja) {
      if (prev.targetScore !== cur.targetScore && cur.targetScore != null) {
        changes.push(`獲勝分數改為 ${String(cur.targetScore)} 分`);
      }
      if (prev.actionTimeSec !== cur.actionTimeSec && cur.actionTimeSec != null) {
        changes.push(`每階段限時改為 ${String(cur.actionTimeSec)} 秒`);
      }
    } else if (isDrawGuess) {
      if (prev.drawTimeSec !== cur.drawTimeSec && cur.drawTimeSec != null) {
        changes.push(`繪圖時間改為 ${String(cur.drawTimeSec)} 秒`);
      }
      if (prev.roundsPerPlayer !== cur.roundsPerPlayer && cur.roundsPerPlayer != null) {
        changes.push(`每人作畫改為 ${String(cur.roundsPerPlayer)} 回合`);
      }
    } else if (isMusicQuiz) {
      const prevMode = (prev.mode as string) || 'playlist';
      const curMode = (cur.mode as string) || 'playlist';
      if (prevMode !== curMode) {
        changes.push(
          `模式改為「${curMode === 'versus' ? '互相出題' : '題庫出題'}」`
        );
      }

      const playlistChanged =
        prev.playlistId !== cur.playlistId ||
        prev.playlistName !== cur.playlistName;
      if (playlistChanged) {
        const label =
          (cur.playlistName as string) ||
          (cur.playlistId === CUSTOM_PLAYLIST_ID ? '自訂歌單' : String(cur.playlistId || ''));
        changes.push(`歌單改為「${label}」`);
      } else if (
        prev.playlistVersion !== cur.playlistVersion &&
        cur.playlistId === CUSTOM_PLAYLIST_ID
      ) {
        changes.push(`已更新自訂歌單（${Number(cur.totalAvailable || 0)} 首）`);
      }

      if (prev.roundCount !== cur.roundCount && cur.roundCount != null) {
        changes.push(`猜歌曲數改為 ${String(cur.roundCount)} 首`);
      }
      if (prev.timeLimitSec !== cur.timeLimitSec && cur.timeLimitSec != null) {
        changes.push(`作答時間改為 ${String(cur.timeLimitSec)} 秒`);
      }
      if (
        prev.pickTimeLimitSec !== cur.pickTimeLimitSec &&
        cur.pickTimeLimitSec != null
      ) {
        changes.push(`挑歌時間改為 ${String(cur.pickTimeLimitSec)} 秒`);
      }
      if (prev.targetScore !== cur.targetScore && cur.targetScore != null) {
        changes.push(
          `目標分數改為 ${Number(cur.targetScore).toLocaleString()} 分`
        );
      }
    } else if (gameId === 'quick-quiz') {
      const bankChanged =
        prev.bankId !== cur.bankId || prev.bankName !== cur.bankName;
      if (bankChanged && (cur.bankName || cur.bankId)) {
        const label =
          (cur.bankName as string) ||
          (cur.bankId === CUSTOM_BANK_ID ? '自訂題庫' : String(cur.bankId || ''));
        if (label) changes.push(`題庫改為「${label}」`);
      } else if (
        prev.customVersion !== cur.customVersion &&
        cur.bankId === CUSTOM_BANK_ID
      ) {
        changes.push(`已更新自訂題庫（${Number(cur.totalAvailable || 0)} 題）`);
      }

      if (
        prev.questionCount !== cur.questionCount &&
        cur.questionCount != null
      ) {
        changes.push(`總題數改為 ${String(cur.questionCount)} 題`);
      }
      if (prev.timeLimitSec !== cur.timeLimitSec && cur.timeLimitSec != null) {
        changes.push(`作答時間改為 ${String(cur.timeLimitSec)} 秒`);
      }
    }

    if ((prev.autoNextRound ?? true) !== (cur.autoNextRound ?? true)) {
      changes.push(
        (cur.autoNextRound ?? true)
          ? '自動下一題改為開啟（3 秒）'
          : '自動下一題改為手動切換'
      );
    }

    if (changes.length === 0) return;

    const msg = `⚙️ 房主已修改設定：${changes.join('、')}`;
    const showTimer = window.setTimeout(() => {
      setSettingsNotice(msg);
      if (settingsNoticeTimerRef.current) {
        window.clearTimeout(settingsNoticeTimerRef.current);
      }
      settingsNoticeTimerRef.current = window.setTimeout(() => {
        setSettingsNotice('');
      }, 4800);
    }, 0);

    return () => {
      window.clearTimeout(showTimer);
    };
  }, [settingsSignature, room.meta.status, gameId, isMusicQuiz, isTimeBomb, isNinja, isDrawGuess]);

  useEffect(() => {
    return () => {
      if (settingsNoticeTimerRef.current) {
        window.clearTimeout(settingsNoticeTimerRef.current);
      }
      if (chatCooldownTimerRef.current) {
        window.clearTimeout(chatCooldownTimerRef.current);
      }
    };
  }, []);

  // Auto-kick non-host, non-bot players who stay offline for 60s in waiting room (disabled in New Year theme)
  const OFFLINE_AUTO_KICK_MS = 60_000;
  useEffect(() => {
    if (!isHost || room.meta.status !== 'waiting' || isNewYear) {
      offlineSinceRef.current.clear();
      return;
    }

    const syncOfflineMap = () => {
      const now = Date.now();
      const currentPlayers = playersRef.current;
      const presentIds = new Set(currentPlayers.map((p) => p.id));

      for (const oldId of Array.from(offlineSinceRef.current.keys())) {
        if (!presentIds.has(oldId)) {
          offlineSinceRef.current.delete(oldId);
          autoKickingIdsRef.current.delete(oldId);
        }
      }

      for (const p of currentPlayers) {
        if (p.id === room.meta.hostId || p.isBot) {
          offlineSinceRef.current.delete(p.id);
          continue;
        }
        if (p.online === false) {
          const since = offlineSinceRef.current.get(p.id);
          if (since === undefined) {
            offlineSinceRef.current.set(p.id, now);
          } else if (
            now - since >= OFFLINE_AUTO_KICK_MS &&
            !autoKickingIdsRef.current.has(p.id)
          ) {
            autoKickingIdsRef.current.add(p.id);
            void adapter
              .removePlayer(room.meta.code, p.id)
              .then(() => {
                setWardrobeNotice(
                  `⏱️ 「${p.name}」離線超過 1 分鐘，已自動剔除`
                );
                if (wardrobeNoticeTimerRef.current) {
                  window.clearTimeout(wardrobeNoticeTimerRef.current);
                }
                wardrobeNoticeTimerRef.current = window.setTimeout(() => {
                  setWardrobeNotice('');
                }, 3200);
              })
              .catch(() => {
                autoKickingIdsRef.current.delete(p.id);
              });
          }
        } else {
          offlineSinceRef.current.delete(p.id);
          autoKickingIdsRef.current.delete(p.id);
        }
      }
    };

    syncOfflineMap();
    const interval = window.setInterval(syncOfflineMap, 1000);
    return () => window.clearInterval(interval);
  }, [isHost, room.meta.status, isNewYear, room.meta.hostId, room.meta.code, adapter]);

  // Resolve chair conflicts by seat-claim timestamp (pos.t first, then joinedAt/id tiebreaker),
  // and yield immediately if this client just reconnected into an already-occupied chair.
  const wasMeOfflineRef = useRef(false);
  useEffect(() => {
    if (!me) {
      wasMeOfflineRef.current = false;
      return;
    }
    if (me.online === false) {
      wasMeOfflineRef.current = true;
      return;
    }
    const justReconnected = wasMeOfflineRef.current;
    wasMeOfflineRef.current = false;

    if (room.meta.status !== 'waiting') return;
    const myChair = me.pos?.c;
    if (typeof myChair !== 'number' || myChair < 0) return;

    const mySeatTs = typeof me.pos?.t === 'number' ? me.pos.t : Infinity;
    const higherPriorityConflict = players.some((p) => {
      if (p.id === currentUserId || p.online === false) return false;
      if (p.pos?.c !== myChair) return false;
      if (justReconnected) return true;
      const otherSeatTs = typeof p.pos?.t === 'number' ? p.pos.t : Infinity;
      if (otherSeatTs !== mySeatTs) {
        return otherSeatTs < mySeatTs;
      }
      if ((p.joinedAt || 0) !== (me.joinedAt || 0)) {
        return (p.joinedAt || 0) < (me.joinedAt || 0);
      }
      return p.id.localeCompare(currentUserId) < 0;
    });
    if (!higherPriorityConflict) return;

    const spot = randomFloorSpot();
    const now = adapter.getServerNow();
    sfx.wrong();
    setWardrobeNotice(
      justReconnected
        ? '🪑 離線期間座位已被其他人坐走，請改選其他椅子！'
        : '🪑 這個位子剛被搶走囉，請選其他椅子！'
    );
    if (wardrobeNoticeTimerRef.current) {
      window.clearTimeout(wardrobeNoticeTimerRef.current);
    }
    wardrobeNoticeTimerRef.current = window.setTimeout(() => {
      setWardrobeNotice('');
    }, 2800);
    void adapter.updatePlayer(room.meta.code, currentUserId, {
      ...(!isHost ? { ready: false } : {}),
      pos: { x: spot.x, y: spot.y, c: null, pr: null, em: null, t: now },
    });
  }, [
    room.meta.status,
    room.meta.code,
    me,
    players,
    currentUserId,
    isHost,
    adapter,
  ]);

  const WARDROBE_LOCK_TTL_MS = 45_000;
  const wardrobeLock = room.meta.wardrobeLock || null;
  const wardrobeLockOwner = useMemo(() => {
    void lockClockTick;
    if (!wardrobeLock?.playerId) return null;
    const owner = room.players?.[wardrobeLock.playerId];
    if (!owner || owner.online === false) return null;
    if (
      typeof wardrobeLock.lockedAt === 'number' &&
      adapter.getServerNow() - wardrobeLock.lockedAt > WARDROBE_LOCK_TTL_MS
    ) {
      return null;
    }
    return owner;
  }, [wardrobeLock, room.players, adapter, lockClockTick]);

  // Auto-expire stale wardrobe lock indicator in UI without waiting for another RTDB event
  useEffect(() => {
    if (!wardrobeLock?.playerId || typeof wardrobeLock.lockedAt !== 'number') {
      return;
    }
    const remaining =
      wardrobeLock.lockedAt + WARDROBE_LOCK_TTL_MS - adapter.getServerNow();
    if (remaining <= 0) return;
    const t = window.setTimeout(() => {
      setLockClockTick((n) => n + 1);
    }, remaining + 300);
    return () => window.clearTimeout(t);
  }, [wardrobeLock?.playerId, wardrobeLock?.lockedAt, adapter]);

  const showWardrobeNotice = (msg: string) => {
    setWardrobeNotice(msg);
    if (wardrobeNoticeTimerRef.current) {
      window.clearTimeout(wardrobeNoticeTimerRef.current);
    }
    wardrobeNoticeTimerRef.current = window.setTimeout(() => {
      setWardrobeNotice('');
    }, 2600);
  };

  useEffect(() => {
    return () => {
      if (wardrobeNoticeTimerRef.current) {
        window.clearTimeout(wardrobeNoticeTimerRef.current);
      }
    };
  }, []);

  const inviteUrl = useMemo(
    () => buildInviteUrl(room.meta.code),
    [room.meta.code]
  );
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Shared 板橋高中 question bank (accessible to all hosts; falls back to admin secretBankQuestions when loaded)
  const pcshQuestions = useMemo(() => {
    if (sharedPcshQuestions.length > 0) return sharedPcshQuestions;
    if (secretBankQuestions && secretBankQuestions.length > 0) {
      return secretBankQuestions;
    }
    return [];
  }, [sharedPcshQuestions, secretBankQuestions]);
  const pcshBank = useMemo(() => buildPcshBank(pcshQuestions), [pcshQuestions]);
  const extraBanks = useMemo(() => (pcshBank ? [pcshBank] : []), [pcshBank]);
  const mergedExtraQuestions = useMemo(() => {
    const map = new Map<string, QuizQuestion>();
    for (const q of customQuestions || []) map.set(q.id, q);
    for (const q of pcshQuestions) map.set(q.id, q);
    return map.size > 0 ? Array.from(map.values()) : null;
  }, [customQuestions, pcshQuestions]);

  // Quick Quiz state helpers
  const banks = useMemo(() => {
    void customVersion;
    return getSelectableBuiltinBanks(extraBanks);
  }, [customVersion, extraBanks]);
  const hasSecretBankAccess = Boolean(
    isHost && !pcshBank && secretBankQuestions && secretBankQuestions.length > 0
  );
  const secretCount = hasSecretBankAccess ? secretBankQuestions!.length : 0;
  const resolvedQuestions = useMemo(
    () =>
      isMusicQuiz
        ? []
        : resolveQuestionsFromSettings(quizSettings, mergedExtraQuestions),
    [isMusicQuiz, quizSettings, mergedExtraQuestions]
  );

  // Music Quiz state helpers
  const musicMode: MusicGameMode = musicSettings?.mode || 'playlist';
  const targetScore = musicSettings?.targetScore || 3000;
  const pickTimeLimitSec = musicSettings?.pickTimeLimitSec || 45;
  const needsMorePlayers =
    isMusicQuiz &&
    musicMode === 'versus' &&
    (isNewYear ? readyParticipants.length : activePlayers.length) < 2;
  const activeMusicTracks = useMemo(() => musicTracks || [], [musicTracks]);
  const maxMusicCount =
    musicSettings.totalAvailable ||
    musicSettings.trackIds?.length ||
    activeMusicTracks.length ||
    0;
  const savedCustomPlaylistCount = useMemo(() => {
    void customVersion;
    return loadSavedCustomPlaylist().length;
  }, [customVersion]);

  // Modal display helpers: Host edits local drafts; guests always view live synced settings
  const modalGameId = isHost && draftGameId ? draftGameId : room.meta.gameId;
  const modalIsMusicQuiz = modalGameId === 'music-quiz';
  const modalIsTimeBomb = modalGameId === 'time-bomb';
  const modalIsNinja = modalGameId === 'night-of-the-ninja';
  const modalIsDrawGuess = modalGameId === 'draw-and-guess';
  const modalIsWerewolf = modalGameId === 'one-night-werewolf';
  const modalIsTakeFive = modalGameId === 'take-five';
  const modalGameMeta = getGameMeta(modalGameId);
  const modalTimeBombSettings: TimeBombSettings =
    isHost && draftTimeBombSettings ? draftTimeBombSettings : timeBombSettings;
  const modalNinjaSettings: NinjaSettings =
    isHost && draftNinjaSettings ? draftNinjaSettings : ninjaSettings;
  const modalDrawGuessSettings: DrawGuessSettings =
    isHost && draftDrawGuessSettings ? draftDrawGuessSettings : drawGuessSettings;
  const modalWerewolfSettings: WerewolfSettings =
    isHost && draftWerewolfSettings ? draftWerewolfSettings : werewolfSettings;
  const modalTakeFiveSettings: TakeFiveSettings =
    isHost && draftTakeFiveSettings ? draftTakeFiveSettings : takeFiveSettings;
  const modalQuizSettings = isHost && draftQuizSettings ? draftQuizSettings : quizSettings;
  const modalBankIds = useMemo(
    () => resolveSelectedBankIds(modalQuizSettings, extraBanks),
    [modalQuizSettings, extraBanks]
  );
  const modalSecretEnabled =
    isHost && hasSecretBankAccess
      ? (draftSecretEnabled ?? secretBankEnabled)
      : false;
  const modalBankLabel = formatSelectedBankNames(modalBankIds, extraBanks);
  const modalDifficulties = useMemo(
    () => resolveSelectedDifficulties(modalQuizSettings),
    [modalQuizSettings]
  );
  const modalDifficultyCounts = useMemo(
    () => countQuestionsByDifficulty(modalBankIds, extraBanks),
    [modalBankIds, extraBanks]
  );
  const modalDifficultyLabel = formatSelectedDifficulties(modalDifficulties);
  const modalMaxQuestionCount = Math.min(
    50,
    Math.max(
      1,
      countAvailableQuestions(
        modalBankIds,
        modalSecretEnabled ? secretCount : 0,
        extraBanks,
        modalDifficulties
      )
    )
  );

  const modalMusicSettings = isHost && draftMusicSettings ? draftMusicSettings : musicSettings;
  const modalMusicMode: MusicGameMode = modalMusicSettings?.mode || 'playlist';
  const modalTargetScore = modalMusicSettings?.targetScore || 3000;
  const modalPickTimeLimitSec = modalMusicSettings?.pickTimeLimitSec || 45;
  const modalMusicTracks =
    isHost && draftMusicTracks ? draftMusicTracks : activeMusicTracks;
  const modalMaxMusicCount =
    modalMusicSettings.totalAvailable ||
    modalMusicSettings.trackIds?.length ||
    modalMusicTracks.length ||
    0;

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

  const handleMovePose = (pose: PlayerLobbyPose) => {
    const nextRoom = pose.r !== undefined ? pose.r : (me?.pos?.r ?? null);
    const mergedPose: PlayerLobbyPose = {
      ...pose,
      r: nextRoom,
      carry: pose.carry !== undefined ? pose.carry : (me?.pos?.carry ?? null),
      hp: pose.hp !== undefined ? pose.hp : (me?.pos?.hp ?? null),
      fish:
        nextRoom === 'plaza'
          ? null
          : pose.fish !== undefined
            ? pose.fish
            : (me?.pos?.fish ?? null),
    };
    const shouldUnready =
      !isNewYear &&
      !isHost &&
      myReady &&
      mergedPose.c === null &&
      mergedPose.pr !== 'arcade';
    void adapter.updatePlayer(
      room.meta.code,
      currentUserId,
      shouldUnready ? { ready: false, pos: mergedPose } : { pos: mergedPose }
    );
  };

  const handleSendQuickChat = (text: string) => {
    if (chatCooldown || hostStarting) return;
    sfx.click();
    setChatCooldown(true);
    setLastSentChat(text);
    void adapter.updatePlayer(room.meta.code, currentUserId, {
      chat: { text, t: adapter.getServerNow() },
    });
    if (chatCooldownTimerRef.current) {
      window.clearTimeout(chatCooldownTimerRef.current);
    }
    chatCooldownTimerRef.current = window.setTimeout(() => {
      setChatCooldown(false);
    }, 850);
  };

  const handleChairClick = (chair: ChairDef) => {
    if (hostStarting) return;
    const now = adapter.getServerNow();

    // Clicking own occupied chair stands up (and cancels ready for non-hosts)
    if (me?.pos?.c === chair.id) {
      sfx.click();
      const dx = chair.x - 50;
      const dy = chair.y - 54.5;
      const len = Math.hypot(dx, dy) || 1;
      const standSpot = pushOutsideObstacles(
        chair.x + (dx / len) * 9,
        chair.y + (dy / len) * 9
      );
      const standPose: PlayerLobbyPose = {
        x: standSpot.x,
        y: standSpot.y,
        c: null,
        pr: null,
        em: null,
        t: now,
      };
      void adapter.updatePlayer(
        room.meta.code,
        currentUserId,
        !isHost ? { ready: false, pos: standPose } : { pos: standPose }
      );
      return;
    }

    // Ignore chairs already occupied by another ONLINE player
    const takenByOther = players.some(
      (p) => p.id !== currentUserId && p.online !== false && p.pos?.c === chair.id
    );
    if (takenByOther) return;

    if (wardrobeOpen) {
      void handleCloseWardrobe();
    }
    if (arcadeOpen) {
      setArcadeOpen(false);
    }

    const seatPose: PlayerLobbyPose = {
      x: chair.x,
      y: Math.round((chair.y - 1.5) * 10) / 10,
      c: chair.id,
      pr: null,
      em: null,
      t: now,
    };

    if (!isHost) {
      sfx.ready();
      void adapter.updatePlayer(room.meta.code, currentUserId, {
        ready: true,
        pos: seatPose,
      });
    } else {
      sfx.click();
      void adapter.updatePlayer(room.meta.code, currentUserId, {
        pos: seatPose,
      });
    }
  };

  const cancelPendingPropOpen = () => {
    if (pendingWardrobeTimerRef.current !== null) {
      window.clearTimeout(pendingWardrobeTimerRef.current);
      pendingWardrobeTimerRef.current = null;
      if (pendingWardrobeLockHeldRef.current) {
        pendingWardrobeLockHeldRef.current = false;
        void adapter.releaseWardrobeLock(room.meta.code, currentUserId).catch(() => {});
      }
    }
    if (pendingArcadeTimerRef.current !== null) {
      window.clearTimeout(pendingArcadeTimerRef.current);
      pendingArcadeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (pendingWardrobeTimerRef.current !== null) {
        window.clearTimeout(pendingWardrobeTimerRef.current);
        pendingWardrobeTimerRef.current = null;
      }
      if (pendingArcadeTimerRef.current !== null) {
        window.clearTimeout(pendingArcadeTimerRef.current);
        pendingArcadeTimerRef.current = null;
      }
    };
  }, []);

  const handleWardrobeClick = async (prop: RoomPropDef) => {
    if (hostStarting || wardrobeAcquiringRef.current) {
      return;
    }
    cancelPendingPropOpen();
    wardrobeAcquiringRef.current = true;
    try {
      const curX = me?.pos?.x ?? prop.standX;
      const curY = me?.pos?.y ?? prop.standY;
      const isSeated = !isNewYear && typeof me?.pos?.c === 'number' && me.pos.c >= 0;
      const waitMs = estimateWalkWaitMs(curX, curY, prop.standX, prop.standY, {
        openPlaza: isNewYear,
        isSeated,
      });

      sfx.click();
      handleMovePose({
        x: prop.standX,
        y: prop.standY,
        c: null,
        pr: 'wardrobe',
        em: waitMs > 0 ? null : '👔 換裝中...',
        t: adapter.getServerNow(),
      });
      if (waitMs === 0) {
        pendingWardrobeLockHeldRef.current = false;
        setWardrobeOpen(true);
        return;
      }
      pendingWardrobeLockHeldRef.current = true;
      showWardrobeNotice('🚶 走去衣櫥換裝...');
      pendingWardrobeTimerRef.current = window.setTimeout(() => {
        pendingWardrobeTimerRef.current = null;
        pendingWardrobeLockHeldRef.current = false;
        handleMovePose({
          x: prop.standX,
          y: prop.standY,
          c: null,
          pr: 'wardrobe',
          em: '👔 換裝中...',
          t: adapter.getServerNow(),
        });
        setWardrobeOpen(true);
      }, waitMs);
    } catch {
      showWardrobeNotice('開啟衣櫥失敗，請再點一次試試');
    } finally {
      wardrobeAcquiringRef.current = false;
    }
  };

  const handleCloseWardrobe = async () => {
    cancelPendingPropOpen();
    pendingWardrobeLockHeldRef.current = false;
    setWardrobeOpen(false);
    await adapter.releaseWardrobeLock(room.meta.code, currentUserId).catch(() => {});
    if (me?.pos?.pr === 'wardrobe') {
      await adapter.updatePlayer(room.meta.code, currentUserId, {
        pos: {
          ...me.pos,
          pr: null,
          em: null,
          t: adapter.getServerNow(),
        },
      });
    }
  };

  const buildDefaultQuizSettings = (): QuizSettings => {
    const defaultIds = [DEFAULT_BANK_ID];
    const maxAvail = countAvailableQuestions(defaultIds, 0, extraBanks);
    return {
      bankIds: defaultIds,
      bankId: DEFAULT_BANK_ID,
      bankName: formatSelectedBankNames(defaultIds, extraBanks),
      difficulties: [...ALL_QUIZ_DIFFICULTIES],
      questionCount: Math.min(10, Math.max(1, maxAvail)),
      timeLimitSec: 30,
      autoRevealWhenAllAnswered: true,
      autoNextRound: true,
      totalAvailable: maxAvail,
      questionIds: [],
    };
  };

  const buildDefaultMusicSettings = (): MusicQuizSettings => {
    const defaultPreset =
      PRESET_PLAYLISTS.find((p) => p.id === DEFAULT_PLAYLIST_ID) ||
      PRESET_PLAYLISTS[0];
    return {
      mode: 'playlist',
      playlistId: defaultPreset.id,
      playlistName: defaultPreset.name,
      playlistVersion: Date.now(),
      roundCount: 10,
      timeLimitSec: 30,
      pickTimeLimitSec: 45,
      targetScore: 3000,
      autoRevealWhenAllSolved: true,
      autoNextRound: true,
      totalAvailable: defaultPreset.seedQueries.length,
      trackIds: [],
    };
  };

  const openArcadeModalNow = () => {
    if (isHost) {
      setDraftGameId(room.meta.gameId);
      setDraftTimeBombSettings({ ...timeBombSettings });
      setDraftNinjaSettings({ ...ninjaSettings });
      setDraftDrawGuessSettings({ ...drawGuessSettings });
      setDraftWerewolfSettings({ ...werewolfSettings });
      setDraftTakeFiveSettings({ ...takeFiveSettings });
      if (isMusicQuiz) {
        setDraftMusicSettings({ ...musicSettings });
        setDraftQuizSettings(buildDefaultQuizSettings());
      } else if (isTimeBomb || isNinja || isDrawGuess || isWerewolf || isTakeFive) {
        setDraftQuizSettings(buildDefaultQuizSettings());
        setDraftMusicSettings(buildDefaultMusicSettings());
      } else {
        const initialBankIds = resolveSelectedBankIds(quizSettings, extraBanks);
        if (
          secretBankEnabled &&
          pcshBank &&
          !initialBankIds.includes(PCSH_BANK_ID)
        ) {
          initialBankIds.push(PCSH_BANK_ID);
        }
        setDraftQuizSettings({
          ...quizSettings,
          bankIds: initialBankIds,
        });
        setDraftSecretEnabled(secretBankEnabled);
        setDraftMusicSettings(buildDefaultMusicSettings());
      }
      setDraftMusicTracks(null);
    }
    setArcadeOpen(true);
  };

  const handleSelectDraftGame = (nextGameId: string) => {
    if (!isHost || loadingPlaylistId || savingSettings) return;
    if (nextGameId === modalGameId) return;
    sfx.click();
    setDraftGameId(nextGameId);
    if (nextGameId === 'time-bomb') {
      if (!draftTimeBombSettings) {
        setDraftTimeBombSettings({ ...timeBombSettings });
      }
    } else if (nextGameId === 'night-of-the-ninja') {
      if (!draftNinjaSettings) {
        setDraftNinjaSettings({ ...ninjaSettings });
      }
    } else if (nextGameId === 'draw-and-guess') {
      if (!draftDrawGuessSettings) {
        setDraftDrawGuessSettings({ ...drawGuessSettings });
      }
    } else if (nextGameId === 'one-night-werewolf') {
      if (!draftWerewolfSettings) {
        setDraftWerewolfSettings({ ...werewolfSettings });
      }
    } else if (nextGameId === 'take-five') {
      if (!draftTakeFiveSettings) {
        setDraftTakeFiveSettings({ ...takeFiveSettings });
      }
    } else if (nextGameId === 'music-quiz') {
      const nextMusic = draftMusicSettings ?? buildDefaultMusicSettings();
      if (!draftMusicSettings) setDraftMusicSettings(nextMusic);
      if (
        nextMusic.mode !== 'versus' &&
        (!draftMusicTracks || draftMusicTracks.length === 0)
      ) {
        const targetPresetId = nextMusic.playlistId || DEFAULT_PLAYLIST_ID;
        if (targetPresetId === CUSTOM_PLAYLIST_ID) {
          const saved = loadSavedCustomPlaylist();
          if (saved.length > 0) {
            setDraftMusicTracks(saved);
            setDraftMusicSettings({
              ...nextMusic,
              totalAvailable: saved.length,
              trackIds: saved.map((t) => t.id),
              roundCount: Math.min(nextMusic.roundCount || 10, saved.length),
            });
          }
        } else {
          void handleSelectPlaylist(targetPresetId);
        }
      }
    } else if (!draftQuizSettings) {
      setDraftQuizSettings(buildDefaultQuizSettings());
    }
  };

  const handleArcadeClick = (prop: RoomPropDef) => {
    if (hostStarting) return;
    cancelPendingPropOpen();
    sfx.click();
    // Ready non-host players stay seated and view settings immediately
    if (!isHost && myReady && !isNewYear) {
      openArcadeModalNow();
      return;
    }
    // Host & unready players walk up to the arcade machine first before opening settings
    const curX = me?.pos?.x ?? prop.standX;
    const curY = me?.pos?.y ?? prop.standY;
    const isSeated = !isNewYear && typeof me?.pos?.c === 'number' && me.pos.c >= 0;
    const waitMs = estimateWalkWaitMs(curX, curY, prop.standX, prop.standY, {
      openPlaza: isNewYear,
      isSeated,
    });
    handleMovePose({
      x: prop.standX,
      y: prop.standY,
      c: null,
      pr: 'arcade',
      em: isHost ? '⚙️ 調整設定中...' : '👀 查看設定中...',
      t: adapter.getServerNow(),
    });
    if (waitMs === 0) {
      openArcadeModalNow();
      return;
    }
    showWardrobeNotice(isHost ? '🚶 走去遊戲機調整設定...' : '🚶 走去遊戲機查看設定...');
    pendingArcadeTimerRef.current = window.setTimeout(() => {
      pendingArcadeTimerRef.current = null;
      openArcadeModalNow();
    }, waitMs);
  };

  const resetArcadeDrafts = () => {
    setDraftGameId(null);
    setDraftQuizSettings(null);
    setDraftSecretEnabled(null);
    setDraftMusicSettings(null);
    setDraftTimeBombSettings(null);
    setDraftNinjaSettings(null);
    setDraftDrawGuessSettings(null);
    setDraftWerewolfSettings(null);
    setDraftTakeFiveSettings(null);
    setDraftMusicTracks(null);
  };

  const handleCloseArcade = () => {
    if (savingSettings) return;
    setArcadeOpen(false);
    resetArcadeDrafts();
    if (me?.pos?.pr === 'arcade' && (isHost || !myReady)) {
      void adapter.updatePlayer(room.meta.code, currentUserId, {
        pos: {
          ...me.pos,
          pr: null,
          em: null,
          t: adapter.getServerNow(),
        },
      });
    }
  };

  const hasDraftChanges = (() => {
    if (!isHost || !arcadeOpen) return false;
    if (draftGameId && draftGameId !== room.meta.gameId) return true;
    if (modalIsDrawGuess) {
      if (!draftDrawGuessSettings) return false;
      const savedIds = [...resolveDrawBankIds(drawGuessSettings.bankIds)].sort().join(',');
      const draftIds = [...resolveDrawBankIds(draftDrawGuessSettings.bankIds)].sort().join(',');
      return (
        savedIds !== draftIds ||
        draftDrawGuessSettings.roundsPerPlayer !== drawGuessSettings.roundsPerPlayer ||
        draftDrawGuessSettings.drawTimeSec !== drawGuessSettings.drawTimeSec ||
        Boolean(draftDrawGuessSettings.hintEnabled) !== Boolean(drawGuessSettings.hintEnabled) ||
        Boolean(draftDrawGuessSettings.autoNextRound) !== Boolean(drawGuessSettings.autoNextRound)
      );
    }
    if (modalIsTimeBomb) {
      if (!draftTimeBombSettings) return false;
      return (
        draftTimeBombSettings.turnTimeSec !== timeBombSettings.turnTimeSec ||
        draftTimeBombSettings.roundBriefSec !== timeBombSettings.roundBriefSec ||
        Boolean(draftTimeBombSettings.uncertainRolePool) !==
          Boolean(timeBombSettings.uncertainRolePool) ||
        Boolean(draftTimeBombSettings.autoNextRound) !==
          Boolean(timeBombSettings.autoNextRound)
      );
    }
    if (modalIsNinja) {
      if (!draftNinjaSettings) return false;
      return (
        draftNinjaSettings.targetScore !== ninjaSettings.targetScore ||
        draftNinjaSettings.actionTimeSec !== ninjaSettings.actionTimeSec ||
        Boolean(draftNinjaSettings.autoNextRound) !==
          Boolean(ninjaSettings.autoNextRound)
      );
    }
    if (modalIsWerewolf) {
      if (!draftWerewolfSettings) return false;
      return (
        draftWerewolfSettings.presetId !== werewolfSettings.presetId ||
        draftWerewolfSettings.nightTimeSec !== werewolfSettings.nightTimeSec ||
        draftWerewolfSettings.discussionTimeSec !== werewolfSettings.discussionTimeSec ||
        draftWerewolfSettings.voteTimeSec !== werewolfSettings.voteTimeSec ||
        JSON.stringify(draftWerewolfSettings.customRoles ?? []) !==
          JSON.stringify(werewolfSettings.customRoles ?? [])
      );
    }
    if (modalIsTakeFive) {
      if (!draftTakeFiveSettings) return false;
      return (
        draftTakeFiveSettings.mode !== takeFiveSettings.mode ||
        draftTakeFiveSettings.turnTimeSec !== takeFiveSettings.turnTimeSec ||
        draftTakeFiveSettings.targetPenalty !== takeFiveSettings.targetPenalty
      );
    }
    if (modalIsMusicQuiz) {
      if (!draftMusicSettings) return false;
      if (draftMusicTracks !== null) return true;
      return (
        draftMusicSettings.mode !== musicSettings.mode ||
        draftMusicSettings.playlistId !== musicSettings.playlistId ||
        draftMusicSettings.playlistName !== musicSettings.playlistName ||
        draftMusicSettings.playlistVersion !== musicSettings.playlistVersion ||
        draftMusicSettings.roundCount !== musicSettings.roundCount ||
        draftMusicSettings.timeLimitSec !== musicSettings.timeLimitSec ||
        draftMusicSettings.pickTimeLimitSec !== musicSettings.pickTimeLimitSec ||
        draftMusicSettings.targetScore !== musicSettings.targetScore ||
        (draftMusicSettings.autoNextRound ?? true) !==
          (musicSettings.autoNextRound ?? true)
      );
    }
    if (!draftQuizSettings) return false;
    const savedIds = [...resolveSelectedBankIds(quizSettings, extraBanks)].sort().join(',');
    const draftIds = [...resolveSelectedBankIds(draftQuizSettings, extraBanks)]
      .sort()
      .join(',');
    const savedDiffs = [...resolveSelectedDifficulties(quizSettings)].sort().join(',');
    const draftDiffs = [...resolveSelectedDifficulties(draftQuizSettings)].sort().join(',');
    const secretChanged =
      hasSecretBankAccess &&
      draftSecretEnabled !== null &&
      draftSecretEnabled !== secretBankEnabled;
    return (
      savedIds !== draftIds ||
      savedDiffs !== draftDiffs ||
      secretChanged ||
      draftQuizSettings.bankId !== quizSettings.bankId ||
      draftQuizSettings.bankName !== quizSettings.bankName ||
      draftQuizSettings.questionCount !== quizSettings.questionCount ||
      draftQuizSettings.timeLimitSec !== quizSettings.timeLimitSec ||
      (draftQuizSettings.autoNextRound ?? true) !==
        (quizSettings.autoNextRound ?? true)
    );
  })();

  const handleApplyArcadeSettings = async () => {
    if (!isHost) {
      handleCloseArcade();
      return;
    }
    if (loadingPlaylistId || savingSettings) return;
    if (!hasDraftChanges) {
      handleCloseArcade();
      return;
    }

    const targetGameId = draftGameId || room.meta.gameId;
    const switchingGame = targetGameId !== room.meta.gameId;
    sfx.submit();
    setSavingSettings(true);
    try {
      if (targetGameId === 'draw-and-guess') {
        const nextDraw: DrawGuessSettings = {
          ...createDefaultDrawGuessSettings(),
          ...(draftDrawGuessSettings ?? drawGuessSettings),
          bankIds: resolveDrawBankIds(
            (draftDrawGuessSettings ?? drawGuessSettings).bankIds
          ),
        };
        if (switchingGame) {
          await adapter.updateMeta(room.meta.code, {
            gameId: 'draw-and-guess',
            strictHost: true,
            settings: nextDraw as unknown as Record<string, unknown>,
          });
        } else {
          await adapter.updateSettings(
            room.meta.code,
            nextDraw as unknown as Record<string, unknown>
          );
        }
        if (room.meta.historyId && adapter.updateHistory) {
          void adapter
            .updateHistory(room.meta.historyId, {
              gameId: 'draw-and-guess',
              settings: sanitizeHistorySettings(
                nextDraw as unknown as Record<string, unknown>
              ),
              updatedAt: adapter.getServerNow(),
            })
            .catch(() => {});
        }
      } else if (targetGameId === 'time-bomb') {
        const nextTb: TimeBombSettings = {
          ...createDefaultTimeBombSettings(),
          ...(draftTimeBombSettings ?? timeBombSettings),
        };
        if (switchingGame) {
          await adapter.updateMeta(room.meta.code, {
            gameId: 'time-bomb',
            strictHost: true,
            settings: nextTb as unknown as Record<string, unknown>,
          });
        } else {
          await adapter.updateSettings(
            room.meta.code,
            nextTb as unknown as Record<string, unknown>
          );
        }
        if (room.meta.historyId && adapter.updateHistory) {
          void adapter
            .updateHistory(room.meta.historyId, {
              gameId: 'time-bomb',
              settings: sanitizeHistorySettings(
                nextTb as unknown as Record<string, unknown>
              ),
              updatedAt: adapter.getServerNow(),
            })
            .catch(() => {});
        }
      } else if (targetGameId === 'night-of-the-ninja') {
        const nextNinja: NinjaSettings = {
          ...createDefaultNinjaSettings(),
          ...(draftNinjaSettings ?? ninjaSettings),
        };
        if (switchingGame) {
          await adapter.updateMeta(room.meta.code, {
            gameId: 'night-of-the-ninja',
            strictHost: true,
            settings: nextNinja as unknown as Record<string, unknown>,
          });
        } else {
          await adapter.updateSettings(
            room.meta.code,
            nextNinja as unknown as Record<string, unknown>
          );
        }
        if (room.meta.historyId && adapter.updateHistory) {
          void adapter
            .updateHistory(room.meta.historyId, {
              gameId: 'night-of-the-ninja',
              settings: sanitizeHistorySettings(
                nextNinja as unknown as Record<string, unknown>
              ),
              updatedAt: adapter.getServerNow(),
            })
            .catch(() => {});
        }
      } else if (targetGameId === 'one-night-werewolf') {
        const nextWw: WerewolfSettings = {
          ...createDefaultWerewolfSettings(),
          ...(draftWerewolfSettings ?? werewolfSettings),
        };
        if (switchingGame) {
          await adapter.updateMeta(room.meta.code, {
            gameId: 'one-night-werewolf',
            strictHost: true,
            settings: nextWw as unknown as Record<string, unknown>,
          });
        } else {
          await adapter.updateSettings(
            room.meta.code,
            nextWw as unknown as Record<string, unknown>
          );
        }
        if (room.meta.historyId && adapter.updateHistory) {
          void adapter
            .updateHistory(room.meta.historyId, {
              gameId: 'one-night-werewolf',
              settings: sanitizeHistorySettings(
                nextWw as unknown as Record<string, unknown>
              ),
              updatedAt: adapter.getServerNow(),
            })
            .catch(() => {});
        }
      } else if (targetGameId === 'take-five') {
        const nextTf: TakeFiveSettings = {
          ...createDefaultTakeFiveSettings(),
          ...(draftTakeFiveSettings ?? takeFiveSettings),
        };
        if (switchingGame) {
          await adapter.updateMeta(room.meta.code, {
            gameId: 'take-five',
            strictHost: true,
            settings: nextTf as unknown as Record<string, unknown>,
          });
        } else {
          await adapter.updateSettings(
            room.meta.code,
            nextTf as unknown as Record<string, unknown>
          );
        }
        if (room.meta.historyId && adapter.updateHistory) {
          void adapter
            .updateHistory(room.meta.historyId, {
              gameId: 'take-five',
              settings: sanitizeHistorySettings(
                nextTf as unknown as Record<string, unknown>
              ),
              updatedAt: adapter.getServerNow(),
            })
            .catch(() => {});
        }
      } else if (targetGameId === 'music-quiz') {
        const nextMusic: MusicQuizSettings = {
          ...(draftMusicSettings ?? buildDefaultMusicSettings()),
        };
        let tracksToSave = draftMusicTracks;
        if (
          nextMusic.mode !== 'versus' &&
          (!tracksToSave || tracksToSave.length === 0) &&
          switchingGame
        ) {
          if (nextMusic.playlistId === CUSTOM_PLAYLIST_ID) {
            tracksToSave = loadSavedCustomPlaylist();
          } else {
            tracksToSave = await loadPresetPlaylist(
              nextMusic.playlistId || DEFAULT_PLAYLIST_ID
            );
          }
        }
        if (tracksToSave && tracksToSave.length > 0) {
          await adapter.saveCustomQuiz(room.meta.code, tracksToSave);
          onMusicTracksLoaded(tracksToSave);
          nextMusic.trackIds = tracksToSave.map((t) => t.id);
          nextMusic.totalAvailable = tracksToSave.length;
          nextMusic.roundCount = Math.min(
            nextMusic.roundCount || 10,
            tracksToSave.length
          );
          nextMusic.playlistVersion = Date.now();
        }
        if (switchingGame) {
          await adapter.updateMeta(room.meta.code, {
            gameId: 'music-quiz',
            strictHost: false,
            settings: nextMusic as unknown as Record<string, unknown>,
          });
        } else {
          await adapter.updateSettings(
            room.meta.code,
            nextMusic as unknown as Record<string, unknown>
          );
        }
        if (room.meta.historyId && adapter.updateHistory) {
          void adapter
            .updateHistory(room.meta.historyId, {
              gameId: 'music-quiz',
              settings: sanitizeHistorySettings(
                nextMusic as unknown as Record<string, unknown>
              ),
              updatedAt: adapter.getServerNow(),
            })
            .catch(() => {});
        }
      } else {
        const baseQuiz = draftQuizSettings ?? buildDefaultQuizSettings();
        const nextBankIds = resolveSelectedBankIds(baseQuiz, extraBanks);
        const nextDifficulties = resolveSelectedDifficulties(baseQuiz);
        const includePcsh = nextBankIds.includes(PCSH_BANK_ID) && pcshQuestions.length > 0;
        const nextSecretEnabled =
          hasSecretBankAccess && draftSecretEnabled !== null
            ? draftSecretEnabled
            : secretBankEnabled;
        const nextStrictHost = switchingGame
          ? Boolean(hasSecretBankAccess && nextSecretEnabled)
          : Boolean(room.meta.strictHost);
        const effectiveMax = countAvailableQuestions(
          nextBankIds,
          nextSecretEnabled ? secretCount : 0,
          extraBanks,
          nextDifficulties
        );
        const nextQuestionCount = Math.min(
          50,
          Math.max(1, baseQuiz.questionCount || 10),
          Math.max(1, effectiveMax)
        );
        if (includePcsh) {
          await adapter.saveCustomQuiz(room.meta.code, pcshQuestions);
          onCustomQuestionsLoaded(pcshQuestions);
        }
        if (!nextStrictHost) {
          await ensureQuestionBanksLoaded(nextBankIds);
        }
        const next: QuizSettings = {
          ...baseQuiz,
          bankIds: nextBankIds,
          bankId: nextBankIds.length === 1 ? nextBankIds[0] : MIXED_BANK_ID,
          bankName: formatSelectedBankNames(nextBankIds, extraBanks),
          difficulties: nextDifficulties,
          questionCount: nextQuestionCount,
          totalAvailable: nextStrictHost && nextSecretEnabled
            ? countAvailableQuestions(nextBankIds, 0, extraBanks, nextDifficulties)
            : effectiveMax,
          questionIds: nextStrictHost
            ? []
            : buildMultiBankQuestionIds(
                nextBankIds,
                null,
                undefined,
                extraBanks,
                nextDifficulties
              ),
        };
        delete next.questions;
        if (switchingGame) {
          await adapter.updateMeta(room.meta.code, {
            gameId: 'quick-quiz',
            strictHost: nextStrictHost,
            settings: next as unknown as Record<string, unknown>,
          });
        } else {
          await adapter.updateSettings(
            room.meta.code,
            next as unknown as Record<string, unknown>
          );
        }
        if (hasSecretBankAccess && draftSecretEnabled !== null) {
          onSecretBankEnabledChange?.(draftSecretEnabled);
        } else if (pcshBank) {
          onSecretBankEnabledChange?.(includePcsh);
        }
        if (room.meta.historyId && adapter.updateHistory) {
          void adapter
            .updateHistory(room.meta.historyId, {
              gameId: 'quick-quiz',
              settings: sanitizeHistorySettings(
                next as unknown as Record<string, unknown>
              ),
              updatedAt: adapter.getServerNow(),
            })
            .catch(() => {});
        }
      }
      setArcadeOpen(false);
      resetArcadeDrafts();
      if (me?.pos?.pr === 'arcade') {
        void adapter.updatePlayer(room.meta.code, currentUserId, {
          pos: {
            ...me.pos,
            pr: null,
            em: null,
            t: adapter.getServerNow(),
          },
        });
      }
    } catch {
      showWardrobeNotice('套用設定失敗，請再試一次');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSelectColor = async (colorId: string) => {
    await adapter.updatePlayer(room.meta.code, currentUserId, {
      color: colorId,
    });
  };

  const handleSelectHat = async (hatId: string | null) => {
    await adapter.updatePlayer(room.meta.code, currentUserId, {
      hat: hatId,
    });
  };

  // --- Quick Quiz Draft Settings Handlers (committed on Confirm) ---
  const handleUpdateQuizSettings = (patch: Partial<QuizSettings>) => {
    if (!isHost) return;
    setDraftQuizSettings((prev) => ({
      ...(prev ?? quizSettings),
      ...patch,
    }));
  };

  const handleToggleBank = (bankId: string) => {
    if (!isHost) return;
    sfx.click();
    const curSettings = draftQuizSettings ?? quizSettings;
    const curIds = resolveSelectedBankIds(curSettings, extraBanks);
    const curDiffs = resolveSelectedDifficulties(curSettings);
    const exists = curIds.includes(bankId);
    const nextIds = exists
      ? curIds.filter((id) => id !== bankId)
      : [...curIds, bankId];
    if (nextIds.length === 0) {
      return;
    }
    const maxAvail = countAvailableQuestions(
      nextIds,
      modalSecretEnabled ? secretCount : 0,
      extraBanks,
      curDiffs
    );
    handleUpdateQuizSettings({
      bankIds: nextIds,
      bankId: nextIds.length === 1 ? nextIds[0] : MIXED_BANK_ID,
      bankName: formatSelectedBankNames(nextIds, extraBanks),
      totalAvailable: maxAvail,
      questionCount: Math.min(
        50,
        curSettings.questionCount || 10,
        Math.max(1, maxAvail)
      ),
    });
  };

  const handleSelectAllBanks = () => {
    if (!isHost) return;
    sfx.click();
    const curSettings = draftQuizSettings ?? quizSettings;
    const curDiffs = resolveSelectedDifficulties(curSettings);
    const allIds = banks.map((b) => b.id);
    const maxAvail = countAvailableQuestions(
      allIds,
      modalSecretEnabled ? secretCount : 0,
      extraBanks,
      curDiffs
    );
    handleUpdateQuizSettings({
      bankIds: allIds,
      bankId: MIXED_BANK_ID,
      bankName: formatSelectedBankNames(allIds, extraBanks),
      totalAvailable: maxAvail,
      questionCount: Math.min(
        50,
        curSettings.questionCount || 10,
        Math.max(1, maxAvail)
      ),
    });
  };

  const handleToggleDifficulty = (diff: QuizDifficulty) => {
    if (!isHost) return;
    sfx.click();
    const curSettings = draftQuizSettings ?? quizSettings;
    const curIds = resolveSelectedBankIds(curSettings, extraBanks);
    const curDiffs = resolveSelectedDifficulties(curSettings);
    const exists = curDiffs.includes(diff);
    const nextDiffs = exists
      ? curDiffs.filter((d) => d !== diff)
      : ALL_QUIZ_DIFFICULTIES.filter((d) => d === diff || curDiffs.includes(d));
    if (nextDiffs.length === 0) {
      return;
    }
    const maxAvail = countAvailableQuestions(
      curIds,
      modalSecretEnabled ? secretCount : 0,
      extraBanks,
      nextDiffs
    );
    handleUpdateQuizSettings({
      difficulties: nextDiffs,
      totalAvailable: maxAvail,
      questionCount: Math.min(
        50,
        curSettings.questionCount || 10,
        Math.max(1, maxAvail)
      ),
    });
  };

  const handleToggleSecretBank = () => {
    if (!isHost || !hasSecretBankAccess) return;
    sfx.click();
    const nextEnabled = !modalSecretEnabled;
    setDraftSecretEnabled(nextEnabled);
    const curSettings = draftQuizSettings ?? quizSettings;
    const curIds = resolveSelectedBankIds(curSettings, extraBanks);
    const curDiffs = resolveSelectedDifficulties(curSettings);
    const maxAvail = countAvailableQuestions(
      curIds,
      nextEnabled ? secretCount : 0,
      extraBanks,
      curDiffs
    );
    handleUpdateQuizSettings({
      questionCount: Math.min(
        50,
        curSettings.questionCount || 10,
        Math.max(1, maxAvail)
      ),
    });
  };

  // --- Music Quiz Draft Settings Handlers (committed on Confirm) ---
  const handleUpdateMusicSettings = (patch: Partial<MusicQuizSettings>) => {
    if (!isHost) return;
    setDraftMusicSettings((prev) => ({
      ...(prev ?? musicSettings),
      ...patch,
    }));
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
      setDraftMusicTracks(saved);
      handleUpdateMusicSettings({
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
    setPlaylistProgress({ loaded: 0, total: preset.seedQueries.length });
    try {
      const loaded = await loadPresetPlaylist(playlistId, (loadedCount, total) => {
        setPlaylistProgress({ loaded: loadedCount, total });
      });
      if (loaded.length > 0) {
        setDraftMusicTracks(loaded);
        handleUpdateMusicSettings({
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
      setPlaylistProgress(null);
    }
  };

  const handleSaveCustomPlaylist = (tracks: MusicTrack[]) => {
    saveCustomPlaylist(tracks);
    setCustomVersion((v) => v + 1);
    if (tracks.length === 0) {
      setDraftMusicTracks([]);
      handleUpdateMusicSettings({
        playlistId: CUSTOM_PLAYLIST_ID,
        playlistName: '自訂歌單',
        trackIds: [],
        totalAvailable: 0,
        playlistVersion: Date.now(),
        roundCount: 1,
      });
      return;
    }
    setDraftMusicTracks(tracks);
    const currentRound = (draftMusicSettings ?? musicSettings).roundCount || 10;
    handleUpdateMusicSettings({
      playlistId: CUSTOM_PLAYLIST_ID,
      playlistName: '自訂歌單',
      trackIds: tracks.map((t) => t.id),
      totalAvailable: tracks.length,
      playlistVersion: Date.now(),
      roundCount: Math.min(currentRound, tracks.length) || tracks.length,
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
    const color = pickRandomUnusedColor(players.map((p) => p.color || ''));
    const botId = generateId('bot');
    const spawn = randomFloorSpot(isNewYear);
    const now = adapter.getServerNow();

    const botState = {
      id: botId,
      name: pickName,
      color,
      hat: null,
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
      if (isNewYear) {
        void adapter.updatePlayer(room.meta.code, botId, {
          ready: true,
        });
        return;
      }
      const latestPlayers = playersRef.current;
      const seat = pickSeatForPlayer(
        botId,
        latestPlayers.some((p) => p.id === botId)
          ? latestPlayers
          : [...latestPlayers, botState],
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

  // --- Start Game (supports Quick Quiz, Music Quiz, Time Bomb, Night of the Ninja, Draw & Guess, One Night Werewolf & Take Five) ---
  const activeOrBotPlayers = players.filter((p) => p.online !== false || p.isBot);
  const participantCount = isNewYear ? readyParticipants.length : activeOrBotPlayers.length;
  const cardNeedsMorePlayers =
    ((isTimeBomb || isNinja) && participantCount < 4) ||
    (isWerewolf && participantCount < 3) ||
    (isTakeFive && participantCount < 2);
  const cardTooManyPlayers =
    (isTimeBomb && participantCount > 8) ||
    (isNinja && participantCount > 11) ||
    ((isWerewolf || isTakeFive) && participantCount > 10);
  const drawNeedsMorePlayers = isDrawGuess && participantCount < 2;
  const canStartContent = isTimeBomb || isNinja || isDrawGuess || isWerewolf || isTakeFive
    ? true
    : isMusicQuiz
      ? musicMode === 'versus' || maxMusicCount > 0
      : resolvedQuestions.length > 0 ||
        countAvailableQuestions(
          resolveSelectedBankIds(quizSettings, extraBanks),
          hasSecretBankAccess && secretBankEnabled ? secretCount : 0,
          extraBanks,
          resolveSelectedDifficulties(quizSettings)
        ) > 0;
  const isPlaylistLoading =
    isMusicQuiz && musicMode === 'playlist' && loadingPlaylistId !== null;
  const canStartGame =
    isHost &&
    (isNewYear || allOthersReady) &&
    room.meta.status === 'waiting' &&
    !hostStarting &&
    canStartContent &&
    !cardNeedsMorePlayers &&
    !cardTooManyPlayers &&
    !drawNeedsMorePlayers &&
    !needsMorePlayers &&
    !isPlaylistLoading;
  const startBlockedReason = cardTooManyPlayers
    ? isTimeBomb
      ? isNewYear
        ? '已準備人數超過上限（驚爆倫敦最多 8 人）'
        : '人數超過上限（驚爆倫敦最多 8 人）'
      : isWerewolf
        ? isNewYear
          ? '已準備人數超過上限（一夜終極狼人最多 10 人）'
          : '人數超過上限（一夜終極狼人最多 10 人）'
        : isTakeFive
          ? isNewYear
            ? '已準備人數超過上限（誰是牛頭王最多 10 人）'
            : '人數超過上限（誰是牛頭王最多 10 人）'
          : isNewYear
            ? '已準備人數超過上限（忍者之夜最多 11 人）'
            : '人數超過上限（忍者之夜最多 11 人）'
    : cardNeedsMorePlayers
      ? isTakeFive
        ? adapter.mode === 'local'
          ? isNewYear
            ? '已準備至少需 2 人（含房主，可投放模擬玩家）'
            : '至少需 2 人（可投放模擬玩家）'
          : isNewYear
            ? '已準備至少需 2 人（含房主）'
            : '至少需 2 人'
        : isWerewolf
          ? adapter.mode === 'local'
            ? isNewYear
              ? '已準備至少需 3 人（含房主，可投放模擬玩家）'
              : '至少需 3 人（可投放模擬玩家）'
            : isNewYear
              ? '已準備至少需 3 人（含房主）'
              : '至少需 3 人'
        : adapter.mode === 'local'
          ? isNewYear
            ? '已準備至少需 4 人（含房主，可投放模擬玩家）'
            : '至少需 4 人（可投放模擬玩家）'
          : isNewYear
            ? '已準備至少需 4 人（含房主）'
            : '至少需 4 人'
      : drawNeedsMorePlayers
        ? adapter.mode === 'local'
          ? isNewYear
            ? '已準備至少需 2 人（含房主，可投放模擬玩家）'
            : '至少需 2 人（可投放模擬玩家）'
          : isNewYear
            ? '已準備至少需 2 人（含房主）'
            : '至少需 2 人'
        : needsMorePlayers
          ? isNewYear
            ? '互相出題已準備至少需 2 人（含房主）'
            : '互相出題至少需 2 人'
          : isPlaylistLoading
            ? '歌單載入中...'
            : !canStartContent
              ? isMusicQuiz
                ? '請先至遊戲機設歌單'
                : '請先至遊戲機設題庫'
              : null;

  const handleStartGame = async () => {
    if (!canStartGame) {
      return;
    }

    let participants = isNewYear ? readyParticipants : players;
    let playingIdsPatch: string[] | null = isNewYear
      ? participants.map((p) => p.id)
      : null;
    let playingMapPatch: Record<string, boolean> | null = playingIdsPatch
      ? Object.fromEntries(playingIdsPatch.map((id) => [id, true]))
      : null;

    if (wardrobeOpen) {
      setWardrobeOpen(false);
    }
    if (arcadeOpen) {
      setArcadeOpen(false);
    }
    if (leaveConfirmOpen) {
      setLeaveConfirmOpen(false);
    }

    sfx.submit();
    setHostStarting(true);

    try {
    // Sync host sitting down on a free chair so ALL players see the host sit
    const hostSeat = pickSeatForPlayer(currentUserId, participants, maxPlayers);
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

    // Re-read live players after the 720ms seating animation so departed/unreadied players aren't included
    const latestPlayers = playersRef.current;
    participants = isNewYear
      ? (() => {
          const hostP = latestPlayers.find((p) => p.id === room.meta.hostId);
          const readyOthers = latestPlayers.filter(
            (p) => p.id !== room.meta.hostId && p.online !== false && p.ready
          );
          return hostP ? [hostP, ...readyOthers] : readyOthers;
        })()
      : latestPlayers;
    playingIdsPatch = isNewYear ? participants.map((p) => p.id) : null;
    playingMapPatch = playingIdsPatch
      ? Object.fromEntries(playingIdsPatch.map((id) => [id, true]))
      : null;

    const activeModule = getGameModule(room.meta.gameId);
    const liveActiveCount = participants.filter(
      (p) => p.online !== false || p.isBot
    ).length;
    const postDelayValidation = activeModule.validateStart(liveActiveCount);
    if (!postDelayValidation.ok) {
      window.alert(postDelayValidation.reason || '人數不符合開局條件');
      setHostStarting(false);
      return;
    }

    if (activeModule.prepareStartPatch) {
      const startedAt = adapter.getServerNow();
      const moduleSettings = (
        isDrawGuess
          ? drawGuessSettings
          : isTimeBomb
            ? timeBombSettings
            : isNinja
              ? ninjaSettings
              : isTakeFive
                ? takeFiveSettings
                : werewolfSettings
      ) as unknown as Record<string, unknown>;

      const prepared = await activeModule.prepareStartPatch({
        participants,
        settings: moduleSettings,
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

      const updates: Record<string, unknown> = {
        'meta/status': 'playing',
        'meta/playingPlayerIds': playingIdsPatch,
      'meta/playingPlayerMap': playingMapPatch,
        'meta/wardrobeLock': null,
        'meta/kickEvent': null,
        actions: null,
        ...buildGameFeedClearPatch(room.feed),
        state: prepared.gameState,
      };
      for (const p of participants) {
        updates[`players/${p.id}/score`] = 0;
        updates[`players/${p.id}/correctCount`] = 0;
        updates[`players/${p.id}/streak`] = 0;
        updates[`players/${p.id}/maxStreak`] = 0;
        updates[`players/${p.id}/totalResponseMs`] = 0;
      }
      const activeHistoryId =
        room.meta.historyId || buildHistoryId(room.meta.code, startedAt);
      if (!room.meta.historyId) updates['meta/historyId'] = activeHistoryId;
      await adapter.patchRoom(room.meta.code, updates);
      if (room.meta.historyId && adapter.updateHistory) {
        const playersMap = buildHistoryPlayersMap(participants);
        void adapter
          .updateHistory(activeHistoryId, {
            status: 'playing',
            startedAt,
            updatedAt: startedAt,
            playerCount: Object.keys(playersMap).length,
            players: playersMap,
            settings: sanitizeHistorySettings(moduleSettings),
          })
          .catch(() => {});
      } else if (adapter.recordHistory) {
        const resetPlayers: Record<string, PlayerState> = {};
        participants.forEach((p) => {
          resetPlayers[p.id] = {
            ...p,
            score: 0,
            correctCount: 0,
            streak: 0,
            maxStreak: 0,
            totalResponseMs: 0,
          };
        });
        void adapter
          .recordHistory(
            buildHistoryEntryFromRoom(
              {
                ...room,
                meta: {
                  ...room.meta,
                  historyId: activeHistoryId,
                  settings: moduleSettings,
                },
                players: resetPlayers,
              },
              {
                id: activeHistoryId,
                status: 'playing',
                createdAt: startedAt,
                startedAt,
                updatedAt: startedAt,
              }
            )
          )
          .catch(() => {});
      }
      return;
    }

    if (isMusicQuiz) {
      if (musicMode === 'versus') {
        const turnOrder = (isNewYear ? participants : activePlayers).map((p) => p.id);
        const startState: MusicGameState = {
          mode: 'versus',
          phase: 'picking',
          roundIndex: 0,
          totalRounds: 99,
          timeLimitSec: musicSettings.timeLimitSec || 30,
          pickTimeLimitSec,
          targetScore,
          roundStartedAt: adapter.getServerTimestamp() as number,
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
          'meta/playingPlayerIds': playingIdsPatch,
      'meta/playingPlayerMap': playingMapPatch,
          'meta/wardrobeLock': null,
          'meta/kickEvent': null,
          actions: null,
          ...buildGameFeedClearPatch(room.feed),
          state: startState,
        };
        for (const p of participants) {
          updates[`players/${p.id}/score`] = 0;
          updates[`players/${p.id}/correctCount`] = 0;
          updates[`players/${p.id}/streak`] = 0;
          updates[`players/${p.id}/maxStreak`] = 0;
          updates[`players/${p.id}/totalResponseMs`] = 0;
        }
        const startedAt = adapter.getServerNow();
        const activeHistoryId =
          room.meta.historyId || buildHistoryId(room.meta.code, startedAt);
        if (!room.meta.historyId) updates['meta/historyId'] = activeHistoryId;
        await adapter.patchRoom(room.meta.code, updates);
        if (room.meta.historyId && adapter.updateHistory) {
          const playersMap = buildHistoryPlayersMap(participants);
          void adapter
            .updateHistory(activeHistoryId, {
              status: 'playing',
              startedAt,
              updatedAt: startedAt,
              playerCount: Object.keys(playersMap).length,
              players: playersMap,
              settings: sanitizeHistorySettings(
                musicSettings as unknown as Record<string, unknown>
              ),
            })
            .catch(() => {});
        } else if (adapter.recordHistory) {
          const resetPlayers: Record<string, PlayerState> = {};
          participants.forEach((p) => {
            resetPlayers[p.id] = {
              ...p,
              score: 0,
              correctCount: 0,
              streak: 0,
              maxStreak: 0,
              totalResponseMs: 0,
            };
          });
          void adapter
            .recordHistory(
              buildHistoryEntryFromRoom(
                {
                  ...room,
                  meta: { ...room.meta, historyId: activeHistoryId },
                  players: resetPlayers,
                },
                {
                  id: activeHistoryId,
                  status: 'playing',
                  createdAt: startedAt,
                  startedAt,
                  updatedAt: startedAt,
                }
              )
            )
            .catch(() => {});
        }
        setHostStarting(false);
        return;
      }

      const uniqueTracks = deduplicateTracks(activeMusicTracks);
      const baseIds =
        uniqueTracks.length > 0
          ? uniqueTracks.map((t) => t.id)
          : Array.from(new Set(musicSettings.trackIds || []));
      const shuffledIds = shuffleTracks(baseIds);
      if (shuffledIds.length === 0) {
        return;
      }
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
        roundStartedAt: adapter.getServerTimestamp() as number,
        trackId: shuffledIds[0],
        lastRoundResults: null,
      };

      const startedAt = adapter.getServerNow();
      const activeHistoryId =
        room.meta.historyId || buildHistoryId(room.meta.code, startedAt);
      const updates: Record<string, unknown> = {
        'meta/status': 'playing',
        'meta/playingPlayerIds': playingIdsPatch,
      'meta/playingPlayerMap': playingMapPatch,
        'meta/wardrobeLock': null,
        'meta/kickEvent': null,
        'meta/settings/trackIds': shuffledIds,
        ...(!room.meta.historyId ? { 'meta/historyId': activeHistoryId } : {}),
        actions: null,
        ...buildGameFeedClearPatch(room.feed),
        state: startState,
      };
      for (const p of participants) {
        updates[`players/${p.id}/score`] = 0;
        updates[`players/${p.id}/correctCount`] = 0;
        updates[`players/${p.id}/streak`] = 0;
        updates[`players/${p.id}/maxStreak`] = 0;
        updates[`players/${p.id}/totalResponseMs`] = 0;
      }
      await adapter.patchRoom(room.meta.code, updates);
      if (room.meta.historyId && adapter.updateHistory) {
        const playersMap = buildHistoryPlayersMap(participants);
        void adapter
          .updateHistory(activeHistoryId, {
            status: 'playing',
            startedAt,
            updatedAt: startedAt,
            playerCount: Object.keys(playersMap).length,
            players: playersMap,
            settings: sanitizeHistorySettings(
              musicSettings as unknown as Record<string, unknown>
            ),
          })
          .catch(() => {});
      } else if (adapter.recordHistory) {
        const resetPlayers: Record<string, PlayerState> = {};
        participants.forEach((p) => {
          resetPlayers[p.id] = {
            ...p,
            score: 0,
            correctCount: 0,
            streak: 0,
            maxStreak: 0,
            totalResponseMs: 0,
          };
        });
        void adapter
          .recordHistory(
            buildHistoryEntryFromRoom(
              {
                ...room,
                meta: { ...room.meta, historyId: activeHistoryId },
                players: resetPlayers,
              },
              {
                id: activeHistoryId,
                status: 'playing',
                createdAt: startedAt,
                startedAt,
                updatedAt: startedAt,
              }
            )
          )
          .catch(() => {});
      }
      setHostStarting(false);
      return;
    }

    // Quick Quiz Start: multi-bank random draw (including shared 板橋高中 bank when checked)
    const selectedBankIds = resolveSelectedBankIds(quizSettings, extraBanks);
    const selectedDifficulties = resolveSelectedDifficulties(quizSettings);
    const includePcsh =
      selectedBankIds.includes(PCSH_BANK_ID) && pcshQuestions.length > 0;
    const useSecret = Boolean(
      !includePcsh && hasSecretBankAccess && secretBankEnabled && secretBankQuestions
    );
    const requestedCount = Math.min(50, Math.max(1, quizSettings.questionCount || 10));
    await ensureQuestionBanksLoaded(selectedBankIds);
    const orderedIds = buildMultiBankQuestionIds(
      selectedBankIds,
      useSecret ? secretBankQuestions : null,
      requestedCount,
      extraBanks,
      selectedDifficulties
    );
    if (includePcsh) {
      await adapter.saveCustomQuiz(room.meta.code, pcshQuestions).catch(() => {});
    }
    await adapter.clearQuizSubmissions(room.meta.code);

    const totalRounds = orderedIds.length;
    const isStrict = Boolean(room.meta.strictHost);
    const firstQuestion = isStrict
      ? resolveQuestionById(
          orderedIds[0],
          useSecret ? secretBankQuestions : mergedExtraQuestions
        )
      : null;

    if (isStrict) {
      onHostQuestionOrderChange?.(orderedIds);
    }

    const startState: QuizGameState = {
      phase: 'question',
      roundIndex: 0,
      totalRounds,
      timeLimitSec: quizSettings.timeLimitSec || 30,
      roundStartedAt: adapter.getServerTimestamp() as number,
      questionId: orderedIds[0],
      ...(isStrict && firstQuestion
        ? {
            currentQuestion: {
              id: firstQuestion.id,
              prompt: firstQuestion.prompt,
              options: firstQuestion.options,
              difficulty: firstQuestion.difficulty ?? getQuestionDifficulty(firstQuestion),
            },
          }
        : {}),
      lastRoundResults: null,
      lastCorrectIndex: null,
      lastExplanation: null,
    };

    const safeBankId =
      selectedBankIds.length === 1 ? selectedBankIds[0] : MIXED_BANK_ID;
    const startedAt = adapter.getServerNow();
    const activeHistoryId =
      room.meta.historyId || buildHistoryId(room.meta.code, startedAt);
    const updates: Record<string, unknown> = {
      'meta/status': 'playing',
      'meta/playingPlayerIds': playingIdsPatch,
      'meta/playingPlayerMap': playingMapPatch,
      'meta/wardrobeLock': null,
      'meta/kickEvent': null,
      'meta/settings/bankId': safeBankId,
      'meta/settings/bankIds': selectedBankIds,
      'meta/settings/bankName': formatSelectedBankNames(selectedBankIds, extraBanks),
      'meta/settings/difficulties': selectedDifficulties,
      'meta/settings/questionIds': isStrict ? [] : orderedIds,
      ...(!room.meta.historyId ? { 'meta/historyId': activeHistoryId } : {}),
      actions: null,
      state: startState,
    };
    for (const p of participants) {
      updates[`players/${p.id}/score`] = 0;
      updates[`players/${p.id}/correctCount`] = 0;
      updates[`players/${p.id}/streak`] = 0;
      updates[`players/${p.id}/maxStreak`] = 0;
      updates[`players/${p.id}/totalResponseMs`] = 0;
    }

    await adapter.patchRoom(room.meta.code, updates);
    if (room.meta.historyId && adapter.updateHistory) {
      const playersMap = buildHistoryPlayersMap(participants);
      void adapter
        .updateHistory(activeHistoryId, {
          status: 'playing',
          startedAt,
          updatedAt: startedAt,
          playerCount: Object.keys(playersMap).length,
          players: playersMap,
          settings: sanitizeHistorySettings({
            ...quizSettings,
            bankId: safeBankId,
            bankName: formatSelectedBankNames(selectedBankIds, extraBanks),
          } as unknown as Record<string, unknown>),
        })
        .catch(() => {});
    } else if (adapter.recordHistory) {
      const resetPlayers: Record<string, PlayerState> = {};
      participants.forEach((p) => {
        resetPlayers[p.id] = {
          ...p,
          score: 0,
          correctCount: 0,
          streak: 0,
          maxStreak: 0,
          totalResponseMs: 0,
        };
      });
      void adapter
        .recordHistory(
          buildHistoryEntryFromRoom(
            {
              ...room,
              meta: {
                ...room.meta,
                historyId: activeHistoryId,
                settings: { ...quizSettings, bankId: safeBankId },
              },
              players: resetPlayers,
            },
            {
              id: activeHistoryId,
              status: 'playing',
              createdAt: startedAt,
              startedAt,
              updatedAt: startedAt,
            }
          )
        )
        .catch(() => {});
    }
    } catch (err) {
      console.error('Failed to start game:', err);
      const rawMsg = err instanceof Error ? err.message : String(err || '');
      const isPerm = rawMsg.toLowerCase().includes('permission');
      sfx.wrong();
      showWardrobeNotice(
        isPerm
          ? '⚠️ 啟動失敗：Firebase 權限不足，請確認已部署最新版 database.rules.json'
          : '⚠️ 啟動遊戲失敗，請稍後再試'
      );
    } finally {
      setHostStarting(false);
    }
  };

  const realPlayersCount = players.filter((p) => !p.isBot).length;
  const otherRealPlayersCount = nonHostPlayers.filter((p) => !p.isBot).length;

  const handleConfirmLeave = async () => {
    if (isLeaving) return;
    setIsLeaving(true);
    try {
      await onLeave();
    } finally {
      setIsLeaving(false);
      setLeaveConfirmOpen(false);
    }
  };

  const handlePlayerClick = (player: PlayerState) => {
    if (!isHost || hostStarting || player.id === currentUserId) return;
    sfx.click();
    setKickTarget(player);
  };

  const handleConfirmKick = async () => {
    if (!isHost || !kickTarget || isKicking) return;
    setIsKicking(true);
    try {
      const target = kickTarget;
      const chairs = generateChairs(maxPlayers, false);
      const getCoord = (p: PlayerState | undefined) => {
        if (!p) return { x: 50, y: 55 };
        if (
          typeof p.pos?.c === 'number' &&
          p.pos.c >= 0 &&
          p.pos.c < chairs.length
        ) {
          return { x: chairs[p.pos.c].x, y: chairs[p.pos.c].y - 1.5 };
        }
        return { x: p.pos?.x ?? 50, y: p.pos?.y ?? 55 };
      };
      const targetPos = getCoord(target);
      const hostPos = getCoord(me);

      const kickEvent: KickEvent = {
        id: generateId('kick'),
        targetId: target.id,
        targetName: target.name,
        targetColor: target.color,
        targetHat: target.hat ?? null,
        targetX: targetPos.x,
        targetY: targetPos.y,
        hostX: hostPos.x,
        hostY: hostPos.y,
        byId: currentUserId,
        at: adapter.getServerNow(),
      };

      const updates: Record<string, unknown> = {
        'meta/kickEvent': kickEvent,
        [`players/${target.id}`]: null,
      };
      if (room.meta.wardrobeLock?.playerId === target.id) {
        updates['meta/wardrobeLock'] = null;
      }
      await adapter.patchRoom(room.meta.code, updates);
      setKickTarget(null);
      showWardrobeNotice(`💥 已將「${target.name}」剔除房間`);
    } catch {
      showWardrobeNotice('剔除失敗，請再試一次');
    } finally {
      setIsKicking(false);
    }
  };

  // Hide kick modal automatically if target already left or was removed
  const activeKickTarget =
    kickTarget && room.players?.[kickTarget.id] ? kickTarget : null;

  const nyLastActionAtRef = useRef<number>(0);
  const nyFortuneCdUntilRef = useRef<number>(0);

  const nyCountdownTargetAt = useMemo(() => {
    const raw = (room.meta.settings as { nyCountdownTargetAt?: unknown } | undefined)
      ?.nyCountdownTargetAt;
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
  }, [room.meta.settings]);

  const handleToggleReady = () => {
    if (isHost || hostStarting || room.meta.status !== 'waiting') return;
    const nextReady = !me?.ready;
    void adapter.updatePlayer(room.meta.code, currentUserId, {
      ready: nextReady,
    });
  };

  const handleStartTrialCountdown = () => {
    if (!isHost) return;
    const targetAt = adapter.getServerNow() + 10_500;
    void adapter.updateSettings(room.meta.code, {
      ...(room.meta.settings || {}),
      nyCountdownTargetAt: targetAt,
    });
  };

  const handleTriggerNewYearAction = (
    action: 'firework' | 'cheers' | 'hotpot' | 'fortune'
  ) => {
    if (hostStarting) return;
    const nowLocal = Date.now();
    // Throttle celebratory writes for 30-player RTDB free-tier safety
    if (nowLocal - nyLastActionAtRef.current < 850) return;
    nyLastActionAtRef.current = nowLocal;

    const basePos = me?.pos ?? { x: 50, y: 60 };
    if (action === 'fortune') {
      const now = adapter.getServerNow();
      if (now < nyFortuneCdUntilRef.current) {
        const remain = Math.max(1, Math.ceil((nyFortuneCdUntilRef.current - now) / 1000));
        sfx.wrong();
        showWardrobeNotice(`⏳ 抽籤冷卻中！請再等 ${remain} 秒`);
        return;
      }
      nyFortuneCdUntilRef.current = now + FORTUNE_COOLDOWN_MS;
      const fortune = pickRandomFortune();
      sfx.click();
      if (fortune.buffKind === 'good') {
        handleUpdatePlazaPlayer({
          nyBuff: {
            kind: 'good',
            label: fortune.buffLabel,
            until: now + fortune.buffDurationMs,
            petShowAt: now + FORTUNE_PET_DELAY_MS,
          },
          pos: {
            x: 80,
            y: 76,
            c: null,
            pr: 'jukebox',
            em: fortune.emote,
            ef: fortune.id,
            r: me?.pos?.r ?? 'plaza',
            carry: me?.pos?.carry ?? null,
            hp: me?.pos?.hp ?? null,
            t: now,
          },
        });
        showWardrobeNotice('✨ 抽到大吉！福神護體 60 秒，釣到稀有魚類機率增加！');
      } else if (fortune.buffKind === 'bad') {
        handleUpdatePlazaPlayer({
          nyBuff: {
            kind: 'bad',
            label: fortune.buffLabel,
            until: now + fortune.buffDurationMs,
            petShowAt: now + FORTUNE_PET_DELAY_MS,
          },
          pos: {
            x: 80,
            y: 76,
            c: null,
            pr: 'jukebox',
            em: fortune.emote,
            ef: fortune.id,
            r: me?.pos?.r ?? 'plaza',
            carry: me?.pos?.carry ?? null,
            hp: me?.pos?.hp ?? null,
            t: now,
          },
        });
        showWardrobeNotice('😈 抽到大凶！小惡魔附身 60 秒，釣魚不佳但採收會有意外收穫！');
      } else if (fortune.id === 'fortune_bad') {
        const caution = pickRandomCaution();
        handleUpdatePlazaPlayer({
          nyBuff: null,
          pos: {
            x: 80,
            y: 76,
            c: null,
            pr: 'jukebox',
            em: `🎐 小凶！${caution}`,
            ef: fortune.id,
            r: me?.pos?.r ?? 'plaza',
            carry: me?.pos?.carry ?? null,
            hp: me?.pos?.hp ?? null,
            t: now,
          },
        });
        showWardrobeNotice(`🎐 抽到小凶！${caution}`);
      } else {
        const blessing = pickRandomBlessing();
        handleUpdatePlazaPlayer({
          nyBuff: null,
          pos: {
            x: 80,
            y: 76,
            c: null,
            pr: 'jukebox',
            em: `🧧 小吉！${blessing}`,
            ef: fortune.id,
            r: me?.pos?.r ?? 'plaza',
            carry: me?.pos?.carry ?? null,
            hp: me?.pos?.hp ?? null,
            t: now,
          },
        });
        showWardrobeNotice(`🧧 抽到小吉！${blessing}`);
      }
      return;
    }

    const em =
      action === 'firework'
        ? '🎆 放煙火慶祝！'
        : action === 'cheers'
          ? '🥂 大家乾杯！'
          : NEWYEAR_HOTPOT_INGREDIENTS[
              Math.floor(Math.random() * NEWYEAR_HOTPOT_INGREDIENTS.length)
            ];
    handleMovePose({
      x: basePos.x,
      y: basePos.y,
      c: null,
      pr: null,
      em,
      ef: action === 'cheers' ? 'glow' : null,
      t: adapter.getServerNow(),
    });
  };

  const meRef = useRef<PlayerState | undefined>(me);
  useEffect(() => {
    meRef.current = me;
  }, [me]);

  const handleUpdatePlazaPlayer = (
    patch: Partial<PlayerState>,
    opts?: {
      plazaPtsDelta?: number;
      addOutfitId?: string;
      addTrailId?: string;
      addPetId?: string;
    }
  ) => {
    const latestMe = meRef.current;
    const nextPatch: Partial<PlayerState> = { ...patch };

    if (typeof opts?.plazaPtsDelta === 'number') {
      const basePts = typeof latestMe?.plazaPts === 'number' ? latestMe.plazaPts : 0;
      nextPatch.plazaPts = Math.max(0, basePts + opts.plazaPtsDelta);
    }
    if (opts?.addOutfitId) {
      const existing = Array.isArray(latestMe?.nyOutfits) ? latestMe.nyOutfits : [];
      nextPatch.nyOutfits = Array.from(new Set([...existing, opts.addOutfitId]));
    }
    if (opts?.addTrailId) {
      const existing = Array.isArray(latestMe?.nyTrails) ? latestMe.nyTrails : [];
      nextPatch.nyTrails = Array.from(new Set([...existing, opts.addTrailId]));
    }
    if (opts?.addPetId) {
      const existing = Array.isArray(latestMe?.nyPets) ? latestMe.nyPets : [];
      nextPatch.nyPets = Array.from(new Set([...existing, opts.addPetId]));
    }
    if (patch.pos) {
      nextPatch.pos = {
        ...patch.pos,
        r: patch.pos.r !== undefined ? patch.pos.r : (latestMe?.pos?.r ?? null),
        carry:
          patch.pos.carry !== undefined
            ? patch.pos.carry
            : (latestMe?.pos?.carry ?? null),
        hp:
          patch.pos.hp !== undefined ? patch.pos.hp : (latestMe?.pos?.hp ?? null),
      };
    }

    // Optimistic local ref bump so back-to-back synchronous calls don't clobber each other
    if (latestMe) {
      meRef.current = {
        ...latestMe,
        ...nextPatch,
        ...(nextPatch.pos ? { pos: nextPatch.pos } : {}),
      };
    }
    void adapter.updatePlayer(room.meta.code, currentUserId, nextPatch);
  };

  const handleSubmitHotpotDrop = (
    ingredientId: string,
    pts: number,
    pose: PlayerLobbyPose
  ) => {
    const latestMe = meRef.current;
    const msgId = generateId('hp');
    void adapter.submitFeedMessage(room.meta.code, 'hotpot', msgId, {
      uid: currentUserId,
      name: latestMe?.name || '旅人',
      text: ingredientId.slice(0, 40),
      at: adapter.getServerTimestamp(),
    });
    handleUpdatePlazaPlayer({ pos: pose }, { plazaPtsDelta: pts });
  };

  // Keep latest handlers in a ref-friendly object pushed cleanly to the persistent RoomStageShell
  const handlersRef = useRef<WaitingStageHandlers>({
    onAddBot: () => {},
    onMovePose: () => {},
    onChairClick: () => {},
    onWardrobeClick: () => {},
    onArcadeClick: () => {},
    onCancelPendingProp: () => {},
    onStartGame: () => {},
    onCopyCode: () => {},
    onCopyInviteUrl: () => {},
    onNativeShare: () => {},
    onLeaveClick: () => {},
    onPlayerClick: () => {},
    onToggleReady: () => {},
    onStartTrialCountdown: () => {},
    onTriggerNewYearAction: () => {},
    onGardenPlotAction: async () => ({ ok: false, reason: 'missing' }),
    onUpdatePlazaPlayer: () => {},
    onSubmitHotpotDrop: () => {},
  });
  useEffect(() => {
    handlersRef.current = {
      onAddBot: () => void handleAddBot(),
      onMovePose: handleMovePose,
      onChairClick: handleChairClick,
      onWardrobeClick: (prop) => void handleWardrobeClick(prop),
      onArcadeClick: handleArcadeClick,
      onCancelPendingProp: cancelPendingPropOpen,
      onStartGame: () => void handleStartGame(),
      onCopyCode: () => void handleCopyCode(),
      onCopyInviteUrl: () => void handleCopyInviteUrl(),
      onNativeShare: () => void handleNativeShare(),
      onLeaveClick: () => {
        sfx.click();
        setLeaveConfirmOpen(true);
      },
      onPlayerClick: handlePlayerClick,
      onToggleReady: handleToggleReady,
      onStartTrialCountdown: handleStartTrialCountdown,
      onTriggerNewYearAction: handleTriggerNewYearAction,
      onGardenPlotAction: (plotIndex, action, options) =>
        adapter.runGardenPlotAction(
          room.meta.code,
          plotIndex,
          action,
          currentUserId,
          options
        ),
      onUpdatePlazaPlayer: handleUpdatePlazaPlayer,
      onSubmitHotpotDrop: handleSubmitHotpotDrop,
      onLogCatAction: (action: 'feed' | 'wand') => {
        const now = adapter.getServerNow();
        const msgId = `cat_${now}_${Math.random().toString(36).slice(2, 6)}`;
        void adapter.submitFeedMessage(room.meta.code, 'cat', msgId, {
          uid: currentUserId,
          text: action,
          at: adapter.getServerTimestamp(),
        });
      },
    };
  });

  const canAddBot =
    isHost && (adapter.mode === 'local' || Boolean(room.meta.testRoom));
  useEffect(() => {
    if (!externalStage || !onStageStateChange) return;
    onStageStateChange(
      {
        hostStarting,
        canAddBot,
        wardrobeLockOwner,
        readyCount: readyNonHostCount,
        totalReadyTarget: onlineNonHostPlayers.length,
        canStartGame,
        startBlockedReason,
        gameIcon: gameMeta.icon,
        gameTitle: gameMeta.title,
        codeCopied: copiedCode,
        inviteCopied: copiedLink,
        canNativeShare,
        isCurrentReady: Boolean(me?.ready),
        nyCountdownTargetAt,
      },
      {
        onAddBot: () => handlersRef.current.onAddBot(),
        onMovePose: (p) => handlersRef.current.onMovePose(p),
        onChairClick: (c) => handlersRef.current.onChairClick(c),
        onWardrobeClick: (p) => handlersRef.current.onWardrobeClick(p),
        onArcadeClick: (p) => handlersRef.current.onArcadeClick(p),
        onCancelPendingProp: () => handlersRef.current.onCancelPendingProp?.(),
        onStartGame: () => handlersRef.current.onStartGame(),
        onCopyCode: () => handlersRef.current.onCopyCode(),
        onCopyInviteUrl: () => handlersRef.current.onCopyInviteUrl(),
        onNativeShare: () => handlersRef.current.onNativeShare(),
        onLeaveClick: () => handlersRef.current.onLeaveClick(),
        onPlayerClick: (p) => handlersRef.current.onPlayerClick(p),
        onToggleReady: () => handlersRef.current.onToggleReady?.(),
        onStartTrialCountdown: () =>
          handlersRef.current.onStartTrialCountdown?.(),
        onTriggerNewYearAction: (action) =>
          handlersRef.current.onTriggerNewYearAction?.(action),
        onGardenPlotAction: (plotIndex, action, options) =>
          handlersRef.current.onGardenPlotAction
            ? handlersRef.current.onGardenPlotAction(plotIndex, action, options)
            : Promise.resolve({ ok: false, reason: 'missing' as const }),
        onUpdatePlazaPlayer: (patch, opts) =>
          handlersRef.current.onUpdatePlazaPlayer?.(patch, opts),
        onSubmitHotpotDrop: (ingredientId, pts, pose) =>
          handlersRef.current.onSubmitHotpotDrop?.(ingredientId, pts, pose),
        onLogCatAction: (action) =>
          handlersRef.current.onLogCatAction?.(action),
      }
    );
  }, [
    externalStage,
    onStageStateChange,
    hostStarting,
    canAddBot,
    wardrobeLockOwner,
    readyNonHostCount,
    onlineNonHostPlayers.length,
    canStartGame,
    startBlockedReason,
    gameMeta.icon,
    gameMeta.title,
    copiedCode,
    copiedLink,
    canNativeShare,
    me?.ready,
    nyCountdownTargetAt,
  ]);

  return (
    <div
      className={
        externalStage
          ? `space-y-3 ${isTabletop ? 'pb-24 sm:pb-0' : ''}`
          : `mx-auto w-full max-w-5xl space-y-4 ${isTabletop ? 'pb-24 sm:pb-10' : 'pb-10'}`
      }
    >
      {/* Full-Width Interactive Waiting Room Stage (skipped when hosted by persistent RoomStageShell) */}
      <div className="space-y-3">
        {!externalStage && (
          <LobbyRoomStage
            roomCode={room.meta.code}
            players={players}
            maxPlayers={maxPlayers}
            hostId={room.meta.hostId}
            currentUserId={currentUserId}
            stageMode="waiting"
            hostStarting={hostStarting}
            canAddBot={canAddBot}
            onAddBot={() => void handleAddBot()}
            onMovePose={handleMovePose}
            onChairClick={handleChairClick}
            getNow={() => adapter.getServerNow()}
            wardrobeLockOwner={wardrobeLockOwner}
            onWardrobeClick={(prop) => void handleWardrobeClick(prop)}
            onArcadeClick={handleArcadeClick}
            onCancelPendingProp={cancelPendingPropOpen}
            onPlayerClick={handlePlayerClick}
            kickEvent={room.meta.kickEvent ?? null}
            readyCount={readyNonHostCount}
            totalReadyTarget={onlineNonHostPlayers.length}
            canStartGame={canStartGame}
            startBlockedReason={startBlockedReason}
            onStartGame={() => void handleStartGame()}
            gameIcon={gameMeta.icon}
            gameTitle={gameMeta.title}
            codeCopied={copiedCode}
            inviteCopied={copiedLink}
            canNativeShare={canNativeShare}
            onCopyCode={() => void handleCopyCode()}
            onCopyInviteUrl={() => void handleCopyInviteUrl()}
            onNativeShare={() => void handleNativeShare()}
            onLeaveClick={() => {
              sfx.click();
              setLeaveConfirmOpen(true);
            }}
            theme={theme}
          />
        )}

        <AnimatePresence>
          {wardrobeNotice && (
            <motion.div
              key="wardrobe-notice"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-extrabold text-amber-900 shadow-sm"
            >
              {wardrobeNotice}
            </motion.div>
          )}
          {settingsNotice && (
            <motion.div
              key={settingsNotice}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-center text-xs font-extrabold text-indigo-900 shadow-sm"
            >
              {settingsNotice}
            </motion.div>
          )}
        </AnimatePresence>

        {isTabletop ? (
          <>
            <TabletopDockBar
              items={[
                {
                  key: 'chat',
                  label: chatCooldown ? '冷卻中' : '對話',
                  icon: <MessageCircle className="h-4 w-4" />,
                  active: chatSheetOpen,
                  onClick: () => setChatSheetOpen(true),
                },
                {
                  key: 'wardrobe',
                  label: '衣櫥',
                  icon: <Shirt className="h-4 w-4" />,
                  onClick: () => {
                    const prop = ROOM_PROPS.find((p) => p.id === 'wardrobe');
                    if (prop) void handleWardrobeClick(prop);
                    else setWardrobeOpen(true);
                  },
                },
                {
                  key: 'settings',
                  label: '遊戲設定',
                  icon: <SlidersHorizontal className="h-4 w-4" />,
                  onClick: () => {
                    const prop = ROOM_PROPS.find((p) => p.id === 'arcade');
                    if (prop) handleArcadeClick(prop);
                    else setArcadeOpen(true);
                  },
                },
                {
                  key: 'invite',
                  label: copiedLink ? '已複製' : '邀請',
                  icon: copiedLink ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />,
                  onClick: () => void handleCopyInviteUrl(),
                },
              ]}
            />
            <TabletopSheet
              open={chatSheetOpen}
              onClose={() => setChatSheetOpen(false)}
              title="快速對話"
            >
              <QuickChatPanel
                chatCategoryId={chatCategoryId}
                chatCooldown={chatCooldown}
                lastSentChat={lastSentChat}
                hostStarting={hostStarting}
                onCategoryChange={setChatCategoryId}
                onSend={(text) => {
                  handleSendQuickChat(text);
                  setChatSheetOpen(false);
                }}
              />
            </TabletopSheet>
          </>
        ) : (
          <QuickChatPanel
            chatCategoryId={chatCategoryId}
            chatCooldown={chatCooldown}
            lastSentChat={lastSentChat}
            hostStarting={hostStarting}
            onCategoryChange={setChatCategoryId}
            onSend={handleSendQuickChat}
          />
        )}
      </div>

      {/* Arcade Machine Game Settings Modal */}
      <AnimatePresence>
        {arcadeOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
            onClick={handleCloseArcade}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/80 px-5 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="flex items-center gap-1.5 text-base font-black text-stone-900">
                      <span>🕹️</span> 遊戲機・遊戲設定
                    </h3>
                    {isHost ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                        <Crown className="h-3 w-3" /> 房主模式・可調整
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-stone-200 px-2.5 py-0.5 text-[10px] font-extrabold text-stone-700">
                        <Lock className="h-3 w-3" /> 僅供觀看（由房主調整）
                      </span>
                    )}
                    {isHost && hasDraftChanges && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                        尚未套用
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold text-stone-500">
                    {modalGameMeta.icon} {modalGameMeta.title}
                    {!isHost
                      ? '｜目前房間規則如下'
                      : '｜調整完成後按「確認套用」才會同步給所有玩家'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={handleCloseArcade}
                  className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-700 disabled:opacity-40"
                  aria-label="關閉遊戲設定"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Settings Content */}
              <div className="flex-1 overflow-y-auto p-5">
                {isSpectating && onOpenSpectator && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 p-3 shadow-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-black text-amber-950">
                        <Eye className="h-4 w-4 text-amber-600" />
                        目前「{gameMeta.title}」正在進行中！
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-amber-800/85">
                        你可以開啟觀察者模式即時觀看公開對局進度（不會洩漏隱藏身分或手牌）。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setArcadeOpen(false);
                        onOpenSpectator();
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black text-stone-950 shadow-sm transition hover:bg-amber-400"
                    >
                      <Eye className="h-3.5 w-3.5" /> 進入觀察模式
                    </button>
                  </div>
                )}

                {/* In-Room Game Switcher (home-style card + picker sheet) */}
                <div className="mb-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                    <span>切換遊戲</span>
                    {draftGameId && draftGameId !== room.meta.gameId && (
                      <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-800">
                        套用後切換為「{modalGameMeta.title}」
                      </span>
                    )}
                  </div>
                  {(() => {
                    const activeVisual = getGameVisual(modalGameMeta);
                    const canSwitch = isHost && loadingPlaylistId === null && !savingSettings;
                    return (
                      <button
                        type="button"
                        disabled={!canSwitch}
                        onClick={() => {
                          if (!canSwitch) return;
                          sfx.click();
                          setGamePickerOpen(true);
                        }}
                        className={`group flex w-full items-center gap-3.5 rounded-2xl border border-stone-200/90 bg-white p-3 text-left shadow-xs transition ${
                          canSwitch
                            ? 'cursor-pointer hover:border-rose-300 hover:shadow-sm active:scale-[0.99]'
                            : 'cursor-not-allowed opacity-75'
                        }`}
                      >
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${activeVisual.gradient}`}
                        >
                          {activeVisual.renderIcon()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-black text-stone-900 sm:text-[15px]">
                              {modalGameMeta.title}
                            </span>
                            {modalGameMeta.beta && (
                              <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-black tracking-wide text-amber-800 ring-1 ring-amber-300/70">
                                BETA
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-xs font-medium text-stone-500">
                            {activeVisual.tagline}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-stone-400">
                            {activeVisual.playerRangeLabel}・{modalGameMeta.durationLabel}
                          </div>
                        </div>
                        {canSwitch && (
                          <div className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-black text-stone-600 transition group-hover:bg-rose-50 group-hover:text-rose-600">
                            <span>切換</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </button>
                    );
                  })()}

                  <AnimatePresence>
                    {gamePickerOpen && (
                      <div className="fixed inset-0 z-[140] flex items-end justify-center sm:items-center sm:p-4">
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          onClick={() => setGamePickerOpen(false)}
                          className="absolute inset-0 bg-stone-950/45 backdrop-blur-xs"
                        />
                        <motion.div
                          initial={{ y: '100%', opacity: 0.9 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={{ y: '100%', opacity: 0.9 }}
                          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                          role="dialog"
                          aria-modal="true"
                          aria-label="選擇遊戲"
                          className="relative z-10 max-h-[82vh] w-full max-w-[440px] overflow-y-auto rounded-t-[28px] bg-white px-5 pt-5 pb-6 shadow-2xl sm:rounded-[28px] sm:p-6"
                          style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
                        >
                          <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-base font-black text-stone-900 sm:text-lg">
                              選擇遊戲
                            </h2>
                            <button
                              type="button"
                              onClick={() => setGamePickerOpen(false)}
                              aria-label="關閉"
                              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
                            >
                              <X className="h-5 w-5" />
                            </button>
                          </div>

                          <div className="space-y-3">
                            {GAME_REGISTRY.map((game) => {
                              const isAvailable = game.status === 'available';
                              const isSelected = modalGameId === game.id;
                              const visual = getGameVisual(game);
                              return (
                                <button
                                  key={game.id}
                                  type="button"
                                  disabled={!isAvailable}
                                  onClick={() => {
                                    if (!isAvailable) return;
                                    sfx.click();
                                    handleSelectDraftGame(game.id);
                                    setGamePickerOpen(false);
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

                {(() => {
                  const modalModule = getGameModule(modalGameId);
                  if (!modalModule.renderSettingsPanel) return null;
                  const panelSettings = (
                    modalIsDrawGuess
                      ? modalDrawGuessSettings
                      : modalIsTimeBomb
                        ? modalTimeBombSettings
                        : modalIsNinja
                          ? modalNinjaSettings
                          : modalIsTakeFive
                            ? modalTakeFiveSettings
                            : modalWerewolfSettings
                  ) as unknown as Record<string, unknown>;
                  const handlePanelChange = (patch: Record<string, unknown>) => {
                    if (modalIsDrawGuess) {
                      setDraftDrawGuessSettings((prev) => ({
                        ...(prev ?? drawGuessSettings),
                        ...(patch as Partial<DrawGuessSettings>),
                      }));
                    } else if (modalIsTimeBomb) {
                      setDraftTimeBombSettings((prev) => ({
                        ...(prev ?? timeBombSettings),
                        ...(patch as Partial<TimeBombSettings>),
                      }));
                    } else if (modalIsNinja) {
                      setDraftNinjaSettings((prev) => ({
                        ...(prev ?? ninjaSettings),
                        ...(patch as Partial<NinjaSettings>),
                      }));
                    } else if (modalIsTakeFive) {
                      setDraftTakeFiveSettings((prev) => ({
                        ...(prev ?? takeFiveSettings),
                        ...(patch as Partial<TakeFiveSettings>),
                      }));
                    } else if (modalIsWerewolf) {
                      setDraftWerewolfSettings((prev) => ({
                        ...(prev ?? werewolfSettings),
                        ...(patch as Partial<WerewolfSettings>),
                      }));
                    }
                  };
                  return (
                    <Suspense
                      fallback={
                        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6 text-center text-xs font-bold text-stone-500">
                          正在載入遊戲設定...
                        </div>
                      }
                    >
                      {modalModule.renderSettingsPanel({
                        settings: panelSettings,
                        isHost,
                        playerCount: players.length,
                        onChange: handlePanelChange,
                      })}
                    </Suspense>
                  );
                })() || (modalIsMusicQuiz ? (
                  /* ========== MUSIC QUIZ SETTINGS ========== */
                  <div className="space-y-4">
                    <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                      <Music className="h-4 w-4 text-violet-500" /> 玩法與猜歌設定
                    </h4>

                    {/* Mode Switcher: Playlist vs Versus */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                        <span>遊戲模式</span>
                        <span className="rounded-lg bg-violet-100 px-2 py-0.5 text-[11px] font-extrabold text-violet-700">
                          {modalMusicMode === 'versus' ? '🎤 互相出題' : '📚 題庫出題'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!isHost}
                          onClick={() => {
                            sfx.click();
                            handleUpdateMusicSettings({ mode: 'playlist' });
                          }}
                          className={`flex flex-col items-start gap-0.5 rounded-2xl border p-2.5 text-left transition ${
                            modalMusicMode === 'playlist'
                              ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                              : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:cursor-not-allowed disabled:opacity-55'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 text-xs font-black">
                            <Music className="h-3.5 w-3.5" /> 題庫出題
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              modalMusicMode === 'playlist'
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
                            handleUpdateMusicSettings({
                              mode: 'versus',
                              targetScore: modalMusicSettings.targetScore || 3000,
                              pickTimeLimitSec:
                                modalMusicSettings.pickTimeLimitSec || 45,
                            });
                          }}
                          className={`flex flex-col items-start gap-0.5 rounded-2xl border p-2.5 text-left transition ${
                            modalMusicMode === 'versus'
                              ? 'border-violet-700 bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-sm'
                              : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:cursor-not-allowed disabled:opacity-55'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 text-xs font-black">
                            <Mic2 className="h-3.5 w-3.5" /> 互相出題
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              modalMusicMode === 'versus'
                                ? 'text-violet-100'
                                : 'text-stone-400'
                            }`}
                          >
                            輪流挑歌・達標結算
                          </span>
                        </button>
                      </div>
                    </div>

                    {modalMusicMode === 'versus' ? (
                      /* ---- Versus Mode Settings ---- */
                      <>
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                            <span className="inline-flex items-center gap-1">
                              <Target className="h-3.5 w-3.5 text-violet-500" />{' '}
                              結算目標分數
                            </span>
                            <span className="rounded-lg bg-violet-100 px-2 py-0.5 font-black text-violet-700 tabular-nums">
                              {modalTargetScore.toLocaleString()} 分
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
                                  handleUpdateMusicSettings({
                                    targetScore: pts,
                                  });
                                }}
                                className={`rounded-xl py-2 text-[11px] font-extrabold tabular-nums transition ${
                                  modalTargetScore === pts
                                    ? 'bg-stone-900 text-white'
                                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50'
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
                              {modalMusicSettings.timeLimitSec || 30} 秒
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[15, 20, 30].map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  handleUpdateMusicSettings({
                                    timeLimitSec: sec,
                                  })
                                }
                                className={`rounded-xl py-2 text-xs font-extrabold transition ${
                                  (modalMusicSettings.timeLimitSec || 30) === sec
                                    ? 'bg-stone-900 text-white'
                                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50'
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
                              {modalPickTimeLimitSec} 秒
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[30, 45, 60].map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  handleUpdateMusicSettings({
                                    pickTimeLimitSec: sec,
                                  })
                                }
                                className={`rounded-xl py-2 text-xs font-extrabold transition ${
                                  modalPickTimeLimitSec === sec
                                    ? 'bg-stone-900 text-white'
                                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50'
                                }`}
                              >
                                {sec}s
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                            <span>揭曉後切換下一輪</span>
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-black ${
                                (modalMusicSettings.autoNextRound ?? true)
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-stone-100 text-stone-600'
                              }`}
                            >
                              {(modalMusicSettings.autoNextRound ?? true)
                                ? '3 秒自動'
                                : '房主手動'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {[
                              { val: true, label: '自動切換（3 秒）' },
                              { val: false, label: '手動按下一步' },
                            ].map((opt) => (
                              <button
                                key={String(opt.val)}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  handleUpdateMusicSettings({
                                    autoNextRound: opt.val,
                                  })
                                }
                                className={`rounded-xl py-2 text-xs font-extrabold transition ${
                                  (modalMusicSettings.autoNextRound ?? true) ===
                                  opt.val
                                    ? 'bg-stone-900 text-white'
                                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50'
                                }`}
                              >
                                {opt.label}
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
                                {modalTargetScore.toLocaleString()} 分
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
                              🎵 {modalMusicSettings.playlistName || '華語金曲'}（
                              {modalMaxMusicCount} 首）
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {PRESET_PLAYLISTS.map((p) => {
                              const isSelected =
                                modalMusicSettings.playlistId === p.id;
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
                                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:cursor-not-allowed disabled:opacity-55'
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
                                  <span
                                    className={`text-[10px] tabular-nums ${
                                      isSelected ? 'text-stone-300' : 'text-stone-400'
                                    }`}
                                  >
                                    {isLoadingThis && playlistProgress
                                      ? `${playlistProgress.loaded}/${playlistProgress.total}`
                                      : `${p.seedQueries.length}首`}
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
                                modalMusicSettings.playlistId === CUSTOM_PLAYLIST_ID
                                  ? 'border-stone-900 bg-stone-900 text-white'
                                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:cursor-not-allowed disabled:opacity-55'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <span>🔍</span>
                                <span>自訂歌單</span>
                              </span>
                              <span
                                className={`text-[10px] ${
                                  modalMusicSettings.playlistId === CUSTOM_PLAYLIST_ID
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
                          {isHost &&
                            (savedCustomPlaylistCount > 0 ||
                              modalMusicSettings.playlistId === CUSTOM_PLAYLIST_ID) && (
                              <button
                                type="button"
                                disabled={loadingPlaylistId !== null}
                                onClick={() => {
                                  sfx.click();
                                  const saved = loadSavedCustomPlaylist();
                                  if (saved.length > 0 && (!draftMusicTracks || draftMusicTracks.length === 0)) {
                                    setDraftMusicTracks(saved);
                                  }
                                  setPlaylistModalOpen(true);
                                }}
                                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-extrabold text-violet-800 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>
                                  編輯自訂歌單（搜歌／增刪／匯入）
                                </span>
                              </button>
                            )}
                          {loadingPlaylistId && playlistProgress && (
                            <div className="mt-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-[11px] font-bold text-violet-800">
                              <div className="mb-1 flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  正在載入歌曲庫...
                                </span>
                                <span className="tabular-nums">
                                  {playlistProgress.loaded}/{playlistProgress.total}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-violet-200/70">
                                <div
                                  className="h-full rounded-full bg-violet-600 transition-all duration-200"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.round(
                                        (playlistProgress.loaded /
                                          Math.max(1, playlistProgress.total)) *
                                          100
                                      )
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        {modalMaxMusicCount > 0 && (
                          <div>
                            <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                              <span>猜歌曲數</span>
                              <span className="rounded-lg bg-violet-100 px-2 py-0.5 font-black text-violet-700 tabular-nums">
                                {Math.min(
                                  modalMusicSettings.roundCount || 10,
                                  modalMaxMusicCount
                                )}{' '}
                                首
                              </span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={modalMaxMusicCount}
                              value={Math.min(
                                modalMusicSettings.roundCount || 10,
                                modalMaxMusicCount
                              )}
                              disabled={!isHost}
                              onChange={(e) =>
                                handleUpdateMusicSettings({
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
                              {modalMusicSettings.timeLimitSec || 30} 秒
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[15, 20, 30].map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  handleUpdateMusicSettings({
                                    timeLimitSec: sec,
                                  })
                                }
                                className={`rounded-xl py-2 text-xs font-extrabold transition ${
                                  (modalMusicSettings.timeLimitSec || 30) === sec
                                    ? 'bg-stone-900 text-white'
                                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50'
                                }`}
                              >
                                {sec}s
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                            <span>揭曉後切換下一首</span>
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-black ${
                                (modalMusicSettings.autoNextRound ?? true)
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-stone-100 text-stone-600'
                              }`}
                            >
                              {(modalMusicSettings.autoNextRound ?? true)
                                ? '3 秒自動'
                                : '房主手動'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {[
                              { val: true, label: '自動切換（3 秒）' },
                              { val: false, label: '手動按下一步' },
                            ].map((opt) => (
                              <button
                                key={String(opt.val)}
                                type="button"
                                disabled={!isHost}
                                onClick={() =>
                                  handleUpdateMusicSettings({
                                    autoNextRound: opt.val,
                                  })
                                }
                                className={`rounded-xl py-2 text-xs font-extrabold transition ${
                                  (modalMusicSettings.autoNextRound ?? true) ===
                                  opt.val
                                    ? 'bg-stone-900 text-white'
                                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-3 text-xs leading-relaxed text-stone-600">
                          <strong className="text-stone-900">計分規則：</strong>
                          猜中得 <strong>200</strong> 基本分＋最多 <strong>600</strong>{' '}
                          速度加分（越早越賺）＋前 4 名搶答加分{' '}
                          <strong>+200 / +120 / +60 / +25</strong>（最高{' '}
                          <strong>1,000</strong> 分/首）。
                        </div>

                        {isHost && (
                          <button
                            type="button"
                            onClick={() => setPlaylistModalOpen(true)}
                            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-4 py-2.5 text-xs font-extrabold text-violet-800 transition hover:border-violet-400 hover:bg-violet-50/60"
                          >
                            <Search className="h-3.5 w-3.5 text-violet-600" />
                            線上搜歌 / 編輯歌單（目前 {modalMaxMusicCount} 首）
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  /* ========== QUICK QUIZ SETTINGS ========== */
                  <div className="space-y-4">
                    <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                      <SlidersHorizontal className="h-4 w-4 text-rose-500" /> 題庫與遊戲設定
                    </h4>

                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold text-stone-700">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5 text-rose-500" /> 題庫範圍（可複選）
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isHost && (
                            <button
                              type="button"
                              onClick={handleSelectAllBanks}
                              className="cursor-pointer rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-extrabold text-stone-600 transition hover:bg-stone-200"
                            >
                              全選
                            </button>
                          )}
                          <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-extrabold text-stone-700">
                            {modalBankLabel}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {banks.map((bank) => {
                          const isSelected = modalBankIds.includes(bank.id);
                          const isOnlyOneLeft =
                            isSelected && modalBankIds.length === 1;
                          return (
                            <button
                              key={bank.id}
                              type="button"
                              disabled={!isHost || isOnlyOneLeft}
                              onClick={() => handleToggleBank(bank.id)}
                              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                                isSelected
                                  ? 'border-stone-900 bg-stone-900 text-white'
                                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-rose-300 hover:bg-rose-50/40 disabled:cursor-not-allowed disabled:opacity-55'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-black ${
                                    isSelected
                                      ? 'border-rose-400 bg-rose-500 text-white'
                                      : 'border-stone-300 bg-white text-transparent'
                                  }`}
                                >
                                  ✓
                                </span>
                                <span>{bank.icon}</span>
                                <span>{bank.name}</span>
                              </span>
                              <span
                                className={`text-[10px] ${
                                  isSelected ? 'text-stone-300' : 'text-stone-400'
                                }`}
                              >
                                {QUESTION_BANK_META_MAP.get(bank.id)?.totalCount ?? bank.questions.length}題
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {isHost &&
                        pcshQuestions.length === 0 &&
                        (sharedBankStatus === 'error' ||
                          sharedBankStatus === 'empty') && (
                          <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                            {sharedBankStatus === 'error'
                              ? '⚠️ 暫時無法載入「板橋高中」題庫（請確認已部署最新版 database.rules.json 讀取權限）。'
                              : 'ℹ️ 「板橋高中」題庫目前尚未建立題目。'}
                          </p>
                        )}

                      {isHost && hasSecretBankAccess && (
                        <button
                          type="button"
                          onClick={handleToggleSecretBank}
                          className={`mt-2 flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                            modalSecretEnabled
                              ? 'border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-300'
                              : 'border-dashed border-stone-300 bg-stone-50 text-stone-600 hover:border-amber-400'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-black ${
                                modalSecretEnabled
                                  ? 'border-amber-500 bg-amber-500 text-white'
                                  : 'border-stone-300 bg-white text-transparent'
                              }`}
                            >
                              ✓
                            </span>
                            <Lock className="h-3.5 w-3.5" />
                            <span>秘密題庫（僅管理員可見・優先必出）</span>
                          </span>
                          <span className="text-[10px] font-black tabular-nums">
                            {secretCount}題
                          </span>
                        </button>
                      )}
                      {isHost && modalSecretEnabled && (
                        <p className="mt-1 text-[10px] font-bold text-amber-700">
                          秘密題庫題目會優先全部納入（隨機穿插），不足的題數才從上方勾選的題庫隨機補足。
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold text-stone-700">
                        <span className="inline-flex items-center gap-1">
                          <Target className="h-3.5 w-3.5 text-rose-500" /> 難易度範圍（可複選）
                        </span>
                        <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-extrabold text-stone-700">
                          {modalDifficultyLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ALL_QUIZ_DIFFICULTIES.map((diff) => {
                          const meta = QUIZ_DIFFICULTY_META[diff];
                          const isSelected = modalDifficulties.includes(diff);
                          const isOnlyOneLeft =
                            isSelected && modalDifficulties.length === 1;
                          const diffCount = modalDifficultyCounts[diff];
                          return (
                            <button
                              key={diff}
                              type="button"
                              disabled={!isHost || isOnlyOneLeft}
                              onClick={() => handleToggleDifficulty(diff)}
                              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-bold transition ${
                                isSelected
                                  ? meta.activeCls
                                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-rose-300 hover:bg-rose-50/40 disabled:cursor-not-allowed disabled:opacity-55'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[9px] font-black ${
                                    isSelected
                                      ? meta.checkCls
                                      : 'border-stone-300 bg-white text-transparent'
                                  }`}
                                >
                                  ✓
                                </span>
                                <span>{meta.label}</span>
                              </span>
                              <span
                                className={`mt-0.5 text-[10px] font-bold tabular-nums ${
                                  isSelected ? 'text-white/85' : 'text-stone-400'
                                }`}
                              >
                                {diffCount}題
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                        <span>總題數（上限 {modalMaxQuestionCount} 題）</span>
                        <span className="rounded-lg bg-rose-100 px-2 py-0.5 font-black text-rose-700 tabular-nums">
                          {Math.min(
                            modalQuizSettings.questionCount,
                            modalMaxQuestionCount
                          )}{' '}
                          題
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={modalMaxQuestionCount}
                        value={Math.min(
                          modalQuizSettings.questionCount,
                          modalMaxQuestionCount
                        )}
                        disabled={!isHost}
                        onChange={(e) =>
                          handleUpdateQuizSettings({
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
                          {modalQuizSettings.timeLimitSec} 秒
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[15, 20, 30, 45].map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            disabled={!isHost}
                            onClick={() =>
                              handleUpdateQuizSettings({ timeLimitSec: sec })
                            }
                            className={`rounded-xl py-2 text-xs font-extrabold transition ${
                              modalQuizSettings.timeLimitSec === sec
                                ? 'bg-stone-900 text-white'
                                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50'
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                        <span>揭曉後切換下一題</span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-black ${
                            (modalQuizSettings.autoNextRound ?? true)
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {(modalQuizSettings.autoNextRound ?? true)
                            ? '3 秒自動'
                            : '房主手動'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { val: true, label: '自動切換（3 秒）' },
                          { val: false, label: '手動按下一步' },
                        ].map((opt) => (
                          <button
                            key={String(opt.val)}
                            type="button"
                            disabled={!isHost}
                            onClick={() =>
                              handleUpdateQuizSettings({
                                autoNextRound: opt.val,
                              })
                            }
                            className={`rounded-xl py-2 text-xs font-extrabold transition ${
                              (modalQuizSettings.autoNextRound ?? true) ===
                              opt.val
                                ? 'bg-stone-900 text-white'
                                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-stone-100 bg-stone-50 p-3 text-xs leading-relaxed text-stone-600">
                      <strong className="text-stone-900">計分規則：</strong>
                      答對獲得 <strong>200</strong> 基本分＋最多 <strong>600</strong>{' '}
                      速度加分（前段差距更大）＋前 4 名搶答加分{' '}
                      <strong>+200 / +120 / +60 / +25</strong>（最高{' '}
                      <strong>1,000</strong> 分/題）。
                    </div>
                  </div>
                ))}
              </div>

              {/* Modal Footer */}
              <div className="border-t border-stone-100 bg-stone-50/80 px-5 py-3.5">
                {isHost ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={handleCloseArcade}
                      className="cursor-pointer rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-extrabold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      disabled={savingSettings || loadingPlaylistId !== null}
                      onClick={() => void handleApplyArcadeSettings()}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-black text-white transition active:scale-[0.99] disabled:opacity-60 ${
                        hasDraftChanges
                          ? 'bg-gradient-to-r from-rose-500 to-amber-500 shadow-md shadow-rose-200 hover:brightness-105'
                          : 'bg-stone-900 hover:bg-stone-800'
                      }`}
                    >
                      {savingSettings ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          套用中...
                        </>
                      ) : hasDraftChanges ? (
                        '確認套用設定'
                      ) : (
                        '關閉'
                      )}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleCloseArcade}
                    className="w-full cursor-pointer rounded-2xl bg-stone-900 px-4 py-2.5 text-sm font-black text-white transition hover:bg-stone-800 active:scale-[0.99]"
                  >
                    關閉
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {modalIsMusicQuiz && playlistModalOpen && (
        <Suspense fallback={null}>
          <LazyPlaylistEditorModal
            open={playlistModalOpen}
            playlistName={modalMusicSettings.playlistName}
            tracks={modalMusicTracks}
            onClose={() => setPlaylistModalOpen(false)}
            onSave={(tracks) => handleSaveCustomPlaylist(tracks)}
          />
        </Suspense>
      )}
      <WardrobeModal
        open={wardrobeOpen}
        me={me}
        players={players}
        maxPlayers={maxPlayers}
        currentUserId={currentUserId}
        showRareOutfits={isNewYear}
        onSelectColor={(colorId) => void handleSelectColor(colorId)}
        onSelectHat={(hatId) => void handleSelectHat(hatId)}
        onSelectOutfit={(outfitId) =>
          void adapter.updatePlayer(room.meta.code, currentUserId, {
            nyOutfit: outfitId,
          })
        }
        onClose={() => void handleCloseWardrobe()}
      />

      <LeaveConfirmModal
        open={leaveConfirmOpen}
        isLeaving={isLeaving}
        roomCode={room.meta.code}
        realPlayersCount={realPlayersCount}
        otherRealPlayersCount={otherRealPlayersCount}
        isHost={isHost}
        onCancel={() => setLeaveConfirmOpen(false)}
        onConfirm={() => void handleConfirmLeave()}
      />

      <KickConfirmModal
        kickTarget={activeKickTarget}
        isKicking={isKicking}
        onCancel={() => setKickTarget(null)}
        onConfirm={() => void handleConfirmKick()}
      />
    </div>
  );
};
