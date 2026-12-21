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

const PRESET_CACHE_PREFIX = 'partyhub_music_preset_v2_';
const CUSTOM_PLAYLIST_KEY = 'partyhub_music_custom_v1';

export const DEFAULT_PLAYLIST_ID = 'mandopop';
export const CUSTOM_PLAYLIST_ID = 'custom';

export const PRESET_PLAYLISTS: PresetPlaylistDef[] = [
  {
    id: 'mandopop',
    name: '華語金曲',
    icon: '🎤',
    description: '精選 50 首周杰倫、五月天、林俊傑、告五人等 KTV 必唱經典',
    seedQueries: [
      { query: '周杰倫 晴天', aliases: ['晴天'] },
      { query: '周杰倫 告白氣球', aliases: ['告白氣球', '告白气球'] },
      { query: '周杰倫 七里香', aliases: ['七里香'] },
      { query: '周杰倫 稻香', aliases: ['稻香'] },
      { query: '周杰倫 簡單愛', aliases: ['簡單愛', '简单爱'] },
      { query: '周杰倫 青花瓷', aliases: ['青花瓷'] },
      { query: '周杰倫 夜曲', aliases: ['夜曲'] },
      { query: '五月天 倔強', aliases: ['倔強', '倔强'] },
      { query: '五月天 突然好想你', aliases: ['突然好想你'] },
      { query: '五月天 知足', aliases: ['知足'] },
      { query: '五月天 溫柔', aliases: ['溫柔', '温柔'] },
      { query: '五月天 戀愛ing', aliases: ['戀愛ing', '恋爱ing', '戀愛ING'] },
      { query: '林俊傑 江南', aliases: ['江南'] },
      { query: '林俊傑 修煉愛情', aliases: ['修煉愛情', '修炼爱情'] },
      { query: '林俊傑 那些你很冒險的夢', aliases: ['那些你很冒險的夢', '那些你很冒险的梦'] },
      { query: '林俊傑 不為誰而作的歌', aliases: ['不為誰而作的歌', '不为谁而作的歌'] },
      { query: '田馥甄 小幸運', aliases: ['小幸運', '小幸运'] },
      { query: '田馥甄 寂寞寂寞就好', aliases: ['寂寞寂寞就好'] },
      { query: '告五人 披星戴月的想你', aliases: ['披星戴月的想你'] },
      { query: '告五人 在這座城市遺失了你', aliases: ['在這座城市遺失了你', '在这座城市遗失了你'] },
      { query: '告五人 愛人錯過', aliases: ['愛人錯過', '爱人错过'] },
      { query: '盧廣仲 刻在我心底的名字', aliases: ['刻在我心底的名字'] },
      { query: '盧廣仲 魚仔', aliases: ['魚仔', '鱼仔'] },
      { query: '韋禮安 如果可以', aliases: ['如果可以'] },
      { query: '韋禮安 女孩', aliases: ['女孩'] },
      { query: '周興哲 以後別做朋友', aliases: ['以後別做朋友', '以后别做朋友'] },
      { query: '周興哲 你好不好', aliases: ['你，好不好？', '你好不好'] },
      { query: '蔡依林 說愛你', aliases: ['說愛你', '说爱你'] },
      { query: '蔡依林 倒帶', aliases: ['倒帶', '倒带'] },
      { query: '蔡依林 日不落', aliases: ['日不落'] },
      { query: '陳奕迅 十年', aliases: ['十年'] },
      { query: '陳奕迅 愛情轉移', aliases: ['愛情轉移', '爱情转移'] },
      { query: '陳奕迅 浮誇', aliases: ['浮誇', '浮夸'] },
      { query: '鄧紫棋 光年之外', aliases: ['光年之外'] },
      { query: '鄧紫棋 泡沫', aliases: ['泡沫'] },
      { query: '鄧紫棋 喜歡你', aliases: ['喜歡你', '喜欢你'] },
      { query: '張惠妹 聽海', aliases: ['聽海', '听海'] },
      { query: '張惠妹 記得', aliases: ['記得', '记得'] },
      { query: '孫燕姿 遇見', aliases: ['遇見', '遇见'] },
      { query: '孫燕姿 天黑黑', aliases: ['天黑黑'] },
      { query: '梁靜茹 勇氣', aliases: ['勇氣', '勇气'] },
      { query: '梁靜茹 可惜不是你', aliases: ['可惜不是你'] },
      { query: '蘇打綠 小情歌', aliases: ['小情歌'] },
      { query: '蘇打綠 無與倫比的美麗', aliases: ['無與倫比的美麗', '无与伦比的美丽'] },
      { query: '茄子蛋 浪子回頭', aliases: ['浪子回頭', '浪子回头'] },
      { query: '瘦子E.SO 太陽', aliases: ['太陽', '太阳'] },
      { query: '王力宏 你不知道的事', aliases: ['你不知道的事'] },
      { query: '蕭敬騰 王妃', aliases: ['王妃'] },
      { query: '李榮浩 模特', aliases: ['模特'] },
      { query: 'A-Lin 有一種悲傷', aliases: ['有一種悲傷', '有一种悲伤'] },
    ],
  },
  {
    id: 'jpop',
    name: 'J-Pop / 動漫',
    icon: '⚡',
    description: '精選 50 首 YOASOBI、LiSA、米津玄師、Ado 等人氣日文與動漫神曲',
    seedQueries: [
      { query: 'YOASOBI アイドル', aliases: ['アイドル', 'Idol', '偶像'] },
      { query: 'YOASOBI 群青', aliases: ['群青', 'Gunjou'] },
      { query: 'YOASOBI 夜に駆ける', aliases: ['夜に駆ける', 'Racing Into The Night', '向夜晚奔去'] },
      { query: 'YOASOBI 怪物', aliases: ['怪物', 'Monster'] },
      { query: 'LiSA 紅蓮華', aliases: ['紅蓮華', '红莲华', 'Gurenge'] },
      { query: 'LiSA 炎', aliases: ['炎', 'Homura'] },
      { query: 'LiSA Crossing Field', aliases: ['Crossing Field', 'crossing field'] },
      { query: '米津玄師 Lemon', aliases: ['Lemon', '檸檬'] },
      { query: '米津玄師 KICK BACK', aliases: ['KICK BACK', 'Kick Back'] },
      { query: '米津玄師 アイネクライネ', aliases: ['アイネクライネ', 'Eine Kleine'] },
      { query: 'Official髭男dism Pretender', aliases: ['Pretender'] },
      { query: 'Official髭男dism Subtitle', aliases: ['Subtitle'] },
      { query: 'Official髭男dism Cry Baby', aliases: ['Cry Baby'] },
      { query: 'Aimer 残響散歌', aliases: ['残響散歌', '殘響散歌', 'Zankyosanka'] },
      { query: 'Aimer カタオモイ', aliases: ['カタオモイ', 'Kataomoi', '單戀'] },
      { query: 'RADWIMPS 前前前世', aliases: ['前前前世', 'Zenzenzense'] },
      { query: 'RADWIMPS スパークル', aliases: ['スパークル', 'Sparkle', '火花'] },
      { query: 'RADWIMPS なんでもないや', aliases: ['なんでもないや', 'Nandemonaiya', '沒什麼大不了'] },
      { query: '宇多田ヒカル First Love', aliases: ['First Love', '初戀'] },
      { query: '宇多田ヒカル One Last Kiss', aliases: ['One Last Kiss'] },
      { query: 'Creepy Nuts Bling-Bang-Bang-Born', aliases: ['Bling-Bang-Bang-Born', 'BBBB'] },
      { query: '高橋洋子 残酷な天使のテーゼ', aliases: ['残酷な天使のテーゼ', '殘酷天使的行動綱領'] },
      { query: 'Ado うっせぇわ', aliases: ['うっせぇわ', 'Usseewa'] },
      { query: 'Ado 新時代', aliases: ['新時代', 'New Genesis'] },
      { query: 'Ado 唱', aliases: ['唱', 'Show'] },
      { query: 'King Gnu 白日', aliases: ['白日', 'Hakujitsu'] },
      { query: 'King Gnu 一途', aliases: ['一途', 'Ichizu'] },
      { query: 'King Gnu SPECIALZ', aliases: ['SPECIALZ', 'Specialz'] },
      { query: 'Vaundy 怪獣の花唄', aliases: ['怪獣の花唄', '怪獸的花歌', 'Kaiju no Hanauta'] },
      { query: 'Vaundy 踊り子', aliases: ['踊り子', 'Odoriko', '舞女'] },
      { query: '藤井風 死ぬのがいいわ', aliases: ['死ぬのがいいわ', 'Shinunoga E-Wa'] },
      { query: '藤井風 きらり', aliases: ['きらり', 'Kirari'] },
      { query: 'back number 高嶺の花子さん', aliases: ['高嶺の花子さん', '高嶺之花'] },
      { query: 'back number 水平線', aliases: ['水平線', 'Suiheisen'] },
      { query: 'Mrs. GREEN APPLE 青と夏', aliases: ['青と夏', 'Ao to Natsu'] },
      { query: 'Mrs. GREEN APPLE ライラック', aliases: ['ライラック', 'Lilac'] },
      { query: 'imase NIGHT DANCER', aliases: ['NIGHT DANCER', 'Night Dancer'] },
      { query: '優里 ドライフラワー', aliases: ['ドライフラワー', 'Dried Flower', '乾燥花'] },
      { query: 'あいみょん マリーゴールド', aliases: ['マリーゴールド', 'Marigold', '金盞花'] },
      { query: '菅田将暉 さよならエレジー', aliases: ['さよならエレジー', 'Sayonara Elegy'] },
      { query: '秦基博 ひまわりの約束', aliases: ['ひまわりの約束', '向日葵的約定'] },
      { query: '和田光司 Butter-Fly', aliases: ['Butter-Fly', 'Butterfly'] },
      { query: 'Linked Horizon 紅蓮の弓矢', aliases: ['紅蓮の弓矢', '紅蓮的弓箭'] },
      { query: 'UNISON SQUARE GARDEN シュガーソングとビターステップ', aliases: ['シュガーソングとビターステップ', 'Sugar Song and Bitter Step'] },
      { query: '澤野弘之 aLIEz', aliases: ['aLIEz', 'Aliez'] },
      { query: '緑黄色社会 Mela!', aliases: ['Mela!', 'Mela'] },
      { query: 'Eve 廻廻奇譚', aliases: ['廻廻奇譚', 'Kaikai Kitan'] },
      { query: '椎名林檎 丸ノ内サディスティック', aliases: ['丸ノ内サディスティック', '丸之內虐待狂'] },
      { query: '星野源 恋', aliases: ['恋', '戀', 'Koi'] },
      { query: 'ヨルシカ ただ君に晴れ', aliases: ['ただ君に晴れ', '只是晴朗'] },
    ],
  },
  {
    id: 'western',
    name: '西洋流行',
    icon: '🎸',
    description: '精選 50 首 Ed Sheeran、Taylor Swift、Bruno Mars 等全球熱播金曲',
    seedQueries: [
      { query: 'Ed Sheeran Shape of You', aliases: ['Shape of You'] },
      { query: 'Ed Sheeran Perfect', aliases: ['Perfect'] },
      { query: 'Ed Sheeran Thinking Out Loud', aliases: ['Thinking Out Loud'] },
      { query: 'Taylor Swift Blank Space', aliases: ['Blank Space'] },
      { query: 'Taylor Swift Shake It Off', aliases: ['Shake It Off'] },
      { query: 'Taylor Swift Cruel Summer', aliases: ['Cruel Summer'] },
      { query: 'Taylor Swift Love Story', aliases: ['Love Story'] },
      { query: 'The Weeknd Blinding Lights', aliases: ['Blinding Lights'] },
      { query: 'The Weeknd Starboy', aliases: ['Starboy'] },
      { query: 'The Weeknd Save Your Tears', aliases: ['Save Your Tears'] },
      { query: 'Maroon 5 Sugar', aliases: ['Sugar'] },
      { query: 'Maroon 5 Memories', aliases: ['Memories'] },
      { query: 'Adele Rolling in the Deep', aliases: ['Rolling in the Deep'] },
      { query: 'Adele Hello', aliases: ['Hello'] },
      { query: 'Adele Someone Like You', aliases: ['Someone Like You'] },
      { query: 'Coldplay Viva La Vida', aliases: ['Viva La Vida'] },
      { query: 'Coldplay Yellow', aliases: ['Yellow'] },
      { query: 'Coldplay Fix You', aliases: ['Fix You'] },
      { query: 'Billie Eilish bad guy', aliases: ['bad guy', 'Bad Guy'] },
      { query: 'Billie Eilish BIRDS OF A FEATHER', aliases: ['BIRDS OF A FEATHER', 'Birds of a Feather'] },
      { query: 'Imagine Dragons Believer', aliases: ['Believer'] },
      { query: 'Imagine Dragons Thunder', aliases: ['Thunder'] },
      { query: 'Bruno Mars Just the Way You Are', aliases: ['Just the Way You Are'] },
      { query: 'Bruno Mars Uptown Funk', aliases: ['Uptown Funk'] },
      { query: 'Bruno Mars 24K Magic', aliases: ['24K Magic'] },
      { query: 'Lady Gaga Bad Romance', aliases: ['Bad Romance'] },
      { query: 'Lady Gaga Poker Face', aliases: ['Poker Face'] },
      { query: 'Lady Gaga Shallow', aliases: ['Shallow'] },
      { query: 'Dua Lipa Levitating', aliases: ['Levitating'] },
      { query: 'Dua Lipa Don\'t Start Now', aliases: ['Don\'t Start Now', 'Dont Start Now'] },
      { query: 'Harry Styles As It Was', aliases: ['As It Was'] },
      { query: 'Harry Styles Watermelon Sugar', aliases: ['Watermelon Sugar'] },
      { query: 'Katy Perry Roar', aliases: ['Roar'] },
      { query: 'Katy Perry Firework', aliases: ['Firework'] },
      { query: 'Justin Bieber Sorry', aliases: ['Sorry'] },
      { query: 'Justin Bieber Peaches', aliases: ['Peaches'] },
      { query: 'Ariana Grande thank u next', aliases: ['thank u next', 'thank u, next'] },
      { query: 'Ariana Grande 7 rings', aliases: ['7 rings'] },
      { query: 'Shawn Mendes Senorita', aliases: ['Senorita', 'Señorita'] },
      { query: 'Lewis Capaldi Someone You Loved', aliases: ['Someone You Loved'] },
      { query: 'Sam Smith Stay With Me', aliases: ['Stay With Me'] },
      { query: 'OneRepublic Counting Stars', aliases: ['Counting Stars'] },
      { query: 'Sia Chandelier', aliases: ['Chandelier'] },
      { query: 'Rihanna Diamonds', aliases: ['Diamonds'] },
      { query: 'Drake Hotline Bling', aliases: ['Hotline Bling'] },
      { query: 'Post Malone Circles', aliases: ['Circles'] },
      { query: 'Queen Bohemian Rhapsody', aliases: ['Bohemian Rhapsody'] },
      { query: 'Michael Jackson Billie Jean', aliases: ['Billie Jean'] },
      { query: 'Sabrina Carpenter Espresso', aliases: ['Espresso'] },
      { query: 'Miley Cyrus Flowers', aliases: ['Flowers'] },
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
  playlistId: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<MusicTrack[]> {
  const preset =
    PRESET_PLAYLISTS.find((p) => p.id === playlistId) || PRESET_PLAYLISTS[0];
  const total = preset.seedQueries.length;

  // Check 24-hour local cache first for instant loading
  const cacheKey = `${PRESET_CACHE_PREFIX}${preset.id}`;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { savedAt: number; tracks: MusicTrack[] };
      if (
        parsed &&
        Array.isArray(parsed.tracks) &&
        parsed.tracks.length >= Math.min(20, total) &&
        Date.now() - parsed.savedAt < 24 * 60 * 60 * 1000
      ) {
        const cached = deduplicateTracks(parsed.tracks);
        onProgress?.(total, total);
        return cached;
      }
    }
  } catch {
    // ignore cache error
  }

  // Controlled concurrency pool to avoid Apple iTunes burst rate-limits when fetching 50 songs
  const results = new Array<MusicTrack | null>(total).fill(null);
  let nextIdx = 0;
  let completed = 0;
  const concurrency = 6;

  const worker = async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= total) break;
      const item = preset.seedQueries[idx];
      let track: MusicTrack | null = null;
      for (let attempt = 0; attempt < 2 && !track; attempt++) {
        try {
          if (attempt > 0) {
            await new Promise((r) => window.setTimeout(r, 320));
          }
          const found = await searchItunesTracks(item.query, 3);
          const first = found[0];
          if (first) {
            track = {
              ...first,
              aliases: item.aliases,
            };
          }
        } catch {
          // retry once
        }
      }
      results[idx] = track;
      completed++;
      onProgress?.(completed, total);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, total) }, () => worker())
  );

  const tracks = deduplicateTracks(
    results.filter((t): t is MusicTrack => Boolean(t))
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
