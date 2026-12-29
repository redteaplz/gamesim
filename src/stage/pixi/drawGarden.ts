import { Graphics } from 'pixi.js';
import type { GardenPlotVisual, GardenVisualState } from './types';

/** Shared desktop layout anchors (in % of stage w/h) so PixiJS art and hitboxes align pixel-for-pixel. */
export const GARDEN_LAYOUT = {
  pond: { cx: 0.2, cy: 0.52, rxPct: 0.122, ryPct: 0.15 },
  bed: { cx: 0.5, cy: 0.89, wPct: 0.3, hPct: 0.18 },
  trash: { cx: 0.84, cy: 0.54 },
  campfire: { cx: 0.5, cy: 0.5 },
} as const;

export function getGardenCampfirePos(w: number, h: number): {
  cx: number;
  cy: number;
  isCompact: boolean;
} {
  const isCompact = w < 640;
  if (isCompact) {
    return { cx: w * 0.5, cy: h * 0.55, isCompact: true };
  }
  return { cx: w * GARDEN_LAYOUT.campfire.cx, cy: h * GARDEN_LAYOUT.campfire.cy, isCompact: false };
}

export function getGardenPondMetrics(w: number, h: number): {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  isCompact: boolean;
} {
  const isCompact = w < 640;
  if (isCompact) {
    const rx = Math.max(46, Math.min(w * 0.175, 72));
    const ry = Math.max(32, Math.min(h * 0.098, 46));
    return { cx: w * 0.28, cy: h * 0.34, rx, ry, isCompact: true };
  }
  const rx = Math.max(50, Math.min(w * GARDEN_LAYOUT.pond.rxPct, 114));
  const ry = Math.max(38, Math.min(h * GARDEN_LAYOUT.pond.ryPct, 90));
  return { cx: w * GARDEN_LAYOUT.pond.cx, cy: h * GARDEN_LAYOUT.pond.cy, rx, ry, isCompact: false };
}

export function getGardenBedRect(w: number, h: number): {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  isCompact: boolean;
} {
  const isCompact = w < 640;
  if (isCompact) {
    const bedW = Math.max(204, Math.min(w * 0.72, 260));
    const bedH = Math.max(74, Math.min(h * 0.165, 88));
    const cx = w * 0.5;
    const bottomPad = 8;
    const y = h - bedH - bottomPad;
    return { x: cx - bedW / 2, y, w: bedW, h: bedH, cx, cy: y + bedH / 2, isCompact: true };
  }
  const bedW = Math.max(210, Math.min(w * GARDEN_LAYOUT.bed.wPct, 290));
  const bedH = Math.max(82, Math.min(h * GARDEN_LAYOUT.bed.hPct, 108));
  const cx = w * GARDEN_LAYOUT.bed.cx;
  const bottomPad = 10;
  const y = h - bedH - bottomPad;
  return { x: cx - bedW / 2, y, w: bedW, h: bedH, cx, cy: y + bedH / 2, isCompact: false };
}

export function getGardenTrashPos(w: number, h: number): {
  cx: number;
  cy: number;
  isCompact: boolean;
} {
  const isCompact = w < 640;
  if (isCompact) {
    return { cx: w * 0.8, cy: h * 0.35, isCompact: true };
  }
  return { cx: w * GARDEN_LAYOUT.trash.cx, cy: h * GARDEN_LAYOUT.trash.cy, isCompact: false };
}

export const GARDEN_PLOT_COLS = 3;
export const GARDEN_PLOT_ROWS = 2;
export const GARDEN_PLOT_COUNT = GARDEN_PLOT_COLS * GARDEN_PLOT_ROWS;

/**
 * Returns the exact screen center (px) and size of the 6 garden plots (3×2) inside the raised timber bed.
 */
export function getGardenPlotRects(
  w: number,
  h: number
): Array<{ x: number; y: number; w: number; h: number; cx: number; cy: number }> {
  const bed = getGardenBedRect(w, h);
  const padX = Math.max(7, bed.w * 0.045);
  const padY = Math.max(7, bed.h * 0.075);
  const gapX = Math.max(5, bed.w * 0.03);
  const gapY = Math.max(5, bed.h * 0.065);
  const pw = (bed.w - padX * 2 - gapX * (GARDEN_PLOT_COLS - 1)) / GARDEN_PLOT_COLS;
  const ph = (bed.h - padY * 2 - gapY * (GARDEN_PLOT_ROWS - 1)) / GARDEN_PLOT_ROWS;
  const rects = [];
  for (let row = 0; row < GARDEN_PLOT_ROWS; row++) {
    for (let col = 0; col < GARDEN_PLOT_COLS; col++) {
      const x = bed.x + padX + col * (pw + gapX);
      const y = bed.y + padY + row * (ph + gapY);
      rects.push({ x, y, w: pw, h: ph, cx: x + pw / 2, cy: y + ph / 2 });
    }
  }
  return rects;
}

/**
 * Draws the detailed twilight backyard garden static background:
 * layered lawn, wildflowers, wooden fence with lantern posts, stepping-stone path,
 * fish pond basin & pier, raised timber vegetable bed with tilled furrows & garden tools,
 * and stone patio pad for the trash can.
 */
export function drawGardenStatic(g: Graphics, w: number, h: number): void {
  g.clear();
  const pond = getGardenPondMetrics(w, h);
  const bed = getGardenBedRect(w, h);
  const trash = getGardenTrashPos(w, h);
  const isCompact = pond.isCompact;

  // --- 1. Layered Evening Meadow Lawn ---
  g.rect(0, 0, w, h).fill(0x21442f);
  const stripeW = Math.max(34, Math.round(w * 0.055));
  for (let x = 0; x < w; x += stripeW * 2) {
    g.rect(x, 0, stripeW, h).fill({ color: 0x2c573c, alpha: 0.45 });
  }
  // Subtle lawn horizon depth shading
  g.rect(0, h * 0.72, w, h * 0.28).fill({ color: 0x163122, alpha: 0.26 });

  // Soft warm ambient pools aligned to actual responsive coordinates
  const fire = getGardenCampfirePos(w, h);
  g.ellipse(pond.cx, pond.cy, pond.rx * 1.45, pond.ry * 1.4).fill({ color: 0x38bdf8, alpha: 0.1 });
  g.ellipse(bed.cx, bed.cy, bed.w * 0.72, bed.h * 0.9).fill({ color: 0xf59e0b, alpha: 0.08 });
  g.ellipse(trash.cx, trash.cy, isCompact ? 34 : w * 0.068, isCompact ? 30 : h * 0.095).fill({ color: 0x7dd3fc, alpha: 0.08 });
  g.ellipse(fire.cx, fire.cy, isCompact ? 62 : Math.min(w * 0.14, 128), isCompact ? 38 : Math.min(h * 0.16, 86)).fill({ color: 0xfb923c, alpha: 0.14 });

  // --- 2. Timber Perimeter Fence & Garden Lantern Posts ---
  const fenceY = h * 0.18;
  g.rect(0, 0, w, fenceY).fill(0x1b3425);
  // Subtle back hedge silhouette behind the fence
  for (let bx = 0; bx <= w + 24; bx += 36) {
    const br = 22 + ((bx * 17) % 14);
    g.circle(bx, fenceY - 12, br).fill(0x1f472e);
    g.circle(bx - 5, fenceY - 16, br * 0.55).fill({ color: 0x2f6843, alpha: 0.55 });
  }
  // Fence horizontal rails with wood bevels
  g.rect(0, fenceY - 14, w, 6).fill(0x6e472a).stroke({ color: 0x3f2614, width: 1 });
  g.rect(0, fenceY - 14, w, 2).fill({ color: 0x9c6b43, alpha: 0.45 });
  g.rect(0, fenceY - 4, w, 6).fill(0x7c5130).stroke({ color: 0x3f2614, width: 1 });
  g.rect(0, fenceY - 4, w, 2).fill({ color: 0xb07c50, alpha: 0.4 });
  // Fence vertical posts
  const postStep = Math.max(46, Math.round(w * 0.068));
  for (let px = 12; px < w; px += postStep) {
    g.roundRect(px, fenceY - 26, 11, 30, 2.5)
      .fill(0x7d5333)
      .stroke({ color: 0x3e2514, width: 1.2 });
    g.roundRect(px - 1, fenceY - 28, 13, 4.5, 1.5).fill(0x9a6a43);
  }
  // Hanging warm lantern posts (glow animated in drawGardenDynamic)
  for (const lxPct of [0.22, 0.5, 0.78]) {
    const lx = w * lxPct;
    g.rect(lx - 2.5, fenceY - 42, 5, 22).fill(0x52341e);
    g.roundRect(lx - 7, fenceY - 38, 14, 13, 4)
      .fill(0xfde68a)
      .stroke({ color: 0x78350f, width: 1.5 });
    g.rect(lx - 8, fenceY - 40, 16, 3).fill(0x451a03);
    g.rect(lx - 6.5, fenceY - 26, 13, 2.5).fill(0x451a03);
  }

  // --- 3. Winding Cobblestone Stepping-Stone Path ---
  const stones: Array<[number, number, number]> = isCompact
    ? [
        [0.82, 0.24, 0.85],
        [0.72, 0.28, 0.78],
        [0.62, 0.34, 0.82],
        [0.57, 0.43, 0.78],
        [0.39, 0.48, 0.76],
        [0.67, 0.54, 0.78],
        [0.50, 0.70, 0.86],
        [0.32, 0.72, 0.78],
        [0.68, 0.72, 0.78],
      ]
    : [
        [0.86, 0.34, 0.95],
        [0.77, 0.39, 0.86],
        [0.67, 0.42, 0.92],
        [0.60, 0.48, 0.85],
        [0.38, 0.50, 0.85],
        [0.31, 0.54, 0.82],
        [0.50, 0.66, 0.96],
        [0.41, 0.70, 0.84],
        [0.59, 0.70, 0.84],
        [0.73, 0.65, 0.88],
        [0.29, 0.68, 0.86],
      ];
  const stoneUnit = Math.max(8, Math.min(18, w * (isCompact ? 0.025 : 0.018)));
  for (let i = 0; i < stones.length; i++) {
    const [sx, sy, mult] = stones[i];
    const rx = stoneUnit * mult;
    const ry = rx * 0.58;
    const x = w * sx;
    const y = h * sy;
    // Contact shadow & moss rim
    g.ellipse(x + 1.5, y + 2.5, rx + 2, ry + 1.5).fill({ color: 0x102518, alpha: 0.48 });
    g.ellipse(x, y, rx, ry)
      .fill(i % 2 === 0 ? 0xd5cdc0 : 0xc1b7a6)
      .stroke({ color: 0x827866, width: 1.3 });
    g.ellipse(x - rx * 0.2, y - ry * 0.22, rx * 0.45, ry * 0.3).fill({
      color: 0xf5efe6,
      alpha: 0.35,
    });
  }

  // --- 3b. Cozy Central Campfire Ring, Ash Bed & Crossed Logs ---
  const fs = isCompact ? 0.82 : 1.0;
  // Soft warm earth clearing around the firepit
  g.ellipse(fire.cx, fire.cy + 2 * fs, 40 * fs, 22 * fs).fill({ color: 0x2b2418, alpha: 0.52 });
  g.ellipse(fire.cx, fire.cy + 1 * fs, 30 * fs, 16 * fs).fill({ color: 0x3b2f21, alpha: 0.72 });
  // Natural stone ring surrounding firepit (back stones behind logs, front stones below)
  const fireStoneCount = 9;
  for (let i = 0; i < fireStoneCount; i++) {
    const ang = (Math.PI * 2 * i) / fireStoneCount + 0.15;
    const rx = fire.cx + Math.cos(ang) * 23 * fs;
    const ry = fire.cy + Math.sin(ang) * 12.5 * fs;
    const sr = (5.4 + (i % 3) * 0.9) * fs;
    g.ellipse(rx, ry + 1.8 * fs, sr, sr * 0.72).fill({ color: 0x0f1c14, alpha: 0.55 });
    g.ellipse(rx, ry, sr, sr * 0.72)
      .fill(i % 2 === 0 ? 0x9ca3af : 0x6b7280)
      .stroke({ color: 0x374151, width: 1.2 * fs });
    g.ellipse(rx - sr * 0.22, ry - sr * 0.22, sr * 0.42, sr * 0.26).fill({
      color: 0xe5e7eb,
      alpha: 0.35,
    });
  }
  // Charred ash center bed
  g.ellipse(fire.cx, fire.cy + 0.5 * fs, 16 * fs, 8.5 * fs).fill(0x27272a);
  // Crossed timber firewood logs
  const drawLog = (x1: number, y1: number, x2: number, y2: number, color: number) => {
    g.moveTo(x1, y1)
      .lineTo(x2, y2)
      .stroke({ color: 0x2e170a, width: 7.4 * fs, cap: 'round' });
    g.moveTo(x1, y1)
      .lineTo(x2, y2)
      .stroke({ color, width: 4.8 * fs, cap: 'round' });
  };
  drawLog(fire.cx - 14 * fs, fire.cy + 5 * fs, fire.cx + 14 * fs, fire.cy - 4 * fs, 0x7c4520);
  drawLog(fire.cx - 13 * fs, fire.cy - 5 * fs, fire.cx + 14 * fs, fire.cy + 5 * fs, 0x92542b);
  drawLog(fire.cx - 3 * fs, fire.cy + 6 * fs, fire.cx + 6 * fs, fire.cy - 7 * fs, 0x6b3a1a);
  // Cute wooden sitting logs flanking the campfire on desktop
  if (!isCompact) {
    for (const [lx, ly, tilt] of [
      [fire.cx - 66, fire.cy + 20, -1],
      [fire.cx + 66, fire.cy + 20, 1],
    ] as const) {
      g.ellipse(lx, ly + 5, 22, 6.5).fill({ color: 0x0e1f14, alpha: 0.45 });
      g.roundRect(lx - 20, ly - 5, 40, 11, 5)
        .fill(0x8a522a)
        .stroke({ color: 0x3b210e, width: 1.5 });
      g.ellipse(lx + tilt * 18, ly + 0.5, 4.2, 5.4)
        .fill(0xd6a979)
        .stroke({ color: 0x3b210e, width: 1.2 });
      g.ellipse(lx + tilt * 18, ly + 0.5, 1.8, 2.3).fill(0xa46c3e);
    }
  }

  // --- 4. Sculpted Fish Pond Basin & Wooden Pier ---
  const pondX = pond.cx;
  const pondY = pond.cy;
  const pondRx = pond.rx;
  const pondRy = pond.ry;
  const rimPad = isCompact ? 8 : 12;

  // Outer bank shadow
  g.ellipse(pondX, pondY + 4, pondRx + rimPad + 4, pondRy + rimPad + 2).fill({ color: 0x12261a, alpha: 0.55 });
  // Sandy earth & gravel bank rim
  g.ellipse(pondX, pondY, pondRx + rimPad, pondRy + rimPad - 2)
    .fill(0xa2937b)
    .stroke({ color: 0x6b5f4c, width: isCompact ? 1.8 : 2.2 });
  // Deep pond water
  g.ellipse(pondX, pondY, pondRx, pondRy).fill(0x164e63);
  // Inner lagoon depth gradient layers
  g.ellipse(pondX - pondRx * 0.03, pondY + pondRy * 0.04, pondRx * 0.88, pondRy * 0.86).fill(0x1d6f89);
  g.ellipse(pondX - pondRx * 0.08, pondY - pondRy * 0.04, pondRx * 0.68, pondRy * 0.64).fill(0x288ca8);
  g.ellipse(pondX - pondRx * 0.16, pondY - pondRy * 0.14, pondRx * 0.38, pondRy * 0.3).fill({
    color: 0x7dd3fc,
    alpha: 0.24,
  });

  // Natural shoreline rocks & moss boulders
  const rockScale = isCompact ? 0.72 : 1;
  const rocks: Array<[number, number, number, number]> = [
    [-0.96, -0.34, 12, 8.5],
    [-0.78, -0.78, 15, 10],
    [-0.38, -0.98, 11, 8],
    [0.24, -0.97, 13, 9],
    [0.78, -0.68, 10, 7.5],
    [0.98, 0.25, 11, 8],
    [0.64, 0.86, 14, 9.5],
    [-0.12, 0.98, 12, 8.5],
    [-0.68, 0.8, 15, 10],
    [-0.98, 0.38, 10, 7.5],
  ];
  for (const [rxp, ryp, rw0, rh0] of rocks) {
    const rw = rw0 * rockScale;
    const rh = rh0 * rockScale;
    const rx = pondX + pondRx * rxp;
    const ry = pondY + pondRy * ryp;
    g.ellipse(rx + 1.5, ry + 2.5, rw, rh).fill({ color: 0x0f2418, alpha: 0.4 });
    g.ellipse(rx, ry, rw, rh)
      .fill(0x9ca3af)
      .stroke({ color: 0x4b5563, width: 1.3 });
    g.ellipse(rx - rw * 0.22, ry - rh * 0.25, rw * 0.42, rh * 0.32).fill({
      color: 0xe5e7eb,
      alpha: 0.35,
    });
  }

  // Cattail reeds on the upper-left pond bank
  const reedBaseX = pondX - pondRx * 0.72;
  const reedBaseY = pondY - pondRy * 0.68;
  const reedScale = isCompact ? 0.72 : 1;
  for (const [ox, height] of [
    [-10, 26],
    [-3, 32],
    [5, 24],
    [12, 29],
  ]) {
    const rh = height * reedScale;
    g.moveTo(reedBaseX + ox * reedScale, reedBaseY)
      .lineTo(reedBaseX + (ox + 2) * reedScale, reedBaseY - rh)
      .stroke({ color: 0x4d7c0f, width: 2.2 * reedScale });
    g.roundRect(reedBaseX + (ox - 0.5) * reedScale, reedBaseY - rh + 2, 5 * reedScale, 10 * reedScale, 2.5 * reedScale).fill(0x78350f);
  }

  // Wooden fishing pier deck on the pond's right edge
  const pierW = isCompact ? Math.max(26, w * 0.08) : Math.max(38, w * 0.056);
  const pierH = isCompact ? Math.max(18, h * 0.048) : Math.max(24, h * 0.064);
  const pierX = pondX + pondRx * 0.6;
  const pierY = pondY - pierH * 0.5;
  // Pier shadow in water
  g.roundRect(pierX - 1, pierY + 5, pierW + 2, pierH, 4).fill({ color: 0x0c2d3d, alpha: 0.45 });
  // Support pilings
  g.circle(pierX + 4, pierY + pierH + 2, isCompact ? 3 : 4).fill(0x523117);
  g.circle(pierX + pierW - 5, pierY + pierH + 2, isCompact ? 3 : 4).fill(0x523117);
  // Planks
  g.roundRect(pierX, pierY, pierW, pierH, 4)
    .fill(0xa06d42)
    .stroke({ color: 0x4f2e15, width: 1.6 });
  const plankCount = isCompact ? 4 : 5;
  for (let i = 1; i < plankCount; i++) {
    const px = pierX + (pierW / plankCount) * i;
    g.moveTo(px, pierY + 2).lineTo(px, pierY + pierH - 2).stroke({ color: 0x5c371c, width: 1.2 });
  }
  // Corner bollards
  g.circle(pierX + 4, pierY + 2, isCompact ? 2.8 : 3.8).fill(0x7c4d27).stroke({ color: 0x3b210e, width: 1 });
  g.circle(pierX + 4, pierY + pierH - 2, isCompact ? 2.8 : 3.8).fill(0x7c4d27).stroke({ color: 0x3b210e, width: 1 });

  // --- 5. Raised Timber Vegetable Bed with Tilled Soil Furrows ---
  const bedW = bed.w;
  const bedH = bed.h;
  const bedX = bed.x;
  const bedY = bed.y;

  // Bed drop shadow
  g.roundRect(bedX + 4, bedY + 7, bedW, bedH, isCompact ? 12 : 16).fill({ color: 0x0f2216, alpha: 0.55 });
  // Outer thick timber box frame
  g.roundRect(bedX, bedY, bedW, bedH, isCompact ? 11 : 14)
    .fill(0x8e5b31)
    .stroke({ color: 0x462812, width: isCompact ? 2.2 : 2.8 });
  // Top timber bevel highlight
  g.roundRect(bedX + 3, bedY + 3, bedW - 6, bedH - 6, isCompact ? 9 : 11).stroke({
    color: 0xc28d5b,
    width: 1.4,
    alpha: 0.5,
  });
  // Dark rich garden soil base
  const frameInset = isCompact ? 6.5 : 9;
  g.roundRect(bedX + frameInset, bedY + frameInset, bedW - frameInset * 2, bedH - frameInset * 2, isCompact ? 7 : 9)
    .fill(0x3f2414)
    .stroke({ color: 0x261409, width: 1.6 });

  // Wooden corner posts & iron nail dots
  for (const [cx, cy] of [
    [bedX + 5, bedY + 5],
    [bedX + bedW - 5, bedY + 5],
    [bedX + 5, bedY + bedH - 5],
    [bedX + bedW - 5, bedY + bedH - 5],
  ]) {
    g.circle(cx, cy, isCompact ? 3.5 : 4.5).fill(0x6b401e).stroke({ color: 0x3b200b, width: 1.2 });
    g.circle(cx, cy, 1.2).fill(0xd6d3d1);
  }

  // Bamboo trellis poles standing behind the back edge of the bed
  const trellisY = bedY - 1;
  const trellisH = isCompact ? 14 : 22;
  for (let i = 0; i < 4; i++) {
    const tx = bedX + bedW * (0.16 + i * 0.22);
    g.rect(tx - 1.8, trellisY - trellisH, 3.6, trellisH + 2).fill(0xb5a642).stroke({ color: 0x5c521b, width: 1 });
  }
  g.rect(bedX + bedW * 0.14, trellisY - trellisH * 0.68, bedW * 0.72, 2.6)
    .fill(0xc9b94f)
    .stroke({ color: 0x5c521b, width: 0.8 });

  // 4 Individual Tilled Soil Plots with 3D Furrows
  const plotRects = getGardenPlotRects(w, h);
  for (const r of plotRects) {
    // Plot recessed frame border
    g.roundRect(r.x, r.y, r.w, r.h, isCompact ? 6 : 8)
      .fill(0x4f2e19)
      .stroke({ color: 0x6b4126, width: 1.3 });
    // Horizontal tilled soil ridges
    const rows = isCompact ? 3 : 4;
    const ridgeH = (r.h - 10) / rows;
    for (let j = 0; j < rows; j++) {
      const ry = r.y + 5 + j * ridgeH;
      // Dark furrow trough
      g.roundRect(r.x + 5, ry + ridgeH * 0.45, r.w - 10, ridgeH * 0.42, 2.5).fill(0x2e190d);
      // Warm sunlit ridge crest
      g.roundRect(r.x + 5, ry + 1, r.w - 10, ridgeH * 0.48, 2.5).fill(0x633b21);
    }
    // Tiny wood corner marker pegs
    g.circle(r.x + 3, r.y + 3, 1.8).fill(0x9a6b3e);
    g.circle(r.x + r.w - 3, r.y + 3, 1.8).fill(0x9a6b3e);
  }

  // Cute gardening props next to the raised bed (tucked neatly on compact screens)
  if (!isCompact || bedX > 28) {
    const wcX = bedX - (isCompact ? 16 : 24);
    const wcY = bedY + bedH - (isCompact ? 12 : 18);
    g.ellipse(wcX, wcY + 8, isCompact ? 10 : 14, isCompact ? 3.5 : 5).fill({ color: 0x102518, alpha: 0.45 });
    g.moveTo(wcX + 5, wcY + 1).lineTo(wcX + (isCompact ? 13 : 18), wcY - 5).stroke({ color: 0x15803d, width: isCompact ? 2.6 : 3.5 });
    g.circle(wcX + (isCompact ? 13.5 : 18.5), wcY - 5.5, isCompact ? 2.2 : 3).fill(0x86efac);
    g.circle(wcX - 6, wcY - 2, isCompact ? 4 : 5.5).stroke({ color: 0x166534, width: isCompact ? 2 : 2.5 });
    g.roundRect(wcX - 5.5, wcY - 3.5, isCompact ? 12 : 16, isCompact ? 10 : 13, 3.5)
      .fill(0x22c55e)
      .stroke({ color: 0x14532d, width: 1.3 });
    g.roundRect(wcX - 4, wcY - 2, isCompact ? 7 : 10, 2.5, 1.2).fill({ color: 0x86efac, alpha: 0.65 });
  }

  // Little burlap seed sack resting on top-right corner of the bed
  if (!isCompact || w - (bedX + bedW) > 26) {
    const sackX = bedX + bedW + (isCompact ? 14 : 18);
    const sackY = bedY + (isCompact ? 14 : 20);
    g.ellipse(sackX, sackY + 8, isCompact ? 7.5 : 10, isCompact ? 3 : 4).fill({ color: 0x102518, alpha: 0.45 });
    g.roundRect(sackX - (isCompact ? 6 : 8), sackY - 5, isCompact ? 12 : 16, isCompact ? 12 : 15, 4)
      .fill(0xc8a97e)
      .stroke({ color: 0x6b4f2a, width: 1.3 });
    g.rect(sackX - 4, sackY - 6, 8, 2.5).fill(0x9a6b3e);
    g.circle(sackX, sackY + 2, isCompact ? 2.5 : 3.2).fill(0x4ade80);
  }

  // --- 5b. Garden Trash Can (for discarding unwanted ingredients) ---
  const trX = trash.cx;
  const trY = trash.cy;
  const ts = isCompact ? 0.72 : 0.84;
  // Stone pad under trash can
  g.ellipse(trX, trY + 21 * ts, 26 * ts, 9 * ts).fill({ color: 0x102518, alpha: 0.5 });
  g.ellipse(trX, trY + 19 * ts, 23 * ts, 7.5 * ts)
    .fill(0x9ca3af)
    .stroke({ color: 0x4b5563, width: 1.4 });
  // Can tapered metal body
  g.poly([
    trX - 15 * ts, trY - 12 * ts,
    trX + 15 * ts, trY - 12 * ts,
    trX + 12 * ts, trY + 18 * ts,
    trX - 12 * ts, trY + 18 * ts,
  ])
    .fill(0x64748b)
    .stroke({ color: 0x1e293b, width: 2 * ts });
  // Subtle left metallic sheen
  g.poly([
    trX - 12 * ts, trY - 10 * ts,
    trX - 6 * ts, trY - 10 * ts,
    trX - 5 * ts, trY + 16 * ts,
    trX - 9.5 * ts, trY + 16 * ts,
  ]).fill({ color: 0xe2e8f0, alpha: 0.3 });
  // Vertical ribs
  for (const rx of [-5, 0, 5]) {
    g.moveTo(trX + rx * ts, trY - 7 * ts)
      .lineTo(trX + rx * 0.85 * ts, trY + 14 * ts)
      .stroke({ color: 0x334155, width: 1.5 * ts, cap: 'round' });
  }
  // Rim collar
  g.roundRect(trX - 17 * ts, trY - 15 * ts, 34 * ts, 5 * ts, 2.5 * ts)
    .fill(0x94a3b8)
    .stroke({ color: 0x1e293b, width: 1.8 * ts });
  // Domed lid + handle
  g.roundRect(trX - 16 * ts, trY - 22 * ts, 32 * ts, 8 * ts, 4 * ts)
    .fill(0x475569)
    .stroke({ color: 0x1e293b, width: 1.8 * ts });
  g.roundRect(trX - 5.5 * ts, trY - 26 * ts, 11 * ts, 4.5 * ts, 2 * ts)
    .fill(0xcbd5e1)
    .stroke({ color: 0x1e293b, width: 1.4 * ts });
  // Top highlight on lid
  g.roundRect(trX - 11 * ts, trY - 20.5 * ts, 16 * ts, 2.2 * ts, 1.1 * ts).fill({ color: 0xf1f5f9, alpha: 0.4 });

  // --- 6. Scattered Wildflower Clusters & Grass Blades ---
  const tufts: Array<[number, number, number]> = [
    [0.08, 0.27, 0xfef08a],
    [0.10, 0.84, 0xfda4af],
    [0.44, 0.26, 0xffffff],
    [0.24, 0.88, 0xfef08a],
    [0.68, 0.26, 0xfda4af],
    [0.79, 0.88, 0xffffff],
    [0.92, 0.28, 0xfef08a],
    [0.93, 0.78, 0xfda4af],
    [0.06, 0.56, 0xffffff],
    [0.54, 0.31, 0xfda4af],
  ];
  for (let i = 0; i < tufts.length; i++) {
    const [tx, ty, color] = tufts[i];
    const x = w * tx;
    const y = h * ty;
    g.moveTo(x - 5, y + 3).lineTo(x - 8, y - 3).stroke({ color: 0x4ade80, width: 1.8 });
    g.moveTo(x, y + 3).lineTo(x, y - 5).stroke({ color: 0x22c55e, width: 1.8 });
    g.moveTo(x + 5, y + 3).lineTo(x + 8, y - 2).stroke({ color: 0x4ade80, width: 1.8 });
    g.circle(x - 2, y - 3, 2.6).fill(color);
    g.circle(x + 4, y - 1, 2.1).fill(color);
    g.circle(x - 2, y - 3, 0.9).fill(0xf59e0b);
  }
}

/** Draw an individual animated PixiJS crop inside a soil plot. */
function drawCropGraphic(
  g: Graphics,
  cx: number,
  cy: number,
  scale: number,
  plot: GardenPlotVisual,
  timeSec: number,
  seed: number
): void {
  const sway = Math.sin(timeSec * 2.7 + seed * 1.9) * 2.4 * scale;

  if (plot.status === 'empty') {
    return;
  }

  // Soft contact shadow under plant
  g.ellipse(cx, cy + 7 * scale, 11 * scale, 4.5 * scale).fill({ color: 0x201007, alpha: 0.42 });

  if (plot.status === 'growing') {
    const p = Math.max(0.05, Math.min(1, plot.progress));
    // Progress bar nestled cleanly along the bottom of the soil plot
    const barW = 34 * scale;
    const barH = 4 * scale;
    const barX = cx - barW / 2;
    const barY = cy + 14 * scale;
    g.roundRect(barX, barY, barW, barH, 2).fill({ color: 0x1c1917, alpha: 0.72 });
    g.roundRect(barX, barY, barW * p, barH, 2).fill(p > 0.7 ? 0x84cc16 : 0x38bdf8);

    if (p < 0.35) {
      // Newly planted seeds & baby sprout
      g.circle(cx - 5 * scale, cy + 4 * scale, 2.2 * scale).fill(0xd9b382);
      g.circle(cx + 5 * scale, cy + 5 * scale, 2.2 * scale).fill(0xd9b382);
      g.moveTo(cx, cy + 5 * scale)
        .lineTo(cx + sway * 0.4, cy - 3 * scale)
        .stroke({ color: 0x4ade80, width: 2.2 * scale });
      g.ellipse(cx - 4 * scale + sway * 0.4, cy - 4 * scale, 4.5 * scale, 2.5 * scale).fill(
        0x86efac
      );
      g.ellipse(cx + 4 * scale + sway * 0.4, cy - 4 * scale, 4.5 * scale, 2.5 * scale).fill(
        0x4ade80
      );
    } else if (p < 0.7) {
      // Growing leafy seedling + tiny water glint
      const stemH = 11 * scale;
      g.moveTo(cx, cy + 6 * scale)
        .lineTo(cx + sway * 0.7, cy + 6 * scale - stemH)
        .stroke({ color: 0x16a34a, width: 2.6 * scale });
      g.ellipse(cx - 7 * scale + sway * 0.7, cy - 2 * scale, 7 * scale, 3.8 * scale).fill(0x22c55e);
      g.ellipse(cx + 7 * scale + sway * 0.7, cy - 1 * scale, 7 * scale, 3.8 * scale).fill(0x4ade80);
      g.ellipse(cx + sway * 0.9, cy - 7 * scale, 4.5 * scale, 5.5 * scale).fill(0x86efac);
    } else {
      // Almost mature plump leafy clump
      const swell = 0.85 + p * 0.2;
      g.circle(cx - 8 * scale + sway * 0.5, cy + 1 * scale, 7.5 * scale * swell).fill(0x15803d);
      g.circle(cx + 8 * scale + sway * 0.5, cy + 1 * scale, 7.5 * scale * swell).fill(0x16a34a);
      g.circle(cx + sway * 0.7, cy - 3 * scale, 8.5 * scale * swell).fill(0x22c55e);
      g.circle(cx + sway * 0.8, cy - 5 * scale, 5 * scale * swell).fill(0x86efac);
    }

    // Sparkling water droplets while growing
    const dropPhase = (timeSec * 1.4 + seed * 0.7) % 1;
    g.circle(
      cx + Math.sin(seed * 3) * 10 * scale,
      cy - 8 * scale - dropPhase * 8 * scale,
      1.8 * scale
    ).fill({ color: 0x7dd3fc, alpha: (1 - dropPhase) * 0.85 });
    return;
  }

  // --- READY TO HARVEST: Mystery Crop (identity hidden until harvested so luck buffs apply cleanly) ---
  const bob = Math.sin(timeSec * 4.2 + seed * 1.3) * 1.8 * scale;
  const cropY = cy + bob;

  // Soft neutral mint-amber mystery aura pulsing gently
  const auraAlpha = 0.26 + Math.sin(timeSec * 4.6 + seed) * 0.11;
  g.circle(cx, cropY - 2 * scale, 17 * scale).fill({
    color: 0xa7f3d0,
    alpha: auraAlpha,
  });

  // Plump mystery leafy bundle (generic shape so no player can tell which crop it is)
  g.circle(cx - 9.5 * scale + sway * 0.3, cropY + 1 * scale, 8 * scale)
    .fill(0x15803d)
    .stroke({ color: 0x052e16, width: 1.2 * scale });
  g.circle(cx + 9.5 * scale + sway * 0.3, cropY + 1 * scale, 8 * scale)
    .fill(0x15803d)
    .stroke({ color: 0x052e16, width: 1.2 * scale });
  g.circle(cx + sway * 0.4, cropY - 5 * scale, 9 * scale)
    .fill(0x22c55e)
    .stroke({ color: 0x14532d, width: 1.2 * scale });
  g.circle(cx + sway * 0.45, cropY - 1 * scale, 9 * scale).fill(0x22c55e);
  g.circle(cx + sway * 0.5, cropY - 2 * scale, 5.8 * scale).fill(0x86efac);

  // Cute mystery badge bubble with "?" hovering above the ready crop
  const qBob = Math.sin(timeSec * 5 + seed * 1.7) * 2.5 * scale;
  const qx = cx + sway * 0.4;
  const qy = cropY - 16 * scale + qBob;
  g.circle(qx, qy, 7.2 * scale)
    .fill(0xfef3c7)
    .stroke({ color: 0xd97706, width: 1.5 * scale });
  // Stylized "?" glyph drawn crisply with clean isolated paths (no stray connecting lines)
  const qArcX = qx;
  const qArcY = qy - 1.4 * scale;
  const qArcR = 2.2 * scale;
  const qStart = Math.PI * 1.05;
  const qEnd = Math.PI * 0.2;
  g.beginPath()
    .moveTo(qArcX + Math.cos(qStart) * qArcR, qArcY + Math.sin(qStart) * qArcR)
    .arc(qArcX, qArcY, qArcR, qStart, qEnd)
    .lineTo(qx, qy + 1.8 * scale)
    .stroke({
      color: 0x92400e,
      width: 1.55 * scale,
      cap: 'round',
      join: 'round',
    });
  g.circle(qx, qy + 4.0 * scale, 1.05 * scale).fill(0x92400e);

  // Rising soft mystery sparkle
  const sp = (timeSec * 1.1 + seed * 0.6) % 1;
  const spX = cx + Math.cos(timeSec * 2 + seed) * 10 * scale;
  const spY = cropY - 10 * scale - sp * 14 * scale;
  const spA = Math.sin(sp * Math.PI);
  g.circle(spX, spY, 2.2 * scale).fill({
    color: 0xfef08a,
    alpha: spA * 0.9,
  });
}

/**
 * Draws every animated element inside the backyard garden at 60fps:
 * lantern glow halos, swimming koi fish, lily pads, water ripples, fishing bobber,
 * multi-stage swaying crops, illustrated freezer chest with cold mist, and drifting fireflies.
 */
export function drawGardenDynamic(
  g: Graphics,
  w: number,
  h: number,
  timeSec: number,
  state?: GardenVisualState
): void {
  g.clear();
  const s = Math.max(0.75, Math.min(1.2, w / 900));

  // --- 1. Pulsing Warm Fence Lantern Glow Halos ---
  const fenceY = h * 0.18;
  for (let i = 0; i < 3; i++) {
    const lxPct = [0.22, 0.5, 0.78][i];
    const lx = w * lxPct;
    const pulse = 0.2 + Math.sin(timeSec * 2.5 + i * 1.7) * 0.06;
    g.circle(lx, fenceY - 30, 38 * s).fill({ color: 0xfbbf24, alpha: pulse });
    g.circle(lx, fenceY - 30, 18 * s).fill({ color: 0xfef08a, alpha: pulse * 1.3 });
  }

  // --- 2. Fish Pond Live Life (Swimming Fish, Lily Pads, Ripples, Bobber) ---
  const pond = getGardenPondMetrics(w, h);
  const pondX = pond.cx;
  const pondY = pond.cy;
  const pondRx = pond.rx;
  const pondRy = pond.ry;
  const activeFishers = state?.activeFishers ?? [];
  const hasAnyBite =
    state?.fishState === 'bite' || activeFishers.some((f) => f.state === 'bite');
  const fishState = hasAnyBite ? 'bite' : (state?.fishState ?? 'idle');

  // Swimming koi / fish silhouettes gently cruising beneath the surface
  const fishes: Array<{ color: number; speed: number; phase: number; radiusX: number; radiusY: number }> = [
    { color: 0xfb923c, speed: 0.65, phase: 0, radiusX: 0.48, radiusY: 0.42 },
    { color: 0xfef08a, speed: -0.5, phase: 2.1, radiusX: 0.34, radiusY: 0.55 },
    { color: 0x38bdf8, speed: 0.8, phase: 4.3, radiusX: 0.56, radiusY: 0.3 },
  ];
  for (const f of fishes) {
    const spd = fishState === 'bite' ? f.speed * 2.1 : f.speed;
    const ang = timeSec * spd + f.phase;
    const fx = pondX + Math.cos(ang) * pondRx * f.radiusX;
    const fy = pondY + Math.sin(ang * 1.5) * pondRy * f.radiusY;
    const tailWag = Math.sin(timeSec * (fishState === 'bite' ? 18 : 9) + f.phase) * 3.5 * s;
    // Shadow
    g.ellipse(fx, fy + 3 * s, 9 * s, 4.5 * s).fill({ color: 0x083344, alpha: 0.35 });
    // Body
    g.ellipse(fx, fy, 8.5 * s, 4 * s).fill({ color: f.color, alpha: 0.72 });
    // Little wagging tail
    g.circle(fx - Math.sign(f.speed) * 9 * s, fy + tailWag * 0.4, 3.2 * s).fill({
      color: f.color,
      alpha: 0.6,
    });
  }

  // Gently bobbing Lily Pads & Pink Lotus Blossoms
  const pads: Array<[number, number, number, boolean]> = [
    [-0.48, -0.34, 15, true],
    [-0.28, 0.52, 13, false],
    [0.24, -0.56, 12, true],
  ];
  for (let i = 0; i < pads.length; i++) {
    const [pxp, pyp, r, hasFlower] = pads[i];
    const lx = pondX + pondRx * pxp + Math.sin(timeSec * 1.3 + i) * 2 * s;
    const ly = pondY + pondRy * pyp + Math.cos(timeSec * 1.1 + i) * 1.5 * s;
    g.circle(lx, ly, r * s).fill(0x22c55e).stroke({ color: 0x14532d, width: 1.2 });
    // Tiny notch cutout
    g.moveTo(lx, ly).lineTo(lx + r * s, ly - 3 * s).lineTo(lx + r * s, ly + 4 * s).fill(0x1d6f89);
    if (hasFlower) {
      g.circle(lx - 2 * s, ly - 2 * s, 5.2 * s).fill(0xfda4af);
      g.circle(lx - 2 * s, ly - 2 * s, 2.4 * s).fill(0xfef08a);
    }
  }

  // Animated water ripple rings
  for (let i = 0; i < 2; i++) {
    const rp = (timeSec * 0.48 + i * 0.5) % 1;
    g.ellipse(
      pondX - 6 * s,
      pondY + 2 * s,
      (16 + rp * pondRx * 0.62),
      (10 + rp * pondRy * 0.58)
    ).stroke({ color: 0xe0f2fe, width: 1.4, alpha: (1 - rp) * 0.42 });
  }

  // Synced fishing rods, lines, bobbers & bite alerts for every active fisher
  const fishersToDraw =
    activeFishers.length > 0
      ? activeFishers
      : state?.fishState === 'waiting' || state?.fishState === 'bite'
        ? [
            {
              id: '_local',
              xPct: ((pondX + pondRx * 0.92 + 12) / w) * 100,
              yPct: (pondY / h) * 100 + 4,
              state: state.fishState,
            },
          ]
        : [];

  for (let i = 0; i < fishersToDraw.length; i++) {
    const fisher = fishersToDraw[i];
    const isBite = fisher.state === 'bite';
    let idHash = 0;
    for (let k = 0; k < fisher.id.length; k++) {
      idHash = (idHash * 31 + fisher.id.charCodeAt(k)) | 0;
    }
    const spreadAng = ((Math.abs(idHash) % 100) / 100 - 0.5) * 1.1;
    const spreadDist = 0.08 + ((Math.abs(idHash >> 4) % 100) / 100) * 0.24;
    const bx = pondX + Math.sin(spreadAng) * pondRx * 0.46 + (fishersToDraw.length === 1 ? pondRx * 0.12 : 0);
    const byBase = pondY + Math.cos(spreadAng) * pondRy * spreadDist;
    const plunge = isBite
      ? Math.sin(timeSec * 28 + i) * 5 * s
      : Math.sin(timeSec * 4 + i * 1.3) * 2 * s;
    const by = byBase + plunge;

    // Angled wooden fishing rod + taut line from fisher's hand toward bobber
    const fx = (fisher.xPct / 100) * w;
    const fy = (fisher.yPct / 100) * h - 18 * s;
    const dirSign = fx >= pondX ? -1 : 1;
    const rodTipX = fx + dirSign * (24 * s) + (isBite ? dirSign * Math.sin(timeSec * 24 + i) * 2.5 * s : 0);
    const rodTipY = fy - 18 * s + (isBite ? Math.sin(timeSec * 24 + i) * 3.5 * s : 0);
    g.moveTo(fx + dirSign * 6 * s, fy + 4 * s)
      .quadraticCurveTo(fx + dirSign * 16 * s, fy - 12 * s, rodTipX, rodTipY)
      .stroke({ color: 0x92400e, width: 2.8 * s, cap: 'round' });
    g.moveTo(rodTipX, rodTipY)
      .quadraticCurveTo((rodTipX + bx) * 0.5, Math.min(rodTipY, by) + (isBite ? 2 * s : 14 * s), bx, by - 3 * s)
      .stroke({ color: isBite ? 0xfef08a : 0xf1f5f9, width: isBite ? 1.5 : 1.0, alpha: 0.85 });

    // Expanding ripple ring
    const ringSpd = isBite ? 2.6 : 1.0;
    const bp = (timeSec * ringSpd + i * 0.37) % 1;
    g.ellipse(bx, by + 2 * s, (8 + bp * 26) * s, (5 + bp * 16) * s).stroke({
      color: isBite ? 0xfde047 : 0xffffff,
      width: isBite ? 2.6 : 1.5,
      alpha: (1 - bp) * 0.85,
    });
    // Red & white fishing float
    g.circle(bx, by - 2 * s, 5.5 * s).fill(0xffffff).stroke({ color: 0x1e293b, width: 1 });
    g.circle(bx, by - 4 * s, 4.2 * s).fill(0xef4444);

    // Floating exclamation indicator when biting (visible to all players!)
    if (isBite) {
      const bobEx = by - 20 * s + Math.sin(timeSec * 20 + i) * 3 * s;
      g.roundRect(bx - 3 * s, bobEx - 10 * s, 6 * s, 11 * s, 2.5 * s)
        .fill(0xfde047)
        .stroke({ color: 0x713f12, width: 1.2 });
      g.circle(bx, bobEx + 4 * s, 2.4 * s)
        .fill(0xfde047)
        .stroke({ color: 0x713f12, width: 1.1 });
    }
  }

  // --- 3. Multi-Stage Animated Crops in the 6 Tilled Soil Plots ---
  const plotRects = getGardenPlotRects(w, h);
  const plots = state?.plots ?? [];
  for (let i = 0; i < plotRects.length; i++) {
    const plot = plots[i] ?? { status: 'empty' as const, progress: 0, cropId: null };
    const cellScale = Math.max(0.56, Math.min(s * 0.88, Math.min(plotRects[i].w / 68, plotRects[i].h / 46)));
    drawCropGraphic(g, plotRects[i].cx, plotRects[i].cy - 1.5 * cellScale, cellScale, plot, timeSec, i + 1);
  }

  // --- 3b. Cozy Animated Central Campfire (glow pool, flickering layered flames, embers) ---
  const fire = getGardenCampfirePos(w, h);
  const fs = fire.isCompact ? 0.82 : 1.0;
  const fPulse = 0.5 + 0.5 * Math.sin(timeSec * 6.5);
  const fFlicker = Math.sin(timeSec * 14) * 2.1 * fs;
  const fSway = Math.cos(timeSec * 9.5) * 1.8 * fs;
  // Warm flickering ambient firelight pool cast on surrounding meadow & stones
  g.ellipse(fire.cx, fire.cy + 2 * fs, (68 + fPulse * 12) * fs, (36 + fPulse * 6) * fs).fill({
    color: 0xf97316,
    alpha: 0.14 + fPulse * 0.06,
  });
  g.ellipse(fire.cx, fire.cy + 1 * fs, (38 + fPulse * 6) * fs, (21 + fPulse * 3.5) * fs).fill({
    color: 0xfbbf24,
    alpha: 0.22 + fPulse * 0.08,
  });
  // Glowing hot charcoal embers between logs
  g.ellipse(fire.cx, fire.cy + 1 * fs, 12 * fs, 5.8 * fs).fill({
    color: 0xea580c,
    alpha: 0.78 + fPulse * 0.2,
  });
  // Outer red-orange flame tongues
  g.poly([
    fire.cx - 11.5 * fs, fire.cy + 1 * fs,
    fire.cx - 13 * fs, fire.cy - 9 * fs + fFlicker * 0.5,
    fire.cx - 5.5 * fs + fSway * 0.4, fire.cy - 18 * fs - fFlicker * 0.7,
    fire.cx - 1 * fs, fire.cy - 11 * fs,
    fire.cx + 1.5 * fs + fSway, fire.cy - 28 * fs - fFlicker,
    fire.cx + 6.5 * fs, fire.cy - 14 * fs,
    fire.cx + 11.5 * fs - fSway * 0.5, fire.cy - 20 * fs + fFlicker * 0.4,
    fire.cx + 12 * fs, fire.cy + 1 * fs,
  ]).fill({ color: 0xf97316, alpha: 0.94 });
  // Mid bright amber flame body
  g.poly([
    fire.cx - 7.5 * fs, fire.cy + 1 * fs,
    fire.cx - 7 * fs, fire.cy - 9 * fs,
    fire.cx - 1 * fs + fSway * 0.7, fire.cy - 21 * fs - fFlicker * 0.8,
    fire.cx + 4.5 * fs, fire.cy - 10 * fs,
    fire.cx + 7.5 * fs, fire.cy + 1 * fs,
  ]).fill({ color: 0xfacc15, alpha: 0.96 });
  // Hot pale cream inner core flame
  g.ellipse(fire.cx + fSway * 0.25, fire.cy - 4.5 * fs, 4.4 * fs, (6.5 + fPulse * 1.4) * fs).fill({
    color: 0xfef9c3,
    alpha: 0.95,
  });
  // Rising glowing embers / sparks drifting gently skyward
  for (let i = 0; i < 6; i++) {
    const ep = (timeSec * (0.58 + (i % 3) * 0.14) + i * 0.21) % 1;
    const ex = fire.cx + Math.sin(timeSec * 3.1 + i * 2.1) * (10 + ep * 12) * fs;
    const ey = fire.cy - 10 * fs - ep * 38 * fs;
    const ea = (1 - ep) * 0.92;
    g.circle(ex, ey, (2.2 - ep * 1.1) * fs).fill({
      color: i % 2 === 0 ? 0xfef08a : 0xfb923c,
      alpha: ea,
    });
  }

  // --- 4. Peaceful Drifting Fireflies over the Garden ---
  for (let i = 0; i < 10; i++) {
    const px = ((i * 97.3) % 88 + 6) / 100;
    const py = ((i * 53.7) % 62 + 24) / 100;
    const fxPos = w * px + Math.sin(timeSec * (0.7 + (i % 3) * 0.2) + i) * 18 * s;
    const fyPos = h * py + Math.cos(timeSec * (0.9 + (i % 2) * 0.25) + i * 2) * 11 * s;
    const glow = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * 2.8 + i * 1.4), 2);
    g.circle(fxPos, fyPos, 6 * s).fill({ color: 0xfde047, alpha: glow * 0.24 });
    g.circle(fxPos, fyPos, 2 * s).fill({ color: 0xfef9c3, alpha: glow * 0.92 });
  }
}

export interface GardenActionAnim {
  plotIdx: number;
  kind: 'plant' | 'water' | 'harvest';
  cropId?: string | null;
  elapsed: number;
  duration: number;
}

/**
 * Draws active 60fps planting (seeds + soil puff), watering (tilted watering can + droplets + ripples),
 * and harvesting (bouncing pop-up veggie + golden ring) animations right on the target garden plot.
 */
export function drawGardenActionAnims(
  g: Graphics,
  w: number,
  h: number,
  anims: GardenActionAnim[]
): void {
  if (anims.length === 0) return;
  const s = Math.max(0.75, Math.min(1.2, w / 900));
  const rects = getGardenPlotRects(w, h);

  for (const a of anims) {
    const r = rects[a.plotIdx];
    if (!r) continue;
    const t = Math.max(0, Math.min(1, a.elapsed / a.duration));
    const cx = r.cx;
    const cy = r.cy;

    if (a.kind === 'plant') {
      // 1. Seed pouch shaking slightly above & dropping golden seeds onto tilled furrows
      const pouchAlpha = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
      const shake = Math.sin(t * Math.PI * 6) * 3 * s;
      const px = cx + shake;
      const py = cy - 28 * s + Math.sin(t * Math.PI) * 3 * s;
      g.roundRect(px - 8 * s, py - 9 * s, 16 * s, 15 * s, 4 * s)
        .fill({ color: 0xd6b07c, alpha: pouchAlpha })
        .stroke({ color: 0x6b4423, width: 1.3 * s, alpha: pouchAlpha });
      g.circle(px, py - 1 * s, 2.8 * s).fill({ color: 0x4ade80, alpha: pouchAlpha });

      // Arcing seed dots falling into the soil
      for (let i = 0; i < 6; i++) {
        const sp = Math.max(0, Math.min(1, (t - i * 0.06) / 0.52));
        if (sp <= 0 || sp >= 1) continue;
        const ox = (i - 2.5) * 6.5 * s;
        const sx = cx + ox * sp;
        const sy = py + 5 * s + sp * (cy - py + 2 * s) - Math.sin(sp * Math.PI) * 8 * s;
        g.circle(sx, sy, 2.4 * s).fill({ color: 0xfde68a, alpha: 1 - sp * 0.3 });
      }

      // Warm soil puff expanding once seeds land
      if (t > 0.35) {
        const pt = (t - 0.35) / 0.65;
        for (let i = 0; i < 5; i++) {
          const ang = (Math.PI * 2 * i) / 5 + 0.3;
          const dist = pt * 18 * s;
          g.circle(cx + Math.cos(ang) * dist, cy + 4 * s + Math.sin(ang) * dist * 0.45, (4.5 - pt * 2.5) * s).fill({
            color: 0xa16207,
            alpha: (1 - pt) * 0.65,
          });
        }
      }
    } else if (a.kind === 'water') {
      // 2. Cute green tilted watering can hovering over the plot + pouring sparkling droplets
      const fade = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22;
      const canX = cx + 22 * s;
      const canY = cy - 26 * s;
      const spoutX = cx + 6 * s;
      const spoutY = cy - 17 * s;

      // Spout
      g.moveTo(canX - 4 * s, canY + 4 * s)
        .lineTo(spoutX, spoutY)
        .stroke({ color: 0x15803d, width: 4 * s, alpha: fade });
      g.circle(spoutX - 1 * s, spoutY, 3.2 * s).fill({ color: 0x86efac, alpha: fade });
      // Handle
      g.circle(canX + 9 * s, canY - 2 * s, 5.5 * s).stroke({
        color: 0x166534,
        width: 2.5 * s,
        alpha: fade,
      });
      // Body
      g.roundRect(canX - 8 * s, canY - 6 * s, 17 * s, 13 * s, 4 * s)
        .fill({ color: 0x22c55e, alpha: fade })
        .stroke({ color: 0x14532d, width: 1.4 * s, alpha: fade });
      g.roundRect(canX - 5 * s, canY - 4 * s, 10 * s, 3 * s, 1.5 * s).fill({
        color: 0x86efac,
        alpha: fade * 0.75,
      });

      // Pouring stream of sky-blue water droplets
      for (let i = 0; i < 8; i++) {
        const dp = (t * 2.1 + i * 0.14) % 1;
        if (t > 0.85 && dp < 0.3) continue;
        const spread = ((i % 3) - 1) * 5 * s;
        const dx = spoutX - dp * 10 * s + spread * dp;
        const dy = spoutY + 3 * s + dp * (cy - spoutY + 5 * s);
        g.ellipse(dx, dy, 2.2 * s, 3.6 * s).fill({
          color: i % 2 === 0 ? 0x38bdf8 : 0xbae6fd,
          alpha: (1 - dp) * 0.9 * fade,
        });
      }

      // Expanding moisture ripple ring on soil
      const rp = (t * 1.4) % 1;
      g.ellipse(cx, cy + 5 * s, (6 + rp * 24) * s, (3 + rp * 11) * s).stroke({
        color: 0x7dd3fc,
        width: 1.8 * s,
        alpha: (1 - rp) * 0.75 * fade,
      });
    } else if (a.kind === 'harvest') {
      // 3. Bouncy harvest pop-up ring & rising crop silhouette with sparkles
      const isGolden = a.cropId === 'golden_cabbage';
      const ringColor = isGolden ? 0xfacc15 : 0x86efac;

      // Ground burst ring
      g.ellipse(cx, cy + 5 * s, (8 + t * 28) * s, (4 + t * 13) * s).stroke({
        color: ringColor,
        width: 2.6 * s,
        alpha: (1 - t) * 0.9,
      });

      // Hopping harvested veggie pop arc
      const arcY = cy - Math.sin(t * Math.PI * 0.88) * 34 * s - t * 12 * s;
      const popScale = (t < 0.25 ? 0.85 + t * 1.4 : 1.2 - (t - 0.25) * 0.55) * s;
      const fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;

      g.circle(cx, arcY, 13 * popScale).fill({
        color: isGolden ? 0xfacc15 : a.cropId === 'corn' ? 0xfacc15 : a.cropId === 'enoki' ? 0xfef3c7 : 0x4ade80,
        alpha: fade * 0.35,
      });

      if (a.cropId === 'corn') {
        g.roundRect(cx - 5.5 * popScale, arcY - 9 * popScale, 11 * popScale, 16 * popScale, 5 * popScale)
          .fill({ color: 0xfacc15, alpha: fade })
          .stroke({ color: 0xb45309, width: 1.3 * popScale, alpha: fade });
      } else if (a.cropId === 'enoki') {
        g.circle(cx - 4 * popScale, arcY - 3 * popScale, 4.5 * popScale).fill({ color: 0xfef9c3, alpha: fade });
        g.circle(cx + 4 * popScale, arcY - 1 * popScale, 4.2 * popScale).fill({ color: 0xfef9c3, alpha: fade });
        g.circle(cx, arcY - 6 * popScale, 5 * popScale).fill({ color: 0xfef3c7, alpha: fade });
      } else {
        g.circle(cx, arcY, 9.5 * popScale)
          .fill({ color: isGolden ? 0xf59e0b : 0x22c55e, alpha: fade })
          .stroke({ color: isGolden ? 0x78350f : 0x14532d, width: 1.3 * popScale, alpha: fade });
        g.circle(cx - 2 * popScale, arcY - 2 * popScale, 4.8 * popScale).fill({
          color: isGolden ? 0xfef08a : 0x86efac,
          alpha: fade,
        });
      }

      // Trailing harvest sparkles
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + t * 2;
        const dist = (10 + t * 22) * s;
        g.circle(cx + Math.cos(ang) * dist, arcY + Math.sin(ang) * dist * 0.7, 2.4 * s).fill({
          color: i % 2 === 0 ? 0xfef08a : 0xffffff,
          alpha: (1 - t) * 0.95,
        });
      }
    }
  }
}
