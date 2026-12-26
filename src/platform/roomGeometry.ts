import type { PlayerState, RoomPropId } from './types';

export interface ChairDef {
  id: number;
  x: number; // %
  y: number; // %
}

export interface RoomPropDef {
  id: RoomPropId;
  label: string;
  x: number;
  y: number;
  standX: number;
  standY: number;
  facing: 'left' | 'right';
  emotes: string[];
}

export const ROOM_PROPS: RoomPropDef[] = [
  {
    id: 'wardrobe',
    label: '衣櫥',
    x: 10,
    y: 28,
    standX: 18,
    standY: 32,
    facing: 'left',
    emotes: ['👔 換個造型！', '✨ 試戴頭飾中～', '🎨 換新顏色！'],
  },
  {
    id: 'arcade',
    label: '遊戲機（設定）',
    x: 90,
    y: 28,
    standX: 82,
    standY: 32,
    facing: 'right',
    emotes: ['⚙️ 調整設定中...', '🎮 準備開戰！', '🕹️ 檢查規則中'],
  },
  {
    id: 'coffee',
    label: '零食咖啡吧',
    x: 10,
    y: 81,
    standX: 18.5,
    standY: 81,
    facing: 'left',
    emotes: ['☕ 提神一下！', '🍩 偷吃甜甜圈', '🍿 好香喔～'],
  },
  {
    id: 'jukebox',
    label: '復古點唱機',
    x: 90,
    y: 81,
    standX: 81.5,
    standY: 81,
    facing: 'right',
    emotes: ['💃 舞池開張！', '🕺 跟著節奏跳～', '🎶 嗨起來！！'],
  },
];

export const MAX_ROOM_PLAYERS = 30;

export function generateChairs(count: number, compact = false): ChairDef[] {
  const clamped = Math.min(MAX_ROOM_PLAYERS, Math.max(2, Math.round(count || 8)));
  const cx = 50;
  const cy = compact ? 54 : 55;
  const rx = compact ? 31 : 27.5;
  const ry = compact ? 29.5 : 24.5;

  if (clamped === 2) {
    return [
      { id: 0, x: cx - rx, y: cy },
      { id: 1, x: cx + rx, y: cy },
    ];
  }

  const chairs: ChairDef[] = [];
  if (clamped <= 16) {
    for (let i = 0; i < clamped; i++) {
      const theta = -Math.PI / 2 + (2 * Math.PI * i) / clamped;
      chairs.push({
        id: i,
        x: Math.round((cx + Math.cos(theta) * rx) * 10) / 10,
        y: Math.round((cy + Math.sin(theta) * ry) * 10) / 10,
      });
    }
    return chairs;
  }

  // 17–30 players: staggered double-ring ellipse so seats stay cleanly separated
  const innerCount = Math.min(14, Math.floor(clamped / 2));
  const outerCount = clamped - innerCount;
  const innerRx = compact ? 28.5 : 25.5;
  const innerRy = compact ? 26.0 : 22.5;
  const outerRx = compact ? 37.5 : 35.0;
  const outerRy = compact ? 33.5 : 30.8;

  for (let i = 0; i < innerCount; i++) {
    const theta = -Math.PI / 2 + (2 * Math.PI * i) / innerCount;
    chairs.push({
      id: i,
      x: Math.round((cx + Math.cos(theta) * innerRx) * 10) / 10,
      y: Math.round((cy + Math.sin(theta) * innerRy) * 10) / 10,
    });
  }
  for (let j = 0; j < outerCount; j++) {
    const theta =
      -Math.PI / 2 + Math.PI / outerCount + (2 * Math.PI * j) / outerCount;
    chairs.push({
      id: innerCount + j,
      x: Math.max(8, Math.min(92, Math.round((cx + Math.cos(theta) * outerRx) * 10) / 10)),
      y: Math.max(24, Math.min(89, Math.round((cy + Math.sin(theta) * outerRy) * 10) / 10)),
    });
  }
  return chairs;
}

export function isInsideTable(x: number, y: number): boolean {
  const dx = (x - 50) / 25.5;
  const dy = (y - 55) / 21.5;
  return dx * dx + dy * dy < 1;
}

export function isInsideCornerProp(x: number, y: number): boolean {
  return ROOM_PROPS.some((p) => Math.hypot(x - p.x, y - p.y) < 10);
}

export function pushOutsideObstacles(
  x: number,
  y: number,
  openPlaza = false
): { x: number; y: number } {
  let nx = Math.min(91, Math.max(9, x));
  let ny = Math.min(87, Math.max(24, y));
  if (!openPlaza && isInsideTable(nx, ny)) {
    const angle = Math.atan2((ny - 55) / 21.5, (nx - 50) / 25.5);
    nx = Math.min(91, Math.max(9, 50 + Math.cos(angle) * 29));
    ny = Math.min(87, Math.max(24, 55 + Math.sin(angle) * 24.5));
  }
  return {
    x: Math.round(nx * 10) / 10,
    y: Math.round(ny * 10) / 10,
  };
}

export function randomFloorSpot(openPlaza = false): { x: number; y: number } {
  for (let i = 0; i < 40; i++) {
    const x = openPlaza ? 16 + Math.random() * 68 : 18 + Math.random() * 64;
    const y = openPlaza ? 28 + Math.random() * 54 : 46 + Math.random() * 36;
    const nearCornerProp = ROOM_PROPS.some(
      (p) => Math.hypot(x - p.x, y - p.y) < 14
    );
    if ((openPlaza || !isInsideTable(x, y)) && !nearCornerProp) {
      return {
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      };
    }
  }
  return openPlaza ? { x: 50, y: 60 } : { x: 24, y: 78 };
}

export function distance2D(
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  return Math.hypot(bx - ax, by - ay);
}

const TABLE_CENTER_X = 50;
const TABLE_CENTER_Y = 54.5;

/**
 * Computes unit look direction from a chair toward the central table in pixel space.
 */
export function getChairLookDir(
  chair: ChairDef,
  stageW: number,
  stageH: number
): { x: number; y: number } {
  const dx = (TABLE_CENTER_X - chair.x) * (stageW / 100);
  const dy = (TABLE_CENTER_Y - chair.y) * (stageH / 100);
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/**
 * Computes the chair rotation angle (radians) so its backrest faces away from the table.
 */
export function getChairRotationRad(
  chair: ChairDef,
  stageW: number,
  stageH: number
): number {
  return (
    Math.atan2(
      (TABLE_CENTER_Y - chair.y) * stageH,
      (TABLE_CENTER_X - chair.x) * stageW
    ) -
    Math.PI / 2
  );
}

/**
 * Builds a smooth waypoint path in percentage coordinates that arcs around the central
 * elliptical table instead of walking straight through it.
 */
export function buildWalkWaypoints(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  openPlaza = false
): Array<{ x: number; y: number }> {
  if (openPlaza) {
    return [{ x: toX, y: toY }];
  }
  const steps = 12;
  let crossesTable = false;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = fromX + (toX - fromX) * t;
    const py = fromY + (toY - fromY) * t;
    if (isInsideTable(px, py)) {
      crossesTable = true;
      break;
    }
  }

  if (!crossesTable) {
    return [{ x: toX, y: toY }];
  }

  const aStart = Math.atan2((fromY - 55) / 29, (fromX - 50) / 31.5);
  const aEnd = Math.atan2((toY - 55) / 29, (toX - 50) / 31.5);
  let delta = aEnd - aStart;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;

  const arcSteps = Math.max(3, Math.ceil(Math.abs(delta) / 0.55));
  const rx = 34.5;
  const ry = 31.2;
  const waypoints: Array<{ x: number; y: number }> = [];

  for (let i = 1; i < arcSteps; i++) {
    const t = i / arcSteps;
    const a = aStart + delta * t;
    waypoints.push({
      x: Math.max(7, Math.min(93, 50 + Math.cos(a) * rx)),
      y: Math.max(22, Math.min(91, 55 + Math.sin(a) * ry)),
    });
  }
  waypoints.push({ x: toX, y: toY });
  return waypoints;
}

/**
 * Estimates the walk duration (ms) matching RoomStageEngine's speed and table-avoiding arc,
 * so interactions wait until the character genuinely arrives at the target.
 */
export function estimateWalkWaitMs(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  options?: { openPlaza?: boolean; isSeated?: boolean; speed?: number; minMs?: number; maxMs?: number }
): number {
  const openPlaza = options?.openPlaza ?? false;
  const isSeated = options?.isSeated ?? false;
  const speed = options?.speed ?? 31;
  const minMs = options?.minMs ?? 280;
  const maxMs = options?.maxMs ?? 4200;

  const waypoints = buildWalkWaypoints(fromX, fromY, toX, toY, openPlaza);
  let pathLen = 0;
  let px = fromX;
  let py = fromY;
  for (const wp of waypoints) {
    pathLen += distance2D(px, py, wp.x, wp.y);
    px = wp.x;
    py = wp.y;
  }
  if (pathLen < 6.5 && !isSeated) return 0;
  const sitExtraMs = isSeated ? 260 : 0;
  const rawMs = Math.round((pathLen / speed) * 1000) + sitExtraMs;
  return Math.min(maxMs, Math.max(minMs, rawMs));
}


/**
 * Returns the approach stand-off point right outside a chair before hopping in.
 */
export function getChairApproachPoint(chair: ChairDef): { x: number; y: number } {
  const dx = chair.x - TABLE_CENTER_X;
  const dy = chair.y - TABLE_CENTER_Y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: Math.max(7, Math.min(93, chair.x + (dx / len) * 4.8)),
    y: Math.max(22, Math.min(91, chair.y + (dy / len) * 4.6)),
  };
}

/**
 * Picks a natural approach point right next to a chair on the player's incoming side
 * (clamped outside the table), avoiding detours behind the chair.
 */
export function getNearestChairApproach(
  fromX: number,
  fromY: number,
  chair: ChairDef
): { x: number; y: number } {
  const dx = fromX - chair.x;
  const dy = fromY - chair.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) {
    return getChairApproachPoint(chair);
  }
  const standDist = 5.4;
  const candidateX = Math.max(7, Math.min(93, chair.x + (dx / len) * standDist));
  const candidateY = Math.max(22, Math.min(91, chair.y + (dy / len) * standDist));
  if (!isInsideTable(candidateX, candidateY)) {
    return { x: candidateX, y: candidateY };
  }
  return getChairApproachPoint(chair);
}

/**
 * Deterministic chair assignment so EVERY client sees the exact same seating order:
 * 1. Players sorted deterministically by (joinedAt, id) claim their synced `pos.c` if valid & free.
 * 2. Any remaining player (or rare simultaneous conflict) deterministically gets the lowest free chair ID.
 */
export function resolveSeatAssignments(
  players: PlayerState[],
  maxPlayers: number
): Map<string, number> {
  const seatCount = Math.min(
    MAX_ROOM_PLAYERS,
    Math.max(2, Math.round(maxPlayers || 8))
  );
  const sorted = [...players].sort((a, b) => {
    if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
    return a.id.localeCompare(b.id);
  });

  const seatMap = new Map<string, number>();
  const used = new Set<number>();

  // First pass: honor synced chair choices
  for (const p of sorted) {
    const preferred = p.pos?.c;
    if (
      typeof preferred === 'number' &&
      preferred >= 0 &&
      preferred < seatCount &&
      !used.has(preferred)
    ) {
      seatMap.set(p.id, preferred);
      used.add(preferred);
    }
  }

  // Second pass: deterministically assign free chairs to anyone not yet seated
  for (const p of sorted) {
    if (seatMap.has(p.id)) continue;
    for (let i = 0; i < seatCount; i++) {
      if (!used.has(i)) {
        seatMap.set(p.id, i);
        used.add(i);
        break;
      }
    }
  }

  return seatMap;
}

/**
 * Pick an unoccupied chair for a player who is sitting down (e.g. clicking Ready or Host starting).
 */
export function pickSeatForPlayer(
  playerId: string,
  players: PlayerState[],
  maxPlayers: number
): ChairDef {
  const chairs = generateChairs(maxPlayers, false);
  const me = players.find((p) => p.id === playerId);
  const occupiedByOthers = new Set<number>();

  for (const p of players) {
    if (p.id === playerId) continue;
    const c = p.pos?.c;
    if (typeof c === 'number' && c >= 0 && c < chairs.length) {
      occupiedByOthers.add(c);
    }
  }

  // Keep current chair if already seated and nobody else took it
  const currentChair = me?.pos?.c;
  if (
    typeof currentChair === 'number' &&
    currentChair >= 0 &&
    currentChair < chairs.length &&
    !occupiedByOthers.has(currentChair)
  ) {
    return chairs[currentChair];
  }

  // Otherwise pick the nearest free chair
  const fromX = me?.pos?.x ?? 50;
  const fromY = me?.pos?.y ?? 55;
  let best: ChairDef | null = null;
  let bestDist = Infinity;
  for (const c of chairs) {
    if (occupiedByOthers.has(c.id)) continue;
    const d = distance2D(fromX, fromY, c.x, c.y);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }

  return best || chairs[0];
}

const PROP_INTERACT_SPOTS: Partial<
  Record<RoomPropId, Array<{ x: number; y: number }>>
> = {
  coffee: [
    { x: 18.5, y: 81.0 },
    { x: 19.0, y: 72.5 },
    { x: 25.0, y: 84.5 },
    { x: 25.5, y: 75.5 },
    { x: 11.5, y: 69.0 },
    { x: 31.5, y: 82.0 },
    { x: 15.0, y: 87.0 },
    { x: 29.0, y: 70.5 },
    { x: 21.5, y: 67.5 },
    { x: 34.5, y: 86.0 },
  ],
  jukebox: [
    { x: 81.5, y: 81.0 },
    { x: 81.0, y: 72.5 },
    { x: 75.0, y: 84.5 },
    { x: 74.5, y: 75.5 },
    { x: 88.5, y: 69.0 },
    { x: 68.5, y: 82.0 },
    { x: 85.0, y: 87.0 },
    { x: 71.0, y: 70.5 },
    { x: 78.5, y: 67.5 },
    { x: 65.5, y: 86.0 },
  ],
};

/**
 * Picks a spacious non-overlapping spot around corner props (coffee bar / jukebox)
 * so multiple players can drink or dance together without stacking on the same pixel.
 */
export function pickPropInteractSpot(
  prop: RoomPropDef,
  players: PlayerState[],
  currentUserId: string
): { x: number; y: number } {
  const candidates = PROP_INTERACT_SPOTS[prop.id];
  if (!candidates || candidates.length === 0) {
    return { x: prop.standX, y: prop.standY };
  }

  const others = players
    .filter((p) => p.id !== currentUserId && p.pos)
    .map((p) => ({ x: p.pos!.x, y: p.pos!.y }));

  if (others.length === 0) {
    return { x: prop.standX, y: prop.standY };
  }

  const scored = candidates.map((spot) => {
    const minDist = others.reduce(
      (min, o) => Math.min(min, distance2D(spot.x, spot.y, o.x, o.y)),
      Infinity
    );
    return { spot, minDist };
  });

  // Prefer spots comfortably spaced from other players (>= 7 units away)
  const roomy = scored.filter((s) => s.minDist >= 7.2);
  let chosen: { x: number; y: number };
  if (roomy.length > 0) {
    // Pick randomly among the first 3 closest roomy spots so groups naturally cluster around the prop
    const top = roomy.slice(0, Math.min(3, roomy.length));
    chosen = top[Math.floor(Math.random() * top.length)].spot;
  } else {
    // All primary spots are crowded: pick the spot farthest from everyone else
    scored.sort((a, b) => b.minDist - a.minDist);
    chosen = scored[0].spot;
  }

  // Tiny subtle jitter (±1.2) keeps repeat clicks feeling organic while staying outside table/walls
  const jittered = pushOutsideObstacles(
    chosen.x + (Math.random() - 0.5) * 2.2,
    chosen.y + (Math.random() - 0.5) * 2.0
  );
  return jittered;
}

