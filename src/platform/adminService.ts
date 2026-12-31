import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  endBefore,
  equalTo,
  get,
  getDatabase,
  limitToLast,
  orderByChild,
  query,
  ref,
  remove,
  set,
  update,
  type Database,
} from 'firebase/database';
import type { QuizQuestion } from '../games/quick-quiz/types';
import { FirebaseRoomAdapter } from './adapters/firebaseAdapter';
import { getActiveFirebaseConfig } from './firebaseConfig';
import {
  normalizeThemeId,
  saveLocalTheme,
  THEME_RTDB_PATH,
  type AppThemeId,
} from './theme';
import {
  MAINTENANCE_RTDB_PATH,
  normalizeMaintenanceConfig,
  saveLocalMaintenance,
  type MaintenanceConfig,
} from './maintenance';
import {
  NY_STREAMS_RTDB_PATH,
  normalizeNyStreamsConfig,
  saveLocalNyStreams,
  type NyStreamChannel,
  type NyStreamsConfig,
} from './nyStreams';
import type { GameHistoryEntry } from './types';

const ADMIN_APP_NAME = 'gamesim-admin';
const SECRET_BANK_PATH = 'secretBanks/default';
export const HISTORY_PAGE_SIZE = 20;

export interface HistoryPageCursor {
  createdAt: number;
  id: string;
}

export interface SecretBankData {
  name: string;
  updatedAt: number;
  questions: QuizQuestion[];
}

interface AdminRuntime {
  app: FirebaseApp;
  auth: Auth;
  db: Database;
}

function getAdminRuntime(): AdminRuntime | null {
  const config = getActiveFirebaseConfig();
  if (!config) return null;
  const existing = getApps().find((a) => a.name === ADMIN_APP_NAME);
  const app = existing || initializeApp(config, ADMIN_APP_NAME);
  return {
    app,
    auth: getAuth(app),
    db: getDatabase(app),
  };
}

export function isAdminFirebaseConfigured(): boolean {
  return Boolean(getActiveFirebaseConfig());
}

export function createAdminRoomAdapter(): FirebaseRoomAdapter | null {
  const config = getActiveFirebaseConfig();
  const runtime = getAdminRuntime();
  if (!config || !runtime) return null;
  return new FirebaseRoomAdapter(config, runtime.app);
}

export function subscribeAdminAuth(
  onUser: (user: User | null) => void
): () => void {
  const runtime = getAdminRuntime();
  if (!runtime) {
    onUser(null);
    return () => {};
  }
  void getRedirectResult(runtime.auth).catch(() => {});
  return onAuthStateChanged(runtime.auth, onUser);
}

export async function signInAdminWithGoogle(): Promise<User | null> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase，無法進行 Google 管理員登入');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(runtime.auth, provider);
    return cred.user;
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(runtime.auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signOutAdmin(): Promise<void> {
  const runtime = getAdminRuntime();
  if (!runtime) return;
  await signOut(runtime.auth);
}

export type FetchHistoryResult =
  | { ok: true; entries: GameHistoryEntry[] }
  | { ok: false; reason: 'unconfigured' | 'denied' | 'error'; message: string };

export type FetchHistoryPageResult =
  | {
      ok: true;
      entries: GameHistoryEntry[];
      hasMore: boolean;
      nextCursor: HistoryPageCursor | null;
    }
  | { ok: false; reason: 'unconfigured' | 'denied' | 'error'; message: string };

function mapHistoryError(err: unknown, fallback: string): {
  ok: false;
  reason: 'denied' | 'error';
  message: string;
} {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  if (
    code.toLowerCase().includes('permission') ||
    msg.toLowerCase().includes('permission_denied')
  ) {
    return {
      ok: false,
      reason: 'denied',
      message: '此 Google 帳號沒有管理員權限，無法存取遊戲歷史紀錄。',
    };
  }
  return {
    ok: false,
    reason: 'error',
    message: msg || fallback,
  };
}

function sortHistoryDesc(entries: GameHistoryEntry[]): GameHistoryEntry[] {
  return entries.sort((a, b) => {
    const dt = (b.createdAt || 0) - (a.createdAt || 0);
    if (dt !== 0) return dt;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

/** Pulls only a single page of recent gameHistory rows using the RTDB createdAt index. */
export async function fetchAdminGameHistoryPage(options?: {
  pageSize?: number;
  cursor?: HistoryPageCursor | null;
}): Promise<FetchHistoryPageResult> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    return {
      ok: false,
      reason: 'unconfigured',
      message: '尚未設定 Firebase 連線資訊。',
    };
  }
  const pageSize = Math.max(1, options?.pageSize ?? HISTORY_PAGE_SIZE);
  const fetchCount = pageSize + 1;
  try {
    const baseRef = ref(runtime.db, 'gameHistory');
    const q = options?.cursor
      ? query(
          baseRef,
          orderByChild('createdAt'),
          endBefore(options.cursor.createdAt, options.cursor.id),
          limitToLast(fetchCount)
        )
      : query(baseRef, orderByChild('createdAt'), limitToLast(fetchCount));

    const snap = await get(q);
    if (!snap.exists()) {
      return { ok: true, entries: [], hasMore: false, nextCursor: null };
    }
    const raw = snap.val() as Record<string, GameHistoryEntry>;
    const all = sortHistoryDesc(
      Object.values(raw || {}).filter((e): e is GameHistoryEntry =>
        Boolean(e && e.id && e.roomCode)
      )
    );
    const hasMore = all.length > pageSize;
    const entries = hasMore ? all.slice(0, pageSize) : all;
    const last = entries[entries.length - 1];
    return {
      ok: true,
      entries,
      hasMore,
      nextCursor:
        hasMore && last
          ? { createdAt: last.createdAt || 0, id: last.id }
          : null,
    };
  } catch (err: unknown) {
    return mapHistoryError(err, '讀取歷史紀錄失敗');
  }
}

/** Fetches only active (playing / waiting) rooms using the RTDB status index. */
export async function fetchAdminActiveRooms(): Promise<FetchHistoryResult> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    return {
      ok: false,
      reason: 'unconfigured',
      message: '尚未設定 Firebase 連線資訊。',
    };
  }
  try {
    const baseRef = ref(runtime.db, 'gameHistory');
    const [playingSnap, waitingSnap] = await Promise.all([
      get(query(baseRef, orderByChild('status'), equalTo('playing'))),
      get(query(baseRef, orderByChild('status'), equalTo('waiting'))),
    ]);
    const map = new Map<string, GameHistoryEntry>();
    for (const snap of [playingSnap, waitingSnap]) {
      if (!snap.exists()) continue;
      const raw = snap.val() as Record<string, GameHistoryEntry>;
      for (const e of Object.values(raw || {})) {
        if (e && e.id && e.roomCode) {
          map.set(e.id, e);
        }
      }
    }
    const entries = Array.from(map.values()).sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'playing' ? -1 : 1;
      }
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
    return { ok: true, entries };
  } catch (err: unknown) {
    return mapHistoryError(err, '讀取進行中房間失敗');
  }
}

export async function fetchAdminGameHistory(): Promise<FetchHistoryResult> {
  const res = await fetchAdminGameHistoryPage({ pageSize: HISTORY_PAGE_SIZE });
  if (!res.ok) return res;
  return { ok: true, entries: res.entries };
}

export async function deleteAdminGameHistory(historyId: string): Promise<void> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase');
  }
  await remove(ref(runtime.db, `gameHistory/${historyId}`));
}

/** Force-deletes a live/stuck room node and its child collections (requires updated RTDB admin rules). */
export async function forceDeleteAdminRoom(roomCode: string): Promise<void> {
  const upper = roomCode.trim().toUpperCase();
  if (!upper) return;
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase');
  }
  await Promise.all([
    remove(ref(runtime.db, `submissions/${upper}`)).catch(() => {}),
    remove(ref(runtime.db, `roomQuizzes/${upper}`)).catch(() => {}),
    remove(ref(runtime.db, `privateStates/${upper}`)).catch(() => {}),
    remove(ref(runtime.db, `privateActions/${upper}`)).catch(() => {}),
    remove(ref(runtime.db, `drawStrokes/${upper}`)).catch(() => {}),
    remove(ref(runtime.db, `gameChat/${upper}`)).catch(() => {}),
    remove(ref(runtime.db, `plazaChat/${upper}`)).catch(() => {}),
  ]);
  await remove(ref(runtime.db, `rooms/${upper}`));
}

export const STALE_ACTIVE_ROOM_MS = 6 * 60 * 60 * 1000;

export function isStaleActiveRoom(
  entry: GameHistoryEntry,
  now = Date.now(),
  staleMs = STALE_ACTIVE_ROOM_MS
): boolean {
  if (entry.status !== 'playing' && entry.status !== 'waiting') return false;
  const lastTouch = entry.updatedAt || entry.createdAt || 0;
  return lastTouch > 0 && now - lastTouch >= staleMs;
}

/** Batch-marks stale waiting/playing history entries as finished in a single multi-path write. */
export async function closeAdminHistoryEntries(historyIds: string[]): Promise<number> {
  if (historyIds.length === 0) return 0;
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase');
  }
  const now = Date.now();
  const patch: Record<string, unknown> = {};
  for (const id of historyIds) {
    patch[`gameHistory/${id}/status`] = 'finished';
    patch[`gameHistory/${id}/endedAt`] = now;
    patch[`gameHistory/${id}/updatedAt`] = now;
  }
  await update(ref(runtime.db), patch);
  return historyIds.length;
}

export type FetchSecretBankResult =
  | { ok: true; bank: SecretBankData }
  | { ok: false; reason: 'unconfigured' | 'denied' | 'error'; message: string };

export async function fetchSecretBank(): Promise<FetchSecretBankResult> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    return {
      ok: false,
      reason: 'unconfigured',
      message: '尚未設定 Firebase 連線資訊。',
    };
  }
  try {
    const snap = await get(ref(runtime.db, SECRET_BANK_PATH));
    if (!snap.exists()) {
      return {
        ok: true,
        bank: { name: '秘密題庫', updatedAt: 0, questions: [] },
      };
    }
    const raw = snap.val() as Partial<SecretBankData> | null;
    const questions = Array.isArray(raw?.questions)
      ? raw.questions.filter(
          (q): q is QuizQuestion =>
            Boolean(
              q &&
                typeof q.id === 'string' &&
                typeof q.prompt === 'string' &&
                Array.isArray(q.options) &&
                q.options.length === 4
            )
        )
      : [];
    return {
      ok: true,
      bank: {
        name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim() : '秘密題庫',
        updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : 0,
        questions,
      },
    };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    const msg = err instanceof Error ? err.message : String(err || '');
    if (
      code.toLowerCase().includes('permission') ||
      msg.toLowerCase().includes('permission_denied')
    ) {
      return {
        ok: false,
        reason: 'denied',
        message: '此 Google 帳號沒有管理員權限，無法存取秘密題庫。',
      };
    }
    return {
      ok: false,
      reason: 'error',
      message: msg || '讀取秘密題庫失敗',
    };
  }
}

export async function saveSecretBank(
  name: string,
  questions: QuizQuestion[]
): Promise<SecretBankData> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase');
  }
  const cleanQuestions: QuizQuestion[] = questions.map((q) => ({
    id: q.id,
    prompt: q.prompt.trim(),
    options: [
      q.options[0].trim(),
      q.options[1].trim(),
      q.options[2].trim(),
      q.options[3].trim(),
    ],
    correctIndex: q.correctIndex,
    ...(q.explanation?.trim() ? { explanation: q.explanation.trim() } : {}),
  }));
  const payload: SecretBankData = {
    name: name.trim() || '秘密題庫',
    updatedAt: Date.now(),
    questions: cleanQuestions,
  };
  await set(ref(runtime.db, SECRET_BANK_PATH), payload);
  return payload;
}

export async function fetchAdminTheme(): Promise<AppThemeId> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase');
  }
  const snap = await get(ref(runtime.db, THEME_RTDB_PATH));
  const next = normalizeThemeId(snap.val());
  saveLocalTheme(next);
  return next;
}

export async function saveAdminTheme(theme: AppThemeId): Promise<AppThemeId> {
  const clean = normalizeThemeId(theme);
  const runtime = getAdminRuntime();
  if (!runtime) {
    saveLocalTheme(clean);
    return clean;
  }
  await set(ref(runtime.db, THEME_RTDB_PATH), clean);
  saveLocalTheme(clean);
  return clean;
}

export async function fetchAdminMaintenance(): Promise<MaintenanceConfig> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase');
  }
  const snap = await get(ref(runtime.db, MAINTENANCE_RTDB_PATH));
  const next = normalizeMaintenanceConfig(snap.val());
  saveLocalMaintenance(next);
  return next;
}

export async function saveAdminMaintenance(
  enabled: boolean,
  message: string
): Promise<MaintenanceConfig> {
  const payload = normalizeMaintenanceConfig({
    enabled,
    message,
    updatedAt: Date.now(),
  });
  const runtime = getAdminRuntime();
  if (!runtime) {
    saveLocalMaintenance(payload);
    return payload;
  }
  await set(ref(runtime.db, MAINTENANCE_RTDB_PATH), payload);
  saveLocalMaintenance(payload);
  return payload;
}

export async function fetchAdminNyStreams(): Promise<NyStreamsConfig> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase');
  }
  const snap = await get(ref(runtime.db, NY_STREAMS_RTDB_PATH));
  const next = normalizeNyStreamsConfig(snap.val());
  saveLocalNyStreams(next);
  return next;
}

export async function saveAdminNyStreams(
  channels: NyStreamChannel[],
  embedHost: NyStreamsConfig['embedHost'] = 'nocookie'
): Promise<NyStreamsConfig> {
  const payload = normalizeNyStreamsConfig({
    channels,
    embedHost,
    updatedAt: Date.now(),
  });
  const runtime = getAdminRuntime();
  if (!runtime) {
    saveLocalNyStreams(payload);
    return payload;
  }
  await set(ref(runtime.db, NY_STREAMS_RTDB_PATH), payload);
  saveLocalNyStreams(payload);
  return payload;
}
