import type { AppThemeId } from './theme';

export type TransportMode = 'firebase' | 'local';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export type RoomPropId = 'wardrobe' | 'arcade' | 'coffee' | 'jukebox';

export type CoffeeEffect = 'glow' | 'giant' | 'dead';

export type GiftEffect = 'gift_snow' | 'gift_candy' | 'gift_star' | 'gift_coal';

export type FortuneEffect =
  | 'fortune_daji'
  | 'fortune_love'
  | 'fortune_lucky'
  | 'fortune_chill'
  | 'fortune_bad'
  | 'fortune_great_bad';

export interface NyBuffState {
  kind: 'good' | 'bad';
  label: string;
  until: number; // ms epoch
  petShowAt?: number; // ms epoch when follower pet should appear (after fortune result is viewed)
}

export type PlayerPoseEffect = CoffeeEffect | GiftEffect | FortuneEffect;

export type LobbyRoomMapId = 'plaza' | 'garden';

export interface HotpotDropRecord {
  i: string; // ingredient id
  t: number; // timestamp
}

export interface PlayerLobbyPose {
  x: number;
  y: number;
  c?: number | null; // synced chair index
  pr?: RoomPropId | null; // synced interactive prop id
  em?: string | null; // synced interaction emote
  ef?: PlayerPoseEffect | null; // synced coffee bar or christmas gift effect
  r?: LobbyRoomMapId | null; // synced New Year map ('plaza' | 'garden')
  carry?: string | null; // single carried hotpot ingredient id
  hp?: HotpotDropRecord | null; // latest hotpot drop by this player
  fish?: 'waiting' | 'bite' | null; // synced backyard pond fishing state
  t: number; // timestamp
}

export interface WardrobeLock {
  playerId: string;
  lockedAt: number;
}

export interface GardenPlotRecord {
  status: 'empty' | 'growing' | 'ready';
  cropId?: string | null;
  readyAt?: number | null;
  plantedBy?: string | null;
  harvestedBy?: string | null;
  t: number; // server-aligned ms timestamp
}

export interface GardenPlotActionResult {
  ok: boolean;
  reason?: 'occupied' | 'already_harvested' | 'not_ready' | 'missing';
  plot?: GardenPlotRecord | null;
  harvestedCropId?: string | null;
}

export interface KickEvent {
  id: string;
  targetId: string;
  targetName: string;
  targetColor?: string;
  targetHat?: string | null;
  targetX: number;
  targetY: number;
  hostX: number;
  hostY: number;
  byId: string;
  at: number;
}

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  avatar?: string;
  color?: string;
  hat?: string | null;
  isBot?: boolean;
}

export interface PlayerChatMessage {
  text: string;
  t: number; // timestamp
}

export type SoupEffectId =
  | 'chest_lobster'
  | 'wobble'
  | 'giant'
  | 'glow'
  | 'death_chance'
  | 'tentacles'
  | 'bounce'
  | 'cat_form'
  | 'ac_happy';

export type CatFormVariant = 'tabby' | 'calico' | 'siamese';

export interface SoupBuffState {
  effects: SoupEffectId[];
  until: number; // ms epoch
  dead?: boolean;
  t: number; // timestamp
  catVariant?: CatFormVariant;
  sipAt?: number | null;
  sipHappy?: boolean;
  happyUntil?: number | null;
}

export interface PlayerState extends PlayerProfile {
  score: number;
  online: boolean;
  ready: boolean;
  joinedAt: number;
  pos?: PlayerLobbyPose | null;
  chat?: PlayerChatMessage | null;
  // Game-specific stats (kept compact for RTDB free tier)
  correctCount: number;
  streak: number;
  maxStreak: number;
  totalResponseMs: number;
  // New Year open-plaza mini-economy fields (separate from host-only score)
  plazaPts?: number;
  nyBuff?: NyBuffState | null;
  nyOutfits?: string[];
  nyOutfit?: string | null;
  nyTrails?: string[];
  nyTrail?: string | null;
  nyPets?: string[];
  nyPet?: string | null;
  soupBuff?: SoupBuffState | null;
  /** Ephemeral 10-second handheld plaza toy (bubble_machine, sparkler, balloon) */
  toy?: 'bubble_machine' | 'sparkler' | 'balloon' | null;
  toyAt?: number | null;
}

export interface RoomMeta {
  code: string;
  hostId: string;
  gameId: string;
  maxPlayers: number;
  status: RoomStatus;
  createdAt: number;
  historyId?: string;
  /** When true, host disconnect closes the room for everyone instead of transferring host */
  strictHost?: boolean;
  /** When true, host is never transferred or room closed on temporary host disconnect (New Year theme) */
  preserveHost?: boolean;
  /** When true, host may spawn automated test bots inside this room (including online Firebase mode) */
  testRoom?: boolean;
  /** Optional per-room theme override (used when opening themed test rooms) */
  theme?: AppThemeId;
  wardrobeLock?: WardrobeLock | null;
  gardenPlots?: Record<string, GardenPlotRecord | null> | null;
  kickEvent?: KickEvent | null;
  /** When set in New Year mode, only these player IDs enter the active game while others remain in the plaza/garden */
  playingPlayerIds?: string[] | null;
  /** Map version of playingPlayerIds so RTDB security rules can distinguish spectators from active players */
  playingPlayerMap?: Record<string, boolean> | null;
  settings: Record<string, unknown>;
}

export interface GameHistoryPlayerRecord {
  id: string;
  name: string;
  isBot?: boolean;
  color?: string;
  hat?: string | null;
  joinedAt: number;
  score: number;
  correctCount: number;
  maxStreak: number;
}

export interface GameHistoryEntry {
  id: string;
  roomCode: string;
  gameId: string;
  hostId: string;
  hostName: string;
  maxPlayers: number;
  status: RoomStatus;
  createdAt: number;
  startedAt?: number | null;
  endedAt?: number | null;
  updatedAt: number;
  playerCount: number;
  players: Record<string, GameHistoryPlayerRecord>;
  settings: Record<string, unknown>;
  roundCountPlayed?: number | null;
}

export interface RoomData {
  meta: RoomMeta;
  players: Record<string, PlayerState>;
  state: Record<string, unknown> | null;
  actions: Record<string, Record<string, unknown>> | null;
  feed?: Record<string, Record<string, unknown>> | null;
}

export interface QuizSubmissionRecord {
  optionIndex: number;
  answeredAt: number;
}

export interface GameModuleMeta {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  minPlayers: number;
  maxPlayers: number;
  durationLabel: string;
  status: 'available' | 'coming_soon';
  beta?: boolean;
  accent: string;
}

export interface WardrobeLockResult {
  acquired: boolean;
  ownerId: string | null;
}

export interface RoomAdapter {
  readonly mode: TransportMode;
  ensureUser(profile?: Partial<PlayerProfile>): Promise<PlayerProfile>;
  getCurrentUser(): PlayerProfile | null;
  createRoom(
    gameId: string,
    profile: PlayerProfile,
    settings: Record<string, unknown>,
    maxPlayers?: number,
    options?: {
      strictHost?: boolean;
      fixedCode?: string;
      testRoom?: boolean;
      theme?: AppThemeId;
    }
  ): Promise<RoomData>;
  joinRoom(code: string, profile: PlayerProfile): Promise<RoomData>;
  leaveRoom(code: string, playerId: string): Promise<void>;
  deleteRoom?(code: string): Promise<void>;
  clearLocalPresence?(): void;
  subscribeRoom(
    code: string,
    onUpdate: (room: RoomData | null) => void
  ): () => void;
  subscribeConnection?(onChange: (connected: boolean) => void): () => void;
  patchRoom(code: string, updates: Record<string, unknown>): Promise<void>;
  updateMeta(code: string, patch: Partial<RoomMeta>): Promise<void>;
  updateSettings(code: string, settings: Record<string, unknown>): Promise<void>;
  updatePlayer(
    code: string,
    playerId: string,
    patch: Partial<PlayerState>
  ): Promise<void>;
  addBotPlayer?(code: string, bot: PlayerState): Promise<void>;
  removePlayer(code: string, playerId: string): Promise<void>;
  acquireWardrobeLock(
    code: string,
    playerId: string
  ): Promise<WardrobeLockResult>;
  releaseWardrobeLock(code: string, playerId: string): Promise<void>;
  runGardenPlotAction(
    code: string,
    plotIndex: number,
    action: 'plant' | 'water' | 'harvest',
    playerId: string,
    options?: { cropId?: string; growMs?: number; waterBoostMs?: number }
  ): Promise<GardenPlotActionResult>;
  claimHostIfOffline(
    code: string,
    playerId: string,
    expectedOfflineHostId: string
  ): Promise<boolean>;
  setGameState(code: string, state: Record<string, unknown> | null): Promise<void>;
  updateGameStateIfMatch(
    code: string,
    expectedRoundIndex: number,
    expectedPhase: string,
    nextState: Record<string, unknown>
  ): Promise<boolean>;
  submitAction(
    code: string,
    bucket: string,
    playerId: string,
    payload: Record<string, unknown>
  ): Promise<void>;
  submitFeedMessage(
    code: string,
    bucket: string,
    msgId: string,
    payload: Record<string, unknown>
  ): Promise<void>;
  submitQuizAnswer(
    code: string,
    bucket: string,
    playerId: string,
    optionIndex: number
  ): Promise<void>;
  loadQuizSubmissions(
    code: string,
    bucket: string
  ): Promise<Record<string, QuizSubmissionRecord>>;
  clearQuizSubmissions(code: string, bucket?: string): Promise<void>;
  clearActions(code: string, bucket?: string): Promise<void>;
  saveCustomQuiz(code: string, questions: unknown[]): Promise<void>;
  loadCustomQuiz<T = unknown>(code: string): Promise<T[] | null>;
  loadSharedQuestionBank?<T = unknown>(): Promise<T[] | null>;
  submitPrivateAction?(
    code: string,
    msgId: string,
    payload: Record<string, unknown>
  ): Promise<void>;
  subscribePrivateActions?(
    code: string,
    onUpdate: (actions: Record<string, Record<string, unknown>>) => void
  ): () => void;
  clearPrivateActions?(code: string, msgIds?: string[]): Promise<void>;
  setPrivateState?(
    code: string,
    playerId: string,
    state: Record<string, unknown> | null
  ): Promise<void>;
  patchPrivateStates?(
    code: string,
    updates: Record<string, Record<string, unknown> | null>
  ): Promise<void>;
  subscribePrivateState?(
    code: string,
    playerId: string,
    onUpdate: (state: Record<string, unknown> | null) => void
  ): () => void;
  clearRoomPrivateData?(code: string): Promise<void>;
  pushDrawStroke?(
    code: string,
    stroke: Record<string, unknown>
  ): Promise<void>;
  setDrawStrokes?(
    code: string,
    strokes: Record<string, Record<string, unknown>>
  ): Promise<void>;
  subscribeDrawStrokes?(
    code: string,
    onUpdate: (strokes: Record<string, Record<string, unknown>> | null) => void
  ): () => void;
  clearDrawStrokes?(code: string): Promise<void>;
  removeDrawStrokes?(code: string, strokeIds: string[]): Promise<void>;
  sendGameChatMessage?(
    code: string,
    bucket: string,
    msgId: string,
    payload: { uid: string; name: string; color?: string; text: string }
  ): Promise<void>;
  subscribeGameChat?(
    code: string,
    bucket: string,
    onUpdate: (messages: GameChatMessage[]) => void
  ): () => void;
  clearGameChat?(code: string, bucket?: string): Promise<void>;
  sendPlazaChatMessage?(
    code: string,
    msgId: string,
    payload: { uid: string; name: string; color?: string; text: string }
  ): Promise<void>;
  subscribePlazaChat?(
    code: string,
    onUpdate: (messages: GameChatMessage[], addedMessage: GameChatMessage | null) => void,
    limit?: number
  ): () => void;
  recordHistory?(entry: GameHistoryEntry): Promise<void>;
  updateHistory?(
    historyId: string,
    patch: Record<string, unknown>
  ): Promise<void>;
  upsertHistoryPlayer?(
    historyId: string,
    player: GameHistoryPlayerRecord
  ): Promise<void>;
  getServerNow(): number;
  getServerTimestamp(): unknown;
}

export interface GameChatMessage {
  id: string;
  uid: string;
  name: string;
  color?: string;
  text: string;
  at: number;
}
