import { Container, Graphics } from 'pixi.js';
import type { ChairDef } from '../../platform/roomGeometry';
import { createSpring, stepSpring } from './spring';

export type ChairVisualState = 'empty' | 'invite' | 'occupied' | 'mine';

interface ChairPalette {
  wood: number;
  rim: number;
  backPad: number;
  cushion: number;
  cushionShade: number;
  stitch: number;
  glowColor: number;
  glowAlpha: number;
}

const DEFAULT_PALETTES: Record<ChairVisualState, ChairPalette> = {
  mine: {
    wood: 0x065f46,
    rim: 0x047857,
    backPad: 0x34d399,
    cushion: 0x6ee7b7,
    cushionShade: 0x10b981,
    stitch: 0xd1fae5,
    glowColor: 0x10b981,
    glowAlpha: 0.34,
  },
  occupied: {
    wood: 0x78350f,
    rim: 0x92400e,
    backPad: 0xfbbf24,
    cushion: 0xfcd34d,
    cushionShade: 0xd97706,
    stitch: 0xfef3c7,
    glowColor: 0xf59e0b,
    glowAlpha: 0.22,
  },
  invite: {
    wood: 0x065f46,
    rim: 0x059669,
    backPad: 0x6ee7b7,
    cushion: 0xa7f3d0,
    cushionShade: 0x34d399,
    stitch: 0xecfdf5,
    glowColor: 0x34d399,
    glowAlpha: 0.24,
  },
  empty: {
    wood: 0x78350f,
    rim: 0xb45309,
    backPad: 0xfde68a,
    cushion: 0xfef3c7,
    cushionShade: 0xf59e0b,
    stitch: 0xd97706,
    glowColor: 0xf59e0b,
    glowAlpha: 0.0,
  },
};

const XMAS_PALETTES: Record<ChairVisualState, ChairPalette> = {
  mine: {
    wood: 0x14532d,
    rim: 0x166534,
    backPad: 0x22c55e,
    cushion: 0x86efac,
    cushionShade: 0x15803d,
    stitch: 0xdcfce7,
    glowColor: 0x22c55e,
    glowAlpha: 0.36,
  },
  occupied: {
    wood: 0x7f1d1d,
    rim: 0x991b1b,
    backPad: 0xf87171,
    cushion: 0xfecaca,
    cushionShade: 0xdc2626,
    stitch: 0xfef2f2,
    glowColor: 0xef4444,
    glowAlpha: 0.24,
  },
  invite: {
    wood: 0x14532d,
    rim: 0x15803d,
    backPad: 0x4ade80,
    cushion: 0xbbf7d0,
    cushionShade: 0x16a34a,
    stitch: 0xf0fdf4,
    glowColor: 0x22c55e,
    glowAlpha: 0.26,
  },
  empty: {
    wood: 0x7c2d12,
    rim: 0x9a3412,
    backPad: 0xfde68a,
    cushion: 0xfef3c7,
    cushionShade: 0xd97706,
    stitch: 0xfef9c3,
    glowColor: 0xf59e0b,
    glowAlpha: 0.0,
  },
};

/**
 * PixiJS v8 procedural sculpted lounge chair enhanced with coupled backrest recline
 * and seat-cushion compression spring physics.
 */
export class LoungeChairEntity {
  public readonly def: ChairDef;
  public readonly container = new Container();

  private readonly rotateGroup = new Container();
  private readonly bodyGroup = new Container();
  private readonly backrestGroup = new Container();
  private readonly cushionGroup = new Container();

  private readonly pulseRing = new Graphics();
  private readonly glowHalo = new Graphics();
  private readonly shadowG = new Graphics();
  private readonly backrestG = new Graphics();
  private readonly armrestsG = new Graphics();
  private readonly cushionG = new Graphics();

  private visualState: ChairVisualState = 'empty';
  private isXmas = false;
  private hovered = false;
  private pulseTime = 0;
  private pulseRingHasContent = false;

  // Coupled spring physics (impact recoil, backrest recline, hover scale)
  private readonly recoilY = createSpring(0);
  private readonly squash = createSpring(0);
  private readonly backrestRecline = createSpring(0);
  private readonly hoverScale = createSpring(1);

  public baseScale = 1;

  constructor(def: ChairDef) {
    this.def = def;

    this.container.addChild(this.pulseRing);
    this.container.addChild(this.rotateGroup);

    this.rotateGroup.addChild(this.glowHalo);
    this.rotateGroup.addChild(this.shadowG);
    this.rotateGroup.addChild(this.bodyGroup);

    // Draw order inside chair: backrest (outer), armrests, plush seat cushion
    this.bodyGroup.addChild(this.backrestGroup);
    this.backrestGroup.addChild(this.backrestG);
    this.bodyGroup.addChild(this.armrestsG);
    this.bodyGroup.addChild(this.cushionGroup);
    this.cushionGroup.addChild(this.cushionG);

    this.redrawGeometry();
  }

  public setHovered(hovered: boolean): void {
    if (this.hovered === hovered) return;
    this.hovered = hovered;
    this.hoverScale.target = hovered ? 1.1 : 1.0;
  }

  public setState(state: ChairVisualState, isXmas: boolean): void {
    if (this.visualState === state && this.isXmas === isXmas) return;
    const stateChanged = this.visualState !== state;
    this.visualState = state;
    this.isXmas = isXmas;
    if (stateChanged) {
      const isOccupied = state === 'occupied' || state === 'mine';
      this.backrestRecline.target = isOccupied ? -3.0 : 0;
      this.recoilY.target = isOccupied ? -1.2 : 0;
    }
    this.redrawGeometry();
  }

  /**
   * Called the exact moment a Crewmate plops into this chair.
   */
  public triggerSitImpact(strength = 1.0): void {
    this.recoilY.velocity -= 62 * strength;
    this.squash.velocity += 2.6 * strength;
    this.backrestRecline.velocity -= 48 * strength;
    this.backrestRecline.target = -3.2;
    this.recoilY.target = -1.2;
  }

  /**
   * Called when a Crewmate pushes off the chair to stand up.
   */
  public triggerStandRebound(): void {
    this.recoilY.velocity += 28;
    this.squash.velocity -= 1.2;
    this.backrestRecline.target = 0;
    this.backrestRecline.velocity += 30;
    this.recoilY.target = 0;
  }

  public setTransform(px: number, py: number, rotationRad: number, scale: number): void {
    this.container.position.set(px, py);
    this.rotateGroup.rotation = rotationRad;
    this.baseScale = scale;
  }

  public update(dt: number): void {
    const ry = stepSpring(this.recoilY, dt, 260, 15);
    const sq = stepSpring(this.squash, dt, 300, 14);
    const rec = stepSpring(this.backrestRecline, dt, 220, 13);
    const hs = stepSpring(this.hoverScale, dt, 360, 22);

    this.rotateGroup.scale.set(this.baseScale * hs);
    this.bodyGroup.y = ry;
    this.bodyGroup.scale.set(1 + sq * 0.14, 1 - sq * 0.12);

    // Backrest tilts & slides outward away from the central table on sit impact
    this.backrestGroup.y = rec;
    this.backrestGroup.scale.set(1 + Math.abs(rec) * 0.012, 1 + Math.max(0, -rec) * 0.018);

    // Subtle cushion compression
    this.cushionGroup.scale.set(1 + sq * 0.08, 1 - sq * 0.06);

    // Soft inviting pulse ring when chair invites local player to sit
    if (this.visualState === 'invite' || (this.hovered && this.visualState === 'empty')) {
      this.pulseRing.clear();
      this.pulseRingHasContent = true;
      this.pulseTime += dt;
      const cycle = (this.pulseTime * 0.55) % 1;
      const radius = (22 + cycle * 15) * this.baseScale;
      const alpha = (1 - cycle) * (this.hovered ? 0.65 : 0.45);
      this.pulseRing
        .circle(0, 0, radius)
        .stroke({ color: this.isXmas ? 0x22c55e : 0x34d399, width: 1.8 * this.baseScale, alpha });
    } else if (this.pulseRingHasContent) {
      this.pulseRing.clear();
      this.pulseRingHasContent = false;
      this.pulseTime = 0;
    }
  }

  private redrawGeometry(): void {
    const palettes = this.isXmas ? XMAS_PALETTES : DEFAULT_PALETTES;
    const p = palettes[this.visualState];
    const ox = -21;
    const oy = -24;

    this.glowHalo.clear();
    if (p.glowAlpha > 0) {
      this.glowHalo.circle(0, 0, 26).fill({ color: p.glowColor, alpha: p.glowAlpha * 0.45 });
      this.glowHalo.circle(0, 0, 21).fill({ color: p.glowColor, alpha: p.glowAlpha * 0.55 });
    }

    this.shadowG.clear();
    this.shadowG.ellipse(21 + ox, 26.5 + oy, 17, 16).fill({ color: 0x1c1917, alpha: 0.24 });

    this.backrestG.clear();
    this.backrestG
      .moveTo(5.5 + ox, 22 + oy)
      .bezierCurveTo(5.5 + ox, 11.2 + oy, 10.6 + ox, 2.2 + oy, 21 + ox, 2.2 + oy)
      .bezierCurveTo(31.4 + ox, 2.2 + oy, 36.5 + ox, 11.2 + oy, 36.5 + ox, 22 + oy)
      .lineTo(34.5 + ox, 26.5 + oy)
      .lineTo(7.5 + ox, 26.5 + oy)
      .closePath()
      .fill({ color: p.rim })
      .stroke({ color: p.wood, width: 2.2, join: 'round' });

    this.backrestG
      .moveTo(9 + ox, 20.5 + oy)
      .bezierCurveTo(9 + ox, 12.2 + oy, 13 + ox, 5.8 + oy, 21 + ox, 5.8 + oy)
      .bezierCurveTo(29 + ox, 5.8 + oy, 33 + ox, 12.2 + oy, 33 + ox, 20.5 + oy)
      .lineTo(33 + ox, 22 + oy)
      .lineTo(9 + ox, 22 + oy)
      .closePath()
      .fill({ color: p.backPad })
      .stroke({ color: p.wood, width: 1.5, join: 'round' });

    this.backrestG
      .roundRect(12.5 + ox, 6.8 + oy, 17, 5.2, 2.6)
      .fill({ color: p.cushion })
      .stroke({ color: p.wood, width: 1.3 });

    this.backrestG
      .moveTo(15.2 + ox, 8.7 + oy)
      .lineTo(26.8 + ox, 8.7 + oy)
      .stroke({ color: 0xffffff, width: 1.3, alpha: 0.7, cap: 'round' });

    this.backrestG
      .moveTo(16.5 + ox, 13.5 + oy)
      .lineTo(16.5 + ox, 19.6 + oy)
      .moveTo(21 + ox, 13 + oy)
      .lineTo(21 + ox, 19.6 + oy)
      .moveTo(25.5 + ox, 13.5 + oy)
      .lineTo(25.5 + ox, 19.6 + oy)
      .stroke({ color: p.stitch, width: 1.2, alpha: 0.85, cap: 'round' });

    this.armrestsG.clear();
    this.armrestsG
      .roundRect(3.8 + ox, 19.5 + oy, 5.6, 14.5, 2.8)
      .fill({ color: p.rim })
      .stroke({ color: p.wood, width: 1.8 });
    this.armrestsG
      .roundRect(32.6 + ox, 19.5 + oy, 5.6, 14.5, 2.8)
      .fill({ color: p.rim })
      .stroke({ color: p.wood, width: 1.8 });

    this.cushionG.clear();
    this.cushionG
      .roundRect(8.2 + ox, 18.2 + oy, 25.6, 21.5, 9.5)
      .fill({ color: p.cushion })
      .stroke({ color: p.wood, width: 1.9 });

    this.cushionG
      .roundRect(10.0 + ox, 31.6 + oy, 22.0, 7.2, 5.0)
      .fill({ color: p.cushionShade, alpha: 0.45 });

    this.cushionG
      .roundRect(11.6 + ox, 21.2 + oy, 18.8, 15.0, 6.6)
      .stroke({ color: p.stitch, width: 1.3, alpha: 0.85 });

    this.cushionG
      .circle(21 + ox, 28.6 + oy, 1.6)
      .fill({ color: p.wood, alpha: 0.32 });
  }
}
