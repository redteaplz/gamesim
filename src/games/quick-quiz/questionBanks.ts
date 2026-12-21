import type { QuestionBank, QuizQuestion } from './types';

export const DEFAULT_BANK_ID = 'general';
export const MIXED_BANK_ID = 'mixed';
export const CUSTOM_BANK_ID = 'custom';

const CUSTOM_STORAGE_KEY = 'partyhub_custom_questions_v1';

const GENERAL_QUESTIONS: QuizQuestion[] = [
  {
    id: 'gen_1',
    prompt: '太陽系中體積最大的行星是哪一顆？',
    options: ['土星', '木星', '海王星', '天王星'],
    correctIndex: 1,
    explanation: '木星是太陽系最大的氣態巨行星，體積可容納超過 1,300 顆地球。',
  },
  {
    id: 'gen_2',
    prompt: '人體中面積與重量最大的器官是什麼？',
    options: ['肝臟', '大腦', '皮膚', '肺臟'],
    correctIndex: 2,
    explanation: '成人皮膚總面積約 1.5 到 2 平方公尺，是人體最大的器官。',
  },
  {
    id: 'gen_3',
    prompt: '台灣最高的山峰是哪一座？',
    options: ['玉山', '雪山', '合歡山', '阿里山'],
    correctIndex: 0,
    explanation: '玉山主峰海拔 3,952 公尺，也是東北亞最高峰。',
  },
  {
    id: 'gen_4',
    prompt: '純水在標準一大氣壓下的沸點是攝氏幾度？',
    options: ['80°C', '90°C', '100°C', '110°C'],
    correctIndex: 2,
    explanation: '一大氣壓下水的冰點為 0°C、沸點為 100°C；高海拔地區沸點會較低。',
  },
  {
    id: 'gen_5',
    prompt: '一年當中，北半球白晝時間最長的一天稱為什麼？',
    options: ['春分', '夏至', '秋分', '冬至'],
    correctIndex: 1,
    explanation: '夏至這天太陽直射北回歸線，北半球會迎來全年最長的白天。',
  },
  {
    id: 'gen_6',
    prompt: '化學元素符號「Au」代表哪一種金屬？',
    options: ['金', '銀', '銅', '鋁'],
    correctIndex: 0,
    explanation: 'Au 源自拉丁文 Aurum（金），Ag 才是銀，Cu 是銅。',
  },
  {
    id: 'gen_7',
    prompt: '世界上面積最大的海洋是哪一個？',
    options: ['大西洋', '印度洋', '北極海', '太平洋'],
    correctIndex: 3,
    explanation: '太平洋面積約佔地球表面積的三分之一，比所有陸地加起來還大。',
  },
  {
    id: 'gen_8',
    prompt: '光在真空中每秒大約可以前進幾公里？',
    options: ['3 萬公里', '30 萬公里', '300 萬公里', '3,000 萬公里'],
    correctIndex: 1,
    explanation: '光速約為每秒 299,792 公里，繞地球赤道一秒可跑超過 7 圈。',
  },
  {
    id: 'gen_9',
    prompt: '奧運五環標誌由哪五種顏色組成？',
    options: [
      '藍、黃、黑、綠、紅',
      '藍、白、黑、綠、紅',
      '藍、黃、紫、綠、紅',
      '青、黃、黑、橘、紅',
    ],
    correctIndex: 0,
    explanation: '這五色加上白色底，能涵蓋當時所有參賽國國旗中至少一種顏色。',
  },
  {
    id: 'gen_10',
    prompt: '野生企鵝主要棲息在地球的哪個半球？',
    options: ['北半球', '赤道地區', '南半球', '只住在北極'],
    correctIndex: 2,
    explanation: '野生企鵝主要分布在南半球，從南極到南美、紐澳與南非海岸都有蹤跡。',
  },
];

const ANIME_QUESTIONS: QuizQuestion[] = [
  {
    id: 'ani_1',
    prompt: '在《航海王》中，主角蒙其·D·魯夫最標誌性的穿戴與稱號是？',
    options: ['草帽魯夫', '黑刀魯夫', '火拳魯夫', '紅髮魯夫'],
    correctIndex: 0,
    explanation: '這頂草帽是紅髮傑克託付給魯夫的寶物，也是草帽海賊團的象徵。',
  },
  {
    id: 'ani_2',
    prompt: '在《鬼滅之刃》中，主角竈門炭治郎為了救變成鬼的妹妹而踏上旅程，妹妹的名字是？',
    options: ['蝴蝶忍', '竈門禰豆子', '甘露寺蜜璃', '栗花落香奈乎'],
    correctIndex: 1,
    explanation: '禰豆子雖然變成鬼，仍保留保護人類與哥哥的意志。',
  },
  {
    id: 'ani_3',
    prompt: '在《七龍珠》中，要集齊幾顆龍珠才能召喚神龍實現願望？',
    options: ['5 顆', '6 顆', '7 顆', '9 顆'],
    correctIndex: 2,
    explanation: '1 星球到 7 星球共七顆龍珠齊聚時，神龍就會現身。',
  },
  {
    id: 'ani_4',
    prompt: '在《火影忍者》中，主角漩渦鳴人最招牌的攻擊忍術是哪一個？',
    options: ['千鳥', '螺旋丸', '天照', '月讀'],
    correctIndex: 1,
    explanation: '螺旋丸是第四代火影開發的 A 級忍術，由自來也傳授給鳴人。',
  },
  {
    id: 'ani_5',
    prompt: '在《進擊的巨人》中，主角艾連・葉卡最初立志加入的是哪個兵團？',
    options: ['駐紮兵團', '憲兵團', '訓練兵團', '調查兵團'],
    correctIndex: 3,
    explanation: '調查兵團負責走出城牆探索外界與對抗巨人，徽章為「自由之翼」。',
  },
  {
    id: 'ani_6',
    prompt: '在《名偵探柯南》中，工藤新一變小的原因是什麼？',
    options: [
      '被黑衣組織灌下毒藥 APTX-4869',
      '被時光機故障送回過去',
      '許願後觸發魔法詛咒',
      '實驗室爆炸產生的副作用',
    ],
    correctIndex: 0,
    explanation: 'APTX-4869 原本被當作致命毒藥使用，卻意外讓新一的身體縮小成小學生。',
  },
  {
    id: 'ani_7',
    prompt: '在《寶可夢》經典動畫中，小智的第一隻夥伴寶可夢是？',
    options: ['小火龍', '皮卡丘', '妙蛙種子', '傑尼龜'],
    correctIndex: 1,
    explanation: '小智遲到沒拿到御三家，意外與不愛待在精靈球的皮卡丘展開旅程。',
  },
  {
    id: 'ani_8',
    prompt: '在《咒術迴戰》中，五條悟的「領域展開」名稱是什麼？',
    options: ['伏魔御廚子', '嵌合暗翳庭', '無量空處', '坐殺博徒'],
    correctIndex: 2,
    explanation: '「無量空處」會向對手腦中灌入無窮無盡的資訊，使其瞬間動彈不得。',
  },
  {
    id: 'ani_9',
    prompt: '在《灌籃高手》中，櫻木花道就讀的高中是哪一間？',
    options: ['湘北高中', '陵南高中', '海南大附屬', '翔陽高中'],
    correctIndex: 0,
    explanation: '紅髮問題兒童櫻木花道在湘北高中籃球隊從零開始成長。',
  },
  {
    id: 'ani_10',
    prompt: '宮崎駿執導、榮獲奧斯卡最佳動畫長片的吉卜力經典作品是哪一部？',
    options: ['《龍貓》', '《魔女宅急便》', '《魔法公主》', '《神隱少女》'],
    correctIndex: 3,
    explanation: '《神隱少女》於 2003 年奪得第 75 屆奧斯卡最佳動畫長片獎。',
  },
];

const MUSIC_QUESTIONS: QuizQuestion[] = [
  {
    id: 'mus_1',
    prompt: '標準直立或平台鋼琴一共有幾個琴鍵（白鍵＋黑鍵）？',
    options: ['61 鍵', '76 鍵', '88 鍵', '96 鍵'],
    correctIndex: 2,
    explanation: '標準鋼琴共有 88 鍵，由 52 個白鍵與 36 個黑鍵組成。',
  },
  {
    id: 'mus_2',
    prompt: '最常見的標準木吉他與電吉他一共有幾條弦？',
    options: ['4 條', '6 條', '8 條', '12 條'],
    correctIndex: 1,
    explanation: '標準吉他為 6 弦，定音由粗到細依序是 E-A-D-G-B-E。',
  },
  {
    id: 'mus_3',
    prompt: '五線譜中最常見的「高音譜號」，又稱為什麼譜號？',
    options: ['G 譜號', 'F 譜號', 'C 譜號', 'D 譜號'],
    correctIndex: 0,
    explanation: '高音譜號的漩渦中心繞在第二線上，代表中央 C 上方的 G 音（Sol）。',
  },
  {
    id: 'mus_4',
    prompt: '樂譜上的力度記號「f（forte）」代表什麼意思？',
    options: ['弱／小聲', '強／大聲', '漸快', '突停'],
    correctIndex: 1,
    explanation: 'forte 在義大利文中意為「強」，相對的 piano（p）則代表「弱」。',
  },
  {
    id: 'mus_5',
    prompt: '後世譽為「樂聖」、創作《命運》與《歡樂頌》的德國作曲家是誰？',
    options: ['莫札特', '巴哈', '蕭邦', '貝多芬'],
    correctIndex: 3,
    explanation: '貝多芬晚年即使幾乎完全失聰，仍完成了不朽的第九號交響曲《合唱》。',
  },
  {
    id: 'mus_6',
    prompt: 'C 大調音階「Do、Re、Mi、Fa、Sol、La、Si」對應的英文字母音名順序是？',
    options: [
      'C、D、E、F、G、A、B',
      'A、B、C、D、E、F、G',
      'D、E、F、G、A、B、C',
      'C、E、G、A、B、D、F',
    ],
    correctIndex: 0,
    explanation: '音名以 A 為基準，但 C 大調的主音 Do 對應的正是 C 音。',
  },
  {
    id: 'mus_7',
    prompt: '下列哪一種樂器屬於「銅管樂器」？',
    options: ['長笛', '單簧管', '小號', '薩克斯風'],
    correctIndex: 2,
    explanation: '薩克斯風與長笛雖然常為金屬製，但分類上都屬於「木管樂器」，小號才是銅管樂器。',
  },
  {
    id: 'mus_8',
    prompt: '樂曲拍號為「3/4 拍」時，通常具有哪一種舞曲的節奏感？',
    options: ['進行曲', '圓舞曲（華爾滋）', '雷鬼', '藍調'],
    correctIndex: 1,
    explanation: '「強－弱－弱」的三拍子律動正是華爾滋（圓舞曲）最鮮明的特色。',
  },
  {
    id: 'mus_9',
    prompt: '標準交響樂團開演前，通常由哪一種樂器吹出標準音「A」讓全團調音？',
    options: ['小提琴', '鋼琴', '長號', '雙簧管'],
    correctIndex: 3,
    explanation: '雙簧管音色穿透力強且音準穩定，因此被用來當作全團的調音基準。',
  },
  {
    id: 'mus_10',
    prompt: '在十二平均律中，一個標準「八度」音程總共包含幾個半音？',
    options: ['7 個', '8 個', '12 個', '16 個'],
    correctIndex: 2,
    explanation: '鋼琴上每個八度內有 7 個白鍵與 5 個黑鍵，合計剛好 12 個半音。',
  },
];

export const BUILTIN_QUESTION_BANKS: QuestionBank[] = [
  {
    id: 'general',
    name: '常識',
    icon: '🧠',
    description: '地理、自然、生活與世界冷知識',
    questions: GENERAL_QUESTIONS,
  },
  {
    id: 'anime',
    name: '動漫',
    icon: '⚡',
    description: '經典少年漫、熱血名作與吉卜力',
    questions: ANIME_QUESTIONS,
  },
  {
    id: 'music',
    name: '音樂',
    icon: '🎵',
    description: '樂理基礎、樂器知識與古典名家',
    questions: MUSIC_QUESTIONS,
  },
];

export function cloneQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  return questions.map((q) => ({
    ...q,
    options: [...q.options] as [string, string, string, string],
  }));
}

export function loadCustomQuestions(): QuizQuestion[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (q): q is QuizQuestion =>
        q &&
        typeof q.id === 'string' &&
        typeof q.prompt === 'string' &&
        Array.isArray(q.options) &&
        q.options.length === 4
    );
  } catch {
    return [];
  }
}

export function saveCustomQuestions(questions: QuizQuestion[]) {
  try {
    localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(questions));
  } catch {
    // ignore storage quota errors
  }
}

export function shuffleQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  const copy = cloneQuestions(questions);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getAllQuestionBanks(customQuestions?: QuizQuestion[]): QuestionBank[] {
  const custom = customQuestions ?? loadCustomQuestions();
  const mixedQuestions = BUILTIN_QUESTION_BANKS.flatMap((b) => cloneQuestions(b.questions));

  return [
    ...BUILTIN_QUESTION_BANKS,
    {
      id: MIXED_BANK_ID,
      name: '綜合隨機',
      icon: '🎲',
      description: '混合常識、動漫、音樂全部題目隨機出題',
      questions: mixedQuestions,
    },
    {
      id: CUSTOM_BANK_ID,
      name: '自訂題庫',
      icon: '✏️',
      description: '自由新增、修改或匯入你的專屬 JSON 題目',
      questions: custom,
      isCustom: true,
    },
  ];
}

export function getBankById(bankId: string, customQuestions?: QuizQuestion[]): QuestionBank {
  const banks = getAllQuestionBanks(customQuestions);
  return banks.find((b) => b.id === bankId) || banks[0];
}

export function buildBankQuestions(bankId: string, customQuestions?: QuizQuestion[]): QuizQuestion[] {
  const bank = getBankById(bankId, customQuestions);
  if (bankId === MIXED_BANK_ID) {
    return shuffleQuestions(bank.questions);
  }
  if (bank.questions.length > 0) {
    return cloneQuestions(bank.questions);
  }
  // Fallback to default bank if custom bank has not been created yet
  return cloneQuestions(BUILTIN_QUESTION_BANKS[0].questions);
}

const BUILTIN_QUESTION_MAP = new Map<string, QuizQuestion>(
  BUILTIN_QUESTION_BANKS.flatMap((b) => b.questions.map((q) => [q.id, q] as const))
);

export function shuffleIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids));
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return unique;
}

export function buildBankQuestionIds(bankId: string, shuffle = false): string[] {
  if (bankId === MIXED_BANK_ID) {
    const all = BUILTIN_QUESTION_BANKS.flatMap((b) => b.questions);
    const list = shuffle ? shuffleQuestions(all) : all;
    return list.map((q) => q.id);
  }
  const bank = BUILTIN_QUESTION_BANKS.find((b) => b.id === bankId) || BUILTIN_QUESTION_BANKS[0];
  const list = shuffle ? shuffleQuestions(bank.questions) : bank.questions;
  return list.map((q) => q.id);
}

export function resolveQuestionById(
  questionId: string | undefined,
  customQuestions?: QuizQuestion[] | null
): QuizQuestion | null {
  if (!questionId) return null;
  const builtin = BUILTIN_QUESTION_MAP.get(questionId);
  if (builtin) return builtin;
  if (customQuestions) {
    const custom = customQuestions.find((q) => q.id === questionId);
    if (custom) return custom;
  }
  return null;
}

export function resolveQuestionsFromSettings(
  settings: {
    bankId?: string;
    questionIds?: string[];
    questions?: QuizQuestion[];
  },
  customQuestions?: QuizQuestion[] | null
): QuizQuestion[] {
  // Custom bank loaded out-of-band from roomQuizzes/{code}
  if (settings.bankId === CUSTOM_BANK_ID) {
    if (customQuestions && customQuestions.length > 0) {
      return customQuestions;
    }
    if (settings.questions && settings.questions.length > 0) {
      return settings.questions;
    }
    return loadCustomQuestions();
  }

  // Built-in / mixed bank resolved purely from compact questionIds (zero text synced!)
  if (settings.questionIds && settings.questionIds.length > 0) {
    const resolved = settings.questionIds
      .map((id) => resolveQuestionById(id, customQuestions))
      .filter((q): q is QuizQuestion => Boolean(q));
    if (resolved.length > 0) return resolved;
  }

  // Legacy inline fallback
  if (settings.questions && settings.questions.length > 0) {
    return settings.questions;
  }

  return buildBankQuestions(settings.bankId || DEFAULT_BANK_ID);
}

