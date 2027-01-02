import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RefreshCw, WifiOff } from 'lucide-react';
import { LobbyView } from './components/LobbyView';
import { MaintenanceScreen } from './components/MaintenanceScreen';
import { RoomStageShell } from './components/RoomStageShell';
import { UiSchemeToggle } from './components/UiSchemeToggle';
import {
  DEFAULT_PLAYLIST_ID,
  loadPresetPlaylist,
  PRESET_PLAYLISTS,
} from './games/music-quiz/itunesApi';
import type { MusicQuizSettings, MusicTrack } from './games/music-quiz/types';
import {
  buildBankQuestionIds,
  DEFAULT_BANK_ID,
  ensureQuestionBanksLoaded,
  getBankById,
} from './games/quick-quiz/questionBanks';
import type { QuizQuestion, QuizSettings } from './games/quick-quiz/types';
import {
  createDefaultDrawGuessSettings,
  createDefaultNinjaSettings,
  createDefaultTakeFiveSettings,
  createDefaultTimeBombSettings,
  createDefaultWerewolfSettings,
} from './platform/defaultGameSettings';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  subscribeMaintenanceMode,
  type MaintenanceConfig,
} from './platform/maintenance';
import { registerServiceWorker } from './platform/pwa';
import { getRoomAdapter } from './platform/roomService';
import {
  applyDocumentTheme,
  DEFAULT_THEME_ID,
  NEWYEAR_ROOM_CODE,
  normalizeThemeId,
  subscribeGlobalTheme,
  type AppThemeId,
} from './platform/theme';
import type { RoomAdapter, RoomData } from './platform/types';
import { loadSavedProfile, saveProfile } from './platform/utils';
import { APP_VERSION } from './platform/version';

function readRoomCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const searchParams = new URLSearchParams(window.location.search);
  const queryCode = searchParams.get('room');
  if (queryCode) return queryCode.replace(/\D/g, '').slice(0, 4);

  const hash = window.location.hash.replace(/^#/, '');
  const hashParams = new URLSearchParams(hash);
  const hashCode = hashParams.get('room');
  if (hashCode) return hashCode.replace(/\D/g, '').slice(0, 4);
  return '';
}

function syncRoomCodeToUrl(code: string | null) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('room', code);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore history errors
  }
}

export function App({ adminBypass = false }: { adminBypass?: boolean }) {
  const initialProfile = loadSavedProfile();
  const [name, setName] = useState(initialProfile.name);
  const [adapter] = useState<RoomAdapter>(() => getRoomAdapter());
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [inviteCode, setInviteCode] = useState<string>(() => readRoomCodeFromUrl());
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomData | null>(null);
  const [customQuestions, setCustomQuestions] = useState<QuizQuestion[] | null>(
    null
  );
  const [musicTracks, setMusicTracks] = useState<MusicTrack[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [headerLeaveOpen, setHeaderLeaveOpen] = useState(false);
  const [applyPwaUpdate, setApplyPwaUpdate] = useState<(() => void) | null>(
    null
  );
  const [showReconnecting, setShowReconnecting] = useState(false);
  const [theme, setTheme] = useState<AppThemeId>(DEFAULT_THEME_ID);
  const [maintenance, setMaintenance] = useState<MaintenanceConfig>({
    enabled: false,
    message: DEFAULT_MAINTENANCE_MESSAGE,
    updatedAt: 0,
  });
  const hasConnectedOnceRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const prevRoomRef = useRef<RoomData | null>(null);
  const voluntaryLeaveRef = useRef(false);
  const versionTapRef = useRef(0);
  const versionTapTimerRef = useRef<number | null>(null);

  const handleVersionTap = () => {
    versionTapRef.current += 1;
    if (versionTapTimerRef.current !== null) {
      window.clearTimeout(versionTapTimerRef.current);
    }
    if (versionTapRef.current >= 7) {
      versionTapRef.current = 0;
      versionTapTimerRef.current = null;
      window.location.hash = '#/admin';
      return;
    }
    versionTapTimerRef.current = window.setTimeout(() => {
      versionTapRef.current = 0;
      versionTapTimerRef.current = null;
    }, 1500);
  };

  // Subscribe to globally configured theme (RTDB appConfig/theme + local fallback)
  useEffect(() => {
    return subscribeGlobalTheme(setTheme);
  }, []);

  // Honor room-level theme override (e.g. themed test rooms) on document dataset.theme
  const activeRoomTheme = room?.meta.theme ? normalizeThemeId(room.meta.theme) : null;
  useEffect(() => {
    applyDocumentTheme(activeRoomTheme ?? theme);
  }, [activeRoomTheme, theme]);

  // Subscribe to globally configured maintenance mode (RTDB appConfig/maintenance + local fallback)
  useEffect(() => {
    return subscribeMaintenanceMode(setMaintenance);
  }, []);

  // Monitor real Firebase connection status (ignore initial connect; debounce brief drops by 1s)
  useEffect(() => {
    if (adapter.mode !== 'firebase' || !adapter.subscribeConnection) return;
    const unsub = adapter.subscribeConnection((connected) => {
      if (connected) {
        hasConnectedOnceRef.current = true;
        if (reconnectTimerRef.current !== null) {
          window.clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        setShowReconnecting(false);
      } else if (hasConnectedOnceRef.current && reconnectTimerRef.current === null) {
        reconnectTimerRef.current = window.setTimeout(() => {
          reconnectTimerRef.current = null;
          setShowReconnecting(true);
        }, 1000);
      }
    });
    return () => {
      unsub();
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };
  }, [adapter]);

  // Register PWA Service Worker (production only) and listen for updates
  useEffect(() => {
    return registerServiceWorker((apply) => {
      setApplyPwaUpdate(() => apply);
    });
  }, []);

  // Persist nickname locally
  useEffect(() => {
    saveProfile({ name });
  }, [name]);

  // Subscribe to active room
  useEffect(() => {
    if (!roomCode) {
      prevRoomRef.current = null;
      setRoom(null);
      setCustomQuestions(null);
      setMusicTracks(null);
      setHeaderLeaveOpen(false);
      return;
    }
    const unsub = adapter.subscribeRoom(roomCode, (nextRoom) => {
      if (!nextRoom) {
        adapter.clearLocalPresence?.();
        prevRoomRef.current = null;
        setRoom(null);
        setRoomCode(null);
        setCustomQuestions(null);
        setMusicTracks(null);
        setHeaderLeaveOpen(false);
        syncRoomCodeToUrl(null);
        if (!voluntaryLeaveRef.current) {
          setError('房間已關閉');
        }
        return;
      }

      const prevRoom = prevRoomRef.current;
      const wasInRoom =
        Boolean(currentUserId) &&
        Boolean(prevRoom && prevRoom.meta?.code === nextRoom.meta?.code) &&
        Boolean(prevRoom?.players?.[currentUserId]);
      const stillInRoom =
        !currentUserId || Boolean(nextRoom.players?.[currentUserId]);

      if (wasInRoom && !stillInRoom && !voluntaryLeaveRef.current) {
        adapter.clearLocalPresence?.();
        prevRoomRef.current = null;
        setRoom(null);
        setRoomCode(null);
        setCustomQuestions(null);
        setMusicTracks(null);
        setHeaderLeaveOpen(false);
        syncRoomCodeToUrl(null);
        setError('你已被房主剔除房間');
        return;
      }

      prevRoomRef.current = nextRoom;
      setRoom(nextRoom);
    });
    return () => unsub();
  }, [adapter, roomCode, currentUserId]);

  // In local BroadcastChannel mode (no Firebase onDisconnect), clean up when closing a tab
  useEffect(() => {
    if (adapter.mode !== 'local' || !roomCode || !currentUserId) return;
    const handlePageHide = () => {
      void adapter.leaveRoom(roomCode, currentUserId);
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [adapter, roomCode, currentUserId]);

  // Fetch out-of-band playlist data via one-time get() from roomQuizzes/{code}
  const gameId = room?.meta?.gameId;
  const musicSettings = room?.meta?.settings as unknown as
    | MusicQuizSettings
    | undefined;

  const musicPlaylistVersion =
    gameId === 'music-quiz' ? musicSettings?.playlistVersion ?? 0 : 0;
  const musicMode =
    gameId === 'music-quiz' ? musicSettings?.mode || 'playlist' : 'playlist';

  useEffect(() => {
    if (!roomCode || gameId !== 'music-quiz' || musicMode === 'versus') return;
    let cancelled = false;
    void adapter
      .loadCustomQuiz<MusicTrack>(roomCode)
      .then((loaded) => {
        if (!cancelled && loaded && loaded.length > 0) {
          setMusicTracks(loaded);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [adapter, roomCode, gameId, musicMode, musicPlaylistVersion]);

  useEffect(() => {
    if (!roomCode || gameId !== 'quick-quiz') return;
    let cancelled = false;
    void Promise.all([
      adapter.loadSharedQuestionBank
        ? adapter.loadSharedQuestionBank<QuizQuestion>().catch(() => null)
        : Promise.resolve(null),
      adapter.loadCustomQuiz<QuizQuestion>(roomCode).catch(() => null),
    ]).then(([shared, roomQuiz]) => {
      if (cancelled) return;
      const validRoomQuiz = Array.isArray(roomQuiz)
        ? roomQuiz.filter(
            (q): q is QuizQuestion =>
              Boolean(
                q &&
                  typeof q === 'object' &&
                  typeof q.id === 'string' &&
                  typeof q.prompt === 'string' &&
                  Array.isArray(q.options) &&
                  q.options.length === 4
              )
          )
        : [];
      const merged = new Map<string, QuizQuestion>();
      for (const q of validRoomQuiz) merged.set(q.id, q);
      for (const q of shared || []) merged.set(q.id, q);
      setCustomQuestions(merged.size > 0 ? Array.from(merged.values()) : null);
    });
    return () => {
      cancelled = true;
    };
  }, [adapter, roomCode, gameId]);

  const handleCreateRoom = async (selectedGameId: string, maxPlayers: number) => {
    setError('');
    setLoading(true);
    try {
      const displayName = name.trim() || '房主';
      const user = await adapter.ensureUser({
        name: displayName,
      });
      setCurrentUserId(user.id);

      if (selectedGameId === 'music-quiz') {
        const defaultPreset =
          PRESET_PLAYLISTS.find((p) => p.id === DEFAULT_PLAYLIST_ID) ||
          PRESET_PLAYLISTS[0];
        let initialTracks: MusicTrack[] = [];
        try {
          initialTracks = await loadPresetPlaylist(defaultPreset.id);
        } catch {
          initialTracks = [];
        }

        const version = Date.now();
        const initialSettings: MusicQuizSettings = {
          mode: 'playlist',
          playlistId: defaultPreset.id,
          playlistName: defaultPreset.name,
          roundCount: Math.min(10, Math.max(1, initialTracks.length || 10)),
          timeLimitSec: 30,
          targetScore: 3000,
          pickTimeLimitSec: 45,
          playlistVersion: version,
          totalAvailable: initialTracks.length,
          trackIds: initialTracks.map((t) => t.id),
          autoRevealWhenAllSolved: true,
          autoNextRound: true,
        };

        const created = await adapter.createRoom(
          selectedGameId,
          user,
          initialSettings as unknown as Record<string, unknown>,
          maxPlayers,
          theme === 'newyear' ? { fixedCode: NEWYEAR_ROOM_CODE } : undefined
        );
        if (initialTracks.length > 0) {
          try {
            await adapter.saveCustomQuiz(created.meta.code, initialTracks);
          } catch (err) {
            await adapter.deleteRoom?.(created.meta.code).catch(() => {});
            adapter.clearLocalPresence?.();
            throw err;
          }
        }
        setRoom(created);
        setRoomCode(created.meta.code);
        setCustomQuestions(null);
        setMusicTracks(initialTracks);
        setInviteCode('');
        syncRoomCodeToUrl(created.meta.code);
        return;
      }

      if (selectedGameId === 'time-bomb') {
        const defaultSettings = createDefaultTimeBombSettings();
        const created = await adapter.createRoom(
          selectedGameId,
          user,
          defaultSettings as unknown as Record<string, unknown>,
          Math.min(8, Math.max(4, maxPlayers)),
          theme === 'newyear'
            ? { strictHost: true, fixedCode: NEWYEAR_ROOM_CODE }
            : { strictHost: true }
        );
        setRoom(created);
        setRoomCode(created.meta.code);
        setCustomQuestions(null);
        setMusicTracks(null);
        setInviteCode('');
        syncRoomCodeToUrl(created.meta.code);
        return;
      }

      if (selectedGameId === 'night-of-the-ninja') {
        const defaultSettings = createDefaultNinjaSettings();
        const created = await adapter.createRoom(
          selectedGameId,
          user,
          defaultSettings as unknown as Record<string, unknown>,
          Math.min(11, Math.max(4, maxPlayers)),
          theme === 'newyear'
            ? { strictHost: true, fixedCode: NEWYEAR_ROOM_CODE }
            : { strictHost: true }
        );
        setRoom(created);
        setRoomCode(created.meta.code);
        setCustomQuestions(null);
        setMusicTracks(null);
        setInviteCode('');
        syncRoomCodeToUrl(created.meta.code);
        return;
      }

      if (selectedGameId === 'draw-and-guess') {
        const defaultSettings = createDefaultDrawGuessSettings();
        const created = await adapter.createRoom(
          selectedGameId,
          user,
          defaultSettings as unknown as Record<string, unknown>,
          Math.min(30, Math.max(2, maxPlayers)),
          theme === 'newyear'
            ? { strictHost: true, fixedCode: NEWYEAR_ROOM_CODE }
            : { strictHost: true }
        );
        setRoom(created);
        setRoomCode(created.meta.code);
        setCustomQuestions(null);
        setMusicTracks(null);
        setInviteCode('');
        syncRoomCodeToUrl(created.meta.code);
        return;
      }

      if (selectedGameId === 'take-five') {
        const defaultSettings = createDefaultTakeFiveSettings();
        const created = await adapter.createRoom(
          selectedGameId,
          user,
          defaultSettings as unknown as Record<string, unknown>,
          Math.min(10, Math.max(2, maxPlayers)),
          theme === 'newyear'
            ? { strictHost: true, fixedCode: NEWYEAR_ROOM_CODE }
            : { strictHost: true }
        );
        setRoom(created);
        setRoomCode(created.meta.code);
        setCustomQuestions(null);
        setMusicTracks(null);
        setInviteCode('');
        syncRoomCodeToUrl(created.meta.code);
        return;
      }

      if (selectedGameId === 'one-night-werewolf') {
        const defaultSettings = createDefaultWerewolfSettings();
        const created = await adapter.createRoom(
          selectedGameId,
          user,
          defaultSettings as unknown as Record<string, unknown>,
          Math.min(10, Math.max(3, maxPlayers)),
          theme === 'newyear'
            ? { strictHost: true, fixedCode: NEWYEAR_ROOM_CODE }
            : { strictHost: true }
        );
        setRoom(created);
        setRoomCode(created.meta.code);
        setCustomQuestions(null);
        setMusicTracks(null);
        setInviteCode('');
        syncRoomCodeToUrl(created.meta.code);
        return;
      }

      // Default: Quick Quiz (compact IDs only — zero built-in question text synced!)
      await ensureQuestionBanksLoaded([DEFAULT_BANK_ID]);
      const bank = getBankById(DEFAULT_BANK_ID);
      const questionIds = buildBankQuestionIds(DEFAULT_BANK_ID);
      const defaultSettings: QuizSettings = {
        bankId: bank.id,
        bankIds: [bank.id],
        bankName: bank.name,
        questionCount: Math.min(10, questionIds.length),
        totalAvailable: questionIds.length,
        timeLimitSec: 30,
        questionIds,
        autoRevealWhenAllAnswered: true,
        autoNextRound: true,
      };
      const created = await adapter.createRoom(
        selectedGameId,
        user,
        defaultSettings as unknown as Record<string, unknown>,
        maxPlayers,
        theme === 'newyear' ? { fixedCode: NEWYEAR_ROOM_CODE } : undefined
      );
      setRoom(created);
      setRoomCode(created.meta.code);
      setCustomQuestions(null);
      setMusicTracks(null);
      setInviteCode('');
      syncRoomCodeToUrl(created.meta.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : '建立房間失敗');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (code: string) => {
    setError('');
    setLoading(true);
    try {
      const displayName =
        name.trim() || `玩家${Math.floor(Math.random() * 90 + 10)}`;
      const user = await adapter.ensureUser({
        name: displayName,
      });
      setCurrentUserId(user.id);
      const joined = await adapter.joinRoom(code, user);
      prevRoomRef.current = joined;
      setRoom(joined);
      setRoomCode(joined.meta.code);
      setInviteCode('');
      syncRoomCodeToUrl(joined.meta.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加入房間失敗');
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveRoom = async () => {
    voluntaryLeaveRef.current = true;
    try {
      if (roomCode && currentUserId) {
        try {
          await adapter.leaveRoom(roomCode, currentUserId);
        } catch {
          // ignore
        }
      }
      prevRoomRef.current = null;
      setRoomCode(null);
      setRoom(null);
      setCustomQuestions(null);
      setMusicTracks(null);
      setInviteCode('');
      syncRoomCodeToUrl(null);
    } finally {
      window.setTimeout(() => {
        voluntaryLeaveRef.current = false;
      }, 300);
    }
  };

  const inRoom = Boolean(room && roomCode);
  const showConnectionIssue = adapter.mode === 'firebase' && showReconnecting;

  if (maintenance.enabled && !adminBypass) {
    return (
      <MaintenanceScreen
        message={maintenance.message}
        onVersionTap={handleVersionTap}
      />
    );
  }

  return (
    <div className="flex min-h-dvh flex-col px-2.5 py-1.5 sm:px-6 sm:py-5">
      {/* Top Bar: only show Leave Room when inside a room/game, and connection alert only when Firebase has issues */}
      {(inRoom || showConnectionIssue) && (
        <header
          className={`mx-auto mb-1.5 flex w-full max-w-5xl items-center gap-2 sm:mb-3 ${
            inRoom ? 'justify-between' : 'justify-center'
          }`}
        >
          {inRoom && (
            <button
              type="button"
              onClick={() => setHeaderLeaveOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-black text-stone-900 shadow-sm ring-1 ring-stone-200/80 backdrop-blur transition hover:bg-white active:scale-95 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5 stroke-[2.5] sm:h-4 sm:w-4" />
              <span>離開房間</span>
            </button>
          )}

          {showConnectionIssue && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50/95 px-3.5 py-1.5 text-xs font-extrabold text-amber-800 shadow-sm ring-1 ring-amber-300 backdrop-blur">
              <span className="h-2 w-2 animate-ping rounded-full bg-amber-500" />
              <WifiOff className="h-3.5 w-3.5" />
              <span>連線中斷，重連中...</span>
            </div>
          )}

          {inRoom && <UiSchemeToggle />}
        </header>
      )}

      {/* Error Toast */}
      {error && (
        <div className="mx-auto mb-4 flex w-full max-w-md items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 shadow-sm sm:max-w-3xl">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="ml-3 shrink-0 rounded-lg px-2 py-0.5 hover:bg-rose-100"
          >
            關閉
          </button>
        </div>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 ${
          !inRoom ? 'flex flex-col items-center justify-center py-4 sm:py-8' : ''
        }`}
      >
        {!room || !roomCode ? (
          <LobbyView
            name={name}
            initialRoomCode={inviteCode}
            onNameChange={setName}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            loading={loading}
            theme={theme}
            isLocalMode={adapter.mode === 'local'}
            versionFooter={
              <div className="mt-4 flex flex-col items-center gap-2 text-center text-xs font-semibold text-stone-500/80">
                <UiSchemeToggle />
                <div>
                  派對遊戲{' '}
                  <span
                    onClick={handleVersionTap}
                    className="select-none font-mono text-[11px] font-bold"
                  >
                    {APP_VERSION}
                  </span>
                </div>
              </div>
            }
          />
        ) : (
          <RoomStageShell
            key={room.meta.code}
            room={room}
            currentUserId={currentUserId}
            customQuestions={customQuestions}
            musicTracks={musicTracks}
            adapter={adapter}
            theme={room.meta.theme ? normalizeThemeId(room.meta.theme) : theme}
            onCustomQuestionsLoaded={setCustomQuestions}
            onMusicTracksLoaded={setMusicTracks}
            onLeave={handleLeaveRoom}
            onForceDisconnect={(reason) => {
              adapter.clearLocalPresence?.();
              prevRoomRef.current = null;
              setRoom(null);
              setRoomCode(null);
              setCustomQuestions(null);
              setMusicTracks(null);
              setHeaderLeaveOpen(false);
              syncRoomCodeToUrl(null);
              setError(reason);
            }}
          />
        )}
      </main>

      {/* Bottom version indicator when inside a room/game (preserves 7-tap entry) */}
      {inRoom && (
        <footer className="mt-3 pb-1 text-center text-[11px] font-semibold text-stone-400/90">
          派對遊戲{' '}
          <span
            onClick={handleVersionTap}
            className="select-none font-mono font-bold"
          >
            {APP_VERSION}
          </span>
        </footer>
      )}

      {/* Header Leave Room Confirmation Modal */}
      {headerLeaveOpen && roomCode && (
        <div
          onClick={() => setHeaderLeaveOpen(false)}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/55 p-4 backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-2xl"
          >
            <h3 className="text-lg font-black text-stone-900">
              確定要離開房間嗎？
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-stone-500">
              {room?.meta?.status === 'playing'
                ? '目前遊戲正在進行中，離開後可能無法再回到本局。'
                : `離開房間（${roomCode}）並返回首頁大廳？`}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setHeaderLeaveOpen(false)}
                className="cursor-pointer rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-extrabold text-stone-700 transition hover:bg-stone-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  setHeaderLeaveOpen(false);
                  void handleLeaveRoom();
                }}
                className="cursor-pointer rounded-2xl bg-rose-500 px-4 py-2.5 text-sm font-black text-white shadow-md transition hover:bg-rose-600"
              >
                確定離開
              </button>
            </div>
          </div>
        </div>
      )}
      {/* PWA Update Available Banner */}
      {applyPwaUpdate && (
        <div
          className="fixed bottom-4 left-1/2 z-[140] flex -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-rose-200 bg-white/95 px-4 py-2.5 text-xs font-extrabold text-stone-800 shadow-lg backdrop-blur"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          <span>發現新版本</span>
          <button
            type="button"
            onClick={() => applyPwaUpdate()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-3 py-1 text-[11px] font-black text-white shadow-xs transition hover:bg-rose-600 active:scale-95"
          >
            <RefreshCw className="h-3 w-3" />
            立即更新
          </button>
          <button
            type="button"
            onClick={() => setApplyPwaUpdate(null)}
            className="cursor-pointer rounded-lg px-1.5 py-0.5 text-[11px] text-stone-400 transition hover:bg-stone-100 hover:text-stone-600"
          >
            稍後
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
