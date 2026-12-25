import { Container, Graphics } from 'pixi.js';
import type { AppThemeId } from '../../platform/theme';

/**
 * Draws the warm checkerboard tile floor, subtle vignette, and cozy central rug.
 */
export function drawRoomFloor(
  g: Graphics,
  w: number,
  h: number,
  isPlayingStage: boolean,
  theme: AppThemeId
): void {
  const isXmas = theme === 'christmas';
  g.clear();

  // Floor base
  g.rect(0, 0, w, h).fill(isXmas ? 0xf4efe7 : 0xf7efe6);

  // Crisp subtle tile grid
  const step = Math.max(26, Math.min(36, Math.round(w * 0.036)));
  const lineCol = isXmas ? 0x166534 : 0xa88b6c;
  const lineAlpha = isXmas ? 0.08 : 0.11;
  for (let x = 0; x <= w; x += step) {
    g.moveTo(x, 0).lineTo(x, h).stroke({ color: lineCol, width: 1, alpha: lineAlpha });
  }
  for (let y = 0; y <= h; y += step) {
    g.moveTo(0, y).lineTo(w, y).stroke({
      color: isXmas ? 0xbe123c : lineCol,
      width: 1,
      alpha: isXmas ? 0.06 : lineAlpha,
    });
  }

  // Soft warm ambient rug beneath table & chairs
  const cx = w * 0.5;
  const cy = h * (isPlayingStage ? 0.54 : 0.55);
  const rx = w * (isPlayingStage ? 0.36 : 0.35);
  const ry = h * (isPlayingStage ? 0.35 : 0.33);

  g.ellipse(cx, cy, rx, ry).fill({
    color: isXmas ? 0x15803d : 0xf43f5e,
    alpha: isXmas ? 0.09 : 0.08,
  });
  // Dashed outer ring
  const segs = 48;
  for (let i = 0; i < segs; i += 2) {
    const a0 = (Math.PI * 2 * i) / segs;
    const a1 = (Math.PI * 2 * (i + 1)) / segs;
    g.moveTo(cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry)
      .lineTo(cx + Math.cos(a1) * rx, cy + Math.sin(a1) * ry)
      .stroke({
        color: isXmas ? 0xbe123c : 0xf43f5e,
        width: 1.8,
        alpha: 0.25,
      });
  }

  // Soft floor contact gradient under top back wall
  const wallH = h * (isPlayingStage ? 0.135 : 0.165);
  g.rect(0, wallH, w, 16).fill({ color: 0x1c1917, alpha: 0.08 });
}

/**
 * Draws the large central party table and its soft contact shadow.
 */
export function drawCentralTable(
  g: Graphics,
  w: number,
  h: number,
  isPlayingStage: boolean,
  theme: AppThemeId
): void {
  const isXmas = theme === 'christmas';
  g.clear();

  const cx = w * 0.5;
  const cy = h * 0.545;
  const rx = w * (isPlayingStage ? 0.205 : 0.195);
  const ry = h * (isPlayingStage ? 0.165 : 0.145);

  // Soft grounded shadow
  g.ellipse(cx, cy + h * 0.032, rx * 1.04, ry * 1.02).fill({
    color: 0x1c1917,
    alpha: 0.16,
  });

  // 3D wooden rim thickness
  g.ellipse(cx, cy + 5, rx, ry)
    .fill(isXmas ? 0x6b4226 : 0x8a5a36)
    .stroke({ color: isXmas ? 0x452715 : 0x694225, width: 2 });

  // Main wooden tabletop surface
  g.ellipse(cx, cy, rx, ry)
    .fill(isXmas ? 0xc28b59 : 0xcf9762)
    .stroke({ color: isXmas ? 0x7c4d27 : 0x9a6b43, width: 3.5 });

  // Warm upper highlight sheen
  g.ellipse(cx, cy - ry * 0.08, rx * 0.88, ry * 0.8)
    .fill({ color: 0xe6be93, alpha: 0.42 })
    .stroke({ color: 0xfef3c7, width: 1.3, alpha: 0.45 });

  // Decorative mini cup & popcorn silhouettes during waiting lounge
  if (!isPlayingStage) {
    // Left mini soda cup
    const lx = cx - rx * 0.62;
    const ly = cy + ry * 0.08;
    g.roundRect(lx - 4.5, ly - 5, 9, 11, 2).fill(0x7dd3fc).stroke({ color: 0x0369a1, width: 1.2 });
    g.rect(lx - 5.5, ly - 6.5, 11, 2.2).fill(0xffffff);
    g.moveTo(lx + 1, ly - 6.5).lineTo(lx + 3, ly - 12).stroke({ color: 0xf43f5e, width: 1.5, cap: 'round' });

    // Right mini popcorn tub
    const rpx = cx + rx * 0.62;
    const rpy = cy + ry * 0.08;
    g.circle(rpx - 2.5, rpy - 6, 3).fill(0xfef08a);
    g.circle(rpx + 2.5, rpy - 6, 3).fill(0xfde047);
    g.circle(rpx, rpy - 8, 3.2).fill(0xfffbeb);
    g.poly([rpx - 5.5, rpy - 4, rpx + 5.5, rpy - 4, rpx + 4, rpy + 6, rpx - 4, rpy + 6])
      .fill(0xef4444)
      .stroke({ color: 0x991b1b, width: 1.1, join: 'round' });
    g.rect(rpx - 1.5, rpy - 4, 3, 10).fill(0xffffff);
  }
}

/**
 * Reusable high-back plush lounge chair drawn in local space,
 * with local -Y facing OUTWARD (backrest) and +Y facing INWARD toward the table center.
 */
export class LoungeChairSprite {
  public readonly root = new Container();
  public readonly pulseRing = new Graphics();
  public readonly bodyG = new Graphics();
  private lastStateKey = '';

  constructor() {
    this.root.addChild(this.pulseRing);
    this.root.addChild(this.bodyG);
  }

  public sync(opts: {
    scale: number;
    angleRad: number; // rotation so +Y faces table center
    isOccupied: boolean;
    isMine: boolean;
    showInvitePulse: boolean;
    isXmas: boolean;
    timeSec: number;
    reclineFactor: number; // 0 = empty, 1 = seated
  }): void {
    this.root.rotation = opts.angleRad;
    this.root.scale.set(opts.scale);

    // Optional soft invite pulse ring for non-host players
    this.pulseRing.clear();
    if (opts.showInvitePulse) {
      const p = (Math.sin(opts.timeSec * 4.5) + 1) * 0.5;
      this.pulseRing
        .circle(0, 0, 21 + p * 6)
        .stroke({ color: opts.isXmas ? 0x10b981 : 0xf43f5e, width: 2.2, alpha: 0.48 - p * 0.3 });
    }

    const stateKey = `${opts.isOccupied ? 1 : 0}:${opts.isMine ? 1 : 0}:${opts.isXmas ? 1 : 0}:${Math.round(opts.reclineFactor * 10)}`;
    if (stateKey === this.lastStateKey) return;
    this.lastStateKey = stateKey;

    const g = this.bodyG;
    g.clear();

    const frameCol = opts.isMine ? 0x9f1239 : opts.isXmas ? 0x7c2d12 : 0x78350f;
    const cushionCol = opts.isMine
      ? 0xfda4af
      : opts.isOccupied
        ? 0xfde68a
        : 0xfef3c7;
    const cushionShade = opts.isMine
      ? 0xfb7185
      : opts.isOccupied
        ? 0xf59e0b
        : 0xfcd34d;
    const reclineY = -opts.reclineFactor * 3.5;

    // Ground contact shadow
    g.roundRect(-17, -14, 34, 32, 12).fill({ color: 0x1c1917, alpha: 0.16 });

    // Side armrest rounded caps
    g.roundRect(-18.5, -6, 6.5, 19, 3.2)
      .fill(frameCol)
      .stroke({ color: 0x451a03, width: 1.5 });
    g.roundRect(12, -6, 6.5, 19, 3.2)
      .fill(frameCol)
      .stroke({ color: 0x451a03, width: 1.5 });

    // Plush rounded seat cushion facing +Y (toward table)
    g.roundRect(-14, -5, 28, 19, 7.5)
      .fill(cushionCol)
      .stroke({ color: 0x451a03, width: 1.6 });
    g.roundRect(-12, 8, 24, 5.5, 3).fill({ color: cushionShade, alpha: 0.55 });
    g.circle(0, 4, 1.5).fill({ color: 0x92400e, alpha: 0.45 });

    // High backrest assembly facing -Y (away from table), reclines slightly when seated
    g.roundRect(-15.5, -18 + reclineY, 31, 14, 6.5)
      .fill(frameCol)
      .stroke({ color: 0x451a03, width: 1.6 });
    g.roundRect(-12.5, -15.5 + reclineY, 25, 10, 4.5).fill(cushionCol);
    // Headrest bolster highlight
    g.roundRect(-10, -15 + reclineY, 20, 3.5, 1.7).fill({
      color: 0xffffff,
      alpha: 0.42,
    });
    // Vertical stitching channels
    g.moveTo(-5, -12 + reclineY).lineTo(-5, -6 + reclineY).stroke({ color: 0x92400e, width: 1, alpha: 0.25 });
    g.moveTo(5, -12 + reclineY).lineTo(5, -6 + reclineY).stroke({ color: 0x92400e, width: 1, alpha: 0.25 });
  }
}

/**
 * Draws the 4 interactive corner room props in local space centered around (0, 0).
 */
export function drawWardrobeProp(
  g: Graphics,
  isActive: boolean,
  isBusyByOther: boolean,
  scale: number
): void {
  g.clear();
  g.scale.set(scale);

  if (isActive || isBusyByOther) {
    g.roundRect(-24, -29, 48, 56, 10).fill({
      color: isBusyByOther ? 0xfbbf24 : 0xf43f5e,
      alpha: 0.22,
    });
  }
  // Shadow
  g.ellipse(0, 24, 22, 6).fill({ color: 0x1c1917, alpha: 0.18 });
  // Cabinet body
  g.roundRect(-20, -24, 40, 47, 6)
    .fill(0x92400e)
    .stroke({
      color: isBusyByOther ? 0xf59e0b : isActive ? 0xf43f5e : 0x451a03,
      width: 2.2,
    });
  // Top cornice
  g.roundRect(-22, -26, 44, 5, 2.5).fill(0xd97706).stroke({ color: 0x451a03, width: 1.4 });
  // Double doors
  g.roundRect(-16, -18, 14.5, 29, 2.5).fill(0xb45309).stroke({ color: 0x451a03, width: 1.2 });
  g.roundRect(1.5, -18, 14.5, 29, 2.5).fill(0xb45309).stroke({ color: 0x451a03, width: 1.2 });
  // Brass handles
  g.roundRect(-4.5, -6, 2, 7, 1).fill(0xfde68a);
  g.roundRect(2.5, -6, 2, 7, 1).fill(0xfde68a);
  // Bottom drawer
  g.roundRect(-16, 13.5, 32, 6.5, 2).fill(0x78350f).stroke({ color: 0x451a03, width: 1 });
  g.roundRect(-5, 16, 10, 1.8, 0.9).fill(0xfcd34d);
  // Corner hanger emblem
  g.circle(18, -22, 7.5).fill(0xf43f5e).stroke({ color: 0xffffff, width: 1.8 });
  g.moveTo(18, -25.5)
    .lineTo(18, -23.5)
    .lineTo(13.5, -20)
    .lineTo(22.5, -20)
    .closePath()
    .stroke({ color: 0xffffff, width: 1.5, join: 'round' });
}

export function drawArcadeProp(
  g: Graphics,
  isActive: boolean,
  timeSec: number,
  scale: number
): void {
  g.clear();
  g.scale.set(scale);

  if (isActive) {
    g.roundRect(-22, -29, 44, 56, 10).fill({ color: 0x22d3ee, alpha: 0.24 });
  }
  // Shadow
  g.ellipse(0, 24, 19, 5.5).fill({ color: 0x1c1917, alpha: 0.18 });
  // Cabinet body
  g.roundRect(-18, -24, 36, 47, 6)
    .fill(0x4c1d95)
    .stroke({ color: isActive ? 0x67e8f9 : 0x1e1b4b, width: 2.2 });
  // Marquee banner
  g.roundRect(-15, -21, 30, 6, 2).fill(0xfacc15);
  g.rect(-5, -21, 10, 6).fill(0xf43f5e);
  g.rect(5, -21, 10, 6).fill(0x22d3ee);
  // CRT Screen with gentle pulse
  const screenGlow = isActive ? 0.8 + Math.sin(timeSec * 12) * 0.2 : 0.9;
  g.roundRect(-14, -12, 28, 19, 3)
    .fill(isActive ? 0x67e8f9 : 0x083344)
    .stroke({ color: 0x22d3ee, width: 1.5, alpha: screenGlow });
  // Cute pixel invader silhouette
  g.rect(-5, -6, 10, 6).fill(isActive ? 0x0f172a : 0x67e8f9);
  g.rect(-7, -4, 2, 4).fill(isActive ? 0x0f172a : 0x67e8f9);
  g.rect(5, -4, 2, 4).fill(isActive ? 0x0f172a : 0x67e8f9);
  g.circle(-2.5, -3.5, 1.1).fill(isActive ? 0x67e8f9 : 0x083344);
  g.circle(2.5, -3.5, 1.1).fill(isActive ? 0x67e8f9 : 0x083344);
  // Joystick & buttons
  g.rect(-15, 10, 30, 10).fill(0x312e81);
  g.circle(-8, 15, 3).fill(0xf43f5e);
  g.circle(4, 14, 2.1).fill(0xfacc15);
  g.circle(9.5, 15.5, 2.1).fill(0x34d399);
  // Gear badge
  g.circle(-16, -22, 7.5).fill(0x4f46e5).stroke({ color: 0xffffff, width: 1.8 });
  g.circle(-16, -22, 3.2).stroke({ color: 0xffffff, width: 1.7 });
}

export function drawCoffeeProp(
  g: Graphics,
  isActive: boolean,
  timeSec: number,
  scale: number
): void {
  g.clear();
  g.scale.set(scale);

  if (isActive) {
    const pulse = 1 + Math.sin(timeSec * 5.5) * 0.1;
    g.ellipse(0, 0, 34 * pulse, 28 * pulse).fill({
      color: 0xfbbf24,
      alpha: 0.25,
    });
  }
  // Shadow
  g.ellipse(0, 24, 30, 6.5).fill({ color: 0x1c1917, alpha: 0.18 });
  // Back wall
  g.roundRect(-27, -18, 54, 22, 2).fill(0xfef3c7).stroke({ color: 0x78350f, width: 1.6 });
  // Espresso machine (left)
  g.roundRect(-22, -12, 20, 16, 2).fill(0x57534e).stroke({ color: 0x292524, width: 1.5 });
  g.roundRect(-20, -4, 12, 6, 1).fill(0x1c1917);
  g.circle(-5, -5, 1.4).fill(isActive ? 0x34d399 : 0xf59e0b);
  if (isActive) {
    g.moveTo(-14, -4).lineTo(-14, 1).stroke({ color: 0x451a03, width: 1.5 });
  }
  // Tiny cup
  g.roundRect(-16, -1, 4.5, 4, 1).fill(0xfffbeb);
  // Glass pastry cloche + pink donut (right)
  g.ellipse(11, 2, 10, 2.5).fill(0xd6d3d1).stroke({ color: 0x57534e, width: 1 });
  g.ellipse(11, 0, 6, 3.2).fill(0xfdba74).stroke({ color: 0x9a3412, width: 1 });
  g.ellipse(11, -0.5, 5.5, 2.2).fill(0xf472b6);
  g.ellipse(11, -0.7, 1.6, 0.8).fill(0xfffbeb);
  g.moveTo(2.5, 2)
    .bezierCurveTo(2.5, -9, 19.5, -9, 19.5, 2)
    .fill({ color: 0xe0f2fe, alpha: 0.35 })
    .stroke({ color: 0x94a3b8, width: 1.2 });
  // Wooden counter slab
  g.roundRect(-29, 2, 58, 5.5, 2).fill(0xd97706).stroke({ color: 0x78350f, width: 1.6 });
  // Walnut front cabinet
  g.roundRect(-26, 7, 52, 15, 2).fill(0x92400e).stroke({ color: 0x451a03, width: 1.8 });
  g.roundRect(-22, 10, 12, 9, 1.2).fill(0xb45309);
  g.roundRect(-6, 10, 12, 9, 1.2).fill(0xb45309);
  g.roundRect(10, 10, 12, 9, 1.2).fill(0xb45309);
  // Striped awning canopy
  g.poly([-30, -16, -24, -26, 24, -26, 30, -16])
    .fill(0xfffbeb)
    .stroke({ color: 0x78350f, width: 1.6, join: 'round' });
  for (let i = -2; i <= 2; i += 2) {
    g.poly([i * 10 - 5, -16, i * 8 - 4, -26, i * 8 + 4, -26, i * 10 + 5, -16]).fill(0xdc2626);
  }
  // Scalloped trim
  for (let i = 0; i < 6; i++) {
    const sx = -25 + i * 10;
    g.circle(sx, -16, 4.8).fill(i % 2 === 0 ? 0xdc2626 : 0xfffbeb).stroke({ color: 0x78350f, width: 1 });
  }
  // Coffee badge
  g.circle(26, -21, 7.5).fill(0xd97706).stroke({ color: 0xffffff, width: 1.8 });
  g.roundRect(22.5, -24, 7, 6.2, 1.2).fill(0xfffbeb);
  g.rect(24, -23, 4, 1.4).fill(0x78350f);
}

export function drawJukeboxProp(
  g: Graphics,
  isActive: boolean,
  timeSec: number,
  scale: number
): void {
  g.clear();
  const beat = isActive ? 1 + Math.sin(timeSec * 9.5) * 0.06 : 1;
  g.scale.set(scale * beat);

  if (isActive) {
    g.circle(0, -2, 28 + Math.sin(timeSec * 9) * 4).fill({
      color: 0xe879f9,
      alpha: 0.25,
    });
  }
  // Shadow
  g.ellipse(0, 22, 18, 5.5).fill({ color: 0x1c1917, alpha: 0.18 });
  // Arch body
  g.moveTo(-17, 20)
    .lineTo(-17, -6)
    .bezierCurveTo(-17, -27, 17, -27, 17, -6)
    .lineTo(17, 20)
    .closePath()
    .fill(0xe11d48)
    .stroke({ color: 0x881337, width: 2.2 });
  // Glowing golden arch trim
  g.moveTo(-13, 18)
    .lineTo(-13, -5)
    .bezierCurveTo(-13, -21, 13, -21, 13, -5)
    .lineTo(13, 18)
    .stroke({ color: 0xfde047, width: 2.5 });
  // Window panel
  g.roundRect(-10, -14, 20, 14, 7)
    .fill(0xfef3c7)
    .stroke({ color: 0xb45309, width: 1.5 });
  // Music note silhouette
  g.circle(-2, -5, 2.2).fill(0xbe123c);
  g.circle(4, -6, 2.2).fill(0xbe123c);
  g.rect(-0.5, -11.5, 1.4, 6.5).fill(0xbe123c);
  g.rect(5.5, -12.5, 1.4, 6.5).fill(0xbe123c);
  g.moveTo(-0.5, -11.5).lineTo(6.9, -12.5).stroke({ color: 0xbe123c, width: 1.8 });
  // Pulsing neon LEDs
  const blink = isActive ? Math.sin(timeSec * 14) > 0 : false;
  g.circle(-6, 11, 2.5).fill(blink ? 0xf0abfc : 0xffffff);
  g.circle(0, 11, 2.5).fill(0x67e8f9);
  g.circle(6, 11, 2.5).fill(blink ? 0xfde047 : 0xffffff);
}

export function drawChristmasTreeProp(
  g: Graphics,
  isActive: boolean,
  timeSec: number,
  scale: number
): void {
  g.clear();
  const wobble = isActive ? Math.sin(timeSec * 8) * 0.04 : 0;
  g.scale.set(scale);
  g.rotation = wobble;

  if (isActive) {
    g.circle(0, -4, 30 + Math.sin(timeSec * 6) * 4).fill({
      color: 0xfacc15,
      alpha: 0.22,
    });
  }
  // Shadow
  g.ellipse(0, 24, 24, 6.5).fill({ color: 0x1c1917, alpha: 0.2 });
  // Trunk
  g.roundRect(-4.5, 13, 9, 10, 1.5).fill(0x78350f).stroke({ color: 0x451a03, width: 1.4 });
  // 3 Pine tiers
  g.poly([-24, 15, 0, -4, 24, 15])
    .fill(0x166534)
    .stroke({ color: 0x14532d, width: 1.6, join: 'round' });
  g.poly([-19, 4, 0, -14, 19, 4])
    .fill(0x15803d)
    .stroke({ color: 0x14532d, width: 1.6, join: 'round' });
  g.poly([-13, -7, 0, -24, 13, -7])
    .fill(0x16a34a)
    .stroke({ color: 0x14532d, width: 1.6, join: 'round' });
  // Twinkling ornaments
  const twinkle = 0.65 + Math.sin(timeSec * 4.5) * 0.35;
  const ornaments: Array<[number, number, number]> = [
    [-6, -12, 0xfef08a],
    [5, -9, 0xef4444],
    [-10, 1, 0x38bdf8],
    [0, -1, 0xfacc15],
    [9, 2, 0xf43f5e],
    [-14, 11, 0xfde047],
    [-4, 10, 0xef4444],
    [6, 12, 0x38bdf8],
    [15, 10, 0xfacc15],
  ];
  for (let i = 0; i < ornaments.length; i++) {
    const [ox, oy, col] = ornaments[i];
    const a = i % 2 === 0 ? twinkle : 1.3 - twinkle * 0.5;
    g.circle(ox, oy, 2.2).fill({ color: col, alpha: Math.min(1, a) });
  }
  // Star on top
  g.poly([0, -32, 2, -26.5, 7.5, -26.2, 3, -23, 4.5, -18, 0, -21, -4.5, -18, -3, -23, -7.5, -26.2, -2, -26.5])
    .fill(0xfacc15)
    .stroke({ color: 0xb45309, width: 1.1, join: 'round' });
  // Mini gifts under tree
  g.roundRect(-18, 16, 10, 8, 1.5).fill(0xdc2626).stroke({ color: 0x7f1d1d, width: 1.1 });
  g.rect(-14, 16, 2, 8).fill(0xfacc15);
  g.roundRect(8, 17, 11, 7.5, 1.5).fill(0x2563eb).stroke({ color: 0x1e3a8a, width: 1.1 });
  g.rect(12.5, 17, 2, 7.5).fill(0xfef08a);
}
