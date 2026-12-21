import { getTrackSignature } from './matching';
import type { MusicTrack, PresetPlaylistDef } from './types';

interface ItunesRawTrack {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  kind?: string;
}

interface ItunesSearchResponse {
  resultCount?: number;
  results?: ItunesRawTrack[];
}

const PRESET_CACHE_PREFIX = 'partyhub_music_preset_v1_';
const CUSTOM_PLAYLIST_KEY = 'partyhub_music_custom_v1';

export const DEFAULT_PLAYLIST_ID = 'mandopop';
export const CUSTOM_PLAYLIST_ID = 'custom';

export const PRESET_PLAYLISTS: PresetPlaylistDef[] = [
  {
    id: 'mandopop',
    name: '華語金曲',
    icon: '🎤',
    description: '周杰倫、五月天、林俊傑、告五人等 KTV 必唱經典',
    seedQueries: [
      { query: '周杰倫 晴天', aliases: ['晴天'] },
      { query: '五月天 倔強', aliases: ['倔強', '倔强'] },
      { query: '林俊傑 江南', aliases: ['江南'] },
      { query: '田馥甄 小幸運', aliases: ['小幸運', '小幸运'] },
      { query: '告五人 披星戴月的想你', aliases: ['披星戴月的想你'] },
      { query: '盧廣仲 刻在我心底的名字', aliases: ['刻在我心底的名字'] },
      { query: '韋禮安 如果可以', aliases: ['如果可以'] },
      { query: '周興哲 以後別做朋友', aliases: ['以後別做朋友', '以后别做朋友'] },
      { query: '蔡依林 說愛你', aliases: ['說愛你', '说爱你'] },
      { query: '周杰倫 告白氣球', aliases: ['告白氣球', '告白气球'] },
    ],
  },
  {
    id: 'jpop',
    name: 'J-Pop / 動漫',
    icon: '⚡',
    description: 'YOASOBI、LiSA、米津玄師、Ado 等人氣日文與動漫神曲',
    seedQueries: [
      { query: 'YOASOBI アイドル', aliases: ['アイドル', 'Idol', '偶像'] },
      { query: 'YOASOBI 群青', aliases: ['群青', 'Gunjou'] },
      { query: 'LiSA 紅蓮華', aliases: ['紅蓮華', '红莲华', 'Gurenge'] },
      { query: '米津玄師 Lemon', aliases: ['Lemon', '檸檬'] },
      { query: 'Official髭男dism Pretender', aliases: ['Pretender'] },
      { query: 'Aimer 残響散歌', aliases: ['残響散歌', '殘響散歌', 'Zankyosanka'] },
      { query: 'RADWIMPS 前前前世', aliases: ['前前前世', 'Zenzenzense'] },
      { query: '宇多田ヒカル First Love', aliases: ['First Love', '初戀'] },
      { query: 'Creepy Nuts Bling-Bang-Bang-Born', aliases: ['Bling-Bang-Bang-Born', 'BBBB'] },
      { query: '高橋洋子 残酷な天使のテーゼ', aliases: ['残酷な天使のテーゼ', '殘酷天使的行動綱領'] },
    ],
  },
  {
    id: 'western',
    name: '西洋流行',
    icon: '🎸',
    description: 'Ed Sheeran、Taylor Swift、Bruno Mars 等全球熱播金曲',
    seedQueries: [
      { query: 'Ed Sheeran Shape of You', aliases: ['Shape of You'] },
      { query: 'Taylor Swift Blank Space', aliases: ['Blank Space'] },
      { query: 'The Weeknd Blinding Lights', aliases: ['Blinding Lights'] },
      { query: 'Maroon 5 Sugar', aliases: ['Sugar'] },
      { query: 'Adele Rolling in the Deep', aliases: ['Rolling in the Deep'] },
      { query: 'Coldplay Viva La Vida', aliases: ['Viva La Vida'] },
      { query: 'Billie Eilish bad guy', aliases: ['bad guy', 'Bad Guy'] },
      { query: 'Imagine Dragons Believer', aliases: ['Believer'] },
      { query: 'Bruno Mars Just the Way You Are', aliases: ['Just the Way You Are'] },
      { query: 'Lady Gaga Bad Romance', aliases: ['Bad Romance'] },
    ],
  },
];

function normalizeTrack(raw: ItunesRawTrack): MusicTrack | null {
  if (!raw.trackId || !raw.trackName || !raw.artistName || !raw.previewUrl) {
    return null;
  }
  const track: MusicTrack = {
    id: `it_${raw.trackId}`,
    trackName: raw.trackName.trim(),
    artistName: raw.artistName.trim(),
    previewUrl: raw.previewUrl,
  };
  if (raw.artworkUrl100) {
    track.artworkUrl = raw.artworkUrl100.replace('100x100bb', '300x300bb');
  }
  return track;
}

function jsonpRequest<T>(url: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const cbName = `__itunes_cb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const script = document.createElement('script');
    const win = window as unknown as Record<string, unknown>;
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error('iTunes 搜尋逾時'));
    }, 10000);

    const cleanup = () => {
      window.clearTimeout(timeout);
      delete win[cbName];
      script.remove();
    };

    win[cbName] = (data: T) => {
      cleanup();
      resolve(data);
    };

    script.src = `${url}&callback=${cbName}`;
    script.onerror = () => {
      cleanup();
      reject(new Error('無法連線至 iTunes 音樂搜尋服務'));
    };
    document.head.appendChild(script);
  });
}

export function deduplicateTracks(tracks: MusicTrack[]): MusicTrack[] {
  const seenIds = new Set<string>();
  const seenSigs = new Set<string>();
  const unique: MusicTrack[] = [];
  for (const t of tracks) {
    const sig = getTrackSignature(t);
    if (seenIds.has(t.id) || (sig && seenSigs.has(sig))) continue;
    seenIds.add(t.id);
    if (sig) seenSigs.add(sig);
    unique.push(t);
  }
  return unique;
}

export async function searchItunesTracks(
  query: string,
  limit = 15
): Promise<MusicTrack[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(trimmed)}&media=music&entity=song&country=TW&limit=${limit}`;

  let data: ItunesSearchResponse;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = (await res.json()) as ItunesSearchResponse;
  } catch {
    data = await jsonpRequest<ItunesSearchResponse>(url);
  }

  const normalized: MusicTrack[] = [];
  for (const raw of data.results || []) {
    const track = normalizeTrack(raw);
    if (track) normalized.push(track);
  }
  return deduplicateTracks(normalized);
}

export function loadSavedCustomPlaylist(): MusicTrack[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PLAYLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (t): t is MusicTrack =>
        t &&
        typeof t.id === 'string' &&
        typeof t.trackName === 'string' &&
        typeof t.artistName === 'string' &&
        typeof t.previewUrl === 'string'
    );
    return deduplicateTracks(valid);
  } catch {
    return [];
  }
}

export function saveCustomPlaylist(tracks: MusicTrack[]) {
  try {
    localStorage.setItem(
      CUSTOM_PLAYLIST_KEY,
      JSON.stringify(deduplicateTracks(tracks))
    );
  } catch {
    // ignore quota errors
  }
}

export async function loadPresetPlaylist(
  playlistId: string
): Promise<MusicTrack[]> {
  const preset =
    PRESET_PLAYLISTS.find((p) => p.id === playlistId) || PRESET_PLAYLISTS[0];

  // Check 24-hour local cache first for instant loading
  const cacheKey = `${PRESET_CACHE_PREFIX}${preset.id}`;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { savedAt: number; tracks: MusicTrack[] };
      if (
        parsed &&
        Array.isArray(parsed.tracks) &&
        parsed.tracks.length >= 3 &&
        Date.now() - parsed.savedAt < 24 * 60 * 60 * 1000
      ) {
        return deduplicateTracks(parsed.tracks);
      }
    }
  } catch {
    // ignore cache error
  }

  const settled = await Promise.all(
    preset.seedQueries.map(async (item) => {
      try {
        const found = await searchItunesTracks(item.query, 3);
        const first = found[0];
        if (!first) return null;
        return {
          ...first,
          aliases: item.aliases,
        } as MusicTrack;
      } catch {
        return null;
      }
    })
  );

  const tracks = deduplicateTracks(
    settled.filter((t): t is MusicTrack => Boolean(t))
  );

  if (tracks.length > 0) {
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ savedAt: Date.now(), tracks })
      );
    } catch {
      // ignore
    }
  }

  return tracks;
}

export function shuffleTracks<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
