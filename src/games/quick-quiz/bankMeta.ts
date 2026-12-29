import type { QuizDifficulty } from './types';

export interface QuestionBankMeta {
  id: string;
  name: string;
  icon: string;
  description: string;
  totalCount: number;
  counts: Record<QuizDifficulty, number>;
}

/**
 * Lightweight static metadata for the 10 built-in Quick Quiz banks.
 * Question bodies live in separate lazy chunks loaded via `ensureQuestionBanksLoaded()`.
 * Counts are verified against the real banks in `questionBanks.test.ts`.
 */
export const QUESTION_BANK_META: QuestionBankMeta[] = [
  {
    id: 'general',
    name: '常識',
    icon: '🧠',
    description: '地理、自然、生活與世界冷知識（200 題）',
    totalCount: 200,
    counts: { 1: 68, 2: 68, 3: 64 },
  },
  {
    id: 'anime',
    name: '動漫',
    icon: '⚡',
    description: '經典少年漫、熱血名作、奇幻異世界與動畫電影（500 題）',
    totalCount: 500,
    counts: { 1: 170, 2: 169, 3: 161 },
  },
  {
    id: 'elementary',
    name: '小學',
    icon: '🎒',
    description: '國語、數學、自然、社會與英語常考題（200 題）',
    totalCount: 200,
    counts: { 1: 100, 2: 64, 3: 36 },
  },
  {
    id: 'junior-high',
    name: '國中',
    icon: '📘',
    description: '台灣國中會考國英數自社常見重點（200 題）',
    totalCount: 200,
    counts: { 1: 56, 2: 68, 3: 76 },
  },
  {
    id: 'high-school',
    name: '高中',
    icon: '🎓',
    description: '台灣高中學測國英數自社核心素養（200 題）',
    totalCount: 200,
    counts: { 1: 40, 2: 64, 3: 96 },
  },
  {
    id: 'gaming',
    name: '遊戲',
    icon: '🎮',
    description: '主機神作、電競、獨立遊戲與經典角色（200 題）',
    totalCount: 200,
    counts: { 1: 68, 2: 68, 3: 64 },
  },
  {
    id: 'tw-drama',
    name: '影視台劇',
    icon: '📺',
    description: '經典偶像劇、金鐘神劇與台灣人氣電影（200 題）',
    totalCount: 200,
    counts: { 1: 68, 2: 68, 3: 64 },
  },
  {
    id: 'hk-drama',
    name: '影視港劇',
    icon: '🎬',
    description: '經典港片、周星馳名作與 TVB 傳奇港劇（200 題）',
    totalCount: 200,
    counts: { 1: 78, 2: 60, 3: 62 },
  },
  {
    id: 'baseball',
    name: '棒球',
    icon: '⚾',
    description: '中職、日職、MLB、國際賽與台日韓啦啦隊應援（200 題）',
    totalCount: 200,
    counts: { 1: 70, 2: 70, 3: 60 },
  },
  {
    id: 'nba',
    name: 'NBA',
    icon: '🏀',
    description: '傳奇球星、現役巨星、球隊文化、規則與紀錄（200 題）',
    totalCount: 200,
    counts: { 1: 64, 2: 77, 3: 59 },
  },
];

export const QUESTION_BANK_META_MAP = new Map<string, QuestionBankMeta>(
  QUESTION_BANK_META.map((m) => [m.id, m] as const)
);
