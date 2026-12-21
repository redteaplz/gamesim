import { useEffect, useState } from 'react';
import { Database, Laptop } from 'lucide-react';
import { LobbyView } from './components/LobbyView';
import { WaitingRoomView } from './components/WaitingRoomView';
import {
  buildBankQuestions,
  DEFAULT_BANK_ID,
  getBankById,
} from './games/quick-quiz/questionBanks';
import { QuickQuizView } from './games/quick-quiz/QuickQuizView';
import type { QuizSettings } from './games/quick-quiz/types';
import { getRoomAdapter } from './platform/roomService';
import type { RoomAdapter, RoomData } from './platform/types';
import { loadSavedProfile, saveProfile } from './platform/utils';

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
      return;
    }
    const unsub = adapter.subscribeRoom(roomCode, (nextRoom) => {
      if (!nextRoom) {
        setRoom(null);
        setRoomCode(null);
        syncRoomCodeToUrl(null);
        setError('房間已關閉');
        return;
      }
      setRoom(nextRoom);
    });
    return () => unsub();
  }, [adapter, roomCode]);

  const handleCreateRoom = async (gameId: string, maxPlayers: number) => {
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
      const bank = getBankById(DEFAULT_BANK_ID);
      const questions = buildBankQuestions(DEFAULT_BANK_ID);
      const defaultSettings: QuizSettings = {
        bankId: bank.id,
        bankName: bank.name,
        questionCount: Math.min(10, questions.length),
        timeLimitSec: 30,
        questions,
        autoRevealWhenAllAnswered: true,
      };
      const created = await adapter.createRoom(
        gameId,
        user,
        defaultSettings as unknown as Record<string, unknown>,
        maxPlayers
      );
      setRoom(created);
      setRoomCode(created.meta.code);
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

        {/* Simple read-only connection status indicator */}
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
            onAvatarChange={setAvatar}
            onColorChange={setColor}
            adapter={adapter}
            onLeave={handleLeaveRoom}
          />
        ) : (
          <QuickQuizView
            room={room}
            currentUserId={currentUserId}
            adapter={adapter}
            onBackToLobby={() => void handleLeaveRoom()}
          />
        )}
      </main>
    </div>
  );
}

export default App;
