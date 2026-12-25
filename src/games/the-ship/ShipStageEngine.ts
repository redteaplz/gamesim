import 'pixi.js/unsafe-eval';
import { Application, CanvasSource, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { CrewmateRig } from '../../stage/pixi/drawCrewmate';
import type { CrewmateRigPose } from '../../stage/pixi/animations/types';
import {
  NEED_DEFS,
  SHIP_CLOSE_SENSE_RADIUS,
  SHIP_SLEEP_FOV_DEG,
  SHIP_SLEEP_VISION_RANGE,
  SHIP_VISION_FOV_DEG,
  SHIP_VISION_RANGE,
  WEAPON_DEFS,
  getDoorsForMode,
} from './shipMap';
import { computeAllNeeds } from './shipLogic';
import type {
  NeedId,
  ShipActorState,
  ShipDoor,
  ShipGameState,
  ShipInteractable,
  ShipPrivateState,
  ShipRoomDef,
  ShipRoomId,
  SearchSpotDef,
} from './types';
import {
  canCameraSee,
  canSee,
  computeVisibilityPolygon,
  dist2D,
  inCloseSense,
  interpolateActorPos,
} from './vision';

export interface ShipStageCallbacks {
  onClickFloor: (x: number, y: number) => void;
  onClickDoor: (door: ShipDoor) => void;
  onClickInteractable: (obj: ShipInteractable) => void;
  onClickSearchSpot: (spot: SearchSpotDef) => void;
  onClickActor: (actor: ShipActorState) => void;
  onInitError?: (msg: string) => void;
}

export interface ShipStageRenderInput {
  gameState: ShipGameState;
  privateState: ShipPrivateState | null;
  currentUserId: string;
  selectedTargetId: string | null;
  clockOffsetMs: number;
}

interface ActorVisual {
  container: Container;
  rig: CrewmateRig;
  weaponG: Graphics;
  weaponLabel: Text;
  ringG: Graphics;
  nameText: Text;
  bubbleText: Text;
  progressG: Graphics;
  flyG: Graphics;
  walkCycle: number;
  idlePhase: number;
}

interface RippleFx {
  x: number;
  y: number;
  startedAt: number;
  color: number;
  maxR: number;
  label?: string;
}

function makeBlankPose(
  moving: boolean,
  walkCycle: number,
  idleTime: number,
  lookX: number,
  lookY: number
): CrewmateRigPose {
  return {
    offsetX: 0,
    offsetY: moving ? -Math.abs(Math.sin(walkCycle)) * 3.5 : Math.sin(idleTime * 2.2) * 0.8,
    jumpHeight: moving ? Math.abs(Math.sin(walkCycle)) * 4 : 0,
    scaleX: 1,
    scaleY: 1,
    rotation: moving ? Math.sin(walkCycle) * 0.06 : 0,
    lookX,
    lookY,
    isSittingPosture: false,
    legMode: moving ? 'walking' : 'standing',
    walkCycle,
    idleTime,
    hatOffsetY: moving ? -Math.abs(Math.sin(walkCycle)) * 1.1 : 0,
    hatRotation: moving ? Math.sin(walkCycle) * 0.08 : 0,
    shadowAlpha: 0.28,
  };
}

export class ShipStageEngine {
  private readonly hostEl: HTMLElement;
  private readonly callbacks: ShipStageCallbacks;
  private app: Application | null = null;
  private destroyed = false;

  // Persistent layers (hot-swapped via setRoomScene without recreating WebGL context!)
  private readonly floorG = new Graphics();
  private readonly propsUnderLayer = new Container();
  private readonly doorsLayer = new Container();
  private readonly searchLayer = new Container();
  private readonly cameraConeG = new Graphics();
  private readonly actorsLayer = new Container();
  private readonly sightWallsLayer = new Container();
  private readonly visionMaskG = new Graphics();
  private readonly shadowCanvas = document.createElement('canvas');
  private readonly shadowCtx = this.shadowCanvas.getContext('2d');
  private shadowSource: CanvasSource | null = null;
  private shadowTexture: Texture | null = null;
  private shadowSprite: Sprite | null = null;
  private readonly rippleG = new Graphics();
  private readonly labelsLayer = new Container();

  private activeRoomId: ShipRoomId | null = null;
  private activeRoomDef: ShipRoomDef | null = null;
  private activeRoomsKey = '';
  private lastSizeKey = '';
  private width = 1;
  private height = 1;
  private timeSec = 0;

  private actorVisuals = new Map<string, ActorVisual>();
  private ripples: RippleFx[] = [];
  private seenEventIds = new Set<string>();
  private searchLabels = new Map<string, Text>();

  private latestInput: ShipStageRenderInput | null = null;

  constructor(hostEl: HTMLElement, callbacks: ShipStageCallbacks) {
    this.hostEl = hostEl;
    this.callbacks = callbacks;
    this.actorsLayer.sortableChildren = true;
    void this.init();
  }

  private async init(): Promise<void> {
    const errs: string[] = [];
    const tryInit = async (pref: 'webgl' | 'canvas'): Promise<Application | null> => {
      const candidate = new Application();
      try {
        await candidate.init({
          resizeTo: this.hostEl,
          backgroundAlpha: 1,
          backgroundColor: 0x0f172a,
          antialias: true,
          autoDensity: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          preference: pref,
        });
        return candidate;
      } catch (err) {
        errs.push(`${pref}: ${err instanceof Error ? err.message : String(err)}`);
        try {
          candidate.destroy(true, { children: true });
        } catch {
          // ignore
        }
        return null;
      }
    };

    const app = (await tryInit('webgl')) ?? (await tryInit('canvas'));
    if (!app) {
      if (!this.destroyed) {
        this.callbacks.onInitError?.(errs.join(' | ') || 'renderer unavailable');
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
    canvas.style.cursor = 'pointer';
    this.hostEl.appendChild(canvas);

    // Mount stage layers in strict top-down depth order
    app.stage.addChild(this.floorG);
    app.stage.addChild(this.cameraConeG);
    app.stage.addChild(this.propsUnderLayer);
    app.stage.addChild(this.doorsLayer);
    app.stage.addChild(this.searchLayer);
    app.stage.addChild(this.actorsLayer);
    app.stage.addChild(this.sightWallsLayer);
    this.shadowCanvas.width = 480;
    this.shadowCanvas.height = 300;
    this.shadowSource = new CanvasSource({ resource: this.shadowCanvas, autoDensity: false });
    this.shadowTexture = new Texture({ source: this.shadowSource });
    this.shadowSprite = new Sprite(this.shadowTexture);
    this.shadowSprite.eventMode = 'none';
    app.stage.addChild(this.shadowSprite);
    app.stage.addChild(this.visionMaskG);
    app.stage.addChild(this.rippleG);
    app.stage.addChild(this.labelsLayer);

    // Stage click hit handler (floor walk)
    app.stage.eventMode = 'static';
    app.stage.hitArea = {
      contains: () => true,
    };
    app.stage.on('pointerdown', (e) => {
      if (!this.latestInput || !this.activeRoomDef) return;
      const pos = e.global;
      const xPct = (pos.x / Math.max(1, this.width)) * 100;
      const yPct = (pos.y / Math.max(1, this.height)) * 100;
      this.handlePointerDown(xPct, yPct);
    });

    this.width = Math.max(1, this.hostEl.clientWidth || app.screen.width || 1);
    this.height = Math.max(1, this.hostEl.clientHeight || app.screen.height || 1);
    app.renderer.resize(this.width, this.height);

    app.ticker.add((ticker) => {
      const dt = Math.min(0.05, ticker.deltaMS / 1000);
      this.tick(dt);
    });

    // Replay queued snapshot immediately after init
    if (this.latestInput) {
      this.syncSceneFromInput(this.latestInput);
    }
  }

  public update(input: ShipStageRenderInput): void {
    this.latestInput = input;
    if (!this.app) return;
    this.syncSceneFromInput(input);
  }

  public destroy(): void {
    this.destroyed = true;
    try {
      this.shadowTexture?.destroy(true);
      this.shadowSource?.destroy();
    } catch {
      // ignore
    }
    this.shadowTexture = null;
    this.shadowSource = null;
    this.shadowSprite = null;
    if (this.app) {
      try {
        this.app.destroy(true, { children: true });
      } catch {
        // ignore
      }
      this.app = null;
    }
    this.actorVisuals.clear();
    this.searchLabels.clear();
  }

  private pxX(xPct: number): number {
    return (xPct / 100) * this.width;
  }

  private pxY(yPct: number): number {
    return (yPct / 100) * this.height;
  }

  private handlePointerDown(xPct: number, yPct: number): void {
    const input = this.latestInput;
    const room = this.activeRoomDef;
    if (!input || !room) return;
    const now = Date.now() + input.clockOffsetMs;
    const me = input.gameState.actors[input.currentUserId];

    // 1. Check actors first (if visible and alive and not self)
    if (me && me.alive && me.jailedUntil <= now) {
      const myPos = interpolateActorPos(me, now);
      const isSleeping = Boolean(me.interacting?.sleepVision);
      for (const actor of Object.values(input.gameState.actors)) {
        if (actor.id === me.id || !actor.alive || actor.r !== room.id) continue;
        const pos = interpolateActorPos(actor, now);
        const visible =
          canSee(room, myPos, myPos.dir, pos, { sleeping: isSleeping }) ||
          inCloseSense(myPos, pos, SHIP_CLOSE_SENSE_RADIUS);
        if (!visible) continue;
        if (dist2D(xPct, yPct, pos.x, pos.y) <= 7.5) {
          this.callbacks.onClickActor(actor);
          return;
        }
      }
    }

    // 2. Check doors
    const doors = getDoorsForMode(room, input.gameState.activeRooms);
    for (const door of doors) {
      if (dist2D(xPct, yPct, door.x, door.y) <= 9.5) {
        this.callbacks.onClickDoor(door);
        return;
      }
    }

    // 3. Check interactables
    for (const obj of room.interactables) {
      if (obj.needId && !input.gameState.activeNeeds.includes(obj.needId)) continue;
      if (dist2D(xPct, yPct, obj.x, obj.y) <= 8.5) {
        this.callbacks.onClickInteractable(obj);
        return;
      }
    }

    // 4. Check search spots
    for (const spot of room.searchSpots) {
      if (dist2D(xPct, yPct, spot.x, spot.y) <= 8.5) {
        this.callbacks.onClickSearchSpot(spot);
        return;
      }
    }

    // 5. Fallback: walk to floor coordinate
    this.callbacks.onClickFloor(xPct, yPct);
  }

  private syncSceneFromInput(input: ShipStageRenderInput): void {
    const me = input.gameState.actors[input.currentUserId];
    const roomId: ShipRoomId = me?.r || 'lounge';
    const room = this.activeRoomDef;
    const roomsKey = input.gameState.activeRooms.join(',');
    const sizeKey = `${Math.round(this.width)}x${Math.round(this.height)}`;

    if (
      !room ||
      this.activeRoomId !== roomId ||
      this.activeRoomsKey !== roomsKey ||
      this.lastSizeKey !== sizeKey
    ) {
      this.setRoomScene(roomId, input.gameState.activeRooms, input.gameState.activeNeeds);
    }

    // Record new scream / arrest sound cues as ripples if in same room
    for (const ev of input.gameState.events || []) {
      if (this.seenEventIds.has(ev.id)) continue;
      this.seenEventIds.add(ev.id);
      if (ev.roomId === roomId && (ev.kind === 'scream' || ev.kind === 'arrest')) {
        this.ripples.push({
          x: ev.x ?? 50,
          y: ev.y ?? 50,
          startedAt: this.timeSec,
          color: ev.kind === 'arrest' ? 0x3b82f6 : 0xf43f5e,
          maxR: Math.min(this.width, this.height) * 0.28,
          label: ev.kind === 'scream' ? '尖叫!' : '警報!',
        });
      }
    }
    if (this.seenEventIds.size > 64) {
      this.seenEventIds.clear();
      for (const ev of input.gameState.events || []) this.seenEventIds.add(ev.id);
    }
  }

  /**
   * Hot-swaps the active cruise ship room without destroying/recreating WebGL context.
   */
  public setRoomScene(
    roomId: ShipRoomId,
    activeRooms: ShipRoomId[],
    activeNeeds: NeedId[]
  ): void {
    const rooms = activeRooms;
    const def = this.lookupRoom(roomId);
    this.activeRoomId = roomId;
    this.activeRoomDef = def;
    this.activeRoomsKey = rooms.join(',');
    this.lastSizeKey = `${Math.round(this.width)}x${Math.round(this.height)}`;

    this.floorG.clear();
    this.cameraConeG.clear();
    this.propsUnderLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.doorsLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.searchLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.sightWallsLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.labelsLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.searchLabels.clear();

    const w = this.width;
    const h = this.height;

    // 1. Outer hull wall frame
    this.floorG.rect(0, 0, w, h).fill(def.wallColor);

    const bx = this.pxX(def.bounds.minX - 2.5);
    const by = this.pxY(def.bounds.minY - 3.5);
    const bw = this.pxX(def.bounds.maxX - def.bounds.minX + 5);
    const bh = this.pxY(def.bounds.maxY - def.bounds.minY + 7);
    this.floorG
      .roundRect(bx, by, bw, bh, 18)
      .fill(def.floorColor)
      .stroke({ color: 0x0f172a, width: 3, alpha: 0.35 });

    // Subtle deck planks / tile stripes
    const stripeCount = 10;
    const stripeH = bh / stripeCount;
    for (let i = 0; i < stripeCount; i += 2) {
      this.floorG
        .rect(bx + 2, by + i * stripeH, bw - 4, stripeH)
        .fill({ color: def.floorStripeColor, alpha: 0.45 });
    }

    // Room watermark name on floor
    const roomTitle = new Text({
      text: `${def.icon} ${def.name}`,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: Math.max(13, Math.round(Math.min(w, h) * 0.036)),
        fontWeight: '900',
        fill: 0x0f172a,
      },
    });
    roomTitle.anchor.set(0.5, 0.5);
    roomTitle.alpha = 0.16;
    roomTitle.position.set(w * 0.5, h * 0.5);
    this.propsUnderLayer.addChild(roomTitle);

    // 2. Obstacles split by blocksSight: low furniture under actors, tall partitions/curtains over base
    for (const ob of def.obstacles) {
      const ox = this.pxX(ob.x);
      const oy = this.pxY(ob.y);
      const ow = this.pxX(ob.w);
      const oh = this.pxY(ob.h);

      const g = new Graphics();
      if (ob.kind === 'pool') {
        g.roundRect(ox, oy, ow, oh, 16)
          .fill(0x0ea5e9)
          .stroke({ color: 0xe0f2fe, width: 5 });
        g.roundRect(ox + 10, oy + 10, ow - 20, oh - 20, 12).stroke({
          color: 0x7dd3fc,
          width: 2,
          alpha: 0.7,
        });
        this.propsUnderLayer.addChild(g);
      } else if (ob.kind === 'table') {
        g.roundRect(ox, oy + 5, ow, oh, 14).fill({ color: 0x0f172a, alpha: 0.18 });
        g.roundRect(ox, oy, ow, oh, 14)
          .fill(0x92400e)
          .stroke({ color: 0x451a03, width: 2.5 });
        g.roundRect(ox + 6, oy + 5, ow - 12, oh - 12, 10).fill(0xb45309);
        this.propsUnderLayer.addChild(g);
      } else if (ob.kind === 'bed') {
        g.roundRect(ox, oy, ow, oh, 10)
          .fill(0xf8fafc)
          .stroke({ color: 0x475569, width: 2 });
        g.roundRect(ox + 4, oy + 4, ow * 0.3, oh - 8, 6).fill(0xe2e8f0);
        g.roundRect(ox + ow * 0.36, oy + 3, ow * 0.6, oh - 6, 6).fill(0x8b5cf6);
        this.propsUnderLayer.addChild(g);
      } else if (ob.kind === 'glass') {
        g.roundRect(ox, oy, ow, oh, 4)
          .fill({ color: 0x7dd3fc, alpha: 0.42 })
          .stroke({ color: 0x0284c7, width: 2 });
        this.propsUnderLayer.addChild(g);
      } else if (ob.kind === 'curtain') {
        // Walk-through sight-blocking shower curtain!
        g.roundRect(ox, oy, ow, oh, 5)
          .fill({ color: 0x38bdf8, alpha: 0.85 })
          .stroke({ color: 0x0369a1, width: 2 });
        // Wavy curtain folds
        const folds = Math.max(4, Math.floor(ow / 18));
        for (let i = 1; i < folds; i++) {
          const fx = ox + (ow * i) / folds;
          g.moveTo(fx, oy).lineTo(fx, oy + oh).stroke({ color: 0xe0f2fe, width: 1.5, alpha: 0.65 });
        }
        this.sightWallsLayer.addChild(g);
      } else if (ob.kind === 'console') {
        g.roundRect(ox, oy + 4, ow, oh, 8).fill({ color: 0x0f172a, alpha: 0.35 });
        g.roundRect(ox, oy, ow, oh, 8)
          .fill(0x334155)
          .stroke({ color: 0x0f172a, width: 2.5 });
        g.circle(ox + ow * 0.25, oy + oh * 0.5, 4).fill(0x22c55e);
        g.circle(ox + ow * 0.5, oy + oh * 0.5, 4).fill(0xf59e0b);
        g.circle(ox + ow * 0.75, oy + oh * 0.5, 4).fill(0xef4444);
        this.sightWallsLayer.addChild(g);
      } else {
        // Partition screen / wall
        g.roundRect(ox, oy + 4, ow, oh, 6).fill({ color: 0x0f172a, alpha: 0.26 });
        g.roundRect(ox, oy, ow, oh, 6)
          .fill(ob.kind === 'wall' ? 0x334155 : 0x78350f)
          .stroke({ color: 0x0f172a, width: 2.2 });
        this.sightWallsLayer.addChild(g);
      }

      if (ob.label) {
        const lbl = new Text({
          text: ob.label,
          style: {
            fontFamily: 'system-ui, sans-serif',
            fontSize: 10,
            fontWeight: '800',
            fill: ob.kind === 'glass' ? 0x0c4a6e : 0xffffff,
          },
        });
        lbl.anchor.set(0.5, 0.5);
        lbl.position.set(ox + ow / 2, oy + oh / 2);
        lbl.alpha = ob.kind === 'curtain' ? 0.9 : 0.7;
        this.labelsLayer.addChild(lbl);
      }
    }

    // 3. Doors
    const doors = getDoorsForMode(def, rooms);
    for (const door of doors) {
      const dx = this.pxX(door.x);
      const dy = this.pxY(door.y);
      const isHoriz = door.side === 'top' || door.side === 'bottom';
      const dw = isHoriz ? Math.max(54, w * 0.13) : 24;
      const dh = isHoriz ? 24 : Math.max(54, h * 0.14);

      const g = new Graphics();
      g.roundRect(dx - dw / 2, dy - dh / 2, dw, dh, 8)
        .fill(0xfef3c7)
        .stroke({ color: 0xb45309, width: 2.5 });
      this.doorsLayer.addChild(g);

      const lbl = new Text({
        text: `🚪 ${door.label}`,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 10,
          fontWeight: '900',
          fill: 0x78350f,
          stroke: { color: 0xffffff, width: 3 },
        },
      });
      lbl.anchor.set(0.5, 0.5);
      const offY = door.side === 'top' ? 28 : door.side === 'bottom' ? -28 : 0;
      const offX = door.side === 'left' ? 46 : door.side === 'right' ? -46 : 0;
      lbl.position.set(dx + offX, dy + offY);
      this.labelsLayer.addChild(lbl);
    }

    // 4. Interactables (needs + wardrobe)
    for (const obj of def.interactables) {
      if (obj.needId && !activeNeeds.includes(obj.needId)) continue;
      const ix = this.pxX(obj.x);
      const iy = this.pxY(obj.y);
      const g = new Graphics();
      g.circle(ix, iy, 18)
        .fill(obj.kind === 'wardrobe' ? 0xfde68a : 0xffffff)
        .stroke({
          color: obj.kind === 'wardrobe' ? 0xd97706 : 0x0ea5e9,
          width: 2.5,
        });
      this.propsUnderLayer.addChild(g);

      const icon = new Text({
        text: obj.emoji,
        style: { fontSize: 18 },
      });
      icon.anchor.set(0.5, 0.5);
      icon.position.set(ix, iy);
      this.propsUnderLayer.addChild(icon);

      const lbl = new Text({
        text: obj.label,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 9.5,
          fontWeight: '800',
          fill: 0x1e293b,
          stroke: { color: 0xffffff, width: 3 },
        },
      });
      lbl.anchor.set(0.5, 0);
      lbl.position.set(ix, iy + 20);
      this.labelsLayer.addChild(lbl);
    }

    // 5. Search spots (weapons)
    for (const spot of def.searchSpots) {
      const sx = this.pxX(spot.x);
      const sy = this.pxY(spot.y);
      const g = new Graphics();
      g.roundRect(sx - 15, sy - 15, 30, 30, 8)
        .fill(0x1e293b)
        .stroke({ color: 0xfacc15, width: 2 });
      this.searchLayer.addChild(g);

      const txt = new Text({
        text: '🎁',
        style: { fontSize: 16 },
      });
      txt.anchor.set(0.5, 0.5);
      txt.position.set(sx, sy);
      this.searchLayer.addChild(txt);
      this.searchLabels.set(spot.id, txt);

      const lbl = new Text({
        text: spot.label,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 9.5,
          fontWeight: '800',
          fill: 0x713f12,
          stroke: { color: 0xffffff, width: 3 },
        },
      });
      lbl.anchor.set(0.5, 0);
      lbl.position.set(sx, sy + 18);
      this.labelsLayer.addChild(lbl);
    }

    // 6. Security camera mounts
    for (const cam of def.cameras) {
      const cx = this.pxX(cam.x);
      const cy = this.pxY(cam.y);
      const g = new Graphics();
      g.circle(cx, cy, 9)
        .fill(0x0f172a)
        .stroke({ color: 0xef4444, width: 2 });
      g.circle(cx, cy, 3.2).fill(0xef4444);
      this.labelsLayer.addChild(g);

      const lbl = new Text({
        text: '📹 監視器',
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 9,
          fontWeight: '900',
          fill: 0xb91c1c,
          stroke: { color: 0xffffff, width: 2.5 },
        },
      });
      lbl.anchor.set(0.5, 0);
      lbl.position.set(cx, cy + 12);
      this.labelsLayer.addChild(lbl);
    }
  }

  private lookupRoom(roomId: ShipRoomId): ShipRoomDef {
    return SHIP_ROOMS_LOOKUP[roomId] || SHIP_ROOMS_LOOKUP.lounge;
  }

  private ensureActorVisual(actor: ShipActorState): ActorVisual {
    let vis = this.actorVisuals.get(actor.id);
    if (vis) return vis;

    const container = new Container();
    const ringG = new Graphics();
    const rig = new CrewmateRig();
    const weaponG = new Graphics();
    const weaponLabel = new Text({ text: '', style: { fontSize: 18 } });
    weaponLabel.anchor.set(0.5, 0.5);
    const nameText = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 10.5,
        fontWeight: '900',
        fill: 0x0f172a,
        stroke: { color: 0xffffff, width: 3.2 },
      },
    });
    nameText.anchor.set(0.5, 1);
    const bubbleText = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 12,
        fontWeight: '900',
        fill: 0x0f172a,
        stroke: { color: 0xffffff, width: 3 },
      },
    });
    bubbleText.anchor.set(0.5, 1);
    const progressG = new Graphics();
    const flyG = new Graphics();

    container.addChild(ringG);
    container.addChild(rig.root);
    container.addChild(weaponG);
    container.addChild(weaponLabel);
    container.addChild(flyG);
    container.addChild(progressG);
    container.addChild(nameText);
    container.addChild(bubbleText);
    this.actorsLayer.addChild(container);

    vis = {
      container,
      rig,
      weaponG,
      weaponLabel,
      ringG,
      nameText,
      bubbleText,
      progressG,
      flyG,
      walkCycle: 0,
      idlePhase: Math.random() * Math.PI * 2,
    };
    this.actorVisuals.set(actor.id, vis);
    return vis;
  }

  private tick(dt: number): void {
    this.timeSec += dt;
    const app = this.app;
    if (!app) return;

    const hw = Math.max(1, this.hostEl.clientWidth || this.width);
    const hh = Math.max(1, this.hostEl.clientHeight || this.height);
    if (Math.abs(hw - this.width) > 1 || Math.abs(hh - this.height) > 1) {
      this.width = hw;
      this.height = hh;
      app.renderer.resize(hw, hh);
      if (this.latestInput) {
        this.syncSceneFromInput(this.latestInput);
      }
    }

    const input = this.latestInput;
    const room = this.activeRoomDef;
    if (!input || !room) return;

    const now = Date.now() + input.clockOffsetMs;
    const state = input.gameState;
    const priv = input.privateState;
    const me = state.actors[input.currentUserId];
    if (!me) return;

    const myPos = interpolateActorPos(me, now);
    const isSleeping = Boolean(me.interacting?.sleepVision);
    const fovDeg = isSleeping ? SHIP_SLEEP_FOV_DEG : SHIP_VISION_FOV_DEG;
    const range = isSleeping ? SHIP_SLEEP_VISION_RANGE : SHIP_VISION_RANGE;

    // 1. Update search spot icon readiness
    for (const spot of room.searchSpots) {
      const slot = state.searchSlots[spot.id];
      const txt = this.searchLabels.get(spot.id);
      if (!txt) continue;
      if (!slot || slot.availableAt > now) {
        txt.text = '⏳';
        txt.alpha = 0.45;
      } else {
        txt.text = WEAPON_DEFS[slot.weaponId]?.emoji || '🎁';
        txt.alpha = 1;
      }
    }

    // 2. Draw security camera cones (respecting blocksSight!)
    this.cameraConeG.clear();
    for (const cam of room.cameras) {
      const poly = computeVisibilityPolygon(
        room,
        { x: cam.x, y: cam.y },
        cam.dirRad,
        cam.fovDeg,
        cam.range,
        36
      );
      if (poly.length >= 3) {
        const flat: number[] = [];
        for (const p of poly) flat.push(this.pxX(p.x), this.pxY(p.y));
        const pulse = 0.08 + Math.sin(this.timeSec * 3.5) * 0.03;
        this.cameraConeG
          .poly(flat)
          .fill({ color: 0xef4444, alpha: pulse })
          .stroke({ color: 0xef4444, width: 1.5, alpha: 0.35 });
      }
    }

    // 3. Draw Vision Cone Shadow Overlay via artifact-free offscreen Canvas2D destination-out mask
    this.visionMaskG.clear();
    const sCtx = this.shadowCtx;
    const sSprite = this.shadowSprite;
    const sSource = this.shadowSource;
    if (sCtx && sSprite && sSource) {
      const cw = this.shadowCanvas.width;
      const ch = this.shadowCanvas.height;
      const sx = cw / Math.max(1, this.width);
      const sy = ch / Math.max(1, this.height);
      sSprite.width = this.width;
      sSprite.height = this.height;

      sCtx.save();
      sCtx.globalCompositeOperation = 'source-over';
      sCtx.clearRect(0, 0, cw, ch);
      sCtx.fillStyle = me.alive
        ? `rgba(2, 6, 23, ${isSleeping ? 0.72 : 0.48})`
        : 'rgba(2, 6, 23, 0.62)';
      sCtx.fillRect(0, 0, cw, ch);

      if (me.alive) {
        const poly = computeVisibilityPolygon(
          room,
          { x: myPos.x, y: myPos.y },
          myPos.dir,
          fovDeg,
          range,
          52
        );
        sCtx.globalCompositeOperation = 'destination-out';

        if (poly.length >= 3) {
          sCtx.beginPath();
          sCtx.moveTo((poly[0].x / 100) * cw, (poly[0].y / 100) * ch);
          for (let i = 1; i < poly.length; i++) {
            sCtx.lineTo((poly[i].x / 100) * cw, (poly[i].y / 100) * ch);
          }
          sCtx.closePath();
          sCtx.fillStyle = '#000';
          sCtx.fill();

          // Subtle golden edge along the vision fan
          const flat: number[] = [];
          for (const p of poly) flat.push(this.pxX(p.x), this.pxY(p.y));
          this.visionMaskG
            .poly(flat)
            .stroke({ color: 0xfef08a, width: 1.5, alpha: isSleeping ? 0.16 : 0.3 });
        }

        // Soft feathered close-sense personal halo around character
        const hx = (myPos.x / 100) * cw;
        const hy = (myPos.y / 100) * ch;
        const hr = Math.max(24, (SHIP_CLOSE_SENSE_RADIUS / 100) * Math.min(this.width, this.height)) * Math.max(sx, sy);
        const grad = sCtx.createRadialGradient(hx, hy, hr * 0.62, hx, hy, hr * 1.12);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        sCtx.fillStyle = grad;
        sCtx.beginPath();
        sCtx.arc(hx, hy, hr * 1.12, 0, Math.PI * 2);
        sCtx.fill();
      }
      sCtx.restore();
      sSource.update();
    }

    // 4. Update actors (hide actors outside cone / behind partitions!)
    const activeIds = new Set<string>();
    const baseScale = Math.max(0.68, Math.min(0.95, Math.min(this.width, this.height) / 560));

    for (const actor of Object.values(state.actors)) {
      if (actor.r !== room.id) continue;
      activeIds.add(actor.id);
      const vis = this.ensureActorVisual(actor);
      const isMe = actor.id === me.id;
      const pos = interpolateActorPos(actor, now);

      const visibleToMe =
        isMe ||
        (actor.alive &&
          canSee(room, myPos, myPos.dir, pos, { sleeping: isSleeping }));
      const closeBehind =
        !isMe &&
        actor.alive &&
        !visibleToMe &&
        inCloseSense(myPos, pos, SHIP_CLOSE_SENSE_RADIUS);

      // Show footstep ripple for invisible nearby actors!
      if (closeBehind && pos.moving && Math.random() < dt * 2.5) {
        this.ripples.push({
          x: pos.x,
          y: pos.y,
          startedAt: this.timeSec,
          color: 0xf8fafc,
          maxR: 28,
        });
      }

      if (!visibleToMe && !isMe) {
        vis.container.visible = false;
        continue;
      }

      vis.container.visible = true;
      const px = this.pxX(pos.x);
      const py = this.pxY(pos.y);
      vis.container.position.set(px, py);
      vis.container.zIndex = py;

      const facingRight = Math.cos(pos.dir) >= -0.05;
      vis.rig.syncAppearance(actor.color, actor.id, actor.hat, false);
      if (pos.moving) vis.walkCycle += dt * 11;
      vis.idlePhase += dt;

      const isProtected = actor.protectedUntil > now || actor.doorProtectedUntil > now;
      vis.container.alpha = !actor.alive
        ? 0.45
        : isProtected
          ? 0.65 + Math.sin(this.timeSec * 16) * 0.25
          : 1;

      const pose = makeBlankPose(
        pos.moving,
        vis.walkCycle,
        vis.idlePhase,
        Math.cos(pos.dir),
        Math.sin(pos.dir)
      );
      vis.rig.applyPose(pose, dt, baseScale, {
        timeSec: this.timeSec,
        compact: false,
        facing: facingRight ? 'right' : 'left',
        dancing: false,
        drinking: actor.interacting?.needId === 'thirst',
        drinkProgress: 0.5,
        unwrapping: false,
        unwrapProgress: 0,
        dropOffsetY: 0,
        dropSquashX: 1,
        dropSquashY: 1,
        giantScale: 1,
        isGlowing: isMe,
        isDead: !actor.alive,
        activeGiftEffect: null,
        isOffline: false,
      });

      // Selection / quarry / self / jail ring
      vis.ringG.clear();
      if (isMe) {
        vis.ringG.ellipse(0, 2, 18 * baseScale, 9 * baseScale).stroke({
          color: 0x38bdf8,
          width: 2.5,
        });
      } else if (input.selectedTargetId === actor.id) {
        vis.ringG.ellipse(0, 2, 20 * baseScale, 10 * baseScale).stroke({
          color: 0xf43f5e,
          width: 2.8,
        });
      } else if (actor.jailedUntil > now) {
        vis.ringG.ellipse(0, 2, 20 * baseScale, 10 * baseScale).stroke({
          color: 0xf59e0b,
          width: 2.4,
        });
      }

      // Weapon reveal ONLY during pending attack windup/expose
      vis.weaponG.clear();
      if (actor.pendingAttack && now <= actor.pendingAttack.exposedUntil) {
        const wDef = WEAPON_DEFS[actor.pendingAttack.weaponId];
        const wx = Math.cos(actor.pendingAttack.dirRad) * 26 * baseScale;
        const wy = Math.sin(actor.pendingAttack.dirRad) * 18 * baseScale - 14 * baseScale;
        vis.weaponG
          .circle(wx, wy, 12 * baseScale)
          .fill({ color: wDef.color, alpha: 0.35 })
          .stroke({ color: 0xef4444, width: 2 });
        vis.weaponLabel.text = wDef.emoji;
        vis.weaponLabel.position.set(wx, wy);
        vis.weaponLabel.visible = true;
      } else {
        vis.weaponLabel.visible = false;
      }

      // Cast progress bar (needs / disguise)
      vis.progressG.clear();
      if (actor.interacting) {
        const total = Math.max(1, actor.interacting.completesAt - actor.interacting.startedAt);
        const pct = Math.max(0, Math.min(1, (now - actor.interacting.startedAt) / total));
        const bw = 34 * baseScale;
        vis.progressG
          .roundRect(-bw / 2, -58 * baseScale, bw, 6, 3)
          .fill({ color: 0x0f172a, alpha: 0.65 });
        vis.progressG
          .roundRect(-bw / 2 + 1, -58 * baseScale + 1, (bw - 2) * pct, 4, 2)
          .fill(actor.interacting.kind === 'wardrobe' ? 0xf59e0b : 0x22c55e);
      }

      // Name visibility rule: ONLY me, jailed prisoners, or bilaterally known via social greet (matching disguiseVersion!)
      const isKnown =
        isMe ||
        actor.jailedUntil > now ||
        Boolean(priv?.knownPlayers?.[actor.id] === actor.disguiseVersion);
      vis.nameText.text = isKnown ? actor.name : '？？？';
      vis.nameText.style.fill =
        actor.jailedUntil > now ? 0xb45309 : isMe ? 0x0369a1 : 0x0f172a;
      vis.nameText.position.set(0, -45 * baseScale);

      // Bubbles: social wave, low-need tells, stink flies
      const needs = computeAllNeeds(actor, now, state.activeNeeds);
      vis.flyG.clear();
      if (state.activeNeeds.includes('hygiene') && needs.hygiene <= 28) {
        for (let i = 0; i < 3; i++) {
          const a = this.timeSec * 3.8 + (i * Math.PI * 2) / 3;
          const fx = Math.cos(a) * 18 * baseScale;
          const fy = -22 * baseScale + Math.sin(a * 1.7) * 9 * baseScale;
          vis.flyG.circle(fx, fy, 2.2).fill(0x1e293b);
        }
      }

      if (actor.socialWave && now - actor.socialWave.at < 1500) {
        vis.bubbleText.text = actor.socialWave.text;
        vis.bubbleText.position.set(0, -60 * baseScale);
        vis.bubbleText.visible = true;
      } else {
        const criticalNeed = (Object.entries(needs) as Array<[NeedId, number]>).find(
          ([id, v]) => state.activeNeeds.includes(id) && v < NEED_DEFS[id].criticalThreshold
        );
        if (criticalNeed) {
          vis.bubbleText.text = NEED_DEFS[criticalNeed[0]].emoji;
          vis.bubbleText.position.set(0, -60 * baseScale + Math.sin(this.timeSec * 5) * 2);
          vis.bubbleText.visible = true;
        } else {
          vis.bubbleText.visible = false;
        }
      }

      // Highlight camera check status silently for room debugging visuals if needed
      void canCameraSee;
    }

    // Remove visuals for actors who left this room
    for (const [id, vis] of this.actorVisuals.entries()) {
      if (!activeIds.has(id)) {
        vis.container.visible = false;
      }
    }

    // 5. Render sound wave ripples (out-of-sight footsteps / screams / arrest alarm)
    this.rippleG.clear();
    this.ripples = this.ripples.filter((r) => {
      const age = this.timeSec - r.startedAt;
      if (age > 1.2) return false;
      const t = age / 1.2;
      const rad = 10 + t * r.maxR;
      this.rippleG
        .circle(this.pxX(r.x), this.pxY(r.y), rad)
        .stroke({ color: r.color, width: 3 * (1 - t), alpha: (1 - t) * 0.8 });
      return true;
    });
  }
}

// Re-export room lookup table reference cleanly
import { SHIP_ROOMS as SHIP_ROOMS_LOOKUP } from './shipMap';
