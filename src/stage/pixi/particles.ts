import { Container, Graphics } from 'pixi.js';

export type ParticleKind =
  | 'dust'
  | 'sparkle'
  | 'snow'
  | 'steam'
  | 'note'
  | 'confetti'
  | 'soot'
  | 'ring'
  | 'laserSpark'
  | 'heart'
  | 'footprint'
  | 'pawPrint'
  | 'petal'
  | 'bubble'
  | 'bill';

interface Particle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  endSize: number;
  color: number;
  alpha: number;
  rotation: number;
  vRot: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  groundY: number | null;
  onGround: boolean;
  groundLife: number;
  g: Graphics;
}

const MAX_PARTICLES = 360;

/**
 * Lightweight pooled vector particle system rendered at 60fps inside PixiJS.
 * Zero allocations during emission once warmed up.
 */
export class ParticleSystem {
  public readonly container = new Container();
  private readonly pool: Particle[] = [];

  constructor() {
    this.container.label = 'particles';
    this.container.eventMode = 'none';
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const g = new Graphics();
      g.visible = false;
      this.container.addChild(g);
      this.pool.push({
        active: false,
        kind: 'dust',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 0,
        life: 0,
        maxLife: 1,
        size: 4,
        endSize: 0,
        color: 0xffffff,
        alpha: 1,
        rotation: 0,
        vRot: 0,
        swayAmp: 0,
        swayFreq: 0,
        phase: 0,
        groundY: null,
        onGround: false,
        groundLife: 0,
        g,
      });
    }
  }

  private acquire(): Particle | null {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) return this.pool[i];
    }
    return null;
  }

  public emit(opts: {
    kind: ParticleKind;
    x: number;
    y: number;
    vx?: number;
    vy?: number;
    gravity?: number;
    maxLife?: number;
    size?: number;
    endSize?: number;
    color?: number;
    alpha?: number;
    rotation?: number;
    vRot?: number;
    swayAmp?: number;
    swayFreq?: number;
    groundY?: number;
  }): void {
    const p = this.acquire();
    if (!p) return;
    p.active = true;
    p.kind = opts.kind;
    p.x = opts.x;
    p.y = opts.y;
    p.vx = opts.vx ?? 0;
    p.vy = opts.vy ?? 0;
    p.gravity = opts.gravity ?? 0;
    p.life = 0;
    p.maxLife = Math.max(0.05, opts.maxLife ?? 0.6);
    p.size = opts.size ?? 4;
    p.endSize = opts.endSize ?? 0;
    p.color = opts.color ?? 0xffffff;
    p.alpha = opts.alpha ?? 1;
    p.rotation = opts.rotation ?? 0;
    p.vRot = opts.vRot ?? 0;
    p.swayAmp = opts.swayAmp ?? 0;
    p.swayFreq = opts.swayFreq ?? 2;
    p.phase = Math.random() * Math.PI * 2;
    p.groundY = opts.groundY ?? null;
    p.onGround = false;
    p.groundLife = 0;

    const g = p.g;
    g.clear();
    switch (p.kind) {
      case 'dust':
        g.circle(0, 0, 1).fill({ color: p.color, alpha: 1 });
        break;
      case 'snow':
        g.circle(0, 0, 1).fill({ color: 0xffffff, alpha: 1 });
        break;
      case 'steam':
        g.circle(0, 0, 1).fill({ color: p.color, alpha: 0.75 });
        break;
      case 'soot':
        g.circle(0, 0, 1).fill({ color: p.color, alpha: 0.85 });
        break;
      case 'sparkle':
        // Crisp 4-point star sparkle
        g.moveTo(0, -1.6)
          .lineTo(0.45, -0.45)
          .lineTo(1.6, 0)
          .lineTo(0.45, 0.45)
          .lineTo(0, 1.6)
          .lineTo(-0.45, 0.45)
          .lineTo(-1.6, 0)
          .lineTo(-0.45, -0.45)
          .closePath()
          .fill({ color: p.color, alpha: 1 });
        break;
      case 'confetti':
        g.roundRect(-1.1, -0.65, 2.2, 1.3, 0.3).fill({ color: p.color, alpha: 1 });
        break;
      case 'note':
        g.ellipse(-0.25, 0.35, 0.55, 0.4).fill({ color: p.color });
        g.rect(0.2, -1.1, 0.22, 1.45).fill({ color: p.color });
        g.rect(0.2, -1.1, 0.7, 0.3).fill({ color: p.color });
        break;
      case 'heart':
        g.moveTo(0, 0.8)
          .bezierCurveTo(-1.3, -0.1, -1.1, -1.2, 0, -0.45)
          .bezierCurveTo(1.1, -1.2, 1.3, -0.1, 0, 0.8)
          .closePath()
          .fill({ color: p.color });
        break;
      case 'laserSpark':
        g.roundRect(-1.4, -0.35, 2.8, 0.7, 0.25).fill({ color: p.color });
        break;
      case 'ring':
        g.ellipse(0, 0, 1, 0.48).stroke({ color: p.color, width: 0.16, alpha: 1 });
        break;
      case 'footprint':
        // Soft dual oval winter bootprint on the floor
        g.ellipse(0, 0, 0.72, 0.42).fill({ color: p.color, alpha: 0.9 });
        g.ellipse(0.95, 0, 0.38, 0.3).fill({ color: p.color, alpha: 0.7 });
        break;
      case 'pawPrint':
        // Adorable tiny cat paw pad + 3 toes
        g.ellipse(0, 0.32, 0.56, 0.42).fill({ color: p.color, alpha: 0.95 });
        g.circle(-0.56, -0.34, 0.24).fill({ color: p.color, alpha: 0.95 });
        g.circle(0, -0.58, 0.26).fill({ color: p.color, alpha: 0.95 });
        g.circle(0.56, -0.34, 0.24).fill({ color: p.color, alpha: 0.95 });
        break;
      case 'petal':
        // Soft notched sakura / flower petal
        g.moveTo(0, -1.0)
          .bezierCurveTo(0.95, -0.8, 1.0, 0.55, 0, 0.95)
          .bezierCurveTo(-1.0, 0.55, -0.95, -0.8, 0, -1.0)
          .closePath()
          .fill({ color: p.color, alpha: 0.95 });
        break;
      case 'bubble':
        // Glossy iridescent soap bubble with soft highlight
        g.circle(0, 0, 1)
          .fill({ color: p.color, alpha: 0.22 })
          .stroke({ color: p.color, width: 0.16, alpha: 0.9 });
        g.circle(-0.34, -0.34, 0.24).fill({ color: 0xffffff, alpha: 0.88 });
        break;
      case 'bill':
        // Crisp fluttering banknote (鈔票) with dark rim, center oval medallion, and security lines
        g.roundRect(-1.45, -0.82, 2.9, 1.64, 0.2)
          .fill({ color: p.color, alpha: 0.98 })
          .stroke({ color: p.color === 0xfbbf24 ? 0x92400e : 0x14532d, width: 0.18, alpha: 0.92 });
        g.roundRect(-1.18, -0.58, 2.36, 1.16, 0.12)
          .stroke({ color: 0xfefce8, width: 0.1, alpha: 0.65 });
        g.ellipse(0, 0, 0.42, 0.5)
          .fill({ color: p.color === 0xfbbf24 ? 0xfef3c7 : 0xbbf7d0, alpha: 0.95 });
        g.rect(-0.1, -0.28, 0.2, 0.56).fill({ color: p.color === 0xfbbf24 ? 0x92400e : 0x15803d, alpha: 0.8 });
        g.rect(-0.98, -0.1, 0.4, 0.2).fill({ color: 0xfefce8, alpha: 0.75 });
        g.rect(0.58, -0.1, 0.4, 0.2).fill({ color: 0xfefce8, alpha: 0.75 });
        break;
    }

    g.visible = true;
    g.position.set(p.x, p.y);
    g.scale.set(p.size);
    g.rotation = p.rotation;
    g.alpha = p.alpha;
  }

  public emitLandingBurst(x: number, y: number, scale = 1): void {
    // Dual expanding dust rings
    this.emit({
      kind: 'ring',
      x,
      y,
      size: 6 * scale,
      endSize: 30 * scale,
      maxLife: 0.46,
      color: 0xa89279,
      alpha: 0.7,
    });
    this.emit({
      kind: 'ring',
      x,
      y,
      size: 4 * scale,
      endSize: 44 * scale,
      maxLife: 0.62,
      color: 0xffffff,
      alpha: 0.55,
    });
    // Scattered soft dust puffs
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.4;
      const spd = (24 + Math.random() * 28) * scale;
      this.emit({
        kind: 'dust',
        x: x + Math.cos(ang) * 4 * scale,
        y: y + Math.sin(ang) * 2 * scale,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.4 - 8 * scale,
        gravity: 35,
        size: (4.5 + Math.random() * 3) * scale,
        endSize: 0.5,
        maxLife: 0.38 + Math.random() * 0.2,
        color: i % 2 === 0 ? 0xf5efe6 : 0xd6c2ae,
        alpha: 0.75,
      });
    }
  }

  public emitFootstep(x: number, y: number, dirX: number): void {
    this.emit({
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 3,
      vx: -dirX * (8 + Math.random() * 12) + (Math.random() - 0.5) * 8,
      vy: -6 - Math.random() * 8,
      size: 2.8 + Math.random() * 2,
      endSize: 0.4,
      maxLife: 0.32 + Math.random() * 0.14,
      color: 0xe6dac9,
      alpha: 0.6,
    });
  }

  public emitGiftConfettiBurst(x: number, y: number, palette: number[]): void {
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
      const spd = 45 + Math.random() * 75;
      this.emit({
        kind: i % 3 === 0 ? 'sparkle' : 'confetti',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        gravity: 120,
        size: 3.5 + Math.random() * 2.5,
        endSize: 0.5,
        maxLife: 0.65 + Math.random() * 0.4,
        color: palette[i % palette.length],
        alpha: 1,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  public emitImpactSparks(x: number, y: number, color = 0xfef08a): void {
    this.emit({
      kind: 'ring',
      x,
      y,
      size: 6,
      endSize: 42,
      maxLife: 0.38,
      color: 0xf43f5e,
      alpha: 0.9,
    });
    for (let i = 0; i < 14; i++) {
      const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.25;
      const spd = 65 + Math.random() * 95;
      this.emit({
        kind: i % 2 === 0 ? 'laserSpark' : 'sparkle',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3.8 + Math.random() * 2.8,
        endSize: 0.3,
        maxLife: 0.28 + Math.random() * 0.2,
        color: i % 3 === 0 ? 0xfb7185 : color,
        rotation: ang,
        alpha: 1,
      });
    }
  }

  public emitFireworkBurst(
    x: number,
    y: number,
    palette: number[] = [0xfacc15, 0xf43f5e, 0xfb923c, 0x38bdf8, 0xf0abfc, 0xffffff],
    opts?: { scale?: number; count?: number; doubleRing?: boolean }
  ): void {
    const scale = opts?.scale ?? 1;
    const count = opts?.count ?? 28;
    const doubleRing = opts?.doubleRing ?? false;

    // Expanding shock ring(s)
    this.emit({
      kind: 'ring',
      x,
      y,
      size: 6 * scale,
      endSize: 66 * scale,
      maxLife: 0.58,
      color: palette[0],
      alpha: 0.9,
    });
    if (doubleRing) {
      this.emit({
        kind: 'ring',
        x,
        y,
        size: 4 * scale,
        endSize: 94 * scale,
        maxLife: 0.72,
        color: palette[1 % palette.length],
        alpha: 0.65,
      });
    }

    // Outer chrysanthemum / willow streamer ring
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
      const spd = (72 + Math.random() * 115) * scale;
      this.emit({
        kind: i % 3 === 0 ? 'sparkle' : i % 3 === 1 ? 'confetti' : 'laserSpark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14 * scale,
        gravity: 92,
        size: (3.6 + Math.random() * 2.8) * Math.min(1.25, scale),
        endSize: 0.2,
        maxLife: (0.8 + Math.random() * 0.52) * Math.min(1.25, scale),
        color: palette[i % palette.length],
        rotation: ang,
        vRot: (Math.random() - 0.5) * 9,
        alpha: 1,
      });
    }

    // Optional inner glittering core burst for grand countdown finale
    if (doubleRing) {
      const inner = Math.round(count * 0.55);
      for (let i = 0; i < inner; i++) {
        const ang = (Math.PI * 2 * i) / inner + 0.15;
        const spd = (38 + Math.random() * 44) * scale;
        this.emit({
          kind: 'sparkle',
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 6,
          gravity: 48,
          size: 3.2 + Math.random() * 2.0,
          endSize: 0.2,
          maxLife: 0.95 + Math.random() * 0.35,
          color: 0xffffff,
          alpha: 0.98,
        });
      }
    }
  }

  public emitCheersBurst(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const spd = 35 + Math.random() * 55;
      this.emit({
        kind: i % 2 === 0 ? 'sparkle' : 'dust',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 15,
        gravity: 55,
        size: 2.8 + Math.random() * 2,
        endSize: 0.4,
        maxLife: 0.5 + Math.random() * 0.25,
        color: i % 2 === 0 ? 0xfef08a : 0xfbbf24,
        alpha: 0.95,
      });
    }
  }

  public emitConfettiRain(stageW: number, stageH: number, count = 58): void {
    const palette = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x34d399, 0xa855f7, 0xfb923c, 0xfda4af, 0xffffff];
    for (let i = 0; i < count; i++) {
      const isSparkle = i % 6 === 0;
      this.emit({
        kind: isSparkle ? 'sparkle' : i % 5 === 0 ? 'petal' : 'confetti',
        x: Math.random() * stageW,
        y: -15 - Math.random() * (stageH * 0.35),
        vx: (Math.random() - 0.5) * 42,
        vy: 58 + Math.random() * 75,
        gravity: 16,
        size: isSparkle ? 3.2 + Math.random() * 2.2 : 4.2 + Math.random() * 2.8,
        endSize: isSparkle ? 0.5 : 3.2,
        maxLife: 2.4 + Math.random() * 1.4,
        color: palette[i % palette.length],
        alpha: 0.95,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 7,
        swayAmp: 14 + Math.random() * 18,
        swayFreq: 2.4 + Math.random() * 2,
      });
    }
  }

  public emitMoneyRain(stageW: number, stageH: number, count = 64): void {
    const billPalette = [0x22c55e, 0x16a34a, 0x4ade80, 0xfbbf24];
    for (let i = 0; i < count; i++) {
      const isSparkle = i % 5 === 0;
      const isGoldBill = i % 4 === 0;
      // Stratified horizontal distribution so bills evenly cover the entire width
      const bandX = ((i + Math.random()) / count) * stageW;
      const groundY = stageH * (0.78 + Math.random() * 0.24);
      this.emit({
        kind: isSparkle ? 'sparkle' : 'bill',
        x: bandX,
        y: -24 - Math.random() * (stageH * 0.55),
        vx: (Math.random() - 0.5) * 44,
        vy: isSparkle ? 70 + Math.random() * 58 : 86 + Math.random() * 76,
        gravity: isSparkle ? 14 : 24,
        size: isSparkle ? 4.0 + Math.random() * 2.4 : 6.8 + Math.random() * 2.8,
        endSize: isSparkle ? 0.6 : 5.8,
        maxLife: 3.0 + Math.random() * 1.6,
        color: isSparkle ? 0xfde047 : isGoldBill ? 0xfbbf24 : billPalette[i % 3],
        alpha: 0.98,
        rotation: (Math.random() - 0.5) * 1.4,
        vRot: (Math.random() - 0.5) * 4.4,
        swayAmp: 24 + Math.random() * 28,
        swayFreq: 2.0 + Math.random() * 1.9,
        groundY: isSparkle ? undefined : groundY,
      });
    }
  }

  public emitSnowFootprint(x: number, y: number, angleRad: number, isWinter: boolean): void {
    this.emit({
      kind: isWinter ? 'footprint' : 'dust',
      x,
      y: y + 2,
      size: isWinter ? 5.2 : 4.0,
      endSize: isWinter ? 4.8 : 1.5,
      maxLife: isWinter ? 2.4 : 1.1,
      color: isWinter ? 0xe0f2fe : 0xd6c2ae,
      alpha: isWinter ? 0.52 : 0.42,
      rotation: angleRad,
    });
    if (isWinter && Math.random() < 0.35) {
      this.emit({
        kind: 'sparkle',
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 4,
        vy: -12,
        size: 2.4,
        endSize: 0.3,
        maxLife: 0.55,
        color: 0xffffff,
        alpha: 0.75,
      });
    }
  }

  public emitStardustTrail(x: number, y: number): void {
    const colors = [0xfef08a, 0xfacc15, 0xe0f2fe, 0xffffff];
    for (let i = 0; i < 2; i++) {
      this.emit({
        kind: 'sparkle',
        x: x + (Math.random() - 0.5) * 14,
        y: y - Math.random() * 8,
        vx: (Math.random() - 0.5) * 18,
        vy: -10 - Math.random() * 14,
        size: 2.6 + Math.random() * 2.2,
        endSize: 0.2,
        maxLife: 0.75 + Math.random() * 0.45,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 0.9,
        vRot: (Math.random() - 0.5) * 5,
      });
    }
  }

  public emitPawPrint(x: number, y: number, angleRad: number): void {
    this.emit({
      kind: 'pawPrint',
      x,
      y: y + 2,
      size: 6.2,
      endSize: 5.8,
      maxLife: 2.5,
      color: 0xf9a8d4,
      alpha: 0.68,
      rotation: angleRad + Math.PI / 2,
    });
  }

  public emitPetalTrail(x: number, y: number): void {
    const colors = [0xf9a8d4, 0xfbcfe8, 0xfda4af, 0xfef08a];
    this.emit({
      kind: 'petal',
      x: x + (Math.random() - 0.5) * 12,
      y: y - 4 - Math.random() * 10,
      vx: (Math.random() - 0.5) * 24,
      vy: 12 + Math.random() * 14,
      gravity: 8,
      size: 3.8 + Math.random() * 2.2,
      endSize: 2.4,
      maxLife: 1.4 + Math.random() * 0.7,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 0.9,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 5,
      swayAmp: 8 + Math.random() * 6,
      swayFreq: 3.2,
    });
  }

  public emitBubble(x: number, y: number, faceSign: number): void {
    const colors = [0xbae6fd, 0xfbcfe8, 0xddd6fe, 0xfef08a, 0xa7f3d0];
    this.emit({
      kind: 'bubble',
      x,
      y,
      vx: faceSign * (24 + Math.random() * 28) + (Math.random() - 0.5) * 14,
      vy: -22 - Math.random() * 24,
      gravity: -8,
      size: 4 + Math.random() * 3.8,
      endSize: 6.5 + Math.random() * 4.5,
      maxLife: 1.8 + Math.random() * 0.9,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 0.92,
      swayAmp: 7 + Math.random() * 6,
      swayFreq: 2.2 + Math.random() * 1.4,
    });
  }

  public emitFlowerShower(x: number, y: number, count = 26, groundY?: number): void {
    const colors = [0xf9a8d4, 0xfbcfe8, 0xfda4af, 0xfb7185, 0xfef08a, 0xfed7aa, 0xffffff];
    const resolvedGroundY = groundY ?? y + 60;
    for (let i = 0; i < count; i++) {
      const isSparkle = i % 6 === 0;
      const spreadX = (Math.random() - 0.5) * 16;
      const upVel = 128 + Math.random() * 58;
      this.emit({
        kind: isSparkle ? 'sparkle' : 'petal',
        x: x + spreadX,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 44,
        vy: -upVel,
        gravity: isSparkle ? 140 : 155,
        size: isSparkle ? 2.8 + Math.random() * 1.6 : 4.2 + Math.random() * 2.2,
        endSize: isSparkle ? 1.8 : 3.6,
        maxLife: 4.5,
        color: colors[i % colors.length],
        alpha: 0.96,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 5.2,
        swayAmp: 6 + Math.random() * 6,
        swayFreq: 2.8 + Math.random() * 1.6,
        groundY: resolvedGroundY + (Math.random() - 0.5) * 8,
      });
    }
  }

  public update(dtSec: number): void {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.onGround) {
        p.groundLife += dt;
        const gFade = 1 - p.groundLife / 0.45;
        if (gFade <= 0) {
          p.active = false;
          p.g.visible = false;
          continue;
        }
        p.g.alpha = Math.max(0, p.alpha * gFade);
        continue;
      }
      if (p.life >= p.maxLife) {
        p.active = false;
        p.g.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      p.vy += p.gravity * dt;
      // Gentle air drag on falling petals so descent feels soft & fluttering
      if (p.groundY !== null && p.vy > 48) {
        p.vy = 48 + (p.vy - 48) * Math.exp(-dt * 4);
      }
      if (p.groundY !== null) {
        p.vx *= Math.exp(-dt * 0.7);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;

      if (p.groundY !== null && p.vy > 0 && p.y >= p.groundY) {
        p.y = p.groundY;
        p.onGround = true;
        p.groundLife = 0;
        const swayX =
          p.swayAmp > 0 ? Math.sin(p.life * p.swayFreq + p.phase) * p.swayAmp : 0;
        p.g.position.set(p.x + swayX, p.y);
        continue;
      }

      const swayX =
        p.swayAmp > 0 ? Math.sin(p.life * p.swayFreq + p.phase) * p.swayAmp : 0;
      const s = p.size + (p.endSize - p.size) * easeOut;

      p.g.position.set(p.x + swayX, p.y);
      p.g.scale.set(Math.max(0.01, s));
      p.g.rotation = p.rotation;
      // Smooth fade in for ambient snow/steam, fade out near end (grounded petals stay bright until landing!)
      const fadeIn =
        p.kind === 'snow' || p.kind === 'steam' ? Math.min(1, t * 5) : 1;
      const fadeOut =
        p.groundY !== null
          ? 1
          : p.kind === 'ring'
            ? Math.pow(1 - t, 1.5)
            : 1 - Math.pow(t, 1.8);
      p.g.alpha = Math.max(0, p.alpha * fadeIn * fadeOut);
    }
  }

  public findNearestActiveBubble(
    x: number,
    y: number,
    maxDist: number
  ): { x: number; y: number } | null {
    let bestDist = maxDist;
    let best: { x: number; y: number } | null = null;
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active || p.kind !== 'bubble' || p.onGround) continue;
      // Ignore bubbles that are already fading out at the very end of life
      if (p.life / p.maxLife > 0.88) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: p.x, y: p.y };
      }
    }
    return best;
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
