import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  FlaskConical,
  Loader2,
  Lock,
  LogOut,
  Palette,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DEFAULT_PLAYLIST_ID,
  loadPresetPlaylist,
  PRESET_PLAYLISTS,
} from '../games/music-quiz/itunesApi';
import type { MusicQuizSettings } from '../games/music-quiz/types';
import {
  buildMultiBankQuestionIds,
  DEFAULT_BANK_ID,
  ensureQuestionBanksLoaded,
  formatSelectedBankNames,
} from '../games/quick-quiz/questionBanks';
import type { QuizQuestion, QuizSettings } from '../games/quick-quiz/types';
import { AdminNyStreamsPanel } from './AdminNyStreamsPanel';
import { AdminTestRoomCard } from './AdminTestRoomCard';
import { AdminThemePanel } from './AdminThemePanel';
import { CrewmateBadge } from './CrewmateAvatar';
import { RoomStageShell } from './RoomStageShell';
import { SecretBankPanel } from './SecretBankPanel';
import {
  closeAdminHistoryEntries,
  createAdminRoomAdapter,
  deleteAdminGameHistory,
  fetchAdminActiveRooms,
  fetchAdminGameHistoryPage,
  forceDeleteAdminRoom,
  fetchAdminMaintenance,
  fetchAdminNyStreams,
  fetchAdminTheme,
  fetchSecretBank,
  HISTORY_PAGE_SIZE,
  isAdminFirebaseConfigured,
  isStaleActiveRoom,
  saveAdminMaintenance,
  saveAdminNyStreams,
  saveAdminTheme,
  saveSecretBank,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeAdminAuth,
  type HistoryPageCursor,
  type SecretBankData,
} from '../platform/adminService';
import {
  closeLocalGameHistoryEntries,
  deleteLocalGameHistory,
  loadLocalGameHistory,
} from '../platform/adapters/localAdapter';
import {
  createDefaultDrawGuessSettings,
  createDefaultNinjaSettings,
  createDefaultTakeFiveSettings,
  createDefaultTimeBombSettings,
  createDefaultWerewolfSettings,
} from '../platform/defaultGameSettings';
import { getGameMeta } from '../platform/gameRegistry';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  subscribeMaintenanceMode,
  type MaintenanceConfig,
} from '../platform/maintenance';
import {
  subscribeNyStreams,
  type NyStreamChannel,
  type NyStreamsConfig,
} from '../platform/nyStreams';
import { getRoomAdapter } from '../platform/roomService';
import { pickSeatForPlayer, randomFloorSpot } from '../platform/roomGeometry';
import {
  applyDocumentTheme,
  DEFAULT_THEME_ID,
  getThemeMeta,
  NEWYEAR_ROOM_CODE,
  normalizeThemeId,
  subscribeGlobalTheme,
  type AppThemeId,
} from '../platform/theme';
import type {
  GameHistoryEntry,
  PlayerState,
  RoomAdapter,
  RoomData,
  RoomStatus,
} from '../platform/types';
import {
  formatScore,
  generateId,
  pickRandomUnusedColor,
} from '../platform/utils';
import { APP_VERSION } from '../platform/version';

const TEST_BOT_NAMES = [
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

function formatDateTime(ts?: number | null): string {
  if (!ts || !Number.isFinite(ts)) return '—';
  return new Date(ts).toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function formatDuration(start?: number | null, end?: number | null): string {
  if (!start || !end || end < start) return '—';
  const totalSec = Math.round((end - start) / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m > 0 ? `${m} 分 ${s} 秒` : `${s} 秒`;
}

function getStatusBadge(status: RoomStatus): { label: string; className: string } {
  if (status === 'finished') {
    return {
      label: '已結算',
      className: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200',
    };
  }
  if (status === 'playing') {
    return {
      label: '進行中',
      className: 'bg-amber-100 text-amber-800 ring-1 ring-amber-200',
    };
  }
  return {
    label: '等待中',
    className: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200',
  };
}

function summarizeSettings(entry: GameHistoryEntry): string[] {
  const s = entry.settings || {};
  const parts: string[] = [];
  if (entry.gameId === 'music-quiz') {
    const mode = s.mode === 'versus' ? '互相出題' : '題庫出題';
    parts.push(`模式：${mode}`);
    if (s.mode === 'versus') {
      if (s.targetScore != null) parts.push(`目標：${Number(s.targetScore).toLocaleString()} 分`);
      if (s.pickTimeLimitSec != null) parts.push(`挑歌：${s.pickTimeLimitSec}s`);
    } else {
      if (s.playlistName) parts.push(`歌單：${String(s.playlistName)}`);
      if (s.roundCount != null) parts.push(`曲數：${s.roundCount} 首`);
    }
    if (s.timeLimitSec != null) parts.push(`作答：${s.timeLimitSec}s`);
  } else {
    if (s.bankName || s.bankId) {
      parts.push(`題庫：${String(s.bankName || s.bankId)}`);
    }
    if (s.questionCount != null) parts.push(`題數：${s.questionCount} 題`);
    if (s.timeLimitSec != null) parts.push(`作答：${s.timeLimitSec}s`);
  }
  if (s.autoNextRound !== undefined) {
    parts.push(s.autoNextRound ? '自動下一題：開（3s）' : '自動下一題：手動');
  }
  return parts;
}

export const AdminView: React.FC = () => {
  const firebaseConfigured = isAdminFirebaseConfigured();
  const [authReady, setAuthReady] = useState(!firebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [historyLoading, setHistoryLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [activeRooms, setActiveRooms] = useState<GameHistoryEntry[]>([]);
  const [pagesCache, setPagesCache] = useState<Record<number, GameHistoryEntry[]>>({});
  const [pageCursors, setPageCursors] = useState<Record<number, HistoryPageCursor | null>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMorePages, setHasMorePages] = useState(false);
  const [localTotalPages, setLocalTotalPages] = useState(1);
  const [openingTestRoom, setOpeningTestRoom] = useState(false);

  const [activeTab, setActiveTab] = useState<'history' | 'secret' | 'theme'>('history');
  const [appTheme, setAppTheme] = useState<AppThemeId>(DEFAULT_THEME_ID);
  const [themeSaving, setThemeSaving] = useState(false);
  const [themeSavedNotice, setThemeSavedNotice] = useState(false);
  const [themeError, setThemeError] = useState('');
  const [maintenance, setMaintenance] = useState<MaintenanceConfig>({
    enabled: false,
    message: DEFAULT_MAINTENANCE_MESSAGE,
    updatedAt: 0,
  });
  const [maintenanceSaving, setMaintenanceSaving] = useState(false);
  const [maintenanceSavedNotice, setMaintenanceSavedNotice] = useState(false);
  const [maintenanceError, setMaintenanceError] = useState('');
  const [nyStreams, setNyStreams] = useState<NyStreamsConfig>({
    channels: [],
    updatedAt: 0,
  });
  const [nyStreamsSaving, setNyStreamsSaving] = useState(false);
  const [nyStreamsSavedNotice, setNyStreamsSavedNotice] = useState(false);
  const [nyStreamsError, setNyStreamsError] = useState('');
  const [secretBank, setSecretBank] = useState<SecretBankData>({
    name: '秘密題庫',
    updatedAt: 0,
    questions: [],
  });
  const [secretLoaded, setSecretLoaded] = useState(false);
  const [secretLoading, setSecretLoading] = useState(false);
  const [secretSaving, setSecretSaving] = useState(false);
  const [secretError, setSecretError] = useState('');
  const [openingRoom, setOpeningRoom] = useState(false);
  const [hostedAdapter, setHostedAdapter] = useState<RoomAdapter | null>(null);
  const [hostedRoom, setHostedRoom] = useState<RoomData | null>(null);
  const [hostedUserId, setHostedUserId] = useState<string>('');
  const [secretBankEnabled, setSecretBankEnabled] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [gameFilter, setGameFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cleaningStale, setCleaningStale] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const entries = useMemo(() => pagesCache[currentPage] || [], [pagesCache, currentPage]);

  const loadLocalPaginated = useCallback((targetPage: number) => {
    const all = loadLocalGameHistory();
    const actives = all
      .filter((e) => e.status === 'playing' || e.status === 'waiting')
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'playing' ? -1 : 1;
        return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
      });
    const totalPages = Math.max(1, Math.ceil(all.length / HISTORY_PAGE_SIZE));
    const safePage = Math.max(1, Math.min(targetPage, totalPages));
    const cache: Record<number, GameHistoryEntry[]> = {};
    for (let p = 1; p <= totalPages; p++) {
      cache[p] = all.slice((p - 1) * HISTORY_PAGE_SIZE, p * HISTORY_PAGE_SIZE);
    }
    setActiveRooms(actives);
    setPagesCache(cache);
    setLocalTotalPages(totalPages);
    setCurrentPage(safePage);
    setHasMorePages(safePage < totalPages);
    setAccessDenied(false);
    setFetchError('');
  }, []);

  const loadHistory = useCallback(async () => {
    if (!firebaseConfigured) {
      loadLocalPaginated(1);
      return;
    }
    setHistoryLoading(true);
    setFetchError('');
    setAccessDenied(false);
    const [activeRes, pageRes] = await Promise.all([
      fetchAdminActiveRooms(),
      fetchAdminGameHistoryPage({ pageSize: HISTORY_PAGE_SIZE, cursor: null }),
    ]);
    setHistoryLoading(false);
    if (!pageRes.ok) {
      setActiveRooms([]);
      setPagesCache({});
      setPageCursors({});
      setCurrentPage(1);
      setHasMorePages(false);
      if (pageRes.reason === 'denied') setAccessDenied(true);
      setFetchError(pageRes.message);
      return;
    }
    if (!activeRes.ok) {
      if (activeRes.reason === 'denied') {
        setAccessDenied(true);
        setFetchError(activeRes.message);
      }
      setActiveRooms([]);
    } else {
      setActiveRooms(activeRes.entries);
    }
    setPagesCache({ 1: pageRes.entries });
    setPageCursors({ 2: pageRes.nextCursor });
    setCurrentPage(1);
    setHasMorePages(pageRes.hasMore);
  }, [firebaseConfigured, loadLocalPaginated]);

  const handleChangePage = useCallback(
    async (targetPage: number) => {
      if (targetPage < 1 || targetPage === currentPage) return;
      if (!firebaseConfigured) {
        if (targetPage <= localTotalPages) {
          setCurrentPage(targetPage);
          setHasMorePages(targetPage < localTotalPages);
          setExpandedId(null);
        }
        return;
      }
      if (pagesCache[targetPage]) {
        setCurrentPage(targetPage);
        setExpandedId(null);
        return;
      }
      const cursor = pageCursors[targetPage];
      if (!cursor) return;
      setHistoryLoading(true);
      setFetchError('');
      const res = await fetchAdminGameHistoryPage({
        pageSize: HISTORY_PAGE_SIZE,
        cursor,
      });
      setHistoryLoading(false);
      if (!res.ok) {
        if (res.reason === 'denied') setAccessDenied(true);
        setFetchError(res.message);
        return;
      }
      setPagesCache((prev) => ({ ...prev, [targetPage]: res.entries }));
      setPageCursors((prev) => ({ ...prev, [targetPage + 1]: res.nextCursor }));
      setHasMorePages(res.hasMore);
      setCurrentPage(targetPage);
      setExpandedId(null);
    },
    [currentPage, firebaseConfigured, localTotalPages, pagesCache, pageCursors]
  );

  const loadSecretBankData = useCallback(async () => {
    if (!firebaseConfigured) return;
    setSecretLoading(true);
    setSecretError('');
    const res = await fetchSecretBank();
    setSecretLoading(false);
    if (res.ok) {
      setSecretBank(res.bank);
      setSecretLoaded(true);
    } else if (res.reason === 'denied') {
      setAccessDenied(true);
      setSecretError(res.message);
    } else {
      setSecretError(res.message);
    }
  }, [firebaseConfigured]);

  useEffect(() => {
    if (!firebaseConfigured) {
      loadLocalPaginated(1);
      return;
    }
    return subscribeAdminAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadHistory();
      } else {
        setActiveRooms([]);
        setPagesCache({});
        setPageCursors({});
        setCurrentPage(1);
        setHasMorePages(false);
        setSecretLoaded(false);
        setHostedRoom(null);
        setHostedAdapter(null);
        setHostedUserId('');
        setAccessDenied(false);
        setFetchError('');
        setSecretError('');
      }
    });
  }, [firebaseConfigured, loadHistory, loadLocalPaginated]);

  useEffect(() => {
    if (activeTab === 'secret' && firebaseConfigured && user && !accessDenied && !secretLoaded && !secretLoading) {
      void loadSecretBankData();
    }
  }, [activeTab, firebaseConfigured, user, accessDenied, secretLoaded, secretLoading, loadSecretBankData]);

  useEffect(() => {
    return subscribeGlobalTheme(setAppTheme);
  }, []);

  useEffect(() => {
    return subscribeMaintenanceMode(setMaintenance);
  }, []);

  useEffect(() => {
    return subscribeNyStreams(setNyStreams);
  }, []);

  useEffect(() => {
    if (activeTab === 'theme' && firebaseConfigured && user && !accessDenied) {
      void fetchAdminTheme()
        .then((next) => setAppTheme(next))
        .catch(() => {});
      void fetchAdminMaintenance()
        .then((next) => setMaintenance(next))
        .catch(() => {});
      void fetchAdminNyStreams()
        .then((next) => setNyStreams(next))
        .catch(() => {});
    }
  }, [activeTab, firebaseConfigured, user, accessDenied]);

  const handleSaveNyStreams = async (
    channels: NyStreamChannel[],
    embedHost: NyStreamsConfig['embedHost'] = 'nocookie'
  ) => {
    setNyStreamsSaving(true);
    setNyStreamsError('');
    setNyStreamsSavedNotice(false);
    try {
      const saved = await saveAdminNyStreams(channels, embedHost);
      setNyStreams(saved);
      setNyStreamsSavedNotice(true);
      window.setTimeout(() => setNyStreamsSavedNotice(false), 2200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg.toLowerCase().includes('permission_denied')) {
        setNyStreamsError('無權限寫入 appConfig/nyStreams，請確認 Firebase 安全規則已更新且登入帳號正確。');
      } else {
        setNyStreamsError(msg || '儲存跨年直播頻道失敗');
      }
    } finally {
      setNyStreamsSaving(false);
    }
  };

  const handleSaveMaintenance = async (enabled: boolean, message: string) => {
    setMaintenanceSaving(true);
    setMaintenanceError('');
    setMaintenanceSavedNotice(false);
    try {
      const saved = await saveAdminMaintenance(enabled, message);
      setMaintenance(saved);
      setMaintenanceSavedNotice(true);
      window.setTimeout(() => setMaintenanceSavedNotice(false), 2200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg.toLowerCase().includes('permission_denied')) {
        setMaintenanceError('無權限寫入 appConfig/maintenance，請確認 Firebase 安全規則已更新且登入帳號正確。');
      } else {
        setMaintenanceError(msg || '儲存維修設定失敗');
      }
    } finally {
      setMaintenanceSaving(false);
    }
  };

  const handleSelectTheme = async (nextTheme: AppThemeId) => {
    setThemeSaving(true);
    setThemeError('');
    setThemeSavedNotice(false);
    try {
      const saved = await saveAdminTheme(nextTheme);
      setAppTheme(saved);
      setThemeSavedNotice(true);
      window.setTimeout(() => setThemeSavedNotice(false), 2200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg.toLowerCase().includes('permission_denied')) {
        setThemeError('無權限寫入 appConfig/theme，請確認 Firebase 安全規則已更新且登入帳號正確。');
      } else {
        setThemeError(msg || '儲存佈景主題失敗');
      }
    } finally {
      setThemeSaving(false);
    }
  };

  // Subscribe to active admin-hosted secret room
  const hostedRoomCode = hostedRoom?.meta?.code || null;
  useEffect(() => {
    if (!hostedAdapter || !hostedRoomCode) return;
    const unsub = hostedAdapter.subscribeRoom(hostedRoomCode, (nextRoom) => {
      if (!nextRoom) {
        hostedAdapter.clearLocalPresence?.();
        setHostedRoom(null);
        setHostedAdapter(null);
        setHostedUserId('');
        return;
      }
      setHostedRoom(nextRoom);
    });
    return () => unsub();
  }, [hostedAdapter, hostedRoomCode]);

  const hostedThemeOverride = hostedRoom?.meta.theme
    ? normalizeThemeId(hostedRoom.meta.theme)
    : null;
  useEffect(() => {
    applyDocumentTheme(hostedThemeOverride ?? appTheme);
  }, [hostedThemeOverride, appTheme]);

  const handleSaveSecretBank = async (name: string, questions: QuizQuestion[]) => {
    setSecretSaving(true);
    setSecretError('');
    try {
      const saved = await saveSecretBank(name, questions);
      setSecretBank(saved);
      setSecretLoaded(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '儲存秘密題庫失敗';
      setSecretError(msg);
      throw err;
    } finally {
      setSecretSaving(false);
    }
  };

  const handleOpenSecretRoom = async (opts: {
    hostName: string;
    maxPlayers: number;
    includeSecret: boolean;
    questions: QuizQuestion[];
  }) => {
    const adminAdapter = createAdminRoomAdapter();
    if (!adminAdapter || !user) {
      setSecretError('尚未完成管理員 Google 驗證');
      return;
    }
    setOpeningRoom(true);
    setSecretError('');
    try {
      const profile = await adminAdapter.ensureUser({ name: opts.hostName });
      const publicBankIds = [DEFAULT_BANK_ID];
      await ensureQuestionBanksLoaded(publicBankIds);
      const publicQuestionIds = buildMultiBankQuestionIds(publicBankIds, null);
      const totalAvailable = publicQuestionIds.length;
      const initialSettings: QuizSettings = {
        bankId: DEFAULT_BANK_ID,
        bankIds: publicBankIds,
        bankName: formatSelectedBankNames(publicBankIds),
        questionCount: Math.min(10, Math.max(1, totalAvailable)),
        totalAvailable,
        timeLimitSec: 30,
        questionIds: [], // populated freshly on game start
        autoRevealWhenAllAnswered: true,
        autoNextRound: true,
      };
      const created = await adminAdapter.createRoom(
        'quick-quiz',
        profile,
        initialSettings as unknown as Record<string, unknown>,
        opts.maxPlayers,
        {
          strictHost: true,
          ...(appTheme === 'newyear' ? { fixedCode: NEWYEAR_ROOM_CODE } : {}),
        }
      );
      setSecretBankEnabled(opts.includeSecret && opts.questions.length > 0);
      setHostedUserId(profile.id);
      setHostedAdapter(adminAdapter);
      setHostedRoom(created);
    } catch (err) {
      setSecretError(err instanceof Error ? err.message : '建立秘密房間失敗');
    } finally {
      setOpeningRoom(false);
    }
  };

  const handleOpenTestRoom = async (opts: {
    gameId: string;
    hostName: string;
    maxPlayers: number;
    botCount: number;
    theme: AppThemeId;
  }) => {
    const targetAdapter = firebaseConfigured ? createAdminRoomAdapter() : getRoomAdapter();
    if (!targetAdapter) {
      setSecretError('無法建立測試房間連線');
      return;
    }
    if (firebaseConfigured && !user) {
      setSecretError('尚未完成管理員 Google 驗證');
      return;
    }
    setOpeningTestRoom(true);
    setSecretError('');
    try {
      const profile = await targetAdapter.ensureUser({ name: opts.hostName });
      let initialSettings: Record<string, unknown>;
      if (opts.gameId === 'music-quiz') {
        const preset =
          PRESET_PLAYLISTS.find((p) => p.id === DEFAULT_PLAYLIST_ID) ||
          PRESET_PLAYLISTS[0];
        const tracks = await loadPresetPlaylist(preset.id).catch(() => []);
        const musicSettings: MusicQuizSettings = {
          mode: 'playlist',
          playlistId: preset.id,
          playlistName: preset.name,
          roundCount: Math.min(10, Math.max(1, tracks.length || 10)),
          totalAvailable: tracks.length,
          timeLimitSec: 30,
          trackIds: tracks.map((t) => t.id),
          playlistVersion: Date.now(),
          targetScore: 3000,
          pickTimeLimitSec: 45,
          autoRevealWhenAllSolved: true,
          autoNextRound: true,
        };
        initialSettings = musicSettings as unknown as Record<string, unknown>;
      } else if (opts.gameId === 'time-bomb') {
        initialSettings = createDefaultTimeBombSettings() as unknown as Record<string, unknown>;
      } else if (opts.gameId === 'night-of-the-ninja') {
        initialSettings = createDefaultNinjaSettings() as unknown as Record<string, unknown>;
      } else if (opts.gameId === 'draw-and-guess') {
        initialSettings = createDefaultDrawGuessSettings() as unknown as Record<string, unknown>;
      } else if (opts.gameId === 'one-night-werewolf') {
        initialSettings = createDefaultWerewolfSettings() as unknown as Record<string, unknown>;
      } else if (opts.gameId === 'take-five') {
        initialSettings = createDefaultTakeFiveSettings() as unknown as Record<string, unknown>;
      } else {
        const publicBankIds = [DEFAULT_BANK_ID];
        await ensureQuestionBanksLoaded(publicBankIds);
        const publicQuestionIds = buildMultiBankQuestionIds(publicBankIds, null);
        const totalAvailable = publicQuestionIds.length;
        const quizSettings: QuizSettings = {
          bankId: DEFAULT_BANK_ID,
          bankIds: publicBankIds,
          bankName: formatSelectedBankNames(publicBankIds),
          questionCount: Math.min(10, Math.max(1, totalAvailable)),
          totalAvailable,
          timeLimitSec: 30,
          questionIds: publicQuestionIds,
          autoRevealWhenAllAnswered: true,
          autoNextRound: true,
        };
        initialSettings = quizSettings as unknown as Record<string, unknown>;
      }

      const created = await targetAdapter.createRoom(
        opts.gameId,
        profile,
        initialSettings,
        opts.maxPlayers,
        {
          strictHost: true,
          testRoom: true,
          theme: opts.theme,
        }
      );

      // Spawn requested test bots already seated & marked ready so testing starts immediately
      if (opts.botCount > 0 && targetAdapter.addBotPlayer) {
        const existingPlayers: PlayerState[] = Object.values(created.players || {});
        const usedColors = existingPlayers.map((p) => p.color || '');
        const usedNames = new Set(existingPlayers.map((p) => p.name));
        const isPlazaTheme = opts.theme === 'newyear' || opts.theme === 'tabletop';
        for (let i = 0; i < opts.botCount; i++) {
          const botId = generateId('bot');
          const pickName =
            TEST_BOT_NAMES.find((n) => !usedNames.has(n)) || `測試機器人 ${i + 1}`;
          usedNames.add(pickName);
          const color = pickRandomUnusedColor(usedColors);
          usedColors.push(color);
          const spawn = randomFloorSpot(isPlazaTheme);
          const now = targetAdapter.getServerNow();
          const botDraft: PlayerState = {
            id: botId,
            name: pickName,
            color,
            hat: null,
            isBot: true,
            score: 0,
            online: true,
            ready: true,
            joinedAt: now,
            pos: { x: spawn.x, y: spawn.y, c: null, pr: null, em: null, t: now },
            correctCount: 0,
            streak: 0,
            maxStreak: 0,
            totalResponseMs: 0,
          };
          const seat = pickSeatForPlayer(
            botId,
            [...existingPlayers, botDraft],
            opts.maxPlayers
          );
          botDraft.pos = {
            x: seat.x,
            y: Math.round((seat.y - 1.5) * 10) / 10,
            c: seat.id,
            pr: null,
            em: null,
            t: now,
          };
          existingPlayers.push(botDraft);
          await targetAdapter.addBotPlayer(created.meta.code, botDraft);
        }
      }

      setSecretBankEnabled(false);
      setHostedUserId(profile.id);
      setHostedAdapter(targetAdapter);
      setHostedRoom(created);
    } catch (err) {
      setSecretError(err instanceof Error ? err.message : '建立測試房間失敗');
    } finally {
      setOpeningTestRoom(false);
    }
  };

  const handleLeaveHostedRoom = async () => {
    if (hostedAdapter && hostedRoom && hostedUserId) {
      try {
        await hostedAdapter.leaveRoom(hostedRoom.meta.code, hostedUserId);
      } catch {
        // ignore
      }
    }
    setHostedRoom(null);
    setHostedAdapter(null);
    setHostedUserId('');
    if (firebaseConfigured && user && !accessDenied) {
      void loadHistory();
    } else if (!firebaseConfigured) {
      loadLocalPaginated(1);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signInAdminWithGoogle();
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('已取消 Google 登入視窗');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Firebase 尚未啟用 Google 登入，請至 Firebase Console → Authentication → Sign-in method 啟用 Google。'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          '目前網域尚未加入 Firebase Authorized Domains，請於 Authentication → Settings 新增此網域。'
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google 登入失敗');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    setAuthBusy(true);
    try {
      if (hostedRoom && hostedAdapter && hostedUserId) {
        try {
          await hostedAdapter.leaveRoom(hostedRoom.meta.code, hostedUserId);
        } catch {
          // ignore cleanup failure before logout
        }
        hostedAdapter.clearLocalPresence?.();
        setHostedRoom(null);
        setHostedAdapter(null);
        setHostedUserId('');
      }
      await signOutAdmin();
      setActiveRooms([]);
      setPagesCache({});
      setPageCursors({});
      setCurrentPage(1);
      setHasMorePages(false);
      setAccessDenied(false);
      setFetchError('');
      setExpandedId(null);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDelete = async (entry: GameHistoryEntry) => {
    const isActive = entry.status === 'waiting' || entry.status === 'playing';
    const ok = window.confirm(
      isActive
        ? `確定要關閉並刪除房號「${entry.roomCode}」（${formatDateTime(entry.createdAt)}）的實際房間與紀錄嗎？此操作無法復原。`
        : `確定要刪除房號「${entry.roomCode}」（${formatDateTime(entry.createdAt)}）的歷史紀錄嗎？此操作無法復原。`
    );
    if (!ok) return;
    setDeletingId(entry.id);
    try {
      if (firebaseConfigured) {
        if (isActive && entry.roomCode) {
          await forceDeleteAdminRoom(entry.roomCode);
        }
        await deleteAdminGameHistory(entry.id);
      } else {
        deleteLocalGameHistory(entry.id);
      }
      setActiveRooms((prev) => prev.filter((e) => e.id !== entry.id));
      setPagesCache((prev) => {
        const next: Record<number, GameHistoryEntry[]> = {};
        for (const [k, list] of Object.entries(prev)) {
          next[Number(k)] = list.filter((e) => e.id !== entry.id);
        }
        return next;
      });
      if (expandedId === entry.id) setExpandedId(null);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : '刪除失敗');
    } finally {
      setDeletingId(null);
    }
  };

  const staleActiveRooms = useMemo(
    () => activeRooms.filter((entry) => isStaleActiveRoom(entry)),
    [activeRooms]
  );

  const handleCleanStaleRooms = async () => {
    if (staleActiveRooms.length === 0 || cleaningStale) return;
    if (
      !window.confirm(
        `確定要關閉並清除超過 6 小時未更新的 ${staleActiveRooms.length} 間「進行中／等待中」房間與紀錄嗎？`
      )
    ) {
      return;
    }
    setCleaningStale(true);
    setFetchError('');
    try {
      const ids = staleActiveRooms.map((r) => r.id);
      if (firebaseConfigured) {
        const uniqueCodes = Array.from(
          new Set(staleActiveRooms.map((r) => r.roomCode).filter(Boolean))
        );
        await Promise.allSettled(uniqueCodes.map((code) => forceDeleteAdminRoom(code)));
        await closeAdminHistoryEntries(ids);
      } else {
        closeLocalGameHistoryEntries(ids);
      }
      const idSet = new Set(ids);
      const now = Date.now();
      setActiveRooms((prev) => prev.filter((e) => !idSet.has(e.id)));
      setPagesCache((prev) => {
        const next: Record<number, GameHistoryEntry[]> = {};
        for (const [k, list] of Object.entries(prev)) {
          next[Number(k)] = list.map((e) =>
            idSet.has(e.id)
              ? { ...e, status: 'finished', endedAt: now, updatedAt: now }
              : e
          );
        }
        return next;
      });
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : '清理逾期紀錄失敗');
    } finally {
      setCleaningStale(false);
    }
  };

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filteredEntries, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gamesim-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (gameFilter !== 'all' && entry.gameId !== gameFilter) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (!q) return true;
      if (entry.roomCode.toLowerCase().includes(q)) return true;
      if (entry.hostName.toLowerCase().includes(q)) return true;
      if (entry.hostId.toLowerCase().includes(q)) return true;
      const playersList = Object.values(entry.players || {});
      return playersList.some(
        (p) =>
          p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)
      );
    });
  }, [entries, gameFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = entries.length;
    const finished = entries.filter((e) => e.status === 'finished').length;
    const totalPlayers = entries.reduce((sum, e) => {
      const count = Object.keys(e.players || {}).length || e.playerCount || 0;
      return sum + count;
    }, 0);
    const quickCount = entries.filter((e) => e.gameId === 'quick-quiz').length;
    const musicCount = entries.filter((e) => e.gameId === 'music-quiz').length;
    return { total, finished, totalPlayers, quickCount, musicCount };
  }, [entries]);

  const goBackToLobby = async () => {
    if (hostedRoom && hostedAdapter && hostedUserId) {
      try {
        await hostedAdapter.leaveRoom(hostedRoom.meta.code, hostedUserId);
      } catch {
        // ignore cleanup error on exit
      }
      hostedAdapter.clearLocalPresence?.();
      setHostedRoom(null);
      setHostedAdapter(null);
      setHostedUserId('');
    }
    window.location.hash = '';
  };

  const canShowDashboard = !firebaseConfigured || (user && !accessDenied);

  return (
    <div className="min-h-dvh bg-stone-50 px-3 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto w-full max-w-5xl space-y-4">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-stone-200 bg-white px-4 py-3 shadow-sm sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-stone-900 text-amber-300 shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black text-stone-900 sm:text-lg">
                  遊戲管理後台
                </h1>
                <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-500">
                  {APP_VERSION}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-stone-500">
                遊戲房間歷史紀錄・限驗證管理員存取
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {firebaseConfigured && user && (
              <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs">
                {user.photoURL && (
                  <img
                    src={user.photoURL}
                    alt=""
                    className="h-5 w-5 rounded-full"
                    referrerPolicy="no-referrer"
                  />
                )}
                <span className="max-w-[160px] truncate font-bold text-stone-700">
                  {user.email || user.displayName}
                </span>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleLogout()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white px-2 py-1 text-[11px] font-extrabold text-rose-600 ring-1 ring-stone-200 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <LogOut className="h-3 w-3" />
                  登出
                </button>
              </div>
            )}
            {typeof window !== 'undefined' &&
            window.location.pathname.includes('/staging') ? (
              <a
                href="../"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-black text-amber-900 transition hover:bg-amber-100"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Staging 測試中・回正式版</span>
              </a>
            ) : (
              <a
                href={
                  typeof window !== 'undefined' &&
                  window.location.hostname.endsWith('github.io')
                    ? './staging/'
                    : 'https://redteaplz.github.io/gamesim/staging/'
                }
                target={
                  typeof window !== 'undefined' &&
                  window.location.hostname.endsWith('github.io')
                    ? undefined
                    : '_blank'
                }
                rel="noopener noreferrer"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-800 transition hover:bg-indigo-100"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>進入 Staging 測試</span>
              </a>
            )}
            <button
              type="button"
              onClick={goBackToLobby}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 py-2 text-xs font-extrabold text-stone-700 transition hover:bg-stone-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回大廳
            </button>
          </div>
        </header>

        {!firebaseConfigured && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
            目前為本機測試模式（未偵測到 Firebase 設定），僅顯示瀏覽器本機的歷史紀錄。正式環境連接 Firebase 後將強制要求 Google 管理員帳號登入與 RTDB 安全規則驗證。
          </div>
        )}

        {/* Auth Gate (Firebase mode) */}
        {firebaseConfigured && !authReady && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-stone-200 bg-white py-16 text-stone-500 shadow-sm">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-sm font-bold">檢查管理員登入狀態中...</p>
          </div>
        )}

        {firebaseConfigured && authReady && !user && (
          <div className="mx-auto max-w-md rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-lg sm:p-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-900 text-amber-300 shadow-md">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-black text-stone-900">管理員 Google 驗證</h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-500">
              此頁面僅限 Firebase 規則白名單指定的 Google 管理員帳號存取。請使用授權帳號登入以查看遊戲歷史紀錄。
            </p>
            {authError && (
              <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-left text-xs font-bold text-rose-700">
                {authError}
              </div>
            )}
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleGoogleLogin()}
              className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-stone-900 px-5 py-3 text-sm font-black text-white shadow-md transition hover:bg-stone-800 active:scale-[0.99] disabled:opacity-60"
            >
              {authBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  登入中...
                </>
              ) : (
                <>
                  <span>G</span>
                  <span>使用 Google 帳號登入</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Access Denied Screen */}
        {firebaseConfigured && user && accessDenied && (
          <div className="mx-auto max-w-md rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-lg sm:p-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-black text-stone-900">無管理員權限</h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-600">
              帳號 <strong className="text-stone-900">{user.email}</strong> 未被列入 Firebase 安全規則的管理員白名單，無法讀取遊戲歷史紀錄。
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleLogout()}
                className="cursor-pointer rounded-2xl bg-stone-900 px-4 py-2.5 text-xs font-black text-white transition hover:bg-stone-800"
              >
                登出並切換帳號
              </button>
              <button
                type="button"
                onClick={goBackToLobby}
                className="cursor-pointer rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 transition hover:bg-stone-50"
              >
                返回大廳
              </button>
            </div>
          </div>
        )}

        {/* Active Admin-Hosted Secret or Test Room */}
        {hostedRoom && hostedAdapter && hostedUserId ? (
          <div className="space-y-3">
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2 text-xs font-extrabold shadow-sm ${
                hostedRoom.meta.testRoom
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-950'
                  : 'border-amber-300 bg-amber-50 text-amber-900'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {hostedRoom.meta.testRoom ? (
                  <>
                    <FlaskConical className="h-3.5 w-3.5 text-indigo-600" />
                    {(() => {
                      const roomThemeMeta = getThemeMeta(
                        hostedRoom.meta.theme
                          ? normalizeThemeId(hostedRoom.meta.theme)
                          : appTheme
                      );
                      return `測試房間主持中（房號 ${hostedRoom.meta.code}・${roomThemeMeta.emoji} ${roomThemeMeta.name}）・可點「投放模擬玩家」追加機器人，機器人會自動準備與遊玩`;
                    })()}
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    秘密題庫房主持中（房號 {hostedRoom.meta.code}）・離開或斷線將立即關閉房間並讓全員離線
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => void handleLeaveHostedRoom()}
                className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1 text-[11px] font-black text-white transition hover:bg-rose-700"
              >
                關閉房間並回後台
              </button>
            </div>
            <RoomStageShell
              key={hostedRoom.meta.code}
              room={hostedRoom}
              currentUserId={hostedUserId}
              customQuestions={null}
              musicTracks={null}
              adapter={hostedAdapter}
              onCustomQuestionsLoaded={() => {}}
              onMusicTracksLoaded={() => {}}
              onLeave={handleLeaveHostedRoom}
              secretBankQuestions={secretBank.questions}
              secretBankEnabled={secretBankEnabled}
              onSecretBankEnabledChange={setSecretBankEnabled}
              theme={
                hostedRoom.meta.theme
                  ? normalizeThemeId(hostedRoom.meta.theme)
                  : appTheme
              }
            />
          </div>
        ) : (
          /* Dashboard */
          canShowDashboard && (
            <>
              {/* Admin Tabs */}
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`flex-1 cursor-pointer whitespace-nowrap rounded-xl px-3 py-2 text-xs font-black transition ${
                    activeTab === 'history'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  遊戲紀錄（進行中 {activeRooms.length}・第 {currentPage} 頁）
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('secret')}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-black transition ${
                    activeTab === 'secret'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  秘密題庫管理與開房／測試房
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('theme')}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-black transition ${
                    activeTab === 'theme'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <Palette className="h-3.5 w-3.5" />
                  佈景主題與維修{maintenance.enabled ? '（⚠️ 維修中）' : ''}（{getThemeMeta(appTheme).emoji} {getThemeMeta(appTheme).name}）
                </button>
              </div>

              {activeTab === 'theme' ? (
                <div className="space-y-4">
                  <AdminNyStreamsPanel
                    config={nyStreams}
                    firebaseConfigured={firebaseConfigured}
                    saving={nyStreamsSaving}
                    savedNotice={nyStreamsSavedNotice}
                    error={nyStreamsError}
                    onSave={(channels, embedHost) =>
                      void handleSaveNyStreams(channels, embedHost)
                    }
                  />
                  <AdminThemePanel
                    activeTheme={appTheme}
                    maintenance={maintenance}
                    firebaseConfigured={firebaseConfigured}
                    saving={themeSaving}
                    savedNotice={themeSavedNotice}
                    maintenanceSaving={maintenanceSaving}
                    maintenanceSavedNotice={maintenanceSavedNotice}
                    maintenanceError={maintenanceError}
                    error={themeError}
                    onSelectTheme={(t) => void handleSelectTheme(t)}
                    onSaveMaintenance={(enabled, msg) =>
                      void handleSaveMaintenance(enabled, msg)
                    }
                  />
                </div>
              ) : activeTab === 'secret' ? (
                <div className="space-y-4">
                  <AdminTestRoomCard
                    opening={openingTestRoom}
                    defaultHostName={user?.displayName || '測試房主'}
                    defaultTheme={appTheme}
                    onOpenTestRoom={handleOpenTestRoom}
                  />
                  {firebaseConfigured ? (
                    <SecretBankPanel
                      key={secretBank.updatedAt}
                      bank={secretBank}
                      loading={secretLoading}
                      saving={secretSaving}
                      openingRoom={openingRoom}
                      defaultHostName={user?.displayName || '房主'}
                      error={secretError}
                      onSave={handleSaveSecretBank}
                      onOpenRoom={handleOpenSecretRoom}
                    />
                  ) : (
                    <div className="rounded-3xl border border-dashed border-amber-300 bg-amber-50 p-8 text-center text-xs font-bold text-amber-900">
                      秘密題庫需要連接 Firebase 並通過 Google 管理員帳號驗證後才能使用與儲存；上方「測試房間」可於本機模式直接使用。
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Pinned Active Rooms Section */}
                  <div className="rounded-3xl border border-amber-300 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/70 p-4 shadow-sm">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5">
                          {activeRooms.some((r) => r.status === 'playing') && (
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
                          )}
                          <span
                            className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                              activeRooms.some((r) => r.status === 'playing')
                                ? 'bg-amber-500'
                                : activeRooms.length > 0
                                  ? 'bg-emerald-500'
                                  : 'bg-stone-300'
                            }`}
                          />
                        </span>
                        <h2 className="text-sm font-black text-stone-900">
                          目前進行中／等待中房間（置頂）
                        </h2>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-900 tabular-nums">
                          {activeRooms.length} 間
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {staleActiveRooms.length > 0 && (
                          <button
                            type="button"
                            disabled={cleaningStale}
                            onClick={() => void handleCleanStaleRooms()}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-black text-rose-600 shadow-2xs transition hover:bg-rose-50 disabled:opacity-50"
                            title="將超過 6 小時未更新的紀錄標記為已結束"
                          >
                            {cleaningStale && <Loader2 className="h-3 w-3 animate-spin" />}
                            清理逾期紀錄（{staleActiveRooms.length}）
                          </button>
                        )}
                        <span className="text-[11px] font-semibold text-stone-500">
                          依 status 索引即時查詢，節省 Firebase 流量
                        </span>
                      </div>
                    </div>

                    {activeRooms.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-amber-200 bg-white/70 px-4 py-4 text-center text-xs font-bold text-stone-400">
                        目前沒有進行中或等待中的房間
                      </div>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {activeRooms.map((roomEntry) => {
                          const meta = getGameMeta(roomEntry.gameId);
                          const badge = getStatusBadge(roomEntry.status);
                          const isStale = isStaleActiveRoom(roomEntry);
                          const pCount =
                            Object.keys(roomEntry.players || {}).length ||
                            roomEntry.playerCount ||
                            0;
                          return (
                            <div
                              key={`active-${roomEntry.id}`}
                              className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-xs ${
                                isStale
                                  ? 'border-stone-200 bg-stone-50/80 opacity-85'
                                  : 'border-amber-200/90 bg-white'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-lg bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-black text-white">
                                    {roomEntry.roomCode}
                                  </span>
                                  <span className="text-xs font-black text-stone-900">
                                    {meta.icon} {meta.title}
                                  </span>
                                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${badge.className}`}>
                                    {badge.label}
                                  </span>
                                  {isStale && (
                                    <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-black text-stone-600">
                                      超過 6 小時未更新
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-stone-500 tabular-nums">
                                  <span>房主：{roomEntry.hostName}</span>
                                  <span>👥 {pCount}/{roomEntry.maxPlayers}</span>
                                  <span>{formatDateTime(roomEntry.updatedAt || roomEntry.createdAt)}</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={deletingId === roomEntry.id}
                                onClick={() => void handleDelete(roomEntry)}
                                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-500 transition hover:bg-rose-50 disabled:opacity-40"
                                title="強制關閉並刪除此房間與狀態紀錄"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Summary Cards (current page scope to avoid reading whole DB) */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
                      <div className="text-[11px] font-bold text-stone-500">進行中／等待中</div>
                      <div className="mt-1 text-2xl font-black text-amber-600 tabular-nums">
                        {activeRooms.length}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
                      <div className="text-[11px] font-bold text-stone-500">目前頁次（每頁 {HISTORY_PAGE_SIZE} 筆）</div>
                      <div className="mt-1 text-2xl font-black text-stone-900 tabular-nums">
                        第 {currentPage} 頁
                      </div>
                    </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
                <div className="text-[11px] font-bold text-stone-500">本頁玩家人次（{stats.total} 筆）</div>
                <div className="mt-1 text-2xl font-black text-indigo-700 tabular-nums">
                  {stats.totalPlayers}
                </div>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
                <div className="text-[11px] font-bold text-stone-500">本頁遊戲分布</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                  <span className="rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700">
                    ⚡ {stats.quickCount}
                  </span>
                  <span className="rounded-lg bg-violet-50 px-2 py-0.5 text-violet-700">
                    🎵 {stats.musicCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Filters & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜尋房號、房主、玩家暱稱或 ID..."
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-8 pr-3 text-xs font-semibold text-stone-800 outline-none transition focus:border-stone-400 focus:bg-white"
                  />
                </div>
                <select
                  value={gameFilter}
                  onChange={(e) => setGameFilter(e.target.value)}
                  className="rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs font-bold text-stone-700 outline-none"
                >
                  <option value="all">全部遊戲</option>
                  <option value="quick-quiz">快問快答</option>
                  <option value="music-quiz">猜歌大賽</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs font-bold text-stone-700 outline-none"
                >
                  <option value="all">全部狀態</option>
                  <option value="waiting">等待中</option>
                  <option value="playing">進行中</option>
                  <option value="finished">已結算</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={historyLoading}
                  onClick={() => void loadHistory()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-extrabold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${historyLoading ? 'animate-spin' : ''}`}
                  />
                  重新整理
                </button>
                <button
                  type="button"
                  disabled={filteredEntries.length === 0}
                  onClick={handleExportJson}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-extrabold text-white transition hover:bg-stone-800 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  匯出 JSON
                </button>
              </div>
            </div>

            {fetchError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
                {fetchError}
              </div>
            )}

            {/* History List */}
            {historyLoading ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-stone-200 bg-white py-14 text-stone-500 shadow-sm">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="text-xs font-bold">讀取歷史紀錄中...</span>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-stone-300 bg-white py-14 text-center text-sm font-bold text-stone-400">
                目前沒有符合條件的遊戲歷史紀錄
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredEntries.map((entry) => {
                  const meta = getGameMeta(entry.gameId);
                  const badge = getStatusBadge(entry.status);
                  const playersList = Object.values(entry.players || {}).sort(
                    (a, b) => (b.score || 0) - (a.score || 0)
                  );
                  const playerCount = playersList.length || entry.playerCount || 0;
                  const settingsSummary = summarizeSettings(entry);
                  const isOpen = expandedId === entry.id;

                  return (
                    <div
                      key={entry.id}
                      className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((prev) =>
                            prev === entry.id ? null : entry.id
                          )
                        }
                        className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-stone-50"
                      >
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                          <span className="rounded-xl bg-stone-900 px-2.5 py-1 font-mono text-xs font-black tracking-wider text-white">
                            {entry.roomCode}
                          </span>
                          <span className="text-xs font-black text-stone-900">
                            {meta.icon} {meta.title}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-black ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700 tabular-nums">
                            <Users className="h-3 w-3" />
                            {playerCount}/{entry.maxPlayers} 人
                          </span>
                          <span className="truncate text-[11px] font-semibold text-stone-500">
                            房主：{entry.hostName}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] font-semibold text-stone-500 tabular-nums">
                          <span>{formatDateTime(entry.createdAt)}</span>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-stone-400" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-stone-400" />
                          )}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="space-y-3 border-t border-stone-100 bg-stone-50/70 px-4 py-3.5 text-xs">
                          {/* Timing & Meta */}
                          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-stone-600">
                            <div>
                              <span className="font-bold text-stone-400">紀錄 ID：</span>
                              <span className="font-mono font-bold text-stone-700">
                                {entry.id}
                              </span>
                            </div>
                            <div>
                              <span className="font-bold text-stone-400">開局：</span>
                              <span>{formatDateTime(entry.startedAt)}</span>
                            </div>
                            <div>
                              <span className="font-bold text-stone-400">結算：</span>
                              <span>{formatDateTime(entry.endedAt)}</span>
                            </div>
                            <div>
                              <span className="font-bold text-stone-400">對局時長：</span>
                              <span>{formatDuration(entry.startedAt, entry.endedAt)}</span>
                            </div>
                            {entry.roundCountPlayed != null && (
                              <div>
                                <span className="font-bold text-stone-400">完成回合：</span>
                                <span>{entry.roundCountPlayed} 輪</span>
                              </div>
                            )}
                          </div>

                          {/* Settings Tags */}
                          <div>
                            <div className="mb-1.5 text-[11px] font-black text-stone-700">
                              遊戲設定內容
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {settingsSummary.map((item) => (
                                <span
                                  key={item}
                                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 ring-1 ring-stone-200"
                                >
                                  {item}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Players Table */}
                          <div>
                            <div className="mb-1.5 text-[11px] font-black text-stone-700">
                              遊戲內玩家清單（{playerCount} 人）
                            </div>
                            <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
                              <table className="w-full min-w-[540px] border-collapse text-left text-[11px]">
                                <thead>
                                  <tr className="border-b border-stone-100 bg-stone-50 text-stone-500">
                                    <th className="px-3 py-2 font-extrabold">玩家</th>
                                    <th className="px-3 py-2 font-extrabold">玩家 ID</th>
                                    <th className="px-3 py-2 font-extrabold text-right">
                                      分數
                                    </th>
                                    <th className="px-3 py-2 font-extrabold text-right">
                                      答對／連勝
                                    </th>
                                    <th className="px-3 py-2 font-extrabold text-right">
                                      加入時間
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {playersList.map((p) => {
                                    const copyId = `${entry.id}_${p.id}`;
                                    return (
                                      <tr
                                        key={p.id}
                                        className="border-b border-stone-100 last:border-b-0"
                                      >
                                        <td className="px-3 py-2">
                                          <div className="flex items-center gap-2">
                                            <CrewmateBadge
                                              color={p.color || 'red'}
                                              hat={p.hat}
                                              seed={p.id}
                                              size="sm"
                                            />
                                            <span className="font-extrabold text-stone-900">
                                              {p.name}
                                            </span>
                                            {p.id === entry.hostId && (
                                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-black text-amber-800">
                                                房主
                                              </span>
                                            )}
                                            {p.isBot && (
                                              <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-black text-indigo-700">
                                                BOT
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="px-3 py-2">
                                          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] text-stone-600">
                                            <span>{p.id}</span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleCopyText(copyId, p.id)
                                              }
                                              className="cursor-pointer rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                                              title="複製玩家 ID"
                                            >
                                              <Copy className="h-3 w-3" />
                                            </button>
                                            {copiedKey === copyId && (
                                              <span className="text-[9px] font-sans font-bold text-emerald-600">
                                                已複製
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="px-3 py-2 text-right font-black text-stone-900 tabular-nums">
                                          {formatScore(p.score || 0)}
                                        </td>
                                        <td className="px-3 py-2 text-right font-semibold text-stone-600 tabular-nums">
                                          {p.correctCount || 0} 題 / {p.maxStreak || 0} 連勝
                                        </td>
                                        <td className="px-3 py-2 text-right text-[10px] text-stone-500 tabular-nums">
                                          {formatDateTime(p.joinedAt)}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          {/* Raw Settings JSON + Delete */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <details className="text-[11px] text-stone-500">
                              <summary className="cursor-pointer font-bold hover:text-stone-700">
                                檢視完整設定 JSON
                              </summary>
                              <pre className="mt-1.5 max-h-48 overflow-auto rounded-xl bg-stone-900 p-3 font-mono text-[10px] text-emerald-200">
                                {JSON.stringify(entry.settings || {}, null, 2)}
                              </pre>
                            </details>

                            <button
                              type="button"
                              disabled={deletingId === entry.id}
                              onClick={() => void handleDelete(entry)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                            >
                              {deletingId === entry.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              刪除此筆紀錄
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Bar (pulls 20 rows per page from Firebase) */}
            {(() => {
              const loadedNums = Object.keys(pagesCache)
                .map(Number)
                .filter((n) => Number.isFinite(n) && n >= 1);
              const maxLoaded = loadedNums.length > 0 ? Math.max(...loadedNums) : 1;
              const nextCursorExists = Boolean(pageCursors[maxLoaded + 1]);
              const maxPageBtn = firebaseConfigured
                ? nextCursorExists
                  ? maxLoaded + 1
                  : maxLoaded
                : localTotalPages;
              const canGoNext = firebaseConfigured
                ? Boolean(pagesCache[currentPage + 1] || pageCursors[currentPage + 1])
                : currentPage < localTotalPages;
              const pageNums: number[] = [];
              for (let p = 1; p <= maxPageBtn; p++) pageNums.push(p);

              if (pageNums.length <= 1 && !hasMorePages && entries.length === 0) return null;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-2.5 shadow-sm">
                  <div className="text-[11px] font-bold text-stone-500">
                    每頁最多撈取 <span className="font-black text-stone-800">{HISTORY_PAGE_SIZE}</span> 筆・目前第{' '}
                    <span className="font-black text-stone-900">{currentPage}</span> 頁
                    {!firebaseConfigured && `／共 ${localTotalPages} 頁`}
                    <span className="ml-2 text-stone-400">（搜尋／篩選作用於本頁資料）</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={historyLoading || currentPage <= 1}
                      onClick={() => void handleChangePage(currentPage - 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      上一頁
                    </button>
                    {pageNums.map((p) => {
                      const isCurrent = p === currentPage;
                      const isUncachedNext = firebaseConfigured && !pagesCache[p];
                      return (
                        <button
                          key={p}
                          type="button"
                          disabled={historyLoading || isCurrent}
                          onClick={() => void handleChangePage(p)}
                          className={`min-w-[32px] cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-black tabular-nums transition ${
                            isCurrent
                              ? 'bg-stone-900 text-white shadow-xs'
                              : isUncachedNext
                                ? 'border border-dashed border-stone-300 bg-stone-50 text-stone-600 hover:border-stone-400 hover:bg-stone-100'
                                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                          } disabled:cursor-default`}
                          title={isUncachedNext ? `載入第 ${p} 頁（向資料庫撈取 20 筆）` : `第 ${p} 頁`}
                        >
                          {p}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      disabled={historyLoading || !canGoNext}
                      onClick={() => void handleChangePage(currentPage + 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      下一頁
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
                </>
              )}
            </>
          )
        )}
      </div>
    </div>
  );
};
