export const TAKE_FIVE_HOST_KEY = '__host__';

export type TakeFiveMode = 'single' | 'classic66';

export interface TakeFiveSettings {
  mode: TakeFiveMode;
  turnTimeSec: 20 | 30 | 45;
  targetPenalty: 33 | 66 | 100;
}

export type TakeFivePhase =
  | 'select'
  | 'choose_row'
  | 'resolve'
  | 'hand_end'
  | 'finished';

export interface TakeFivePublicPlayer {
  id: string;
  name: string;
  color: string;
  hat?: string;
  isBot?: boolean;
  /** Total accumulated bullheads across all hands (lower is better) */
  penalty: number;
  /** Bullheads gained during the current hand */
  handPenalty: number;
  /** Whether player locked in a secret card for this round */
  submitted: boolean;
  /** Most recently revealed card number */
  lastPlayedCard: number | null;
}

export interface TakeFiveRevealedPlay {
  uid: string;
  card: number;
  status: 'pending' | 'active' | 'done';
}

export interface TakeFiveResolveStep {
  id: string;
  uid: string;
  playerName: string;
  playerColor: string;
  card: number;
  bullheads: number;
  kind: 'place' | 'bust_6th' | 'choose_row';
  rowIndex: number;
  eatenCards: number[];
  eatenBullheads: number;
}

export interface TakeFiveHandSummary {
  handNumber: number;
  deltas: Record<string, number>;
  triggerPlayerIds: string[];
}

export interface TakeFiveGameState {
  phase: TakeFivePhase;
  handNumber: number;
  round: number;
  maxRounds: number;
  mode: TakeFiveMode;
  turnTimeSec: number;
  targetPenalty: number;
  phaseStartedAt: number;
  phaseDeadlineAt: number;
  /** Current authoritative 4 rows on table after host resolution */
  rows: number[][];
  /** Row snapshot right before the latest resolve animation began */
  preResolveRows: number[][];
  players: Record<string, TakeFivePublicPlayer>;
  playerOrder: string[];
  revealedPlays: TakeFiveRevealedPlay[];
  pendingChooserUid: string | null;
  pendingChooserCard: number | null;
  resolveAnimId: string | null;
  resolveSteps: TakeFiveResolveStep[];
  lastHandSummary: TakeFiveHandSummary | null;
  winnerIds: string[];
  /** True after host awards top-3 plaza points on game finish */
  rewardsGranted?: boolean;
  updatedAt: number;
}

export interface TakeFivePrivateState {
  hand: number[];
  selectedCard: number | null;
}

export interface TakeFiveHostSecret {
  hands: Record<string, number[]>;
  selected: Record<string, number>;
}
