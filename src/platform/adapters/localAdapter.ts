import {
  buildHistoryEntryFromRoom,
  buildHistoryId,
  toHistoryPlayer,
} from '../gameHistory';
import { randomFloorSpot } from '../roomGeometry';
import { NEWYEAR_ROOM_CODE } from '../theme';
import type {
  GameChatMessage,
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
const PRIV_STATES_PREFIX = 'partyhub_pstate_v1_';
const PRIV_ACTIONS_PREFIX = 'partyhub_paction_v1_';
const DRAW_STROKES_PREFIX = 'partyhub_draw_v1_';
const GAME_CHAT_PREFIX = 'partyhub_gchat_v1_';
const PLAZA_CHAT_PREFIX = 'partyhub_pchat_v1_';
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

export function closeLocalGameHistoryEntries(historyIds: string[]): void {
  if (historyIds.length === 0) return;
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, GameHistoryEntry>;
    if (!parsed || typeof parsed !== 'object') return;
    const now = Date.now();
    for (const id of historyIds) {
      if (parsed[id]) {
        parsed[id] = {
          ...parsed[id],
          status: 'finished',
          endedAt: now,
          updatedAt: now,
        };
      }
    }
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
  private privateStateListeners = new Map<
    string,
    Set<(state: Record<string, unknown> | null) => void>
  >();
  private privateActionListeners = new Map<
    string,
    Set<(actions: Record<string, Record<string, unknown>>) => void>
  >();
  private drawStrokeListeners = new Map<
    string,
    Set<(strokes: Record<string, Record<string, unknown>> | null) => void>
  >();
  private gameChatListeners = new Map<
    string,
    Set<(messages: GameChatMessage[]) => void>
  >();
  private plazaChatListeners = new Map<
    string,
    Set<{
      cb: (messages: GameChatMessage[], addedMessage: GameChatMessage | null) => void;
      limit: number;
      seenIds: Set<string>;
    }>
  >();

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event) => {
          const kind = event.data?.kind as string | undefined;
          const code = event.data?.code as string | undefined;
          if (!code) return;
          if (kind === 'pstate') {
            const uid = event.data?.uid as string | undefined;
            if (uid) this.emitPrivateState(code, uid);
            else this.emitAllPrivateStates(code);
          } else if (kind === 'paction') {
            this.emitPrivateActions(code);
          } else if (kind === 'draw') {
            this.emitDrawStrokes(code);
          } else if (kind === 'gchat') {
            const bucket = event.data?.bucket as string | undefined;
            if (bucket) this.emitGameChat(code, bucket);
            else this.emitAllGameChats(code);
          } else if (kind === 'pchat') {
            this.emitPlazaChat(code);
          } else {
            this.emit(code);
          }
        };
      } catch {
        this.channel = null;
      }
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (!event.key) return;
        if (event.key.startsWith(ROOMS_PREFIX)) {
          this.emit(event.key.slice(ROOMS_PREFIX.length));
        } else if (event.key.startsWith(PRIV_STATES_PREFIX)) {
          this.emitAllPrivateStates(event.key.slice(PRIV_STATES_PREFIX.length));
        } else if (event.key.startsWith(PRIV_ACTIONS_PREFIX)) {
          this.emitPrivateActions(event.key.slice(PRIV_ACTIONS_PREFIX.length));
        } else if (event.key.startsWith(DRAW_STROKES_PREFIX)) {
          this.emitDrawStrokes(event.key.slice(DRAW_STROKES_PREFIX.length));
        } else if (event.key.startsWith(GAME_CHAT_PREFIX)) {
          this.emitAllGameChats(event.key.slice(GAME_CHAT_PREFIX.length));
        } else if (event.key.startsWith(PLAZA_CHAT_PREFIX)) {
          this.emitPlazaChat(event.key.slice(PLAZA_CHAT_PREFIX.length));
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

  private getPrivateStatesKey(code: string): string {
    return `${PRIV_STATES_PREFIX}${code.toUpperCase()}`;
  }

  private getPrivateActionsKey(code: string): string {
    return `${PRIV_ACTIONS_PREFIX}${code.toUpperCase()}`;
  }

  private getDrawStrokesKey(code: string): string {
    return `${DRAW_STROKES_PREFIX}${code.toUpperCase()}`;
  }

  private getGameChatKey(code: string): string {
    return `${GAME_CHAT_PREFIX}${code.toUpperCase()}`;
  }

  private getPlazaChatKey(code: string): string {
    return `${PLAZA_CHAT_PREFIX}${code.toUpperCase()}`;
  }

  private readPrivateStates(
    code: string
  ): Record<string, Record<string, unknown>> {
    try {
      const raw = localStorage.getItem(this.getPrivateStatesKey(code));
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private writePrivateStates(
    code: string,
    states: Record<string, Record<string, unknown>> | null,
    changedUid?: string
  ): void {
    const upper = code.toUpperCase();
    try {
      if (!states || Object.keys(states).length === 0) {
        localStorage.removeItem(this.getPrivateStatesKey(upper));
      } else {
        localStorage.setItem(this.getPrivateStatesKey(upper), JSON.stringify(states));
      }
    } catch {
      // ignore quota
    }
    if (changedUid) this.emitPrivateState(upper, changedUid);
    else this.emitAllPrivateStates(upper);
    try {
      this.channel?.postMessage({ kind: 'pstate', code: upper, uid: changedUid });
    } catch {
      // ignore
    }
  }

  private readPrivateActions(
    code: string
  ): Record<string, Record<string, unknown>> {
    try {
      const raw = localStorage.getItem(this.getPrivateActionsKey(code));
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private writePrivateActions(
    code: string,
    actions: Record<string, Record<string, unknown>> | null
  ): void {
    const upper = code.toUpperCase();
    try {
      if (!actions || Object.keys(actions).length === 0) {
        localStorage.removeItem(this.getPrivateActionsKey(upper));
      } else {
        localStorage.setItem(
          this.getPrivateActionsKey(upper),
          JSON.stringify(actions)
        );
      }
    } catch {
      // ignore quota
    }
    this.emitPrivateActions(upper);
    try {
      this.channel?.postMessage({ kind: 'paction', code: upper });
    } catch {
      // ignore
    }
  }

  private emitPrivateState(code: string, uid: string): void {
    const upper = code.toUpperCase();
    const key = `${upper}::${uid}`;
    const subs = this.privateStateListeners.get(key);
    if (!subs || subs.size === 0) return;
    const all = this.readPrivateStates(upper);
    const val = all[uid] ?? null;
    subs.forEach((cb) => cb(val));
  }

  private emitAllPrivateStates(code: string): void {
    const upper = code.toUpperCase();
    const prefix = `${upper}::`;
    const all = this.readPrivateStates(upper);
    for (const [key, subs] of this.privateStateListeners.entries()) {
      if (!key.startsWith(prefix)) continue;
      const uid = key.slice(prefix.length);
      const val = all[uid] ?? null;
      subs.forEach((cb) => cb(val));
    }
  }

  private emitPrivateActions(code: string): void {
    const upper = code.toUpperCase();
    const subs = this.privateActionListeners.get(upper);
    if (!subs || subs.size === 0) return;
    const all = this.readPrivateActions(upper);
    subs.forEach((cb) => cb(all));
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
        localStorage.removeItem(this.getPlazaChatKey(upper));
        localStorage.removeItem(this.getQuizKey(upper));
        localStorage.removeItem(this.getPrivateStatesKey(upper));
        localStorage.removeItem(this.getPrivateActionsKey(upper));
        localStorage.removeItem(this.getDrawStrokesKey(upper));
        localStorage.removeItem(this.getGameChatKey(upper));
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
    options?: {
      strictHost?: boolean;
      fixedCode?: string;
      testRoom?: boolean;
      theme?: import('../theme').AppThemeId;
    }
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
      ready: false,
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
        ...(code === NEWYEAR_ROOM_CODE ? { preserveHost: true } : {}),
        ...(options?.testRoom ? { testRoom: true } : {}),
        ...(options?.theme ? { theme: options.theme } : {}),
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
    const isPartialReadyPlaying =
      Array.isArray(room.meta.playingPlayerIds) &&
      room.meta.playingPlayerIds.length > 0;
    if (!existing && room.meta.status === 'playing' && !isPartialReadyPlaying) {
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
          ...(room.meta.status === 'waiting' ? { ready: false } : {}),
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
    const onlineRemaining = remaining.filter((p) => p.online !== false);
    if (
      remaining.length === 0 ||
      (room.meta.hostId === playerId && onlineRemaining.length === 0)
    ) {
      if (room.meta.historyId && room.meta.status !== 'finished') {
        const now = this.getServerNow();
        void this.updateHistory(room.meta.historyId, {
          status: 'finished',
          endedAt: now,
          updatedAt: now,
        });
      }
      this.writeRoom(upper, null);
      return;
    }
    if (room.meta.hostId === playerId) {
      const playingIdSet =
        Array.isArray(room.meta.playingPlayerIds) &&
        room.meta.playingPlayerIds.length > 0
          ? new Set(room.meta.playingPlayerIds)
          : null;
      onlineRemaining.sort((a, b) => {
        if (playingIdSet) {
          const aPlaying = playingIdSet.has(a.id) ? 0 : 1;
          const bPlaying = playingIdSet.has(b.id) ? 0 : 1;
          if (aPlaying !== bPlaying) return aPlaying - bPlaying;
        }
        return a.joinedAt - b.joinedAt;
      });
      const nextHost = onlineRemaining[0];
      room.meta.hostId = nextHost.id;
      if (
        playingIdSet &&
        room.meta.status === 'playing' &&
        !playingIdSet.has(nextHost.id)
      ) {
        room.meta.status = 'waiting';
        room.meta.playingPlayerIds = undefined;
        room.meta.playingPlayerMap = undefined;
        room.state = null;
        room.actions = null;
      }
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
    const upper = code.trim().toUpperCase();
    const room = this.readRoom(upper);
    if (
      !room ||
      upper === NEWYEAR_ROOM_CODE ||
      room.meta.strictHost ||
      room.meta.preserveHost ||
      room.meta.hostId !== expectedOfflineHostId
    ) {
      return false;
    }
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

  async submitPrivateAction(
    code: string,
    msgId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    const actions = this.readPrivateActions(code);
    actions[msgId] = { ...payload, at: this.getServerNow() };
    this.writePrivateActions(code, actions);
  }

  subscribePrivateActions(
    code: string,
    onUpdate: (actions: Record<string, Record<string, unknown>>) => void
  ): () => void {
    const upper = code.toUpperCase();
    let set = this.privateActionListeners.get(upper);
    if (!set) {
      set = new Set();
      this.privateActionListeners.set(upper, set);
    }
    set.add(onUpdate);
    onUpdate(this.readPrivateActions(upper));
    return () => {
      set?.delete(onUpdate);
      if (set && set.size === 0) {
        this.privateActionListeners.delete(upper);
      }
    };
  }

  async clearPrivateActions(code: string, msgIds?: string[]): Promise<void> {
    if (!msgIds) {
      this.writePrivateActions(code, null);
      return;
    }
    if (msgIds.length === 0) return;
    const actions = this.readPrivateActions(code);
    let changed = false;
    for (const id of msgIds) {
      if (id in actions) {
        delete actions[id];
        changed = true;
      }
    }
    if (changed) this.writePrivateActions(code, actions);
  }

  async setPrivateState(
    code: string,
    playerId: string,
    state: Record<string, unknown> | null
  ): Promise<void> {
    const all = this.readPrivateStates(code);
    if (state === null) {
      delete all[playerId];
    } else {
      all[playerId] = state;
    }
    this.writePrivateStates(code, all, playerId);
  }

  async patchPrivateStates(
    code: string,
    updates: Record<string, Record<string, unknown> | null>
  ): Promise<void> {
    const keys = Object.keys(updates);
    if (keys.length === 0) return;
    const all = this.readPrivateStates(code);
    for (const [uid, val] of Object.entries(updates)) {
      if (val === null) delete all[uid];
      else all[uid] = val;
    }
    this.writePrivateStates(code, all);
  }

  subscribePrivateState(
    code: string,
    playerId: string,
    onUpdate: (state: Record<string, unknown> | null) => void
  ): () => void {
    const upper = code.toUpperCase();
    const key = `${upper}::${playerId}`;
    let set = this.privateStateListeners.get(key);
    if (!set) {
      set = new Set();
      this.privateStateListeners.set(key, set);
    }
    set.add(onUpdate);
    onUpdate(this.readPrivateStates(upper)[playerId] ?? null);
    return () => {
      set?.delete(onUpdate);
      if (set && set.size === 0) {
        this.privateStateListeners.delete(key);
      }
    };
  }

  async clearRoomPrivateData(code: string): Promise<void> {
    this.writePrivateStates(code, null);
    this.writePrivateActions(code, null);
    this.writeDrawStrokes(code, null);
    this.writeGameChat(code, null);
  }

  private readDrawStrokes(
    code: string
  ): Record<string, Record<string, unknown>> | null {
    try {
      const raw = localStorage.getItem(this.getDrawStrokesKey(code));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>;
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  private writeDrawStrokes(
    code: string,
    strokes: Record<string, Record<string, unknown>> | null
  ): void {
    const upper = code.toUpperCase();
    try {
      if (!strokes || Object.keys(strokes).length === 0) {
        localStorage.removeItem(this.getDrawStrokesKey(upper));
      } else {
        localStorage.setItem(this.getDrawStrokesKey(upper), JSON.stringify(strokes));
      }
    } catch {
      // ignore quota error
    }
    this.emitDrawStrokes(upper);
    try {
      this.channel?.postMessage({ kind: 'draw', code: upper });
    } catch {
      // ignore
    }
  }

  private emitDrawStrokes(code: string): void {
    const upper = code.toUpperCase();
    const set = this.drawStrokeListeners.get(upper);
    if (!set || set.size === 0) return;
    const data = this.readDrawStrokes(upper);
    for (const cb of set) cb(data);
  }

  async pushDrawStroke(
    code: string,
    stroke: Record<string, unknown>
  ): Promise<void> {
    const strokeId = String(stroke.id || `s_${Date.now()}`);
    const cur = this.readDrawStrokes(code) || {};
    cur[strokeId] = stroke;
    this.writeDrawStrokes(code, cur);
  }

  async setDrawStrokes(
    code: string,
    strokes: Record<string, Record<string, unknown>>
  ): Promise<void> {
    this.writeDrawStrokes(code, Object.keys(strokes).length > 0 ? strokes : null);
  }

  subscribeDrawStrokes(
    code: string,
    onUpdate: (strokes: Record<string, Record<string, unknown>> | null) => void
  ): () => void {
    const upper = code.toUpperCase();
    let set = this.drawStrokeListeners.get(upper);
    if (!set) {
      set = new Set();
      this.drawStrokeListeners.set(upper, set);
    }
    set.add(onUpdate);
    onUpdate(this.readDrawStrokes(upper));
    return () => {
      set?.delete(onUpdate);
      if (set && set.size === 0) {
        this.drawStrokeListeners.delete(upper);
      }
    };
  }

  async clearDrawStrokes(code: string): Promise<void> {
    this.writeDrawStrokes(code, null);
  }

  async removeDrawStrokes(code: string, strokeIds: string[]): Promise<void> {
    if (strokeIds.length === 0) return;
    const cur = this.readDrawStrokes(code);
    if (!cur) return;
    const next = { ...cur };
    for (const id of strokeIds) {
      delete next[id];
    }
    this.writeDrawStrokes(code, Object.keys(next).length > 0 ? next : null);
  }

  private readGameChatAll(
    code: string
  ): Record<string, Record<string, Omit<GameChatMessage, 'id'>>> {
    try {
      const raw = localStorage.getItem(this.getGameChatKey(code));
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<
        string,
        Record<string, Omit<GameChatMessage, 'id'>>
      >;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private writeGameChat(
    code: string,
    all: Record<string, Record<string, Omit<GameChatMessage, 'id'>>> | null,
    changedBucket?: string
  ): void {
    const upper = code.toUpperCase();
    try {
      if (!all || Object.keys(all).length === 0) {
        localStorage.removeItem(this.getGameChatKey(upper));
      } else {
        localStorage.setItem(this.getGameChatKey(upper), JSON.stringify(all));
      }
    } catch {
      // ignore quota error
    }
    if (changedBucket) this.emitGameChat(upper, changedBucket);
    else this.emitAllGameChats(upper);
    try {
      this.channel?.postMessage({
        kind: 'gchat',
        code: upper,
        bucket: changedBucket,
      });
    } catch {
      // ignore
    }
  }

  private toSortedChatList(
    raw: Record<string, Omit<GameChatMessage, 'id'>> | undefined
  ): GameChatMessage[] {
    if (!raw) return [];
    return Object.entries(raw)
      .filter(([, m]) =>
        Boolean(m && typeof m.text === 'string' && typeof m.uid === 'string')
      )
      .map(([id, m]) => ({
        id,
        uid: m.uid,
        name: m.name || '玩家',
        ...(m.color ? { color: m.color } : {}),
        text: m.text,
        at: Number(m.at) || 0,
      }))
      .sort((a, b) => a.at - b.at);
  }

  private emitGameChat(code: string, bucket: string): void {
    const upper = code.toUpperCase();
    const key = `${upper}::${bucket}`;
    const set = this.gameChatListeners.get(key);
    if (!set || set.size === 0) return;
    const all = this.readGameChatAll(upper);
    const list = this.toSortedChatList(all[bucket]);
    for (const cb of set) cb(list);
  }

  private emitAllGameChats(code: string): void {
    const upper = code.toUpperCase();
    const prefix = `${upper}::`;
    const all = this.readGameChatAll(upper);
    for (const [key, set] of this.gameChatListeners.entries()) {
      if (!key.startsWith(prefix)) continue;
      const bucket = key.slice(prefix.length);
      const list = this.toSortedChatList(all[bucket]);
      for (const cb of set) cb(list);
    }
  }

  async sendGameChatMessage(
    code: string,
    bucket: string,
    msgId: string,
    payload: { uid: string; name: string; color?: string; text: string }
  ): Promise<void> {
    const all = this.readGameChatAll(code);
    if (!all[bucket]) all[bucket] = {};
    all[bucket][msgId] = {
      uid: payload.uid,
      name: payload.name.slice(0, 20),
      ...(payload.color ? { color: payload.color } : {}),
      text: payload.text.slice(0, 80),
      at: this.getServerNow(),
    };
    this.writeGameChat(code, all, bucket);
  }

  subscribeGameChat(
    code: string,
    bucket: string,
    onUpdate: (messages: GameChatMessage[]) => void
  ): () => void {
    const upper = code.toUpperCase();
    const key = `${upper}::${bucket}`;
    let set = this.gameChatListeners.get(key);
    if (!set) {
      set = new Set();
      this.gameChatListeners.set(key, set);
    }
    set.add(onUpdate);
    onUpdate(this.toSortedChatList(this.readGameChatAll(upper)[bucket]));
    return () => {
      set?.delete(onUpdate);
      if (set && set.size === 0) {
        this.gameChatListeners.delete(key);
      }
    };
  }

  async clearGameChat(code: string, bucket?: string): Promise<void> {
    if (!bucket) {
      this.writeGameChat(code, null);
      return;
    }
    const all = this.readGameChatAll(code);
    if (!(bucket in all)) return;
    delete all[bucket];
    this.writeGameChat(code, Object.keys(all).length > 0 ? all : null, bucket);
  }

  private readPlazaChat(
    code: string
  ): Record<string, Omit<GameChatMessage, 'id'>> {
    try {
      const raw = localStorage.getItem(this.getPlazaChatKey(code));
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<
        string,
        Omit<GameChatMessage, 'id'>
      >;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private writePlazaChat(
    code: string,
    all: Record<string, Omit<GameChatMessage, 'id'>> | null
  ): void {
    const upper = code.toUpperCase();
    try {
      if (!all || Object.keys(all).length === 0) {
        localStorage.removeItem(this.getPlazaChatKey(upper));
      } else {
        localStorage.setItem(this.getPlazaChatKey(upper), JSON.stringify(all));
      }
    } catch {
      // ignore quota error
    }
    this.emitPlazaChat(upper);
    try {
      this.channel?.postMessage({ kind: 'pchat', code: upper });
    } catch {
      // ignore
    }
  }

  private emitPlazaChat(code: string): void {
    const upper = code.toUpperCase();
    const set = this.plazaChatListeners.get(upper);
    if (!set || set.size === 0) return;
    const allList = this.toSortedChatList(this.readPlazaChat(upper));
    for (const entry of set) {
      const sliced =
        allList.length > entry.limit ? allList.slice(allList.length - entry.limit) : allList;
      let added: GameChatMessage | null = null;
      for (const m of sliced) {
        if (!entry.seenIds.has(m.id)) {
          entry.seenIds.add(m.id);
          added = m;
        }
      }
      entry.cb(sliced, added);
    }
  }

  async sendPlazaChatMessage(
    code: string,
    msgId: string,
    payload: { uid: string; name: string; color?: string; text: string }
  ): Promise<void> {
    const all = this.readPlazaChat(code);
    all[msgId] = {
      uid: payload.uid,
      name: payload.name.slice(0, 20),
      ...(payload.color ? { color: payload.color } : {}),
      text: payload.text.slice(0, 80),
      at: this.getServerNow(),
    };
    const entries = Object.entries(all).sort(
      (a, b) => (Number(a[1]?.at) || 0) - (Number(b[1]?.at) || 0)
    );
    const trimmed =
      entries.length > 100
        ? Object.fromEntries(entries.slice(entries.length - 100))
        : all;
    this.writePlazaChat(code, trimmed);
  }

  subscribePlazaChat(
    code: string,
    onUpdate: (messages: GameChatMessage[], addedMessage: GameChatMessage | null) => void,
    limit = 50
  ): () => void {
    const upper = code.toUpperCase();
    const safeLimit = Math.max(10, Math.min(100, limit));
    const allList = this.toSortedChatList(this.readPlazaChat(upper));
    const initial =
      allList.length > safeLimit ? allList.slice(allList.length - safeLimit) : allList;
    const seenIds = new Set(initial.map((m) => m.id));
    const entry = { cb: onUpdate, limit: safeLimit, seenIds };

    let set = this.plazaChatListeners.get(upper);
    if (!set) {
      set = new Set();
      this.plazaChatListeners.set(upper, set);
    }
    set.add(entry);
    onUpdate(initial, null);
    return () => {
      set?.delete(entry);
      if (set && set.size === 0) {
        this.plazaChatListeners.delete(upper);
      }
    };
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
