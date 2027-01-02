import { Application, Container, Graphics, Text, type Ticker } from 'pixi.js';
import 'pixi.js/unsafe-eval';
import {
  getChairLookDir,
  getChairRotationRad,
  getNearestChairApproach,
  ROOM_PROPS,
  type ChairDef,
  type RoomPropDef,
} from '../../platform/roomGeometry';
import type { RoomPropId } from '../../platform/types';
import { SitAnimation } from './animations/SitAnimation';
import type { CrewmateRigPose } from './animations/types';
import { WalkAnimation } from './animations/WalkAnimation';
import { CrewmateRig } from './drawCrewmate';
import { KickFxLayer } from './drawKickFx';
import {
  drawArcadeProp,
  drawCentralTable,
  drawChristmasTreeProp,
  drawCoffeeProp,
  drawGachaponProp,
  drawJukeboxProp,
  drawRoomFloor,
  drawShrineProp,
  drawWardrobeProp,
} from './drawProps';
import {
  drawGardenActionAnims,
  drawGardenDynamic,
  drawGardenStatic,
  type GardenActionAnim,
} from './drawGarden';
import { getCatScheduledPos, LobbyCatEntity, type CatFoodKind, type CatMode } from './drawCat';
import { getDogScheduledPos, LobbyDogEntity, type DogFoodKind, type DogMode } from './drawDog';
import { computePetMeetupState, drawPetBrawlCloud } from './petInteraction';
import { FollowerPetEntity } from './drawPet';
import { sfx } from '../../platform/utils';
import { LoungeChairEntity } from './LoungeChairEntity';
import { ParticleSystem } from './particles';
import type { CameraFrameState, PixiStageSnapshot, PlayerOverlayTransform } from './types';

interface PlayerAnimState {
  id: string;
  x: number; // %
  y: number; // %
  lastTargetX: number;
  lastTargetY: number;
  lastSeatId: number | null;
  pendingChair: ChairDef | null;
  activeChairDef: ChairDef | null;
  postStandTarget: { x: number; y: number } | null;
  walkAnim: WalkAnimation;
  sitAnim: SitAnimation;
  lastDroppedAt: number;
  dropLanded: boolean;
  effectTimer: number;
  lastUnwrapStartAt: number;
  lastUnwrapBurst: boolean;
  giantFactor: number;
  lastRevealOutcome: 'correct' | 'wrong' | 'penalty' | 'timeout' | null;
  revealAnimElapsed: number;
  lastHasAnswered: boolean;
  answeredAnimElapsed: number;
  rig: CrewmateRig;
  pet: FollowerPetEntity;
}

export interface RoomStageCallbacks {
  onFloorClick?: (xPct: number, yPct: number) => void;
  onChairClick?: (chair: ChairDef) => void;
  onPropClick?: (prop: RoomPropDef) => void;
  onCatClick?: (catXPct: number, catYPct: number) => void;
  onDogClick?: (dogXPct: number, dogYPct: number) => void;
  onPlayerClick?: (playerId: string) => void;
  onOverlayFrame?: (transforms: Map<string, PlayerOverlayTransform>) => void;
  onCameraFrame?: (cam: CameraFrameState) => void;
  onInitError?: (message: string) => void;
}

export class RoomStageEngine {
  private readonly hostEl: HTMLElement;
  private readonly callbacks: RoomStageCallbacks;
  private app: Application | null = null;
  private destroyed = false;
  private ready = false;

  // World camera container (enables smooth follow-camera & zoom on enlarged open plazas)
  private readonly worldContainer = new Container();
  private camX = 0;
  private camY = 0;
  private zoom = 1;
  private targetZoom = 1;
  private minZoom = 0.32;
  private readonly maxZoom = 1.35;
  private fitZoom = 1;
  private isCameraExpanded = false;
  private cameraSnapped = false;
  private lastCameraMapId = 'plaza';
  // Active touch/mouse pointers for pinch-to-zoom without accidental click-to-walk
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private pointerDownOrigin: { id: number; x: number; y: number } | null = null;
  private pinchStartDist = 0;
  private smoothedPinchDist = 0;
  private pinchStartZoom = 1;
  private suppressTapUntilIdle = false;

  // Scene layers
  private readonly floorG = new Graphics();
  private readonly chairsLayer = new Container();
  private readonly tableG = new Graphics();
  private readonly gardenFxG = new Graphics();
  private gardenAnims: GardenActionAnim[] = [];
  private readonly propsLayer = new Container();
  private readonly playersLayer = new Container();
  private readonly cat = new LobbyCatEntity();
  private readonly dog = new LobbyDogEntity();
  private readonly petBrawlG = new Graphics();
  private readonly frisbeeG = new Graphics();
  private readonly poppedBalloonKeys = new Set<string>();
  private petsFighting = false;
  private lastMeetupFxAt = 0;
  private readonly kickFx = new KickFxLayer();
  private readonly particles = new ParticleSystem();
  private readonly lanternLayer = new Container();
  private skyLanterns: Array<{
    g: Container;
    glow: Graphics;
    flame: Graphics;
    x: number;
    y: number;
    vy: number;
    life: number;
    maxLife: number;
    swayAmp: number;
    swayFreq: number;
    phase: number;
    sparkTimer: number;
  }> = [];

  private readonly chairEntities = new Map<number, LoungeChairEntity>();
  private readonly chairVisualPos = new Map<number, { x: number; y: number; scale: number }>();
  private readonly propGraphics = new Map<RoomPropId, Graphics>();
  private arcadeIconText: Text | null = null;
  private lastArcadeIcon = '';
  private readonly propHoverScale = new Map<RoomPropId, number>();
  private readonly propStaticKey = new Map<RoomPropId, string>();
  private readonly playerStates = new Map<string, PlayerAnimState>();
  private readonly overlayMap = new Map<string, PlayerOverlayTransform>();

  private snapshot: PixiStageSnapshot | null = null;
  private hoveredProp: RoomPropId | null = null;
  private hoveredChairId: number | null = null;
  private timeSec = 0;
  private snowSpawnTimer = 0;
  private ambientSpawnTimer = 0;
  private lastFloorKey = '';
  private lastKickImpactId = '';
  private hasReceivedSnapshot = false;
  private wasPlayingStage = false;
  private playingBlend = 0; // 0 = waiting lounge, 1 = playing stage
  private propsBlend = 1; // 1 = props visible, 0 = props tucked away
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

    // Mount layer stack in strict 2.5D order inside worldContainer (camera-panned root)
    this.worldContainer.label = 'world-camera-root';
    app.stage.addChild(this.worldContainer);
    this.worldContainer.addChild(this.floorG);
    this.worldContainer.addChild(this.chairsLayer);
    this.worldContainer.addChild(this.tableG);
    this.worldContainer.addChild(this.gardenFxG);
    this.worldContainer.addChild(this.propsLayer);
    this.worldContainer.addChild(this.playersLayer);
    this.playersLayer.addChild(this.cat.container);
    this.playersLayer.addChild(this.dog.container);
    this.petBrawlG.eventMode = 'none';
    this.playersLayer.addChild(this.petBrawlG);
    this.frisbeeG.eventMode = 'none';
    this.playersLayer.addChild(this.frisbeeG);
    this.worldContainer.addChild(this.kickFx.container);
    this.worldContainer.addChild(this.particles.container);
    this.lanternLayer.label = 'sky-lanterns';
    this.lanternLayer.eventMode = 'none';
    this.worldContainer.addChild(this.lanternLayer);

    // Create persistent prop graphics
    for (const prop of ROOM_PROPS) {
      const g = new Graphics();
      this.propGraphics.set(prop.id, g);
      this.propHoverScale.set(prop.id, 1);
      this.propsLayer.addChild(g);
    }
    const arcadeIcon = new Text({
      text: '',
      style: {
        fontSize: 14,
        align: 'center',
      },
      resolution: 2,
    });
    arcadeIcon.anchor.set(0.5);
    arcadeIcon.eventMode = 'none';
    arcadeIcon.visible = false;
    this.arcadeIconText = arcadeIcon;
    this.propsLayer.addChild(arcadeIcon);

    // Bind pointer interaction directly on canvas
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerCancel);
    canvas.addEventListener('pointerleave', this.handlePointerLeave);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });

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

    // Initialize blends immediately on first snapshot (no awkward entry morph on page load)
    if (!this.hasReceivedSnapshot) {
      this.hasReceivedSnapshot = true;
      this.wasPlayingStage = snap.isPlayingStage;
      this.playingBlend = snap.isPlayingStage ? 1 : 0;
      this.propsBlend = snap.isWaiting ? 1 : 0;
    } else if (snap.isPlayingStage !== this.wasPlayingStage) {
      const enteringGame = snap.isPlayingStage && !this.wasPlayingStage;
      this.wasPlayingStage = snap.isPlayingStage;
      if (enteringGame && this.width > 10 && this.height > 10) {
        this.emitStageTransitionBurst();
      }
    }

    const nowMs = Date.now() + snap.clockOffsetMs;
    const activeIds = new Set<string>();

    for (const p of snap.players) {
      activeIds.add(p.id);
      const targetChairId = p.targetSeatId ?? p.seatId;
      const seatChair =
        targetChairId !== null
          ? snap.chairs.find((c) => c.id === targetChairId) ?? null
          : null;

      let st = this.playerStates.get(p.id);
      if (!st) {
        const rig = new CrewmateRig();
        const pet = new FollowerPetEntity();
        this.playersLayer.addChild(pet.container);
        this.playersLayer.addChild(rig.root);
        const walkAnim = new WalkAnimation();
        const sitAnim = new SitAnimation();
        walkAnim.syncLook(p.facing === 'right' ? 0.8 : -0.8, 0, p.facing);

        const spawnSeated = Boolean(seatChair);
        if (seatChair && spawnSeated) {
          const lookDir = p.lookDir ?? getChairLookDir(seatChair, this.width, this.height);
          sitAnim.snapSeated(seatChair.x, seatChair.y, lookDir);
        }

        st = {
          id: p.id,
          x: seatChair && spawnSeated ? seatChair.x : p.targetX,
          y: seatChair && spawnSeated ? seatChair.y : p.targetY,
          lastTargetX: p.targetX,
          lastTargetY: p.targetY,
          lastSeatId: seatChair ? seatChair.id : null,
          pendingChair: seatChair && !spawnSeated ? seatChair : null,
          activeChairDef: seatChair,
          postStandTarget: null,
          walkAnim,
          sitAnim,
          lastDroppedAt: p.droppedAt,
          dropLanded: nowMs - p.droppedAt > 820,
          effectTimer: 0,
          lastUnwrapStartAt: p.unwrapStartAt ?? 0,
          lastUnwrapBurst: false,
          giantFactor: p.isGiant ? 1 : 0,
          lastRevealOutcome: p.revealOutcome ?? null,
          revealAnimElapsed: 0,
          lastHasAnswered: Boolean(p.hasAnswered),
          answeredAnimElapsed: 99,
          rig,
          pet,
        };
        if (seatChair && !spawnSeated) {
          const approach = getNearestChairApproach(st.x, st.y, seatChair);
          st.walkAnim.setWaypoints(st.x, st.y, approach.x, approach.y, true);
        }
        this.playerStates.set(p.id, st);
      } else {
        // Handle chair seat transitions & chair coordinate shifts (e.g. waiting -> playing stage)
        const nextSeatId = seatChair ? seatChair.id : null;
        const chairMoved = Boolean(
          seatChair &&
            st.activeChairDef &&
            (Math.abs(st.activeChairDef.x - seatChair.x) > 0.05 ||
              Math.abs(st.activeChairDef.y - seatChair.y) > 0.05)
        );
        if (nextSeatId !== st.lastSeatId) {
          const prevSeatId = st.lastSeatId;
          st.lastSeatId = nextSeatId;
          st.lastTargetX = p.targetX;
          st.lastTargetY = p.targetY;

          if (seatChair) {
            if (prevSeatId !== null && prevSeatId !== seatChair.id) {
              this.chairEntities.get(prevSeatId)?.triggerStandRebound();
              st.sitAnim.reset();
            } else if (st.sitAnim.phase === 'hopping_out') {
              // Cancel stand-up hop cleanly when user immediately selects a new chair
              st.sitAnim.reset();
            }
            st.pendingChair = seatChair;
            st.activeChairDef = seatChair;
            st.postStandTarget = null;
            const distToChair = Math.hypot(seatChair.x - st.x, seatChair.y - st.y);
            if (snap.isPlayingStage) {
              const curChairPos = this.chairVisualPos.get(seatChair.id);
              const targetX = curChairPos ? curChairPos.x : seatChair.x;
              const targetY = curChairPos ? curChairPos.y : seatChair.y;
              const distFromSeat = Math.hypot(targetX - st.x, targetY - st.y);
              st.pendingChair = null;
              st.walkAnim.clearWaypointsSilently();
              if (distFromSeat > 4) {
                const curLook = st.walkAnim.getCurrentLook();
                st.sitAnim.startSitSequence(st.x, st.y, targetX, targetY, curLook.x, curLook.y);
              } else {
                const lookDir = getChairLookDir(seatChair, this.width, this.height);
                st.x = targetX;
                st.y = targetY;
                st.sitAnim.snapSeated(targetX, targetY, lookDir);
              }
            } else if (distToChair <= 8.5) {
              const curLook = st.walkAnim.getCurrentLook();
              st.walkAnim.clearWaypointsSilently();
              st.sitAnim.startSitSequence(st.x, st.y, seatChair.x, seatChair.y, curLook.x, curLook.y);
            } else {
              const approach = getNearestChairApproach(st.x, st.y, seatChair);
              st.walkAnim.setWaypoints(st.x, st.y, approach.x, approach.y, true);
            }
          } else {
            // Standing up from chair -> push-off rebound hop
            if (prevSeatId !== null) {
              this.chairEntities.get(prevSeatId)?.triggerStandRebound();
            }
            st.pendingChair = null;
            if (st.sitAnim.isActive()) {
              const dx = p.targetX - st.x;
              const dy = p.targetY - st.y;
              const dist = Math.hypot(dx, dy) || 1;
              const stepOut = Math.min(dist, 5.5);
              const hopX = st.x + (dx / dist) * stepOut;
              const hopY = st.y + (dy / dist) * stepOut;
              st.postStandTarget = dist > 5.8 ? { x: p.targetX, y: p.targetY } : null;
              st.sitAnim.startStandUp(st.x, st.y, hopX, hopY);
            } else {
              st.activeChairDef = null;
              st.walkAnim.setWaypoints(st.x, st.y, p.targetX, p.targetY, !snap.openPlaza);
            }
          }
        } else if (seatChair && (chairMoved || snap.isPlayingStage)) {
          // Keep seated player paired with updated chair def; tickInner smoothly glides both in lockstep
          st.activeChairDef = seatChair;
          st.lastTargetX = p.targetX;
          st.lastTargetY = p.targetY;
          if (st.sitAnim.phase === 'seated') {
            st.pendingChair = null;
            st.walkAnim.clearWaypointsSilently();
          } else if (st.pendingChair) {
            st.pendingChair = seatChair;
            if (!st.sitAnim.isActive()) {
              const approach = getNearestChairApproach(st.x, st.y, seatChair);
              st.walkAnim.setWaypoints(st.x, st.y, approach.x, approach.y, true);
            }
          }
        } else if (!seatChair) {
          // Floor-to-floor walking target update
          const dx = Math.abs(p.targetX - st.lastTargetX);
          const dy = Math.abs(p.targetY - st.lastTargetY);
          if (dx > 0.08 || dy > 0.08) {
            st.lastTargetX = p.targetX;
            st.lastTargetY = p.targetY;
            if (st.sitAnim.isActive()) {
              st.postStandTarget = { x: p.targetX, y: p.targetY };
            } else {
              st.walkAnim.setWaypoints(st.x, st.y, p.targetX, p.targetY, !snap.openPlaza);
            }
          } else if (st.walkAnim.mode === 'idle' && !st.sitAnim.isActive()) {
            st.walkAnim.facing = p.facing;
          }
        }

        // Reset drop burst flag if player re-dropped (e.g. respawn after coffee death)
        if (p.droppedAt > st.lastDroppedAt + 50) {
          st.lastDroppedAt = p.droppedAt;
          st.dropLanded = false;
          st.x = p.targetX;
          st.y = p.targetY;
          st.lastTargetX = p.targetX;
          st.lastTargetY = p.targetY;
          st.pendingChair = null;
          st.postStandTarget = null;
          if (!seatChair) {
            st.activeChairDef = null;
            st.sitAnim.reset();
            st.walkAnim.stop();
          }
        }
        if (p.unwrapStartAt && p.unwrapStartAt !== st.lastUnwrapStartAt) {
          st.lastUnwrapStartAt = p.unwrapStartAt;
          st.lastUnwrapBurst = false;
        }
      }

      const { colorChanged, hatChanged } = st.rig.syncAppearance(
        p.color,
        p.seed,
        p.hat,
        p.compact,
        p.outfitId ?? null
      );
      if (colorChanged) {
        st.walkAnim.pulseAppearancePop();
        st.sitAnim.pulseAppearancePop();
      }
      if (hatChanged) {
        st.walkAnim.pulseHatDrop();
        st.sitAnim.pulseHatDrop();
      }

      // Detect reveal outcome transitions (correct / wrong / penalty / timeout)
      const nextReveal = p.revealOutcome ?? null;
      if (nextReveal !== st.lastRevealOutcome) {
        st.lastRevealOutcome = nextReveal;
        st.revealAnimElapsed = 0;
        if (nextReveal && this.width > 10 && this.height > 10) {
          const px = (st.x / 100) * this.width;
          const py = (st.y / 100) * this.height;
          if (nextReveal === 'correct') {
            this.particles.emitGiftConfettiBurst(px, py - 24, [
              0x10b981, 0x34d399, 0xfacc15, 0xfef08a, 0xffffff,
            ]);
          } else {
            for (let i = 0; i < 6; i++) {
              this.particles.emit({
                kind: 'soot',
                x: px + (Math.random() - 0.5) * 18,
                y: py - 24,
                vx: (Math.random() - 0.5) * 26,
                vy: -16 - Math.random() * 18,
                size: 3.2 + Math.random() * 2,
                endSize: 6.5,
                maxLife: 0.55 + Math.random() * 0.2,
                color: nextReveal === 'penalty' ? 0xf43f5e : 0x78716c,
                alpha: 0.72,
              });
            }
          }
        }
      }

      // Quick happy hop when locking in an answer during question phase
      const nextAnswered = Boolean(p.hasAnswered);
      if (nextAnswered && !st.lastHasAnswered && !nextReveal) {
        st.answeredAnimElapsed = 0;
      }
      st.lastHasAnswered = nextAnswered;
    }

    // Remove departed players cleanly
    for (const [id, st] of this.playerStates) {
      if (!activeIds.has(id)) {
        this.playersLayer.removeChild(st.rig.root);
        this.playersLayer.removeChild(st.pet.container);
        st.rig.root.destroy({ children: true });
        st.pet.destroy();
        this.playerStates.delete(id);
        this.overlayMap.delete(id);
      }
    }
  }

  public getPlayerPosition(playerId: string): { x: number; y: number } | null {
    const st = this.playerStates.get(playerId);
    if (!st) return null;
    return { x: st.x, y: st.y };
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

  public emitFireworkAt(xPct: number, yPct: number, grand = false): void {
    const px = (xPct / 100) * this.width;
    const py = (yPct / 100) * this.height;
    const palettes = [
      [0xfacc15, 0xfb923c, 0xfef08a, 0xffffff],
      [0xf43f5e, 0xfda4af, 0xfacc15, 0xf0abfc],
      [0x38bdf8, 0xfacc15, 0x34d399, 0xffffff],
      [0xa855f7, 0xf472b6, 0x38bdf8, 0xfef08a],
      [0x34d399, 0xfde047, 0x60a5fa, 0xffffff],
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    this.particles.emitFireworkBurst(px, py, pal, {
      scale: grand ? 1.38 : 1.08,
      count: grand ? 36 : 28,
      doubleRing: grand,
    });
  }

  public emitGardenBurst(
    xPct: number,
    yPct: number,
    kind: 'plant' | 'harvest' | 'fish' | 'box'
  ): void {
    const px = (xPct / 100) * this.width;
    const py = (yPct / 100) * this.height;
    const colors =
      kind === 'harvest'
        ? [0xfacc15, 0x4ade80, 0x86efac, 0xffffff]
        : kind === 'fish'
          ? [0x38bdf8, 0x7dd3fc, 0xe0f2fe, 0xfde047]
          : kind === 'box'
            ? [0xbae6fd, 0xffffff, 0x38bdf8]
            : [0x86efac, 0x4ade80, 0x9a6b3e, 0x7dd3fc];
    this.particles.emit({
      kind: 'ring',
      x: px,
      y: py,
      size: 6,
      endSize: kind === 'fish' ? 42 : 30,
      maxLife: 0.48,
      color: colors[0],
    });
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
      const spd = 28 + Math.random() * 44;
      this.particles.emit({
        kind: 'sparkle',
        x: px,
        y: py,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        gravity: 95,
        size: 3 + Math.random() * 2,
        maxLife: 0.45 + Math.random() * 0.25,
        color: colors[i % colors.length],
      });
    }
  }

  public triggerGardenPlotAnim(
    plotIdx: number,
    kind: 'plant' | 'water' | 'harvest',
    cropId?: string | null
  ): void {
    const duration = kind === 'water' ? 0.92 : kind === 'harvest' ? 0.72 : 0.68;
    this.gardenAnims.push({
      plotIdx,
      kind,
      cropId: cropId ?? null,
      elapsed: 0,
      duration,
    });
  }

  public triggerCatInteract(reaction?: string): void {
    if (!this.ready || this.destroyed || this.petsFighting) return;
    const res = this.cat.interact(reaction);
    sfx.catMeow();
    const cx = (res.xPct / 100) * this.width;
    const cy = (res.yPct / 100) * this.height - 22;
    for (let i = 0; i < 6; i++) {
      this.particles.emit({
        kind: i % 2 === 0 ? 'heart' : 'sparkle',
        x: cx + (Math.random() - 0.5) * 24,
        y: cy + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 32,
        vy: -26 - Math.random() * 22,
        size: 3.4 + Math.random() * 1.4,
        endSize: 0.6,
        maxLife: 0.72 + Math.random() * 0.25,
        color: i % 2 === 0 ? 0xfb7185 : 0xfde047,
        alpha: 0.95,
      });
    }
  }

  public isPetsFighting(): boolean {
    return this.petsFighting;
  }

  public getCatPos(): { xPct: number; yPct: number } {
    return { xPct: this.cat.xPct, yPct: this.cat.yPct };
  }

  public getDogPos(): { xPct: number; yPct: number } {
    return { xPct: this.dog.xPct, yPct: this.dog.yPct };
  }

  public triggerCatFeed(foodKind: CatFoodKind): void {
    if (!this.ready || this.destroyed || this.petsFighting) return;
    const res = this.cat.interactFeed(foodKind);
    sfx.catMeow();
    const cx = (res.xPct / 100) * this.width;
    const cy = (res.yPct / 100) * this.height - 16;
    for (let i = 0; i < 8; i++) {
      this.particles.emit({
        kind: i % 3 === 0 ? 'heart' : i % 3 === 1 ? 'sparkle' : 'confetti',
        x: cx + (Math.random() - 0.5) * 28,
        y: cy + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 44,
        vy: -28 - Math.random() * 24,
        gravity: i % 3 === 2 ? 75 : 0,
        size: 3.2 + Math.random() * 1.4,
        endSize: 0.6,
        maxLife: 0.78 + Math.random() * 0.25,
        color: i % 3 === 0 ? 0xfb7185 : i % 3 === 1 ? 0xfde047 : 0xf59e0b,
        alpha: 0.95,
      });
    }
  }

  public triggerCatWand(reaction?: string): void {
    if (!this.ready || this.destroyed || this.petsFighting) return;
    const res = this.cat.interactWand(reaction);
    sfx.catMeow();
    const cx = (res.xPct / 100) * this.width;
    const cy = (res.yPct / 100) * this.height - 28;
    for (let i = 0; i < 8; i++) {
      this.particles.emit({
        kind: i % 2 === 0 ? 'sparkle' : 'heart',
        x: cx + (Math.random() - 0.5) * 32,
        y: cy + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 44,
        vy: -28 - Math.random() * 24,
        size: 3.4 + Math.random() * 1.4,
        endSize: 0.5,
        maxLife: 0.78 + Math.random() * 0.25,
        color: i % 3 === 0 ? 0x38bdf8 : i % 3 === 1 ? 0xfb7185 : 0xfacc15,
        alpha: 0.95,
      });
    }
  }

  public triggerCatScratch(): void {
    if (!this.ready || this.destroyed || this.petsFighting) return;
    const res = this.cat.interactScratch();
    sfx.click();
    const cx = (res.xPct / 100) * this.width;
    const cy = (res.yPct / 100) * this.height - 14;
    for (let i = 0; i < 6; i++) {
      this.particles.emit({
        kind: i % 2 === 0 ? 'dust' : 'sparkle',
        x: cx + (Math.random() - 0.5) * 26,
        y: cy + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 40,
        vy: -20 - Math.random() * 22,
        size: 3 + Math.random() * 1.4,
        endSize: 0.4,
        maxLife: 0.55 + Math.random() * 0.2,
        color: i % 2 === 0 ? 0xd9b382 : 0xfef08a,
        alpha: 0.9,
      });
    }
  }

  public triggerDogInteract(reaction?: string): void {
    if (!this.ready || this.destroyed || this.petsFighting) return;
    const res = this.dog.interact(reaction);
    sfx.powerup();
    const cx = (res.xPct / 100) * this.width;
    const cy = (res.yPct / 100) * this.height - 24;
    for (let i = 0; i < 6; i++) {
      this.particles.emit({
        kind: i % 2 === 0 ? 'heart' : 'sparkle',
        x: cx + (Math.random() - 0.5) * 26,
        y: cy + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 34,
        vy: -26 - Math.random() * 22,
        size: 3.6 + Math.random() * 1.4,
        endSize: 0.5,
        maxLife: 0.72 + Math.random() * 0.25,
        color: i % 2 === 0 ? 0x38bdf8 : 0xfde047,
        alpha: 0.95,
      });
    }
  }

  public triggerDogFeed(foodKind: DogFoodKind): void {
    if (!this.ready || this.destroyed || this.petsFighting) return;
    const res = this.dog.interactFeed(foodKind);
    sfx.powerup();
    const cx = (res.xPct / 100) * this.width;
    const cy = (res.yPct / 100) * this.height - 18;
    for (let i = 0; i < 8; i++) {
      this.particles.emit({
        kind: i % 3 === 0 ? 'heart' : i % 3 === 1 ? 'sparkle' : 'confetti',
        x: cx + (Math.random() - 0.5) * 30,
        y: cy + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 48,
        vy: -28 - Math.random() * 24,
        gravity: i % 3 === 2 ? 75 : 0,
        size: 3.4 + Math.random() * 1.4,
        endSize: 0.6,
        maxLife: 0.78 + Math.random() * 0.25,
        color: i % 3 === 0 ? 0x38bdf8 : i % 3 === 1 ? 0xfde047 : 0xfef3c7,
        alpha: 0.95,
      });
    }
  }

  public triggerDogPlay(kind: 'frisbee' | 'ball', reaction?: string): void {
    if (!this.ready || this.destroyed || this.petsFighting) return;
    const res = this.dog.interactPlay(kind, reaction, Boolean(this.snapshot?.openPlaza));
    sfx.powerup();
    const cx = (res.xPct / 100) * this.width;
    const cy = (res.yPct / 100) * this.height - 26;
    for (let i = 0; i < 8; i++) {
      this.particles.emit({
        kind: i % 2 === 0 ? 'sparkle' : 'confetti',
        x: cx + (Math.random() - 0.5) * 32,
        y: cy + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 52,
        vy: -30 - Math.random() * 24,
        gravity: 50,
        size: 3.5 + Math.random() * 1.6,
        endSize: 0.4,
        maxLife: 0.78 + Math.random() * 0.3,
        color: kind === 'frisbee' ? 0xf43f5e : 0xa3e635,
        alpha: 0.95,
      });
    }
  }

  public triggerDogShake(reaction?: string): void {
    if (!this.ready || this.destroyed || this.petsFighting) return;
    const res = this.dog.interactShake(reaction);
    sfx.powerup();
    const cx = (res.xPct / 100) * this.width;
    const cy = (res.yPct / 100) * this.height - 20;
    for (let i = 0; i < 8; i++) {
      this.particles.emit({
        kind: i % 2 === 0 ? 'heart' : 'sparkle',
        x: cx + (Math.random() - 0.5) * 28,
        y: cy + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 40,
        vy: -28 - Math.random() * 22,
        size: 3.6 + Math.random() * 1.4,
        endSize: 0.5,
        maxLife: 0.76 + Math.random() * 0.25,
        color: i % 3 === 0 ? 0xfde047 : i % 3 === 1 ? 0x38bdf8 : 0xfb7185,
        alpha: 0.96,
      });
    }
  }

  public emitFireworkShow(): void {
    const spots = [
      { x: 24, y: 28 },
      { x: 50, y: 22 },
      { x: 76, y: 29 },
      { x: 35, y: 38 },
      { x: 65, y: 36 },
      { x: 50, y: 42 },
    ];
    spots.forEach((spot, idx) => {
      window.setTimeout(() => {
        if (!this.destroyed && this.ready) {
          this.emitFireworkAt(
            spot.x + (Math.random() - 0.5) * 6,
            spot.y + (Math.random() - 0.5) * 5,
            idx % 2 === 0
          );
        }
      }, idx * 240);
    });
  }

  /** Grand 10-second New Year countdown fireworks finale with double-ring bursts & confetti rain */
  public emitGrandFireworkShow(durationMs = 10_000): void {
    if (!this.ready || this.destroyed) return;
    const waveIntervalMs = 460;
    const totalWaves = Math.max(1, Math.floor(durationMs / waveIntervalMs));
    for (let i = 0; i < totalWaves; i += 1) {
      const delayMs = i * waveIntervalMs;
      const isFinale = i >= totalWaves - 4;
      window.setTimeout(() => {
        if (this.destroyed || !this.ready) return;
        const bursts = isFinale ? 2 : i % 3 === 0 ? 2 : 1;
        for (let b = 0; b < bursts; b += 1) {
          const x =
            bursts === 2
              ? b === 0
                ? 22 + Math.random() * 20
                : 58 + Math.random() * 20
              : 18 + Math.random() * 64;
          const y = 20 + Math.random() * 24;
          this.emitFireworkAt(x, y, isFinale || b === 0);
        }
        if (i % 2 === 0) {
          sfx.firework();
        }
        if (i === 0 || i === Math.floor(totalWaves * 0.45) || i === totalWaves - 3) {
          this.particles.emitConfettiRain(this.width, this.height, isFinale ? 52 : 34);
        }
      }, delayMs);
    }
  }

  public emitCheersAt(xPct: number, yPct: number): void {
    this.particles.emitCheersBurst((xPct / 100) * this.width, (yPct / 100) * this.height - 78);
  }

  public emitConfettiRain(): void {
    if (!this.ready || this.destroyed) return;
    this.particles.emitConfettiRain(this.width, this.height, 64);
    window.setTimeout(() => {
      if (!this.destroyed && this.ready) {
        this.particles.emitConfettiRain(this.width, this.height, 56);
      }
    }, 650);
    window.setTimeout(() => {
      if (!this.destroyed && this.ready) {
        this.particles.emitConfettiRain(this.width, this.height, 44);
      }
    }, 1350);
  }

  /** Room-wide jackpot celebration: raining fluttering banknotes and golden star sparkles */
  public emitMoneyRain(): void {
    if (!this.ready || this.destroyed) return;
    this.particles.emitMoneyRain(this.width, this.height, 64);
    window.setTimeout(() => {
      if (!this.destroyed && this.ready) {
        this.particles.emitMoneyRain(this.width, this.height, 56);
      }
    }, 550);
    window.setTimeout(() => {
      if (!this.destroyed && this.ready) {
        this.particles.emitMoneyRain(this.width, this.height, 46);
      }
    }, 1200);
  }

  public emitFlowerShowerAt(xPct: number, yPct: number): void {
    if (!this.ready || this.destroyed) return;
    const x = (xPct / 100) * this.width;
    const feetY = (yPct / 100) * this.height + 4;
    const launchY = Math.max(36, feetY - 38);
    this.particles.emitFlowerShower(x, launchY, 22, feetY);
    window.setTimeout(() => {
      if (!this.destroyed && this.ready) {
        this.particles.emitFlowerShower(x, Math.max(32, launchY - 8), 14, feetY);
      }
    }, 220);
  }

  /** Animated festive party popper (拉炮): pulled at a 45° upward angle with curling streamers & confetti spraying directly out of the nozzle */
  public emitPartyPopperAt(
    xPct: number,
    yPct: number,
    facing: 'left' | 'right' = 'right'
  ): void {
    if (!this.ready || this.destroyed) return;
    const x = (xPct / 100) * this.width;
    const feetY = (yPct / 100) * this.height + 6;
    const dir = facing === 'left' ? -1 : 1;
    // Hand holds the popper beside/above the character tilted 45° upward
    const handX = x + dir * 15;
    const handY = Math.max(54, feetY - 24);
    const tiltRad = dir === 1 ? Math.PI / 4 : -Math.PI / 4; // +45° tilts local -Y toward up-right; -45° toward up-left
    const nozzleDist = 14;
    const shootAng = dir === 1 ? -Math.PI / 4 : -Math.PI * 0.75; // exact 45° upward direction
    const mouthX = handX + Math.cos(shootAng) * nozzleDist;
    const mouthY = handY + Math.sin(shootAng) * nozzleDist;
    const colors = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0xa855f7, 0x22c55e, 0xf97316, 0xf472b6];

    const popper = new Container();
    popper.position.set(handX, handY);
    popper.rotation = tiltRad;
    const pg = new Graphics();
    const streamerG = new Graphics();
    popper.addChild(streamerG);
    popper.addChild(pg);

    // Narrow handle tip at bottom (0, 12), wide flared opening at top (-8..8, -12)
    pg.poly([0, 12, -8.5, -12, 8.5, -12])
      .fill(0xfbbf24)
      .stroke({ color: 0x92400e, width: 1.5, join: 'round' });
    // Festive diagonal-feel color bands along cone
    pg.poly([-2.4, 5.2, 2.4, 5.2, 4.4, -0.4, -4.4, -0.4]).fill(0xef4444);
    pg.poly([-5.8, -4.4, 5.8, -4.4, 7.6, -9.6, -7.6, -9.6]).fill(0xec4899);
    // Wide flared opening rim + bright pop flash at mouth
    pg.ellipse(0, -12, 8.5, 2.8)
      .fill(0xfef3c7)
      .stroke({ color: 0x92400e, width: 1.2 });
    pg.ellipse(0, -12, 6.2, 1.7).fill(0x78350f);
    // Pull-string & finger ring at bottom handle tip
    pg.moveTo(0, 12)
      .quadraticCurveTo(dir * 3.5, 17, dir * 1, 21)
      .stroke({ color: 0xffffff, width: 1.5, cap: 'round' });
    pg.circle(dir * 1, 22.5, 2.2)
      .stroke({ color: 0xfef08a, width: 1.3 });

    // 5 curling ribbon streamers shooting straight out of the 45° nozzle in popper local -Y space
    const ribbons = [
      { angle: -0.34, len: 46, amp: 5.5, freq: 3.0, color: 0xf43f5e },
      { angle: -0.17, len: 56, amp: 6.2, freq: 3.4, color: 0xfbbf24 },
      { angle: 0.0, len: 62, amp: 5.0, freq: 3.6, color: 0x38bdf8 },
      { angle: 0.18, len: 54, amp: 6.0, freq: 3.2, color: 0xa855f7 },
      { angle: 0.35, len: 44, amp: 5.2, freq: 2.9, color: 0x22c55e },
    ];

    this.lanternLayer.addChild(popper);

    const startedAt = performance.now();
    const animStep = () => {
      if (this.destroyed || !popper.parent) return;
      const elapsed = (performance.now() - startedAt) / 1000;
      if (elapsed >= 0.85) {
        this.lanternLayer.removeChild(popper);
        popper.destroy({ children: true });
        return;
      }
      // Subtle recoil back along the 45° axis when popping
      const recoil =
        elapsed < 0.12
          ? (elapsed / 0.12) * 5.5
          : Math.max(0, (1 - (elapsed - 0.12) / 0.32) * 5.5);
      popper.position.set(
        handX - Math.cos(shootAng) * recoil,
        handY - Math.sin(shootAng) * recoil
      );
      popper.alpha = elapsed < 0.55 ? 1 : Math.max(0, 1 - (elapsed - 0.55) / 0.3);

      // Animate curling streamers & muzzle flash shooting outward from the nozzle!
      streamerG.clear();
      const grow = Math.min(1, elapsed / 0.28);
      const ribbonAlpha = elapsed < 0.45 ? 0.96 : Math.max(0, 1 - (elapsed - 0.45) / 0.4);
      if (elapsed < 0.2) {
        const flashR = 5 + (elapsed / 0.2) * 10;
        const flashA = 1 - elapsed / 0.2;
        streamerG.circle(0, -15, flashR).fill({ color: 0xfef08a, alpha: flashA * 0.72 });
        streamerG.circle(0, -15, flashR * 0.52).fill({ color: 0xffffff, alpha: flashA * 0.92 });
      }
      for (const rb of ribbons) {
        const curLen = rb.len * grow;
        const steps = 10;
        const cosA = Math.cos(rb.angle);
        const sinA = Math.sin(rb.angle);
        for (let s = 0; s <= steps; s++) {
          const frac = s / steps;
          const dist = 12 + frac * curLen;
          const wave = Math.sin(frac * Math.PI * rb.freq - elapsed * 14) * rb.amp * frac;
          // Local -Y is nozzle forward direction
          const px = sinA * dist + cosA * wave;
          const py = -cosA * dist + sinA * wave;
          if (s === 0) streamerG.moveTo(px, py);
          else streamerG.lineTo(px, py);
        }
        streamerG.stroke({
          color: rb.color,
          width: 2.3,
          alpha: ribbonAlpha,
          cap: 'round',
          join: 'round',
        });
      }
      requestAnimationFrame(animStep);
    };
    requestAnimationFrame(animStep);

    // Emit crisp directional 45° cone blast of confetti & golden sparkles straight out of the popper mouth!
    for (let i = 0; i < 36; i++) {
      const spread = (Math.random() - 0.5) * 0.74;
      const ang = shootAng + spread;
      const spd = 125 + Math.random() * 155;
      const isStar = i % 4 === 0;
      const col = colors[i % colors.length];
      this.particles.emit({
        kind: isStar ? 'sparkle' : i % 3 === 0 ? 'petal' : 'confetti',
        x: mouthX + (Math.random() - 0.5) * 5,
        y: mouthY + (Math.random() - 0.5) * 5,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: isStar ? 130 : 220,
        size: isStar ? 4.8 + Math.random() * 2.2 : 5.2 + Math.random() * 2.4,
        endSize: isStar ? 0.5 : 3.0,
        maxLife: 1.05 + Math.random() * 0.65,
        color: col,
        alpha: 1,
        rotation: ang,
        vRot: (Math.random() - 0.5) * 8,
        groundY: feetY,
      });
    }
    // Second softer trailing wave from nozzle
    window.setTimeout(() => {
      if (this.destroyed || !this.ready) return;
      for (let i = 0; i < 16; i++) {
        const spread = (Math.random() - 0.5) * 0.62;
        const ang = shootAng + spread;
        const spd = 70 + Math.random() * 95;
        this.particles.emit({
          kind: i % 3 === 0 ? 'sparkle' : 'confetti',
          x: mouthX + (Math.random() - 0.5) * 6,
          y: mouthY + (Math.random() - 0.5) * 6,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          gravity: 175,
          size: 5.2 + Math.random() * 2.0,
          endSize: 2.6,
          maxLife: 1.15 + Math.random() * 0.6,
          color: colors[(i + 3) % colors.length],
          alpha: 0.98,
          rotation: ang,
          vRot: (Math.random() - 0.5) * 7,
          groundY: feetY,
        });
      }
    }, 95);
  }

  public emitSkyLanternAt(xPct: number, yPct: number): void {
    if (!this.ready || this.destroyed) return;
    // Cap concurrent lanterns for smooth mobile performance
    if (this.skyLanterns.length >= 16) {
      const oldest = this.skyLanterns.shift();
      if (oldest) {
        this.lanternLayer.removeChild(oldest.g);
        oldest.g.destroy({ children: true });
      }
    }

    const startX = (xPct / 100) * this.width;
    const startY = Math.max(60, (yPct / 100) * this.height - 46);
    const g = new Container();

    // Soft radiant warm halo behind the lantern
    const glow = new Graphics();
    glow.circle(0, -2, 30).fill({ color: 0xf59e0b, alpha: 0.14 });
    glow.circle(0, -2, 20).fill({ color: 0xfde047, alpha: 0.22 });
    g.addChild(glow);

    // Classic Pingxi tapered paper sky lantern body
    const body = new Graphics();
    // Top warm vermilion crown
    body
      .moveTo(-10, -17)
      .quadraticCurveTo(0, -22, 10, -17)
      .lineTo(13, -3)
      .lineTo(9, 11)
      .lineTo(-9, 11)
      .lineTo(-13, -3)
      .closePath()
      .fill({ color: 0xf97316, alpha: 0.96 });
    // Warm sunlit amber center panel
    body
      .moveTo(-7, -14)
      .quadraticCurveTo(0, -17, 7, -14)
      .lineTo(9, -2)
      .lineTo(6.5, 9.5)
      .lineTo(-6.5, 9.5)
      .lineTo(-9, -2)
      .closePath()
      .fill({ color: 0xfbbf24, alpha: 0.92 });
    // Inner glowing parchment heart
    body.ellipse(0, 1, 5.2, 6.8).fill({ color: 0xfef3c7, alpha: 0.9 });
    // Traditional bamboo ribs & rim
    body.moveTo(-9, -15).quadraticCurveTo(-5.5, -2, -5.5, 10).stroke({ color: 0xb45309, width: 1.1, alpha: 0.65 });
    body.moveTo(9, -15).quadraticCurveTo(5.5, -2, 5.5, 10).stroke({ color: 0xb45309, width: 1.1, alpha: 0.65 });
    body.moveTo(-12.5, -3).quadraticCurveTo(0, 0, 12.5, -3).stroke({ color: 0xc2410c, width: 1, alpha: 0.5 });
    body
      .moveTo(-10, -17)
      .quadraticCurveTo(0, -22, 10, -17)
      .lineTo(13, -3)
      .lineTo(9, 11)
      .lineTo(-9, 11)
      .lineTo(-13, -3)
      .closePath()
      .stroke({ color: 0x9a3412, width: 1.2, alpha: 0.75 });
    // Bottom bamboo ring
    body.ellipse(0, 11, 8.8, 2.2).stroke({ color: 0x78350f, width: 1.5, alpha: 0.85 });
    g.addChild(body);

    // Flickering candle flame near the base opening
    const flame = new Graphics();
    flame.ellipse(0, 8.6, 2.8, 3.6).fill({ color: 0xfef08a, alpha: 0.95 });
    flame.ellipse(0, 9.2, 1.5, 2.0).fill({ color: 0xffffff, alpha: 0.95 });
    g.addChild(flame);

    g.position.set(startX, startY);
    this.lanternLayer.addChild(g);

    this.skyLanterns.push({
      g,
      glow,
      flame,
      x: startX,
      y: startY,
      vy: 42 + Math.random() * 14,
      life: 0,
      maxLife: 6.2 + Math.random() * 1.4,
      swayAmp: 12 + Math.random() * 10,
      swayFreq: 1.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      sparkTimer: 0.08,
    });

    // Release warm golden launch sparkles
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
      this.particles.emit({
        kind: 'sparkle',
        x: startX + (Math.random() - 0.5) * 10,
        y: startY + 8,
        vx: Math.cos(a) * (18 + Math.random() * 24),
        vy: Math.sin(a) * (16 + Math.random() * 22) - 10,
        size: 2.8 + Math.random() * 1.8,
        endSize: 0.2,
        maxLife: 0.7 + Math.random() * 0.4,
        color: i % 2 === 0 ? 0xfef08a : 0xfb923c,
        alpha: 0.95,
      });
    }
  }

  private emitStageTransitionBurst(): void {
    const cx = this.width * 0.5;
    const cy = this.height * 0.545;
    this.particles.emit({
      kind: 'ring',
      x: cx,
      y: cy,
      size: 28,
      endSize: Math.min(this.width, this.height) * 0.34,
      maxLife: 0.58,
      color: this.snapshot?.theme === 'christmas' ? 0xfacc15 : 0xf43f5e,
      alpha: 0.55,
    });
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.25;
      const spd = 75 + Math.random() * 65;
      this.particles.emit({
        kind: 'sparkle',
        x: cx + Math.cos(a) * 18,
        y: cy + Math.sin(a) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.78,
        size: 3.5 + Math.random() * 2,
        endSize: 0.4,
        maxLife: 0.55 + Math.random() * 0.2,
        color: i % 2 === 0 ? 0xfde047 : 0xfda4af,
        alpha: 0.92,
      });
    }
    // Gentle spring bump on occupied chairs so the room feels alive on game start
    const occupied = new Set(this.snapshot?.occupiedChairIds ?? []);
    for (const [id, entity] of this.chairEntities) {
      if (occupied.has(id)) {
        entity.triggerSitImpact(0.42);
      }
    }
  }

  private clampZoom(z: number): number {
    return Math.max(this.minZoom, Math.min(this.maxZoom, z));
  }

  public setTargetZoom(nextZoom: number): void {
    if (!this.isCameraExpanded) return;
    this.targetZoom = this.clampZoom(nextZoom);
  }

  public zoomBy(factor: number): void {
    if (!this.isCameraExpanded) return;
    this.targetZoom = this.clampZoom(this.targetZoom * factor);
  }

  public toggleOverviewZoom(): void {
    if (!this.isCameraExpanded) return;
    const isNearOverview = this.targetZoom <= this.fitZoom + 0.08;
    this.targetZoom = isNearOverview ? 1 : this.clampZoom(this.fitZoom);
  }

  private getCanvasCoords(ev: PointerEvent): { x: number; y: number; xPct: number; yPct: number } {
    const rect = this.hostEl.getBoundingClientRect();
    const sx = ev.clientX - rect.left;
    const sy = ev.clientY - rect.top;
    const z = Math.max(0.1, this.zoom);
    const x = (sx + this.camX) / z;
    const y = (sy + this.camY) / z;
    const worldW = Math.max(1, this.width || rect.width);
    const worldH = Math.max(1, this.height || rect.height);
    return {
      x,
      y,
      xPct: (x / worldW) * 100,
      yPct: (y / worldH) * 100,
    };
  }

  private hitTest(x: number, y: number):
    | { kind: 'player'; playerId: string }
    | { kind: 'prop'; prop: RoomPropDef }
    | { kind: 'cat' }
    | { kind: 'dog' }
    | { kind: 'chair'; chair: ChairDef }
    | { kind: 'floor' } {
    const snap = this.snapshot;
    if (!snap || !snap.isWaiting || snap.hostStarting) return { kind: 'floor' };

    const isHost = snap.currentUserId === snap.hostId;
    const propScale = Math.min(1.06, Math.max(0.74, this.width / 820));

    const isGarden = Boolean(snap.openPlaza && snap.mapId === 'garden');

    // 1. Check clickable props (plaza / lobby room only)
    if (!isGarden) {
      for (const prop of ROOM_PROPS) {
        const px = (prop.x / 100) * this.width;
        const py = (prop.y / 100) * this.height;
        const hitR = 34 * propScale;
        if (Math.hypot(x - px, y - py) <= hitR) {
          return { kind: 'prop', prop };
        }
      }
    }

    // 1b. Interactive wandering lobby cat & Border Collie dog (lobby / plaza only)
    if (!isGarden && this.cat.hitTest(x, y, this.width, this.height)) {
      return { kind: 'cat' };
    }
    if (!isGarden && this.dog.hitTest(x, y, this.width, this.height)) {
      return { kind: 'dog' };
    }

    // 2. Host can click another player to kick (front-most zIndex first, scale-aware hitbox)
    if (isHost) {
      const charScaleBase = Math.min(1.04, Math.max(0.84, this.width / 860));
      const candidates = snap.players
        .filter((p) => p.id !== snap.currentUserId)
        .map((p) => ({ p, st: this.playerStates.get(p.id) }))
        .filter((item): item is { p: typeof item.p; st: PlayerAnimState } => Boolean(item.st))
        .sort((a, b) => b.st.y - a.st.y);

      for (const { p, st } of candidates) {
        const s = (p.compact ? 0.8 : 1) * charScaleBase * (1 + st.giantFactor * 0.72);
        const px = (st.x / 100) * this.width;
        const py = (st.y / 100) * this.height - 20 * s;
        if (Math.hypot(x - px, y - py) <= 26 * s) {
          return { kind: 'player', playerId: p.id };
        }
      }
    }

    // 3. Check chairs (available or own chair, skipped in open-plaza mode)
    if (!snap.openPlaza) {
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
    }

    return { kind: 'floor' };
  }

  private handleWheel = (ev: WheelEvent): void => {
    if (!this.isCameraExpanded) return;
    ev.preventDefault();
    const factor = Math.exp(-ev.deltaY * 0.0016);
    this.targetZoom = this.clampZoom(this.targetZoom * factor);
  };

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  private handlePointerMove = (ev: PointerEvent): void => {
    if (this.activePointers.has(ev.pointerId)) {
      this.activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (this.isCameraExpanded && this.activePointers.size >= 2 && this.pinchStartDist > 8) {
        const rawDist = this.getPinchDistance();
        if (rawDist > 0) {
          this.smoothedPinchDist =
            this.smoothedPinchDist > 0
              ? this.smoothedPinchDist + (rawDist - this.smoothedPinchDist) * 0.35
              : rawDist;
          const nextZoom = this.clampZoom(
            this.pinchStartZoom * (this.smoothedPinchDist / this.pinchStartDist)
          );
          if (Math.abs(nextZoom - this.targetZoom) >= 0.002) {
            this.targetZoom = nextZoom;
          }
        }
        return;
      }
    }

    const { x, y } = this.getCanvasCoords(ev);
    const hit = this.hitTest(x, y);
    this.hoveredProp = hit.kind === 'prop' ? hit.prop.id : null;
    this.hoveredChairId = hit.kind === 'chair' ? hit.chair.id : null;
    if (this.app) {
      this.app.canvas.style.cursor =
        hit.kind !== 'floor'
          ? 'pointer'
          : this.snapshot?.isWaiting
            ? 'pointer'
            : 'default';
    }
  };

  private handlePointerLeave = (ev: PointerEvent): void => {
    this.hoveredProp = null;
    this.hoveredChairId = null;
    if (ev.pointerType === 'mouse') {
      this.activePointers.delete(ev.pointerId);
      if (this.pointerDownOrigin?.id === ev.pointerId) {
        this.pointerDownOrigin = null;
      }
      if (this.activePointers.size < 2) {
        this.pinchStartDist = 0;
        this.smoothedPinchDist = 0;
      }
      if (this.activePointers.size === 0) {
        this.suppressTapUntilIdle = false;
      }
    }
  };

  private dispatchStageTap(ev: PointerEvent): void {
    if (!this.snapshot?.isWaiting || this.snapshot.hostStarting) return;
    const { x, y, xPct, yPct } = this.getCanvasCoords(ev);
    const wallBottomPct = this.snapshot.isPlayingStage ? 13.5 : 16.5;
    if (xPct < 0 || xPct > 100 || yPct < wallBottomPct || yPct > 100) return;

    const hit = this.hitTest(x, y);
    switch (hit.kind) {
      case 'prop':
        this.callbacks.onPropClick?.(hit.prop);
        break;
      case 'cat': {
        this.callbacks.onCatClick?.(this.cat.xPct, this.cat.yPct);
        break;
      }
      case 'dog': {
        this.callbacks.onDogClick?.(this.dog.xPct, this.dog.yPct);
        break;
      }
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
  }

  private handlePointerDown = (ev: PointerEvent): void => {
    if (!this.isCameraExpanded) {
      this.dispatchStageTap(ev);
      return;
    }
    this.activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (this.activePointers.size === 1) {
      this.pointerDownOrigin = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    } else if (this.activePointers.size === 2) {
      this.suppressTapUntilIdle = true;
      this.pinchStartDist = this.getPinchDistance();
      this.smoothedPinchDist = this.pinchStartDist;
      this.pinchStartZoom = this.zoom;
    }
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    const wasTracked = this.activePointers.delete(ev.pointerId);
    if (this.isCameraExpanded && wasTracked && !this.suppressTapUntilIdle && this.pointerDownOrigin?.id === ev.pointerId) {
      const moved = Math.hypot(
        ev.clientX - this.pointerDownOrigin.x,
        ev.clientY - this.pointerDownOrigin.y
      );
      if (moved <= 12) {
        this.dispatchStageTap(ev);
      }
    }
    if (this.activePointers.size < 2) {
      this.pinchStartDist = 0;
      this.smoothedPinchDist = 0;
    }
    if (this.activePointers.size === 0) {
      this.pointerDownOrigin = null;
      this.suppressTapUntilIdle = false;
    }
  };

  private handlePointerCancel = (ev: PointerEvent): void => {
    this.activePointers.delete(ev.pointerId);
    if (this.activePointers.size < 2) {
      this.pinchStartDist = 0;
      this.smoothedPinchDist = 0;
    }
    if (this.activePointers.size === 0) {
      this.pointerDownOrigin = null;
      this.suppressTapUntilIdle = false;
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

    const viewW = Math.max(1, this.hostEl.clientWidth);
    const viewH = Math.max(1, this.hostEl.clientHeight);

    const snap = this.snapshot;
    const isXmas = snap.theme === 'christmas';
    const isNewYear = snap.theme === 'newyear' || snap.theme === 'tabletop';
    const isGarden = Boolean(snap.openPlaza && snap.mapId === 'garden');
    const isExpandedPlaza = Boolean(
      snap.theme === 'tabletop' && snap.openPlaza && !snap.isPlayingStage && !isGarden
    );
    const w = isExpandedPlaza ? Math.max(viewW, 960) : viewW;
    const h = isExpandedPlaza ? Math.max(viewH, 680) : viewH;
    this.width = w;
    this.height = h;
    const nowMs = Date.now() + snap.clockOffsetMs;

    // Smooth transition blends synchronized with the 500ms container height transition
    const targetPlayBlend = snap.isPlayingStage ? 1 : 0;
    const targetPropsBlend = snap.isWaiting ? 1 : 0;
    const blendStep = 1 - Math.exp(-dtSec * 8.2);
    this.playingBlend =
      Math.abs(targetPlayBlend - this.playingBlend) < 0.002
        ? targetPlayBlend
        : this.playingBlend + (targetPlayBlend - this.playingBlend) * blendStep;
    const propsStep = 1 - Math.exp(-dtSec * (snap.isWaiting ? 7.5 : 10.5));
    this.propsBlend =
      Math.abs(targetPropsBlend - this.propsBlend) < 0.002
        ? targetPropsBlend
        : this.propsBlend + (targetPropsBlend - this.propsBlend) * propsStep;

    // 1. Static / responsive room floor + central table (morphs smoothly during stage transition)
    const floorKey = `${viewW}x${viewH}:${w}x${h}:${Math.round(this.playingBlend * 100)}:${snap.theme}:${isGarden ? 'garden' : 'plaza'}`;
    if (floorKey !== this.lastFloorKey) {
      this.lastFloorKey = floorKey;
      const rw = Math.round(this.app.renderer.width / this.app.renderer.resolution);
      const rh = Math.round(this.app.renderer.height / this.app.renderer.resolution);
      if (rw !== viewW || rh !== viewH) {
        this.app.renderer.resize(viewW, viewH);
      }
      if (isGarden) {
        drawGardenStatic(this.floorG, w, h);
        this.tableG.clear();
      } else {
        drawRoomFloor(this.floorG, w, h, this.playingBlend, snap.theme);
        drawCentralTable(this.tableG, w, h, this.playingBlend, snap.theme);
      }
    }

    // 1b. Live 60fps animated backyard garden elements (swimming fish, swaying crops, ripples, fireflies)
    this.gardenFxG.visible = isGarden;
    // 1c. Interactive wandering lobby cat & Border Collie dog (visible in lobby room & New Year plaza)
    this.cat.container.visible = !isGarden;
    this.dog.container.visible = !isGarden;
    this.petBrawlG.visible = !isGarden;
    this.frisbeeG.visible = !isGarden;
    if (isGarden) {
      this.frisbeeG.clear();
    }
    if (!isGarden) {
      const seed = snap.catSeed ?? 'lobby';
      const openPlazaFlag = Boolean(snap.openPlaza);
      const fatLevel = snap.catFatLevel ?? 0;
      const meetup = computePetMeetupState(
        nowMs,
        seed,
        openPlazaFlag,
        (ms) => getCatScheduledPos(ms, openPlazaFlag, seed, fatLevel),
        (ms) => getDogScheduledPos(ms, openPlazaFlag, seed)
      );
      this.petsFighting = meetup.isFighting;

      const catOverride: { xPct: number; yPct: number; facing: 1 | -1; mode: CatMode } | null =
        meetup.phase !== 'none'
          ? {
              xPct: meetup.catX,
              yPct: meetup.catY,
              facing: meetup.catFacing,
              mode:
                meetup.kind === 'fight'
                  ? 'fight'
                  : meetup.phase === 'active'
                    ? 'happy'
                    : 'walk',
            }
          : null;
      const dogOverride: { xPct: number; yPct: number; facing: 1 | -1; mode: DogMode } | null =
        meetup.phase !== 'none'
          ? {
              xPct: meetup.dogX,
              yPct: meetup.dogY,
              facing: meetup.dogFacing,
              mode:
                meetup.kind === 'fight'
                  ? 'fight'
                  : meetup.phase === 'active'
                    ? 'happy'
                    : 'walk',
            }
          : null;

      // Follow nearest online non-dead player carrying cat_food / sea_bream (cat) or dog_food / fresh_beef (dog),
      // chase active bubble_machine, chase & pop active balloons (cat),
      // or bristle on alert when a cat-transformed player approaches the plaza cat!
      let catFollowTarget: { xPct: number; yPct: number } | null = null;
      let catAlertTarget: { xPct: number; yPct: number } | null = null;
      let catBalloonTarget: { key: string; xPct: number; yPct: number } | null = null;
      let dogFollowTarget: { xPct: number; yPct: number } | null = null;
      let bubbleSource: { xPct: number; yPct: number } | null = null;
      if (!meetup.isFighting) {
        let bestCatDist = Infinity;
        let bestAlertDist = 19;
        let bestBalloonDist = Infinity;
        let bestDogDist = Infinity;
        for (const p of snap.players) {
          if (p.isOffline || p.isDead) continue;
          const live = this.playerStates.get(p.id);
          const px = live ? live.x : p.targetX;
          const py = live ? live.y : p.targetY;
          const isPlayerCat = Boolean(p.isCatForm || p.soupEffects?.includes('cat_form'));
          if (isPlayerCat) {
            const dAlert = Math.hypot(px - this.cat.xPct, py - this.cat.yPct);
            if (dAlert <= bestAlertDist) {
              bestAlertDist = dAlert;
              catAlertTarget = { xPct: px, yPct: py };
            }
          }
          if (
            p.heldToy === 'balloon' &&
            typeof p.heldToyAt === 'number' &&
            nowMs >= p.heldToyAt &&
            nowMs - p.heldToyAt < 10_000
          ) {
            const bKey = `${p.id}:${p.heldToyAt}`;
            if (!this.poppedBalloonKeys.has(bKey)) {
              const dBal = Math.hypot(px - this.cat.xPct, py - this.cat.yPct);
              if (dBal < bestBalloonDist) {
                bestBalloonDist = dBal;
                catBalloonTarget = { key: bKey, xPct: px, yPct: py };
              }
            }
          }
          if (p.carryItemId === 'cat_food' || p.carryItemId === 'sea_bream') {
            const d = Math.hypot(px - this.cat.xPct, py - this.cat.yPct);
            if (d < bestCatDist) {
              bestCatDist = d;
              catFollowTarget = { xPct: px, yPct: py };
            }
          } else if (p.carryItemId === 'dog_food' || p.carryItemId === 'fresh_beef') {
            const d = Math.hypot(px - this.dog.xPct, py - this.dog.yPct);
            if (d < bestDogDist) {
              bestDogDist = d;
              dogFollowTarget = { xPct: px, yPct: py };
            }
          }
        }
        // Track actual floating soap bubble particle so the dog chases real bubbles instead of leaping in empty air!
        const nearestBubble = this.particles.findNearestActiveBubble(
          (this.dog.xPct / 100) * w,
          (this.dog.yPct / 100) * h,
          Math.max(180, w * 0.44)
        );
        if (nearestBubble) {
          bubbleSource = {
            xPct: Math.max(8, Math.min(92, (nearestBubble.x / w) * 100)),
            yPct: Math.max(22, Math.min(88, (nearestBubble.y / h) * 100)),
          };
        }
        // If cat caught up to the balloon holder, leap up and pop it!
        if (catBalloonTarget && bestBalloonDist < 5.6) {
          this.poppedBalloonKeys.add(catBalloonTarget.key);
          this.cat.triggerBalloonPop(catBalloonTarget.xPct);
          sfx.catMeow();
          const popX = (catBalloonTarget.xPct / 100) * w;
          const popY = (catBalloonTarget.yPct / 100) * h - 42;
          for (let i = 0; i < 18; i++) {
            const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.25;
            const spd = 48 + Math.random() * 88;
            this.particles.emit({
              kind: i % 3 === 0 ? 'sparkle' : 'confetti',
              x: popX,
              y: popY,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 18,
              gravity: 130,
              size: 4.0 + Math.random() * 2.4,
              endSize: 0.4,
              maxLife: 0.65 + Math.random() * 0.3,
              color: i % 4 === 0 ? 0xf43f5e : i % 4 === 1 ? 0xfb7185 : i % 4 === 2 ? 0xfef08a : 0xffffff,
              alpha: 0.98,
            });
          }
          catBalloonTarget = null;
        }
      }

      this.cat.update(
        dtSec,
        w,
        h,
        this.timeSec,
        openPlazaFlag,
        nowMs,
        seed,
        snap.catFatLevel ?? 0,
        catOverride,
        catFollowTarget,
        catAlertTarget,
        catBalloonTarget
      );
      this.cat.container.zIndex = Math.round(this.cat.yPct * 10);
      this.dog.update(
        dtSec,
        w,
        h,
        this.timeSec,
        openPlazaFlag,
        nowMs,
        seed,
        dogOverride,
        dogFollowTarget,
        bubbleSource
      );
      this.dog.container.zIndex = Math.round(this.dog.yPct * 10);

      // Render flying/landed frisbee across the room while the dog chases it
      const frisbeeState = this.dog.getFrisbeeRenderState();
      this.frisbeeG.clear();
      if (frisbeeState) {
        const fx = (frisbeeState.xPct / 100) * w;
        const fy = (frisbeeState.yPct / 100) * h;
        const fs = Math.min(1.12, Math.max(0.84, w / 860));
        const shadowScale = Math.max(0.55, 1 - frisbeeState.heightPx / (110 * fs));
        this.frisbeeG
          .ellipse(fx, fy + 2 * fs, 10.5 * fs * shadowScale, 3.2 * fs * shadowScale)
          .fill({ color: 0x0f172a, alpha: 0.28 * shadowScale });
        const discY = fy - frisbeeState.heightPx - (frisbeeState.onGround ? 1.2 * fs : 0);
        const tiltW = frisbeeState.onGround ? 10.5 : 10.5 + Math.sin(frisbeeState.spin) * 1.4;
        this.frisbeeG
          .ellipse(fx, discY, tiltW * fs, 3.5 * fs)
          .fill(0xf43f5e)
          .stroke({ color: 0x9f1239, width: 1.4 * fs });
        this.frisbeeG
          .ellipse(fx, discY - 0.8 * fs, 5.8 * fs, 1.45 * fs)
          .fill(0xfef08a);
        this.frisbeeG.zIndex = Math.round(frisbeeState.yPct * 10) + 4;
      }

      if (meetup.brawlIntensity > 0.02) {
        const bx = (meetup.meetX / 100) * w;
        const by = (meetup.meetY / 100) * h;
        const s = Math.min(1.12, Math.max(0.84, w / 860));
        drawPetBrawlCloud(this.petBrawlG, bx, by, s, this.timeSec, meetup.brawlIntensity);
        this.petBrawlG.zIndex = Math.round(meetup.meetY * 10) + 5;
        if (nowMs - this.lastMeetupFxAt > 240) {
          this.lastMeetupFxAt = nowMs;
          this.particles.emit({
            kind: Math.random() < 0.5 ? 'sparkle' : 'confetti',
            x: bx + (Math.random() - 0.5) * 32,
            y: by - 14 + (Math.random() - 0.5) * 18,
            vx: (Math.random() - 0.5) * 90,
            vy: -45 - Math.random() * 40,
            gravity: 110,
            size: 3.6 + Math.random() * 2,
            endSize: 0.4,
            maxLife: 0.55 + Math.random() * 0.2,
            color: Math.random() < 0.5 ? 0xf59e42 : Math.random() < 0.5 ? 0xf8fafc : 0xef4444,
            alpha: 0.92,
          });
        }
      } else {
        this.petBrawlG.clear();
        if (meetup.phase === 'active' && meetup.kind === 'play' && nowMs - this.lastMeetupFxAt > 650) {
          this.lastMeetupFxAt = nowMs;
          const mx = (meetup.meetX / 100) * w;
          const my = (meetup.meetY / 100) * h - 22;
          this.particles.emit({
            kind: 'heart',
            x: mx + (Math.random() - 0.5) * 20,
            y: my,
            vx: (Math.random() - 0.5) * 16,
            vy: -24 - Math.random() * 14,
            size: 3.6,
            endSize: 0.8,
            maxLife: 0.95,
            color: Math.random() < 0.5 ? 0xfb7185 : 0xfde047,
            alpha: 0.95,
          });
        }
      }
    } else {
      this.petsFighting = false;
      this.petBrawlG.clear();
    }
    if (isGarden) {
      drawGardenDynamic(this.gardenFxG, w, h, this.timeSec, snap.gardenState);
      if (this.gardenAnims.length > 0) {
        for (const a of this.gardenAnims) a.elapsed += dtSec;
        this.gardenAnims = this.gardenAnims.filter((a) => a.elapsed < a.duration);
        drawGardenActionAnims(this.gardenFxG, w, h, this.gardenAnims);
      }
    } else {
      if (this.gardenAnims.length > 0) this.gardenAnims = [];
      if (this.gardenFxG.bounds.width > 0) this.gardenFxG.clear();
    }

    // 2. Sculpted lounge chairs (hidden during New Year open-plaza gathering & garden map)
    this.chairsLayer.visible = !snap.openPlaza && !isGarden;
    const activeChairIds = new Set<number>();
    const occupiedSet = new Set(snap.occupiedChairIds);
    const targetChairScale =
      Math.min(1.05, Math.max(0.76, w / 860)) *
      (snap.chairs.length > 16 ? 0.86 : 1) *
      (1 - 0.08 * this.playingBlend);
    const chairLerp = 1 - Math.exp(-dtSec * 9.5);
    for (const chair of snap.chairs) {
      activeChairIds.add(chair.id);
      let entity = this.chairEntities.get(chair.id);
      if (!entity) {
        entity = new LoungeChairEntity(chair);
        this.chairEntities.set(chair.id, entity);
        this.chairsLayer.addChild(entity.container);
      }
      let vPos = this.chairVisualPos.get(chair.id);
      if (!vPos) {
        vPos = { x: chair.x, y: chair.y, scale: targetChairScale };
        this.chairVisualPos.set(chair.id, vPos);
      } else {
        vPos.x += (chair.x - vPos.x) * chairLerp;
        vPos.y += (chair.y - vPos.y) * chairLerp;
        vPos.scale += (targetChairScale - vPos.scale) * chairLerp;
        if (Math.abs(chair.x - vPos.x) < 0.01) vPos.x = chair.x;
        if (Math.abs(chair.y - vPos.y) < 0.01) vPos.y = chair.y;
      }

      const isOccupied = occupiedSet.has(chair.id);
      const isMine = snap.myChairId === chair.id;
      const showInvite = snap.inviteChairPulse && !isOccupied && snap.isWaiting;
      const visualState = isMine ? 'mine' : isOccupied ? 'occupied' : showInvite ? 'invite' : 'empty';
      entity.setState(visualState, isXmas);
      entity.setHovered(this.hoveredChairId === chair.id && snap.isWaiting);

      const angleRad = getChairRotationRad({ id: chair.id, x: vPos.x, y: vPos.y }, w, h);
      entity.setTransform((vPos.x / 100) * w, (vPos.y / 100) * h, angleRad, vPos.scale);
      entity.update(dtSec);
    }
    for (const [id, entity] of this.chairEntities) {
      if (!activeChairIds.has(id)) {
        this.chairsLayer.removeChild(entity.container);
        entity.container.destroy({ children: true });
        this.chairEntities.delete(id);
        this.chairVisualPos.delete(id);
      }
    }

    // 3. Corner props (smoothly fade, shrink & tuck outward when entering the game stage; hidden in garden map)
    this.propsLayer.visible = !isGarden && this.propsBlend > 0.01;
    if (this.propsLayer.visible) {
      this.propsLayer.alpha = this.propsBlend;
      const propSet = new Set(snap.activePropIds);
      const basePropScale = Math.min(0.86, Math.max(0.60, (w / 820) * 0.82));
      const exitScale = 0.78 + 0.22 * this.propsBlend;
      const tuckOffset = (1 - this.propsBlend) * 3.5;
      for (const prop of ROOM_PROPS) {
        const g = this.propGraphics.get(prop.id);
        if (!g) continue;
        const dirX = prop.x < 50 ? -1 : 1;
        const dirY = prop.y < 50 ? -1 : 1;
        g.position.set(
          ((prop.x + dirX * tuckOffset) / 100) * w,
          ((prop.y + dirY * tuckOffset * 0.6) / 100) * h
        );
        const isActive = snap.isWaiting && propSet.has(prop.id);
        const targetS =
          snap.isWaiting && this.hoveredProp === prop.id ? 1.09 : isActive ? 1.05 : 1;
        const curS = this.propHoverScale.get(prop.id) ?? 1;
        const nextS = curS + (targetS - curS) * Math.min(1, dtSec * 12);
        this.propHoverScale.set(prop.id, nextS);

        const s = basePropScale * nextS * exitScale;
        const roundedS = Math.round(s * 100);
        if (prop.id === 'wardrobe') {
          const key = `w:${isActive ? 1 : 0}:${snap.wardrobeBusyByOther ? 1 : 0}:${roundedS}`;
          if (this.propStaticKey.get(prop.id) !== key) {
            this.propStaticKey.set(prop.id, key);
            drawWardrobeProp(g, isActive, snap.wardrobeBusyByOther, s);
          }
        } else if (prop.id === 'arcade') {
          const activeIcon = (snap.arcadeGameIcon ?? '').trim();
          const showInvader = !activeIcon;
          if (isActive) {
            this.propStaticKey.delete(prop.id);
            drawArcadeProp(g, true, this.timeSec, s, showInvader);
          } else {
            const key = `a:0:${showInvader ? 1 : 0}:${roundedS}`;
            if (this.propStaticKey.get(prop.id) !== key) {
              this.propStaticKey.set(prop.id, key);
              drawArcadeProp(g, false, 0, s, showInvader);
            }
          }
          if (this.arcadeIconText) {
            if (activeIcon) {
              if (this.lastArcadeIcon !== activeIcon) {
                this.lastArcadeIcon = activeIcon;
                this.arcadeIconText.text = activeIcon;
              }
              this.arcadeIconText.visible = true;
              // CRT screen center in drawArcadeProp local space is (0, -2.5), rect 28x19
              this.arcadeIconText.position.set(g.x, g.y - 2.5 * s);
              this.arcadeIconText.scale.set(s);
            } else {
              this.arcadeIconText.visible = false;
            }
          }
        } else if (prop.id === 'coffee') {
          if (isNewYear) {
            this.propStaticKey.delete(prop.id);
            drawGachaponProp(g, isActive, this.timeSec, s);
          } else if (isActive) {
            this.propStaticKey.delete(prop.id);
            drawCoffeeProp(g, true, this.timeSec, s);
          } else {
            const key = `c:0:${roundedS}`;
            if (this.propStaticKey.get(prop.id) !== key) {
              this.propStaticKey.set(prop.id, key);
              drawCoffeeProp(g, false, 0, s);
            }
          }
        } else if (prop.id === 'jukebox') {
          if (isNewYear) {
            this.propStaticKey.delete(prop.id);
            drawShrineProp(g, isActive, this.timeSec, s);
          } else if (isActive) {
            this.propStaticKey.delete(prop.id);
            if (isXmas) {
              drawChristmasTreeProp(g, true, this.timeSec, s);
            } else {
              drawJukeboxProp(g, true, this.timeSec, s);
            }
          } else {
            const key = `j:${isXmas ? 1 : 0}:0:${roundedS}`;
            if (this.propStaticKey.get(prop.id) !== key) {
              this.propStaticKey.set(prop.id, key);
              if (isXmas) {
                drawChristmasTreeProp(g, false, 0, s);
              } else {
                drawJukeboxProp(g, false, 0, s);
              }
            }
          }
        }
      }

      // Ambient particles from active props (only while waiting)
      if (snap.isWaiting) {
        this.ambientSpawnTimer += dtSec;
        if (this.ambientSpawnTimer >= 0.24) {
          this.ambientSpawnTimer = 0;
          const coffeeProp = ROOM_PROPS.find((p) => p.id === 'coffee');
          if (coffeeProp && propSet.has('coffee') && !isNewYear) {
            this.particles.emit({
              kind: 'steam',
              x: (coffeeProp.x / 100) * w - 10 * basePropScale + (Math.random() - 0.5) * 6,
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
          if (jukeProp && propSet.has('jukebox') && !isXmas && !isNewYear) {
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
    }

    // 4. Subtle indoor Christmas snow particles / New Year rising warm lantern embers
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
    } else if (isNewYear) {
      this.snowSpawnTimer += dtSec;
      if (this.snowSpawnTimer >= 0.28) {
        this.snowSpawnTimer = 0;
        this.particles.emit({
          kind: Math.random() > 0.45 ? 'sparkle' : 'dust',
          x: Math.random() * w,
          y: h * 0.92,
          vx: (Math.random() - 0.5) * 12,
          vy: -22 - Math.random() * 20,
          size: 2.2 + Math.random() * 2.2,
          endSize: 0.4,
          maxLife: 3.4 + Math.random() * 2,
          color: Math.random() > 0.35 ? 0xfbbf24 : 0xfb7185,
          alpha: 0.65,
          swayAmp: 10 + Math.random() * 12,
          swayFreq: 1.2 + Math.random() * 0.9,
        });
      }
    }

    // 5. Update every player rig via WalkAnimation + SitAnimation & build overlay transform map
    const charScaleBase = Math.min(1.04, Math.max(0.84, w / 860));
    for (const p of snap.players) {
      const st = this.playerStates.get(p.id);
      if (!st) continue;

      let pose: CrewmateRigPose;
      let isWalkingNow = false;

      if (st.sitAnim.isActive() && st.activeChairDef) {
        const chair = st.activeChairDef;
        const vChair = this.chairVisualPos.get(chair.id);
        const visualChair: ChairDef = vChair
          ? { id: chair.id, x: vChair.x, y: vChair.y }
          : chair;
        // Keep character glued to the chair's animated position during stage transitions
        if (st.sitAnim.phase !== 'hopping_out') {
          st.sitAnim.syncChairTarget(visualChair.x, visualChair.y);
        }
        const lookDir = getChairLookDir(visualChair, w, h);
        const res = st.sitAnim.update(dtSec, st.x, st.y, lookDir);
        st.x = res.xPct;
        st.y = res.yPct;
        pose = res.pose;

        if (res.events.landedOnChair && st.pendingChair) {
          this.chairEntities.get(st.pendingChair.id)?.triggerSitImpact(1.0);
          st.pendingChair = null;
        }
        if (res.events.finishedStandUp) {
          if (st.pendingChair) {
            const chair = st.pendingChair;
            st.activeChairDef = chair;
            const approach = getNearestChairApproach(st.x, st.y, chair);
            st.walkAnim.setWaypoints(st.x, st.y, approach.x, approach.y, true);
          } else {
            st.activeChairDef = null;
            const curLook = st.sitAnim.getCurrentLook();
            st.walkAnim.syncLook(curLook.x, curLook.y, curLook.x >= 0 ? 'right' : 'left');
            st.walkAnim.scaleX.value = 1.12;
            st.walkAnim.scaleY.value = 0.88;
            st.walkAnim.hatOffsetY.velocity += 38;

            if (st.postStandTarget) {
              const target = st.postStandTarget;
              st.postStandTarget = null;
              st.walkAnim.setWaypoints(st.x, st.y, target.x, target.y, true);
            } else {
              st.walkAnim.stop();
            }
          }
        }
      } else {
        const speedPctPerSec = snap.hostStarting ? 44 : 31;
        const preserveMomentum = Boolean(st.pendingChair);
        const res = st.walkAnim.updatePathWalk(
          dtSec,
          st.x,
          st.y,
          speedPctPerSec,
          preserveMomentum
        );
        st.x = res.xPct;
        st.y = res.yPct;
        pose = res.pose;
        isWalkingNow = st.walkAnim.mode === 'walking';

        if (res.footstepTriggered) {
          const fx = (st.x / 100) * w;
          const fy = (st.y / 100) * h + 2;
          const walkAngle = Math.atan2(res.stepDirY ?? 0, res.stepDirX);
          const autoCatTrail = Boolean(p.isCatForm || p.soupEffects?.includes('cat_form'));
          const autoHappyTrail = Boolean(p.isAcHappy || p.soupEffects?.includes('ac_happy'));
          const isWinter =
            snap.theme === 'newyear' ||
            snap.theme === 'tabletop' ||
            snap.theme === 'christmas';

          if (autoCatTrail) {
            this.particles.emitPawPrint(fx, fy, walkAngle);
          } else if (autoHappyTrail) {
            this.particles.emitPetalTrail(fx, fy);
          } else if (p.trailKind === 'paw_print') {
            this.particles.emitPawPrint(fx, fy, walkAngle);
          } else if (p.trailKind === 'petal_trail') {
            this.particles.emitPetalTrail(fx, fy);
          } else if (p.trailKind === 'star_dust') {
            this.particles.emitStardustTrail(fx, fy);
          } else if (p.trailKind === 'snow_step') {
            this.particles.emitSnowFootprint(fx, fy, walkAngle, isWinter);
          } else {
            this.particles.emitFootstep(fx, fy, res.stepDirX);
          }
        }

        if (st.pendingChair) {
          const chair = st.pendingChair;
          const distToChair = Math.hypot(chair.x - st.x, chair.y - st.y);
          if (res.arrived || distToChair <= 6.8) {
            st.activeChairDef = chair;
            const curLook = st.walkAnim.getCurrentLook();
            st.walkAnim.clearWaypointsSilently();
            st.sitAnim.startSitSequence(st.x, st.y, chair.x, chair.y, curLook.x, curLook.y);
            isWalkingNow = false;
          }
        }
      }

      // Ceiling drop-in bounce & landing squash-and-stretch
      const sinceDropMs = nowMs - p.droppedAt;
      let dropOffsetY = 0;
      let dropSquashX = 1;
      let dropSquashY = 1;
      if (sinceDropMs >= 0 && sinceDropMs < 820) {
        const dt = sinceDropMs / 820;
        if (dt < 0.42) {
          const fall = dt / 0.42;
          dropOffsetY = -(1 - fall * fall) * 185;
          dropSquashX = 0.88;
          dropSquashY = 1.16;
        } else {
          if (!st.dropLanded) {
            st.dropLanded = true;
            st.walkAnim.pulseLandingSquash();
            this.particles.emitLandingBurst((st.x / 100) * w, (st.y / 100) * h + 2, charScaleBase);
          }
          const bt = (dt - 0.42) / 0.58;
          const bounce = Math.abs(Math.sin(bt * Math.PI * 2.1)) * Math.pow(1 - bt, 2.2);
          dropOffsetY = -bounce * 26;
          if (bt < 0.22) {
            const sq = Math.sin((bt / 0.22) * Math.PI);
            dropSquashX = 1 + sq * 0.26;
            dropSquashY = 1 - sq * 0.22;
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
        if (
          p.isGlowing ||
          p.activeGiftEffect === 'gift_star' ||
          p.activeGiftEffect === 'fortune_daji'
        ) {
          this.particles.emit({
            kind: 'sparkle',
            x: px + (Math.random() - 0.5) * 34 * giantScale,
            y: py - 12 - Math.random() * 28 * giantScale,
            vy: -18 - Math.random() * 14,
            size: 3 + Math.random() * 2,
            endSize: 0.4,
            maxLife: 0.65,
            color:
              p.activeGiftEffect === 'gift_star' ||
              p.activeGiftEffect === 'fortune_daji'
                ? 0xfef08a
                : 0xfacc15,
            alpha: 0.95,
          });
        } else if (p.activeGiftEffect === 'fortune_lucky') {
          this.particles.emit({
            kind: 'sparkle',
            x: px + (Math.random() - 0.5) * 34,
            y: py - 14 - Math.random() * 26,
            vy: -20 - Math.random() * 12,
            size: 3 + Math.random() * 2,
            endSize: 0.4,
            maxLife: 0.68,
            color: Math.random() > 0.5 ? 0xc084fc : 0xfde047,
            alpha: 0.95,
          });
        } else if (p.activeGiftEffect === 'fortune_chill') {
          this.particles.emit({
            kind: 'steam',
            x: px + (Math.random() - 0.5) * 26,
            y: py - 24,
            vy: -22 - Math.random() * 12,
            size: 3.2,
            endSize: 6.2,
            maxLife: 0.78,
            color: 0xfdba74,
            alpha: 0.7,
            swayAmp: 5,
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
        } else if (
          p.activeGiftEffect === 'gift_candy' ||
          p.activeGiftEffect === 'fortune_love'
        ) {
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
        } else if (
          p.activeGiftEffect === 'gift_coal' ||
          p.activeGiftEffect === 'fortune_bad' ||
          p.activeGiftEffect === 'fortune_great_bad'
        ) {
          this.particles.emit({
            kind: 'soot',
            x: px + (Math.random() - 0.5) * 20,
            y: py - 28,
            vx: (Math.random() - 0.5) * 10,
            vy: -24 - Math.random() * 16,
            size: 4 + Math.random() * 2.5,
            endSize: 8.5,
            maxLife: 0.85,
            color: p.activeGiftEffect === 'fortune_great_bad' ? 0x7f1d1d : 0x44403c,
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

      // In-game answer feedback animations (restored from pre-PixiJS stage)
      st.revealAnimElapsed += dtSec;
      st.answeredAnimElapsed += dtSec;
      let animOffsetX = 0;
      let animOffsetY = 0;
      let animRotation = 0;
      let animScale = 1;
      let isWrongDimmed = false;

      if (p.revealOutcome === 'correct') {
        const t = st.revealAnimElapsed;
        if (t < 0.72) {
          // Joyful double jump + happy wiggle + slight pop scale
          const p0 = t / 0.72;
          const jump =
            p0 < 0.55
              ? Math.sin((p0 / 0.55) * Math.PI) * 14
              : Math.sin(((p0 - 0.55) / 0.45) * Math.PI) * 7.5;
          animOffsetY = -jump;
          animScale = 1 + Math.sin(p0 * Math.PI) * 0.13;
          animRotation = Math.sin(p0 * Math.PI * 3) * 0.11 * (1 - p0 * 0.4);
        } else {
          // Gentle joyful bounce while reveal stays visible
          animOffsetY = -Math.abs(Math.sin((t - 0.72) * 5.2)) * 3.5;
          animRotation = Math.sin((t - 0.72) * 3.6) * 0.045;
        }
      } else if (
        p.revealOutcome === 'wrong' ||
        p.revealOutcome === 'penalty' ||
        p.revealOutcome === 'timeout'
      ) {
        isWrongDimmed = true;
        const t = st.revealAnimElapsed;
        if (t < 0.65) {
          // Dizzy horizontal shake + tilt wobble + slight dip
          const decay = 1 - t / 0.65;
          animOffsetX = Math.sin(t * 42) * 7.5 * decay;
          animRotation = Math.sin(t * 30) * 0.28 * decay - 0.1 * (1 - decay);
          animOffsetY = 2.5 * (1 - decay * 0.5);
        } else {
          // Slight defeated droop
          animRotation = -0.11;
          animOffsetY = 2.5;
        }
      } else if (st.answeredAnimElapsed < 0.34) {
        const at = st.answeredAnimElapsed / 0.34;
        animOffsetY = -Math.sin(at * Math.PI) * 8.5;
        animScale = 1 + Math.sin(at * Math.PI) * 0.14;
      }

      const px = (st.x / 100) * w;
      const py = (st.y / 100) * h;

      st.rig.root.position.set(px, py);
      st.rig.root.zIndex = Math.round(st.y * 10) + (p.isMe ? 1 : 0);
      st.rig.root.scale.set(1);
      st.rig.applyPose(pose, dtSec, charScaleBase, {
        timeSec: this.timeSec,
        compact: p.compact,
        facing: st.walkAnim.facing,
        dancing: p.dancing && !isWalkingNow,
        drinking: p.drinking && !isWalkingNow,
        drinkProgress,
        unwrapping: p.unwrapping && !isWalkingNow,
        unwrapProgress,
        dropOffsetY,
        dropSquashX,
        dropSquashY,
        giantScale,
        isGlowing: p.isGlowing,
        isDead: p.isDead,
        activeGiftEffect: p.activeGiftEffect,
        isOffline: p.isOffline,
        animOffsetX,
        animOffsetY,
        animRotation,
        animScale,
        isWrongDimmed,
        hasLobsterOnChest: Boolean(p.soupEffects?.includes('chest_lobster')),
        hasTentacles: Boolean(p.soupEffects?.includes('tentacles')),
        isWobbling: Boolean(p.soupEffects?.includes('wobble')),
        isBouncing: Boolean(p.soupEffects?.includes('bounce')),
        isCatForm: Boolean(p.isCatForm || p.soupEffects?.includes('cat_form')),
        catFormVariant: p.catFormVariant ?? 'tabby',
        drinkingSoup:
          typeof p.soupSipAt === 'number' &&
          nowMs >= p.soupSipAt &&
          nowMs - p.soupSipAt < 2800 &&
          !isWalkingNow,
        soupSipProgress:
          typeof p.soupSipAt === 'number' &&
          nowMs >= p.soupSipAt &&
          nowMs - p.soupSipAt < 2800
            ? (nowMs - p.soupSipAt) / 2800
            : 0,
        soupSipHappy: Boolean(p.soupSipHappy),
        isAcHappy: Boolean(p.isAcHappy || p.soupEffects?.includes('ac_happy')),
        cheersProgress:
          p.cheersStartAt !== undefined &&
          p.cheersUntil !== undefined &&
          nowMs >= p.cheersStartAt &&
          nowMs < p.cheersUntil
            ? Math.max(0, Math.min(1, (nowMs - p.cheersStartAt) / Math.max(1, p.cheersUntil - p.cheersStartAt)))
            : -1,
        isMe: p.isMe,
        heldToy:
          p.heldToy === 'balloon' &&
          typeof p.heldToyAt === 'number' &&
          this.poppedBalloonKeys.has(`${p.id}:${p.heldToyAt}`)
            ? null
            : (p.heldToy ?? null),
        heldToyProgress:
          p.heldToy &&
          typeof p.heldToyAt === 'number' &&
          !(p.heldToy === 'balloon' && this.poppedBalloonKeys.has(`${p.id}:${p.heldToyAt}`)) &&
          nowMs >= p.heldToyAt &&
          nowMs - p.heldToyAt < 10_000
            ? (nowMs - p.heldToyAt) / 10_000
            : -1,
        heldToyFloatOff:
          p.heldToy === 'balloon' &&
          typeof p.heldToyAt === 'number' &&
          !this.poppedBalloonKeys.has(`${p.id}:${p.heldToyAt}`) &&
          nowMs - p.heldToyAt >= 10_000 &&
          nowMs - p.heldToyAt < 12_400
            ? (nowMs - p.heldToyAt - 10_000) / 2_400
            : -1,
        isInGame: Boolean(p.isInGame),
        streak: p.streak ?? 0,
      });

      // Emit active 10-second handheld toy particles (bubbles & golden sparkler sparks)
      if (
        !p.isDead &&
        !p.isOffline &&
        p.heldToy &&
        typeof p.heldToyAt === 'number' &&
        nowMs >= p.heldToyAt &&
        nowMs - p.heldToyAt < 10_000
      ) {
        const toyFaceSign = st.walkAnim.facing === 'right' ? 1 : -1;
        if (p.heldToy === 'bubble_machine' && Math.random() < dtSec * 8.5) {
          this.particles.emitBubble(
            px + toyFaceSign * 22 * charScaleBase,
            py - 16 * charScaleBase,
            toyFaceSign
          );
        } else if (p.heldToy === 'sparkler' && Math.random() < dtSec * 16) {
          const sx = px + toyFaceSign * 22 * charScaleBase;
          const sy = py - 30 * charScaleBase;
          const ang = Math.random() * Math.PI * 2;
          const spd = 22 + Math.random() * 44;
          this.particles.emit({
            kind: 'sparkle',
            x: sx,
            y: sy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd + 8,
            gravity: 65,
            size: 1.8 + Math.random() * 1.4,
            endSize: 0.2,
            maxLife: 0.32 + Math.random() * 0.22,
            color: Math.random() > 0.35 ? 0xfef08a : 0xfb923c,
            alpha: 0.98,
          });
        }
      }

      st.pet.update(
        dtSec,
        px,
        py,
        st.walkAnim.facing,
        p.petKind ?? null,
        charScaleBase,
        this.timeSec
      );

      const bodyS = (p.compact ? 0.8 : 1) * charScaleBase * giantScale;
      const hatBump = p.hat && p.hat !== 'none' ? 16 : 3;
      const seedNum = (p.id.charCodeAt(0) || 0) * 0.37;
      const walkBobPx = isWalkingNow
        ? -Math.abs(Math.sin(this.timeSec * 13.5 + seedNum)) * 6.5
        : Math.sin(this.timeSec * 2.8 + seedNum) * 1.6;
      const walkTiltDeg = isWalkingNow
        ? Math.sin(this.timeSec * 13.5 + seedNum) * 11
        : Math.sin(this.timeSec * 2.2 + seedNum) * 3;
      this.overlayMap.set(p.id, {
        xPx: px + animOffsetX * charScaleBase,
        yPx: py + (dropOffsetY - pose.jumpHeight + animOffsetY) * charScaleBase,
        headOffsetPx: p.isDead ? 30 * bodyS : (40 + hatBump) * bodyS,
        footOffsetPx: 5 * charScaleBase,
        zIndex: 40 + Math.round(st.y),
        scale: giantScale,
        visible: true,
        isDead: p.isDead,
        facing: st.walkAnim.facing,
        isMoving: isWalkingNow,
        walkBobPx,
        walkTiltDeg,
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

    // 7. Step particle system & rising sky lanterns
    this.particles.update(dtSec);
    if (this.skyLanterns.length > 0) {
      for (let i = this.skyLanterns.length - 1; i >= 0; i--) {
        const l = this.skyLanterns[i];
        l.life += dtSec;
        if (l.life >= l.maxLife || l.y < -60) {
          this.lanternLayer.removeChild(l.g);
          l.g.destroy({ children: true });
          this.skyLanterns.splice(i, 1);
          continue;
        }
        const t = l.life / l.maxLife;
        l.y -= l.vy * dtSec;
        const swayX = Math.sin(l.life * l.swayFreq + l.phase) * l.swayAmp;
        const scale = 1.0 - t * 0.42;
        const fadeIn = Math.min(1, t * 8);
        const fadeOut = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
        l.g.position.set(l.x + swayX, l.y);
        l.g.scale.set(scale);
        l.g.rotation = Math.cos(l.life * l.swayFreq + l.phase) * 0.08;
        l.g.alpha = fadeIn * fadeOut;

        const flicker = 0.86 + Math.sin(l.life * 17 + l.phase) * 0.14;
        l.flame.scale.set(flicker, 0.9 + Math.cos(l.life * 21 + l.phase) * 0.16);
        l.glow.alpha = 0.78 + Math.sin(l.life * 8 + l.phase) * 0.22;

        l.sparkTimer -= dtSec;
        if (l.sparkTimer <= 0 && t < 0.75) {
          l.sparkTimer = 0.22 + Math.random() * 0.18;
          this.particles.emit({
            kind: 'sparkle',
            x: l.x + swayX + (Math.random() - 0.5) * 6 * scale,
            y: l.y + 11 * scale,
            vx: (Math.random() - 0.5) * 10,
            vy: 8 + Math.random() * 12,
            size: 2.0 * scale,
            endSize: 0.2,
            maxLife: 0.55 + Math.random() * 0.25,
            color: 0xfde047,
            alpha: 0.72 * fadeOut,
          });
        }
      }
    }

    // 7b. Smooth follow-camera + zoom tracking local player (enlarged open plaza only)
    const isCameraExpanded = isExpandedPlaza && (w > viewW + 8 || h > viewH + 8);
    const fitZoom = isCameraExpanded
      ? Math.max(0.3, Math.min(1, Math.min(viewW / Math.max(1, w), viewH / Math.max(1, h))))
      : 1;
    this.fitZoom = fitZoom;
    this.minZoom = fitZoom;
    if (isCameraExpanded !== this.isCameraExpanded) {
      this.isCameraExpanded = isCameraExpanded;
      this.app.canvas.style.touchAction = isCameraExpanded ? 'none' : 'manipulation';
      if (!isCameraExpanded) {
        this.activePointers.clear();
        this.pointerDownOrigin = null;
        this.suppressTapUntilIdle = false;
        this.pinchStartDist = 0;
        this.smoothedPinchDist = 0;
      }
    }

    const curMapId = snap.mapId ?? 'plaza';
    const meSt = this.playerStates.get(snap.currentUserId);
    if (isCameraExpanded && meSt) {
      this.targetZoom = this.clampZoom(this.targetZoom);
      const prevZoom = this.zoom;
      const isPinching = this.activePointers.size >= 2 && this.pinchStartDist > 8;
      if (!this.cameraSnapped || curMapId !== this.lastCameraMapId) {
        this.zoom = this.targetZoom;
      } else if (isPinching) {
        this.zoom =
          Math.abs(this.targetZoom - this.zoom) < 0.0005
            ? this.targetZoom
            : this.zoom + (this.targetZoom - this.zoom) * (1 - Math.exp(-dtSec * 24));
      } else {
        const zoomLerp = 1 - Math.exp(-dtSec * 12);
        this.zoom =
          Math.abs(this.targetZoom - this.zoom) < 0.001
            ? this.targetZoom
            : this.zoom + (this.targetZoom - this.zoom) * zoomLerp;
      }

      const scaledW = w * this.zoom;
      const scaledH = h * this.zoom;
      const targetCamX =
        scaledW <= viewW
          ? (scaledW - viewW) * 0.5
          : Math.max(0, Math.min(scaledW - viewW, (meSt.x / 100) * scaledW - viewW * 0.5));
      const targetCamY =
        scaledH <= viewH
          ? (scaledH - viewH) * 0.5
          : Math.max(0, Math.min(scaledH - viewH, (meSt.y / 100) * scaledH - viewH * 0.52));

      const zoomChanged = Math.abs(this.zoom - prevZoom) > 0.0002;
      if (!this.cameraSnapped || curMapId !== this.lastCameraMapId || isPinching || zoomChanged) {
        this.camX = targetCamX;
        this.camY = targetCamY;
        this.cameraSnapped = true;
      } else {
        const camLerp = 1 - Math.exp(-dtSec * 7.5);
        this.camX += (targetCamX - this.camX) * camLerp;
        this.camY += (targetCamY - this.camY) * camLerp;
      }
    } else {
      this.zoom = 1;
      this.targetZoom = 1;
      this.camX = 0;
      this.camY = 0;
      this.cameraSnapped = false;
    }
    this.lastCameraMapId = curMapId;
    const renderZoom = isCameraExpanded ? this.zoom : 1;
    const renderCamX = Math.round(this.camX * 100) / 100;
    const renderCamY = Math.round(this.camY * 100) / 100;
    this.worldContainer.scale.set(renderZoom);
    this.worldContainer.position.set(-renderCamX, -renderCamY);

    // 8. Push direct DOM transform coordinates projected into viewport pixels (zero React re-renders!)
    if (renderCamX !== 0 || renderCamY !== 0 || renderZoom !== 1 || isCameraExpanded) {
      for (const t of this.overlayMap.values()) {
        const sx = t.xPx * renderZoom - renderCamX;
        const sy = t.yPx * renderZoom - renderCamY;
        t.xPx = sx;
        t.yPx = sy;
        t.headOffsetPx *= renderZoom;
        t.footOffsetPx *= renderZoom;
        t.scale *= renderZoom;
        if (t.walkBobPx !== undefined) t.walkBobPx *= renderZoom;
        t.visible =
          sx >= -96 && sx <= viewW + 96 && sy >= -96 && sy <= viewH + 96;
      }
    }
    this.callbacks.onCameraFrame?.({
      camX: renderCamX,
      camY: renderCamY,
      worldW: w,
      worldH: h,
      viewW,
      viewH,
      zoom: renderZoom,
      minZoom: fitZoom,
      maxZoom: this.maxZoom,
      fitZoom,
      isExpanded: isCameraExpanded,
    });
    this.callbacks.onOverlayFrame?.(this.overlayMap);
  }

  public destroy(): void {
    this.destroyed = true;
    this.ready = false;
    this.skyLanterns = [];
    this.activePointers.clear();
    if (this.app) {
      const canvas = this.app.canvas;
      canvas.removeEventListener('pointerdown', this.handlePointerDown);
      canvas.removeEventListener('pointermove', this.handlePointerMove);
      canvas.removeEventListener('pointerup', this.handlePointerUp);
      canvas.removeEventListener('pointercancel', this.handlePointerCancel);
      canvas.removeEventListener('pointerleave', this.handlePointerLeave);
      canvas.removeEventListener('wheel', this.handleWheel);
      this.app.ticker.remove(this.tick);
      this.cat.destroy();
      this.dog.destroy();
      this.petBrawlG.destroy();
      this.kickFx.destroy();
      this.particles.destroy();
      this.lanternLayer.destroy({ children: true });
      this.app.destroy(true, { children: true });
      this.app = null;
    } else {
      // Destroy eagerly-allocated scene objects if unmounted before async init() finishes
      this.floorG.destroy({ children: true });
      this.chairsLayer.destroy({ children: true });
      this.tableG.destroy({ children: true });
      this.gardenFxG.destroy({ children: true });
      this.cat.destroy();
      this.dog.destroy();
      this.petBrawlG.destroy();
      this.propsLayer.destroy({ children: true });
      this.playersLayer.destroy({ children: true });
      this.kickFx.destroy();
      this.particles.destroy();
      this.lanternLayer.destroy({ children: true });
      this.worldContainer.destroy({ children: true });
    }
    this.chairEntities.clear();
    this.chairVisualPos.clear();
    this.propGraphics.clear();
    this.arcadeIconText = null;
    this.lastArcadeIcon = '';
    this.propStaticKey.clear();
    this.playerStates.clear();
    this.overlayMap.clear();
  }
}
