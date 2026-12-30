export type WerewolfRoleId =
  | 'werewolf'
  | 'minion'
  | 'mason'
  | 'seer'
  | 'robber'
  | 'troublemaker'
  | 'drunk'
  | 'insomniac'
  | 'hunter'
  | 'tanner'
  | 'villager';

export type WerewolfTeam = 'village' | 'werewolf' | 'tanner';

export type WerewolfPhase = 'night' | 'day' | 'voting' | 'finished';

export interface WerewolfSettings {
  /** Night action window in seconds */
  nightTimeSec: 30 | 45 | 60;
  /** Day discussion window in seconds */
  discussionTimeSec: 120 | 180 | 240 | 300;
  /** Voting countdown in seconds */
  voteTimeSec: 20 | 30 | 45;
  /** Preset deck mode */
  presetId: 'standard' | 'chaos' | 'tanner' | 'custom';
  /** Custom role pool when presetId === 'custom' (length must equal playerCount + 3) */
  customRoles?: WerewolfRoleId[];
}

export interface WerewolfPlayerPublic {
  id: string;
  name: string;
  color?: string;
  hat?: string | null;
  isBot?: boolean;
  nightReady: boolean;
  voted: boolean;
  claimText: string | null;
  /** Only populated once phase === 'finished' */
  initialRole?: WerewolfRoleId | null;
  finalRole?: WerewolfRoleId | null;
  votedForId?: string | null;
  votesReceived?: number;
  eliminated?: boolean;
  isWinner?: boolean;
}

export interface WerewolfNightEvent {
  role: WerewolfRoleId;
  actorName: string;
  summary: string;
}

export interface WerewolfGameState {
  phase: WerewolfPhase;
  playerOrder: string[];
  /** Selected role pool list (length = playerCount + 3) shown publicly to all players */
  rolePool: WerewolfRoleId[];
  nightTimeSec: number;
  discussionTimeSec: number;
  voteTimeSec: number;
  phaseEndsAt: number;
  players: Record<string, WerewolfPlayerPublic>;
  /** Only populated once phase === 'finished' */
  centerCards?: [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId] | null;
  eliminatedIds?: string[];
  winnerTeam?: WerewolfTeam | 'no_wolf_village' | 'no_wolf_loss' | null;
  winTitle?: string | null;
  winReason?: string | null;
  nightEvents?: WerewolfNightEvent[];
  updatedAt: number;
}

export interface WerewolfNightAction {
  kind:
    | 'none'
    | 'wolf_peek_center'
    | 'seer_player'
    | 'seer_center'
    | 'robber_swap'
    | 'troublemaker_swap'
    | 'drunk_swap';
  targetPlayerId?: string;
  secondPlayerId?: string;
  centerIdx?: number;
  secondCenterIdx?: number;
}

export interface WerewolfPrivateState {
  initialRole: WerewolfRoleId;
  /** Teammates visible immediately at start of night (other wolves, minion's wolves, fellow masons) */
  knownPeers?: Array<{ id: string; name: string; role: WerewolfRoleId }>;
  /** True if this player is the ONLY werewolf among players (may peek 1 center card) */
  isLoneWolf?: boolean;
  /** Player's submitted night action (kept private) */
  actionSubmitted?: boolean;
  /** Result text shown privately (e.g. Seer peek, Robber new role, Insomniac final role) */
  nightResult?: string | null;
  /** New role seen after robbing/insomniac check */
  seenRole?: WerewolfRoleId | null;
}

export interface WerewolfHostSecret {
  initialRoles: Record<string, WerewolfRoleId>;
  centerCards: [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId];
  actions: Record<string, WerewolfNightAction>;
  votes: Record<string, string>;
}
