import type { AppThemeId } from '../../platform/theme';
import type {
  FortuneEffect,
  GiftEffect,
  KickEvent,
  LobbyRoomMapId,
  PlayerPoseEffect,
  RoomPropId,
  SoupEffectId,
} from '../../platform/types';
import type { ChairDef } from '../../platform/roomGeometry';

export type StageMode = 'waiting' | 'picking' | 'question' | 'reveal';

export interface PixiPlayerSnapshot {
  id: string;
  name: string;
  color?: string;
  hat?: string | null;
  outfitId?: string | null;
  seed: string;
  online: boolean;
  isHost: boolean;
  isMe: boolean;
  targetX: number; // % 0..100
  targetY: number; // % 0..100
  moveDuration: number; // seconds
  arrivesAt: number; // ms epoch
  droppedAt: number; // ms epoch
  facing: 'left' | 'right';
  lookDir: { x: number; y: number } | null;
  sitting: boolean;
  compact: boolean;
  dancing: boolean;
  drinking: boolean;
  unwrapping: boolean;
  unwrapProgress: number; // 0..1 (recomputed smoothly inside engine too)
  unwrapStartAt?: number;
  unwrapUntil?: number;
  drinkStartAt?: number;
  drinkUntil?: number;
  isGlowing: boolean;
  isGiant: boolean;
  isDead: boolean;
  effectType: PlayerPoseEffect | null;
  effectStartAt?: number;
  effectUntil?: number;
  activeGiftEffect: GiftEffect | FortuneEffect | null;
  activeProp: RoomPropId | null;
  isOffline: boolean;
  seatId: number | null;
  /** Target chair ID immediately when player clicks a chair (not gated by arrived) */
  targetSeatId: number | null;
  /** In-game round reveal animation outcome */
  revealOutcome?: 'correct' | 'wrong' | 'penalty' | 'timeout' | null;
  /** Whether player has submitted an answer in the current question phase */
  hasAnswered?: boolean;
  /** Active stacked dream hotpot soup effects */
  soupEffects?: SoupEffectId[];
  /** Whether player is transformed into a cat from King Crab soup / shop effect */
  isCatForm?: boolean;
  /** Which cat breed to draw while transformed (tabby, calico, siamese) */
  catFormVariant?: 'tabby' | 'calico' | 'siamese';
  /** Synced hotpot soup sipping animation trigger timestamp */
  soupSipAt?: number | null;
  /** Whether soup sip triggers the 8-dream happy flower celebration */
  soupSipHappy?: boolean;
  /** Whether player has the 8-dream-ingredient Animal Crossing happy flower effect */
  isAcHappy?: boolean;
  /** Animated follower pet driven by active fortune buff/debuff or shop-equipped pet */
  petKind?: 'luck' | 'devil' | 'shiba' | 'kitty' | 'fox' | 'duck' | 'snowman' | 'ingot' | null;
  /** Equipped walking footprint / trail effect */
  trailKind?: 'snow_step' | 'star_dust' | 'paw_print' | 'petal_trail' | null;
  /** Currently carried hotpot ingredient or pet food ID */
  carryItemId?: string | null;
  /** Synced cheers clinking-glasses overhead animation timestamps */
  cheersStartAt?: number;
  cheersUntil?: number;
  /** Active 10s handheld plaza toy */
  heldToy?: 'bubble_machine' | 'sparkler' | 'balloon' | null;
  heldToyAt?: number | null;
  /** True while this player is actively inside a running game (renders VR headset for plaza spectators) */
  isInGame?: boolean;
  /** Consecutive correct-answer streak during Quick Quiz / Music Quiz (renders burning flame aura at 3+) */
  streak?: number;
}

export interface PixiKickSnapshot {
  event: KickEvent;
  startedAt: number;
}

export interface GardenPlotVisual {
  status: 'empty' | 'growing' | 'ready';
  progress: number; // 0..1
  cropId?: string | null;
}

export interface GardenFisherVisual {
  id: string;
  xPct: number;
  yPct: number;
  state: 'waiting' | 'bite';
}

export interface GardenVisualState {
  plots: GardenPlotVisual[];
  fishState: 'idle' | 'waiting' | 'bite';
  activeFishers?: GardenFisherVisual[];
  boxCooldownPct: number; // 0 = ready, >0..1 cooling down
}

export interface PixiStageSnapshot {
  theme: AppThemeId;
  openPlaza?: boolean;
  mapId?: LobbyRoomMapId;
  gardenState?: GardenVisualState;
  catSeed?: string;
  /** Synced cat chubbiness level: 0 (slim), 1 (3 cans), 2 (5 cans), 3 (7+ cans) */
  catFatLevel?: 0 | 1 | 2 | 3;
  stageMode: StageMode;
  isWaiting: boolean;
  isPlayingStage: boolean;
  hostStarting: boolean;
  tableTheme: 'default' | 'turntable';
  isTurntableSpinning: boolean;
  chairs: ChairDef[];
  occupiedChairIds: number[];
  myChairId: number | null;
  inviteChairPulse: boolean;
  activePropIds: RoomPropId[];
  wardrobeBusyByOther: boolean;
  /** Current selected game emoji rendered inside the arcade cabinet CRT screen */
  arcadeGameIcon?: string;
  players: PixiPlayerSnapshot[];
  activeKick: PixiKickSnapshot | null;
  currentUserId: string;
  hostId: string;
  /** Timestamp base offset (server-aligned clockNow - Date.now()) */
  clockOffsetMs: number;
}

export interface PlayerOverlayTransform {
  xPx: number;
  yPx: number;
  headOffsetPx: number;
  footOffsetPx: number;
  zIndex: number;
  scale: number;
  visible: boolean;
  isDead: boolean;
  facing?: 'left' | 'right';
  isMoving?: boolean;
  walkBobPx?: number;
  walkTiltDeg?: number;
}

export interface CameraFrameState {
  camX: number;
  camY: number;
  worldW: number;
  worldH: number;
  viewW: number;
  viewH: number;
  zoom: number;
  minZoom: number;
  maxZoom: number;
  fitZoom: number;
  isExpanded: boolean;
}
