import type {
  DrawGuessSettings,
  DrawWordBank,
  DrawWordChoice,
} from './types';

type RawWordItem = string | [string, 1 | 2 | 3];

function parseWords(items: RawWordItem[]): DrawWordBank['words'] {
  return items.map((item) =>
    Array.isArray(item)
      ? { word: item[0], difficulty: item[1] }
      : { word: item, difficulty: 1 }
  );
}

export const DRAW_WORD_BANKS: DrawWordBank[] = [
  {
    id: 'daily',
    name: '日常生活',
    icon: '🏠',
    description: '家電、文具、生活小物，新手超好上手！',
    words: parseWords([
      '牙刷', '雨傘', '鬧鐘', '電風扇', '拖鞋', '眼鏡', '筷子', ['吹風機', 2],
      '剪刀', '鑰匙', '枕頭', '遙控器', '保溫瓶', '馬桶', ['洗衣機', 2], ['吸塵器', 2],
      '溜滑梯', '腳踏車', '背包', ['充電線', 2], '安全帽', '口罩', ['指甲剪', 2], '手電筒',
      '檯燈', '垃圾桶', '冰箱', ['微波爐', 2], '沙發', '帳篷', '吊床', ['指南針', 2],
      ['望遠鏡', 2], '放大鏡', '存錢筒', '魔法棒', ['溜溜球', 2], '彈弓', '風箏', '氣球',
    ]),
  },
  {
    id: 'food',
    name: '美食飲料',
    icon: '🍜',
    description: '台灣小吃、異國料理、水果甜點通通有！',
    words: parseWords([
      '珍珠奶茶', ['臭豆腐', 2], ['滷肉飯', 2], '小籠包', ['蚵仔煎', 3], '牛肉麵', ['芒果冰', 2], '雞排',
      ['鹽酥雞', 2], ['章魚燒', 2], '壽司', '拉麵', '披薩', '漢堡', '薯條', '爆米花',
      '甜甜圈', '冰淇淋', '西瓜', '鳳梨', '香蕉', '草莓', '蘋果', '葡萄',
      ['酪梨', 2], '檸檬', '辣椒', '紅蘿蔔', '玉米', '蘑菇', '花椰菜', '荷包蛋',
      '烤肉', '火鍋', '粽子', '月餅', '湯圓', ['糖葫蘆', 2], '可頌', '鬆餅',
    ]),
  },
  {
    id: 'animals',
    name: '動物昆蟲',
    icon: '🐾',
    description: '萌寵、猛獸、海底生物與幻想神獸！',
    words: parseWords([
      '貓咪', '柴犬', '企鵝', '長頸鹿', '大象', '獅子', '老虎', '熊貓',
      ['無尾熊', 2], '袋鼠', '河馬', '鱷魚', '海豚', '鯨魚', '章魚', '水母',
      '螃蟹', '龍蝦', '海星', ['小丑魚', 2], '烏龜', '青蛙', '蛇', ['蜥蜴', 2],
      '恐龍', '獨角獸', '貓頭鷹', '孔雀', ['紅鶴', 2], ['啄木鳥', 2], '蝙蝠', '松鼠',
      '刺蝟', '兔子', '倉鼠', ['羊駝', 2], '蝴蝶', '蜜蜂', ['獨角仙', 2], '蝸牛',
    ]),
  },
  {
    id: 'actions',
    name: '動作職業',
    icon: '🎭',
    description: '考驗火柴人表現力的動作與特色職業！',
    words: parseWords([
      '刷牙', '睡覺', '游泳', '騎車', '釣魚', '舉重', '唱歌', '跳舞',
      '哭泣', '大笑', ['偷笑', 2], ['打噴嚏', 2], ['放屁', 2], '照鏡子', '拍照', '爬山',
      '露營', '溜冰', '衝浪', ['跳傘', 2], '太空人', '消防員', '警察', '醫生',
      '廚師', '魔術師', '忍者', '海盜', '吸血鬼', '聖誕老公公', ['科學家', 2], '畫家',
      ['偵探', 2], '農夫', '老師', ['理髮師', 2], '超人', '小丑', ['攝影師', 2], 'DJ',
    ]),
  },
  {
    id: 'places',
    name: '交通與地點',
    icon: '🗺️',
    description: '海陸空交通工具、世界地標與自然景觀！',
    words: parseWords([
      '飛機', '直升機', '火箭', ['太空梭', 2], '潛水艇', '帆船', ['郵輪', 2], '火車',
      ['高鐵', 2], '救護車', '消防車', '警車', ['挖土機', 2], '坦克車', '熱氣球', '滑板',
      '台北101', '金字塔', ['自由女神', 2], '艾菲爾鐵塔', '火山', '瀑布', '沙漠', '仙人掌',
      '彩虹', '燈塔', '風車', '城堡', '摩天輪', ['雲霄飛車', 2], '神社', '溫泉',
      '海灘', '露營區', '教室', ['電影院', 2], ['便利商店', 2], '夜市', '動物園', '機場',
    ]),
  },
  {
    id: 'pop',
    name: '影視動漫遊戲',
    icon: '🎮',
    description: '經典動漫、電影角色與人氣遊戲元素！',
    words: parseWords([
      '皮卡丘', '哆啦A夢', '龍貓', '蠟筆小新', '海綿寶寶', ['史迪奇', 2], '哈利波特', '蜘蛛人',
      '鋼鐵人', ['美國隊長', 2], ['雷神索爾', 2], '蝙蝠俠', '瑪利歐', ['音速小子', 2], '寶可夢球', ['卡比獸', 2],
      ['庫巴', 3], '瓦力', '辛巴', '米老鼠', ['Hello Kitty', 2], ['哥吉拉', 2], ['奧特曼', 2], ['炭治郎', 2],
      ['進擊的巨人', 2], '火影忍者', '魯夫', '孫悟空', '柯南', ['傑尼龜', 2], '小小兵', '派大星',
      ['熊抱哥', 3], ['俄羅斯方塊', 2], ['吃豆人', 2], ['苦力怕', 2], ['鬼滅之刃', 3], ['怪盜基德', 3], ['佩佩豬', 2], ['湯姆貓', 2],
    ]),
  },
  {
    id: 'idioms',
    name: '進階成語',
    icon: '📜',
    description: '超爆笑的靈魂畫手挑戰！考驗腦洞與聯想力。',
    words: parseWords([
      ['畫蛇添足', 2], ['守株待兔', 2], ['井底之蛙', 2], ['龜兔賽跑', 2],
      ['對牛彈琴', 2], ['掩耳盜鈴', 2], ['盲人摸象', 2], ['狐假虎威', 3],
      ['騎虎難下', 3], ['魚躍龍門', 2], ['鶴立雞群', 3], ['雞同鴨講', 2],
      ['牛頭馬面', 3], ['畫龍點睛', 2], ['破釜沉舟', 3], ['聞雞起舞', 3],
      ['鐵杵磨針', 3], ['胸有成竹', 3], ['水落石出', 3], ['杯弓蛇影', 3],
      ['望梅止渴', 2], ['愚公移山', 2], ['八仙過海', 3], ['后羿射日', 2],
      ['嫦娥奔月', 2], ['刻舟求劍', 3], ['亡羊補牢', 2], ['一箭雙鵰', 2],
      ['盲人騎瞎馬', 3], ['虎頭蛇尾', 2],
    ]),
  },
];

export const DEFAULT_DRAW_BANK_IDS = ['daily', 'food', 'animals', 'actions'];

export function createDefaultDrawGuessSettings(): DrawGuessSettings {
  return {
    bankIds: [...DEFAULT_DRAW_BANK_IDS],
    roundsPerPlayer: 2,
    drawTimeSec: 80,
    chooseTimeSec: 12,
    hintEnabled: true,
    autoNextRound: true,
  };
}

export function resolveDrawBankIds(bankIds?: string[] | null): string[] {
  const valid = new Set(DRAW_WORD_BANKS.map((b) => b.id));
  const filtered = (bankIds || []).filter((id) => valid.has(id));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : [...DEFAULT_DRAW_BANK_IDS];
}

export function formatDrawBankLabel(bankIds?: string[] | null): string {
  const ids = resolveDrawBankIds(bankIds);
  if (ids.length === DRAW_WORD_BANKS.length) return '全題庫混搭';
  const names = ids
    .map((id) => DRAW_WORD_BANKS.find((b) => b.id === id)?.name)
    .filter(Boolean) as string[];
  if (names.length <= 2) return names.join('、');
  return `${names.slice(0, 2).join('、')}等 ${names.length} 組`;
}

export function countDrawWords(bankIds?: string[] | null): number {
  const ids = new Set(resolveDrawBankIds(bankIds));
  return DRAW_WORD_BANKS.filter((b) => ids.has(b.id)).reduce(
    (sum, b) => sum + b.words.length,
    0
  );
}

export function pickWordChoices(
  bankIds: string[],
  usedWords: string[],
  count = 3
): DrawWordChoice[] {
  const ids = new Set(resolveDrawBankIds(bankIds));
  const usedSet = new Set(usedWords.map((w) => w.trim().toLowerCase()));
  const pool: DrawWordChoice[] = [];

  for (const bank of DRAW_WORD_BANKS) {
    if (!ids.has(bank.id)) continue;
    for (const item of bank.words) {
      pool.push({
        word: item.word,
        bankId: bank.id,
        bankName: bank.name,
        difficulty: item.difficulty,
      });
    }
  }

  let available = pool.filter((item) => !usedSet.has(item.word.trim().toLowerCase()));
  if (available.length < count) {
    available = [...pool];
  }

  // Fisher-Yates shuffle
  for (let i = available.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [available[i], available[j]] = [available[j], available[i]];
  }

  // Try to offer diverse difficulties when possible
  const selected: DrawWordChoice[] = [];
  const chosenWords = new Set<string>();
  for (const diff of [1, 2, 3] as const) {
    if (selected.length >= count) break;
    const match = available.find(
      (item) => item.difficulty === diff && !chosenWords.has(item.word)
    );
    if (match) {
      selected.push(match);
      chosenWords.add(match.word);
    }
  }
  for (const item of available) {
    if (selected.length >= count) break;
    if (!chosenWords.has(item.word)) {
      selected.push(item);
      chosenWords.add(item.word);
    }
  }
  return selected;
}
