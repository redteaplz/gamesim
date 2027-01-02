import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  get,
  getDatabase,
  goOnline,
  limitToLast,
  onChildAdded,
  onChildRemoved,
  onDisconnect,
  onValue,
  orderByChild,
  query,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  update,
  type Database,
} from 'firebase/database';
import {
  buildHistoryEntryFromRoom,
  buildHistoryId,
  toHistoryPlayer,
} from '../gameHistory';
import { randomFloorSpot } from '../roomGeometry';
import { NEWYEAR_ROOM_CODE } from '../theme';
import type {
  FirebaseClientConfig,
  GameChatMessage,
  GameHistoryEntry,
  GameHistoryPlayerRecord,
  GardenPlotActionResult,
  GardenPlotRecord,
  PlayerProfile,
  PlayerState,
  QuizSubmissionRecord,
  RoomAdapter,
  RoomData,
  RoomMeta,
  WardrobeLock,
  WardrobeLockResult,
} from '../types';
import { generateRoomCode, pickRandomUnusedColor } from '../utils';

const WARDROBE_LOCK_TTL_MS = 45_000;

export class FirebaseRoomAdapter implements RoomAdapter {
  readonly mode = 'firebase' as const;
  private app: FirebaseApp;
  private auth: Auth;
  private db: Database;
  private user: PlayerProfile | null = null;
  private serverTimeOffset = 0;
  private isConnected = false;
  private connectionListeners = new Set<(connected: boolean) => void>();
  private presenceUnsub: (() => void) | null = null;
  private presenceOnlineRef: ReturnType<typeof ref> | null = null;

  constructor(config: FirebaseClientConfig, existingApp?: FirebaseApp) {
    this.app =
      existingApp || (getApps().length ? getApp() : initializeApp(config));
    this.auth = getAuth(this.app);
    this.db = getDatabase(this.app);

    const offsetRef = ref(this.db, '.info/serverTimeOffset');
    onValue(offsetRef, (snap) => {
      const val = snap.val();
      if (typeof val === 'number') {
        this.serverTimeOffset = val;
      }
    });

    const connectedRef = ref(this.db, '.info/connected');
    onValue(connectedRef, (snap) => {
      const connected = Boolean(snap.val());
      this.isConnected = connected;
      for (const listener of this.connectionListeners) {
        listener(connected);
      }
    });

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const tryReconnect = () => {
        if (!this.isConnected) {
          goOnline(this.db);
        }
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          tryReconnect();
        }
      });
      window.addEventListener('online', tryReconnect);
    }
  }

  subscribeConnection(onChange: (connected: boolean) => void): () => void {
    this.connectionListeners.add(onChange);
    onChange(this.isConnected);
    return () => {
      this.connectionListeners.delete(onChange);
    };
  }

  async ensureUser(profile?: Partial<PlayerProfile>): Promise<PlayerProfile> {
    if (!this.auth.currentUser) {
      await signInAnonymously(this.auth);
    }
    const uid = this.auth.currentUser!.uid;
    this.user = {
      id: uid,
      name: profile?.name?.trim() || this.user?.name || '玩家',
      color: profile?.color || this.user?.color || pickRandomUnusedColor([]),
      hat: profile?.hat ?? null,
    };
    return this.user;
  }

  getCurrentUser(): PlayerProfile | null {
    return this.user;
  }

  private roomPath(code: string, subpath = ''): string {
    const upper = code.trim().toUpperCase();
    return subpath ? `rooms/${upper}/${subpath}` : `rooms/${upper}`;
  }

  private quizPath(code: string): string {
    const upper = code.trim().toUpperCase();
    return `roomQuizzes/${upper}`;
  }

  private submissionsPath(code: string, subpath = ''): string {
    const upper = code.trim().toUpperCase();
    return subpath ? `submissions/${upper}/${subpath}` : `submissions/${upper}`;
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
    const clampedMax = Math.min(30, Math.max(2, Math.round(maxPlayers)));
    const now = this.getServerNow();
    const spawn = randomFloorSpot();
    const assignedColor = pickRandomUnusedColor([]);
    const player: PlayerState = {
      id: user.id,
      name: user.name.slice(0, 20),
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

    const fixedCode = options?.fixedCode?.trim().toUpperCase() || null;
    const maxAttempts = fixedCode ? 1 : 10;

    let createdRoom: RoomData | null = null;
    for (let i = 0; i < maxAttempts; i++) {
      const code = fixedCode ?? generateRoomCode(4);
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
      const tx = await runTransaction(
        ref(this.db, this.roomPath(code)),
        (current) => {
          const hasValidMeta = Boolean(
            current &&
              typeof current === 'object' &&
              (current as { meta?: { code?: unknown } }).meta?.code
          );
          if (hasValidMeta) return; // abort — valid room code already occupied
          return room;
        },
        { applyLocally: false }
      );
      if (tx.committed) {
        createdRoom = room;
        this.setupPresence(code, user.id);
        await this.recordHistory(
          buildHistoryEntryFromRoom(room, {
            id: historyId,
            createdAt: now,
            updatedAt: now,
          })
        ).catch(() => {});
        break;
      }
    }

    if (!createdRoom) {
      if (fixedCode) {
        throw new Error(
          `跨年活動一次只能開一間房（房號 ${fixedCode}），目前已存在房間！請直接加入 ${fixedCode} 或等房間結束後再試。`
        );
      }
      throw new Error('暫時無法分配可用房號，請稍後再試一次');
    }
    return createdRoom;
  }

  async joinRoom(code: string, profile: PlayerProfile): Promise<RoomData> {
    const upper = code.trim().toUpperCase();
    const snap = await get(ref(this.db, this.roomPath(upper)));
    if (!snap.exists()) {
      throw new Error(`找不到房間「${upper}」，請確認房號是否正確`);
    }
    const user = await this.ensureUser(profile);
    const room = snap.val() as RoomData;
    if (!room || !room.meta?.code) {
      throw new Error(`房間「${upper}」資料異常或已關閉`);
    }
    const rawExisting = room.players?.[user.id];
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
    const validPlayers = Object.values(room.players || {}).filter(
      (p) => Boolean(p && typeof p.id === 'string' && p.id)
    );
    if (!existing && validPlayers.length >= limit) {
      throw new Error(`房間「${upper}」人數已滿（上限 ${limit} 人）`);
    }
    const now = this.getServerNow();
    const spawn = randomFloorSpot();

    const otherColors = validPlayers
      .filter((p) => p.id !== user.id)
      .map((p) => p.color || '')
      .filter(Boolean);
    const otherColorSet = new Set(otherColors);

    const assignedColor =
      existing?.color && !otherColorSet.has(existing.color)
        ? existing.color
        : pickRandomUnusedColor(otherColors);

    const existingChairTaken =
      Boolean(existing) &&
      room.meta.status === 'waiting' &&
      typeof existing?.pos?.c === 'number' &&
      existing.pos.c >= 0 &&
      validPlayers.some(
        (p) =>
          p.id !== user.id &&
          p.online !== false &&
          p.pos?.c === existing.pos?.c
      );

    const playerState: PlayerState = existing
      ? {
          ...existing,
          id: user.id,
          name: user.name.slice(0, 20),
          color: assignedColor,
          hat: existing.hat ?? null,
          score: typeof existing.score === 'number' ? existing.score : 0,
          online: true,
          ready: room.meta.status === 'waiting' ? false : Boolean(existing.ready),
          joinedAt: typeof existing.joinedAt === 'number' ? existing.joinedAt : now,
          correctCount:
            typeof existing.correctCount === 'number' ? existing.correctCount : 0,
          streak: typeof existing.streak === 'number' ? existing.streak : 0,
          maxStreak:
            typeof existing.maxStreak === 'number' ? existing.maxStreak : 0,
          totalResponseMs:
            typeof existing.totalResponseMs === 'number'
              ? existing.totalResponseMs
              : 0,
          ...(existingChairTaken || !existing.pos
            ? {
                ...(room.meta.hostId !== user.id ? { ready: false } : {}),
                pos: { x: spawn.x, y: spawn.y, c: null, pr: null, em: null, t: now },
              }
            : {}),
        }
      : {
          id: user.id,
          name: user.name.slice(0, 20),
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

    const myPlayerRef = ref(this.db, this.roomPath(upper, `players/${user.id}`));
    await set(myPlayerRef, playerState);

    // Post-write capacity guard against simultaneous race joins
    if (!existing) {
      const afterSnap = await get(ref(this.db, this.roomPath(upper, 'players')));
      const afterList = Object.values((afterSnap.val() || {}) as Record<string, PlayerState>)
        .filter((p) => Boolean(p && typeof p.id === 'string' && p.id))
        .sort((a, b) => {
          if ((a.joinedAt || 0) !== (b.joinedAt || 0)) {
            return (a.joinedAt || 0) - (b.joinedAt || 0);
          }
          return a.id.localeCompare(b.id);
        });
      const myRank = afterList.findIndex((p) => p.id === user.id);
      if (myRank >= limit) {
        await remove(myPlayerRef).catch(() => {});
        throw new Error(`房間「${upper}」人數已滿（上限 ${limit} 人）`);
      }
    }

    this.setupPresence(upper, user.id);
    if (room.meta.historyId) {
      void this.upsertHistoryPlayer(
        room.meta.historyId,
        toHistoryPlayer(playerState)
      ).catch(() => {});
    }
    return {
      ...room,
      players: { ...(room.players || {}), [user.id]: playerState },
    };
  }

  private clearPresence() {
    if (this.presenceUnsub) {
      this.presenceUnsub();
      this.presenceUnsub = null;
    }
    if (this.presenceOnlineRef) {
      onDisconnect(this.presenceOnlineRef).cancel().catch(() => {});
      this.presenceOnlineRef = null;
    }
  }

  clearLocalPresence(): void {
    this.clearPresence();
  }

  private setupPresence(code: string, playerId: string) {
    this.clearPresence();
    const onlineRef = ref(
      this.db,
      this.roomPath(code, `players/${playerId}/online`)
    );
    this.presenceOnlineRef = onlineRef;
    const connectedRef = ref(this.db, '.info/connected');
    this.presenceUnsub = onValue(connectedRef, (snap) => {
      if (snap.val() === true) {
        onDisconnect(onlineRef).set(false).catch(() => {});
        set(onlineRef, true).catch(() => {});
      }
    });
  }

  async deleteRoom(
    code: string,
    knownMeta?: { historyId?: string | null; status?: string | null }
  ): Promise<void> {
    const upper = code.trim().toUpperCase();
    this.clearPresence();
    // Close unfinished history entry BEFORE deleting rooms/$code so RTDB rule checks pass
    try {
      let historyId = knownMeta?.historyId;
      let status = knownMeta?.status;
      if (knownMeta === undefined) {
        const metaSnap = await get(ref(this.db, this.roomPath(upper, 'meta')));
        const meta = metaSnap.val() as { historyId?: string | null; status?: string | null } | null;
        historyId = meta?.historyId;
        status = meta?.status;
      }
      if (historyId && status !== 'finished') {
        const now = this.getServerNow();
        await this.updateHistory(historyId, {
          status: 'finished',
          endedAt: now,
          updatedAt: now,
        }).catch(() => {});
      }
    } catch {
      // Never block room deletion on history cleanup
    }
    // Delete child collections BEFORE rooms/$code so meta/hostId still exists for RTDB rule auth checks
    await Promise.all([
      remove(ref(this.db, this.submissionsPath(upper))).catch(() => {}),
      remove(ref(this.db, this.quizPath(upper))).catch(() => {}),
      remove(ref(this.db, `privateStates/${upper}`)).catch(() => {}),
      remove(ref(this.db, `privateActions/${upper}`)).catch(() => {}),
      remove(ref(this.db, `drawStrokes/${upper}`)).catch(() => {}),
      remove(ref(this.db, `gameChat/${upper}`)).catch(() => {}),
      remove(ref(this.db, `plazaChat/${upper}`)).catch(() => {}),
    ]);
    await remove(ref(this.db, this.roomPath(upper))).catch((err) => {
      console.warn('Firebase deleteRoom failed:', upper, err);
    });
  }

  async leaveRoom(code: string, playerId: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const onlineRef = ref(
      this.db,
      this.roomPath(upper, `players/${playerId}/online`)
    );
    this.clearPresence();
    await onDisconnect(onlineRef).cancel().catch(() => {});
    await this.releaseWardrobeLock(upper, playerId).catch(() => {});
    const snap = await get(ref(this.db, this.roomPath(upper)));
    if (!snap.exists()) return;
    const room = snap.val() as RoomData;
    const otherRealPlayers = Object.values(room.players || {}).filter(
      (p) => Boolean(p && p.id && !p.isBot && p.id !== playerId)
    );
    const onlineOtherRealPlayers = otherRealPlayers.filter(
      (p) => p.online !== false
    );
    const roomMeta = {
      historyId: room.meta?.historyId ?? null,
      status: room.meta?.status ?? null,
    };
    // Strict-host (secret bank) rooms close immediately for everyone when host leaves
    if (room.meta?.strictHost && room.meta?.hostId === playerId) {
      await this.deleteRoom(upper, roomMeta);
      return;
    }
    // If host leaves and no other ONLINE real player remains, delete the room instead of
    // handing hostId to an offline player (which would strand the room with an offline host).
    if (
      otherRealPlayers.length === 0 ||
      (room.meta?.hostId === playerId && onlineOtherRealPlayers.length === 0)
    ) {
      let isHostNow = room.meta?.hostId === playerId;
      if (!isHostNow) {
        isHostNow = await this.claimHostIfOffline(
          upper,
          playerId,
          room.meta?.hostId || ''
        ).catch(() => false);
      }
      if (isHostNow) {
        await this.deleteRoom(upper, roomMeta);
      } else {
        // Still remove self if unable to delete room (e.g., preserveHost/strictHost room with offline host)
        await remove(ref(this.db, this.roomPath(upper, `players/${playerId}`))).catch(() => {});
      }
      return;
    }

    const metaPatch: Record<string, unknown> = {};
    let rootPatch: Record<string, unknown> | null = null;
    if (room.meta?.hostId === playerId) {
      const playingIdSet =
        Array.isArray(room.meta.playingPlayerIds) &&
        room.meta.playingPlayerIds.length > 0
          ? new Set(room.meta.playingPlayerIds)
          : null;
      onlineOtherRealPlayers.sort((a, b) => {
        if (playingIdSet) {
          const aPlaying = playingIdSet.has(a.id) ? 0 : 1;
          const bPlaying = playingIdSet.has(b.id) ? 0 : 1;
          if (aPlaying !== bPlaying) return aPlaying - bPlaying;
        }
        return (a.joinedAt || 0) - (b.joinedAt || 0);
      });
      const nextHost = onlineOtherRealPlayers[0];
      metaPatch.hostId = nextHost.id;
      if (
        playingIdSet &&
        room.meta.status === 'playing' &&
        !playingIdSet.has(nextHost.id)
      ) {
        metaPatch.status = 'waiting';
        metaPatch.playingPlayerIds = null;
        metaPatch.playingPlayerMap = null;
        rootPatch = { state: null, actions: null };
      }
    }
    if (room.meta?.wardrobeLock?.playerId === playerId) {
      metaPatch.wardrobeLock = null;
    }
    if (rootPatch) {
      await Promise.all([
        remove(ref(this.db, this.roomPath(upper, 'state'))).catch(() => {}),
        remove(ref(this.db, this.roomPath(upper, 'actions'))).catch(() => {}),
      ]);
    }
    if (Object.keys(metaPatch).length > 0) {
      await update(ref(this.db, this.roomPath(upper, 'meta')), metaPatch).catch(
        () => {}
      );
    }
    await remove(ref(this.db, this.roomPath(upper, `players/${playerId}`)));
  }

  subscribeRoom(
    code: string,
    onUpdate: (room: RoomData | null) => void
  ): () => void {
    const roomRef = ref(this.db, this.roomPath(code));
    return onValue(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        const raw = snap.val() as RoomData | null;
        // Guard against ghost rooms created by late onDisconnect writes after room deletion
        if (!raw || !raw.meta?.code) {
          onUpdate(null);
          return;
        }
        // Filter out partial/ghost player entries (e.g. { online: false } without id)
        const cleanPlayers: Record<string, PlayerState> = {};
        for (const [key, val] of Object.entries(raw.players || {})) {
          if (val && typeof val === 'object' && typeof val.id === 'string' && val.id) {
            cleanPlayers[key] = val;
          }
        }
        onUpdate({
          ...raw,
          players: cleanPlayers,
        });
      },
      (err) => {
        console.warn('Firebase room subscription error:', err);
      }
    );
  }

  async patchRoom(code: string, updates: Record<string, unknown>): Promise<void> {
    await update(ref(this.db, this.roomPath(code)), updates);
  }

  async updateMeta(code: string, patch: Partial<RoomMeta>): Promise<void> {
    await update(ref(this.db, this.roomPath(code, 'meta')), patch);
  }

  async updateSettings(
    code: string,
    settings: Record<string, unknown>
  ): Promise<void> {
    await set(ref(this.db, this.roomPath(code, 'meta/settings')), settings);
  }

  async updatePlayer(
    code: string,
    playerId: string,
    patch: Partial<PlayerState>
  ): Promise<void> {
    await update(
      ref(this.db, this.roomPath(code, `players/${playerId}`)),
      patch
    );
  }

  async addBotPlayer(code: string, bot: PlayerState): Promise<void> {
    await set(
      ref(this.db, this.roomPath(code, `players/${bot.id}`)),
      bot
    );
  }

  async removePlayer(code: string, playerId: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const onlineRef = ref(
      this.db,
      this.roomPath(upper, `players/${playerId}/online`)
    );
    await onDisconnect(onlineRef).cancel().catch(() => {});
    await this.releaseWardrobeLock(upper, playerId).catch(() => {});
    await remove(ref(this.db, this.roomPath(upper, `players/${playerId}`)));
  }

  async acquireWardrobeLock(
    code: string,
    playerId: string
  ): Promise<WardrobeLockResult> {
    const upper = code.trim().toUpperCase();
    const playersSnap = await get(ref(this.db, this.roomPath(upper, 'players')));
    const playersMap = (playersSnap.val() || {}) as Record<string, PlayerState>;
    const lockRef = ref(this.db, this.roomPath(upper, 'meta/wardrobeLock'));
    const now = this.getServerNow();

    const result = await runTransaction(
      lockRef,
      (current: WardrobeLock | null) => {
        if (current && current.playerId !== playerId) {
          const owner = playersMap[current.playerId];
          const isAlive = Boolean(owner && owner.online !== false);
          const isFresh =
            typeof current.lockedAt === 'number' &&
            now - current.lockedAt < WARDROBE_LOCK_TTL_MS;
          if (isAlive && isFresh) {
            return; // abort transaction — wardrobe is busy
          }
        }
        return { playerId, lockedAt: now } satisfies WardrobeLock;
      },
      { applyLocally: false }
    );

    const finalVal = result.snapshot.val() as WardrobeLock | null;
    const acquired = Boolean(result.committed && finalVal?.playerId === playerId);
    if (acquired) {
      onDisconnect(lockRef).remove().catch(() => {});
    }
    return {
      acquired,
      ownerId: finalVal?.playerId || null,
    };
  }

  async releaseWardrobeLock(code: string, playerId: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const lockRef = ref(this.db, this.roomPath(upper, 'meta/wardrobeLock'));
    await onDisconnect(lockRef).cancel().catch(() => {});
    const snap = await get(lockRef);
    const current = snap.val() as WardrobeLock | null;
    if (current && current.playerId === playerId) {
      await remove(lockRef);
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
    const upper = code.trim().toUpperCase();
    const plotRef = ref(this.db, this.roomPath(upper, `meta/gardenPlots/${plotIndex}`));
    const now = this.getServerNow();
    const growMs = options?.growMs ?? 4000;
    const waterBoostMs = options?.waterBoostMs ?? 650;

    let failReason: GardenPlotActionResult['reason'] | undefined;
    let harvestedCropId: string | null = null;

    const tx = await runTransaction(
      plotRef,
      (current: GardenPlotRecord | null) => {
        failReason = undefined;
        harvestedCropId = null;

        if (action === 'plant') {
          if (current && current.status !== 'empty') {
            failReason = 'occupied';
            return; // abort
          }
          return {
            status: 'growing',
            cropId: options?.cropId ?? 'cabbage',
            readyAt: now + growMs,
            plantedBy: playerId,
            harvestedBy: null,
            t: now,
          } satisfies GardenPlotRecord;
        }

        if (action === 'water') {
          if (!current || current.status !== 'growing' || (current.readyAt ?? 0) <= now) {
            failReason = 'not_ready';
            return; // abort
          }
          const nextReadyAt = Math.max(now + 200, (current.readyAt ?? now) - waterBoostMs);
          return {
            ...current,
            readyAt: nextReadyAt,
            t: now,
          } satisfies GardenPlotRecord;
        }

        // harvest: strictly atomic so only the first player wins!
        if (!current || current.status === 'empty' || !current.cropId) {
          failReason =
            current?.harvestedBy && current.harvestedBy !== playerId
              ? 'already_harvested'
              : 'not_ready';
          return; // abort
        }
        const isMature =
          current.status === 'ready' ||
          (current.status === 'growing' && (current.readyAt ?? Infinity) <= now);
        if (!isMature) {
          failReason = 'not_ready';
          return; // abort
        }

        harvestedCropId = current.cropId;
        return {
          status: 'empty',
          cropId: null,
          readyAt: null,
          plantedBy: null,
          harvestedBy: playerId,
          t: now,
        } satisfies GardenPlotRecord;
      },
      { applyLocally: false }
    );

    const finalPlot = tx.snapshot.val() as GardenPlotRecord | null;
    if (!tx.committed) {
      return {
        ok: false,
        reason: failReason ?? 'not_ready',
        plot: finalPlot,
      };
    }

    return {
      ok: true,
      plot: finalPlot,
      harvestedCropId,
    };
  }

  async claimHostIfOffline(
    code: string,
    playerId: string,
    expectedOfflineHostId: string
  ): Promise<boolean> {
    const upper = code.trim().toUpperCase();
    if (upper === NEWYEAR_ROOM_CODE) {
      return false;
    }
    const [strictSnap, preserveSnap] = await Promise.all([
      get(ref(this.db, this.roomPath(upper, 'meta/strictHost'))).catch(() => null),
      get(ref(this.db, this.roomPath(upper, 'meta/preserveHost'))).catch(() => null),
    ]);
    if (strictSnap?.val() === true || preserveSnap?.val() === true) {
      return false;
    }
    const hostIdRef = ref(this.db, this.roomPath(upper, 'meta/hostId'));
    const tx = await runTransaction(
      hostIdRef,
      (current: string | null) => {
        if (!current || current !== expectedOfflineHostId) return;
        return playerId;
      },
      { applyLocally: false }
    );
    return Boolean(tx.committed && tx.snapshot.val() === playerId);
  }

  async setGameState(
    code: string,
    state: Record<string, unknown> | null
  ): Promise<void> {
    const stateRef = ref(this.db, this.roomPath(code, 'state'));
    if (state === null) {
      await remove(stateRef);
    } else {
      await set(stateRef, state);
    }
  }

  async updateGameStateIfMatch(
    code: string,
    expectedRoundIndex: number,
    expectedPhase: string,
    nextState: Record<string, unknown>
  ): Promise<boolean> {
    const stateRef = ref(this.db, this.roomPath(code, 'state'));
    const tx = await runTransaction(
      stateRef,
      (current: Record<string, unknown> | null) => {
        if (
          !current ||
          current.roundIndex !== expectedRoundIndex ||
          current.phase !== expectedPhase
        ) {
          return; // abort — state already transitioned
        }
        return nextState;
      },
      { applyLocally: false }
    );
    return tx.committed;
  }

  async submitAction(
    code: string,
    bucket: string,
    playerId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    await set(
      ref(this.db, this.roomPath(code, `actions/${bucket}/${playerId}`)),
      payload
    );
  }

  async submitFeedMessage(
    code: string,
    bucket: string,
    msgId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    await set(
      ref(this.db, this.roomPath(code, `feed/${bucket}/${msgId}`)),
      payload
    );
  }

  async submitQuizAnswer(
    code: string,
    bucket: string,
    playerId: string,
    optionIndex: number
  ): Promise<void> {
    const upper = code.trim().toUpperCase();
    const ts = serverTimestamp();
    await update(ref(this.db), {
      [`${this.submissionsPath(upper, `${bucket}/${playerId}`)}`]: {
        optionIndex,
        answeredAt: ts,
      },
      [`${this.roomPath(upper, `actions/${bucket}/${playerId}`)}`]: {
        answered: true,
        answeredAt: ts,
      },
    });
  }

  async loadQuizSubmissions(
    code: string,
    bucket: string
  ): Promise<Record<string, QuizSubmissionRecord>> {
    const snap = await get(ref(this.db, this.submissionsPath(code, bucket)));
    if (!snap.exists()) return {};
    const val = snap.val() as Record<string, QuizSubmissionRecord>;
    return val || {};
  }

  async clearQuizSubmissions(code: string, bucket?: string): Promise<void> {
    const path = bucket
      ? this.submissionsPath(code, bucket)
      : this.submissionsPath(code);
    await remove(ref(this.db, path)).catch(() => {});
  }

  async clearActions(code: string, bucket?: string): Promise<void> {
    const path = bucket ? `actions/${bucket}` : 'actions';
    await remove(ref(this.db, this.roomPath(code, path)));
  }

  async saveCustomQuiz(code: string, questions: unknown[]): Promise<void> {
    await set(ref(this.db, this.quizPath(code)), questions);
  }

  async loadCustomQuiz<T = unknown>(code: string): Promise<T[] | null> {
    const snap = await get(ref(this.db, this.quizPath(code)));
    if (!snap.exists()) return null;
    const val = snap.val();
    return Array.isArray(val) ? (val as T[]) : null;
  }

  async loadSharedQuestionBank<T = unknown>(): Promise<T[] | null> {
    try {
      if (!this.auth.currentUser) {
        await signInAnonymously(this.auth);
      }
      const snap = await get(ref(this.db, 'secretBanks/default/questions'));
      if (!snap.exists()) {
        console.warn('[板橋高中題庫] secretBanks/default/questions 節點不存在或為空');
        return [];
      }
      const val = snap.val();
      const rawList = Array.isArray(val)
        ? val
        : val && typeof val === 'object'
          ? Object.values(val as Record<string, unknown>)
          : null;
      if (!rawList) return [];
      return rawList.filter((q) =>
        Boolean(
          q &&
            typeof q === 'object' &&
            typeof (q as { id?: unknown }).id === 'string' &&
            typeof (q as { prompt?: unknown }).prompt === 'string' &&
            Array.isArray((q as { options?: unknown }).options) &&
            (q as { options: unknown[] }).options.length === 4
        )
      ) as T[];
    } catch (err) {
      console.warn('[板橋高中題庫] 讀取失敗（請確認 Firebase Rules 已部署 secretBanks/.read）:', err);
      return null;
    }
  }

  private privateStatesPath(code: string, subpath = ''): string {
    const upper = code.trim().toUpperCase();
    return subpath ? `privateStates/${upper}/${subpath}` : `privateStates/${upper}`;
  }

  private privateActionsPath(code: string, subpath = ''): string {
    const upper = code.trim().toUpperCase();
    return subpath ? `privateActions/${upper}/${subpath}` : `privateActions/${upper}`;
  }

  async submitPrivateAction(
    code: string,
    msgId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    await set(ref(this.db, this.privateActionsPath(code, msgId)), {
      ...payload,
      at: serverTimestamp(),
    });
  }

  subscribePrivateActions(
    code: string,
    onUpdate: (actions: Record<string, Record<string, unknown>>) => void
  ): () => void {
    const actionsRef = ref(this.db, this.privateActionsPath(code));
    return onValue(
      actionsRef,
      (snap) => {
        const val = snap.val() as Record<string, Record<string, unknown>> | null;
        onUpdate(val || {});
      },
      (err) => {
        console.warn('Firebase privateActions subscription error:', err);
      }
    );
  }

  async clearPrivateActions(code: string, msgIds?: string[]): Promise<void> {
    if (!msgIds) {
      await remove(ref(this.db, this.privateActionsPath(code))).catch(() => {});
      return;
    }
    if (msgIds.length === 0) return;
    const patch: Record<string, null> = {};
    for (const id of msgIds) {
      patch[this.privateActionsPath(code, id)] = null;
    }
    await update(ref(this.db), patch).catch(() => {});
  }

  async setPrivateState(
    code: string,
    playerId: string,
    state: Record<string, unknown> | null
  ): Promise<void> {
    const stateRef = ref(this.db, this.privateStatesPath(code, playerId));
    if (state === null) {
      await remove(stateRef).catch(() => {});
    } else {
      await set(stateRef, state);
    }
  }

  async patchPrivateStates(
    code: string,
    updates: Record<string, Record<string, unknown> | null>
  ): Promise<void> {
    const keys = Object.keys(updates);
    if (keys.length === 0) return;
    const patch: Record<string, unknown> = {};
    for (const [uid, val] of Object.entries(updates)) {
      patch[this.privateStatesPath(code, uid)] = val;
    }
    await update(ref(this.db), patch);
  }

  subscribePrivateState(
    code: string,
    playerId: string,
    onUpdate: (state: Record<string, unknown> | null) => void
  ): () => void {
    const stateRef = ref(this.db, this.privateStatesPath(code, playerId));
    return onValue(
      stateRef,
      (snap) => {
        onUpdate((snap.val() as Record<string, unknown> | null) ?? null);
      },
      (err) => {
        console.warn('Firebase privateState subscription error:', err);
      }
    );
  }

  async clearRoomPrivateData(code: string): Promise<void> {
    await Promise.all([
      remove(ref(this.db, this.privateStatesPath(code))).catch(() => {}),
      remove(ref(this.db, this.privateActionsPath(code))).catch(() => {}),
      remove(ref(this.db, this.drawStrokesPath(code))).catch(() => {}),
      remove(ref(this.db, this.gameChatPath(code))).catch(() => {}),
    ]);
  }

  private gameChatPath(code: string, bucket = '', msgId = ''): string {
    const upper = code.trim().toUpperCase();
    if (!bucket) return `gameChat/${upper}`;
    if (!msgId) return `gameChat/${upper}/${bucket}`;
    return `gameChat/${upper}/${bucket}/${msgId}`;
  }

  async sendGameChatMessage(
    code: string,
    bucket: string,
    msgId: string,
    payload: { uid: string; name: string; color?: string; text: string }
  ): Promise<void> {
    await set(ref(this.db, this.gameChatPath(code, bucket, msgId)), {
      uid: payload.uid,
      name: payload.name.slice(0, 20),
      ...(payload.color ? { color: payload.color } : {}),
      text: payload.text.slice(0, 80),
      at: serverTimestamp(),
    });
  }

  subscribeGameChat(
    code: string,
    bucket: string,
    onUpdate: (messages: GameChatMessage[]) => void
  ): () => void {
    const chatRef = ref(this.db, this.gameChatPath(code, bucket));
    return onValue(
      chatRef,
      (snap) => {
        const raw = snap.val() as Record<string, Omit<GameChatMessage, 'id'>> | null;
        if (!raw) {
          onUpdate([]);
          return;
        }
        const list = Object.entries(raw)
          .filter(([, m]) => Boolean(m && typeof m.text === 'string' && typeof m.uid === 'string'))
          .map(([id, m]) => ({
            id,
            uid: m.uid,
            name: m.name || '玩家',
            ...(m.color ? { color: m.color } : {}),
            text: m.text,
            at: Number(m.at) || 0,
          }))
          .sort((a, b) => a.at - b.at);
        onUpdate(list);
      },
      (err) => {
        console.warn('Firebase gameChat subscription error:', err);
      }
    );
  }

  async clearGameChat(code: string, bucket?: string): Promise<void> {
    await remove(ref(this.db, this.gameChatPath(code, bucket))).catch(() => {});
  }

  private plazaChatPath(code: string, msgId = ''): string {
    const upper = code.trim().toUpperCase();
    return msgId ? `plazaChat/${upper}/${msgId}` : `plazaChat/${upper}`;
  }

  async sendPlazaChatMessage(
    code: string,
    msgId: string,
    payload: { uid: string; name: string; color?: string; text: string }
  ): Promise<void> {
    await set(ref(this.db, this.plazaChatPath(code, msgId)), {
      uid: payload.uid,
      name: payload.name.slice(0, 20),
      ...(payload.color ? { color: payload.color } : {}),
      text: payload.text.slice(0, 80),
      at: serverTimestamp(),
    });
  }

  subscribePlazaChat(
    code: string,
    onUpdate: (messages: GameChatMessage[], addedMessage: GameChatMessage | null) => void,
    limit = 50
  ): () => void {
    const safeLimit = Math.max(10, Math.min(100, limit));
    const chatQuery = query(
      ref(this.db, this.plazaChatPath(code)),
      orderByChild('at'),
      limitToLast(safeLimit)
    );
    const messagesMap = new Map<string, GameChatMessage>();
    let hydrated = false;
    let disposed = false;

    const toSortedList = (): GameChatMessage[] => {
      const list = Array.from(messagesMap.values()).sort((a, b) => a.at - b.at);
      if (list.length > safeLimit) {
        const overflow = list.length - safeLimit;
        for (let i = 0; i < overflow; i++) {
          messagesMap.delete(list[i].id);
        }
        return list.slice(overflow);
      }
      return list;
    };

    const parseMsg = (
      id: string | null,
      val: unknown
    ): GameChatMessage | null => {
      if (!id || !val || typeof val !== 'object') return null;
      const m = val as Omit<GameChatMessage, 'id'>;
      if (typeof m.text !== 'string' || typeof m.uid !== 'string') return null;
      return {
        id,
        uid: m.uid,
        name: typeof m.name === 'string' && m.name ? m.name : '玩家',
        ...(typeof m.color === 'string' && m.color ? { color: m.color } : {}),
        text: m.text,
        at: Number(m.at) || 0,
      };
    };

    const unsubAdded = onChildAdded(
      chatQuery,
      (snap) => {
        if (disposed) return;
        const msg = parseMsg(snap.key, snap.val());
        if (!msg) return;
        const alreadyKnown = messagesMap.has(msg.id);
        messagesMap.set(msg.id, msg);
        if (!hydrated) return;
        onUpdate(toSortedList(), alreadyKnown ? null : msg);
      },
      (err) => {
        console.warn('Firebase plazaChat subscription error:', err);
      }
    );

    const unsubRemoved = onChildRemoved(
      chatQuery,
      (snap) => {
        if (disposed || !snap.key) return;
        if (!messagesMap.delete(snap.key)) return;
        if (!hydrated) return;
        onUpdate(toSortedList(), null);
      },
      () => {}
    );

    // Fires once right after the initial onChildAdded burst from the same local cache
    const unsubHydrate = onValue(
      chatQuery,
      () => {
        if (disposed || hydrated) return;
        hydrated = true;
        onUpdate(toSortedList(), null);
      },
      (err) => {
        console.warn('Firebase plazaChat hydrate error:', err);
      },
      { onlyOnce: true }
    );

    return () => {
      disposed = true;
      unsubAdded();
      unsubRemoved();
      unsubHydrate();
    };
  }

  private drawStrokesPath(code: string, strokeId = ''): string {
    const upper = code.trim().toUpperCase();
    return strokeId ? `drawStrokes/${upper}/${strokeId}` : `drawStrokes/${upper}`;
  }

  async pushDrawStroke(
    code: string,
    stroke: Record<string, unknown>
  ): Promise<void> {
    const strokeId = String(stroke.id || `s_${Date.now()}`);
    await set(ref(this.db, this.drawStrokesPath(code, strokeId)), stroke);
  }

  async setDrawStrokes(
    code: string,
    strokes: Record<string, Record<string, unknown>>
  ): Promise<void> {
    await set(
      ref(this.db, this.drawStrokesPath(code)),
      Object.keys(strokes).length > 0 ? strokes : null
    );
  }

  subscribeDrawStrokes(
    code: string,
    onUpdate: (strokes: Record<string, Record<string, unknown>> | null) => void
  ): () => void {
    const strokesRef = ref(this.db, this.drawStrokesPath(code));
    return onValue(
      strokesRef,
      (snap) => {
        onUpdate((snap.val() as Record<string, Record<string, unknown>> | null) ?? null);
      },
      (err) => {
        console.warn('Firebase drawStrokes subscription error:', err);
      }
    );
  }

  async clearDrawStrokes(code: string): Promise<void> {
    await remove(ref(this.db, this.drawStrokesPath(code))).catch(() => {});
  }

  async removeDrawStrokes(code: string, strokeIds: string[]): Promise<void> {
    if (strokeIds.length === 0) return;
    const patch: Record<string, null> = {};
    for (const id of strokeIds) {
      patch[this.drawStrokesPath(code, id)] = null;
    }
    await update(ref(this.db), patch).catch(() => {});
  }

  async recordHistory(entry: GameHistoryEntry): Promise<void> {
    await set(ref(this.db, `gameHistory/${entry.id}`), entry);
  }

  async updateHistory(
    historyId: string,
    patch: Record<string, unknown>
  ): Promise<void> {
    await update(ref(this.db, `gameHistory/${historyId}`), patch);
  }

  async upsertHistoryPlayer(
    historyId: string,
    player: GameHistoryPlayerRecord
  ): Promise<void> {
    await set(
      ref(this.db, `gameHistory/${historyId}/players/${player.id}`),
      player
    );
  }

  getServerNow(): number {
    return Date.now() + this.serverTimeOffset;
  }

  getServerTimestamp(): unknown {
    return serverTimestamp();
  }
}
