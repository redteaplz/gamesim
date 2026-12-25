export type ShipRoomId =
  | 'lounge'
  | 'pool'
  | 'dining'
  | 'security'
  | 'cabins'
  | 'restroom'
  | 'bath';

export type ShipMapMode = 'auto' | '5' | '7';

export type WitnessMode = 'camera+witness' | 'camera';

export type NeedId =
  | 'hunger'
  | 'thirst'
  | 'energy'
  | 'fun'
  | 'bladder'
  | 'hygiene';

export type WeaponTier = 'light' | 'medium' | 'heavy' | 'utility';

export type WeaponId =
  | 'knife'
  | 'scissors'
  | 'razor'
  | 'candlestick'
  | 'cue'
  | 'mop'
  | 'pan'
  | 'champagne'
  | 'harpoon'
  | 'parasol'
  | 'baton'
  | 'taser'
  | 'wine'
  | 'plunger'
  | 'spray';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  emoji: string;
  tier: WeaponTier;
  /** Windup / expose duration in seconds before hit resolves */
  windupSec: number;
  /** Total attack cooldown in seconds */
  cooldownSec: number;
  /** Hit range in 100x100 room coordinates */
  range: number;
  /** Instant kill (true) or heavy slow/stun utility (false) */
  lethal: boolean;
  /** Optional slow/stun duration in seconds for non-lethal/medium weapons */
  stunSec?: number;
  /** Accent hex color for PixiJS drawing */
  color: number;
  rooms: ShipRoomId[];
}

export interface NeedDef {
  id: NeedId;
  label: string;
  emoji: string;
  /** Decay per minute */
  decayPerMin: number;
  /** Warning threshold */
  criticalThreshold: number;
  /** Duration in seconds to restore need while holding still at prop */
  restoreSec: number;
  debuffHint: string;
}

export interface ShipSettings {
  durationMin: 5 | 6 | 8 | 10;
  targetMoney: number;
  mapMode: ShipMapMode;
  witnessMode: WitnessMode;
  enableBots: boolean;
}

export interface ShipObstacle {
  id: string;
  x: number; // left %
  y: number; // top %
  w: number; // width %
  h: number; // height %
  blocksMove: boolean;
  blocksSight: boolean;
  kind: 'wall' | 'screen' | 'table' | 'pool' | 'glass' | 'curtain' | 'bed' | 'console';
  label?: string;
}

export interface ShipDoor {
  id: string;
  targetRoom: ShipRoomId;
  targetSpawnX: number;
  targetSpawnY: number;
  x: number; // center %
  y: number; // center %
  side: 'top' | 'bottom' | 'left' | 'right';
  label: string;
}

export interface ShipInteractable {
  id: string;
  label: string;
  emoji: string;
  x: number;
  y: number;
  standX: number;
  standY: number;
  facingRad: number;
  kind: 'need' | 'wardrobe';
  needId?: NeedId;
  /** Multiplier for need restore speed (e.g. pool leisure faster) */
  restoreMult?: number;
  /** When true, interacting narrows vision (e.g. sleeping in cabins) */
  sleepVision?: boolean;
}

export interface SearchSpotDef {
  id: string;
  label: string;
  x: number;
  y: number;
  weaponPool: WeaponId[];
}

export interface ShipCameraDef {
  id: string;
  x: number;
  y: number;
  dirRad: number;
  fovDeg: number;
  range: number;
}

export interface ShipRoomDef {
  id: ShipRoomId;
  name: string;
  shortName: string;
  icon: string;
  gridX: number; // 0..2 for minimap
  gridY: number; // 0..2 for minimap
  floorColor: number;
  floorStripeColor: number;
  wallColor: number;
  accentColor: string;
  hasCamera: boolean;
  isRespawnRoom?: boolean;
  isJailRoom?: boolean;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  obstacles: ShipObstacle[];
  doors: ShipDoor[];
  interactables: ShipInteractable[];
  searchSpots: SearchSpotDef[];
  cameras: ShipCameraDef[];
  spawnPoints: Array<{ x: number; y: number }>;
  jailSpot?: { x: number; y: number };
}

export interface NeedBaseline {
  value: number; // 0..100 at updatedAt
  updatedAt: number; // ms epoch
}

export interface ShipWaypoint {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startedAt: number;
  durationMs: number;
}

export interface ShipPendingAttack {
  weaponId: WeaponId;
  targetId: string | null;
  startedAt: number;
  resolvesAt: number;
  exposedUntil: number;
  originX: number;
  originY: number;
  dirRad: number;
}

export interface ShipActorState {
  id: string;
  name: string;
  isBot?: boolean;
  /** Authoritative in-game disguise appearance (ignores player editing players/$uid) */
  color: string;
  hat: string | null;
  disguiseVersion: number;
  /** Current room and position / waypoint */
  r: ShipRoomId;
  x: number;
  y: number;
  dir: number; // radians (0 = right, PI/2 = down)
  wp: ShipWaypoint | null;
  /** Lifecycle */
  alive: boolean;
  jailedUntil: number;
  respawnAt: number;
  protectedUntil: number;
  doorProtectedUntil: number;
  stunnedUntil: number;
  slowedUntil: number;
  /** Economy */
  money: number;
  kills: number;
  arrests: number;
  deaths: number;
  /** Cooldowns & active casts */
  attackCooldownUntil: number;
  lastAttackAt: number;
  lastDamagedBy?: string | null;
  lastDamagedAt?: number;
  pendingAttack: ShipPendingAttack | null;
  interacting: {
    id: string;
    kind: 'need' | 'wardrobe';
    needId?: NeedId;
    startedAt: number;
    completesAt: number;
    sleepVision?: boolean;
    /** Pending disguise choice while casting wardrobe */
    nextColor?: string;
    nextHat?: string | null;
  } | null;
  /** Last social wave visual cue */
  socialWave?: {
    at: number;
    text: string;
  } | null;
  /** Compact public weapon slot count (actual weapon hidden unless attacking!) */
  weaponCount: number;
  /** Lazy needs baselines */
  needs: Record<NeedId, NeedBaseline>;
}

export interface ShipQuarryIntel {
  quarryId: string;
  quarryName: string;
  lastColor: string;
  lastHat: string | null;
  lastRoom: ShipRoomId;
  lastSeenAt: number;
  via: 'initial' | 'camera' | 'social';
}

export interface ShipPrivateNotice {
  id: string;
  text: string;
  tone: 'info' | 'good' | 'warn' | 'danger';
  at: number;
}

export interface ShipPrivateState {
  uid: string;
  quarryId: string | null;
  quarryIntel: ShipQuarryIntel | null;
  /** Map of otherPlayerId -> disguiseVersion seen during social greet */
  knownPlayers: Record<string, number>;
  weapons: WeaponId[];
  activeWeaponIdx: number;
  socialCooldownUntil: number;
  lastKilledBy?: string | null;
  lastKilledByUnknown?: boolean;
  notice?: ShipPrivateNotice | null;
}

export interface ShipWorldSearchSlot {
  spotId: string;
  roomId: ShipRoomId;
  weaponId: WeaponId;
  availableAt: number; // 0 = ready now
}

export interface ShipPublicEvent {
  id: string;
  roomId: ShipRoomId;
  text: string;
  kind: 'scream' | 'arrest' | 'social' | 'info' | 'kill' | 'win';
  x?: number;
  y?: number;
  at: number;
}

export interface ShipGameState {
  phase: 'playing' | 'finished';
  mapMode: '5' | '7';
  activeRooms: ShipRoomId[];
  activeNeeds: NeedId[];
  witnessMode: WitnessMode;
  targetMoney: number;
  durationMin: number;
  startedAt: number;
  endsAt: number;
  winnerId: string | null;
  winReason: 'money' | 'time' | 'survivor' | null;
  /** Public room-level authoritative actors */
  actors: Record<string, ShipActorState>;
  /** Search spot respawn timers */
  searchSlots: Record<string, ShipWorldSearchSlot>;
  /** Last ~8 public ship events / sound cues */
  events: ShipPublicEvent[];
  /** Ring assignment stored only for host settlement (never shown in UI directly) */
  ringOrder?: string[];
  updatedAt: number;
}

export type ShipActionType =
  | 'move'
  | 'turn'
  | 'door'
  | 'interact'
  | 'cancel_interact'
  | 'disguise'
  | 'search'
  | 'select_weapon'
  | 'attack'
  | 'social';

export interface ShipActionPayload {
  uid: string;
  type: ShipActionType;
  at?: number;
  x?: number;
  y?: number;
  dir?: number;
  doorId?: string;
  interactId?: string;
  spotId?: string;
  weaponIdx?: number;
  targetId?: string | null;
  color?: string;
  hat?: string | null;
}

export interface ShipRoomSnapshot {
  room: ShipRoomDef;
  actors: ShipActorState[];
  events: ShipPublicEvent[];
  searchSlots: Record<string, ShipWorldSearchSlot>;
  privateState: ShipPrivateState | null;
  me: ShipActorState | null;
  now: number;
  highlightTargetId: string | null;
}
