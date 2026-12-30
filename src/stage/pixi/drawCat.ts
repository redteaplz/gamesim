import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { pushOutsideObstacles } from '../../platform/roomGeometry';
import { drawAngerMark } from './petInteraction';

export type CatFoodKind = 'cat_food' | 'sea_bream';

export type CatMode =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'sleep'
  | 'happy'
  | 'stretch'
  | 'groom'
  | 'yarn'
  | 'wand'
  | 'scratch'
  | 'eat'
  | 'fight'
  | 'alert'
  | 'balloon_pop'
  | 'rub';

const HAPPY_REACTIONS = [
  '喵～',
  '呼嚕呼嚕～',
  '蹭蹭！',
  '伸懶腰～',
  '好舒服喵♡',
];

const WAND_REACTIONS = [
  '撲撲！好想抓到🪶',
  '跳起來啦喵～',
  '燃燒卡路里！',
  '再甩一次喵♡',
];

const CAT_SLOT_MS = 10_000;

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hash01(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function pickDeterministicWaypoint(
  slot: number,
  openPlaza: boolean,
  roomSeedNum: number
): { x: number; y: number } {
  const baseSeed = Math.imul(slot, 1103515245) ^ Math.imul(roomSeedNum, 2654435761);
  for (let i = 0; i < 14; i++) {
    let tx = 16 + hash01(baseSeed + i * 17 + 1) * 68;
    let ty = 28 + hash01(baseSeed + i * 17 + 2) * 54;
    if (!openPlaza) {
      const safe = pushOutsideObstacles(tx, ty);
      tx = safe.x;
      ty = safe.y;
    } else {
      // Keep away from the exact center hotpot circle (50, 56)
      if (Math.hypot(tx - 50, ty - 56) < 16) continue;
    }
    return {
      x: Math.max(12, Math.min(88, tx)),
      y: Math.max(26, Math.min(86, ty)),
    };
  }
  return { x: slot % 2 === 0 ? 30 : 70, y: 72 };
}

export function getCatScheduledPos(
  nowMs: number,
  openPlaza: boolean,
  roomSeed = 'lobby',
  fatLevel = 0
): { x: number; y: number } {
  const roomSeedNum = hashStr(roomSeed || 'lobby');
  const slot = Math.floor(nowMs / CAT_SLOT_MS);
  const slotElapsedMs = nowMs - slot * CAT_SLOT_MS;
  const prevSpot = pickDeterministicWaypoint(slot - 1, openPlaza, roomSeedNum);
  const nextSpot = pickDeterministicWaypoint(slot, openPlaza, roomSeedNum);
  const dx = nextSpot.x - prevSpot.x;
  const dy = nextSpot.y - prevSpot.y;
  const dist = Math.hypot(dx, dy);
  const speedPctPerSec = Math.max(5.5, 8.2 - fatLevel * 0.8);
  const walkDurMs = Math.max(1200, Math.min(5400, (dist / speedPctPerSec) * 1000));
  if (slotElapsedMs < walkDurMs && dist > 0.6) {
    const p = Math.max(0, Math.min(1, slotElapsedMs / walkDurMs));
    return { x: prevSpot.x + dx * p, y: prevSpot.y + dy * p };
  }
  return { x: nextSpot.x, y: nextSpot.y };
}

/**
 * Detailed animated wandering ginger-cream tabby cat that lives in the lobby room.
 * Roaming position and idle/sleep/groom/yarn modes are deterministically derived from the
 * server-aligned clock so every device sees the exact same cat state with zero extra RTDB writes.
 * Also supports fatness levels (0..3) driven by synced cat_food feed counts and trimmed by wand play.
 */
export class LobbyCatEntity {
  public readonly container = new Container();
  private readonly g = new Graphics();
  private readonly bubbleBg = new Graphics();
  private readonly bubbleText: Text;

  public xPct = 28;
  public yPct = 72;
  private facing: 1 | -1 = 1;
  private mode: CatMode = 'sit';
  private happyTimer = 0;
  private wandTimer = 0;
  private scratchTimer = 0;
  private scratchAnchorX = 28;
  private scratchAnchorY = 72;
  private scratchAnchorFacing: 1 | -1 = 1;
  private balloonLeapTimer = 0;
  private eatTimer = 0;
  private eatDuration = 2.8;
  private eatFood: CatFoodKind | null = null;
  private eatAnchorX = 28;
  private eatAnchorY = 72;
  private eatAnchorFacing: 1 | -1 = 1;
  private offSchedulePos = false;

  private isBlinking = false;
  private earTwitch = 0;

  private walkPhase = 0;
  private hopElapsed = -1;
  private bubbleTimer = 0;
  private reactionIdx = 0;
  private lastZzzSlot = -1;
  private fatLevel: 0 | 1 | 2 | 3 = 0;
  private fatVis = 0;

  private scalePx = 1;

  constructor() {
    this.bubbleText = new Text({
      text: '',
      style: new TextStyle({
        fontSize: 11,
        fontWeight: 'bold',
        fill: 0x3f2e21,
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }),
    });
    this.bubbleText.anchor.set(0.5, 0.5);
    this.container.addChild(this.g);
    this.container.addChild(this.bubbleBg);
    this.container.addChild(this.bubbleText);
    this.bubbleBg.visible = false;
    this.bubbleText.visible = false;
  }

  public interact(customReaction?: string): { xPct: number; yPct: number; reaction: string } {
    const reaction =
      customReaction || HAPPY_REACTIONS[this.reactionIdx % HAPPY_REACTIONS.length];
    this.reactionIdx += 1;
    this.mode = 'happy';
    this.happyTimer = 2.2;
    this.hopElapsed = 0;
    this.clearBubble();
    return { xPct: this.xPct, yPct: this.yPct, reaction };
  }

  public interactFeed(foodKind: CatFoodKind): { xPct: number; yPct: number } {
    this.eatFood = foodKind;
    this.eatDuration = 2.8;
    this.eatTimer = this.eatDuration;
    this.eatAnchorX = this.xPct;
    this.eatAnchorY = this.yPct;
    this.eatAnchorFacing = this.facing;
    this.offSchedulePos = true;
    this.wandTimer = 0;
    this.scratchTimer = 0;
    this.happyTimer = 1.2;
    this.mode = 'eat';
    this.hopElapsed = 0;
    this.clearBubble();
    return { xPct: this.xPct, yPct: this.yPct };
  }

  public interactScratch(): { xPct: number; yPct: number } {
    this.mode = 'scratch';
    this.scratchTimer = 4.2;
    this.scratchAnchorX = this.xPct;
    this.scratchAnchorY = this.yPct;
    this.scratchAnchorFacing = this.facing;
    this.offSchedulePos = true;
    this.wandTimer = 0;
    this.happyTimer = 0;
    this.eatTimer = 0;
    this.eatFood = null;
    this.hopElapsed = 0;
    this.clearBubble();
    return { xPct: this.xPct, yPct: this.yPct };
  }

  public triggerBalloonPop(targetXPct: number): { xPct: number; yPct: number } {
    this.facing = targetXPct >= this.xPct ? 1 : -1;
    this.mode = 'balloon_pop';
    this.balloonLeapTimer = 0.65;
    this.wandTimer = 0;
    this.scratchTimer = 0;
    this.eatTimer = 0;
    this.eatFood = null;
    this.happyTimer = 0.9;
    this.offSchedulePos = true;
    this.hopElapsed = -1;
    this.clearBubble();
    return { xPct: this.xPct, yPct: this.yPct };
  }

  public interactWand(customReaction?: string): { xPct: number; yPct: number; reaction: string } {
    const reaction =
      customReaction || WAND_REACTIONS[this.reactionIdx % WAND_REACTIONS.length];
    this.reactionIdx += 1;
    this.mode = 'wand';
    this.wandTimer = 4.2;
    this.scratchTimer = 0;
    this.happyTimer = 0;
    this.eatTimer = 0;
    this.eatFood = null;
    this.hopElapsed = 0;
    this.clearBubble();
    return { xPct: this.xPct, yPct: this.yPct, reaction };
  }

  private clearBubble(): void {
    this.bubbleTimer = 0;
    this.bubbleBg.visible = false;
    this.bubbleText.visible = false;
  }

  public setFatLevel(level: 0 | 1 | 2 | 3): void {
    this.fatLevel = level;
  }

  private showBubble(text: string, duration: number): void {
    this.bubbleText.text = text;
    this.bubbleTimer = duration;
    this.bubbleBg.visible = true;
    this.bubbleText.visible = true;
  }

  public hitTest(px: number, py: number, stageW: number, stageH: number): boolean {
    if (!this.container.visible) return false;
    const cx = (this.xPct / 100) * stageW;
    const cy = (this.yPct / 100) * stageH - 12 * this.scalePx;
    return Math.hypot(px - cx, py - cy) <= (28 + this.fatVis * 3) * this.scalePx;
  }

  public update(
    dtSec: number,
    stageW: number,
    stageH: number,
    timeSec: number,
    openPlaza: boolean,
    nowMs = Date.now(),
    roomSeed = 'lobby',
    fatLevel: 0 | 1 | 2 | 3 = this.fatLevel,
    override?: { xPct: number; yPct: number; facing: 1 | -1; mode: CatMode } | null,
    followTarget?: { xPct: number; yPct: number } | null,
    alertTarget?: { xPct: number; yPct: number } | null,
    balloonTarget?: { xPct: number; yPct: number } | null
  ): void {
    this.scalePx = Math.min(1.12, Math.max(0.84, stageW / 860));
    this.fatLevel = fatLevel;
    this.fatVis += (this.fatLevel - this.fatVis) * Math.min(1, dtSec * 4.5);

    // Deterministic blink & ear twitch synchronized by clock
    const blinkCycle = ((nowMs % 3800) + 3800) % 3800;
    this.isBlinking = blinkCycle > 3650;
    const twitchCycle = ((nowMs % 5100) + 5100) % 5100;
    this.earTwitch = twitchCycle < 240 ? 1 - twitchCycle / 240 : 0;

    // Happy hop envelope
    let hopY = 0;
    let squashX = 1;
    let squashY = 1;
    if (this.hopElapsed >= 0) {
      this.hopElapsed += dtSec;
      const d = 0.42;
      if (this.hopElapsed < d) {
        const t = this.hopElapsed / d;
        hopY = -Math.sin(t * Math.PI) * 14 * this.scalePx;
        squashX = 1 + (t < 0.2 ? -0.1 : Math.sin(t * Math.PI) * -0.06);
        squashY = 1 + (t < 0.2 ? 0.12 : Math.sin(t * Math.PI) * 0.09);
      } else if (this.hopElapsed < d + 0.16) {
        const lt = (this.hopElapsed - d) / 0.16;
        const sq = Math.sin(lt * Math.PI);
        squashX = 1 + sq * 0.18;
        squashY = 1 - sq * 0.14;
      } else {
        this.hopElapsed = -1;
      }
    }

    // Deterministic room-wide roaming schedule from server-aligned clock
    const roomSeedNum = hashStr(roomSeed || 'lobby');
    const slot = Math.floor(nowMs / CAT_SLOT_MS);
    const slotElapsedMs = nowMs - slot * CAT_SLOT_MS;
    const prevSpot = pickDeterministicWaypoint(slot - 1, openPlaza, roomSeedNum);
    const nextSpot = pickDeterministicWaypoint(slot, openPlaza, roomSeedNum);
    const dx = nextSpot.x - prevSpot.x;
    const dy = nextSpot.y - prevSpot.y;
    const dist = Math.hypot(dx, dy);
    // Slightly slower waddle when very chubby!
    const speedPctPerSec = Math.max(5.5, 8.2 - this.fatVis * 0.8);
    const walkDurMs = Math.max(1200, Math.min(5400, (dist / speedPctPerSec) * 1000));

    let scheduledMode: CatMode;
    let schedX = nextSpot.x;
    let schedY = nextSpot.y;
    let schedFacing: 1 | -1 = Math.abs(dx) > 0.15 ? (dx >= 0 ? 1 : -1) : this.facing;
    if (slotElapsedMs < walkDurMs && dist > 0.6) {
      const p = Math.max(0, Math.min(1, slotElapsedMs / walkDurMs));
      schedX = prevSpot.x + dx * p;
      schedY = prevSpot.y + dy * p;
      scheduledMode = 'walk';
    } else {
      const modeRoll = hash01(Math.imul(slot, 7919) ^ roomSeedNum);
      if (modeRoll < 0.2) scheduledMode = 'sit';
      else if (modeRoll < 0.4) scheduledMode = 'sleep';
      else if (modeRoll < 0.62) scheduledMode = 'groom';
      else if (modeRoll < 0.84) scheduledMode = 'yarn';
      else if (modeRoll < 0.94) scheduledMode = 'stretch';
      else scheduledMode = 'idle';
    }

    const isEatingNow = this.eatTimer > 0 && override?.mode !== 'fight';
    const isScratchingNow = this.scratchTimer > 0 && override?.mode !== 'fight';
    if (override?.mode === 'fight') {
      // Fighting strictly overrides wandering, following & active menu animations
      this.xPct = override.xPct;
      this.yPct = override.yPct;
      this.facing = override.facing;
      this.offSchedulePos = false;
      this.eatTimer = 0;
      this.eatFood = null;
      this.scratchTimer = 0;
      this.balloonLeapTimer = 0;
      this.wandTimer = 0;
      this.happyTimer = 0;
      this.mode = 'fight';
      this.clearBubble();
    } else if (this.balloonLeapTimer > 0) {
      // Mid-air leap popping the balloon!
      this.balloonLeapTimer -= dtSec;
      this.mode = 'balloon_pop';
      this.offSchedulePos = true;
    } else if (alertTarget && !isEatingNow && !isScratchingNow && !override) {
      // Bristle & stay on guard facing a cat-transformed player who gets too close!
      this.facing = alertTarget.xPct >= this.xPct ? 1 : -1;
      this.wandTimer = 0;
      this.scratchTimer = 0;
      this.happyTimer = 0;
      this.mode = 'alert';
      this.offSchedulePos = true;
      this.clearBubble();
    } else if (isEatingNow) {
      // Stay firmly planted at eat anchor so the cat never slides while eating!
      this.eatTimer -= dtSec;
      this.xPct = this.eatAnchorX;
      this.yPct = this.eatAnchorY;
      this.facing = this.eatAnchorFacing;
      this.mode = 'eat';
      this.offSchedulePos = true;
    } else if (isScratchingNow) {
      // Stay firmly planted at scratch anchor so the cat never slides while scratching!
      this.scratchTimer -= dtSec;
      this.xPct = this.scratchAnchorX;
      this.yPct = this.scratchAnchorY;
      this.facing = this.scratchAnchorFacing;
      this.mode = 'scratch';
      this.offSchedulePos = true;
    } else if (balloonTarget && this.wandTimer <= 0 && !override) {
      // Sprint after player holding an active unpopped balloon!
      const bdx = balloonTarget.xPct - this.xPct;
      const bdy = balloonTarget.yPct - this.yPct;
      const bdist = Math.hypot(bdx, bdy);
      const chaseSpeed = Math.max(13.2, 16.4 - this.fatVis * 0.75);
      this.offSchedulePos = true;
      if (bdist > 0.6) {
        const step = Math.min(bdist, chaseSpeed * dtSec);
        this.xPct += (bdx / bdist) * step;
        this.yPct += (bdy / bdist) * step;
        if (Math.abs(bdx) > 0.15) this.facing = bdx >= 0 ? 1 : -1;
        this.walkPhase = (nowMs / 1000) * 16.0;
        this.mode = 'walk';
      } else {
        this.facing = balloonTarget.xPct >= this.xPct ? 1 : -1;
        this.mode = 'happy';
      }
      if (this.happyTimer > 0) this.happyTimer -= dtSec;
    } else if (followTarget && this.wandTimer <= 0 && !override) {
      // Follow nearest player carrying cat_food or sea_bream; weave side-to-side rubbing ankles once close!
      const rawDist = Math.hypot(followTarget.xPct - this.xPct, followTarget.yPct - this.yPct);
      const rubAnchorX = Math.max(10, Math.min(90, followTarget.xPct + Math.sin(timeSec * 3.2) * 5.8));
      const rubAnchorY = Math.max(24, Math.min(88, followTarget.yPct + 2.2 + Math.abs(Math.cos(timeSec * 3.2)) * 1.4));
      const fdx = rubAnchorX - this.xPct;
      const fdy = rubAnchorY - this.yPct;
      const fdist = Math.hypot(fdx, fdy);
      const followSpeed = Math.max(9.5, 13.0 - this.fatVis * 0.9);
      this.offSchedulePos = true;
      if (rawDist > 9.5) {
        const step = Math.min(fdist, followSpeed * dtSec);
        if (fdist > 0.1) {
          this.xPct += (fdx / fdist) * step;
          this.yPct += (fdy / fdist) * step;
        }
        if (Math.abs(fdx) > 0.15) this.facing = fdx >= 0 ? 1 : -1;
        this.walkPhase = (nowMs / 1000) * 11.5;
        this.mode = 'walk';
      } else {
        // Smooth ankle-rub figure-eight pacing across player's feet!
        const prevX = this.xPct;
        this.xPct += (rubAnchorX - this.xPct) * Math.min(1, dtSec * 8.5);
        this.yPct += (rubAnchorY - this.yPct) * Math.min(1, dtSec * 8.5);
        const vx = this.xPct - prevX;
        if (Math.abs(vx) > 0.03) {
          this.facing = vx >= 0 ? 1 : -1;
        } else {
          this.facing = followTarget.xPct >= this.xPct ? 1 : -1;
        }
        this.walkPhase = (nowMs / 1000) * 10.5;
        this.mode = 'rub';
      }
      if (this.happyTimer > 0) this.happyTimer -= dtSec;
    } else {
      if (override) {
        this.xPct = override.xPct;
        this.yPct = override.yPct;
        this.facing = override.facing;
        this.offSchedulePos = false;
        if (override.mode === 'walk') {
          this.walkPhase = (nowMs / 1000) * 11.5;
        }
        scheduledMode = override.mode;
      } else if (this.offSchedulePos) {
        const rdx = schedX - this.xPct;
        const rdy = schedY - this.yPct;
        const rdist = Math.hypot(rdx, rdy);
        const returnSpeed = 12.5;
        if (rdist > 1.0) {
          const step = Math.min(rdist, returnSpeed * dtSec);
          this.xPct += (rdx / rdist) * step;
          this.yPct += (rdy / rdist) * step;
          if (Math.abs(rdx) > 0.15) this.facing = rdx >= 0 ? 1 : -1;
          this.walkPhase = (nowMs / 1000) * 9.5;
          scheduledMode = 'walk';
        } else {
          this.xPct = schedX;
          this.yPct = schedY;
          this.facing = schedFacing;
          this.offSchedulePos = false;
          if (scheduledMode === 'walk') this.walkPhase = (slotElapsedMs / 1000) * 9.5;
        }
      } else {
        this.xPct = schedX;
        this.yPct = schedY;
        this.facing = schedFacing;
        if (scheduledMode === 'walk') this.walkPhase = (slotElapsedMs / 1000) * 9.5;
      }

      if (this.wandTimer > 0) {
        this.wandTimer -= dtSec;
        this.mode = 'wand';
      } else if (this.happyTimer > 0) {
        this.happyTimer -= dtSec;
        this.mode = 'happy';
      } else {
        this.eatFood = null;
        this.mode = scheduledMode;
      }
    }

    // Sleep Zzz bubble (deterministic interval)
    if (this.mode === 'sleep' && this.bubbleTimer <= 0) {
      const zzzSlot = Math.floor(nowMs / 2400);
      if (zzzSlot !== this.lastZzzSlot) {
        this.lastZzzSlot = zzzSlot;
        this.showBubble('Zzz…', 1.45);
      }
    }

    // Update position
    const px = (this.xPct / 100) * stageW;
    const py = (this.yPct / 100) * stageH;
    this.container.position.set(px, py);

    this.draw(timeSec, hopY, squashX, squashY);

    // Update floating bubble
    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dtSec;
      const alpha = this.bubbleTimer < 0.35 ? this.bubbleTimer / 0.35 : 1;
      const floatY = -36 * this.scalePx + hopY - (1 - Math.min(1, this.bubbleTimer / 0.4)) * 3;
      this.bubbleText.position.set(0, floatY);
      this.bubbleText.alpha = alpha;

      const bw = Math.max(36, this.bubbleText.width + 16);
      const bh = 20;
      this.bubbleBg.clear();
      this.bubbleBg.alpha = alpha;
      this.bubbleBg
        .roundRect(-bw / 2, floatY - bh / 2, bw, bh, 10)
        .fill(0xfffbeb)
        .stroke({ color: 0xd97706, width: 1.5 });
      this.bubbleBg
        .moveTo(-4, floatY + bh / 2 - 1)
        .lineTo(0, floatY + bh / 2 + 5)
        .lineTo(4, floatY + bh / 2 - 1)
        .fill(0xfffbeb);
      if (this.bubbleTimer <= 0) {
        this.bubbleBg.visible = false;
        this.bubbleText.visible = false;
      }
    }
  }

  private draw(timeSec: number, hopY: number, squashX: number, squashY: number): void {
    const g = this.g;
    g.clear();
    const s = this.scalePx;
    const dir = this.facing;
    const fat = this.fatVis; // smoothly animated 0..3
    const fatBodyW = 1 + fat * 0.16; // up to 1.48x wider chonky belly!
    const fatBodyH = 1 + fat * 0.14; // up to 1.42x rounder loaf!
    const fatHeadW = 1 + fat * 0.06;

    const isWalk = this.mode === 'walk' || this.mode === 'rub';
    const isRub = this.mode === 'rub';
    const isSleep = this.mode === 'sleep';
    const isSit = this.mode === 'sit';
    const isHappy = this.mode === 'happy' || isRub;
    const isStretch = this.mode === 'stretch';
    const isGroom = this.mode === 'groom';
    const isYarn = this.mode === 'yarn';
    const isWand = this.mode === 'wand';
    const isBalloonPop = this.mode === 'balloon_pop';
    const isScratch = this.mode === 'scratch';
    const isEat = this.mode === 'eat';
    const isFight = this.mode === 'fight';
    const isAlert = this.mode === 'alert';

    const breath = Math.sin(timeSec * (isSleep ? 2.2 : isAlert ? 6.5 : 3.4)) * 0.9 * s;
    const walkBob = isWalk ? -Math.abs(Math.sin(this.walkPhase)) * (isRub ? 1.5 : 2.2) * s : 0;
    const wandLeapY = isWand ? -Math.max(0, Math.sin(timeSec * 6.5)) * 12 * s : 0;
    const balloonLeapFrac = isBalloonPop
      ? Math.max(0, Math.sin(Math.min(1, Math.max(0, 1 - this.balloonLeapTimer / 0.65)) * Math.PI))
      : 0;
    const balloonLeapY = isBalloonPop ? -balloonLeapFrac * 34 * s : 0;
    const scratchBobY = isScratch ? -Math.abs(Math.sin(timeSec * 16)) * 2.0 * s : 0;
    const fightBounceY = isFight ? -Math.abs(Math.sin(timeSec * 14)) * 5 * s : 0;
    const alertTrembleX = isAlert ? Math.sin(timeSec * 36) * 0.65 * s : 0;
    const tailFreq = isFight ? 18 : isAlert || isBalloonPop ? 14 : isHappy || isWand || isEat || isScratch ? 12 : isYarn ? 9.5 : isSleep ? 1.5 : 3.2;
    const tailAmp = isFight ? 11 : isAlert || isBalloonPop ? 9.5 : isHappy || isWand || isEat || isScratch ? 8.5 : isYarn ? 7.2 : isSleep ? 2.5 : 5.2;

    // Ground soft contact shadow (shrinks while jumping high for balloon pop; scales wider as cat gets chonkier!)
    const shadowScale = isBalloonPop ? Math.max(0.5, 1 - balloonLeapFrac * 0.45) : 1;
    g.ellipse(0, 3 * s, ((isSleep ? 18 : 16) + fat * 3.2) * s * shadowScale, (5.5 + fat * 0.7) * s * shadowScale)
      .fill({ color: 0x0f172a, alpha: 0.34 * shadowScale });

    // Palette: Warm Ginger-Cream Tabby Cat
    const FUR_MAIN = 0xf59e42;
    const FUR_LIGHT = 0xfef3c7;
    const FUR_STRIPE = 0xc2611b;
    const FUR_OUTLINE = 0x5c2d0c;
    const PINK_EAR = 0xfda4af;

    const baseX = alertTrembleX;
    const baseY = hopY + walkBob + wandLeapY + balloonLeapY + scratchBobY + fightBounceY;

    g.scale.set(dir * squashX, squashY);
    g.rotation = isBalloonPop ? -balloonLeapFrac * 0.3 : isRub ? Math.sin(timeSec * 6.4) * 0.08 : 0;

    if (isSleep) {
      // Curled sleeping cat loaf (gets hilariously round at fat 1..3!)
      const sleepY = baseY - (4 + fat * 1.1) * s + breath * 0.6;
      // Smoothly curled tail hugging rump (stays neatly above ground shadow!)
      const sleepTailSway = Math.sin(timeSec * 1.6) * 1.1 * s;
      const stRootX = -9.5 * s * fatBodyW;
      const stRootY = sleepY + 1.5 * s;
      const stTipX = 6.5 * s;
      const stTipY = sleepY + 5.2 * s * fatBodyH + sleepTailSway * 0.3;
      g.moveTo(stRootX, stRootY)
        .bezierCurveTo(
          stRootX - 9.5 * s,
          sleepY + 3.2 * s,
          -12 * s * fatBodyW,
          sleepY + 7.2 * s * fatBodyH,
          stTipX,
          stTipY
        )
        .stroke({ color: FUR_OUTLINE, width: 6.8 * s, cap: 'round' });
      g.moveTo(stRootX, stRootY)
        .bezierCurveTo(
          stRootX - 9.5 * s,
          sleepY + 3.2 * s,
          -12 * s * fatBodyW,
          sleepY + 7.2 * s * fatBodyH,
          stTipX,
          stTipY
        )
        .stroke({ color: FUR_MAIN, width: 4.4 * s, cap: 'round' });
      g.circle(stTipX, stTipY, 2.2 * s).fill(FUR_LIGHT);
      // Loaf body
      g.ellipse(baseX, sleepY, 15 * s * fatBodyW, 9.5 * s * fatBodyH + breath * 0.35)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      // Chubby cream tummy bulge peeking out when fat
      if (fat > 0.4) {
        g.ellipse(2 * s, sleepY + 4.5 * s * fatBodyH, (7 + fat * 2.4) * s, (2.6 + fat * 0.9) * s)
          .fill(FUR_LIGHT);
      }
      // Tabby back stripes
      g.ellipse(-5 * s, sleepY - 4.5 * s * fatBodyH, 2.5 * s, 4.5 * s * (1 + fat * 0.08)).fill(FUR_STRIPE);
      g.ellipse(0, sleepY - 5 * s * fatBodyH, 2.6 * s, 4.8 * s * (1 + fat * 0.08)).fill(FUR_STRIPE);
      // Tuck head on right front
      const hx = (9 + fat * 1.8) * s;
      const hy = sleepY - 1 * s;
      g.ellipse(hx, hy, 8.2 * s * fatHeadW, 8.2 * s)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      // Ears
      g.moveTo(hx - 6 * s, hy - 5 * s).lineTo(hx - 4 * s, hy - 12 * s).lineTo(hx - 1 * s, hy - 7 * s)
        .fill(FUR_MAIN).stroke({ color: FUR_OUTLINE, width: 1.3 * s });
      g.moveTo(hx + 2 * s, hy - 7 * s).lineTo(hx + 6 * s, hy - 12 * s).lineTo(hx + 7 * s, hy - 4 * s)
        .fill(FUR_MAIN).stroke({ color: FUR_OUTLINE, width: 1.3 * s });
      // Closed sleepy eyes (u u)
      g.beginPath()
        .arc(hx - 2.5 * s, hy + 0.5 * s, 1.8 * s, 0.2, Math.PI - 0.2)
        .stroke({ color: FUR_OUTLINE, width: 1.3 * s, cap: 'round' });
      g.beginPath()
        .arc(hx + 3 * s, hy + 0.5 * s, 1.8 * s, 0.2, Math.PI - 0.2)
        .stroke({ color: FUR_OUTLINE, width: 1.3 * s, cap: 'round' });
      // Pink nose
      g.circle(hx + 0.5 * s, hy + 2.6 * s, 1.1 * s).fill(PINK_EAR);
      return;
    }

    // --- 1. Animated Smooth Curved Tail (rooted squarely inside hip behind body) ---
    const sitLike = isSit || isGroom;
    const crouchLike = isStretch || isYarn || isEat;
    const tailBaseX = (sitLike ? -7.5 : -10.5) * s * fatBodyW;
    const tailBaseY = (sitLike ? -5.5 : crouchLike ? -10 : -9.5) * s + baseY;
    const sway = Math.sin(timeSec * tailFreq) * (tailAmp * 0.62) * s;
    const tailLenY = (isFight || isAlert ? -26 : isRub ? -25 : isHappy || isWand || isEat ? -19 : isYarn ? -17 : isStretch ? -16 : sitLike ? -13 : -12) * s;
    const cp1X = tailBaseX - (sitLike ? 9.5 : 8.5) * s;
    const cp1Y = tailBaseY + (sitLike ? 2.5 : -1.5) * s;
    const cp2X = tailBaseX - (sitLike ? 11.5 : 10.5) * s + sway * 0.45;
    const cp2Y = tailBaseY + tailLenY * 0.68;
    const tailTipX = tailBaseX - (isFight || isAlert ? 5.5 : sitLike ? 9.0 : 12.0) * s + sway;
    const tailTipY = tailBaseY + tailLenY + Math.cos(timeSec * tailFreq) * 1.4 * s;
    const tailWOuter = (isAlert ? 12.8 : isFight ? 10.2 : 6.8) * s;
    const tailWInner = (isAlert ? 9.8 : isFight ? 7.4 : 4.3) * s;
    g.moveTo(tailBaseX, tailBaseY)
      .bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, tailTipX, tailTipY)
      .stroke({ color: FUR_OUTLINE, width: tailWOuter, cap: 'round' });
    g.moveTo(tailBaseX, tailBaseY)
      .bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, tailTipX, tailTipY)
      .stroke({ color: FUR_MAIN, width: tailWInner, cap: 'round' });
    // Spiky puffed-out bottle-brush fur tufts along tail when alert!
    if (isAlert) {
      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        const tx = tailBaseX + (tailTipX - tailBaseX) * t - 3.5 * s;
        const ty = tailBaseY + (tailTipY - tailBaseY) * t;
        g.poly([tx - 3.6 * s, ty - 1.5 * s, tx + 2.5 * s, ty - 4.2 * s, tx + 3.0 * s, ty + 2.0 * s])
          .fill(FUR_MAIN)
          .stroke({ color: FUR_OUTLINE, width: 1.0 * s, join: 'round' });
      }
    }
    // Cute cream tail tip
    g.circle(tailTipX, tailTipY, (isAlert ? 4.2 : isFight ? 3.2 : 2.2) * s).fill(FUR_LIGHT);

    // --- 2. Back Paws ---
    const legStrideA = isWalk ? Math.sin(this.walkPhase) * 4.2 * s : 0;
    const legStrideB = isWalk ? Math.sin(this.walkPhase + Math.PI) * 4.2 * s : 0;
    if (!sitLike) {
      g.roundRect((-10 + legStrideB - fat * 1.2) * s, -5 * s + baseY, 5.2 * s, 7.5 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      g.roundRect((4 + legStrideA + fat * 1.0) * s, -5 * s + baseY, 5.2 * s, 7.5 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    }

    // --- 3. Body (scales smoothly with chubbiness fat 0..3!) ---
    const bodyY = (sitLike ? -10 : crouchLike ? -8 : isAlert ? -13.5 : -9.5) * s + baseY + breath * 0.4;
    if (isAlert) {
      // Dramatic arched "Halloween cat" puffed-up bristling spine!
      const ax = alertTrembleX;
      g.ellipse(-1.2 * s + ax, bodyY, 12.2 * s * fatBodyW, 10.6 * s * fatBodyH)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.6 * s });
      // Spiky puffed fur ridge across arched spine
      const spikes: Array<[number, number]> = [
        [-11.5, bodyY + 1],
        [-12.8, bodyY - 5.5],
        [-7.8, bodyY - 6.8],
        [-6.8, bodyY - 14.5],
        [-2.2, bodyY - 10.5],
        [-0.2, bodyY - 16.5],
        [4.2, bodyY - 10.5],
        [6.5, bodyY - 14.0],
        [9.2, bodyY - 6.8],
      ];
      g.poly(spikes.flatMap(([px, py]) => [px * s + ax, py]))
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.4 * s, join: 'round' });
      g.ellipse(-5 * s + ax, bodyY - 4.8 * s, 2.4 * s, 5.0 * s).fill(FUR_STRIPE);
      g.ellipse(-0.5 * s + ax, bodyY - 5.6 * s, 2.5 * s, 5.4 * s).fill(FUR_STRIPE);
      g.ellipse(1.2 * s + ax, bodyY + 4.4 * s, 6.2 * s * fatBodyW, 3.6 * s).fill(FUR_LIGHT);
    } else if (sitLike) {
      // Plump upright sitting / grooming body
      g.ellipse(0, bodyY + 1 * s, 10.5 * s * fatBodyW, 11.5 * s * (1 + fat * 0.1) + breath * 0.25)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      // Cream chest patch (rounder when chubby!)
      g.ellipse(2.8 * s, bodyY + 1.5 * s, (5.5 + fat * 1.3) * s, (7.5 + fat * 0.8) * s).fill(FUR_LIGHT);
      // Cute belly fold at fat level >= 2
      if (fat >= 1.5) {
        g.beginPath()
          .arc(2.5 * s, bodyY + 6.5 * s, (5.5 + fat * 0.8) * s, 0.25, Math.PI - 0.25)
          .stroke({ color: FUR_STRIPE, width: 1.1 * s, alpha: 0.45, cap: 'round' });
      }
    } else if (isStretch) {
      g.ellipse(-1 * s, bodyY - 1 * s, 14.5 * s * (1 + fat * 0.1), 8 * s * fatBodyH)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      g.ellipse(-6 * s, bodyY - 5 * s, 2.6 * s, 4 * s).fill(FUR_STRIPE);
      g.ellipse(-1 * s, bodyY - 5.5 * s, 2.6 * s, 4.2 * s).fill(FUR_STRIPE);
    } else if (isYarn) {
      // Playful low crouched wiggle pose!
      const wiggle = Math.sin(timeSec * 12) * 1.2 * s;
      g.ellipse(-1.5 * s, bodyY + wiggle * 0.4, 13.5 * s * fatBodyW, 7.8 * s * fatBodyH)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      g.ellipse(1.5 * s, bodyY + 3 * s, 7.8 * s * fatBodyW, 3.6 * s).fill(FUR_LIGHT);
      g.ellipse(-6 * s, bodyY - 4 * s, 2.5 * s, 4 * s).fill(FUR_STRIPE);
      g.ellipse(-1 * s, bodyY - 4.4 * s, 2.5 * s, 4.2 * s).fill(FUR_STRIPE);
    } else {
      // Classic walking / standing / wand-chasing body
      g.ellipse(-1 * s, bodyY, 13 * s * fatBodyW, 8.2 * s * fatBodyH + breath * 0.25)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      // Cream belly highlight (bigger & lower when chubby!)
      g.ellipse(1.5 * s, bodyY + (3.2 + fat * 0.6) * s, 7.5 * s * fatBodyW, (4 + fat * 1.1) * s).fill(FUR_LIGHT);
      // Ginger tabby stripes on back
      g.ellipse(-6 * s, bodyY - 4.2 * s * fatBodyH, 2.4 * s, 4.2 * s).fill(FUR_STRIPE);
      g.ellipse(-1 * s, bodyY - 4.6 * s * fatBodyH, 2.4 * s, 4.4 * s).fill(FUR_STRIPE);
    }

    // --- 4. Front Paws (cream socks) ---
    const groomCycle = (timeSec * 3.8) % (Math.PI * 2);
    const groomLift = isGroom ? Math.max(0, Math.sin(groomCycle)) : 0;
    const yarnBat = isYarn ? Math.sin(timeSec * 9.5) : 0;
    const wandReach = isWand ? Math.max(0, Math.sin(timeSec * 6.5)) : 0;

    if (isGroom) {
      // Grounded left paw
      g.roundRect(-2.5 * s, -3 * s + baseY, 5.2 * s, 6 * s, 2.5 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      // Licking right paw lifting up toward mouth/cheek!
      const pawX = (5.2 - groomLift * 2.4) * s;
      const pawY = (-3.5 - groomLift * 14.5) * s + baseY;
      g.roundRect(pawX, pawY, 5.4 * s, 5.8 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      // Pink toe beans facing mouth while licking
      if (groomLift > 0.35) {
        g.circle(pawX + 2.4 * s, pawY + 1.8 * s, 1.3 * s).fill(PINK_EAR);
      }
    } else if (isScratch) {
      // Articulated alternating forelegs raking diagonally down across the cardboard scratcher!
      const rakeA = Math.sin(timeSec * 20);
      const rakeB = -rakeA;
      const drawScratchArm = (shX: number, shY: number, phase: number, isFront: boolean) => {
        const reach = (phase * 0.5 + 0.5); // 0 = raised back, 1 = extended down-forward on board
        const lift = Math.max(0, -phase) * 5.2 * s;
        const pawX = (13.5 + reach * 7.8 + (isFront ? 1.5 : -2.2)) * s;
        const pawY = (-2.6 + reach * 2.2 - lift) * s + (isFront ? 0 : -0.6 * s);
        const elbowX = (shX + pawX) * 0.5 - 1.5 * s;
        const elbowY = (shY + pawY) * 0.5 - 2.4 * s;
        // Ginger upper foreleg
        g.moveTo(shX, shY)
          .quadraticCurveTo(elbowX, elbowY, pawX, pawY)
          .stroke({ color: FUR_OUTLINE, width: 6.4 * s, cap: 'round' });
        g.moveTo(shX, shY)
          .quadraticCurveTo(elbowX, elbowY, pawX, pawY)
          .stroke({ color: isFront ? FUR_MAIN : 0xd97706, width: 4.0 * s, cap: 'round' });
        // Rounded cream cat paw pressing onto corrugated cardboard
        g.ellipse(pawX + 1.2 * s, pawY + 0.5 * s, 3.4 * s, 2.3 * s)
          .fill(FUR_LIGHT)
          .stroke({ color: FUR_OUTLINE, width: 1.15 * s });
        // Cute tiny outstretched claws gripping/raking the ridge!
        if (reach > 0.28) {
          for (const cyOff of [-1.2, 0.0, 1.2]) {
            g.moveTo(pawX + 3.6 * s, pawY + cyOff * s)
              .lineTo(pawX + 5.6 * s, pawY + (cyOff + 0.9) * s)
              .stroke({ color: 0xffffff, width: 1.1 * s, cap: 'round' });
          }
        }
      };
      drawScratchArm(5.5 * s, -9.8 * s + baseY, rakeB, false);
      drawScratchArm(7.2 * s, -9.0 * s + baseY, rakeA, true);
    } else if (isSit) {
      g.roundRect(-2 * s, -3 * s + baseY, 5.2 * s, 6 * s, 2.5 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      g.roundRect(4.5 * s, -3 * s + baseY, 5.2 * s, 6 * s, 2.5 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    } else if (isStretch) {
      g.roundRect(10 * s, -2 * s + baseY, 8 * s, 4.5 * s, 2.2 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    } else if (isYarn) {
      // Alternating batting paws chasing the yarn ball!
      g.roundRect((7 + Math.max(0, yarnBat) * 5) * s, (-5 - Math.max(0, yarnBat) * 5) * s + baseY, 5.4 * s, 6.2 * s, 2.5 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      g.roundRect((2 + Math.max(0, -yarnBat) * 5) * s, (-4 - Math.max(0, -yarnBat) * 4) * s + baseY, 5.4 * s, 6.2 * s, 2.5 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    } else if (isWand || isBalloonPop) {
      // Reaching straight up toward the feather wand or swiping at a balloon!
      const reach = isBalloonPop ? balloonLeapFrac : wandReach;
      const rightPawX = (5 + reach * 4) * s;
      const rightPawY = (-5 - reach * (isBalloonPop ? 17 : 14)) * s + baseY;
      g.roundRect(rightPawX, rightPawY, 5.2 * s, 7.6 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      g.roundRect((-1 + reach * 4) * s, (-4 - reach * 10) * s + baseY, 5.2 * s, 7.2 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      if (isBalloonPop && reach > 0.35) {
        for (const cxOff of [-1.2, 0.8, 2.8]) {
          g.moveTo(rightPawX + (cxOff + 2.2) * s, rightPawY + 0.5 * s)
            .lineTo(rightPawX + (cxOff + 3.4) * s, rightPawY - 3.6 * s)
            .stroke({ color: 0xffffff, width: 1.15 * s, cap: 'round' });
        }
      }
    } else {
      g.roundRect((-6 + legStrideA) * s, -4.5 * s + baseY, 5.2 * s, 7.2 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      g.roundRect((7 + legStrideB + fat * 1.1) * s, -4.5 * s + baseY, 5.2 * s, 7.2 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    }

    // --- 5. Head, Ears, Eyes, Whiskers ---
    const eatChompBob = isEat ? Math.abs(Math.sin(timeSec * 11)) * 5.2 * s : 0;
    const hx = (sitLike ? 2 : isEat ? 11.5 : isScratch ? 10.6 : isStretch ? 10 : isYarn ? 9.5 : 8.5) * s + (fat > 0 ? fat * 0.8 * s : 0) + alertTrembleX;
    const hy = (sitLike ? -20 : isEat ? -9.5 : isScratch ? -12.8 : isStretch ? -12 : isYarn ? -13.5 : isAlert ? -16.8 : -15) * s + baseY + breath * 0.55 + (isGroom ? groomLift * 1.4 * s : 0) + eatChompBob;
    const earTwitchOffset = Math.sin(this.earTwitch * Math.PI * 3) * 2.4 * s * this.earTwitch;
    const earFlat = isAlert ? 4.2 * s : 0;

    // Back ear (flattened airplane ears when alert/bristling!)
    g.moveTo(hx - 6.8 * s, hy - 4.2 * s)
      .lineTo(hx - (isAlert ? 10.5 : 5.2) * s, hy - 12.8 * s + earFlat)
      .lineTo(hx - 0.6 * s, hy - 7.5 * s)
      .fill(FUR_MAIN)
      .stroke({ color: FUR_OUTLINE, width: 1.3 * s });
    g.moveTo(hx - 5.4 * s, hy - 6.2 * s)
      .lineTo(hx - (isAlert ? 8.6 : 4.7) * s, hy - 10.6 * s + earFlat)
      .lineTo(hx - 1.9 * s, hy - 7.4 * s)
      .fill(PINK_EAR);

    // Front ear (with cute twitch, or pinned back when alert!)
    g.moveTo(hx + 1.2 * s, hy - 7.5 * s)
      .lineTo(hx + (isAlert ? 9.6 : 5.8) * s + earTwitchOffset, hy - 13 * s + earFlat)
      .lineTo(hx + 7.6 * s, hy - 4.2 * s)
      .fill(FUR_MAIN)
      .stroke({ color: FUR_OUTLINE, width: 1.3 * s });
    g.moveTo(hx + 2.4 * s, hy - 7.4 * s)
      .lineTo(hx + (isAlert ? 8.2 : 5.2) * s + earTwitchOffset, hy - 10.8 * s + earFlat)
      .lineTo(hx + 6.4 * s, hy - 5.8 * s)
      .fill(PINK_EAR);

    // Round fluffy head (gets chubbier cheek width with fat!)
    g.ellipse(hx, hy, 9.8 * s * fatHeadW, 8.6 * s)
      .fill(FUR_MAIN)
      .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
    // Cream muzzle patch
    g.ellipse(hx + 1.8 * s, hy + 2.8 * s, 5.2 * s * fatHeadW, 3.6 * s).fill(FUR_LIGHT);
    // Forehead tabby "M" stripe marks
    g.moveTo(hx - 1.8 * s, hy - 7.6 * s)
      .lineTo(hx - 1.8 * s, hy - 4.5 * s)
      .stroke({ color: FUR_STRIPE, width: 1.4 * s, cap: 'round' });
    g.moveTo(hx + 0.8 * s, hy - 7.8 * s)
      .lineTo(hx + 0.8 * s, hy - 4.5 * s)
      .stroke({ color: FUR_STRIPE, width: 1.4 * s, cap: 'round' });

    // Cute rosy cheeks when happy / grooming / playing / eating
    if (isHappy || isGroom || isWand || isYarn || isEat) {
      g.ellipse(hx - 3.6 * s, hy + 2.4 * s, 2.2 * s, 1.3 * s).fill({ color: 0xfb7185, alpha: 0.6 });
      g.ellipse(hx + 6.4 * s, hy + 2.4 * s, 2.2 * s, 1.3 * s).fill({ color: 0xfb7185, alpha: 0.6 });
    }

    // Expressive eyes
    const eyeY = hy - 0.6 * s;
    if (isFight) {
      // Angry > < eyes
      g.moveTo(hx - 4.2 * s, eyeY - 1.8 * s).lineTo(hx - 1.2 * s, eyeY).lineTo(hx - 4.2 * s, eyeY + 1.8 * s)
        .stroke({ color: FUR_OUTLINE, width: 1.8 * s, cap: 'round', join: 'round' });
      g.moveTo(hx + 6.4 * s, eyeY - 1.8 * s).lineTo(hx + 3.4 * s, eyeY).lineTo(hx + 6.4 * s, eyeY + 1.8 * s)
        .stroke({ color: FUR_OUTLINE, width: 1.8 * s, cap: 'round', join: 'round' });
    } else if (isAlert) {
      // Wide startled/defensive glaring eyes with vertical slit pupils + sharp brows!
      g.ellipse(hx - 2.2 * s, eyeY, 2.7 * s, 2.9 * s)
        .fill(0xfef08a)
        .stroke({ color: FUR_OUTLINE, width: 1.1 * s });
      g.ellipse(hx + 4.4 * s, eyeY, 2.7 * s, 2.9 * s)
        .fill(0xfef08a)
        .stroke({ color: FUR_OUTLINE, width: 1.1 * s });
      g.ellipse(hx - 2.0 * s, eyeY, 0.85 * s, 2.1 * s).fill(0x0f172a);
      g.ellipse(hx + 4.6 * s, eyeY, 0.85 * s, 2.1 * s).fill(0x0f172a);
      // Angled defensive brow lines
      g.moveTo(hx - 5.0 * s, eyeY - 3.6 * s).lineTo(hx + 0.1 * s, eyeY - 2.2 * s)
        .moveTo(hx + 7.2 * s, eyeY - 3.6 * s).lineTo(hx + 2.2 * s, eyeY - 2.2 * s)
        .stroke({ color: FUR_OUTLINE, width: 1.45 * s, cap: 'round' });
    } else if (isHappy || isWand || isEat) {
      // Happy ^ ^ arcs
      g.beginPath()
        .arc(hx - 2.2 * s, eyeY + 0.8 * s, 2 * s, Math.PI + 0.25, -0.25)
        .stroke({ color: FUR_OUTLINE, width: 1.6 * s, cap: 'round' });
      g.beginPath()
        .arc(hx + 4.4 * s, eyeY + 0.8 * s, 2 * s, Math.PI + 0.25, -0.25)
        .stroke({ color: FUR_OUTLINE, width: 1.6 * s, cap: 'round' });
    } else if (isGroom) {
      // Content relaxed half-closed u u arcs
      g.beginPath()
        .arc(hx - 2.2 * s, eyeY - 0.2 * s, 1.9 * s, 0.2, Math.PI - 0.2)
        .stroke({ color: FUR_OUTLINE, width: 1.4 * s, cap: 'round' });
      g.beginPath()
        .arc(hx + 4.4 * s, eyeY - 0.2 * s, 1.9 * s, 0.2, Math.PI - 0.2)
        .stroke({ color: FUR_OUTLINE, width: 1.4 * s, cap: 'round' });
    } else if (this.isBlinking) {
      g.moveTo(hx - 4 * s, eyeY).lineTo(hx - 0.5 * s, eyeY).stroke({ color: FUR_OUTLINE, width: 1.4 * s });
      g.moveTo(hx + 2.6 * s, eyeY).lineTo(hx + 6 * s, eyeY).stroke({ color: FUR_OUTLINE, width: 1.4 * s });
    } else {
      const pupilR = isYarn ? 2.4 : 2.0; // excited dilated pupils playing yarn!
      g.circle(hx - 2.2 * s, eyeY, pupilR * s).fill(0x1f2937);
      g.circle(hx + 4.4 * s, eyeY, pupilR * s).fill(0x1f2937);
      // Eye specular catchlights
      g.circle(hx - 2.7 * s, eyeY - 0.6 * s, 0.8 * s).fill(0xffffff);
      g.circle(hx + 3.9 * s, eyeY - 0.6 * s, 0.8 * s).fill(0xffffff);
    }

    // Pink nose & mouth
    g.circle(hx + 1.6 * s, hy + 1.9 * s, 1.2 * s).fill(PINK_EAR);
    if (isFight || isAlert) {
      // Open hissing mouth with tiny fang
      g.ellipse(hx + 2.2 * s, hy + 4.5 * s, 3.0 * s, 2.2 * s)
        .fill(0x9f123c)
        .stroke({ color: FUR_OUTLINE, width: 0.9 * s });
      g.poly([hx + 0.6 * s, hy + 3.0 * s, hx + 1.5 * s, hy + 4.6 * s, hx + 2.4 * s, hy + 3.0 * s]).fill(0xffffff);
    } else {
      g.moveTo(hx + 1.6 * s, hy + 2.8 * s)
        .lineTo(hx + 0.2 * s, hy + 4.0 * s)
        .moveTo(hx + 1.6 * s, hy + 2.8 * s)
        .lineTo(hx + 3.1 * s, hy + 4.0 * s)
        .stroke({ color: FUR_OUTLINE, width: 1.0 * s, cap: 'round' });
    }

    // Cute tiny pink licking tongue during groom / munching eat mode!
    if ((isGroom && groomLift > 0.35) || (isEat && Math.sin(timeSec * 14) > 0.1)) {
      g.ellipse(hx + 2.2 * s, hy + (4.2 + (isGroom ? groomLift * 0.9 : 0.7)) * s, 1.5 * s, 1.8 * s)
        .fill(0xfb7185)
        .stroke({ color: 0xbe123c, width: 0.6 * s });
      if (isGroom) {
        const spX = hx - 9.5 * s;
        const spY = hy - 10 * s + Math.sin(timeSec * 5) * 2 * s;
        g.poly([spX, spY - 3 * s, spX + 1 * s, spY - 1 * s, spX + 3 * s, spY, spX + 1 * s, spY + 1 * s, spX, spY + 3 * s, spX - 1 * s, spY + 1 * s, spX - 3 * s, spY, spX - 1 * s, spY - 1 * s])
          .fill({ color: 0xfef08a, alpha: groomLift });
      }
    }

    // Delicate whiskers
    g.moveTo(hx + 6.5 * s, hy + 1.6 * s).lineTo(hx + 12.2 * s, hy + 0.8 * s)
      .moveTo(hx + 6.5 * s, hy + 3.1 * s).lineTo(hx + 12.2 * s, hy + 3.6 * s)
      .moveTo(hx - 5.2 * s, hy + 1.6 * s).lineTo(hx - 10.2 * s, hy + 1.0 * s)
      .moveTo(hx - 5.2 * s, hy + 3.1 * s).lineTo(hx - 10.2 * s, hy + 3.7 * s)
      .stroke({ color: 0xffffff, width: 0.9 * s, alpha: 0.75, cap: 'round' });

    // Cute tiny red collar bell for extra charm
    g.roundRect(hx - 3.6 * s, hy + 6.2 * s, 8.2 * s, 2.5 * s, 1.2 * s).fill(0xdc2626);
    g.circle(hx + 3.2 * s, hy + 8.8 * s, 2.2 * s)
      .fill(0xfacc15)
      .stroke({ color: 0x92400e, width: 0.9 * s });

    // --- 6. Animated Yarn Ball Prop (when mode === 'yarn') ---
    if (isYarn) {
      const rollX = (22 + Math.sin(timeSec * 3.8) * 7) * s;
      const rollY = (-2.2 - Math.abs(Math.sin(timeSec * 7.6)) * 2.5) * s;
      const yarnR = 6.2 * s;
      // Unraveling wavy trailing thread connecting to ground
      g.moveTo(rollX - yarnR, rollY + 2 * s)
        .bezierCurveTo(
          rollX - 11 * s,
          rollY + 6 * s,
          rollX - 14 * s,
          -1 * s,
          rollX - 18 * s,
          2.5 * s + Math.sin(timeSec * 8) * 1.5 * s
        )
        .stroke({ color: 0xf43f5e, width: 1.5 * s, cap: 'round' });
      // Ball shadow
      g.ellipse(rollX, 3.2 * s, 6.2 * s, 2.2 * s).fill({ color: 0x0f172a, alpha: 0.25 });
      // Yarn ball base
      g.circle(rollX, rollY, yarnR)
        .fill(0xf43f5e)
        .stroke({ color: 0x881337, width: 1.3 * s });
      // Spinning wrapped thread arcs
      const spin = timeSec * 4.5;
      for (let i = 0; i < 3; i++) {
        const ang = spin + i * (Math.PI / 3);
        g.moveTo(rollX + Math.cos(ang) * yarnR * 0.85, rollY + Math.sin(ang) * yarnR * 0.85)
          .quadraticCurveTo(
            rollX + Math.cos(ang + 1.2) * yarnR * 0.4,
            rollY + Math.sin(ang + 1.2) * yarnR * 0.4,
            rollX - Math.cos(ang) * yarnR * 0.85,
            rollY - Math.sin(ang) * yarnR * 0.85
          )
          .stroke({ color: i === 0 ? 0xfda4af : 0xfecdd3, width: 1.2 * s, alpha: 0.9 });
      }
    }

    // --- 7. Animated Feather Wand Prop (when mode === 'wand') ---
    if (isWand) {
      const sway = Math.sin(timeSec * 5.2);
      const stickBaseX = 34 * s;
      const stickBaseY = -44 * s;
      const stickTipX = (18 + sway * 5) * s;
      const stickTipY = (-46 + Math.cos(timeSec * 5.2) * 3) * s;
      const featherX = (13 + sway * 9) * s;
      const featherY = (-30 + Math.abs(Math.sin(timeSec * 5.2)) * 4) * s;
      // Wooden wand stick
      g.moveTo(stickBaseX, stickBaseY)
        .lineTo(stickTipX, stickTipY)
        .stroke({ color: 0x78350f, width: 2.6 * s, cap: 'round' });
      // Elastic swaying cord
      g.moveTo(stickTipX, stickTipY)
        .quadraticCurveTo(stickTipX - 4 * s, (stickTipY + featherY) / 2, featherX, featherY)
        .stroke({ color: 0xfef3c7, width: 1.2 * s });
      // Vibrant fluffy feathers fluttering!
      g.ellipse(featherX - 3 * s, featherY + 2 * s, 5.5 * s, 2.5 * s).fill(0x38bdf8);
      g.ellipse(featherX + 3 * s, featherY + 1 * s, 5.5 * s, 2.5 * s).fill(0xf43f5e);
      g.ellipse(featherX, featherY - 1 * s, 4.5 * s, 2.4 * s).fill(0xfacc15);
      g.circle(featherX, featherY, 2.2 * s).fill(0xfef08a);
    }

    // --- 8. Animated Feeding Bowl / Sea Bream Prop (when mode === 'eat') ---
    if (isEat) {
      const progress = Math.max(0, Math.min(1, 1 - this.eatTimer / Math.max(0.1, this.eatDuration)));
      const remain = Math.max(0.08, 1 - progress * 0.9);
      const bx = 22 * s;
      const by = 2.5 * s;
      // Ground shadow under bowl
      g.ellipse(bx, by + 3.2 * s, 10.5 * s, 3.2 * s).fill({ color: 0x0f172a, alpha: 0.24 });
      if (this.eatFood === 'sea_bream') {
        // Ceramic fish plate
        g.ellipse(bx, by, 10.8 * s, 4.2 * s)
          .fill(0xf8fafc)
          .stroke({ color: 0x94a3b8, width: 1.3 * s });
        g.ellipse(bx, by - 0.3 * s, 8.2 * s, 2.8 * s).fill(0xe0f2fe);
        if (progress < 0.82) {
          // Pink-silver sea bream shrinking as eaten
          g.ellipse(bx - 1 * s, by - 2 * s, 7.2 * s * remain, 3.8 * s * remain)
            .fill(0xfb7185)
            .stroke({ color: 0x9f123c, width: 1.1 * s });
          g.poly([
            bx + 5 * s * remain, by - 2 * s,
            bx + 9.2 * s * remain, by - 4.8 * s * remain,
            bx + 9.2 * s * remain, by + 0.8 * s * remain,
          ]).fill(0xf43f5e);
        } else {
          // Cute tiny fishbone left behind!
          g.moveTo(bx - 5.5 * s, by - 1.4 * s).lineTo(bx + 5.5 * s, by - 1.4 * s)
            .moveTo(bx - 2.5 * s, by - 3.2 * s).lineTo(bx - 2.5 * s, by + 0.4 * s)
            .moveTo(bx + 0.5 * s, by - 3.2 * s).lineTo(bx + 0.5 * s, by + 0.4 * s)
            .moveTo(bx + 3.2 * s, by - 2.8 * s).lineTo(bx + 3.2 * s, by)
            .stroke({ color: 0x64748b, width: 1.2 * s, cap: 'round' });
        }
      } else {
        // Opened metallic cat food tin can (貓罐頭) with tilted pull-tab lid & savory salmon pâté
        // Tilted lid behind rim
        g.ellipse(bx - 5.5 * s, by - 5.8 * s, 6.2 * s, 2.6 * s)
          .fill(0xe2e8f0)
          .stroke({ color: 0x475569, width: 1.1 * s });
        g.circle(bx - 9.2 * s, by - 6.8 * s, 1.3 * s)
          .fill(0xf8fafc)
          .stroke({ color: 0x475569, width: 0.9 * s });
        // Can cylinder body (coral-orange wrap label)
        g.roundRect(bx - 8.2 * s, by - 2.6 * s, 16.4 * s, 6.2 * s, 1.8 * s)
          .fill(0xf97316)
          .stroke({ color: 0x7c2d12, width: 1.2 * s });
        g.ellipse(bx, by + 3.0 * s, 8.2 * s, 2.5 * s)
          .fill(0xea580c)
          .stroke({ color: 0x7c2d12, width: 1.2 * s });
        // White label band & mini paw/fish dot accent
        g.roundRect(bx - 7.4 * s, by - 0.5 * s, 14.8 * s, 2.7 * s, 0.8 * s).fill(0xfff7ed);
        g.ellipse(bx - 1.2 * s, by + 0.9 * s, 2.3 * s, 1.0 * s).fill(0x0284c7);
        g.poly([bx + 1.0 * s, by + 0.9 * s, bx + 2.6 * s, by + 0.1 * s, bx + 2.6 * s, by + 1.7 * s]).fill(0x0284c7);
        // Metallic silver rim
        g.ellipse(bx, by - 2.4 * s, 8.4 * s, 3.0 * s)
          .fill(0xcbd5e1)
          .stroke({ color: 0x475569, width: 1.1 * s });
        // Inner dark cavity + shrinking salmon-brown pâté
        g.ellipse(bx, by - 2.4 * s, 6.9 * s, 2.1 * s).fill(0x7c2d12);
        if (progress < 0.88) {
          g.ellipse(bx, by - 2.8 * s, 6.1 * s * remain, 2.0 * s * remain).fill(0xfb7185);
          g.circle(bx - 1.8 * s * remain, by - 3.3 * s * remain, 1.15 * s).fill(0xfda4af);
          g.circle(bx + 1.6 * s * remain, by - 3.1 * s * remain, 1.1 * s).fill(0xbe123c);
        }
      }
      // Flying happy crumbs
      if (Math.sin(timeSec * 15) > 0.25) {
        g.circle(bx - 4 * s, by - 8 * s - Math.abs(Math.sin(timeSec * 12)) * 5 * s, 1.4 * s).fill(0xfde047);
      }
    }

    // --- 8b. Corrugated cardboard cat scratching board (when mode === 'scratch') ---
    if (isScratch) {
      const sx = 20 * s;
      const sy = 2 * s;
      // Soft ground shadow
      g.ellipse(sx, sy + 2.8 * s, 12.5 * s, 3.2 * s).fill({ color: 0x0f172a, alpha: 0.24 });
      // Slanted corrugated cardboard scratcher base
      g.roundRect(sx - 12 * s, sy - 4.2 * s, 24 * s, 7.6 * s, 2 * s)
        .fill(0xd9b382)
        .stroke({ color: 0x78350f, width: 1.3 * s });
      // Diagonal corrugated ridge lines
      for (let rx = -9; rx <= 9; rx += 3.5) {
        g.moveTo(sx + rx * s, sy - 3.6 * s)
          .lineTo(sx + (rx + 1.5) * s, sy + 2.6 * s)
          .stroke({ color: 0x92400e, width: 0.85 * s, alpha: 0.55 });
      }
      // Cute side tape accent
      g.roundRect(sx - 12 * s, sy - 0.5 * s, 24 * s, 3.2 * s, 1 * s).fill({ color: 0xb45309, alpha: 0.35 });
      // Rapid alternating paw-swipe scratch arcs + flying cardboard specks
      const swipe = Math.sin(timeSec * 22);
      g.moveTo(sx - 7 * s, sy - 6 * s + swipe * 2.5 * s)
        .lineTo(sx - 1 * s, sy - 2 * s + swipe * 2.5 * s)
        .stroke({ color: 0xfef3c7, width: 1.5 * s, cap: 'round', alpha: 0.9 });
      g.moveTo(sx - 4 * s, sy - 7 * s - swipe * 2.5 * s)
        .lineTo(sx + 2 * s, sy - 2.5 * s - swipe * 2.5 * s)
        .stroke({ color: 0xfef3c7, width: 1.5 * s, cap: 'round', alpha: 0.9 });
      for (let k = 0; k < 3; k++) {
        const ft = (timeSec * 5 + k * 0.37) % 1;
        g.circle(
          sx + (-4 + k * 4.5 + ft * 5) * s,
          sy - (4 + Math.sin(ft * Math.PI) * 10) * s,
          1.2 * s
        ).fill({ color: k === 1 ? 0xfef08a : 0xd9b382, alpha: 1 - ft });
      }
    }

    // --- 9. Anger mark during fight / Startled exclamation during alert ---
    if (isFight) {
      drawAngerMark(g, hx - 6 * s, hy - 14 * s, s, timeSec);
    } else if (isRub) {
      const ht = (timeSec * 1.4) % 1;
      const heartX = hx + Math.sin(timeSec * 4.5) * 4.5 * s;
      const heartY = hy - (15 + ht * 11) * s;
      const hSize = (2.6 - ht * 0.6) * s;
      g.circle(heartX - hSize * 0.45, heartY, hSize * 0.52).fill({ color: 0xf472b6, alpha: 1 - ht * 0.75 });
      g.circle(heartX + hSize * 0.45, heartY, hSize * 0.52).fill({ color: 0xf472b6, alpha: 1 - ht * 0.75 });
      g.poly([
        heartX - hSize * 0.92, heartY + hSize * 0.12,
        heartX + hSize * 0.92, heartY + hSize * 0.12,
        heartX, heartY + hSize * 1.25,
      ]).fill({ color: 0xf472b6, alpha: 1 - ht * 0.75 });
    } else if (isAlert) {
      const bobEx = Math.sin(timeSec * 14) * 1.4 * s;
      const exX = hx + 2 * s;
      const exY = hy - 20 * s + bobEx;
      g.roundRect(exX - 2.2 * s, exY - 7.5 * s, 4.4 * s, 8.2 * s, 2.0 * s)
        .fill(0xfef08a)
        .stroke({ color: 0xb91c1c, width: 1.2 * s });
      g.circle(exX, exY + 3.2 * s, 2.0 * s)
        .fill(0xfef08a)
        .stroke({ color: 0xb91c1c, width: 1.2 * s });
    }
  }

  public destroy(): void {
    this.g.destroy();
    this.bubbleBg.destroy();
    this.bubbleText.destroy();
    this.container.destroy({ children: true });
  }
}
