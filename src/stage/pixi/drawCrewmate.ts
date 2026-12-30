import { Container, Graphics } from 'pixi.js';
import type { FortuneEffect, GiftEffect } from '../../platform/types';
import { getSuitColor } from '../../platform/utils';
import type { CrewmateRigPose } from './animations/types';
import { drawHat } from './drawHat';
import { drawAnimeOutfitPixi } from './drawAnimeOutfits';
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
  catFormVariant?: 'tabby' | 'calico' | 'siamese';
  drinkingSoup?: boolean;
  soupSipProgress?: number; // 0..1
  soupSipHappy?: boolean;
  isAcHappy?: boolean;
  cheersProgress?: number; // 0..1 while clinking glasses overhead
  isMe?: boolean;
  heldToy?: 'bubble_machine' | 'sparkler' | 'balloon' | null;
  heldToyProgress?: number; // 0..1 active (10s duration)
  heldToyFloatOff?: number; // 0..1 balloon drifting skyward after 10s
  /** True when the player is actively inside a game (renders sleek glowing VR headset) */
  isInGame?: boolean;
  /** Consecutive correct-answer streak (renders animated burning flame aura at 3+) */
  streak?: number;
}

/**
 * Pure PixiJS v8 articulated Crewmate rig combining the modular pose-driven skeleton
 * (independent legs, seated tucked knees, visor glint, back-facing pack, spring hat pivot)
 * with all gamesim visual states (23 hats, aura, coffee mug, gift unwrap box, dead drumstick).
 */
export class CrewmateRig {
  public readonly root = new Container();

  private readonly selfRingG = new Graphics();
  private readonly shadowG = new Graphics();
  private readonly auraG = new Graphics();
  private readonly streakFireG = new Graphics();
  private readonly streakSparkG = new Graphics();
  private readonly bodyPivot = new Container();
  private readonly sideBackpackG = new Graphics();
  private readonly legsContainer = new Container();
  private readonly leftLegG = new Graphics();
  private readonly rightLegG = new Graphics();
  private readonly torsoG = new Graphics();
  private readonly rareOutfitBackG = new Graphics();
  private readonly rareOutfitG = new Graphics();
  private readonly visorContainer = new Container();
  private readonly visorG = new Graphics();
  private readonly visorGlintG = new Graphics();
  private readonly vrHeadsetG = new Graphics();
  private readonly lapCreaseG = new Graphics();
  private readonly backFacingPackG = new Graphics();
  private readonly hatPivot = new Container();
  private readonly hatG = new Graphics();
  private readonly mugG = new Graphics();
  private readonly soupBowlG = new Graphics();
  private readonly giftBoxG = new Graphics();
  private readonly tentaclesG = new Graphics();
  private readonly chestLobsterG = new Graphics();
  private readonly acHappyFlowersG = new Graphics();
  private readonly cheersGlassesG = new Graphics();
  private readonly heldToyG = new Graphics();
  private readonly catFormG = new Graphics();
  private readonly deadG = new Graphics();
  private readonly deadHatG = new Graphics();

  private lastColorKey = '';
  private lastHatKey = '';
  private lastOutfitKey = '';
  private outfitVisible = false;
  private hasSyncedAppearance = false;
  private lastLegGeoKey = '';
  private auraHasContent = false;
  private streakFireHasContent = false;
  private glintHasContent = false;
  private tentaclesHaveContent = false;
  private acFlowersHaveContent = false;
  private cheersHaveContent = false;
  private selfRingHasContent = false;
  private heldToyHasContent = false;
  private soupBowlHasContent = false;
  private vrHasContent = false;
  private lobsterDrawn = false;
  private bodyColor = 0xf43f5e;
  private shadeColor = 0xbe123c;

  private glintTimer = 2.5 + Math.random() * 4;
  private glintProgress = -1;

  constructor() {
    this.root.addChild(this.selfRingG);
    this.root.addChild(this.shadowG);
    this.root.addChild(this.auraG);
    this.streakFireG.visible = false;
    this.root.addChild(this.streakFireG);
    this.root.addChild(this.bodyPivot);
    this.streakSparkG.visible = false;
    this.root.addChild(this.streakSparkG);

    this.bodyPivot.addChild(this.tentaclesG);
    this.bodyPivot.addChild(this.rareOutfitBackG);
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
    this.vrHeadsetG.visible = false;
    this.visorContainer.addChild(this.vrHeadsetG);
    this.bodyPivot.addChild(this.lapCreaseG);
    this.bodyPivot.addChild(this.backFacingPackG);
    this.bodyPivot.addChild(this.hatPivot);
    this.hatPivot.addChild(this.hatG);
    this.bodyPivot.addChild(this.mugG);
    this.soupBowlG.visible = false;
    this.bodyPivot.addChild(this.soupBowlG);
    this.bodyPivot.addChild(this.giftBoxG);

    this.acHappyFlowersG.visible = false;
    this.bodyPivot.addChild(this.acHappyFlowersG);

    this.cheersGlassesG.visible = false;
    this.bodyPivot.addChild(this.cheersGlassesG);

    this.heldToyG.visible = false;
    this.bodyPivot.addChild(this.heldToyG);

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

    // 1b. Pulsing spotlight ring under local player's feet for instant self-locating in 30-player crowds
    if (extras.isMe && !extras.isDead) {
      this.selfRingHasContent = true;
      this.selfRingG.visible = true;
      this.selfRingG.position.set(0, 3.5 * totalScale);
      const pulse = 1 + Math.sin(extras.timeSec * 4.2) * 0.1;
      const rx = 20 * totalScale * extras.giantScale * pulse;
      const ry = 7.8 * totalScale * extras.giantScale * pulse;
      this.selfRingG.clear();
      this.selfRingG
        .ellipse(0, 0, rx + 3.5 * totalScale, ry + 1.5 * totalScale)
        .fill({ color: 0xfde047, alpha: 0.2 + Math.sin(extras.timeSec * 4.2) * 0.08 });
      this.selfRingG
        .ellipse(0, 0, rx, ry)
        .stroke({ color: 0xfef08a, width: 2.2 * totalScale, alpha: 0.92 });
      this.selfRingG
        .ellipse(0, 0, rx - 2.6 * totalScale, ry - 1.1 * totalScale)
        .stroke({ color: 0xf43f5e, width: 1.1 * totalScale, alpha: 0.72 });
    } else if (this.selfRingHasContent) {
      this.selfRingG.clear();
      this.selfRingG.visible = false;
      this.selfRingHasContent = false;
    }

    // 2. Aura layer (coffee glow / Christmas gift effects)
    this.drawAura(extras.timeSec, totalScale * extras.giantScale, extras.isGlowing, extras.activeGiftEffect);

    // 2b. Animated 3+ correct-answer streak burning flame aura
    this.drawStreakFire(
      extras.timeSec,
      totalScale * extras.giantScale,
      extras.isDead ? 0 : (extras.streak ?? 0)
    );

    // 3. Dead half-body + bone + knocked-off hat / Cat transformation
    const hasHat = Boolean(this.lastHatKey && this.lastHatKey !== 'none');
    const showCat = Boolean(extras.isCatForm) && !extras.isDead;
    const hideBodyForSpecial = extras.isDead || showCat;
    this.deadG.visible = extras.isDead;
    this.deadHatG.visible = extras.isDead && hasHat;
    this.catFormG.visible = showCat;
    this.torsoG.visible = !hideBodyForSpecial;
    this.rareOutfitG.visible = !hideBodyForSpecial && this.outfitVisible;
    this.rareOutfitBackG.visible = !hideBodyForSpecial && this.outfitVisible;
    this.rareOutfitBackG.alpha = 1;
    this.legsContainer.visible = !hideBodyForSpecial;
    this.sideBackpackG.visible = !hideBodyForSpecial;
    this.backFacingPackG.visible = !hideBodyForSpecial;
    this.visorContainer.visible = !hideBodyForSpecial;
    this.lapCreaseG.visible = !hideBodyForSpecial;
    this.hatPivot.visible = !hideBodyForSpecial && hasHat;
    this.mugG.visible = !hideBodyForSpecial && extras.drinking;
    const showSoupBowl = !hideBodyForSpecial && Boolean(extras.drinkingSoup);
    this.soupBowlG.visible = showSoupBowl;
    if (showSoupBowl) {
      this.drawSoupBowl(
        extras.soupSipProgress ?? 0,
        Boolean(extras.soupSipHappy),
        extras.timeSec,
        faceSign
      );
    } else if (this.soupBowlHasContent) {
      this.soupBowlG.clear();
      this.soupBowlHasContent = false;
    }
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

    const showHeldToy =
      !extras.isDead &&
      Boolean(extras.heldToy) &&
      ((extras.heldToyProgress ?? -1) >= 0 || (extras.heldToyFloatOff ?? -1) >= 0);
    this.heldToyG.visible = showHeldToy;
    if (showHeldToy && extras.heldToy) {
      this.drawHeldToy(
        extras.heldToy,
        extras.heldToyProgress ?? 1,
        extras.heldToyFloatOff ?? -1,
        extras.timeSec,
        faceSign
      );
    } else if (this.heldToyHasContent) {
      this.heldToyG.clear();
      this.heldToyHasContent = false;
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
      const isWalking = pose.legMode === 'walking';
      this.drawCatForm(extras.timeSec, isWalking, pose.walkCycle, extras.catFormVariant ?? 'tabby');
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
      const showVr = Boolean(extras.isInGame) && !extras.isDead && !showCat;
      this.vrHeadsetG.visible = showVr;
      if (showVr) {
        this.vrHasContent = true;
        const vg = this.vrHeadsetG;
        vg.clear();
        const pulse = 0.65 + 0.35 * Math.sin(extras.timeSec * 4.8);
        // Dark elastic head straps wrapping around helmet sides
        vg.roundRect(-17.5, -4.6, 35, 3.8, 1.8)
          .fill(0x1e293b)
          .stroke({ color: 0x0f172a, width: 1.0 });
        // Outer white/pearl curved VR visor shell
        vg.roundRect(-14.2, -7.8, 28.4, 14.2, 5.2)
          .fill(0xf8fafc)
          .stroke({ color: 0x1e293b, width: 1.8 });
        // Recessed glossy dark obsidian optics faceplate
        vg.roundRect(-12.0, -5.6, 24.0, 9.8, 3.8)
          .fill(0x0f172a)
          .stroke({ color: 0x334155, width: 1.0 });
        // Pulsing neon cyan / electric-violet gaming LED strip across front
        vg.roundRect(-9.2, -1.6, 18.4, 2.2, 1.1).fill({ color: 0x38bdf8, alpha: pulse });
        vg.roundRect(-4.6, -1.3, 9.2, 1.4, 0.7).fill({ color: 0xe0f2fe, alpha: pulse });
        // Tiny pink-magenta side power indicator dot
        vg.circle(10.0, -3.5, 1.25).fill({ color: 0xf472b6, alpha: 0.7 + pulse * 0.3 });
        // Subtle specular lens sheen
        vg.moveTo(-9.5, -4.2).lineTo(-3.5, -4.2)
          .stroke({ color: 0xffffff, width: 1.2, alpha: 0.45, cap: 'round' });
      } else if (this.vrHasContent) {
        this.vrHeadsetG.clear();
        this.vrHasContent = false;
      }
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

  private drawStreakFire(timeSec: number, s: number, streak: number): void {
    if (streak < 3) {
      if (this.streakFireHasContent) {
        this.streakFireG.clear();
        this.streakSparkG.clear();
        this.streakFireG.visible = false;
        this.streakSparkG.visible = false;
        this.streakFireHasContent = false;
      }
      return;
    }

    this.streakFireHasContent = true;
    this.streakFireG.visible = true;
    this.streakSparkG.visible = true;

    const fg = this.streakFireG;
    const sg = this.streakSparkG;
    fg.clear();
    sg.clear();

    const tier = streak >= 7 ? 3 : streak >= 5 ? 2 : 1;
    const intensity = tier === 3 ? 1.38 : tier === 2 ? 1.18 : 1.0;
    const speed = tier === 3 ? 11.5 : tier === 2 ? 9.5 : 8.0;
    const outerColor = tier === 3 ? 0xe11d48 : tier === 2 ? 0xea580c : 0xdc2626;
    const midColor = tier === 3 ? 0xf97316 : 0xfb923c;
    const coreColor = tier === 3 ? 0xfef9c3 : 0xfde047;
    const pulse = 1 + Math.sin(timeSec * speed) * 0.09;

    // 1. Hot radial glow & fiery base ring around the feet
    fg.ellipse(0, -17 * s, 26 * s * intensity * pulse, 29 * s * intensity * pulse).fill({
      color: midColor,
      alpha: 0.24 + Math.sin(timeSec * 6.5) * 0.07,
    });
    fg.ellipse(0, 1.5 * s, 22 * s * intensity * pulse, 8.5 * s * intensity * pulse).stroke({
      color: coreColor,
      width: (tier >= 2 ? 2.6 : 2.0) * s,
      alpha: 0.72,
    });

    // 2. Layered undulating flame tongues rising behind shoulders & crown
    const drawTongue = (
      xBase: number,
      wHalf: number,
      h: number,
      phase: number,
      color: number,
      alpha: number
    ) => {
      const sway = Math.sin(timeSec * speed + phase) * 4.5 * s * intensity;
      const tipH = h * (0.88 + 0.2 * Math.sin(timeSec * (speed * 1.25) + phase * 1.7));
      fg.moveTo(xBase - wHalf, 2 * s)
        .bezierCurveTo(
          xBase - wHalf * 1.25,
          -tipH * 0.45,
          xBase - wHalf * 0.4 + sway * 0.6,
          -tipH * 0.82,
          xBase + sway,
          -tipH
        )
        .bezierCurveTo(
          xBase + wHalf * 0.45 + sway * 0.5,
          -tipH * 0.76,
          xBase + wHalf * 1.2,
          -tipH * 0.42,
          xBase + wHalf,
          2 * s
        )
        .closePath()
        .fill({ color, alpha });
    };

    // Outer crimson-orange tongues
    drawTongue(-14 * s, 10 * s * intensity, 42 * s * intensity, 0.2, outerColor, 0.82);
    drawTongue(14 * s, 10 * s * intensity, 44 * s * intensity, 2.1, outerColor, 0.82);
    drawTongue(0, 16 * s * intensity, 54 * s * intensity, 1.1, outerColor, 0.88);
    if (tier >= 2) {
      drawTongue(-20 * s, 7.5 * s * intensity, 34 * s * intensity, 3.4, outerColor, 0.7);
      drawTongue(20 * s, 7.5 * s * intensity, 36 * s * intensity, 4.7, outerColor, 0.7);
    }

    // Mid bright orange-amber flames
    drawTongue(-11 * s, 7.5 * s * intensity, 35 * s * intensity, 1.4, midColor, 0.9);
    drawTongue(11 * s, 7.5 * s * intensity, 37 * s * intensity, 3.1, midColor, 0.9);
    drawTongue(0, 11.5 * s * intensity, 46 * s * intensity, 2.4, midColor, 0.94);

    // Hot golden-yellow inner tongues
    drawTongue(-6 * s, 4.8 * s * intensity, 27 * s * intensity, 0.8, coreColor, 0.85);
    drawTongue(6 * s, 4.8 * s * intensity, 28 * s * intensity, 2.7, coreColor, 0.85);
    drawTongue(0, 7.5 * s * intensity, 36 * s * intensity, 1.9, coreColor, 0.9);

    // 3. Foreground flickering side wisps + rising bright embers (so player truly looks engulfed!)
    const sparkCount = tier === 3 ? 8 : tier === 2 ? 6 : 4;
    for (let i = 0; i < sparkCount; i += 1) {
      const cycle = ((timeSec * (1.25 + (i % 3) * 0.28) + i * 0.37) % 1);
      const sx =
        Math.sin(i * 2.4 + timeSec * 3.8) * (13 + (i % 3) * 5) * s * intensity;
      const sy = (-4 - cycle * 56 * intensity) * s;
      const alpha = Math.sin(cycle * Math.PI) * 0.95;
      const r = (1.6 + (1 - cycle) * (tier === 3 ? 2.4 : 1.8)) * s;
      sg.circle(sx, sy, r).fill({
        color: i % 2 === 0 ? coreColor : midColor,
        alpha,
      });
    }
    // Small flickering front rim wisps around the boots
    const wispLift = Math.sin(timeSec * (speed * 1.1)) * 3.5 * s;
    sg.moveTo(-18 * s, 3 * s)
      .quadraticCurveTo(-21 * s, -7 * s + wispLift, -13 * s, -12 * s + wispLift)
      .quadraticCurveTo(-15 * s, -4 * s, -10 * s, 3 * s)
      .closePath()
      .fill({ color: coreColor, alpha: 0.55 });
    sg.moveTo(18 * s, 3 * s)
      .quadraticCurveTo(21 * s, -7 * s - wispLift, 13 * s, -12 * s - wispLift)
      .quadraticCurveTo(15 * s, -4 * s, 10 * s, 3 * s)
      .closePath()
      .fill({ color: coreColor, alpha: 0.55 });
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
      const shimmer = Math.sin(timeSec * 4.2) * 0.035;
      const beamTopY = -126 * s;
      const beamBotY = 4 * s;
      const topHalf = 9 * s;
      const botHalf = 33 * s;

      // Outer soft spotlight cone
      g.poly([
        -topHalf * 1.15, beamTopY,
        topHalf * 1.15, beamTopY,
        botHalf * 1.18, beamBotY,
        -botHalf * 1.18, beamBotY,
      ]).fill({
        color: 0xfef08a,
        alpha: 0.14 + shimmer * 0.6,
      });

      // Inner bright warm-white core beam
      g.poly([
        -topHalf * 0.62, beamTopY + 2 * s,
        topHalf * 0.62, beamTopY + 2 * s,
        botHalf * 0.72, beamBotY - 1 * s,
        -botHalf * 0.72, beamBotY - 1 * s,
      ]).fill({
        color: 0xfffff0,
        alpha: 0.18 + shimmer,
      });

      // Soft rim edge beams for crisp theatrical spotlight feel
      g.moveTo(-topHalf, beamTopY)
        .lineTo(-botHalf * 1.05, beamBotY)
        .stroke({ color: 0xfef9c3, width: Math.max(1, 1.3 * s), alpha: 0.28 + shimmer });
      g.moveTo(topHalf, beamTopY)
        .lineTo(botHalf * 1.05, beamBotY)
        .stroke({ color: 0xfef9c3, width: Math.max(1, 1.3 * s), alpha: 0.28 + shimmer });

      // Overhead lamp source glow
      g.ellipse(0, beamTopY, 10 * s, 4 * s).fill({
        color: 0xffffff,
        alpha: 0.78 + shimmer * 2,
      });
      g.ellipse(0, beamTopY, 15 * s, 6 * s).fill({
        color: 0xfde047,
        alpha: 0.32,
      });

      // Illuminated spotlight pool on the floor under the character
      g.ellipse(0, 2 * s, 32 * s, 11.5 * s).fill({
        color: 0xfef9c3,
        alpha: 0.32 + shimmer * 1.5,
      });
      g.ellipse(0, 2 * s, 24 * s, 8.5 * s).fill({
        color: 0xffffff,
        alpha: 0.28 + shimmer,
      });
      g.ellipse(0, 2 * s, 32.5 * s, 11.8 * s).stroke({
        color: 0xfacc15,
        width: Math.max(1, 1.6 * s),
        alpha: 0.55 + shimmer * 2,
      });

      // Gentle drifting dust sparkles inside the spotlight beam
      for (let i = 0; i < 5; i++) {
        const phase = (timeSec * 0.55 + i * 0.21) % 1;
        const my = beamBotY - phase * (beamBotY - beamTopY - 12 * s);
        const spread = (botHalf * 0.6) * (1 - phase * 0.65);
        const mx = Math.sin(timeSec * 1.7 + i * 2.4) * spread;
        const r = (1.1 + (i % 2) * 0.6) * s;
        const a = Math.sin(phase * Math.PI) * 0.75;
        g.circle(mx, my, r).fill({ color: 0xffffff, alpha: a });
      }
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

  private drawRareOutfit(outfitId: string | null): void {
    const res = drawAnimeOutfitPixi(this.rareOutfitBackG, this.rareOutfitG, outfitId);
    this.outfitVisible = res.visible;
    this.rareOutfitG.visible = res.visible;
    this.rareOutfitBackG.visible = res.visible;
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
    const baseY = -88 - Math.sin(Math.min(1, progress) * Math.PI) * 6;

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

  private drawHeldToy(
    toy: 'bubble_machine' | 'sparkler' | 'balloon',
    progress: number,
    floatOff: number,
    timeSec: number,
    faceSign: number
  ): void {
    const g = this.heldToyG;
    g.clear();
    this.heldToyHasContent = true;

    if (toy === 'bubble_machine') {
      const gx = faceSign * 16;
      const gy = -15 + Math.sin(timeSec * 8) * 1.2;
      g.scale.set(faceSign, 1);
      // Cute turquoise & yellow bubble gun
      g.roundRect(10, gy - 5, 13, 8.5, 3)
        .fill(0x38bdf8)
        .stroke({ color: 0x0c4a6e, width: 1.4 });
      g.roundRect(12, gy + 2, 5.5, 7, 2)
        .fill(0xfbbf24)
        .stroke({ color: 0x78350f, width: 1.2 });
      // Bubble ring nozzle
      g.ellipse(23.8, gy - 0.8, 2.2, 4.2)
        .fill(0xfde047)
        .stroke({ color: 0x0c4a6e, width: 1.2 });
      g.ellipse(23.8, gy - 0.8, 1.0, 2.4).fill(0xe0f2fe);
      // Soapy reservoir tank underneath
      g.circle(19.5, gy + 5.8, 3.6)
        .fill({ color: 0xf472b6, alpha: 0.9 })
        .stroke({ color: 0x831843, width: 1.1 });
      void gx;
      return;
    }

    if (toy === 'sparkler') {
      g.scale.set(1, 1);
      const sx = faceSign * 15;
      const sy = -14;
      const tipX = faceSign * (22 + Math.sin(timeSec * 6) * 1.5);
      const tipY = -30 + Math.cos(timeSec * 5) * 1.2;
      // Slim wire handle
      g.moveTo(sx, sy).lineTo(tipX, tipY).stroke({
        color: 0x78716c,
        width: 2.1,
        cap: 'round',
      });
      // Active golden sizzling core & star sparks while < 10s
      if (progress >= 0 && progress < 1) {
        const fizz = 0.85 + Math.sin(timeSec * 36) * 0.2;
        g.circle(tipX, tipY, 7.2 * fizz).fill({ color: 0xfef08a, alpha: 0.32 });
        g.circle(tipX, tipY, 3.4 * fizz).fill(0xffffff);
        g.circle(tipX, tipY, 4.8 * fizz).fill({ color: 0xfacc15, alpha: 0.72 });
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3 + timeSec * 14;
          const len = (5.5 + ((i * 19 + Math.floor(timeSec * 24)) % 5)) * fizz;
          g.moveTo(tipX + Math.cos(ang) * 2, tipY + Math.sin(ang) * 2)
            .lineTo(tipX + Math.cos(ang) * len, tipY + Math.sin(ang) * len)
            .stroke({ color: i % 2 === 0 ? 0xfef9c3 : 0xfb923c, width: 1.35, cap: 'round' });
        }
      }
      return;
    }

    // toy === 'balloon': tethered bobbing balloon for 10s, then drifts off skyward!
    g.scale.set(1, 1);
    const handX = faceSign * 14;
    const handY = -12;
    const isFloatingAway = floatOff >= 0;
    const lift = isFloatingAway ? floatOff * 165 : 0;
    const driftX = isFloatingAway ? floatOff * faceSign * 28 + Math.sin(floatOff * 10) * 8 : 0;
    const bx = faceSign * 19 + Math.sin(timeSec * 3.1) * 3.2 + driftX;
    const by = -46 + Math.cos(timeSec * 2.7) * 2.8 - lift;
    const alpha = isFloatingAway ? Math.max(0, 1 - Math.max(0, (floatOff - 0.55) / 0.45)) : 1;

    // Curved balloon string
    const strStartX = isFloatingAway ? bx - driftX * 0.15 : handX;
    const strStartY = isFloatingAway ? by + 30 : handY;
    g.moveTo(strStartX, strStartY)
      .quadraticCurveTo(
        (strStartX + bx) * 0.5 + Math.sin(timeSec * 4) * 3,
        (strStartY + by + 11) * 0.5,
        bx,
        by + 11.5
      )
      .stroke({ color: 0xfef3c7, width: 1.25, alpha: alpha * 0.9 });
    // Knot
    g.poly([bx, by + 9.2, bx - 2.3, by + 12.2, bx + 2.3, by + 12.2]).fill({
      color: 0xe11d48,
      alpha,
    });
    // Glossy coral-rose balloon body
    g.ellipse(bx, by, 9.5, 11)
      .fill({ color: 0xf43f5e, alpha })
      .stroke({ color: 0x881337, width: 1.4, alpha });
    // Highlight crescent
    g.ellipse(bx - 3.2, by - 4.2, 2.5, 4.2).fill({
      color: 0xffe4e6,
      alpha: alpha * 0.78,
    });
  }

  private drawSoupBowl(
    progress: number,
    withHappyFlowers: boolean,
    timeSec: number,
    faceSign: number
  ): void {
    const g = this.soupBowlG;
    g.clear();
    this.soupBowlHasContent = true;

    const p = Math.max(0, Math.min(1, progress));
    // Two gentle sipping lifts (matching cozy coffee-sip timing)
    const sip =
      p < 0.22
        ? p / 0.22
        : p < 0.42
          ? 1
          : p < 0.56
            ? 1 - (p - 0.42) / 0.14
            : p < 0.76
              ? (p - 0.56) / 0.2
              : p < 0.9
                ? 1
                : (1 - p) / 0.1;

    g.position.set(faceSign * (15.5 - sip * 5.8), -15.5 - sip * 7.5);
    g.rotation = -faceSign * sip * 0.42;
    g.scale.set(faceSign, 1);

    // Classic warm ceramic soup bowl
    g.beginPath()
      .moveTo(-7.8, -1.2)
      .quadraticCurveTo(-7.2, 6.2, 0, 6.2)
      .quadraticCurveTo(7.2, 6.2, 7.8, -1.2)
      .closePath()
      .fill(withHappyFlowers ? 0xfef08a : 0xdc2626)
      .stroke({ color: 0x78350f, width: 1.3 });
    // Decorative rim band
    g.roundRect(-3.8, 5.4, 7.6, 1.8, 0.8)
      .fill(withHappyFlowers ? 0xf59e0b : 0x991b1b)
      .stroke({ color: 0x78350f, width: 0.9 });
    // Broth surface
    g.ellipse(0, -1.2, 7.8, 2.5)
      .fill(0xfef3c7)
      .stroke({ color: 0x78350f, width: 1.1 });
    g.ellipse(0, -1.0, 6.4, 1.8).fill(withHappyFlowers ? 0xfbbf24 : 0xd97706);
    // Tiny floating scallion / tofu specks
    g.circle(-2.4, -1.1, 0.85).fill(0x22c55e);
    g.circle(2.2, -0.8, 0.95).fill(0xfef9c3);
    g.circle(0.2, -1.6, 0.75).fill(0x4ade80);
    // Cute ceramic soup spoon sticking out
    g.moveTo(4.0, -1.2)
      .lineTo(8.8, -5.8)
      .stroke({ color: 0xf8fafc, width: 2.2, cap: 'round' });
    g.moveTo(4.0, -1.2)
      .lineTo(8.8, -5.8)
      .stroke({ color: 0x78350f, width: 0.7, cap: 'round' });

    // Wavy rising warm steam wisps above bowl
    for (let i = 0; i < 3; i++) {
      const st = (timeSec * 1.9 + i * 0.34) % 1;
      const sx = -3.8 + i * 3.8 + Math.sin(timeSec * 6 + i * 2) * 1.3;
      const sy = -4.5 - st * 11;
      const alpha = (1 - st) * 0.78;
      g.moveTo(sx, sy + 3)
        .quadraticCurveTo(sx + 1.8, sy + 1, sx - 0.5, sy - 2)
        .stroke({ color: withHappyFlowers ? 0xfef08a : 0xffffff, width: 1.4, alpha, cap: 'round' });
    }

    // Extra blooming Animal-Crossing-style happy flowers bursting around bowl if all 8 dreams collected!
    if (withHappyFlowers) {
      for (let i = 0; i < 4; i++) {
        const ang = timeSec * 3.8 + (i * Math.PI) / 2;
        const fx = Math.cos(ang) * (11.5 + Math.sin(timeSec * 5 + i) * 1.5);
        const fy = -8 + Math.sin(ang * 1.2) * 5.2;
        const r = 2.1 + Math.sin(timeSec * 8 + i) * 0.3;
        const petalCol = i % 2 === 0 ? 0xf472b6 : 0xfde047;
        for (let pt = 0; pt < 5; pt++) {
          const pa = (pt * Math.PI * 2) / 5 + timeSec * 2.2;
          g.circle(fx + Math.cos(pa) * r, fy + Math.sin(pa) * r, 1.3).fill({
            color: petalCol,
            alpha: 0.94,
          });
        }
        g.circle(fx, fy, 1.0).fill(0xffffff);
      }
    }
  }

  private drawCatForm(
    timeSec = 0,
    isWalking = false,
    legPhase = 0,
    variant: 'tabby' | 'calico' | 'siamese' = 'tabby'
  ): void {
    const g = this.catFormG;
    g.clear();
    const stride = isWalking ? Math.sin(legPhase) : 0;
    const strideOpp = -stride;
    const bob = isWalking ? -Math.abs(Math.sin(legPhase)) * 1.8 : Math.sin(timeSec * 3.0) * 0.6;
    const tailSway = Math.sin(timeSec * (isWalking ? 8.5 : 3.6)) * 3.2;

    // 3 distinct cat breeds: tabby (橘虎斑貓), calico (三花貓), siamese (暹羅貓)
    const palette =
      variant === 'calico'
        ? {
            fur: 0xfffaf0,
            furFar: 0xe7e0d2,
            dark: 0x292524,
            patchOrange: 0xf97316,
            cream: 0xffffff,
            paw: 0xffffff,
            tail: 0x292524,
            tailTip: 0xf97316,
            earOuter: 0xf97316,
            earFront: 0x292524,
            eye: 0x15803d,
            outline: 0x292524,
            pink: 0xfda4af,
          }
        : variant === 'siamese'
          ? {
              fur: 0xfaf0dc,
              furFar: 0xe5d5b7,
              dark: 0x452b1f,
              patchOrange: 0x452b1f,
              cream: 0xfffaf0,
              paw: 0x452b1f,
              tail: 0x452b1f,
              tailTip: 0x2c1a12,
              earOuter: 0x452b1f,
              earFront: 0x3b241a,
              eye: 0x0284c7,
              outline: 0x2c1a12,
              pink: 0xfda4af,
            }
          : {
              fur: 0xf59e42,
              furFar: 0xd97706,
              dark: 0x9a4b14,
              patchOrange: 0x9a4b14,
              cream: 0xfef3c7,
              paw: 0xfef3c7,
              tail: 0xf59e42,
              tailTip: 0xfef3c7,
              earOuter: 0xf59e42,
              earFront: 0xf59e42,
              eye: 0x1f2937,
              outline: 0x451a03,
              pink: 0xfda4af,
            };

    // 1. Swaying tail rooted inside hip
    g.moveTo(-12.5, -11.5 + bob)
      .bezierCurveTo(-20.5, -13 + bob, -23.5, -22 + bob, -18.5 + tailSway * 0.55, -26.5 + bob)
      .stroke({ color: palette.outline, width: 6.2, cap: 'round' });
    g.moveTo(-12.5, -11.5 + bob)
      .bezierCurveTo(-20.5, -13 + bob, -23.5, -22 + bob, -18.5 + tailSway * 0.55, -26.5 + bob)
      .stroke({ color: palette.tail, width: 3.8, cap: 'round' });
    if (variant === 'tabby') {
      g.circle(-18.2 + tailSway * 0.25, -18 + bob, 1.8).fill(palette.dark);
      g.circle(-19.5 + tailSway * 0.42, -22.2 + bob, 1.7).fill(palette.dark);
    } else if (variant === 'calico') {
      g.circle(-18.4 + tailSway * 0.28, -19.2 + bob, 1.9).fill(palette.cream);
    }
    g.circle(-18.5 + tailSway * 0.55, -26.5 + bob, 2.0).fill(palette.tailTip);

    // 2. Far-side walking legs (grounded near y = -1.5)
    const drawLeg = (hipX: number, footShift: number, furColor: number, pawLift = 0) => {
      const fx = hipX + footShift;
      const fy = -2.2 - pawLift;
      g.moveTo(hipX, -9.5 + bob)
        .lineTo(fx, fy)
        .stroke({ color: palette.outline, width: 6.4, cap: 'round' });
      g.moveTo(hipX, -9.5 + bob)
        .lineTo(fx, fy)
        .stroke({ color: furColor, width: 4.0, cap: 'round' });
      g.ellipse(fx + 0.8, fy + 0.4, 2.9, 1.9)
        .fill(palette.paw)
        .stroke({ color: palette.outline, width: 1.1 });
    };
    const liftA = isWalking ? Math.max(0, stride) * 2.5 : 0;
    const liftB = isWalking ? Math.max(0, strideOpp) * 2.5 : 0;
    drawLeg(-7.2, strideOpp * 4.4, variant === 'siamese' ? palette.dark : palette.furFar, liftB);
    drawLeg(6.2, stride * 4.4, variant === 'siamese' ? palette.dark : palette.furFar, liftA);

    // 3. Compact 4-legged torso
    g.ellipse(-0.5, -11.5 + bob, 13.8, 7.6)
      .fill(palette.fur)
      .stroke({ color: palette.outline, width: 1.65 });
    g.ellipse(0.5, -8.2 + bob, 8.8, 3.6).fill(palette.cream);
    if (variant === 'tabby') {
      g.ellipse(-7.5, -15.2 + bob, 1.9, 4.0).fill(palette.dark);
      g.ellipse(-3.0, -15.6 + bob, 2.0, 4.4).fill(palette.dark);
      g.ellipse(1.6, -15.4 + bob, 1.9, 4.2).fill(palette.dark);
      g.ellipse(6.0, -14.8 + bob, 1.6, 3.4).fill(palette.dark);
    } else if (variant === 'calico') {
      // Classic calico orange & charcoal patches across back
      g.ellipse(-7.2, -14.5 + bob, 4.4, 3.8).fill(palette.patchOrange);
      g.ellipse(-0.8, -15.2 + bob, 4.0, 3.2).fill(palette.dark);
      g.ellipse(4.8, -13.6 + bob, 3.2, 2.8).fill(palette.patchOrange);
    } else {
      // Siamese subtle toasted saddle shading
      g.ellipse(-2.5, -14.4 + bob, 8.8, 3.6).fill({ color: 0xc8ad8a, alpha: 0.45 });
    }

    // 4. Near-side walking legs
    drawLeg(-9.8, stride * 4.6, variant === 'siamese' ? 0x6b4735 : palette.fur, liftA);
    drawLeg(8.8, strideOpp * 4.6, variant === 'siamese' ? 0x6b4735 : palette.fur, liftB);

    // 5. Player-colored collar & tiny bell so teammates stay identifiable
    g.roundRect(7.5, -13.5 + bob, 7.2, 2.6, 1.2)
      .fill(this.bodyColor)
      .stroke({ color: palette.outline, width: 0.9 });
    g.circle(13.8, -10.8 + bob, 1.8)
      .fill(0xfacc15)
      .stroke({ color: 0x92400e, width: 0.8 });

    // 6. Head, ears, breed-distinct markings, whiskers
    const hx = 10.5;
    const hy = -18.5 + bob;
    g.poly([hx - 6.8, hy - 3.8, hx - 5.2, hy - 12.6, hx - 0.6, hy - 7.0])
      .fill(palette.earOuter)
      .stroke({ color: palette.outline, width: 1.4, join: 'round' });
    g.poly([hx - 5.3, hy - 5.8, hx - 4.6, hy - 10.2, hx - 1.9, hy - 7.0]).fill(palette.pink);
    g.poly([hx + 1.2, hy - 7.2, hx + 5.8, hy - 13.0, hx + 7.6, hy - 3.8])
      .fill(palette.earFront)
      .stroke({ color: palette.outline, width: 1.4, join: 'round' });
    g.poly([hx + 2.4, hy - 7.0, hx + 5.2, hy - 10.6, hx + 6.3, hy - 5.5]).fill(palette.pink);
    // Round head
    g.ellipse(hx, hy, 9.2, 8.0)
      .fill(palette.fur)
      .stroke({ color: palette.outline, width: 1.65 });

    if (variant === 'siamese') {
      // Classic dark chocolate seal-point face mask!
      g.ellipse(hx + 1.6, hy + 0.8, 7.0, 5.4).fill(palette.dark);
    } else if (variant === 'calico') {
      // Orange patch on left forehead + charcoal patch on right ear/temple
      g.ellipse(hx - 4.0, hy - 3.8, 4.4, 3.3).fill(palette.patchOrange);
      g.ellipse(hx + 5.0, hy - 4.0, 3.6, 2.8).fill(palette.dark);
      g.ellipse(hx + 2.4, hy + 2.5, 5.2, 3.3).fill(palette.cream);
    } else {
      g.ellipse(hx + 2.4, hy + 2.5, 5.2, 3.3).fill(palette.cream);
      g.moveTo(hx - 6.5, hy - 1.2).lineTo(hx - 3.5, hy - 0.4)
        .moveTo(hx - 6.2, hy + 1.6).lineTo(hx - 3.4, hy + 1.8)
        .stroke({ color: palette.dark, width: 1.25, cap: 'round' });
      g.moveTo(hx - 1.8, hy - 7.1).lineTo(hx - 1.2, hy - 4.3).lineTo(hx + 0.1, hy - 6.2)
        .lineTo(hx + 1.4, hy - 4.3).lineTo(hx + 2.0, hy - 7.1)
        .stroke({ color: palette.dark, width: 1.25, cap: 'round', join: 'round' });
    }

    // Expressive eyes + specular highlight
    g.circle(hx - 1.8, hy - 0.8, 2.05).fill(palette.eye);
    g.circle(hx + 4.4, hy - 0.8, 2.05).fill(palette.eye);
    if (variant === 'siamese') {
      g.circle(hx - 1.8, hy - 0.8, 0.95).fill(0x0c4a6e);
      g.circle(hx + 4.4, hy - 0.8, 0.95).fill(0x0c4a6e);
    }
    g.circle(hx - 2.3, hy - 1.4, 0.72).fill(0xffffff);
    g.circle(hx + 3.9, hy - 1.4, 0.72).fill(0xffffff);
    // Cute blush
    g.ellipse(hx - 3.4, hy + 2.0, 1.9, 1.0).fill({ color: 0xfb7185, alpha: 0.55 });
    g.ellipse(hx + 6.4, hy + 2.0, 1.9, 1.0).fill({ color: 0xfb7185, alpha: 0.55 });
    // Nose & mouth
    g.circle(hx + 2.0, hy + 1.6, 1.1).fill(variant === 'siamese' ? 0x2c1a12 : 0xf43f5e);
    g.moveTo(hx + 2.0, hy + 2.5).lineTo(hx + 0.6, hy + 3.6)
      .moveTo(hx + 2.0, hy + 2.5).lineTo(hx + 3.5, hy + 3.6)
      .stroke({ color: variant === 'siamese' ? 0xfaf0dc : palette.outline, width: 1.0, cap: 'round' });
    // Crisp whiskers
    g.moveTo(hx + 6.6, hy + 1.4).lineTo(hx + 12.6, hy + 0.6)
      .moveTo(hx + 6.6, hy + 2.9).lineTo(hx + 12.4, hy + 3.4)
      .moveTo(hx - 5.2, hy + 1.4).lineTo(hx - 10.6, hy + 0.8)
      .moveTo(hx - 5.2, hy + 2.9).lineTo(hx - 10.4, hy + 3.5)
      .stroke({ color: 0xffffff, width: 0.9, alpha: 0.82, cap: 'round' });
  }
}
