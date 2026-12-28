export type DrawGuessPhase = 'choosing' | 'drawing' | 'reveal' | 'finished';

export type DrawTool = 'pen' | 'eraser' | 'fill' | 'clear';

export interface DrawStroke {
  id: string;
  /** Shared id across incremental chunks of one continuous drag so Undo deletes the whole stroke */
  groupId?: string;
  tool: DrawTool;
  color: string;
  size: number;
  /** Flattened integer coords [x0, y0, x1, y1, ...] in 0..800 x 0..520 space */
  points: number[];
  seq: number;
  uid?: string;
}

export interface DrawGuessSettings {
  bankIds: string[];
  roundsPerPlayer: 1 | 2 | 3;
  drawTimeSec: 60 | 80 | 100 | 120;
  chooseTimeSec: 12 | 15;
  hintEnabled: boolean;
  autoNextRound: boolean;
}

export interface DrawWordChoice {
  word: string;
  bankId: string;
  bankName: string;
  difficulty: 1 | 2 | 3;
}

export interface DrawWordBank {
  id: string;
  name: string;
  icon: string;
  description: string;
  words: Array<{
    word: string;
    difficulty: 1 | 2 | 3;
  }>;
}

export interface DrawGuessSolvedEntry {
  playerId: string;
  name: string;
  order: number;
  points: number;
  responseMs: number;
}

export interface DrawGuessGameState {
  phase: DrawGuessPhase;
  roundIndex: number;
  totalRounds: number;
  turnOrder: string[];
  drawerId: string;
  bankLabel: string;
  roundStartedAt: number;
  phaseDurationSec: number;
  wordLength: number;
  revealedHint: string;
  /** Masked list of indices revealed as progressive hints */
  revealedIndices?: number[];
  solved: Record<string, DrawGuessSolvedEntry>;
  drawerPointsEarned: number;
  lastWord: string | null;
  lastCategory: string | null;
  lastRoundEndReason: 'all_solved' | 'timeout' | 'drawer_left' | null;
  /** Incremented on round reset / clear / undo to trigger full canvas redraw */
  drawVersion: number;
  usedWords: string[];
}

export interface DrawGuessPrivateDrawerState {
  roundIndex: number;
  choices: DrawWordChoice[];
  selectedWord: string | null;
  selectedBankName: string | null;
}

export interface DrawGuessHostSecret {
  roundIndex: number;
  secretWord: string | null;
  secretBankName: string | null;
  choices: DrawWordChoice[];
}

export interface DrawGuessFeedMessage {
  uid: string;
  name?: string;
  text: string;
  at: number;
  kind?: 'guess' | 'system' | 'solved' | 'close';
  /** Optional target player ID so 'close' hints only display to that player */
  targetUid?: string;
}

export const DRAW_CANVAS_WIDTH = 800;
export const DRAW_CANVAS_HEIGHT = 520;
export const DRAW_HOST_KEY = '__host_draw__';
