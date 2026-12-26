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
  | 'heart';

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
  g: Graphics;
}

const MAX_PARTICLES = 260;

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
    palette: number[] = [0xfacc15, 0xf43f5e, 0xfb923c, 0x38bdf8, 0xf0abfc, 0xffffff]
  ): void {
    // Expanding shock ring
    this.emit({
      kind: 'ring',
      x,
      y,
      size: 6,
      endSize: 58,
      maxLife: 0.52,
      color: palette[0],
      alpha: 0.85,
    });
    const count = 26;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
      const spd = 65 + Math.random() * 115;
      this.emit({
        kind: i % 3 === 0 ? 'sparkle' : i % 3 === 1 ? 'confetti' : 'laserSpark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        gravity: 95,
        size: 3.4 + Math.random() * 2.6,
        endSize: 0.25,
        maxLife: 0.72 + Math.random() * 0.45,
        color: palette[i % palette.length],
        rotation: ang,
        vRot: (Math.random() - 0.5) * 8,
        alpha: 1,
      });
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

  public update(dtSec: number): void {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.g.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;

      const swayX =
        p.swayAmp > 0 ? Math.sin(p.life * p.swayFreq + p.phase) * p.swayAmp : 0;
      const s = p.size + (p.endSize - p.size) * easeOut;

      p.g.position.set(p.x + swayX, p.y);
      p.g.scale.set(Math.max(0.01, s));
      p.g.rotation = p.rotation;
      // Smooth fade in for ambient snow/steam, fade out near end
      const fadeIn =
        p.kind === 'snow' || p.kind === 'steam' ? Math.min(1, t * 5) : 1;
      const fadeOut =
        p.kind === 'ring' ? Math.pow(1 - t, 1.5) : 1 - Math.pow(t, 1.8);
      p.g.alpha = Math.max(0, p.alpha * fadeIn * fadeOut);
    }
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
