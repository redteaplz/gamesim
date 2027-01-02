import { secureRandom } from '../platform/utils';

export interface AnimeOutfitDef {
  id: string;
  name: string;
  series: string;
  emoji: string;
  desc: string;
  swatchClass: string;
  accentHex: string;
}

export const OUTFIT_DUPLICATE_REFUND_PTS = 20;

export const ANIME_OUTFITS: AnimeOutfitDef[] = [
  {
    id: 'ani_frieren_mage',
    name: '芙莉蓮法師袍',
    series: '葬送的芙莉蓮',
    emoji: '🪄',
    desc: '純白金邊短披肩與百褶法袍、雙馬尾精靈耳、紅寶石法杖。',
    swatchClass: 'from-stone-50 via-amber-100 to-amber-300',
    accentHex: '#d97706',
  },
  {
    id: 'ani_jujutsu_sorcerer',
    name: '虎杖高專制服',
    series: '咒術迴戰',
    emoji: '🌀',
    desc: '深藍高專外套搭鮮紅連帽衫、金色旋渦鈕扣與粉橘短髮。',
    swatchClass: 'from-slate-900 via-indigo-950 to-red-600',
    accentHex: '#dc2626',
  },
  {
    id: 'ani_eva_plugsuit',
    name: '初號機裝甲',
    series: '新世紀福音戰士',
    emoji: '🤖',
    desc: '經典紫綠裝甲、雙肩拘束器、額角與橙色關節塗裝。',
    swatchClass: 'from-purple-800 via-violet-700 to-lime-400',
    accentHex: '#84cc16',
  },
  {
    id: 'ani_demon_check',
    name: '灶門格紋羽織',
    series: '鬼滅之刃',
    emoji: '🔥',
    desc: '黑×青綠市松格紋羽織、鬼殺隊服與白皮帶、花札耳飾與日輪刀。',
    swatchClass: 'from-teal-600 via-stone-900 to-teal-500',
    accentHex: '#1ea87c',
  },
  {
    id: 'ani_survey_cape',
    name: '調查兵團披風',
    series: '進擊的巨人',
    emoji: '🕊️',
    desc: '灰綠連帽披風與自由之翼徽章、棕短外套、立體機動綁帶與刀鞘。',
    swatchClass: 'from-green-900 via-emerald-800 to-amber-700',
    accentHex: '#2f5d3a',
  },
  {
    id: 'ani_straw_captain',
    name: '草帽船長服',
    series: '航海王',
    emoji: '🏴‍☠️',
    desc: '紅緞帶草帽、敞開鮮紅外套與 X 傷痕、金黃腰帶與毛邊藍短褲。',
    swatchClass: 'from-red-600 via-amber-400 to-blue-600',
    accentHex: '#dc2626',
  },
  {
    id: 'ani_turtle_martial',
    name: '龜派武道服',
    series: '七龍珠',
    emoji: '🐉',
    desc: '橙紅武道服、寶藍內衣與蝴蝶結腰帶、「龜」字徽章與黑刺髮。',
    swatchClass: 'from-orange-500 via-amber-500 to-blue-700',
    accentHex: '#f26519',
  },
  {
    id: 'ani_leaf_shinobi',
    name: '木葉上忍背心',
    series: '火影忍者',
    emoji: '🍃',
    desc: '軍綠戰術背心、護額頭帶、胸口雙袋、背後捲軸與旋渦標記。',
    swatchClass: 'from-lime-900 via-slate-800 to-red-600',
    accentHex: '#536b43',
  },
  {
    id: 'ani_sao_swordsman',
    name: '黑衣劍士風衣',
    series: '刀劍神域',
    emoji: '⚔️',
    desc: '高領漆黑長風衣、銀灰斜胸帶與扣環，背負闡釋者與逐闇者雙劍。',
    swatchClass: 'from-stone-950 via-slate-800 to-teal-400',
    accentHex: '#475569',
  },
  {
    id: 'ani_spy_assassin',
    name: '黃昏優雅西裝',
    series: '間諜家家酒',
    emoji: '🕵️',
    desc: '灰綠三件式西裝、暗紅領帶、金髮造型與棕色間諜手提箱。',
    swatchClass: 'from-teal-900 via-emerald-800 to-rose-700',
    accentHex: '#486658',
  },
  {
    id: 'ani_gojo_blindfold',
    name: '五條悟眼罩黑衣',
    series: '咒術迴戰',
    emoji: '♾️',
    desc: '立起銀白蓬髮、招牌全黑眼罩、高領咒術制服與蒼藍無量光環。',
    swatchClass: 'from-sky-200 via-slate-900 to-blue-600',
    accentHex: '#2563eb',
  },
  {
    id: 'ani_anya_eden',
    name: '安妮亞伊甸制服',
    series: '間諜家家酒',
    emoji: '🥜',
    desc: '粉紅鮑伯短髮與招牌黑金三角髮角、伊甸學園黑金洋裝與紅領結。',
    swatchClass: 'from-pink-300 via-stone-900 to-amber-400',
    accentHex: '#ec4899',
  },
  {
    id: 'ani_nezuko_kimono',
    name: '禰豆子麻葉和服',
    series: '鬼滅之刃',
    emoji: '🎋',
    desc: '黑橘漸層長髮與粉紅緞帶、竹筒口枷、麻葉紋粉紅和服與紅白格腰帶。',
    swatchClass: 'from-rose-400 via-stone-900 to-emerald-500',
    accentHex: '#f472b6',
  },
  {
    id: 'ani_pikachu_kigurumi',
    name: '皮卡丘閃電裝',
    series: '寶可夢',
    emoji: '⚡',
    desc: '黑尖長耳明黃連身裝、招牌紅臉頰、褐色背紋與鋸齒閃電尾巴。',
    swatchClass: 'from-yellow-300 via-amber-400 to-red-500',
    accentHex: '#eab308',
  },
  {
    id: 'ani_conan_detective',
    name: '柯南偵探西裝',
    series: '名偵探柯南',
    emoji: '🔍',
    desc: '深棕翹髮、反光圓框眼鏡、寶藍西裝配招牌鮮紅蝶型變聲領結。',
    swatchClass: 'from-blue-700 via-sky-500 to-red-600',
    accentHex: '#1d4ed8',
  },
  {
    id: 'ani_cooking_master',
    name: '特級廚師服',
    series: '中華一番！',
    emoji: '🐉',
    desc: '招牌紅頭帶、藍白滾邊中式功夫廚師服、紅腰帶與側面金邊「特」字臂章。',
    swatchClass: 'from-blue-600 via-red-600 to-amber-400',
    accentHex: '#d97706',
  },
];

export function getAnimeOutfitById(id: string | null | undefined): AnimeOutfitDef | null {
  if (!id) return null;
  return ANIME_OUTFITS.find((o) => o.id === id) ?? null;
}

let lastRolledOutfitId: string | null = null;

/**
 * Equal-odds gachapon outfit roll (no rarity tiers):
 * All anime collaboration outfits share the exact same draw chance.
 * Prioritizes unowned outfits so players can collect all sets cleanly;
 * once all are owned, returns a uniform random duplicate (caller refunds +20 pts).
 * Uses CSPRNG and avoids back-to-back identical outfit picks when alternatives exist.
 */
export function rollGachaOutfit(
  roll: number,
  ownedOutfits: string[]
): { outfit: AnimeOutfitDef; isNew: boolean } | null {
  if (roll >= 0.24) return null;

  const ownedSet = new Set(ownedOutfits);
  const unowned = ANIME_OUTFITS.filter((o) => !ownedSet.has(o.id));
  if (unowned.length > 0) {
    const candidates =
      unowned.length > 1 ? unowned.filter((o) => o.id !== lastRolledOutfitId) : unowned;
    const pool = candidates.length > 0 ? candidates : unowned;
    const picked = pool[Math.floor(secureRandom() * pool.length)];
    lastRolledOutfitId = picked.id;
    return { outfit: picked, isNew: true };
  }

  const candidates =
    ANIME_OUTFITS.length > 1
      ? ANIME_OUTFITS.filter((o) => o.id !== lastRolledOutfitId)
      : ANIME_OUTFITS;
  const pool = candidates.length > 0 ? candidates : ANIME_OUTFITS;
  const picked = pool[Math.floor(secureRandom() * pool.length)];
  lastRolledOutfitId = picked.id;
  return { outfit: picked, isNew: false };
}
