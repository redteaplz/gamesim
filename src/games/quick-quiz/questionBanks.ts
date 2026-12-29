import type { QuestionBank, QuizDifficulty, QuizQuestion } from './types';
import { QUESTION_BANK_META, QUESTION_BANK_META_MAP, type QuestionBankMeta } from './bankMeta';
import {
  ALL_QUIZ_DIFFICULTIES,
  assignBankDifficulties,
  getQuestionDifficulty,
} from './difficulty';

export { QUESTION_BANK_META, QUESTION_BANK_META_MAP, type QuestionBankMeta };

export const DEFAULT_BANK_ID = 'general';
export const MIXED_BANK_ID = 'mixed';
export const CUSTOM_BANK_ID = 'custom';

const CUSTOM_STORAGE_KEY = 'partyhub_custom_questions_v1';

const BANK_LOADERS: Record<string, () => Promise<QuizQuestion[]>> = {
  general: async () => (await import('./banks/general')).GENERAL_QUESTIONS,
  anime: async () => (await import('./banks/anime')).ANIME_QUESTIONS,
  elementary: async () => (await import('./banks/elementary')).ELEMENTARY_QUESTIONS,
  'junior-high': async () => (await import('./banks/juniorHigh')).JUNIOR_HIGH_QUESTIONS,
  'high-school': async () => (await import('./banks/highSchool')).HIGH_SCHOOL_QUESTIONS,
  gaming: async () => (await import('./banks/gaming')).GAMING_QUESTIONS,
  'tw-drama': async () => (await import('./banks/twDrama')).TW_DRAMA_QUESTIONS,
  'hk-drama': async () => (await import('./banks/hkDrama')).HK_DRAMA_QUESTIONS,
  baseball: async () => (await import('./banks/baseball')).BASEBALL_QUESTIONS,
  nba: async () => (await import('./banks/nba')).NBA_QUESTIONS,
};

const loadedBanks = new Map<string, QuestionBank>();
const inFlightLoads = new Map<string, Promise<QuestionBank | null>>();
const loadedQuestionMap = new Map<string, QuizQuestion>();

/**
 * Dynamically imports a single built-in question bank chunk, assigns difficulties once,
 * and caches both the bank and its questions in memory.
 */
export async function loadQuestionBank(bankId: string): Promise<QuestionBank | null> {
  const cached = loadedBanks.get(bankId);
  if (cached) return cached;

  const existing = inFlightLoads.get(bankId);
  if (existing) return existing;

  const meta = QUESTION_BANK_META_MAP.get(bankId);
  const loader = BANK_LOADERS[bankId];
  if (!meta || !loader) return null;

  const promise = loader()
    .then((raw) => {
      const tagged = assignBankDifficulties(bankId, raw);
      const bank: QuestionBank = {
        id: meta.id,
        name: meta.name,
        icon: meta.icon,
        description: meta.description,
        questions: tagged,
      };
      loadedBanks.set(bankId, bank);
      for (const q of tagged) {
        loadedQuestionMap.set(q.id, q);
      }
      return bank;
    })
    .finally(() => {
      inFlightLoads.delete(bankId);
    });

  inFlightLoads.set(bankId, promise);
  return promise;
}

/**
 * Ensures all specified bank IDs (or all 10 banks when `mixed` or empty is passed) are loaded.
 */
export async function ensureQuestionBanksLoaded(
  bankIds?: string[]
): Promise<QuestionBank[]> {
  const targets =
    !bankIds || bankIds.length === 0 || bankIds.includes(MIXED_BANK_ID)
      ? QUESTION_BANK_META.map((m) => m.id)
      : Array.from(new Set(bankIds.filter((id) => Boolean(BANK_LOADERS[id]))));
  if (targets.length === 0) return [];
  const loaded = await Promise.all(targets.map((id) => loadQuestionBank(id)));
  return loaded.filter((b): b is QuestionBank => Boolean(b));
}

export function isQuestionBanksLoaded(bankIds?: string[]): boolean {
  if (!bankIds || bankIds.length === 0 || bankIds.includes(MIXED_BANK_ID)) {
    return QUESTION_BANK_META.every((m) => loadedBanks.has(m.id));
  }
  return bankIds
    .filter((id) => Boolean(BANK_LOADERS[id]))
    .every((id) => loadedBanks.has(id));
}

export function getLoadedQuestionBanks(): QuestionBank[] {
  return QUESTION_BANK_META.map((m) => loadedBanks.get(m.id)).filter(
    (b): b is QuestionBank => Boolean(b)
  );
}

/**
 * Lightweight placeholder bank descriptors (populated with loaded questions when cached).
 * Use `QUESTION_BANK_META` for counts/labels and `ensureQuestionBanksLoaded()` before drawing questions.
 */
export const BUILTIN_QUESTION_BANKS: QuestionBank[] = QUESTION_BANK_META.map((meta) => ({
  id: meta.id,
  name: meta.name,
  icon: meta.icon,
  description: meta.description,
  questions: [],
}));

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
  const banks = QUESTION_BANK_META.map((meta) => loadedBanks.get(meta.id) ?? {
    id: meta.id,
    name: meta.name,
    icon: meta.icon,
    description: meta.description,
    questions: [],
  });
  const mixedQuestions = banks.flatMap((b) => cloneQuestions(b.questions));

  return [
    ...banks,
    {
      id: MIXED_BANK_ID,
      name: '綜合隨機',
      icon: '🎲',
      description: `混合${QUESTION_BANK_META.map((b) => b.name).join('、')}全部題目隨機出題`,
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
  const fallback = loadedBanks.get(DEFAULT_BANK_ID);
  return fallback ? cloneQuestions(fallback.questions) : [];
}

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
  const base = QUESTION_BANK_META.map(
    (meta) =>
      loadedBanks.get(meta.id) ?? {
        id: meta.id,
        name: meta.name,
        icon: meta.icon,
        description: meta.description,
        questions: [],
      }
  );
  if (!extraBanks || extraBanks.length === 0) return base;
  return [...base, ...extraBanks.filter((b) => b.questions.length > 0)];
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
  const extraMap = new Map(
    (extraBanks ?? []).filter((b) => b.questions.length > 0).map((b) => [b.id, b] as const)
  );
  const counts: Record<QuizDifficulty, number> = { 1: 0, 2: 0, 3: 0 };
  for (const id of new Set(bankIds)) {
    const meta = QUESTION_BANK_META_MAP.get(id);
    if (meta) {
      counts[1] += meta.counts[1];
      counts[2] += meta.counts[2];
      counts[3] += meta.counts[3];
      continue;
    }
    const extra = extraMap.get(id);
    if (extra) {
      for (const q of extra.questions) {
        const d = q.difficulty ?? getQuestionDifficulty(q, extra.id);
        counts[d] += 1;
      }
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
  const diffCounts = countQuestionsByDifficulty(bankIds, extraBanks);
  const allowedDiffs = new Set(
    difficulties && difficulties.length > 0 ? difficulties : ALL_QUIZ_DIFFICULTIES
  );
  let count = 0;
  for (const d of allowedDiffs) {
    count += diffCounts[d];
  }
  return count + Math.max(0, includeSecretCount);
}

/**
 * Draw question IDs across multiple selected banks (using cached lazy-loaded banks
 * plus optional dynamic shared banks like 板橋高中) filtered by selected difficulty levels.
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
    const all = getLoadedQuestionBanks().flatMap((b) => b.questions);
    const list = shuffle ? shuffleQuestions(all) : all;
    return list.map((q) => q.id);
  }
  const bank = loadedBanks.get(bankId) || loadedBanks.get(DEFAULT_BANK_ID);
  if (!bank) return [];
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
  const builtin = loadedQuestionMap.get(questionId);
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
  return getLoadedQuestionBanks()
    .filter((b) => selectedIds.includes(b.id))
    .flatMap((b) => cloneQuestions(b.questions));
}
