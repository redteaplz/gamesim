import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { pushOutsideObstacles } from '../../platform/roomGeometry';
import { drawAngerMark } from './petInteraction';

export type DogFoodKind = 'dog_food' | 'fresh_beef';

export type DogMode = 'idle' | 'walk' | 'sit' | 'beg_sit' | 'shake' | 'sleep' | 'happy' | 'frisbee' | 'ball' | 'bubble' | 'eat' | 'fight';

const DOG_PET_REACTIONS = [
  '汪汪！♡',
  '搖尾巴～',
  '呼呼～好開心！',
  '蹭蹭你！',
];

const DOG_FRISBEE_REACTIONS = [
  '飛盤！接住啦🥏',
  '衝呀～汪！',
  '神接盤手🐶',
];

const DOG_BALL_REACTIONS = [
  '球球！汪汪🎾',
  '叼回來給你啦～',
  '再丟一次嘛！',
];

const DOG_SHAKE_REACTIONS = [
  '握手汪！🤝',
  '乖乖伸手手～',
  '最喜歡跟你握手了♡',
];

const DOG_SLOT_MS = 9_500;

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hash01(seed: number): number {
  let x = (seed ^ 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0xc2b2ae35) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0x27d4eb2f) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function pickDogWaypoint(
  slot: number,
  openPlaza: boolean,
  roomSeedNum: number
): { x: number; y: number } {
  const baseSeed = Math.imul(slot, 1664525) ^ Math.imul(roomSeedNum + 997, 1013904223);
  for (let i = 0; i < 14; i++) {
    let tx = 14 + hash01(baseSeed + i * 23 + 3) * 72;
    let ty = 30 + hash01(baseSeed + i * 23 + 7) * 52;
    if (!openPlaza) {
      const safe = pushOutsideObstacles(tx, ty);
      tx = safe.x;
      ty = safe.y;
    } else if (Math.hypot(tx - 50, ty - 56) < 16) {
      continue;
    }
    return {
      x: Math.max(12, Math.min(88, tx)),
      y: Math.max(28, Math.min(86, ty)),
    };
  }
  return { x: slot % 2 === 0 ? 68 : 34, y: 74 };
}

export function getDogScheduledPos(
  nowMs: number,
  openPlaza: boolean,
  roomSeed = 'lobby'
): { x: number; y: number } {
  const roomSeedNum = hashStr(`${roomSeed || 'lobby'}_collie`);
  const slot = Math.floor(nowMs / DOG_SLOT_MS);
  const slotElapsedMs = nowMs - slot * DOG_SLOT_MS;
  const prevSpot = pickDogWaypoint(slot - 1, openPlaza, roomSeedNum);
  const nextSpot = pickDogWaypoint(slot, openPlaza, roomSeedNum);
  const dx = nextSpot.x - prevSpot.x;
  const dy = nextSpot.y - prevSpot.y;
  const dist = Math.hypot(dx, dy);
  const speedPctPerSec = 10.6;
  const walkDurMs = Math.max(1000, Math.min(4800, (dist / speedPctPerSec) * 1000));
  if (slotElapsedMs < walkDurMs && dist > 0.6) {
    const p = Math.max(0, Math.min(1, slotElapsedMs / walkDurMs));
    return { x: prevSpot.x + dx * p, y: prevSpot.y + dy * p };
  }
  return { x: nextSpot.x, y: nextSpot.y };
}

/**
 * Detailed animated Border Collie puppy wandering the plaza/lobby.
 * Black & white classic coat with white blaze, fluffy chest ruff, semi-folded ears,
 * white-tipped tail, pink tongue, and interactive pet / shake / frisbee / ball animations!
 */
export class LobbyDogEntity {
  public readonly container = new Container();
  private readonly g = new Graphics();
  private readonly bubbleBg = new Graphics();
  private readonly bubbleText: Text;

  public xPct = 68;
  public yPct = 74;
  private facing: 1 | -1 = -1;
  private mode: DogMode = 'sit';
  private happyTimer = 0;
  private shakeTimer = 0;
  private shakeAnchorX = 68;
  private shakeAnchorY = 74;
  private shakeAnchorFacing: 1 | -1 = -1;
  private playTimer = 0;
  private eatTimer = 0;
  private eatDuration = 2.8;
  private eatFood: DogFoodKind | null = null;
  private eatAnchorX = 68;
  private eatAnchorY = 74;
  private eatAnchorFacing: 1 | -1 = -1;
  private offSchedulePos = false;
  private playKind: 'frisbee' | 'ball' | null = null;
  private frisbeeFetch: {
    phase: 'fly' | 'chase' | 'return';
    originX: number;
    originY: number;
    landX: number;
    landY: number;
    flightElapsed: number;
    flightDur: number;
  } | null = null;
  private walkPhase = 0;
  private hopElapsed = -1;
  private bubbleTimer = 0;
  private reactionIdx = 0;
  private lastZzzSlot = -1;
  private scalePx = 1;

  constructor() {
    this.bubbleText = new Text({
      text: '',
      style: new TextStyle({
        fontSize: 11,
        fontWeight: 'bold',
        fill: 0x1e293b,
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
      customReaction || DOG_PET_REACTIONS[this.reactionIdx % DOG_PET_REACTIONS.length];
    this.reactionIdx += 1;
    this.mode = 'happy';
    this.happyTimer = 2.4;
    this.hopElapsed = 0;
    this.clearBubble();
    return { xPct: this.xPct, yPct: this.yPct, reaction };
  }

  public interactShake(customReaction?: string): { xPct: number; yPct: number; reaction: string } {
    const reaction =
      customReaction || DOG_SHAKE_REACTIONS[this.reactionIdx % DOG_SHAKE_REACTIONS.length];
    this.reactionIdx += 1;
    this.shakeTimer = 3.2;
    this.shakeAnchorX = this.xPct;
    this.shakeAnchorY = this.yPct;
    this.shakeAnchorFacing = this.facing;
    this.offSchedulePos = true;
    this.playTimer = 0;
    this.playKind = null;
    this.frisbeeFetch = null;
    this.eatTimer = 0;
    this.eatFood = null;
    this.happyTimer = 0;
    this.mode = 'shake';
    this.hopElapsed = 0;
    this.clearBubble();
    return { xPct: this.xPct, yPct: this.yPct, reaction };
  }

  public interactFeed(foodKind: DogFoodKind): { xPct: number; yPct: number } {
    this.eatFood = foodKind;
    this.eatDuration = 2.8;
    this.eatTimer = this.eatDuration;
    this.eatAnchorX = this.xPct;
    this.eatAnchorY = this.yPct;
    this.eatAnchorFacing = this.facing;
    this.offSchedulePos = true;
    this.shakeTimer = 0;
    this.playTimer = 0;
    this.playKind = null;
    this.frisbeeFetch = null;
    this.happyTimer = 1.2;
    this.mode = 'eat';
    this.hopElapsed = 0;
    this.clearBubble();
    return { xPct: this.xPct, yPct: this.yPct };
  }

  public interactPlay(
    kind: 'frisbee' | 'ball',
    customReaction?: string,
    openPlaza = true
  ): { xPct: number; yPct: number; reaction: string } {
    const pool = kind === 'frisbee' ? DOG_FRISBEE_REACTIONS : DOG_BALL_REACTIONS;
    const reaction = customReaction || pool[this.reactionIdx % pool.length];
    this.reactionIdx += 1;
    this.playKind = kind;
    this.shakeTimer = 0;
    this.eatTimer = 0;
    this.eatFood = null;
    this.offSchedulePos = true;
    this.clearBubble();
    if (kind === 'frisbee') {
      // Pick a random direction and safe floor spot away from the dog
      let landX = this.xPct;
      let landY = this.yPct;
      for (let i = 0; i < 20; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 20 + Math.random() * 20;
        let tx = Math.max(14, Math.min(86, this.xPct + Math.cos(ang) * dist));
        let ty = Math.max(30, Math.min(82, this.yPct + Math.sin(ang) * dist * 0.72));
        if (!openPlaza) {
          const safe = pushOutsideObstacles(tx, ty);
          tx = Math.max(14, Math.min(86, safe.x));
          ty = Math.max(30, Math.min(82, safe.y));
        } else if (Math.hypot(tx - 50, ty - 56) < 16) {
          continue;
        }
        if (Math.hypot(tx - this.xPct, ty - this.yPct) >= 16) {
          landX = tx;
          landY = ty;
          break;
        }
      }
      if (Math.hypot(landX - this.xPct, landY - this.yPct) < 8) {
        landX = this.xPct > 50 ? 22 : 78;
        landY = this.yPct > 56 ? 38 : 74;
      }
      this.facing = landX >= this.xPct ? 1 : -1;
      this.frisbeeFetch = {
        phase: 'fly',
        originX: this.xPct,
        originY: this.yPct,
        landX,
        landY,
        flightElapsed: 0,
        flightDur: 0.72,
      };
      this.playTimer = 5.5;
      this.mode = 'walk';
      this.hopElapsed = 0;
    } else {
      this.frisbeeFetch = null;
      this.playTimer = 3.8;
      this.mode = kind;
      this.hopElapsed = 0;
    }
    return { xPct: this.xPct, yPct: this.yPct, reaction };
  }

  public getFrisbeeRenderState(): {
    xPct: number;
    yPct: number;
    heightPx: number;
    spin: number;
    onGround: boolean;
  } | null {
    const f = this.frisbeeFetch;
    if (!f || f.phase === 'return') return null;
    const t = Math.max(0, Math.min(1, f.flightElapsed / f.flightDur));
    const ease = 1 - Math.pow(1 - t, 2);
    const xPct = f.originX + (f.landX - f.originX) * ease;
    const yPct = f.originY + (f.landY - f.originY) * ease;
    const heightPx = Math.sin(t * Math.PI) * 56 * this.scalePx;
    return {
      xPct,
      yPct,
      heightPx,
      spin: t * Math.PI * 10,
      onGround: t >= 1,
    };
  }

  private clearBubble(): void {
    this.bubbleTimer = 0;
    this.bubbleBg.visible = false;
    this.bubbleText.visible = false;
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
    const cy = (this.yPct / 100) * stageH - 13 * this.scalePx;
    return Math.hypot(px - cx, py - cy) <= 30 * this.scalePx;
  }

  public update(
    dtSec: number,
    stageW: number,
    stageH: number,
    timeSec: number,
    openPlaza: boolean,
    nowMs = Date.now(),
    roomSeed = 'lobby',
    override?: { xPct: number; yPct: number; facing: 1 | -1; mode: DogMode } | null,
    followTarget?: { xPct: number; yPct: number } | null,
    bubbleSource?: { xPct: number; yPct: number } | null
  ): void {
    this.scalePx = Math.min(1.12, Math.max(0.84, stageW / 860));

    let hopY = 0;
    let squashX = 1;
    let squashY = 1;
    if (this.hopElapsed >= 0) {
      this.hopElapsed += dtSec;
      const d = 0.4;
      if (this.hopElapsed < d) {
        const t = this.hopElapsed / d;
        hopY = -Math.sin(t * Math.PI) * 16 * this.scalePx;
        squashX = 1 - Math.sin(t * Math.PI) * 0.08;
        squashY = 1 + Math.sin(t * Math.PI) * 0.1;
      } else if (this.hopElapsed < d + 0.15) {
        const lt = (this.hopElapsed - d) / 0.15;
        const sq = Math.sin(lt * Math.PI);
        squashX = 1 + sq * 0.16;
        squashY = 1 - sq * 0.12;
      } else {
        this.hopElapsed = -1;
      }
    }

    const roomSeedNum = hashStr(`${roomSeed || 'lobby'}_collie`);
    const slot = Math.floor(nowMs / DOG_SLOT_MS);
    const slotElapsedMs = nowMs - slot * DOG_SLOT_MS;
    const prevSpot = pickDogWaypoint(slot - 1, openPlaza, roomSeedNum);
    const nextSpot = pickDogWaypoint(slot, openPlaza, roomSeedNum);
    const dx = nextSpot.x - prevSpot.x;
    const dy = nextSpot.y - prevSpot.y;
    const dist = Math.hypot(dx, dy);
    const speedPctPerSec = 10.6;
    const walkDurMs = Math.max(1000, Math.min(4800, (dist / speedPctPerSec) * 1000));

    let scheduledMode: DogMode;
    let schedX = nextSpot.x;
    let schedY = nextSpot.y;
    let schedFacing: 1 | -1 = Math.abs(dx) > 0.15 ? (dx >= 0 ? 1 : -1) : this.facing;
    if (slotElapsedMs < walkDurMs && dist > 0.6) {
      const p = Math.max(0, Math.min(1, slotElapsedMs / walkDurMs));
      schedX = prevSpot.x + dx * p;
      schedY = prevSpot.y + dy * p;
      scheduledMode = 'walk';
    } else {
      const roll = hash01(Math.imul(slot, 6151) ^ roomSeedNum);
      if (roll < 0.34) scheduledMode = 'sit';
      else if (roll < 0.56) scheduledMode = 'sleep';
      else if (roll < 0.78) scheduledMode = 'ball';
      else scheduledMode = 'idle';
    }

    const isEatingNow = this.eatTimer > 0 && override?.mode !== 'fight';
    if (override?.mode === 'fight') {
      // Fighting strictly overrides wandering, following & active menu animations
      this.xPct = override.xPct;
      this.yPct = override.yPct;
      this.facing = override.facing;
      this.offSchedulePos = false;
      this.eatTimer = 0;
      this.eatFood = null;
      this.shakeTimer = 0;
      this.playTimer = 0;
      this.playKind = null;
      this.frisbeeFetch = null;
      this.happyTimer = 0;
      this.mode = 'fight';
      this.clearBubble();
    } else if (isEatingNow) {
      // Stay firmly planted at eat anchor so the dog never slides while eating!
      this.eatTimer -= dtSec;
      this.xPct = this.eatAnchorX;
      this.yPct = this.eatAnchorY;
      this.facing = this.eatAnchorFacing;
      this.mode = 'eat';
      this.offSchedulePos = true;
    } else if (this.shakeTimer > 0) {
      // Stay firmly seated in place while shaking hands!
      this.shakeTimer -= dtSec;
      this.xPct = this.shakeAnchorX;
      this.yPct = this.shakeAnchorY;
      this.facing = this.shakeAnchorFacing;
      this.mode = 'shake';
      this.offSchedulePos = true;
    } else if (this.frisbeeFetch && !override) {
      const f = this.frisbeeFetch;
      this.offSchedulePos = true;
      if (f.phase === 'fly' || f.phase === 'chase') {
        f.flightElapsed = Math.min(f.flightDur, f.flightElapsed + dtSec);
        if (f.flightElapsed >= f.flightDur) {
          f.phase = 'chase';
        }
        const fdx = f.landX - this.xPct;
        const fdy = f.landY - this.yPct;
        const fdist = Math.hypot(fdx, fdy);
        const sprintSpeed = 24.5;
        if (fdist > 2.2) {
          const step = Math.min(fdist, sprintSpeed * dtSec);
          this.xPct += (fdx / fdist) * step;
          this.yPct += (fdy / fdist) * step;
          if (Math.abs(fdx) > 0.15) this.facing = fdx >= 0 ? 1 : -1;
          this.walkPhase = (nowMs / 1000) * 18.0;
          this.mode = 'walk';
        } else if (f.phase === 'chase') {
          f.phase = 'return';
          this.hopElapsed = 0;
          this.facing = f.originX >= this.xPct ? 1 : -1;
        } else {
          this.facing = f.landX >= this.xPct ? 1 : -1;
          this.mode = 'happy';
        }
      } else {
        // Return trot carrying the frisbee proudly in mouth!
        const rdx = f.originX - this.xPct;
        const rdy = f.originY - this.yPct;
        const rdist = Math.hypot(rdx, rdy);
        const trotSpeed = 16.5;
        if (rdist > 2.2) {
          const step = Math.min(rdist, trotSpeed * dtSec);
          this.xPct += (rdx / rdist) * step;
          this.yPct += (rdy / rdist) * step;
          if (Math.abs(rdx) > 0.15) this.facing = rdx >= 0 ? 1 : -1;
          this.walkPhase = (nowMs / 1000) * 13.5;
          this.mode = 'frisbee';
        } else {
          this.xPct = f.originX;
          this.yPct = f.originY;
          this.frisbeeFetch = null;
          this.playKind = null;
          this.playTimer = 0;
          this.happyTimer = 1.6;
          this.hopElapsed = 0;
          this.mode = 'happy';
        }
      }
    } else if (followTarget && this.playTimer <= 0 && !override) {
      // Follow nearest player carrying dog_food or fresh_beef; sit obediently waiting once arrived!
      const side = this.xPct <= followTarget.xPct ? -7.2 : 7.2;
      const desiredX = Math.max(10, Math.min(90, followTarget.xPct + side));
      const desiredY = Math.max(24, Math.min(88, followTarget.yPct + 1.5));
      const fdx = desiredX - this.xPct;
      const fdy = desiredY - this.yPct;
      const fdist = Math.hypot(fdx, fdy);
      const followSpeed = 15.0;
      this.offSchedulePos = true;
      if (fdist > 2.2) {
        const step = Math.min(fdist, followSpeed * dtSec);
        this.xPct += (fdx / fdist) * step;
        this.yPct += (fdy / fdist) * step;
        if (Math.abs(fdx) > 0.15) this.facing = fdx >= 0 ? 1 : -1;
        this.walkPhase = (nowMs / 1000) * 13;
        this.mode = 'walk';
      } else {
        this.facing = followTarget.xPct >= this.xPct ? 1 : -1;
        this.mode = 'beg_sit';
      }
      if (this.happyTimer > 0) this.happyTimer -= dtSec;
    } else if (bubbleSource && this.playTimer <= 0 && !override) {
      // Chase the ACTUAL drifting soap bubble coordinate and only leap when close underneath/beside it!
      const desiredX = Math.max(10, Math.min(90, bubbleSource.xPct));
      const desiredY = Math.max(24, Math.min(88, bubbleSource.yPct + 8.0));
      const bdx = desiredX - this.xPct;
      const bdy = desiredY - this.yPct;
      const bdist = Math.hypot(bdx, bdy);
      this.offSchedulePos = true;
      if (Math.abs(bdx) > 0.2) this.facing = bdx >= 0 ? 1 : -1;
      if (bdist > 5.8) {
        const step = Math.min(bdist, 21.0 * dtSec);
        this.xPct += (bdx / bdist) * step;
        this.yPct += (bdy / bdist) * step;
        this.walkPhase = (nowMs / 1000) * 15.5;
        this.mode = 'walk';
      } else {
        // Nudge slightly underneath the drifting bubble while leaping to pop it!
        this.xPct += bdx * Math.min(1, dtSec * 4.2);
        this.yPct += bdy * Math.min(1, dtSec * 4.2);
        this.mode = 'bubble';
      }
      if (this.happyTimer > 0) this.happyTimer -= dtSec;
    } else {
      if (override) {
        this.xPct = override.xPct;
        this.yPct = override.yPct;
        this.facing = override.facing;
        this.offSchedulePos = false;
        if (override.mode === 'walk') {
          this.walkPhase = (nowMs / 1000) * 13;
        }
        scheduledMode = override.mode;
      } else if (this.offSchedulePos) {
        const rdx = schedX - this.xPct;
        const rdy = schedY - this.yPct;
        const rdist = Math.hypot(rdx, rdy);
        const returnSpeed = 14.0;
        if (rdist > 1.0) {
          const step = Math.min(rdist, returnSpeed * dtSec);
          this.xPct += (rdx / rdist) * step;
          this.yPct += (rdy / rdist) * step;
          if (Math.abs(rdx) > 0.15) this.facing = rdx >= 0 ? 1 : -1;
          this.walkPhase = (nowMs / 1000) * 11.2;
          scheduledMode = 'walk';
        } else {
          this.xPct = schedX;
          this.yPct = schedY;
          this.facing = schedFacing;
          this.offSchedulePos = false;
          if (scheduledMode === 'walk') this.walkPhase = (slotElapsedMs / 1000) * 11.2;
        }
      } else {
        this.xPct = schedX;
        this.yPct = schedY;
        this.facing = schedFacing;
        if (scheduledMode === 'walk') this.walkPhase = (slotElapsedMs / 1000) * 11.2;
      }

      if (this.playTimer > 0 && this.playKind) {
        this.playTimer -= dtSec;
        this.mode = this.playKind;
      } else if (this.happyTimer > 0) {
        this.happyTimer -= dtSec;
        this.mode = 'happy';
      } else {
        this.playKind = null;
        this.eatFood = null;
        this.mode = scheduledMode;
      }
    }

    if (this.mode === 'sleep' && this.bubbleTimer <= 0) {
      const zzzSlot = Math.floor(nowMs / 2700);
      if (zzzSlot !== this.lastZzzSlot) {
        this.lastZzzSlot = zzzSlot;
        this.showBubble('Zzz…', 1.45);
      }
    }

    const px = (this.xPct / 100) * stageW;
    const py = (this.yPct / 100) * stageH;
    this.container.position.set(px, py);

    this.draw(timeSec, nowMs, hopY, squashX, squashY);

    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dtSec;
      const alpha = this.bubbleTimer < 0.35 ? this.bubbleTimer / 0.35 : 1;
      const floatY = -39 * this.scalePx + hopY - (1 - Math.min(1, this.bubbleTimer / 0.4)) * 3;
      this.bubbleText.position.set(0, floatY);
      this.bubbleText.alpha = alpha;

      const bw = Math.max(40, this.bubbleText.width + 16);
      const bh = 20;
      this.bubbleBg.clear();
      this.bubbleBg.alpha = alpha;
      this.bubbleBg
        .roundRect(-bw / 2, floatY - bh / 2, bw, bh, 10)
        .fill(0xf0f9ff)
        .stroke({ color: 0x0284c7, width: 1.5 });
      this.bubbleBg
        .moveTo(-4, floatY + bh / 2 - 1)
        .lineTo(0, floatY + bh / 2 + 5)
        .lineTo(4, floatY + bh / 2 - 1)
        .fill(0xf0f9ff);
      if (this.bubbleTimer <= 0) {
        this.bubbleBg.visible = false;
        this.bubbleText.visible = false;
      }
    }
  }

  private draw(
    timeSec: number,
    nowMs: number,
    hopY: number,
    squashX: number,
    squashY: number
  ): void {
    const g = this.g;
    g.clear();
    const s = this.scalePx;
    const dir = this.facing;
    const isWalk = this.mode === 'walk';
    const isSleep = this.mode === 'sleep';
    const isBegSit = this.mode === 'beg_sit';
    const isShake = this.mode === 'shake';
    const isSit = this.mode === 'sit' || isBegSit || isShake;
    const isHappy = this.mode === 'happy' || isShake;
    const isFrisbee = this.mode === 'frisbee';
    const isBall = this.mode === 'ball';
    const isEat = this.mode === 'eat';
    const isFight = this.mode === 'fight';
    const isBubble = this.mode === 'bubble';

    const breath = Math.sin(timeSec * (isSleep ? 2.2 : isBegSit ? 6.4 : 4.2)) * 0.9 * s;
    const walkBob = isWalk || isFrisbee ? -Math.abs(Math.sin(this.walkPhase)) * 2.8 * s : 0;
    const begBob = isBegSit ? -Math.abs(Math.sin(timeSec * 5.2)) * 1.4 * s : 0;
    const bubbleJumpWave = Math.abs(Math.sin(timeSec * 5.2));
    const bubbleJumpFrac = isBubble ? Math.pow(bubbleJumpWave, 0.78) : 0;
    const leapY = isBubble ? -bubbleJumpFrac * 27.5 * s : 0;
    const fightBounceY = isFight ? -Math.abs(Math.sin(timeSec * 15)) * 5.5 * s : 0;
    const tailFreq = isFight ? 20 : isHappy || isFrisbee || isBall || isBubble || isEat || isBegSit ? 15 : isSleep ? 1.4 : 7.5;
    const tailAmp = isFight ? 11.5 : isHappy || isFrisbee || isBall || isBubble || isEat || isBegSit ? 10 : isSleep ? 2 : 6.2;

    const blinkCycle = ((nowMs + 1300) % 3900 + 3900) % 3900;
    const isBlinking = blinkCycle > 3750;

    // Ground soft contact shadow (shrinks slightly when jumping high!)
    const shadowScale = isBubble ? Math.max(0.56, 1 - bubbleJumpFrac * 0.42) : 1;
    g.ellipse(0, 3.5 * s, (isSleep ? 20 : 18) * s * shadowScale, 5.8 * s * shadowScale).fill({
      color: 0x0f172a,
      alpha: 0.34 * shadowScale,
    });

    const COAT_BLACK = 0x1e293b;
    const COAT_CHARCOAL = 0x334155;
    const COAT_WHITE = 0xffffff;
    const OUTLINE = 0x0f172a;
    const TONGUE = 0xfb7185;
    const COLLAR = 0x0284c7;

    const baseY = hopY + walkBob + begBob + leapY + fightBounceY;
    g.scale.set(dir * squashX, squashY);
    g.rotation = isBubble ? -bubbleJumpFrac * 0.28 : 0;

    if (isSleep) {
      const sy = baseY - 4.5 * s + breath * 0.5;
      // Fluffy black-and-white tail curled smoothly along rump (above ground shadow)
      const sdTipX = 6 * s;
      const sdTipY = sy + 5.5 * s;
      g.moveTo(-10 * s, sy + 1 * s)
        .bezierCurveTo(-19 * s, sy + 3 * s, -14 * s, sy + 8.5 * s, sdTipX, sdTipY)
        .stroke({ color: OUTLINE, width: 7.2 * s, cap: 'round' });
      g.moveTo(-10 * s, sy + 1 * s)
        .bezierCurveTo(-19 * s, sy + 3 * s, -14 * s, sy + 8.5 * s, sdTipX, sdTipY)
        .stroke({ color: COAT_BLACK, width: 4.8 * s, cap: 'round' });
      g.circle(sdTipX, sdTipY, 2.8 * s).fill(COAT_WHITE);
      // Sleeping body
      g.ellipse(0, sy, 16.5 * s, 9.8 * s + breath * 0.3)
        .fill(COAT_BLACK)
        .stroke({ color: OUTLINE, width: 1.5 * s });
      // White shoulder & chest ruff
      g.ellipse(7 * s, sy + 2 * s, 8.2 * s, 6.5 * s).fill(COAT_WHITE);
      // Head tucked on front paws
      const hx = 10 * s;
      const hy = sy - 1.5 * s;
      g.ellipse(hx, hy, 9.2 * s, 8 * s)
        .fill(COAT_BLACK)
        .stroke({ color: OUTLINE, width: 1.5 * s });
      // Classic white blaze
      g.ellipse(hx + 2.5 * s, hy + 2.2 * s, 4.6 * s, 3.8 * s).fill(COAT_WHITE);
      g.poly([hx + 0.5 * s, hy - 6.5 * s, hx + 3.2 * s, hy - 6.5 * s, hx + 4 * s, hy + 1 * s, hx, hy + 1 * s]).fill(COAT_WHITE);
      // Semi-folded ears
      g.poly([hx - 7 * s, hy - 4 * s, hx - 9.5 * s, hy - 10 * s, hx - 2 * s, hy - 7.5 * s])
        .fill(COAT_BLACK)
        .stroke({ color: OUTLINE, width: 1.2 * s });
      g.poly([hx + 3 * s, hy - 7 * s, hx + 9.5 * s, hy - 10 * s, hx + 8 * s, hy - 3 * s])
        .fill(COAT_BLACK)
        .stroke({ color: OUTLINE, width: 1.2 * s });
      // Closed eyes & nose
      g.beginPath().arc(hx - 1.8 * s, hy + 0.2 * s, 1.8 * s, 0.2, Math.PI - 0.2).stroke({ color: COAT_WHITE, width: 1.3 * s });
      g.beginPath().arc(hx + 4 * s, hy + 0.2 * s, 1.8 * s, 0.2, Math.PI - 0.2).stroke({ color: OUTLINE, width: 1.3 * s });
      g.ellipse(hx + 3.5 * s, hy + 3.2 * s, 1.8 * s, 1.3 * s).fill(OUTLINE);
      return;
    }

    // --- 1. Fluffy Border Collie Tail (smooth natural feathered brush wag rooted inside hip) ---
    const tailBaseX = (isSit ? -8.2 : -11.5) * s;
    const tailBaseY = (isSit ? -6.5 : -11.0) * s + baseY;
    const wag = Math.sin(timeSec * tailFreq) * (tailAmp * 0.58) * s;
    const baseAngle =
      isHappy || isFrisbee || isBubble || isBegSit
        ? -2.12
        : isBall
          ? -2.35
          : isSit
            ? -2.55
            : -2.42;
    const tailAngle = baseAngle + wag * 0.055;
    const tailLen = (isSit ? 15.5 : 17.5) * s;
    const cpX = tailBaseX + Math.cos(tailAngle + 0.22) * tailLen * 0.58;
    const cpY = tailBaseY + Math.sin(tailAngle + 0.22) * tailLen * 0.58;
    const tailTipX = tailBaseX + Math.cos(tailAngle) * tailLen;
    const tailTipY = tailBaseY + Math.sin(tailAngle) * tailLen;
    g.moveTo(tailBaseX, tailBaseY)
      .quadraticCurveTo(cpX, cpY, tailTipX, tailTipY)
      .stroke({ color: OUTLINE, width: 7.8 * s, cap: 'round' });
    g.moveTo(tailBaseX, tailBaseY)
      .quadraticCurveTo(cpX, cpY, tailTipX, tailTipY)
      .stroke({ color: COAT_BLACK, width: 5.4 * s, cap: 'round' });
    g.circle(tailTipX, tailTipY, 2.9 * s).fill(COAT_WHITE);

    // --- 2. Back legs ---
    const strideA = isWalk || isFrisbee ? Math.sin(this.walkPhase || timeSec * 14) * 5 * s : 0;
    const strideB = isWalk || isFrisbee ? Math.sin((this.walkPhase || timeSec * 14) + Math.PI) * 5 * s : 0;
    if (!isSit) {
      if (isBubble) {
        // Extended hind legs pushing off skyward!
        const kick = bubbleJumpFrac * 5.2 * s;
        g.moveTo(-10 * s, -8 * s + baseY)
          .lineTo((-14.5 - kick * 0.55) * s, (1.5 + kick) * s + baseY)
          .stroke({ color: OUTLINE, width: 7.0 * s, cap: 'round' });
        g.moveTo(-10 * s, -8 * s + baseY)
          .lineTo((-14.5 - kick * 0.55) * s, (1.5 + kick) * s + baseY)
          .stroke({ color: COAT_WHITE, width: 4.5 * s, cap: 'round' });
        g.moveTo(-5.5 * s, -7.5 * s + baseY)
          .lineTo((-9 - kick * 0.4) * s, (2 + kick * 0.85) * s + baseY)
          .stroke({ color: OUTLINE, width: 7.0 * s, cap: 'round' });
        g.moveTo(-5.5 * s, -7.5 * s + baseY)
          .lineTo((-9 - kick * 0.4) * s, (2 + kick * 0.85) * s + baseY)
          .stroke({ color: COAT_WHITE, width: 4.5 * s, cap: 'round' });
      } else {
        g.roundRect((-11.5 + strideB) * s, -6 * s + baseY, 5.4 * s, 9 * s, 2.7 * s)
          .fill(COAT_WHITE)
          .stroke({ color: OUTLINE, width: 1.2 * s });
        g.roundRect((4.5 + strideA) * s, -6 * s + baseY, 5.4 * s, 9 * s, 2.7 * s)
          .fill(COAT_WHITE)
          .stroke({ color: OUTLINE, width: 1.2 * s });
      }
    }

    // --- 3. Body & Fluffy White Chest Ruff ---
    const bodyY = (isSit ? -11 : -10.5) * s + baseY + breath * 0.4;
    if (isSit) {
      g.ellipse(0, bodyY + 1 * s, 11.2 * s, 12.2 * s + breath * 0.2)
        .fill(COAT_BLACK)
        .stroke({ color: OUTLINE, width: 1.5 * s });
      // Fluffy white bib/chest ruff
      g.ellipse(4.2 * s, bodyY + 0.5 * s, 6.2 * s, 9 * s).fill(COAT_WHITE);
      g.ellipse(6.8 * s, bodyY + 2 * s, 3.5 * s, 6.2 * s).fill(COAT_WHITE);
    } else {
      g.ellipse(-1 * s, bodyY, 14.5 * s, 8.8 * s + breath * 0.25)
        .fill(COAT_BLACK)
        .stroke({ color: OUTLINE, width: 1.5 * s });
      // Subtle slate sheen on back
      g.ellipse(-3 * s, bodyY - 4.2 * s, 8.5 * s, 2.4 * s).fill(COAT_CHARCOAL);
      // White chest mane & belly
      g.ellipse(8.2 * s, bodyY + 1.5 * s, 6.5 * s, 7.2 * s).fill(COAT_WHITE);
      g.ellipse(0.5 * s, bodyY + 4.4 * s, 8.2 * s, 3.4 * s).fill(COAT_WHITE);
    }

    // --- 4. Front Legs (white socks) ---
    if (isShake) {
      // Planted back-front support paw
      g.roundRect(-1.5 * s, -3.2 * s + baseY, 5.2 * s, 6.8 * s, 2.5 * s)
        .fill(COAT_WHITE)
        .stroke({ color: OUTLINE, width: 1.2 * s });
      // Raised white paw waving gently forward for handshake!
      const wave = Math.sin(timeSec * 12) * 3.8 * s;
      const shStartX = 6.2 * s;
      const shStartY = -7.8 * s + baseY;
      const shEndX = 18.8 * s;
      const shEndY = (-12.5 + wave) * s + baseY;
      g.moveTo(shStartX, shStartY)
        .lineTo(shEndX, shEndY)
        .stroke({ color: OUTLINE, width: 7.4 * s, cap: 'round' });
      g.moveTo(shStartX, shStartY)
        .lineTo(shEndX, shEndY)
        .stroke({ color: COAT_WHITE, width: 4.9 * s, cap: 'round' });
      // Cute paw pad facing forward + golden shake sparkles!
      g.circle(shEndX + 1.0 * s, shEndY + 0.6 * s, 2.2 * s)
        .fill(COAT_WHITE)
        .stroke({ color: OUTLINE, width: 1.0 * s });
      g.circle(shEndX + 1.3 * s, shEndY + 0.8 * s, 1.15 * s).fill(TONGUE);
      const spA = 0.55 + Math.abs(Math.sin(timeSec * 10)) * 0.45;
      g.poly([
        shEndX + 5.5 * s, shEndY - 6.5 * s,
        shEndX + 6.4 * s, shEndY - 4.2 * s,
        shEndX + 8.7 * s, shEndY - 3.3 * s,
        shEndX + 6.4 * s, shEndY - 2.4 * s,
        shEndX + 5.5 * s, shEndY - 0.1 * s,
        shEndX + 4.6 * s, shEndY - 2.4 * s,
        shEndX + 2.3 * s, shEndY - 3.3 * s,
        shEndX + 4.6 * s, shEndY - 4.2 * s,
      ]).fill({ color: 0xfde047, alpha: spA });
      // Cute motion arc lines near paw
      g.beginPath()
        .arc(shEndX - 1 * s, shEndY, 6.2 * s, -0.75, 0.2)
        .stroke({ color: 0xfef08a, width: 1.3 * s, alpha: 0.75, cap: 'round' });
    } else if (isSit) {
      g.roundRect(-1.5 * s, -3.2 * s + baseY, 5.2 * s, 6.8 * s, 2.5 * s)
        .fill(COAT_WHITE)
        .stroke({ color: OUTLINE, width: 1.2 * s });
      g.roundRect(5.2 * s, -3.2 * s + baseY, 5.2 * s, 6.8 * s, 2.5 * s)
        .fill(COAT_WHITE)
        .stroke({ color: OUTLINE, width: 1.2 * s });
    } else if (isBubble) {
      // Both front paws outstretched forward & skyward grabbing at bubbles!
      const reach = bubbleJumpFrac;
      const pawSnap = Math.sin(timeSec * 19) * 2.5 * s * reach;
      const f1StartX = 7.5 * s;
      const f1StartY = -9.5 * s + baseY;
      const f1EndX = (13.5 + reach * 9.5) * s;
      const f1EndY = (-10 - reach * 12.5) * s + baseY + pawSnap;
      const f2StartX = 5 * s;
      const f2StartY = -8.2 * s + baseY;
      const f2EndX = (11.5 + reach * 8.2) * s;
      const f2EndY = (-8.5 - reach * 9.5) * s + baseY - pawSnap;
      // Upper arm outline + white sock
      g.moveTo(f2StartX, f2StartY)
        .lineTo(f2EndX, f2EndY)
        .stroke({ color: OUTLINE, width: 6.8 * s, cap: 'round' });
      g.moveTo(f2StartX, f2StartY)
        .lineTo(f2EndX, f2EndY)
        .stroke({ color: COAT_WHITE, width: 4.3 * s, cap: 'round' });
      g.moveTo(f1StartX, f1StartY)
        .lineTo(f1EndX, f1EndY)
        .stroke({ color: OUTLINE, width: 7.0 * s, cap: 'round' });
      g.moveTo(f1StartX, f1StartY)
        .lineTo(f1EndX, f1EndY)
        .stroke({ color: COAT_WHITE, width: 4.5 * s, cap: 'round' });
      // Cute spread pink toe pads reaching for the bubble
      g.circle(f1EndX + 0.6 * s, f1EndY + 0.5 * s, 1.4 * s).fill(TONGUE);
      g.circle(f2EndX + 0.5 * s, f2EndY + 0.5 * s, 1.3 * s).fill(TONGUE);
    } else {
      const pawLift = isBall ? -Math.abs(Math.sin(timeSec * 10)) * 4 * s : 0;
      g.roundRect((-6.5 + strideA) * s, -5.5 * s + baseY, 5.2 * s, 8.6 * s, 2.6 * s)
        .fill(COAT_WHITE)
        .stroke({ color: OUTLINE, width: 1.2 * s });
      g.roundRect((8 + strideB) * s, (-5.5 * s + baseY) + pawLift, 5.2 * s, 8.6 * s, 2.6 * s)
        .fill(COAT_WHITE)
        .stroke({ color: OUTLINE, width: 1.2 * s });
    }

    // --- 5. Head with classic Border Collie white blaze & semi-folded ears ---
    const eatMunchBob = isEat ? Math.abs(Math.sin(timeSec * 12)) * 5.6 * s : 0;
    const hx = (isSit ? 3 : isEat ? 11.5 : 9.5) * s;
    const hy = (isSit ? -22 : isEat ? -10.5 : -17) * s + baseY + breath * 0.5 + eatMunchBob;
    const earBounce = Math.sin(timeSec * (isHappy || isFrisbee || isEat || isFight || isBubble ? 13 : 4)) * (isEat || isFight ? 2.2 : 1.4) * s;

    // Back semi-folded ear
    g.poly([hx - 6.5 * s, hy - 5 * s, hx - 10.5 * s, hy - 12.5 * s + earBounce, hx - 3 * s, hy - 11.2 * s, hx - 1.2 * s, hy - 6.5 * s])
      .fill(COAT_BLACK)
      .stroke({ color: OUTLINE, width: 1.3 * s, join: 'round' });
    // Front semi-folded ear
    g.poly([hx + 1.5 * s, hy - 6.8 * s, hx + 4.8 * s, hy - 13.5 * s - earBounce, hx + 11.2 * s, hy - 11.2 * s, hx + 7.5 * s, hy - 4.2 * s])
      .fill(COAT_BLACK)
      .stroke({ color: OUTLINE, width: 1.3 * s, join: 'round' });

    // Round fluffy black head
    g.ellipse(hx, hy, 10.2 * s, 8.8 * s)
      .fill(COAT_BLACK)
      .stroke({ color: OUTLINE, width: 1.5 * s });
    // Classic white blaze stripe running up between eyes
    g.poly([
      hx - 0.2 * s, hy - 8.4 * s,
      hx + 3.2 * s, hy - 8.4 * s,
      hx + 4.8 * s, hy + 0.5 * s,
      hx - 1.8 * s, hy + 0.5 * s,
    ]).fill(COAT_WHITE);
    // White fluffy snout & cheeks
    g.ellipse(hx + 3.2 * s, hy + 3 * s, 6.8 * s, 4.5 * s).fill(COAT_WHITE);

    // Expressive eyes
    const eyeY = hy - 0.8 * s;
    if (isFight) {
      // Angry > < eyes
      g.moveTo(hx - 4.6 * s, eyeY - 1.8 * s).lineTo(hx - 1.4 * s, eyeY).lineTo(hx - 4.6 * s, eyeY + 1.8 * s)
        .stroke({ color: COAT_WHITE, width: 1.8 * s, cap: 'round', join: 'round' });
      g.moveTo(hx + 7.0 * s, eyeY - 1.8 * s).lineTo(hx + 3.8 * s, eyeY).lineTo(hx + 7.0 * s, eyeY + 1.8 * s)
        .stroke({ color: OUTLINE, width: 1.8 * s, cap: 'round', join: 'round' });
    } else if (isHappy || isEat) {
      g.beginPath().arc(hx - 2.6 * s, eyeY + 0.8 * s, 2.0 * s, Math.PI + 0.25, -0.25).stroke({ color: COAT_WHITE, width: 1.6 * s, cap: 'round' });
      g.beginPath().arc(hx + 4.8 * s, eyeY + 0.8 * s, 2.0 * s, Math.PI + 0.25, -0.25).stroke({ color: OUTLINE, width: 1.6 * s, cap: 'round' });
    } else if (isBlinking) {
      g.moveTo(hx - 4.2 * s, eyeY).lineTo(hx - 0.8 * s, eyeY).stroke({ color: COAT_WHITE, width: 1.5 * s });
      g.moveTo(hx + 3 * s, eyeY).lineTo(hx + 6.4 * s, eyeY).stroke({ color: OUTLINE, width: 1.5 * s });
    } else {
      g.circle(hx - 2.6 * s, eyeY, 2.1 * s).fill(0x0f172a).stroke({ color: 0xf8fafc, width: 0.7 * s });
      g.circle(hx + 4.8 * s, eyeY, 2.1 * s).fill(0x0f172a);
      g.circle(hx - 3.1 * s, eyeY - 0.6 * s, 0.75 * s).fill(0xffffff);
      g.circle(hx + 4.3 * s, eyeY - 0.6 * s, 0.75 * s).fill(0xffffff);
    }

    // Rosy cheeks when happy, waiting for treat, shaking hands, or eating
    if (isHappy || isFrisbee || isBall || isEat || isBegSit) {
      g.ellipse(hx - 3.6 * s, hy + 2.8 * s, 2 * s, 1.1 * s).fill({ color: 0xfb7185, alpha: 0.55 });
      g.ellipse(hx + 7.2 * s, hy + 2.8 * s, 2 * s, 1.1 * s).fill({ color: 0xfb7185, alpha: 0.55 });
    }
    if (isBegSit) {
      // Sparkling eager star glint beside the dog's head while waiting obediently for food!
      const spA = 0.55 + Math.abs(Math.sin(timeSec * 8)) * 0.45;
      const sx = hx + 11.5 * s;
      const sy = hy - 8.5 * s + Math.sin(timeSec * 5) * 1.5 * s;
      g.poly([
        sx, sy - 4.0 * s,
        sx + 1.0 * s, sy - 1.2 * s,
        sx + 3.8 * s, sy,
        sx + 1.0 * s, sy + 1.2 * s,
        sx, sy + 4.0 * s,
        sx - 1.0 * s, sy + 1.2 * s,
        sx - 3.8 * s, sy,
        sx - 1.0 * s, sy - 1.2 * s,
      ]).fill({ color: 0xfde047, alpha: spA });
    }

    // Big glossy black nose
    g.ellipse(hx + 4.5 * s, hy + 1.6 * s, 2.2 * s, 1.5 * s).fill(0x0f172a);
    g.ellipse(hx + 4.0 * s, hy + 1.1 * s, 0.7 * s, 0.4 * s).fill({ color: 0xffffff, alpha: 0.7 });

    // Mouth: snarling bark when fighting vs happy panting tongue
    if (isFight) {
      g.roundRect(hx + 1.2 * s, hy + 3.2 * s, 5.8 * s, 3.0 * s, 1.2 * s)
        .fill(0x9f123c)
        .stroke({ color: OUTLINE, width: 0.9 * s });
      // Tiny white teeth
      g.poly([hx + 2.0 * s, hy + 3.3 * s, hx + 2.8 * s, hy + 4.6 * s, hx + 3.6 * s, hy + 3.3 * s]).fill(0xffffff);
      g.poly([hx + 4.4 * s, hy + 3.3 * s, hx + 5.2 * s, hy + 4.6 * s, hx + 6.0 * s, hy + 3.3 * s]).fill(0xffffff);
    } else {
      const tongueDrop = Math.sin(timeSec * (isEat || isBegSit ? 15 : 12)) * 0.9 * s;
      g.roundRect(hx + 2.8 * s, hy + 3.4 * s, 3.4 * s, (isHappy || isFrisbee || isBall || isEat || isBegSit ? 4.8 : 3.2) * s + tongueDrop, 1.6 * s)
        .fill(TONGUE)
        .stroke({ color: 0xbe123c, width: 0.8 * s });
    }

    // Cute sky-blue collar with golden bone tag
    g.roundRect(hx - 4.2 * s, hy + 6.5 * s, 9.6 * s, 2.8 * s, 1.3 * s).fill(COLLAR);
    g.ellipse(hx + 4.4 * s, hy + 9.2 * s, 2.4 * s, 1.7 * s)
      .fill(0xfacc15)
      .stroke({ color: 0xb45309, width: 0.8 * s });

    // --- 6. Props for Frisbee / Ball / Eating / Fighting ---
    if (isFrisbee) {
      const fx = hx + 9.8 * s;
      const fy = hy + 3.0 * s + Math.sin(this.walkPhase) * 0.6 * s;
      g.ellipse(fx, fy, 9.6 * s, 3.1 * s)
        .fill(0xf43f5e)
        .stroke({ color: 0x9f1239, width: 1.3 * s });
      g.ellipse(fx, fy - 0.7 * s, 5.4 * s, 1.35 * s).fill(0xfef08a);
    } else if (isBubble) {
      // Target soap bubble floating ahead of the outstretched paws, popping at jump apex!
      const bFx = hx + (20 + Math.sin(timeSec * 5.2) * 3.5) * s;
      const bFy = hy - (10 + (1 - bubbleJumpFrac) * 8) * s;
      if (bubbleJumpFrac < 0.78) {
        const bR = (6.8 + Math.sin(timeSec * 9) * 0.5) * s;
        g.circle(bFx, bFy, bR)
          .fill({ color: 0xbae6fd, alpha: 0.42 })
          .stroke({ color: 0xe0f2fe, width: 1.5 * s, alpha: 0.92 });
        // Iridescent sheen arcs
        g.beginPath()
          .arc(bFx, bFy, bR * 0.72, Math.PI * 1.12, Math.PI * 1.55)
          .stroke({ color: 0xffffff, width: 1.4 * s, alpha: 0.95, cap: 'round' });
        g.beginPath()
          .arc(bFx, bFy, bR * 0.78, Math.PI * 0.15, Math.PI * 0.52)
          .stroke({ color: 0xf9a8d4, width: 1.1 * s, alpha: 0.75, cap: 'round' });
        g.circle(bFx - bR * 0.35, bFy - bR * 0.32, 1.3 * s).fill({ color: 0xffffff, alpha: 0.9 });
      } else {
        // Pop! Ring + droplets + celebratory mini sparkle burst
        const popT = Math.max(0, Math.min(1, (bubbleJumpFrac - 0.78) / 0.22));
        const popR = (6.5 + popT * 11) * s;
        g.circle(bFx, bFy, popR).stroke({
          color: 0xe0f2fe,
          width: 1.8 * s * (1 - popT * 0.5),
          alpha: (1 - popT) * 0.9,
        });
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * 2 * i) / 6 + 0.3;
          const dist = (6 + popT * 15) * s;
          g.circle(bFx + Math.cos(ang) * dist, bFy + Math.sin(ang) * dist, (2.2 - popT * 1.0) * s).fill({
            color: i % 2 === 0 ? 0xfef08a : 0x7dd3fc,
            alpha: (1 - popT) * 0.95,
          });
        }
      }
    } else if (isBall) {
      const bx = hx + (15 + Math.sin(timeSec * 4.5) * 7) * s;
      const by = (2 - Math.abs(Math.sin(timeSec * 8.5)) * 16) * s;
      g.circle(bx, by, 5.2 * s)
        .fill(0xa3e635)
        .stroke({ color: 0x3f6212, width: 1.3 * s });
      g.beginPath()
        .arc(bx - 1.5 * s, by, 3.8 * s, -0.7, 0.7)
        .stroke({ color: 0xffffff, width: 1.2 * s });
    } else if (isEat) {
      const progress = Math.max(0, Math.min(1, 1 - this.eatTimer / Math.max(0.1, this.eatDuration)));
      const remain = Math.max(0.12, 1 - progress * 0.86);
      const bx = 23 * s;
      const by = 2.8 * s;
      // Ground shadow
      g.ellipse(bx, by + 3.2 * s, 11.2 * s, 3.3 * s).fill({ color: 0x0f172a, alpha: 0.24 });
      // Sky-blue ceramic dog bowl
      g.ellipse(bx, by + 0.5 * s, 10.2 * s, 4.4 * s)
        .fill(0x0284c7)
        .stroke({ color: 0x0c4a6e, width: 1.3 * s });
      g.ellipse(bx, by - 2.1 * s, 9.0 * s, 3.1 * s)
        .fill(0xe0f2fe)
        .stroke({ color: 0x0369a1, width: 1.0 * s });
      if (this.eatFood === 'fresh_beef') {
        // Marbled red fresh beef steak shrinking as munched
        const rw = 6.8 * s * remain;
        const rh = 3.6 * s * remain;
        g.ellipse(bx, by - 3.2 * s, rw, rh)
          .fill(0xdc2626)
          .stroke({ color: 0x7f1d1d, width: 1.1 * s });
        if (progress < 0.75) {
          g.moveTo(bx - rw * 0.4, by - 4.0 * s)
            .lineTo(bx + rw * 0.4, by - 2.6 * s)
            .stroke({ color: 0xfecaca, width: 1.2 * s, cap: 'round' });
        }
      } else {
        // Classic cartoon white dog bone shrinking as gnawed!
        const bl = 7.4 * s * remain;
        const br = 2.1 * s * remain;
        const angle = Math.sin(timeSec * 14) * 0.14;
        const dxB = Math.cos(angle) * bl;
        const dyB = Math.sin(angle) * bl;
        const boneCy = by - 3.6 * s;
        g.moveTo(bx - dxB, boneCy - dyB)
          .lineTo(bx + dxB, boneCy + dyB)
          .stroke({ color: 0x78716c, width: 5.4 * s * remain, cap: 'round' });
        g.moveTo(bx - dxB, boneCy - dyB)
          .lineTo(bx + dxB, boneCy + dyB)
          .stroke({ color: 0xfafaf9, width: 3.4 * s * remain, cap: 'round' });
        g.circle(bx - dxB, boneCy - dyB - br * 0.55, br).fill(0xfafaf9).stroke({ color: 0x78716c, width: 0.9 * s });
        g.circle(bx - dxB, boneCy - dyB + br * 0.55, br).fill(0xfafaf9).stroke({ color: 0x78716c, width: 0.9 * s });
        g.circle(bx + dxB, boneCy + dyB - br * 0.55, br).fill(0xfafaf9).stroke({ color: 0x78716c, width: 0.9 * s });
        g.circle(bx + dxB, boneCy + dyB + br * 0.55, br).fill(0xfafaf9).stroke({ color: 0x78716c, width: 0.9 * s });
      }
      // Flying happy crumbs
      if (Math.sin(timeSec * 16) > 0.2) {
        g.circle(bx - 5 * s, by - 9 * s - Math.abs(Math.sin(timeSec * 12)) * 5 * s, 1.5 * s).fill(0xfde047);
      }
    }

    if (isFight) {
      drawAngerMark(g, hx - 7 * s, hy - 14.5 * s, s, timeSec);
    }
  }

  public destroy(): void {
    this.g.destroy();
    this.bubbleBg.destroy();
    this.bubbleText.destroy();
    this.container.destroy({ children: true });
  }
}
