import type {
  GameHistoryEntry,
  GameHistoryPlayerRecord,
  PlayerState,
  RoomData,
  RoomStatus,
} from './types';

export function buildHistoryId(roomCode: string, timestamp: number): string {
  const safeCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `${Math.round(timestamp)}_${safeCode || 'ROOM'}`;
}

export function sanitizeHistorySettings(
  raw: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const compact: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(raw)) {
    // Omit large ID lists or legacy inline questions so history stays lean
    if (key === 'questions' || key === 'questionIds' || key === 'trackIds') {
      continue;
    }
    if (
      typeof val === 'string' ||
      typeof val === 'number' ||
      typeof val === 'boolean' ||
      val === null
    ) {
      compact[key] = val;
    }
  }
  return compact;
}

export function toHistoryPlayer(player: PlayerState): GameHistoryPlayerRecord {
  return {
    id: player.id,
    name: (player.name || '玩家').slice(0, 20),
    ...(player.isBot ? { isBot: true } : {}),
    color: player.color || 'red',
    hat: player.hat ?? null,
    joinedAt: typeof player.joinedAt === 'number' ? player.joinedAt : Date.now(),
    score: typeof player.score === 'number' ? player.score : 0,
    correctCount:
      typeof player.correctCount === 'number' ? player.correctCount : 0,
    maxStreak: typeof player.maxStreak === 'number' ? player.maxStreak : 0,
  };
}

export function buildHistoryPlayersMap(
  players: Record<string, PlayerState> | PlayerState[]
): Record<string, GameHistoryPlayerRecord> {
  const list = Array.isArray(players) ? players : Object.values(players || {});
  const map: Record<string, GameHistoryPlayerRecord> = {};
  for (const p of list) {
    if (!p || typeof p.id !== 'string' || !p.id) continue;
    map[p.id] = toHistoryPlayer(p);
  }
  return map;
}

export function buildHistoryEntryFromRoom(
  room: RoomData,
  overrides?: {
    id?: string;
    status?: RoomStatus;
    createdAt?: number;
    startedAt?: number | null;
    endedAt?: number | null;
    updatedAt?: number;
    roundCountPlayed?: number | null;
  }
): GameHistoryEntry {
  const now = overrides?.updatedAt ?? Date.now();
  const createdAt = overrides?.createdAt ?? room.meta.createdAt ?? now;
  const id =
    overrides?.id ||
    room.meta.historyId ||
    buildHistoryId(room.meta.code, createdAt);
  const playersMap = buildHistoryPlayersMap(room.players || {});
  const host = room.players?.[room.meta.hostId];
  return {
    id,
    roomCode: room.meta.code,
    gameId: room.meta.gameId,
    hostId: room.meta.hostId,
    hostName: (host?.name || '房主').slice(0, 20),
    maxPlayers: room.meta.maxPlayers || 8,
    status: overrides?.status ?? room.meta.status,
    createdAt,
    ...(overrides?.startedAt !== undefined
      ? { startedAt: overrides.startedAt }
      : {}),
    ...(overrides?.endedAt !== undefined ? { endedAt: overrides.endedAt } : {}),
    updatedAt: now,
    playerCount: Object.keys(playersMap).length,
    players: playersMap,
    settings: sanitizeHistorySettings(room.meta.settings),
    ...(overrides?.roundCountPlayed !== undefined
      ? { roundCountPlayed: overrides.roundCountPlayed }
      : {}),
  };
}
