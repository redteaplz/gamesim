export interface QuizQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation?: string;
}

export interface QuestionBank {
  id: string;
  name: string;
  icon: string;
  description: string;
  questions: QuizQuestion[];
  isCustom?: boolean;
}

export interface QuizSettings {
  bankId: string;
  bankName?: string;
  questionCount: number;
  timeLimitSec: number;
  questions: QuizQuestion[];
  autoRevealWhenAllAnswered: boolean;
}

export type QuizPhase = 'question' | 'reveal' | 'podium';

export interface QuizAnswerAction {
  optionIndex: number;
  answeredAt: number;
  elapsedMs: number;
}

export interface QuizRoundResultItem {
  playerId: string;
  optionIndex: number | null;
  isCorrect: boolean;
  elapsedMs: number | null;
  pointsEarned: number;
  newScore: number;
  newStreak: number;
}

export interface QuizGameState {
  phase: QuizPhase;
  roundIndex: number; // 0-based
  totalRounds: number;
  timeLimitSec: number;
  roundStartedAt: number;
  currentQuestion: QuizQuestion;
  lastRoundResults: QuizRoundResultItem[] | null;
  lastCorrectIndex: number | null;
}
