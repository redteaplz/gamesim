import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Crosshair,
  Hand,
  LogOut,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Video,
} from 'lucide-react';
import { CrewmateBody } from '../../components/CrewmateAvatar';
import { WardrobeModal } from '../../components/WardrobeModal';
import { buildHistoryPlayersMap } from '../../platform/gameHistory';
import type { PlayerState, RoomAdapter, RoomData } from '../../platform/types';
import { generateId, sfx } from '../../platform/utils';
import {
  ALL_SHIP_ROOMS,
  NEED_DEFS,
  SHIP_INTERACT_RANGE,
  SHIP_ROOMS,
  SHIP_SEARCH_RANGE,
  SHIP_SOCIAL_RANGE,
  WEAPON_DEFS,
} from './shipMap';
import {
  applyShipAction,
  computeAllNeeds,
  handleShipPlayerDisconnect,
  tickShipSimulation,
} from './shipLogic';
import { ShipStageEngine } from './ShipStageEngine';
import type {
  NeedId,
  ShipActionPayload,
  ShipActorState,
  ShipDoor,
  ShipGameState,
  ShipInteractable,
  ShipPrivateState,
  ShipRoomId,
  SearchSpotDef,
} from './types';
import { dist2D, interpolateActorPos } from './vision';

interface ShipGameViewProps {
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  onBackToLobby: () => void;
}

function formatClock(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const ShipGameView: React.FC<ShipGameViewProps> = ({
  room,
  currentUserId,
  adapter,
  onBackToLobby,
}) => {
  const isHost = room.meta.hostId === currentUserId;
  const roomCode = room.meta.code;
  const gameState = room.state as unknown as ShipGameState | undefined;

  const [privateState, setPrivateState] = useState<ShipPrivateState | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => adapter.getServerNow());
  const [toastText, setToastText] = useState<{
    text: string;
    tone: 'info' | 'good' | 'warn' | 'danger';
  } | null>(null);

  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShipStageEngine | null>(null);
  const lastMoveSentRef = useRef(0);
  const lastTurnSentRef = useRef(0);
  const lastNoticeIdRef = useRef<string | null>(null);
  const finishedHistoryRef = useRef(false);

  // Host simulation refs
  const latestGameStateRef = useRef<ShipGameState | null>(null);
  const pendingActionsRef = useRef<Record<string, Record<string, unknown>>>({});
  const hostPrivateStatesRef = useRef<Record<string, ShipPrivateState>>({});
  const processedMsgIdsRef = useRef<Set<string>>(new Set());
  const hostBusyRef = useRef(false);
  const roomPlayersRef = useRef(room.players);

  useEffect(() => {
    roomPlayersRef.current = room.players;
  }, [room.players]);

  useEffect(() => {
    if (gameState) {
      latestGameStateRef.current = gameState;
    }
  }, [gameState]);

  // 1 Hz UI clock for smooth countdowns and lazy need bars
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(adapter.getServerNow());
    }, 250);
    return () => window.clearInterval(id);
  }, [adapter]);

  // Subscribe to MY private state
  useEffect(() => {
    if (!adapter.subscribePrivateState) return;
    return adapter.subscribePrivateState(roomCode, currentUserId, (val) => {
      const next = val as unknown as ShipPrivateState | null;
      setPrivateState(next);
      if (next?.notice?.id && next.notice.id !== lastNoticeIdRef.current) {
        lastNoticeIdRef.current = next.notice.id;
        setToastText({ text: next.notice.text, tone: next.notice.tone });
      }
    });
  }, [adapter, roomCode, currentUserId]);

  // Auto-hide toast after 3.2s
  useEffect(() => {
    if (!toastText) return;
    const t = window.setTimeout(() => setToastText(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastText]);

  // Host: subscribe to privateActions queue and all players' privateStates
  useEffect(() => {
    if (!isHost || !adapter.subscribePrivateActions) return;
    const unsubActions = adapter.subscribePrivateActions(roomCode, (actions) => {
      pendingActionsRef.current = actions || {};
    });

    const unsubs: Array<() => void> = [];
    if (adapter.subscribePrivateState) {
      for (const uid of Object.keys(room.players || {})) {
        const unsub = adapter.subscribePrivateState(roomCode, uid, (val) => {
          if (val) {
            hostPrivateStatesRef.current[uid] = val as unknown as ShipPrivateState;
          }
        });
        unsubs.push(unsub);
      }
    }

    return () => {
      unsubActions();
      unsubs.forEach((u) => u());
    };
  }, [isHost, adapter, roomCode, room.players]);

  // Host: authoritative 200ms simulation & action arbitration loop
  const gamePhase = gameState?.phase;
  useEffect(() => {
    if (!isHost || gamePhase !== 'playing') return;

    const timer = window.setInterval(() => {
      if (hostBusyRef.current) return;
      const rawState = latestGameStateRef.current;
      if (!rawState || rawState.phase !== 'playing') return;

      const now = adapter.getServerNow();
      const stateCopy = JSON.parse(JSON.stringify(rawState)) as ShipGameState;
      const privCopy = JSON.parse(
        JSON.stringify(hostPrivateStatesRef.current)
      ) as Record<string, ShipPrivateState>;

      // Ensure every actor has a privateState entry in memory (e.g., bots created without listener)
      for (const uid of Object.keys(stateCopy.actors)) {
        if (!privCopy[uid]) {
          privCopy[uid] = {
            uid,
            quarryId: null,
            quarryIntel: null,
            knownPlayers: {},
            weapons: [],
            activeWeaponIdx: 0,
            socialCooldownUntil: 0,
          };
        }
      }

      let dirty = false;
      const processedIds: string[] = [];

      // 1. Drain privateActions queue ordered by server timestamp
      const entries = Object.entries(pendingActionsRef.current || {})
        .filter(([msgId]) => !processedMsgIdsRef.current.has(msgId))
        .sort((a, b) => (Number(a[1]?.at) || 0) - (Number(b[1]?.at) || 0));

      for (const [msgId, payload] of entries) {
        processedMsgIdsRef.current.add(msgId);
        processedIds.push(msgId);
        if (payload && typeof payload.uid === 'string' && typeof payload.type === 'string') {
          const changed = applyShipAction(
            stateCopy,
            privCopy,
            payload as unknown as ShipActionPayload,
            now
          );
          if (changed) dirty = true;
        }
      }

      // 2. Check disconnected human players
      const activePlayersMap = roomPlayersRef.current || {};
      for (const actor of Object.values(stateCopy.actors)) {
        if (!actor.isBot && !activePlayersMap[actor.id] && actor.alive) {
          if (handleShipPlayerDisconnect(stateCopy, privCopy, actor.id, now)) {
            dirty = true;
          }
        }
      }

      // 3. Run timers, attacks, camera intel, bot AI, and win checks
      if (tickShipSimulation(stateCopy, privCopy, now)) {
        dirty = true;
      }

      if (processedMsgIdsRef.current.size > 300) {
        processedMsgIdsRef.current.clear();
      }

      if (!dirty && processedIds.length === 0) return;

      hostBusyRef.current = true;
      const writes: Array<Promise<unknown>> = [];

      if (processedIds.length > 0 && adapter.clearPrivateActions) {
        writes.push(adapter.clearPrivateActions(roomCode, processedIds));
      }

      if (dirty) {
        const prevPrivSnapshot = hostPrivateStatesRef.current;
        latestGameStateRef.current = stateCopy;
        hostPrivateStatesRef.current = privCopy;
        writes.push(
          adapter.setGameState(
            roomCode,
            stateCopy as unknown as Record<string, unknown>
          )
        );
        if (adapter.patchPrivateStates) {
          const privPatch: Record<string, Record<string, unknown>> = {};
          for (const [uid, pState] of Object.entries(privCopy)) {
            if (JSON.stringify(prevPrivSnapshot[uid]) !== JSON.stringify(pState)) {
              privPatch[uid] = pState as unknown as Record<string, unknown>;
            }
          }
          if (Object.keys(privPatch).length > 0) {
            writes.push(adapter.patchPrivateStates(roomCode, privPatch));
          }
        }

        if (stateCopy.phase === 'finished' && !finishedHistoryRef.current) {
          finishedHistoryRef.current = true;
          const patch: Record<string, unknown> = { 'meta/status': 'finished' };
          for (const actor of Object.values(stateCopy.actors)) {
            patch[`players/${actor.id}/score`] = actor.money;
          }
          writes.push(adapter.patchRoom(roomCode, patch));
          if (room.meta.historyId && adapter.updateHistory) {
            const playersWithScore = Object.values(roomPlayersRef.current || {}).map(
              (p) => ({
                ...p,
                score: stateCopy.actors[p.id]?.money ?? p.score,
                correctCount: stateCopy.actors[p.id]?.kills ?? 0,
              })
            );
            writes.push(
              adapter
                .updateHistory(room.meta.historyId, {
                  status: 'finished',
                  endedAt: now,
                  updatedAt: now,
                  players: buildHistoryPlayersMap(playersWithScore),
                })
                .catch(() => {})
            );
          }
        }
      }

      void Promise.all(writes).finally(() => {
        hostBusyRef.current = false;
      });
    }, 200);

    return () => window.clearInterval(timer);
  }, [isHost, adapter, roomCode, gamePhase, room.meta.historyId]);

  const sendAction = useCallback(
    (payload: Omit<ShipActionPayload, 'uid'>) => {
      if (!adapter.submitPrivateAction) return;
      const msgId = generateId('sa');
      void adapter
        .submitPrivateAction(roomCode, msgId, {
          uid: currentUserId,
          ...payload,
        })
        .catch(() => {});
    },
    [adapter, roomCode, currentUserId]
  );

  // Refs for stable PixiJS callbacks
  const sendActionRef = useRef(sendAction);
  useEffect(() => {
    sendActionRef.current = sendAction;
  }, [sendAction]);

  // Mount PixiJS ShipStageEngine once during playing phase
  useEffect(() => {
    if (!stageHostRef.current || gameState?.phase !== 'playing') return;
    const hostEl = stageHostRef.current;
    const engine = new ShipStageEngine(hostEl, {
      onClickFloor: (x, y) => {
        const now = Date.now();
        if (now - lastMoveSentRef.current < 180) return;
        lastMoveSentRef.current = now;
        sendActionRef.current({ type: 'move', x, y });
      },
      onClickDoor: (door: ShipDoor) => {
        sfx.click();
        sendActionRef.current({ type: 'door', doorId: door.id });
      },
      onClickInteractable: (obj: ShipInteractable) => {
        sfx.click();
        if (obj.kind === 'wardrobe') {
          setWardrobeOpen(true);
        } else {
          sendActionRef.current({ type: 'interact', interactId: obj.id });
        }
      },
      onClickSearchSpot: (spot: SearchSpotDef) => {
        sfx.click();
        sendActionRef.current({ type: 'search', spotId: spot.id });
      },
      onClickActor: (actor: ShipActorState) => {
        sfx.click();
        setSelectedTargetId((prev) => (prev === actor.id ? null : actor.id));
      },
      onInitError: (msg) => setStageError(msg),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [gameState?.phase]);

  // Push latest snapshot into PixiJS engine whenever state changes
  useEffect(() => {
    if (!engineRef.current || !gameState || gameState.phase !== 'playing') return;
    engineRef.current.update({
      gameState,
      privateState,
      currentUserId,
      selectedTargetId,
      clockOffsetMs: adapter.getServerNow() - Date.now(),
    });
  }, [gameState, privateState, currentUserId, selectedTargetId, adapter]);

  const me = gameState?.actors?.[currentUserId] ?? null;
  const activeRoom = me ? SHIP_ROOMS[me.r] : SHIP_ROOMS.lounge;
  const myPos = me ? interpolateActorPos(me, nowTick) : null;
  const myNeeds = useMemo(() => {
    if (!me || !gameState) return null;
    return computeAllNeeds(me, nowTick, gameState.activeNeeds);
  }, [me, gameState, nowTick]);

  // Contextual nearest prop / search spot / social target
  const nearbyContext = useMemo(() => {
    if (!me || !myPos || !gameState) {
      return { interact: null, search: null, socialTarget: null };
    }
    const interact =
      activeRoom.interactables.find(
        (obj) =>
          (!obj.needId || gameState.activeNeeds.includes(obj.needId)) &&
          dist2D(myPos.x, myPos.y, obj.x, obj.y) <= SHIP_INTERACT_RANGE + 8
      ) || null;
    const search =
      activeRoom.searchSpots.find(
        (spot) =>
          dist2D(myPos.x, myPos.y, spot.x, spot.y) <= SHIP_SEARCH_RANGE + 8 &&
          (gameState.searchSlots[spot.id]?.availableAt ?? 0) <= nowTick
      ) || null;
    const socialTarget =
      Object.values(gameState.actors).find((a) => {
        if (a.id === me.id || !a.alive || a.jailedUntil > nowTick || a.r !== me.r) {
          return false;
        }
        const p = interpolateActorPos(a, nowTick);
        return dist2D(myPos.x, myPos.y, p.x, p.y) <= SHIP_SOCIAL_RANGE;
      }) || null;
    return { interact, search, socialTarget };
  }, [me, myPos, gameState, activeRoom, nowTick]);

  const handleTurn = (dirRad: number) => {
    const now = Date.now();
    if (now - lastTurnSentRef.current < 250) return;
    lastTurnSentRef.current = now;
    sendAction({ type: 'turn', dir: dirRad });
  };

  if (!gameState) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center text-sm font-bold text-stone-500 shadow-sm">
        正在載入郵輪場景...
      </div>
    );
  }

  // ---------- Finished Podium ----------
  if (gameState.phase === 'finished') {
    const ranked = Object.values(gameState.actors).sort((a, b) => {
      if (b.money !== a.money) return b.money - a.money;
      if (b.kills !== a.kills) return b.kills - a.kills;
      return a.arrests - b.arrests;
    });
    const winner = ranked[0];

    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-lg">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-md">
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-black text-stone-900">
            🏆 {winner?.name || '冠軍'} 制霸幽靈郵輪！
          </h2>
          <p className="mt-1 text-xs font-bold text-stone-500">
            {gameState.winReason === 'money'
              ? `率先累積達 $${gameState.targetMoney.toLocaleString()}`
              : '時間結束，以總賞金決勝負'}
          </p>
        </div>

        <div className="space-y-2">
          {ranked.map((a, idx) => (
            <div
              key={a.id}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
                idx === 0
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-stone-200 bg-stone-50/60'
              }`}
            >
              <span className="w-7 text-center text-base font-black text-stone-500">
                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
              </span>
              <div className="scale-75">
                <CrewmateBody color={a.color} hat={a.hat} seed={a.id} facing="right" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-black text-stone-900">
                  {a.name}
                  {a.id === currentUserId ? '（你）' : ''}
                </div>
                <div className="text-[11px] font-bold text-stone-500">
                  擊殺 {a.kills} ・ 死亡 {a.deaths} ・ 被捕 {a.arrests}
                </div>
              </div>
              <div className="text-right font-mono text-base font-black text-emerald-700">
                ${a.money.toLocaleString()}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-center gap-3 pt-2">
          {isHost && (
            <button
              type="button"
              onClick={() => void adapter.updateMeta(roomCode, { status: 'waiting' })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-stone-900 px-5 py-2.5 text-sm font-black text-white shadow-sm hover:bg-stone-800"
            >
              <RotateCcw className="h-4 w-4" /> 返回房間再玩
            </button>
          )}
          <button
            type="button"
            onClick={onBackToLobby}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-5 py-2.5 text-sm font-black text-stone-700 hover:bg-stone-50"
          >
            <LogOut className="h-4 w-4" /> 離開房間
          </button>
        </div>
      </div>
    );
  }

  // ---------- Active Playing UI ----------
  const remainingMs = Math.max(0, gameState.endsAt - nowTick);
  const intel = privateState?.quarryIntel || null;
  const activeWeapons = privateState?.weapons || [];
  const activeWeaponIdx = privateState?.activeWeaponIdx ?? 0;
  const equippedWeaponId = activeWeapons[activeWeaponIdx] || null;
  const equippedWeapon = equippedWeaponId ? WEAPON_DEFS[equippedWeaponId] : null;
  const socialCdSec = Math.max(
    0,
    Math.ceil(((privateState?.socialCooldownUntil || 0) - nowTick) / 1000)
  );
  const attackCdSec = Math.max(
    0,
    Math.ceil(((me?.attackCooldownUntil || 0) - nowTick) / 1000)
  );
  const isJailed = Boolean(me && me.jailedUntil > nowTick);
  const jailLeftSec = isJailed ? Math.ceil((me!.jailedUntil - nowTick) / 1000) : 0;
  const isDead = Boolean(me && !me.alive);
  const respawnLeftSec = isDead && me?.respawnAt ? Math.max(0, Math.ceil((me.respawnAt - nowTick) / 1000)) : 0;
  const latestEvent = gameState.events?.[gameState.events.length - 1] || null;
  const activeRoomSet = new Set<ShipRoomId>(gameState.activeRooms);

  const wardrobeMe: PlayerState | undefined = me
    ? {
        id: me.id,
        name: me.name,
        color: me.color,
        hat: me.hat,
        score: me.money,
        online: true,
        ready: true,
        joinedAt: 0,
        correctCount: 0,
        streak: 0,
        maxStreak: 0,
        totalResponseMs: 0,
      }
    : undefined;

  return (
    <div className="space-y-2">
      {/* Slim Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1 font-mono text-xs font-black text-white">
            <Timer className="h-3.5 w-3.5 text-amber-300" />
            {formatClock(remainingMs)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl bg-sky-50 px-2.5 py-1 text-xs font-black text-sky-900">
            {activeRoom.icon} {activeRoom.name}
            {activeRoom.hasCamera && <Video className="h-3 w-3 text-rose-500" />}
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1 font-mono text-xs font-black text-emerald-800">
            <Coins className="h-3.5 w-3.5 text-amber-500" />
            ${(me?.money ?? 0).toLocaleString()}
            <span className="text-[10px] font-bold text-emerald-600/80">
              /${gameState.targetMoney.toLocaleString()}
            </span>
          </span>
        </div>

        {/* Target Quarry Intel Card */}
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1">
          <Crosshair className="h-4 w-4 shrink-0 text-rose-600" />
          {intel ? (
            <>
              <div className="-my-2 scale-[0.5]">
                <CrewmateBody
                  color={intel.lastColor}
                  hat={intel.lastHat}
                  seed={intel.quarryId}
                  facing="right"
                />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-black text-rose-900">
                  目標：{intel.quarryName}
                </div>
                <div className="text-[9.5px] font-bold text-rose-700/85">
                  最後出現：{SHIP_ROOMS[intel.lastRoom]?.name || intel.lastRoom}
                  {intel.via === 'camera' ? '（📹）' : intel.via === 'social' ? '（👋）' : ''}
                </div>
              </div>
            </>
          ) : (
            <span className="text-[11px] font-black text-rose-700">等待新目標...</span>
          )}
        </div>
      </div>

      {/* Host keep-awake hint + Event Ticker */}
      <div className="flex items-center justify-between gap-2 px-1 text-[11px] font-bold">
        <span className="truncate text-slate-600">
          {latestEvent ? latestEvent.text : '點擊地板移動、點門換房、靠近目標按攻擊或社交'}
        </span>
        {isHost && (
          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
            房主結算中・請保持畫面開啟
          </span>
        )}
      </div>

      {/* Stage + Right Side Rail (minimap & compass sit outside stage so props are never overlapped!) */}
      <div className="grid gap-2 lg:grid-cols-[1fr_132px]">
        {/* Stage Container */}
        <div className="relative h-[50dvh] min-h-[310px] w-full overflow-hidden rounded-3xl border-2 border-slate-800 bg-slate-900 shadow-lg sm:h-[52dvh]">
          <div ref={stageHostRef} className="absolute inset-0" />

          {stageError && (
            <div className="absolute inset-x-4 top-4 z-30 rounded-2xl bg-rose-600 px-4 py-2 text-xs font-black text-white shadow-lg">
              畫面初始化失敗：{stageError}
            </div>
          )}

          {/* Private Notice Toast */}
          {toastText && (
            <div
              className={`pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-black shadow-lg ${
                toastText.tone === 'danger'
                  ? 'bg-rose-600 text-white'
                  : toastText.tone === 'warn'
                    ? 'bg-amber-500 text-white'
                    : toastText.tone === 'good'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900/90 text-white'
              }`}
            >
              {toastText.text}
            </div>
          )}

          {/* Death Respawn Overlay */}
          {isDead && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/70 p-4 text-center text-white backdrop-blur-[2px]">
              <div className="text-4xl">💀</div>
              <h3 className="mt-2 text-lg font-black">你被暗殺了</h3>
              <p className="mt-1 text-xs font-bold text-slate-300">
                兇手：{privateState?.lastKilledByUnknown ? '神秘刺客' : gameState.actors[privateState?.lastKilledBy || '']?.name || '神秘刺客'}
              </p>
              <div className="mt-3 rounded-full bg-rose-600 px-4 py-1 font-mono text-sm font-black">
                {respawnLeftSec}s 後於臥艙區復活
              </div>
            </div>
          )}

          {/* Jail Overlay */}
          {isJailed && (
            <div className="pointer-events-none absolute inset-x-4 bottom-3 z-20 flex items-center justify-center gap-2 rounded-2xl border border-amber-400 bg-amber-950/85 px-4 py-2 text-xs font-black text-amber-100 shadow-lg">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              <span>
                保全禁閉收押中（公開真名）— {jailLeftSec}s 後出獄
              </span>
            </div>
          )}
        </div>

        {/* Side Rail: Minimap + Facing Compass */}
        <div className="flex flex-row items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-900 p-2 text-white shadow-sm lg:flex-col lg:justify-center lg:gap-4">
          {/* 3x3 Ship Minimap */}
          <div>
            <div className="mb-1 text-center text-[10px] font-black text-slate-300">
              郵輪地圖
            </div>
            <div className="grid grid-cols-3 gap-1">
              {[0, 1, 2].map((gy) =>
                [0, 1, 2].map((gx) => {
                  const roomDef = ALL_SHIP_ROOMS.map((id) => SHIP_ROOMS[id]).find(
                    (r) => r.gridX === gx && r.gridY === gy
                  );
                  if (!roomDef || !activeRoomSet.has(roomDef.id)) {
                    return <div key={`${gx}-${gy}`} className="h-6 w-9" />;
                  }
                  const isHere = me?.r === roomDef.id;
                  const isQuarryLast = intel?.lastRoom === roomDef.id;
                  const hasScream =
                    latestEvent?.roomId === roomDef.id &&
                    (latestEvent.kind === 'scream' || latestEvent.kind === 'arrest') &&
                    nowTick - latestEvent.at < 4500;
                  return (
                    <div
                      key={roomDef.id}
                      className={`flex h-6 w-9 items-center justify-center rounded text-[9px] font-black leading-none ${
                        isHere
                          ? 'bg-sky-400 text-slate-950 ring-1 ring-white'
                          : hasScream
                            ? 'animate-pulse bg-rose-500 text-white'
                            : isQuarryLast
                              ? 'bg-amber-400/90 text-slate-950'
                              : 'bg-slate-700/90 text-slate-200'
                      }`}
                    >
                      {roomDef.hasCamera ? '📹' : ''}
                      {roomDef.shortName.slice(0, 2)}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Facing Compass */}
          {!isDead && !isJailed && (
            <div>
              <div className="mb-1 text-center text-[10px] font-black text-slate-300">
                原地轉向
              </div>
              <div className="grid grid-cols-3 gap-1">
                <div />
                <button
                  type="button"
                  onClick={() => handleTurn(-Math.PI / 2)}
                  aria-label="朝上"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/30 active:scale-90"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => handleTurn(Math.PI)}
                  aria-label="朝左"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/30 active:scale-90"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="flex h-8 w-8 items-center justify-center text-[10px] font-black text-amber-300">
                  視
                </div>
                <button
                  type="button"
                  onClick={() => handleTurn(0)}
                  aria-label="朝右"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/30 active:scale-90"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => handleTurn(Math.PI / 2)}
                  aria-label="朝下"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/30 active:scale-90"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <div />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls: Needs + Weapons + Action Buttons */}
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        {/* Needs Strip */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-2.5 shadow-xs sm:grid-cols-6">
          {gameState.activeNeeds.map((id: NeedId) => {
            const def = NEED_DEFS[id];
            const val = Math.round(myNeeds?.[id] ?? 100);
            const critical = val < def.criticalThreshold;
            return (
              <div
                key={id}
                className={`rounded-xl border px-2 py-1 ${
                  critical
                    ? 'animate-pulse border-amber-400 bg-amber-50'
                    : 'border-slate-100 bg-slate-50'
                }`}
                title={def.debuffHint}
              >
                <div className="flex items-center justify-between text-[10px] font-black text-slate-700">
                  <span>
                    {def.emoji} {def.label}
                  </span>
                  <span className="font-mono">{val}</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      critical
                        ? 'bg-rose-500'
                        : val < 55
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${val}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Weapons & Action Triggers */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-xs">
          {/* Weapon slots */}
          <div className="flex items-center gap-1">
            {[0, 1].map((idx) => {
              const wid = activeWeapons[idx];
              const def = wid ? WEAPON_DEFS[wid] : null;
              const selected = activeWeaponIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!def}
                  onClick={() => sendAction({ type: 'select_weapon', weaponIdx: idx })}
                  className={`flex h-11 min-w-[46px] cursor-pointer flex-col items-center justify-center rounded-xl border px-2 text-[10px] font-black transition disabled:cursor-default ${
                    selected && def
                      ? 'border-rose-500 bg-rose-50 text-rose-800 ring-1 ring-rose-400'
                      : def
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-dashed border-slate-200 bg-slate-50 text-slate-300'
                  }`}
                >
                  <span className="text-base leading-none">{def ? def.emoji : '・'}</span>
                  <span className="mt-0.5 max-w-[44px] truncate">
                    {def ? def.name : '空'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Attack */}
          <button
            type="button"
            disabled={isDead || isJailed || !equippedWeapon || attackCdSec > 0}
            onClick={() => {
              sfx.click();
              sendAction({ type: 'attack', targetId: selectedTargetId });
            }}
            className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-black text-white shadow-sm transition hover:bg-rose-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Swords className="h-4 w-4" />
            <span>{attackCdSec > 0 ? `${attackCdSec}s` : '攻擊'}</span>
          </button>

          {/* Social */}
          <button
            type="button"
            disabled={isDead || isJailed || socialCdSec > 0}
            onClick={() => {
              sfx.click();
              sendAction({
                type: 'social',
                targetId: selectedTargetId || nearbyContext.socialTarget?.id || null,
              });
            }}
            className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-black text-white shadow-sm transition hover:bg-sky-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Hand className="h-4 w-4" />
            <span>{socialCdSec > 0 ? `${socialCdSec}s` : '社交'}</span>
          </button>

          {/* Contextual Interact / Search / Disguise */}
          {(nearbyContext.interact || nearbyContext.search) && (
            <button
              type="button"
              disabled={isDead || isJailed}
              onClick={() => {
                sfx.click();
                if (nearbyContext.interact) {
                  if (nearbyContext.interact.kind === 'wardrobe') {
                    setWardrobeOpen(true);
                  } else {
                    sendAction({
                      type: 'interact',
                      interactId: nearbyContext.interact.id,
                    });
                  }
                } else if (nearbyContext.search) {
                  sendAction({
                    type: 'search',
                    spotId: nearbyContext.search.id,
                  });
                }
              }}
              className="inline-flex h-11 cursor-pointer items-center gap-1 rounded-xl bg-amber-500 px-3 text-xs font-black text-white shadow-sm transition hover:bg-amber-600 active:scale-95 disabled:bg-slate-300"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {nearbyContext.interact
                  ? nearbyContext.interact.kind === 'wardrobe'
                    ? '變裝'
                    : nearbyContext.interact.needId
                      ? `補${NEED_DEFS[nearbyContext.interact.needId].label}`
                      : '互動'
                  : '搜武器'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Disguise Wardrobe Modal (no mutex lock, duplicates allowed!) */}
      <WardrobeModal
        open={wardrobeOpen}
        me={wardrobeMe}
        players={[]}
        currentUserId={currentUserId}
        allowDuplicates
        subtitle="幽靈郵輪變裝模式：可撞衫偽裝，按下套用後需 2.4 秒讀條"
        confirmLabel="開始變裝（2.4s）"
        onSelectColor={() => {}}
        onSelectHat={() => {}}
        onConfirm={(colorId, hatId) => {
          setWardrobeOpen(false);
          sendAction({ type: 'disguise', color: colorId, hat: hatId });
        }}
        onClose={() => setWardrobeOpen(false)}
      />
    </div>
  );
};
