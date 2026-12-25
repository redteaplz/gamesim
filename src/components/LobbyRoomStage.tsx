import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Check,
  Copy,
  Crown,
  Link2,
  Loader2,
  Lock,
  MousePointerClick,
  Play,
  Share2,
} from 'lucide-react';
import type { QuizRoundResultItem } from '../games/quick-quiz/types';
import {
  distance2D,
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
  GiftEffect,
  KickEvent,
  PlayerLobbyPose,
  PlayerPoseEffect,
  PlayerState,
  RoomPropId,
} from '../platform/types';
import { formatScore, sfx } from '../platform/utils';
import {
  ChristmasSnowOverlay,
  ChristmasTreeProp,
  ChristmasWallLights,
  ChristmasWreath,
  getGiftEmote,
  GIFT_EFFECT_MS,
  GIFT_UNWRAP_MS,
  GiftBoxUnwrapOverlay,
  GiftEffectAura,
  isGiftEffect,
  pickRandomGift,
} from './ChristmasDecor';
import { CrewmateBody } from './CrewmateAvatar';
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
  /** Active visual theme ('default' | 'christmas') */
  theme?: AppThemeId;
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
  effectType?: PlayerPoseEffect | null;
  effectStartAt?: number;
  effectUntil?: number;
  effectPoseTs?: number;
  effectEmote?: string;
  respawnForTs?: number;
  chatText?: string;
  chatShownAt?: number;
  lastChatTs?: number;
}

const COFFEE_DRINK_MS = 1250;
const COFFEE_EFFECT_MS = 5000;
const CHAT_BUBBLE_MS = 4200;
const GIANT_ANIMATE = {
  scale: [1, 1.28, 1.06, 1.54, 1.34, 1.78],
  y: [0, -6, 0, -9, -2, 0],
};
const GIANT_RESET = { scale: 1, y: 0 };
const GIANT_TRANSITION = {
  duration: 0.95,
  times: [0, 0.2, 0.36, 0.58, 0.78, 1],
  ease: 'easeInOut' as const,
};
const GIANT_RESET_TRANSITION = { duration: 0.35, ease: 'easeOut' as const };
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
}) => {
  const isXmas = theme === 'christmas';
  const isWaiting = stageMode === 'waiting';
  const isPlayingStage = !isWaiting;
  const stageRef = useRef<HTMLDivElement>(null);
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
    aspectW: number;
    aspectH: number;
  } | null>(null);
  const [kickElapsed, setKickElapsed] = useState(0);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: 1000,
    h: 540,
  });
  const [clickPing, setClickPing] = useState<{
    x: number;
    y: number;
    key: number;
  } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setStageSize((prev) =>
          prev.w === el.clientWidth && prev.h === el.clientHeight
            ? prev
            : { w: el.clientWidth, h: el.clientHeight }
        );
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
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

  // Deterministic seat mapping used in playing stage so ALL clients see identical seating order
  const playingSeatMap = useMemo(
    () => resolveSeatAssignments(sortedPlayers, maxPlayers),
    [sortedPlayers, maxPlayers]
  );

  // Signature of synced player poses & quick chats to react immediately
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

  // Sync incoming player.pos & player.chat updates into local tween visual states (zero RTDB writes)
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
          // Brand new arrival: drops from ceiling directly onto synced target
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

        const movedDist = distance2D(existing.x, existing.y, targetX, targetY);
        if (movedDist > 0.5 || poseTs !== existing.lastPoseTs) {
          const speed = p.id === hostId && hostStarting ? 42 : 28;
          const rawDur =
            movedDist > 0.5
              ? Math.min(1.8, Math.max(0.32, movedDist / speed))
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
            p.pos?.pr === 'coffee' && poseTs !== existing.lastPoseTs;
          const coffeeEffect: CoffeeEffect =
            p.pos?.ef === 'giant' || p.pos?.ef === 'dead' ? p.pos.ef : 'glow';
          const triggeredGift =
            p.pos?.pr === 'jukebox' &&
            poseTs !== existing.lastPoseTs &&
            isGiftEffect(p.pos?.ef);
          const giftEffect = isGiftEffect(p.pos?.ef) ? p.pos.ef : null;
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
                  effectEmote:
                    p.pos?.em ||
                    (coffeeEffect === 'giant'
                      ? '🍄 變超大啦！！'
                      : coffeeEffect === 'dead'
                        ? '💀 喝太濃倒地...'
                        : '☕ 提神一下！'),
                  respawnForTs: coffeeEffect === 'dead' ? poseTs : undefined,
                }
              : triggeredGift && giftEffect
                ? {
                    drinkStartAt: undefined,
                    drinkUntil: undefined,
                    glowStartAt: undefined,
                    glowUntil: undefined,
                    unwrapStartAt: nextArrivesAt - 60,
                    unwrapUntil: nextArrivesAt + GIFT_UNWRAP_MS,
                    effectType: giftEffect,
                    effectStartAt: nextArrivesAt + GIFT_UNWRAP_MS,
                    effectUntil:
                      nextArrivesAt + GIFT_UNWRAP_MS + GIFT_EFFECT_MS,
                    effectPoseTs: poseTs,
                    effectEmote: p.pos?.em || getGiftEmote(giftEffect),
                    respawnForTs: undefined,
                  }
                : p.pos?.pr !== 'coffee' && p.pos?.pr !== 'jukebox'
                  ? hasActiveTimedEffect
                    ? {
                        // Player finished sipping/unwrapping and moved elsewhere: keep active 5s effect!
                        drinkStartAt: undefined,
                        drinkUntil: undefined,
                        unwrapStartAt: undefined,
                        unwrapUntil: undefined,
                      }
                    : {
                        // Player left before finishing (or effect already ended): cancel pending state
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
                        effectEmote: undefined,
                        respawnForTs: undefined,
                      }
                  : {}),
          };
        } else if (hasNewChat) {
          next[p.id] = {
            ...existing,
            ...chatPatch,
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
        v.effectType &&
        v.effectStartAt !== undefined &&
        v.effectUntil !== undefined &&
        clockNow >= v.effectStartAt &&
        clockNow < v.effectUntil &&
        playedEffectPoseRef.current.get(id) !== ts
      ) {
        playedEffectPoseRef.current.set(id, ts);
        if (v.effectType === 'giant') sfx.marioGrow();
        else if (v.effectType === 'dead') sfx.amongUsDeath();
        else if (v.effectType === 'gift_snow') sfx.giftSnow();
        else if (v.effectType === 'gift_candy') sfx.giftCandy();
        else if (v.effectType === 'gift_star') sfx.giftStar();
        else if (v.effectType === 'gift_coal') sfx.giftCoal();
        else sfx.powerup();
      }
    }
  }, [isWaiting, visuals, clockNow]);

  // Lightweight local animation clock (updates while walking, dropping, drinking, unwrapping, chatting, or under timed effects, and triggers 5s death respawn)
  useEffect(() => {
    if (!isWaiting) return;
    const hasActiveTransition = Object.values(visuals).some(
      (v) =>
        clockNow < v.arrivesAt + 620 ||
        (v.greeting && clockNow - v.droppedAt < 2700) ||
        (v.chatShownAt !== undefined &&
          clockNow - v.chatShownAt < CHAT_BUBBLE_MS + 150) ||
        (v.drinkUntil !== undefined && clockNow < v.drinkUntil + 120) ||
        (v.unwrapUntil !== undefined && clockNow < v.unwrapUntil + 120) ||
        (v.glowUntil !== undefined && clockNow < v.glowUntil + 120) ||
        (v.effectUntil !== undefined && clockNow < v.effectUntil + 220)
    );
    if (!hasActiveTransition) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      setClockNow(now);
      setVisuals((prev) => {
        let changed = false;
        const next: Record<string, LocalVisualState> = { ...prev };
        for (const [id, v] of Object.entries(prev)) {
          if (
            v.effectType === 'dead' &&
            v.effectUntil !== undefined &&
            now >= v.effectUntil
          ) {
            changed = true;
            sfx.dropIn();
            next[id] = {
              ...v,
              droppedAt: now,
              arrivesAt: now + 780,
              greeting: '🔄 復活歸隊！',
              drinkStartAt: undefined,
              drinkUntil: undefined,
              unwrapStartAt: undefined,
              unwrapUntil: undefined,
              effectType: null,
              effectStartAt: undefined,
              effectUntil: undefined,
              effectPoseTs: undefined,
              effectEmote: undefined,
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
              effectPoseTs: undefined,
              effectEmote: undefined,
              respawnForTs: undefined,
            };
          }
        }
        return changed ? next : prev;
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [isWaiting, visuals, clockNow]);

  // Watch incoming kickEvent and run the Among Us gun-to-drumstick animation (corpse stays 3s then vanishes)
  useEffect(() => {
    if (!isWaiting || !kickEvent?.id) return;
    if (seenKickIdsRef.current.has(kickEvent.id)) return;
    seenKickIdsRef.current.add(kickEvent.id);
    kickSfxPlayedRef.current = { id: kickEvent.id, shoot: false, death: false };
    setActiveKick({
      event: kickEvent,
      startedAt: Date.now(),
      aspectW: stageRef.current?.clientWidth || 1,
      aspectH: stageRef.current?.clientHeight || 1,
    });
    setKickElapsed(0);
  }, [isWaiting, kickEvent]);

  useEffect(() => {
    if (!activeKick) return;
    const KICK_TOTAL_MS = 3550; // ~450ms aim/shoot + 3000ms drumstick corpse + fade-out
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
    }, 50);
    return () => window.clearInterval(timer);
  }, [activeKick]);

  // Occupied chairs derived directly from synced poses (excluding offline players in waiting) or deterministic map (in playing)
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

  // Active props derived directly from synced poses (once arrived)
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
  const myVisual = visuals[currentUserId];
  const isCurrentDead =
    isWaiting &&
    myVisual?.effectType === 'dead' &&
    myVisual.effectUntil !== undefined &&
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
      if (pendingPoseTimerRef.current !== null) {
        window.clearTimeout(pendingPoseTimerRef.current);
        pendingPoseTimerRef.current = null;
      }
      pendingPoseRef.current = null;
    }
  }, [getNow, isWaiting, hostStarting, isCurrentDead, onMovePose]);

  useEffect(() => {
    return () => {
      if (pendingPoseTimerRef.current !== null) {
        window.clearTimeout(pendingPoseTimerRef.current);
        pendingPoseTimerRef.current = null;
      }
      pendingPoseRef.current = null;
    };
  }, []);

  const emitThrottledPose = (pose: PlayerLobbyPose) => {
    if (!onMovePose) return;
    const nowLocal = Date.now();
    const elapsed = nowLocal - lastMoveSentAtRef.current;
    if (elapsed >= 280) {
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
    }, 280 - elapsed);
  };

  const moveSelfToFloor = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isWaiting || hostStarting || isCurrentDead || !onMovePose) return;
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const target = pushOutsideObstacles(rawX, rawY);
    const localNow = Date.now();
    const serverNow = getNowRef.current();

    setClickPing({ x: target.x, y: target.y, key: localNow });
    const pose: PlayerLobbyPose = {
      x: target.x,
      y: target.y,
      c: null,
      pr: null,
      em: null,
      ef: null,
      t: serverNow,
    };
    // Bypass walk throttle when standing up from a chair so ready cancellation is instant
    if (isCurrentSeated || isCurrentReadyNonHost) {
      cancelPendingPose();
      lastMoveSentAtRef.current = localNow;
      onMovePose(pose);
      return;
    }
    emitThrottledPose(pose);
  };

  const sitSelfOnChair = (chair: ChairDef, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isWaiting || hostStarting || isCurrentDead) return;
    cancelPendingPose();
    const isMyChair = currentPlayer?.pos?.c === chair.id;
    if (occupiedChairIds.has(chair.id) && !isMyChair) return;
    if (onChairClick) {
      onChairClick(chair);
      return;
    }
    if (!onMovePose || isMyChair) return;
    sfx.click();
    const localNow = Date.now();
    lastMoveSentAtRef.current = localNow;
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

  const interactSelfWithProp = (prop: RoomPropDef, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isWaiting || hostStarting) return;
    cancelPendingPose();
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
      } else {
        sfx.dance();
      }
    } else if (prop.id === 'coffee') {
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
    } else {
      sfx.click();
    }
    const localNow = Date.now();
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
      (isXmas && prop.id === 'jukebox')
    ) {
      lastMoveSentAtRef.current = localNow;
      onMovePose(pose);
      return;
    }
    emitThrottledPose(pose);
  };

  const chairSizeClass =
    chairs.length > 12
      ? 'h-6 w-6 sm:h-7 sm:w-7'
      : 'h-8.5 w-8.5 sm:h-10.5 sm:w-10.5';

  const waitingHintText = isCurrentHost
    ? startBlockedReason
      ? `${startBlockedReason}（點「遊戲機」可調整設定）`
      : canStartGame
        ? '全員已準備完成！點擊桌子中央綠色按鈕開始遊戲！'
        : '等所有玩家坐上椅子準備後，即可點中央按鈕開始遊戲'
    : isCurrentReadyNonHost
      ? '已入座準備完成！點地板、衣櫥或原座位即可起身取消'
      : '點擊桌子旁的椅子坐下即準備完成！點「衣櫥」換裝、「遊戲機」看設定';

  return (
    <div className="space-y-2">
      <AnimatePresence initial={false}>
        {isWaiting && (
          <motion.div
            key="waiting-stage-header"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-0.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-stone-700">
                <span>{isXmas ? '🎄 聖誕休息室大廳' : '🛋️ 休息室大廳'}</span>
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                  <MousePointerClick className="h-3 w-3 shrink-0 text-stone-400" />
                  {waitingHintText}
                </span>
                {canAddBot && onAddBot && players.length < maxPlayers && (
                  <button
                    type="button"
                    onClick={onAddBot}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 shadow-xs transition hover:border-rose-300 hover:bg-rose-50"
                  >
                    <Bot className="h-3.5 w-3.5 text-rose-500" /> 投放模擬玩家
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive 2.5D Room Canvas — isolated stacking context & smooth height transition */}
      <div
        ref={stageRef}
        onClick={moveSelfToFloor}
        className={`relative isolate z-0 w-full overflow-hidden rounded-3xl border-2 shadow-lg select-none transition-[height,min-height,max-height,background-color,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isXmas
            ? 'border-emerald-900/25 bg-[#f4efe7] shadow-emerald-950/10'
            : 'border-stone-800/15 bg-[#f7efe6] shadow-stone-900/5'
        } ${
          isPlayingStage
            ? 'h-[46dvh] min-h-[300px] max-h-[420px] sm:h-[400px] sm:max-h-none'
            : 'h-[54dvh] min-h-[370px] max-h-[560px] cursor-pointer sm:h-[540px] sm:max-h-none'
        }`}
        style={{
          backgroundImage: isXmas
            ? 'linear-gradient(to right, rgba(22, 101, 52, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(190, 18, 60, 0.06) 1px, transparent 1px)'
            : 'linear-gradient(to right, rgba(168, 139, 108, 0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(168, 139, 108, 0.11) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
        }}
      >
        {/* Subtle indoor snowfall overlay (GPU-composited CSS, never blocks clicks) */}
        {isXmas && <ChristmasSnowOverlay />}

        {/* Top Back Wall with Left Space Viewport, Integrated Room Console, and Right Exit Door */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 border-b-4 transition-[height,background-color,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isXmas
              ? 'border-[#d6b170] bg-gradient-to-b from-[#1a332b] via-[#244439] to-[#2e5548]'
              : 'border-[#d6c2ae] bg-gradient-to-b from-[#3b3348] via-[#4a405a] to-[#584c6b]'
          } ${isPlayingStage ? 'h-[13.5%]' : 'h-[16.5%]'}`}
          style={{ zIndex: 2 }}
        >
          {isXmas && <ChristmasWallLights />}
          <div className="flex h-full items-center justify-between gap-2 px-2.5 sm:px-7">
            <div className="flex shrink-0 items-center gap-1.5">
              <SpaceViewport side="left" theme={theme} />
              {isXmas && (
                <ChristmasWreath className="hidden h-7 w-7 drop-shadow-sm md:block" />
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
                  className="rounded-lg border border-amber-300/40 bg-stone-900/75 px-2.5 py-0.5 text-center shadow-sm backdrop-blur-xs"
                >
                  <span className="font-mono text-[9px] font-black tracking-[0.2em] text-amber-300 sm:text-[11px]">
                    {tableTheme === 'turntable'
                      ? stageMode === 'picking'
                        ? 'DJ PICKING'
                        : stageMode === 'reveal'
                          ? 'NOW REVEALING'
                          : 'NOW PLAYING'
                      : stageMode === 'reveal'
                        ? 'ANSWER REVEAL'
                        : 'LIVE TABLE'}
                  </span>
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
                  {/* Room Code Copy Button */}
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

                  <span className="hidden h-4 w-px bg-white/20 sm:inline-block" />

                  {/* Invite URL Share Controls */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onCopyInviteUrl?.()}
                      title="複製遊戲邀請網址"
                      className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-0.5 text-[9px] font-black shadow-xs transition active:scale-95 sm:px-2.5 sm:py-1 sm:text-[11px] ${
                        inviteCopied
                          ? 'bg-emerald-500 text-white'
                          : 'bg-gradient-to-r from-rose-500 to-amber-500 text-white hover:brightness-110'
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

                    {canNativeShare && onNativeShare && (
                      <button
                        type="button"
                        onClick={() => onNativeShare()}
                        title="系統分享連結"
                        className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/10 p-1 text-amber-100 transition hover:bg-white/20 active:scale-95 sm:p-1.5"
                      >
                        <Share2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Right Wall Exit Door (persistent element smoothly transitions EXIT <-> LOCK) */}
            <div className="flex h-full shrink-0 items-end justify-end gap-1.5">
              {isXmas && (
                <ChristmasWreath className="mb-1 hidden h-7 w-7 drop-shadow-sm md:block" />
              )}
              <button
                type="button"
                disabled={!isWaiting || hostStarting}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isWaiting && !hostStarting) onLeaveClick?.();
                }}
                title={isWaiting ? '點擊離開大廳' : '遊戲進行中'}
                aria-label={isWaiting ? '離開大廳' : '門已上鎖'}
                className={`group relative flex flex-col items-center justify-end pb-[2px] transition duration-300 ${
                  isWaiting
                    ? 'pointer-events-auto cursor-pointer disabled:cursor-default disabled:opacity-60'
                    : 'pointer-events-none opacity-85'
                }`}
              >
                {/* Glowing EXIT / LOCK Sign */}
                <span
                  className={`mb-0.5 rounded-[3px] border px-1 py-[1px] font-mono text-[6px] font-black leading-none tracking-[0.14em] transition-all duration-300 sm:px-1.5 sm:text-[7px] ${
                    isWaiting
                      ? 'border-emerald-200/70 bg-emerald-600/95 text-emerald-50 shadow-[0_0_8px_rgba(16,185,129,0.75)] group-hover:border-rose-200 group-hover:bg-rose-500 group-hover:shadow-[0_0_10px_rgba(244,63,94,0.8)]'
                      : 'border-stone-400/50 bg-stone-800/80 text-stone-300 shadow-none'
                  }`}
                >
                  {isWaiting ? 'EXIT' : 'LOCK'}
                </span>

                {/* Metallic Double-Panel Airlock Door */}
                <div
                  className={`relative flex items-stretch overflow-hidden rounded-t-lg border-2 border-b-0 bg-stone-950 shadow-[0_-1px_6px_rgba(0,0,0,0.45)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:rounded-t-xl ${
                    isWaiting
                      ? 'h-10 w-9 border-[#9c92b0] group-hover:border-rose-300 sm:h-14 sm:w-12 md:h-16 md:w-14'
                      : 'h-8 w-8 border-[#7b6e91] sm:h-11 sm:w-10'
                  }`}
                >
                  {/* Dark Exterior Reveal on Hover */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-gradient-to-b from-stone-950 via-[#1b1427] to-[#2a1d3a] text-[10px] opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:text-xs">
                    <span className="translate-y-0.5 font-black text-rose-200">
                      ↗
                    </span>
                  </div>

                  {/* Left Sliding Door Leaf */}
                  <div
                    className={`relative flex w-1/2 flex-col items-center justify-between border-r border-stone-900/70 bg-gradient-to-b from-[#cfd6e3] via-[#a7b1c4] to-[#7d889d] py-1 transition-transform duration-200 ease-out sm:py-1.5 ${
                      isWaiting ? 'group-hover:-translate-x-[30%]' : ''
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full border border-stone-700/60 bg-gradient-to-b from-sky-200 to-indigo-900/80 shadow-inner transition-opacity duration-300 sm:h-2.5 sm:w-2.5 ${
                        isWaiting ? 'opacity-100' : 'opacity-40'
                      }`}
                    />
                    <span
                      className={`mr-[1.5px] h-2.5 w-0.5 self-end rounded-full shadow-xs transition-colors duration-300 sm:h-3.5 ${
                        isWaiting ? 'bg-amber-300' : 'bg-rose-400/80'
                      }`}
                    />
                  </div>

                  {/* Right Sliding Door Leaf */}
                  <div
                    className={`relative flex w-1/2 flex-col items-center justify-between border-l border-white/25 bg-gradient-to-b from-[#c2cad8] via-[#9aa5b8] to-[#707b91] py-1 transition-transform duration-200 ease-out sm:py-1.5 ${
                      isWaiting ? 'group-hover:translate-x-[30%]' : ''
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full border border-stone-700/60 bg-gradient-to-b from-sky-200 to-indigo-900/80 shadow-inner transition-opacity duration-300 sm:h-2.5 sm:w-2.5 ${
                        isWaiting ? 'opacity-100' : 'opacity-40'
                      }`}
                    />
                    <span
                      className={`ml-[1.5px] h-2.5 w-0.5 self-start rounded-full shadow-xs transition-colors duration-300 sm:h-3.5 ${
                        isWaiting ? 'bg-amber-300' : 'bg-rose-400/80'
                      }`}
                    />
                  </div>
                </div>
              </button>
            </div>
          </div>
          <div
            className={`absolute inset-x-0 bottom-0 h-1 ${
              isXmas ? 'bg-[#ebd49f]' : 'bg-[#ead9c8]'
            }`}
          />
        </div>

        {/* Cozy Rug */}
        <div
          className={`pointer-events-none absolute left-1/2 top-[54.5%] h-[68%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-[999px] border-2 border-dashed transition-colors duration-500 ${
            isXmas
              ? 'border-amber-400/65 bg-gradient-to-br from-rose-200/45 via-amber-100/25 to-emerald-200/40'
              : 'border-rose-300/55 bg-rose-100/35'
          }`}
          style={{ zIndex: 3 }}
        />

        {/* Interactive Waiting Room Props */}
        <AnimatePresence>
          {isWaiting &&
            ROOM_PROPS.map((prop) => {
              const isActive = activePropIds.has(prop.id);
              const isWardrobeBusyByOther =
                prop.id === 'wardrobe' &&
                Boolean(
                  wardrobeLockOwner && wardrobeLockOwner.id !== currentUserId
                );
              const disableProp = hostStarting;
              return (
                <motion.button
                  key={prop.id}
                  type="button"
                  disabled={disableProp}
                  initial={{ opacity: 0, scale: 0.78 }}
                  animate={{ opacity: 1, scale: isActive ? 1.05 : 1 }}
                  exit={{ opacity: 0, scale: 0.68 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => interactSelfWithProp(prop, e)}
                  title={
                    prop.id === 'wardrobe'
                      ? isWardrobeBusyByOther
                        ? `${wardrobeLockOwner?.name} 正在使用衣櫥`
                        : '點擊開啟衣櫥更換顏色與頭飾'
                      : prop.id === 'arcade'
                        ? currentUserId === hostId
                          ? '點擊開啟遊戲設定（房主可調整）'
                          : '點擊觀看遊戲設定'
                        : prop.id === 'jukebox'
                          ? isXmas
                            ? '點擊前往聖誕樹拆禮物！（4 種隨機驚喜🎁）'
                            : '點擊前往點唱機跟著音樂熱舞！'
                          : prop.id === 'coffee'
                            ? '點擊前往咖啡吧碰運氣（發光／神秘彩蛋！）'
                            : `點擊前往「${prop.label}」互動`
                  }
                  style={{ left: `${prop.x}%`, top: `${prop.y}%`, zIndex: 12 }}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 transition-transform hover:scale-105 disabled:cursor-default"
                >
                {prop.id === 'wardrobe' && (
                  <div className="relative flex flex-col items-center">
                    {isWardrobeBusyByOther && (
                      <span className="absolute -top-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full bg-amber-500 px-1.5 py-0.5 text-[8px] font-black text-white shadow-sm ring-1 ring-white sm:text-[9px]">
                        <Lock className="h-2.5 w-2.5" />
                        {wardrobeLockOwner?.name}
                      </span>
                    )}
                    {/* Cute Double-Door Wooden Wardrobe */}
                    <div
                      className={`relative flex h-12 w-10 flex-col rounded-t-lg rounded-b-md border-2 bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 p-1 shadow-md sm:h-14 sm:w-12 ${
                        isWardrobeBusyByOther
                          ? 'border-amber-400 ring-2 ring-amber-300/80'
                          : isActive
                            ? 'border-rose-400 ring-2 ring-rose-300/70'
                            : 'border-amber-950/80 group-hover:border-rose-400'
                      }`}
                    >
                      {/* Top Cornice */}
                      <div className="mb-0.5 h-1 w-full rounded-full bg-amber-500/80" />
                      {/* Double Doors */}
                      <div className="grid flex-1 grid-cols-2 gap-0.5">
                        <div className="relative flex items-center justify-end rounded-xs border border-amber-950/50 bg-gradient-to-b from-amber-600 to-amber-700 pr-0.5">
                          <span className="h-2 w-0.5 rounded-full bg-amber-200" />
                        </div>
                        <div className="relative flex items-center justify-start rounded-xs border border-amber-950/50 bg-gradient-to-b from-amber-600 to-amber-700 pl-0.5">
                          <span className="h-2 w-0.5 rounded-full bg-amber-200" />
                        </div>
                      </div>
                      {/* Bottom Drawer */}
                      <div className="mt-0.5 flex h-2 w-full items-center justify-center rounded-xs bg-amber-900/90">
                        <span className="h-0.5 w-2.5 rounded-full bg-amber-300" />
                      </div>
                      {/* Subtle Sparkle / Hanger Emblem */}
                      <span className="pointer-events-none absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-rose-500 text-[8px] shadow-xs sm:h-4.5 sm:w-4.5 sm:text-[9px]">
                        👔
                      </span>
                    </div>
                    <span className="mt-0.5 whitespace-nowrap rounded bg-white/90 px-1.5 text-[8px] font-extrabold text-stone-700 shadow-2xs sm:text-[9px]">
                      {isWardrobeBusyByOther ? '衣櫥使用中' : '衣櫥換裝'}
                    </span>
                  </div>
                )}

                {prop.id === 'arcade' && (
                  <div className="relative flex flex-col items-center">
                    <div
                      className={`relative flex h-12 w-9 flex-col items-center rounded-t-lg rounded-b-md border-2 bg-gradient-to-b from-indigo-600 via-purple-700 to-indigo-900 p-1 shadow-md sm:h-14 sm:w-11 ${
                        isActive
                          ? 'border-cyan-300 ring-2 ring-cyan-300/75'
                          : 'border-indigo-950 group-hover:border-cyan-300'
                      }`}
                    >
                      <div className="h-1.5 w-full rounded-xs bg-gradient-to-r from-amber-300 via-rose-400 to-cyan-300" />
                      <motion.div
                        animate={
                          isActive
                            ? { opacity: [0.75, 1, 0.75], scale: [1, 1.04, 1] }
                            : { opacity: 0.9 }
                        }
                        transition={{ repeat: Infinity, duration: 0.45 }}
                        className={`mt-1 flex h-4.5 w-full items-center justify-center rounded-xs border border-cyan-300/80 text-[8px] sm:h-5.5 ${
                          isActive
                            ? 'bg-cyan-300/90 shadow-[0_0_8px_rgba(34,211,238,0.8)]'
                            : 'bg-cyan-950 text-cyan-300'
                        }`}
                      >
                        👾
                      </motion.div>
                      <div className="mt-1 flex w-full items-center justify-between px-0.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                        <div className="flex gap-0.5">
                          <span className="h-1 w-1 rounded-full bg-amber-300" />
                          <span className="h-1 w-1 rounded-full bg-emerald-400" />
                        </div>
                      </div>
                      <span className="pointer-events-none absolute -left-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-indigo-600 text-[8px] shadow-xs sm:h-4.5 sm:w-4.5 sm:text-[9px]">
                        ⚙️
                      </span>
                    </div>
                    <span className="mt-0.5 whitespace-nowrap rounded bg-white/90 px-1.5 text-[8px] font-extrabold text-stone-700 shadow-2xs sm:text-[9px]">
                      遊戲設定
                    </span>
                  </div>
                )}

                {prop.id === 'coffee' && (
                  <div className="relative flex flex-col items-center">
                    {/* Warm Cafe Glow Halo when brewing/drinking */}
                    {isActive && (
                      <motion.div
                        animate={{
                          scale: [0.92, 1.18, 0.92],
                          opacity: [0.35, 0.72, 0.35],
                        }}
                        transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
                        className="pointer-events-none absolute -inset-2 rounded-2xl bg-gradient-to-t from-amber-500/45 via-orange-300/35 to-yellow-200/40 blur-md"
                      />
                    )}

                    {/* Custom Illustrated Espresso & Pastry Bar */}
                    <div
                      className={`relative flex flex-col items-center transition-transform duration-200 ${
                        isActive ? 'scale-[1.03]' : ''
                      }`}
                    >
                      <svg
                        viewBox="0 0 72 56"
                        fill="none"
                        className={`h-11 w-14 overflow-visible drop-shadow-md sm:h-[52px] sm:w-[68px] ${
                          isActive
                            ? 'drop-shadow-[0_0_8px_rgba(251,191,36,0.65)]'
                            : 'group-hover:drop-shadow-[0_2px_8px_rgba(180,83,9,0.35)]'
                        }`}
                      >
                        {/* Back Warm Wall / Shelf */}
                        <rect
                          x="6"
                          y="10"
                          width="60"
                          height="24"
                          rx="3"
                          fill="#FEF3C7"
                          stroke="#78350F"
                          strokeWidth="1.8"
                        />
                        <rect x="8" y="12" width="56" height="20" fill="#FFFBEB" />

                        {/* Tiny Coffee Bag & Jar on Upper Shelf */}
                        <line x1="11" y1="20" x2="61" y2="20" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
                        <rect x="13" y="13.5" width="7" height="6.5" rx="1" fill="#92400E" stroke="#451A03" strokeWidth="0.9" />
                        <rect x="14.5" y="15.5" width="4" height="2.2" rx="0.4" fill="#FDE68A" />
                        <rect x="52" y="14.2" width="6.5" height="5.8" rx="1.8" fill="#E0F2FE" stroke="#475569" strokeWidth="0.9" />
                        <circle cx="55.25" cy="17.5" r="1.2" fill="#78350F" />
                        <circle cx="53.8" cy="17.8" r="0.9" fill="#92400E" />
                        <circle cx="56.6" cy="17.8" r="0.9" fill="#92400E" />

                        {/* Espresso Machine (Left) */}
                        <rect
                          x="11"
                          y="20.5"
                          width="23"
                          height="13.5"
                          rx="2"
                          fill="#E7E5E4"
                          stroke="#44403C"
                          strokeWidth="1.6"
                        />
                        {/* Chrome Top Warmer Rim */}
                        <rect x="12.5" y="19" width="20" height="2.5" rx="1" fill="#A8A29E" stroke="#44403C" strokeWidth="1.1" />
                        {/* Front Brew Bay Dark Recess */}
                        <rect x="13.5" y="25.5" width="14" height="7" rx="1" fill="#292524" />
                        {/* Pressure Gauge Dial */}
                        <circle cx="30" cy="24.2" r="2.2" fill="#FFFBEB" stroke="#44403C" strokeWidth="1" />
                        <line x1="30" y1="24.2" x2="31.1" y2="23.2" stroke="#DC2626" strokeWidth="1" strokeLinecap="round" />
                        {/* Power LED (glows warm emerald when active) */}
                        <circle
                          cx="30"
                          cy="29"
                          r="1.35"
                          fill={isActive ? '#34D399' : '#F59E0B'}
                          stroke="#44403C"
                          strokeWidth="0.6"
                        />
                        {/* Portafilter Handle */}
                        <path d="M18.5 25.5V27.2H22.5V25.5" fill="#78716C" />
                        <line x1="22.5" y1="26.8" x2="26.5" y2="27.5" stroke="#451A03" strokeWidth="1.7" strokeLinecap="round" />
                        {/* Tiny Ceramic Cup Brewing Under Spout */}
                        <path d="M18.5 29.2H23V31.8C23 32.5 22.3 32.8 21.6 32.8H19.9C19.2 32.8 18.5 32.5 18.5 31.8V29.2Z" fill="#FFF7ED" stroke="#57534E" strokeWidth="0.8" />
                        <path d="M23 29.8H24C24.5 29.8 24.5 31.4 24 31.4H23" stroke="#FFF7ED" strokeWidth="0.8" />
                        {/* Brewing Espresso Stream when active */}
                        {isActive && (
                          <line x1="20.7" y1="27.2" x2="20.7" y2="29.3" stroke="#451A03" strokeWidth="1.2" strokeLinecap="round" />
                        )}

                        {/* Glass Pastry Cloche Dome with Pink Donut (Right) */}
                        <ellipse cx="50" cy="32.8" rx="10.5" ry="2.2" fill="#D6D3D1" stroke="#57534E" strokeWidth="1.1" />
                        {/* Glazed Donut Inside */}
                        <ellipse cx="50" cy="30.6" rx="6.2" ry="3.2" fill="#FDBA74" stroke="#9A3412" strokeWidth="1" />
                        <path d="M44.6 30.2C45.5 27.6 54.5 27.6 55.4 30.2C54.2 31.1 52.8 30.1 51.6 30.8C50.4 31.5 49.4 30.2 48.2 30.9C47 31.5 45.6 30.9 44.6 30.2Z" fill="#F472B6" />
                        <ellipse cx="50" cy="29.9" rx="1.6" ry="0.9" fill="#FFFBEB" />
                        {/* Colorful Sprinkles */}
                        <circle cx="47.2" cy="29.2" r="0.6" fill="#FDE047" />
                        <circle cx="52.6" cy="29.1" r="0.6" fill="#38BDF8" />
                        <circle cx="50.5" cy="28.3" r="0.55" fill="#4ADE80" />
                        {/* Glass Dome Reflection */}
                        <path
                          d="M41.5 32.5C41.5 26.8 45.3 23.2 50 23.2C54.7 23.2 58.5 26.8 58.5 32.5"
                          fill="rgba(224,242,254,0.32)"
                          stroke="#94A3B8"
                          strokeWidth="1.2"
                        />
                        <path d="M44.2 28.5C44.9 26.3 46.7 25 48.4 24.8" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
                        <circle cx="50" cy="22.1" r="1.4" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />

                        {/* Wooden Countertop Slab */}
                        <rect
                          x="3"
                          y="32.5"
                          width="66"
                          height="5"
                          rx="2"
                          fill="#D97706"
                          stroke="#78350F"
                          strokeWidth="1.7"
                        />
                        <line x1="6" y1="34.4" x2="66" y2="34.4" stroke="#FDE68A" strokeWidth="0.9" opacity="0.55" />

                        {/* Warm Walnut Bar Front Cabinet */}
                        <rect
                          x="6"
                          y="37.2"
                          width="60"
                          height="16.5"
                          rx="2"
                          fill="#92400E"
                          stroke="#451A03"
                          strokeWidth="1.8"
                        />
                        {/* Vertical Slatted Cafe Paneling */}
                        <rect x="9.5" y="40" width="16" height="10.5" rx="1.2" fill="#B45309" stroke="#78350F" strokeWidth="1" />
                        <rect x="28" y="40" width="16" height="10.5" rx="1.2" fill="#B45309" stroke="#78350F" strokeWidth="1" />
                        <rect x="46.5" y="40" width="16" height="10.5" rx="1.2" fill="#B45309" stroke="#78350F" strokeWidth="1" />
                        {/* Brass Center Plaque */}
                        <circle cx="36" cy="45.2" r="3.4" fill="#FEF3C7" stroke="#78350F" strokeWidth="1" />
                        <circle cx="36" cy="45.2" r="1.6" fill="#78350F" />
                        <line x1="35" y1="43.8" x2="37" y2="46.6" stroke="#FEF3C7" strokeWidth="0.7" />

                        {/* Striped Cafe Awning Canopy (Top) */}
                        <path
                          d="M3 11L7.5 3H64.5L69 11H3Z"
                          fill="#FFFBEB"
                          stroke="#78350F"
                          strokeWidth="1.7"
                          strokeLinejoin="round"
                        />
                        <path d="M9.5 3L6 11H16.5L18.8 3H9.5Z" fill="#DC2626" />
                        <path d="M27.5 3L26.5 11H37.5L36.5 3H27.5Z" fill="#DC2626" />
                        <path d="M45.5 3L47 11H57.5L54.5 3H45.5Z" fill="#DC2626" />
                        {/* Scalloped Awning Trim */}
                        {[7, 17, 27, 37, 47, 57].map((sx, idx) => (
                          <path
                            key={sx}
                            d={`M${sx - 4} 11C${sx - 4} 14.2 ${sx + 6} 14.2 ${sx + 6} 11`}
                            fill={idx % 2 === 0 ? '#DC2626' : '#FFFBEB'}
                            stroke="#78350F"
                            strokeWidth="1.2"
                          />
                        ))}
                      </svg>

                      {/* Floating Steam & Sparkles */}
                      <motion.span
                        animate={
                          isActive
                            ? { y: [0, -10, -16], opacity: [0, 1, 0], x: [0, -2, 2] }
                            : { y: [0, -5, -9], opacity: [0, 0.55, 0] }
                        }
                        transition={{
                          repeat: Infinity,
                          duration: isActive ? 0.95 : 1.9,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -top-2 left-3.5 text-[10px] font-black text-amber-100 drop-shadow-[0_0_3px_rgba(120,53,15,0.65)]"
                      >
                        ~
                      </motion.span>
                      {isActive && (
                        <>
                          <motion.span
                            animate={{ y: [0, -12, -18], x: [0, 4, -2], opacity: [0, 1, 0] }}
                            transition={{ repeat: Infinity, duration: 1.1, delay: 0.25, ease: 'easeOut' }}
                            className="pointer-events-none absolute -top-3 left-6 text-xs"
                          >
                            ✨
                          </motion.span>
                          <motion.span
                            animate={{ y: [0, -11, -16], opacity: [0, 0.95, 0], x: [0, -3, 1] }}
                            transition={{ repeat: Infinity, duration: 1.05, delay: 0.45, ease: 'easeOut' }}
                            className="pointer-events-none absolute -top-2 right-3 text-[11px]"
                          >
                            ☕
                          </motion.span>
                        </>
                      )}

                      {/* Corner Mini Cup Badge (matches Wardrobe & Arcade badge style) */}
                      <span className="pointer-events-none absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-amber-600 text-[8px] shadow-xs sm:h-4.5 sm:w-4.5 sm:text-[9px]">
                        ☕
                      </span>
                    </div>

                    <span className="mt-0.5 whitespace-nowrap rounded bg-white/90 px-1.5 text-[8px] font-extrabold text-stone-700 shadow-2xs sm:text-[9px]">
                      咖啡吧
                    </span>
                  </div>
                )}

                {prop.id === 'jukebox' &&
                  (isXmas ? (
                    <ChristmasTreeProp isActive={isActive} />
                  ) : (
                    <div className="relative flex flex-col items-center">
                      {isActive && (
                        <motion.div
                          animate={{
                            scale: [0.95, 1.25, 0.95],
                            opacity: [0.35, 0.75, 0.35],
                          }}
                          transition={{ repeat: Infinity, duration: 0.72 }}
                          className="pointer-events-none absolute -inset-2 rounded-full bg-gradient-to-r from-fuchsia-400/50 via-amber-300/50 to-cyan-400/50 blur-sm"
                        />
                      )}
                      <motion.div
                        animate={
                          isActive
                            ? { scale: [1, 1.08, 0.96, 1.06, 1] }
                            : { scale: 1 }
                        }
                        transition={
                          isActive
                            ? { repeat: Infinity, duration: 0.72, ease: 'easeInOut' }
                            : { duration: 0.2 }
                        }
                        className="relative flex h-11 w-9 flex-col items-center justify-between rounded-t-full rounded-b-md border-2 border-rose-900/70 bg-gradient-to-b from-rose-500 via-amber-400 to-rose-600 p-1 shadow-md sm:h-13 sm:w-10"
                      >
                        <div className="h-4 w-6 rounded-t-full border border-amber-100/70 bg-amber-100/90 text-center text-[10px] leading-4">
                          🎵
                        </div>
                        <div className="flex gap-0.5">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isActive ? 'animate-ping bg-fuchsia-200' : 'bg-white'
                            }`}
                          />
                          <span className="h-1.5 w-1.5 rounded-full bg-cyan-200" />
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isActive ? 'animate-ping bg-amber-200' : 'bg-white'
                            }`}
                          />
                        </div>
                      </motion.div>
                      {isActive && (
                        <>
                          <motion.span
                            animate={{
                              y: [0, -12, -18],
                              x: [0, 5, -3],
                              opacity: [1, 1, 0],
                            }}
                            transition={{ repeat: Infinity, duration: 1.05 }}
                            className="absolute -top-3 text-xs"
                          >
                            🎶
                          </motion.span>
                          <motion.span
                            animate={{
                              y: [0, -10, -16],
                              x: [0, -6, 2],
                              opacity: [0, 1, 0],
                            }}
                            transition={{
                              repeat: Infinity,
                              duration: 1.15,
                              delay: 0.45,
                            }}
                            className="absolute -left-2 -top-2 text-[11px]"
                          >
                            🎵
                          </motion.span>
                        </>
                      )}
                      <span className="mt-0.5 whitespace-nowrap rounded bg-white/85 px-1 text-[8px] font-extrabold text-stone-600 shadow-2xs sm:text-[9px]">
                        點唱機
                      </span>
                    </div>
                  ))}
                </motion.button>
              );
            })}
        </AnimatePresence>

        {/* Click-to-move Floor Ping */}
        <AnimatePresence>
          {clickPing && isWaiting && (
            <motion.div
              key={clickPing.key}
              initial={{ scale: 0.3, opacity: 0.9 }}
              animate={{ scale: 1.8, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55 }}
              className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-rose-500"
              style={{ left: `${clickPing.x}%`, top: `${clickPing.y}%`, zIndex: 8 }}
            />
          )}
        </AnimatePresence>

        {/* Dynamic Illustrated Lounge Chairs around Central Table (z=14, ALWAYS below characters & nameplates) */}
        {chairs.map((chair) => {
          const isOccupied = occupiedChairIds.has(chair.id);
          const isMyChair = isWaiting && currentPlayer?.pos?.c === chair.id;
          const isInviteToSit =
            isWaiting && !isCurrentHost && !isCurrentReadyNonHost && !isOccupied && !hostStarting;
          const canClickChair =
            isWaiting && !hostStarting && (!isOccupied || isMyChair);
          const seatAngleDeg =
            (Math.atan2(
              (54.5 - chair.y) * stageSize.h,
              (50 - chair.x) * stageSize.w
            ) *
              180) /
              Math.PI -
            90;

          const occupant = isWaiting
            ? sortedPlayers.find(
                (p) => p.online !== false && p.pos?.c === chair.id
              )
            : undefined;
          const occVis = occupant ? visuals[occupant.id] : undefined;
          const justLandedOnChair = Boolean(
            isWaiting &&
              occVis &&
              clockNow >= occVis.arrivesAt - 80 &&
              clockNow < occVis.arrivesAt + 560
          );

          // Distinct cozy color palettes by chair state
          const palette = isMyChair
            ? {
                wood: '#065F46',
                rim: '#047857',
                backPad: '#34D399',
                cushion: '#6EE7B7',
                cushionShade: '#10B981',
                stitch: '#D1FAE5',
                glow: 'drop-shadow-[0_0_9px_rgba(16,185,129,0.6)]',
              }
            : isOccupied
              ? isXmas
                ? {
                    wood: '#7F1D1D',
                    rim: '#991B1B',
                    backPad: '#F87171',
                    cushion: '#FCA5A5',
                    cushionShade: '#DC2626',
                    stitch: '#FEF2F2',
                    glow: 'drop-shadow-sm',
                  }
                : {
                    wood: '#78350F',
                    rim: '#92400E',
                    backPad: '#FBBF24',
                    cushion: '#FCD34D',
                    cushionShade: '#D97706',
                    stitch: '#FEF3C7',
                    glow: 'drop-shadow-sm',
                  }
              : isInviteToSit
                ? {
                    wood: '#065F46',
                    rim: '#059669',
                    backPad: '#6EE7B7',
                    cushion: '#A7F3D0',
                    cushionShade: '#34D399',
                    stitch: '#ECFDF5',
                    glow: 'drop-shadow-[0_0_6px_rgba(52,211,153,0.45)] group-hover:drop-shadow-[0_0_10px_rgba(16,185,129,0.75)]',
                  }
                : isXmas
                  ? {
                      wood: '#7F1D1D',
                      rim: '#B91C1C',
                      backPad: '#FCA5A5',
                      cushion: '#FECACA',
                      cushionShade: '#EF4444',
                      stitch: '#FEF2F2',
                      glow: 'drop-shadow-sm group-hover:drop-shadow-[0_2px_7px_rgba(22,163,74,0.45)]',
                    }
                  : {
                      wood: '#78350F',
                      rim: '#A16207',
                      backPad: '#FCD34D',
                      cushion: '#FDE68A',
                      cushionShade: '#EAB308',
                      stitch: '#FFFBEB',
                      glow: 'drop-shadow-sm group-hover:drop-shadow-[0_2px_7px_rgba(244,63,94,0.45)]',
                    };

          return (
            <button
              key={chair.id}
              type="button"
              disabled={!canClickChair}
              onClick={(e) => sitSelfOnChair(chair, e)}
              title={
                !isWaiting
                  ? ''
                  : isMyChair
                    ? isCurrentHost
                      ? '點擊起身離開座位'
                      : '點擊起身取消準備'
                    : isOccupied
                      ? '已有人入座'
                      : isCurrentHost
                        ? '點擊入座'
                        : '點擊入座即準備完成'
              }
              style={{
                left: `${chair.x}%`,
                top: `${chair.y}%`,
                zIndex: 14,
              }}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-[left,top,width,height,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${chairSizeClass} ${
                canClickChair ? 'cursor-pointer hover:scale-112 active:scale-95' : 'cursor-default'
              }`}
            >
              {/* Subtle soft ripple ring when a player leans back and settles ready */}
              {justLandedOnChair && (
                <motion.span
                  key={`chair-ripple-${occVis?.lastPoseTs ?? 0}`}
                  initial={{ scale: 0.65, opacity: 0.85 }}
                  animate={{ scale: 1.75, opacity: 0 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className={`pointer-events-none absolute -inset-1 rounded-full border-2 ${
                    isMyChair ? 'border-emerald-400' : 'border-amber-400'
                  }`}
                />
              )}

              {/* Outer plain rotation wrapper (never overwritten by Framer Motion transforms!) */}
              <div
                style={{ transform: `rotate(${seatAngleDeg}deg)` }}
                className="flex h-full w-full items-center justify-center"
              >
                <motion.div
                  key={justLandedOnChair ? `sit-${occVis?.lastPoseTs ?? 0}` : 'idle'}
                  initial={justLandedOnChair ? { y: 0, scaleX: 1, scaleY: 1 } : false}
                  animate={
                    justLandedOnChair
                      ? {
                          y: [0, -5.5, -1.5, -2.5, -1],
                          scaleX: [1, 1.08, 0.98, 1.02, 1],
                          scaleY: [1, 0.92, 1.04, 0.99, 1],
                        }
                      : { y: isOccupied ? -1 : 0, scaleX: 1, scaleY: 1 }
                  }
                  transition={
                    justLandedOnChair
                      ? {
                          duration: 0.5,
                          times: [0, 0.3, 0.6, 0.82, 1],
                          ease: 'easeOut',
                        }
                      : { duration: 0.25 }
                  }
                  className="flex h-full w-full items-center justify-center"
                >
                  <svg
                    viewBox="0 0 42 46"
                    fill="none"
                    className={`h-[118%] w-[112%] overflow-visible transition-[filter] duration-200 ${palette.glow}`}
                  >
                    {/* Ground Contact Shadow */}
                    <ellipse
                      cx="21"
                      cy="26"
                      rx="16"
                      ry="15.5"
                      fill="rgba(28,25,23,0.18)"
                    />

                    {/* High Backrest Assembly (reclines slightly when seated / pops back on READY) */}
                    <g
                      style={{
                        transform: `translateY(${
                          justLandedOnChair ? -3 : isOccupied ? -1.4 : 0
                        }px)`,
                        transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      {/* Tall Sculpted Backrest Outer Frame (faces outward away from table) */}
                      <path
                        d="M5.5 22C5.5 11.2 10.6 2.2 21 2.2C31.4 2.2 36.5 11.2 36.5 22L34.5 26.5H7.5L5.5 22Z"
                        fill={palette.rim}
                        stroke={palette.wood}
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                      {/* Plush High-Back Lumbar & Headrest Cushion */}
                      <path
                        d="M9 20.5C9 12.2 13 5.8 21 5.8C29 5.8 33 12.2 33 20.5V22H9V20.5Z"
                        fill={palette.backPad}
                        stroke={palette.wood}
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                      {/* Padded Headrest Bolster Pill */}
                      <rect
                        x="12.5"
                        y="6.8"
                        width="17"
                        height="5.2"
                        rx="2.6"
                        fill={palette.cushion}
                        stroke={palette.wood}
                        strokeWidth="1.3"
                      />
                      {/* Gloss Highlight along Headrest Top */}
                      <path
                        d="M15.2 8.7H26.8"
                        stroke="rgba(255,255,255,0.65)"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                      />
                      {/* Vertical Backrest Stitching Channels */}
                      <path
                        d="M16.5 13.5V19.6M21 13V19.6M25.5 13.5V19.6"
                        stroke={palette.stitch}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        opacity="0.85"
                      />
                    </g>

                    {/* Side Armrest Rounded Caps */}
                    <rect
                      x="3.8"
                      y="19.5"
                      width="5.6"
                      height="14.5"
                      rx="2.8"
                      fill={palette.rim}
                      stroke={palette.wood}
                      strokeWidth="1.8"
                    />
                    <rect
                      x="32.6"
                      y="19.5"
                      width="5.6"
                      height="14.5"
                      rx="2.8"
                      fill={palette.rim}
                      stroke={palette.wood}
                      strokeWidth="1.8"
                    />

                    {/* Plush Rounded Seat Cushion (faces straight inward toward table center) */}
                    <rect
                      x="8.2"
                      y="18.2"
                      width="25.6"
                      height="21.5"
                      rx="9.5"
                      fill={palette.cushion}
                      stroke={palette.wood}
                      strokeWidth="1.9"
                    />
                    {/* Cushion Front Lip Depth Shading (toward table) */}
                    <path
                      d="M9.6 30.8C11.8 35.1 16 37.8 21 37.8C26 37.8 30.2 35.1 32.4 30.8V32.2C32.4 36.2 28.4 39 23.2 39H18.8C13.6 39 9.6 36.2 9.6 32.2V30.8Z"
                      fill={palette.cushionShade}
                      opacity="0.48"
                    />
                    {/* Inner Stitched Seat Seam */}
                    <rect
                      x="11.6"
                      y="21.2"
                      width="18.8"
                      height="15"
                      rx="6.6"
                      stroke={palette.stitch}
                      strokeWidth="1.4"
                      strokeDasharray="2.8 2.2"
                      opacity="0.92"
                    />
                    {/* Center Tufted Button */}
                    <circle cx="21" cy="28.6" r="1.5" fill={palette.wood} opacity="0.28" />
                  </svg>
                </motion.div>
              </div>

              {/* Soft pulse ring inviting non-host players to sit & ready up */}
              {isInviteToSit && (
                <span className="pointer-events-none absolute -inset-0.5 animate-ping rounded-full border border-emerald-400/55 [animation-duration:2.2s]" />
              )}
            </button>
          );
        })}

        {/* Central Table Ground Shadow (z=16) */}
        <div
          className={`pointer-events-none absolute left-1/2 top-[57.5%] -translate-x-1/2 -translate-y-1/2 rounded-[999px] bg-stone-900/15 blur-md transition-[width,height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isPlayingStage ? 'h-[32%] w-[41%]' : 'h-[29%] w-[40%]'
          }`}
          style={{ zIndex: 16 }}
        />

        {/* Central Large Party Table (z=18, ALWAYS below characters & nameplates) */}
        <div
          className={`pointer-events-none absolute left-1/2 top-[54.5%] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[999px] border-4 border-[#9a6b43] bg-gradient-to-b from-[#d8a472] via-[#c78d58] to-[#b57a45] shadow-lg transition-[width,height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isPlayingStage ? 'h-[33%] w-[41%]' : 'h-[29%] w-[39%]'
          }`}
          style={{ zIndex: 18 }}
        >
          <div className="flex h-[82%] w-[88%] items-center justify-center rounded-[999px] border border-amber-100/40 bg-gradient-to-b from-[#e0b282]/55 to-transparent">
            <AnimatePresence mode="wait" initial={false}>
              {isPlayingStage ? (
                tableTheme === 'turntable' ? (
                  /* ========== DJ VINYL TURNTABLE CENTERPIECE ========== */
                  <motion.div
                    key="center-turntable"
                    initial={{ opacity: 0, scale: 0.48, rotate: -48 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.6, rotate: 24 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                    className="relative flex items-center justify-center"
                  >
                    {/* Floating Music Notes when Spinning */}
                    {isTurntableSpinning && (
                    <>
                      <motion.span
                        animate={{
                          y: [0, -14, -20],
                          x: [-2, -7, -10],
                          opacity: [0, 1, 0],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 2.1,
                          ease: 'easeOut',
                        }}
                        className="absolute -left-2 -top-2 text-[11px] font-black text-violet-600 drop-shadow-xs sm:text-xs"
                      >
                        ♪
                      </motion.span>
                      <motion.span
                        animate={{
                          y: [0, -16, -24],
                          x: [2, 8, 12],
                          opacity: [0, 1, 0],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 2.4,
                          delay: 0.9,
                          ease: 'easeOut',
                        }}
                        className="absolute -right-2 -top-2 text-[11px] font-black text-fuchsia-600 drop-shadow-xs sm:text-xs"
                      >
                        ♫
                      </motion.span>
                    </>
                  )}

                  {/* Turntable Deck Plinth */}
                  <div className="relative flex items-center gap-2 rounded-2xl border-2 border-stone-700/90 bg-gradient-to-b from-stone-800 via-stone-900 to-stone-950 px-2.5 py-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.45)] sm:gap-3 sm:px-4 sm:py-2">
                    {/* Left Control Strip: LED + Pitch Fader */}
                    <div className="hidden flex-col items-center justify-between gap-1.5 py-0.5 sm:flex">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          stageMode === 'picking'
                            ? 'animate-pulse bg-violet-400 shadow-[0_0_6px_#a78bfa]'
                            : isTurntableSpinning
                              ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                              : 'bg-amber-400/80'
                        }`}
                      />
                      <div className="relative flex h-8 w-1.5 items-center justify-center rounded-full bg-stone-700">
                        <span
                          className={`h-2 w-2.5 rounded-[2px] border border-stone-500 bg-stone-200 shadow-xs transition-transform duration-500 ${
                            isTurntableSpinning
                              ? '-translate-y-1.5'
                              : 'translate-y-1.5'
                          }`}
                        />
                      </div>
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500/80" />
                    </div>

                    {/* Spinning Vinyl Record Platter */}
                    <div className="relative flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full border-2 border-stone-400/60 bg-stone-950 p-[3px] shadow-inner sm:h-[82px] sm:w-[82px]">
                      {/* Rotating Vinyl Grooves & Sheen */}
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
                        {/* Glossy Vinyl Light Reflection */}
                        <div
                          className="pointer-events-none absolute inset-0 rounded-full opacity-55"
                          style={{
                            background:
                              'conic-gradient(from 30deg, transparent 0deg, rgba(255,255,255,0.22) 28deg, transparent 58deg, transparent 180deg, rgba(255,255,255,0.16) 210deg, transparent 242deg)',
                          }}
                        />

                        {/* Inner Record Label (spins with album art on reveal!) */}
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

                      {/* Upright Center Readout Overlay (doesn't spin so text stays crisp) */}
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

                    {/* Right Side Pivoting Tonearm */}
                    <div className="relative h-[58px] w-3.5 shrink-0 sm:h-[76px] sm:w-4.5">
                      {/* Tonearm Pivot Base */}
                      <div className="absolute right-0 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-stone-400 bg-gradient-to-br from-stone-200 to-stone-500 shadow-sm sm:h-4.5 sm:w-4.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-stone-700" />
                      </div>
                      {/* Articulated Arm + Cartridge */}
                      <div
                        className="absolute right-[6px] top-2.5 origin-top transition-transform duration-700 ease-in-out sm:right-[8px] sm:top-3"
                        style={{
                          transform: isTurntableSpinning
                            ? 'rotate(24deg)'
                            : 'rotate(-6deg)',
                        }}
                      >
                        <div className="h-9 w-[2.5px] rounded-full bg-gradient-to-b from-stone-200 via-stone-300 to-stone-400 shadow-xs sm:h-12 sm:w-[3px]" />
                        <div className="-ml-[2.5px] -mt-0.5 h-2.5 w-2 rounded-xs border border-stone-600 bg-gradient-to-b from-violet-400 to-stone-900 shadow-xs sm:h-3 sm:w-2.5" />
                      </div>
                    </div>
                  </div>

                  {/* Compact Bottom Status Pill / Host Next Button on Turntable */}
                  {stageMode === 'reveal' && isCurrentHost && nextActionLabel && onNextAction ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onNextAction();
                      }}
                      className={`pointer-events-auto absolute -bottom-4 left-1/2 inline-flex -translate-x-1/2 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border-2 border-white px-3 py-1 text-[10px] font-black text-white shadow-lg transition hover:scale-105 active:scale-95 sm:-bottom-4.5 sm:px-3.5 sm:py-1 sm:text-xs ${
                        nextActionHighlight
                          ? 'bg-gradient-to-r from-amber-500 to-rose-500 shadow-amber-400/50 ring-2 ring-amber-200/80'
                          : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 shadow-violet-400/50 ring-2 ring-violet-200/80'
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
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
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
                  transition={{ type: 'spring', stiffness: 340, damping: 22 }}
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
                          ? 'bg-gradient-to-r from-amber-500 to-rose-500 shadow-amber-400/50 ring-2 ring-amber-200/80'
                          : 'bg-gradient-to-r from-rose-500 to-amber-500 shadow-rose-400/50 ring-2 ring-rose-200/80'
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
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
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
                        ? 'border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 shadow-amber-400/50'
                        : canStartGame
                          ? 'cursor-pointer border-emerald-100 bg-gradient-to-b from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_0_20px_rgba(16,185,129,0.65)] ring-4 ring-emerald-300/60 hover:scale-105 hover:brightness-105 active:scale-95'
                          : 'cursor-not-allowed border-stone-300/80 bg-gradient-to-b from-stone-400 to-stone-500 opacity-90 shadow-stone-700/20'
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
                    className={`flex h-11 w-11 flex-col items-center justify-center rounded-full border-2 text-white shadow-md transition sm:h-13 sm:w-13 ${
                      allReadyDone
                        ? 'border-emerald-100 bg-gradient-to-b from-emerald-400 to-teal-600 shadow-[0_0_16px_rgba(16,185,129,0.5)]'
                        : 'border-stone-300/80 bg-gradient-to-b from-stone-400 to-stone-500 opacity-90'
                    }`}
                    title={
                      allReadyDone
                        ? '所有人已準備，等待房主按中央按鈕開始'
                        : '點擊椅子坐下即可準備完成'
                    }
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
          <AnimatePresence>
            {!isPlayingStage && (
              <motion.span
                key="snack-cup"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 0.85, scale: 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                transition={{ duration: 0.25 }}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs sm:left-5 sm:text-sm"
              >
                {isXmas ? '🥛' : '🥤'}
              </motion.span>
            )}
            {!isPlayingStage && (
              <motion.span
                key="snack-popcorn"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 0.85, scale: 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                transition={{ duration: 0.25 }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs sm:right-5 sm:text-sm"
              >
                {isXmas ? '🍪' : '🍿'}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Animated Characters (z = 40 + y, synced positions & identical seating order across all clients) */}
        <AnimatePresence>
          {sortedPlayers.map((player) => {
            const isHost = player.id === hostId;
            const isMe = player.id === currentUserId;

            let posX = 50;
            let posY = 50;
            let moveDur = 0.55;
            let isWalking = false;
            let isSitting = false;
            let isInteracting = false;
            let isDropping = false;
            let isGlowing = false;
            let isGiant = false;
            let isDead = false;
            let isDrinking = false;
            let isUnwrapping = false;
            let activeGiftEffect: GiftEffect | null = null;
            let deadRemainSec = 0;
            let droppedAtKey = 0;
            let activeProp: RoomPropId | null = null;
            let facing: 'left' | 'right' = 'right';
            let seatedChair: ChairDef | null = null;
            let bubbleText: string | undefined;
            let isChatBubble = false;
            let chatBubbleKey = '';

            if (isPlayingStage) {
              const seatId = playingSeatMap.get(player.id) ?? 0;
              const chair = chairs[seatId % chairs.length];
              seatedChair = chair;
              posX = chair.x;
              posY = chair.y - 2;
              moveDur = 0.55;
              isSitting = true;
              facing = chair.x <= 50 ? 'right' : 'left';
            } else {
              const vis = visuals[player.id];
              if (!vis) return null;
              posX = vis.x;
              posY = vis.y;
              moveDur = vis.moveDuration;
              facing = vis.facing;
              droppedAtKey = vis.droppedAt;

              const sinceDrop = clockNow - vis.droppedAt;
              isDropping = sinceDrop < 850;
              const arrived = clockNow >= vis.arrivesAt - 60;
              isWalking = !isDropping && !arrived;

              const hasChair =
                typeof player.pos?.c === 'number' &&
                player.pos.c >= 0 &&
                player.pos.c < chairs.length;
              const propId = player.pos?.pr || null;

              isSitting = arrived && hasChair;
              if (isSitting && typeof player.pos?.c === 'number') {
                seatedChair =
                  chairs.find((c) => c.id === player.pos?.c) ??
                  chairs[player.pos.c] ??
                  null;
              }
              isInteracting = arrived && Boolean(propId);
              activeProp = isInteracting ? propId : null;

              const effectActive =
                vis.effectStartAt !== undefined &&
                vis.effectUntil !== undefined &&
                clockNow >= vis.effectStartAt &&
                clockNow < vis.effectUntil;
              isGiant = effectActive && vis.effectType === 'giant';
              isDead = effectActive && vis.effectType === 'dead';
              activeGiftEffect =
                effectActive && isGiftEffect(vis.effectType)
                  ? vis.effectType
                  : null;
              isDrinking =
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

              if (isDead && vis.effectUntil !== undefined) {
                deadRemainSec = Math.max(
                  1,
                  Math.ceil((vis.effectUntil - clockNow) / 1000)
                );
              }
              isGlowing =
                vis.glowStartAt !== undefined &&
                vis.glowUntil !== undefined &&
                clockNow >= vis.glowStartAt &&
                clockNow < vis.glowUntil &&
                !isGiant &&
                !isDead &&
                !activeGiftEffect;

              const expiredCoffeeEasterEgg =
                (player.pos?.ef === 'dead' && !isDead) ||
                (player.pos?.ef === 'giant' &&
                  vis.effectUntil !== undefined &&
                  clockNow >= vis.effectUntil);
              const expiredGiftEffect =
                isGiftEffect(player.pos?.ef) &&
                !isUnwrapping &&
                !activeGiftEffect &&
                vis.effectUntil !== undefined &&
                clockNow >= vis.effectUntil;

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
                chatBubbleKey = `${vis.lastChatTs ?? vis.chatShownAt}`;
              } else if (isDrinking) {
                bubbleText = '☕ 咕嚕咕嚕～';
              } else if (isUnwrapping) {
                bubbleText = '🎁 拆禮物中...';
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

            const isGiftCandy = activeGiftEffect === 'gift_candy';
            const isGiftStar = activeGiftEffect === 'gift_star';
            const isGiftSnow = activeGiftEffect === 'gift_snow';
            const isGiftCoal = activeGiftEffect === 'gift_coal';

            const isDancing =
              isWaiting &&
              !isDead &&
              (isGiftCandy ||
                (isInteracting &&
                  activeProp === 'jukebox' &&
                  !isXmas &&
                  !isGiftEffect(player.pos?.ef)));

            const isPicker = Boolean(pickerId && player.id === pickerId);
            const hasAnswered = answeredSet.has(player.id);
            const roundResult = resultMap.get(player.id);
            const isCorrectReveal =
              stageMode === 'reveal' && Boolean(roundResult?.isCorrect);
            const isWrongReveal =
              stageMode === 'reveal' && !roundResult?.isCorrect;
            const isPenaltyReveal =
              isWrongReveal && (roundResult?.pointsEarned ?? 0) < 0;
            const isTimeoutReveal =
              isWrongReveal &&
              !isPenaltyReveal &&
              roundResult?.optionIndex === null;

            const isOffline = player.online === false;
            const showReadyBadge =
              isWaiting && !isHost && !isOffline && player.ready && isSitting;
            const canHostKickPlayer =
              isWaiting &&
              isCurrentHost &&
              !isMe &&
              !hostStarting &&
              Boolean(onPlayerClick);

            const z = 40 + Math.round(posY) + (isGiant ? 20 : 0);
            const compactBody = maxPlayers > 12;

            let seatedLookDir: { x: number; y: number } | null = null;
            if (isSitting && !isDead && seatedChair) {
              const dx = (50 - seatedChair.x) * stageSize.w;
              const dy = (54.5 - seatedChair.y) * stageSize.h;
              const len = Math.hypot(dx, dy) || 1;
              seatedLookDir = { x: dx / len, y: dy / len };
              facing = seatedChair.x <= 50 ? 'right' : 'left';
            }

            return (
              <motion.div
                key={player.id}
                initial={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  opacity: isOffline ? 0.45 : 1,
                }}
                animate={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  opacity: isOffline ? 0.45 : 1,
                }}
                exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.25 } }}
                transition={{
                  left: { duration: moveDur, ease: 'easeInOut' },
                  top: { duration: moveDur, ease: 'easeInOut' },
                  opacity: { duration: 0.25 },
                }}
                style={{ zIndex: z }}
                title={
                  canHostKickPlayer
                    ? `點擊管理／剔除「${player.name}」`
                    : isOffline
                      ? `${player.name}（離線中）`
                      : undefined
                }
                onClick={
                  canHostKickPlayer
                    ? (e) => {
                        e.stopPropagation();
                        onPlayerClick?.(player);
                      }
                    : undefined
                }
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                  isOffline ? 'grayscale-[45%]' : ''
                } ${
                  canHostKickPlayer
                    ? 'pointer-events-auto cursor-pointer transition-[filter,transform] duration-150 hover:scale-105 hover:drop-shadow-[0_0_8px_rgba(244,63,94,0.55)]'
                    : 'pointer-events-none'
                }`}
              >
                {/* Ground Shadow synced with ceiling drop */}
                <motion.div
                  initial={
                    isWaiting
                      ? { scale: 0.2, opacity: 0.1 }
                      : { scale: 1, opacity: 0.3 }
                  }
                  animate={
                    isGiant
                      ? { scale: 1.75, opacity: 0.36 }
                      : isDead
                        ? { scale: 1.15, opacity: 0.22 }
                        : isDancing
                          ? { scale: [1, 0.8, 1.05, 0.85, 1], opacity: 0.3 }
                          : isSitting
                            ? { scale: 1.12, opacity: 0.22 }
                            : { scale: 1, opacity: 0.3 }
                  }
                  transition={
                    isDancing
                      ? { repeat: Infinity, duration: 0.72, ease: 'easeInOut' }
                      : isWaiting
                        ? { duration: 0.42, ease: 'easeIn' }
                        : { duration: 0.2 }
                  }
                  className="absolute bottom-4 left-1/2 h-2.5 w-8 -translate-x-1/2 rounded-full bg-stone-900 blur-[1.5px] sm:w-9"
                />

                {/* Dual Landing Impact Dust Rings on Drop-In / Respawn */}
                {isWaiting && isDropping && (
                  <React.Fragment key={`dust-${droppedAtKey}`}>
                    <motion.div
                      initial={{ scale: 0.2, opacity: 0 }}
                      animate={{ scale: [0.2, 1.9, 2.4], opacity: [0, 0.85, 0] }}
                      transition={{ duration: 0.55, delay: 0.34, ease: 'easeOut' }}
                      className="absolute bottom-3.5 left-1/2 h-4 w-9 -translate-x-1/2 rounded-full border-2 border-amber-700/50"
                    />
                    <motion.div
                      initial={{ scale: 0.2, opacity: 0 }}
                      animate={{ scale: [0.2, 1.4, 1.8], opacity: [0, 0.7, 0] }}
                      transition={{ duration: 0.45, delay: 0.38, ease: 'easeOut' }}
                      className="absolute bottom-4 left-1/2 h-3 w-7 -translate-x-1/2 rounded-full bg-amber-300/45 blur-[2px]"
                    />
                  </React.Fragment>
                )}

                {/* Dramatic Drop-From-Ceiling + Squash-and-Stretch Wrapper */}
                <motion.div
                  key={`drop-${droppedAtKey}`}
                  initial={
                    isWaiting
                      ? { y: -380, scaleX: 0.8, scaleY: 1.24 }
                      : { y: 0, scaleX: 1, scaleY: 1 }
                  }
                  animate={
                    isWaiting
                      ? {
                          y: [-380, 0, -24, 0, -7, 0],
                          scaleX: [0.8, 0.86, 1.3, 0.92, 1.07, 1],
                          scaleY: [1.24, 1.16, 0.7, 1.08, 0.94, 1],
                        }
                      : { y: 0, scaleX: 1, scaleY: 1 }
                  }
                  transition={
                    isWaiting
                      ? {
                          duration: 0.78,
                          times: [0, 0.46, 0.58, 0.76, 0.88, 1],
                          ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeInOut'],
                        }
                      : { duration: 0.2 }
                  }
                  className="relative flex flex-col items-center"
                >
                  {/* Floating Status / Emote Badges */}
                  <AnimatePresence mode="popLayout">
                    {isWaiting && bubbleText && (
                      <motion.div
                        key={isChatBubble ? `chat-${chatBubbleKey}` : `bubble-${bubbleText}`}
                        initial={{ opacity: 0, y: 6, scale: 0.72 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.78 }}
                        transition={{
                          delay: isDropping && !isChatBubble ? 0.45 : 0,
                          type: 'spring',
                          stiffness: 420,
                          damping: 22,
                        }}
                        className={`absolute z-30 whitespace-nowrap rounded-2xl border px-2.5 py-0.5 text-[10px] font-black shadow-md transition-[top] duration-300 sm:text-[11px] ${
                          isGiant ? '-top-21 sm:-top-23' : '-top-11'
                        } ${
                          isChatBubble
                            ? 'border-rose-300 bg-white text-stone-900 shadow-rose-200/60 ring-1 ring-rose-100'
                            : 'border-stone-200 bg-white text-stone-800'
                        }`}
                      >
                        <span>{bubbleText}</span>
                        {isChatBubble && (
                          <span className="pointer-events-none absolute -bottom-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-rose-300 bg-white" />
                        )}
                      </motion.div>
                    )}

                    {showReadyBadge && !bubbleText && (
                      <motion.div
                        key="ready"
                        initial={{ opacity: 0, scale: 0.6, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        className={`absolute z-30 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black tracking-wide text-white shadow-md ring-2 ring-white transition-[top] duration-300 ${
                          isGiant ? '-top-18 sm:-top-20' : '-top-8'
                        }`}
                      >
                        <Check className="h-2.5 w-2.5 stroke-[3]" /> READY
                      </motion.div>
                    )}

                    {stageMode === 'picking' && isPicker && (
                      <motion.div
                        key="dj-picking"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1, y: [0, -3, 0] }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={{
                          y: { repeat: Infinity, duration: 1.1, ease: 'easeInOut' },
                        }}
                        className="absolute -top-9 whitespace-nowrap rounded-full bg-violet-600 px-2 py-0.5 text-[9px] font-black text-white shadow-md ring-2 ring-white"
                      >
                        🎤 出題中
                      </motion.div>
                    )}

                    {stageMode === 'picking' && !isPicker && (
                      <motion.div
                        key="waiting-pick"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        className="absolute -top-8 whitespace-nowrap rounded-full border border-stone-200 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-stone-500 shadow-xs"
                      >
                        ⏳
                      </motion.div>
                    )}

                    {stageMode === 'question' && isPicker && (
                      <motion.div
                        key="dj-active"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        className="absolute -top-8 whitespace-nowrap rounded-full bg-violet-600 px-2 py-0.5 text-[9px] font-black text-white shadow-md ring-2 ring-white"
                      >
                        🎤 出題者
                      </motion.div>
                    )}

                    {stageMode === 'question' && !isPicker && hasAnswered && (
                      <motion.div
                        key="answered"
                        initial={{ opacity: 0, scale: 0.5, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        className="absolute -top-8 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black text-white shadow-md ring-2 ring-white"
                      >
                        <Check className="h-2.5 w-2.5 stroke-[3]" /> 已答
                      </motion.div>
                    )}

                    {stageMode === 'question' && !isPicker && !hasAnswered && (
                      <motion.div
                        key="thinking"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1, y: [0, -3, 0] }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={{
                          y: { repeat: Infinity, duration: 1.4, ease: 'easeInOut' },
                        }}
                        className="absolute -top-8 whitespace-nowrap rounded-full border border-amber-200 bg-white/95 px-2 py-0.5 text-[10px] font-black text-amber-600 shadow-sm"
                      >
                        💭
                      </motion.div>
                    )}

                    {isCorrectReveal && roundResult && (
                      <motion.div
                        key="correct"
                        initial={{ opacity: 0, y: 8, scale: 0.6 }}
                        animate={{ opacity: 1, y: -2, scale: 1 }}
                        className="absolute -top-9 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white shadow-md ring-2 ring-white tabular-nums"
                      >
                        {isPicker ? '🎤' : '✨'} +{formatScore(roundResult.pointsEarned)}
                      </motion.div>
                    )}

                    {isWrongReveal && (
                      <motion.div
                        key="wrong"
                        initial={{ opacity: 0, scale: 0.5, rotate: -12 }}
                        animate={{
                          opacity: 1,
                          scale: 1,
                          rotate: [0, -10, 10, -6, 6, 0],
                        }}
                        transition={{ duration: 0.55 }}
                        className="absolute -top-9 whitespace-nowrap rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white shadow-md ring-2 ring-white tabular-nums"
                      >
                        {isPenaltyReveal
                          ? `💥 ${roundResult?.pointsEarned}`
                          : isTimeoutReveal
                            ? '⏰ ✕'
                            : '😵 ✕'}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Floating Dance Notes around Jukebox Dancer */}
                  {isDancing && (
                    <>
                      <motion.span
                        animate={{
                          y: [0, -16, -22],
                          x: [-6, -13, -16],
                          rotate: [-10, 14, -6],
                          opacity: [0, 1, 0],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.05,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -left-2 top-0 text-xs font-black text-fuchsia-600 drop-shadow-xs"
                      >
                        ♪
                      </motion.span>
                      <motion.span
                        animate={{
                          y: [0, -18, -26],
                          x: [6, 14, 18],
                          rotate: [10, -14, 6],
                          opacity: [0, 1, 0],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.15,
                          delay: 0.35,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -right-2 top-0 text-xs font-black text-violet-600 drop-shadow-xs"
                      >
                        ♫
                      </motion.span>
                      <motion.span
                        animate={{
                          scale: [0.6, 1.2, 0.6],
                          opacity: [0.3, 1, 0.3],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.72,
                        }}
                        className="pointer-events-none absolute -right-3 bottom-5 text-[10px]"
                      >
                        ✨
                      </motion.span>
                    </>
                  )}

                  {/* Christmas Tree Gift Unwrap Box & 4 Random Gift Effects */}
                  {isUnwrapping && <GiftBoxUnwrapOverlay />}
                  {activeGiftEffect && (
                    <GiftEffectAura gift={activeGiftEffect} />
                  )}

                  {/* 5-Second Coffee Bar Effects: Glow (90%), Mario Giant (5%), Among Us Death (5%) */}
                  {isGlowing && (
                    <>
                      <motion.div
                        animate={{
                          scale: [0.92, 1.32, 0.96],
                          opacity: [0.55, 0.95, 0.55],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.95,
                          ease: 'easeInOut',
                        }}
                        className="pointer-events-none absolute -inset-3 rounded-full bg-radial from-yellow-200/95 via-amber-300/75 to-transparent blur-md"
                      />
                      <motion.div
                        animate={{
                          scale: [0.85, 1.45],
                          opacity: [0.85, 0],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.15,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-yellow-300/85"
                      />
                      <motion.span
                        animate={{
                          y: [2, -16, -24],
                          x: [-6, -12, -14],
                          opacity: [0, 1, 0],
                          scale: [0.6, 1.15, 0.7],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.1,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -left-2 top-0 text-xs drop-shadow-[0_0_6px_rgba(250,204,21,0.95)]"
                      >
                        ✨
                      </motion.span>
                      <motion.span
                        animate={{
                          y: [4, -14, -22],
                          x: [6, 12, 15],
                          opacity: [0, 1, 0],
                          scale: [0.6, 1.2, 0.7],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.2,
                          delay: 0.4,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -right-2 top-0 text-xs drop-shadow-[0_0_6px_rgba(250,204,21,0.95)]"
                      >
                        ⚡
                      </motion.span>
                    </>
                  )}

                  {isGiant && (
                    <>
                      <motion.div
                        animate={{
                          scale: [1.05, 1.65, 1.15],
                          opacity: [0.45, 0.85, 0.45],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.9,
                          ease: 'easeInOut',
                        }}
                        className="pointer-events-none absolute -inset-5 rounded-full bg-radial from-amber-200/85 via-rose-300/45 to-transparent blur-md"
                      />
                      <motion.span
                        animate={{
                          y: [-8, -28, -36],
                          x: [-14, -22, -26],
                          opacity: [0, 1, 0],
                          scale: [0.7, 1.25, 0.8],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.15,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -left-3 -top-2 text-sm"
                      >
                        🍄
                      </motion.span>
                      <motion.span
                        animate={{
                          y: [-6, -26, -34],
                          x: [14, 22, 26],
                          opacity: [0, 1, 0],
                          scale: [0.7, 1.25, 0.8],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.1,
                          delay: 0.35,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -right-3 -top-2 text-sm"
                      >
                        ⭐
                      </motion.span>
                    </>
                  )}

                  {isDead && (
                    <>
                      <motion.span
                        animate={{
                          y: [0, -14, -24],
                          x: [-2, 4, -2],
                          opacity: [0.95, 0.75, 0],
                          scale: [0.75, 1.05, 0.9],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.6,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute -top-3 text-sm opacity-90 drop-shadow-xs"
                      >
                        👻
                      </motion.span>
                      <motion.span
                        animate={{
                          rotate: [0, 360],
                          scale: [0.85, 1.15, 0.85],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.4,
                          ease: 'linear',
                        }}
                        className="pointer-events-none absolute -right-3 top-0 text-[11px]"
                      >
                        💫
                      </motion.span>
                    </>
                  )}

                  {/* Persistent Mario Giant Scale Wrapper (grows ONCE, holds size while walking/sitting/dancing for full 5s) */}
                  <motion.div
                    style={{ transformOrigin: 'bottom center' }}
                    animate={isGiant ? GIANT_ANIMATE : GIANT_RESET}
                    transition={isGiant ? GIANT_TRANSITION : GIANT_RESET_TRANSITION}
                    className={`relative flex flex-col items-center transition-[filter] duration-300 ${
                      isWrongReveal
                        ? 'saturate-50 brightness-95'
                        : isGlowing
                          ? 'brightness-125 drop-shadow-[0_0_12px_rgba(250,204,21,0.95)]'
                          : isGiant
                            ? 'brightness-110 drop-shadow-[0_0_14px_rgba(251,146,60,0.8)]'
                            : ''
                    }`}
                  >
                    {/* Cute Among Us-style Character Body with Headwear, Sit Settle, Drinking Sip, Jukebox Dance & Death */}
                    <motion.div
                      key={`${player.color || ''}-${player.hat || ''}-${stageMode}-${hasAnswered ? 'a' : 'w'}-${isCorrectReveal ? 'c' : isWrongReveal ? 'x' : 'n'}-${isInteracting ? activeProp : 'none'}-${isWaiting && isSitting ? 'sit' : isDrinking ? 'drink' : isDead ? 'dead' : 'norm'}`}
                      style={{ transformOrigin: 'bottom center' }}
                      initial={
                        isDead
                          ? { scaleX: 1.32, scaleY: 0.58, rotate: -14 }
                          : isWaiting && isSitting
                            ? { x: 0, y: -12, scaleX: 0.88, scaleY: 1.14, rotate: 0 }
                            : stageMode === 'question' && hasAnswered
                              ? { scale: 1.2, y: -8 }
                              : { scale: 1 }
                      }
                      animate={
                        isDead
                          ? {
                              scaleX: [1.32, 0.94, 1.06, 1],
                              scaleY: [0.58, 1.08, 0.96, 1],
                              rotate: [-14, 6, -3, 0],
                              x: 0,
                              y: 0,
                            }
                          : isCorrectReveal
                            ? {
                                scale: [1, 1.12, 1],
                                x: 0,
                                y: [0, -13, 0, -7, 0],
                                rotate: [0, -6, 6, 0],
                              }
                            : isWrongReveal
                              ? {
                                  x: [0, -7, 7, -6, 6, -3, 3, 0],
                                  rotate: [0, -16, 16, -12, 10, -12],
                                  y: [0, 2, 0, 3, 2],
                                }
                              : isWaiting && isSitting
                                ? {
                                    x: seatedLookDir
                                      ? [
                                          0,
                                          0,
                                          -seatedLookDir.x * 3.2,
                                          -seatedLookDir.x * 2.2,
                                        ]
                                      : 0,
                                    y: seatedLookDir
                                      ? [
                                          -11,
                                          2.5,
                                          -seatedLookDir.y * 2.9,
                                          -seatedLookDir.y * 2.0,
                                        ]
                                      : [-11, 2.5, -2.5, -1.5],
                                    scaleX: [0.88, 1.18, 0.96, 1],
                                    scaleY: seatedLookDir
                                      ? [
                                          1.14,
                                          0.78,
                                          (1 - seatedLookDir.y * 0.035) * 1.03,
                                          1 - seatedLookDir.y * 0.035,
                                        ]
                                      : [1.14, 0.78, 1.05, 1],
                                    rotate: seatedLookDir
                                      ? [
                                          0,
                                          0,
                                          -seatedLookDir.x * 10.5,
                                          -seatedLookDir.x * 7.5,
                                        ]
                                      : 0,
                                  }
                                : isDrinking
                                  ? {
                                      rotate:
                                        facing === 'left'
                                          ? [0, 9, 11, 2, 9, 11, 0]
                                          : [0, -9, -11, -2, -9, -11, 0],
                                      x: 0,
                                      y: [0, -2.5, -3, 0, -2.5, -3, 0],
                                      scaleX: [1, 0.97, 0.96, 1, 0.97, 0.96, 1],
                                      scaleY: [1, 1.04, 1.05, 1, 1.04, 1.05, 1],
                                    }
                                  : isUnwrapping
                                    ? {
                                        rotate: [-9, 9, -10, 10, 0],
                                        x: 0,
                                        y: [0, -4, -1, -5, 0],
                                        scaleX: [1, 1.05, 0.96, 1.05, 1],
                                        scaleY: [1, 0.95, 1.04, 0.95, 1],
                                      }
                                    : isGiftStar
                                      ? {
                                          x: 0,
                                          y: [-4, -11, -4],
                                          rotate: [-4, 4, -4],
                                          scale: [1.02, 1.09, 1.02],
                                        }
                                      : isGiftSnow
                                        ? {
                                            x: [-2, 2, -2, 2, 0],
                                            y: [0, -2, 0],
                                            rotate: [-3, 3, -3],
                                          }
                                        : isGiftCoal
                                          ? {
                                              x: [0, -3, 3, -2, 0],
                                              y: [0, 2, 1, 2, 0],
                                              rotate: [-6, 6, -5, 4, -4],
                                              scaleY: [0.96, 0.94, 0.96],
                                            }
                                          : isDancing
                                            ? {
                                                x: 0,
                                                y: [0, -9, -1, -7, 0],
                                                rotate: [-14, 14, -12, 12, -14],
                                                scaleX: [1, 1.09, 0.93, 1.07, 1],
                                                scaleY: [1, 0.92, 1.08, 0.94, 1],
                                              }
                                            : isInteracting && activeProp === 'arcade'
                                              ? { rotate: [-4, 4, -4], x: 0, y: [0, -3, 0] }
                                              : isInteracting
                                                ? { x: 0, y: [0, -2.5, 0], rotate: [0, -3, 0] }
                                                : isWalking
                                                  ? { rotate: [-5, 5, -5], x: 0, y: [0, -3, 0] }
                                                  : isSitting
                                                    ? {
                                                        rotate: seatedLookDir
                                                          ? -seatedLookDir.x * 7.5
                                                          : 0,
                                                        x: seatedLookDir
                                                          ? -seatedLookDir.x * 2.2
                                                          : 0,
                                                        y: seatedLookDir
                                                          ? [
                                                              -seatedLookDir.y * 2.0,
                                                              -seatedLookDir.y * 2.0 - 0.8,
                                                              -seatedLookDir.y * 2.0,
                                                            ]
                                                          : [0, -1, 0],
                                                        scaleY: seatedLookDir
                                                          ? 1 - seatedLookDir.y * 0.035
                                                          : 1,
                                                      }
                                                    : { rotate: 0, x: 0, y: [0, -1.5, 0], scaleY: 1 }
                      }
                      transition={
                        isDead
                          ? { duration: 0.48, ease: 'easeOut' }
                          : isCorrectReveal
                            ? { duration: 0.75, ease: 'easeOut' }
                            : isWrongReveal
                              ? { duration: 0.65, ease: 'easeInOut' }
                              : isWaiting && isSitting
                                ? {
                                    duration: 0.52,
                                    times: [0, 0.36, 0.72, 1],
                                    ease: 'easeOut',
                                  }
                                : isDrinking
                                  ? {
                                      duration: 1.25,
                                      times: [0, 0.22, 0.36, 0.52, 0.72, 0.86, 1],
                                      ease: 'easeInOut',
                                    }
                                  : isUnwrapping
                                    ? {
                                        duration: 0.95,
                                        ease: 'easeInOut',
                                      }
                                    : isGiftStar
                                      ? {
                                          repeat: Infinity,
                                          duration: 1.4,
                                          ease: 'easeInOut',
                                        }
                                      : isGiftSnow
                                        ? {
                                            repeat: Infinity,
                                            duration: 0.9,
                                            ease: 'easeInOut',
                                          }
                                        : isGiftCoal
                                          ? {
                                              repeat: Infinity,
                                              duration: 1.1,
                                              ease: 'easeInOut',
                                            }
                                          : isDancing
                                            ? {
                                                repeat: Infinity,
                                                duration: isGiftCandy ? 0.55 : 0.72,
                                                ease: 'easeInOut',
                                              }
                                            : isInteracting
                                              ? {
                                                  repeat: Infinity,
                                                  duration: activeProp === 'arcade' ? 0.35 : 0.65,
                                                  ease: 'easeInOut',
                                                }
                                              : isWalking
                                                ? {
                                                    repeat: Infinity,
                                                    duration: 0.34,
                                                    ease: 'easeInOut',
                                                  }
                                                : {
                                            repeat: Infinity,
                                            duration: 2.2,
                                            ease: 'easeInOut',
                                          }
                      }
                      className="relative flex flex-col items-center"
                    >
                      <CrewmateBody
                        color={player.color}
                        hat={player.hat}
                        seed={player.id}
                        facing={facing}
                        lookDir={seatedLookDir}
                        sitting={isSitting}
                        compact={compactBody}
                        dancing={isDancing}
                        drinking={isDrinking}
                        dead={isDead}
                        size="stage"
                      />
                    </motion.div>
                  </motion.div>

                  {/* Nameplate (Host Crown sits cleanly inside nameplate so hats never collide!) */}
                  <div
                    className={`flex items-center gap-1 rounded-full px-1.5 py-0.5 font-black shadow-sm transition-[margin] duration-300 ${
                      isGiant ? 'mt-1.5' : 'mt-0.5'
                    } ${
                      compactBody
                        ? 'text-[9px] sm:text-[10px]'
                        : 'text-[10px] sm:text-[11px]'
                    } ${
                      isMe
                        ? 'bg-stone-900 text-white ring-2 ring-rose-400/80'
                        : 'bg-white/95 text-stone-800 ring-1 ring-stone-300/80'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        player.online ? 'bg-emerald-500' : 'bg-stone-400'
                      }`}
                    />
                    {isHost && (
                      <Crown className="h-2.5 w-2.5 shrink-0 text-amber-400" />
                    )}
                    <span className="max-w-[68px] truncate">{player.name}</span>
                    {isOffline && (
                      <span className="rounded bg-stone-200 px-1 py-0 text-[8px] font-black leading-tight text-stone-600">
                        離線
                      </span>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Among Us Style Kick Animation Overlay: Host pulls blaster -> fires beam -> target turns into drumstick corpse (3s) -> vanishes */}
        <AnimatePresence>
          {isWaiting &&
            activeKick &&
            !sortedPlayers.some((p) => p.id === activeKick.event.targetId) &&
            (() => {
            const ev = activeKick.event;
            const hostVis = visuals[ev.byId];
            const hx = hostVis ? hostVis.x : ev.hostX;
            const hy = hostVis ? hostVis.y : ev.hostY;
            const tx = ev.targetX;
            const ty = ev.targetY;
            const stageW = stageSize.w || activeKick.aspectW || 1;
            const stageH = stageSize.h || activeKick.aspectH || 1;
            const angleRad = Math.atan2(
              (ty - hy) * stageH,
              (tx - hx) * stageW
            );
            const angleDeg = (angleRad * 180) / Math.PI;
            const aimingLeft = Math.abs(angleDeg) > 90;
            const muzzleDistPx = 31;
            const muzzleX = hx + (Math.cos(angleRad) * muzzleDistPx * 100) / stageW;
            const muzzleY =
              hy - 1 + (Math.sin(angleRad) * muzzleDistPx * 100) / stageH;
            const showGun = kickElapsed < 760;
            const showBeam = kickElapsed >= 240 && kickElapsed < 520;
            const showImpact = kickElapsed >= 420 && kickElapsed < 900;
            const isDrumstick = kickElapsed >= 440;
            const isFadingOut = kickElapsed >= 3050;
            const recoil = kickElapsed >= 240 && kickElapsed < 380;

            return (
              <React.Fragment key={ev.id}>
                {/* Bullet / Laser Tracer SVG Layer */}
                {showBeam && (
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    style={{ zIndex: 135 }}
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <line
                      x1={muzzleX}
                      y1={muzzleY}
                      x2={tx}
                      y2={ty - 1}
                      stroke="#facc15"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      opacity="0.72"
                    />
                    <line
                      x1={muzzleX}
                      y1={muzzleY}
                      x2={tx}
                      y2={ty - 1}
                      stroke="#ffffff"
                      strokeWidth="0.65"
                      strokeLinecap="round"
                    />
                  </svg>
                )}

                {/* Host Cartoon Blaster / Pistol aimed straight at Target */}
                {showGun && (
                  <div
                    style={{
                      left: `${hx}%`,
                      top: `${hy - 1}%`,
                      zIndex: 140,
                      transform: `translate(-50%, -50%) rotate(${angleDeg}deg)${
                        aimingLeft ? ' scaleY(-1)' : ''
                      }`,
                    }}
                    className="pointer-events-none absolute origin-center"
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.4, x: 0 }}
                      animate={{
                        opacity: kickElapsed > 620 ? 0 : 1,
                        scale: recoil ? 1.18 : 1,
                        x: recoil ? -7 : 0,
                      }}
                      exit={{ opacity: 0, scale: 0.5 }}
                      transition={{ duration: 0.14 }}
                      className="relative translate-x-5"
                    >
                      <svg
                        width="34"
                        height="22"
                        viewBox="0 0 34 22"
                        fill="none"
                        className="overflow-visible drop-shadow-md"
                      >
                        {/* Barrel */}
                        <rect
                          x="4"
                          y="4"
                          width="23"
                          height="8"
                          rx="2.5"
                          fill="#475569"
                          stroke="#0f172a"
                          strokeWidth="2"
                        />
                        {/* Barrel Highlight */}
                        <rect
                          x="7"
                          y="5.6"
                          width="17"
                          height="2.2"
                          rx="1"
                          fill="#cbd5e1"
                        />
                        {/* Red Accent Stripe */}
                        <rect x="21" y="4" width="4" height="8" fill="#ef4444" />
                        {/* Grip */}
                        <path
                          d="M6 12H13L11.5 19.5C11.3 20.4 10.5 21 9.6 21H7.2C6.1 21 5.3 20 5.5 18.9L6 12Z"
                          fill="#334155"
                          stroke="#0f172a"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        {/* Muzzle Flash Burst */}
                        {showBeam && (
                          <g transform="translate(27, 8)">
                            <polygon
                              points="0,-3 5,-8 4,-2 11,0 4,2 5,8 0,3"
                              fill="#facc15"
                              stroke="#ea580c"
                              strokeWidth="1"
                            />
                            <circle cx="3" cy="0" r="2.6" fill="#ffffff" />
                          </g>
                        )}
                      </svg>
                    </motion.div>
                  </div>
                )}

                {/* Target Ghost -> Impact Flash -> Drumstick Corpse (lingers 3s then vanishes) */}
                <motion.div
                  initial={{ opacity: 1, scale: 1 }}
                  animate={{
                    opacity: isFadingOut ? 0 : 1,
                    scale: isFadingOut ? 0.45 : 1,
                  }}
                  exit={{ opacity: 0, scale: 0.35 }}
                  transition={{ duration: 0.42, ease: 'easeOut' }}
                  style={{ left: `${tx}%`, top: `${ty}%`, zIndex: 138 }}
                  className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                >
                  {/* Impact Shockwave Ring & Sparks */}
                  {showImpact && (
                    <>
                      <motion.span
                        initial={{ scale: 0.3, opacity: 0.95 }}
                        animate={{ scale: 2.3, opacity: 0 }}
                        transition={{ duration: 0.42, ease: 'easeOut' }}
                        className="absolute bottom-4 h-10 w-10 rounded-full border-4 border-amber-300"
                      />
                      <motion.span
                        initial={{ scale: 0.2, opacity: 0.9 }}
                        animate={{ scale: 1.9, opacity: 0 }}
                        transition={{ duration: 0.36, ease: 'easeOut' }}
                        className="absolute bottom-4 h-9 w-9 rounded-full bg-rose-500/60"
                      />
                    </>
                  )}

                  {/* Status Badge above Victim / Corpse */}
                  <div
                    className={`mb-0.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-black text-white shadow-md ring-2 ring-white ${
                      isDrumstick ? 'bg-rose-600' : 'animate-bounce bg-amber-500'
                    }`}
                  >
                    {isDrumstick ? '💥 已被剔除' : '⚠️ !'}
                  </div>

                  {/* Pre-impact shocked victim OR Post-impact Among Us Drumstick Corpse */}
                  <motion.div
                    key={isDrumstick ? 'kick-corpse' : 'kick-victim'}
                    initial={
                      isDrumstick
                        ? { scaleX: 1.38, scaleY: 0.55, rotate: -14 }
                        : { scale: 1 }
                    }
                    animate={
                      isDrumstick
                        ? {
                            scaleX: [1.38, 0.92, 1.06, 1],
                            scaleY: [0.55, 1.1, 0.95, 1],
                            rotate: [-14, 8, -3, 0],
                          }
                        : { x: [-2, 2, -2, 2, 0] }
                    }
                    transition={
                      isDrumstick
                        ? { duration: 0.42, ease: 'easeOut' }
                        : { repeat: Infinity, duration: 0.2 }
                    }
                  >
                    <CrewmateBody
                      color={ev.targetColor}
                      hat={ev.targetHat}
                      seed={ev.targetId}
                      facing={aimingLeft ? 'right' : 'left'}
                      dead={isDrumstick}
                      compact={maxPlayers > 12}
                      size="stage"
                    />
                  </motion.div>

                  {/* Victim Nameplate */}
                  <div className="mt-0.5 flex items-center gap-1 rounded-full bg-stone-900/85 px-1.5 py-0.5 text-[10px] font-black text-white shadow-sm ring-1 ring-rose-400/70">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                    <span className="max-w-[68px] truncate">{ev.targetName}</span>
                  </div>
                </motion.div>
              </React.Fragment>
            );
          })()}
        </AnimatePresence>
      </div>
    </div>
  );
};
