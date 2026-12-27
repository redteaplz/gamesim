import { Container, Graphics } from 'pixi.js';

export type FollowerPetKind =
  | 'luck'
  | 'devil'
  | 'shiba'
  | 'kitty'
  | 'snowman'
  | 'ingot';

/**
 * Animated floating companion pet that follows behind a player rig:
 * - 'luck': Cute 小福神 (little fortune spirit)
 * - 'devil': Cute 小惡魔 (little imp)
 * - 'shiba': Round Shiba Inu pup wagging its curled tail
 * - 'kitty': Calico kitten floating on a soft cloud
 * - 'snowman': Cute scarfed mini snowman hopping along
 * - 'ingot': Sparkling smiling golden ingot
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

    // Desired spot gently hovering behind and slightly above the player
    const isGrounded = this.kind === 'shiba' || this.kind === 'snowman';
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

    const bob =
      this.kind === 'snowman'
        ? -Math.abs(Math.sin(t * 4.8)) * 5.5
        : this.kind === 'shiba'
          ? -Math.abs(Math.sin(t * 6.2)) * 2.8
          : this.kind === 'luck' || this.kind === 'kitty' || this.kind === 'ingot'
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

    // Subtle facing toward player
    const tilt =
      this.kind === 'devil'
        ? Math.sin(t * 4.1) * 0.12
        : Math.sin(t * 2.6) * 0.08;
    this.bodyG.scale.set(faceSign * s, s);
    this.bodyG.rotation = tilt * faceSign;
    this.fxG.scale.set(s, s);

    // Shadow on the ground beneath pet
    const shadowScale = (1 - (bob + 4.5) * 0.025) * s;
    this.shadowG.clear();
    this.shadowG.position.set(0, ((isGrounded ? 4 : 18) - bob) * s);
    this.shadowG
      .ellipse(0, 0, 10 * Math.max(0.5, shadowScale), 3.6 * Math.max(0.5, shadowScale))
      .fill({ color: 0x1c1917, alpha: 0.24 });

    switch (this.kind) {
      case 'luck':
        this.drawLuckSpirit(t);
        break;
      case 'devil':
        this.drawLittleDevil(t);
        break;
      case 'shiba':
        this.drawMiniShiba(t);
        break;
      case 'kitty':
        this.drawCalicoKitty(t);
        break;
      case 'snowman':
        this.drawMiniSnowman(t);
        break;
      case 'ingot':
        this.drawFortuneIngot(t);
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

  private drawMiniShiba(t: number): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    // Curled fluffy tail wagging fast
    const wag = Math.sin(t * 10) * 0.25;
    g.ellipse(-10.5, -5.5 + wag * 3, 4.5, 3.6)
      .fill(0xea9a43)
      .stroke({ color: 0x78350f, width: 1.2 });
    g.circle(-11, -7.2 + wag * 3, 2.2).fill(0xfffbeb);

    // Chubby body + cream belly
    g.ellipse(0, -3.5, 9.2, 6.2)
      .fill(0xea9a43)
      .stroke({ color: 0x78350f, width: 1.4 });
    g.ellipse(1.5, -1.5, 5.2, 3.2).fill(0xfffbeb);

    // Tiny paws
    const stride = Math.sin(t * 8) * 1.6;
    g.roundRect(-5.5 + stride, -0.5, 3.6, 4.2, 1.8).fill(0xfffbeb).stroke({ color: 0x78350f, width: 1 });
    g.roundRect(3 - stride, -0.5, 3.6, 4.2, 1.8).fill(0xfffbeb).stroke({ color: 0x78350f, width: 1 });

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

  private drawCalicoKitty(t: number): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    // Soft pastel cloud cushion
    const p = Math.sin(t * 3.8) * 0.6;
    g.circle(-7, 2 + p, 4.5).fill(0xfff1f2).stroke({ color: 0xfda4af, width: 1 });
    g.circle(0, 3 - p * 0.4, 5.4).fill(0xffffff).stroke({ color: 0xfda4af, width: 1 });
    g.circle(7, 2 + p, 4.5).fill(0xfff1f2).stroke({ color: 0xfda4af, width: 1 });

    // Floating tiny hearts
    const hy = -28 - ((t * 10) % 10);
    fx.circle(10, hy, 1.6).fill({ color: 0xfb7185, alpha: 0.7 });

    // Round white kitten body with calico orange & dark spots
    g.ellipse(0, -6.5, 8.8, 7.6)
      .fill(0xfffbeb)
      .stroke({ color: 0x57534e, width: 1.4 });
    g.ellipse(-4.5, -8, 3.6, 3.2).fill(0xf97316);
    g.ellipse(5, -5.5, 3.2, 2.6).fill(0x44403c);

    // Waving lucky paw
    const wave = Math.sin(t * 5.4) * 2.2;
    g.circle(7.8, -9 + wave, 2.7).fill(0xffffff).stroke({ color: 0x57534e, width: 1.1 });

    // Kitten ears & head
    g.poly([-7.5, -18, -7, -26.5, -1, -21]).fill(0xf97316).stroke({ color: 0x57534e, width: 1.3, join: 'round' });
    g.poly([1, -21, 7.2, -26.5, 7.8, -18]).fill(0x44403c).stroke({ color: 0x57534e, width: 1.3, join: 'round' });
    g.ellipse(0, -16.5, 9.2, 7.8)
      .fill(0xffffff)
      .stroke({ color: 0x57534e, width: 1.4 });
    g.ellipse(-4.5, -20.2, 4.2, 2.8).fill(0xf97316);
    g.ellipse(4.8, -20, 3.8, 2.5).fill(0x44403c);

    // Cute ^ ^ eyes, cheeks & tiny bell
    g.moveTo(-4.8, -16.2).quadraticCurveTo(-3.2, -18.2, -1.6, -16.2).stroke({ color: 0x292524, width: 1.4, cap: 'round' });
    g.moveTo(1.6, -16.2).quadraticCurveTo(3.2, -18.2, 4.8, -16.2).stroke({ color: 0x292524, width: 1.4, cap: 'round' });
    g.ellipse(-5.2, -14.2, 2, 1.1).fill({ color: 0xfda4af, alpha: 0.75 });
    g.ellipse(5.2, -14.2, 2, 1.1).fill({ color: 0xfda4af, alpha: 0.75 });
    g.circle(0, -14.8, 1.1).fill(0xfb7185);
    g.circle(0, -10.5, 2.1).fill(0xfacc15).stroke({ color: 0xb45309, width: 0.9 });
  }

  private drawMiniSnowman(t: number): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    // Twinkling snowflakes around mini snowman
    for (let i = 0; i < 2; i++) {
      const ang = t * 2 + i * Math.PI;
      fx.circle(Math.cos(ang) * 15, -14 + Math.sin(ang) * 6, 1.8)
        .fill({ color: 0xe0f2fe, alpha: 0.9 });
    }

    // Bottom snowball
    g.circle(0, -6.5, 8.8)
      .fill(0xffffff)
      .stroke({ color: 0x64748b, width: 1.3 });
    // Coal buttons
    g.circle(1.2, -7.8, 1.1).fill(0x1e293b);
    g.circle(1.2, -4.4, 1.1).fill(0x1e293b);

    // Cozy red scarf fluttering
    const scarfWave = Math.sin(t * 6) * 2;
    g.roundRect(-7.5, -14.8, 15, 3.2, 1.6).fill(0xe11d48);
    g.roundRect(-9.5, -13.2, 4.2, 8.5 + scarfWave * 0.4, 1.5).fill(0xf43f5e);

    // Snowman head
    g.circle(0, -19.5, 7.2)
      .fill(0xffffff)
      .stroke({ color: 0x64748b, width: 1.3 });

    // Cute tiny blue bucket hat
    g.roundRect(-5.8, -28.5, 11.6, 5.2, 1.6).fill(0x0284c7).stroke({ color: 0x0c4a6e, width: 1.1 });
    g.roundRect(-7.4, -24.5, 14.8, 2.1, 1).fill(0x0369a1);

    // Eyes, carrot nose & rosy cheeks
    g.circle(-2.4, -19.8, 1.2).fill(0x0f172a);
    g.circle(3, -19.8, 1.2).fill(0x0f172a);
    g.poly([0.5, -18.5, 7.2, -17.4, 0.5, -16.6]).fill(0xf97316);
    g.ellipse(-4.2, -17.2, 1.6, 0.9).fill({ color: 0xfda4af, alpha: 0.7 });
  }

  private drawFortuneIngot(t: number): void {
    const g = this.bodyG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    // Sparkling aura
    for (let i = 0; i < 4; i++) {
      const ang = t * 2.5 + i * (Math.PI / 2);
      const sx = Math.cos(ang) * 16;
      const sy = -11 + Math.sin(ang * 1.2) * 8;
      const sr = 2.0 + Math.sin(t * 7 + i) * 1.0;
      fx.poly([sx, sy - sr, sx + sr * 0.3, sy - sr * 0.3, sx + sr, sy, sx + sr * 0.3, sy + sr * 0.3, sx, sy + sr, sx - sr * 0.3, sy + sr * 0.3, sx - sr, sy, sx - sr * 0.3, sy - sr * 0.3])
        .fill({ color: 0xfef08a, alpha: 0.95 });
    }

    // Golden boat-shaped sycee ingot
    g.poly([-12.5, -11, -14.5, -16, -6, -13.5, 0, -14.5, 6, -13.5, 14.5, -16, 12.5, -11, 9.5, -3.5, -9.5, -3.5])
      .fill(0xfacc15)
      .stroke({ color: 0x92400e, width: 1.6, join: 'round' });
    // Rounded golden hump dome
    g.ellipse(0, -14.2, 7.6, 5.2)
      .fill(0xfde047)
      .stroke({ color: 0xb45309, width: 1.4 });
    // Shine highlight
    g.ellipse(-2.8, -16, 2.8, 1.4).fill({ color: 0xffffff, alpha: 0.65 });
    // Cute smiling face on the ingot
    g.moveTo(-4.8, -8.8).quadraticCurveTo(-3.2, -10.6, -1.6, -8.8).stroke({ color: 0x78350f, width: 1.4, cap: 'round' });
    g.moveTo(1.6, -8.8).quadraticCurveTo(3.2, -10.6, 4.8, -8.8).stroke({ color: 0x78350f, width: 1.4, cap: 'round' });
    g.moveTo(-2, -6.4).quadraticCurveTo(0, -4.6, 2, -6.4).stroke({ color: 0x78350f, width: 1.2, cap: 'round' });
    g.ellipse(-6.2, -7.2, 1.8, 1.0).fill({ color: 0xf97316, alpha: 0.55 });
    g.ellipse(6.2, -7.2, 1.8, 1.0).fill({ color: 0xf97316, alpha: 0.55 });
  }

  public getLastKind(): FollowerPetKind | null {
    return this.lastRenderKind;
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
