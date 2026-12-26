import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { pushOutsideObstacles } from '../../platform/roomGeometry';

type CatMode = 'idle' | 'walk' | 'sit' | 'sleep' | 'happy' | 'stretch';

const HAPPY_REACTIONS = [
  '喵～',
  '呼嚕呼嚕～',
  '蹭蹭！',
  '伸懶腰～',
  '好舒服喵♡',
];

/**
 * Detailed animated wandering ginger-cream tabby cat that lives in the lobby room.
 * Players can click/pet it for a joyful hop, tail wag, heart burst, and reaction bubble.
 */
export class LobbyCatEntity {
  public readonly container = new Container();
  private readonly g = new Graphics();
  private readonly bubbleBg = new Graphics();
  private readonly bubbleText: Text;

  public xPct = 28;
  public yPct = 72;
  private targetX = 28;
  private targetY = 72;
  private facing: 1 | -1 = 1;
  private mode: CatMode = 'sit';
  private modeTimer = 3.0;

  private blinkTimer = 2.4;
  private isBlinking = false;
  private earTwitchTimer = 3.6;
  private earTwitch = 0;

  private walkPhase = 0;
  private hopElapsed = -1;
  private bubbleTimer = 0;
  private reactionIdx = 0;
  private zzzTimer = 0;

  private scalePx = 1;
  private openPlaza = false;

  constructor() {
    this.bubbleText = new Text({
      text: '',
      style: new TextStyle({
        fontSize: 11,
        fontWeight: 'bold',
        fill: 0x3f2e21,
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }),
    });
    this.bubbleText.anchor.set(0.5, 0.5);
    this.container.addChild(this.g);
    this.container.addChild(this.bubbleBg);
    this.container.addChild(this.bubbleText);
    this.bubbleBg.visible = false;
    this.bubbleText.visible = false;
  }

  public interact(): { xPct: number; yPct: number; reaction: string } {
    const reaction = HAPPY_REACTIONS[this.reactionIdx % HAPPY_REACTIONS.length];
    this.reactionIdx += 1;
    this.mode = 'happy';
    this.modeTimer = 2.2;
    this.hopElapsed = 0;
    this.showBubble(reaction, 2.2);
    return { xPct: this.xPct, yPct: this.yPct, reaction };
  }

  private showBubble(text: string, duration: number): void {
    this.bubbleText.text = text;
    this.bubbleTimer = duration;
    this.bubbleBg.visible = true;
    this.bubbleText.visible = true;
  }

  public hitTest(px: number, py: number, stageW: number, stageH: number): boolean {
    if (!this.container.visible) return false;
    const cx = (this.xPct / 100) * stageW;
    const cy = (this.yPct / 100) * stageH - 12 * this.scalePx;
    return Math.hypot(px - cx, py - cy) <= 28 * this.scalePx;
  }

  private pickNextTarget(): void {
    for (let i = 0; i < 12; i++) {
      let tx = 16 + Math.random() * 68;
      let ty = 28 + Math.random() * 54;
      if (!this.openPlaza) {
        const safe = pushOutsideObstacles(tx, ty);
        tx = safe.x;
        ty = safe.y;
      } else {
        // Keep away from the exact center hotpot circle (50, 56)
        const distPot = Math.hypot(tx - 50, ty - 56);
        if (distPot < 15) continue;
      }
      if (Math.hypot(tx - this.xPct, ty - this.yPct) > 10) {
        this.targetX = Math.max(12, Math.min(88, tx));
        this.targetY = Math.max(26, Math.min(86, ty));
        return;
      }
    }
    this.targetX = this.xPct < 50 ? 68 : 30;
    this.targetY = 70;
  }

  public update(
    dtSec: number,
    stageW: number,
    stageH: number,
    timeSec: number,
    openPlaza: boolean
  ): void {
    this.openPlaza = openPlaza;
    this.scalePx = Math.min(1.12, Math.max(0.84, stageW / 860));

    // Blink logic
    this.blinkTimer -= dtSec;
    if (this.blinkTimer <= 0) {
      if (this.isBlinking) {
        this.isBlinking = false;
        this.blinkTimer = 2.2 + Math.random() * 3.0;
      } else {
        this.isBlinking = true;
        this.blinkTimer = 0.14;
      }
    }

    // Ear twitch logic
    this.earTwitchTimer -= dtSec;
    if (this.earTwitchTimer <= 0) {
      this.earTwitch = 1.0;
      this.earTwitchTimer = 2.8 + Math.random() * 4.2;
    }
    if (this.earTwitch > 0) {
      this.earTwitch = Math.max(0, this.earTwitch - dtSec * 4.5);
    }

    // Happy hop envelope
    let hopY = 0;
    let squashX = 1;
    let squashY = 1;
    if (this.hopElapsed >= 0) {
      this.hopElapsed += dtSec;
      const d = 0.42;
      if (this.hopElapsed < d) {
        const t = this.hopElapsed / d;
        hopY = -Math.sin(t * Math.PI) * 14 * this.scalePx;
        squashX = 1 + (t < 0.2 ? -0.1 : Math.sin(t * Math.PI) * -0.06);
        squashY = 1 + (t < 0.2 ? 0.12 : Math.sin(t * Math.PI) * 0.09);
      } else if (this.hopElapsed < d + 0.16) {
        const lt = (this.hopElapsed - d) / 0.16;
        const sq = Math.sin(lt * Math.PI);
        squashX = 1 + sq * 0.18;
        squashY = 1 - sq * 0.14;
      } else {
        this.hopElapsed = -1;
      }
    }

    // Mode timer & transitions
    this.modeTimer -= dtSec;
    if (this.mode === 'walk') {
      const dx = this.targetX - this.xPct;
      const dy = this.targetY - this.yPct;
      const dist = Math.hypot(dx, dy);
      const speed = 7.8; // relaxed cat stroll (% per sec)
      if (dist < 0.8 || this.modeTimer <= 0) {
        const r = Math.random();
        if (r < 0.36) {
          this.mode = 'sit';
          this.modeTimer = 3.2 + Math.random() * 3.5;
        } else if (r < 0.6) {
          this.mode = 'sleep';
          this.modeTimer = 4.5 + Math.random() * 4.5;
        } else if (r < 0.78) {
          this.mode = 'stretch';
          this.modeTimer = 2.0 + Math.random() * 0.8;
        } else {
          this.mode = 'idle';
          this.modeTimer = 2.2 + Math.random() * 2.4;
        }
      } else {
        const step = Math.min(dist, speed * dtSec);
        this.xPct += (dx / dist) * step;
        this.yPct += (dy / dist) * step;
        if (Math.abs(dx) > 0.15) this.facing = dx >= 0 ? 1 : -1;
        this.walkPhase += dtSec * 9.5;
      }
    } else if (this.modeTimer <= 0) {
      const r = Math.random();
      if (this.mode === 'happy' || r < 0.68) {
        this.pickNextTarget();
        this.mode = 'walk';
        this.modeTimer = 5.5 + Math.random() * 4.0;
      } else if (r < 0.84) {
        this.mode = 'sit';
        this.modeTimer = 2.8 + Math.random() * 3.0;
      } else {
        this.mode = 'stretch';
        this.modeTimer = 2.2;
      }
    }

    // Sleep Zzz bubble
    if (this.mode === 'sleep' && this.bubbleTimer <= 0) {
      this.zzzTimer -= dtSec;
      if (this.zzzTimer <= 0) {
        this.zzzTimer = 2.2;
        this.showBubble('Zzz…', 1.5);
      }
    }

    // Update position
    const px = (this.xPct / 100) * stageW;
    const py = (this.yPct / 100) * stageH;
    this.container.position.set(px, py);

    this.draw(timeSec, hopY, squashX, squashY);

    // Update floating bubble
    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dtSec;
      const alpha = this.bubbleTimer < 0.35 ? this.bubbleTimer / 0.35 : 1;
      const floatY = -36 * this.scalePx + hopY - (1 - Math.min(1, this.bubbleTimer / 0.4)) * 3;
      this.bubbleText.position.set(0, floatY);
      this.bubbleText.alpha = alpha;

      const bw = Math.max(36, this.bubbleText.width + 16);
      const bh = 20;
      this.bubbleBg.clear();
      this.bubbleBg.alpha = alpha;
      this.bubbleBg
        .roundRect(-bw / 2, floatY - bh / 2, bw, bh, 10)
        .fill(0xfffbeb)
        .stroke({ color: 0xd97706, width: 1.5 });
      this.bubbleBg
        .moveTo(-4, floatY + bh / 2 - 1)
        .lineTo(0, floatY + bh / 2 + 5)
        .lineTo(4, floatY + bh / 2 - 1)
        .fill(0xfffbeb);
      if (this.bubbleTimer <= 0) {
        this.bubbleBg.visible = false;
        this.bubbleText.visible = false;
      }
    }
  }

  private draw(timeSec: number, hopY: number, squashX: number, squashY: number): void {
    const g = this.g;
    g.clear();
    const s = this.scalePx;
    const dir = this.facing;
    const isWalk = this.mode === 'walk';
    const isSleep = this.mode === 'sleep';
    const isSit = this.mode === 'sit';
    const isHappy = this.mode === 'happy';
    const isStretch = this.mode === 'stretch';

    const breath = Math.sin(timeSec * (isSleep ? 2.2 : 3.4)) * 0.9 * s;
    const walkBob = isWalk ? -Math.abs(Math.sin(this.walkPhase)) * 2.2 * s : 0;
    const tailFreq = isHappy ? 12 : isSleep ? 1.5 : 3.2;
    const tailAmp = isHappy ? 8.5 : isSleep ? 2.5 : 5.2;
    const tailWag = Math.sin(timeSec * tailFreq) * tailAmp * s;

    // Ground soft contact shadow
    g.ellipse(0, 3 * s, (isSleep ? 18 : 16) * s, 5.5 * s).fill({ color: 0x0f172a, alpha: 0.34 });

    // Palette: Warm Ginger-Cream Tabby Cat
    const FUR_MAIN = 0xf59e42;
    const FUR_LIGHT = 0xfef3c7;
    const FUR_STRIPE = 0xc2611b;
    const FUR_OUTLINE = 0x5c2d0c;
    const PINK_EAR = 0xfda4af;

    const baseX = 0;
    const baseY = hopY + walkBob;

    g.scale.set(dir * squashX, squashY);

    if (isSleep) {
      // Curled sleeping cat loaf
      const sleepY = baseY - 4 * s + breath * 0.6;
      // Curled tail hugging body
      g.moveTo(-10 * s, sleepY + 3 * s)
        .bezierCurveTo(-18 * s, sleepY + 6 * s, -8 * s, sleepY + 11 * s, 10 * s, sleepY + 6 * s)
        .stroke({ color: FUR_MAIN, width: 5.5 * s, cap: 'round' });
      // Loaf body
      g.ellipse(baseX, sleepY, 15 * s, 9.5 * s + breath * 0.35)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      // Tabby back stripes
      g.ellipse(-5 * s, sleepY - 4.5 * s, 2.5 * s, 4.5 * s).fill(FUR_STRIPE);
      g.ellipse(0 * s, sleepY - 5 * s, 2.6 * s, 4.8 * s).fill(FUR_STRIPE);
      // Tuck head on right front
      const hx = 9 * s;
      const hy = sleepY - 1 * s;
      g.circle(hx, hy, 8.2 * s)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      // Ears
      g.moveTo(hx - 6 * s, hy - 5 * s).lineTo(hx - 4 * s, hy - 12 * s).lineTo(hx - 1 * s, hy - 7 * s)
        .fill(FUR_MAIN).stroke({ color: FUR_OUTLINE, width: 1.3 * s });
      g.moveTo(hx + 2 * s, hy - 7 * s).lineTo(hx + 6 * s, hy - 12 * s).lineTo(hx + 7 * s, hy - 4 * s)
        .fill(FUR_MAIN).stroke({ color: FUR_OUTLINE, width: 1.3 * s });
      // Closed sleepy eyes (u u)
      g.beginPath()
        .arc(hx - 2.5 * s, hy + 0.5 * s, 1.8 * s, 0.2, Math.PI - 0.2)
        .stroke({ color: FUR_OUTLINE, width: 1.3 * s, cap: 'round' });
      g.beginPath()
        .arc(hx + 3 * s, hy + 0.5 * s, 1.8 * s, 0.2, Math.PI - 0.2)
        .stroke({ color: FUR_OUTLINE, width: 1.3 * s, cap: 'round' });
      // Pink nose
      g.circle(hx + 0.5 * s, hy + 2.6 * s, 1.1 * s).fill(PINK_EAR);
      return;
    }

    // --- 1. Animated Curved Tail (behind body) ---
    const tailBaseX = -11 * s;
    const tailBaseY = (isSit ? -8 : isStretch ? -11 : -9) * s + baseY;
    const tailTipX = (isSit ? -17 : -20) * s + tailWag * 0.55;
    const tailTipY = (isHappy ? -26 : isStretch ? -24 : -19) * s + baseY + Math.cos(timeSec * tailFreq) * 2 * s;
    g.moveTo(tailBaseX, tailBaseY)
      .bezierCurveTo(
        tailBaseX - 8 * s,
        tailBaseY - 2 * s,
        tailTipX + 2 * s,
        tailTipY + 8 * s,
        tailTipX,
        tailTipY
      )
      .stroke({ color: FUR_OUTLINE, width: 7.2 * s, cap: 'round' });
    g.moveTo(tailBaseX, tailBaseY)
      .bezierCurveTo(
        tailBaseX - 8 * s,
        tailBaseY - 2 * s,
        tailTipX + 2 * s,
        tailTipY + 8 * s,
        tailTipX,
        tailTipY
      )
      .stroke({ color: FUR_MAIN, width: 4.5 * s, cap: 'round' });
    // Cute cream tail tip
    g.circle(tailTipX, tailTipY, 2.3 * s).fill(FUR_LIGHT);

    // --- 2. Back Paws ---
    const legStrideA = isWalk ? Math.sin(this.walkPhase) * 4.2 * s : 0;
    const legStrideB = isWalk ? Math.sin(this.walkPhase + Math.PI) * 4.2 * s : 0;
    if (!isSit) {
      g.roundRect((-10 + legStrideB) * s, -5 * s + baseY, 5.2 * s, 7.5 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      g.roundRect((4 + legStrideA) * s, -5 * s + baseY, 5.2 * s, 7.5 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    }

    // --- 3. Body ---
    const bodyY = (isSit ? -10 : isStretch ? -8 : -9.5) * s + baseY + breath * 0.4;
    if (isSit) {
      // Plump upright sitting body
      g.ellipse(0, bodyY + 1 * s, 10.5 * s, 11.5 * s + breath * 0.25)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      // Cream chest patch
      g.ellipse(2.8 * s, bodyY + 1.5 * s, 5.5 * s, 7.5 * s).fill(FUR_LIGHT);
    } else if (isStretch) {
      // Long arched stretch body
      g.ellipse(-1 * s, bodyY - 1 * s, 14.5 * s, 8 * s)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      g.ellipse(-6 * s, bodyY - 5 * s, 2.6 * s, 4 * s).fill(FUR_STRIPE);
      g.ellipse(-1 * s, bodyY - 5.5 * s, 2.6 * s, 4.2 * s).fill(FUR_STRIPE);
    } else {
      // Classic walking / standing body
      g.ellipse(-1 * s, bodyY, 13 * s, 8.2 * s + breath * 0.25)
        .fill(FUR_MAIN)
        .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
      // Cream belly highlight
      g.ellipse(1.5 * s, bodyY + 3.2 * s, 7.5 * s, 4 * s).fill(FUR_LIGHT);
      // Ginger tabby stripes on back
      g.ellipse(-6 * s, bodyY - 4.2 * s, 2.4 * s, 4.2 * s).fill(FUR_STRIPE);
      g.ellipse(-1 * s, bodyY - 4.6 * s, 2.4 * s, 4.4 * s).fill(FUR_STRIPE);
    }

    // --- 4. Front Paws (cream socks) ---
    if (isSit) {
      g.roundRect(-2 * s, -3 * s + baseY, 5.2 * s, 6 * s, 2.5 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      g.roundRect(4.5 * s, -3 * s + baseY, 5.2 * s, 6 * s, 2.5 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    } else if (isStretch) {
      g.roundRect(10 * s, -2 * s + baseY, 8 * s, 4.5 * s, 2.2 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    } else {
      g.roundRect((-6 + legStrideA) * s, -4.5 * s + baseY, 5.2 * s, 7.2 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
      g.roundRect((7 + legStrideB) * s, -4.5 * s + baseY, 5.2 * s, 7.2 * s, 2.6 * s)
        .fill(FUR_LIGHT)
        .stroke({ color: FUR_OUTLINE, width: 1.2 * s });
    }

    // --- 5. Head, Ears, Eyes, Whiskers ---
    const hx = (isSit ? 2 : isStretch ? 10 : 8.5) * s;
    const hy = (isSit ? -20 : isStretch ? -12 : -15) * s + baseY + breath * 0.55;
    const earTwitchOffset = Math.sin(this.earTwitch * Math.PI * 3) * 2.4 * s * this.earTwitch;

    // Back ear
    g.moveTo(hx - 6.8 * s, hy - 4.2 * s)
      .lineTo(hx - 5.2 * s, hy - 12.8 * s)
      .lineTo(hx - 0.6 * s, hy - 7.5 * s)
      .fill(FUR_MAIN)
      .stroke({ color: FUR_OUTLINE, width: 1.3 * s });
    g.moveTo(hx - 5.4 * s, hy - 6.2 * s)
      .lineTo(hx - 4.7 * s, hy - 10.6 * s)
      .lineTo(hx - 1.9 * s, hy - 7.4 * s)
      .fill(PINK_EAR);

    // Front ear (with cute twitch!)
    g.moveTo(hx + 1.2 * s, hy - 7.5 * s)
      .lineTo(hx + 5.8 * s + earTwitchOffset, hy - 13 * s)
      .lineTo(hx + 7.6 * s, hy - 4.2 * s)
      .fill(FUR_MAIN)
      .stroke({ color: FUR_OUTLINE, width: 1.3 * s });
    g.moveTo(hx + 2.4 * s, hy - 7.4 * s)
      .lineTo(hx + 5.2 * s + earTwitchOffset, hy - 10.8 * s)
      .lineTo(hx + 6.4 * s, hy - 5.8 * s)
      .fill(PINK_EAR);

    // Round fluffy head
    g.ellipse(hx, hy, 9.8 * s, 8.6 * s)
      .fill(FUR_MAIN)
      .stroke({ color: FUR_OUTLINE, width: 1.5 * s });
    // Cream muzzle patch
    g.ellipse(hx + 1.8 * s, hy + 2.8 * s, 5.2 * s, 3.6 * s).fill(FUR_LIGHT);
    // Forehead tabby "M" stripe marks
    g.moveTo(hx - 1.8 * s, hy - 7.6 * s)
      .lineTo(hx - 1.8 * s, hy - 4.5 * s)
      .stroke({ color: FUR_STRIPE, width: 1.4 * s, cap: 'round' });
    g.moveTo(hx + 0.8 * s, hy - 7.8 * s)
      .lineTo(hx + 0.8 * s, hy - 4.5 * s)
      .stroke({ color: FUR_STRIPE, width: 1.4 * s, cap: 'round' });

    // Cute rosy cheeks when happy
    if (isHappy) {
      g.ellipse(hx - 3.6 * s, hy + 2.4 * s, 2.2 * s, 1.3 * s).fill({ color: 0xfb7185, alpha: 0.65 });
      g.ellipse(hx + 6.4 * s, hy + 2.4 * s, 2.2 * s, 1.3 * s).fill({ color: 0xfb7185, alpha: 0.65 });
    }

    // Expressive eyes
    const eyeY = hy - 0.6 * s;
    if (isHappy) {
      // Happy ^ ^ arcs
      g.beginPath()
        .arc(hx - 2.2 * s, eyeY + 0.8 * s, 2 * s, Math.PI + 0.25, -0.25)
        .stroke({ color: FUR_OUTLINE, width: 1.6 * s, cap: 'round' });
      g.beginPath()
        .arc(hx + 4.4 * s, eyeY + 0.8 * s, 2 * s, Math.PI + 0.25, -0.25)
        .stroke({ color: FUR_OUTLINE, width: 1.6 * s, cap: 'round' });
    } else if (this.isBlinking) {
      g.moveTo(hx - 4 * s, eyeY).lineTo(hx - 0.5 * s, eyeY).stroke({ color: FUR_OUTLINE, width: 1.4 * s });
      g.moveTo(hx + 2.6 * s, eyeY).lineTo(hx + 6 * s, eyeY).stroke({ color: FUR_OUTLINE, width: 1.4 * s });
    } else {
      g.circle(hx - 2.2 * s, eyeY, 2.0 * s).fill(0x1f2937);
      g.circle(hx + 4.4 * s, eyeY, 2.0 * s).fill(0x1f2937);
      // Eye specular catchlights
      g.circle(hx - 2.7 * s, eyeY - 0.6 * s, 0.75 * s).fill(0xffffff);
      g.circle(hx + 3.9 * s, eyeY - 0.6 * s, 0.75 * s).fill(0xffffff);
    }

    // Pink nose & cute w mouth
    g.circle(hx + 1.6 * s, hy + 1.9 * s, 1.2 * s).fill(PINK_EAR);
    g.moveTo(hx + 1.6 * s, hy + 2.8 * s)
      .lineTo(hx + 0.2 * s, hy + 4.0 * s)
      .moveTo(hx + 1.6 * s, hy + 2.8 * s)
      .lineTo(hx + 3.1 * s, hy + 4.0 * s)
      .stroke({ color: FUR_OUTLINE, width: 1.0 * s, cap: 'round' });

    // Delicate whiskers
    g.moveTo(hx + 6.5 * s, hy + 1.6 * s).lineTo(hx + 12.2 * s, hy + 0.8 * s)
      .moveTo(hx + 6.5 * s, hy + 3.1 * s).lineTo(hx + 12.2 * s, hy + 3.6 * s)
      .moveTo(hx - 5.2 * s, hy + 1.6 * s).lineTo(hx - 10.2 * s, hy + 1.0 * s)
      .moveTo(hx - 5.2 * s, hy + 3.1 * s).lineTo(hx - 10.2 * s, hy + 3.7 * s)
      .stroke({ color: 0xffffff, width: 0.9 * s, alpha: 0.75, cap: 'round' });

    // Cute tiny red collar bell for extra charm
    g.roundRect(hx - 3.6 * s, hy + 6.2 * s, 8.2 * s, 2.5 * s, 1.2 * s).fill(0xdc2626);
    g.circle(hx + 3.2 * s, hy + 8.8 * s, 2.2 * s)
      .fill(0xfacc15)
      .stroke({ color: 0x92400e, width: 0.9 * s });
  }

  public destroy(): void {
    this.g.destroy();
    this.bubbleBg.destroy();
    this.bubbleText.destroy();
    this.container.destroy({ children: true });
  }
}
