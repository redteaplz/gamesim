import { useEffect, useState } from 'react';
import { Database, Laptop } from 'lucide-react';
import { LobbyView } from './components/LobbyView';
import { WaitingRoomView } from './components/WaitingRoomView';
import {
  DEFAULT_PLAYLIST_ID,
  loadPresetPlaylist,
  PRESET_PLAYLISTS,
} from './games/music-quiz/itunesApi';
import { MusicQuizView } from './games/music-quiz/MusicQuizView';
import type { MusicQuizSettings, MusicTrack } from './games/music-quiz/types';
import {
  buildBankQuestionIds,
  CUSTOM_BANK_ID,
  DEFAULT_BANK_ID,
  getBankById,
} from './games/quick-quiz/questionBanks';
import { QuickQuizView } from './games/quick-quiz/QuickQuizView';
import type { QuizQuestion, QuizSettings } from './games/quick-quiz/types';
import { getRoomAdapter } from './platform/roomService';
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
  const [avatar, setAvatar] = useState(initialProfile.avatar);
  const [color, setColor] = useState(initialProfile.color);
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

  // Persist profile locally
  useEffect(() => {
    saveProfile({ name, avatar, color });
  }, [name, avatar, color]);

  // Subscribe to active room
  useEffect(() => {
    if (!roomCode) {
      setRoom(null);
      setCustomQuestions(null);
      setMusicTracks(null);
      return;
    }
    const unsub = adapter.subscribeRoom(roomCode, (nextRoom) => {
      if (!nextRoom) {
        setRoom(null);
        setRoomCode(null);
        setCustomQuestions(null);
        setMusicTracks(null);
        syncRoomCodeToUrl(null);
        setError('房間已關閉');
        return;
      }
      setRoom(nextRoom);
    });
    return () => unsub();
  }, [adapter, roomCode]);

  // Fetch out-of-band quiz/playlist data via one-time get() from roomQuizzes/{code}
  const gameId = room?.meta.gameId;
  const quizSettings = room?.meta.settings as unknown as
    | QuizSettings
    | undefined;
  const musicSettings = room?.meta.settings as unknown as
    | MusicQuizSettings
    | undefined;

  const customBankActive =
    gameId === 'quick-quiz' && quizSettings?.bankId === CUSTOM_BANK_ID;
  const customQuizVersion = quizSettings?.customVersion ?? 0;
  const musicPlaylistVersion =
    gameId === 'music-quiz' ? musicSettings?.playlistVersion ?? 0 : 0;
  const musicMode =
    gameId === 'music-quiz' ? musicSettings?.mode || 'playlist' : 'playlist';

  useEffect(() => {
    if (!roomCode || !customBankActive) return;
    let cancelled = false;
    void adapter.loadCustomQuiz<QuizQuestion>(roomCode).then((loaded) => {
      if (!cancelled && loaded && loaded.length > 0) {
        setCustomQuestions(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [adapter, roomCode, customBankActive, customQuizVersion]);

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
        avatar,
        color,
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
        bankName: bank.name,
        questionCount: Math.min(10, questionIds.length),
        totalAvailable: questionIds.length,
        timeLimitSec: 30,
        questionIds,
        autoRevealWhenAllAnswered: true,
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
        avatar,
        color,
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
    if (roomCode && currentUserId) {
      try {
        await adapter.leaveRoom(roomCode, currentUserId);
      } catch {
        // ignore
      }
    }
    setRoomCode(null);
    setRoom(null);
    setCustomQuestions(null);
    setMusicTracks(null);
    setInviteCode('');
    syncRoomCodeToUrl(null);
  };

  return (
    <div className="min-h-dvh px-3 py-2.5 sm:px-6 sm:py-5">
      {/* Top Bar */}
      <header className="mx-auto mb-2.5 flex w-full max-w-5xl items-center justify-between sm:mb-4">
        <button
          type="button"
          onClick={() => {
            if (roomCode) void handleLeaveRoom();
          }}
          className="flex items-center gap-2 rounded-2xl bg-white/80 px-3 py-1.5 text-sm font-black text-stone-900 shadow-sm ring-1 ring-stone-200/70 backdrop-blur transition hover:bg-white"
        >
          <span className="text-lg">🎉</span>
          <span>遊戲大廳</span>
        </button>

        {/* Simple read-only connection status + version indicator */}
        <div
          className={`inline-flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-extrabold shadow-sm ring-1 backdrop-blur ${
            adapter.mode === 'firebase'
              ? 'bg-emerald-50/90 text-emerald-800 ring-emerald-200'
              : 'bg-amber-50/90 text-amber-800 ring-amber-200'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              adapter.mode === 'firebase' ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {adapter.mode === 'firebase' ? (
            <Database className="h-3.5 w-3.5" />
          ) : (
            <Laptop className="h-3.5 w-3.5" />
          )}
          <span>
            {adapter.mode === 'firebase' ? 'Firebase 已連線' : '本機模式'}
          </span>
          <span className="ml-0.5 rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[10px] font-bold opacity-80">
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
        ) : room.meta.status === 'waiting' ? (
          <WaitingRoomView
            room={room}
            currentUserId={currentUserId}
            currentAvatar={avatar}
            currentColor={color}
            customQuestions={customQuestions}
            musicTracks={musicTracks}
            onCustomQuestionsLoaded={setCustomQuestions}
            onMusicTracksLoaded={setMusicTracks}
            onAvatarChange={setAvatar}
            onColorChange={setColor}
            adapter={adapter}
            onLeave={handleLeaveRoom}
          />
        ) : room.meta.gameId === 'music-quiz' ? (
          <MusicQuizView
            room={room}
            currentUserId={currentUserId}
            tracks={musicTracks}
            adapter={adapter}
            onBackToLobby={() => void handleLeaveRoom()}
          />
        ) : (
          <QuickQuizView
            room={room}
            currentUserId={currentUserId}
            customQuestions={customQuestions}
            adapter={adapter}
            onBackToLobby={() => void handleLeaveRoom()}
          />
        )}
      </main>
    </div>
  );
}

export default App;
