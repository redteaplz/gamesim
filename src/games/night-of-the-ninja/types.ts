export type NinjaHouse = 'lotus' | 'crane' | 'ronin';

export interface HouseCard {
  id: string;
  house: NinjaHouse;
  /** 1 is highest rank (beats 2, 3, ...). Ronin uses 99 for display/sorting. */
  rank: number;
  label: string;
}

export type NinjaPhaseKind =
  | 'spy'
  | 'mystic'
  | 'trickster'
  | 'blind_assassin'
  | 'shinobi';

export type NinjaCardType =
  | 'spy'
  | 'mystic'
  | 'shapeshifter'
  | 'gravedigger'
  | 'troublemaker'
  | 'spirit_merchant'
  | 'thief'
  | 'judge'
  | 'blind_assassin'
  | 'shinobi'
  | 'mirror_monk'
  | 'martyr'
  | 'mastermind';

export type NinjaCardTiming = NinjaPhaseKind | 'react' | 'reveal';

export interface NinjaCardDef {
  type: NinjaCardType;
  name: string;
  shortDesc: string;
  timing: NinjaCardTiming;
  priority: number; // 1..6 (0 for react/reveal)
  emoji: string;
  accent: string;
}

export interface NinjaCardInstance {
  id: string;
  type: NinjaCardType;
  priority: number;
  timing: NinjaCardTiming;
}

export interface NinjaSettings {
  /** Target honor points to win (default 10) */
  targetScore: 8 | 10 | 12;
  /** Seconds allowed for draft / call / resolve actions */
  actionTimeSec: 15 | 25 | 35;
  /** Automatically advance to next round after reveal banner */
  autoNextRound: boolean;
}

export type NinjaGamePhase =
  | 'draft_1'
  | 'draft_2'
  | 'phase_call'
  | 'phase_resolve'
  | 'react_window'
  | 'round_reveal'
  | 'finished';

export interface QueuedNinjaPlay {
  playerId: string;
  card: NinjaCardInstance;
  resolved: boolean;
  /** Step sub-state for multi-step cards (e.g. shinobi peek->kill, shapeshifter peek->swap) */
  step?: 'pick_target' | 'decide' | 'pick_discard';
  peekTargetIds?: string[];
}

export interface PendingKill {
  attackerId: string;
  targetId: string;
  sourceLabel: string;
  /** Which react cards the target currently holds */
  availableReacts: NinjaCardInstance[];
  expiresAt: number;
}

export interface NinjaSpeechBubble {
  id: string;
  text: string;
  tone: 'lotus' | 'crane' | 'neutral' | 'warn';
  at: number;
}

export interface NinjaPlayerPublic {
  id: string;
  name: string;
  color?: string;
  hat?: string | null;
  isBot?: boolean;
  alive: boolean;
  /** Revealed only if flipped by Judge/Thief/Troublemaker, round_reveal, or finished */
  revealedHouse: HouseCard | null;
  /** Public card count remaining in hand */
  handCount: number;
  /** Public count of Honor tokens (values remain hidden until finished!) */
  tokenCount: number;
  /** Revealed only when phase === 'finished' */
  finalScore?: number | null;
  finalTokens?: number[] | null;
  /** Cards played face-up during the current Night */
  playedCards: NinjaCardInstance[];
  /** Whether player locked their choice in draft or phase_call */
  hasSubmitted: boolean;
  speech: NinjaSpeechBubble | null;
  /** Set true if holding Mastermind and revealed alive at end of round */
  revealedMastermind?: boolean;
}

export interface NinjaLogItem {
  id: string;
  round: number;
  text: string;
  tone: 'info' | 'kill' | 'reveal' | 'trick' | 'win';
  at: number;
}

export interface NinjaPhaseActionItem {
  id: string;
  round: number;
  phase: NinjaPhaseKind;
  actorId: string;
  actorName: string;
  card: NinjaCardInstance;
  targetNames: string[];
  effectLabel: string;
  tone: 'info' | 'kill' | 'reveal' | 'trick';
  at: number;
}

export interface NinjaPhaseSummary {
  id: string;
  round: number;
  phase: NinjaPhaseKind;
  label: string;
  plays: Array<{
    playerId: string;
    playerName: string;
    card: NinjaCardInstance;
  }>;
  actions?: NinjaPhaseActionItem[];
  at: number;
}

export interface NinjaFxEvent {
  id: string;
  kind: 'kill' | 'swap_house' | 'swap_token' | 'steal_token' | 'reflect';
  title: string;
  subtitle: string;
  actorId?: string;
  targetIds: string[];
  swapNames?: [string, string];
  at: number;
}

/**
 * Public game state synced to rooms/$code/state.
 * ZERO unrevealed House identities, hand cards, or token values!
 */
export interface NinjaGameState {
  phase: NinjaGamePhase;
  round: number;
  targetScore: number;
  actionTimeSec: number;
  autoNextRound: boolean;
  /** Current sub-phase when inside phase_call / phase_resolve / react_window */
  nightPhase: NinjaPhaseKind | null;
  /** 0..4 index into NIGHT_PHASES */
  nightPhaseIndex: number;
  playerOrder: string[];
  players: Record<string, NinjaPlayerPublic>;
  /** Cards queued to resolve in priority order (1..6) for current nightPhase */
  playQueue: QueuedNinjaPlay[];
  activeQueueIdx: number;
  /** Set while waiting for Mirror Monk / Martyr decision */
  pendingKill: PendingKill | null;
  /** Most recent night phase card reveal summary so everyone sees who played what */
  lastPhaseSummary?: NinjaPhaseSummary | null;
  /** Most recent public visual FX cue (kill slash, card swap, token swap/steal, reflect) */
  lastFx?: NinjaFxEvent | null;
  /** Public discard pile count */
  discardCount: number;
  /** Last round winner summary */
  lastWinnerHouse: NinjaHouse | 'tie' | 'none' | null;
  lastWinReason: string | null;
  /** Final game winner player IDs (may tie) */
  winnerIds: string[];
  phaseEndsAt: number;
  logs: NinjaLogItem[];
  updatedAt: number;
}

export interface NinjaIntelNote {
  id: string;
  round: number;
  text: string;
  at: number;
}

export interface NinjaActivePrompt {
  kind:
    | 'shapeshifter_decide'
    | 'gravedigger_pick'
    | 'troublemaker_decide'
    | 'spirit_merchant_decide'
    | 'shinobi_decide';
  cardId: string;
  targetIds: string[];
  peekedHouses: Array<{ playerId: string; playerName: string; house: HouseCard }>;
  peekedTokenCount?: number;
  peekedTokenIndex?: number;
  peekedTokenValue?: number;
  discardOptions?: NinjaCardInstance[];
}

/**
 * Per-player private state synced to privateStates/$code/$uid.
 */
export interface NinjaPrivateState {
  uid: string;
  round: number;
  house: HouseCard;
  /** Draft pack offered during draft_1 / draft_2 */
  draftPack: NinjaCardInstance[];
  /** Cards already kept this round (playable during Night) */
  hand: NinjaCardInstance[];
  /** Secret honor token point values (2 / 3 / 4 each) */
  honorTokens: number[];
  totalScore: number;
  /** Private info gathered from Spy / Mystic / Shinobi / Tricksters */
  intelNotes: NinjaIntelNote[];
  /** Interactive follow-up decision for current acting card */
  activePrompt: NinjaActivePrompt | null;
  /** Optional quick alert toast */
  toast?: { id: string; text: string; at: number } | null;
}

/**
 * Host-only secret ledger synced to privateStates/$code/__host__.
 */
export interface NinjaHostSecret {
  houses: Record<string, HouseCard>;
  hands: Record<string, NinjaCardInstance[]>;
  draftPacks: Record<string, NinjaCardInstance[]>;
  /** Kept cards chosen during draft_1 / draft_2 before merging */
  draftKept: Record<string, NinjaCardInstance[]>;
  /** Draft pick submissions awaiting simultaneous pass */
  draftPicks: Record<string, string>;
  /** Phase call choices: uid -> array of card IDs to play (empty array = pass) */
  callChoices: Record<string, string[]>;
  /** Face-down discarded Ninja cards from draft_2 */
  discards: NinjaCardInstance[];
  /** Remaining shuffled Honor token bag (2/3/4 pts) */
  tokenBag: number[];
  /** Owned secret Honor tokens per player */
  tokensByPlayer: Record<string, number[]>;
}

export type NinjaActionType =
  | 'draft_pick'
  | 'phase_call'
  | 'resolve_target'
  | 'resolve_decision'
  | 'react_choice'
  | 'say'
  | 'next_round';

export interface NinjaActionPayload {
  uid: string;
  type: NinjaActionType;
  cardId?: string;
  cardIds?: string[];
  targetId?: string;
  targetIds?: string[];
  confirm?: boolean;
  text?: string;
  tone?: NinjaSpeechBubble['tone'];
  at?: number;
}
