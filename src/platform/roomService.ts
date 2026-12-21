import { FirebaseRoomAdapter } from './adapters/firebaseAdapter';
import { LocalRoomAdapter } from './adapters/localAdapter';
import { getActiveFirebaseConfig } from './firebaseConfig';
import type { RoomAdapter } from './types';

let cachedAdapter: RoomAdapter | null = null;

export function getRoomAdapter(): RoomAdapter {
  if (cachedAdapter) return cachedAdapter;
  const fbConfig = getActiveFirebaseConfig();
  if (fbConfig) {
    try {
      cachedAdapter = new FirebaseRoomAdapter(fbConfig);
      return cachedAdapter;
    } catch (err) {
      console.warn('Firebase init failed, falling back to local mode:', err);
    }
  }
  cachedAdapter = new LocalRoomAdapter();
  return cachedAdapter;
}

export function resetRoomAdapter(): RoomAdapter {
  cachedAdapter = null;
  return getRoomAdapter();
}
