export type NyScheduleSlotKey = 'pre' | '19:00' | '20:00' | '21:00' | '22:00' | '23:00' | '00:00';

export interface NyScheduleSlotDef {
  key: NyScheduleSlotKey;
  label: string;
  shortLabel: string;
}

export interface NyScheduleAct {
  name: string;
  highlight?: boolean;
}

export interface NyScheduleStage {
  id: string;
  name: string;
  /** Keywords matched against configured YouTube livestream channel names */
  matchKeywords: string[];
  tv: string;
  channelNo?: string;
  slots: Partial<Record<NyScheduleSlotKey, NyScheduleAct[]>>;
}

export const NY_SCHEDULE_SLOTS: NyScheduleSlotDef[] = [
  { key: 'pre', label: '開場前', shortLabel: '開場' },
  { key: '19:00', label: '19:00 時段', shortLabel: '19:00' },
  { key: '20:00', label: '20:00 時段', shortLabel: '20:00' },
  { key: '21:00', label: '21:00 時段', shortLabel: '21:00' },
  { key: '22:00', label: '22:00 時段', shortLabel: '22:00' },
  { key: '23:00', label: '23:00 時段', shortLabel: '23:00' },
  { key: '00:00', label: '00:00 跨年', shortLabel: '00:00' },
];

export const NY_SCHEDULE_STAGES: NyScheduleStage[] = [
  {
    id: 'taipei',
    name: '台北場',
    matchKeywords: ['台北', '臺北', '101'],
    tv: '中視／中天綜合台',
    channelNo: '10、36',
    slots: {
      '19:00': [{ name: '八三夭', highlight: true }, { name: '5566', highlight: true }],
      '20:00': [
        { name: 'Gummy B' },
        { name: '孫盛希', highlight: true },
        { name: '小龍女' },
      ],
      '21:00': [{ name: '麋先生' }],
      '22:00': [{ name: '戴愛玲' }],
      '23:00': [{ name: 'YENA' }, { name: 'A-Lin', highlight: true }],
      '00:00': [{ name: '101煙火' }, { name: '盧廣仲' }],
    },
  },
  {
    id: 'kaohsiung',
    name: '高雄跨年',
    matchKeywords: ['高雄'],
    tv: '年代MUCH台／壹電視綜合台',
    channelNo: '38',
    slots: {
      pre: [{ name: 'OPEN家族' }],
      '19:00': [{ name: '孫淑媚' }, { name: 'Ozone' }],
      '20:00': [{ name: 'HUR+' }, { name: '許富凱' }, { name: 'Wing Stars' }],
      '21:00': [{ name: '畢書盡' }, { name: '閻奕格' }],
      '22:00': [{ name: '宇宙人' }, { name: 'FLOW', highlight: true }],
      '23:00': [{ name: 'TRASH' }, { name: '彭佳慧' }],
    },
  },
  {
    id: 'tainan',
    name: '台南跨年',
    matchKeywords: ['台南', '臺南'],
    tv: 'TVBS／民視台灣台／民視無線台',
    channelNo: '56',
    slots: {
      pre: [{ name: 'illu5ion幻影舞團' }, { name: 'OA-IDS KIDS+芃芃' }],
      '19:00': [{ name: 'NEORA from Nee+ studio' }, { name: 'POP-CORN／Dena' }],
      '20:00': [{ name: '陳華' }, { name: 'ARKis' }, { name: '小宇宋念宇' }],
      '21:00': [{ name: '康康' }, { name: '曾瑋中' }],
      '22:00': [{ name: '艾怡良' }, { name: 'Dwagie／Saturnday' }],
      '23:00': [{ name: 'AcQUA源少年' }, { name: '申原昊', highlight: true }],
      '00:00': [
        { name: '邱鋒澤' },
        { name: 'Solar頌樂', highlight: true },
        { name: '玖壹壹' },
      ],
    },
  },
  {
    id: 'taoyuan',
    name: '桃園場',
    matchKeywords: ['桃園'],
    tv: '中視新聞台／中天娛樂台',
    channelNo: '154、39',
    slots: {
      '19:00': [{ name: '高爾宣 OSN／蕭景鴻(阿弟)' }, { name: '玖壹壹' }],
      '20:00': [{ name: '蕭煌奇' }, { name: 'U:NUS' }],
      '21:00': [{ name: '鳳小岳＆壓克力柿子' }, { name: '楊乃文' }],
      '22:00': [{ name: '蘇慧倫' }, { name: '安心亞' }],
      '23:00': [{ name: '八三夭' }],
      '00:00': [{ name: 'GX鼓鼓呂思緯＆蕭秉治' }],
    },
  },
  {
    id: 'taichung_shuinan',
    name: '台中水湳',
    matchKeywords: ['水湳', '台中', '臺中'],
    tv: '三立都會台／台視主頻高點電視台',
    channelNo: '30、8、44',
    slots: {
      '19:00': [{ name: '理想混蛋', highlight: true }, { name: '蔡亞露' }],
      '20:00': [{ name: 'TRASH' }, { name: '公館青少年' }, { name: '冰球樂團' }],
      '21:00': [{ name: '陳忻玥' }, { name: '粗大Band' }],
      '22:00': [{ name: 'ARKis' }, { name: '孫淑媚' }],
      '23:00': [{ name: '幻藍小熊' }, { name: '周湯豪' }],
      '00:00': [{ name: '美秀集團' }],
    },
  },
  {
    id: 'hsinchu',
    name: '新竹場',
    matchKeywords: ['新竹'],
    tv: '東森戲劇台／民視第一台',
    channelNo: '40',
    slots: {
      '19:00': [{ name: '香蕉哥哥' }, { name: 'L!ght Girls' }],
      '20:00': [{ name: '黃宇寒' }, { name: '呂士軒' }, { name: '郭家瑋' }],
      '21:00': [{ name: '王齊麟' }, { name: '鼓鼓 呂思緯' }],
      '22:00': [{ name: '南珉貞' }, { name: '陳華' }],
      '23:00': [{ name: '蕭煌奇' }],
      '00:00': [{ name: 'Ozone' }],
    },
  },
  {
    id: 'taichung_lihpao',
    name: '台中麗寶',
    matchKeywords: ['麗寶'],
    tv: '華視 21:00／三立台灣台 22:00',
    channelNo: '12、29',
    slots: {
      '21:00': [{ name: 'F.F.O' }, { name: '帕拉斯' }],
      '22:00': [{ name: '理想混蛋' }, { name: '冰球樂團' }],
      '23:00': [{ name: 'Karencici' }, { name: '孫淑媚' }],
      '00:00': [{ name: '公館青少年' }, { name: '怕胖團' }],
    },
  },
  {
    id: 'chiayi',
    name: '嘉義跨年',
    matchKeywords: ['嘉義'],
    tv: 'AMC電影台',
    channelNo: '69',
    slots: {
      pre: [{ name: 'Angie 安吉' }, { name: 'ACE' }],
      '19:00': [{ name: 'BK&Vigoz' }, { name: 'Saturnday' }],
      '20:00': [{ name: '心動家族' }, { name: '禾羽 Kimi' }, { name: 'Ray 黃霆睿' }],
      '21:00': [{ name: '胡恂舞', highlight: true }, { name: '白安' }],
      '22:00': [{ name: '張文綺' }, { name: '羅時豐' }],
      '23:00': [{ name: '香蕉哥哥' }, { name: '梁文音' }],
      '00:00': [{ name: '9m88' }, { name: '跨年倒數' }, { name: 'U:NUS' }],
    },
  },
  {
    id: 'hualien',
    name: '花蓮場',
    matchKeywords: ['花蓮'],
    tv: '東森超視',
    channelNo: '33',
    slots: {
      '19:00': [{ name: 'ELL&s' }, { name: '沒有才能' }],
      '20:00': [{ name: '洪佩瑜', highlight: true }, { name: 'BARDI' }, { name: 'YAPPY' }],
      '21:00': [{ name: '阿卡西檔案局' }, { name: '馬傑森、阿布絲' }],
      '22:00': [{ name: '康士坦的變化球' }],
      '23:00': [{ name: '巫啟賢' }, { name: '溫流' }],
      '00:00': [{ name: '5566' }],
    },
  },
  {
    id: 'taitung',
    name: '台東場',
    matchKeywords: ['台東', '臺東'],
    tv: 'Hami Video',
    slots: {
      pre: [{ name: '徐佳瑩' }],
      '19:00': [{ name: '彭佳慧' }],
      '20:00': [{ name: '滅火器' }],
      '21:00': [{ name: '蔡健雅' }],
      '22:00': [{ name: '韋禮安' }],
      '23:00': [{ name: '告五人' }],
      '00:00': [{ name: '圭賢' }],
    },
  },
  {
    id: 'newtaipei',
    name: '新北',
    matchKeywords: ['新北', '淡水'],
    tv: '東森綜合台',
    channelNo: '32',
    slots: {
      '19:00': [{ name: '江美琪' }],
      '20:00': [{ name: '煙火' }, { name: '范逸臣' }],
    },
  },
  {
    id: 'yunlin',
    name: '雲林跨年',
    matchKeywords: ['雲林'],
    tv: '雲林縣政府 Facebook',
    slots: {
      '20:00': [{ name: '蕭秉治' }, { name: '小男孩樂團' }],
      '21:00': [{ name: '阿跨面' }, { name: 'BK' }],
      '22:00': [{ name: '卓文萱' }, { name: '李子森' }],
      '23:00': [{ name: '李千娜' }, { name: '陳勢安' }],
      '00:00': [{ name: '跨年倒數' }, { name: '理想混蛋' }],
    },
  },
];

/** Returns the active New Year slot using Taiwan local time (UTC+8). */
export function getTaiwanHourAndSlot(nowMs = Date.now()): {
  hour: number;
  minute: number;
  slotKey: NyScheduleSlotKey;
  isLiveWindow: boolean;
} {
  const tw = new Date(nowMs + 8 * 3600_000);
  const hour = tw.getUTCHours();
  const minute = tw.getUTCMinutes();

  if (hour === 19) return { hour, minute, slotKey: '19:00', isLiveWindow: true };
  if (hour === 20) return { hour, minute, slotKey: '20:00', isLiveWindow: true };
  if (hour === 21) return { hour, minute, slotKey: '21:00', isLiveWindow: true };
  if (hour === 22) return { hour, minute, slotKey: '22:00', isLiveWindow: true };
  if (hour === 23) return { hour, minute, slotKey: '23:00', isLiveWindow: true };
  if (hour >= 0 && hour < 3) return { hour, minute, slotKey: '00:00', isLiveWindow: true };
  return { hour, minute, slotKey: 'pre', isLiveWindow: false };
}

/** Finds a matching enabled YouTube livestream channel ID for a schedule stage. */
export function findMatchingStreamChannelId(
  stage: NyScheduleStage,
  liveChannels: Array<{ id: string; name: string }>
): string | null {
  for (const kw of stage.matchKeywords) {
    const found = liveChannels.find((ch) => ch.name.includes(kw));
    if (found) return found.id;
  }
  return null;
}
