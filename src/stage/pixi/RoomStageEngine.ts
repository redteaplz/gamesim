import { Application, Container, Graphics, type Ticker } from 'pixi.js';
import 'pixi.js/unsafe-eval';
import { ROOM_PROPS, type ChairDef, type RoomPropDef } from '../../platform/roomGeometry';
import type { RoomPropId } from '../../platform/types';
import { CrewmateRig } from './drawCrewmate';
import { KickFxLayer } from './drawKickFx';
import {
  drawArcadeProp,
  drawCentralTable,
  drawChristmasTreeProp,
  drawCoffeeProp,
  drawJukeboxProp,
  drawRoomFloor,
  drawWardrobeProp,
  LoungeChairSprite,
} from './drawProps';
import { ParticleSystem } from './particles';
import type { PixiStageSnapshot, PlayerOverlayTransform } from './types';

interface PlayerAnimState {
  id: string;
  x: number; // %
  y: number; // %
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  moveStartMs: number;
  moveDurationMs: number;
  lastDroppedAt: number;
  dropLanded: boolean;
  walkPhase: number;
  footstepTimer: number;
  effectTimer: number;
  lastUnwrapStartAt: number;
  lastUnwrapBurst: boolean;
  giantFactor: number;
  rig: CrewmateRig;
}

export interface RoomStageCallbacks {
  onFloorClick?: (xPct: number, yPct: number) => void;
  onChairClick?: (chair: ChairDef) => void;
  onPropClick?: (prop: RoomPropDef) => void;
  onPlayerClick?: (playerId: string) => void;
  onOverlayFrame?: (transforms: Map<string, PlayerOverlayTransform>) => void;
  onInitError?: (message: string) => void;
}

export class RoomStageEngine {
  private readonly hostEl: HTMLElement;
  private readonly callbacks: RoomStageCallbacks;
  private app: Application | null = null;
  private destroyed = false;
  private ready = false;

  // Scene layers
  private readonly floorG = new Graphics();
  private readonly chairsLayer = new Container();
  private readonly tableG = new Graphics();
  private readonly propsLayer = new Container();
  private readonly playersLayer = new Container();
  private readonly kickFx = new KickFxLayer();
  private readonly particles = new ParticleSystem();

  private readonly chairSprites = new Map<number, LoungeChairSprite>();
  private readonly chairRecline = new Map<number, number>();
  private readonly propGraphics = new Map<RoomPropId, Graphics>();
  private readonly propHoverScale = new Map<RoomPropId, number>();
  private readonly playerStates = new Map<string, PlayerAnimState>();
  private readonly overlayMap = new Map<string, PlayerOverlayTransform>();

  private snapshot: PixiStageSnapshot | null = null;
  private hoveredProp: RoomPropId | null = null;
  private timeSec = 0;
  private snowSpawnTimer = 0;
  private ambientSpawnTimer = 0;
  private lastFloorKey = '';
  private lastKickImpactId = '';
  private width = 1;
  private height = 1;

  constructor(hostEl: HTMLElement, callbacks: RoomStageCallbacks) {
    this.hostEl = hostEl;
    this.callbacks = callbacks;
    this.playersLayer.sortableChildren = true;
    void this.init();
  }

  private async init(): Promise<void> {
    const errs: string[] = [];
    const createApp = async (
      preference: 'webgl' | 'canvas'
    ): Promise<Application | null> => {
      const candidate = new Application();
      try {
        await candidate.init({
          resizeTo: this.hostEl,
          backgroundAlpha: 0,
          antialias: true,
          autoDensity: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2.5),
          preference,
        });
        return candidate;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errs.push(`${preference}: ${msg}`);
        console.warn(`[RoomStageEngine] PixiJS ${preference} init failed:`, err);
        try {
          candidate.destroy(true, { children: true });
        } catch {
          // ignore destroy failure on partially initialized app
        }
        return null;
      }
    };

    const app = (await createApp('webgl')) ?? (await createApp('canvas'));
    if (!app) {
      const summary = errs.join(' | ') || 'renderer unavailable';
      console.error('[RoomStageEngine] Unable to initialize PixiJS renderer:', summary);
      if (!this.destroyed) {
        this.callbacks.onInitError?.(summary);
      }
      return;
    }

    if (this.destroyed) {
      app.destroy(true, { children: true });
      return;
    }

    this.app = app;
    const canvas = app.canvas;
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'manipulation';
    this.hostEl.appendChild(canvas);

    // Mount layer stack in strict 2.5D order
    app.stage.addChild(this.floorG);
    app.stage.addChild(this.chairsLayer);
    app.stage.addChild(this.tableG);
    app.stage.addChild(this.propsLayer);
    app.stage.addChild(this.playersLayer);
    app.stage.addChild(this.kickFx.container);
    app.stage.addChild(this.particles.container);

    // Create persistent prop graphics
    for (const prop of ROOM_PROPS) {
      const g = new Graphics();
      this.propGraphics.set(prop.id, g);
      this.propHoverScale.set(prop.id, 1);
      this.propsLayer.addChild(g);
    }

    // Bind pointer interaction directly on canvas
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerleave', this.handlePointerLeave);

    this.ready = true;
    const w = Math.max(1, this.hostEl.clientWidth || Math.round(app.renderer.width / app.renderer.resolution));
    const h = Math.max(1, this.hostEl.clientHeight || Math.round(app.renderer.height / app.renderer.resolution));
    this.width = w;
    this.height = h;
    app.renderer.resize(w, h);

    // Replay any snapshot pushed while async init was still pending
    if (this.snapshot) {
      this.updateSnapshot(this.snapshot);
    }
    app.ticker.add(this.tick);
  }

  public updateSnapshot(snap: PixiStageSnapshot): void {
    this.snapshot = snap;
    if (!this.ready) return;

    const nowMs = Date.now() + snap.clockOffsetMs;
    const activeIds = new Set<string>();

    for (const p of snap.players) {
      activeIds.add(p.id);
      let st = this.playerStates.get(p.id);
      if (!st) {
        const rig = new CrewmateRig();
        this.playersLayer.addChild(rig.root);
        st = {
          id: p.id,
          x: p.targetX,
          y: p.targetY,
          startX: p.targetX,
          startY: p.targetY,
          targetX: p.targetX,
          targetY: p.targetY,
          moveStartMs: nowMs,
          moveDurationMs: Math.max(150, p.moveDuration * 1000),
          lastDroppedAt: p.droppedAt,
          dropLanded: nowMs - p.droppedAt > 820,
          walkPhase: Math.random() * Math.PI * 2,
          footstepTimer: 0,
          effectTimer: 0,
          lastUnwrapStartAt: p.unwrapStartAt ?? 0,
          lastUnwrapBurst: false,
          giantFactor: p.isGiant ? 1 : 0,
          rig,
        };
        this.playerStates.set(p.id, st);
      } else {
        // Trigger smooth tween when target changes
        const dx = Math.abs(p.targetX - st.targetX);
        const dy = Math.abs(p.targetY - st.targetY);
        if (dx > 0.08 || dy > 0.08) {
          st.startX = st.x;
          st.startY = st.y;
          st.targetX = p.targetX;
          st.targetY = p.targetY;
          st.moveStartMs = nowMs;
          st.moveDurationMs = Math.max(180, p.moveDuration * 1000);
        }
        // Reset drop burst flag if player re-dropped (e.g. respawn after coffee death)
        if (p.droppedAt > st.lastDroppedAt + 50) {
          st.lastDroppedAt = p.droppedAt;
          st.dropLanded = false;
          st.x = p.targetX;
          st.y = p.targetY;
          st.startX = p.targetX;
          st.startY = p.targetY;
          st.targetX = p.targetX;
          st.targetY = p.targetY;
        }
        if (p.unwrapStartAt && p.unwrapStartAt !== st.lastUnwrapStartAt) {
          st.lastUnwrapStartAt = p.unwrapStartAt;
          st.lastUnwrapBurst = false;
        }
      }
      st.rig.syncAppearance(p.color, p.seed, p.hat, p.compact);
    }

    // Remove departed players cleanly
    for (const [id, st] of this.playerStates) {
      if (!activeIds.has(id)) {
        this.playersLayer.removeChild(st.rig.root);
        st.rig.root.destroy({ children: true });
        this.playerStates.delete(id);
        this.overlayMap.delete(id);
      }
    }
  }

  public emitClickPing(xPct: number, yPct: number): void {
    const px = (xPct / 100) * this.width;
    const py = (yPct / 100) * this.height;
    this.particles.emit({
      kind: 'ring',
      x: px,
      y: py,
      size: 6,
      endSize: 28,
      maxLife: 0.5,
      color: 0xf43f5e,
      alpha: 0.9,
    });
    this.particles.emit({
      kind: 'ring',
      x: px,
      y: py,
      size: 3,
      endSize: 18,
      maxLife: 0.36,
      color: 0xfda4af,
      alpha: 0.8,
    });
  }

  private getCanvasCoords(ev: PointerEvent): { x: number; y: number; xPct: number; yPct: number } {
    const rect = this.hostEl.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    return {
      x,
      y,
      xPct: (x / Math.max(1, rect.width)) * 100,
      yPct: (y / Math.max(1, rect.height)) * 100,
    };
  }

  private hitTest(x: number, y: number):
    | { kind: 'player'; playerId: string }
    | { kind: 'prop'; prop: RoomPropDef }
    | { kind: 'chair'; chair: ChairDef }
    | { kind: 'floor' } {
    const snap = this.snapshot;
    if (!snap || !snap.isWaiting || snap.hostStarting) return { kind: 'floor' };

    const isHost = snap.currentUserId === snap.hostId;
    const propScale = Math.min(1.06, Math.max(0.74, this.width / 820));

    // 1. Check clickable props
    for (const prop of ROOM_PROPS) {
      const px = (prop.x / 100) * this.width;
      const py = (prop.y / 100) * this.height;
      const hitR = 34 * propScale;
      if (Math.hypot(x - px, y - py) <= hitR) {
        return { kind: 'prop', prop };
      }
    }

    // 2. Host can click another player to kick
    if (isHost) {
      for (let i = snap.players.length - 1; i >= 0; i--) {
        const p = snap.players[i];
        if (p.id === snap.currentUserId) continue;
        const st = this.playerStates.get(p.id);
        if (!st) continue;
        const px = (st.x / 100) * this.width;
        const py = (st.y / 100) * this.height - 18;
        if (Math.hypot(x - px, y - py) <= 26) {
          return { kind: 'player', playerId: p.id };
        }
      }
    }

    // 3. Check chairs (available or own chair)
    const occupiedSet = new Set(snap.occupiedChairIds);
    for (const chair of snap.chairs) {
      const canClick = !occupiedSet.has(chair.id) || snap.myChairId === chair.id;
      if (!canClick) continue;
      const cx = (chair.x / 100) * this.width;
      const cy = (chair.y / 100) * this.height;
      if (Math.hypot(x - cx, y - cy) <= 24) {
        return { kind: 'chair', chair };
      }
    }

    return { kind: 'floor' };
  }

  private handlePointerMove = (ev: PointerEvent): void => {
    const { x, y } = this.getCanvasCoords(ev);
    const hit = this.hitTest(x, y);
    this.hoveredProp = hit.kind === 'prop' ? hit.prop.id : null;
    if (this.app) {
      this.app.canvas.style.cursor =
        hit.kind !== 'floor'
          ? 'pointer'
          : this.snapshot?.isWaiting
            ? 'pointer'
            : 'default';
    }
  };

  private handlePointerLeave = (): void => {
    this.hoveredProp = null;
  };

  private handlePointerDown = (ev: PointerEvent): void => {
    if (!this.snapshot?.isWaiting || this.snapshot.hostStarting) return;
    const { x, y, xPct, yPct } = this.getCanvasCoords(ev);
    const wallBottomPct = this.snapshot.isPlayingStage ? 13.5 : 16.5;
    if (yPct < wallBottomPct) return;

    const hit = this.hitTest(x, y);
    switch (hit.kind) {
      case 'prop':
        this.callbacks.onPropClick?.(hit.prop);
        break;
      case 'player':
        this.callbacks.onPlayerClick?.(hit.playerId);
        break;
      case 'chair':
        this.callbacks.onChairClick?.(hit.chair);
        break;
      case 'floor':
        this.callbacks.onFloorClick?.(xPct, yPct);
        break;
    }
  };

  private tickErrorReported = false;

  private tick = (ticker: Ticker): void => {
    if (!this.app || !this.snapshot) return;
    try {
      this.tickInner(ticker);
    } catch (err) {
      if (!this.tickErrorReported) {
        this.tickErrorReported = true;
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[RoomStageEngine] Tick error:', err);
        this.callbacks.onInitError?.(`render: ${msg}`);
      }
    }
  };

  private tickInner(ticker: Ticker): void {
    if (!this.app || !this.snapshot) return;
    const dtSec = Math.min(0.05, ticker.deltaMS / 1000);
    this.timeSec += dtSec;

    const w = Math.max(1, this.hostEl.clientWidth);
    const h = Math.max(1, this.hostEl.clientHeight);
    this.width = w;
    this.height = h;

    const snap = this.snapshot;
    const isXmas = snap.theme === 'christmas';
    const nowMs = Date.now() + snap.clockOffsetMs;

    // 1. Static / responsive room floor + central table (redraw only on resize/mode/theme change)
    const floorKey = `${w}x${h}:${snap.isPlayingStage ? 1 : 0}:${snap.theme}`;
    if (floorKey !== this.lastFloorKey) {
      this.lastFloorKey = floorKey;
      const rw = Math.round(this.app.renderer.width / this.app.renderer.resolution);
      const rh = Math.round(this.app.renderer.height / this.app.renderer.resolution);
      if (rw !== w || rh !== h) {
        this.app.renderer.resize(w, h);
      }
      drawRoomFloor(this.floorG, w, h, snap.isPlayingStage, snap.theme);
      drawCentralTable(this.tableG, w, h, snap.isPlayingStage, snap.theme);
    }

    // 2. Lounge chairs with smooth recline
    const activeChairIds = new Set<number>();
    const occupiedSet = new Set(snap.occupiedChairIds);
    const chairScale = Math.min(1.05, Math.max(0.76, w / 860)) * (snap.isPlayingStage ? 0.92 : 1);
    for (const chair of snap.chairs) {
      activeChairIds.add(chair.id);
      let sprite = this.chairSprites.get(chair.id);
      if (!sprite) {
        sprite = new LoungeChairSprite();
        this.chairSprites.set(chair.id, sprite);
        this.chairsLayer.addChild(sprite.root);
      }
      const isOccupied = occupiedSet.has(chair.id);
      const targetRec = isOccupied ? 1 : 0;
      const prevRec = this.chairRecline.get(chair.id) ?? targetRec;
      const nextRec = prevRec + (targetRec - prevRec) * Math.min(1, dtSec * 10);
      this.chairRecline.set(chair.id, nextRec);

      // Compute angle so local +Y faces table center (50, 54.5)
      const angleRad =
        Math.atan2(54.5 - chair.y, 50 - chair.x) - Math.PI / 2;

      sprite.root.position.set((chair.x / 100) * w, (chair.y / 100) * h);
      sprite.sync({
        scale: chairScale,
        angleRad,
        isOccupied,
        isMine: snap.myChairId === chair.id,
        showInvitePulse: snap.inviteChairPulse && !isOccupied && snap.isWaiting,
        isXmas,
        timeSec: this.timeSec,
        reclineFactor: nextRec,
      });
    }
    for (const [id, sprite] of this.chairSprites) {
      if (!activeChairIds.has(id)) {
        this.chairsLayer.removeChild(sprite.root);
        sprite.root.destroy({ children: true });
        this.chairSprites.delete(id);
        this.chairRecline.delete(id);
      }
    }

    // 3. Corner props (visible in waiting stage)
    this.propsLayer.visible = snap.isWaiting;
    if (snap.isWaiting) {
      const propSet = new Set(snap.activePropIds);
      const basePropScale = Math.min(1.06, Math.max(0.74, w / 820));
      for (const prop of ROOM_PROPS) {
        const g = this.propGraphics.get(prop.id);
        if (!g) continue;
        g.position.set((prop.x / 100) * w, (prop.y / 100) * h);
        const isActive = propSet.has(prop.id);
        const targetS =
          this.hoveredProp === prop.id ? 1.09 : isActive ? 1.05 : 1;
        const curS = this.propHoverScale.get(prop.id) ?? 1;
        const nextS = curS + (targetS - curS) * Math.min(1, dtSec * 12);
        this.propHoverScale.set(prop.id, nextS);

        const s = basePropScale * nextS;
        if (prop.id === 'wardrobe') {
          drawWardrobeProp(g, isActive, snap.wardrobeBusyByOther, s);
        } else if (prop.id === 'arcade') {
          drawArcadeProp(g, isActive, this.timeSec, s);
        } else if (prop.id === 'coffee') {
          drawCoffeeProp(g, isActive, this.timeSec, s);
        } else if (prop.id === 'jukebox') {
          if (isXmas) {
            drawChristmasTreeProp(g, isActive, this.timeSec, s);
          } else {
            drawJukeboxProp(g, isActive, this.timeSec, s);
          }
        }
      }

      // Ambient particles from active props
      this.ambientSpawnTimer += dtSec;
      if (this.ambientSpawnTimer >= 0.24) {
        this.ambientSpawnTimer = 0;
        const coffeeProp = ROOM_PROPS.find((p) => p.id === 'coffee');
        if (coffeeProp && propSet.has('coffee')) {
          this.particles.emit({
            kind: 'steam',
            x: (coffeeProp.x / 100) * w - 12 * basePropScale + (Math.random() - 0.5) * 6,
            y: (coffeeProp.y / 100) * h - 14 * basePropScale,
            vx: (Math.random() - 0.5) * 8,
            vy: -22 - Math.random() * 14,
            size: 3 + Math.random() * 2,
            endSize: 6.5,
            maxLife: 0.9,
            color: 0xffffff,
            alpha: 0.55,
            swayAmp: 3,
            swayFreq: 5,
          });
        }
        const jukeProp = ROOM_PROPS.find((p) => p.id === 'jukebox');
        if (jukeProp && propSet.has('jukebox') && !isXmas) {
          this.particles.emit({
            kind: 'note',
            x: (jukeProp.x / 100) * w + (Math.random() - 0.5) * 18,
            y: (jukeProp.y / 100) * h - 16 * basePropScale,
            vx: (Math.random() - 0.5) * 18,
            vy: -28 - Math.random() * 18,
            size: 5 + Math.random() * 2,
            endSize: 3.5,
            maxLife: 1.05,
            color: Math.random() > 0.5 ? 0xe879f9 : 0xfacc15,
            alpha: 0.95,
            swayAmp: 6,
            swayFreq: 4,
          });
        }
      }
    }

    // 4. Subtle indoor Christmas snow particles
    if (isXmas) {
      this.snowSpawnTimer += dtSec;
      if (this.snowSpawnTimer >= 0.16) {
        this.snowSpawnTimer = 0;
        this.particles.emit({
          kind: 'snow',
          x: Math.random() * w,
          y: h * 0.12,
          vx: (Math.random() - 0.3) * 10,
          vy: 28 + Math.random() * 24,
          size: 2.2 + Math.random() * 2.4,
          endSize: 1.8,
          maxLife: 4.5 + Math.random() * 2.5,
          color: 0xffffff,
          alpha: 0.72,
          swayAmp: 8 + Math.random() * 10,
          swayFreq: 1.4 + Math.random() * 1.2,
        });
      }
    }

    // 5. Update every player rig smoothly & build overlay transform map
    const charScaleBase = Math.min(1.04, Math.max(0.84, w / 860));
    for (const p of snap.players) {
      const st = this.playerStates.get(p.id);
      if (!st) continue;

      // Smooth cubic-out travel interpolation
      const moveElapsed = nowMs - st.moveStartMs;
      const moveT = Math.min(1, Math.max(0, moveElapsed / st.moveDurationMs));
      const easedT = 1 - Math.pow(1 - moveT, 2.3);
      const prevX = st.x;
      st.x = st.startX + (st.targetX - st.startX) * easedT;
      st.y = st.startY + (st.targetY - st.startY) * easedT;

      const isMoving = moveT < 0.96 && Math.hypot(st.targetX - st.startX, st.targetY - st.startY) > 0.8;
      if (isMoving) {
        st.walkPhase += dtSec * 14;
        st.footstepTimer += dtSec;
        if (st.footstepTimer >= 0.16) {
          st.footstepTimer = 0;
          const dirX = Math.sign(st.x - prevX || 1);
          this.particles.emitFootstep((st.x / 100) * w, (st.y / 100) * h + 2, dirX);
        }
      }

      // Ceiling drop-in bounce & landing squash-and-stretch
      const sinceDropMs = nowMs - p.droppedAt;
      let dropOffsetY = 0;
      let squashX = 1;
      let squashY = 1;
      if (sinceDropMs >= 0 && sinceDropMs < 820) {
        const dt = sinceDropMs / 820;
        if (dt < 0.42) {
          // Fast gravity drop from ceiling
          const fall = dt / 0.42;
          dropOffsetY = -(1 - fall * fall) * 185;
          squashX = 0.88;
          squashY = 1.16;
        } else {
          // Impact + damped bounce
          if (!st.dropLanded) {
            st.dropLanded = true;
            this.particles.emitLandingBurst((st.x / 100) * w, (st.y / 100) * h + 2, charScaleBase);
          }
          const bt = (dt - 0.42) / 0.58;
          const bounce = Math.abs(Math.sin(bt * Math.PI * 2.1)) * Math.pow(1 - bt, 2.2);
          dropOffsetY = -bounce * 26;
          if (bt < 0.22) {
            const sq = Math.sin((bt / 0.22) * Math.PI);
            squashX = 1 + sq * 0.26;
            squashY = 1 - sq * 0.22;
          }
        }
      } else {
        st.dropLanded = true;
      }

      // Smooth Mario Giant scale envelope (grows with slight bounce, holds 5s, shrinks smoothly)
      const targetGiant = p.isGiant ? 1 : 0;
      st.giantFactor += (targetGiant - st.giantFactor) * Math.min(1, dtSec * 8);
      const giantScale = 1 + st.giantFactor * 0.72;

      // Drinking & unwrapping progress directly from timestamps
      const drinkProgress =
        p.drinking && p.drinkStartAt && p.drinkUntil
          ? Math.min(1, Math.max(0, (nowMs - p.drinkStartAt) / Math.max(1, p.drinkUntil - p.drinkStartAt)))
          : 0;
      const unwrapProgress =
        p.unwrapping && p.unwrapStartAt && p.unwrapUntil
          ? Math.min(1, Math.max(0, (nowMs - p.unwrapStartAt) / Math.max(1, p.unwrapUntil - p.unwrapStartAt)))
          : 0;

      // Trigger gift confetti burst once lid pops open
      if (p.unwrapping && unwrapProgress >= 0.65 && !st.lastUnwrapBurst) {
        st.lastUnwrapBurst = true;
        this.particles.emitGiftConfettiBurst(
          (st.x / 100) * w,
          (st.y / 100) * h - 22,
          [0xfacc15, 0xf43f5e, 0x38bdf8, 0x4ade80, 0xf472b6]
        );
      }

      // Ongoing effect particles (coffee glow / gift auras / coffee steam)
      st.effectTimer += dtSec;
      if (st.effectTimer >= 0.22) {
        st.effectTimer = 0;
        const px = (st.x / 100) * w;
        const py = (st.y / 100) * h;
        if (p.isGlowing || p.activeGiftEffect === 'gift_star') {
          this.particles.emit({
            kind: 'sparkle',
            x: px + (Math.random() - 0.5) * 34 * giantScale,
            y: py - 12 - Math.random() * 28 * giantScale,
            vy: -18 - Math.random() * 14,
            size: 3 + Math.random() * 2,
            endSize: 0.4,
            maxLife: 0.65,
            color: p.activeGiftEffect === 'gift_star' ? 0xfef08a : 0xfacc15,
            alpha: 0.95,
          });
        } else if (p.activeGiftEffect === 'gift_snow') {
          this.particles.emit({
            kind: 'snow',
            x: px + (Math.random() - 0.5) * 38,
            y: py - 38,
            vy: 28 + Math.random() * 16,
            size: 2.8,
            endSize: 0.8,
            maxLife: 0.8,
            color: 0xe0f2fe,
            alpha: 0.9,
            swayAmp: 6,
          });
        } else if (p.activeGiftEffect === 'gift_candy') {
          this.particles.emit({
            kind: 'heart',
            x: px + (Math.random() - 0.5) * 32,
            y: py - 24,
            vy: -24 - Math.random() * 12,
            size: 3.6,
            endSize: 0.6,
            maxLife: 0.72,
            color: Math.random() > 0.5 ? 0xf43f5e : 0xfda4af,
            alpha: 0.95,
          });
        } else if (p.activeGiftEffect === 'gift_coal') {
          this.particles.emit({
            kind: 'soot',
            x: px + (Math.random() - 0.5) * 20,
            y: py - 28,
            vx: (Math.random() - 0.5) * 10,
            vy: -24 - Math.random() * 16,
            size: 4 + Math.random() * 2.5,
            endSize: 8.5,
            maxLife: 0.85,
            color: 0x44403c,
            alpha: 0.65,
          });
        } else if (p.drinking) {
          this.particles.emit({
            kind: 'steam',
            x: px + (p.facing === 'right' ? 12 : -12),
            y: py - 26,
            vy: -20,
            size: 2.5,
            endSize: 5,
            maxLife: 0.65,
            color: 0xffffff,
            alpha: 0.6,
            swayAmp: 3,
          });
        }
      }

      const px = (st.x / 100) * w;
      const py = (st.y / 100) * h;

      st.rig.root.position.set(px, py);
      st.rig.root.zIndex = Math.round(st.y * 10) + (p.isMe ? 1 : 0);
      st.rig.root.scale.set(charScaleBase);
      st.rig.updatePose({
        timeSec: this.timeSec,
        compact: p.compact,
        facing: p.facing,
        lookDir: p.lookDir,
        walking: isMoving && !p.sitting,
        walkPhase: st.walkPhase,
        sitting: p.sitting,
        dancing: p.dancing && !isMoving,
        drinking: p.drinking && !isMoving,
        drinkProgress,
        unwrapping: p.unwrapping && !isMoving,
        unwrapProgress,
        dropOffsetY,
        squashX,
        squashY,
        giantScale,
        isGlowing: p.isGlowing,
        isDead: p.isDead,
        activeGiftEffect: p.activeGiftEffect,
        isOffline: p.isOffline,
        isHost: p.isHost,
      });

      const bodyS = (p.compact ? 0.8 : 1) * charScaleBase * giantScale;
      const hatBump = p.hat && p.hat !== 'none' ? 16 : 3;
      this.overlayMap.set(p.id, {
        xPx: px,
        yPx: py + dropOffsetY * charScaleBase,
        headOffsetPx: p.isDead ? 30 * bodyS : (40 + hatBump) * bodyS,
        footOffsetPx: 5 * charScaleBase,
        zIndex: 40 + Math.round(st.y),
        scale: giantScale,
        visible: true,
        isDead: p.isDead,
      });
    }

    // 6. Kick Blaster -> Laser -> Drumstick Corpse FX
    if (snap.activeKick) {
      const elapsed = Date.now() - snap.activeKick.startedAt;
      const res = this.kickFx.update(snap.activeKick.event, elapsed, w, h);
      if (res.didJustImpact && this.lastKickImpactId !== snap.activeKick.event.id) {
        this.lastKickImpactId = snap.activeKick.event.id;
        this.particles.emitImpactSparks(res.impactX, res.impactY, 0xfef08a);
      }
    } else {
      this.kickFx.update(null, -1, w, h);
    }

    // 7. Step particle system
    this.particles.update(dtSec);

    // 8. Push direct DOM transform coordinates (zero React re-renders!)
    this.callbacks.onOverlayFrame?.(this.overlayMap);
  }

  public destroy(): void {
    this.destroyed = true;
    this.ready = false;
    if (this.app) {
      const canvas = this.app.canvas;
      canvas.removeEventListener('pointerdown', this.handlePointerDown);
      canvas.removeEventListener('pointermove', this.handlePointerMove);
      canvas.removeEventListener('pointerleave', this.handlePointerLeave);
      this.app.ticker.remove(this.tick);
      this.kickFx.destroy();
      this.particles.destroy();
      this.app.destroy(true, { children: true });
      this.app = null;
    }
    this.chairSprites.clear();
    this.propGraphics.clear();
    this.playerStates.clear();
    this.overlayMap.clear();
  }
}
