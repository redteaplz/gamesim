import { Container, Graphics } from 'pixi.js';
import { getSuitColor } from '../../platform/utils';
import { drawHat } from './drawHat';
import type { GiftEffect } from '../../platform/types';

function hexToNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

/**
 * Procedural PixiJS v8 Crewmate rig with smooth animated legs, glossy visor look-tracking,
 * backpack, perched hat, coffee mug, gift unwrap box, aura rings, and dead drumstick state.
 */
export class CrewmateRig {
  public readonly root = new Container();
  public readonly shadow = new Graphics();
  public readonly aura = new Graphics();
  public readonly bodyPivot = new Container();
  public readonly backpack = new Graphics();
  public readonly legsG = new Graphics();
  public readonly torsoG = new Graphics();
  public readonly visorG = new Graphics();
  public readonly hatG = new Graphics();
  public readonly mugG = new Graphics();
  public readonly deadG = new Graphics();
  public readonly deadHatG = new Graphics();
  public readonly giftBoxG = new Graphics();

  private lastColorKey = '';
  private lastHatKey = '';
  private lastCompact = false;
  private bodyColor = 0xf43f5e;
  private shadeColor = 0xbe123c;

  constructor() {
    this.root.addChild(this.shadow);
    this.root.addChild(this.aura);
    this.root.addChild(this.bodyPivot);

    this.bodyPivot.addChild(this.backpack);
    this.bodyPivot.addChild(this.legsG);
    this.bodyPivot.addChild(this.torsoG);
    this.bodyPivot.addChild(this.visorG);
    this.bodyPivot.addChild(this.hatG);
    this.bodyPivot.addChild(this.mugG);
    this.bodyPivot.addChild(this.giftBoxG);

    this.deadG.visible = false;
    this.deadHatG.visible = false;
    this.bodyPivot.addChild(this.deadG);
    this.bodyPivot.addChild(this.deadHatG);
  }

  public syncAppearance(
    colorId: string | undefined,
    seed: string,
    hat: string | null | undefined,
    compact: boolean
  ): void {
    const suit = getSuitColor(colorId, seed);
    const colorKey = `${suit.body}:${suit.shade}`;
    const hatKey = hat || '';

    if (colorKey !== this.lastColorKey || compact !== this.lastCompact) {
      this.lastColorKey = colorKey;
      this.lastCompact = compact;
      this.bodyColor = hexToNum(suit.body);
      this.shadeColor = hexToNum(suit.shade);
      this.rebuildStaticBody(compact);
    }

    if (hatKey !== this.lastHatKey) {
      this.lastHatKey = hatKey;
      drawHat(this.hatG, hat);
      drawHat(this.deadHatG, hat);
      this.hatG.visible = Boolean(hat && hat !== 'none');
      this.deadHatG.visible = Boolean(hat && hat !== 'none');
    }
  }

  private rebuildStaticBody(compact: boolean): void {
    const s = compact ? 0.8 : 1;

    // Backpack
    this.backpack.clear();
    this.backpack
      .roundRect(-4.5 * s, -24 * s, 9 * s, 18 * s, 3.5 * s)
      .fill(this.shadeColor)
      .stroke({ color: 0x1c1917, width: 2 * s });

    // Capsule torso with inner shadow rim & specular highlight
    const w = 31 * s;
    const h = 38 * s;
    this.torsoG.clear();
    this.torsoG
      .roundRect(-w / 2, -h - 4 * s, w, h, 14 * s)
      .fill(this.bodyColor)
      .stroke({ color: 0x1c1917, width: 2.2 * s });
    // Bottom crescent shade
    this.torsoG
      .roundRect(-w / 2 + 2.5 * s, -15 * s, w - 5 * s, 9 * s, 4.5 * s)
      .fill({ color: this.shadeColor, alpha: 0.48 });
    // Top glossy highlight
    this.torsoG
      .ellipse(-5 * s, -h + 4 * s, 6 * s, 2.5 * s)
      .fill({ color: 0xffffff, alpha: 0.28 });

    // Glossy visor centered around (0, 0) for easy lookDir positioning
    this.visorG.clear();
    const vw = 21 * s;
    const vh = 13.5 * s;
    this.visorG
      .roundRect(-vw / 2, -vh / 2, vw, vh, vh / 2)
      .fill(0x7dd3fc)
      .stroke({ color: 0x1c1917, width: 2 * s });
    // Deeper blue lower shade inside visor
    this.visorG
      .roundRect(-vw / 2 + 2 * s, 0, vw - 4 * s, vh / 2 - 2 * s, 4 * s)
      .fill({ color: 0x38bdf8, alpha: 0.72 });
    // White glossy reflection pill
    this.visorG
      .ellipse(-3.5 * s, -2.5 * s, 5.2 * s, 2.3 * s)
      .fill({ color: 0xffffff, alpha: 0.92 });

    // Dead half-body + sticking white bone
    this.deadG.clear();
    // Half body stump
    this.deadG
      .moveTo(-16 * s, -2 * s)
      .lineTo(-16 * s, -14 * s)
      .bezierCurveTo(-16 * s, -19 * s, 16 * s, -19 * s, 16 * s, -14 * s)
      .lineTo(16 * s, -2 * s)
      .bezierCurveTo(16 * s, 2 * s, 4 * s, 2 * s, 3 * s, -2 * s)
      .lineTo(-3 * s, -2 * s)
      .bezierCurveTo(-4 * s, 2 * s, -16 * s, 2 * s, -16 * s, -2 * s)
      .closePath()
      .fill(this.bodyColor)
      .stroke({ color: 0x1c1917, width: 2 * s, join: 'round' });
    // Cut oval opening
    this.deadG
      .ellipse(0, -14.5 * s, 13.5 * s, 5 * s)
      .fill(0x7f1d1d)
      .stroke({ color: 0x1c1917, width: 1.8 * s });
    // Sticking white cartoon bone
    this.deadG
      .roundRect(-2.8 * s, -28 * s, 5.6 * s, 14.5 * s, 2.4 * s)
      .fill(0xffffff)
      .stroke({ color: 0x1c1917, width: 1.8 * s });
    this.deadG
      .circle(-3 * s, -28.5 * s, 3.3 * s)
      .fill(0xffffff)
      .stroke({ color: 0x1c1917, width: 1.7 * s });
    this.deadG
      .circle(3 * s, -28.5 * s, 3.3 * s)
      .fill(0xffffff)
      .stroke({ color: 0x1c1917, width: 1.7 * s });
    this.deadG
      .rect(-2.4 * s, -29.2 * s, 4.8 * s, 4 * s)
      .fill(0xffffff);

    // Ceramic coffee mug (centered around handle side)
    this.mugG.clear();
    this.mugG
      .roundRect(-6.5 * s, -6 * s, 13 * s, 12 * s, 2.5 * s)
      .fill(0xfffbeb)
      .stroke({ color: 0x57534e, width: 1.5 * s });
    this.mugG
      .rect(-4.5 * s, -4.5 * s, 9 * s, 2.5 * s)
      .fill(0x78350f);
    this.mugG
      .moveTo(6.5 * s, -3.5 * s)
      .bezierCurveTo(10.5 * s, -3.5 * s, 10.5 * s, 3.5 * s, 6.5 * s, 3.5 * s)
      .stroke({ color: 0xfffbeb, width: 2.2 * s });
    this.mugG.visible = false;

    // Ground shadow baseline
    this.shadow.clear();
    this.shadow.ellipse(0, 2 * s, 18 * s, 6.5 * s).fill({ color: 0x1c1917, alpha: 0.18 });
  }

  public updatePose(opts: {
    timeSec: number;
    compact: boolean;
    facing: 'left' | 'right';
    lookDir: { x: number; y: number } | null;
    walking: boolean;
    walkPhase: number;
    sitting: boolean;
    dancing: boolean;
    drinking: boolean;
    drinkProgress: number; // 0..1
    unwrapping: boolean;
    unwrapProgress: number; // 0..1
    dropOffsetY: number; // negative while in air
    squashX: number;
    squashY: number;
    giantScale: number;
    isGlowing: boolean;
    isDead: boolean;
    activeGiftEffect: GiftEffect | null;
    isOffline: boolean;
    isHost: boolean;
  }): void {
    const s = opts.compact ? 0.8 : 1;
    const faceSign = opts.facing === 'right' ? 1 : -1;

    // Shadow shrinks & fades subtly while dropping from ceiling, grows when giant
    const heightRatio = Math.min(1, Math.max(0, -opts.dropOffsetY / 160));
    const shadowScale = (1 - heightRatio * 0.55) * opts.giantScale;
    this.shadow.scale.set(shadowScale);
    this.shadow.alpha = (1 - heightRatio * 0.55) * (opts.isOffline ? 0.45 : 1);

    // Aura layer for coffee glow or Christmas gift effects
    this.drawAura(opts.timeSec, s, opts.isGlowing, opts.activeGiftEffect);

    // Dead state shows stump + bone + knocked-off hat
    this.deadG.visible = opts.isDead;
    this.deadHatG.visible = opts.isDead && Boolean(this.lastHatKey && this.lastHatKey !== 'none');
    this.torsoG.visible = !opts.isDead;
    this.legsG.visible = !opts.isDead;
    this.backpack.visible = !opts.isDead;
    this.visorG.visible = !opts.isDead;
    this.hatG.visible = !opts.isDead && Boolean(this.lastHatKey && this.lastHatKey !== 'none');
    this.mugG.visible = !opts.isDead && opts.drinking;
    this.giftBoxG.visible = !opts.isDead && opts.unwrapping;

    if (opts.isDead) {
      this.bodyPivot.position.set(0, opts.dropOffsetY);
      this.bodyPivot.scale.set(opts.squashX * opts.giantScale, opts.squashY * opts.giantScale);
      this.bodyPivot.rotation = 0;
      this.deadHatG.position.set(17 * s, -1 * s);
      this.deadHatG.rotation = 0.52;
      this.deadHatG.scale.set(0.75 * s);
      this.root.alpha = opts.isOffline ? 0.5 : 1;
      return;
    }

    // Subtle idle breathing / dancing / walking bounce
    let bobY = Math.sin(opts.timeSec * 3.1 + faceSign * 0.7) * 1.1;
    let tilt = 0;
    let legSwing = 0;
    let sitSinkY = 0;

    if (opts.walking) {
      bobY = -Math.abs(Math.sin(opts.walkPhase)) * 5.2 * s;
      tilt = Math.sin(opts.walkPhase) * 0.085;
      legSwing = Math.sin(opts.walkPhase) * 5.2 * s;
    } else if (opts.dancing) {
      const beat = opts.timeSec * 9.5;
      bobY = -Math.abs(Math.sin(beat)) * 6.5 * s;
      tilt = Math.sin(beat * 0.5) * 0.14;
      legSwing = Math.sin(beat * 0.5) * 3.2 * s;
    } else if (opts.sitting) {
      // Cozy seated settle leaning slightly backward with the chair backrest
      sitSinkY = 2.5 * s;
      bobY = Math.sin(opts.timeSec * 2.2) * 0.65;
      tilt = -faceSign * 0.055;
    }

    this.bodyPivot.position.set(0, opts.dropOffsetY + bobY + sitSinkY);
    this.bodyPivot.scale.set(
      opts.squashX * opts.giantScale,
      opts.squashY * opts.giantScale
    );
    this.bodyPivot.rotation = tilt;

    // Animated legs
    this.legsG.clear();
    const legH = opts.sitting ? 6.5 * s : 9.5 * s;
    const leftLegY = -6 * s + (opts.walking || opts.dancing ? legSwing * 0.55 : 0);
    const rightLegY = -6 * s - (opts.walking || opts.dancing ? legSwing * 0.55 : 0);
    this.legsG
      .roundRect(-12 * s, leftLegY, 10 * s, legH, 4.5 * s)
      .fill(this.shadeColor)
      .stroke({ color: 0x1c1917, width: 2 * s });
    this.legsG
      .roundRect(2 * s, rightLegY, 10 * s, legH, 4.5 * s)
      .fill(this.bodyColor)
      .stroke({ color: 0x1c1917, width: 2 * s });

    // Position backpack on opposite side of facing/lookDir
    const isLookingAway = Boolean(opts.sitting && opts.lookDir && opts.lookDir.y < -0.55);
    const lookX =
      opts.sitting && opts.lookDir
        ? Math.max(-1, Math.min(1, opts.lookDir.x))
        : faceSign * 0.48;
    const lookY =
      opts.sitting && opts.lookDir
        ? Math.max(-1, Math.min(1, opts.lookDir.y))
        : 0;

    this.backpack.position.set(-Math.sign(lookX || faceSign) * 15.5 * s, -11 * s);
    this.backpack.visible = true;
    this.visorG.visible = !isLookingAway;
    if (isLookingAway) {
      // Draw backpack centered on top of torso when facing away toward table center
      this.backpack.position.set(0, -10 * s);
      this.backpack.scale.set(1.35, 1.05);
      const torsoIdx = this.bodyPivot.getChildIndex(this.torsoG);
      const targetIdx = Math.min(this.bodyPivot.children.length - 1, torsoIdx + 1);
      if (this.bodyPivot.getChildIndex(this.backpack) !== targetIdx) {
        this.bodyPivot.setChildIndex(this.backpack, targetIdx);
      }
    } else {
      this.backpack.scale.set(1, 1);
      if (this.bodyPivot.getChildIndex(this.backpack) !== 0) {
        this.bodyPivot.setChildIndex(this.backpack, 0);
      }
    }

    this.visorG.position.set(lookX * 6 * s, -27 * s + lookY * 2.5 * s);
    this.hatG.position.set(0, -41.5 * s);
    this.hatG.scale.set(s * (lookX < -0.15 ? -1 : 1), s);

    // Coffee drinking mug tipping animation
    if (opts.drinking) {
      const p = opts.drinkProgress;
      const sip =
        p < 0.25
          ? p / 0.25
          : p < 0.42
            ? 1
            : p < 0.56
              ? 1 - (p - 0.42) / 0.14
              : p < 0.78
                ? (p - 0.56) / 0.22
                : p < 0.9
                  ? 1
                  : (1 - p) / 0.1;
      const dir = faceSign;
      this.mugG.position.set(dir * (16 - sip * 6) * s, (-16 - sip * 8) * s);
      this.mugG.rotation = -dir * sip * 0.52;
      this.mugG.scale.set(dir, 1);
    }

    // Gift unwrap shaking box directly in front of player
    if (opts.unwrapping) {
      this.drawUnwrapGiftBox(opts.unwrapProgress, s);
    }

    this.root.alpha = opts.isOffline ? 0.52 : 1;
  }

  private drawAura(
    timeSec: number,
    s: number,
    isGlowing: boolean,
    giftEffect: GiftEffect | null
  ): void {
    const g = this.aura;
    g.clear();

    if (isGlowing) {
      const pulse = 1 + Math.sin(timeSec * 6.5) * 0.08;
      g.ellipse(0, -18 * s, 26 * s * pulse, 28 * s * pulse).fill({
        color: 0xfde047,
        alpha: 0.22 + Math.sin(timeSec * 5) * 0.08,
      });
      g.ellipse(0, 1 * s, 25 * s * pulse, 10 * s * pulse).stroke({
        color: 0xfacc15,
        width: 2.2,
        alpha: 0.65,
      });
      return;
    }

    if (!giftEffect) return;
    const pulse = 1 + Math.sin(timeSec * 6) * 0.08;
    switch (giftEffect) {
      case 'gift_snow':
        g.ellipse(0, -18 * s, 28 * s * pulse, 30 * s * pulse).fill({
          color: 0xbae6fd,
          alpha: 0.28,
        });
        g.ellipse(0, 1 * s, 26 * s * pulse, 10 * s * pulse).stroke({
          color: 0x38bdf8,
          width: 2.2,
          alpha: 0.65,
        });
        break;
      case 'gift_candy':
        g.ellipse(0, -18 * s, 26 * s * pulse, 28 * s * pulse).fill({
          color: 0xfda4af,
          alpha: 0.25,
        });
        g.ellipse(0, 1 * s, 25 * s * pulse, 10 * s * pulse).stroke({
          color: 0xf43f5e,
          width: 2.2,
          alpha: 0.62,
        });
        break;
      case 'gift_star':
        g.ellipse(0, -20 * s, 30 * s * pulse, 32 * s * pulse).fill({
          color: 0xfef08a,
          alpha: 0.3,
        });
        g.ellipse(0, 1 * s, 28 * s * pulse, 11 * s * pulse).stroke({
          color: 0xf59e0b,
          width: 2.6,
          alpha: 0.78,
        });
        break;
      case 'gift_coal':
        g.ellipse(0, -16 * s, 24 * s * pulse, 26 * s * pulse).fill({
          color: 0x44403c,
          alpha: 0.22,
        });
        break;
    }
  }

  private drawUnwrapGiftBox(progress: number, s: number): void {
    const g = this.giftBoxG;
    g.clear();
    const shake = progress < 0.7 ? Math.sin(progress * 42) * 3.5 * s : 0;
    const lidPop = progress >= 0.62 ? Math.min(1, (progress - 0.62) / 0.38) : 0;
    const bx = shake;
    const by = -14 * s;

    // Gift base
    g.roundRect(bx - 12 * s, by - 9 * s, 24 * s, 18 * s, 3 * s)
      .fill(0xdc2626)
      .stroke({ color: 0x7f1d1d, width: 1.6 * s });
    // Vertical gold ribbon
    g.rect(bx - 2.5 * s, by - 9 * s, 5 * s, 18 * s).fill(0xfacc15);

    // Popping lid
    const lidY = by - 12 * s - lidPop * 18 * s;
    const lidX = bx + lidPop * 5 * s;
    g.roundRect(lidX - 13.5 * s, lidY - 3 * s, 27 * s, 6 * s, 2.5 * s)
      .fill(0xef4444)
      .stroke({ color: 0x7f1d1d, width: 1.5 * s });
    g.rect(lidX - 2.5 * s, lidY - 3 * s, 5 * s, 6 * s).fill(0xfacc15);
    // Ribbon bow
    g.circle(lidX - 3.5 * s, lidY - 5 * s, 3 * s)
      .fill(0xfde047)
      .stroke({ color: 0xb45309, width: 1.1 * s });
    g.circle(lidX + 3.5 * s, lidY - 5 * s, 3 * s)
      .fill(0xfde047)
      .stroke({ color: 0xb45309, width: 1.1 * s });
  }
}
