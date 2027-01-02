import { Graphics } from 'pixi.js';
import type { AppThemeId } from '../../platform/theme';

/**
 * Draws the warm checkerboard tile floor, subtle vignette, and cozy central rug.
 */
export function drawRoomFloor(
  g: Graphics,
  w: number,
  h: number,
  playBlend: number,
  theme: AppThemeId
): void {
  const isXmas = theme === 'christmas';
  const isNewYear = theme === 'newyear' || theme === 'tabletop';
  const t = Math.max(0, Math.min(1, playBlend));
  g.clear();

  if (isNewYear) {
    // Rich warm twilight courtyard plaza
    g.rect(0, 0, w, h).fill(0x231932);
    // Warm golden ambient center glow
    const cx = w * 0.5;
    const cy = h * (0.55 - 0.01 * t);
    g.ellipse(cx, cy, w * 0.44, h * 0.39).fill({ color: 0x7c2d12, alpha: 0.24 });
    g.ellipse(cx, cy, w * 0.28, h * 0.25).fill({ color: 0xd97706, alpha: 0.14 });

    // Subtle stone courtyard tile grid
    const step = Math.max(30, Math.min(44, Math.round(w * 0.044)));
    for (let x = 0; x <= w; x += step) {
      g.moveTo(x, 0).lineTo(x, h).stroke({ color: 0xfbbf24, width: 1, alpha: 0.065 });
    }
    for (let y = 0; y <= h; y += step) {
      g.moveTo(0, y).lineTo(w, y).stroke({ color: 0xfb7185, width: 1, alpha: 0.055 });
    }

    // Flat walkable golden-red gathering circle motif (no obstacle!)
    const ringRx = w * (0.31 + 0.04 * t);
    const ringRy = h * (0.28 + 0.05 * t);
    g.ellipse(cx, cy, ringRx, ringRy).fill({ color: 0x991b1b, alpha: 0.16 });
    const segs = 48;
    for (let i = 0; i < segs; i += 2) {
      const a0 = (Math.PI * 2 * i) / segs;
      const a1 = (Math.PI * 2 * (i + 1)) / segs;
      g.moveTo(cx + Math.cos(a0) * ringRx, cy + Math.sin(a0) * ringRy)
        .lineTo(cx + Math.cos(a1) * ringRx, cy + Math.sin(a1) * ringRy)
        .stroke({ color: 0xfbbf24, width: 1.8, alpha: 0.32 });
    }
    // Delicate inner hearth pattern while open plaza is active
    const motifAlpha = Math.max(0, 1 - t * 2);
    if (motifAlpha > 0.02) {
      g.ellipse(cx, cy, w * 0.11, h * 0.085)
        .fill({ color: 0x450a0a, alpha: 0.25 * motifAlpha })
        .stroke({ color: 0xf59e0b, width: 1.4, alpha: 0.34 * motifAlpha });
      g.ellipse(cx, cy, w * 0.055, h * 0.042).stroke({
        color: 0xfde68a,
        width: 1.2,
        alpha: 0.28 * motifAlpha,
      });
    }

    const wallH = h * (0.165 - 0.03 * t);
    g.rect(0, wallH, w, 18).fill({ color: 0x090510, alpha: 0.28 });
    return;
  }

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

  // Soft warm ambient rug beneath table & chairs (smoothly expands into game stage)
  const cx = w * 0.5;
  const cy = h * (0.55 - 0.01 * t);
  const rx = w * (0.35 + 0.01 * t);
  const ry = h * (0.33 + 0.02 * t);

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
  const wallH = h * (0.165 - 0.03 * t);
  g.rect(0, wallH, w, 16).fill({ color: 0x1c1917, alpha: 0.08 });
}

/**
 * Draws the large central party table and its soft contact shadow.
 * Skipped during New Year waiting mode so the courtyard stays completely open for up to 30 players.
 */
export function drawCentralTable(
  g: Graphics,
  w: number,
  h: number,
  playBlend: number,
  theme: AppThemeId
): void {
  const isXmas = theme === 'christmas';
  const isNewYear = theme === 'newyear' || theme === 'tabletop';
  const t = Math.max(0, Math.min(1, playBlend));
  g.clear();

  // No central table obstacle while gathering in New Year open plaza
  if (isNewYear && t < 0.04) {
    return;
  }
  const tableAlpha = isNewYear ? Math.min(1, (t - 0.04) / 0.7) : 1;

  const cx = w * 0.5;
  const cy = h * 0.545;
  const rx = w * (0.195 + 0.01 * t);
  const ry = h * (0.145 + 0.02 * t);

  // Soft grounded shadow
  g.ellipse(cx, cy + h * 0.032, rx * 1.04, ry * 1.02).fill({
    color: 0x1c1917,
    alpha: 0.16 * tableAlpha,
  });

  // 3D wooden rim thickness
  g.ellipse(cx, cy + 5, rx, ry)
    .fill({ color: isXmas ? 0x6b4226 : isNewYear ? 0x5c1a1b : 0x8a5a36, alpha: tableAlpha })
    .stroke({
      color: isXmas ? 0x452715 : isNewYear ? 0x2e0b0b : 0x694225,
      width: 2,
      alpha: tableAlpha,
    });

  // Main wooden tabletop surface
  g.ellipse(cx, cy, rx, ry)
    .fill({ color: isXmas ? 0xc28b59 : isNewYear ? 0x9c4221 : 0xcf9762, alpha: tableAlpha })
    .stroke({
      color: isXmas ? 0x7c4d27 : isNewYear ? 0xf59e0b : 0x9a6b43,
      width: 3.5,
      alpha: tableAlpha,
    });

  // Warm upper highlight sheen
  g.ellipse(cx, cy - ry * 0.08, rx * 0.88, ry * 0.8)
    .fill({ color: isNewYear ? 0xfde68a : 0xe6be93, alpha: (isNewYear ? 0.2 : 0.42) * tableAlpha })
    .stroke({ color: 0xfef3c7, width: 1.3, alpha: 0.45 * tableAlpha });

  // Decorative mini cup & popcorn silhouettes fade out smoothly when entering the game stage
  const decoAlpha = isNewYear ? 0 : Math.max(0, 1 - t * 2.4);
  if (decoAlpha > 0.02) {
    // Left mini soda cup
    const lx = cx - rx * 0.62;
    const ly = cy + ry * 0.08;
    g.roundRect(lx - 4.5, ly - 5, 9, 11, 2)
      .fill({ color: 0x7dd3fc, alpha: decoAlpha })
      .stroke({ color: 0x0369a1, width: 1.2, alpha: decoAlpha });
    g.rect(lx - 5.5, ly - 6.5, 11, 2.2).fill({ color: 0xffffff, alpha: decoAlpha });
    g.moveTo(lx + 1, ly - 6.5)
      .lineTo(lx + 3, ly - 12)
      .stroke({ color: 0xf43f5e, width: 1.5, cap: 'round', alpha: decoAlpha });

    // Right mini popcorn tub
    const rpx = cx + rx * 0.62;
    const rpy = cy + ry * 0.08;
    g.circle(rpx - 2.5, rpy - 6, 3).fill({ color: 0xfef08a, alpha: decoAlpha });
    g.circle(rpx + 2.5, rpy - 6, 3).fill({ color: 0xfde047, alpha: decoAlpha });
    g.circle(rpx, rpy - 8, 3.2).fill({ color: 0xfffbeb, alpha: decoAlpha });
    g.poly([rpx - 5.5, rpy - 4, rpx + 5.5, rpy - 4, rpx + 4, rpy + 6, rpx - 4, rpy + 6])
      .fill({ color: 0xef4444, alpha: decoAlpha })
      .stroke({ color: 0x991b1b, width: 1.1, join: 'round', alpha: decoAlpha });
    g.rect(rpx - 1.5, rpy - 4, 3, 10).fill({ color: 0xffffff, alpha: decoAlpha });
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
  scale: number,
  showDefaultInvader = true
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
    .fill(isActive ? 0x0e7490 : 0x083344)
    .stroke({ color: 0x22d3ee, width: 1.5, alpha: screenGlow });
  // Cute pixel invader silhouette (hidden when showing selected game icon)
  if (showDefaultInvader) {
    g.rect(-5, -6, 10, 6).fill(isActive ? 0x67e8f9 : 0x67e8f9);
    g.rect(-7, -4, 2, 4).fill(0x67e8f9);
    g.rect(5, -4, 2, 4).fill(0x67e8f9);
    g.circle(-2.5, -3.5, 1.1).fill(0x083344);
    g.circle(2.5, -3.5, 1.1).fill(0x083344);
  }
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

/**
 * New Year theme reskin for the coffee bar corner: warm steaming oden / hot drink stall.
 */
export function drawOdenStallProp(
  g: Graphics,
  isActive: boolean,
  timeSec: number,
  scale: number
): void {
  g.clear();
  g.scale.set(scale);

  if (isActive) {
    const pulse = 1 + Math.sin(timeSec * 5.5) * 0.1;
    g.ellipse(0, 0, 36 * pulse, 30 * pulse).fill({
      color: 0xfb923c,
      alpha: 0.26,
    });
  }
  // Shadow
  g.ellipse(0, 24, 31, 6.5).fill({ color: 0x090510, alpha: 0.35 });
  // Back warm cloth panel
  g.roundRect(-27, -18, 54, 22, 2).fill(0x451a03).stroke({ color: 0xf59e0b, width: 1.4 });
  // Noren curtains (vermilion & gold)
  for (let i = 0; i < 4; i++) {
    const nx = -26 + i * 13.5;
    g.roundRect(nx, -20, 12, 10, 1.5)
      .fill(i % 2 === 0 ? 0xb91c1c : 0x991b1b)
      .stroke({ color: 0xfde68a, width: 0.9 });
  }
  // Wooden roof beam
  g.roundRect(-31, -26, 62, 6, 2).fill(0x78350f).stroke({ color: 0xfbbf24, width: 1.4 });
  // Steaming hotpot / oden pot on counter
  g.roundRect(-17, -4, 22, 9, 2).fill(0x57534e).stroke({ color: 0x292524, width: 1.5 });
  g.ellipse(-6, -3.5, 9.5, 3).fill(0xfdba74);
  // Little floating hotpot ingredients
  g.circle(-10, -3.5, 1.8).fill(0xfef08a);
  g.circle(-4, -4, 2).fill(0xef4444);
  g.circle(-1.5, -2.5, 1.6).fill(0x22c55e);
  // Warm side cups
  g.roundRect(10, -2, 6, 6, 1.2).fill(0xfef3c7).stroke({ color: 0x92400e, width: 1 });
  g.roundRect(17, -1, 5.5, 5, 1.2).fill(0xfca5a5).stroke({ color: 0x991b1b, width: 1 });
  // Counter slab & front wood
  g.roundRect(-29, 3, 58, 5.5, 2).fill(0xb45309).stroke({ color: 0xfde68a, width: 1.3 });
  g.roundRect(-26, 8, 52, 14, 2).fill(0x78350f).stroke({ color: 0x451a03, width: 1.6 });
  // Hanging glowing red lantern on left corner
  const glow = 0.78 + Math.sin(timeSec * 4) * 0.22;
  g.circle(-27, -10, 9).fill({ color: 0xf97316, alpha: 0.25 * glow });
  g.ellipse(-27, -10, 5.5, 7).fill(0xef4444).stroke({ color: 0xfacc15, width: 1.3 });
  g.rect(-29, -17.5, 4, 1.8).fill(0xfacc15);
  g.rect(-29, -3.2, 4, 1.8).fill(0xfacc15);
}

/**
 * New Year theme reskin for the bottom-left corner: festive red-gold Gachapon capsule machine.
 */
export function drawGachaponProp(
  g: Graphics,
  isActive: boolean,
  timeSec: number,
  scale: number
): void {
  g.clear();
  const wobble = isActive ? Math.sin(timeSec * 12) * 0.05 : 0;
  g.scale.set(scale);
  g.rotation = wobble;

  if (isActive) {
    const pulse = 1 + Math.sin(timeSec * 6) * 0.1;
    g.ellipse(0, -2, 30 * pulse, 34 * pulse).fill({
      color: 0xfbbf24,
      alpha: 0.26,
    });
  }
  // Shadow
  g.ellipse(0, 24, 22, 6).fill({ color: 0x090510, alpha: 0.36 });
  // Lower red-lacquer pedestal body
  g.roundRect(-18, -2, 36, 25, 4)
    .fill(0xb91c1c)
    .stroke({ color: 0xfbbf24, width: 1.8 });
  // Gold front trim band
  g.rect(-17, 1, 34, 3).fill(0xfde047);
  // Coin slot (left)
  g.roundRect(-13, 6, 8, 9, 1.5).fill(0xfef3c7).stroke({ color: 0x78350f, width: 1 });
  g.rect(-9.6, 8.2, 1.4, 4.6).fill(0x292524);
  // Rotary crank dial (center)
  g.circle(0, 10.5, 4.6).fill(0xfde047).stroke({ color: 0x92400e, width: 1.2 });
  g.rect(-1.2, 6.4, 2.4, 8.2).fill(0xfffbeb);
  // Dispense chute (right-bottom)
  g.roundRect(7, 8, 8, 12, 2).fill(0x1f2937).stroke({ color: 0xfbbf24, width: 1.2 });
  g.circle(11, 16, 2.8).fill(0x38bdf8);
  // Upper transparent glass dome
  g.roundRect(-19, -24, 38, 24, 10)
    .fill({ color: 0xe0f2fe, alpha: 0.32 })
    .stroke({ color: 0xfef3c7, width: 1.8 });
  // Colorful capsules inside the dome
  const capsules: Array<[number, number, number]> = [
    [-10, -7, 0xf43f5e],
    [-2, -6, 0xfacc15],
    [6, -7, 0x38bdf8],
    [12, -9, 0x4ade80],
    [-7, -14, 0xc084fc],
    [2, -13, 0xfb923c],
    [9, -15, 0xf472b6],
    [-12, -16, 0xfde047],
  ];
  for (let i = 0; i < capsules.length; i++) {
    const [cx, cy, col] = capsules[i];
    const bob = isActive ? Math.sin(timeSec * 14 + i * 1.1) * 1.6 : 0;
    g.circle(cx, cy + bob, 4.1).fill(col).stroke({ color: 0x1c1917, width: 0.7 });
    g.circle(cx - 1.2, cy + bob - 1.3, 1.3).fill({ color: 0xffffff, alpha: 0.75 });
  }
  // Curved glass shine highlight
  g.moveTo(-14, -19)
    .quadraticCurveTo(-15, -10, -13, -4)
    .stroke({ color: 0xffffff, width: 2.2, alpha: 0.55, cap: 'round' });
  // Festive golden-red dome lid cap
  g.roundRect(-16, -28, 32, 6, 3).fill(0xdc2626).stroke({ color: 0xfde047, width: 1.4 });
  // Twinkling crown star topper
  const twinkle = 0.72 + Math.sin(timeSec * 5.2) * 0.28;
  g.circle(0, -31.5, 4.2).fill({ color: 0xfacc15, alpha: twinkle });
  g.circle(0, -31.5, 1.8).fill(0xfffbeb);
}

/**
 * New Year theme reskin for the jukebox corner: 2027 fortune shrine & firework rack.
 */
export function drawShrineProp(
  g: Graphics,
  isActive: boolean,
  timeSec: number,
  scale: number
): void {
  g.clear();
  const wobble = isActive ? Math.sin(timeSec * 10) * 0.032 : 0;
  g.scale.set(scale);
  g.rotation = wobble;

  if (isActive) {
    g.circle(0, -4, 36 + Math.sin(timeSec * 6) * 4).fill({
      color: 0xfacc15,
      alpha: 0.24,
    });
  }

  // Ground soft contact shadow
  g.ellipse(0, 25, 28, 7.5).fill({ color: 0x090510, alpha: 0.38 });

  // Stone foundation base step (石台)
  g.roundRect(-24, 19.5, 48, 6.5, 2)
    .fill(0x9ca3af)
    .stroke({ color: 0x374151, width: 1.3 });
  g.rect(-22, 20.5, 44, 1.8).fill({ color: 0xe5e7eb, alpha: 0.6 });

  // Warm hinoki wooden stand & back screen
  g.roundRect(-20, -13, 40, 33, 2)
    .fill(0x6b3f22)
    .stroke({ color: 0x3b1f0e, width: 1.4 });
  g.rect(-17.5, -10.5, 35, 19.5)
    .fill(0x4a2915)
    .stroke({ color: 0x2c160a, width: 1 });

  // Left side fortune-slip wooden drawer grid (おみくじ棚)
  g.roundRect(-16.2, -9, 13.5, 16.5, 1)
    .fill(0xd6a56d)
    .stroke({ color: 0x5c3416, width: 1.1 });
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      g.rect(-15 + c * 3.9, -7.8 + r * 5.0, 3.1, 4.1)
        .fill(0xfef3c7)
        .stroke({ color: 0x92400e, width: 0.6 });
    }
  }

  // Right side wooden rack with tied white fortune strips (結びみくじ)
  g.moveTo(2, -7.5).lineTo(15.5, -7.5).stroke({ color: 0xe5e7eb, width: 1.2 });
  g.moveTo(2, -1.5).lineTo(15.5, -1.5).stroke({ color: 0xe5e7eb, width: 1.2 });
  for (let i = 0; i < 4; i++) {
    const sx = 4 + i * 3.2;
    const flutter = Math.sin(timeSec * 3.2 + i * 1.1) * 0.7;
    g.poly([sx - 1.1, -7.5, sx + 1.1, -7.5, sx + 1.3 + flutter, -2.5, sx - 0.9 + flutter, -2.5])
      .fill(0xffffff)
      .stroke({ color: 0x94a3b8, width: 0.5 });
    g.poly([sx - 1.0, -1.5, sx + 1.0, -1.5, sx + 1.2 - flutter, 3.8, sx - 0.8 - flutter, 3.8])
      .fill(0xf8fafc)
      .stroke({ color: 0x94a3b8, width: 0.5 });
  }

  // Vermilion side pillars
  g.roundRect(-21, -15, 4.2, 35, 1)
    .fill(0xc81e1e)
    .stroke({ color: 0x7f1d1d, width: 1.2 });
  g.roundRect(16.8, -15, 4.2, 35, 1)
    .fill(0xc81e1e)
    .stroke({ color: 0x7f1d1d, width: 1.2 });

  // Lower counter shelf holding the hexagonal omikuji box
  g.roundRect(-22.5, 8.5, 45, 4.8, 1.5)
    .fill(0xb47b45)
    .stroke({ color: 0x451a03, width: 1.3 });

  // Traditional hexagonal shrine Omikuji cylinder sitting front-center (shakable!)
  const shakeX = isActive ? Math.sin(timeSec * 28) * 1.8 : 0;
  const shakeY = isActive ? -Math.abs(Math.sin(timeSec * 14)) * 2.5 : 0;
  const bx = shakeX;
  const by = 4.5 + shakeY;
  // Cylinder body (faceted warm cedar wood)
  g.poly([bx - 6.5, by - 7.5, bx - 2.2, by - 9.0, bx + 2.2, by - 9.0, bx + 6.5, by - 7.5, bx + 6.5, by + 11.5, bx + 2.2, by + 13.0, bx - 2.2, by + 13.0, bx - 6.5, by + 11.5])
    .fill(0xfde68a)
    .stroke({ color: 0x78350f, width: 1.5, join: 'round' });
  // Facet vertical crease lines
  g.moveTo(bx - 2.2, by - 9.0).lineTo(bx - 2.2, by + 13.0)
    .moveTo(bx + 2.2, by - 9.0).lineTo(bx + 2.2, by + 13.0)
    .stroke({ color: 0xb45309, width: 0.9, alpha: 0.55 });
  // Darkened side shadow facet
  g.poly([bx + 2.2, by - 9.0, bx + 6.5, by - 7.5, bx + 6.5, by + 11.5, bx + 2.2, by + 13.0])
    .fill({ color: 0xb45309, alpha: 0.25 });
  // Crimson lacquered top & bottom caps + decorative red label
  g.roundRect(bx - 7.0, by - 8.5, 14.0, 2.8, 1).fill(0x991b1b).stroke({ color: 0x450a0a, width: 0.8 });
  g.roundRect(bx - 7.0, by + 10.5, 14.0, 2.8, 1).fill(0x991b1b).stroke({ color: 0x450a0a, width: 0.8 });
  g.rect(bx - 3.0, by - 3.5, 6.0, 11.5).fill(0xdc2626).stroke({ color: 0xfacc15, width: 0.8 });
  // Wooden sticks peeking out of the slot during draw/idle
  g.rect(bx - 2.5, by - 13.5, 1.8, 5.5).fill(0xfbbf24);
  g.rect(bx + 0.5, by - 15.0 + (isActive ? -2.2 : 0), 1.9, 7.0).fill(0xef4444);

  // Curved Japanese shrine gabled roof (檜皮葺・切妻屋根)
  g.poly([-29, -12, -23, -24.5, 0, -29.5, 23, -24.5, 29, -12, 23.5, -13.5, 0, -14.8, -23.5, -13.5])
    .fill(0x3f2e24)
    .stroke({ color: 0x1c140e, width: 1.7, join: 'round' });
  // Upturned vermilion roof ridge beam (大棟) with golden end caps (鬼瓦)
  g.roundRect(-24.5, -26.5, 49, 4.2, 1.8)
    .fill(0xb91c1c)
    .stroke({ color: 0x450a0a, width: 1.2 });
  g.roundRect(-26.5, -28.0, 5.2, 6.2, 1.2).fill(0xfacc15).stroke({ color: 0x92400e, width: 1 });
  g.roundRect(21.3, -28.0, 5.2, 6.2, 1.2).fill(0xfacc15).stroke({ color: 0x92400e, width: 1 });
  // Gold central ridge crest
  g.circle(0, -25.8, 3.0).fill(0xfacc15).stroke({ color: 0x92400e, width: 1 });

  // Braided Shimenawa straw rope (注連縄) + 3 white zigzag Shide papers (紙垂)
  g.moveTo(-19, -12.5)
    .quadraticCurveTo(0, -8.8, 19, -12.5)
    .stroke({ color: 0xd9a05b, width: 4.0, cap: 'round' });
  g.moveTo(-19, -12.5)
    .quadraticCurveTo(0, -8.8, 19, -12.5)
    .stroke({ color: 0x78350f, width: 1.0, alpha: 0.55 });
  for (const sx of [-11, 0, 11]) {
    const sy = sx === 0 ? -10.5 : -11.4;
    g.poly([sx - 1.5, sy, sx + 1.5, sy, sx + 2.4, sy + 3.2, sx + 0.6, sy + 3.2, sx + 1.8, sy + 6.5, sx - 0.8, sy + 6.5, sx - 2.0, sy + 3.0, sx - 0.2, sy + 3.0])
      .fill(0xffffff)
      .stroke({ color: 0x94a3b8, width: 0.6 });
  }

  // Warm glowing hanging paper lantern beside left eave (提灯)
  const lGlow = 0.72 + Math.sin(timeSec * 4.5) * 0.2;
  g.circle(-23.5, -6, 6.5).fill({ color: 0xfef08a, alpha: 0.24 * lGlow });
  g.ellipse(-23.5, -6, 3.4, 4.6)
    .fill(0xef4444)
    .stroke({ color: 0x7f1d1d, width: 0.9 });
  g.ellipse(-23.5, -6, 2.2, 3.0).fill({ color: 0xfef3c7, alpha: 0.65 * lGlow });
  g.rect(-25.2, -11.0, 3.4, 1.4).fill(0x1f2937);
  g.rect(-25.2, -1.7, 3.4, 1.4).fill(0x1f2937);
}

/**
 * Draws the cozy twilight backyard garden & fish pond floor for the New Year map.
 * Features lantern-lit grass lawn, wooden fence perimeter, stepping-stone path,
 * fish pond (left), raised vegetable soil bed (center-right), and freezer patio (right).
 */
export function drawGardenFloor(g: Graphics, w: number, h: number): void {
  g.clear();

  // Base evening lawn grass
  g.rect(0, 0, w, h).fill(0x284d35);

  // Subtle lawn mowing stripes for Animal Crossing warmth
  const stripeW = Math.max(36, Math.round(w * 0.06));
  for (let x = 0; x < w; x += stripeW * 2) {
    g.rect(x, 0, stripeW, h).fill({ color: 0x315c3f, alpha: 0.42 });
  }

  // Soft warm ambient glow pools
  g.ellipse(w * 0.24, h * 0.58, w * 0.22, h * 0.24).fill({ color: 0x38bdf8, alpha: 0.09 });
  g.ellipse(w * 0.59, h * 0.62, w * 0.24, h * 0.24).fill({ color: 0xfbbf24, alpha: 0.07 });
  g.ellipse(w * 0.85, h * 0.55, w * 0.12, h * 0.16).fill({ color: 0x7dd3fc, alpha: 0.09 });

  // Warm lantern-lit ground border near the back wall
  const fenceY = h * 0.175;
  g.rect(0, 0, w, fenceY).fill(0x203b2a);
  // Wooden horizontal fence rails
  g.rect(0, fenceY - 12, w, 5).fill(0x6b472b).stroke({ color: 0x422916, width: 1 });
  g.rect(0, fenceY - 4, w, 5).fill(0x7c5333).stroke({ color: 0x422916, width: 1 });
  // Fence posts
  const postStep = Math.max(44, Math.round(w * 0.07));
  for (let px = 14; px < w; px += postStep) {
    g.roundRect(px, fenceY - 22, 10, 26, 2)
      .fill(0x7c5333)
      .stroke({ color: 0x422916, width: 1.2 });
  }

  // Cozy stepping-stone garden path connecting the entrance gate, pond, garden bed & freezer
  const stones = [
    [0.5, 0.26],
    [0.44, 0.34],
    [0.37, 0.42],
    [0.33, 0.49],
    [0.45, 0.43],
    [0.54, 0.44],
    [0.64, 0.45],
    [0.74, 0.47],
    [0.82, 0.5],
    [0.48, 0.78],
    [0.36, 0.74],
    [0.6, 0.8],
  ];
  for (let i = 0; i < stones.length; i++) {
    const [sx, sy] = stones[i];
    const rx = (i % 2 === 0 ? 18 : 14) * Math.max(0.75, Math.min(1.2, w / 900));
    const ry = rx * 0.56;
    g.ellipse(w * sx + 1, h * sy + 2, rx, ry).fill({ color: 0x162b1d, alpha: 0.45 });
    g.ellipse(w * sx, h * sy, rx, ry)
      .fill(i % 2 === 0 ? 0xd6cfc2 : 0xc2b9aa)
      .stroke({ color: 0x8f8574, width: 1.2 });
  }

  // --- Fish Pond (left side: center 24%, 58%) ---
  const pondX = w * 0.24;
  const pondY = h * 0.58;
  const pondRx = Math.max(76, w * 0.145);
  const pondRy = Math.max(58, h * 0.185);
  // Subtle earthen rim shadow
  g.ellipse(pondX, pondY + 4, pondRx + 14, pondRy + 12).fill({ color: 0x152b1e, alpha: 0.55 });
  // Sandy/stone shoreline ring
  g.ellipse(pondX, pondY, pondRx + 11, pondRy + 9)
    .fill(0x9b8f79)
    .stroke({ color: 0x6f6452, width: 2 });
  // Outer pond water
  g.ellipse(pondX, pondY, pondRx, pondRy).fill(0x1e6078);
  // Mid water depth
  g.ellipse(pondX - pondRx * 0.04, pondY + pondRy * 0.04, pondRx * 0.84, pondRy * 0.82).fill(0x287c96);
  // Bright shallow highlight
  g.ellipse(pondX - pondRx * 0.16, pondY - pondRy * 0.12, pondRx * 0.46, pondRy * 0.36).fill({
    color: 0x7dd3fc,
    alpha: 0.25,
  });
  // Shoreline pebbles
  const pebbles = [
    [-0.95, -0.35, 9],
    [-0.65, -0.88, 11],
    [0.25, -0.96, 8],
    [0.85, -0.52, 10],
    [0.96, 0.22, 9],
    [0.58, 0.84, 12],
    [-0.3, 0.94, 10],
    [-0.86, 0.56, 11],
  ];
  for (const [px, py, r] of pebbles) {
    g.ellipse(pondX + pondRx * px, pondY + pondRy * py, r, r * 0.72)
      .fill(0xa8a29e)
      .stroke({ color: 0x57534e, width: 1.2 });
  }
  // Small wooden pier jutting onto the pond's right-top edge
  const pierW = Math.max(30, w * 0.045);
  const pierH = Math.max(20, h * 0.055);
  g.roundRect(pondX + pondRx * 0.56, pondY - pierH * 0.5, pierW, pierH, 4)
    .fill(0x9a6b3f)
    .stroke({ color: 0x5c3c1f, width: 1.6 });

  // --- Raised Garden Soil Bed (center-right: center 59%, 62%) ---
  const bedW = Math.max(170, w * 0.27);
  const bedH = Math.max(115, h * 0.27);
  const bedX = w * 0.59 - bedW / 2;
  const bedY = h * 0.62 - bedH / 2;
  // Shadow
  g.roundRect(bedX + 3, bedY + 6, bedW, bedH, 16).fill({ color: 0x13261a, alpha: 0.55 });
  // Outer timber frame
  g.roundRect(bedX, bedY, bedW, bedH, 14)
    .fill(0x8c5a32)
    .stroke({ color: 0x4d2f16, width: 2.5 });
  // Inner rich soil bed
  g.roundRect(bedX + 9, bedY + 9, bedW - 18, bedH - 18, 9)
    .fill(0x4a2e1b)
    .stroke({ color: 0x331e10, width: 1.5 });

  // --- Freezer Patio Pad (right side: center 85%, 55%) ---
  const padW = Math.max(82, w * 0.115);
  const padH = Math.max(76, h * 0.18);
  const padX = w * 0.85 - padW / 2;
  const padY = h * 0.55 - padH / 2;
  g.roundRect(padX + 2, padY + 4, padW, padH, 14).fill({ color: 0x152b1e, alpha: 0.48 });
  g.roundRect(padX, padY, padW, padH, 12)
    .fill(0x64748b)
    .stroke({ color: 0x475569, width: 2 });
  g.roundRect(padX + 6, padY + 6, padW - 12, padH - 12, 8)
    .fill(0x7c8a9e)
    .stroke({ color: 0x94a3b8, width: 1 });

  // Scattered cozy grass tufts & little flowers around the lawn
  const tufts = [
    [0.09, 0.31],
    [0.14, 0.84],
    [0.39, 0.28],
    [0.45, 0.87],
    [0.72, 0.29],
    [0.76, 0.83],
    [0.91, 0.32],
    [0.92, 0.78],
  ];
  for (let i = 0; i < tufts.length; i++) {
    const [tx, ty] = tufts[i];
    const x = w * tx;
    const y = h * ty;
    g.circle(x - 4, y, 2.5).fill(0x4ade80);
    g.circle(x + 4, y + 1, 2.5).fill(0x22c55e);
    g.circle(x, y - 3, 2.2).fill(i % 2 === 0 ? 0xfef08a : 0xfda4af);
  }
}
