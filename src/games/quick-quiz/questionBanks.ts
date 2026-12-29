import type { QuestionBank, QuizDifficulty, QuizQuestion } from './types';
import {
  ALL_QUIZ_DIFFICULTIES,
  assignBankDifficulties,
  getQuestionDifficulty,
} from './difficulty';
import { ANIME_QUESTIONS } from './banks/anime';
import { BASEBALL_QUESTIONS } from './banks/baseball';
import { ELEMENTARY_QUESTIONS } from './banks/elementary';
import { GAMING_QUESTIONS } from './banks/gaming';
import { GENERAL_QUESTIONS } from './banks/general';
import { HIGH_SCHOOL_QUESTIONS } from './banks/highSchool';
import { HK_DRAMA_QUESTIONS } from './banks/hkDrama';
import { JUNIOR_HIGH_QUESTIONS } from './banks/juniorHigh';
import { NBA_QUESTIONS } from './banks/nba';
import { TW_DRAMA_QUESTIONS } from './banks/twDrama';

export const DEFAULT_BANK_ID = 'general';
export const MIXED_BANK_ID = 'mixed';
export const CUSTOM_BANK_ID = 'custom';

const CUSTOM_STORAGE_KEY = 'partyhub_custom_questions_v1';

function tagBankDifficulty(bankId: string, questions: QuizQuestion[]): QuizQuestion[] {
  return assignBankDifficulties(bankId, questions);
}

export const BUILTIN_QUESTION_BANKS: QuestionBank[] = [
  {
    id: 'general',
    name: '常識',
    icon: '🧠',
    description: '地理、自然、生活與世界冷知識（200 題）',
    questions: tagBankDifficulty('general', GENERAL_QUESTIONS),
  },
  {
    id: 'anime',
    name: '動漫',
    icon: '⚡',
    description: '經典少年漫、熱血名作、奇幻異世界與動畫電影（500 題）',
    questions: tagBankDifficulty('anime', ANIME_QUESTIONS),
  },
  {
    id: 'elementary',
    name: '小學',
    icon: '🎒',
    description: '國語、數學、自然、社會與英語常考題（200 題）',
    questions: tagBankDifficulty('elementary', ELEMENTARY_QUESTIONS),
  },
  {
    id: 'junior-high',
    name: '國中',
    icon: '📘',
    description: '台灣國中會考國英數自社常見重點（200 題）',
    questions: tagBankDifficulty('junior-high', JUNIOR_HIGH_QUESTIONS),
  },
  {
    id: 'high-school',
    name: '高中',
    icon: '🎓',
    description: '台灣高中學測國英數自社核心素養（200 題）',
    questions: tagBankDifficulty('high-school', HIGH_SCHOOL_QUESTIONS),
  },
  {
    id: 'gaming',
    name: '遊戲',
    icon: '🎮',
    description: '主機神作、電競、獨立遊戲與經典角色（200 題）',
    questions: tagBankDifficulty('gaming', GAMING_QUESTIONS),
  },
  {
    id: 'tw-drama',
    name: '影視台劇',
    icon: '📺',
    description: '經典偶像劇、金鐘神劇與台灣人氣電影（200 題）',
    questions: tagBankDifficulty('tw-drama', TW_DRAMA_QUESTIONS),
  },
  {
    id: 'hk-drama',
    name: '影視港劇',
    icon: '🎬',
    description: '經典港片、周星馳名作與 TVB 傳奇港劇（200 題）',
    questions: tagBankDifficulty('hk-drama', HK_DRAMA_QUESTIONS),
  },
  {
    id: 'baseball',
    name: '棒球',
    icon: '⚾',
    description: '中職、日職、MLB、國際賽與台日韓啦啦隊應援（200 題）',
    questions: tagBankDifficulty('baseball', BASEBALL_QUESTIONS),
  },
  {
    id: 'nba',
    name: 'NBA',
    icon: '🏀',
    description: '傳奇球星、現役巨星、球隊文化、規則與紀錄（200 題）',
    questions: tagBankDifficulty('nba', NBA_QUESTIONS),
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

export function getAllQuestionBanks(customQuestions?: QuizQuestion[] | null): QuestionBank[] {
  void customQuestions;
  const mixedQuestions = BUILTIN_QUESTION_BANKS.flatMap((b) => cloneQuestions(b.questions));

  return [
    ...BUILTIN_QUESTION_BANKS,
    {
      id: MIXED_BANK_ID,
      name: '綜合隨機',
      icon: '🎲',
      description: `混合${BUILTIN_QUESTION_BANKS.map((b) => b.name).join('、')}全部題目隨機出題`,
      questions: mixedQuestions,
    },
  ];
}

export function getBankById(bankId: string, customQuestions?: QuizQuestion[] | null): QuestionBank {
  const banks = getAllQuestionBanks(customQuestions);
  return banks.find((b) => b.id === bankId) || banks[0];
}

export function buildBankQuestions(bankId: string, customQuestions?: QuizQuestion[] | null): QuizQuestion[] {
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

export const SECRET_BANK_ID = 'secret';
export const PCSH_BANK_ID = 'pcsh';
export const PCSH_BANK_NAME = '板橋高中';
export const PCSH_BANK_ICON = '🏫';

export function buildPcshBank(questions?: QuizQuestion[] | null): QuestionBank | null {
  if (!questions || questions.length === 0) return null;
  return {
    id: PCSH_BANK_ID,
    name: PCSH_BANK_NAME,
    icon: PCSH_BANK_ICON,
    description: `${PCSH_BANK_NAME}精選題庫（${questions.length} 題）`,
    questions: cloneQuestions(questions),
  };
}

export function getSelectableBuiltinBanks(extraBanks?: QuestionBank[]): QuestionBank[] {
  if (!extraBanks || extraBanks.length === 0) return BUILTIN_QUESTION_BANKS;
  return [...BUILTIN_QUESTION_BANKS, ...extraBanks.filter((b) => b.questions.length > 0)];
}

export function resolveSelectedBankIds(
  settings: {
    bankId?: string;
    bankIds?: string[];
  },
  extraBanks?: QuestionBank[]
): string[] {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const validIds = new Set(allBanks.map((b) => b.id));
  if (Array.isArray(settings.bankIds) && settings.bankIds.length > 0) {
    const filtered = Array.from(
      new Set(settings.bankIds.filter((id) => validIds.has(id)))
    );
    if (filtered.length > 0) return filtered;
  }
  if (settings.bankId === MIXED_BANK_ID) {
    return allBanks.map((b) => b.id);
  }
  if (settings.bankId && validIds.has(settings.bankId)) {
    return [settings.bankId];
  }
  return [DEFAULT_BANK_ID];
}

export function formatSelectedBankNames(
  bankIds: string[],
  extraBanks?: QuestionBank[]
): string {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const valid = allBanks.filter((b) => bankIds.includes(b.id));
  if (valid.length === 0) return allBanks[0].name;
  if (valid.length === allBanks.length) {
    return `全部題庫（${valid.length}）`;
  }
  return valid.map((b) => b.name).join(' + ');
}

export function countQuestionsByDifficulty(
  bankIds: string[],
  extraBanks?: QuestionBank[]
): Record<QuizDifficulty, number> {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const set = new Set(bankIds);
  const counts: Record<QuizDifficulty, number> = { 1: 0, 2: 0, 3: 0 };
  for (const b of allBanks) {
    if (!set.has(b.id)) continue;
    for (const q of b.questions) {
      const d = q.difficulty ?? getQuestionDifficulty(q, b.id);
      counts[d] += 1;
    }
  }
  return counts;
}

export function countAvailableQuestions(
  bankIds: string[],
  includeSecretCount = 0,
  extraBanks?: QuestionBank[],
  difficulties?: QuizDifficulty[]
): number {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const set = new Set(bankIds);
  const allowedDiffs = new Set(
    difficulties && difficulties.length > 0 ? difficulties : ALL_QUIZ_DIFFICULTIES
  );
  let count = 0;
  for (const b of allBanks) {
    if (!set.has(b.id)) continue;
    for (const q of b.questions) {
      const d = q.difficulty ?? getQuestionDifficulty(q, b.id);
      if (allowedDiffs.has(d)) count += 1;
    }
  }
  return count + Math.max(0, includeSecretCount);
}

/**
 * Draw question IDs across multiple selected banks (including optional dynamic shared banks
 * like 板橋高中) filtered by selected difficulty levels. When secretQuestions are provided
 * separately, ALL of them are prioritized into the draw first and remaining slots are filled
 * randomly from the selected banks.
 */
export function buildMultiBankQuestionIds(
  bankIds: string[],
  secretQuestions?: QuizQuestion[] | null,
  totalLimit?: number,
  extraBanks?: QuestionBank[],
  difficulties?: QuizDifficulty[]
): string[] {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const validBankIds = new Set(bankIds);
  const allowedDiffs = new Set(
    difficulties && difficulties.length > 0 ? difficulties : ALL_QUIZ_DIFFICULTIES
  );
  const poolIds = shuffleIds(
    allBanks
      .filter((b) => validBankIds.has(b.id))
      .flatMap((b) =>
        b.questions
          .filter((q) => allowedDiffs.has(q.difficulty ?? getQuestionDifficulty(q, b.id)))
          .map((q) => q.id)
      )
  );
  const secretList =
    secretQuestions && secretQuestions.length > 0
      ? shuffleIds(secretQuestions.map((q) => q.id))
      : [];

  if (secretList.length === 0) {
    return typeof totalLimit === 'number' && totalLimit > 0
      ? poolIds.slice(0, totalLimit)
      : poolIds;
  }

  const limit =
    typeof totalLimit === 'number' && totalLimit > 0
      ? totalLimit
      : secretList.length + poolIds.length;

  const chosenSecret = secretList.slice(0, limit);
  const remain = Math.max(0, limit - chosenSecret.length);
  const secretSet = new Set(chosenSecret);
  const fillFromPool = poolIds
    .filter((id) => !secretSet.has(id))
    .slice(0, remain);

  return shuffleIds([...chosenSecret, ...fillFromPool]);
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
  if (customQuestions) {
    const custom = customQuestions.find((q) => q.id === questionId);
    if (custom) return custom;
  }
  const builtin = BUILTIN_QUESTION_MAP.get(questionId);
  if (builtin) return builtin;
  return null;
}

export function resolveQuestionsFromSettings(
  settings: {
    bankId?: string;
    bankIds?: string[];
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

  const selectedIds = resolveSelectedBankIds(settings);
  return BUILTIN_QUESTION_BANKS.filter((b) => selectedIds.includes(b.id)).flatMap(
    (b) => cloneQuestions(b.questions)
  );
}
