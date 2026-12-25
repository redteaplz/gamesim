import type { PlayerState } from '../../platform/types';
import { SUIT_COLOR_OPTIONS } from '../../platform/utils';
import {
  ALL_NEED_IDS,
  COMPACT_NEED_IDS,
  NEED_DEFS,
  resolveShipMapMode,
  SHIP_ATTACK_DISGUISE_LOCK_MS,
  SHIP_DISGUISE_CAST_MS,
  SHIP_DOOR_PROTECT_MS,
  SHIP_ECONOMY,
  SHIP_INTERACT_RANGE,
  SHIP_JAIL_MS,
  SHIP_MAX_WEAPONS,
  SHIP_PROTECT_MS,
  SHIP_RESPAWN_MS,
  SHIP_ROOMS,
  SHIP_SEARCH_RANGE,
  SHIP_SEARCH_RESPAWN_MS,
  SHIP_SELF_DEFENSE_WINDOW_MS,
  SHIP_SLOW_MULT,
  SHIP_SOCIAL_ATTACK_LOCK_MS,
  SHIP_SOCIAL_COOLDOWN_MS,
  SHIP_SOCIAL_RANGE,
  SHIP_WALK_SPEED,
  WEAPON_DEFS,
  getActiveRooms,
  getDoorsForMode,
} from './shipMap';
import type {
  NeedBaseline,
  NeedId,
  ShipActionPayload,
  ShipActorState,
  ShipGameState,
  ShipPrivateNotice,
  ShipPrivateState,
  ShipPublicEvent,
  ShipRoomId,
  ShipSettings,
  ShipWorldSearchSlot,
} from './types';
import {
  canCameraSee,
  canSee,
  dist2D,
  interpolateActorPos,
  resolveDirectTarget,
} from './vision';

function makeEventId(prefix: string, now: number): string {
  return `${prefix}_${now}_${Math.floor(Math.random() * 10000)}`;
}

function pushEvent(
  state: ShipGameState,
  event: Omit<ShipPublicEvent, 'id' | 'at'>,
  now: number
): void {
  const next: ShipPublicEvent = {
    ...event,
    id: makeEventId(event.kind, now),
    at: now,
  };
  state.events = [...(state.events || []), next].slice(-8);
}

function setNotice(
  priv: ShipPrivateState | undefined,
  text: string,
  tone: ShipPrivateNotice['tone'],
  now: number
): void {
  if (!priv) return;
  priv.notice = {
    id: makeEventId('n', now),
    text,
    tone,
    at: now,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function computeNeedValue(
  needId: NeedId,
  baseline: NeedBaseline | undefined,
  now: number,
  activeNeeds: NeedId[]
): number {
  if (!activeNeeds.includes(needId)) return 100;
  if (!baseline) return 100;
  const def = NEED_DEFS[needId];
  const elapsedMin = Math.max(0, (now - baseline.updatedAt) / 60_000);
  return Math.max(0, Math.min(100, baseline.value - elapsedMin * def.decayPerMin));
}

export function computeAllNeeds(
  actor: Pick<ShipActorState, 'needs'>,
  now: number,
  activeNeeds: NeedId[]
): Record<NeedId, number> {
  const out = {} as Record<NeedId, number>;
  for (const id of ALL_NEED_IDS) {
    out[id] = computeNeedValue(id, actor.needs?.[id], now, activeNeeds);
  }
  return out;
}

function snapshotNeedsAt(actor: ShipActorState, now: number, activeNeeds: NeedId[]): void {
  const cur = computeAllNeeds(actor, now, activeNeeds);
  for (const id of ALL_NEED_IDS) {
    actor.needs[id] = {
      value: Math.round(cur[id] * 10) / 10,
      updatedAt: now,
    };
  }
}

export function getActorMoveSpeed(
  actor: ShipActorState,
  now: number,
  activeNeeds: NeedId[]
): number {
  if (actor.stunnedUntil > now) return 0;
  let speed = SHIP_WALK_SPEED;
  if (actor.slowedUntil > now) speed *= 0.65;
  const needs = computeAllNeeds(actor, now, activeNeeds);
  if (
    (activeNeeds.includes('hunger') && needs.hunger <= 20) ||
    (activeNeeds.includes('energy') && needs.energy <= 20) ||
    (activeNeeds.includes('bladder') && needs.bladder <= 20)
  ) {
    speed *= SHIP_SLOW_MULT;
  }
  return speed;
}

function syncActorPosAt(actor: ShipActorState, now: number): void {
  if (!actor.wp) return;
  const p = interpolateActorPos(actor, now);
  actor.x = Math.round(p.x * 10) / 10;
  actor.y = Math.round(p.y * 10) / 10;
  actor.dir = p.dir;
  if (!p.moving) {
    actor.wp = null;
  }
}

// ---------- Single Closed-Loop Target Ring ----------

export function buildTargetRing(playerIds: string[]): string[] {
  return shuffle(playerIds);
}

/** Returns quarryId for each active player in the ring */
export function getRingQuarryMap(ring: string[]): Record<string, string | null> {
  const map: Record<string, string | null> = {};
  if (ring.length === 0) return map;
  if (ring.length === 1) {
    map[ring[0]] = null;
    return map;
  }
  for (let i = 0; i < ring.length; i++) {
    map[ring[i]] = ring[(i + 1) % ring.length];
  }
  return map;
}

export function getHunterOf(ring: string[], targetId: string): string | null {
  if (ring.length < 2) return null;
  const idx = ring.indexOf(targetId);
  if (idx === -1) return null;
  return ring[(idx - 1 + ring.length) % ring.length];
}

export function removeFromRing(ring: string[], playerId: string): string[] {
  return ring.filter((id) => id !== playerId);
}

export function insertIntoRing(
  ring: string[],
  playerId: string,
  excludeAfterId?: string | null
): string[] {
  const cleaned = ring.filter((id) => id !== playerId);
  if (cleaned.length <= 1) {
    return [...cleaned, playerId];
  }
  const candidates: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    // Inserting at index (i + 1) places playerId right AFTER cleaned[i]
    if (excludeAfterId && cleaned[i] === excludeAfterId) continue;
    candidates.push(i + 1);
  }
  const insertAt =
    candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : Math.floor(Math.random() * cleaned.length);
  const next = [...cleaned];
  next.splice(insertAt, 0, playerId);
  return next;
}

function syncQuarryAssignments(
  state: ShipGameState,
  privateStates: Record<string, ShipPrivateState>,
  now: number,
  reason: 'initial' | 'reassign'
): void {
  const ring = state.ringOrder || [];
  const quarryMap = getRingQuarryMap(ring);

  for (const [uid, priv] of Object.entries(privateStates)) {
    const actor = state.actors[uid];
    if (!actor || !actor.alive) continue;
    const nextQuarryId = quarryMap[uid] ?? null;
    if (nextQuarryId !== priv.quarryId) {
      priv.quarryId = nextQuarryId;
      if (nextQuarryId && state.actors[nextQuarryId]) {
        const q = state.actors[nextQuarryId];
        // Initial card shows name + initial disguise; reassigned card shows latest snapshot too
        priv.quarryIntel = {
          quarryId: q.id,
          quarryName: q.name,
          lastColor: q.color,
          lastHat: q.hat,
          lastRoom: q.r,
          lastSeenAt: now,
          via: 'initial',
        };
        if (reason === 'reassign') {
          setNotice(priv, `🎯 新目標指派：「${q.name}」`, 'info', now);
        }
      } else {
        priv.quarryIntel = null;
      }
    }
  }
}

// ---------- Game Initialization ----------

export function createInitialShipGame(
  players: PlayerState[],
  settings: ShipSettings,
  now: number
): { state: ShipGameState; privateStates: Record<string, ShipPrivateState> } {
  const activePlayers = players.filter((p) => p.online !== false || p.isBot);
  const mapMode = resolveShipMapMode(settings.mapMode, activePlayers.length);
  const activeRoomDefs = getActiveRooms(mapMode);
  const activeRoomIds = activeRoomDefs.map((r) => r.id);
  const activeNeeds = mapMode === '5' ? COMPACT_NEED_IDS : ALL_NEED_IDS;

  const colorPool = shuffle(SUIT_COLOR_OPTIONS.map((c) => c.id));
  const actors: Record<string, ShipActorState> = {};
  const privateStates: Record<string, ShipPrivateState> = {};

  activePlayers.forEach((p, idx) => {
    const spawnRoomId: ShipRoomId = activeRoomIds[idx % activeRoomIds.length];
    const room = SHIP_ROOMS[spawnRoomId];
    const spawnPt = room.spawnPoints[idx % room.spawnPoints.length] || { x: 50, y: 50 };
    const color =
      p.color && SUIT_COLOR_OPTIONS.some((c) => c.id === p.color)
        ? p.color
        : colorPool[idx % colorPool.length];
    const needs = {} as Record<NeedId, NeedBaseline>;
    for (const id of ALL_NEED_IDS) {
      needs[id] = {
        value: activeNeeds.includes(id) ? 75 + Math.floor(Math.random() * 20) : 100,
        updatedAt: now,
      };
    }

    actors[p.id] = {
      id: p.id,
      name: p.name,
      isBot: Boolean(p.isBot),
      color,
      hat: p.hat ?? null,
      disguiseVersion: 1,
      r: spawnRoomId,
      x: spawnPt.x,
      y: spawnPt.y,
      dir: Math.PI / 2,
      wp: null,
      alive: true,
      jailedUntil: 0,
      respawnAt: 0,
      protectedUntil: now + SHIP_PROTECT_MS,
      doorProtectedUntil: 0,
      stunnedUntil: 0,
      slowedUntil: 0,
      money: SHIP_ECONOMY.initialMoney,
      kills: 0,
      arrests: 0,
      deaths: 0,
      attackCooldownUntil: 0,
      lastAttackAt: 0,
      pendingAttack: null,
      interacting: null,
      socialWave: null,
      weaponCount: 0,
      needs,
    };

    privateStates[p.id] = {
      uid: p.id,
      quarryId: null,
      quarryIntel: null,
      knownPlayers: {},
      weapons: [],
      activeWeaponIdx: 0,
      socialCooldownUntil: 0,
      notice: {
        id: makeEventId('start', now),
        text: '🚢 遊戲開始！先搜尋武器並確認你的目標卡',
        tone: 'info',
        at: now,
      },
    };
  });

  const searchSlots: Record<string, ShipWorldSearchSlot> = {};
  for (const room of activeRoomDefs) {
    for (const spot of room.searchSpots) {
      const pick =
        spot.weaponPool[Math.floor(Math.random() * spot.weaponPool.length)];
      searchSlots[spot.id] = {
        spotId: spot.id,
        roomId: room.id,
        weaponId: pick,
        availableAt: 0,
      };
    }
  }

  const ringOrder = buildTargetRing(activePlayers.map((p) => p.id));
  const durationMin = settings.durationMin || 6;

  const state: ShipGameState = {
    phase: 'playing',
    mapMode,
    activeRooms: activeRoomIds,
    activeNeeds,
    witnessMode: settings.witnessMode || 'camera+witness',
    targetMoney: settings.targetMoney || 5000,
    durationMin,
    startedAt: now,
    endsAt: now + durationMin * 60_000,
    winnerId: null,
    winReason: null,
    actors,
    searchSlots,
    events: [
      {
        id: makeEventId('info', now),
        roomId: 'lounge',
        text: `🚢 郵輪啟航！（${mapMode} 房模式，目標 $${(settings.targetMoney || 5000).toLocaleString()}）`,
        kind: 'info',
        at: now,
      },
    ],
    ringOrder,
    updatedAt: now,
  };

  syncQuarryAssignments(state, privateStates, now, 'initial');
  return { state, privateStates };
}

// ---------- Arrest / Kill / Ring Helpers ----------

function checkWinConditions(state: ShipGameState, now: number): boolean {
  if (state.phase === 'finished') return true;
  const list = Object.values(state.actors);
  if (list.length === 0) return false;

  const moneyWinner = list
    .filter((a) => a.money >= state.targetMoney)
    .sort((a, b) => b.money - a.money)[0];
  if (moneyWinner) {
    state.phase = 'finished';
    state.winnerId = moneyWinner.id;
    state.winReason = 'money';
    pushEvent(
      state,
      {
        roomId: moneyWinner.r,
        text: `🏆 ${moneyWinner.name} 率先達成 $${state.targetMoney.toLocaleString()} 奪冠！`,
        kind: 'win',
      },
      now
    );
    return true;
  }

  if (now >= state.endsAt) {
    const sorted = [...list].sort((a, b) => {
      if (b.money !== a.money) return b.money - a.money;
      if (b.kills !== a.kills) return b.kills - a.kills;
      return a.arrests - b.arrests;
    });
    state.phase = 'finished';
    state.winnerId = sorted[0].id;
    state.winReason = 'time';
    pushEvent(
      state,
      {
        roomId: sorted[0].r,
        text: `⏰ 時間到！${sorted[0].name} 以 $${sorted[0].money.toLocaleString()} 奪冠！`,
        kind: 'win',
      },
      now
    );
    return true;
  }

  return false;
}

function arrestActor(
  state: ShipGameState,
  privateStates: Record<string, ShipPrivateState>,
  actor: ShipActorState,
  reason: string,
  now: number
): void {
  const securityRoom = SHIP_ROOMS.security;
  const jailSpot = securityRoom.jailSpot || { x: 76, y: 40 };
  snapshotNeedsAt(actor, now, state.activeNeeds);
  actor.r = 'security';
  actor.x = jailSpot.x;
  actor.y = jailSpot.y;
  actor.dir = Math.PI;
  actor.wp = null;
  actor.pendingAttack = null;
  actor.interacting = null;
  actor.jailedUntil = now + SHIP_JAIL_MS;
  actor.money = Math.max(0, actor.money - SHIP_ECONOMY.arrestFine);
  actor.arrests += 1;
  actor.weaponCount = 0;

  const priv = privateStates[actor.id];
  if (priv) {
    priv.weapons = [];
    priv.activeWeaponIdx = 0;
    setNotice(
      priv,
      `🚨 ${reason}！罰款 -$${SHIP_ECONOMY.arrestFine} 並關押 ${Math.round(SHIP_JAIL_MS / 1000)} 秒`,
      'danger',
      now
    );
  }

  pushEvent(
    state,
    {
      roomId: 'security',
      text: `🚨 ${actor.name} 因「${reason}」被保全逮捕收押！`,
      kind: 'arrest',
      x: jailSpot.x,
      y: jailSpot.y,
    },
    now
  );
}

function killActor(
  state: ShipGameState,
  privateStates: Record<string, ShipPrivateState>,
  victim: ShipActorState,
  killer: ShipActorState,
  now: number
): void {
  snapshotNeedsAt(victim, now, state.activeNeeds);
  victim.alive = false;
  victim.wp = null;
  victim.pendingAttack = null;
  victim.interacting = null;
  victim.respawnAt = now + SHIP_RESPAWN_MS;
  victim.money = Math.max(0, victim.money - SHIP_ECONOMY.deathLoss);
  victim.deaths += 1;
  victim.weaponCount = 0;

  const victimPriv = privateStates[victim.id];
  const killerPriv = privateStates[killer.id];
  const knowsKiller =
    Boolean(victimPriv?.knownPlayers?.[killer.id] === killer.disguiseVersion) ||
    killer.jailedUntil > now;

  if (victimPriv) {
    victimPriv.weapons = [];
    victimPriv.activeWeaponIdx = 0;
    victimPriv.lastKilledBy = killer.id;
    victimPriv.lastKilledByUnknown = !knowsKiller;
    setNotice(
      victimPriv,
      knowsKiller
        ? `💀 你被「${killer.name}」幹掉了！（-$${SHIP_ECONOMY.deathLoss}）`
        : `💀 你被神秘刺客幹掉了！（-$${SHIP_ECONOMY.deathLoss}）`,
      'danger',
      now
    );
  }

  // Update target ring for ANY death so nobody is stuck hunting a dead player
  const prevRing = state.ringOrder || [];
  state.ringOrder = removeFromRing(prevRing, victim.id);
  syncQuarryAssignments(state, privateStates, now, 'reassign');

  if (killerPriv && killerPriv.quarryId === victim.id) {
    // Already reassigned above; safe guard unused branch
  }
}

function resolvePendingAttack(
  state: ShipGameState,
  privateStates: Record<string, ShipPrivateState>,
  attacker: ShipActorState,
  now: number
): boolean {
  const pending = attacker.pendingAttack;
  if (!pending || now < pending.resolvesAt) return false;

  attacker.pendingAttack = null;
  if (!attacker.alive || attacker.jailedUntil > now) return true;

  syncActorPosAt(attacker, now);
  const room = SHIP_ROOMS[attacker.r];
  const weapon = WEAPON_DEFS[pending.weaponId];
  const attackerPriv = privateStates[attacker.id];

  // Find closest valid living target within weapon range and LOS
  let victim: ShipActorState | null = null;
  let bestDist = Infinity;

  const candidates = Object.values(state.actors).filter(
    (a) =>
      a.id !== attacker.id &&
      a.alive &&
      a.jailedUntil <= now &&
      a.r === attacker.r &&
      a.protectedUntil <= now &&
      a.doorProtectedUntil <= now
  );

  for (const c of candidates) {
    syncActorPosAt(c, now);
    const d = dist2D(attacker.x, attacker.y, c.x, c.y);
    if (d > weapon.range + 1.5) continue;
    // Prefer explicitly targeted player if in range
    const weighted = pending.targetId && c.id === pending.targetId ? d * 0.4 : d;
    if (weighted < bestDist) {
      bestDist = weighted;
      victim = c;
    }
  }

  // Empty swing: no alarm, just cooldown
  if (!victim) {
    setNotice(attackerPriv, `揮空了！`, 'info', now);
    return true;
  }

  const victimWasBusy = Boolean(victim.interacting);
  const wasMyQuarry = attackerPriv?.quarryId === victim.id;
  const victimIsMyHunter =
    getHunterOf(state.ringOrder || [], attacker.id) === victim.id;

  // Tightened self-defense: hunter must have weapon exposed/pending OR attacked/damaged me within 5s
  const hunterWasAggressive =
    Boolean(victim.pendingAttack) ||
    (victim.lastAttackAt > 0 && now - victim.lastAttackAt <= SHIP_SELF_DEFENSE_WINDOW_MS) ||
    (attacker.lastDamagedBy === victim.id &&
      typeof attacker.lastDamagedAt === 'number' &&
      now - attacker.lastDamagedAt <= SHIP_SELF_DEFENSE_WINDOW_MS);
  const isSelfDefense = victimIsMyHunter && hunterWasAggressive;

  attacker.lastAttackAt = now;

  // Non-lethal utility weapon (plunger / spray): slow + stun only
  if (!weapon.lethal) {
    victim.slowedUntil = now + (weapon.stunSec || 2.2) * 1000;
    victim.stunnedUntil = now + 700;
    victim.lastDamagedBy = attacker.id;
    victim.lastDamagedAt = now;
    victim.interacting = null;
    setNotice(
      attackerPriv,
      `${weapon.emoji} 用${weapon.name}干擾了對方！`,
      'good',
      now
    );
    setNotice(
      privateStates[victim.id],
      `😵 被${weapon.name}擊中，暫時減速！`,
      'warn',
      now
    );
    pushEvent(
      state,
      {
        roomId: attacker.r,
        text: `${room.name}傳來一陣騷動！`,
        kind: 'scream',
        x: victim.x,
        y: victim.y,
      },
      now
    );
    return true;
  }

  // Record damage for self-defense attribution
  victim.lastDamagedBy = attacker.id;
  victim.lastDamagedAt = now;

  // Camera & witness detection (ONLY on actual hit!)
  const caughtByCamera = room.cameras.some(
    (cam) =>
      canCameraSee(room, cam, { x: attacker.x, y: attacker.y }) ||
      canCameraSee(room, cam, { x: victim!.x, y: victim!.y })
  );

  let caughtByWitness = false;
  if (state.witnessMode === 'camera+witness' && !caughtByCamera) {
    for (const w of Object.values(state.actors)) {
      if (
        w.id === attacker.id ||
        w.id === victim.id ||
        !w.alive ||
        w.jailedUntil > now ||
        w.r !== attacker.r
      ) {
        continue;
      }
      syncActorPosAt(w, now);
      const isSleeping = Boolean(w.interacting?.sleepVision);
      const seesAttacker = canSee(
        room,
        { x: w.x, y: w.y },
        w.dir,
        { x: attacker.x, y: attacker.y },
        { sleeping: isSleeping }
      );
      const seesVictim = canSee(
        room,
        { x: w.x, y: w.y },
        w.dir,
        { x: victim.x, y: victim.y },
        { sleeping: isSleeping }
      );
      if (seesAttacker || seesVictim) {
        caughtByWitness = true;
        setNotice(privateStates[w.id], `👁️ 你親眼目擊了${room.name}的襲擊！`, 'warn', now);
        break;
      }
    }
  }

  // Scream event for sound cues across ship
  pushEvent(
    state,
    {
      roomId: attacker.r,
      text: `😱 ${room.name}傳來尖叫！`,
      kind: 'scream',
      x: victim.x,
      y: victim.y,
    },
    now
  );

  // Resolve kill + payouts/penalties
  killActor(state, privateStates, victim, attacker, now);

  if (wasMyQuarry) {
    const bonus = victimWasBusy ? SHIP_ECONOMY.stealthBonus : 0;
    const reward = SHIP_ECONOMY.killQuarry + bonus;
    attacker.money += reward;
    attacker.kills += 1;
    setNotice(
      attackerPriv,
      bonus > 0
        ? `🗡️ 偷襲暗殺目標成功！+$${reward.toLocaleString()}`
        : `🗡️ 暗殺目標成功！+$${reward.toLocaleString()}`,
      'good',
      now
    );
    if (caughtByCamera) {
      arrestActor(state, privateStates, attacker, '監視器拍到動手', now);
    } else if (caughtByWitness) {
      arrestActor(state, privateStates, attacker, '遭目擊者報警', now);
    }
  } else if (isSelfDefense) {
    attacker.money += SHIP_ECONOMY.selfDefense;
    attacker.kills += 1;
    setNotice(
      attackerPriv,
      `🛡️ 正當防衛反殺獵人！+$${SHIP_ECONOMY.selfDefense}`,
      'good',
      now
    );
    // Self-defense exempts from arrest & fine!
  } else {
    arrestActor(state, privateStates, attacker, '誤殺無辜乘客', now);
  }

  checkWinConditions(state, now);
  return true;
}

// ---------- Player Action Handler ----------

export function applyShipAction(
  state: ShipGameState,
  privateStates: Record<string, ShipPrivateState>,
  action: ShipActionPayload,
  now: number
): boolean {
  if (state.phase !== 'playing') return false;
  const actor = state.actors[action.uid];
  if (!actor || !actor.alive || actor.jailedUntil > now) return false;
  const priv = privateStates[actor.id];
  const room = SHIP_ROOMS[actor.r];
  if (!room) return false;

  syncActorPosAt(actor, now);

  switch (action.type) {
    case 'turn': {
      if (typeof action.dir === 'number' && Number.isFinite(action.dir)) {
        actor.dir = action.dir;
        return true;
      }
      return false;
    }

    case 'move': {
      if (typeof action.x !== 'number' || typeof action.y !== 'number') return false;
      if (actor.stunnedUntil > now) return false;
      const speed = getActorMoveSpeed(actor, now, state.activeNeeds);
      if (speed <= 0) return false;
      // Moving cancels ongoing need/wardrobe interaction
      if (actor.interacting) {
        snapshotNeedsAt(actor, now, state.activeNeeds);
        actor.interacting = null;
      }
      const dest = resolveDirectTarget(room, { x: actor.x, y: actor.y }, { x: action.x, y: action.y });
      const d = dist2D(actor.x, actor.y, dest.x, dest.y);
      if (d < 0.8) return false;
      actor.dir = Math.atan2(dest.y - actor.y, dest.x - actor.x);
      actor.wp = {
        fromX: actor.x,
        fromY: actor.y,
        toX: dest.x,
        toY: dest.y,
        startedAt: now,
        durationMs: Math.max(120, Math.round((d / speed) * 1000)),
      };
      return true;
    }

    case 'door': {
      if (!action.doorId || actor.stunnedUntil > now) return false;
      const doors = getDoorsForMode(room, state.activeRooms);
      const door = doors.find((d) => d.id === action.doorId);
      if (!door) return false;
      const d = dist2D(actor.x, actor.y, door.x, door.y);
      if (d > 22) {
        // Too far: walk toward door instead
        return applyShipAction(
          state,
          privateStates,
          { uid: actor.id, type: 'move', x: door.x, y: door.y },
          now
        );
      }
      snapshotNeedsAt(actor, now, state.activeNeeds);
      actor.r = door.targetRoom;
      actor.x = door.targetSpawnX;
      actor.y = door.targetSpawnY;
      actor.wp = null;
      actor.interacting = null;
      actor.pendingAttack = null;
      actor.doorProtectedUntil = now + SHIP_DOOR_PROTECT_MS;
      return true;
    }

    case 'cancel_interact': {
      if (!actor.interacting) return false;
      snapshotNeedsAt(actor, now, state.activeNeeds);
      actor.interacting = null;
      return true;
    }

    case 'interact': {
      if (!action.interactId || actor.stunnedUntil > now) return false;
      const obj = room.interactables.find((i) => i.id === action.interactId);
      if (!obj) return false;
      if (obj.needId && !state.activeNeeds.includes(obj.needId)) return false;
      if (dist2D(actor.x, actor.y, obj.x, obj.y) > SHIP_INTERACT_RANGE + 8) {
        return false;
      }
      snapshotNeedsAt(actor, now, state.activeNeeds);
      actor.x = obj.standX;
      actor.y = obj.standY;
      actor.dir = obj.facingRad;
      actor.wp = null;

      if (obj.kind === 'need' && obj.needId) {
        const def = NEED_DEFS[obj.needId];
        const restoreMs = Math.round(
          (def.restoreSec / (obj.restoreMult || 1)) * 1000
        );
        actor.interacting = {
          id: obj.id,
          kind: 'need',
          needId: obj.needId,
          startedAt: now,
          completesAt: now + restoreMs,
          sleepVision: obj.sleepVision,
        };
        return true;
      }
      return false;
    }

    case 'disguise': {
      if (actor.stunnedUntil > now) return false;
      if (actor.lastAttackAt > 0 && now - actor.lastAttackAt < SHIP_ATTACK_DISGUISE_LOCK_MS) {
        setNotice(priv, '剛攻擊完，3 秒內無法變裝！', 'warn', now);
        return false;
      }
      const wardrobe = room.interactables.find((i) => i.kind === 'wardrobe');
      if (!wardrobe || dist2D(actor.x, actor.y, wardrobe.x, wardrobe.y) > SHIP_INTERACT_RANGE + 10) {
        setNotice(priv, '請先靠近衣櫥或更衣箱再變裝', 'warn', now);
        return false;
      }
      const nextColor =
        action.color && SUIT_COLOR_OPTIONS.some((c) => c.id === action.color)
          ? action.color
          : actor.color;
      const nextHat = action.hat === undefined ? actor.hat : action.hat;
      actor.x = wardrobe.standX;
      actor.y = wardrobe.standY;
      actor.dir = wardrobe.facingRad;
      actor.wp = null;
      actor.interacting = {
        id: wardrobe.id,
        kind: 'wardrobe',
        startedAt: now,
        completesAt: now + SHIP_DISGUISE_CAST_MS,
        nextColor,
        nextHat,
      };
      setNotice(priv, '🚪 變裝中... 移動可中斷', 'info', now);
      return true;
    }

    case 'search': {
      if (!action.spotId || actor.stunnedUntil > now || !priv) return false;
      const spot = room.searchSpots.find((s) => s.id === action.spotId);
      if (!spot) return false;
      if (dist2D(actor.x, actor.y, spot.x, spot.y) > SHIP_SEARCH_RANGE + 8) {
        return false;
      }
      const slot = state.searchSlots[spot.id];
      if (!slot || slot.availableAt > now) {
        setNotice(priv, '這裡暫時被搜空了，稍後再來！', 'warn', now);
        return false;
      }
      const def = WEAPON_DEFS[slot.weaponId];
      if (priv.weapons.length >= SHIP_MAX_WEAPONS) {
        priv.weapons[priv.activeWeaponIdx] = slot.weaponId;
      } else {
        priv.weapons.push(slot.weaponId);
        priv.activeWeaponIdx = priv.weapons.length - 1;
      }
      actor.weaponCount = priv.weapons.length;
      const nextWeapon =
        spot.weaponPool[Math.floor(Math.random() * spot.weaponPool.length)];
      slot.weaponId = nextWeapon;
      slot.availableAt = now + SHIP_SEARCH_RESPAWN_MS;
      setNotice(priv, `🔎 獲得武器：${def.emoji} ${def.name}`, 'good', now);
      return true;
    }

    case 'select_weapon': {
      if (!priv || typeof action.weaponIdx !== 'number') return false;
      if (action.weaponIdx >= 0 && action.weaponIdx < priv.weapons.length) {
        priv.activeWeaponIdx = action.weaponIdx;
        return true;
      }
      return false;
    }

    case 'social': {
      if (!priv || priv.socialCooldownUntil > now || actor.stunnedUntil > now) {
        return false;
      }
      // Find closest alive player in range & same room
      let target: ShipActorState | null = null;
      if (action.targetId && state.actors[action.targetId]) {
        const candidate = state.actors[action.targetId];
        if (
          candidate.id !== actor.id &&
          candidate.alive &&
          candidate.jailedUntil <= now &&
          candidate.r === actor.r
        ) {
          syncActorPosAt(candidate, now);
          if (dist2D(actor.x, actor.y, candidate.x, candidate.y) <= SHIP_SOCIAL_RANGE + 4) {
            target = candidate;
          }
        }
      }
      if (!target) {
        let bestD = Infinity;
        for (const c of Object.values(state.actors)) {
          if (
            c.id === actor.id ||
            !c.alive ||
            c.jailedUntil > now ||
            c.r !== actor.r
          ) {
            continue;
          }
          syncActorPosAt(c, now);
          const d = dist2D(actor.x, actor.y, c.x, c.y);
          if (d <= SHIP_SOCIAL_RANGE && d < bestD) {
            bestD = d;
            target = c;
          }
        }
      }
      if (!target) {
        setNotice(priv, '附近沒有可以社交的乘客', 'warn', now);
        return false;
      }

      const targetPriv = privateStates[target.id];
      // Bilateral memory write (non-blocking, no busy lock!)
      priv.knownPlayers[target.id] = target.disguiseVersion;
      if (targetPriv) {
        targetPriv.knownPlayers[actor.id] = actor.disguiseVersion;
        setNotice(
          targetPriv,
          `👋「${actor.name}」剛剛主動跟你社交！`,
          'info',
          now
        );
      }
      // Small leisure bump for both
      snapshotNeedsAt(actor, now, state.activeNeeds);
      actor.needs.fun.value = Math.min(100, actor.needs.fun.value + 16);
      actor.needs.fun.updatedAt = now;
      if (priv.quarryId === target.id) {
        priv.quarryIntel = {
          quarryId: target.id,
          quarryName: target.name,
          lastColor: target.color,
          lastHat: target.hat,
          lastRoom: target.r,
          lastSeenAt: now,
          via: 'social',
        };
      }
      if (targetPriv?.quarryId === actor.id) {
        targetPriv.quarryIntel = {
          quarryId: actor.id,
          quarryName: actor.name,
          lastColor: actor.color,
          lastHat: actor.hat,
          lastRoom: actor.r,
          lastSeenAt: now,
          via: 'social',
        };
      }
      // Cooldown only on initiator so target cannot be grief-locked
      priv.socialCooldownUntil = now + SHIP_SOCIAL_COOLDOWN_MS;
      actor.attackCooldownUntil = Math.max(
        actor.attackCooldownUntil,
        now + SHIP_SOCIAL_ATTACK_LOCK_MS
      );
      actor.socialWave = { at: now, text: '嗨！👋' };
      target.socialWave = { at: now, text: '哈囉！' };
      setNotice(priv, `👋 認識了「${target.name}」`, 'good', now);
      return true;
    }

    case 'attack': {
      if (
        !priv ||
        actor.stunnedUntil > now ||
        actor.pendingAttack ||
        actor.attackCooldownUntil > now ||
        actor.protectedUntil > now
      ) {
        return false;
      }
      const weaponId = priv.weapons[priv.activeWeaponIdx];
      if (!weaponId) {
        setNotice(priv, '空手無法攻擊，請先搜尋武器！', 'warn', now);
        return false;
      }
      const weapon = WEAPON_DEFS[weaponId];
      const needs = computeAllNeeds(actor, now, state.activeNeeds);
      const funPenalty = needs.fun <= 20 ? 1.25 : 1;
      const windupMs = Math.round(weapon.windupSec * funPenalty * 1000);
      actor.interacting = null;
      actor.pendingAttack = {
        weaponId,
        targetId: action.targetId ?? null,
        startedAt: now,
        resolvesAt: now + windupMs,
        exposedUntil: now + windupMs + 450,
        originX: actor.x,
        originY: actor.y,
        dirRad: actor.dir,
      };
      actor.attackCooldownUntil = now + Math.round(weapon.cooldownSec * 1000);
      return true;
    }

    default:
      return false;
  }
}

// ---------- Host Tick Simulation ----------

export function tickShipSimulation(
  state: ShipGameState,
  privateStates: Record<string, ShipPrivateState>,
  now: number
): boolean {
  if (state.phase !== 'playing') return false;
  let dirty = false;

  // 1. Update actors: positions, pending attacks, casts, respawns, jail release
  for (const actor of Object.values(state.actors)) {
    if (actor.wp && now >= actor.wp.startedAt + actor.wp.durationMs) {
      actor.x = actor.wp.toX;
      actor.y = actor.wp.toY;
      actor.wp = null;
      dirty = true;
    }

    if (actor.pendingAttack && now >= actor.pendingAttack.resolvesAt) {
      if (resolvePendingAttack(state, privateStates, actor, now)) {
        dirty = true;
      }
    }

    // Complete ongoing need or disguise interaction
    if (actor.interacting && now >= actor.interacting.completesAt) {
      const done = actor.interacting;
      actor.interacting = null;
      if (done.kind === 'need' && done.needId) {
        snapshotNeedsAt(actor, now, state.activeNeeds);
        const wasCritical =
          actor.needs[done.needId].value < NEED_DEFS[done.needId].criticalThreshold;
        actor.needs[done.needId].value = 100;
        actor.needs[done.needId].updatedAt = now;
        if (wasCritical) {
          actor.money += SHIP_ECONOMY.needCriticalBonus;
          setNotice(
            privateStates[actor.id],
            `✨ 補滿瀕危需求「${NEED_DEFS[done.needId].label}」+$${SHIP_ECONOMY.needCriticalBonus}`,
            'good',
            now
          );
        }
      } else if (done.kind === 'wardrobe') {
        if (done.nextColor) actor.color = done.nextColor;
        actor.hat = done.nextHat ?? null;
        actor.disguiseVersion += 1;
        setNotice(
          privateStates[actor.id],
          '🎭 變裝完成！所有人對你的記憶已洗掉',
          'good',
          now
        );
      }
      dirty = true;
    }

    // Respawn dead players in cabins
    if (!actor.alive && actor.respawnAt > 0 && now >= actor.respawnAt) {
      const cabins = SHIP_ROOMS.cabins;
      const spot =
        cabins.spawnPoints[Math.floor(Math.random() * cabins.spawnPoints.length)] ||
        { x: 50, y: 50 };
      actor.alive = true;
      actor.respawnAt = 0;
      actor.r = 'cabins';
      actor.x = spot.x;
      actor.y = spot.y;
      actor.wp = null;
      actor.protectedUntil = now + SHIP_PROTECT_MS;
      actor.doorProtectedUntil = 0;
      for (const id of state.activeNeeds) {
        actor.needs[id] = { value: 85, updatedAt: now };
      }

      const priv = privateStates[actor.id];
      const excludeKiller = priv?.lastKilledBy || null;
      state.ringOrder = insertIntoRing(state.ringOrder || [], actor.id, excludeKiller);
      syncQuarryAssignments(state, privateStates, now, 'reassign');
      setNotice(priv, '🛌 你已在臥艙區復活（3 秒無敵保護）', 'info', now);
      dirty = true;
    }

    // Release jailed players
    if (actor.jailedUntil > 0 && now >= actor.jailedUntil) {
      actor.jailedUntil = 0;
      actor.r = 'security';
      actor.x = 52;
      actor.y = 48;
      actor.protectedUntil = now + SHIP_PROTECT_MS;
      setNotice(
        privateStates[actor.id],
        '🔓 刑期屆滿出獄！（3 秒無敵保護，建議去衣櫥換裝）',
        'info',
        now
      );
      dirty = true;
    }
  }

  // 2. Camera sightings refresh hunter's target intel when target walks into camera cone
  for (const roomId of state.activeRooms) {
    const room = SHIP_ROOMS[roomId];
    if (!room.cameras.length) continue;
    for (const target of Object.values(state.actors)) {
      if (!target.alive || target.jailedUntil > now || target.r !== roomId) continue;
      syncActorPosAt(target, now);
      const seenByCam = room.cameras.some((cam) =>
        canCameraSee(room, cam, { x: target.x, y: target.y })
      );
      if (!seenByCam) continue;
      for (const hunterPriv of Object.values(privateStates)) {
        if (hunterPriv.quarryId !== target.id) continue;
        const intel = hunterPriv.quarryIntel;
        const stale =
          !intel ||
          intel.lastRoom !== roomId ||
          intel.lastColor !== target.color ||
          intel.lastHat !== target.hat ||
          now - intel.lastSeenAt > 12_000;
        if (stale) {
          hunterPriv.quarryIntel = {
            quarryId: target.id,
            quarryName: target.name,
            lastColor: target.color,
            lastHat: target.hat,
            lastRoom: roomId,
            lastSeenAt: now,
            via: 'camera',
          };
          setNotice(
            hunterPriv,
            `📹 監視器拍到目標「${target.name}」在${room.name}！`,
            'warn',
            now
          );
          dirty = true;
        }
      }
    }
  }

  // 3. Lightweight Bot AI (wander between rooms, avoid freezing during solo/small-group tests)
  for (const bot of Object.values(state.actors)) {
    if (!bot.isBot || !bot.alive || bot.jailedUntil > now || bot.wp || bot.interacting) {
      continue;
    }
    if (Math.random() < 0.08) {
      const room = SHIP_ROOMS[bot.r];
      const doors = getDoorsForMode(room, state.activeRooms);
      if (Math.random() < 0.35 && doors.length > 0) {
        const door = doors[Math.floor(Math.random() * doors.length)];
        if (dist2D(bot.x, bot.y, door.x, door.y) <= 22) {
          applyShipAction(
            state,
            privateStates,
            { uid: bot.id, type: 'door', doorId: door.id },
            now
          );
        } else {
          applyShipAction(
            state,
            privateStates,
            { uid: bot.id, type: 'move', x: door.x, y: door.y },
            now
          );
        }
      } else {
        const rx = room.bounds.minX + 8 + Math.random() * (room.bounds.maxX - room.bounds.minX - 16);
        const ry = room.bounds.minY + 8 + Math.random() * (room.bounds.maxY - room.bounds.minY - 16);
        applyShipAction(state, privateStates, { uid: bot.id, type: 'move', x: rx, y: ry }, now);
      }
      dirty = true;
    }
  }

  // 4. Win check
  if (checkWinConditions(state, now)) {
    dirty = true;
  }

  if (dirty) {
    state.updatedAt = now;
  }
  return dirty;
}

export function handleShipPlayerDisconnect(
  state: ShipGameState,
  privateStates: Record<string, ShipPrivateState>,
  uid: string,
  now: number
): boolean {
  const actor = state.actors[uid];
  if (!actor) return false;
  actor.alive = false;
  actor.respawnAt = 0;
  actor.wp = null;
  actor.pendingAttack = null;
  actor.interacting = null;
  state.ringOrder = removeFromRing(state.ringOrder || [], uid);
  syncQuarryAssignments(state, privateStates, now, 'reassign');
  state.updatedAt = now;
  return true;
}
