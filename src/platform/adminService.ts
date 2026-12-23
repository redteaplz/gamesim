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
import { get, getDatabase, ref, remove, type Database } from 'firebase/database';
import { getActiveFirebaseConfig } from './firebaseConfig';
import type { GameHistoryEntry } from './types';

const ADMIN_APP_NAME = 'gamesim-admin';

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

export async function fetchAdminGameHistory(): Promise<FetchHistoryResult> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    return {
      ok: false,
      reason: 'unconfigured',
      message: '尚未設定 Firebase 連線資訊。',
    };
  }
  try {
    const snap = await get(ref(runtime.db, 'gameHistory'));
    if (!snap.exists()) {
      return { ok: true, entries: [] };
    }
    const raw = snap.val() as Record<string, GameHistoryEntry>;
    const entries = Object.values(raw || {})
      .filter((e): e is GameHistoryEntry => Boolean(e && e.id && e.roomCode))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return { ok: true, entries };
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
        message: '此 Google 帳號沒有管理員權限，無法存取遊戲歷史紀錄。',
      };
    }
    return {
      ok: false,
      reason: 'error',
      message: msg || '讀取歷史紀錄失敗',
    };
  }
}

export async function deleteAdminGameHistory(historyId: string): Promise<void> {
  const runtime = getAdminRuntime();
  if (!runtime) {
    throw new Error('尚未設定 Firebase');
  }
  await remove(ref(runtime.db, `gameHistory/${historyId}`));
}
