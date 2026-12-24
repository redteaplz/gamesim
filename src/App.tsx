import { useEffect, useRef, useState } from 'react';
import { Database, Laptop, RefreshCw } from 'lucide-react';
import { LobbyView } from './components/LobbyView';
import { RoomStageShell } from './components/RoomStageShell';
import {
  DEFAULT_PLAYLIST_ID,
  loadPresetPlaylist,
  PRESET_PLAYLISTS,
} from './games/music-quiz/itunesApi';
import type { MusicQuizSettings, MusicTrack } from './games/music-quiz/types';
import {
  buildBankQuestionIds,
  DEFAULT_BANK_ID,
  getBankById,
} from './games/quick-quiz/questionBanks';
import type { QuizQuestion, QuizSettings } from './games/quick-quiz/types';
import { registerServiceWorker } from './platform/pwa';
import { getRoomAdapter } from './platform/roomService';
import {
  DEFAULT_THEME_ID,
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

export function App() {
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
        prevRoomRef.current = null;
        setRoom(null);
        setRoomCode(null);
        setCustomQuestions(null);
        setMusicTracks(null);
        setHeaderLeaveOpen(false);
        syncRoomCodeToUrl(null);
        setError('房間已關閉');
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
    void adapter.loadCustomQuiz<MusicTrack>(roomCode).then((loaded) => {
      if (!cancelled && loaded && loaded.length > 0) {
        setMusicTracks(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [adapter, roomCode, gameId, musicMode, musicPlaylistVersion]);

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
          maxPlayers
        );
        if (initialTracks.length > 0) {
          await adapter.saveCustomQuiz(created.meta.code, initialTracks);
        }
        setRoom(created);
        setRoomCode(created.meta.code);
        setCustomQuestions(null);
        setMusicTracks(initialTracks);
        setInviteCode('');
        syncRoomCodeToUrl(created.meta.code);
        return;
      }

      // Default: Quick Quiz (compact IDs only — zero built-in question text synced!)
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
        maxPlayers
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

  return (
    <div className="min-h-dvh px-3 py-2.5 sm:px-6 sm:py-5">
      {/* Top Bar */}
      <header className="mx-auto mb-2.5 flex w-full max-w-5xl items-center justify-between sm:mb-4">
        <button
          type="button"
          onClick={() => {
            if (roomCode) setHeaderLeaveOpen(true);
          }}
          className="flex items-center gap-2 rounded-2xl bg-white/80 px-3 py-1.5 text-sm font-black text-stone-900 shadow-sm ring-1 ring-stone-200/70 backdrop-blur transition hover:bg-white"
        >
          <span className="text-lg">{theme === 'christmas' ? '🎄' : '🎉'}</span>
          <span>遊戲大廳</span>
        </button>

        {/* Simple read-only connection status + version indicator */}
        <div
          className={`inline-flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-extrabold shadow-sm ring-1 backdrop-blur transition-colors ${
            adapter.mode === 'firebase'
              ? showReconnecting
                ? 'bg-amber-50/95 text-amber-800 ring-amber-300'
                : 'bg-emerald-50/90 text-emerald-800 ring-emerald-200'
              : 'bg-amber-50/90 text-amber-800 ring-amber-200'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              adapter.mode === 'firebase'
                ? showReconnecting
                  ? 'animate-ping bg-amber-500'
                  : 'bg-emerald-500'
                : 'bg-amber-500'
            }`}
          />
          {adapter.mode === 'firebase' ? (
            showReconnecting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Database className="h-3.5 w-3.5" />
            )
          ) : (
            <Laptop className="h-3.5 w-3.5" />
          )}
          <span>
            {adapter.mode === 'firebase'
              ? showReconnecting
                ? '重連中...'
                : 'Firebase 已連線'
              : '本機模式'}
          </span>
          <span
            onClick={handleVersionTap}
            className="ml-0.5 select-none rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[10px] font-bold opacity-80"
          >
            {APP_VERSION}
          </span>
        </div>
      </header>

      {/* Error Toast */}
      {error && (
        <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 shadow-sm">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="ml-3 rounded-lg px-2 py-0.5 hover:bg-rose-100"
          >
            關閉
          </button>
        </div>
      )}

      {/* Main Content */}
      <main>
        {!room || !roomCode ? (
          <LobbyView
            name={name}
            initialRoomCode={inviteCode}
            onNameChange={setName}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            loading={loading}
          />
        ) : (
          <RoomStageShell
            key={room.meta.code}
            room={room}
            currentUserId={currentUserId}
            customQuestions={customQuestions}
            musicTracks={musicTracks}
            adapter={adapter}
            theme={theme}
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

      {/* Header Leave Room Confirmation Modal */}
      {headerLeaveOpen && roomCode && (
        <div
          onClick={() => setHeaderLeaveOpen(false)}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/55 p-4 backdrop-blur-sm"
        >
          <div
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
