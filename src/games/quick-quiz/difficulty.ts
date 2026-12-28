import type { QuizDifficulty, QuizQuestion } from './types';

export const ALL_QUIZ_DIFFICULTIES: QuizDifficulty[] = [1, 2, 3];

export const QUIZ_DIFFICULTY_META: Record<
  QuizDifficulty,
  { label: string; cls: string; activeCls: string; checkCls: string }
> = {
  1: {
    label: '簡單',
    cls: 'bg-emerald-100 text-emerald-700',
    activeCls: 'border-emerald-600 bg-emerald-600 text-white',
    checkCls: 'border-emerald-300 bg-white/25 text-white',
  },
  2: {
    label: '中等',
    cls: 'bg-amber-100 text-amber-800',
    activeCls: 'border-amber-500 bg-amber-500 text-white',
    checkCls: 'border-amber-200 bg-white/25 text-white',
  },
  3: {
    label: '困難',
    cls: 'bg-rose-100 text-rose-700',
    activeCls: 'border-rose-600 bg-rose-600 text-white',
    checkCls: 'border-rose-300 bg-white/25 text-white',
  },
};

function parseTrailingNumber(id: string): number {
  const m = /(\d+)$/.exec(id);
  return m ? Number(m[1]) : 0;
}

/**
 * Compute continuous raw complexity score for a question inside its bank.
 */
function computeComplexityScore(
  q: Pick<QuizQuestion, 'id' | 'prompt' | 'options'>,
  bankId?: string
): number {
  let score = 0;

  // Mild bank baseline (keeps relative difficulty realistic without zeroing out tiers)
  if (bankId === 'elementary' || q.id.startsWith('ele_')) score -= 0.45;
  else if (bankId === 'high-school' || q.id.startsWith('hs_')) score += 0.45;
  else if (bankId === 'junior-high' || q.id.startsWith('jh_')) score += 0.15;

  // Prompt & option length complexity
  score += Math.min(2.0, q.prompt.length / 28);
  const avgOptLen =
    q.options.reduce((sum, o) => sum + o.length, 0) / Math.max(1, q.options.length);
  score += Math.min(1.4, avgOptLen / 6.5);

  // Domain-specific difficulty cues
  if (/[0-9]{4}|西元|年代|定律|公式|函數|微積分|化學式|反應|修辭|作者|導演|編劇|配音|聲優|全名|原名|字數|面積|半徑|質量|分子|細胞|朝代|條約|戰役/.test(q.prompt)) {
    score += 0.55;
  }
  if (/下列何者|何者正確|何者錯誤|哪一項不屬於|除外|最不可能|對應關係/.test(q.prompt)) {
    score += 0.45;
  }
  if (/哪個|哪位|什麼顏色|叫什麼|主角是|簡稱/.test(q.prompt)) {
    score -= 0.35;
  }

  // Deterministic micro tie-break from trailing ID
  const idx = parseTrailingNumber(q.id);
  score += ((idx * 37) % 100) * 0.0025;

  return score;
}

/**
 * Assign 3-level difficulties across an entire bank via quantile ranking on complexity score
 * (keeps relative bank flavor: elementary skews easier, high-school skews harder, every bank has 1/2/3).
 */
export function assignBankDifficulties(
  bankId: string,
  questions: QuizQuestion[]
): QuizQuestion[] {
  if (questions.length === 0) return [];
  const easyRatio =
    bankId === 'elementary' ? 0.5 : bankId === 'high-school' ? 0.2 : bankId === 'junior-high' ? 0.28 : 0.34;
  const hardRatio =
    bankId === 'elementary' ? 0.18 : bankId === 'high-school' ? 0.48 : bankId === 'junior-high' ? 0.38 : 0.32;

  const indexed = questions.map((q, idx) => ({
    idx,
    score: computeComplexityScore(q, bankId),
  }));
  indexed.sort((a, b) => a.score - b.score || a.idx - b.idx);

  const n = questions.length;
  const easyCut = Math.floor(n * easyRatio);
  const hardStart = Math.floor(n * (1 - hardRatio));
  const assigned = new Array<QuizDifficulty>(n).fill(2);
  for (let rank = 0; rank < n; rank++) {
    const origIdx = indexed[rank].idx;
    if (rank < easyCut) assigned[origIdx] = 1;
    else if (rank >= hardStart) assigned[origIdx] = 3;
    else assigned[origIdx] = 2;
  }

  return questions.map((q, i) => ({
    ...q,
    difficulty: q.difficulty ?? assigned[i],
  }));
}

/**
 * Fallback single-question difficulty classifier (used for custom/shared questions without pre-tag).
 */
export function getQuestionDifficulty(
  q: Pick<QuizQuestion, 'id' | 'prompt' | 'options' | 'difficulty'>,
  bankId?: string
): QuizDifficulty {
  if (q.difficulty === 1 || q.difficulty === 2 || q.difficulty === 3) {
    return q.difficulty;
  }
  const score = computeComplexityScore(q, bankId);
  if (score <= 1.55) return 1;
  if (score >= 2.25) return 3;
  return 2;
}

export function resolveSelectedDifficulties(
  settings: { difficulties?: QuizDifficulty[] } | undefined
): QuizDifficulty[] {
  if (!settings || !Array.isArray(settings.difficulties) || settings.difficulties.length === 0) {
    return [...ALL_QUIZ_DIFFICULTIES];
  }
  const valid = ALL_QUIZ_DIFFICULTIES.filter((d) => settings.difficulties!.includes(d));
  return valid.length > 0 ? valid : [...ALL_QUIZ_DIFFICULTIES];
}

export function formatSelectedDifficulties(difficulties: QuizDifficulty[]): string {
  const valid = ALL_QUIZ_DIFFICULTIES.filter((d) => difficulties.includes(d));
  if (valid.length === 0 || valid.length === 3) return '全部難度';
  return valid.map((d) => QUIZ_DIFFICULTY_META[d].label).join(' + ');
}
