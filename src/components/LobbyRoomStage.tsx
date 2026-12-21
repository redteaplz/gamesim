import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, Crown, MousePointerClick } from 'lucide-react';
import type { PlayerState } from '../platform/types';

interface LobbyRoomStageProps {
  roomCode: string;
  players: PlayerState[];
  hostId: string;
  currentUserId: string;
  canAddBot?: boolean;
  onAddBot?: () => void;
}

interface ChairDef {
  id: number;
  x: number; // %
  y: number; // %
  side: 'top' | 'bottom' | 'left' | 'right';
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

const CHAIRS: ChairDef[] = [
  { id: 0, x: 37, y: 34, side: 'top' },
  { id: 1, x: 50, y: 31.5, side: 'top' },
  { id: 2, x: 63, y: 34, side: 'top' },
  { id: 3, x: 25, y: 46, side: 'left' },
  { id: 4, x: 75, y: 46, side: 'right' },
  { id: 5, x: 25, y: 60, side: 'left' },
  { id: 6, x: 75, y: 60, side: 'right' },
  { id: 7, x: 37, y: 72.5, side: 'bottom' },
  { id: 8, x: 50, y: 75, side: 'bottom' },
  { id: 9, x: 63, y: 72.5, side: 'bottom' },
];

const SUIT_COLORS = [
  { body: '#f43f5e', shade: '#be123c' }, // rose
  { body: '#f59e0b', shade: '#b45309' }, // amber
  { body: '#0ea5e9', shade: '#0369a1' }, // sky
  { body: '#10b981', shade: '#047857' }, // emerald
  { body: '#8b5cf6', shade: '#5b21b6' }, // violet
  { body: '#f97316', shade: '#c2410c' }, // orange
  { body: '#14b8a6', shade: '#0f766e' }, // teal
  { body: '#ec4899', shade: '#be185d' }, // pink
];

const GREETINGS = ['嗨大家！', '來了！', '準備開玩！', '加入房間！', '哈囉～'];

function getSuitColor(playerId: string) {
  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) >>> 0;
  }
  return SUIT_COLORS[hash % SUIT_COLORS.length];
}

function isInsideTable(x: number, y: number): boolean {
  const dx = (x - 50) / 25.5;
  const dy = (y - 53) / 20.5;
  return dx * dx + dy * dy < 1;
}

function pushOutsideTable(x: number, y: number): { x: number; y: number } {
  let nx = Math.min(91, Math.max(9, x));
  let ny = Math.min(86, Math.max(24, y));
  if (isInsideTable(nx, ny)) {
    const angle = Math.atan2((ny - 53) / 20.5, (nx - 50) / 25.5);
    nx = Math.min(91, Math.max(9, 50 + Math.cos(angle) * 28));
    ny = Math.min(86, Math.max(24, 53 + Math.sin(angle) * 23));
  }
  return { x: nx, y: ny };
}

function randomFloorSpot(): { x: number; y: number } {
  for (let i = 0; i < 20; i++) {
    const x = 10 + Math.random() * 80;
    const y = 24 + Math.random() * 62;
    if (!isInsideTable(x, y)) {
      return { x, y };
    }
  }
  return { x: 16, y: 78 };
}

function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export const LobbyRoomStage: React.FC<LobbyRoomStageProps> = ({
  roomCode,
  players,
  hostId,
  currentUserId,
  canAddBot,
  onAddBot,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [actors, setActors] = useState<Record<string, ActorSim>>({});
  const [clickPing, setClickPing] = useState<{
    x: number;
    y: number;
    key: number;
  } | null>(null);

  const playerIdsKey = useMemo(
    () =>
      players
        .map((p) => p.id)
        .sort()
        .join('|'),
    [players]
  );

  // Sync new arrivals (drop from ceiling) and departures
  useEffect(() => {
    const now = Date.now();
    const activeIds = new Set(players.map((p) => p.id));

    setActors((prev) => {
      const next: Record<string, ActorSim> = {};
      for (const [id, sim] of Object.entries(prev)) {
        if (activeIds.has(id)) {
          next[id] = sim;
        }
      }
      for (const p of players) {
        if (!next[p.id]) {
          const spot = randomFloorSpot();
          next[p.id] = {
            x: spot.x,
            y: spot.y,
            chairIndex: null,
            status: 'dropping',
            facing: spot.x < 50 ? 'right' : 'left',
            moveDuration: 0.4,
            nextDecisionAt: now + 1100 + Math.random() * 1400,
            droppedAt: now,
            bubbleText: GREETINGS[Math.floor(Math.random() * GREETINGS.length)],
          };
        }
      }
      return next;
    });
  }, [playerIdsKey]);

  // Autonomous roaming & sitting loop
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      setActors((prev) => {
        let changed = false;
        const next: Record<string, ActorSim> = { ...prev };
        const occupiedChairs = new Set<number>();

        for (const sim of Object.values(next)) {
          if (sim.chairIndex !== null) {
            occupiedChairs.add(sim.chairIndex);
          }
        }

        for (const [id, sim] of Object.entries(next)) {
          // Clear greeting bubble after 2.6s
          if (sim.bubbleText && now - sim.droppedAt > 2600) {
            next[id] = { ...sim, bubbleText: undefined };
            changed = true;
          }

          if (now < sim.nextDecisionAt) continue;

          changed = true;
          const current = next[id];

          if (current.status === 'dropping') {
            next[id] = {
              ...current,
              status: 'idle',
              nextDecisionAt: now + 800 + Math.random() * 1600,
            };
            continue;
          }

          if (current.status === 'walking') {
            if (current.chairIndex !== null) {
              const chair = CHAIRS[current.chairIndex];
              next[id] = {
                ...current,
                status: 'sitting',
                facing: chair.x < 50 ? 'right' : 'left',
                nextDecisionAt: now + 4500 + Math.random() * 4500,
              };
            } else {
              next[id] = {
                ...current,
                status: 'idle',
                nextDecisionAt: now + 1800 + Math.random() * 2400,
              };
            }
            continue;
          }

          if (current.status === 'sitting') {
            // 55% stay seated a bit longer, 45% get up and stroll
            if (Math.random() < 0.55) {
              next[id] = {
                ...current,
                nextDecisionAt: now + 3500 + Math.random() * 4000,
              };
            } else {
              if (current.chairIndex !== null) {
                occupiedChairs.delete(current.chairIndex);
              }
              const target = randomFloorSpot();
              const dist = distance(current.x, current.y, target.x, target.y);
              const dur = Math.min(2.6, Math.max(0.75, dist / 22));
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

          // Idle -> decide to sit in a free chair or walk around
          const freeChairs = CHAIRS.filter((c) => !occupiedChairs.has(c.id));
          if (freeChairs.length > 0 && Math.random() < 0.52) {
            const pick =
              freeChairs[Math.floor(Math.random() * freeChairs.length)];
            occupiedChairs.add(pick.id);
            const targetX = pick.x;
            const targetY = pick.y - 1.5;
            const dist = distance(current.x, current.y, targetX, targetY);
            const dur = Math.min(2.5, Math.max(0.7, dist / 22));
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
            const dur = Math.min(2.6, Math.max(0.75, dist / 22));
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
    }, 550);

    return () => window.clearInterval(interval);
  }, []);

  const occupiedChairIds = useMemo(() => {
    const set = new Set<number>();
    Object.values(actors).forEach((a) => {
      if (a.chairIndex !== null) set.add(a.chairIndex);
    });
    return set;
  }, [actors]);

  const moveSelfToFloor = (e: React.MouseEvent<HTMLDivElement>) => {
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
      const dur = Math.min(2.0, Math.max(0.45, dist / 28));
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
    if (occupiedChairIds.has(chair.id) || !actors[currentUserId]) return;
    const now = Date.now();
    const targetX = chair.x;
    const targetY = chair.y - 1.5;

    setActors((prev) => {
      const me = prev[currentUserId];
      if (!me) return prev;
      const dist = distance(me.x, me.y, targetX, targetY);
      const dur = Math.min(2.0, Math.max(0.45, dist / 28));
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

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-xs font-extrabold text-stone-700">
          <span>🛋️ 休息室大廳</span>
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-black text-rose-700">
            {players.length} 人在場
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1 text-[11px] font-medium text-stone-400 sm:inline-flex">
            <MousePointerClick className="h-3 w-3" /> 點擊地板或空椅子可控制角色移動
          </span>
          {canAddBot && onAddBot && (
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

      {/* Interactive 2.5D Room Canvas */}
      <div
        ref={stageRef}
        onClick={moveSelfToFloor}
        className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-3xl border-2 border-stone-800/15 bg-[#f7efe6] shadow-xl shadow-stone-900/5 select-none sm:aspect-[16/10]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(168, 139, 108, 0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(168, 139, 108, 0.11) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      >
        {/* Top Back Wall */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[19%] border-b-4 border-[#d6c2ae] bg-gradient-to-b from-[#3b3348] via-[#4a405a] to-[#584c6b]"
          style={{ zIndex: 2 }}
        >
          {/* Decorative Wall Lights / Windows */}
          <div className="flex h-full items-center justify-between px-6 sm:px-10">
            <div className="h-6 w-14 rounded-lg border-2 border-[#7b6e91] bg-gradient-to-b from-sky-200/30 to-indigo-300/20 shadow-inner sm:h-8 sm:w-20" />
            <div className="rounded-xl border border-amber-300/40 bg-stone-900/70 px-3 py-1 text-center shadow-md backdrop-blur-xs">
              <span className="font-mono text-[10px] font-black tracking-[0.22em] text-amber-300 sm:text-xs">
                ROOM {roomCode}
              </span>
            </div>
            <div className="h-6 w-14 rounded-lg border-2 border-[#7b6e91] bg-gradient-to-b from-sky-200/30 to-indigo-300/20 shadow-inner sm:h-8 sm:w-20" />
          </div>
          {/* Baseboard trim */}
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-[#ead9c8]" />
        </div>

        {/* Corner Potted Plants & Cozy Rug */}
        <div
          className="pointer-events-none absolute left-3 top-[14%] text-2xl drop-shadow sm:left-5 sm:text-3xl"
          style={{ zIndex: 18 }}
        >
          🪴
        </div>
        <div
          className="pointer-events-none absolute right-3 top-[14%] text-2xl drop-shadow sm:right-5 sm:text-3xl"
          style={{ zIndex: 18 }}
        >
          🪴
        </div>
        <div
          className="pointer-events-none absolute left-1/2 top-[53%] h-[62%] w-[68%] -translate-x-1/2 -translate-y-1/2 rounded-[999px] border-2 border-dashed border-rose-300/60 bg-rose-100/40"
          style={{ zIndex: 3 }}
        />

        {/* Click-to-move Floor Ping */}
        <AnimatePresence>
          {clickPing && (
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

        {/* Chairs around the Central Table */}
        {CHAIRS.map((chair) => {
          const isOccupied = occupiedChairIds.has(chair.id);
          return (
            <button
              key={chair.id}
              type="button"
              onClick={(e) => sitSelfOnChair(chair, e)}
              title={isOccupied ? '已有人入座' : '點擊入座'}
              style={{
                left: `${chair.x}%`,
                top: `${chair.y}%`,
                zIndex: Math.round(chair.y) - 2,
              }}
              className={`absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm transition sm:h-9 sm:w-9 ${
                isOccupied
                  ? 'border-amber-700/40 bg-amber-200/80'
                  : 'border-amber-800/35 bg-amber-100 hover:scale-110 hover:border-rose-500 hover:bg-rose-100'
              }`}
            >
              <span className="block h-full w-full rounded-full border-2 border-white/60" />
            </button>
          );
        })}

        {/* Central Table Ground Shadow */}
        <div
          className="pointer-events-none absolute left-1/2 top-[56.5%] h-[29%] w-[41%] -translate-x-1/2 -translate-y-1/2 rounded-[999px] bg-stone-900/15 blur-md"
          style={{ zIndex: 10 }}
        />

        {/* Central Large Party Table (depth sorted at z=53) */}
        <div
          className="pointer-events-none absolute left-1/2 top-[53%] flex h-[30%] w-[40%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[999px] border-4 border-[#9a6b43] bg-gradient-to-b from-[#d8a472] via-[#c78d58] to-[#b57a45] shadow-lg"
          style={{ zIndex: 53 }}
        >
          {/* Inner tabletop highlight */}
          <div className="flex h-[82%] w-[88%] items-center justify-center rounded-[999px] border border-amber-100/40 bg-gradient-to-b from-[#e0b282]/55 to-transparent">
            {/* Table Centerpiece: Game Buzzer / Board Emblem */}
            <div className="flex flex-col items-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-rose-200 bg-gradient-to-b from-rose-400 to-rose-600 text-base shadow-md sm:h-11 sm:w-11 sm:text-xl">
                ⚡
              </div>
              <span className="mt-1 hidden rounded-full bg-stone-900/65 px-2 py-0.5 text-[9px] font-black tracking-wider text-amber-100 sm:inline-block">
                READY
              </span>
            </div>
          </div>
          {/* Little Tabletop Props */}
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs opacity-80 sm:left-5 sm:text-sm">
            🥤
          </span>
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs opacity-80 sm:right-5 sm:text-sm">
            🍿
          </span>
        </div>

        {/* Animated Crewmate Characters */}
        <AnimatePresence>
          {players.map((player) => {
            const sim = actors[player.id];
            if (!sim) return null;

            const suit = getSuitColor(player.id);
            const isHost = player.id === hostId;
            const isMe = player.id === currentUserId;
            const isWalking = sim.status === 'walking';
            const isSitting = sim.status === 'sitting';
            const z = Math.round(sim.y) + 2;

            return (
              <motion.div
                key={player.id}
                initial={{
                  left: `${sim.x}%`,
                  top: `${sim.y}%`,
                  opacity: 0,
                }}
                animate={{
                  left: `${sim.x}%`,
                  top: `${sim.y}%`,
                  opacity: 1,
                }}
                exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.25 } }}
                transition={{
                  left: { duration: sim.moveDuration, ease: 'easeInOut' },
                  top: { duration: sim.moveDuration, ease: 'easeInOut' },
                  opacity: { duration: 0.2 },
                }}
                style={{ zIndex: z }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              >
                {/* Drop-in Bounce Wrapper */}
                <motion.div
                  initial={{ y: -160, scale: 0.7 }}
                  animate={{ y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 260,
                    damping: 16,
                    mass: 0.85,
                  }}
                  className="relative flex flex-col items-center"
                >
                  {/* Arrival Speech Bubble */}
                  <AnimatePresence>
                    {sim.bubbleText && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.85 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.85 }}
                        className="absolute -top-9 whitespace-nowrap rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[10px] font-black text-stone-800 shadow-md"
                      >
                        {sim.bubbleText}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Landing Dust Ring */}
                  {sim.status === 'dropping' && (
                    <motion.div
                      initial={{ scale: 0.3, opacity: 0.85 }}
                      animate={{ scale: 2.2, opacity: 0 }}
                      transition={{ duration: 0.65, delay: 0.22 }}
                      className="absolute bottom-3 h-4 w-8 rounded-full border-2 border-amber-700/35"
                    />
                  )}

                  {/* Host Crown */}
                  {isHost && (
                    <Crown className="mb-0.5 h-3.5 w-3.5 text-amber-500 drop-shadow sm:h-4 sm:w-4" />
                  )}

                  {/* Cute Among Us-style Character Body */}
                  <motion.div
                    key={player.avatar}
                    initial={{ scale: 1.25 }}
                    animate={
                      isWalking
                        ? { scale: 1, rotate: [-5, 5, -5], y: [0, -3, 0] }
                        : isSitting
                          ? { scale: 1, rotate: 0, y: [0, -1, 0] }
                          : { scale: 1, rotate: 0, y: [0, -1.5, 0] }
                    }
                    transition={
                      isWalking
                        ? { repeat: Infinity, duration: 0.34, ease: 'easeInOut' }
                        : { repeat: Infinity, duration: 2.2, ease: 'easeInOut' }
                    }
                    className="relative flex flex-col items-center"
                  >
                    {/* Ground shadow */}
                    <div className="absolute -bottom-0.5 h-2.5 w-8 rounded-full bg-stone-900/20 blur-[1px] sm:w-9" />

                    {/* Backpack */}
                    <div
                      className="absolute top-2.5 h-5 w-2.5 rounded-md border border-stone-900/70 sm:top-3 sm:h-6"
                      style={{
                        backgroundColor: suit.shade,
                        left: sim.facing === 'right' ? '-4px' : 'auto',
                        right: sim.facing === 'left' ? '-4px' : 'auto',
                      }}
                    />

                    {/* Main Bean Torso */}
                    <div
                      className="relative flex h-9 w-8 items-center justify-center rounded-t-full rounded-b-xl border-2 border-stone-900/80 shadow-sm sm:h-11 sm:w-9"
                      style={{
                        background: `linear-gradient(155deg, ${suit.body} 55%, ${suit.shade} 100%)`,
                      }}
                    >
                      {/* Visor / Emoji Face */}
                      <div className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-900/25 bg-white/90 text-sm shadow-inner sm:h-7 sm:w-7 sm:text-base">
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
                      <div className="-mt-1 flex gap-2">
                        <span
                          className="h-1.5 w-2.5 rounded-full border border-stone-900/70"
                          style={{ backgroundColor: suit.shade }}
                        />
                        <span
                          className="h-1.5 w-2.5 rounded-full border border-stone-900/70"
                          style={{ backgroundColor: suit.shade }}
                        />
                      </div>
                    )}
                  </motion.div>

                  {/* Nameplate */}
                  <div
                    className={`mt-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black shadow-sm sm:text-[11px] ${
                      isMe
                        ? 'bg-stone-900 text-white ring-2 ring-rose-400/70'
                        : 'bg-white/92 text-stone-800 ring-1 ring-stone-200'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        player.online ? 'bg-emerald-500' : 'bg-stone-400'
                      }`}
                    />
                    <span className="max-w-[74px] truncate">{player.name}</span>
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
