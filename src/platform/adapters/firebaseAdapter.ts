import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  get,
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  set,
  update,
  type Database,
} from 'firebase/database';
import { randomFloorSpot } from '../roomGeometry';
import type {
  FirebaseClientConfig,
  PlayerProfile,
  PlayerState,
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
  private presenceUnsub: (() => void) | null = null;
  private presenceOnlineRef: ReturnType<typeof ref> | null = null;

  constructor(config: FirebaseClientConfig) {
    this.app = getApps().length ? getApp() : initializeApp(config);
    this.auth = getAuth(this.app);
    this.db = getDatabase(this.app);

    const offsetRef = ref(this.db, '.info/serverTimeOffset');
    onValue(offsetRef, (snap) => {
      const val = snap.val();
      if (typeof val === 'number') {
        this.serverTimeOffset = val;
      }
    });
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

  async createRoom(
    gameId: string,
    profile: PlayerProfile,
    settings: Record<string, unknown>,
    maxPlayers = 8
  ): Promise<RoomData> {
    const user = await this.ensureUser(profile);
    let code = generateRoomCode(4);
    for (let i = 0; i < 6; i++) {
      const existing = await get(ref(this.db, this.roomPath(code, 'meta')));
      if (!existing.exists()) break;
      code = generateRoomCode(4);
    }

    const clampedMax = Math.min(16, Math.max(2, Math.round(maxPlayers)));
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

    const room: RoomData = {
      meta: {
        code,
        hostId: user.id,
        gameId,
        maxPlayers: clampedMax,
        status: 'waiting',
        createdAt: now,
        wardrobeLock: null,
        settings,
      },
      players: {
        [user.id]: player,
      },
      state: null,
      actions: null,
    };

    await set(ref(this.db, this.roomPath(code)), room);
    this.setupPresence(code, user.id);
    return room;
  }

  async joinRoom(code: string, profile: PlayerProfile): Promise<RoomData> {
    const upper = code.trim().toUpperCase();
    const snap = await get(ref(this.db, this.roomPath(upper)));
    if (!snap.exists()) {
      throw new Error(`找不到房間「${upper}」，請確認房號是否正確`);
    }
    const user = await this.ensureUser(profile);
    const room = snap.val() as RoomData;
    const existing = room.players?.[user.id];
    const limit = room.meta.maxPlayers || 8;
    if (!existing && Object.keys(room.players || {}).length >= limit) {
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

    const playerState: PlayerState = existing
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

    await set(
      ref(this.db, this.roomPath(upper, `players/${user.id}`)),
      playerState
    );
    this.setupPresence(upper, user.id);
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

  async leaveRoom(code: string, playerId: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const onlineRef = ref(
      this.db,
      this.roomPath(upper, `players/${playerId}/online`)
    );
    this.clearPresence();
    await onDisconnect(onlineRef).cancel().catch(() => {});
    await this.releaseWardrobeLock(upper, playerId).catch(() => {});
    await remove(ref(this.db, this.roomPath(upper, `players/${playerId}`)));
    const snap = await get(ref(this.db, this.roomPath(upper)));
    if (!snap.exists()) return;
    const room = snap.val() as RoomData;
    const players = Object.values(room.players || {}).filter(
      (p) => Boolean(p && p.id && !p.isBot)
    );
    if (players.length === 0) {
      await Promise.all([
        remove(ref(this.db, this.roomPath(upper))),
        remove(ref(this.db, this.quizPath(upper))),
      ]);
      return;
    }
    const metaPatch: Record<string, unknown> = {};
    if (room.meta?.hostId === playerId) {
      players.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
      metaPatch.hostId = players[0].id;
    }
    if (room.meta?.wardrobeLock?.playerId === playerId) {
      metaPatch.wardrobeLock = null;
    }
    if (Object.keys(metaPatch).length > 0) {
      await update(ref(this.db, this.roomPath(upper, 'meta')), metaPatch);
    }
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
    if (!current || current.playerId === playerId) {
      await remove(lockRef);
    }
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

  getServerNow(): number {
    return Date.now() + this.serverTimeOffset;
  }
}
