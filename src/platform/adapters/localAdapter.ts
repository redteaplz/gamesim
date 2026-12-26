import {
  buildHistoryEntryFromRoom,
  buildHistoryId,
  toHistoryPlayer,
} from '../gameHistory';
import { randomFloorSpot } from '../roomGeometry';
import type {
  GameHistoryEntry,
  GameHistoryPlayerRecord,
  GardenPlotActionResult,
  GardenPlotRecord,
  PlayerProfile,
  PlayerState,
  RoomAdapter,
  RoomData,
  RoomMeta,
  WardrobeLockResult,
} from '../types';
import {
  generateId,
  generateRoomCode,
  pickRandomUnusedColor,
} from '../utils';

const ROOMS_PREFIX = 'partyhub_room_v1_';
const QUIZZES_PREFIX = 'partyhub_quiz_v1_';
const HISTORY_STORAGE_KEY = 'partyhub_history_v1';
const USER_KEY = 'partyhub_local_user_id_v1';
const CHANNEL_NAME = 'partyhub_realtime_v1';
const WARDROBE_LOCK_TTL_MS = 45_000;

export function loadLocalGameHistory(): GameHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, GameHistoryEntry>;
    if (!parsed || typeof parsed !== 'object') return [];
    return Object.values(parsed)
      .filter((e): e is GameHistoryEntry => Boolean(e && e.id && e.roomCode))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch {
    return [];
  }
}

export function deleteLocalGameHistory(historyId: string): void {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, GameHistoryEntry>;
    if (!parsed || typeof parsed !== 'object') return;
    delete parsed[historyId];
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore
  }
}

function applyPathPatch(root: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return;

  let cursor: Record<string, unknown> = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const next = cursor[key];
    if (!next || typeof next !== 'object' || Array.isArray(next)) {
      if (value === null || value === undefined) return;
      cursor[key] = {};
    }
    cursor = cursor[key] as Record<string, unknown>;
  }

  const last = parts[parts.length - 1];
  if (value === null || value === undefined) {
    delete cursor[last];
  } else {
    cursor[last] = value;
  }
}

export class LocalRoomAdapter implements RoomAdapter {
  readonly mode = 'local' as const;
  private user: PlayerProfile | null = null;
  private channel: BroadcastChannel | null = null;
  private listeners = new Map<string, Set<(room: RoomData | null) => void>>();

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event) => {
          const code = event.data?.code as string | undefined;
          if (code) {
            this.emit(code);
          }
        };
      } catch {
        this.channel = null;
      }
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (event.key?.startsWith(ROOMS_PREFIX)) {
          const code = event.key.slice(ROOMS_PREFIX.length);
          this.emit(code);
        }
      });
    }
  }

  private getRoomKey(code: string): string {
    return `${ROOMS_PREFIX}${code.toUpperCase()}`;
  }

  private getQuizKey(code: string): string {
    return `${QUIZZES_PREFIX}${code.toUpperCase()}`;
  }

  private readRoom(code: string): RoomData | null {
    try {
      const raw = localStorage.getItem(this.getRoomKey(code));
      if (!raw) return null;
      return JSON.parse(raw) as RoomData;
    } catch {
      return null;
    }
  }

  private writeRoom(code: string, room: RoomData | null) {
    const upper = code.toUpperCase();
    try {
      if (!room) {
        localStorage.removeItem(this.getRoomKey(upper));
        localStorage.removeItem(this.getQuizKey(upper));
      } else {
        localStorage.setItem(this.getRoomKey(upper), JSON.stringify(room));
      }
    } catch {
      // ignore storage quota errors
    }
    this.emit(upper);
    try {
      this.channel?.postMessage({ code: upper });
    } catch {
      // ignore
    }
  }

  private emit(code: string) {
    const upper = code.toUpperCase();
    const subs = this.listeners.get(upper);
    if (!subs || subs.size === 0) return;
    const room = this.readRoom(upper);
    subs.forEach((cb) => cb(room));
  }

  async ensureUser(profile?: Partial<PlayerProfile>): Promise<PlayerProfile> {
    let id = '';
    try {
      id = sessionStorage.getItem(USER_KEY) || '';
      if (!id) {
        id = generateId('u');
        sessionStorage.setItem(USER_KEY, id);
      }
    } catch {
      id = this.user?.id || generateId('u');
    }

    this.user = {
      id,
      name: profile?.name?.trim() || this.user?.name || '玩家',
      color: profile?.color || this.user?.color || pickRandomUnusedColor([]),
      hat: profile?.hat ?? null,
    };
    return this.user;
  }

  getCurrentUser(): PlayerProfile | null {
    return this.user;
  }

  async createRoom(
    gameId: string,
    profile: PlayerProfile,
    settings: Record<string, unknown>,
    maxPlayers = 8,
    options?: { strictHost?: boolean; fixedCode?: string }
  ): Promise<RoomData> {
    const user = await this.ensureUser(profile);
    const fixedCode = options?.fixedCode?.trim().toUpperCase() || null;
    let code: string;
    if (fixedCode) {
      if (this.readRoom(fixedCode)) {
        throw new Error(
          `跨年活動一次只能開一間房（房號 ${fixedCode}），目前已存在房間！請直接加入 ${fixedCode} 或等房間結束後再試。`
        );
      }
      code = fixedCode;
    } else {
      code = generateRoomCode(4);
      while (this.readRoom(code)) {
        code = generateRoomCode(4);
      }
    }

    const clampedMax = Math.min(30, Math.max(2, Math.round(maxPlayers)));
    const now = this.getServerNow();
    const spawn = randomFloorSpot();
    const assignedColor = pickRandomUnusedColor([]);
    const player: PlayerState = {
      id: user.id,
      name: user.name,
      color: assignedColor,
      hat: null,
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

    const historyId = buildHistoryId(code, now);
    const room: RoomData = {
      meta: {
        code,
        hostId: user.id,
        gameId,
        maxPlayers: clampedMax,
        status: 'waiting',
        createdAt: now,
        historyId,
        ...(options?.strictHost ? { strictHost: true } : {}),
        wardrobeLock: null,
        settings,
      },
      players: {
        [user.id]: player,
      },
      state: null,
      actions: null,
    };

    this.writeRoom(code, room);
    void this.recordHistory(
      buildHistoryEntryFromRoom(room, {
        id: historyId,
        createdAt: now,
        updatedAt: now,
      })
    );
    return room;
  }

  async joinRoom(code: string, profile: PlayerProfile): Promise<RoomData> {
    const upper = code.trim().toUpperCase();
    const room = this.readRoom(upper);
    if (!room) {
      throw new Error(`找不到房間「${upper}」，請確認房號是否正確`);
    }
    const user = await this.ensureUser(profile);
    const rawExisting = room.players[user.id];
    const existing =
      rawExisting && typeof rawExisting.id === 'string' && rawExisting.id
        ? rawExisting
        : undefined;
    if (!existing && room.meta.status === 'playing') {
      throw new Error(`房間「${upper}」遊戲正在進行中，請等待本局結束後再加入`);
    }
    const limit = room.meta.maxPlayers || 8;
    if (
      !existing &&
      Object.values(room.players || {}).filter((p) => Boolean(p?.id)).length >=
        limit
    ) {
      throw new Error(`房間「${upper}」人數已滿（上限 ${limit} 人）`);
    }
    const now = this.getServerNow();
    const spawn = randomFloorSpot();

    const otherColors = Object.values(room.players || {})
      .filter((p) => p.id !== user.id)
      .map((p) => p.color || '')
      .filter(Boolean);
    const otherColorSet = new Set(otherColors);

    const assignedColor =
      existing?.color && !otherColorSet.has(existing.color)
        ? existing.color
        : pickRandomUnusedColor(otherColors);

    room.players[user.id] = existing
      ? {
          ...existing,
          name: user.name,
          color: assignedColor,
          hat: existing.hat ?? null,
          online: true,
        }
      : {
          id: user.id,
          name: user.name,
          color: assignedColor,
          hat: null,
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

    this.writeRoom(upper, room);
    if (room.meta.historyId) {
      void this.upsertHistoryPlayer(
        room.meta.historyId,
        toHistoryPlayer(room.players[user.id])
      );
    }
    return room;
  }

  async leaveRoom(code: string, playerId: string): Promise<void> {
    const upper = code.toUpperCase();
    const room = this.readRoom(upper);
    if (!room) return;
    delete room.players[playerId];
    if (room.meta.wardrobeLock?.playerId === playerId) {
      room.meta.wardrobeLock = null;
    }
    const remaining = Object.values(room.players).filter((p) => !p.isBot);
    if (remaining.length === 0) {
      this.writeRoom(upper, null);
      return;
    }
    if (room.meta.hostId === playerId) {
      remaining.sort((a, b) => a.joinedAt - b.joinedAt);
      room.meta.hostId = remaining[0].id;
    }
    this.writeRoom(upper, room);
  }

  subscribeRoom(
    code: string,
    onUpdate: (room: RoomData | null) => void
  ): () => void {
    const upper = code.toUpperCase();
    let set = this.listeners.get(upper);
    if (!set) {
      set = new Set();
      this.listeners.set(upper, set);
    }
    set.add(onUpdate);
    onUpdate(this.readRoom(upper));
    return () => {
      set?.delete(onUpdate);
      if (set && set.size === 0) {
        this.listeners.delete(upper);
      }
    };
  }

  async patchRoom(code: string, updates: Record<string, unknown>): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    const target = room as unknown as Record<string, unknown>;
    for (const [path, val] of Object.entries(updates)) {
      applyPathPatch(target, path, val);
    }
    this.writeRoom(code, room);
  }

  async updateMeta(code: string, patch: Partial<RoomMeta>): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    room.meta = { ...room.meta, ...patch };
    this.writeRoom(code, room);
  }

  async updateSettings(
    code: string,
    settings: Record<string, unknown>
  ): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    room.meta = { ...room.meta, settings };
    this.writeRoom(code, room);
  }

  async updatePlayer(
    code: string,
    playerId: string,
    patch: Partial<PlayerState>
  ): Promise<void> {
    const room = this.readRoom(code);
    if (!room || !room.players[playerId]) return;
    room.players[playerId] = { ...room.players[playerId], ...patch };
    this.writeRoom(code, room);
  }

  async addBotPlayer(code: string, bot: PlayerState): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    room.players[bot.id] = bot;
    this.writeRoom(code, room);
  }

  async removePlayer(code: string, playerId: string): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    delete room.players[playerId];
    if (room.meta.wardrobeLock?.playerId === playerId) {
      room.meta.wardrobeLock = null;
    }
    this.writeRoom(code, room);
  }

  async acquireWardrobeLock(
    code: string,
    playerId: string
  ): Promise<WardrobeLockResult> {
    const room = this.readRoom(code);
    if (!room) return { acquired: false, ownerId: null };
    const now = this.getServerNow();
    const current = room.meta.wardrobeLock;
    if (current && current.playerId !== playerId) {
      const owner = room.players[current.playerId];
      const isAlive = Boolean(owner && owner.online !== false);
      const isFresh = now - current.lockedAt < WARDROBE_LOCK_TTL_MS;
      if (isAlive && isFresh) {
        return { acquired: false, ownerId: current.playerId };
      }
    }
    room.meta.wardrobeLock = { playerId, lockedAt: now };
    this.writeRoom(code, room);
    return { acquired: true, ownerId: playerId };
  }

  async releaseWardrobeLock(code: string, playerId: string): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    if (room.meta.wardrobeLock?.playerId === playerId) {
      room.meta.wardrobeLock = null;
      this.writeRoom(code, room);
    }
  }

  async runGardenPlotAction(
    code: string,
    plotIndex: number,
    action: 'plant' | 'water' | 'harvest',
    playerId: string,
    options?: { cropId?: string; growMs?: number; waterBoostMs?: number }
  ): Promise<GardenPlotActionResult> {
    if (plotIndex < 0 || plotIndex > 5) {
      return { ok: false, reason: 'missing' };
    }
    const room = this.readRoom(code);
    if (!room) return { ok: false, reason: 'missing' };
    const now = this.getServerNow();
    const growMs = options?.growMs ?? 4000;
    const waterBoostMs = options?.waterBoostMs ?? 650;
    const key = String(plotIndex);
    const plots: Record<string, GardenPlotRecord | null> = {
      ...(room.meta.gardenPlots ?? {}),
    };
    const current = plots[key] ?? null;

    if (action === 'plant') {
      if (current && current.status !== 'empty') {
        return { ok: false, reason: 'occupied', plot: current };
      }
      const next: GardenPlotRecord = {
        status: 'growing',
        cropId: options?.cropId ?? 'cabbage',
        readyAt: now + growMs,
        plantedBy: playerId,
        harvestedBy: null,
        t: now,
      };
      plots[key] = next;
      room.meta.gardenPlots = plots;
      this.writeRoom(code, room);
      return { ok: true, plot: next };
    }

    if (action === 'water') {
      if (!current || current.status !== 'growing' || (current.readyAt ?? 0) <= now) {
        return { ok: false, reason: 'not_ready', plot: current };
      }
      const next: GardenPlotRecord = {
        ...current,
        readyAt: Math.max(now + 200, (current.readyAt ?? now) - waterBoostMs),
        t: now,
      };
      plots[key] = next;
      room.meta.gardenPlots = plots;
      this.writeRoom(code, room);
      return { ok: true, plot: next };
    }

    if (!current || current.status === 'empty' || !current.cropId) {
      return {
        ok: false,
        reason:
          current?.harvestedBy && current.harvestedBy !== playerId
            ? 'already_harvested'
            : 'not_ready',
        plot: current,
      };
    }
    const isMature =
      current.status === 'ready' ||
      (current.status === 'growing' && (current.readyAt ?? Infinity) <= now);
    if (!isMature) {
      return { ok: false, reason: 'not_ready', plot: current };
    }

    const harvestedCropId = current.cropId;
    const next: GardenPlotRecord = {
      status: 'empty',
      cropId: null,
      readyAt: null,
      plantedBy: null,
      harvestedBy: playerId,
      t: now,
    };
    plots[key] = next;
    room.meta.gardenPlots = plots;
    this.writeRoom(code, room);
    return { ok: true, plot: next, harvestedCropId };
  }

  async claimHostIfOffline(
    code: string,
    playerId: string,
    expectedOfflineHostId: string
  ): Promise<boolean> {
    const room = this.readRoom(code);
    if (!room || room.meta.hostId !== expectedOfflineHostId) return false;
    room.meta.hostId = playerId;
    this.writeRoom(code, room);
    return true;
  }

  async setGameState(
    code: string,
    state: Record<string, unknown> | null
  ): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    room.state = state;
    this.writeRoom(code, room);
  }

  async updateGameStateIfMatch(
    code: string,
    expectedRoundIndex: number,
    expectedPhase: string,
    nextState: Record<string, unknown>
  ): Promise<boolean> {
    const room = this.readRoom(code);
    if (
      !room ||
      !room.state ||
      room.state.roundIndex !== expectedRoundIndex ||
      room.state.phase !== expectedPhase
    ) {
      return false;
    }
    room.state = nextState;
    this.writeRoom(code, room);
    return true;
  }

  async submitAction(
    code: string,
    bucket: string,
    playerId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    if (!room.actions) room.actions = {};
    if (!room.actions[bucket]) room.actions[bucket] = {};
    room.actions[bucket][playerId] = payload;
    this.writeRoom(code, room);
  }

  async submitFeedMessage(
    code: string,
    bucket: string,
    msgId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    if (!room.feed) room.feed = {};
    if (!room.feed[bucket]) room.feed[bucket] = {};
    room.feed[bucket][msgId] = payload;
    this.writeRoom(code, room);
  }

  async submitQuizAnswer(
    code: string,
    bucket: string,
    playerId: string,
    optionIndex: number
  ): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    const now = this.getServerNow();
    if (!room.actions) room.actions = {};
    if (!room.actions[bucket]) room.actions[bucket] = {};
    if (room.actions[bucket][playerId]) return;
    room.actions[bucket][playerId] = {
      answered: true,
      optionIndex,
      answeredAt: now,
    };
    this.writeRoom(code, room);
  }

  async loadQuizSubmissions(
    code: string,
    bucket: string
  ): Promise<Record<string, { optionIndex: number; answeredAt: number }>> {
    const room = this.readRoom(code);
    const raw = (room?.actions?.[bucket] || {}) as Record<
      string,
      { optionIndex?: number; answeredAt?: number }
    >;
    const out: Record<string, { optionIndex: number; answeredAt: number }> = {};
    for (const [uid, rec] of Object.entries(raw)) {
      if (rec && typeof rec.optionIndex === 'number' && typeof rec.answeredAt === 'number') {
        out[uid] = { optionIndex: rec.optionIndex, answeredAt: rec.answeredAt };
      }
    }
    return out;
  }

  async clearQuizSubmissions(_code: string, _bucket?: string): Promise<void> {
    // Stored inline with local actions in local mode; cleared by actions pruning.
  }

  async clearActions(code: string, bucket?: string): Promise<void> {
    const room = this.readRoom(code);
    if (!room) return;
    if (!bucket) {
      room.actions = null;
    } else if (room.actions) {
      delete room.actions[bucket];
    }
    this.writeRoom(code, room);
  }

  async saveCustomQuiz(code: string, questions: unknown[]): Promise<void> {
    try {
      localStorage.setItem(this.getQuizKey(code), JSON.stringify(questions));
    } catch {
      // ignore
    }
  }

  async loadCustomQuiz<T = unknown>(code: string): Promise<T[] | null> {
    try {
      const raw = localStorage.getItem(this.getQuizKey(code));
      if (!raw) return null;
      return JSON.parse(raw) as T[];
    } catch {
      return null;
    }
  }

  private readAllHistory(): Record<string, GameHistoryEntry> {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, GameHistoryEntry>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private writeAllHistory(map: Record<string, GameHistoryEntry>): void {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore quota
    }
  }

  async recordHistory(entry: GameHistoryEntry): Promise<void> {
    const map = this.readAllHistory();
    map[entry.id] = entry;
    this.writeAllHistory(map);
  }

  async updateHistory(
    historyId: string,
    patch: Record<string, unknown>
  ): Promise<void> {
    const map = this.readAllHistory();
    const existing = map[historyId];
    if (!existing) return;
    const copy = JSON.parse(JSON.stringify(existing)) as Record<string, unknown>;
    for (const [k, v] of Object.entries(patch)) {
      applyPathPatch(copy, k, v);
    }
    map[historyId] = copy as unknown as GameHistoryEntry;
    this.writeAllHistory(map);
  }

  async upsertHistoryPlayer(
    historyId: string,
    player: GameHistoryPlayerRecord
  ): Promise<void> {
    const map = this.readAllHistory();
    const existing = map[historyId];
    if (!existing) return;
    existing.players = existing.players || {};
    existing.players[player.id] = player;
    existing.playerCount = Object.keys(existing.players).length;
    existing.updatedAt = Date.now();
    this.writeAllHistory(map);
  }

  getServerNow(): number {
    return Date.now();
  }

  getServerTimestamp(): unknown {
    return Date.now();
  }
}
