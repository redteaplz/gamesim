import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, Check, Crown, MousePointerClick } from 'lucide-react';
import type { QuizRoundResultItem } from '../games/quick-quiz/types';
import type { PlayerState } from '../platform/types';
import { formatScore, getSuitColor } from '../platform/utils';

export type StageMode = 'waiting' | 'question' | 'reveal';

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
  // Game-in-progress props
  answeredPlayerIds?: string[];
  roundResults?: QuizRoundResultItem[] | null;
  remainingSec?: number;
  correctOptionLabel?: string;
}

interface ChairDef {
  id: number;
  x: number; // %
  y: number; // %
}

interface ActorSim {
  x: number;
  y: number;
  chairIndex: number | null;
  status: 'dropping' | 'idle' | 'walking' | 'sitting';
  facing: 'left' | 'right';
  moveDuration: number;
  nextDecisionAt: number;
  droppedAt: number;
  bubbleText?: string;
}

const GREETINGS = ['嗨大家！', '來了！', '準備開玩！', '加入房間！', '哈囉～'];

function generateChairs(count: number, compact: boolean): ChairDef[] {
  const clamped = Math.min(16, Math.max(2, Math.round(count || 8)));
  const cx = 50;
  const cy = compact ? 54 : 54;
  const rx = compact ? 32 : 28.5;
  const ry = compact ? 30 : 24.5;

  if (clamped === 2) {
    return [
      { id: 0, x: cx - rx, y: cy },
      { id: 1, x: cx + rx, y: cy },
    ];
  }

  const chairs: ChairDef[] = [];
  for (let i = 0; i < clamped; i++) {
    const theta = -Math.PI / 2 + (2 * Math.PI * i) / clamped;
    chairs.push({
      id: i,
      x: cx + Math.cos(theta) * rx,
      y: cy + Math.sin(theta) * ry,
    });
  }
  return chairs;
}

function isInsideTable(x: number, y: number): boolean {
  const dx = (x - 50) / 25.5;
  const dy = (y - 54) / 21;
  return dx * dx + dy * dy < 1;
}

function pushOutsideTable(x: number, y: number): { x: number; y: number } {
  let nx = Math.min(91, Math.max(9, x));
  let ny = Math.min(87, Math.max(23, y));
  if (isInsideTable(nx, ny)) {
    const angle = Math.atan2((ny - 54) / 21, (nx - 50) / 25.5);
    nx = Math.min(91, Math.max(9, 50 + Math.cos(angle) * 28.5));
    ny = Math.min(87, Math.max(23, 54 + Math.sin(angle) * 24));
  }
  return { x: nx, y: ny };
}

function randomFloorSpot(): { x: number; y: number } {
  for (let i = 0; i < 24; i++) {
    const x = 9 + Math.random() * 82;
    const y = 23 + Math.random() * 63;
    if (!isInsideTable(x, y)) {
      return { x, y };
    }
  }
  return { x: 14, y: 80 };
}

function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function findNearestFreeChair(
  x: number,
  y: number,
  chairs: ChairDef[],
  occupied: Set<number>
): ChairDef | null {
  let best: ChairDef | null = null;
  let bestDist = Infinity;
  for (const c of chairs) {
    if (occupied.has(c.id)) continue;
    const d = distance(x, y, c.x, c.y);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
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
  answeredPlayerIds = [],
  roundResults = null,
  remainingSec,
  correctOptionLabel,
}) => {
  const isWaiting = stageMode === 'waiting';
  const isPlayingStage = !isWaiting;
  const stageRef = useRef<HTMLDivElement>(null);
  const [actors, setActors] = useState<Record<string, ActorSim>>({});
  const [clickPing, setClickPing] = useState<{
    x: number;
    y: number;
    key: number;
  } | null>(null);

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
    () => [...players].sort((a, b) => a.joinedAt - b.joinedAt),
    [players]
  );

  const readySignature = useMemo(
    () =>
      sortedPlayers
        .map((p) => `${p.id}:${p.id === hostId ? 'H' : p.ready ? 'R' : 'W'}`)
        .join('|'),
    [sortedPlayers, hostId]
  );

  // Sync players, ready seating, and host-starting sit animation in waiting mode
  useEffect(() => {
    if (!isWaiting) return;
    const now = Date.now();
    const activeIds = new Set(sortedPlayers.map((p) => p.id));

    setActors((prev) => {
      const next: Record<string, ActorSim> = {};
      for (const [id, sim] of Object.entries(prev)) {
        if (activeIds.has(id)) {
          // Clear invalid chair index if chair count shrank
          const validChair =
            sim.chairIndex !== null && sim.chairIndex < chairs.length
              ? sim.chairIndex
              : null;
          next[id] = { ...sim, chairIndex: validChair };
        }
      }

      const occupied = new Set<number>();
      for (const sim of Object.values(next)) {
        if (sim.chairIndex !== null) occupied.add(sim.chairIndex);
      }

      for (const p of sortedPlayers) {
        const isHost = p.id === hostId;
        const mustSit = (!isHost && p.ready) || (isHost && hostStarting);

        if (!next[p.id]) {
          // Newly joined player drops from ceiling
          const spot = randomFloorSpot();
          next[p.id] = {
            x: spot.x,
            y: spot.y,
            chairIndex: null,
            status: 'dropping',
            facing: spot.x < 50 ? 'right' : 'left',
            moveDuration: 0.4,
            nextDecisionAt: now + 900 + Math.random() * 1000,
            droppedAt: now,
            bubbleText: GREETINGS[Math.floor(Math.random() * GREETINGS.length)],
          };
        }

        const sim = next[p.id];
        if (mustSit) {
          let targetChair =
            sim.chairIndex !== null && sim.chairIndex < chairs.length
              ? chairs[sim.chairIndex]
              : findNearestFreeChair(sim.x, sim.y, chairs, occupied);

          if (targetChair) {
            occupied.add(targetChair.id);
            const targetX = targetChair.x;
            const targetY = targetChair.y - 1.5;
            const alreadyAtSeat =
              sim.chairIndex === targetChair.id &&
              distance(sim.x, sim.y, targetX, targetY) < 1;

            if (!alreadyAtSeat || sim.status !== 'sitting') {
              const dist = distance(sim.x, sim.y, targetX, targetY);
              const speed = isHost && hostStarting ? 42 : 28;
              const dur = Math.min(
                isHost && hostStarting ? 0.52 : 1.5,
                Math.max(0.28, dist / speed)
              );
              next[p.id] = {
                ...sim,
                x: targetX,
                y: targetY,
                chairIndex: targetChair.id,
                status: dist < 1 ? 'sitting' : 'walking',
                facing: targetX < 50 ? 'right' : 'left',
                moveDuration: dur,
                nextDecisionAt: now + dur * 1000 + 80,
                bubbleText: isHost && hostStarting ? '開始囉！🚀' : sim.bubbleText,
              };
            }
          }
        }
      }
      return next;
    });
  }, [isWaiting, readySignature, hostStarting, chairs, hostId, sortedPlayers]);

  // Autonomous roaming & sitting loop (only active in waiting mode)
  useEffect(() => {
    if (!isWaiting) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      const playerMap = new Map(sortedPlayers.map((p) => [p.id, p]));

      setActors((prev) => {
        let changed = false;
        const next: Record<string, ActorSim> = { ...prev };
        const occupiedChairs = new Set<number>();

        for (const sim of Object.values(next)) {
          if (sim.chairIndex !== null) occupiedChairs.add(sim.chairIndex);
        }

        for (const [id, sim] of Object.entries(next)) {
          const p = playerMap.get(id);
          if (!p) continue;
          const isHost = id === hostId;
          const isLockedSeated = (!isHost && p.ready) || (isHost && hostStarting);

          if (sim.bubbleText && !hostStarting && now - sim.droppedAt > 2500) {
            next[id] = { ...sim, bubbleText: undefined };
            changed = true;
          }

          if (now < sim.nextDecisionAt) continue;

          const current = next[id];

          // Transition walking -> sitting when locked in seat
          if (isLockedSeated) {
            if (current.status !== 'sitting') {
              const chair =
                current.chairIndex !== null ? chairs[current.chairIndex] : null;
              next[id] = {
                ...current,
                status: 'sitting',
                facing: chair && chair.x < 50 ? 'right' : 'left',
                nextDecisionAt: now + 60_000,
              };
              changed = true;
            }
            continue;
          }

          changed = true;

          if (current.status === 'dropping') {
            next[id] = {
              ...current,
              status: 'idle',
              nextDecisionAt: now + 700 + Math.random() * 1400,
            };
            continue;
          }

          if (current.status === 'walking') {
            if (current.chairIndex !== null) {
              const chair = chairs[current.chairIndex];
              next[id] = {
                ...current,
                status: 'sitting',
                facing: chair && chair.x < 50 ? 'right' : 'left',
                nextDecisionAt: now + 4000 + Math.random() * 4000,
              };
            } else {
              next[id] = {
                ...current,
                status: 'idle',
                nextDecisionAt: now + 1600 + Math.random() * 2200,
              };
            }
            continue;
          }

          if (current.status === 'sitting') {
            if (Math.random() < 0.5) {
              next[id] = {
                ...current,
                nextDecisionAt: now + 3200 + Math.random() * 3500,
              };
            } else {
              if (current.chairIndex !== null) {
                occupiedChairs.delete(current.chairIndex);
              }
              const target = randomFloorSpot();
              const dist = distance(current.x, current.y, target.x, target.y);
              const dur = Math.min(2.5, Math.max(0.75, dist / 22));
              next[id] = {
                ...current,
                x: target.x,
                y: target.y,
                chairIndex: null,
                status: 'walking',
                facing: target.x >= current.x ? 'right' : 'left',
                moveDuration: dur,
                nextDecisionAt: now + dur * 1000 + 180,
              };
            }
            continue;
          }

          // Idle -> roam or casually sit in a free chair
          const freeChairs = chairs.filter((c) => !occupiedChairs.has(c.id));
          if (freeChairs.length > 0 && Math.random() < 0.45) {
            const pick =
              freeChairs[Math.floor(Math.random() * freeChairs.length)];
            occupiedChairs.add(pick.id);
            const targetX = pick.x;
            const targetY = pick.y - 1.5;
            const dist = distance(current.x, current.y, targetX, targetY);
            const dur = Math.min(2.4, Math.max(0.7, dist / 22));
            next[id] = {
              ...current,
              x: targetX,
              y: targetY,
              chairIndex: pick.id,
              status: 'walking',
              facing: targetX >= current.x ? 'right' : 'left',
              moveDuration: dur,
              nextDecisionAt: now + dur * 1000 + 160,
            };
          } else {
            const target = randomFloorSpot();
            const dist = distance(current.x, current.y, target.x, target.y);
            const dur = Math.min(2.5, Math.max(0.75, dist / 22));
            next[id] = {
              ...current,
              x: target.x,
              y: target.y,
              chairIndex: null,
              status: 'walking',
              facing: target.x >= current.x ? 'right' : 'left',
              moveDuration: dur,
              nextDecisionAt: now + dur * 1000 + 180,
            };
          }
        }

        return changed ? next : prev;
      });
    }, 500);

    return () => window.clearInterval(interval);
  }, [isWaiting, sortedPlayers, hostId, hostStarting, chairs]);

  // Compute occupied chair IDs
  const occupiedChairIds = useMemo(() => {
    const set = new Set<number>();
    if (isPlayingStage) {
      sortedPlayers.forEach((_, idx) => {
        if (idx < chairs.length) set.add(chairs[idx].id);
      });
    } else {
      Object.values(actors).forEach((a) => {
        if (a.chairIndex !== null) set.add(a.chairIndex);
      });
    }
    return set;
  }, [isPlayingStage, sortedPlayers, chairs, actors]);

  const currentPlayer = sortedPlayers.find((p) => p.id === currentUserId);
  const isCurrentLockedReady =
    isWaiting &&
    Boolean(currentPlayer) &&
    currentUserId !== hostId &&
    Boolean(currentPlayer?.ready);

  const moveSelfToFloor = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isWaiting || isCurrentLockedReady || hostStarting) return;
    if (!stageRef.current || !actors[currentUserId]) return;
    const rect = stageRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const target = pushOutsideTable(rawX, rawY);
    const now = Date.now();

    setClickPing({ x: target.x, y: target.y, key: now });

    setActors((prev) => {
      const me = prev[currentUserId];
      if (!me) return prev;
      const dist = distance(me.x, me.y, target.x, target.y);
      const dur = Math.min(1.9, Math.max(0.4, dist / 28));
      return {
        ...prev,
        [currentUserId]: {
          ...me,
          x: target.x,
          y: target.y,
          chairIndex: null,
          status: 'walking',
          facing: target.x >= me.x ? 'right' : 'left',
          moveDuration: dur,
          nextDecisionAt: now + dur * 1000 + 3500,
        },
      };
    });
  };

  const sitSelfOnChair = (chair: ChairDef, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isWaiting || isCurrentLockedReady || hostStarting) return;
    if (occupiedChairIds.has(chair.id) || !actors[currentUserId]) return;
    const now = Date.now();
    const targetX = chair.x;
    const targetY = chair.y - 1.5;

    setActors((prev) => {
      const me = prev[currentUserId];
      if (!me) return prev;
      const dist = distance(me.x, me.y, targetX, targetY);
      const dur = Math.min(1.9, Math.max(0.4, dist / 28));
      return {
        ...prev,
        [currentUserId]: {
          ...me,
          x: targetX,
          y: targetY,
          chairIndex: chair.id,
          status: 'walking',
          facing: targetX >= me.x ? 'right' : 'left',
          moveDuration: dur,
          nextDecisionAt: now + dur * 1000 + 160,
        },
      };
    });
  };

  const chairSizeClass =
    chairs.length > 12
      ? 'h-5 w-5 sm:h-6 sm:w-6'
      : isPlayingStage
        ? 'h-6 w-6 sm:h-7 sm:w-7'
        : 'h-7 w-7 sm:h-8.5 sm:w-8.5';

  return (
    <div className="space-y-2">
      {isWaiting && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-stone-700">
            <span>🛋️ 休息室大廳</span>
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-black text-rose-700 tabular-nums">
              {players.length} / {maxPlayers} 人
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 text-[11px] font-medium text-stone-400 sm:inline-flex">
              <MousePointerClick className="h-3 w-3" />
              {isCurrentLockedReady
                ? '已準備入座，取消準備可自由走動'
                : '點擊地板或空椅子可控制角色移動'}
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
      )}

      {/* Interactive 2.5D Room Canvas */}
      <div
        ref={stageRef}
        onClick={moveSelfToFloor}
        className={`relative w-full overflow-hidden rounded-3xl border-2 border-stone-800/15 bg-[#f7efe6] shadow-lg shadow-stone-900/5 select-none ${
          isPlayingStage
            ? 'h-[38dvh] min-h-[260px] max-h-[340px] sm:h-[325px] sm:max-h-none'
            : 'min-h-[300px] aspect-[5/4] cursor-pointer sm:min-h-[380px] sm:aspect-[16/10]'
        }`}
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(168, 139, 108, 0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(168, 139, 108, 0.11) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
        }}
      >
        {/* Top Back Wall */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 border-b-4 border-[#d6c2ae] bg-gradient-to-b from-[#3b3348] via-[#4a405a] to-[#584c6b] ${
            isPlayingStage ? 'h-[15%]' : 'h-[18%]'
          }`}
          style={{ zIndex: 2 }}
        >
          <div className="flex h-full items-center justify-between px-5 sm:px-9">
            <div className="h-4 w-12 rounded-md border border-[#7b6e91] bg-gradient-to-b from-sky-200/30 to-indigo-300/20 sm:h-6 sm:w-16" />
            <div className="rounded-lg border border-amber-300/40 bg-stone-900/70 px-2.5 py-0.5 text-center shadow-sm backdrop-blur-xs">
              <span className="font-mono text-[9px] font-black tracking-[0.2em] text-amber-300 sm:text-[11px]">
                {isPlayingStage
                  ? stageMode === 'reveal'
                    ? 'ANSWER REVEAL'
                    : 'LIVE TABLE'
                  : `ROOM ${roomCode}`}
              </span>
            </div>
            <div className="h-4 w-12 rounded-md border border-[#7b6e91] bg-gradient-to-b from-sky-200/30 to-indigo-300/20 sm:h-6 sm:w-16" />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-[#ead9c8]" />
        </div>

        {/* Corner Potted Plants & Cozy Rug */}
        {!isPlayingStage && (
          <>
            <div
              className="pointer-events-none absolute left-3 top-[13%] text-2xl drop-shadow sm:left-5 sm:text-3xl"
              style={{ zIndex: 18 }}
            >
              🪴
            </div>
            <div
              className="pointer-events-none absolute right-3 top-[13%] text-2xl drop-shadow sm:right-5 sm:text-3xl"
              style={{ zIndex: 18 }}
            >
              🪴
            </div>
          </>
        )}
        <div
          className="pointer-events-none absolute left-1/2 top-[53.5%] h-[68%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-[999px] border-2 border-dashed border-rose-300/55 bg-rose-100/35"
          style={{ zIndex: 3 }}
        />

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
              style={{ left: `${clickPing.x}%`, top: `${clickPing.y}%`, zIndex: 5 }}
            />
          )}
        </AnimatePresence>

        {/* Dynamic Chairs around the Central Table */}
        {chairs.map((chair) => {
          const isOccupied = occupiedChairIds.has(chair.id);
          return (
            <button
              key={chair.id}
              type="button"
              disabled={!isWaiting || isOccupied || isCurrentLockedReady}
              onClick={(e) => sitSelfOnChair(chair, e)}
              title={
                !isWaiting
                  ? ''
                  : isOccupied
                    ? '已有人入座'
                    : '點擊入座'
              }
              style={{
                left: `${chair.x}%`,
                top: `${chair.y}%`,
                zIndex: Math.round(chair.y) - 2,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-xs transition ${chairSizeClass} ${
                isOccupied
                  ? 'border-amber-700/40 bg-amber-200/85'
                  : isWaiting && !isCurrentLockedReady
                    ? 'cursor-pointer border-amber-800/35 bg-amber-100 hover:scale-110 hover:border-rose-500 hover:bg-rose-100'
                    : 'border-amber-800/25 bg-amber-100/75'
              }`}
            >
              <span className="block h-full w-full rounded-full border-2 border-white/60" />
            </button>
          );
        })}

        {/* Central Table Ground Shadow */}
        <div
          className={`pointer-events-none absolute left-1/2 top-[57%] -translate-x-1/2 -translate-y-1/2 rounded-[999px] bg-stone-900/15 blur-md ${
            isPlayingStage ? 'h-[34%] w-[42%]' : 'h-[30%] w-[41%]'
          }`}
          style={{ zIndex: 10 }}
        />

        {/* Central Large Party Table (depth sorted at z=53) */}
        <div
          className={`pointer-events-none absolute left-1/2 top-[53.5%] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[999px] border-4 border-[#9a6b43] bg-gradient-to-b from-[#d8a472] via-[#c78d58] to-[#b57a45] shadow-lg ${
            isPlayingStage ? 'h-[35%] w-[42%]' : 'h-[30%] w-[40%]'
          }`}
          style={{ zIndex: 53 }}
        >
          <div className="flex h-[82%] w-[88%] items-center justify-center rounded-[999px] border border-amber-100/40 bg-gradient-to-b from-[#e0b282]/55 to-transparent">
            {isPlayingStage ? (
              stageMode === 'reveal' ? (
                <div className="flex flex-col items-center">
                  <div className="rounded-xl border-2 border-emerald-200 bg-emerald-600 px-3 py-1 text-xs font-black text-white shadow-md sm:text-sm">
                    正解 {correctOptionLabel || ''}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-black tabular-nums shadow-md sm:h-11 sm:w-11 sm:text-sm ${
                      (remainingSec ?? 30) <= 5
                        ? 'animate-pulse border-rose-200 bg-rose-600 text-white'
                        : 'border-amber-200 bg-stone-900 text-amber-300'
                    }`}
                  >
                    {remainingSec ?? 30}s
                  </div>
                  <span className="mt-0.5 rounded-full bg-stone-900/65 px-2 py-0.5 text-[9px] font-bold text-amber-100 tabular-nums">
                    {answeredPlayerIds.length}/{players.length} 已答
                  </span>
                </div>
              )
            ) : (
              <div className="flex flex-col items-center">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-rose-200 bg-gradient-to-b from-rose-400 to-rose-600 text-base shadow-md sm:h-11 sm:w-11 sm:text-xl">
                  ⚡
                </div>
                <span className="mt-1 hidden rounded-full bg-stone-900/65 px-2 py-0.5 text-[9px] font-black tracking-wider text-amber-100 sm:inline-block">
                  {maxPlayers} SEATS
                </span>
              </div>
            )}
          </div>
          {!isPlayingStage && (
            <>
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs opacity-80 sm:left-5 sm:text-sm">
                🥤
              </span>
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs opacity-80 sm:right-5 sm:text-sm">
                🍿
              </span>
            </>
          )}
        </div>

        {/* Animated Characters */}
        <AnimatePresence>
          {sortedPlayers.map((player, index) => {
            const suit = getSuitColor(player.color, player.id);
            const isHost = player.id === hostId;
            const isMe = player.id === currentUserId;

            // Position & posture depending on waiting vs playing stage
            let posX = 50;
            let posY = 50;
            let moveDur = 0.4;
            let isWalking = false;
            let isSitting = false;
            let isDropping = false;
            let facing: 'left' | 'right' = 'right';
            let bubbleText: string | undefined;

            if (isPlayingStage) {
              const chair = chairs[index % chairs.length];
              posX = chair.x;
              posY = chair.y - 2;
              isSitting = true;
              facing = chair.x < 50 ? 'right' : 'left';
            } else {
              const sim = actors[player.id];
              if (!sim) return null;
              posX = sim.x;
              posY = sim.y;
              moveDur = sim.moveDuration;
              isWalking = sim.status === 'walking';
              isSitting = sim.status === 'sitting';
              isDropping = sim.status === 'dropping';
              facing = sim.facing;
              bubbleText = sim.bubbleText;
            }

            const hasAnswered = answeredSet.has(player.id);
            const roundResult = resultMap.get(player.id);
            const isCorrectReveal =
              stageMode === 'reveal' && Boolean(roundResult?.isCorrect);
            const isWrongReveal =
              stageMode === 'reveal' && !roundResult?.isCorrect;
            const isTimeoutReveal =
              isWrongReveal && roundResult?.optionIndex === null;

            const showReadyBadge =
              isWaiting && !isHost && player.ready && isSitting;

            const z = Math.round(posY) + 3;
            const compactBody = maxPlayers > 12;

            return (
              <motion.div
                key={player.id}
                initial={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  opacity: 0,
                }}
                animate={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  opacity: 1,
                }}
                exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.25 } }}
                transition={{
                  left: { duration: moveDur, ease: 'easeInOut' },
                  top: { duration: moveDur, ease: 'easeInOut' },
                  opacity: { duration: 0.2 },
                }}
                style={{ zIndex: z }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              >
                {/* Drop-in Bounce Wrapper (only drop from sky in waiting mode) */}
                <motion.div
                  initial={isWaiting ? { y: -155, scale: 0.7 } : { y: 0, scale: 0.9 }}
                  animate={{ y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 260,
                    damping: 16,
                    mass: 0.85,
                  }}
                  className="relative flex flex-col items-center"
                >
                  {/* Floating Status Badges */}
                  <AnimatePresence mode="popLayout">
                    {/* Waiting Mode: Greeting / GO bubble */}
                    {isWaiting && bubbleText && (
                      <motion.div
                        key="bubble"
                        initial={{ opacity: 0, y: 6, scale: 0.85 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.85 }}
                        className="absolute -top-9 whitespace-nowrap rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[10px] font-black text-stone-800 shadow-md"
                      >
                        {bubbleText}
                      </motion.div>
                    )}

                    {/* Waiting Mode: READY badge */}
                    {showReadyBadge && !bubbleText && (
                      <motion.div
                        key="ready"
                        initial={{ opacity: 0, scale: 0.6, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        className="absolute -top-7 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black tracking-wide text-white shadow-md ring-2 ring-white"
                      >
                        <Check className="h-2.5 w-2.5 stroke-[3]" /> READY
                      </motion.div>
                    )}

                    {/* Question Mode: Answered vs Thinking */}
                    {stageMode === 'question' && hasAnswered && (
                      <motion.div
                        key="answered"
                        initial={{ opacity: 0, scale: 0.5, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        className="absolute -top-7 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black text-white shadow-md ring-2 ring-white"
                      >
                        <Check className="h-2.5 w-2.5 stroke-[3]" /> 已答
                      </motion.div>
                    )}

                    {stageMode === 'question' && !hasAnswered && (
                      <motion.div
                        key="thinking"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1, y: [0, -3, 0] }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={{
                          y: { repeat: Infinity, duration: 1.4, ease: 'easeInOut' },
                        }}
                        className="absolute -top-7 whitespace-nowrap rounded-full border border-amber-200 bg-white/95 px-2 py-0.5 text-[10px] font-black text-amber-600 shadow-sm"
                      >
                        💭
                      </motion.div>
                    )}

                    {/* Reveal Mode: Correct (+points) vs Wrong (dizzy X) */}
                    {isCorrectReveal && roundResult && (
                      <motion.div
                        key="correct"
                        initial={{ opacity: 0, y: 8, scale: 0.6 }}
                        animate={{ opacity: 1, y: -2, scale: 1 }}
                        className="absolute -top-8 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white shadow-md ring-2 ring-white tabular-nums"
                      >
                        ✨ +{formatScore(roundResult.pointsEarned)}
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
                        className="absolute -top-8 whitespace-nowrap rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white shadow-md ring-2 ring-white"
                      >
                        {isTimeoutReveal ? '⏰ ✕' : '😵 ✕'}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Landing Dust Ring */}
                  {isDropping && (
                    <motion.div
                      initial={{ scale: 0.3, opacity: 0.85 }}
                      animate={{ scale: 2.2, opacity: 0 }}
                      transition={{ duration: 0.65, delay: 0.22 }}
                      className="absolute bottom-3 h-4 w-8 rounded-full border-2 border-amber-700/35"
                    />
                  )}

                  {/* Host Crown */}
                  {isHost && !isPlayingStage && (
                    <Crown className="mb-0.5 h-3.5 w-3.5 text-amber-500 drop-shadow sm:h-4 sm:w-4" />
                  )}

                  {/* Cute Among Us-style Character Body with Reaction Animations */}
                  <motion.div
                    key={`${player.avatar}-${player.color || ''}-${stageMode}-${hasAnswered ? 'a' : 'w'}-${isCorrectReveal ? 'c' : isWrongReveal ? 'x' : 'n'}`}
                    initial={
                      stageMode === 'question' && hasAnswered
                        ? { scale: 1.2, y: -8 }
                        : { scale: 1 }
                    }
                    animate={
                      isCorrectReveal
                        ? {
                            scale: [1, 1.12, 1],
                            y: [0, -13, 0, -7, 0],
                            rotate: [0, -6, 6, 0],
                          }
                        : isWrongReveal
                          ? {
                              x: [0, -7, 7, -6, 6, -3, 3, 0],
                              rotate: [0, -16, 16, -12, 10, -12],
                              y: [0, 2, 0, 3, 2],
                            }
                          : isWalking
                            ? { rotate: [-5, 5, -5], y: [0, -3, 0] }
                            : isSitting
                              ? { rotate: 0, y: [0, -1, 0] }
                              : { rotate: 0, y: [0, -1.5, 0] }
                    }
                    transition={
                      isCorrectReveal
                        ? { duration: 0.75, ease: 'easeOut' }
                        : isWrongReveal
                          ? { duration: 0.65, ease: 'easeInOut' }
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
                    className={`relative flex flex-col items-center transition-[filter] duration-300 ${
                      isWrongReveal ? 'saturate-50 brightness-95' : ''
                    }`}
                  >
                    {/* Ground shadow */}
                    <div className="absolute -bottom-0.5 h-2 w-7 rounded-full bg-stone-900/20 blur-[1px] sm:w-8" />

                    {/* Backpack */}
                    <div
                      className={`absolute rounded-md border border-stone-900/70 ${
                        compactBody
                          ? 'top-2 h-4 w-2'
                          : 'top-2.5 h-5 w-2.5 sm:top-3 sm:h-6'
                      }`}
                      style={{
                        backgroundColor: suit.shade,
                        left: facing === 'right' ? '-4px' : 'auto',
                        right: facing === 'left' ? '-4px' : 'auto',
                      }}
                    />

                    {/* Main Bean Torso */}
                    <div
                      className={`relative flex items-center justify-center rounded-t-full rounded-b-xl border-2 border-stone-900/80 shadow-sm ${
                        compactBody
                          ? 'h-7 w-6.5 sm:h-8.5 sm:w-7.5'
                          : 'h-9 w-8 sm:h-11 sm:w-9'
                      }`}
                      style={{
                        background: `linear-gradient(155deg, ${suit.body} 55%, ${suit.shade} 100%)`,
                      }}
                    >
                      {/* Visor / Emoji Face */}
                      <div
                        className={`flex items-center justify-center rounded-full border border-stone-900/25 bg-white/92 shadow-inner ${
                          compactBody
                            ? 'h-5 w-5 text-xs sm:h-5.5 sm:w-5.5 sm:text-sm'
                            : 'h-6 w-6 text-sm sm:h-7 sm:w-7 sm:text-base'
                        }`}
                      >
                        {player.avatar}
                      </div>
                    </div>

                    {/* Little Legs (tucked neatly when sitting) */}
                    {!isSitting ? (
                      <div className="-mt-1 flex gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-b-md border-x-2 border-b-2 border-stone-900/80"
                          style={{ backgroundColor: suit.shade }}
                        />
                        <span
                          className="h-2.5 w-2.5 rounded-b-md border-x-2 border-b-2 border-stone-900/80"
                          style={{ backgroundColor: suit.shade }}
                        />
                      </div>
                    ) : (
                      <div className="-mt-1 flex gap-1.5">
                        <span
                          className="h-1.5 w-2 rounded-full border border-stone-900/70"
                          style={{ backgroundColor: suit.shade }}
                        />
                        <span
                          className="h-1.5 w-2 rounded-full border border-stone-900/70"
                          style={{ backgroundColor: suit.shade }}
                        />
                      </div>
                    )}
                  </motion.div>

                  {/* Nameplate */}
                  <div
                    className={`mt-0.5 flex items-center gap-1 rounded-full px-1.5 py-0.5 font-black shadow-xs ${
                      compactBody ? 'text-[9px] sm:text-[10px]' : 'text-[10px] sm:text-[11px]'
                    } ${
                      isMe
                        ? 'bg-stone-900 text-white ring-2 ring-rose-400/70'
                        : 'bg-white/92 text-stone-800 ring-1 ring-stone-200'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        player.online ? 'bg-emerald-500' : 'bg-stone-400'
                      }`}
                    />
                    <span className="max-w-[64px] truncate">{player.name}</span>
                  </div>
                </motion.div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};
