import type { FirebaseClientConfig } from './types';

const STORAGE_KEY = 'partyhub_firebase_config_v1';

export function getEnvFirebaseConfig(): FirebaseClientConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const databaseURL = import.meta.env.VITE_FIREBASE_DATABASE_URL;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;

  if (!apiKey || !databaseURL || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    databaseURL,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId,
  };
}

export function getStoredFirebaseConfig(): FirebaseClientConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseClientConfig>;
    if (
      parsed.apiKey &&
      parsed.databaseURL &&
      parsed.projectId &&
      parsed.appId
    ) {
      return {
        apiKey: parsed.apiKey.trim(),
        authDomain:
          parsed.authDomain?.trim() || `${parsed.projectId.trim()}.firebaseapp.com`,
        databaseURL: parsed.databaseURL.trim(),
        projectId: parsed.projectId.trim(),
        storageBucket: parsed.storageBucket?.trim(),
        messagingSenderId: parsed.messagingSenderId?.trim(),
        appId: parsed.appId.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getActiveFirebaseConfig(): FirebaseClientConfig | null {
  return getStoredFirebaseConfig() || getEnvFirebaseConfig();
}

export function saveStoredFirebaseConfig(config: FirebaseClientConfig | null) {
  try {
    if (!config) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    }
  } catch {
    // ignore
  }
}
