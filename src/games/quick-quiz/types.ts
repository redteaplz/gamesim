export type QuizDifficulty = 1 | 2 | 3;

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation?: string;
  difficulty?: QuizDifficulty;
}

export interface QuestionBank {
  id: string;
  name: string;
  icon: string;
  description: string;
  questions: QuizQuestion[];
  isCustom?: boolean;
}

export type SanitizedQuizQuestion = Pick<QuizQuestion, 'id' | 'prompt' | 'options' | 'difficulty'>;

export interface QuizSettings {
  bankId: string;
  /** Selected built-in bank IDs for multi-bank random draw (e.g. ['general', 'anime']) */
  bankIds?: string[];
  bankName?: string;
  /** Selected difficulty levels (1=簡單, 2=中等, 3=困難); defaults to all [1, 2, 3] */
  difficulties?: QuizDifficulty[];
  questionCount: number;
  timeLimitSec: number;
  /** Compact ID list for built-in/mixed banks so question text is never sent over RTDB */
  questionIds?: string[];
  /** Version counter for custom quiz stored in separate roomQuizzes/{code} node */
  customVersion?: number;
  /** Total available questions in the selected bank */
  totalAvailable?: number;
  /** Legacy fallback if an older room stored questions inline */
  questions?: QuizQuestion[];
  autoRevealWhenAllAnswered: boolean;
  /** Automatically advance to next round 3 seconds after reveal (default true) */
  autoNextRound?: boolean;
}

export type QuizPhase = 'question' | 'reveal' | 'podium';

export interface QuizAnswerAction {
  optionIndex: number;
  answeredAt: number;
  elapsedMs?: number;
}

export interface QuizRoundResultItem {
  playerId: string;
  optionIndex: number | null;
  isCorrect: boolean;
  elapsedMs: number | null;
  pointsEarned: number;
  solveRank?: number | null;
}

export interface QuizGameState {
  phase: QuizPhase;
  roundIndex: number; // 0-based
  totalRounds: number;
  timeLimitSec: number;
  roundStartedAt: number;
  /** Compact ID reference for built-in or custom question */
  questionId?: string;
  /** Active question payload sent without correctIndex during question phase */
  currentQuestion?: SanitizedQuizQuestion | QuizQuestion | null;
  lastRoundResults: QuizRoundResultItem[] | null;
  lastCorrectIndex: number | null;
  lastExplanation?: string | null;
}
