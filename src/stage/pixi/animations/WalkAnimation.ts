import { buildWalkWaypoints } from '../../../platform/roomGeometry';
import { createSpring, lerp, stepSpring } from '../spring';
import type { CrewmateRigPose } from './types';

export type WalkMode = 'idle' | 'walking';

export interface WalkUpdateResult {
  xPct: number;
  yPct: number;
  arrived: boolean;
  footstepTriggered: boolean;
  stepDirX: number;
  stepDirY?: number;
  pose: CrewmateRigPose;
}

/**
 * Standalone PixiJS Walking & Idle Locomotion Animation Module.
 * Completely independent from chairs or room UI — can be reused across any mini-game
 * (lobby walking, dodgeball, tag, hide-and-seek, or isolated treadmill preview).
 */
export class WalkAnimation {
  public mode: WalkMode = 'idle';
  public facing: 'left' | 'right' = 'right';
  public walkCycle = 0;

  private waypoints: Array<{ x: number; y: number }> = [];
  private lastFootstepStep = 0;
  private idleTime = Math.random() * 10;

  private lookX = 0.8;
  private lookY = 0;
  private targetLookX = 0.8;
  private targetLookY = 0;

  // Springs for natural squash, body waddle, and secondary hat bounce
  public readonly scaleX = createSpring(1);
  public readonly scaleY = createSpring(1);
  public readonly leanRot = createSpring(0);
  public readonly hatOffsetY = createSpring(0);
  public readonly hatRot = createSpring(0);

  public setWaypoints(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    avoidTable = true
  ): void {
    this.waypoints = avoidTable
      ? buildWalkWaypoints(fromX, fromY, toX, toY)
      : [{ x: toX, y: toY }];
    this.mode = 'walking';
  }

  public getWaypoints(): ReadonlyArray<{ x: number; y: number }> {
    return this.waypoints;
  }

  public stop(): void {
    this.waypoints = [];
    this.mode = 'idle';
    this.scaleX.velocity += 1.4;
    this.scaleY.velocity -= 1.4;
  }

  public syncLook(lookX: number, lookY: number, facing: 'left' | 'right'): void {
    this.lookX = lookX;
    this.lookY = lookY;
    this.targetLookX = lookX;
    this.targetLookY = lookY;
    this.facing = facing;
  }

  public getCurrentLook(): { x: number; y: number } {
    return { x: this.lookX, y: this.lookY };
  }

  public clearWaypointsSilently(): void {
    this.waypoints = [];
    this.mode = 'idle';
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

  public pulseLandingSquash(): void {
    this.scaleX.value = 1.24;
    this.scaleX.velocity = 1.4;
    this.scaleY.value = 0.78;
    this.scaleY.velocity = -1.6;
    this.hatOffsetY.velocity += 55;
  }

  public pulseRecoil(aimingLeft: boolean): void {
    const pushDir = aimingLeft ? 1 : -1;
    this.facing = aimingLeft ? 'left' : 'right';
    this.scaleX.velocity += 2.6;
    this.scaleY.velocity -= 2.2;
    this.leanRot.velocity += pushDir * 5.2;
    this.hatOffsetY.velocity -= 32;
    this.hatRot.velocity += pushDir * 5.5;
  }

  /**
   * Advances waypoint-based walking (used in the 2.5D lounge or any arena map).
   */
  public updatePathWalk(
    dt: number,
    currentX: number,
    currentY: number,
    speedPctPerSec = 31,
    preserveMomentum = false
  ): WalkUpdateResult {
    this.idleTime += dt;
    let xPct = currentX;
    let yPct = currentY;
    let arrived = false;
    let footstepTriggered = false;
    let stepDirX = this.facing === 'right' ? 1 : -1;
    let stepDirY = 0;
    let moveSpeedMult = 1.0;

    if (this.mode === 'walking') {
      const target = this.waypoints[0];
      if (!target) {
        this.mode = 'idle';
        arrived = true;
      } else {
        const dx = target.x - xPct;
        const dy = target.y - yPct;
        const dist = Math.hypot(dx, dy);
        const isFinalWaypoint = this.waypoints.length === 1;
        // Soft ease-out only on the final floor arrival (keep full speed when hopping into a chair)
        if (!preserveMomentum && isFinalWaypoint && dist < 5.5) {
          moveSpeedMult = 0.42 + 0.58 * (dist / 5.5);
        }
        const step = speedPctPerSec * moveSpeedMult * dt;

        if (Math.abs(dx) > 0.25) {
          this.facing = dx >= 0 ? 'right' : 'left';
        }
        stepDirX = dx >= 0 ? 1 : -1;
        stepDirY = dist > 0.001 ? dy / dist : 0;
        this.targetLookX = this.facing === 'right' ? 0.85 : -0.85;
        this.targetLookY = Math.max(-0.35, Math.min(0.35, (dy / (dist || 1)) * 0.35));

        if (dist <= step) {
          xPct = target.x;
          yPct = target.y;
          this.waypoints.shift();
          if (this.waypoints.length === 0) {
            this.mode = 'idle';
            arrived = true;
            if (!preserveMomentum) {
              this.scaleX.velocity += 1.4;
              this.scaleY.velocity -= 1.4;
            }
          }
        } else {
          xPct += (dx / dist) * step;
          yPct += (dy / dist) * step;
        }

        const stepInfo = this.advanceWalkCycle(dt, moveSpeedMult);
        footstepTriggered = stepInfo.footstep;
      }
    } else {
      this.targetLookX = this.facing === 'right' ? 0.8 : -0.8;
      this.targetLookY = 0;
    }

    const pose = this.computePose(dt, this.mode === 'walking', moveSpeedMult);
    return { xPct, yPct, arrived, footstepTriggered, stepDirX, stepDirY, pose };
  }

  /**
   * Advances continuous in-place walking/running (used in isolated previews or treadmills).
   */
  public updateTreadmill(
    dt: number,
    isMoving: boolean,
    speedMultiplier = 1.0,
    facing: 'left' | 'right' = 'right'
  ): { footstepTriggered: boolean; pose: CrewmateRigPose } {
    this.idleTime += dt;
    this.facing = facing;
    this.mode = isMoving ? 'walking' : 'idle';
    this.targetLookX = facing === 'right' ? 0.86 : -0.86;
    this.targetLookY = 0;

    let footstepTriggered = false;
    if (isMoving) {
      footstepTriggered = this.advanceWalkCycle(dt, speedMultiplier).footstep;
    }
    const pose = this.computePose(dt, isMoving, speedMultiplier);
    return { footstepTriggered, pose };
  }

  private advanceWalkCycle(dt: number, speedMultiplier: number): { footstep: boolean } {
    this.walkCycle += dt * 15 * speedMultiplier;
    const stepIndex = Math.floor(this.walkCycle / Math.PI);
    if (stepIndex !== this.lastFootstepStep) {
      this.lastFootstepStep = stepIndex;
      this.hatOffsetY.velocity -= 14 * Math.min(1.5, speedMultiplier);
      return { footstep: true };
    }
    return { footstep: false };
  }

  private computePose(dt: number, isWalking: boolean, speedMultiplier: number): CrewmateRigPose {
    const lookLerp = Math.min(1, dt * 14);
    this.lookX = lerp(this.lookX, this.targetLookX, lookLerp);
    this.lookY = lerp(this.lookY, this.targetLookY, lookLerp);

    let jumpHeight = 0;
    if (isWalking) {
      const bounceAmp = 4.5 * Math.min(1.65, 0.75 + speedMultiplier * 0.35);
      jumpHeight = Math.abs(Math.sin(this.walkCycle)) * bounceAmp;
      this.scaleX.target = 1;
      this.scaleY.target = 1;
      this.leanRot.target = Math.sin(this.walkCycle) * 0.095 * Math.min(1.4, speedMultiplier);
    } else {
      const breathe = Math.sin(this.idleTime * 2.5);
      this.scaleX.target = 1 + breathe * 0.014;
      this.scaleY.target = 1 - breathe * 0.016;
      this.leanRot.target = 0;
    }

    const sx = stepSpring(this.scaleX, dt, 310, 15);
    const sy = stepSpring(this.scaleY, dt, 310, 15);
    const lean = stepSpring(this.leanRot, dt, 240, 15);
    const hy = stepSpring(this.hatOffsetY, dt, 190, 11);
    const hr = stepSpring(this.hatRot, dt, 180, 10);

    return {
      offsetX: 0,
      offsetY: 0,
      jumpHeight,
      scaleX: sx,
      scaleY: sy,
      rotation: lean,
      lookX: this.lookX,
      lookY: this.lookY,
      isSittingPosture: false,
      legMode: isWalking ? 'walking' : 'standing',
      walkCycle: this.walkCycle,
      idleTime: this.idleTime,
      hatOffsetY: hy * 0.55,
      hatRotation: hr * 0.18 + (isWalking ? Math.sin(this.walkCycle - 0.6) * 0.1 : 0),
      shadowAlpha: 0.32,
    };
  }
}
