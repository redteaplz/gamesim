import { Container, Graphics } from 'pixi.js';

export type FollowerPetKind =
  | 'luck'
  | 'devil'
  | 'shiba'
  | 'kitty'
  | 'fox'
  | 'duck'
  | 'snowman'
  | 'ingot';

/**
 * Animated companion pet that follows behind a player rig:
 * - 'luck': Cute 小福神 (floating auspicious spirit)
 * - 'devil': Cute 小惡魔 (floating little imp)
 * - 'shiba': Round Shiba Inu pup walking on the ground
 * - 'kitty': Calico kitten walking on the ground
 * - 'fox': Cute little orange fox walking on the ground (replaces snowman)
 * - 'duck': Cute yellow duckling waddling on the ground (replaces ingot)
 */
export class FollowerPetEntity {
  public readonly container = new Container();

  private readonly shadowG = new Graphics();
  private readonly fxG = new Graphics();
  private readonly bodyG = new Graphics();

  private kind: FollowerPetKind | null = null;
  private xPx = 0;
  private yPx = 0;
  private initialized = false;
  private phaseOffset = Math.random() * Math.PI * 2;
  private scaleProgress = 0;
  private lastRenderKind: FollowerPetKind | null = null;

  constructor() {
    this.container.visible = false;
    this.container.addChild(this.shadowG);
    this.container.addChild(this.fxG);
    this.container.addChild(this.bodyG);
  }

  public update(
    dtSec: number,
    targetPlayerXPx: number,
    targetPlayerYPx: number,
    playerFacing: 'left' | 'right',
    nextKind: FollowerPetKind | null,
    baseScale: number,
    timeSec: number
  ): void {
    const t = timeSec + this.phaseOffset;
    const faceSign = playerFacing === 'right' ? 1 : -1;

    if (nextKind) {
      this.kind = nextKind;
      this.scaleProgress = Math.min(1, this.scaleProgress + dtSec * 5.2);
    } else {
      this.scaleProgress = Math.max(0, this.scaleProgress - dtSec * 5.6);
      if (this.scaleProgress <= 0.01) {
        this.kind = null;
        this.initialized = false;
        this.container.visible = false;
        return;
      }
    }

    if (!this.kind) {
      this.container.visible = false;
      return;
    }

    this.container.visible = true;

    // Only fortune spirit & little devil float in the air; all animal pets walk grounded!
    const isFloating = this.kind === 'luck' || this.kind === 'devil';
    const isGrounded = !isFloating;
    const goalX = targetPlayerXPx - faceSign * 30 * baseScale;
    const goalY = targetPlayerYPx + (isGrounded ? 4 : -10) * baseScale;

    if (!this.initialized) {
      this.xPx = goalX;
      this.yPx = goalY;
      this.initialized = true;
    } else {
      const followRate = 1 - Math.exp(-dtSec * 6.5);
      this.xPx += (goalX - this.xPx) * followRate;
      this.yPx += (goalY - this.yPx) * followRate;
    }

    const distToGoal = Math.hypot(goalX - this.xPx, goalY - this.yPx);
    const walkFactor = Math.min(1, Math.max(0, (distToGoal - 1.5) / 10));

    const bob =
      this.kind === 'duck' || this.kind === 'ingot'
        ? -Math.abs(Math.sin(t * 7.2)) * (0.4 + walkFactor * 1.4)
        : this.kind === 'fox' || this.kind === 'snowman' || this.kind === 'shiba' || this.kind === 'kitty'
          ? -Math.abs(Math.sin(t * 10.5)) * (0.9 * walkFactor)
          : this.kind === 'luck'
            ? Math.sin(t * 3.6) * 4.2
            : Math.sin(t * 5.2) * 3.6;

    // Spring pop-in / shrink-out curve
    const popScale =
      this.scaleProgress < 1
        ? 1 - Math.pow(1 - this.scaleProgress, 3)
        : 1;
    const s = baseScale * popScale * 0.96;

    this.container.position.set(this.xPx, this.yPx + bob * s);
    this.container.zIndex = Math.round(targetPlayerYPx * 0.1) - 1;
    this.container.alpha = Math.min(1, this.scaleProgress * 1.3);

    // Subtle waddle/facing tilt (keep quadruped paws level on the ground)
    const isQuadruped =
      this.kind === 'shiba' ||
      this.kind === 'kitty' ||
      this.kind === 'fox' ||
      this.kind === 'snowman';
    const tilt =
      this.kind === 'devil'
        ? Math.sin(t * 4.1) * 0.12
        : this.kind === 'duck' || this.kind === 'ingot'
          ? Math.sin(t * 7.2) * (0.05 + walkFactor * 0.08)
          : isQuadruped
            ? Math.sin(t * 10.5) * 0.025 * walkFactor
            : Math.sin(t * 2.8) * 0.06;
    this.bodyG.scale.set(faceSign * s, s);
    this.bodyG.rotation = tilt * faceSign;
    this.fxG.scale.set(s, s);

    // Shadow on the ground directly beneath paws
    const shadowScale = (1 - (isGrounded ? -bob : bob + 4.5) * 0.025) * s;
    this.shadowG.clear();
    this.shadowG.position.set(0, ((isGrounded ? 4.2 : 18) - bob) * s);
    this.shadowG
      .ellipse(0, 0, (isQuadruped ? 11.2 : 10) * Math.max(0.5, shadowScale), 3.4 * Math.max(0.5, shadowScale))
      .fill({ color: 0x1c1917, alpha: isGrounded ? 0.28 : 0.22 });

    switch (this.kind) {
      case 'luck':
        this.drawLuckSpirit(t);
        break;
      case 'devil':
        this.drawLittleDevil(t);
        break;
      case 'shiba':
        this.drawMiniShiba(t, walkFactor);
        break;
      case 'kitty':
        this.drawCalicoKitty(t, walkFactor);
        break;
      case 'fox':
      case 'snowman':
        this.drawMiniFox(t, walkFactor);
        break;
      case 'duck':
      case 'ingot':
        this.drawYellowDuck(t);
        break;
    }
    this.lastRenderKind = this.kind;
  }

  private drawLuckSpirit(t: number): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    // Floating golden sparkles around 小福神
    for (let i = 0; i < 3; i++) {
      const ang = t * 2.2 + i * ((Math.PI * 2) / 3);
      const sx = Math.cos(ang) * 16;
      const sy = -14 + Math.sin(ang * 1.3) * 8;
      const twinkle = 0.55 + Math.sin(t * 6 + i * 2) * 0.4;
      const sr = 2.0 + twinkle * 1.4;
      fx.poly([sx, sy - sr, sx + sr * 0.35, sy - sr * 0.35, sx + sr, sy, sx + sr * 0.35, sy + sr * 0.35, sx, sy + sr, sx - sr * 0.35, sy + sr * 0.35, sx - sr, sy, sx - sr * 0.35, sy - sr * 0.35])
        .fill({ color: 0xfef08a, alpha: 0.9 * twinkle });
    }

    // Fluffy golden-white auspicious cloud beneath feet
    const cloudPuff = Math.sin(t * 4) * 0.6;
    g.circle(-7, 2 + cloudPuff, 4.6).fill(0xfef9c3).stroke({ color: 0xf59e0b, width: 1 });
    g.circle(0, 3 - cloudPuff * 0.4, 5.5).fill(0xfffbeb).stroke({ color: 0xf59e0b, width: 1 });
    g.circle(7, 2 + cloudPuff, 4.6).fill(0xfef9c3).stroke({ color: 0xf59e0b, width: 1 });

    // Golden halo hovering behind head
    const haloPulse = 1 + Math.sin(t * 5) * 0.06;
    g.ellipse(0, -25.5, 9 * haloPulse, 3.2 * haloPulse)
      .stroke({ color: 0xfacc15, width: 2.3 });
    g.ellipse(0, -25.5, 9 * haloPulse, 3.2 * haloPulse)
      .fill({ color: 0xfef08a, alpha: 0.25 });

    // Festive crimson & gold robe body
    g.roundRect(-9.2, -13, 18.4, 15, 6)
      .fill(0xdc2626)
      .stroke({ color: 0x7f1d1d, width: 1.6 });
    // Gold center sash trim
    g.rect(-1.8, -12.2, 3.6, 13.8).fill(0xfbbf24);
    g.ellipse(0, -4.5, 8.8, 2.2).fill(0xfde047);

    // Waving right hand holding mini gold ingot / coin
    const wave = Math.sin(t * 5.8) * 0.35;
    const armX = 10.2;
    const armY = -8.5 + wave * 4;
    g.circle(armX, armY, 3.1).fill(0xffe4c4).stroke({ color: 0x78350f, width: 1.2 });
    // Cute little gold coin
    g.circle(armX + 2.5, armY - 3.2, 3.0)
      .fill(0xfacc15)
      .stroke({ color: 0xb45309, width: 1.1 });
    g.rect(armX + 1.5, armY - 4.2, 2, 2).fill(0xb45309);

    // Chubby smiling head
    g.circle(0, -17.5, 9.2)
      .fill(0xffe4c4)
      .stroke({ color: 0x78350f, width: 1.5 });

    // Cute red fortune hat with gold button
    g.ellipse(0, -23.2, 9.8, 3.6)
      .fill(0xb91c1c)
      .stroke({ color: 0x7f1d1d, width: 1.4 });
    g.roundRect(-6.8, -28.8, 13.6, 6.2, 3)
      .fill(0xef4444)
      .stroke({ color: 0x7f1d1d, width: 1.3 });
    g.circle(0, -29.8, 2.2).fill(0xfacc15).stroke({ color: 0xb45309, width: 1 });
    // Tiny hat brim gold dot
    g.circle(0, -24.5, 1.5).fill(0xfef08a);

    // Happy blinking eyes (closed smiling arcs when blinking or happy)
    const blink = Math.sin(t * 1.4) > 0.94;
    if (blink) {
      g.moveTo(-4.8, -17.2).quadraticCurveTo(-3.2, -19.2, -1.6, -17.2).stroke({ color: 0x451a03, width: 1.4, cap: 'round' });
      g.moveTo(1.6, -17.2).quadraticCurveTo(3.2, -19.2, 4.8, -17.2).stroke({ color: 0x451a03, width: 1.4, cap: 'round' });
    } else {
      g.moveTo(-4.8, -16.8).quadraticCurveTo(-3.2, -19.4, -1.6, -16.8).stroke({ color: 0x451a03, width: 1.5, cap: 'round' });
      g.moveTo(1.6, -16.8).quadraticCurveTo(3.2, -19.4, 4.8, -16.8).stroke({ color: 0x451a03, width: 1.5, cap: 'round' });
    }

    // Rosy cheeks & gentle smile
    g.ellipse(-5.6, -14.8, 2.1, 1.2).fill({ color: 0xfb7185, alpha: 0.65 });
    g.ellipse(5.6, -14.8, 2.1, 1.2).fill({ color: 0xfb7185, alpha: 0.65 });
    g.moveTo(-2.4, -14).quadraticCurveTo(0, -12, 2.4, -14).stroke({ color: 0x7c2d12, width: 1.3, cap: 'round' });
  }

  private drawLittleDevil(t: number): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    // Subtle rising dark-purple smoke puffs behind 小惡魔
    for (let i = 0; i < 2; i++) {
      const puffT = (t * 0.9 + i * 0.5) % 1;
      const px = Math.sin(t * 2 + i * 3) * 8;
      const py = 2 - puffT * 26;
      const pr = 2.6 + puffT * 4.0;
      fx.circle(px, py, pr).fill({ color: 0x581c87, alpha: (1 - puffT) * 0.35 });
    }

    // Wagging barbed devil tail
    const tailWag = Math.sin(t * 7.5) * 4.5;
    g.moveTo(-7, -2)
      .bezierCurveTo(-15, -4, -17, -11 + tailWag, -14 + tailWag * 0.2, -15 + tailWag)
      .stroke({ color: 0x7e22ce, width: 2.8, cap: 'round' });
    const tx = -14 + tailWag * 0.2;
    const ty = -15 + tailWag;
    g.poly([tx - 3.2, ty + 1, tx, ty - 4.5, tx + 3.2, ty + 1])
      .fill(0x9333ea)
      .stroke({ color: 0x3b0764, width: 1.1 });

    // Flapping cute bat wings
    const flap = Math.sin(t * 11.5) * 0.42;
    const leftWingTipY = -17 - flap * 9;
    const rightWingTipY = -17 - flap * 9;
    g.poly([-7.5, -11, -17, leftWingTipY, -16, -7, -11.5, -8.5, -7.5, -6])
      .fill(0x4c1d95)
      .stroke({ color: 0x1e1b4b, width: 1.3, join: 'round' });
    g.poly([7.5, -11, 17, rightWingTipY, 16, -7, 11.5, -8.5, 7.5, -6])
      .fill(0x4c1d95)
      .stroke({ color: 0x1e1b4b, width: 1.3, join: 'round' });

    // Round cheeky purple-crimson body
    g.ellipse(0, -7, 8.8, 8.2)
      .fill(0x9333ea)
      .stroke({ color: 0x3b0764, width: 1.6 });
    // Lighter belly patch
    g.ellipse(0, -5.5, 5, 4.4).fill({ color: 0xd8b4fe, alpha: 0.65 });

    // Cute mini pitchfork held on the right side
    const forkBob = Math.sin(t * 6.2) * 1.4;
    g.moveTo(11, -1 + forkBob)
      .lineTo(11, -18 + forkBob)
      .stroke({ color: 0xf43f5e, width: 1.8, cap: 'round' });
    g.moveTo(8.5, -15 + forkBob)
      .lineTo(8.5, -20 + forkBob)
      .moveTo(13.5, -15 + forkBob)
      .lineTo(13.5, -20 + forkBob)
      .moveTo(8.5, -15 + forkBob)
      .lineTo(13.5, -15 + forkBob)
      .stroke({ color: 0xf43f5e, width: 1.6, cap: 'round' });

    // Chubby devil head
    g.circle(0, -17.5, 8.8)
      .fill(0xa855f7)
      .stroke({ color: 0x3b0764, width: 1.6 });

    // Tiny curved devil horns
    g.poly([-6.8, -23, -9.2, -30.5, -2.5, -25.2])
      .fill(0xf43f5e)
      .stroke({ color: 0x881337, width: 1.3, join: 'round' });
    g.poly([6.8, -23, 9.2, -30.5, 2.5, -25.2])
      .fill(0xf43f5e)
      .stroke({ color: 0x881337, width: 1.3, join: 'round' });

    // Mischievous glowing eyes
    const blink = Math.sin(t * 1.7 + 1) > 0.93;
    if (blink) {
      g.moveTo(-4.8, -17.6).lineTo(-1.8, -17.6).stroke({ color: 0xfef08a, width: 1.8, cap: 'round' });
      g.moveTo(1.8, -17.6).lineTo(4.8, -17.6).stroke({ color: 0xfef08a, width: 1.8, cap: 'round' });
    } else {
      g.circle(-3.2, -17.6, 2.1).fill(0xfef08a);
      g.circle(3.2, -17.6, 2.1).fill(0xfef08a);
      g.circle(-2.8, -17.6, 0.9).fill(0x3b0764);
      g.circle(3.6, -17.6, 0.9).fill(0x3b0764);
      // Angled cheeky brows
      g.moveTo(-5.5, -20.8).lineTo(-1.2, -19.2).stroke({ color: 0x3b0764, width: 1.4, cap: 'round' });
      g.moveTo(5.5, -20.8).lineTo(1.2, -19.2).stroke({ color: 0x3b0764, width: 1.4, cap: 'round' });
    }

    // Little toothy smirk
    g.moveTo(-3.2, -13.6).quadraticCurveTo(0, -11.5, 3.2, -13.6).stroke({ color: 0x3b0764, width: 1.4, cap: 'round' });
    g.poly([0.8, -12.8, 1.8, -10.8, 2.6, -13]).fill(0xffffff);
  }

  private drawMiniShiba(t: number, walkFactor = 0): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    const phase = t * 10.5;
    const swingA = Math.sin(phase) * 2.4 * walkFactor;
    const liftA = Math.max(0, Math.cos(phase)) * 1.4 * walkFactor;
    const swingB = -swingA;
    const liftB = Math.max(0, -Math.cos(phase)) * 1.4 * walkFactor;

    // Curled fluffy tail wagging
    const wag = Math.sin(t * 10) * 0.25;
    g.ellipse(-10.5, -5.8 + wag * 3, 4.5, 3.6)
      .fill(0xea9a43)
      .stroke({ color: 0x78350f, width: 1.2 });
    g.circle(-11, -7.5 + wag * 3, 2.2).fill(0xfffbeb);

    // Far-side legs (back-left & front-left, slightly darker & tucked behind body)
    g.roundRect(-8.0 + swingB, -1.2 - liftB, 3.1, 5.4, 1.4).fill(0xe7dcc6).stroke({ color: 0x78350f, width: 0.9 });
    g.roundRect(1.6 + swingA, -1.2 - liftA, 3.1, 5.4, 1.4).fill(0xe7dcc6).stroke({ color: 0x78350f, width: 0.9 });

    // Chubby body + cream belly
    g.ellipse(0, -4.0, 9.2, 5.8)
      .fill(0xea9a43)
      .stroke({ color: 0x78350f, width: 1.4 });
    g.ellipse(1.5, -2.0, 5.2, 3.0).fill(0xfffbeb);

    // Near-side legs (back-right & front-right, diagonal trot planted on y = 4.2)
    g.roundRect(-5.2 + swingA, -1.0 - liftA, 3.3, 5.4, 1.5).fill(0xfffbeb).stroke({ color: 0x78350f, width: 1.0 });
    g.roundRect(4.4 + swingB, -1.0 - liftB, 3.3, 5.4, 1.5).fill(0xfffbeb).stroke({ color: 0x78350f, width: 1.0 });

    // Round Shiba head + ears
    g.poly([-6, -15, -7.5, -23.5, -0.8, -18.5]).fill(0xea9a43).stroke({ color: 0x78350f, width: 1.2, join: 'round' });
    g.poly([2, -18.5, 8.2, -23.5, 7, -14.8]).fill(0xea9a43).stroke({ color: 0x78350f, width: 1.2, join: 'round' });
    g.circle(1, -13, 8.5)
      .fill(0xea9a43)
      .stroke({ color: 0x78350f, width: 1.5 });
    // Classic Shiba cream cheeks & muzzle
    g.ellipse(1.6, -10.5, 6.5, 4.5).fill(0xfffbeb);
    // Shiba white brow dots (maru-mayu)
    g.ellipse(-1.8, -16.8, 1.6, 1.0).fill(0xfffbeb);
    g.ellipse(4.4, -16.8, 1.6, 1.0).fill(0xfffbeb);

    // Red scarf collar
    g.roundRect(-4.5, -7.2, 10, 2.4, 1.2).fill(0xef4444);
    g.circle(3, -5.2, 1.7).fill(0xfacc15).stroke({ color: 0xb45309, width: 0.8 });

    // Happy glossy eyes, dark nose & smiling tongue
    g.circle(-1.8, -13.5, 1.5).fill(0x1c1917);
    g.circle(4.2, -13.5, 1.5).fill(0x1c1917);
    g.circle(-2.2, -14, 0.55).fill(0xffffff);
    g.circle(3.8, -14, 0.55).fill(0xffffff);
    g.ellipse(1.8, -11.5, 1.5, 1.0).fill(0x1c1917);
    g.ellipse(1.8, -9.2, 1.4, 1.8).fill(0xfb7185);
  }

  private drawCalicoKitty(t: number, walkFactor = 0): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    const phase = t * 10.5;
    const swingA = Math.sin(phase) * 2.2 * walkFactor;
    const liftA = Math.max(0, Math.cos(phase)) * 1.3 * walkFactor;
    const swingB = -swingA;
    const liftB = Math.max(0, -Math.cos(phase)) * 1.3 * walkFactor;

    // Cute curled calico tail behind hip wagging smoothly
    const tailSway = Math.sin(t * 7.2) * 3.5;
    g.moveTo(-7, -3.8)
      .quadraticCurveTo(-13.5, -5.8, -12.5 + tailSway * 0.5, -13.5)
      .stroke({ color: 0x57534e, width: 4.8, cap: 'round' });
    g.moveTo(-7, -3.8)
      .quadraticCurveTo(-13.5, -5.8, -12.5 + tailSway * 0.5, -13.5)
      .stroke({ color: 0xf97316, width: 2.8, cap: 'round' });

    // Far-side legs (back-left & front-left)
    g.roundRect(-7.8 + swingB, -1.2 - liftB, 3.0, 5.4, 1.4).fill(0xe7e5e4).stroke({ color: 0x57534e, width: 0.95 });
    g.roundRect(1.5 + swingA, -1.2 - liftA, 3.0, 5.4, 1.4).fill(0xe7e5e4).stroke({ color: 0x57534e, width: 0.95 });

    // Grounded walking calico body
    g.ellipse(0, -4.2, 9.0, 5.8)
      .fill(0xfffbeb)
      .stroke({ color: 0x57534e, width: 1.4 });
    g.ellipse(-4.2, -5.8, 3.6, 2.8).fill(0xf97316);
    g.ellipse(4.6, -3.4, 3.2, 2.4).fill(0x44403c);

    // Near-side legs (back-right & front-right, planted on ground line y = 4.2)
    g.roundRect(-5.0 + swingA, -1.0 - liftA, 3.2, 5.4, 1.5).fill(0xffffff).stroke({ color: 0x57534e, width: 1.05 });
    g.roundRect(4.2 + swingB, -1.0 - liftB, 3.2, 5.4, 1.5).fill(0xffffff).stroke({ color: 0x57534e, width: 1.05 });

    // Kitten ears & head
    g.poly([-7.0, -15.5, -6.5, -23.5, -0.8, -18.2]).fill(0xf97316).stroke({ color: 0x57534e, width: 1.2, join: 'round' });
    g.poly([1.2, -18.2, 7.0, -23.5, 7.5, -15.5]).fill(0x44403c).stroke({ color: 0x57534e, width: 1.2, join: 'round' });
    g.ellipse(0.5, -13.8, 8.6, 7.2)
      .fill(0xffffff)
      .stroke({ color: 0x57534e, width: 1.4 });
    g.ellipse(-4.0, -17.4, 3.9, 2.5).fill(0xf97316);
    g.ellipse(4.8, -17.2, 3.6, 2.3).fill(0x44403c);

    // Cute ^ ^ eyes, cheeks & tiny gold bell
    g.moveTo(-4.2, -13.5).quadraticCurveTo(-2.6, -15.5, -1.0, -13.5).stroke({ color: 0x292524, width: 1.4, cap: 'round' });
    g.moveTo(2.0, -13.5).quadraticCurveTo(3.6, -15.5, 5.2, -13.5).stroke({ color: 0x292524, width: 1.4, cap: 'round' });
    g.ellipse(-4.6, -11.5, 1.9, 1.0).fill({ color: 0xfda4af, alpha: 0.75 });
    g.ellipse(5.6, -11.5, 1.9, 1.0).fill({ color: 0xfda4af, alpha: 0.75 });
    g.circle(0.6, -12.0, 1.1).fill(0xfb7185);
    g.roundRect(-4.2, -7.8, 9.6, 2.2, 1.1).fill(0xef4444);
    g.circle(2.8, -5.8, 1.8).fill(0xfacc15).stroke({ color: 0xb45309, width: 0.8 });
  }

  private drawMiniFox(t: number, walkFactor = 0): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    const phase = t * 11.0;
    const swingA = Math.sin(phase) * 2.5 * walkFactor;
    const liftA = Math.max(0, Math.cos(phase)) * 1.4 * walkFactor;
    const swingB = -swingA;
    const liftB = Math.max(0, -Math.cos(phase)) * 1.4 * walkFactor;

    // Big fluffy white-tipped fox tail sweeping smoothly
    const sway = Math.sin(t * 7.8) * 3.0;
    g.moveTo(-7, -3.8)
      .quadraticCurveTo(-16.5, -7.8 + sway * 0.4, -15.5 + sway * 0.5, -14.5)
      .stroke({ color: 0x7c2d12, width: 8.6, cap: 'round' });
    g.moveTo(-7, -3.8)
      .quadraticCurveTo(-16.5, -7.8 + sway * 0.4, -15.5 + sway * 0.5, -14.5)
      .stroke({ color: 0xf97316, width: 6.2, cap: 'round' });
    g.circle(-15.5 + sway * 0.5, -14.5, 3.3).fill(0xfffbeb);

    // Far-side legs (back-left & front-left dark fox socks)
    g.roundRect(-8.0 + swingB, -1.4 - liftB, 2.9, 5.6, 1.4).fill(0x2e1002).stroke({ color: 0x1c0a02, width: 0.85 });
    g.roundRect(1.8 + swingA, -1.4 - liftA, 2.9, 5.6, 1.4).fill(0x2e1002).stroke({ color: 0x1c0a02, width: 0.85 });

    // Sleek warm-orange body & cream chest
    g.ellipse(0, -4.2, 9.4, 5.6)
      .fill(0xf97316)
      .stroke({ color: 0x7c2d12, width: 1.4 });
    g.ellipse(2.8, -2.2, 5.2, 3.2).fill(0xfffbeb);

    // Near-side legs (back-right & front-right dark fox socks planted on ground line y = 4.2)
    g.roundRect(-5.0 + swingA, -1.1 - liftA, 3.1, 5.5, 1.5).fill(0x451a03).stroke({ color: 0x271005, width: 0.95 });
    g.roundRect(4.5 + swingB, -1.1 - liftB, 3.1, 5.5, 1.5).fill(0x451a03).stroke({ color: 0x271005, width: 0.95 });

    // Large pointed fox ears with dark tips & cream insides
    g.poly([-6.2, -15.0, -8.8, -25.8, -0.4, -19.2]).fill(0xf97316).stroke({ color: 0x7c2d12, width: 1.3, join: 'round' });
    g.poly([-7.8, -22.5, -8.8, -25.8, -5.8, -22.8]).fill(0x451a03);
    g.poly([1.8, -19.2, 9.6, -25.8, 7.6, -15.0]).fill(0xf97316).stroke({ color: 0x7c2d12, width: 1.3, join: 'round' });
    g.poly([6.8, -22.6, 9.6, -25.8, 8.8, -21.8]).fill(0x451a03);

    // Fox head with fluffy cream cheek tufts
    g.ellipse(1.2, -13.5, 8.8, 7.2)
      .fill(0xf97316)
      .stroke({ color: 0x7c2d12, width: 1.4 });
    g.poly([-7.2, -12.2, 1.2, -7.2, 9.8, -12.2, 5.2, -13.8, -2.8, -13.8]).fill(0xfffbeb);

    // Expressive dark eyes, cute nose & rosy blush
    g.circle(-1.8, -14.2, 1.5).fill(0x1c1917);
    g.circle(4.6, -14.2, 1.5).fill(0x1c1917);
    g.circle(-2.2, -14.7, 0.55).fill(0xffffff);
    g.circle(4.2, -14.7, 0.55).fill(0xffffff);
    g.ellipse(2.0, -11.4, 1.5, 1.0).fill(0x1c1917);
    g.ellipse(-4.2, -11.8, 1.7, 0.9).fill({ color: 0xfb7185, alpha: 0.65 });
    g.ellipse(7.0, -11.8, 1.7, 0.9).fill({ color: 0xfb7185, alpha: 0.65 });
  }

  private drawYellowDuck(t: number): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    // Little orange webbed feet waddling on the ground
    const step = Math.sin(t * 9.5) * 2.1;
    g.ellipse(-3.5 + step, 2.2, 3.6, 1.8).fill(0xf97316).stroke({ color: 0x9a3412, width: 1 });
    g.ellipse(3.5 - step, 2.2, 3.6, 1.8).fill(0xf97316).stroke({ color: 0x9a3412, width: 1 });

    // Fluffy upturned yellow tail tuft
    g.poly([-8.5, -5.5, -13.8, -10.5, -7.8, -10.5])
      .fill(0xfde047)
      .stroke({ color: 0xa16207, width: 1.2, join: 'round' });

    // Plump round yellow duckling body
    g.ellipse(0, -4.5, 9.6, 7.6)
      .fill(0xfacc15)
      .stroke({ color: 0xa16207, width: 1.4 });
    g.ellipse(2.2, -2.5, 5.2, 4.0).fill(0xfef08a);

    // Flapping cute little side wing
    const wingFlap = Math.sin(t * 10.5) * 0.25;
    g.ellipse(-1.2, -4.8 + wingFlap * 4, 4.8, 3.2)
      .fill(0xfde047)
      .stroke({ color: 0xa16207, width: 1.2 });

    // Round duckling head + cute tiny crest feather
    g.ellipse(2.0, -14.2, 7.8, 6.8)
      .fill(0xfacc15)
      .stroke({ color: 0xa16207, width: 1.4 });
    g.moveTo(0.8, -20.5)
      .quadraticCurveTo(-1.2, -25.2, 2.4, -22.2)
      .stroke({ color: 0xfacc15, width: 2.6, cap: 'round' });
    g.moveTo(0.8, -20.5)
      .quadraticCurveTo(-1.2, -25.2, 2.4, -22.2)
      .stroke({ color: 0xa16207, width: 0.9, cap: 'round' });

    // Cute orange beak bill
    g.ellipse(9.8, -12.6, 4.2, 2.2)
      .fill(0xf97316)
      .stroke({ color: 0x9a3412, width: 1.2 });
    g.moveTo(6.8, -12.5).lineTo(13.2, -12.4).stroke({ color: 0x9a3412, width: 0.9, cap: 'round' });

    // Sparkly eyes & rosy cheek
    g.circle(4.2, -15.4, 1.5).fill(0x1c1917);
    g.circle(3.8, -15.9, 0.55).fill(0xffffff);
    g.ellipse(0.6, -13.2, 1.8, 1.0).fill({ color: 0xfb7185, alpha: 0.7 });
  }

  public getLastKind(): FollowerPetKind | null {
    return this.lastRenderKind;
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
