import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Lock,
  MousePointerClick,
  Play,
  Share2,
} from 'lucide-react';
import type { QuizRoundResultItem } from '../games/quick-quiz/types';
import {
  buildWalkWaypoints,
  distance2D,
  estimateWalkWaitMs,
  generateChairs,
  pickPropInteractSpot,
  pushOutsideObstacles,
  resolveSeatAssignments,
  ROOM_PROPS,
  type ChairDef,
  type RoomPropDef,
} from '../platform/roomGeometry';
import type { AppThemeId } from '../platform/theme';
import type {
  CoffeeEffect,
  FortuneEffect,
  GardenPlotActionResult,
  GardenPlotRecord,
  GiftEffect,
  KickEvent,
  PlayerLobbyPose,
  PlayerPoseEffect,
  PlayerState,
  RoomPropId,
  SoupEffectId,
} from '../platform/types';
import { formatScore, sfx } from '../platform/utils';
import { RoomStageEngine } from '../stage/pixi/RoomStageEngine';
import type {
  GardenVisualState,
  PixiPlayerSnapshot,
  PixiStageSnapshot,
  PlayerOverlayTransform,
} from '../stage/pixi/types';
import {
  ChristmasWallLights,
  ChristmasWreath,
  GIFT_EFFECT_MS,
  GIFT_UNWRAP_MS,
  isGiftEffect,
  pickRandomGift,
} from './ChristmasDecor';
import {
  FORTUNE_COOLDOWN_MS,
  FORTUNE_DRAW_MS,
  FORTUNE_EFFECT_MS,
  FORTUNE_PET_DELAY_MS,
  formatCountdownParts,
  isFortuneEffect,
  NEWYEAR_2027_TAIWAN_MS,
  NewYearBannerEmblem,
  NewYearLanternGarland,
  NY_PET_ITEMS,
  NY_TRAIL_ITEMS,
  pickRandomBlessing,
  pickRandomFortune,
  type NyShopPetId,
  type NyTrailId,
} from './NewYearDecor';
import {
  NewYearGachaponModal,
  type GachaponReward,
} from './NewYearGachaponModal';
import {
  DREAM_INGREDIENT_COUNT,
  getIngredientById,
  getIngredientPoints,
  HotpotToastStack,
  IngredientIcon,
  NewYearGardenOverlay,
  NewYearHotpotCenter,
  type HotpotIngredientDef,
  type HotpotLogEntry,
} from './NewYearHotpot';
import { SpaceViewport } from './SpaceViewport';

export type StageMode = 'waiting' | 'picking' | 'question' | 'reveal';

interface LobbyRoomStageProps {
  roomCode: string;
  players: PlayerState[];
  maxPlayers: number;
  hostId: string;
  currentUserId: string;
  stageMode?: StageMode;
  hostStarting?: boolean;
  canAddBot?: boolean;
  onAddBot?: () => void;
  /** Strategy B: only called when the local player clicks floor, chair, or prop */
  onMovePose?: (pose: PlayerLobbyPose) => void;
  /** Called when local player clicks a chair (non-host sitting marks ready; clicking own chair stands up) */
  onChairClick?: (chair: ChairDef) => void;
  /** Optional server-aligned clock function for pose timestamps and animation catch-up */
  getNow?: () => number;
  /** Player currently locking the wardrobe (if any) */
  wardrobeLockOwner?: PlayerState | null;
  /** Called when local player clicks the wardrobe prop */
  onWardrobeClick?: (prop: RoomPropDef) => void;
  /** Called when local player clicks the arcade machine (opens game settings) */
  onArcadeClick?: (prop: RoomPropDef) => void;
  /** Called when the player cancels walking to wardrobe/arcade by clicking elsewhere */
  onCancelPendingProp?: () => void;
  /** Called when the host clicks another player in the waiting room (opens kick confirm modal) */
  onPlayerClick?: (player: PlayerState) => void;
  /** Latest synced kick event triggering the shooting-to-drumstick animation */
  kickEvent?: KickEvent | null;
  /** Number of non-host players who are ready (seated) */
  readyCount?: number;
  /** Total number of non-host players */
  totalReadyTarget?: number;
  /** Whether the host can press the central table START button */
  canStartGame?: boolean;
  /** Short reason why host cannot start yet (e.g., 需至少 2 位玩家) */
  startBlockedReason?: string | null;
  /** Called when the host clicks the central table START button */
  onStartGame?: () => void;
  // Integrated waiting-room share bar & exit door props
  gameIcon?: string;
  gameTitle?: string;
  codeCopied?: boolean;
  inviteCopied?: boolean;
  canNativeShare?: boolean;
  onCopyCode?: () => void;
  onCopyInviteUrl?: () => void;
  onNativeShare?: () => void;
  onLeaveClick?: () => void;
  // Game-in-progress props
  pickerId?: string | null;
  totalGuessers?: number;
  answeredPlayerIds?: string[];
  roundResults?: QuizRoundResultItem[] | null;
  remainingSec?: number;
  correctOptionLabel?: string;
  tableTheme?: 'default' | 'turntable';
  isTurntableSpinning?: boolean;
  turntableArtworkUrl?: string | null;
  // Integrated reveal next-round button on table
  nextActionLabel?: string | null;
  nextActionHighlight?: boolean;
  nextWaitingText?: string | null;
  onNextAction?: () => void;
  /** Active visual theme ('default' | 'christmas' | 'newyear') */
  theme?: AppThemeId;
  /** Player IDs currently inside an active game (shows VR headset on them for spectators) */
  playingPlayerIds?: string[] | null;
  // New Year open-plaza props
  isCurrentReady?: boolean;
  onToggleReady?: () => void;
  nyCountdownTargetAt?: number | null;
  onStartTrialCountdown?: () => void;
  onTriggerNewYearAction?: (action: 'firework' | 'cheers' | 'hotpot' | 'fortune') => void;
  gardenPlots?: Record<string, GardenPlotRecord | null> | null;
  hotpotFeed?: Record<string, Record<string, unknown>> | null;
  catFeed?: Record<string, Record<string, unknown>> | null;
  onGardenPlotAction?: (
    plotIndex: number,
    action: 'plant' | 'water' | 'harvest',
    options?: { cropId?: string; growMs?: number; waterBoostMs?: number }
  ) => Promise<GardenPlotActionResult>;
  onUpdatePlazaPlayer?: (
    patch: Partial<PlayerState>,
    opts?: {
      plazaPtsDelta?: number;
      addOutfitId?: string;
      addTrailId?: string;
      addPetId?: string;
    }
  ) => void;
  onSubmitHotpotDrop?: (
    ingredientId: string,
    pts: number,
    pose: PlayerLobbyPose
  ) => void;
  onLogCatAction?: (action: 'feed' | 'wand') => void;
}

interface LocalVisualState {
  x: number;
  y: number;
  facing: 'left' | 'right';
  moveDuration: number;
  arrivesAt: number;
  droppedAt: number;
  greeting?: string;
  lastPoseTs: number;
  glowStartAt?: number;
  glowUntil?: number;
  drinkStartAt?: number;
  drinkUntil?: number;
  unwrapStartAt?: number;
  unwrapUntil?: number;
  cheersStartAt?: number;
  cheersUntil?: number;
  effectType?: PlayerPoseEffect | null;
  effectStartAt?: number;
  effectUntil?: number;
  effectPoseTs?: number;
  expiredEffectPoseTs?: number;
  respawnForTs?: number;
  chatText?: string;
  chatShownAt?: number;
  lastChatTs?: number;
}

const COFFEE_DRINK_MS = 1250;
const COFFEE_EFFECT_MS = 5000;
const CHAT_BUBBLE_MS = 4200;
const GREETINGS = ['嗨大家！', '空降報到！', '準備開玩！', '加入房間！', '哈囉～'];

function pickEmote(prop: RoomPropDef): string {
  return prop.emotes[Math.floor(Math.random() * prop.emotes.length)];
}

function deterministicFallbackSpot(playerId?: string): { x: number; y: number } {
  const safeId = typeof playerId === 'string' ? playerId : '';
  let hash = 0;
  for (let i = 0; i < safeId.length; i++) {
    hash = (hash * 31 + safeId.charCodeAt(i)) >>> 0;
  }
  const angle = ((hash % 360) * Math.PI) / 180;
  return pushOutsideObstacles(
    50 + Math.cos(angle) * 32,
    55 + Math.sin(angle) * 26
  );
}

export const LobbyRoomStage: React.FC<LobbyRoomStageProps> = ({
  roomCode,
  players,
  maxPlayers,
  hostId,
  currentUserId,
  stageMode = 'waiting',
  hostStarting = false,
  canAddBot,
  onAddBot,
  onMovePose,
  onChairClick,
  getNow,
  wardrobeLockOwner = null,
  onWardrobeClick,
  onArcadeClick,
  onCancelPendingProp,
  onPlayerClick,
  kickEvent = null,
  readyCount,
  totalReadyTarget,
  canStartGame = false,
  startBlockedReason = null,
  onStartGame,
  gameIcon,
  gameTitle,
  codeCopied = false,
  inviteCopied = false,
  canNativeShare = false,
  onCopyCode,
  onCopyInviteUrl,
  onNativeShare,
  onLeaveClick,
  pickerId = null,
  totalGuessers,
  answeredPlayerIds = [],
  roundResults = null,
  remainingSec,
  correctOptionLabel,
  tableTheme = 'default',
  isTurntableSpinning = false,
  turntableArtworkUrl = null,
  nextActionLabel = null,
  nextActionHighlight = false,
  nextWaitingText = null,
  onNextAction,
  theme = 'default',
  playingPlayerIds = null,
  isCurrentReady = false,
  onToggleReady,
  nyCountdownTargetAt = null,
  onStartTrialCountdown,
  onTriggerNewYearAction: _onTriggerNewYearAction,
  gardenPlots = null,
  hotpotFeed = null,
  catFeed = null,
  onGardenPlotAction,
  onUpdatePlazaPlayer,
  onSubmitHotpotDrop,
  onLogCatAction,
}) => {
  const isXmas = theme === 'christmas';
  const isNewYear = theme === 'newyear';
  const isWaiting = stageMode === 'waiting';
  const isPlayingStage = !isWaiting;
  const openPlaza = isNewYear && isWaiting;
  const playingIdSet = useMemo(
    () => (playingPlayerIds && playingPlayerIds.length > 0 ? new Set(playingPlayerIds) : null),
    [playingPlayerIds]
  );

  const [nyRemainMs, setNyRemainMs] = useState<number>(() =>
    Math.max(0, (nyCountdownTargetAt ?? NEWYEAR_2027_TAIWAN_MS) - Date.now())
  );
  const lastCelebratedTargetRef = useRef<number | null>(null);
  const seenFireworkPoseRef = useRef<Map<string, number>>(new Map());

  // New Year shared hotpot & backyard garden state
  const [localRoom, setLocalRoom] = useState<'plaza' | 'garden'>('plaza');
  const [hideOtherNames, setHideOtherNames] = useState(false);
  const localRoomRef = useRef<'plaza' | 'garden'>('plaza');
  useEffect(() => {
    localRoomRef.current = localRoom;
  }, [localRoom]);
  const [gardenState, setGardenState] = useState<GardenVisualState | undefined>(undefined);
  const [roomTransition, setRoomTransition] = useState<{
    target: 'plaza' | 'garden';
    phase: 'walking' | 'closing' | 'opening';
  } | null>(null);
  const roomTransitionTimerRef = useRef<number | null>(null);
  const pendingHotpotDropTimerRef = useRef<number | null>(null);
  const pendingCatTimerRef = useRef<number | null>(null);
  const pendingGachaponTimerRef = useRef<number | null>(null);
  const pendingFortuneWalkTimerRef = useRef<number | null>(null);
  const pendingFortuneRevealTimerRef = useRef<number | null>(null);
  const latestMeRef = useRef<PlayerState | undefined>(undefined);
  const [gardenWalkCancelTick, setGardenWalkCancelTick] = useState(0);
  const [hotpotSplashTick, setHotpotSplashTick] = useState(0);
  const seenHotpotIdsRef = useRef<Set<string>>(new Set());
  const seenCatPoseRef = useRef<Map<string, number>>(new Map());
  const seenDogPoseRef = useRef<Map<string, number>>(new Map());
  const seenChatBurstRef = useRef<Map<string, number>>(new Map());
  const cheersWindowRef = useRef<Map<string, number>>(new Map());
  const lastConfettiFeverAtRef = useRef<number>(0);
  const [petMenu, setPetMenu] = useState<{
    kind: 'cat' | 'dog';
    xPct: number;
    yPct: number;
  } | null>(null);
  const isReadyLockedRef = useRef(false);
  const initializedHotpotRef = useRef(false);
  const [gachaponOpen, setGachaponOpen] = useState(false);

  // Synced cat chubbiness derived from feed/cat log (3 -> lv1, 5 -> lv2, 7+ -> lv3; wand trims -1)
  const { catFeedScore, catFatLevel } = useMemo(() => {
    if (!catFeed || typeof catFeed !== 'object') {
      return { catFeedScore: 0, catFatLevel: 0 as 0 | 1 | 2 | 3 };
    }
    const entries = Object.values(catFeed)
      .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
      .sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
    let score = 0;
    for (const e of entries) {
      if (e.text === 'feed') score += 1;
      else if (e.text === 'wand') score = Math.max(0, score - 1);
    }
    const level: 0 | 1 | 2 | 3 =
      score >= 7 ? 3 : score >= 5 ? 2 : score >= 3 ? 1 : 0;
    return { catFeedScore: score, catFatLevel: level };
  }, [catFeed]);
  const catFatScoreRef = useRef(catFeedScore);
  useEffect(() => {
    catFatScoreRef.current = catFeedScore;
  }, [catFeedScore]);
  const [fortuneCooldownUntil, setFortuneCooldownUntil] = useState(0);
  const [plazaNotice, setPlazaNotice] = useState<string | null>(null);
  const plazaNoticeTimerRef = useRef<number | null>(null);

  const showPlazaNotice = (msg: string) => {
    setPlazaNotice(msg);
    if (plazaNoticeTimerRef.current !== null) {
      window.clearTimeout(plazaNoticeTimerRef.current);
    }
    plazaNoticeTimerRef.current = window.setTimeout(() => {
      setPlazaNotice(null);
      plazaNoticeTimerRef.current = null;
    }, 3200);
  };

  const cancelPendingHotpotDrop = () => {
    setPetMenu(null);
    if (pendingHotpotDropTimerRef.current !== null) {
      window.clearTimeout(pendingHotpotDropTimerRef.current);
      pendingHotpotDropTimerRef.current = null;
    }
    if (pendingCatTimerRef.current !== null) {
      window.clearTimeout(pendingCatTimerRef.current);
      pendingCatTimerRef.current = null;
    }
    if (pendingGachaponTimerRef.current !== null) {
      window.clearTimeout(pendingGachaponTimerRef.current);
      pendingGachaponTimerRef.current = null;
    }
    if (pendingFortuneWalkTimerRef.current !== null) {
      window.clearTimeout(pendingFortuneWalkTimerRef.current);
      pendingFortuneWalkTimerRef.current = null;
    }
    onCancelPendingProp?.();
  };

  const cancelPendingRoomSwitch = () => {
    if (roomTransitionTimerRef.current !== null) {
      window.clearTimeout(roomTransitionTimerRef.current);
      roomTransitionTimerRef.current = null;
    }
    setRoomTransition(null);
  };

  useEffect(() => {
    return () => {
      if (roomTransitionTimerRef.current !== null) {
        window.clearTimeout(roomTransitionTimerRef.current);
      }
      if (pendingHotpotDropTimerRef.current !== null) {
        window.clearTimeout(pendingHotpotDropTimerRef.current);
      }
      if (pendingCatTimerRef.current !== null) {
        window.clearTimeout(pendingCatTimerRef.current);
      }
      if (pendingGachaponTimerRef.current !== null) {
        window.clearTimeout(pendingGachaponTimerRef.current);
      }
      if (pendingFortuneWalkTimerRef.current !== null) {
        window.clearTimeout(pendingFortuneWalkTimerRef.current);
      }
      if (pendingFortuneRevealTimerRef.current !== null) {
        window.clearTimeout(pendingFortuneRevealTimerRef.current);
      }
      if (plazaNoticeTimerRef.current !== null) {
        window.clearTimeout(plazaNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!openPlaza && localRoom !== 'plaza') {
      setLocalRoom('plaza');
    }
  }, [openPlaza, localRoom]);

  const stageRef = useRef<HTMLDivElement>(null);
  const pixiHostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RoomStageEngine | null>(null);
  const nameplateRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const bubbleRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const carryRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const seenPlayerIdsRef = useRef<Set<string>>(new Set());
  const lastMoveSentAtRef = useRef<number>(0);
  const pendingPoseTimerRef = useRef<number | null>(null);
  const pendingPoseRef = useRef<PlayerLobbyPose | null>(null);
  const getNowRef = useRef<() => number>(getNow ?? Date.now);
  const livePoseStateRef = useRef<{
    isWaiting: boolean;
    hostStarting: boolean;
    isCurrentDead: boolean;
    onMovePose?: (pose: PlayerLobbyPose) => void;
  }>({
    isWaiting,
    hostStarting,
    isCurrentDead: false,
    onMovePose,
  });
  const playedDrinkPoseRef = useRef<Map<string, number>>(new Map());
  const playedUnwrapPoseRef = useRef<Map<string, number>>(new Map());
  const playedEffectPoseRef = useRef<Map<string, number>>(new Map());
  const seenKickIdsRef = useRef<Set<string>>(
    new Set(kickEvent?.id ? [kickEvent.id] : [])
  );
  const kickSfxPlayedRef = useRef<{ id: string; shoot: boolean; death: boolean }>({
    id: '',
    shoot: false,
    death: false,
  });

  const [visuals, setVisuals] = useState<Record<string, LocalVisualState>>({});
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [activeKick, setActiveKick] = useState<{
    event: KickEvent;
    startedAt: number;
  } | null>(null);
  const [kickElapsed, setKickElapsed] = useState(0);
  const [stageError, setStageError] = useState<string | null>(null);

  // Refs for latest interaction handlers called directly by PixiJS pointer events
  const handlersRef = useRef<{
    onFloorClick: (xPct: number, yPct: number) => void;
    onChairClick: (chair: ChairDef) => void;
    onPropClick: (prop: RoomPropDef) => void;
    onCatClick: (catXPct: number, catYPct: number) => void;
    onDogClick: (dogXPct: number, dogYPct: number) => void;
    onPlayerClick: (playerId: string) => void;
  }>({
    onFloorClick: () => {},
    onChairClick: () => {},
    onPropClick: () => {},
    onCatClick: () => {},
    onDogClick: () => {},
    onPlayerClick: () => {},
  });

  // Mount single PixiJS v8 engine with React 19 StrictMode-safe cleanup
  useEffect(() => {
    const hostEl = pixiHostRef.current;
    if (!hostEl) return;

    setStageError(null);
    const engine = new RoomStageEngine(hostEl, {
      onFloorClick: (xPct, yPct) => handlersRef.current.onFloorClick(xPct, yPct),
      onChairClick: (chair) => handlersRef.current.onChairClick(chair),
      onPropClick: (prop) => handlersRef.current.onPropClick(prop),
      onCatClick: (catXPct, catYPct) => handlersRef.current.onCatClick(catXPct, catYPct),
      onDogClick: (dogXPct, dogYPct) => handlersRef.current.onDogClick(dogXPct, dogYPct),
      onPlayerClick: (playerId) => handlersRef.current.onPlayerClick(playerId),
      onInitError: (msg) => setStageError(msg),
      onOverlayFrame: (transforms: Map<string, PlayerOverlayTransform>) => {
        for (const [id, t] of transforms) {
          const nameEl = nameplateRefs.current.get(id);
          if (nameEl) {
            nameEl.style.transform = `translate3d(${t.xPx.toFixed(1)}px, ${(
              t.yPx + t.footOffsetPx
            ).toFixed(1)}px, 0) translateX(-50%)`;
            nameEl.style.zIndex = String(t.zIndex + 100);
          }
          const bubbleEl = bubbleRefs.current.get(id);
          if (bubbleEl) {
            bubbleEl.style.transform = `translate3d(${t.xPx.toFixed(1)}px, ${(
              t.yPx - t.headOffsetPx
            ).toFixed(1)}px, 0) translate(-50%, -100%)`;
            bubbleEl.style.zIndex = String(t.zIndex + 200);
          }
          const carryEl = carryRefs.current.get(id);
          if (carryEl) {
            const s = Math.max(0.85, Math.min(1.25, t.scale));
            const yPx = t.yPx - t.headOffsetPx - 10 * s + (t.walkBobPx ?? 0);
            const tilt = t.walkTiltDeg ?? 0;
            const runScale = t.isMoving ? 1.08 : 1;
            carryEl.style.transform = `translate3d(${t.xPx.toFixed(1)}px, ${yPx.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${tilt.toFixed(1)}deg) scale(${runScale})`;
            carryEl.style.zIndex = String(t.zIndex + 120);
          }
        }
      },
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const chairs = useMemo(
    () => generateChairs(maxPlayers, isPlayingStage),
    [maxPlayers, isPlayingStage]
  );

  const answeredSet = useMemo(
    () => new Set(answeredPlayerIds),
    [answeredPlayerIds]
  );

  const resultMap = useMemo(() => {
    const map = new Map<string, QuizRoundResultItem>();
    roundResults?.forEach((r) => map.set(r.playerId, r));
    return map;
  }, [roundResults]);

  const sortedPlayers = useMemo(
    () =>
      [...players]
        .filter((p): p is PlayerState => Boolean(p && typeof p.id === 'string' && p.id))
        .sort((a, b) => {
          if ((a.joinedAt || 0) !== (b.joinedAt || 0)) {
            return (a.joinedAt || 0) - (b.joinedAt || 0);
          }
          return a.id.localeCompare(b.id);
        }),
    [players]
  );

  const playingSeatMap = useMemo(
    () => resolveSeatAssignments(sortedPlayers, maxPlayers),
    [sortedPlayers, maxPlayers]
  );

  const poseSignature = useMemo(
    () =>
      sortedPlayers
        .map(
          (p) =>
            `${p.id}:${p.pos?.x ?? ''},${p.pos?.y ?? ''},${p.pos?.c ?? ''},${p.pos?.pr ?? ''},${p.pos?.t ?? ''}`
        )
        .join('|'),
    [sortedPlayers]
  );

  const chatSignature = useMemo(
    () =>
      sortedPlayers
        .map((p) => `${p.id}:${p.chat?.t ?? ''}:${p.chat?.text ?? ''}`)
        .join('|'),
    [sortedPlayers]
  );

  // Derive synced hotpot state from room.feed/hotpot:
  // - Dropping a mine clears ALL collected dream ingredients strictly before it.
  // - Common ingredients track total count and per-ingredient counts (never clutter the log feed).
  const {
    hotpotAllDrops,
    collectedDreamIds,
    commonCount,
    commonCounts,
    specialLogs,
  } = useMemo(() => {
    const raw = hotpotFeed;
    const all: HotpotLogEntry[] = [];
    if (raw && typeof raw === 'object') {
      for (const [id, item] of Object.entries(raw)) {
        if (!item || typeof item !== 'object') continue;
        const ingId = typeof item.text === 'string' ? item.text : '';
        const ingredient = getIngredientById(ingId);
        if (!ingredient) continue;
        const at =
          typeof item.at === 'number' ? item.at : Number.MAX_SAFE_INTEGER;
        const playerName = typeof item.name === 'string' ? item.name : '旅人';
        all.push({ id, playerName, ingredient, at });
      }
      all.sort((a, b) => b.at - a.at);
    }
    const special = all.filter((entry) => entry.ingredient.tier !== 'common');
    const latestMine = special.find((entry) => entry.ingredient.tier === 'mine') ?? null;
    const cutoffAt = latestMine?.at ?? -1;
    let commons = 0;
    const commonMap: Record<string, number> = {};
    for (const entry of all) {
      if (entry.ingredient.tier === 'common' && entry.at > cutoffAt) {
        commons += 1;
        commonMap[entry.ingredient.id] = (commonMap[entry.ingredient.id] ?? 0) + 1;
      }
    }
    const dreamSet = new Set<string>();
    const keptSpecial: HotpotLogEntry[] = [];
    // Walk oldest-to-newest so only the FIRST drop of a dream ingredient after a mine reset counts in specialLogs
    for (let i = special.length - 1; i >= 0; i--) {
      const entry = special[i];
      if (entry.ingredient.tier === 'mine') {
        keptSpecial.push(entry);
      } else if (entry.at > cutoffAt) {
        if (!dreamSet.has(entry.ingredient.id)) {
          dreamSet.add(entry.ingredient.id);
          keptSpecial.push(entry);
        }
      } else {
        // Historical dream drops before the latest mine reset remain visible in history
        keptSpecial.push(entry);
      }
    }
    keptSpecial.reverse();
    return {
      hotpotAllDrops: all,
      collectedDreamIds: Array.from(dreamSet),
      commonCount: commons,
      commonCounts: commonMap,
      specialLogs: keptSpecial.slice(0, 20),
    };
  }, [hotpotFeed]);

  const [hotpotToasts, setHotpotToasts] = useState<HotpotLogEntry[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const t of timers.values()) window.clearTimeout(t);
      timers.clear();
    };
  }, []);

  // Trigger splash/toast/SFX/mine-broadcast/fireworks ONLY for drops arriving after initial room join
  useEffect(() => {
    if (!openPlaza) return;
    if (!initializedHotpotRef.current) {
      for (const entry of hotpotAllDrops) {
        seenHotpotIdsRef.current.add(entry.id);
      }
      initializedHotpotRef.current = true;
      return;
    }

    const newEntries: HotpotLogEntry[] = [];
    for (const entry of hotpotAllDrops) {
      if (seenHotpotIdsRef.current.has(entry.id)) continue;
      seenHotpotIdsRef.current.add(entry.id);
      newEntries.push(entry);
    }
    if (newEntries.length === 0) return;

    setHotpotSplashTick((n) => n + 1);

    // Show transient toast notifications that auto-dismiss after 4 seconds
    setHotpotToasts((prev) => [...newEntries, ...prev].slice(0, 3));
    for (const entry of newEntries) {
      const timer = window.setTimeout(() => {
        toastTimersRef.current.delete(entry.id);
        setHotpotToasts((prev) => prev.filter((item) => item.id !== entry.id));
      }, 4000);
      toastTimersRef.current.set(entry.id, timer);
    }

    const latestMine = newEntries.find((entry) => entry.ingredient.tier === 'mine');
    if (latestMine) {
      sfx.wrong();
      return;
    }

    const newDreamEntries = newEntries.filter(
      (entry) => entry.ingredient.tier === 'dream'
    );
    if (newDreamEntries.length > 0) {
      let bonusCount = 0;
      const storageKey = `gamesim_dream_bonus_${roomCode}`;
      let savedIds: string[] = [];
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) savedIds = JSON.parse(raw) as string[];
      } catch {
        savedIds = [];
      }
      const seenSet = new Set(savedIds);
      for (const entry of newDreamEntries) {
        if (!seenSet.has(entry.id)) {
          seenSet.add(entry.id);
          bonusCount += 1;
        }
      }
      if (bonusCount > 0) {
        try {
          const trimmed = Array.from(seenSet).slice(-120);
          window.localStorage.setItem(storageKey, JSON.stringify(trimmed));
        } catch {
          // ignore storage quota
        }
        onUpdatePlazaPlayer?.({}, { plazaPtsDelta: bonusCount * 20 });
      }
    }

    const hasNewUniqueDream = newEntries.some(
      (entry) =>
        entry.ingredient.tier === 'dream' &&
        specialLogs.some((logged) => logged.id === entry.id)
    );
    if (hasNewUniqueDream) {
      const sample = newDreamEntries[0];
      if (collectedDreamIds.length >= DREAM_INGREDIENT_COUNT) {
        sfx.newyearFanfare();
        if (localRoomRef.current === 'plaza') {
          engineRef.current?.emitFireworkShow();
        }
        showPlazaNotice('✨ 集齊全部 8 種夢幻食材！火鍋變身金色夢幻鍋！全員 +20 積分！');
      } else {
        if (localRoomRef.current === 'plaza') {
          sfx.firework();
          engineRef.current?.emitFireworkAt(50, 34);
        } else {
          sfx.powerup();
        }
        if (sample) {
          showPlazaNotice(
            `✨ ${sample.playerName} 投入夢幻食材「${sample.ingredient.name}」，全員獲得 +20 積分！`
          );
        }
      }
    } else if (newDreamEntries.length > 0 && newDreamEntries[0]) {
      sfx.powerup();
      showPlazaNotice(
        `✨ ${newDreamEntries[0].playerName} 投入夢幻食材「${newDreamEntries[0].ingredient.name}」，全員獲得 +20 積分！`
      );
    } else {
      sfx.hotpot();
    }
  }, [openPlaza, hotpotAllDrops, collectedDreamIds.length, specialLogs, roomCode, onUpdatePlazaPlayer]);

  const playersInGarden = useMemo(
    () =>
      openPlaza
        ? sortedPlayers.filter((p) => (p.pos?.r ?? 'plaza') === 'garden')
        : [],
    [openPlaza, sortedPlayers]
  );

  // Sync incoming player.pos & player.chat updates into local visual targets
  useEffect(() => {
    if (!isWaiting) return;
    const now = Date.now();
    const activeIds = new Set(sortedPlayers.map((p) => p.id));
    let anyNewDrop = false;
    let anyNewChat = false;

    for (const p of sortedPlayers) {
      if (!seenPlayerIdsRef.current.has(p.id)) {
        seenPlayerIdsRef.current.add(p.id);
        anyNewDrop = true;
      }
    }
    for (const oldId of Array.from(seenPlayerIdsRef.current)) {
      if (!activeIds.has(oldId)) {
        seenPlayerIdsRef.current.delete(oldId);
      }
    }
    if (anyNewDrop) {
      sfx.dropIn();
    }

    setVisuals((prev) => {
      const next: Record<string, LocalVisualState> = {};

      for (const p of sortedPlayers) {
        const chairIdx =
          typeof p.pos?.c === 'number' && p.pos.c >= 0 && p.pos.c < chairs.length
            ? p.pos.c
            : null;
        const propDef = p.pos?.pr
          ? ROOM_PROPS.find((rp) => rp.id === p.pos?.pr)
          : undefined;
        const fallback = deterministicFallbackSpot(p.id);

        const isScatterProp =
          propDef?.id === 'coffee' || propDef?.id === 'jukebox';
        const targetX =
          chairIdx !== null
            ? chairs[chairIdx].x
            : propDef
              ? isScatterProp && typeof p.pos?.x === 'number'
                ? p.pos.x
                : propDef.standX
              : typeof p.pos?.x === 'number'
                ? p.pos.x
                : fallback.x;
        const targetY =
          chairIdx !== null
            ? chairs[chairIdx].y - 1.5
            : propDef
              ? isScatterProp && typeof p.pos?.y === 'number'
                ? p.pos.y
                : propDef.standY
              : typeof p.pos?.y === 'number'
                ? p.pos.y
                : fallback.y;
        const poseTs = p.pos?.t ?? 0;
        const propFacing: 'left' | 'right' | null = propDef
          ? isScatterProp
            ? targetX >= propDef.x
              ? 'left'
              : 'right'
            : propDef.facing
          : null;

        const existing = prev[p.id];
        if (!existing) {
          next[p.id] = {
            x: targetX,
            y: targetY,
            facing: propFacing ?? (targetX < 50 ? 'right' : 'left'),
            moveDuration: 0.35,
            arrivesAt: now + 780,
            droppedAt: now,
            greeting: GREETINGS[Math.floor(Math.random() * GREETINGS.length)],
            lastPoseTs: poseTs,
            lastChatTs: p.chat?.t ?? 0,
          };
          continue;
        }

        const chatMsg = p.chat;
        const hasNewChat = Boolean(
          chatMsg &&
            chatMsg.text &&
            chatMsg.t &&
            chatMsg.t !== existing.lastChatTs
        );
        if (hasNewChat && p.id !== currentUserId) {
          anyNewChat = true;
        }
        const chatPatch: Partial<LocalVisualState> = hasNewChat
          ? {
              chatText: chatMsg!.text,
              chatShownAt: now,
              lastChatTs: chatMsg!.t,
            }
          : {};

        // Trigger PixiJS firework / cheers bursts & overhead clinking glasses from quick-chat messages
        let cheersStartAtPatch: number | undefined;
        let cheersUntilPatch: number | undefined;
        const recordCheersFever = (cheererId: string, burstX: number, burstY: number) => {
          cheersStartAtPatch = now;
          cheersUntilPatch = now + 2400;
          engineRef.current?.emitCheersAt(burstX, burstY);
          sfx.cheers();

          const windowMs = 6_000;
          cheersWindowRef.current.set(cheererId, now);
          for (const [uid, ts] of cheersWindowRef.current.entries()) {
            if (now - ts > windowMs) cheersWindowRef.current.delete(uid);
          }
          const activeCount = sortedPlayers.filter((pl) => pl.online !== false).length;
          const threshold =
            activeCount <= 1 ? 999 : Math.max(2, Math.min(3, Math.ceil(activeCount * 0.5)));
          if (
            cheersWindowRef.current.size >= threshold &&
            now - lastConfettiFeverAtRef.current > 8_000
          ) {
            lastConfettiFeverAtRef.current = now;
            cheersWindowRef.current.clear();
            engineRef.current?.emitConfettiRain();
            sfx.newyearFanfare();
            showPlazaNotice('🥂 全場同時乾杯狂歡！彩色紙花雨降臨～');
          }
        };

        const senderRoom: 'plaza' | 'garden' =
          openPlaza && p.pos?.r === 'garden' ? 'garden' : 'plaza';
        const isSameMap = !openPlaza || senderRoom === localRoomRef.current;

        if (hasNewChat && chatMsg?.t && seenChatBurstRef.current.get(p.id) !== chatMsg.t) {
          const text = chatMsg.text;
          const burstX = existing.x;
          const burstY = existing.y;
          if (
            text.startsWith('🎆') ||
            text.startsWith('🥂') ||
            text.startsWith('🏮') ||
            text.startsWith('🌸')
          ) {
            seenChatBurstRef.current.set(p.id, chatMsg.t);
            if (isSameMap) {
              if (text.startsWith('🎆')) {
                engineRef.current?.emitFireworkAt(burstX, Math.max(10, burstY - 28));
                sfx.firework();
              } else if (text.startsWith('🥂')) {
                recordCheersFever(p.id, burstX, burstY);
              } else if (text.startsWith('🏮')) {
                engineRef.current?.emitSkyLanternAt(burstX, burstY);
                sfx.powerup();
              } else if (text.startsWith('🌸')) {
                engineRef.current?.emitFlowerShowerAt(burstX, burstY);
                sfx.ready();
              }
            }
          }
        }

        const movedDist = distance2D(existing.x, existing.y, targetX, targetY);
        if (movedDist > 0.5 || poseTs !== existing.lastPoseTs) {
          // Compute curved arc path length matching RoomStageEngine's table-avoiding speed (skipped in openPlaza)
          const waypoints = movedDist > 0.5 ? buildWalkWaypoints(existing.x, existing.y, targetX, targetY, openPlaza) : [];
          let pathLen = 0;
          let px = existing.x;
          let py = existing.y;
          for (const wp of waypoints) {
            pathLen += distance2D(px, py, wp.x, wp.y);
            px = wp.x;
            py = wp.y;
          }
          const speed = p.id === hostId && hostStarting ? 44 : 31;
          const sitExtraSec = chairIdx !== null && movedDist > 0.5 ? 0.25 : 0;
          const rawDur =
            pathLen > 0.5
              ? Math.min(4.2, Math.max(0.28, pathLen / speed + sitExtraSec))
              : 0.2;
          let dur = rawDur;
          if (movedDist > 0.5 && poseTs > 0 && p.id !== currentUserId) {
            const elapsedMs = getNowRef.current() - poseTs;
            if (elapsedMs > 0 && elapsedMs <= 2000) {
              dur = Math.max(0.12, rawDur - elapsedMs / 1000);
            }
          }
          const nextArrivesAt = now + dur * 1000;
          const triggeredCoffee =
            !isNewYear && p.pos?.pr === 'coffee' && poseTs !== existing.lastPoseTs;
          const coffeeEffect: CoffeeEffect =
            p.pos?.ef === 'giant' || p.pos?.ef === 'dead' ? p.pos.ef : 'glow';
          const triggeredGift =
            p.pos?.pr === 'jukebox' &&
            poseTs !== existing.lastPoseTs &&
            (isGiftEffect(p.pos?.ef) || isFortuneEffect(p.pos?.ef));
          const giftEffect =
            isGiftEffect(p.pos?.ef) || isFortuneEffect(p.pos?.ef)
              ? p.pos.ef
              : null;

          // Synced PixiJS firework / cheers / cat / dog interactions from player emotes
          if (poseTs && seenFireworkPoseRef.current.get(p.id) !== poseTs) {
            const em = p.pos?.em ?? '';
            if (em.startsWith('🎆')) {
              seenFireworkPoseRef.current.set(p.id, poseTs);
              if (isSameMap) {
                engineRef.current?.emitFireworkAt(targetX, Math.max(10, targetY - 26));
                sfx.firework();
              }
            } else if (em.startsWith('🥂')) {
              seenFireworkPoseRef.current.set(p.id, poseTs);
              if (isSameMap) {
                recordCheersFever(p.id, targetX, targetY);
              }
            } else if (em.startsWith('🍲')) {
              seenFireworkPoseRef.current.set(p.id, poseTs);
              if (isSameMap) {
                sfx.hotpot();
              }
            } else if (em.startsWith('🐱') && p.id !== currentUserId && seenCatPoseRef.current.get(p.id) !== poseTs) {
              seenCatPoseRef.current.set(p.id, poseTs);
              if (isSameMap) {
                if (em.includes('逗貓棒')) {
                  engineRef.current?.triggerCatWand();
                } else if (em.includes('貓抓板')) {
                  engineRef.current?.triggerCatScratch();
                } else if (em.includes('鯛魚') || em.includes('送了你')) {
                  engineRef.current?.triggerCatFeed('sea_bream');
                } else if (em.includes('罐頭') || em.includes('飼料')) {
                  engineRef.current?.triggerCatFeed('cat_food');
                } else {
                  engineRef.current?.triggerCatInteract();
                }
              }
            } else if (em.startsWith('🐶') && p.id !== currentUserId && seenDogPoseRef.current.get(p.id) !== poseTs) {
              seenDogPoseRef.current.set(p.id, poseTs);
              if (isSameMap) {
                if (em.includes('飛盤')) {
                  engineRef.current?.triggerDogPlay('frisbee');
                } else if (em.includes('球')) {
                  engineRef.current?.triggerDogPlay('ball');
                } else if (em.includes('溫體牛肉') || em.includes('送了你')) {
                  engineRef.current?.triggerDogFeed('fresh_beef');
                } else if (em.includes('狗骨頭') || em.includes('狗飼料')) {
                  engineRef.current?.triggerDogFeed('dog_food');
                } else {
                  engineRef.current?.triggerDogInteract();
                }
              }
            }
          }
          const hasActiveTimedEffect =
            existing.effectType !== null &&
            existing.effectType !== undefined &&
            existing.effectStartAt !== undefined &&
            existing.effectUntil !== undefined &&
            now >= existing.effectStartAt &&
            now < existing.effectUntil;

          next[p.id] = {
            ...existing,
            x: targetX,
            y: targetY,
            facing:
              propFacing ??
              (movedDist > 0.5
                ? targetX >= existing.x
                  ? 'right'
                  : 'left'
                : chairIdx !== null
                  ? targetX < 50
                    ? 'right'
                    : 'left'
                  : existing.facing),
            moveDuration: dur,
            arrivesAt: nextArrivesAt,
            lastPoseTs: poseTs,
            ...chatPatch,
            ...(cheersUntilPatch !== undefined
              ? { cheersStartAt: cheersStartAtPatch, cheersUntil: cheersUntilPatch }
              : {}),
            ...(triggeredCoffee
              ? {
                  unwrapStartAt: undefined,
                  unwrapUntil: undefined,
                  drinkStartAt: nextArrivesAt - 60,
                  drinkUntil: nextArrivesAt + COFFEE_DRINK_MS,
                  glowStartAt:
                    coffeeEffect === 'glow'
                      ? nextArrivesAt + COFFEE_DRINK_MS
                      : undefined,
                  glowUntil:
                    coffeeEffect === 'glow'
                      ? nextArrivesAt + COFFEE_DRINK_MS + COFFEE_EFFECT_MS
                      : undefined,
                  effectType: coffeeEffect,
                  effectStartAt: nextArrivesAt + COFFEE_DRINK_MS,
                  effectUntil:
                    nextArrivesAt + COFFEE_DRINK_MS + COFFEE_EFFECT_MS,
                  effectPoseTs: poseTs,
                  expiredEffectPoseTs: undefined,
                  respawnForTs: coffeeEffect === 'dead' ? poseTs : undefined,
                }
              : triggeredGift && giftEffect
                ? {
                    drinkStartAt: undefined,
                    drinkUntil: undefined,
                    glowStartAt: undefined,
                    glowUntil: undefined,
                    unwrapStartAt: nextArrivesAt - 60,
                    unwrapUntil:
                      nextArrivesAt +
                      (isFortuneEffect(giftEffect) ? FORTUNE_DRAW_MS : GIFT_UNWRAP_MS),
                    effectType: giftEffect,
                    effectStartAt:
                      nextArrivesAt +
                      (isFortuneEffect(giftEffect) ? FORTUNE_DRAW_MS : GIFT_UNWRAP_MS),
                    effectUntil:
                      nextArrivesAt +
                      (isFortuneEffect(giftEffect)
                        ? FORTUNE_DRAW_MS + FORTUNE_EFFECT_MS
                        : GIFT_UNWRAP_MS + GIFT_EFFECT_MS),
                    effectPoseTs: poseTs,
                    expiredEffectPoseTs: undefined,
                    respawnForTs: undefined,
                  }
                : p.pos?.pr !== 'coffee'
                  ? hasActiveTimedEffect
                    ? {
                        drinkStartAt: undefined,
                        drinkUntil: undefined,
                        unwrapStartAt: undefined,
                        unwrapUntil: undefined,
                      }
                    : {
                        drinkStartAt: undefined,
                        drinkUntil: undefined,
                        unwrapStartAt: undefined,
                        unwrapUntil: undefined,
                        glowStartAt: undefined,
                        glowUntil: undefined,
                        effectType: null,
                        effectStartAt: undefined,
                        effectUntil: undefined,
                        effectPoseTs: undefined,
                        respawnForTs: undefined,
                      }
                  : {}),
          };
        } else if (hasNewChat || cheersUntilPatch !== undefined) {
          next[p.id] = {
            ...existing,
            ...chatPatch,
            ...(cheersUntilPatch !== undefined
              ? { cheersStartAt: cheersStartAtPatch, cheersUntil: cheersUntilPatch }
              : {}),
          };
        } else {
          next[p.id] = existing;
        }
      }

      return next;
    });
    if (anyNewChat) {
      sfx.click();
    }
    setClockNow(now);
  }, [
    isWaiting,
    openPlaza,
    poseSignature,
    chatSignature,
    chairs,
    hostId,
    hostStarting,
    sortedPlayers,
    currentUserId,
  ]);

  // Trigger coffee sip, gift unwrap & post-reveal SFX once per player+pose timestamp
  useEffect(() => {
    if (!isWaiting) return;
    for (const [id, v] of Object.entries(visuals)) {
      const ts = v.effectPoseTs;
      if (!ts) continue;

      if (
        !isNewYear &&
        v.drinkStartAt !== undefined &&
        v.drinkUntil !== undefined &&
        clockNow >= v.drinkStartAt &&
        clockNow < v.drinkUntil &&
        playedDrinkPoseRef.current.get(id) !== ts
      ) {
        playedDrinkPoseRef.current.set(id, ts);
        sfx.coffeeSip();
      }
      if (
        v.unwrapStartAt !== undefined &&
        v.unwrapUntil !== undefined &&
        clockNow >= v.unwrapStartAt &&
        clockNow < v.unwrapUntil &&
        playedUnwrapPoseRef.current.get(id) !== ts
      ) {
        playedUnwrapPoseRef.current.set(id, ts);
        sfx.giftUnwrap();
      }
      if (
        v.effectStartAt !== undefined &&
        v.effectUntil !== undefined &&
        clockNow >= v.effectStartAt &&
        clockNow < v.effectUntil &&
        playedEffectPoseRef.current.get(id) !== ts
      ) {
        playedEffectPoseRef.current.set(id, ts);
        if (v.effectType === 'giant') sfx.marioGrow();
        else if (v.effectType === 'dead') sfx.amongUsDeath();
        else if (v.effectType === 'glow') sfx.powerup();
        else if (v.effectType === 'gift_snow') sfx.giftSnow();
        else if (v.effectType === 'gift_candy') sfx.giftCandy();
        else if (v.effectType === 'gift_star') sfx.giftStar();
        else if (v.effectType === 'gift_coal') sfx.giftCoal();
        else if (v.effectType === 'fortune_daji') sfx.giftStar();
        else if (v.effectType === 'fortune_love') sfx.giftCandy();
        else if (v.effectType === 'fortune_lucky') sfx.powerup();
        else if (v.effectType === 'fortune_chill') sfx.coffeeSip();
        else if (v.effectType === 'fortune_bad') sfx.wrong();
        else if (v.effectType === 'fortune_great_bad') sfx.amongUsDeath();
      }
    }
  }, [isWaiting, visuals, clockNow]);

  // Real Taiwan time (UTC+8) 2026 -> 2027 countdown & host 10s trial fireworks trigger
  useEffect(() => {
    if (!isNewYear || !isWaiting) return;
    const targetMs = nyCountdownTargetAt ?? NEWYEAR_2027_TAIWAN_MS;
    const tick = () => {
      const nowMs = getNowRef.current();
      const remain = Math.max(0, targetMs - nowMs);
      setNyRemainMs(remain);
      if (remain <= 0 && lastCelebratedTargetRef.current !== targetMs) {
        // Trigger grand 10s fireworks show only if countdown expired recently (within 15s)
        if (nowMs - targetMs < 15000) {
          lastCelebratedTargetRef.current = targetMs;
          sfx.newyearFanfare();
          engineRef.current?.emitGrandFireworkShow(10_000);
        }
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => {
      window.clearInterval(timer);
    };
  }, [isNewYear, isWaiting, nyCountdownTargetAt]);

  // Low-frequency state clock (4Hz ONLY for bubble/countdown/respawn transitions; PixiJS runs at 60fps!)
  const hasActiveTransition = useMemo(
    () =>
      isWaiting &&
      (Object.values(visuals).some(
        (v) =>
          clockNow < v.arrivesAt + 120 ||
          (v.greeting && clockNow - v.droppedAt < 2700) ||
          (v.chatText &&
            v.chatShownAt !== undefined &&
            clockNow - v.chatShownAt < CHAT_BUBBLE_MS + 120) ||
          (v.drinkUntil !== undefined && clockNow < v.drinkUntil + 120) ||
          (v.unwrapUntil !== undefined && clockNow < v.unwrapUntil + 120) ||
          (v.glowUntil !== undefined && clockNow < v.glowUntil + 120) ||
          (v.cheersUntil !== undefined && clockNow < v.cheersUntil + 220) ||
          (v.effectUntil !== undefined && clockNow < v.effectUntil + 220)
      ) ||
        sortedPlayers.some(
          (p) =>
            (typeof p.nyBuff?.until === 'number' &&
              clockNow < p.nyBuff.until + 250) ||
            (typeof p.nyBuff?.petShowAt === 'number' &&
              clockNow < p.nyBuff.petShowAt + 250) ||
            (typeof p.soupBuff?.until === 'number' &&
              clockNow < p.soupBuff.until + 250)
        )),
    [isWaiting, visuals, clockNow, sortedPlayers]
  );

  useEffect(() => {
    if (!hasActiveTransition) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      setClockNow(now);
      setVisuals((prev) => {
        let changed = false;
        let respawnedAny = false;
        const next: Record<string, LocalVisualState> = { ...prev };
        for (const [id, v] of Object.entries(prev)) {
          if (
            v.effectType === 'dead' &&
            v.effectUntil !== undefined &&
            v.respawnForTs !== undefined &&
            now >= v.effectUntil
          ) {
            changed = true;
            respawnedAny = true;
            next[id] = {
              ...v,
              droppedAt: now,
              arrivesAt: now + 780,
              greeting: '🔄 復活歸隊！',
              drinkStartAt: undefined,
              drinkUntil: undefined,
              unwrapStartAt: undefined,
              unwrapUntil: undefined,
              glowStartAt: undefined,
              glowUntil: undefined,
              effectType: null,
              effectStartAt: undefined,
              effectUntil: undefined,
              expiredEffectPoseTs: v.effectPoseTs ?? v.lastPoseTs,
              respawnForTs: undefined,
            };
          } else if (
            v.effectType &&
            v.effectUntil !== undefined &&
            now >= v.effectUntil
          ) {
            changed = true;
            next[id] = {
              ...v,
              drinkStartAt: undefined,
              drinkUntil: undefined,
              unwrapStartAt: undefined,
              unwrapUntil: undefined,
              glowStartAt: undefined,
              glowUntil: undefined,
              effectType: null,
              effectStartAt: undefined,
              effectUntil: undefined,
              expiredEffectPoseTs: v.effectPoseTs ?? v.lastPoseTs,
            };
          }
        }
        if (respawnedAny) sfx.dropIn();
        return changed ? next : prev;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [hasActiveTransition]);

  // Kick event state machine (PixiJS renders blaster, laser, sparks, drumstick corpse at 60fps)
  useEffect(() => {
    if (!isWaiting) {
      setActiveKick(null);
      return;
    }
    if (!kickEvent?.id) return;
    if (seenKickIdsRef.current.has(kickEvent.id)) return;
    seenKickIdsRef.current.add(kickEvent.id);
    kickSfxPlayedRef.current = { id: kickEvent.id, shoot: false, death: false };
    setActiveKick({
      event: kickEvent,
      startedAt: Date.now(),
    });
    setKickElapsed(0);
  }, [isWaiting, kickEvent]);

  useEffect(() => {
    if (!activeKick) return;
    const KICK_TOTAL_MS = 3550;
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - activeKick.startedAt;
      setKickElapsed(elapsed);
      if (elapsed >= 240 && !kickSfxPlayedRef.current.shoot) {
        kickSfxPlayedRef.current.shoot = true;
        sfx.kickShoot();
      }
      if (elapsed >= 440 && !kickSfxPlayedRef.current.death) {
        kickSfxPlayedRef.current.death = true;
        sfx.amongUsDeath();
      }
      if (elapsed >= KICK_TOTAL_MS) {
        setActiveKick(null);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [activeKick]);

  const occupiedChairIds = useMemo(() => {
    const set = new Set<number>();
    if (isPlayingStage) {
      playingSeatMap.forEach((seatId) => set.add(seatId));
    } else {
      sortedPlayers.forEach((p) => {
        if (p.online === false) return;
        const c = p.pos?.c;
        if (typeof c === 'number' && c >= 0 && c < chairs.length) {
          set.add(c);
        }
      });
    }
    return set;
  }, [isPlayingStage, playingSeatMap, sortedPlayers, chairs.length]);

  const activePropIds = useMemo(() => {
    const set = new Set<RoomPropId>();
    sortedPlayers.forEach((p) => {
      const pr = p.pos?.pr;
      const vis = visuals[p.id];
      if (pr && vis && clockNow >= vis.arrivesAt - 80) {
        set.add(pr);
      }
    });
    return set;
  }, [sortedPlayers, visuals, clockNow]);

  const currentPlayer = sortedPlayers.find((p) => p.id === currentUserId);
  useEffect(() => {
    latestMeRef.current = currentPlayer;
  }, [currentPlayer]);
  const isCurrentHost = currentUserId === hostId;
  const isCurrentSeated =
    isWaiting &&
    typeof currentPlayer?.pos?.c === 'number' &&
    currentPlayer.pos.c >= 0 &&
    currentPlayer.pos.c < chairs.length;
  const isCurrentReadyNonHost =
    isWaiting &&
    Boolean(currentPlayer) &&
    !isCurrentHost &&
    Boolean(currentPlayer?.ready);
  const isReadyLocked = openPlaza && isCurrentReadyNonHost;
  useEffect(() => {
    isReadyLockedRef.current = isReadyLocked;
    if (isReadyLocked) {
      if (pendingPoseTimerRef.current !== null) {
        window.clearTimeout(pendingPoseTimerRef.current);
        pendingPoseTimerRef.current = null;
      }
      if (pendingHotpotDropTimerRef.current !== null) {
        window.clearTimeout(pendingHotpotDropTimerRef.current);
        pendingHotpotDropTimerRef.current = null;
      }
      if (pendingCatTimerRef.current !== null) {
        window.clearTimeout(pendingCatTimerRef.current);
        pendingCatTimerRef.current = null;
      }
      if (pendingGachaponTimerRef.current !== null) {
        window.clearTimeout(pendingGachaponTimerRef.current);
        pendingGachaponTimerRef.current = null;
      }
      if (pendingFortuneWalkTimerRef.current !== null) {
        window.clearTimeout(pendingFortuneWalkTimerRef.current);
        pendingFortuneWalkTimerRef.current = null;
      }
      if (roomTransitionTimerRef.current !== null) {
        window.clearTimeout(roomTransitionTimerRef.current);
        roomTransitionTimerRef.current = null;
      }
      setRoomTransition(null);
      setGachaponOpen(false);
      setPetMenu(null);
      setGardenWalkCancelTick((t) => t + 1);
      onCancelPendingProp?.();
    }
  }, [isReadyLocked, onCancelPendingProp]);

  const guardReadyLock = (): boolean => {
    if (!isReadyLockedRef.current) return false;
    sfx.wrong();
    showPlazaNotice('已準備完成，請先取消準備才能移動或互動');
    return true;
  };
  const myVisual = visuals[currentUserId];
  const isCurrentDead =
    isWaiting &&
    myVisual?.effectType === 'dead' &&
    myVisual.effectStartAt !== undefined &&
    myVisual.effectUntil !== undefined &&
    clockNow >= myVisual.effectStartAt &&
    clockNow < myVisual.effectUntil;

  const nonHostList = sortedPlayers.filter(
    (p) => p.id !== hostId && p.online !== false
  );
  const resolvedTotalReady = totalReadyTarget ?? nonHostList.length;
  const resolvedReadyCount =
    readyCount ?? nonHostList.filter((p) => p.ready).length;
  const allReadyDone =
    resolvedTotalReady > 0 && resolvedReadyCount >= resolvedTotalReady;

  const cancelPendingPose = () => {
    if (pendingPoseTimerRef.current !== null) {
      window.clearTimeout(pendingPoseTimerRef.current);
      pendingPoseTimerRef.current = null;
    }
    pendingPoseRef.current = null;
  };

  useEffect(() => {
    getNowRef.current = getNow ?? Date.now;
    livePoseStateRef.current = {
      isWaiting,
      hostStarting,
      isCurrentDead,
      onMovePose,
    };
    if (!isWaiting || hostStarting || isCurrentDead) {
      cancelPendingPose();
    }
  }, [getNow, isWaiting, hostStarting, isCurrentDead, onMovePose]);

  useEffect(() => {
    return () => cancelPendingPose();
  }, []);

  const emitThrottledPose = (pose: PlayerLobbyPose) => {
    if (!onMovePose) return;
    const nowLocal = Date.now();
    const elapsed = nowLocal - lastMoveSentAtRef.current;
    if (elapsed >= 450) {
      cancelPendingPose();
      lastMoveSentAtRef.current = nowLocal;
      onMovePose(pose);
      return;
    }
    pendingPoseRef.current = pose;
    if (pendingPoseTimerRef.current !== null) {
      window.clearTimeout(pendingPoseTimerRef.current);
    }
    pendingPoseTimerRef.current = window.setTimeout(() => {
      pendingPoseTimerRef.current = null;
      const queued = pendingPoseRef.current;
      pendingPoseRef.current = null;
      const live = livePoseStateRef.current;
      if (
        !queued ||
        !live.isWaiting ||
        live.hostStarting ||
        live.isCurrentDead ||
        !live.onMovePose
      ) {
        return;
      }
      lastMoveSentAtRef.current = Date.now();
      live.onMovePose({
        ...queued,
        t: getNowRef.current(),
      });
    }, 450 - elapsed);
  };

  const handleFloorMove = (rawX: number, rawY: number) => {
    if (!isWaiting || hostStarting || isCurrentDead || !onMovePose) return;
    if (guardReadyLock()) return;
    cancelPendingHotpotDrop();
    if (roomTransition?.phase === 'walking') {
      cancelPendingRoomSwitch();
    }
    const inGarden = openPlaza && localRoom === 'garden';
    if (inGarden) {
      setGardenWalkCancelTick((t) => t + 1);
    }
    const rawTarget = inGarden
      ? {
          x: Math.max(6, Math.min(94, rawX)),
          y: Math.max(24, Math.min(90, rawY)),
        }
      : pushOutsideObstacles(rawX, rawY, openPlaza);
    const target = {
      x: Math.round(rawTarget.x * 10) / 10,
      y: Math.round(rawTarget.y * 10) / 10,
    };
    const localNow = Date.now();
    engineRef.current?.emitClickPing(target.x, target.y);

    const pose: PlayerLobbyPose = {
      x: target.x,
      y: target.y,
      c: null,
      pr: null,
      em: null,
      ef: null,
      ...(openPlaza
        ? {
            r: localRoom,
            carry: currentPlayer?.pos?.carry ?? null,
            hp: currentPlayer?.pos?.hp ?? null,
          }
        : {}),
      t: getNowRef.current(),
    };
    if (isCurrentSeated || isCurrentReadyNonHost) {
      cancelPendingPose();
      lastMoveSentAtRef.current = localNow;
      onMovePose(pose);
      return;
    }
    emitThrottledPose(pose);
  };

  const handleChairInteract = (chair: ChairDef) => {
    if (!isWaiting || hostStarting || isCurrentDead) return;
    if (guardReadyLock()) return;
    cancelPendingPose();
    cancelPendingHotpotDrop();
    if (roomTransition?.phase === 'walking') {
      cancelPendingRoomSwitch();
    }
    const isMyChair = currentPlayer?.pos?.c === chair.id;
    if (occupiedChairIds.has(chair.id) && !isMyChair) return;
    if (onChairClick) {
      onChairClick(chair);
      return;
    }
    if (!onMovePose || isMyChair) return;
    sfx.click();
    lastMoveSentAtRef.current = Date.now();
    onMovePose({
      x: chair.x,
      y: Math.round((chair.y - 1.5) * 10) / 10,
      c: chair.id,
      pr: null,
      em: null,
      ef: null,
      t: getNowRef.current(),
    });
  };

  const handlePropInteract = (prop: RoomPropDef) => {
    if (!isWaiting || hostStarting) return;
    if (guardReadyLock()) return;
    cancelPendingPose();
    cancelPendingHotpotDrop();
    if (roomTransition?.phase === 'walking') {
      cancelPendingRoomSwitch();
    }
    if (prop.id === 'arcade') {
      onArcadeClick?.(prop);
      return;
    }
    if (isCurrentDead) return;
    if (prop.id === 'wardrobe') {
      onWardrobeClick?.(prop);
      return;
    }
    if (!onMovePose) return;

    let ef: PlayerPoseEffect | null = null;
    let em = pickEmote(prop);
    if (prop.id === 'jukebox') {
      if (isXmas) {
        const gift = pickRandomGift();
        ef = gift.id;
        em = gift.emote;
        sfx.click();
      } else if (isNewYear) {
        const nowClick = getNowRef.current();
        if (nowClick < fortuneCooldownUntil) {
          const remain = Math.max(1, Math.ceil((fortuneCooldownUntil - nowClick) / 1000));
          sfx.wrong();
          showPlazaNotice(`⏳ 抽籤冷卻中！請再等 ${remain} 秒`);
          return;
        }
        const targetSpot = pickPropInteractSpot(prop, sortedPlayers, currentUserId);
        const curX = currentPlayer?.pos?.x ?? targetSpot.x;
        const curY = currentPlayer?.pos?.y ?? targetSpot.y;
        const waitMs = estimateWalkWaitMs(curX, curY, targetSpot.x, targetSpot.y, {
          openPlaza,
          isSeated: isCurrentSeated,
        });

        // Start shaking the fortune box strictly AFTER walking up to it;
        // commit nyBuff/soupBuff strictly AFTER the shake finishes (no early spoilers!),
        // and delay follower pet spawn until after reading the result!
        const startFortuneShake = () => {
          const drawNow = getNowRef.current();
          if (drawNow < fortuneCooldownUntil) {
            const remain = Math.max(1, Math.ceil((fortuneCooldownUntil - drawNow) / 1000));
            sfx.wrong();
            showPlazaNotice(`⏳ 抽籤冷卻中！請再等 ${remain} 秒`);
            return;
          }
          const fortune = pickRandomFortune();
          const blessing = fortune.buffKind === null ? pickRandomBlessing() : null;
          const resultEmote = blessing ? `🧧 小吉！${blessing}` : fortune.emote;
          setFortuneCooldownUntil(drawNow + FORTUNE_COOLDOWN_MS);
          lastMoveSentAtRef.current = Date.now();

          const liveMe = latestMeRef.current;
          onMovePose({
            x: targetSpot.x,
            y: targetSpot.y,
            c: null,
            pr: prop.id,
            em: resultEmote,
            ef: fortune.id,
            r: liveMe?.pos?.r ?? 'plaza',
            carry: liveMe?.pos?.carry ?? null,
            hp: liveMe?.pos?.hp ?? null,
            t: drawNow,
          });
          sfx.click();

          if (pendingFortuneRevealTimerRef.current !== null) {
            window.clearTimeout(pendingFortuneRevealTimerRef.current);
          }
          pendingFortuneRevealTimerRef.current = window.setTimeout(() => {
            pendingFortuneRevealTimerRef.current = null;
            const revealNow = getNowRef.current();
            if (fortune.buffKind === 'death') {
              onUpdatePlazaPlayer?.({
                soupBuff: {
                  effects: [],
                  until: revealNow + 5_000,
                  dead: true,
                  t: revealNow,
                },
              });
              showPlazaNotice('💀 抽到大凶！當場陣亡，5 秒後復活！');
              return;
            }
            if (fortune.buffKind === 'good') {
              onUpdatePlazaPlayer?.({
                nyBuff: {
                  kind: 'good',
                  label: fortune.buffLabel,
                  until: revealNow + fortune.buffDurationMs,
                  petShowAt: revealNow + FORTUNE_PET_DELAY_MS,
                },
              });
              showPlazaNotice(`✨ 抽到大吉！${fortune.buffLabel}（60 秒，小福神即將降臨！）`);
            } else if (fortune.buffKind === 'bad') {
              onUpdatePlazaPlayer?.({
                nyBuff: {
                  kind: 'bad',
                  label: fortune.buffLabel,
                  until: revealNow + fortune.buffDurationMs,
                  petShowAt: revealNow + FORTUNE_PET_DELAY_MS,
                },
              });
              showPlazaNotice('😈 抽到小凶！小惡魔附身，水逆 Debuff 60 秒！');
            } else {
              onUpdatePlazaPlayer?.({ nyBuff: null });
              showPlazaNotice(`🧧 抽到小吉！${blessing ?? ''}`);
            }
          }, FORTUNE_DRAW_MS + 240);
        };

        if (waitMs === 0) {
          startFortuneShake();
          return;
        }

        // Neutral walk pose: no fortune result, no buff, no pet spoiler while walking!
        engineRef.current?.emitClickPing(targetSpot.x, targetSpot.y);
        showPlazaNotice('🚶 走去祈福籤筒抽籤...');
        lastMoveSentAtRef.current = Date.now();
        onMovePose({
          x: targetSpot.x,
          y: targetSpot.y,
          c: null,
          pr: prop.id,
          em: null,
          ef: null,
          r: currentPlayer?.pos?.r ?? 'plaza',
          carry: currentPlayer?.pos?.carry ?? null,
          hp: currentPlayer?.pos?.hp ?? null,
          t: nowClick,
        });
        pendingFortuneWalkTimerRef.current = window.setTimeout(() => {
          pendingFortuneWalkTimerRef.current = null;
          startFortuneShake();
        }, waitMs);
        return;
      } else {
        sfx.dance();
      }
    } else if (prop.id === 'coffee') {
      if (isNewYear) {
        const targetSpot = pickPropInteractSpot(prop, sortedPlayers, currentUserId);
        const curX = currentPlayer?.pos?.x ?? targetSpot.x;
        const curY = currentPlayer?.pos?.y ?? targetSpot.y;
        const waitMs = estimateWalkWaitMs(curX, curY, targetSpot.x, targetSpot.y, {
          openPlaza,
          isSeated: isCurrentSeated,
        });
        sfx.click();
        lastMoveSentAtRef.current = Date.now();
        onMovePose({
          x: targetSpot.x,
          y: targetSpot.y,
          c: null,
          pr: prop.id,
          em: '🎰 轉蛋中...',
          ef: null,
          r: currentPlayer?.pos?.r ?? 'plaza',
          carry: currentPlayer?.pos?.carry ?? null,
          hp: currentPlayer?.pos?.hp ?? null,
          t: getNowRef.current(),
        });
        if (waitMs === 0) {
          setGachaponOpen(true);
          return;
        }
        engineRef.current?.emitClickPing(targetSpot.x, targetSpot.y);
        showPlazaNotice('🚶 走去轉蛋機...');
        pendingGachaponTimerRef.current = window.setTimeout(() => {
          pendingGachaponTimerRef.current = null;
          if (localRoomRef.current !== 'plaza') return;
          setGachaponOpen(true);
        }, waitMs);
        return;
      } else {
        const roll = Math.random();
        if (roll < 0.05) {
          ef = 'giant';
          em = '🍄 變超大啦！！';
        } else if (roll < 0.1) {
          ef = 'dead';
          em = '💀 喝太濃倒地...';
        } else {
          ef = 'glow';
        }
        sfx.click();
      }
    } else {
      sfx.click();
    }

    const targetSpot =
      prop.id === 'coffee' || prop.id === 'jukebox'
        ? pickPropInteractSpot(prop, sortedPlayers, currentUserId)
        : { x: prop.standX, y: prop.standY };
    const pose: PlayerLobbyPose = {
      x: targetSpot.x,
      y: targetSpot.y,
      c: null,
      pr: prop.id,
      em,
      ef,
      t: getNowRef.current(),
    };
    if (
      isCurrentSeated ||
      isCurrentReadyNonHost ||
      prop.id === 'coffee' ||
      ((isXmas || isNewYear) && prop.id === 'jukebox')
    ) {
      lastMoveSentAtRef.current = Date.now();
      onMovePose(pose);
      return;
    }
    emitThrottledPose(pose);
  };

  const myCarriedIngredient = useMemo(
    () => (openPlaza ? getIngredientById(currentPlayer?.pos?.carry) : null),
    [openPlaza, currentPlayer?.pos?.carry]
  );

  const handleSwitchRoom = (nextRoom: 'plaza' | 'garden') => {
    if (!openPlaza || !isWaiting || hostStarting) return;
    if (guardReadyLock()) return;
    if (localRoom === nextRoom || roomTransition) return;

    // Walk all the way to the right-wall door first, then fade & switch maps
    const doorX = 90;
    const doorY = 25;
    const liveEnginePos = engineRef.current?.getPlayerPosition(currentUserId);
    const curX = liveEnginePos?.x ?? currentPlayer?.pos?.x ?? 50;
    const curY = liveEnginePos?.y ?? currentPlayer?.pos?.y ?? 62;
    const distFromDoor = Math.hypot(doorX - curX, doorY - curY);

    cancelPendingPose();
    cancelPendingHotpotDrop();
    if (roomTransitionTimerRef.current !== null) {
      window.clearTimeout(roomTransitionTimerRef.current);
      roomTransitionTimerRef.current = null;
    }

    sfx.click();
    setRoomTransition({ target: nextRoom, phase: 'walking' });

    const beginDoorFade = () => {
      setRoomTransition({ target: nextRoom, phase: 'closing' });
      roomTransitionTimerRef.current = window.setTimeout(() => {
        setLocalRoom(nextRoom);
        if (onMovePose) {
          const now = getNowRef.current();
          lastMoveSentAtRef.current = Date.now();
          const liveMe = latestMeRef.current;
          onMovePose({
            x: 88,
            y: 31,
            c: null,
            pr: null,
            em: null,
            ef: null,
            r: nextRoom,
            carry: liveMe?.pos?.carry ?? null,
            hp: liveMe?.pos?.hp ?? null,
            fish: null,
            t: now,
          });
        }
        setRoomTransition({ target: nextRoom, phase: 'opening' });
        roomTransitionTimerRef.current = window.setTimeout(() => {
          setRoomTransition(null);
          roomTransitionTimerRef.current = null;
        }, 260);
      }, 240);
    };

    if (distFromDoor <= 4.5 || !onMovePose) {
      roomTransitionTimerRef.current = window.setTimeout(beginDoorFade, 160);
      return;
    }

    engineRef.current?.emitClickPing(doorX, doorY);
    const now = getNowRef.current();
    lastMoveSentAtRef.current = Date.now();
    onMovePose({
      x: doorX,
      y: doorY,
      c: null,
      pr: null,
      em: null,
      ef: null,
      r: localRoom,
      carry: currentPlayer?.pos?.carry ?? null,
      hp: currentPlayer?.pos?.hp ?? null,
      fish: null,
      t: now,
    });

    // Wait until the actual rendered PixiJS character reaches the door (never switch early!)
    const walkStartedAt = Date.now();
    const maxWaitMs = Math.max(
      4500,
      estimateWalkWaitMs(curX, curY, doorX, doorY, { openPlaza: true, maxMs: 6500 }) + 1800
    );
    const checkArrival = () => {
      const pos = engineRef.current?.getPlayerPosition(currentUserId);
      const d = pos ? Math.hypot(doorX - pos.x, doorY - pos.y) : 0;
      const elapsed = Date.now() - walkStartedAt;
      if (d <= 4.5 || elapsed >= maxWaitMs) {
        beginDoorFade();
        return;
      }
      roomTransitionTimerRef.current = window.setTimeout(checkArrival, 80);
    };
    roomTransitionTimerRef.current = window.setTimeout(checkArrival, 120);
  };

  const handleAcquireIngredient = (
    ingredient: HotpotIngredientDef,
    pos?: { x: number; y: number }
  ) => {
    if (!openPlaza || !isWaiting || hostStarting || !onMovePose) return;
    if (guardReadyLock()) return;
    cancelPendingPose();
    const livePos = engineRef.current?.getPlayerPosition(currentUserId);
    const liveMe = latestMeRef.current;
    const now = getNowRef.current();
    lastMoveSentAtRef.current = Date.now();
    onMovePose({
      x: pos?.x ?? livePos?.x ?? liveMe?.pos?.x ?? 50,
      y: pos?.y ?? livePos?.y ?? liveMe?.pos?.y ?? 62,
      c: null,
      pr: null,
      em: null,
      ef: null,
      r: 'garden',
      carry: ingredient.id,
      hp: liveMe?.pos?.hp ?? null,
      fish: null,
      t: now,
    });
  };

  const handleDiscardIngredient = (standPos?: { x: number; y: number }) => {
    if (!openPlaza || !isWaiting || hostStarting || !myCarriedIngredient || !onMovePose) {
      return;
    }
    if (guardReadyLock()) return;
    cancelPendingPose();
    const livePos = engineRef.current?.getPlayerPosition(currentUserId);
    const liveMe = latestMeRef.current;
    const now = getNowRef.current();
    lastMoveSentAtRef.current = Date.now();
    onMovePose({
      x: standPos?.x ?? livePos?.x ?? liveMe?.pos?.x ?? 83,
      y: standPos?.y ?? livePos?.y ?? liveMe?.pos?.y ?? 65,
      c: null,
      pr: null,
      em: null,
      ef: null,
      r: 'garden',
      carry: null,
      hp: liveMe?.pos?.hp ?? null,
      t: now,
    });
  };

  const handleDropIngredient = () => {
    if (!openPlaza || !isWaiting || hostStarting || !myCarriedIngredient || !onMovePose) {
      return;
    }
    if (guardReadyLock()) return;
    cancelPendingPose();
    cancelPendingHotpotDrop();

    const potX = 50;
    const potY = 66;
    const liveEnginePos = engineRef.current?.getPlayerPosition(currentUserId);
    const curX = liveEnginePos?.x ?? currentPlayer?.pos?.x ?? potX;
    const curY = liveEnginePos?.y ?? currentPlayer?.pos?.y ?? potY;
    const distFromPot = Math.hypot(potX - curX, potY - curY);
    const ingredient = myCarriedIngredient;

    const commitDrop = () => {
      if (localRoomRef.current !== 'plaza' || isReadyLockedRef.current) return;
      const liveMe = latestMeRef.current;
      if ((liveMe?.pos?.carry ?? ingredient.id) !== ingredient.id) return;
      const pts = getIngredientPoints(ingredient);
      const alreadyInPot =
        ingredient.tier === 'dream' && collectedDreamIds.includes(ingredient.id);
      if (ingredient.tier === 'mine') {
        showPlazaNotice(`💣 慘啦！你丟進了地雷 ${ingredient.emoji} ${ingredient.name}，鍋底全部清空！`);
      } else if (alreadyInPot) {
        showPlazaNotice(`🍲 火鍋裡已經有 ${ingredient.emoji} ${ingredient.name} 了，改為獲得 +${pts} 積分！`);
      } else if (ingredient.tier === 'dream') {
        showPlazaNotice(`🌟 投入夢幻食材 ${ingredient.emoji} ${ingredient.name}，獲得 +${pts} 積分！`);
      } else {
        showPlazaNotice(`🍲 下鍋 ${ingredient.emoji} ${ingredient.name}，獲得 +${pts} 積分！`);
      }
      const now = getNowRef.current();
      lastMoveSentAtRef.current = Date.now();
      const potPose: PlayerLobbyPose = {
        x: potX,
        y: potY,
        c: null,
        pr: null,
        em: null,
        ef: null,
        r: 'plaza',
        carry: null,
        hp: { i: ingredient.id, t: now },
        t: now,
      };
      if (onSubmitHotpotDrop) {
        onSubmitHotpotDrop(ingredient.id, pts, potPose);
      } else {
        onUpdatePlazaPlayer?.({ pos: potPose }, { plazaPtsDelta: pts });
      }
    };

    if (distFromPot <= 6.5) {
      commitDrop();
      return;
    }

    engineRef.current?.emitClickPing(potX, potY);
    showPlazaNotice('🚶 走去火鍋旁下鍋...');
    const now = getNowRef.current();
    lastMoveSentAtRef.current = Date.now();
    onMovePose({
      x: potX,
      y: potY,
      c: null,
      pr: null,
      em: null,
      ef: null,
      r: 'plaza',
      carry: ingredient.id,
      hp: currentPlayer?.pos?.hp ?? null,
      t: now,
    });

    // Poll actual rendered PixiJS position so the character never drops ingredients before arriving
    const walkStartedAt = Date.now();
    const maxWaitMs = Math.max(
      4500,
      estimateWalkWaitMs(curX, curY, potX, potY, { openPlaza: true, maxMs: 6500 }) + 2200
    );
    const checkArrival = () => {
      if (localRoomRef.current !== 'plaza' || isReadyLockedRef.current) {
        pendingHotpotDropTimerRef.current = null;
        return;
      }
      const pos = engineRef.current?.getPlayerPosition(currentUserId);
      const d = pos ? Math.hypot(potX - pos.x, potY - pos.y) : Infinity;
      const elapsed = Date.now() - walkStartedAt;
      if (d <= 6.5) {
        pendingHotpotDropTimerRef.current = null;
        commitDrop();
        return;
      }
      if (elapsed >= maxWaitMs) {
        pendingHotpotDropTimerRef.current = null;
        if (d <= 12) {
          commitDrop();
        }
        return;
      }
      pendingHotpotDropTimerRef.current = window.setTimeout(checkArrival, 80);
    };
    pendingHotpotDropTimerRef.current = window.setTimeout(checkArrival, 120);
  };

  const handleRequestDropWalk = (onArrived: () => void) => {
    if (!openPlaza || !isWaiting || hostStarting || !myCarriedIngredient || !onMovePose) {
      return;
    }
    if (guardReadyLock()) return;
    cancelPendingPose();
    cancelPendingHotpotDrop();

    const potX = 50;
    const potY = 66;
    const liveEnginePos = engineRef.current?.getPlayerPosition(currentUserId);
    const curX = liveEnginePos?.x ?? currentPlayer?.pos?.x ?? potX;
    const curY = liveEnginePos?.y ?? currentPlayer?.pos?.y ?? potY;
    const distFromPot = Math.hypot(potX - curX, potY - curY);
    const ingredient = myCarriedIngredient;

    if (distFromPot <= 6.5) {
      onArrived();
      return;
    }

    engineRef.current?.emitClickPing(potX, potY);
    showPlazaNotice('🚶 走去火鍋旁下鍋...');
    const now = getNowRef.current();
    lastMoveSentAtRef.current = Date.now();
    onMovePose({
      x: potX,
      y: potY,
      c: null,
      pr: null,
      em: null,
      ef: null,
      r: 'plaza',
      carry: ingredient.id,
      hp: currentPlayer?.pos?.hp ?? null,
      t: now,
    });

    const walkStartedAt = Date.now();
    const maxWaitMs = Math.max(
      4500,
      estimateWalkWaitMs(curX, curY, potX, potY, { openPlaza: true, maxMs: 6500 }) + 2200
    );
    const checkArrival = () => {
      if (localRoomRef.current !== 'plaza' || isReadyLockedRef.current) {
        pendingHotpotDropTimerRef.current = null;
        return;
      }
      const liveMe = latestMeRef.current;
      if ((liveMe?.pos?.carry ?? ingredient.id) !== ingredient.id) {
        pendingHotpotDropTimerRef.current = null;
        return;
      }
      const pos = engineRef.current?.getPlayerPosition(currentUserId);
      const d = pos ? Math.hypot(potX - pos.x, potY - pos.y) : Infinity;
      const elapsed = Date.now() - walkStartedAt;
      if (d <= 6.5) {
        pendingHotpotDropTimerRef.current = null;
        onArrived();
        return;
      }
      if (elapsed >= maxWaitMs) {
        pendingHotpotDropTimerRef.current = null;
        if (d <= 12) {
          onArrived();
        }
        return;
      }
      pendingHotpotDropTimerRef.current = window.setTimeout(checkArrival, 80);
    };
    pendingHotpotDropTimerRef.current = window.setTimeout(checkArrival, 120);
  };

  const runCatFeed = (
    catXPct: number,
    catYPct: number,
    carriedAtClick: HotpotIngredientDef
  ) => {
    const liveEnginePos = engineRef.current?.getPlayerPosition(currentUserId);
    const curX = liveEnginePos?.x ?? currentPlayer?.pos?.x ?? 50;
    const curY = liveEnginePos?.y ?? currentPlayer?.pos?.y ?? 62;
    const side = curX <= catXPct ? -7 : 7;
    const spotX = Math.max(10, Math.min(90, catXPct + side));
    const spotY = Math.max(26, Math.min(88, catYPct + 2));
    const waitMs = estimateWalkWaitMs(curX, curY, spotX, spotY, { openPlaza: true });

    const performCatFeed = () => {
      if (localRoomRef.current !== 'plaza' || isReadyLockedRef.current) return;
      if (engineRef.current?.isPetsFighting()) {
        sfx.wrong();
        showPlazaNotice('💢 貓咪跟邊牧突然打起來了，先等牠們冷靜一下！');
        return;
      }
      const now = getNowRef.current();
      const liveMe = latestMeRef.current;
      const carriedNow = getIngredientById(liveMe?.pos?.carry) ?? carriedAtClick;
      if (carriedNow?.id === 'sea_bream' || carriedNow?.id === 'cat_food') {
        engineRef.current?.triggerCatFeed(carriedNow.id);
      } else {
        engineRef.current?.triggerCatInteract();
      }

      if (carriedNow?.id === 'sea_bream') {
        onLogCatAction?.('feed');
        const nextScore = catFatScoreRef.current + 1;
        const fatHint =
          nextScore === 7
            ? ' 圓滾滾到極點啦，快玩逗貓棒幫牠減肥！'
            : nextScore === 5
              ? ' 貓咪又變胖了一點～玩逗貓棒可減肥喔！'
              : nextScore === 3
                ? ' 貓咪吃太多開始發福啦！（玩逗貓棒可變瘦）'
                : '';
        if (!collectedDreamIds.includes('king_crab')) {
          const kingCrab = getIngredientById('king_crab');
          if (!kingCrab) return;
          sfx.newyearFanfare();
          lastMoveSentAtRef.current = Date.now();
          onMovePose?.({
            x: spotX,
            y: spotY,
            c: null,
            pr: null,
            em: '🐱 貓咪送了你一份食材！',
            ef: null,
            r: 'plaza',
            carry: kingCrab.id,
            hp: liveMe?.pos?.hp ?? null,
            t: now,
          });
          showPlazaNotice(`🐱 貓咪收下鯛魚，送了你食材 ${kingCrab.emoji} ${kingCrab.name}！${fatHint}`);
          return;
        }
        sfx.powerup();
        lastMoveSentAtRef.current = Date.now();
        onMovePose?.({
          x: spotX,
          y: spotY,
          c: null,
          pr: null,
          em: '🐱 貓咪開心地吃掉了鯛魚！',
          ef: null,
          r: 'plaza',
          carry: null,
          hp: liveMe?.pos?.hp ?? null,
          t: now,
        });
        showPlazaNotice(`🐱 貓咪呼嚕呼嚕～開心地吃掉了鯛魚！${fatHint}`);
        return;
      }

      if (carriedNow?.id === 'cat_food') {
        onLogCatAction?.('feed');
        const nextScore = catFatScoreRef.current + 1;
        const fatHint =
          nextScore === 7
            ? ' 圓滾滾到極點啦，快玩逗貓棒幫牠減肥！'
            : nextScore === 5
              ? ' 貓咪又變胖了一點～玩逗貓棒可減肥喔！'
              : nextScore === 3
                ? ' 貓咪吃太多開始發福啦！（玩逗貓棒可變瘦）'
                : '';
        sfx.powerup();
        lastMoveSentAtRef.current = Date.now();
        onMovePose?.({
          x: spotX,
          y: spotY,
          c: null,
          pr: null,
          em: '🐱 貓咪開心地吃掉了罐頭！',
          ef: null,
          r: 'plaza',
          carry: null,
          hp: liveMe?.pos?.hp ?? null,
          t: now,
        });
        showPlazaNotice(`🐱 貓咪呼嚕呼嚕～開心地把貓罐頭吃光光了！${fatHint}`);
      }
    };

    if (waitMs === 0) {
      performCatFeed();
      return;
    }

    engineRef.current?.emitClickPing(spotX, spotY);
    showPlazaNotice('🚶 走去找貓咪...');
    const now = getNowRef.current();
    lastMoveSentAtRef.current = Date.now();
    onMovePose?.({
      x: spotX,
      y: spotY,
      c: null,
      pr: null,
      em: null,
      ef: null,
      r: 'plaza',
      carry: carriedAtClick.id,
      hp: currentPlayer?.pos?.hp ?? null,
      t: now,
    });

    pendingCatTimerRef.current = window.setTimeout(() => {
      pendingCatTimerRef.current = null;
      performCatFeed();
    }, waitMs);
  };

  const handleCatClick = (catXPct: number, catYPct: number) => {
    if (!isWaiting || hostStarting || !onMovePose) return;
    if (guardReadyLock()) return;
    if (openPlaza && localRoom !== 'plaza') return;
    cancelPendingPose();
    cancelPendingHotpotDrop();
    if (roomTransition?.phase === 'walking') {
      cancelPendingRoomSwitch();
    }
    if (engineRef.current?.isPetsFighting()) {
      setPetMenu(null);
      sfx.wrong();
      showPlazaNotice('💢 貓咪跟邊牧正在打架中，先別靠近以免被波及！');
      return;
    }

    if (openPlaza && myCarriedIngredient && (myCarriedIngredient.id === 'sea_bream' || myCarriedIngredient.id === 'cat_food')) {
      runCatFeed(catXPct, catYPct, myCarriedIngredient);
      return;
    }

    sfx.click();
    setPetMenu({ kind: 'cat', xPct: catXPct, yPct: catYPct });
  };

  const runDogFeed = (
    dogXPct: number,
    dogYPct: number,
    carriedAtClick: HotpotIngredientDef
  ) => {
    const liveEnginePos = engineRef.current?.getPlayerPosition(currentUserId);
    const curX = liveEnginePos?.x ?? currentPlayer?.pos?.x ?? 50;
    const curY = liveEnginePos?.y ?? currentPlayer?.pos?.y ?? 62;
    const side = curX <= dogXPct ? -7 : 7;
    const spotX = Math.max(10, Math.min(90, dogXPct + side));
    const spotY = Math.max(26, Math.min(88, dogYPct + 2));
    const waitMs = estimateWalkWaitMs(curX, curY, spotX, spotY, { openPlaza: true });

    const performDogFeed = () => {
      if (localRoomRef.current !== 'plaza' || isReadyLockedRef.current) return;
      if (engineRef.current?.isPetsFighting()) {
        sfx.wrong();
        showPlazaNotice('💢 貓咪跟邊牧突然打起來了，先等牠們冷靜一下！');
        return;
      }
      const now = getNowRef.current();
      const liveMe = latestMeRef.current;
      const carriedNow = getIngredientById(liveMe?.pos?.carry) ?? carriedAtClick;
      if (carriedNow?.id === 'fresh_beef' || carriedNow?.id === 'dog_food') {
        engineRef.current?.triggerDogFeed(carriedNow.id);
      } else {
        engineRef.current?.triggerDogInteract();
      }

      if (carriedNow?.id === 'fresh_beef') {
        if (!collectedDreamIds.includes('dragon_bone_broth')) {
          const broth = getIngredientById('dragon_bone_broth');
          if (!broth) return;
          sfx.newyearFanfare();
          lastMoveSentAtRef.current = Date.now();
          onMovePose?.({
            x: spotX,
            y: spotY,
            c: null,
            pr: null,
            em: '🐶 邊牧送了你一份食材！',
            ef: null,
            r: 'plaza',
            carry: broth.id,
            hp: liveMe?.pos?.hp ?? null,
            t: now,
          });
          showPlazaNotice(`🐶 邊牧收下溫體牛肉，送了你食材 ${broth.emoji} ${broth.name}！`);
          return;
        }
        sfx.powerup();
        lastMoveSentAtRef.current = Date.now();
        onMovePose?.({
          x: spotX,
          y: spotY,
          c: null,
          pr: null,
          em: '🐶 邊牧開心地吃掉了溫體牛肉！',
          ef: null,
          r: 'plaza',
          carry: null,
          hp: liveMe?.pos?.hp ?? null,
          t: now,
        });
        showPlazaNotice('🐶 邊牧搖著尾巴大口吃掉了溫體牛肉！');
        return;
      }

      sfx.powerup();
      lastMoveSentAtRef.current = Date.now();
      onMovePose?.({
        x: spotX,
        y: spotY,
        c: null,
        pr: null,
        em: '🐶 邊牧開心地吃掉了狗骨頭！',
        ef: null,
        r: 'plaza',
        carry: null,
        hp: liveMe?.pos?.hp ?? null,
        t: now,
      });
      showPlazaNotice('🐶 邊牧超開心地啃完狗骨頭，尾巴搖個不停！');
    };

    if (waitMs === 0) {
      performDogFeed();
      return;
    }

    engineRef.current?.emitClickPing(spotX, spotY);
    showPlazaNotice('🚶 走去找邊牧餵食...');
    const now = getNowRef.current();
    lastMoveSentAtRef.current = Date.now();
    onMovePose?.({
      x: spotX,
      y: spotY,
      c: null,
      pr: null,
      em: null,
      ef: null,
      r: 'plaza',
      carry: carriedAtClick.id,
      hp: currentPlayer?.pos?.hp ?? null,
      t: now,
    });

    pendingCatTimerRef.current = window.setTimeout(() => {
      pendingCatTimerRef.current = null;
      performDogFeed();
    }, waitMs);
  };

  const handleDogClick = (dogXPct: number, dogYPct: number) => {
    if (!isWaiting || hostStarting || !onMovePose) return;
    if (guardReadyLock()) return;
    if (openPlaza && localRoom !== 'plaza') return;
    cancelPendingPose();
    cancelPendingHotpotDrop();
    if (roomTransition?.phase === 'walking') {
      cancelPendingRoomSwitch();
    }
    if (engineRef.current?.isPetsFighting()) {
      setPetMenu(null);
      sfx.wrong();
      showPlazaNotice('💢 貓咪跟邊牧正在打架中，先別靠近以免被波及！');
      return;
    }
    if (
      openPlaza &&
      myCarriedIngredient &&
      (myCarriedIngredient.id === 'dog_food' || myCarriedIngredient.id === 'fresh_beef')
    ) {
      runDogFeed(dogXPct, dogYPct, myCarriedIngredient);
      return;
    }
    sfx.click();
    setPetMenu({ kind: 'dog', xPct: dogXPct, yPct: dogYPct });
  };

  const walkToPetAndAct = (
    targetKind: 'cat' | 'dog',
    walkLabel: string,
    perform: (spotX: number, spotY: number) => void
  ) => {
    if (!isWaiting || hostStarting || !onMovePose) return;
    if (guardReadyLock()) return;
    if (openPlaza && localRoom !== 'plaza') return;
    cancelPendingPose();
    cancelPendingHotpotDrop();
    if (roomTransition?.phase === 'walking') {
      cancelPendingRoomSwitch();
    }
    if (engineRef.current?.isPetsFighting()) {
      sfx.wrong();
      showPlazaNotice('💢 貓咪跟邊牧正在打架中，先別靠近以免被波及！');
      return;
    }

    const petPos =
      targetKind === 'cat'
        ? engineRef.current?.getCatPos()
        : engineRef.current?.getDogPos();
    const petX = petPos?.xPct ?? petMenu?.xPct ?? 50;
    const petY = petPos?.yPct ?? petMenu?.yPct ?? 65;

    const liveEnginePos = engineRef.current?.getPlayerPosition(currentUserId);
    const curX = liveEnginePos?.x ?? currentPlayer?.pos?.x ?? 50;
    const curY = liveEnginePos?.y ?? currentPlayer?.pos?.y ?? 62;
    const side = curX <= petX ? -7.5 : 7.5;
    const rawSpotX = Math.max(10, Math.min(90, petX + side));
    const rawSpotY = Math.max(26, Math.min(88, petY + 2));
    const spot = openPlaza
      ? { x: rawSpotX, y: rawSpotY }
      : pushOutsideObstacles(rawSpotX, rawSpotY, false);
    const waitMs = estimateWalkWaitMs(curX, curY, spot.x, spot.y, { openPlaza });

    if (waitMs === 0) {
      perform(spot.x, spot.y);
      return;
    }

    engineRef.current?.emitClickPing(spot.x, spot.y);
    showPlazaNotice(walkLabel);
    const now = getNowRef.current();
    lastMoveSentAtRef.current = Date.now();
    onMovePose({
      x: spot.x,
      y: spot.y,
      c: null,
      pr: null,
      em: null,
      ef: null,
      ...(openPlaza
        ? {
            r: 'plaza' as const,
            carry: currentPlayer?.pos?.carry ?? null,
            hp: currentPlayer?.pos?.hp ?? null,
          }
        : {}),
      t: now,
    });

    pendingCatTimerRef.current = window.setTimeout(() => {
      pendingCatTimerRef.current = null;
      if ((openPlaza && localRoomRef.current !== 'plaza') || isReadyLockedRef.current) return;
      if (engineRef.current?.isPetsFighting()) {
        sfx.wrong();
        showPlazaNotice('💢 貓咪跟邊牧突然打起來了，先等牠們冷靜一下！');
        return;
      }
      perform(spot.x, spot.y);
    }, waitMs);
  };

  const handleCatMenuAction = (action: 'pet' | 'wand' | 'scratch') => {
    walkToPetAndAct(
      'cat',
      action === 'wand'
        ? '🚶 拿著逗貓棒去找貓咪...'
        : action === 'scratch'
          ? '🚶 帶貓抓板去找貓咪...'
          : '🚶 走去找貓咪...',
      (spotX, spotY) => {
        const now = getNowRef.current();
        const liveMe = latestMeRef.current;
        if (action === 'scratch') {
          engineRef.current?.triggerCatScratch();
          lastMoveSentAtRef.current = Date.now();
          onMovePose?.({
            x: spotX,
            y: spotY,
            c: null,
            pr: null,
            em: '🐱 玩貓抓板～',
            ef: null,
            ...(openPlaza
              ? {
                  r: 'plaza' as const,
                  carry: liveMe?.pos?.carry ?? null,
                  hp: liveMe?.pos?.hp ?? null,
                }
              : {}),
            t: now,
          });
          showPlazaNotice('🪵 貓咪開心地磨起爪子，抓得超起勁喵～');
          return;
        }
        if (action === 'wand') {
          engineRef.current?.triggerCatWand();
          sfx.click();
          const wasFat = catFatScoreRef.current > 0;
          const prevLevel =
            catFatScoreRef.current >= 7
              ? 3
              : catFatScoreRef.current >= 5
                ? 2
                : catFatScoreRef.current >= 3
                  ? 1
                  : 0;
          const nextScore = Math.max(0, catFatScoreRef.current - 1);
          const nextLevel =
            nextScore >= 7 ? 3 : nextScore >= 5 ? 2 : nextScore >= 3 ? 1 : 0;
          onLogCatAction?.('wand');
          lastMoveSentAtRef.current = Date.now();
          onMovePose?.({
            x: spotX,
            y: spotY,
            c: null,
            pr: null,
            em: '🐱 玩逗貓棒～',
            ef: null,
            ...(openPlaza
              ? {
                  r: 'plaza' as const,
                  carry: liveMe?.pos?.carry ?? null,
                  hp: liveMe?.pos?.hp ?? null,
                }
              : {}),
            t: now,
          });
          showPlazaNotice(
            nextLevel < prevLevel
              ? '🐱 貓咪瘋狂追逐逗貓棒～成功瘦了一階！'
              : wasFat
                ? '🐱 你揮舞逗貓棒陪牠玩耍！貓咪跳躍追逐，好像變輕盈了一點～'
                : '🐱 你揮舞逗貓棒！貓咪飛撲追逐羽毛超開心～'
          );
          return;
        }

        engineRef.current?.triggerCatInteract();
        sfx.click();
        lastMoveSentAtRef.current = Date.now();
        onMovePose?.({
          x: spotX,
          y: spotY,
          c: null,
          pr: null,
          em: '🐱 蹭蹭貓咪～',
          ef: null,
          ...(openPlaza
            ? {
                r: 'plaza' as const,
                carry: liveMe?.pos?.carry ?? null,
                hp: liveMe?.pos?.hp ?? null,
              }
            : {}),
          t: now,
        });
        showPlazaNotice('🐱 貓咪蹭了蹭你～發出舒服的呼嚕聲！');
      }
    );
  };

  const handleDogMenuAction = (action: 'pet' | 'frisbee' | 'ball') => {
    walkToPetAndAct(
      'dog',
      action === 'frisbee'
        ? '🚶 拿著飛盤去找邊牧...'
        : action === 'ball'
          ? '🚶 拿著球球去找邊牧...'
          : '🚶 走去找邊牧小狗...',
      (spotX, spotY) => {
        const now = getNowRef.current();
        const liveMe = latestMeRef.current;
        sfx.click();
        if (action === 'frisbee') {
          engineRef.current?.triggerDogPlay('frisbee');
          lastMoveSentAtRef.current = Date.now();
          onMovePose?.({
            x: spotX,
            y: spotY,
            c: null,
            pr: null,
            em: '🐶 丟飛盤～',
            ef: null,
            ...(openPlaza
              ? {
                  r: 'plaza' as const,
                  carry: liveMe?.pos?.carry ?? null,
                  hp: liveMe?.pos?.hp ?? null,
                }
              : {}),
            t: now,
          });
          showPlazaNotice('🐶 飛盤飛出去啦！邊牧帥氣衝刺接住飛盤！');
          return;
        }
        if (action === 'ball') {
          engineRef.current?.triggerDogPlay('ball');
          lastMoveSentAtRef.current = Date.now();
          onMovePose?.({
            x: spotX,
            y: spotY,
            c: null,
            pr: null,
            em: '🐶 玩球球～',
            ef: null,
            ...(openPlaza
              ? {
                  r: 'plaza' as const,
                  carry: liveMe?.pos?.carry ?? null,
                  hp: liveMe?.pos?.hp ?? null,
                }
              : {}),
            t: now,
          });
          showPlazaNotice('🐶 邊牧追著彈跳網球跑來跑去，超有活力！');
          return;
        }
        engineRef.current?.triggerDogInteract();
        lastMoveSentAtRef.current = Date.now();
        onMovePose?.({
          x: spotX,
          y: spotY,
          c: null,
          pr: null,
          em: '🐶 撫摸邊牧～',
          ef: null,
          ...(openPlaza
            ? {
                r: 'plaza' as const,
                carry: liveMe?.pos?.carry ?? null,
                hp: liveMe?.pos?.hp ?? null,
              }
            : {}),
          t: now,
        });
        showPlazaNotice('🐶 邊牧開心地搖著尾巴蹭蹭你的手！');
      }
    );
  };

  const handleDrinkSoup = () => {
    if (!openPlaza || !isWaiting || hostStarting) return;
    if (guardReadyLock()) return;
    const now = getNowRef.current();
    const dreamCount = collectedDreamIds.length;

    const pool: Array<{ id: SoupEffectId; label: string }> = [];
    if (dreamCount >= 2) pool.push({ id: 'glow', label: '✨ 發光' });
    if (dreamCount >= 4) pool.push({ id: 'giant', label: '🍄 變大' });
    if (dreamCount >= 6) pool.push({ id: 'cat_form', label: '🐱 變成貓咪' });
    if (dreamCount >= 8) pool.push({ id: 'ac_happy', label: '🌸 開心小花' });

    if (pool.length === 0) {
      sfx.coffeeSip();
      showPlazaNotice(
        dreamCount === 0
          ? '🥣 喝了一口暖呼呼的湯～集滿 2 種夢幻食材就能解鎖特效！'
          : '🥣 喝了一口暖呼呼的湯～再集 1 種夢幻食材就能發光囉！'
      );
      return;
    }

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (chosen.id === 'giant') sfx.marioGrow();
    else sfx.newyearFanfare();

    showPlazaNotice(
      pool.length === 1
        ? `🥣 喝下夢幻火鍋湯！獲得特效：${chosen.label}（10s）`
        : `🥣 喝下夢幻火鍋湯！隨機抽中特效：${chosen.label}（10s）`
    );
    onUpdatePlazaPlayer?.({
      soupBuff: {
        effects: [chosen.id],
        until: now + 10_000,
        dead: false,
        t: now,
      },
    });
  };

  // Keep PixiJS pointer handler refs fresh
  useEffect(() => {
    handlersRef.current = {
      onFloorClick: handleFloorMove,
      onChairClick: handleChairInteract,
      onPropClick: handlePropInteract,
      onCatClick: handleCatClick,
      onDogClick: handleDogClick,
      onPlayerClick: (playerId: string) => {
        if (!isWaiting || !isCurrentHost || playerId === currentUserId || hostStarting) return;
        const target = sortedPlayers.find((p) => p.id === playerId);
        if (target && onPlayerClick) onPlayerClick(target);
      },
    };
  });

  // Compute crisp player overlay data & push snapshot into PixiJS engine
  const playerRenderList = useMemo(() => {
    const compactBody = maxPlayers > 12;
    const visiblePlayers = openPlaza
      ? sortedPlayers.filter((p) => (p.pos?.r ?? 'plaza') === localRoom)
      : sortedPlayers;
    return visiblePlayers.map((player) => {
      const isHost = player.id === hostId;
      const isMe = player.id === currentUserId;
      const isOffline = player.online === false;

      let posX = 50;
      let posY = 50;
      let moveDur = 0.55;
      let isSitting = false;
      let isInteracting = false;
      let isGlowing = false;
      let isGiant = false;
      let isDead = false;
      const soupBuffActive = Boolean(
        player.soupBuff && player.soupBuff.until > clockNow
      );
      const activeSoupEffects: SoupEffectId[] =
        soupBuffActive && Array.isArray(player.soupBuff?.effects)
          ? player.soupBuff.effects
          : [];
      const soupDead = Boolean(soupBuffActive && player.soupBuff?.dead);
      let isDrinking = false;
      let isUnwrapping = false;
      let activeGiftEffect: GiftEffect | FortuneEffect | null = null;
      let activeProp: RoomPropId | null = null;
      let facing: 'left' | 'right' = 'right';
      let seatedChair: ChairDef | null = null;
      let targetChair: ChairDef | null = null;
      let bubbleText: string | undefined;
      let isChatBubble = false;
      let arrived = true;
      let droppedAt = 0;
      let arrivesAt = 0;
      let drinkStartAt: number | undefined;
      let drinkUntil: number | undefined;
      let unwrapStartAt: number | undefined;
      let unwrapUntil: number | undefined;
      let effectType: PlayerPoseEffect | null = null;
      let effectStartAt: number | undefined;
      let effectUntil: number | undefined;
      let cheersStartAt: number | undefined;
      let cheersUntil: number | undefined;

      if (isPlayingStage) {
        const seatId = playingSeatMap.get(player.id) ?? 0;
        const chair = chairs[seatId % chairs.length];
        seatedChair = chair;
        targetChair = chair;
        posX = chair.x;
        posY = chair.y - 2;
        isSitting = true;
        facing = chair.x <= 50 ? 'right' : 'left';
      } else {
        const vis = visuals[player.id];
        if (!vis) return null;
        posX = vis.x;
        posY = vis.y;
        moveDur = vis.moveDuration;
        facing = vis.facing;
        droppedAt = vis.droppedAt;
        arrivesAt = vis.arrivesAt;
        drinkStartAt = vis.drinkStartAt;
        drinkUntil = vis.drinkUntil;
        unwrapStartAt = vis.unwrapStartAt;
        unwrapUntil = vis.unwrapUntil;
        effectType = vis.effectType ?? null;
        effectStartAt = vis.effectStartAt;
        effectUntil = vis.effectUntil;
        cheersStartAt = vis.cheersStartAt;
        cheersUntil = vis.cheersUntil;

        const sinceDrop = clockNow - vis.droppedAt;
        arrived = clockNow >= vis.arrivesAt - 60;

        const hasChair =
          !openPlaza &&
          typeof player.pos?.c === 'number' &&
          player.pos.c >= 0 &&
          player.pos.c < chairs.length;
        const propId = player.pos?.pr || null;

        if (hasChair && typeof player.pos?.c === 'number') {
          targetChair =
            chairs.find((c) => c.id === player.pos?.c) ??
            chairs[player.pos.c] ??
            null;
        }
        isSitting = arrived && hasChair;
        if (isSitting && targetChair) {
          seatedChair = targetChair;
        }
        isInteracting = arrived && Boolean(propId);
        activeProp = isInteracting ? propId : null;

        const effectActive =
          vis.effectStartAt !== undefined &&
          vis.effectUntil !== undefined &&
          clockNow >= vis.effectStartAt &&
          clockNow < vis.effectUntil;
        isGiant =
          (effectActive && vis.effectType === 'giant') ||
          activeSoupEffects.includes('giant');
        isDead = (effectActive && vis.effectType === 'dead') || soupDead;
        activeGiftEffect =
          effectActive &&
          (isGiftEffect(vis.effectType) || isFortuneEffect(vis.effectType))
            ? vis.effectType
            : null;
        isDrinking =
          !isNewYear &&
          arrived &&
          activeProp === 'coffee' &&
          !isDead &&
          vis.drinkStartAt !== undefined &&
          vis.drinkUntil !== undefined &&
          clockNow >= vis.drinkStartAt &&
          clockNow < vis.drinkUntil;
        isUnwrapping =
          arrived &&
          activeProp === 'jukebox' &&
          !isDead &&
          vis.unwrapStartAt !== undefined &&
          vis.unwrapUntil !== undefined &&
          clockNow >= vis.unwrapStartAt &&
          clockNow < vis.unwrapUntil;
        isGlowing =
          ((vis.glowStartAt !== undefined &&
            vis.glowUntil !== undefined &&
            clockNow >= vis.glowStartAt &&
            clockNow < vis.glowUntil) ||
            activeSoupEffects.includes('glow')) &&
          !isGiant &&
          !isDead &&
          !activeGiftEffect;

        const deadUntil = soupDead ? player.soupBuff?.until : vis.effectUntil;
        const deadRemainSec =
          isDead && deadUntil !== undefined
            ? Math.max(1, Math.ceil((deadUntil - clockNow) / 1000))
            : 0;
        const expiredEffectMatch =
          vis.expiredEffectPoseTs !== undefined &&
          vis.expiredEffectPoseTs === (player.pos?.t ?? 0);
        const expiredCoffeeEasterEgg =
          (player.pos?.ef === 'dead' && !isDead) ||
          (player.pos?.ef === 'giant' &&
            (expiredEffectMatch ||
              (vis.effectUntil !== undefined && clockNow >= vis.effectUntil)));
        const expiredGiftEffect =
          (isGiftEffect(player.pos?.ef) || isFortuneEffect(player.pos?.ef)) &&
          !isUnwrapping &&
          !activeGiftEffect &&
          (expiredEffectMatch ||
            (vis.effectUntil !== undefined && clockNow >= vis.effectUntil));
        const chatActive = Boolean(
          vis.chatText &&
            vis.chatShownAt !== undefined &&
            clockNow - vis.chatShownAt < CHAT_BUBBLE_MS
        );

        if (isDead) {
          bubbleText = `💀 復活 ${deadRemainSec}s`;
        } else if (chatActive && vis.chatText) {
          bubbleText = vis.chatText;
          isChatBubble = true;
        } else if (isDrinking) {
          bubbleText = isNewYear ? '🍲 呼呼～好燙好暖！' : '☕ 咕嚕咕嚕～';
        } else if (isUnwrapping) {
          bubbleText = isNewYear ? '🧧 搖籤筒中...' : '🎁 拆禮物中...';
        } else if (vis.greeting === '🔄 復活歸隊！' && sinceDrop < 2600) {
          bubbleText = vis.greeting;
        } else if (
          player.pos?.em &&
          arrived &&
          !expiredCoffeeEasterEgg &&
          !expiredGiftEffect
        ) {
          bubbleText = player.pos.em;
        } else if (vis.greeting && sinceDrop < 2600) {
          bubbleText = vis.greeting;
        }
      }

      const isDancing =
        isWaiting &&
        !isDead &&
        (activeGiftEffect === 'gift_candy' ||
          activeGiftEffect === 'fortune_love' ||
          player.pos?.em === '💃 營火熱舞！' ||
          (isInteracting &&
            activeProp === 'jukebox' &&
            !isXmas &&
            !isNewYear &&
            !isGiftEffect(player.pos?.ef) &&
            !isFortuneEffect(player.pos?.ef)));

      let seatedLookDir: { x: number; y: number } | null = null;
      if (isSitting && !isDead && seatedChair) {
        const dx = 50 - seatedChair.x;
        const dy = 54.5 - seatedChair.y;
        const len = Math.hypot(dx, dy) || 1;
        seatedLookDir = { x: dx / len, y: dy / len };
        facing = seatedChair.x <= 50 ? 'right' : 'left';
      }

      const isPicker = Boolean(pickerId && player.id === pickerId);
      const hasAnswered = answeredSet.has(player.id);
      const roundResult = resultMap.get(player.id);
      const showReadyBadge =
        isWaiting &&
        !isHost &&
        !isOffline &&
        player.ready &&
        (openPlaza || isSitting);

      let revealOutcome: 'correct' | 'wrong' | 'penalty' | 'timeout' | null = null;
      if (isPlayingStage && stageMode === 'reveal' && roundResult) {
        if (roundResult.isCorrect) {
          revealOutcome = 'correct';
        } else if (roundResult.pointsEarned < 0) {
          revealOutcome = 'penalty';
        } else if (roundResult.optionIndex === null) {
          revealOutcome = 'timeout';
        } else {
          revealOutcome = 'wrong';
        }
      } else if (isPlayingStage && stageMode === 'reveal' && !roundResult && !isPicker) {
        revealOutcome = 'timeout';
      }

      let statusChip: { text: string; tone: string } | null = null;
      if (isPlayingStage) {
        if (stageMode === 'reveal' && roundResult) {
          if (roundResult.isCorrect) {
            statusChip = {
              text: `${isPicker ? '🎤' : '✨'} +${formatScore(roundResult.pointsEarned)}`,
              tone: 'bg-emerald-500 text-white border-white ring-1 ring-emerald-200',
            };
          } else if (roundResult.pointsEarned < 0) {
            statusChip = {
              text: `💥 ${formatScore(roundResult.pointsEarned)}`,
              tone: 'bg-rose-500 text-white border-white ring-1 ring-rose-200',
            };
          } else {
            statusChip = {
              text: roundResult.optionIndex === null ? '⏰ ✕' : '😵 ✕',
              tone: 'bg-rose-500 text-white border-white ring-1 ring-rose-200',
            };
          }
        } else if (isPicker) {
          statusChip = {
            text: '🎤 出題 DJ',
            tone: 'bg-violet-600 text-white border-violet-200',
          };
        } else if (hasAnswered) {
          statusChip = {
            text: '✓ 已作答',
            tone: 'bg-emerald-500 text-white border-emerald-100',
          };
        } else if (stageMode === 'question') {
          statusChip = {
            text: '💭',
            tone: 'bg-white/95 text-amber-600 border-amber-200',
          };
        }
      } else if (bubbleText) {
        statusChip = {
          text: bubbleText,
          tone: isChatBubble
            ? 'bg-stone-900 text-white border-rose-300/80'
            : isDead
              ? 'bg-rose-600 text-white border-rose-200'
              : 'bg-white/95 text-stone-800 border-stone-200',
        };
      } else if (showReadyBadge) {
        statusChip = {
          text: '✓ 已準備',
          tone: 'bg-emerald-500 text-white border-emerald-100',
        };
      }

      const snap: PixiPlayerSnapshot = {
        id: player.id,
        name: player.name,
        color: player.color,
        hat: player.hat,
        seed: player.id,
        online: player.online !== false,
        isHost,
        isMe,
        targetX: posX,
        targetY: posY,
        moveDuration: moveDur,
        arrivesAt,
        droppedAt,
        facing,
        lookDir: seatedLookDir,
        sitting: isSitting,
        compact: compactBody,
        dancing: isDancing,
        drinking: isDrinking,
        unwrapping: isUnwrapping,
        unwrapProgress: 0,
        unwrapStartAt,
        unwrapUntil,
        drinkStartAt,
        drinkUntil,
        isGlowing,
        isGiant,
        isDead,
        effectType,
        effectStartAt,
        effectUntil,
        activeGiftEffect,
        activeProp,
        isOffline,
        seatId: seatedChair?.id ?? null,
        targetSeatId: targetChair?.id ?? null,
        revealOutcome,
        hasAnswered,
        outfitId: player.nyOutfit ?? null,
        carryItemId: player.pos?.carry ?? null,
        isInGame: Boolean(playingIdSet?.has(player.id)),
        streak: isPlayingStage ? (player.streak ?? 0) : 0,
        heldToy: player.toy ?? null,
        heldToyAt: player.toyAt ?? null,
        soupEffects: activeSoupEffects,
        isCatForm: activeSoupEffects.includes('cat_form'),
        isAcHappy: activeSoupEffects.includes('ac_happy'),
        trailKind:
          (player.nyTrail as
            | 'snow_step'
            | 'star_dust'
            | 'paw_print'
            | 'petal_trail'
            | null) ?? null,
        cheersStartAt,
        cheersUntil,
        petKind:
          player.nyBuff &&
          player.nyBuff.until > clockNow &&
          (typeof player.nyBuff.petShowAt !== 'number' ||
            clockNow >= player.nyBuff.petShowAt) &&
          !(
            isNewYear &&
            player.pos?.pr === 'jukebox' &&
            isFortuneEffect(player.pos?.ef) &&
            (!arrived || isUnwrapping)
          )
            ? player.nyBuff.kind === 'good'
              ? 'luck'
              : 'devil'
            : ((player.nyPet as
                | 'shiba'
                | 'kitty'
                | 'fox'
                | 'duck'
                | 'snowman'
                | 'ingot'
                | null) ?? null),
      };

      return { player, isHost, isMe, isOffline, compactBody, isGiant, statusChip, snap };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [
    sortedPlayers,
    maxPlayers,
    hostId,
    currentUserId,
    isPlayingStage,
    playingSeatMap,
    chairs,
    visuals,
    clockNow,
    isWaiting,
    isXmas,
    isNewYear,
    openPlaza,
    localRoom,
    pickerId,
    answeredSet,
    resultMap,
    stageMode,
  ]);

  // Push snapshot to PixiJS engine whenever state changes (zero per-frame React re-renders)
  useEffect(() => {
    const myChairId = isPlayingStage
      ? playingSeatMap.get(currentUserId) ?? null
      : typeof currentPlayer?.pos?.c === 'number'
        ? currentPlayer.pos.c
        : null;
    const snap: PixiStageSnapshot = {
      theme,
      openPlaza,
      mapId: openPlaza ? localRoom : 'plaza',
      gardenState: openPlaza && localRoom === 'garden' ? gardenState : undefined,
      catSeed: roomCode || 'lobby',
      catFatLevel,
      stageMode,
      isWaiting,
      isPlayingStage,
      hostStarting,
      tableTheme,
      isTurntableSpinning,
      chairs,
      occupiedChairIds: Array.from(occupiedChairIds),
      myChairId,
      inviteChairPulse: !openPlaza && isWaiting && !isCurrentHost && !isCurrentReadyNonHost && !hostStarting,
      activePropIds: Array.from(activePropIds),
      wardrobeBusyByOther: Boolean(
        wardrobeLockOwner && wardrobeLockOwner.id !== currentUserId
      ),
      players: playerRenderList.map((r) => r.snap),
      activeKick: isWaiting && activeKick
        ? { event: activeKick.event, startedAt: activeKick.startedAt }
        : null,
      currentUserId,
      hostId,
      clockOffsetMs: getNowRef.current() - Date.now(),
    };
    engineRef.current?.updateSnapshot(snap);
  }, [
    theme,
    openPlaza,
    localRoom,
    stageMode,
    isWaiting,
    isPlayingStage,
    hostStarting,
    tableTheme,
    isTurntableSpinning,
    chairs,
    occupiedChairIds,
    playingSeatMap,
    currentPlayer?.pos?.c,
    isCurrentHost,
    isCurrentReadyNonHost,
    activePropIds,
    wardrobeLockOwner,
    currentUserId,
    playerRenderList,
    activeKick,
    hostId,
    gardenState,
    roomCode,
    catFatLevel,
    playingIdSet,
  ]);

  const nyCountdown = formatCountdownParts(nyRemainMs);
  const isLargeRoom = maxPlayers > 16;

  const waitingHintText = openPlaza
    ? localRoom === 'garden'
      ? '點擊草地自由跑動！左邊魚池釣魚、中間共用菜圃種菜（先採先贏），帶回廣場下鍋！'
      : isCurrentHost
        ? startBlockedReason
          ? `${startBlockedReason}（點「遊戲機」可調整設定）`
          : canStartGame
            ? '全員準備完成！點廣場下方「開始遊戲」開戰！'
            : '點右門去菜園釣魚種菜，帶回中央大鍋一起圍爐煮火鍋！'
        : isCurrentReady
          ? '已準備完成！請先取消準備才能移動或互動～'
          : '點廣場下方「準備」入列，也能點右門去菜園釣魚種菜煮火鍋！'
    : isCurrentHost
      ? startBlockedReason
        ? `${startBlockedReason}（點「遊戲機」可調整設定）`
        : canStartGame
          ? '全員已準備完成！點擊桌子中央綠色按鈕開始遊戲！'
          : '等所有玩家坐上椅子準備後，即可點中央按鈕開始遊戲'
      : isCurrentReadyNonHost
        ? '已入座準備完成！點地板、衣櫥或原座位即可起身取消'
        : '點擊桌子旁的椅子坐下即準備完成！點「衣櫥」換裝、「遊戲機」看設定';

  return (
    <div className="space-y-1.5 sm:space-y-2">
      <AnimatePresence initial={false}>
        {isWaiting && (!isNewYear || (canAddBot && onAddBot && players.length < maxPlayers)) && (
          <motion.div
            key="waiting-stage-header"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-0.5">
              {!isNewYear ? (
                <div className="flex items-center gap-2 text-xs font-extrabold text-stone-700">
                  <span>
                    {isXmas ? '🎄 聖誕休息室大廳' : '🛋️ 休息室大廳'}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums ${
                      isXmas
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {players.length} / {maxPlayers} 人
                  </span>
                </div>
              ) : (
                <div />
              )}
              <div className="flex flex-wrap items-center gap-2">
                {!isNewYear && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                    <MousePointerClick className="h-3 w-3 shrink-0 text-stone-400" />
                    {waitingHintText}
                  </span>
                )}
                {canAddBot && onAddBot && players.length < maxPlayers && (
                  <button
                    type="button"
                    onClick={onAddBot}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 shadow-xs transition hover:border-rose-300 hover:bg-rose-50"
                  >
                    <Bot className="h-3.5 w-3.5 text-rose-500" /> 投放模擬玩家
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive 2.5D Room Stage backed by PixiJS v8 WebGL Engine */}
      <div
        ref={stageRef}
        className={`relative isolate z-0 w-full overflow-hidden rounded-3xl border-2 shadow-lg select-none transition-[height,min-height,max-height,background-color,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isNewYear
            ? 'border-amber-500/45 bg-[#231932] shadow-amber-950/20'
            : isXmas
              ? 'border-emerald-900/25 bg-[#f4efe7] shadow-emerald-950/10'
              : 'border-stone-800/15 bg-[#f7efe6] shadow-stone-900/5'
        } ${
          isPlayingStage
            ? isNewYear
              ? 'h-[60dvh] min-h-[420px] max-h-[640px] sm:h-[400px] sm:max-h-none'
              : 'h-[54dvh] min-h-[370px] max-h-[560px] sm:h-[400px] sm:max-h-none'
            : isNewYear
              ? 'h-[60dvh] min-h-[420px] max-h-[640px] sm:h-[580px] sm:max-h-none'
              : 'h-[54dvh] min-h-[370px] max-h-[560px] sm:h-[540px] sm:max-h-none'
        }`}
      >
        {/* GPU-accelerated PixiJS v8 Canvas (floor, rug, chairs, props, table, crewmates, hats, particles, kick FX) */}
        <div ref={pixiHostRef} className="absolute inset-0 z-0" />

        {stageError && (
          <div className="absolute inset-x-4 bottom-4 z-50 rounded-2xl border border-rose-200 bg-rose-50/95 px-3 py-2 text-center text-[11px] font-bold text-rose-700 shadow-md">
            畫布渲染啟動失敗：{stageError}
          </div>
        )}

        {/* Top Back Wall HTML Chrome (SpaceViewport, Room Console, Exit Door) */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 border-b-4 transition-[height,background-color,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isNewYear
              ? 'border-[#d99b38] bg-gradient-to-b from-[#160f2b] via-[#31153b] to-[#4e1d36]'
              : isXmas
                ? 'border-[#d6b170] bg-gradient-to-b from-[#1a332b] via-[#244439] to-[#2e5548]'
                : 'border-[#d6c2ae] bg-gradient-to-b from-[#3b3348] via-[#4a405a] to-[#584c6b]'
          } ${isPlayingStage ? 'h-[13.5%]' : 'h-[16.5%]'}`}
          style={{ zIndex: 20 }}
        >
          {isXmas && <ChristmasWallLights />}
          {isNewYear && <NewYearLanternGarland />}
          <div className="flex h-full items-center justify-between gap-2 px-2.5 sm:px-7">
            <div className="flex shrink-0 items-center gap-1.5">
              <SpaceViewport side="left" theme={theme} />
              {isXmas && (
                <ChristmasWreath className="hidden h-7 w-7 drop-shadow-sm md:block" />
              )}
              {isNewYear && (
                <NewYearBannerEmblem className="hidden h-7 w-7 drop-shadow-sm md:block" />
              )}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {isPlayingStage ? (
                <motion.div
                  key={`wall-playing-${tableTheme}-${stageMode}`}
                  initial={{ opacity: 0, y: -6, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.92 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-0.5 backdrop-blur-xs sm:px-3.5 sm:py-1 ${
                    tableTheme === 'turntable'
                      ? 'border-fuchsia-300/45 bg-violet-950/65'
                      : 'border-amber-300/35 bg-stone-900/50'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 animate-pulse rounded-full ${
                      stageMode === 'reveal'
                        ? 'bg-emerald-400'
                        : stageMode === 'picking'
                          ? 'bg-violet-400'
                          : 'bg-amber-400'
                    }`}
                  />
                  <span
                    className={`font-mono text-[9px] font-black tracking-[0.2em] sm:text-[10px] ${
                      tableTheme === 'turntable'
                        ? 'text-fuchsia-200'
                        : 'text-amber-200'
                    }`}
                  >
                    {tableTheme === 'turntable'
                      ? stageMode === 'picking'
                        ? 'NOW PICKING'
                        : stageMode === 'reveal'
                          ? 'NOW REVEALING'
                          : 'NOW PLAYING'
                      : stageMode === 'reveal'
                        ? 'ANSWER REVEAL'
                        : 'LIVE TABLE'}
                  </span>
                </motion.div>
              ) : openPlaza ? (
                <motion.div
                  key="wall-newyear-countdown"
                  initial={{ opacity: 0, y: -6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.9 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  onClick={(e) => e.stopPropagation()}
                  className="pointer-events-auto flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-amber-300/75 bg-gradient-to-b from-[#1f102d]/95 via-[#2e1237]/95 to-[#180c24]/95 px-3 py-1 shadow-[0_0_20px_rgba(251,191,36,0.28)] backdrop-blur-xs sm:flex-row sm:gap-2.5 sm:px-4 sm:py-1.5"
                >
                  {nyCountdown.totalSec <= 0 ? (
                    <span className="whitespace-nowrap text-xs font-black tracking-wide text-amber-200 drop-shadow sm:text-sm">
                      🎆 2027 新年快樂！
                    </span>
                  ) : (
                    <div className="flex flex-col items-center sm:flex-row sm:gap-2">
                      <span className="whitespace-nowrap text-[9px] font-black tracking-[0.14em] text-amber-300/90 sm:text-[10px]">
                        2027 台灣跨年倒數
                      </span>
                      <div className="flex items-center gap-1 font-mono text-xs font-black tabular-nums text-amber-100 sm:text-sm">
                        {nyCountdown.days > 0 && (
                          <span className="whitespace-nowrap rounded-md border border-amber-300/35 bg-stone-950/75 px-1.5 py-0.5 text-amber-200">
                            {nyCountdown.days}天
                          </span>
                        )}
                        <span className="rounded-md border border-amber-300/35 bg-stone-950/75 px-1.5 py-0.5">
                          {nyCountdown.hours}
                        </span>
                        <span className="text-amber-400">:</span>
                        <span className="rounded-md border border-amber-300/35 bg-stone-950/75 px-1.5 py-0.5">
                          {nyCountdown.minutes}
                        </span>
                        <span className="text-amber-400">:</span>
                        <span className="rounded-md border border-rose-300/45 bg-rose-950/60 px-1.5 py-0.5 text-rose-100">
                          {nyCountdown.seconds}
                        </span>
                      </div>
                    </div>
                  )}
                  {isCurrentHost && onStartTrialCountdown && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onStartTrialCountdown();
                      }}
                      className="cursor-pointer whitespace-nowrap rounded-full bg-gradient-to-r from-amber-400 to-rose-500 px-2 py-0.5 text-[9px] font-black text-stone-950 shadow-xs transition hover:brightness-110 active:scale-95 sm:text-[10px]"
                    >
                      試放 10s
                    </button>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="wall-waiting-console"
                  initial={{ opacity: 0, y: -6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.9 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  onClick={(e) => e.stopPropagation()}
                  className="pointer-events-auto flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-amber-300/45 bg-stone-900/85 px-2 py-1 shadow-md backdrop-blur-xs sm:flex-row sm:gap-2.5 sm:px-3.5 sm:py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => onCopyCode?.()}
                    title="點擊複製房號"
                    className="group flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 transition hover:bg-white/10 active:scale-95"
                  >
                    {gameIcon && (
                      <span className="hidden text-xs sm:inline" title={gameTitle}>
                        {gameIcon}
                      </span>
                    )}
                    <span className="font-mono text-[10px] font-black tracking-[0.16em] text-amber-300 sm:text-xs">
                      ROOM {roomCode}
                    </span>
                    {codeCopied ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-2.5 w-2.5 text-amber-200/70 transition group-hover:text-amber-200 sm:h-3 sm:w-3" />
                    )}
                  </button>

                  <span className="hidden h-4 w-px bg-white/15 sm:block" />

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onCopyInviteUrl?.()}
                      className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-extrabold transition active:scale-95 sm:px-2.5 sm:py-1 sm:text-[10px] ${
                        inviteCopied
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-xs hover:brightness-110'
                      }`}
                    >
                      {inviteCopied ? (
                        <>
                          <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                          <span>已複製</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                          <span>複製網址</span>
                        </>
                      )}
                    </button>
                    {canNativeShare && (
                      <button
                        type="button"
                        onClick={() => onNativeShare?.()}
                        title="分享房間連結"
                        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-amber-100 transition hover:bg-white/20 active:scale-95 sm:h-6 sm:w-6"
                      >
                        <Share2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Right Wall Exit Door (Backyard Garden Entrance in New Year Open Plaza) */}
            <div className="flex h-full shrink-0 items-end justify-end gap-1.5">
              {isXmas && (
                <ChristmasWreath className="mb-1 hidden h-7 w-7 drop-shadow-sm md:block" />
              )}
              <button
                type="button"
                disabled={!isWaiting || hostStarting}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isWaiting || hostStarting) return;
                  if (openPlaza) {
                    handleSwitchRoom(localRoom === 'garden' ? 'plaza' : 'garden');
                  } else {
                    onLeaveClick?.();
                  }
                }}
                title={
                  isWaiting
                    ? openPlaza
                      ? localRoom === 'garden'
                        ? '回到跨年圍爐廣場'
                        : '前往後院菜園釣魚種菜'
                      : '點擊離開大廳'
                    : '遊戲進行中'
                }
                aria-label={
                  isWaiting
                    ? openPlaza
                      ? localRoom === 'garden'
                        ? '回到跨年廣場'
                        : '前往後院菜園'
                      : '離開大廳'
                    : '門已上鎖'
                }
                className={`group relative flex flex-col items-center justify-end pb-[2px] transition duration-300 ${
                  isWaiting
                    ? 'pointer-events-auto cursor-pointer disabled:cursor-default disabled:opacity-60'
                    : 'pointer-events-none opacity-85'
                }`}
              >
                {openPlaza && isWaiting ? (
                  <>
                    <span
                      className={`mb-[1px] inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border px-1.5 py-[1px] text-[7px] font-black leading-none tracking-wide shadow-sm transition-all duration-300 sm:px-2 sm:py-[1.5px] sm:text-[8px] ${
                        localRoom === 'garden'
                          ? 'border-amber-200/90 bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950 shadow-[0_0_10px_rgba(251,191,36,0.65)] group-hover:brightness-110'
                          : 'border-lime-200/90 bg-gradient-to-r from-emerald-600 to-lime-600 text-white shadow-[0_0_10px_rgba(132,204,22,0.65)] group-hover:brightness-110'
                      }`}
                    >
                      <span>{localRoom === 'garden' ? '🍲 回廣場' : '🌿 去菜園'}</span>
                      <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                    </span>

                    <div
                      className={`relative h-9 w-10 overflow-hidden rounded-t-[18px] border-[2.5px] border-b-0 shadow-[0_-2px_10px_rgba(0,0,0,0.45)] transition-all duration-300 group-hover:scale-[1.04] sm:h-12 sm:w-12 sm:rounded-t-[20px] sm:border-[3px] md:h-[58px] md:w-14 ${
                        localRoom === 'garden'
                          ? 'border-[#b45309] bg-[#1e1033] shadow-[0_0_14px_rgba(251,191,36,0.35)] group-hover:border-amber-300 group-hover:shadow-[0_0_18px_rgba(251,191,36,0.6)]'
                          : 'border-[#7c4a21] bg-[#38bdf8] shadow-[0_0_14px_rgba(132,204,22,0.35)] group-hover:border-lime-200 group-hover:shadow-[0_0_18px_rgba(163,230,53,0.6)]'
                      }`}
                    >
                      {localRoom === 'garden' ? (
                        /* Miniature Twilight New Year Plaza Diorama inside Archway */
                        <svg viewBox="0 0 64 72" className="h-full w-full" aria-hidden="true">
                          <defs>
                            <linearGradient id="nyPortalSky" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#120b28" />
                              <stop offset="55%" stopColor="#3b1747" />
                              <stop offset="100%" stopColor="#7c2d3e" />
                            </linearGradient>
                            <linearGradient id="nyPortalFloor" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#5a3525" />
                              <stop offset="100%" stopColor="#382018" />
                            </linearGradient>
                          </defs>
                          <rect width="64" height="46" fill="url(#nyPortalSky)" />
                          {/* Stars & firework burst */}
                          <circle cx="14" cy="14" r="1.2" fill="#fde68a" />
                          <circle cx="48" cy="12" r="1" fill="#fef3c7" />
                          <circle cx="24" cy="22" r="0.9" fill="#fbcfe8" />
                          <g stroke="#facc15" strokeWidth="1.2" strokeLinecap="round">
                            <line x1="39" y1="20" x2="39" y2="14" />
                            <line x1="39" y1="20" x2="44" y2="16" />
                            <line x1="39" y1="20" x2="45" y2="22" />
                            <line x1="39" y1="20" x2="33" y2="17" />
                            <line x1="39" y1="20" x2="34" y2="24" />
                          </g>
                          <circle cx="39" cy="20" r="1.8" fill="#fef08a" />
                          {/* Warm plaza floor */}
                          <rect y="44" width="64" height="28" fill="url(#nyPortalFloor)" />
                          {/* Warm lantern glow */}
                          <ellipse cx="32" cy="48" rx="22" ry="9" fill="#f59e0b" opacity="0.28" />
                          {/* Steaming hotpot silhouette */}
                          <ellipse cx="32" cy="54" rx="13" ry="6" fill="#d97706" stroke="#451a03" strokeWidth="1.2" />
                          <ellipse cx="32" cy="52" rx="10" ry="3.8" fill="#fb7185" />
                          <path d="M27 47 Q29 43 27 39" fill="none" stroke="#fef3c7" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
                          <path d="M36 47 Q38 42 36 38" fill="none" stroke="#fef3c7" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
                          {/* Hanging mini festival lanterns */}
                          <ellipse cx="14" cy="11" rx="4.5" ry="5.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
                          <rect x="12" y="16.5" width="4" height="2" rx="0.6" fill="#fbbf24" />
                          <ellipse cx="50" cy="11" rx="4.5" ry="5.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
                          <rect x="48" y="16.5" width="4" height="2" rx="0.6" fill="#fbbf24" />
                          {/* Glowing stepping mat */}
                          <ellipse cx="32" cy="68" rx="14" ry="4" fill="#fbbf24" opacity="0.5" />
                        </svg>
                      ) : (
                        /* Miniature Sunlit Backyard Garden & Pond Diorama inside Archway */
                        <svg viewBox="0 0 64 72" className="h-full w-full" aria-hidden="true">
                          <defs>
                            <linearGradient id="gardenPortalSky" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#38bdf8" />
                              <stop offset="100%" stopColor="#bae6fd" />
                            </linearGradient>
                            <linearGradient id="gardenPortalGrass" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#84cc16" />
                              <stop offset="100%" stopColor="#4d7c0f" />
                            </linearGradient>
                          </defs>
                          {/* Sunny blue sky */}
                          <rect width="64" height="40" fill="url(#gardenPortalSky)" />
                          {/* Warm sun & tiny cloud */}
                          <circle cx="48" cy="14" r="6" fill="#fef08a" opacity="0.95" />
                          <g fill="#ffffff" opacity="0.9">
                            <circle cx="16" cy="16" r="4.5" />
                            <circle cx="21" cy="15" r="5.2" />
                            <circle cx="26" cy="17" r="3.8" />
                          </g>
                          {/* Rolling sunlit meadow */}
                          <path d="M0 36 Q18 28 36 35 Q52 29 64 36 L64 72 L0 72 Z" fill="url(#gardenPortalGrass)" />
                          {/* Mini wooden picket fence */}
                          <g fill="#fef3c7" stroke="#92400e" strokeWidth="0.8">
                            <rect x="4" y="34" width="4.5" height="9" rx="1" />
                            <rect x="11" y="33" width="4.5" height="10" rx="1" />
                            <rect x="48" y="33" width="4.5" height="10" rx="1" />
                            <rect x="55" y="34" width="4.5" height="9" rx="1" />
                          </g>
                          {/* Mini blue pond peeking on left */}
                          <ellipse cx="14" cy="53" rx="11" ry="5.5" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.2" />
                          <path d="M9 52 Q14 50 18 52" fill="none" stroke="#bae6fd" strokeWidth="1" strokeLinecap="round" />
                          {/* Mini garden plot & sprouts on right */}
                          <rect x="39" y="47" width="18" height="10" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1" />
                          <path d="M44 48 Q42 43 40 45 M44 48 Q46 43 48 45" fill="none" stroke="#4ade80" strokeWidth="1.6" strokeLinecap="round" />
                          <path d="M52 49 Q50 44 48 46 M52 49 Q54 44 56 46" fill="none" stroke="#86efac" strokeWidth="1.6" strokeLinecap="round" />
                          {/* Inviting stepping-stone path leading out */}
                          <ellipse cx="30" cy="67" rx="8.5" ry="3.4" fill="#fef3c7" stroke="#a8a29e" strokeWidth="0.8" />
                          <ellipse cx="31" cy="59" rx="6.5" ry="2.6" fill="#fef3c7" stroke="#a8a29e" strokeWidth="0.8" />
                          <ellipse cx="33" cy="52" rx="4.5" ry="1.9" fill="#fde68a" opacity="0.9" />
                          {/* Lush ivy vines & blossoms draping over the top arch */}
                          <path d="M2 20 Q8 4 32 3 Q56 4 62 20" fill="none" stroke="#15803d" strokeWidth="4.2" strokeLinecap="round" />
                          <circle cx="11" cy="11" r="2.6" fill="#4ade80" />
                          <circle cx="22" cy="5" r="2.8" fill="#22c55e" />
                          <circle cx="42" cy="5" r="2.8" fill="#22c55e" />
                          <circle cx="53" cy="11" r="2.6" fill="#4ade80" />
                          <circle cx="17" cy="7" r="1.8" fill="#fbcfe8" />
                          <circle cx="32" cy="4" r="2" fill="#fde047" />
                          <circle cx="47" cy="7" r="1.8" fill="#fda4af" />
                        </svg>
                      )}
                      {/* Slight inner wood arch shadow for depth */}
                      <div className="pointer-events-none absolute inset-0 rounded-t-[17px] shadow-[inset_0_4px_10px_rgba(0,0,0,0.28)] sm:rounded-t-[21px]" />
                      {/* Warm beckoning arrow indicator on hover */}
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/10 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                        <span className="rounded-full bg-stone-950/75 px-1.5 py-0.5 text-[9px] font-black text-amber-200 shadow">
                          進入 →
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <span
                      className={`mb-0.5 rounded-[3px] border px-1 py-[1px] font-mono text-[6px] font-black leading-none tracking-[0.14em] transition-all duration-300 sm:px-1.5 sm:text-[7px] ${
                        isWaiting
                          ? 'border-emerald-200/70 bg-emerald-600/95 text-emerald-50 shadow-[0_0_8px_rgba(16,185,129,0.75)] group-hover:border-rose-200 group-hover:bg-rose-500 group-hover:shadow-[0_0_10px_rgba(244,63,94,0.8)]'
                          : 'border-stone-400/50 bg-stone-800/80 text-stone-300 shadow-none'
                      }`}
                    >
                      {isWaiting ? 'EXIT' : 'LOCK'}
                    </span>

                    <div
                      className={`relative flex items-stretch overflow-hidden rounded-t-lg border-2 border-b-0 bg-stone-950 shadow-[0_-1px_6px_rgba(0,0,0,0.45)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:rounded-t-xl ${
                        isWaiting
                          ? 'h-10 w-9 border-[#9c92b0] group-hover:border-rose-300 sm:h-14 sm:w-12 md:h-16 md:w-14'
                          : 'h-8 w-8 border-[#7b6e91] sm:h-11 sm:w-10'
                      }`}
                    >
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-gradient-to-b from-stone-950 via-[#1b1427] to-[#2a1d3a] text-[10px] opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:text-xs">
                        <span className="translate-y-0.5 font-black text-rose-200">
                          ↗
                        </span>
                      </div>
                      <div
                        className={`relative flex w-1/2 flex-col items-center justify-between border-r border-stone-900/70 bg-gradient-to-b from-[#cfd6e3] via-[#a7b1c4] to-[#7d889d] py-1 transition-transform duration-200 ease-out sm:py-1.5 ${
                          isWaiting ? 'group-hover:-translate-x-[30%]' : ''
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full border border-stone-700/60 bg-gradient-to-b from-sky-200 to-indigo-900/80 shadow-inner sm:h-2.5 sm:w-2.5 ${
                            isWaiting ? 'opacity-100' : 'opacity-40'
                          }`}
                        />
                        <span
                          className={`mr-[1.5px] h-2.5 w-0.5 self-end rounded-full sm:h-3.5 ${
                            isWaiting ? 'bg-amber-300' : 'bg-rose-400/80'
                          }`}
                        />
                      </div>
                      <div
                        className={`relative flex w-1/2 flex-col items-center justify-between border-l border-white/25 bg-gradient-to-b from-[#c2cad8] via-[#9aa5b8] to-[#707b91] py-1 transition-transform duration-200 ease-out sm:py-1.5 ${
                          isWaiting ? 'group-hover:translate-x-[30%]' : ''
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full border border-stone-700/60 bg-gradient-to-b from-sky-200 to-indigo-900/80 shadow-inner sm:h-2.5 sm:w-2.5 ${
                            isWaiting ? 'opacity-100' : 'opacity-40'
                          }`}
                        />
                        <span
                          className={`ml-[1.5px] h-2.5 w-0.5 self-start rounded-full sm:h-3.5 ${
                            isWaiting ? 'bg-amber-300' : 'bg-rose-400/80'
                          }`}
                        />
                      </div>
                    </div>
                  </>
                )}
              </button>
            </div>
          </div>
          <div
            className={`absolute inset-x-0 bottom-0 h-1 ${
              isNewYear
                ? 'bg-[#fbbf24]'
                : isXmas
                  ? 'bg-[#ebd49f]'
                  : 'bg-[#ead9c8]'
            }`}
          />
        </div>

        {/* Crisp Single-line Prop Labels (smoothly fade/scale away when game starts or in garden) */}
        <AnimatePresence>
          {isWaiting &&
            !(openPlaza && localRoom === 'garden') &&
            ROOM_PROPS.map((prop) => {
              const isWardrobeBusy =
                prop.id === 'wardrobe' &&
                Boolean(
                  wardrobeLockOwner && wardrobeLockOwner.id !== currentUserId
                );
              const label =
                prop.id === 'wardrobe'
                  ? isWardrobeBusy
                    ? '衣櫥使用中'
                    : '衣櫥換裝'
                  : prop.id === 'arcade'
                    ? '遊戲設定'
                    : prop.id === 'coffee'
                      ? isNewYear
                        ? '轉蛋機'
                        : '咖啡吧'
                      : isNewYear
                        ? '祈福籤筒'
                        : isXmas
                          ? '聖誕樹'
                          : '點唱機';
              return (
                <motion.div
                  key={`label-${prop.id}`}
                  initial={{ opacity: 0, scale: 0.85, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.8, y: 6 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute -translate-x-1/2 flex flex-col items-center gap-0.5"
                  style={{ left: `${prop.x}%`, top: `${prop.y + 5.8}%`, zIndex: 25 }}
                >
                  {isWardrobeBusy && (
                    <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-amber-500 px-1.5 py-0.5 text-[8px] font-black text-white shadow-sm ring-1 ring-white sm:text-[9px]">
                      <Lock className="h-2.5 w-2.5" />
                      {wardrobeLockOwner?.name}
                    </span>
                  )}
                  <span
                    className={`whitespace-nowrap rounded px-1.5 text-[8px] font-extrabold shadow-2xs sm:text-[9px] ${
                      isNewYear
                        ? 'bg-stone-950/85 text-amber-200 ring-1 ring-amber-400/50'
                        : isXmas && prop.id === 'jukebox'
                          ? 'bg-white/95 text-emerald-900 ring-1 ring-emerald-200/70'
                          : 'bg-white/92 text-stone-700'
                    }`}
                  >
                    {label}
                  </span>
                </motion.div>
              );
            })}
        </AnimatePresence>

        {/* New Year Open Plaza: Shared Hotpot Center */}
        {openPlaza && localRoom === 'plaza' && (
          <NewYearHotpotCenter
            carriedIngredient={myCarriedIngredient}
            collectedDreamIds={collectedDreamIds}
            commonCount={commonCount}
            commonCounts={commonCounts}
            specialLogs={specialLogs}
            allDrops={hotpotAllDrops}
            clockNow={clockNow}
            splashTick={hotpotSplashTick}
            interactionLocked={isReadyLocked}
            onLockedInteract={guardReadyLock}
            onDrop={handleDropIngredient}
            onRequestDropWalk={handleRequestDropWalk}
            onDrinkSoup={handleDrinkSoup}
          />
        )}

        {/* Shared Hotpot Toast Stack (special ingredient broadcasts also visible in garden!) */}
        {openPlaza && (
          <HotpotToastStack
            logs={
              localRoom === 'garden'
                ? hotpotToasts.filter((entry) => entry.ingredient.tier !== 'common')
                : hotpotToasts
            }
          />
        )}

        {/* New Year Open Plaza: Backyard Garden & Fishing Overlay */}
        {openPlaza && localRoom === 'garden' && (
          <NewYearGardenOverlay
            playersInGarden={playersInGarden}
            currentUserId={currentUserId}
            carriedIngredient={myCarriedIngredient}
            nyBuff={currentPlayer?.nyBuff ?? null}
            gardenPlots={gardenPlots}
            getNow={getNow}
            onGardenPlotAction={onGardenPlotAction}
            collectedDreamIds={collectedDreamIds}
            interactionLocked={isReadyLocked}
            onLockedInteract={guardReadyLock}
            getLivePlayerPos={() =>
              engineRef.current?.getPlayerPosition(currentUserId) ?? null
            }
            onFishStateChange={(fish, standPos) => {
              if (!onMovePose || !openPlaza || !isWaiting) return;
              const liveMe = latestMeRef.current;
              if (fish !== null && isReadyLockedRef.current) return;
              if (fish === null && !liveMe?.pos?.fish) return;
              const now = getNowRef.current();
              lastMoveSentAtRef.current = Date.now();
              onMovePose({
                x: standPos?.x ?? liveMe?.pos?.x ?? 50,
                y: standPos?.y ?? liveMe?.pos?.y ?? 62,
                c: null,
                pr: null,
                em: null,
                ef: null,
                r: liveMe?.pos?.r ?? 'garden',
                carry: liveMe?.pos?.carry ?? null,
                hp: liveMe?.pos?.hp ?? null,
                fish,
                t: now,
              });
            }}
            onAcquireIngredient={handleAcquireIngredient}
            onDiscardIngredient={handleDiscardIngredient}
            onReturnToPlaza={() => handleSwitchRoom('plaza')}
            onWalkTo={(xPct, yPct) => {
              if (!isWaiting || hostStarting || isCurrentDead || !onMovePose) return;
              cancelPendingPose();
              const tx = Math.max(6, Math.min(94, xPct));
              const ty = Math.max(24, Math.min(90, yPct));
              engineRef.current?.emitClickPing(tx, ty);
              lastMoveSentAtRef.current = Date.now();
              onMovePose({
                x: tx,
                y: ty,
                c: null,
                pr: null,
                em: null,
                ef: null,
                r: 'garden',
                carry: currentPlayer?.pos?.carry ?? null,
                hp: currentPlayer?.pos?.hp ?? null,
                t: getNowRef.current(),
              });
            }}
            walkCancelTick={gardenWalkCancelTick}
            onGardenStateChange={setGardenState}
            onGardenBurst={(xPct, yPct, kind) =>
              engineRef.current?.emitGardenBurst(xPct, yPct, kind)
            }
            onGardenPlotAnim={(plotIdx, kind, cropId) =>
              engineRef.current?.triggerGardenPlotAnim(plotIdx, kind, cropId)
            }
            onCampfireDance={(pos) => {
              if (!isWaiting || hostStarting || isCurrentDead || !onMovePose) return;
              cancelPendingPose();
              const liveMe = latestMeRef.current;
              engineRef.current?.emitGardenBurst(pos.x, pos.y, 'plant');
              lastMoveSentAtRef.current = Date.now();
              onMovePose({
                x: pos.x,
                y: pos.y,
                c: null,
                pr: null,
                em: '💃 營火熱舞！',
                ef: null,
                r: 'garden',
                carry: liveMe?.pos?.carry ?? null,
                hp: liveMe?.pos?.hp ?? null,
                t: getNowRef.current(),
              });
            }}
          />
        )}

        {/* Central Table Interactive Controls & Turntable Deck Overlay (omitted in New Year open plaza) */}
        {!openPlaza && (
        <div
          className="pointer-events-none absolute left-1/2 top-[54.5%] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
          style={{ zIndex: 30 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isPlayingStage ? (
              tableTheme === 'turntable' ? (
                <motion.div
                  key="center-turntable"
                  initial={{ opacity: 0, scale: 0.55, rotate: -36 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.6, rotate: 20 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  className="relative flex items-center justify-center"
                >
                  <div className="relative flex items-center gap-2 rounded-2xl border-2 border-stone-700/90 bg-gradient-to-b from-stone-800 via-stone-900 to-stone-950 px-2.5 py-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.45)] sm:gap-3 sm:px-4 sm:py-2">
                    <div className="relative flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full border-2 border-stone-400/60 bg-stone-950 p-[3px] shadow-inner sm:h-[78px] sm:w-[78px]">
                      <div
                        className={`relative flex h-full w-full items-center justify-center rounded-full ${
                          isTurntableSpinning ? 'animate-spin' : ''
                        }`}
                        style={{
                          animationDuration: '3.2s',
                          backgroundImage:
                            'repeating-radial-gradient(circle at center, #141417 0px, #141417 2px, #27272a 2.5px, #18181b 4px)',
                        }}
                      >
                        {stageMode === 'reveal' && turntableArtworkUrl ? (
                          <div className="relative h-7 w-7 overflow-hidden rounded-full border border-white/60 shadow-sm sm:h-9 sm:w-9">
                            <img
                              src={turntableArtworkUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-stone-800 bg-stone-200" />
                          </div>
                        ) : (
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-full border border-white/30 shadow-inner sm:h-9 sm:w-9 ${
                              stageMode === 'picking'
                                ? 'bg-gradient-to-br from-violet-500 to-indigo-700'
                                : stageMode === 'reveal'
                                  ? 'bg-gradient-to-br from-emerald-400 to-teal-600'
                                  : 'bg-gradient-to-br from-violet-500 via-fuchsia-500 to-rose-500'
                            }`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full border border-stone-900/60 bg-stone-100" />
                          </div>
                        )}
                      </div>
                      {stageMode === 'question' && (
                        <div
                          className={`absolute flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-black tabular-nums shadow-sm sm:h-9 sm:w-9 sm:text-xs ${
                            (remainingSec ?? 30) <= 5
                              ? 'animate-pulse border-rose-200 bg-rose-600/95 text-white'
                              : 'border-violet-200/80 bg-stone-900/85 text-amber-300'
                          }`}
                        >
                          {remainingSec ?? 30}s
                        </div>
                      )}
                      {stageMode === 'picking' && (
                        <div className="absolute flex h-7 w-7 items-center justify-center rounded-full bg-violet-600/90 text-xs shadow-sm sm:h-9 sm:w-9 sm:text-sm">
                          🎤
                        </div>
                      )}
                    </div>

                    <div className="relative h-[54px] w-3 shrink-0 sm:h-[70px] sm:w-4">
                      <div className="absolute right-0 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-stone-400 bg-gradient-to-br from-stone-200 to-stone-500 shadow-sm sm:h-4 sm:w-4">
                        <span className="h-1.5 w-1.5 rounded-full bg-stone-700" />
                      </div>
                      <div
                        className="absolute right-[5px] top-2.5 origin-top transition-transform duration-700 ease-in-out sm:right-[6px]"
                        style={{
                          transform: isTurntableSpinning
                            ? 'rotate(24deg)'
                            : 'rotate(-6deg)',
                        }}
                      >
                        <div className="h-8 w-[2.5px] rounded-full bg-gradient-to-b from-stone-200 via-stone-300 to-stone-400 sm:h-11" />
                        <div className="-ml-[2.5px] -mt-0.5 h-2.5 w-2 rounded-xs border border-stone-600 bg-gradient-to-b from-violet-400 to-stone-900" />
                      </div>
                    </div>
                  </div>

                  {stageMode === 'reveal' && isCurrentHost && nextActionLabel && onNextAction ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onNextAction();
                      }}
                      className={`pointer-events-auto absolute -bottom-4 left-1/2 inline-flex -translate-x-1/2 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border-2 border-white px-3 py-1 text-[10px] font-black text-white shadow-lg transition hover:scale-105 active:scale-95 sm:px-3.5 sm:text-xs ${
                        nextActionHighlight
                          ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                          : 'bg-gradient-to-r from-violet-600 to-fuchsia-600'
                      }`}
                    >
                      <span>{nextActionLabel}</span>
                      <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </button>
                  ) : (
                    <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/25 bg-stone-900/90 px-2.5 py-0.5 text-[9px] font-black tracking-wide text-amber-100 shadow-md tabular-nums sm:text-[10px]">
                      {stageMode === 'picking'
                        ? `🎤 挑歌中${remainingSec !== undefined ? `・${remainingSec}s` : ''}`
                        : stageMode === 'reveal'
                          ? nextWaitingText || '🎵 正解揭曉'
                          : `${answeredPlayerIds.length}/${totalGuessers ?? players.length} 猜中`}
                    </div>
                  )}
                </motion.div>
              ) : stageMode === 'picking' ? (
                <motion.div
                  key="center-picking"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.65 }}
                  className="flex flex-col items-center"
                >
                  <div className="rounded-xl border-2 border-violet-200 bg-violet-600 px-3 py-1 text-xs font-black text-white shadow-md sm:text-sm">
                    🎤 挑歌出題中
                  </div>
                  {remainingSec !== undefined && (
                    <span className="mt-1 rounded-full bg-stone-900/70 px-2 py-0.5 text-[9px] font-bold text-amber-100 tabular-nums sm:text-[10px]">
                      剩餘 {remainingSec}s
                    </span>
                  )}
                </motion.div>
              ) : stageMode === 'reveal' ? (
                <motion.div
                  key="center-reveal"
                  initial={{ opacity: 0, scale: 0.55 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.65 }}
                  className="flex flex-col items-center gap-1.5"
                >
                  <div className="rounded-xl border-2 border-emerald-200 bg-emerald-600 px-3 py-0.5 text-xs font-black text-white shadow-md sm:text-sm">
                    正解 {correctOptionLabel || ''}
                  </div>
                  {isCurrentHost && nextActionLabel && onNextAction ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onNextAction();
                      }}
                      className={`pointer-events-auto inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border-2 border-white px-3 py-1 text-[10px] font-black text-white shadow-lg transition hover:scale-105 active:scale-95 sm:px-3.5 sm:text-xs ${
                        nextActionHighlight
                          ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                          : 'bg-gradient-to-r from-rose-500 to-amber-500'
                      }`}
                    >
                      <span>{nextActionLabel}</span>
                      <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </button>
                  ) : nextWaitingText ? (
                    <span className="whitespace-nowrap rounded-full bg-stone-900/75 px-2 py-0.5 text-[9px] font-bold text-amber-100 shadow-sm sm:text-[10px]">
                      {nextWaitingText}
                    </span>
                  ) : null}
                </motion.div>
              ) : (
                <motion.div
                  key="center-question"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  className="flex flex-col items-center"
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-xs font-black tabular-nums shadow-md sm:h-12 sm:w-12 sm:text-sm ${
                      (remainingSec ?? 30) <= 5
                        ? 'animate-pulse border-rose-200 bg-rose-600 text-white'
                        : 'border-amber-200 bg-stone-900 text-amber-300'
                    }`}
                  >
                    {remainingSec ?? 30}s
                  </div>
                  <span className="mt-1 rounded-full bg-stone-900/70 px-2 py-0.5 text-[9px] font-bold text-amber-100 tabular-nums sm:text-[10px]">
                    {answeredPlayerIds.length}/{totalGuessers ?? players.length} 已答
                  </span>
                </motion.div>
              )
            ) : (
              <motion.div
                key="center-waiting"
                initial={{ opacity: 0, scale: 0.65 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.52, rotate: -18 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="pointer-events-auto flex flex-col items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                {isCurrentHost ? (
                  <button
                    type="button"
                    disabled={!canStartGame || hostStarting}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (canStartGame && !hostStarting) {
                        onStartGame?.();
                      }
                    }}
                    title={
                      hostStarting
                        ? '入座中，即將開始...'
                        : canStartGame
                          ? '點擊開始遊戲！'
                          : startBlockedReason ||
                            `等待所有玩家坐上椅子準備（${resolvedReadyCount}/${resolvedTotalReady}）`
                    }
                    className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 text-white shadow-md transition sm:h-15 sm:w-15 ${
                      hostStarting
                        ? 'border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500'
                        : canStartGame
                          ? 'cursor-pointer border-emerald-100 bg-gradient-to-b from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_0_20px_rgba(16,185,129,0.65)] ring-4 ring-emerald-300/60 hover:scale-105 hover:brightness-105 active:scale-95'
                          : 'cursor-not-allowed border-stone-300/80 bg-gradient-to-b from-stone-400 to-stone-500 opacity-90'
                    }`}
                  >
                    {canStartGame && !hostStarting && (
                      <span className="pointer-events-none absolute -inset-1 animate-ping rounded-full border-2 border-emerald-300/60" />
                    )}
                    {hostStarting ? (
                      <Loader2 className="h-5 w-5 animate-spin sm:h-6 sm:w-6" />
                    ) : canStartGame ? (
                      <>
                        <Play className="ml-0.5 h-4 w-4 fill-current sm:h-5 sm:w-5" />
                        <span className="mt-0.5 text-[9px] font-black leading-none sm:text-[10px]">
                          開始
                        </span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5 opacity-90 sm:h-4 sm:w-4" />
                        <span className="mt-0.5 text-[8px] font-black leading-none opacity-95 sm:text-[9px]">
                          等待中
                        </span>
                      </>
                    )}
                  </button>
                ) : (
                  <div
                    className={`flex h-11 w-11 flex-col items-center justify-center rounded-full border-2 text-white shadow-md sm:h-13 sm:w-13 ${
                      allReadyDone
                        ? 'border-emerald-100 bg-gradient-to-b from-emerald-400 to-teal-600 shadow-[0_0_16px_rgba(16,185,129,0.5)]'
                        : 'border-stone-300/80 bg-gradient-to-b from-stone-400 to-stone-500 opacity-90'
                    }`}
                  >
                    {allReadyDone ? (
                      <Check className="h-5 w-5 stroke-[3] sm:h-6 sm:w-6" />
                    ) : (
                      <span className="text-base leading-none sm:text-lg">
                        ⚡
                      </span>
                    )}
                  </div>
                )}

                <span
                  className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-black tracking-wide shadow-sm tabular-nums sm:text-[10px] ${
                    allReadyDone
                      ? 'bg-emerald-700/95 text-emerald-50 ring-1 ring-emerald-200/70'
                      : 'bg-stone-900/75 text-amber-100'
                  }`}
                >
                  已準備 {resolvedReadyCount}/{resolvedTotalReady}
                </span>

                {startBlockedReason && !hostStarting && (
                  <span className="whitespace-nowrap rounded-full border border-amber-200/80 bg-amber-500/95 px-2 py-0.5 text-[8px] font-black text-white shadow-sm sm:text-[9px]">
                    {startBlockedReason}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        )}

        {/* Compact toggle button to hide/show other players' nameplates in crowded rooms */}
        {isWaiting && players.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              sfx.click();
              setHideOtherNames((prev) => !prev);
            }}
            title={hideOtherNames ? '顯示其他玩家名牌' : '隱藏其他玩家名牌'}
            aria-label={hideOtherNames ? '顯示其他玩家名牌' : '隱藏其他玩家名牌'}
            className={`absolute bottom-2.5 left-2.5 inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-black shadow-sm backdrop-blur-xs transition active:scale-95 ${
              hideOtherNames
                ? 'border-amber-300/80 bg-amber-500/90 text-stone-950'
                : 'border-white/30 bg-stone-950/60 text-white/90 hover:bg-stone-950/80'
            }`}
            style={{ zIndex: 42 }}
          >
            {hideOtherNames ? (
              <EyeOff className="h-3 w-3 shrink-0" />
            ) : (
              <Eye className="h-3 w-3 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {hideOtherNames ? '只看自己' : '隱藏名牌'}
            </span>
          </button>
        )}

        {/* Crisp HTML Nameplates & Speech/Status Bubbles — locked to PixiJS at 60fps via direct DOM transform */}
        {playerRenderList.map(({ player, isHost, isMe, isOffline, compactBody, statusChip }) => (
          <React.Fragment key={`ov-${player.id}`}>
            <div
              ref={(el) => {
                if (el) nameplateRefs.current.set(player.id, el);
                else nameplateRefs.current.delete(player.id);
              }}
              className={`pointer-events-none absolute left-0 top-0 will-change-transform transition-opacity duration-150 ${
                !isMe && hideOtherNames
                  ? 'opacity-0'
                  : !isMe && isLargeRoom
                    ? 'opacity-80'
                    : 'opacity-100'
              }`}
              style={{
                transform: 'translate3d(-999px, -999px, 0)',
              }}
            >
              {isMe && isWaiting && (
                <div className="mb-0.5 flex justify-center">
                  <span className="inline-block animate-bounce text-[9px] leading-none text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    ▼
                  </span>
                </div>
              )}
              <div
                className={`flex items-center gap-0.5 whitespace-nowrap rounded-full font-black shadow-sm ${
                  isLargeRoom
                    ? 'px-1 py-0 text-[7px] leading-tight sm:text-[8.5px]'
                    : compactBody
                      ? 'px-1 py-0 text-[8px] leading-tight sm:text-[9px]'
                      : 'px-1 py-0 text-[9px] leading-tight sm:px-1.5 sm:py-0.5 sm:text-[10px]'
                } ${
                  isMe
                    ? 'bg-stone-900 text-white ring-1 ring-amber-300 sm:ring-2'
                    : 'bg-white/95 text-stone-800 ring-1 ring-stone-300/80'
                }`}
              >
                <span
                  className={`h-1 w-1 shrink-0 rounded-full sm:h-1.5 sm:w-1.5 ${
                    player.online ? 'bg-emerald-500' : 'bg-stone-400'
                  }`}
                />
                {isHost && (
                  <Crown className="h-2 w-2 shrink-0 text-amber-400 sm:h-2.5 sm:w-2.5" />
                )}
                <span
                  className={
                    isLargeRoom
                      ? 'max-w-[44px] truncate sm:max-w-[52px]'
                      : 'max-w-[54px] truncate sm:max-w-[66px]'
                  }
                >
                  {player.name}
                </span>
                {openPlaza && (() => {
                  const carried = getIngredientById(player.pos?.carry);
                  if (!carried) return null;
                  return (
                    <span
                      className="ml-0.5 inline-flex items-center rounded bg-amber-100/95 px-0.5 text-[8.5px] leading-none text-stone-900 ring-1 ring-amber-300/80 sm:text-[9.5px]"
                      title={`帶著 ${carried.name}`}
                    >
                      <IngredientIcon id={carried.id} emoji={carried.emoji} />
                    </span>
                  );
                })()}
                {isOffline && (
                  <span className="rounded bg-stone-200 px-1 py-0 text-[8px] font-black leading-tight text-stone-600">
                    離線
                  </span>
                )}
              </div>
            </div>

            {openPlaza && (() => {
              const carried = getIngredientById(player.pos?.carry);
              if (!carried) return null;
              return (
                <div
                  ref={(el) => {
                    if (el) carryRefs.current.set(player.id, el);
                    else carryRefs.current.delete(player.id);
                  }}
                  className="pointer-events-none absolute left-0 top-0 will-change-transform"
                  style={{
                    transform: 'translate3d(-999px, -999px, 0)',
                  }}
                >
                  <span className="inline-block select-none text-[22px] leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] sm:text-[26px]">
                    <IngredientIcon
                      id={carried.id}
                      emoji={carried.emoji}
                      className="inline-block h-6 w-6 sm:h-7 sm:w-7"
                    />
                  </span>
                </div>
              );
            })()}

            {statusChip && (
              <div
                ref={(el) => {
                  if (el) bubbleRefs.current.set(player.id, el);
                  else bubbleRefs.current.delete(player.id);
                }}
                className="pointer-events-none absolute left-0 top-0 will-change-transform"
                style={{
                  transform: 'translate3d(-999px, -999px, 0)',
                }}
              >
                <div
                  className={`whitespace-nowrap rounded-xl border px-2 py-0.5 text-[10px] font-black shadow-sm sm:text-[11px] ${statusChip.tone}`}
                >
                  {statusChip.text}
                </div>
              </div>
            )}
          </React.Fragment>
        ))}

        {/* Walk-to-Door Map Transition Curtain */}
        <AnimatePresence>
          {openPlaza &&
            roomTransition &&
            (roomTransition.phase === 'closing' || roomTransition.phase === 'opening') && (
              <motion.div
                key="room-door-transition"
                initial={{ opacity: 0 }}
                animate={{ opacity: roomTransition.phase === 'closing' ? 1 : 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-3xl bg-[#181224]/90 backdrop-blur-[2px]"
                style={{ zIndex: 420 }}
              >
                <motion.div
                  initial={{ scale: 0.9, y: 4 }}
                  animate={{ scale: 1, y: 0 }}
                  className="inline-flex items-center gap-2 rounded-full border border-amber-300/70 bg-stone-950/90 px-4 py-2 text-xs font-black text-amber-200 shadow-xl"
                >
                  <span className="text-base">
                    {roomTransition.target === 'garden' ? '🌿' : '🍲'}
                  </span>
                  <span>
                    {roomTransition.target === 'garden'
                      ? '前往後院菜園・魚池...'
                      : '回到跨年圍爐廣場...'}
                  </span>
                </motion.div>
              </motion.div>
            )}
        </AnimatePresence>

        {/* Floating Pet Interaction Menu (Cat: Pet/Wand, Dog: Pet/Frisbee/Ball) */}
        <AnimatePresence>
          {isWaiting && petMenu && (!openPlaza || localRoom === 'plaza') && (
            <motion.div
              key={`pet-menu-${petMenu.kind}`}
              initial={{ opacity: 0, scale: 0.85, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85, y: 6 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-none absolute inset-x-2 flex -translate-y-full"
              style={{
                top: `${Math.max(28, Math.min(82, petMenu.yPct - 5))}%`,
                justifyContent:
                  petMenu.xPct < 34
                    ? 'flex-start'
                    : petMenu.xPct > 66
                      ? 'flex-end'
                      : 'center',
                zIndex: 340,
              }}
            >
              <div className="pointer-events-auto flex max-w-full flex-col items-center gap-1.5 rounded-2xl border border-amber-300/80 bg-stone-950/92 px-2 py-1.5 text-white shadow-xl backdrop-blur-sm sm:px-2.5 sm:py-2">
                <div className="flex w-full items-center justify-between gap-2 px-0.5">
                  <span className="flex items-center gap-1 whitespace-nowrap text-[11px] font-black text-amber-200">
                    {petMenu.kind === 'cat' ? '🐱 橘貓' : '🐶 邊牧'}
                    {petMenu.kind === 'cat' && catFatLevel > 0 && (
                      <span className="rounded-full bg-amber-500/30 px-1.5 py-0.2 text-[9px] font-black text-amber-100 ring-1 ring-amber-300/40">
                        {catFatLevel === 3 ? '超圓胖' : catFatLevel === 2 ? '圓滾滾' : '微發福'}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label="關閉互動選單"
                    onClick={() => setPetMenu(null)}
                    className="cursor-pointer rounded-full px-1 text-[11px] font-black text-stone-400 transition hover:bg-white/10 hover:text-white"
                  >
                    ×
                  </button>
                </div>
                <div className="flex items-center gap-1 sm:gap-1.5">
                  {petMenu.kind === 'cat' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCatMenuAction('pet')}
                        className="cursor-pointer whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-black text-white transition hover:bg-white/20 active:scale-95 sm:px-2.5 sm:text-[11px]"
                      >
                        🤚 撫摸
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCatMenuAction('wand')}
                        className="cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-400 to-rose-400 px-2 py-1 text-[10px] font-black text-stone-950 shadow-sm transition hover:brightness-110 active:scale-95 sm:px-2.5 sm:text-[11px]"
                      >
                        🪶 玩逗貓棒
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCatMenuAction('scratch')}
                        className="cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-orange-300 to-amber-300 px-2 py-1 text-[10px] font-black text-stone-950 shadow-sm transition hover:brightness-110 active:scale-95 sm:px-2.5 sm:text-[11px]"
                      >
                        🪵 貓抓板
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDogMenuAction('pet')}
                        className="cursor-pointer whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-black text-white transition hover:bg-white/20 active:scale-95 sm:px-2.5 sm:text-[11px]"
                      >
                        🤚 撫摸
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDogMenuAction('frisbee')}
                        className="cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 px-2 py-1 text-[10px] font-black text-stone-950 shadow-sm transition hover:brightness-110 active:scale-95 sm:px-2.5 sm:text-[11px]"
                      >
                        🥏 丟飛盤
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDogMenuAction('ball')}
                        className="cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-lime-400 to-emerald-400 px-2 py-1 text-[10px] font-black text-stone-950 shadow-sm transition hover:brightness-110 active:scale-95 sm:px-2.5 sm:text-[11px]"
                      >
                        🎾 玩球
                      </button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Kick Victim Crisp Label Overlay */}
        {isWaiting && activeKick && kickElapsed < 3550 && (
          <div
            className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center gap-0.5 transition-opacity duration-300"
            style={{
              left: `${activeKick.event.targetX}%`,
              top: `${activeKick.event.targetY}%`,
              zIndex: 250,
              opacity: kickElapsed > 2950 ? Math.max(0, 1 - (kickElapsed - 2950) / 600) : 1,
            }}
          >
            <span className="-mt-14 whitespace-nowrap rounded-xl border border-rose-200 bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white shadow-sm">
              {kickElapsed < 440 ? '😱 糟糕！' : '💥 被踢出房間！'}
            </span>
            <span className="mt-10 whitespace-nowrap rounded-full bg-white/95 px-1.5 py-0.5 text-[10px] font-black text-stone-800 shadow-sm ring-1 ring-rose-300">
              {activeKick.event.targetName}
            </span>
          </div>
        )}
      </div>

      {/* Sleek External Plaza Control Bar for New Year Open-Plaza Mode (replaces removed central table) */}
      {openPlaza && (
        <div className="space-y-1.5">
          {plazaNotice && (
            <div className="rounded-xl border border-amber-300/60 bg-stone-950/90 px-3 py-1.5 text-center text-xs font-black text-amber-200 shadow-sm">
              {plazaNotice}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#241634] via-[#3a1938] to-[#241634] px-3 py-2.5 text-amber-50 shadow-md">
            {/* Points Display Only */}
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/55 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-black text-amber-200 tabular-nums">
                🪙 {currentPlayer?.plazaPts ?? 0} 積分
              </span>
            </div>

            {/* Ready / Start Game Controls (moved off the removed central table) */}
            <div className="ml-auto flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-black tabular-nums ${
                  allReadyDone
                    ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-300/50'
                    : 'bg-white/10 text-amber-200'
                }`}
              >
                已準備 {resolvedReadyCount}/{resolvedTotalReady}
              </span>
              {isCurrentHost ? (
                <button
                  type="button"
                  disabled={!canStartGame || hostStarting}
                  onClick={() => {
                    if (canStartGame && !hostStarting) onStartGame?.();
                  }}
                  title={startBlockedReason || '開始遊戲'}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-black shadow-md transition active:scale-95 ${
                    hostStarting
                      ? 'bg-amber-400 text-stone-950'
                      : canStartGame
                        ? 'cursor-pointer bg-gradient-to-r from-emerald-400 to-teal-500 text-stone-950 hover:brightness-110'
                        : 'cursor-not-allowed bg-white/15 text-stone-300'
                  }`}
                >
                  {hostStarting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      開始中...
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      開始{gameTitle ? `「${gameTitle}」` : '遊戲'}
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={hostStarting || !onToggleReady}
                  onClick={() => {
                    if (!onToggleReady) return;
                    sfx.ready();
                    onToggleReady();
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-black shadow-md transition active:scale-95 ${
                    !onToggleReady
                      ? 'cursor-not-allowed bg-white/15 text-stone-300'
                      : isCurrentReady
                        ? 'cursor-pointer bg-emerald-500 text-white hover:bg-emerald-600'
                        : 'cursor-pointer bg-gradient-to-r from-amber-400 to-rose-500 text-stone-950 hover:brightness-110'
                  }`}
                >
                  {!onToggleReady ? (
                    <>🎮 遊戲進行中</>
                  ) : isCurrentReady ? (
                    <>
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                      已準備（取消）
                    </>
                  ) : (
                    <>⚡ 準備開戰</>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <NewYearGachaponModal
        open={openPlaza && gachaponOpen}
        onClose={() => setGachaponOpen(false)}
        points={currentPlayer?.plazaPts ?? 0}
        ownedOutfits={currentPlayer?.nyOutfits ?? []}
        equippedOutfit={currentPlayer?.nyOutfit ?? null}
        ownedTrails={currentPlayer?.nyTrails ?? []}
        equippedTrail={currentPlayer?.nyTrail ?? null}
        ownedPets={currentPlayer?.nyPets ?? []}
        equippedPet={currentPlayer?.nyPet ?? null}
        hasCarriedIngredient={Boolean(myCarriedIngredient)}
        carriedItemName={myCarriedIngredient?.name ?? null}
        collectedDreamIds={collectedDreamIds}
        onPullResult={(reward: GachaponReward, costPts: number) => {
          const isDupOutfit = reward.kind === 'outfit' && !reward.isNew;
          const ptsDelta = isDupOutfit ? -costPts + 5 : -costPts;
          if (reward.kind === 'outfit') {
            onUpdatePlazaPlayer?.(
              {},
              {
                plazaPtsDelta: ptsDelta,
                addOutfitId: reward.isNew ? reward.outfit.id : undefined,
              }
            );
            showPlazaNotice(
              reward.isNew
                ? `獲得動漫聯名時裝「${reward.outfit.name}」（《${reward.outfit.series}》）！`
                : `抽到重複時裝「${reward.outfit.name}」，已返還 +5 積分`
            );
          } else {
            const now = getNowRef.current();
            lastMoveSentAtRef.current = Date.now();
            const replaced = myCarriedIngredient ? `（已取代「${myCarriedIngredient.name}」）` : '';
            onUpdatePlazaPlayer?.(
              {
                pos: {
                  x: currentPlayer?.pos?.x ?? 50,
                  y: currentPlayer?.pos?.y ?? 62,
                  c: null,
                  pr: null,
                  em: null,
                  ef: null,
                  r: localRoom,
                  carry: reward.ingredient.id,
                  hp: currentPlayer?.pos?.hp ?? null,
                  t: now,
                },
              },
              { plazaPtsDelta: ptsDelta }
            );
            showPlazaNotice(
              reward.ingredient.id === 'cat_food' || reward.ingredient.id === 'dog_food'
                ? `轉蛋獲得「${reward.ingredient.name}」！${replaced}`
                : `轉蛋獲得食材「${reward.ingredient.name}」！${replaced}`
            );
          }
        }}
        onBuyPetFood={(foodId, costPts) => {
          const item = getIngredientById(foodId);
          if (!item) return;
          const now = getNowRef.current();
          lastMoveSentAtRef.current = Date.now();
          const replaced = myCarriedIngredient ? `（已取代「${myCarriedIngredient.name}」）` : '';
          onUpdatePlazaPlayer?.(
            {
              pos: {
                x: currentPlayer?.pos?.x ?? 50,
                y: currentPlayer?.pos?.y ?? 62,
                c: null,
                pr: null,
                em: null,
                ef: null,
                r: localRoom,
                carry: foodId,
                hp: currentPlayer?.pos?.hp ?? null,
                t: now,
              },
            },
            { plazaPtsDelta: -costPts }
          );
          showPlazaNotice(
            `${item.emoji} 已兌換「${item.name}」！${replaced}${
              foodId === 'cat_food' ? '快去餵橘貓吧～' : '快去餵邊牧吧～'
            }`
          );
        }}
        onBuyToy={(toyId, costPts) => {
          const now = getNowRef.current();
          onUpdatePlazaPlayer?.(
            { toy: toyId, toyAt: now },
            { plazaPtsDelta: -costPts }
          );
          setGachaponOpen(false);
          const meta =
            toyId === 'bubble_machine'
              ? '🫧 已啟動泡泡機！持續噴射泡泡 10 秒，快看狗狗會不會跳起來抓！'
              : toyId === 'sparkler'
                ? '🎇 已點燃仙女棒！金色火花將持續 10 秒～'
                : '🎈 已拿到氣球！10 秒後氣球會飄向天空飛走喔～';
          showPlazaNotice(meta);
        }}
        onEquipOutfit={(outfitId: string | null) => {
          onUpdatePlazaPlayer?.({ nyOutfit: outfitId });
        }}
        onBuyOrEquipTrail={(trailId: NyTrailId, costPts: number, isBuy: boolean) => {
          const item = NY_TRAIL_ITEMS.find((t) => t.id === trailId);
          onUpdatePlazaPlayer?.(
            { nyTrail: trailId },
            isBuy
              ? { plazaPtsDelta: -costPts, addTrailId: trailId }
              : undefined
          );
          if (item) {
            showPlazaNotice(
              isBuy
                ? `✨ 兌換並裝備了「${item.name}」！走動時會留下專屬效果喔～`
                : `✨ 已裝備「${item.name}」！`
            );
          }
        }}
        onUnequipTrail={() => {
          onUpdatePlazaPlayer?.({ nyTrail: null });
          showPlazaNotice('已卸下腳印／拖尾效果');
        }}
        onBuyOrEquipPet={(petId: NyShopPetId, costPts: number, isBuy: boolean) => {
          const item = NY_PET_ITEMS.find((pt) => pt.id === petId);
          onUpdatePlazaPlayer?.(
            { nyPet: petId },
            isBuy
              ? { plazaPtsDelta: -costPts, addPetId: petId }
              : undefined
          );
          if (item) {
            showPlazaNotice(
              isBuy
                ? `🐾 兌換並帶上了隨行寵物「${item.name}」！`
                : `🐾 已切換隨行寵物「${item.name}」！`
            );
          }
        }}
        onUnequipPet={() => {
          onUpdatePlazaPlayer?.({ nyPet: null });
          showPlazaNotice('已收回隨行寵物');
        }}
      />
    </div>
  );
};
