import { Container, Graphics } from 'pixi.js';
import type { FortuneEffect, GiftEffect } from '../../platform/types';
import { getSuitColor } from '../../platform/utils';
import type { CrewmateRigPose } from './animations/types';
import { drawHat } from './drawHat';
import { lerp } from './spring';

function hexToNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

export interface CrewmateRigExtras {
  timeSec: number;
  compact: boolean;
  facing: 'left' | 'right';
  dancing: boolean;
  drinking: boolean;
  drinkProgress: number; // 0..1
  unwrapping: boolean;
  unwrapProgress: number; // 0..1
  dropOffsetY: number; // negative while dropping from ceiling
  dropSquashX: number;
  dropSquashY: number;
  giantScale: number;
  isGlowing: boolean;
  isDead: boolean;
  activeGiftEffect: GiftEffect | FortuneEffect | null;
  isOffline: boolean;
  animOffsetX?: number;
  animOffsetY?: number;
  animRotation?: number;
  animScale?: number;
  isWrongDimmed?: boolean;
  hasLobsterOnChest?: boolean;
  hasTentacles?: boolean;
  isWobbling?: boolean;
  isBouncing?: boolean;
  isCatForm?: boolean;
  isAcHappy?: boolean;
  cheersProgress?: number; // 0..1 while clinking glasses overhead
}

/**
 * Pure PixiJS v8 articulated Crewmate rig combining the modular pose-driven skeleton
 * (independent legs, seated tucked knees, visor glint, back-facing pack, spring hat pivot)
 * with all gamesim visual states (23 hats, aura, coffee mug, gift unwrap box, dead drumstick).
 */
export class CrewmateRig {
  public readonly root = new Container();

  private readonly shadowG = new Graphics();
  private readonly auraG = new Graphics();
  private readonly bodyPivot = new Container();
  private readonly sideBackpackG = new Graphics();
  private readonly legsContainer = new Container();
  private readonly leftLegG = new Graphics();
  private readonly rightLegG = new Graphics();
  private readonly torsoG = new Graphics();
  private readonly rareOutfitG = new Graphics();
  private readonly visorContainer = new Container();
  private readonly visorG = new Graphics();
  private readonly visorGlintG = new Graphics();
  private readonly lapCreaseG = new Graphics();
  private readonly backFacingPackG = new Graphics();
  private readonly hatPivot = new Container();
  private readonly hatG = new Graphics();
  private readonly mugG = new Graphics();
  private readonly giftBoxG = new Graphics();
  private readonly tentaclesG = new Graphics();
  private readonly chestLobsterG = new Graphics();
  private readonly acHappyFlowersG = new Graphics();
  private readonly cheersGlassesG = new Graphics();
  private readonly catFormG = new Graphics();
  private readonly deadG = new Graphics();
  private readonly deadHatG = new Graphics();

  private lastColorKey = '';
  private lastHatKey = '';
  private lastOutfitKey = '';
  private hasSyncedAppearance = false;
  private lastLegGeoKey = '';
  private auraHasContent = false;
  private glintHasContent = false;
  private tentaclesHaveContent = false;
  private acFlowersHaveContent = false;
  private cheersHaveContent = false;
  private lobsterDrawn = false;
  private catFormDrawnForColor = '';
  private bodyColor = 0xf43f5e;
  private shadeColor = 0xbe123c;

  private glintTimer = 2.5 + Math.random() * 4;
  private glintProgress = -1;

  constructor() {
    this.root.addChild(this.shadowG);
    this.root.addChild(this.auraG);
    this.root.addChild(this.bodyPivot);

    this.bodyPivot.addChild(this.tentaclesG);
    this.bodyPivot.addChild(this.sideBackpackG);
    this.bodyPivot.addChild(this.legsContainer);
    this.legsContainer.addChild(this.leftLegG);
    this.legsContainer.addChild(this.rightLegG);
    this.bodyPivot.addChild(this.torsoG);
    this.bodyPivot.addChild(this.rareOutfitG);
    this.bodyPivot.addChild(this.chestLobsterG);
    this.bodyPivot.addChild(this.visorContainer);
    this.visorContainer.addChild(this.visorG);
    this.visorContainer.addChild(this.visorGlintG);
    this.bodyPivot.addChild(this.lapCreaseG);
    this.bodyPivot.addChild(this.backFacingPackG);
    this.bodyPivot.addChild(this.hatPivot);
    this.hatPivot.addChild(this.hatG);
    this.bodyPivot.addChild(this.mugG);
    this.bodyPivot.addChild(this.giftBoxG);

    this.acHappyFlowersG.visible = false;
    this.bodyPivot.addChild(this.acHappyFlowersG);

    this.cheersGlassesG.visible = false;
    this.bodyPivot.addChild(this.cheersGlassesG);

    this.catFormG.visible = false;
    this.bodyPivot.addChild(this.catFormG);

    this.tentaclesG.visible = false;
    this.chestLobsterG.visible = false;

    this.deadG.visible = false;
    this.deadHatG.visible = false;
    this.bodyPivot.addChild(this.deadG);
    this.bodyPivot.addChild(this.deadHatG);

    this.hatPivot.position.set(0, -36);
  }

  public syncAppearance(
    colorId: string | undefined,
    seed: string,
    hat: string | null | undefined,
    _compact: boolean,
    outfitId?: string | null
  ): { colorChanged: boolean; hatChanged: boolean } {
    const suit = getSuitColor(colorId, seed);
    const colorKey = `${suit.body}:${suit.shade}`;
    const hatKey = hat || '';
    const outfitKey = outfitId || '';

    const colorChanged = this.hasSyncedAppearance && colorKey !== this.lastColorKey;
    const hatChanged = this.hasSyncedAppearance && hatKey !== this.lastHatKey;

    if (colorKey !== this.lastColorKey) {
      this.lastColorKey = colorKey;
      this.lastLegGeoKey = '';
      this.bodyColor = hexToNum(suit.body);
      this.shadeColor = hexToNum(suit.shade);
      this.redrawSuit();
    }

    if (!this.hasSyncedAppearance || hatKey !== this.lastHatKey) {
      this.lastHatKey = hatKey;
      drawHat(this.hatG, hat);
      drawHat(this.deadHatG, hat);
      const hasHat = Boolean(hat && hat !== 'none');
      this.hatG.visible = hasHat;
      this.deadHatG.visible = hasHat;
    }

    if (!this.hasSyncedAppearance || outfitKey !== this.lastOutfitKey) {
      this.lastOutfitKey = outfitKey;
      this.drawRareOutfit(outfitId ?? null);
    }

    this.hasSyncedAppearance = true;
    return { colorChanged, hatChanged };
  }

  public applyPose(
    pose: CrewmateRigPose,
    dt: number,
    baseScale: number,
    extras: CrewmateRigExtras
  ): void {
    const s = extras.compact ? 0.8 : 1;
    const totalScale = baseScale * s;
    const faceSign = extras.facing === 'right' ? 1 : -1;

    // 1. Dynamic ground shadow shrinking cleanly with jump height & ceiling drop
    const jumpNorm = Math.min(1, pose.jumpHeight / 26);
    const dropRatio = Math.min(1, Math.max(0, -extras.dropOffsetY / 160));
    const shadowScale =
      (1 - jumpNorm * 0.34) * (1 - dropRatio * 0.5) * extras.giantScale * totalScale;
    this.shadowG.scale.set(shadowScale);
    this.shadowG.alpha =
      pose.shadowAlpha *
      (1 - jumpNorm * 0.45) *
      (1 - dropRatio * 0.55) *
      (extras.isOffline ? 0.45 : 1);
    this.shadowG.position.set(0, 3 * totalScale);

    // 2. Aura layer (coffee glow / Christmas gift effects)
    this.drawAura(extras.timeSec, totalScale * extras.giantScale, extras.isGlowing, extras.activeGiftEffect);

    // 3. Dead half-body + bone + knocked-off hat / Cat transformation
    const hasHat = Boolean(this.lastHatKey && this.lastHatKey !== 'none');
    const showCat = Boolean(extras.isCatForm) && !extras.isDead;
    const hideBodyForSpecial = extras.isDead || showCat;
    this.deadG.visible = extras.isDead;
    this.deadHatG.visible = extras.isDead && hasHat;
    this.catFormG.visible = showCat;
    this.torsoG.visible = !hideBodyForSpecial;
    this.rareOutfitG.visible = !hideBodyForSpecial && Boolean(this.lastOutfitKey);
    this.legsContainer.visible = !hideBodyForSpecial;
    this.sideBackpackG.visible = !hideBodyForSpecial;
    this.backFacingPackG.visible = !hideBodyForSpecial;
    this.visorContainer.visible = !hideBodyForSpecial;
    this.lapCreaseG.visible = !hideBodyForSpecial;
    this.hatPivot.visible = !hideBodyForSpecial && hasHat;
    this.mugG.visible = !hideBodyForSpecial && extras.drinking;
    this.giftBoxG.visible = !hideBodyForSpecial && extras.unwrapping;
    this.chestLobsterG.visible = !hideBodyForSpecial && Boolean(extras.hasLobsterOnChest);
    this.tentaclesG.visible = !extras.isDead && Boolean(extras.hasTentacles);
    this.acHappyFlowersG.visible = !extras.isDead && Boolean(extras.isAcHappy);

    if (extras.hasLobsterOnChest && !this.lobsterDrawn) {
      this.lobsterDrawn = true;
      this.drawChestLobster();
    }
    if (extras.hasTentacles) {
      this.drawTentacles(extras.timeSec);
    } else if (this.tentaclesHaveContent) {
      this.tentaclesG.clear();
      this.tentaclesHaveContent = false;
    }
    if (extras.isAcHappy && !extras.isDead) {
      this.drawAcHappyFlowers(extras.timeSec);
    } else if (this.acFlowersHaveContent) {
      this.acHappyFlowersG.clear();
      this.acFlowersHaveContent = false;
    }

    const cheersP = extras.cheersProgress ?? -1;
    const showCheers = !extras.isDead && cheersP >= 0 && cheersP < 1;
    this.cheersGlassesG.visible = showCheers;
    if (showCheers) {
      this.drawCheersGlasses(cheersP, extras.timeSec);
    } else if (this.cheersHaveContent) {
      this.cheersGlassesG.clear();
      this.cheersHaveContent = false;
    }

    if (extras.isDead) {
      this.bodyPivot.position.set(0, extras.dropOffsetY * baseScale);
      this.bodyPivot.scale.set(
        extras.dropSquashX * extras.giantScale * totalScale,
        extras.dropSquashY * extras.giantScale * totalScale
      );
      this.bodyPivot.rotation = 0;
      this.deadHatG.position.set(17, -1);
      this.deadHatG.rotation = 0.52;
      this.deadHatG.scale.set(0.75);
      this.root.alpha = extras.isOffline ? 0.5 : 1;
      return;
    }

    // 4. Optional dance / soup wobble / soup bounce / AC happy bounce overlays
    let danceBounceY = 0;
    let danceTilt = 0;
    if (extras.dancing && !pose.isSittingPosture && pose.legMode !== 'walking') {
      const beat = extras.timeSec * 9.5;
      danceBounceY = -Math.abs(Math.sin(beat)) * 6.5;
      danceTilt = Math.sin(beat * 0.5) * 0.14;
    } else if (extras.isAcHappy && !pose.isSittingPosture && pose.legMode !== 'walking') {
      const beat = extras.timeSec * 6.2;
      danceBounceY = -Math.abs(Math.sin(beat)) * 4.5;
      danceTilt = Math.sin(beat * 0.5) * 0.08;
    }
    let soupWobbleX = 0;
    let soupWobbleRot = 0;
    if (extras.isWobbling) {
      soupWobbleX = Math.sin(extras.timeSec * 5.2) * 3.8;
      soupWobbleRot = Math.sin(extras.timeSec * 5.2) * 0.22;
    }
    let soupBounceY = 0;
    if (extras.isBouncing) {
      soupBounceY = -Math.abs(Math.sin(extras.timeSec * 8.2)) * 11;
    }

    const extraX = (extras.animOffsetX ?? 0) + soupWobbleX;
    const extraY = (extras.animOffsetY ?? 0) + soupBounceY;
    const extraRot = (extras.animRotation ?? 0) + soupWobbleRot;
    const extraScale = extras.animScale ?? 1;

    // 5. Body pivot transform
    this.bodyPivot.position.set(
      (pose.offsetX + extraX) * totalScale,
      (pose.offsetY - pose.jumpHeight + danceBounceY + extraY) * totalScale +
        extras.dropOffsetY * baseScale
    );
    this.bodyPivot.scale.set(
      pose.scaleX * extras.dropSquashX * extras.giantScale * extraScale * totalScale,
      pose.scaleY * extras.dropSquashY * extras.giantScale * extraScale * totalScale
    );
    this.bodyPivot.rotation = pose.rotation + danceTilt + extraRot;

    if (showCat) {
      if (this.catFormDrawnForColor !== this.lastColorKey) {
        this.catFormDrawnForColor = this.lastColorKey;
        this.drawCatForm();
      }
      this.catFormG.scale.set(faceSign, 1);
      this.root.alpha = extras.isOffline
        ? 0.5
        : extras.isWrongDimmed
          ? 0.72
          : 1;
      return;
    }

    // Subtle desaturated dim feel on wrong answer reveal
    this.root.alpha = extras.isOffline
      ? 0.5
      : extras.isWrongDimmed
        ? 0.72
        : 1;

    // 6. Orientation: Visor, Lap Crease & Front/Side Backpack
    const isFacingAway = pose.isSittingPosture && pose.lookY < -0.56;
    const showSidePack = !isFacingAway && (!pose.isSittingPosture || Math.abs(pose.lookX) > 0.32);

    this.visorContainer.visible = !isFacingAway;
    this.lapCreaseG.visible = pose.isSittingPosture && !isFacingAway;
    this.backFacingPackG.visible = isFacingAway;
    this.sideBackpackG.visible = showSidePack;

    if (!isFacingAway) {
      this.visorContainer.position.set(pose.lookX * 5.8, pose.lookY * 3.6 - 23);
    }

    if (isFacingAway) {
      this.backFacingPackG.position.set(-pose.lookX * 5.2, -19);
    } else if (showSidePack) {
      const packSide = pose.lookX >= 0 ? -1 : 1;
      const packX = pose.isSittingPosture ? -pose.lookX * 15.5 : packSide * 15.5;
      const packY = pose.isSittingPosture ? -19 - pose.lookY * 3.5 : -20;
      this.sideBackpackG.position.set(packX, packY);
      this.sideBackpackG.scale.set(1, pose.isSittingPosture ? 0.88 : 1);
    }

    // 7. Legs (standing vs walking alternating stride vs seated tucked knees)
    this.updateLegs(pose, isFacingAway, extras.dancing, extras.timeSec);

    // 8. Secondary motion hat pivot
    const hatBaseY = -36 + (pose.isSittingPosture ? 1.5 : 0);
    this.hatPivot.position.set(0, hatBaseY + pose.hatOffsetY);
    this.hatPivot.rotation = pose.hatRotation + danceTilt * 0.4 + extraRot * 0.35;
    this.hatG.scale.set(pose.lookX < -0.15 ? -1 : 1, 1);

    // 9. Visor specular glint
    this.updateVisorGlint(dt);

    // 10. Coffee drinking mug tipping animation
    if (extras.drinking) {
      const p = extras.drinkProgress;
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
      this.mugG.position.set(faceSign * (16 - sip * 6), -16 - sip * 8);
      this.mugG.rotation = -faceSign * sip * 0.52;
      this.mugG.scale.set(faceSign, 1);
    }

    // 11. Christmas gift unwrap shaking box
    if (extras.unwrapping) {
      this.drawUnwrapGiftBox(extras.unwrapProgress);
    }

    this.root.alpha = extras.isOffline
      ? 0.52
      : extras.isWrongDimmed
        ? 0.72
        : 1;
  }

  private updateLegs(
    pose: CrewmateRigPose,
    isFacingAway: boolean,
    dancing: boolean,
    timeSec: number
  ): void {
    const isSeated = pose.legMode === 'seated';
    const showLegs = !(isSeated && isFacingAway);
    this.leftLegG.visible = showLegs;
    this.rightLegG.visible = showLegs;
    if (!showLegs) return;

    const legGeoKey = `${this.lastColorKey}:${isSeated ? 'seated' : 'standing'}`;
    if (legGeoKey !== this.lastLegGeoKey) {
      this.lastLegGeoKey = legGeoKey;
      this.leftLegG.clear();
      this.rightLegG.clear();
      if (isSeated) {
        this.drawSeatedKneeGeo(this.leftLegG);
        this.drawSeatedKneeGeo(this.rightLegG);
      } else {
        this.drawStandingLegGeo(this.leftLegG);
        this.drawStandingLegGeo(this.rightLegG);
      }
    }

    if (isSeated) {
      const tapL = Math.sin(pose.idleTime * 3.4) * 0.9;
      const tapR = Math.sin(pose.idleTime * 3.4 + 1.2) * 0.9;
      const shiftX = pose.lookX * 3.6;
      const shiftY = pose.lookY * 2.2 - 3.5;

      this.leftLegG.position.set(-6.5 + shiftX, shiftY + tapL);
      this.leftLegG.rotation = 0;
      this.rightLegG.position.set(6.5 + shiftX, shiftY + tapR);
      this.rightLegG.rotation = 0;
      return;
    }

    const isWalking = pose.legMode === 'walking';
    const phase = dancing && !isWalking ? timeSec * 9.5 * 0.5 : pose.walkCycle;
    const active = isWalking || dancing;
    const liftL = active ? Math.max(0, Math.sin(phase)) * (isWalking ? 5.0 : 3.2) : 0;
    const liftR = active ? Math.max(0, Math.sin(phase + Math.PI)) * (isWalking ? 5.0 : 3.2) : 0;
    const rotL = active ? Math.sin(phase) * (isWalking ? 0.28 : 0.16) : 0;
    const rotR = active ? Math.sin(phase + Math.PI) * (isWalking ? 0.28 : 0.16) : 0;

    this.leftLegG.position.set(-6.5, -10.5 - liftL);
    this.leftLegG.rotation = rotL;
    this.rightLegG.position.set(6.5, -10.5 - liftR);
    this.rightLegG.rotation = rotR;
  }

  private drawSeatedKneeGeo(g: Graphics): void {
    g.ellipse(0, 0, 5.6, 4.0)
      .fill({ color: this.bodyColor })
      .stroke({ color: 0x1c1917, width: 1.8 });
    g.ellipse(-1.2, -1.1, 2.2, 1.3).fill({ color: 0xffffff, alpha: 0.34 });
  }

  private drawStandingLegGeo(g: Graphics): void {
    g.roundRect(-4.6, 0, 9.2, 11.5, 4.0)
      .fill({ color: this.shadeColor })
      .stroke({ color: 0x1c1917, width: 1.9 });
  }

  private updateVisorGlint(dt: number): void {
    if (this.glintProgress >= 0) {
      this.visorGlintG.clear();
      this.glintProgress += dt * 2.8;
      if (this.glintProgress >= 1) {
        this.glintProgress = -1;
        this.glintHasContent = false;
        this.glintTimer = 3.2 + Math.random() * 4.5;
      } else {
        this.glintHasContent = true;
        const gx = lerp(-9, 9, this.glintProgress);
        const alpha = Math.sin(this.glintProgress * Math.PI) * 0.72;
        this.visorGlintG
          .moveTo(gx - 2, -4.5)
          .lineTo(gx + 1.2, -4.5)
          .lineTo(gx - 1.2, 4.5)
          .lineTo(gx - 4.4, 4.5)
          .closePath()
          .fill({ color: 0xffffff, alpha });
      }
    } else {
      if (this.glintHasContent) {
        this.visorGlintG.clear();
        this.glintHasContent = false;
      }
      this.glintTimer -= dt;
      if (this.glintTimer <= 0) {
        this.glintProgress = 0;
      }
    }
  }

  private redrawSuit(): void {
    this.shadowG.clear();
    this.shadowG.ellipse(0, 0, 15.5, 6.2).fill({ color: 0x1c1917, alpha: 1 });

    this.sideBackpackG.clear();
    this.sideBackpackG
      .roundRect(-4.2, -9, 8.4, 18.5, 4)
      .fill({ color: this.shadeColor })
      .stroke({ color: 0x1c1917, width: 1.8 });

    this.backFacingPackG.clear();
    this.backFacingPackG
      .roundRect(-10.5, -8.5, 21, 17, 5)
      .fill({ color: this.shadeColor })
      .stroke({ color: 0x1c1917, width: 1.8 });
    this.backFacingPackG
      .roundRect(-6.5, -5.5, 13, 2.2, 1.1)
      .fill({ color: 0xffffff, alpha: 0.25 });

    this.torsoG.clear();
    this.torsoG
      .roundRect(-14.5, -37.5, 29, 32, 13.5)
      .fill({ color: this.bodyColor })
      .stroke({ color: 0x1c1917, width: 2.2 });
    this.torsoG
      .roundRect(-12.8, -14.8, 25.6, 8.2, 6)
      .fill({ color: this.shadeColor, alpha: 0.45 });
    this.torsoG.ellipse(-6.5, -31.5, 4.2, 2.0).fill({ color: 0xffffff, alpha: 0.26 });

    this.visorG.clear();
    this.visorG
      .roundRect(-10.5, -5.8, 21, 11.6, 5.8)
      .fill({ color: 0x38bdf8 })
      .stroke({ color: 0x1c1917, width: 1.9 });
    this.visorG
      .roundRect(-8.8, 0.2, 17.6, 4.4, 3.2)
      .fill({ color: 0x0284c7, alpha: 0.52 });
    this.visorG
      .roundRect(-7.2, -4.0, 9.2, 3.0, 1.5)
      .fill({ color: 0xe0f2fe, alpha: 0.92 });

    this.lapCreaseG.clear();
    this.lapCreaseG
      .moveTo(-10, -9)
      .quadraticCurveTo(0, -6.2, 10, -9)
      .stroke({ color: 0x1c1917, width: 1.6, alpha: 0.28, cap: 'round' });

    // Dead half-body + sticking white bone
    this.deadG.clear();
    this.deadG
      .moveTo(-16, -2)
      .lineTo(-16, -14)
      .bezierCurveTo(-16, -19, 16, -19, 16, -14)
      .lineTo(16, -2)
      .bezierCurveTo(16, 2, 4, 2, 3, -2)
      .lineTo(-3, -2)
      .bezierCurveTo(-4, 2, -16, 2, -16, -2)
      .closePath()
      .fill(this.bodyColor)
      .stroke({ color: 0x1c1917, width: 2, join: 'round' });
    this.deadG
      .ellipse(0, -14.5, 13.5, 5)
      .fill(0x7f1d1d)
      .stroke({ color: 0x1c1917, width: 1.8 });
    this.deadG
      .roundRect(-2.8, -28, 5.6, 14.5, 2.4)
      .fill(0xffffff)
      .stroke({ color: 0x1c1917, width: 1.8 });
    this.deadG
      .circle(-3, -28.5, 3.3)
      .fill(0xffffff)
      .stroke({ color: 0x1c1917, width: 1.7 });
    this.deadG
      .circle(3, -28.5, 3.3)
      .fill(0xffffff)
      .stroke({ color: 0x1c1917, width: 1.7 });
    this.deadG.rect(-2.4, -29.2, 4.8, 4).fill(0xffffff);

    // Ceramic coffee mug
    this.mugG.clear();
    this.mugG
      .roundRect(-6.5, -6, 13, 12, 2.5)
      .fill(0xfffbeb)
      .stroke({ color: 0x57534e, width: 1.5 });
    this.mugG.rect(-4.5, -4.5, 9, 2.5).fill(0x78350f);
    this.mugG
      .moveTo(6.5, -3.5)
      .bezierCurveTo(10.5, -3.5, 10.5, 3.5, 6.5, 3.5)
      .stroke({ color: 0xfffbeb, width: 2.2 });
    this.mugG.visible = false;
  }

  private drawAura(
    timeSec: number,
    s: number,
    isGlowing: boolean,
    giftEffect: GiftEffect | FortuneEffect | null
  ): void {
    if (!isGlowing && !giftEffect) {
      if (this.auraHasContent) {
        this.auraG.clear();
        this.auraHasContent = false;
      }
      return;
    }
    this.auraHasContent = true;
    const g = this.auraG;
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
      case 'fortune_love':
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
      case 'fortune_daji':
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
      case 'fortune_lucky':
        g.ellipse(0, -19 * s, 29 * s * pulse, 30 * s * pulse).fill({
          color: 0xc4b5fd,
          alpha: 0.28,
        });
        g.ellipse(0, 1 * s, 27 * s * pulse, 10 * s * pulse).stroke({
          color: 0xa855f7,
          width: 2.4,
          alpha: 0.72,
        });
        break;
      case 'fortune_chill':
        g.ellipse(0, -18 * s, 26 * s * pulse, 28 * s * pulse).fill({
          color: 0xfdba74,
          alpha: 0.26,
        });
        g.ellipse(0, 1 * s, 25 * s * pulse, 10 * s * pulse).stroke({
          color: 0xf97316,
          width: 2.2,
          alpha: 0.68,
        });
        break;
      case 'gift_coal':
      case 'fortune_bad':
        g.ellipse(0, -16 * s, 24 * s * pulse, 26 * s * pulse).fill({
          color: 0x44403c,
          alpha: 0.28,
        });
        break;
      case 'fortune_great_bad':
        g.ellipse(0, -16 * s, 26 * s * pulse, 28 * s * pulse).fill({
          color: 0x7f1d1d,
          alpha: 0.32,
        });
        break;
    }
  }

  private drawFittedTunicPath(
    g: Graphics,
    topY: number,
    inset = 0
  ): Graphics {
    // Matches Crewmate torso: roundRect(-14.5, -37.5, 29, 32, 13.5)
    // Lower curve runs cleanly from (±14.5, -19) down to (±1, -5.5) with radius 13.5.
    const hw = 14.5 - inset;
    const sideBottomY = -19.0;
    const bottomY = -5.5 - inset * 0.7;
    const ctrlY = -5.5 - inset * 0.65;
    return g
      .moveTo(-hw, topY)
      .lineTo(hw, topY)
      .lineTo(hw, sideBottomY)
      .bezierCurveTo(hw, ctrlY + 0.1, 8.2 - inset * 0.5, bottomY, 0, bottomY)
      .bezierCurveTo(-8.2 + inset * 0.5, bottomY, -hw, ctrlY + 0.1, -hw, sideBottomY)
      .closePath();
  }

  private drawRareOutfit(outfitId: string | null): void {
    const g = this.rareOutfitG;
    g.clear();
    if (!outfitId) {
      g.visible = false;
      return;
    }
    g.visible = true;

    const topY = -20.2;

    switch (outfitId) {
      case 'royal_gold': {
        // Tailored crimson imperial Tang suit robe hugging the rounded capsule torso
        this.drawFittedTunicPath(g, topY, -0.2)
          .fill(0x991b1b)
          .stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
        // Rich right-side cylindrical shade
        g.moveTo(6.0, topY + 0.6)
          .lineTo(13.8, topY + 0.6)
          .lineTo(13.8, -18.8)
          .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
          .bezierCurveTo(7.4, -10.5, 7.6, -15.5, 6.0, topY + 0.6)
          .closePath()
          .fill({ color: 0x450a0a, alpha: 0.36 });
        // Soft left silk highlight
        g.moveTo(-11.8, topY + 1.8)
          .quadraticCurveTo(-12.6, -13.5, -7.8, -9.2)
          .stroke({ color: 0xfca5a5, width: 1.5, alpha: 0.34, cap: 'round' });

        // Gold brocade lower hem band following the curved bottom edge
        g.moveTo(-12.8, -11.4)
          .quadraticCurveTo(0, -4.6, 12.8, -11.4)
          .stroke({ color: 0xf59e0b, width: 3.1, cap: 'round' });
        g.moveTo(-12.1, -11.5)
          .quadraticCurveTo(0, -5.2, 12.1, -11.5)
          .stroke({ color: 0xfef08a, width: 1.15, cap: 'round' });

        // Subtle cloud/dragon-scale diamond embroidery on hips
        g.poly([-8.2, -14.8, -6.4, -13.4, -8.2, -12.0, -10.0, -13.4]).fill({
          color: 0xfbbf24,
          alpha: 0.42,
        });
        g.poly([8.2, -14.8, 10.0, -13.4, 8.2, -12.0, 6.4, -13.4]).fill({
          color: 0xfbbf24,
          alpha: 0.42,
        });

        // Curved Mandarin gold collar rim tucked snugly under the visor
        g.moveTo(-14.2, topY)
          .quadraticCurveTo(0, topY + 3.2, 14.2, topY)
          .stroke({ color: 0xfbbf24, width: 2.3, cap: 'round' });
        g.moveTo(-13.8, topY + 0.6)
          .quadraticCurveTo(0, topY + 3.7, 13.8, topY + 0.6)
          .stroke({ color: 0x7f1d1d, width: 0.9, cap: 'round' });

        // Center golden placket + ornate Mandarin frog buttons (盤扣)
        g.roundRect(-1.5, topY + 1.8, 3.0, 12.2, 1.2)
          .fill(0xfbbf24)
          .stroke({ color: 0x92400e, width: 0.8 });
        for (const by of [-15.8, -12.3]) {
          g.moveTo(-4.8, by)
            .lineTo(4.8, by)
            .stroke({ color: 0xfde047, width: 1.5, cap: 'round' });
          g.circle(-4.6, by, 1.25).fill(0xfef08a).stroke({ color: 0x92400e, width: 0.6 });
          g.circle(4.6, by, 1.25).fill(0xfef08a).stroke({ color: 0x92400e, width: 0.6 });
        }
        // Jade imperial waist medallion
        g.circle(0, -11.2, 2.1)
          .fill(0x10b981)
          .stroke({ color: 0xfef08a, width: 1.1 });
        g.circle(-0.5, -11.7, 0.7).fill({ color: 0xd1fae5, alpha: 0.9 });
        break;
      }

      case 'starlight_tux': {
        // Tailored midnight-navy tuxedo jacket hugging the capsule silhouette
        this.drawFittedTunicPath(g, topY, -0.2)
          .fill(0x172554)
          .stroke({ color: 0x0f172a, width: 2.0, join: 'round' });
        // Right-side velvet shadow
        g.moveTo(6.2, topY + 0.6)
          .lineTo(13.8, topY + 0.6)
          .lineTo(13.8, -18.8)
          .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
          .bezierCurveTo(7.4, -10.5, 7.6, -15.5, 6.2, topY + 0.6)
          .closePath()
          .fill({ color: 0x020617, alpha: 0.42 });

        // Crisp white V-pleated dress shirt front
        g.poly([-6.4, topY + 0.2, 6.4, topY + 0.2, 0, -8.8]).fill(0xf8fafc);
        // Subtle shirt pleats + pearl studs
        g.moveTo(-2.4, topY + 2.0).lineTo(-1.0, -10.8).stroke({ color: 0xcbd5e1, width: 0.7 });
        g.moveTo(2.4, topY + 2.0).lineTo(1.0, -10.8).stroke({ color: 0xcbd5e1, width: 0.7 });
        g.circle(0, -13.6, 0.9).fill(0x1e293b);
        g.circle(0, -11.1, 0.9).fill(0x1e293b);

        // Glossy sculpted satin shawl lapels
        g.poly([-10.2, topY + 0.2, -6.2, topY + 0.2, -0.2, -8.8, -3.2, -9.8])
          .fill(0x0f172a)
          .stroke({ color: 0x3b82f6, width: 0.7, alpha: 0.5 });
        g.poly([10.2, topY + 0.2, 6.2, topY + 0.2, 0.2, -8.8, 3.2, -9.8])
          .fill(0x0f172a)
          .stroke({ color: 0x3b82f6, width: 0.7, alpha: 0.5 });

        // Golden waist cummerbund / curved satin belt trim
        g.moveTo(-13.2, -13.2)
          .quadraticCurveTo(-5.8, -9.2, -0.8, -8.6)
          .moveTo(13.2, -13.2)
          .quadraticCurveTo(5.8, -9.2, 0.8, -8.6)
          .stroke({ color: 0xfacc15, width: 1.3, alpha: 0.75, cap: 'round' });

        // Refined golden bow tie centered right under visor
        g.poly([-4.6, -19.2, 0, -17.3, -4.4, -15.4])
          .fill(0xfacc15)
          .stroke({ color: 0x854d0e, width: 0.8, join: 'round' });
        g.poly([4.6, -19.2, 0, -17.3, 4.4, -15.4])
          .fill(0xfacc15)
          .stroke({ color: 0x854d0e, width: 0.8, join: 'round' });
        g.roundRect(-1.4, -18.5, 2.8, 2.5, 0.9)
          .fill(0xfef08a)
          .stroke({ color: 0x854d0e, width: 0.7 });

        // Pocket square & brass buttons
        g.poly([6.5, -15.0, 9.6, -15.4, 9.1, -13.6, 6.4, -13.8]).fill(0xfde047);
        g.circle(-5.8, -11.4, 1.0).fill(0xfacc15);
        g.circle(5.8, -11.4, 1.0).fill(0xfacc15);

        // Starlight sparkles
        g.circle(-9.6, -13.6, 1.05).fill(0xfef08a);
        g.circle(-7.2, -16.8, 0.65).fill(0xe0f2fe);
        g.circle(8.4, -11.5, 0.9).fill(0xfde047);
        g.circle(10.6, -16.8, 0.65).fill(0xe0f2fe);
        break;
      }

      case 'sakura_kimono': {
        // Draped blush sakura kimono following the rounded lower silhouette
        this.drawFittedTunicPath(g, topY, -0.2)
          .fill(0xfce7f3)
          .stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
        // Soft rose gradient shadow on right & lower hem
        g.moveTo(5.6, topY + 0.6)
          .lineTo(13.8, topY + 0.6)
          .lineTo(13.8, -18.8)
          .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
          .bezierCurveTo(7.4, -10.5, 7.2, -15.5, 5.6, topY + 0.6)
          .closePath()
          .fill({ color: 0xf472b6, alpha: 0.28 });
        // Bottom sakura-rose hem band
        g.moveTo(-12.6, -11.2)
          .quadraticCurveTo(0, -4.7, 12.6, -11.2)
          .stroke({ color: 0xec4899, width: 2.8, cap: 'round' });

        // Authentic overlapping ivory inner collar + crimson outer collar (left over right)
        g.moveTo(-10.8, topY + 0.2)
          .lineTo(3.4, -11.8)
          .stroke({ color: 0xffffff, width: 3.4, cap: 'round' });
        g.moveTo(10.4, topY + 0.2)
          .lineTo(1.2, -12.6)
          .stroke({ color: 0xf43f5e, width: 2.1, cap: 'round' });
        g.moveTo(-9.2, topY + 0.2)
          .lineTo(3.2, -11.8)
          .stroke({ color: 0xf43f5e, width: 1.9, cap: 'round' });

        // Wide curved deep-crimson obi sash hugging the waist
        g.moveTo(-14.2, -14.8)
          .quadraticCurveTo(0, -11.6, 14.2, -14.8)
          .lineTo(13.8, -10.6)
          .quadraticCurveTo(0, -7.2, -13.8, -10.6)
          .closePath()
          .fill(0xbe123c)
          .stroke({ color: 0x881337, width: 1.0, join: 'round' });
        // Gold obijime silk cord across the obi
        g.moveTo(-13.8, -12.7)
          .quadraticCurveTo(0, -9.4, 13.8, -12.7)
          .stroke({ color: 0xfde047, width: 1.35 });
        // Ornate rectangular gold obi brooch (帯留)
        g.roundRect(-2.7, -13.1, 5.4, 4.1, 1.3)
          .fill(0xfef08a)
          .stroke({ color: 0xb45309, width: 0.9 });
        g.circle(0, -11.05, 1.1).fill(0xf43f5e);

        // Tiny delicate sakura petals floating on skirt
        for (const [px, py, r] of [
          [-8.2, -8.8, 1.4],
          [-5.0, -7.6, 1.1],
          [7.4, -8.4, 1.35],
          [9.5, -16.8, 1.2],
          [-8.8, -17.2, 1.15],
        ] as const) {
          g.circle(px, py, r).fill(0xf472b6);
          g.circle(px - 0.3, py - 0.3, r * 0.4).fill(0xfdf2f8);
        }
        break;
      }

      case 'cyber_neon': {
        // Matte obsidian-slate sculpted tech jacket fitted tightly to torso
        this.drawFittedTunicPath(g, topY, -0.2)
          .fill(0x0f172a)
          .stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
        // Inner cyan rim bevel hugging the outer seam
        this.drawFittedTunicPath(g, topY + 0.5, 1.0).stroke({
          color: 0x22d3ee,
          width: 1.1,
          alpha: 0.65,
        });
        // Angled armor side panels
        g.poly([-13.8, topY + 1.0, -7.8, topY + 2.0, -6.2, -9.2, -12.6, -12.4]).fill(0x1e293b);
        g.poly([13.8, topY + 1.0, 7.8, topY + 2.0, 6.2, -9.2, 12.6, -12.4]).fill(0x1e293b);

        // Glowing cyan high-tech collar & V-core harness
        g.moveTo(-13.6, topY + 0.3)
          .quadraticCurveTo(0, topY + 3.4, 13.6, topY + 0.3)
          .stroke({ color: 0x22d3ee, width: 1.8, cap: 'round' });
        g.moveTo(-8.8, -17.4)
          .lineTo(0, -13.0)
          .lineTo(8.8, -17.4)
          .stroke({ color: 0x67e8f9, width: 1.7, join: 'round', cap: 'round' });

        // Curved magenta neon utility belt
        g.moveTo(-13.9, -12.2)
          .quadraticCurveTo(0, -8.5, 13.9, -12.2)
          .stroke({ color: 0xd946ef, width: 2.6, cap: 'round' });
        g.moveTo(-13.2, -12.2)
          .quadraticCurveTo(0, -8.7, 13.2, -12.2)
          .stroke({ color: 0xf5d0fe, width: 0.85, cap: 'round' });

        // Glowing hexagonal chest core buckle
        g.poly([0, -13.2, 2.9, -11.4, 2.9, -8.6, 0, -6.9, -2.9, -8.6, -2.9, -11.4])
          .fill(0x06b6d4)
          .stroke({ color: 0xe0f2fe, width: 0.9 });
        g.circle(0, -10.0, 1.35).fill(0xfef08a);

        // Micro-circuit status LEDs
        g.roundRect(-10.8, -14.8, 3.2, 1.2, 0.6).fill(0x22d3ee);
        g.roundRect(7.6, -14.8, 3.2, 1.2, 0.6).fill(0xe879f9);
        break;
      }

      case 'jade_cloud': {
        // Imperial emerald-jade silk Hanfu robe fitted to capsule curve
        this.drawFittedTunicPath(g, topY, -0.2)
          .fill(0x047857)
          .stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
        // Deep jade cylindrical right shadow
        g.moveTo(5.8, topY + 0.6)
          .lineTo(13.8, topY + 0.6)
          .lineTo(13.8, -18.8)
          .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
          .bezierCurveTo(7.4, -10.5, 7.4, -15.5, 5.8, topY + 0.6)
          .closePath()
          .fill({ color: 0x064e3b, alpha: 0.42 });

        // Curved mint-gold cloud trim along lower hem
        g.moveTo(-12.4, -11.0)
          .quadraticCurveTo(0, -4.6, 12.4, -11.0)
          .stroke({ color: 0xfde68a, width: 2.4, cap: 'round' });
        g.circle(-7.2, -9.2, 1.8).fill({ color: 0x6ee7b7, alpha: 0.72 });
        g.circle(7.2, -9.2, 1.8).fill({ color: 0x6ee7b7, alpha: 0.72 });
        g.circle(-5.2, -8.3, 1.3).fill({ color: 0xa7f3d0, alpha: 0.78 });
        g.circle(5.2, -8.3, 1.3).fill({ color: 0xa7f3d0, alpha: 0.78 });

        // Graceful cream & gold overlapping cross-collar (交領)
        g.moveTo(-11.2, topY + 0.2)
          .lineTo(3.8, -12.2)
          .stroke({ color: 0xfef3c7, width: 3.1, cap: 'round' });
        g.moveTo(10.8, topY + 0.2)
          .lineTo(1.4, -13.0)
          .stroke({ color: 0xfbbf24, width: 2.0, cap: 'round' });
        g.moveTo(-9.6, topY + 0.2)
          .lineTo(3.4, -12.0)
          .stroke({ color: 0xf59e0b, width: 1.1, cap: 'round' });

        // Gold-brocade waistband hugging belly contour
        g.moveTo(-14.1, -13.6)
          .quadraticCurveTo(0, -10.0, 14.1, -13.6)
          .lineTo(13.8, -10.8)
          .quadraticCurveTo(0, -7.4, -13.8, -10.8)
          .closePath()
          .fill(0xf59e0b)
          .stroke({ color: 0x92400e, width: 0.9, join: 'round' });

        // Hanging jade disc pendant (玉佩) with crimson tassel cord
        g.moveTo(0, -10.2).lineTo(0, -7.0).stroke({ color: 0xef4444, width: 1.2 });
        g.circle(0, -10.8, 2.35)
          .fill(0x6ee7b7)
          .stroke({ color: 0xfef08a, width: 1.1 });
        g.circle(0, -10.8, 0.85).fill(0x047857);
        g.roundRect(-1.0, -7.4, 2.0, 2.0, 0.7).fill(0xef4444);
        break;
      }

      default:
        g.visible = false;
        break;
    }
  }

  private drawUnwrapGiftBox(progress: number): void {
    const g = this.giftBoxG;
    g.clear();
    const shake = progress < 0.7 ? Math.sin(progress * 42) * 3.5 : 0;
    const lidPop = progress >= 0.62 ? Math.min(1, (progress - 0.62) / 0.38) : 0;
    const bx = shake;
    const by = -14;

    g.roundRect(bx - 12, by - 9, 24, 18, 3)
      .fill(0xdc2626)
      .stroke({ color: 0x7f1d1d, width: 1.6 });
    g.rect(bx - 2.5, by - 9, 5, 18).fill(0xfacc15);

    const lidY = by - 12 - lidPop * 18;
    const lidX = bx + lidPop * 5;
    g.roundRect(lidX - 13.5, lidY - 3, 27, 6, 2.5)
      .fill(0xef4444)
      .stroke({ color: 0x7f1d1d, width: 1.5 });
    g.rect(lidX - 2.5, lidY - 3, 5, 6).fill(0xfacc15);
    g.circle(lidX - 3.5, lidY - 5, 3)
      .fill(0xfde047)
      .stroke({ color: 0xb45309, width: 1.1 });
    g.circle(lidX + 3.5, lidY - 5, 3)
      .fill(0xfde047)
      .stroke({ color: 0xb45309, width: 1.1 });
  }

  private drawChestLobster(): void {
    const g = this.chestLobsterG;
    g.clear();
    // Cute bright red Ise lobster clinging to the chest
    g.ellipse(0, -14.5, 5.2, 6.2)
      .fill(0xef4444)
      .stroke({ color: 0x7f1d1d, width: 1.2 });
    // Segmented shell stripes
    g.moveTo(-4.2, -16).lineTo(4.2, -16).stroke({ color: 0x991b1b, width: 1 });
    g.moveTo(-4.5, -13).lineTo(4.5, -13).stroke({ color: 0x991b1b, width: 1 });
    // Tail fan
    g.poly([-3.5, -8.5, 3.5, -8.5, 5.5, -5.2, 0, -6.5, -5.5, -5.2])
      .fill(0xdc2626)
      .stroke({ color: 0x7f1d1d, width: 1 });
    // Claws waving outward
    g.ellipse(-7.2, -18.5, 3.4, 2.2)
      .fill(0xf87171)
      .stroke({ color: 0x7f1d1d, width: 1.1 });
    g.ellipse(7.2, -18.5, 3.4, 2.2)
      .fill(0xf87171)
      .stroke({ color: 0x7f1d1d, width: 1.1 });
    // Long antennae
    g.moveTo(-1.8, -20.2)
      .quadraticCurveTo(-8.5, -24.5, -11.5, -22)
      .stroke({ color: 0xfca5a5, width: 1.2, cap: 'round' });
    g.moveTo(1.8, -20.2)
      .quadraticCurveTo(8.5, -24.5, 11.5, -22)
      .stroke({ color: 0xfca5a5, width: 1.2, cap: 'round' });
    // Tiny eyes
    g.circle(-2, -19.2, 1.1).fill(0x1c1917);
    g.circle(2, -19.2, 1.1).fill(0x1c1917);
  }

  private drawTentacles(timeSec: number): void {
    const g = this.tentaclesG;
    g.clear();
    this.tentaclesHaveContent = true;
    const sides = [-1, 1] as const;
    for (const side of sides) {
      for (let i = 0; i < 3; i++) {
        const baseX = side * 12.5;
        const baseY = -12 - i * 6.5;
        const wave = Math.sin(timeSec * 5.2 + i * 1.4 + side) * 6.5;
        const midX = side * (22 + i * 2);
        const midY = baseY - 4 + wave * 0.6;
        const tipX = side * (30 + (i % 2) * 5);
        const tipY = baseY + 6 + wave;
        g.moveTo(baseX, baseY)
          .quadraticCurveTo(midX, midY, tipX, tipY)
          .stroke({
            color: i % 2 === 0 ? 0x0f766e : 0x115e59,
            width: 5.2 - i * 0.6,
            cap: 'round',
          });
        // Inner highlight
        g.moveTo(baseX + side * 2, baseY - 0.5)
          .quadraticCurveTo(midX, midY - 0.5, tipX, tipY)
          .stroke({
            color: 0x2dd4bf,
            width: 1.5,
            cap: 'round',
            alpha: 0.72,
          });
        // Little suction dots
        g.circle(midX, midY + 1.2, 1.2).fill({ color: 0xccfbf1, alpha: 0.85 });
      }
    }
  }

  private drawAcHappyFlowers(timeSec: number): void {
    const g = this.acHappyFlowersG;
    g.clear();
    this.acFlowersHaveContent = true;

    // 4 cute Animal Crossing style blooming flowers floating cheerfully around the head & shoulders
    const flowers: Array<{
      baseX: number;
      baseY: number;
      petalColor: number;
      centerColor: number;
      phase: number;
      r: number;
    }> = [
      { baseX: -22, baseY: -34, petalColor: 0xf9a8d4, centerColor: 0xfef08a, phase: 0.0, r: 4.0 },
      { baseX: 23, baseY: -31, petalColor: 0xfde047, centerColor: 0xf97316, phase: 1.5, r: 3.6 },
      { baseX: -19, baseY: -17, petalColor: 0xbae6fd, centerColor: 0xfef08a, phase: 3.1, r: 3.2 },
      { baseX: 21, baseY: -16, petalColor: 0xfda4af, centerColor: 0xffffff, phase: 4.6, r: 3.4 },
    ];

    for (const f of flowers) {
      const bob = Math.sin(timeSec * 4.5 + f.phase) * 3.0;
      const sway = Math.cos(timeSec * 2.8 + f.phase) * 1.8;
      const pulse = 0.85 + Math.sin(timeSec * 5.2 + f.phase) * 0.2;
      const cx = f.baseX + sway;
      const cy = f.baseY + bob;
      const spin = timeSec * 1.8 + f.phase;
      const petalDist = f.r * 0.92 * pulse;
      const petalR = f.r * 0.62 * pulse;

      // 5 rounded pastel petals
      for (let i = 0; i < 5; i++) {
        const ang = spin + (i * Math.PI * 2) / 5;
        const px = cx + Math.cos(ang) * petalDist;
        const py = cy + Math.sin(ang) * petalDist;
        g.circle(px, py, petalR)
          .fill(f.petalColor)
          .stroke({ color: 0xffffff, width: 0.9, alpha: 0.9 });
      }
      // Sunny flower center
      g.circle(cx, cy, f.r * 0.56 * pulse).fill(f.centerColor);
    }

    // Little golden joyful sparkles / twinkling notes between the flowers
    for (let i = 0; i < 3; i++) {
      const t = (timeSec * 1.4 + i * 0.33) % 1;
      const sx = [-12, 13, 0][i] + Math.sin(timeSec * 3.2 + i * 2) * 3;
      const sy = -42 - t * 9;
      const alpha = Math.sin(t * Math.PI);
      const sz = 2.0 * (0.6 + alpha * 0.6);
      g.moveTo(sx, sy - sz * 1.6)
        .lineTo(sx + sz * 0.55, sy - sz * 0.55)
        .lineTo(sx + sz * 1.6, sy)
        .lineTo(sx + sz * 0.55, sy + sz * 0.55)
        .lineTo(sx, sy + sz * 1.6)
        .lineTo(sx - sz * 0.55, sy + sz * 0.55)
        .lineTo(sx - sz * 1.6, sy)
        .lineTo(sx - sz * 0.55, sy - sz * 0.55)
        .closePath()
        .fill({ color: 0xfef08a, alpha: alpha * 0.95 });
    }
  }

  private drawCheersGlasses(progress: number, timeSec: number): void {
    const g = this.cheersGlassesG;
    g.clear();
    this.cheersHaveContent = true;

    // Fade in quickly, fade out smoothly near end
    const alpha =
      progress < 0.1
        ? progress / 0.1
        : progress > 0.82
          ? (1 - progress) / 0.18
          : 1;
    g.alpha = Math.max(0, Math.min(1, alpha));

    // Double clink swing curve: clink at p ~ 0.25 and p ~ 0.58!
    const clinkA = Math.exp(-Math.pow((progress - 0.25) / 0.08, 2));
    const clinkB = Math.exp(-Math.pow((progress - 0.58) / 0.08, 2));
    const impact = Math.max(clinkA, clinkB);

    const spread = 14 - impact * 7.8; // closes in smoothly to touch!
    const tilt = 0.42 - impact * 0.18; // tilts inward toward center
    const baseY = -56 - Math.sin(Math.min(1, progress) * Math.PI) * 5;

    const drawGlass = (cx: number, cy: number, rot: number, flipX: number) => {
      // Compute rotated corners manually using simple 2D transform around glass rim pivot (cx, cy)
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const tx = (x: number, y: number) => cx + (x * flipX * cos - y * sin);
      const ty = (x: number, y: number) => cy + (x * flipX * sin + y * cos);

      // Flute bowl outline (filled golden champagne + glass rim)
      const bowl = [
        tx(-4.6, -9), ty(-4.6, -9),
        tx(4.6, -9), ty(4.6, -9),
        tx(3.8, 3.5), ty(3.8, 3.5),
        tx(0.8, 6.2), ty(0.8, 6.2),
        tx(-0.8, 6.2), ty(-0.8, 6.2),
        tx(-3.8, 3.5), ty(-3.8, 3.5),
      ];
      g.poly(bowl)
        .fill({ color: 0xfffbeb, alpha: 0.9 })
        .stroke({ color: 0x92400e, width: 1.4, join: 'round' });

      // Golden bubbly champagne inside
      const liquid = [
        tx(-3.8, -3.5), ty(-3.8, -3.5),
        tx(3.8, -3.5), ty(3.8, -3.5),
        tx(3.2, 3.0), ty(3.2, 3.0),
        tx(0.6, 5.4), ty(0.6, 5.4),
        tx(-0.6, 5.4), ty(-0.6, 5.4),
        tx(-3.2, 3.0), ty(-3.2, 3.0),
      ];
      g.poly(liquid).fill({ color: 0xfacc15, alpha: 0.95 });

      // Specular highlight stripe
      g.moveTo(tx(-2.4, -7.8), ty(-2.4, -7.8))
        .lineTo(tx(-1.9, 2.2), ty(-1.9, 2.2))
        .stroke({ color: 0xffffff, width: 1.4, alpha: 0.85, cap: 'round' });

      // Thin stem & base foot
      g.moveTo(tx(0, 6.2), ty(0, 6.2))
        .lineTo(tx(0, 14.2), ty(0, 14.2))
        .stroke({ color: 0xfde68a, width: 2.0, cap: 'round' });
      g.moveTo(tx(-4.2, 14.2), ty(-4.2, 14.2))
        .lineTo(tx(4.2, 14.2), ty(4.2, 14.2))
        .stroke({ color: 0x92400e, width: 1.8, cap: 'round' });
    };

    // Left glass & Right glass swinging together
    drawGlass(-spread, baseY, tilt, 1);
    drawGlass(spread, baseY, -tilt, -1);

    // Golden clink impact starburst & fizz bubbles!
    if (impact > 0.25) {
      const sz = 4 + impact * 6.5;
      const iy = baseY - 6;
      g.poly([
        0, iy - sz * 1.4,
        sz * 0.35, iy - sz * 0.35,
        sz * 1.4, iy,
        sz * 0.35, iy + sz * 0.35,
        0, iy + sz * 1.4,
        -sz * 0.35, iy + sz * 0.35,
        -sz * 1.4, iy,
        -sz * 0.35, iy - sz * 0.35,
      ]).fill({ color: 0xfef08a, alpha: impact });
    }

    // Rising effervescent champagne fizz droplets
    for (let i = 0; i < 4; i++) {
      const bt = (timeSec * 2.2 + i * 0.27) % 1;
      const bx = (i % 2 === 0 ? -1 : 1) * (2 + i * 1.8) + Math.sin(timeSec * 6 + i) * 1.6;
      const by = baseY - 8 - bt * 15;
      const br = 1.2 + (1 - bt) * 1.1;
      g.circle(bx, by, br).fill({ color: i % 2 === 0 ? 0xfef08a : 0xffffff, alpha: (1 - bt) * 0.9 });
    }
  }

  private drawCatForm(): void {
    const g = this.catFormG;
    g.clear();
    // Tail swaying upward behind
    g.moveTo(-12, -8)
      .bezierCurveTo(-22, -10, -24, -22, -17, -27)
      .stroke({ color: 0x1c1917, width: 6.4, cap: 'round' });
    g.moveTo(-12, -8)
      .bezierCurveTo(-22, -10, -24, -22, -17, -27)
      .stroke({ color: this.bodyColor, width: 3.6, cap: 'round' });
    // Chubby sitting cat body tinted with player suit color
    g.ellipse(0, -10.5, 13.5, 11)
      .fill(this.bodyColor)
      .stroke({ color: 0x1c1917, width: 2 });
    // Belly patch
    g.ellipse(2, -9.5, 7, 6.2).fill({ color: 0xffffff, alpha: 0.78 });
    // Cute paws
    g.ellipse(-5.5, -1.8, 4, 2.8)
      .fill(0xffffff)
      .stroke({ color: 0x1c1917, width: 1.5 });
    g.ellipse(5.5, -1.8, 4, 2.8)
      .fill(0xffffff)
      .stroke({ color: 0x1c1917, width: 1.5 });
    // Cat head
    g.ellipse(1.5, -24.5, 11.5, 9.6)
      .fill(this.bodyColor)
      .stroke({ color: 0x1c1917, width: 2 });
    // Pointy ears
    g.poly([-8.5, -29.5, -6.5, -39.5, -0.5, -32.8])
      .fill(this.bodyColor)
      .stroke({ color: 0x1c1917, width: 1.9, join: 'round' });
    g.poly([-6.8, -31, -5.8, -36.5, -2.2, -32.6]).fill(0xfda4af);
    g.poly([10.5, -29.5, 8.8, -39.5, 3, -32.8])
      .fill(this.bodyColor)
      .stroke({ color: 0x1c1917, width: 1.9, join: 'round' });
    g.poly([8.8, -31, 7.8, -36.5, 4.5, -32.6]).fill(0xfda4af);
    // Expressive eyes + blush + tiny mouth
    g.circle(-2.5, -24.8, 2.1).fill(0x1c1917);
    g.circle(6, -24.8, 2.1).fill(0x1c1917);
    g.circle(-3.1, -25.4, 0.8).fill(0xffffff);
    g.circle(5.4, -25.4, 0.8).fill(0xffffff);
    g.ellipse(-5.5, -22, 2.3, 1.3).fill({ color: 0xfb7185, alpha: 0.65 });
    g.ellipse(8.8, -22, 2.3, 1.3).fill({ color: 0xfb7185, alpha: 0.65 });
    // Nose & w-mouth
    g.circle(1.8, -22.2, 1.1).fill(0xf43f5e);
    g.moveTo(0.2, -20.6).lineTo(1.8, -21.4).lineTo(3.4, -20.6).stroke({
      color: 0x1c1917,
      width: 1.2,
      cap: 'round',
      join: 'round',
    });
    // Whiskers
    g.moveTo(-6.5, -22.6).lineTo(-13.5, -23.8).stroke({ color: 0x1c1917, width: 1 });
    g.moveTo(-6.5, -21.1).lineTo(-13.5, -20.5).stroke({ color: 0x1c1917, width: 1 });
    g.moveTo(10, -22.6).lineTo(16.8, -23.8).stroke({ color: 0x1c1917, width: 1 });
    g.moveTo(10, -21.1).lineTo(16.8, -20.5).stroke({ color: 0x1c1917, width: 1 });
  }
}
