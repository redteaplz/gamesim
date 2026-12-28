import { getApps, initializeApp } from 'firebase/app';
import { getDatabase, onValue, ref } from 'firebase/database';
import { getActiveFirebaseConfig } from './firebaseConfig';

export interface MaintenanceConfig {
  enabled: boolean;
  message: string;
  updatedAt: number;
}

export const MAINTENANCE_RTDB_PATH = 'appConfig/maintenance';
export const DEFAULT_MAINTENANCE_MESSAGE =
  '我們正在進行系統更新與優化，請稍後再回來玩～';

const MAINTENANCE_STORAGE_KEY = 'gamesim_maintenance_v1';
const MAINTENANCE_CHANNEL_NAME = 'gamesim_maintenance_sync_v1';

export function normalizeMaintenanceConfig(value: unknown): MaintenanceConfig {
  if (!value || typeof value !== 'object') {
    return {
      enabled: false,
      message: DEFAULT_MAINTENANCE_MESSAGE,
      updatedAt: 0,
    };
  }
  const obj = value as Partial<MaintenanceConfig>;
  return {
    enabled: Boolean(obj.enabled),
    message:
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim()
        : DEFAULT_MAINTENANCE_MESSAGE,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : 0,
  };
}

export function loadLocalMaintenance(): MaintenanceConfig {
  if (typeof window === 'undefined') {
    return normalizeMaintenanceConfig(null);
  }
  try {
    const raw = window.localStorage.getItem(MAINTENANCE_STORAGE_KEY);
    if (!raw) return normalizeMaintenanceConfig(null);
    return normalizeMaintenanceConfig(JSON.parse(raw));
  } catch {
    return normalizeMaintenanceConfig(null);
  }
}

export function saveLocalMaintenance(config: MaintenanceConfig): void {
  if (typeof window === 'undefined') return;
  const normalized = normalizeMaintenanceConfig(config);
  try {
    window.localStorage.setItem(MAINTENANCE_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(MAINTENANCE_CHANNEL_NAME);
      ch.postMessage(normalized);
      ch.close();
    }
  } catch {
    // ignore broadcast errors
  }
}

/**
 * Subscribe to global maintenance mode state.
 * - Immediately emits cached local value to avoid flicker.
 * - Syncs live with Firebase RTDB `appConfig/maintenance` when configured.
 * - Also syncs across browser tabs via BroadcastChannel & storage events in local mode.
 */
export function subscribeMaintenanceMode(
  onUpdate: (config: MaintenanceConfig) => void
): () => void {
  onUpdate(loadLocalMaintenance());

  const cleanups: Array<() => void> = [];

  if (typeof window !== 'undefined') {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === MAINTENANCE_STORAGE_KEY) {
        try {
          onUpdate(normalizeMaintenanceConfig(e.newValue ? JSON.parse(e.newValue) : null));
        } catch {
          onUpdate(normalizeMaintenanceConfig(null));
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    cleanups.push(() => window.removeEventListener('storage', handleStorage));

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel(MAINTENANCE_CHANNEL_NAME);
        ch.onmessage = (event) => {
          onUpdate(normalizeMaintenanceConfig(event.data));
        };
        cleanups.push(() => ch.close());
      } catch {
        // ignore
      }
    }
  }

  const fbConfig = getActiveFirebaseConfig();
  if (fbConfig) {
    try {
      const existingDefault = getApps().find((a) => a.name === '[DEFAULT]');
      const app = existingDefault || initializeApp(fbConfig);
      const db = getDatabase(app);
      const maintRef = ref(db, MAINTENANCE_RTDB_PATH);
      const unsub = onValue(
        maintRef,
        (snap) => {
          const next = normalizeMaintenanceConfig(snap.val());
          try {
            window.localStorage.setItem(MAINTENANCE_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          onUpdate(next);
        },
        () => {
          // Silently fall back to cached local state if rules haven't been updated yet
        }
      );
      cleanups.push(unsub);
    } catch {
      // ignore firebase init failures
    }
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
