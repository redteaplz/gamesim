import { getApps, initializeApp } from 'firebase/app';
import { getDatabase, onValue, ref } from 'firebase/database';
import { getActiveFirebaseConfig } from './firebaseConfig';

export type AppThemeId = 'default' | 'christmas' | 'newyear' | 'tabletop';

export interface ThemeMeta {
  id: AppThemeId;
  name: string;
  emoji: string;
  description: string;
  highlights: string[];
  previewClass: string;
}

export const DEFAULT_THEME_ID: AppThemeId = 'default';
export const NEWYEAR_ROOM_CODE = '2027';
export const THEME_RTDB_PATH = 'appConfig/theme';
const THEME_STORAGE_KEY = 'gamesim_theme_v1';
const THEME_CHANNEL_NAME = 'gamesim_theme_sync_v1';

export const APP_THEMES: ThemeMeta[] = [
  {
    id: 'default',
    name: '預設派對',
    emoji: '🎉',
    description: '溫馨太空休息室風格，配備復古點唱機與咖啡吧。',
    highlights: ['星空太空窗與漂浮太空人', '經典暖色木質地板與玫瑰地毯', '復古點唱機（互動熱舞）'],
    previewClass: 'from-[#3b3348] via-[#4a405a] to-[#f7efe6]',
  },
  {
    id: 'christmas',
    name: '聖誕節慶',
    emoji: '🎄',
    description: '暖心松林聖誕木屋風格，窗外飄雪與聖誕老人掠過，點唱機變身聖誕樹可拆禮物！',
    highlights: [
      '頂部彩燈串、花圈裝飾與室內飄雪',
      '景觀窗雪景與偶爾飛過的聖誕雪橇',
      '聖誕樹取代點唱機，點擊可拆樹下禮物（4 種隨機動畫驚喜）',
    ],
    previewClass: 'from-[#1f352e] via-[#8b2635] to-[#f6efe6]',
  },
  {
    id: 'newyear',
    name: '跨年圍爐',
    emoji: '🎆',
    description: '無大桌開放夜空廣場，最多 30 人自由圍爐走動！含台灣時間跨年倒數、同步煙火、抽籤、貓狗互動與圍爐火鍋。',
    highlights: [
      '移除大廳中央大桌，解放超大走動廣場（支援 30 人）',
      '台灣時間 2026→2027 倒數＋房主試放煙火倒數',
      '祈福籤筒、轉蛋與積分商店、貓狗互動與圍爐火鍋',
    ],
    previewClass: 'from-[#161029] via-[#6d1f3a] to-[#d97706]',
  },
  {
    id: 'tabletop',
    name: '典藏桌遊',
    emoji: '🎲',
    description: '手機一屏沉浸式桌遊介面＋開放式擴大地圖（跟隨鏡頭、雙指／滾輪縮放、全景切換與小地圖）。',
    highlights: [
      '統一手機一屏桌遊介面（忍者、驚爆倫敦、狼人、你畫我猜、快問快答）',
      '開放式擴大地圖與平滑跟隨鏡頭（支援縮放與一鍵全景）',
      '右下角小地圖即時顯示角色與道具位置，點擊即可移動',
    ],
    previewClass: 'from-[#143025] via-[#2b1e16] to-[#d97706]',
  },
];

export function normalizeThemeId(value: unknown): AppThemeId {
  if (value === 'christmas') return 'christmas';
  if (value === 'newyear') return 'newyear';
  if (value === 'tabletop') return 'tabletop';
  return 'default';
}

export function getThemeMeta(themeId: AppThemeId): ThemeMeta {
  return APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0];
}

export function loadLocalTheme(): AppThemeId {
  if (typeof window === 'undefined') return DEFAULT_THEME_ID;
  try {
    return normalizeThemeId(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_ID;
  }
}

export function saveLocalTheme(theme: AppThemeId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
  applyDocumentTheme(theme);
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(THEME_CHANNEL_NAME);
      ch.postMessage({ theme });
      ch.close();
    }
  } catch {
    // ignore broadcast errors
  }
}

export function applyDocumentTheme(theme: AppThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
}

function getUrlThemeOverride(): AppThemeId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('theme');
    if (
      raw === 'default' ||
      raw === 'christmas' ||
      raw === 'newyear' ||
      raw === 'tabletop'
    ) {
      return raw;
    }
  } catch {
    // ignore URL parse errors
  }
  return null;
}

/**
 * Subscribe to the globally active app theme.
 * - Honors an explicit `?theme=default|christmas|newyear|tabletop` URL override for preview/testing.
 * - Uses cached localStorage value immediately to avoid visual flicker.
 * - Syncs live with Firebase RTDB `appConfig/theme` when configured.
 * - Also syncs across browser tabs via BroadcastChannel & storage events in local mode.
 */
export function subscribeGlobalTheme(
  onTheme: (theme: AppThemeId) => void
): () => void {
  const urlOverride = getUrlThemeOverride();
  if (urlOverride) {
    applyDocumentTheme(urlOverride);
    onTheme(urlOverride);
    return () => {};
  }

  const initial = loadLocalTheme();
  applyDocumentTheme(initial);
  onTheme(initial);

  const cleanups: Array<() => void> = [];

  if (typeof window !== 'undefined') {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const next = normalizeThemeId(e.newValue);
        applyDocumentTheme(next);
        onTheme(next);
      }
    };
    window.addEventListener('storage', handleStorage);
    cleanups.push(() => window.removeEventListener('storage', handleStorage));

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel(THEME_CHANNEL_NAME);
        ch.onmessage = (event) => {
          const next = normalizeThemeId(event.data?.theme);
          applyDocumentTheme(next);
          onTheme(next);
        };
        cleanups.push(() => ch.close());
      } catch {
        // ignore
      }
    }
  }

  const config = getActiveFirebaseConfig();
  if (config) {
    try {
      const existingDefault = getApps().find((a) => a.name === '[DEFAULT]');
      const app = existingDefault || initializeApp(config);
      const db = getDatabase(app);
      const themeRef = ref(db, THEME_RTDB_PATH);
      const unsub = onValue(
        themeRef,
        (snap) => {
          const next = normalizeThemeId(snap.val());
          try {
            window.localStorage.setItem(THEME_STORAGE_KEY, next);
          } catch {
            // ignore
          }
          applyDocumentTheme(next);
          onTheme(next);
        },
        () => {
          // Silently fall back to cached local theme if rules haven't been updated yet
        }
      );
      cleanups.push(unsub);
    } catch {
      // ignore firebase init failures
    }
  }

  return () => {
    for (const fn of cleanups) {
      fn();
    }
  };
}
