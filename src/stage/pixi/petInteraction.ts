import type { Graphics } from 'pixi.js';
import { pushOutsideObstacles } from '../../platform/roomGeometry';

export type PetMeetupKind = 'play' | 'fight';
export type PetMeetupPhase = 'none' | 'approach' | 'active' | 'cooldown';

export interface PetPoint {
  x: number;
  y: number;
}

export interface PetMeetupState {
  phase: PetMeetupPhase;
  kind: PetMeetupKind | null;
  meetX: number;
  meetY: number;
  /** 0..1 progress within the current phase */
  phaseProgress: number;
  /** True while the pets are engaged in a fight (players cannot interact) */
  isFighting: boolean;
  /** Desired cat pose override when meeting */
  catX: number;
  catY: number;
  catFacing: 1 | -1;
  /** Desired dog pose override when meeting */
  dogX: number;
  dogY: number;
  dogFacing: 1 | -1;
  /** Active brawl center for the cartoon dust cloud (fight + active only) */
  brawlIntensity: number;
}

const MEET_CYCLE_MS = 72_000;
const APPROACH_MS = 2_000;
const PLAY_ACTIVE_MS = 4_200;
const PLAY_COOLDOWN_MS = 2_000;
const FIGHT_ACTIVE_MS = 3_800;
const FIGHT_COOLDOWN_MS = 2_200;

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hash01(seed: number): number {
  let x = (seed ^ 0x517cc1b7) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function pickMeetSpot(
  cycle: number,
  openPlaza: boolean,
  roomSeedNum: number
): PetPoint {
  const baseSeed = Math.imul(cycle, 2246822519) ^ Math.imul(roomSeedNum + 131, 3266489917);
  for (let i = 0; i < 16; i++) {
    let tx = 20 + hash01(baseSeed + i * 19 + 1) * 60;
    let ty = 34 + hash01(baseSeed + i * 19 + 5) * 44;
    if (!openPlaza) {
      const safe = pushOutsideObstacles(tx, ty);
      tx = safe.x;
      ty = safe.y;
    } else if (Math.hypot(tx - 50, ty - 56) < 19) {
      continue;
    }
    return {
      x: Math.max(18, Math.min(82, tx)),
      y: Math.max(32, Math.min(82, ty)),
    };
  }
  return { x: cycle % 2 === 0 ? 32 : 68, y: 74 };
}

/**
 * Deterministic server-clock schedule for cat & dog meet-ups (friendly play or cartoon fight).
 * Smoothly interpolates from each pet's exact scheduled roaming position at startMs and back
 * to their exact scheduled roaming position at endMs so there is zero teleporting.
 */
export function computePetMeetupState(
  nowMs: number,
  roomSeed: string,
  openPlaza: boolean,
  getCatPosAt: (ms: number) => PetPoint,
  getDogPosAt: (ms: number) => PetPoint
): PetMeetupState {
  const empty: PetMeetupState = {
    phase: 'none',
    kind: null,
    meetX: 50,
    meetY: 70,
    phaseProgress: 0,
    isFighting: false,
    catX: 0,
    catY: 0,
    catFacing: 1,
    dogX: 0,
    dogY: 0,
    dogFacing: -1,
    brawlIntensity: 0,
  };

  const roomSeedNum = hashStr(`${roomSeed || 'lobby'}_pet_meet`);
  const cycle = Math.floor(nowMs / MEET_CYCLE_MS);
  const elapsed = nowMs - cycle * MEET_CYCLE_MS;

  // 50% of 72s cycles trigger a meet-up (~once every 2.4 minutes; 55% play, 45% fight)
  const triggerRoll = hash01(Math.imul(cycle, 9301) ^ roomSeedNum);
  if (triggerRoll > 0.5) {
    return empty;
  }
  const kindRoll = hash01(Math.imul(cycle, 49297) ^ (roomSeedNum + 17));
  const kind: PetMeetupKind = kindRoll < 0.45 ? 'fight' : 'play';

  const startOffsetMs = 2_500 + hash01(Math.imul(cycle, 2333) ^ roomSeedNum) * 5_000;
  const activeMs = kind === 'fight' ? FIGHT_ACTIVE_MS : PLAY_ACTIVE_MS;
  const cooldownMs = kind === 'fight' ? FIGHT_COOLDOWN_MS : PLAY_COOLDOWN_MS;
  const totalMs = APPROACH_MS + activeMs + cooldownMs;

  if (elapsed < startOffsetMs || elapsed >= startOffsetMs + totalMs) {
    return empty;
  }

  const localMs = elapsed - startOffsetMs;
  const startMs = cycle * MEET_CYCLE_MS + startOffsetMs;
  const endMs = startMs + totalMs;
  const spot = pickMeetSpot(cycle, openPlaza, roomSeedNum);
  const tSec = nowMs / 1000;

  const meetCatSep = kind === 'fight' ? 3.8 : 5.2;
  const meetDogSep = kind === 'fight' ? 3.8 : 5.2;
  const catMeetX = spot.x - meetCatSep;
  const catMeetY = spot.y;
  const dogMeetX = spot.x + meetDogSep;
  const dogMeetY = spot.y;

  if (localMs < APPROACH_MS) {
    const p = Math.max(0, Math.min(1, localMs / APPROACH_MS));
    const e = easeInOutCubic(p);
    const catStart = getCatPosAt(startMs);
    const dogStart = getDogPosAt(startMs);
    const catX = lerp(catStart.x, catMeetX, e);
    const catY = lerp(catStart.y, catMeetY, e);
    const dogX = lerp(dogStart.x, dogMeetX, e);
    const dogY = lerp(dogStart.y, dogMeetY, e);
    const catDx = catMeetX - catStart.x;
    const dogDx = dogMeetX - dogStart.x;
    // Face movement direction while walking, then face each other right before meeting
    const catFacing: 1 | -1 = p > 0.85 ? 1 : Math.abs(catDx) > 0.4 ? (catDx >= 0 ? 1 : -1) : 1;
    const dogFacing: 1 | -1 = p > 0.85 ? -1 : Math.abs(dogDx) > 0.4 ? (dogDx >= 0 ? 1 : -1) : -1;

    return {
      phase: 'approach',
      kind,
      meetX: spot.x,
      meetY: spot.y,
      phaseProgress: p,
      isFighting: kind === 'fight',
      catX,
      catY,
      catFacing,
      dogX,
      dogY,
      dogFacing,
      brawlIntensity: 0,
    };
  }

  if (localMs < APPROACH_MS + activeMs) {
    const p = (localMs - APPROACH_MS) / activeMs;
    const envelope = Math.sin(Math.max(0, Math.min(1, p)) * Math.PI);
    if (kind === 'fight') {
      // Smoothly ramp fight orbit in/out from meetCatX/meetDogX so entry & exit have zero snap
      const orbitA = tSec * 13.5;
      const amp = envelope;
      const jitterX = Math.cos(orbitA) * 3.6 * amp;
      const jitterY = Math.sin(orbitA * 1.4) * 1.7 * amp;
      return {
        phase: 'active',
        kind: 'fight',
        meetX: spot.x,
        meetY: spot.y,
        phaseProgress: p,
        isFighting: true,
        catX: catMeetX + jitterX,
        catY: catMeetY + jitterY,
        catFacing: amp > 0.2 ? (Math.sin(orbitA) >= 0 ? 1 : -1) : 1,
        dogX: dogMeetX - jitterX,
        dogY: dogMeetY - jitterY,
        dogFacing: amp > 0.2 ? (Math.sin(orbitA) >= 0 ? -1 : 1) : -1,
        brawlIntensity: Math.min(1, envelope * 1.8),
      };
    }

    // Friendly playful bounce & nose-boop ramped smoothly by envelope
    const hopOffset = Math.sin(tSec * 4.5) * 1.4 * envelope;
    return {
      phase: 'active',
      kind: 'play',
      meetX: spot.x,
      meetY: spot.y,
      phaseProgress: p,
      isFighting: false,
      catX: catMeetX + hopOffset,
      catY: catMeetY,
      catFacing: 1,
      dogX: dogMeetX - hopOffset,
      dogY: dogMeetY,
      dogFacing: -1,
      brawlIntensity: 0,
    };
  }

  // Cooldown: smoothly walk back to each pet's exact scheduled roaming position at endMs
  const p = Math.max(0, Math.min(1, (localMs - APPROACH_MS - activeMs) / cooldownMs));
  const e = easeInOutCubic(p);
  const catEnd = getCatPosAt(endMs);
  const dogEnd = getDogPosAt(endMs);
  const catX = lerp(catMeetX, catEnd.x, e);
  const catY = lerp(catMeetY, catEnd.y, e);
  const dogX = lerp(dogMeetX, dogEnd.x, e);
  const dogY = lerp(dogMeetY, dogEnd.y, e);
  const catDx = catEnd.x - catMeetX;
  const dogDx = dogEnd.x - dogMeetX;

  return {
    phase: 'cooldown',
    kind,
    meetX: spot.x,
    meetY: spot.y,
    phaseProgress: p,
    // Keep fight interaction lock slightly past brawl separation while calming down
    isFighting: kind === 'fight' && p < 0.35,
    catX,
    catY,
    catFacing: Math.abs(catDx) > 0.4 ? (catDx >= 0 ? 1 : -1) : -1,
    dogX,
    dogY,
    dogFacing: Math.abs(dogDx) > 0.4 ? (dogDx >= 0 ? 1 : -1) : 1,
    brawlIntensity: 0,
  };
}

/**
 * Draws a vibrant cartoon brawl cloud (billowing dust puffs, starburst sparks,
 * comic anger marks) when the cat and dog are fighting!
 */
export function drawPetBrawlCloud(
  g: Graphics,
  cx: number,
  cy: number,
  scalePx: number,
  timeSec: number,
  intensity: number
): void {
  g.clear();
  if (intensity <= 0.02) return;
  const s = scalePx * (0.85 + intensity * 0.25);
  const baseY = cy - 12 * s;

  const puffCount = 7;
  for (let i = 0; i < puffCount; i++) {
    const a = timeSec * 5.2 + (i / puffCount) * Math.PI * 2;
    const rad = (14 + Math.sin(timeSec * 14 + i * 2.1) * 5) * s;
    const px = cx + Math.cos(a) * rad * 1.15;
    const py = baseY + Math.sin(a) * rad * 0.55;
    const pr = (13 + Math.sin(timeSec * 11 + i) * 3) * s;
    g.circle(px, py, pr).fill({
      color: i % 2 === 0 ? 0xf5f5f4 : 0xe7e5e4,
      alpha: 0.72 * intensity,
    });
  }
  g.ellipse(cx, baseY, 22 * s, 14 * s).fill({
    color: 0xfafaf9,
    alpha: 0.55 * intensity,
  });

  const starCount = 3;
  for (let i = 0; i < starCount; i++) {
    const ang = timeSec * 7 + i * 2.1;
    const sx = cx + Math.cos(ang) * 20 * s;
    const sy = baseY + Math.sin(ang * 1.3) * 10 * s;
    const pulse = (0.7 + Math.abs(Math.sin(timeSec * 16 + i * 1.7)) * 0.5) * s;
    const pts: number[] = [];
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2 + timeSec * 4;
      const kr = k % 2 === 0 ? 9 * pulse : 3.6 * pulse;
      pts.push(sx + Math.cos(ka) * kr, sy + Math.sin(ka) * kr);
    }
    g.poly(pts)
      .fill({ color: i === 0 ? 0xfacc15 : i === 1 ? 0xf97316 : 0xef4444, alpha: 0.92 * intensity })
      .stroke({ color: 0x7c2d12, width: 1.0 * s });
  }

  for (let i = 0; i < 3; i++) {
    const startA = timeSec * 11 + i * ((Math.PI * 2) / 3);
    g.beginPath()
      .arc(cx, baseY, (28 + (i % 2) * 5) * s, startA, startA + 1.05)
      .stroke({ color: 0xffffff, width: 2.0 * s, alpha: 0.78 * intensity, cap: 'round' });
  }

  const angerPositions = [
    { dx: -22, dy: -26, phase: 0 },
    { dx: 22, dy: -22, phase: 1.6 },
  ];
  for (const ap of angerPositions) {
    const pop = Math.max(0, Math.sin(timeSec * 9 + ap.phase));
    if (pop < 0.25) continue;
    const ax = cx + ap.dx * s;
    const ay = baseY + ap.dy * s - pop * 4 * s;
    const r = (3.5 + pop * 1.8) * s;
    g.moveTo(ax - r, ay - r * 0.4).quadraticCurveTo(ax - r * 0.2, ay - r * 0.2, ax - r * 0.4, ay - r)
      .moveTo(ax + r, ay - r * 0.4).quadraticCurveTo(ax + r * 0.2, ay - r * 0.2, ax + r * 0.4, ay - r)
      .moveTo(ax - r, ay + r * 0.4).quadraticCurveTo(ax - r * 0.2, ay + r * 0.2, ax - r * 0.4, ay + r)
      .moveTo(ax + r, ay + r * 0.4).quadraticCurveTo(ax + r * 0.2, ay + r * 0.2, ax + r * 0.4, ay + r)
      .stroke({ color: 0xef4444, width: 2.1 * s, alpha: intensity, cap: 'round' });
  }
}

/**
 * Draws the crimson comic anger mark above a single bristling pet during fight approach/cooldown.
 */
export function drawAngerMark(
  g: Graphics,
  x: number,
  y: number,
  s: number,
  timeSec: number
): void {
  const pulse = 0.85 + Math.abs(Math.sin(timeSec * 10)) * 0.25;
  const r = 4.2 * s * pulse;
  g.moveTo(x - r, y - r * 0.4).quadraticCurveTo(x - r * 0.2, y - r * 0.2, x - r * 0.4, y - r)
    .moveTo(x + r, y - r * 0.4).quadraticCurveTo(x + r * 0.2, y - r * 0.2, x + r * 0.4, y - r)
    .moveTo(x - r, y + r * 0.4).quadraticCurveTo(x - r * 0.2, y + r * 0.2, x - r * 0.4, y + r)
    .moveTo(x + r, y + r * 0.4).quadraticCurveTo(x + r * 0.2, y + r * 0.2, x + r * 0.4, y + r)
    .stroke({ color: 0xef4444, width: 2.0 * s, cap: 'round' });
}
