import {
  SHIP_CLOSE_SENSE_RADIUS,
  SHIP_SLEEP_FOV_DEG,
  SHIP_SLEEP_VISION_RANGE,
  SHIP_VISION_FOV_DEG,
  SHIP_VISION_RANGE,
} from './shipMap';
import type { ShipCameraDef, ShipObstacle, ShipRoomDef } from './types';

export interface Point2D {
  x: number;
  y: number;
}

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleDiff(a: number, b: number): number {
  return Math.abs(normalizeAngle(a - b));
}

export function dist2D(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * Liang-Barsky segment vs AABB intersection test.
 * Returns parameter t in [0, 1] of first hit, or null if no intersection.
 */
function segmentRectHitT(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): number | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;

  const checks: Array<[number, number]> = [
    [-dx, x0 - rx],
    [dx, rx + rw - x0],
    [-dy, y0 - ry],
    [dy, ry + rh - y0],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  return t0 <= t1 ? t0 : null;
}

/**
 * Pure shared line-of-sight check used by BOTH host witness arbitration and PixiJS visuals.
 * Blocks on obstacles where `blocksSight === true`.
 */
export function hasLineOfSight(
  room: ShipRoomDef,
  from: Point2D,
  to: Point2D
): boolean {
  for (const ob of room.obstacles) {
    if (!ob.blocksSight) continue;
    const hitT = segmentRectHitT(
      from.x,
      from.y,
      to.x,
      to.y,
      ob.x,
      ob.y,
      ob.w,
      ob.h
    );
    if (hitT !== null && hitT > 0.01 && hitT < 0.99) {
      return false;
    }
  }
  return true;
}

export function inVisionCone(
  origin: Point2D,
  dirRad: number,
  target: Point2D,
  fovDeg = SHIP_VISION_FOV_DEG,
  range = SHIP_VISION_RANGE
): boolean {
  const d = dist2D(origin.x, origin.y, target.x, target.y);
  if (d > range) return false;
  if (d < 1.2) return true;
  const targetAngle = Math.atan2(target.y - origin.y, target.x - origin.x);
  const halfFov = ((fovDeg * Math.PI) / 180) / 2;
  return angleDiff(dirRad, targetAngle) <= halfFov;
}

export function inCloseSense(
  origin: Point2D,
  target: Point2D,
  radius = SHIP_CLOSE_SENSE_RADIUS
): boolean {
  return dist2D(origin.x, origin.y, target.x, target.y) <= radius;
}

export function canSee(
  room: ShipRoomDef,
  origin: Point2D,
  dirRad: number,
  target: Point2D,
  opts?: {
    sleeping?: boolean;
    fovDeg?: number;
    range?: number;
  }
): boolean {
  const fovDeg =
    opts?.fovDeg ?? (opts?.sleeping ? SHIP_SLEEP_FOV_DEG : SHIP_VISION_FOV_DEG);
  const range =
    opts?.range ?? (opts?.sleeping ? SHIP_SLEEP_VISION_RANGE : SHIP_VISION_RANGE);
  if (!inVisionCone(origin, dirRad, target, fovDeg, range)) {
    return false;
  }
  return hasLineOfSight(room, origin, target);
}

export function canCameraSee(
  room: ShipRoomDef,
  camera: ShipCameraDef,
  target: Point2D
): boolean {
  return canSee(room, { x: camera.x, y: camera.y }, camera.dirRad, target, {
    fovDeg: camera.fovDeg,
    range: camera.range,
  });
}

/**
 * Raycast against all sight-blocking obstacles and room walls to compute a smooth
 * visibility fan polygon in 100x100 room coordinates for PixiJS shadow masking.
 */
export function computeVisibilityPolygon(
  room: ShipRoomDef,
  origin: Point2D,
  dirRad: number,
  fovDeg = SHIP_VISION_FOV_DEG,
  range = SHIP_VISION_RANGE,
  steps = 44
): Point2D[] {
  const halfFov = ((fovDeg * Math.PI) / 180) / 2;
  const blockers = room.obstacles.filter((ob) => ob.blocksSight);
  const pts: Point2D[] = [{ x: origin.x, y: origin.y }];

  for (let i = 0; i <= steps; i++) {
    const a = dirRad - halfFov + (2 * halfFov * i) / steps;
    const endX = origin.x + Math.cos(a) * range;
    const endY = origin.y + Math.sin(a) * range;
    let bestT = 1;

    // Clamp against outer room bounds
    const roomHitT = clipRayToBounds(origin.x, origin.y, endX, endY, room.bounds);
    if (roomHitT < bestT) bestT = roomHitT;

    for (const ob of blockers) {
      const hitT = segmentRectHitT(
        origin.x,
        origin.y,
        endX,
        endY,
        ob.x,
        ob.y,
        ob.w,
        ob.h
      );
      if (hitT !== null && hitT < bestT) {
        bestT = hitT;
      }
    }

    pts.push({
      x: origin.x + (endX - origin.x) * bestT,
      y: origin.y + (endY - origin.y) * bestT,
    });
  }

  return pts;
}

function clipRayToBounds(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  bounds: ShipRoomDef['bounds']
): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t = 1;
  if (dx > 1e-6 && x1 > bounds.maxX + 2) {
    t = Math.min(t, (bounds.maxX + 2 - x0) / dx);
  } else if (dx < -1e-6 && x1 < bounds.minX - 2) {
    t = Math.min(t, (bounds.minX - 2 - x0) / dx);
  }
  if (dy > 1e-6 && y1 > bounds.maxY + 2) {
    t = Math.min(t, (bounds.maxY + 2 - y0) / dy);
  } else if (dy < -1e-6 && y1 < bounds.minY - 2) {
    t = Math.min(t, (bounds.minY - 2 - y0) / dy);
  }
  return Math.max(0, Math.min(1, t));
}

export function clampToRoom(room: ShipRoomDef, x: number, y: number): Point2D {
  return {
    x: Math.round(Math.min(room.bounds.maxX, Math.max(room.bounds.minX, x)) * 10) / 10,
    y: Math.round(Math.min(room.bounds.maxY, Math.max(room.bounds.minY, y)) * 10) / 10,
  };
}

function pushOutOfRect(
  x: number,
  y: number,
  ob: ShipObstacle,
  pad = 2.6
): Point2D | null {
  const minX = ob.x - pad;
  const maxX = ob.x + ob.w + pad;
  const minY = ob.y - pad;
  const maxY = ob.y + ob.h + pad;
  if (x <= minX || x >= maxX || y <= minY || y >= maxY) return null;

  const dl = Math.abs(x - minX);
  const dr = Math.abs(maxX - x);
  const dt = Math.abs(y - minY);
  const db = Math.abs(maxY - y);
  const m = Math.min(dl, dr, dt, db);

  if (m === dl) return { x: minX - 0.5, y };
  if (m === dr) return { x: maxX + 0.5, y };
  if (m === dt) return { x, y: minY - 0.5 };
  return { x, y: maxY + 0.5 };
}

export function pushOutsideMoveObstacles(
  room: ShipRoomDef,
  rawX: number,
  rawY: number
): Point2D {
  let pt = clampToRoom(room, rawX, rawY);
  for (let pass = 0; pass < 3; pass++) {
    let pushed = false;
    for (const ob of room.obstacles) {
      if (!ob.blocksMove) continue;
      const out = pushOutOfRect(pt.x, pt.y, ob);
      if (out) {
        pt = clampToRoom(room, out.x, out.y);
        pushed = true;
      }
    }
    if (!pushed) break;
  }
  return pt;
}

/**
 * Simple obstacle-aware single-bounce waypoint builder so players glide around
 * tables/screens/walls instead of clipping straight through them.
 */
export function resolveDirectTarget(
  room: ShipRoomDef,
  from: Point2D,
  to: Point2D
): Point2D {
  const safeDest = pushOutsideMoveObstacles(room, to.x, to.y);
  const blockers = room.obstacles.filter((ob) => ob.blocksMove);

  let firstHitT = 1;
  let hitObstacle: ShipObstacle | null = null;
  for (const ob of blockers) {
    const t = segmentRectHitT(
      from.x,
      from.y,
      safeDest.x,
      safeDest.y,
      ob.x - 2.2,
      ob.y - 2.2,
      ob.w + 4.4,
      ob.h + 4.4
    );
    if (t !== null && t > 0.02 && t < firstHitT) {
      firstHitT = t;
      hitObstacle = ob;
    }
  }

  if (!hitObstacle) {
    return safeDest;
  }

  // Steer toward whichever side corner of the blocking obstacle gets closest to destination
  const pad = 4.2;
  const corners: Point2D[] = [
    { x: hitObstacle.x - pad, y: hitObstacle.y - pad },
    { x: hitObstacle.x + hitObstacle.w + pad, y: hitObstacle.y - pad },
    { x: hitObstacle.x - pad, y: hitObstacle.y + hitObstacle.h + pad },
    { x: hitObstacle.x + hitObstacle.w + pad, y: hitObstacle.y + hitObstacle.h + pad },
  ].map((c) => pushOutsideMoveObstacles(room, c.x, c.y));

  let bestCorner: Point2D | null = null;
  let bestScore = Infinity;
  for (const c of corners) {
    const hitSelf = blockers.some((ob) => {
      const t = segmentRectHitT(from.x, from.y, c.x, c.y, ob.x - 1.5, ob.y - 1.5, ob.w + 3, ob.h + 3);
      return t !== null && t > 0.05 && t < 0.95;
    });
    const score =
      dist2D(from.x, from.y, c.x, c.y) +
      dist2D(c.x, c.y, safeDest.x, safeDest.y) +
      (hitSelf ? 120 : 0);
    if (score < bestScore) {
      bestScore = score;
      bestCorner = c;
    }
  }

  return bestCorner || safeDest;
}

export function interpolateActorPos(
  actor: {
    x: number;
    y: number;
    dir: number;
    wp: {
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
      startedAt: number;
      durationMs: number;
    } | null;
  },
  now: number
): { x: number; y: number; dir: number; moving: boolean } {
  if (!actor.wp || actor.wp.durationMs <= 0) {
    return { x: actor.x, y: actor.y, dir: actor.dir, moving: false };
  }
  const t = Math.max(0, Math.min(1, (now - actor.wp.startedAt) / actor.wp.durationMs));
  if (t >= 1) {
    return { x: actor.wp.toX, y: actor.wp.toY, dir: actor.dir, moving: false };
  }
  const x = actor.wp.fromX + (actor.wp.toX - actor.wp.fromX) * t;
  const y = actor.wp.fromY + (actor.wp.toY - actor.wp.fromY) * t;
  const dx = actor.wp.toX - actor.wp.fromX;
  const dy = actor.wp.toY - actor.wp.fromY;
  const dir = Math.hypot(dx, dy) > 0.2 ? Math.atan2(dy, dx) : actor.dir;
  return { x, y, dir, moving: true };
}
