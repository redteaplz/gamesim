export type TimeBombRole = 'defuser' | 'bomber';

export type TimeBombCardKind = 'safe' | 'defuse' | 'bomb';

export type TimeBombPhase =
  | 'claim'
  | 'playing'
  | 'reveal'
  | 'round_end'
  | 'finished';

export interface TimeBombSettings {
  /** Turn cut countdown in seconds (0 = unlimited) */
  turnTimeSec: 0 | 30 | 45 | 60;
  /** When true, 4p/7p pools leave 1 random role card hidden (classic uncertainty) */
  uncertainRolePool: boolean;
  /** Auto-advance to next round after reveal banner */
  autoNextRound: boolean;
  /** Optional quick claim phase seconds before round 1 cuts start (0 = cut immediately) */
  roundBriefSec: 0 | 8 | 12;
}

export interface TimeBombClaimBubble {
  id: string;
  text: string;
  tone: 'neutral' | 'defuse' | 'danger' | 'plea';
  at: number;
}

export interface TimeBombSlotPublic {
  /** Non-null slot index so Firebase RTDB preserves face-down slot objects */
  idx?: number;
  /** Always null while face-down; revealed card kind once cut! */
  revealed: TimeBombCardKind | null;
  cutBy: string | null;
  cutAt: number | null;
}

export interface TimeBombPlayerPublic {
  id: string;
  name: string;
  color?: string;
  hat?: string | null;
  isBot?: boolean;
  /** Face-down / revealed card slots placed in front of this player */
  slots: TimeBombSlotPublic[];
  claim: TimeBombClaimBubble | null;
  /** Only populated once phase === 'finished' */
  revealedRole?: TimeBombRole | null;
  stats: {
    cutsMade: number;
    defusesFound: number;
    hitBomb: boolean;
    timesCut: number;
  };
}

export interface TimeBombLastCut {
  cutterId: string;
  targetId: string;
  slotIndex: number;
  card: TimeBombCardKind;
  at: number;
}

export interface TimeBombHistoryItem {
  id: string;
  round: number;
  cutterName: string;
  targetName: string;
  card: TimeBombCardKind;
  at: number;
}

/**
 * Public state synced inside rooms/$code/state.
 * ZERO secret roles or face-down card contents are ever stored here!
 */
export interface TimeBombGameState {
  phase: TimeBombPhase;
  /** 1..4 */
  round: number;
  maxRounds: number;
  /** Number of cards dealt per player this round (5 -> 4 -> 3 -> 2) */
  cardsPerPlayer: number;
  /** Cuts performed in the current round (0..playerOrder.length) */
  cutsThisRound: number;
  /** Total cuts needed per round (= player count) */
  cutsPerRound: number;
  /** Total defuse wires found across all rounds */
  defuseFound: number;
  /** Total defuse wires needed for good team to win (= player count) */
  defuseTotal: number;
  /** Seat order around the circular table */
  playerOrder: string[];
  /** Current player holding the Wire Cutters (✂️) */
  activeCutterId: string;
  /** Public role pool hint (e.g. "從 3 藍 2 紅 中抽出 4 張") */
  rolePoolHint: string;
  turnTimeSec: number;
  autoNextRound: boolean;
  turnStartedAt: number;
  phaseEndsAt: number;
  players: Record<string, TimeBombPlayerPublic>;
  lastCut: TimeBombLastCut | null;
  history: TimeBombHistoryItem[];
  winnerTeam: TimeBombRole | null;
  winReason: 'defused' | 'bomb' | 'timeout' | null;
  /** Populated only on finished */
  unusedRole?: TimeBombRole | null;
  updatedAt: number;
}

export interface TimeBombHandSummary {
  defuse: number;
  safe: number;
  bomb: number;
}

/**
 * Private per-player state synced to privateStates/$code/$uid.
 * Only that player and the host can read it!
 */
export interface TimeBombPrivateState {
  uid: string;
  role: TimeBombRole;
  /** Summary of cards originally dealt to this player this round (positions stay hidden!) */
  handSummary: TimeBombHandSummary;
  /** Round number this summary belongs to */
  round: number;
}

/**
 * Host-only secret ledger synced to privateStates/$code/__host__.
 * Keeps uncut card identities & hidden roles strictly off the public RTDB node.
 */
export interface TimeBombHostSecret {
  roles: Record<string, TimeBombRole>;
  unusedRole: TimeBombRole | null;
  /** Exact shuffled card identity for every slot index per player in current round */
  hiddenHands: Record<string, TimeBombCardKind[]>;
}

export type TimeBombActionType = 'cut' | 'claim' | 'next_round' | 'auto_cut';

export interface TimeBombActionPayload {
  uid: string;
  type: TimeBombActionType;
  targetId?: string;
  slotIndex?: number;
  claimText?: string;
  claimTone?: TimeBombClaimBubble['tone'];
  at?: number;
}

export interface TimeBombClaimPreset {
  id: string;
  text: string;
  tone: TimeBombClaimBubble['tone'];
}
