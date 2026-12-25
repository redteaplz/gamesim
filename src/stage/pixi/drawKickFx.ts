import { Container, Graphics } from 'pixi.js';
import { getSuitColor } from '../../platform/utils';
import { drawHat } from './drawHat';
import type { KickEvent } from '../../platform/types';

function hexToNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

/**
 * Among Us style blaster -> laser tracer -> drumstick corpse kick animation rendered at 60fps in PixiJS.
 */
export class KickFxLayer {
  public readonly container = new Container();
  private readonly laserG = new Graphics();
  private readonly blasterG = new Graphics();
  private readonly muzzleG = new Graphics();
  private readonly victimG = new Graphics();
  private readonly victimHatG = new Graphics();
  private readonly flashG = new Graphics();
  private lastVictimHat = '';
  private lastVictimKey = '';
  private lastWasPostImpact = false;

  constructor() {
    this.container.label = 'kick-fx';
    this.container.eventMode = 'none';
    this.container.addChild(this.laserG);
    this.container.addChild(this.victimG);
    this.container.addChild(this.victimHatG);
    this.container.addChild(this.flashG);
    this.container.addChild(this.blasterG);
    this.container.addChild(this.muzzleG);
    this.container.visible = false;
  }

  public update(
    event: KickEvent | null,
    elapsedMs: number,
    w: number,
    h: number
  ): { didJustImpact: boolean; impactX: number; impactY: number } {
    if (!event || elapsedMs < 0 || elapsedMs > 3550) {
      this.container.visible = false;
      this.lastWasPostImpact = false;
      this.lastVictimKey = '';
      return { didJustImpact: false, impactX: 0, impactY: 0 };
    }

    this.container.visible = true;
    const hx = (event.hostX / 100) * w;
    const hy = (event.hostY / 100) * h - 18;
    const tx = (event.targetX / 100) * w;
    const ty = (event.targetY / 100) * h - 16;
    const angle = Math.atan2(ty - hy, tx - hx);
    const dist = Math.hypot(tx - hx, ty - hy);

    const isPostImpact = elapsedMs >= 440;
    const didJustImpact = elapsedMs >= 440 && !this.lastWasPostImpact;
    this.lastWasPostImpact = isPostImpact;

    // Fade out corpse near end of 3.55s sequence
    const fadeOut =
      elapsedMs > 2950 ? Math.max(0, 1 - (elapsedMs - 2950) / 600) : 1;

    // Blaster visible from 0..650ms (recoils at 240ms)
    this.blasterG.clear();
    this.muzzleG.clear();
    if (elapsedMs < 680) {
      const gunAlpha = elapsedMs > 520 ? Math.max(0, 1 - (elapsedMs - 520) / 160) : 1;
      const recoil =
        elapsedMs >= 240 && elapsedMs < 360
          ? -Math.sin(((elapsedMs - 240) / 120) * Math.PI) * 7
          : 0;
      const gx = hx + Math.cos(angle) * (20 + recoil);
      const gy = hy + Math.sin(angle) * (20 + recoil);
      this.blasterG.position.set(gx, gy);
      this.blasterG.rotation = angle;
      this.blasterG.scale.set(1, Math.cos(angle) < 0 ? -1 : 1);
      this.blasterG.alpha = gunAlpha;
      // Cartoon blaster barrel
      this.blasterG
        .roundRect(-8, -5, 22, 8.5, 2.5)
        .fill(0x334155)
        .stroke({ color: 0x0f172a, width: 1.8 });
      this.blasterG.rect(-5, -3.5, 16, 2.5).fill(0x94a3b8);
      this.blasterG.rect(4, -5, 3, 8.5).fill(0xf43f5e);
      this.blasterG
        .roundRect(-7, 2, 7.5, 10, 2)
        .fill(0x1e293b)
        .stroke({ color: 0x0f172a, width: 1.6 });

      // Muzzle flash burst at 240..380ms
      if (elapsedMs >= 240 && elapsedMs < 390) {
        const ft = (elapsedMs - 240) / 150;
        const mx = hx + Math.cos(angle) * 38;
        const my = hy + Math.sin(angle) * 38;
        this.muzzleG.position.set(mx, my);
        this.muzzleG.rotation = angle;
        this.muzzleG.scale.set(1 - ft * 0.4);
        this.muzzleG.alpha = 1 - ft;
        this.muzzleG
          .poly([0, 0, 14, -7, 10, -2, 22, 0, 10, 2, 14, 7])
          .fill(0xfef08a)
          .stroke({ color: 0xf97316, width: 1.4 });
      }
    }

    // Laser beam tracer 240..460ms
    this.laserG.clear();
    if (elapsedMs >= 240 && elapsedMs < 470) {
      const bt = Math.min(1, (elapsedMs - 240) / 180);
      const startX = hx + Math.cos(angle) * 32;
      const startY = hy + Math.sin(angle) * 32;
      const endX = startX + Math.cos(angle) * Math.max(0, dist - 32) * bt;
      const endY = startY + Math.sin(angle) * Math.max(0, dist - 32) * bt;
      this.laserG
        .moveTo(startX, startY)
        .lineTo(endX, endY)
        .stroke({ color: 0xf43f5e, width: 8, cap: 'round', alpha: 0.42 });
      this.laserG
        .moveTo(startX, startY)
        .lineTo(endX, endY)
        .stroke({ color: 0xfef08a, width: 3, cap: 'round', alpha: 0.95 });
    }

    // Impact flash burst 440..660ms
    this.flashG.clear();
    if (elapsedMs >= 440 && elapsedMs < 660) {
      const ft = (elapsedMs - 440) / 220;
      this.flashG.circle(tx, ty, 12 + ft * 28).fill({
        color: 0xfef08a,
        alpha: Math.max(0, 0.72 * (1 - ft)),
      });
    }

    // Target shocked crewmate (0..440ms) -> Among Us drumstick corpse (440..3550ms)
    const suit = getSuitColor(event.targetColor, event.targetId);
    const bodyCol = hexToNum(suit.body);
    const g = this.victimG;
    g.position.set(tx, ty + 16);
    g.alpha = fadeOut;

    const normalizedHat = event.targetHat || '';
    if (normalizedHat !== this.lastVictimHat) {
      this.lastVictimHat = normalizedHat;
      drawHat(this.victimHatG, normalizedHat);
    }

    const victimKey = `${event.targetId}:${suit.body}:${isPostImpact ? 1 : 0}`;
    if (victimKey !== this.lastVictimKey) {
      this.lastVictimKey = victimKey;
      g.clear();
      if (!isPostImpact) {
        g.ellipse(0, 2, 17, 6).fill({ color: 0x1c1917, alpha: 0.18 });
        g.roundRect(-15, -40, 30, 36, 13)
          .fill(bodyCol)
          .stroke({ color: 0x1c1917, width: 2 });
        g.roundRect(-10, -32, 20, 12, 6)
          .fill(0x7dd3fc)
          .stroke({ color: 0x1c1917, width: 1.8 });
      } else {
        g.ellipse(0, 2, 18, 6).fill({ color: 0x1c1917, alpha: 0.2 });
        g.moveTo(-16, -2)
          .lineTo(-16, -14)
          .bezierCurveTo(-16, -19, 16, -19, 16, -14)
          .lineTo(16, -2)
          .bezierCurveTo(16, 2, 4, 2, 3, -2)
          .lineTo(-3, -2)
          .bezierCurveTo(-4, 2, -16, 2, -16, -2)
          .closePath()
          .fill(bodyCol)
          .stroke({ color: 0x1c1917, width: 2, join: 'round' });
        g.ellipse(0, -14.5, 13.5, 5)
          .fill(0x7f1d1d)
          .stroke({ color: 0x1c1917, width: 1.8 });
        g.roundRect(-2.8, -28, 5.6, 14.5, 2.4)
          .fill(0xffffff)
          .stroke({ color: 0x1c1917, width: 1.8 });
        g.circle(-3, -28.5, 3.3).fill(0xffffff).stroke({ color: 0x1c1917, width: 1.7 });
        g.circle(3, -28.5, 3.3).fill(0xffffff).stroke({ color: 0x1c1917, width: 1.7 });
        g.rect(-2.4, -29.2, 4.8, 4).fill(0xffffff);
      }
    }

    if (!isPostImpact) {
      const tremble = Math.sin(elapsedMs * 0.08) * 2;
      g.position.x += tremble;
      this.victimHatG.visible = Boolean(event.targetHat && event.targetHat !== 'none');
      this.victimHatG.position.set(tx + tremble, ty - 24);
      this.victimHatG.rotation = 0;
      this.victimHatG.scale.set(1);
      this.victimHatG.alpha = 1;
    } else {
      const ht = Math.min(1, (elapsedMs - 440) / 380);
      const hatArcY = -Math.sin(ht * Math.PI) * 24;
      this.victimHatG.visible = Boolean(event.targetHat && event.targetHat !== 'none');
      this.victimHatG.position.set(tx + 18 + ht * 8, ty + 14 + hatArcY);
      this.victimHatG.rotation = 0.5 + ht * 0.25;
      this.victimHatG.scale.set(0.75);
      this.victimHatG.alpha = fadeOut;
    }

    return { didJustImpact, impactX: tx, impactY: ty };
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
