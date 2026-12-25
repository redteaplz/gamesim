import { createSpring, easeInOutQuad, lerp, stepSpring } from '../spring';
import type { CrewmateRigPose } from './types';

export type SitPhase = 'none' | 'crouch' | 'hopping_in' | 'seated' | 'hopping_out';

export interface SitEvents {
  hopStarted?: boolean;
  landedOnChair?: boolean;
  finishedStandUp?: boolean;
}

export interface SitUpdateResult {
  xPct: number;
  yPct: number;
  phase: SitPhase;
  events: SitEvents;
  pose: CrewmateRigPose;
}

/**
 * Standalone PixiJS Chair-Sitting Animation Module.
 * Owns the complete chair lifecycle:
 *   crouch (anticipation) -> hopping_in (parabolic arc + aerial turn)
 *   -> seated (plush cushion squash, backrest lean, hat overlap bounce, cozy knee tap)
 *   -> hopping_out (push-off rebound hop)
 */
export class SitAnimation {
  public phase: SitPhase = 'none';
  public phaseTimer = 0;

  private startX = 0;
  private startY = 0;
  private targetX = 0;
  private targetY = 0;

  private lookX = 0;
  private lookY = 1;
  private targetLookX = 0;
  private targetLookY = 1;
  private idleTime = Math.random() * 10;

  // Springs for plush impact, backrest lean, seat nestle, and secondary hat motion
  public readonly scaleX = createSpring(1);
  public readonly scaleY = createSpring(1);
  public readonly leanRot = createSpring(0);
  public readonly seatOffsetX = createSpring(0);
  public readonly seatOffsetY = createSpring(0);
  public readonly hatOffsetY = createSpring(0);
  public readonly hatRot = createSpring(0);

  public isActive(): boolean {
    return this.phase !== 'none';
  }

  public startSitSequence(
    fromX: number,
    fromY: number,
    chairX: number,
    chairY: number,
    initialLookX: number,
    initialLookY: number
  ): void {
    this.phase = 'crouch';
    this.phaseTimer = 0;
    this.startX = fromX;
    this.startY = fromY;
    this.targetX = chairX;
    this.targetY = chairY;
    this.lookX = initialLookX;
    this.lookY = initialLookY;

    this.seatOffsetX.value = 0;
    this.seatOffsetX.target = 0;
    this.seatOffsetY.value = 0;
    this.seatOffsetY.target = 0;
    this.leanRot.value = 0;
    this.leanRot.target = 0;

    // Brief anticipation squash before launching
    this.scaleX.target = 1.15;
    this.scaleY.target = 0.83;
    this.hatOffsetY.velocity += 22;
  }

  /**
   * Immediately snaps into seated idle posture (for initial room population).
   */
  public snapSeated(chairX: number, chairY: number, lookDir: { x: number; y: number }): void {
    this.phase = 'seated';
    this.phaseTimer = 0;
    this.startX = chairX;
    this.startY = chairY;
    this.targetX = chairX;
    this.targetY = chairY;
    this.lookX = lookDir.x;
    this.lookY = lookDir.y;
    this.targetLookX = lookDir.x;
    this.targetLookY = lookDir.y;

    this.scaleX.value = 1.07;
    this.scaleX.target = 1.07;
    this.scaleY.value = 0.88 - lookDir.y * 0.03;
    this.scaleY.target = 0.88 - lookDir.y * 0.03;
    this.seatOffsetX.value = -lookDir.x * 2.4;
    this.seatOffsetX.target = -lookDir.x * 2.4;
    this.seatOffsetY.value = -lookDir.y * 2.2;
    this.seatOffsetY.target = -lookDir.y * 2.2;
    this.leanRot.value = (-lookDir.x * 7.5 * Math.PI) / 180;
    this.leanRot.target = (-lookDir.x * 7.5 * Math.PI) / 180;
  }

  /**
   * Begins the crisp push-off hop leaving the chair.
   */
  public startStandUp(fromX: number, fromY: number, toX: number, toY: number): void {
    this.phase = 'hopping_out';
    this.phaseTimer = 0;
    this.startX = fromX;
    this.startY = fromY;
    this.targetX = toX;
    this.targetY = toY;

    this.scaleX.velocity -= 2.4;
    this.scaleY.velocity += 3.2;
    this.hatOffsetY.velocity -= 38;
    this.seatOffsetX.target = 0;
    this.seatOffsetY.target = 0;
    this.leanRot.target = 0;
  }

  public reset(): void {
    this.phase = 'none';
    this.phaseTimer = 0;
  }

  /**
   * Smoothly tracks a moving chair's coordinates without resetting sit springs
   * (used during waiting-room <-> game-stage transition so characters stay glued to cushions).
   */
  public syncChairTarget(chairX: number, chairY: number): void {
    this.targetX = chairX;
    this.targetY = chairY;
  }

  public pulseAppearancePop(): void {
    this.scaleX.velocity += 2.2;
    this.scaleY.velocity -= 2.0;
  }

  public pulseHatDrop(): void {
    this.hatOffsetY.value = -10;
    this.hatOffsetY.velocity = 18;
    this.hatRot.velocity = (Math.random() > 0.5 ? 1 : -1) * 5;
  }

  public pulseRecoil(aimingLeft: boolean): void {
    const pushDir = aimingLeft ? 1 : -1;
    this.scaleX.velocity += 2.6;
    this.scaleY.velocity -= 2.2;
    this.leanRot.velocity += pushDir * 5.2;
    this.hatOffsetY.velocity -= 32;
    this.hatRot.velocity += pushDir * 5.5;
  }

  public getCurrentLook(): { x: number; y: number } {
    return { x: this.lookX, y: this.lookY };
  }

  public update(
    dt: number,
    currentX: number,
    currentY: number,
    seatLookDir: { x: number; y: number }
  ): SitUpdateResult {
    this.idleTime += dt;
    const events: SitEvents = {};
    let xPct = currentX;
    let yPct = currentY;
    let jumpHeight = 0;

    if (this.phase === 'crouch') {
      this.phaseTimer += dt;
      this.targetLookX = seatLookDir.x;
      this.targetLookY = seatLookDir.y;

      if (this.phaseTimer >= 0.045) {
        this.phase = 'hopping_in';
        this.phaseTimer = 0;
        this.scaleX.target = 0.86;
        this.scaleY.target = 1.18;
        this.scaleX.velocity -= 2.2;
        this.scaleY.velocity += 3.2;
        // Hat lags upward on launch (follow-through)
        this.hatOffsetY.velocity += 44;
        events.hopStarted = true;
      }
    } else if (this.phase === 'hopping_in') {
      const hopDuration = 0.28;
      this.phaseTimer += dt;
      const t = Math.min(1, this.phaseTimer / hopDuration);
      const eased = easeInOutQuad(t);
      const hopDist = Math.hypot(this.targetX - this.startX, this.targetY - this.startY);
      const peakHeight = Math.max(18, Math.min(27, hopDist * 3.8));

      xPct = lerp(this.startX, this.targetX, eased);
      yPct = lerp(this.startY, this.targetY, eased);
      jumpHeight = Math.sin(t * Math.PI) * peakHeight;

      this.targetLookX = seatLookDir.x;
      this.targetLookY = seatLookDir.y;
      this.leanRot.target = (-seatLookDir.x * 5.0 * Math.PI) / 180;

      if (t > 0.65) {
        this.scaleX.target = 0.94;
        this.scaleY.target = 1.08;
      }

      if (t >= 1) {
        this.phase = 'seated';
        this.phaseTimer = 0;
        xPct = this.targetX;
        yPct = this.targetY;
        jumpHeight = 0;

        // Plush seat impact: squash-and-stretch + backrest lean + delayed hat bounce
        this.scaleX.value = 1.25;
        this.scaleX.velocity = 1.6;
        this.scaleX.target = 1.07;

        this.scaleY.value = 0.73;
        this.scaleY.velocity = -1.9;
        this.scaleY.target = 0.88 - seatLookDir.y * 0.03;

        this.seatOffsetX.value = -seatLookDir.x * 4.5;
        this.seatOffsetX.velocity = -seatLookDir.x * 28;
        this.seatOffsetX.target = -seatLookDir.x * 2.4;

        this.seatOffsetY.value = 4.4;
        this.seatOffsetY.velocity = 20;
        this.seatOffsetY.target = -seatLookDir.y * 2.2;

        this.leanRot.value = (-seatLookDir.x * 13.5 * Math.PI) / 180;
        this.leanRot.target = (-seatLookDir.x * 7.5 * Math.PI) / 180;

        this.hatOffsetY.value = -5;
        this.hatOffsetY.velocity = 98;
        this.hatRot.velocity = -seatLookDir.x * 7.8;

        events.landedOnChair = true;
      }
    } else if (this.phase === 'seated') {
      this.phaseTimer += dt;
      xPct = this.targetX;
      yPct = this.targetY;
      this.targetLookX = seatLookDir.x;
      this.targetLookY = seatLookDir.y;

      const breathe = Math.sin(this.idleTime * 2.6);
      this.scaleX.target = 1.07 + breathe * 0.012;
      this.scaleY.target = 0.88 - seatLookDir.y * 0.03 - breathe * 0.015;
      this.seatOffsetX.target = -seatLookDir.x * 2.4;
      this.seatOffsetY.target = -seatLookDir.y * 2.2 + breathe * 0.55;
      this.leanRot.target =
        (-seatLookDir.x * 7.5 * Math.PI) / 180 + Math.sin(this.idleTime * 1.4) * 0.016;
    } else if (this.phase === 'hopping_out') {
      const duration = 0.22;
      this.phaseTimer += dt;
      const t = Math.min(1, this.phaseTimer / duration);
      const eased = easeInOutQuad(t);
      xPct = lerp(this.startX, this.targetX, eased);
      yPct = lerp(this.startY, this.targetY, eased);
      jumpHeight = Math.sin(t * Math.PI) * 16;
      this.scaleX.target = 0.94;
      this.scaleY.target = 1.08;

      if (t >= 1) {
        xPct = this.targetX;
        yPct = this.targetY;
        jumpHeight = 0;
        this.phase = 'none';
        events.finishedStandUp = true;
      }
    }

    const lookLerp = Math.min(1, dt * 14);
    this.lookX = lerp(this.lookX, this.targetLookX, lookLerp);
    this.lookY = lerp(this.lookY, this.targetLookY, lookLerp);

    const sx = stepSpring(this.scaleX, dt, 310, 15);
    const sy = stepSpring(this.scaleY, dt, 310, 15);
    const lean = stepSpring(this.leanRot, dt, 240, 15);
    const offX = stepSpring(this.seatOffsetX, dt, 260, 16);
    const offY = stepSpring(this.seatOffsetY, dt, 260, 16);
    const hy = stepSpring(this.hatOffsetY, dt, 190, 11);
    const hr = stepSpring(this.hatRot, dt, 180, 10);

    const isSittingPosture =
      this.phase === 'seated' || (this.phase === 'hopping_in' && this.phaseTimer > 0.14);
    const seatSinkY = isSittingPosture ? 2.2 : 0;

    return {
      xPct,
      yPct,
      phase: this.phase,
      events,
      pose: {
        offsetX: offX,
        offsetY: offY + seatSinkY,
        jumpHeight,
        scaleX: sx,
        scaleY: sy,
        rotation: lean,
        lookX: this.lookX,
        lookY: this.lookY,
        isSittingPosture,
        legMode: isSittingPosture ? 'seated' : 'standing',
        walkCycle: 0,
        idleTime: this.idleTime,
        hatOffsetY: hy * 0.55,
        hatRotation: hr * 0.18,
        shadowAlpha: this.phase === 'seated' ? 0.22 : 0.34,
      },
    };
  }
}
