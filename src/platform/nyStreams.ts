import { getApps, initializeApp } from 'firebase/app';
import { getDatabase, onValue, ref } from 'firebase/database';
import { getActiveFirebaseConfig } from './firebaseConfig';

export interface NyStreamChannel {
  id: string;
  name: string;
  videoId: string;
  enabled: boolean;
}

export type NyStreamEmbedHost = 'nocookie' | 'standard';

export interface NyStreamsConfig {
  channels: NyStreamChannel[];
  embedHost?: NyStreamEmbedHost;
  updatedAt: number;
}

export const NY_STREAMS_RTDB_PATH = 'appConfig/nyStreams';
export const NY_STREAM_CITY_PRESETS = [
  '台北 101',
  '新北',
  '桃園',
  '新竹',
  '台中',
  '彰化',
  '台南',
  '高雄',
  '花蓮',
] as const;

const NY_STREAMS_STORAGE_KEY = 'gamesim_ny_streams_v1';
const NY_STREAMS_CHANNEL_NAME = 'gamesim_ny_streams_sync_v1';
const NY_STREAM_PREF_KEY = 'gamesim_ny_stream_pref_v1';
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts a valid 11-character YouTube video ID from a full URL or raw ID.
 * Supports watch?v=, youtu.be/, /live/, /embed/, /shorts/, and raw IDs.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (YOUTUBE_ID_RE.test(trimmed)) return trimmed;

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');

    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return YOUTUBE_ID_RE.test(seg) ? seg : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'youtube-nocookie.com' ||
      host === 'music.youtube.com'
    ) {
      const vParam = url.searchParams.get('v') ?? '';
      if (YOUTUBE_ID_RE.test(vParam)) return vParam;

      const parts = url.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'v')
      ) {
        return YOUTUBE_ID_RE.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function buildYouTubeEmbedUrl(
  videoId: string,
  muted = true,
  embedHost: NyStreamEmbedHost = 'nocookie'
): string {
  const safeId = extractYouTubeVideoId(videoId) ?? '';
  if (!safeId) return '';
  const params = new URLSearchParams({
    autoplay: '1',
    mute: muted ? '1' : '0',
    rel: '0',
    playsinline: '1',
    modestbranding: '1',
  });
  const host = embedHost === 'standard' ? 'www.youtube.com' : 'www.youtube-nocookie.com';
  return `https://${host}/embed/${safeId}?${params.toString()}`;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  const safeId = extractYouTubeVideoId(videoId) ?? '';
  return safeId ? `https://www.youtube.com/watch?v=${safeId}` : '';
}

export function normalizeNyStreamsConfig(value: unknown): NyStreamsConfig {
  if (!value || typeof value !== 'object') {
    return { channels: [], embedHost: 'nocookie', updatedAt: 0 };
  }
  const obj = value as { channels?: unknown; embedHost?: unknown; updatedAt?: unknown };
  const embedHost: NyStreamEmbedHost =
    obj.embedHost === 'standard' ? 'standard' : 'nocookie';
  const rawList = Array.isArray(obj.channels)
    ? obj.channels
    : obj.channels && typeof obj.channels === 'object'
      ? Object.values(obj.channels as Record<string, unknown>)
      : [];

  const channels: NyStreamChannel[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<NyStreamChannel>;
    const rawId =
      typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim().slice(0, 48)
        : `ch_${i + 1}`;
    const id = seenIds.has(rawId) ? `${rawId}_${i}` : rawId;
    seenIds.add(id);
    const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 24) : '';
    const videoId =
      typeof rec.videoId === 'string' ? (extractYouTubeVideoId(rec.videoId) ?? '') : '';
    if (!name && !videoId) continue;
    channels.push({
      id,
      name: name || `頻道 ${channels.length + 1}`,
      videoId,
      enabled: Boolean(rec.enabled),
    });
  }

  return {
    channels: channels.slice(0, 30),
    embedHost,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : 0,
  };
}

export function loadLocalNyStreams(): NyStreamsConfig {
  if (typeof window === 'undefined') {
    return { channels: [], updatedAt: 0 };
  }
  try {
    const raw = window.localStorage.getItem(NY_STREAMS_STORAGE_KEY);
    if (!raw) return { channels: [], updatedAt: 0 };
    return normalizeNyStreamsConfig(JSON.parse(raw));
  } catch {
    return { channels: [], updatedAt: 0 };
  }
}

export function saveLocalNyStreams(config: NyStreamsConfig): void {
  if (typeof window === 'undefined') return;
  const normalized = normalizeNyStreamsConfig(config);
  try {
    window.localStorage.setItem(NY_STREAMS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(NY_STREAMS_CHANNEL_NAME);
      ch.postMessage(normalized);
      ch.close();
    }
  } catch {
    // ignore broadcast errors
  }
}

export function loadPreferredNyChannelId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(NY_STREAM_PREF_KEY);
  } catch {
    return null;
  }
}

export function savePreferredNyChannelId(channelId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NY_STREAM_PREF_KEY, channelId);
  } catch {
    // ignore storage errors
  }
}

/**
 * Subscribe to global New Year livestream channels.
 * - Immediately emits cached local value to avoid flicker.
 * - Syncs live with Firebase RTDB `appConfig/nyStreams` when configured.
 * - Also syncs across browser tabs via BroadcastChannel & storage events in local mode.
 */
export function subscribeNyStreams(
  onUpdate: (config: NyStreamsConfig) => void
): () => void {
  onUpdate(loadLocalNyStreams());

  const cleanups: Array<() => void> = [];

  if (typeof window !== 'undefined') {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === NY_STREAMS_STORAGE_KEY) {
        try {
          onUpdate(normalizeNyStreamsConfig(e.newValue ? JSON.parse(e.newValue) : null));
        } catch {
          onUpdate({ channels: [], updatedAt: 0 });
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    cleanups.push(() => window.removeEventListener('storage', handleStorage));

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel(NY_STREAMS_CHANNEL_NAME);
        ch.onmessage = (event) => {
          onUpdate(normalizeNyStreamsConfig(event.data));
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
      const streamRef = ref(db, NY_STREAMS_RTDB_PATH);
      const unsub = onValue(
        streamRef,
        (snap) => {
          const next = normalizeNyStreamsConfig(snap.val());
          try {
            window.localStorage.setItem(NY_STREAMS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          onUpdate(next);
        },
        () => {
          // keep local cache on error
        }
      );
      cleanups.push(unsub);
    } catch {
      // ignore firebase init failure
    }
  }

  return () => {
    for (const fn of cleanups) {
      fn();
    }
  };
}
