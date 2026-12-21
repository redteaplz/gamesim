import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  get,
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  remove,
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
} from '../types';
import { generateRoomCode } from '../utils';

export class FirebaseRoomAdapter implements RoomAdapter {
  readonly mode = 'firebase' as const;
  private app: FirebaseApp;
  private auth: Auth;
  private db: Database;
  private user: PlayerProfile | null = null;
  private serverTimeOffset = 0;
  private presenceUnsub: (() => void) | null = null;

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
      avatar: profile?.avatar || this.user?.avatar || '🦊',
      color: profile?.color || this.user?.color || 'rose',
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
    const player: PlayerState = {
      ...user,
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

    const playerState: PlayerState = existing
      ? {
          ...existing,
          name: user.name,
          avatar: user.avatar,
          color: user.color,
          online: true,
        }
      : {
          ...user,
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
  }

  private setupPresence(code: string, playerId: string) {
    this.clearPresence();
    const onlineRef = ref(
      this.db,
      this.roomPath(code, `players/${playerId}/online`)
    );
    const connectedRef = ref(this.db, '.info/connected');
    this.presenceUnsub = onValue(connectedRef, (snap) => {
      if (snap.val() === true) {
        onDisconnect(onlineRef).set(false).catch(() => {});
        set(onlineRef, true).catch(() => {});
      }
    });
  }

  async leaveRoom(code: string, playerId: string): Promise<void> {
    this.clearPresence();
    const upper = code.trim().toUpperCase();
    await remove(ref(this.db, this.roomPath(upper, `players/${playerId}`)));
    const snap = await get(ref(this.db, this.roomPath(upper)));
    if (!snap.exists()) return;
    const room = snap.val() as RoomData;
    const players = Object.values(room.players || {}).filter((p) => !p.isBot);
    if (players.length === 0) {
      await Promise.all([
        remove(ref(this.db, this.roomPath(upper))),
        remove(ref(this.db, this.quizPath(upper))),
      ]);
      return;
    }
    if (room.meta.hostId === playerId) {
      players.sort((a, b) => a.joinedAt - b.joinedAt);
      await update(ref(this.db, this.roomPath(upper, 'meta')), {
        hostId: players[0].id,
      });
    }
  }

  subscribeRoom(
    code: string,
    onUpdate: (room: RoomData | null) => void
  ): () => void {
    const roomRef = ref(this.db, this.roomPath(code));
    return onValue(roomRef, (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(snap.val() as RoomData);
    });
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
    await remove(ref(this.db, this.roomPath(code, `players/${playerId}`)));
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
