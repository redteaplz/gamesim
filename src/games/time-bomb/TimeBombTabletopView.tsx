import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bomb,
  BookOpen,
  LogOut,
  Megaphone,
  MessageCircle,
  RotateCcw,
  Shield,
  ShieldCheck,
  Shuffle,
  Trophy,
} from 'lucide-react';
import { CrewmateBody } from '../../components/CrewmateAvatar';
import { buildHistoryPlayersMap } from '../../platform/gameHistory';
import { buildReturnToWaitingPlayersPatch } from '../../platform/plazaRewards';
import type { RoomAdapter, RoomData } from '../../platform/types';
import { generateId, sfx } from '../../platform/utils';
import { computeOpponentArcSeats } from '../card-core/tableLayout';
import {
  isPlayerOfflinePastGrace,
  pruneProcessedIds,
} from '../card-core/progressionSafety';
import { InGameChatSheetBody, useInGameChat } from '../card-core/TabletopChatSheet';
import { WireCuttersIcon } from '../card-core/TabletopIcons';
import {
  GameHudBar,
  HoldToPeekButton,
  TabletopDockBar,
  TabletopSheet,
} from '../card-core/TabletopUI';
import { RolePill, TimeBombCardSlot, WireCardFace } from './TimeBombCard';
import {
  applyTimeBombAction,
  buildBotClaim,
  getValidCutTargets,
  normalizeTimeBombState,
  tickTimeBomb,
  TIME_BOMB_CLAIM_PRESETS,
  TIME_BOMB_HOST_KEY,
} from './timeBombLogic';
import type {
  TimeBombActionPayload,
  TimeBombClaimBubble,
  TimeBombGameState,
  TimeBombHostSecret,
  TimeBombPrivateState,
} from './types';

interface TimeBombViewProps {
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  onBackToLobby: () => void;
  onReturnToWaiting?: () => Promise<void>;
  onReturnToRoom?: () => void;
  onReplay?: () => Promise<void>;
  readOnly?: boolean;
}

function claimToneClass(tone: TimeBombClaimBubble['tone']): string {
  switch (tone) {
    case 'defuse':
      return 'border-sky-300 bg-sky-50 text-sky-900';
    case 'danger':
      return 'border-rose-300 bg-rose-50 text-rose-900';
    case 'plea':
      return 'border-amber-300 bg-amber-50 text-amber-900';
    default:
      return 'border-stone-200 bg-white text-stone-800';
  }
}

export const TimeBombTabletopView: React.FC<TimeBombViewProps> = ({
  room,
  currentUserId,
  adapter,
  onBackToLobby,
  onReturnToWaiting,
  onReturnToRoom,
  onReplay,
  readOnly = false,
}) => {
  const isHost = !readOnly && room.meta.hostId === currentUserId;
  const roomCode = room.meta.code;
  const gameState = room.state as unknown as TimeBombGameState | undefined;
  const gamePhase = gameState?.phase;

  const [privateState, setPrivateState] = useState<TimeBombPrivateState | null>(null);
  const [revealSecret, setRevealSecret] = useState(false);
  const [activeSheet, setActiveSheet] = useState<null | 'chat' | 'claim' | 'rules'>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => adapter.getServerNow());
  const chat = useInGameChat({
    roomCode,
    bucket: `r${gameState?.round ?? 1}`,
    currentUserId,
    currentUserName: room.players[currentUserId]?.name || '玩家',
    currentUserColor: room.players[currentUserId]?.color,
    adapter,
    readOnly,
    isOpen: activeSheet === 'chat',
  });

  // Host-only refs
  const latestStateRef = useRef<TimeBombGameState | null>(null);
  const hostSecretRef = useRef<TimeBombHostSecret | null>(null);
  const hostPrivatesRef = useRef<Record<string, TimeBombPrivateState>>({});
  const pendingActionsRef = useRef<Record<string, Record<string, unknown>>>({});
  const processedIdsRef = useRef<Set<string>>(new Set());
  const offlineSinceRef = useRef<Map<string, number>>(new Map());
  const hostBusyRef = useRef(false);
  const roomPlayersRef = useRef(room.players);
  const finishedHistoryRef = useRef(false);
  const lastSoundKeyRef = useRef<string>('');
  const botClaimedIdsRef = useRef<Set<string>>(new Set());
  const botCutKeyRef = useRef<string>('');

  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 3200);
    return () => window.clearTimeout(t);
  }, [actionError]);

  useEffect(() => {
    roomPlayersRef.current = room.players;
  }, [room.players]);

  useEffect(() => {
    if (gameState) latestStateRef.current = gameState;
  }, [gameState]);

  // Smooth countdown clock
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(adapter.getServerNow());
    }, 250);
    return () => window.clearInterval(id);
  }, [adapter]);

  // Subscribe to MY secret role & round hand summary
  useEffect(() => {
    if (!adapter.subscribePrivateState) return;
    return adapter.subscribePrivateState(roomCode, currentUserId, (val) => {
      if (val) setPrivateState(val as unknown as TimeBombPrivateState);
    });
  }, [adapter, roomCode, currentUserId]);

  // Audio reactions driven by revealed card transitions
  const lastCutAt = gameState?.lastCut?.at ?? 0;
  const lastCutCard = gameState?.lastCut?.card ?? null;
  const bombShake =
    lastCutCard === 'bomb' && gamePhase === 'reveal' && nowTick - lastCutAt < 900;
  useEffect(() => {
    if (!lastCutAt || !lastCutCard) return;
    const key = `${lastCutAt}_${lastCutCard}`;
    if (lastSoundKeyRef.current === key) return;
    lastSoundKeyRef.current = key;
    if (lastCutCard === 'bomb') {
      sfx.wrong();
    } else if (lastCutCard === 'defuse') {
      sfx.correct();
    } else {
      sfx.click();
    }
  }, [lastCutAt, lastCutCard]);

  // Host: subscribe to host-only deck ledger (__host__) & incoming privateActions
  useEffect(() => {
    if (!isHost) return;
    const unsubs: Array<() => void> = [];

    if (adapter.subscribePrivateState) {
      unsubs.push(
        adapter.subscribePrivateState(roomCode, TIME_BOMB_HOST_KEY, (val) => {
          if (val) {
            hostSecretRef.current = val as unknown as TimeBombHostSecret;
          }
        })
      );
      for (const uid of Object.keys(room.players || {})) {
        unsubs.push(
          adapter.subscribePrivateState(roomCode, uid, (val) => {
            if (val) {
              hostPrivatesRef.current[uid] = val as unknown as TimeBombPrivateState;
            }
          })
        );
      }
    }

    if (adapter.subscribePrivateActions) {
      unsubs.push(
        adapter.subscribePrivateActions(roomCode, (actions) => {
          pendingActionsRef.current = actions || {};
        })
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isHost, adapter, roomCode, room.players]);

  // Host: authoritative 250ms loop (actions, timers, round transitions, end-game history)
  useEffect(() => {
    if (!isHost || !gamePhase || gamePhase === 'finished') return;

    const timer = window.setInterval(() => {
      if (hostBusyRef.current) return;
      const rawState = latestStateRef.current;
      const rawSecret = hostSecretRef.current;
      if (!rawState || !rawSecret || rawState.phase === 'finished') return;

      const now = adapter.getServerNow();
      const stateCopy = JSON.parse(JSON.stringify(rawState)) as TimeBombGameState;
      const secretCopy = JSON.parse(JSON.stringify(rawSecret)) as TimeBombHostSecret;
      const privCopy = JSON.parse(
        JSON.stringify(hostPrivatesRef.current)
      ) as Record<string, TimeBombPrivateState>;
      const prevPrivSnapshot = hostPrivatesRef.current;

      let dirty = normalizeTimeBombState(stateCopy, secretCopy);
      const processedIds: string[] = [];

      // 1. Process incoming actions ordered by timestamp
      const entries = Object.entries(pendingActionsRef.current || {})
        .filter(([id]) => !processedIdsRef.current.has(id))
        .sort((a, b) => (Number(a[1]?.at) || 0) - (Number(b[1]?.at) || 0));

      for (const [msgId, payload] of entries) {
        processedIdsRef.current.add(msgId);
        processedIds.push(msgId);
        if (payload && typeof payload.uid === 'string' && typeof payload.type === 'string') {
          if (
            applyTimeBombAction(
              stateCopy,
              secretCopy,
              privCopy,
              payload as unknown as TimeBombActionPayload,
              now
            )
          ) {
            dirty = true;
          }
        }
      }

      // 2. Run authoritative timers (claim -> playing, reveal -> next turn/round/end, turn timeout)
      if (tickTimeBomb(stateCopy, secretCopy, privCopy, now)) {
        dirty = true;
      }

      // 3. Fast-skip offline non-bot cutter after 5s grace so everyone isn't stuck waiting 45s
      if (stateCopy.phase === 'playing') {
        const cutterId = stateCopy.activeCutterId;
        const cutterPub = stateCopy.players[cutterId];
        const rp = roomPlayersRef.current?.[cutterId];
        const isOfflineHuman = Boolean(cutterPub && !cutterPub.isBot && rp && rp.online === false);
        if (isPlayerOfflinePastGrace(offlineSinceRef.current, cutterId, isOfflineHuman, now)) {
          if (applyTimeBombAction(stateCopy, secretCopy, privCopy, { uid: cutterId, type: 'auto_cut' }, now)) {
            dirty = true;
          }
        }
      } else {
        offlineSinceRef.current.clear();
      }

      pruneProcessedIds(processedIdsRef.current, 200, 100);

      if (!dirty && processedIds.length === 0) return;

      hostBusyRef.current = true;
      const writes: Array<Promise<unknown>> = [];

      try {
        if (processedIds.length > 0 && adapter.clearPrivateActions) {
          writes.push(adapter.clearPrivateActions(roomCode, processedIds));
        }

        if (dirty) {
          const cleanState = JSON.parse(JSON.stringify(stateCopy)) as TimeBombGameState;
          const cleanSecret = JSON.parse(JSON.stringify(secretCopy)) as TimeBombHostSecret;
          if (cleanState.round > rawState.round && adapter.clearGameChat) {
            writes.push(adapter.clearGameChat(roomCode, `r${rawState.round}`).catch(() => {}));
          }
          latestStateRef.current = cleanState;
          hostSecretRef.current = cleanSecret;
          hostPrivatesRef.current = privCopy;

          writes.push(
            adapter.setGameState(
              roomCode,
              cleanState as unknown as Record<string, unknown>
            )
          );
          if (adapter.patchPrivateStates) {
            const patch: Record<string, Record<string, unknown>> = {
              [TIME_BOMB_HOST_KEY]: cleanSecret as unknown as Record<string, unknown>,
            };
            for (const [uid, ps] of Object.entries(privCopy)) {
              if (JSON.stringify(prevPrivSnapshot[uid]) !== JSON.stringify(ps)) {
                patch[uid] = JSON.parse(JSON.stringify(ps)) as Record<string, unknown>;
              }
            }
            writes.push(adapter.patchPrivateStates(roomCode, patch));
          }

          if (cleanState.phase === 'finished' && !finishedHistoryRef.current) {
            finishedHistoryRef.current = true;
            const roomPatch: Record<string, unknown> = { 'meta/status': 'finished' };
            for (const uid of cleanState.playerOrder) {
              const won = cleanState.players[uid]?.revealedRole === cleanState.winnerTeam;
              roomPatch[`players/${uid}/score`] = won ? 100 : 0;
              roomPatch[`players/${uid}/correctCount`] =
                cleanState.players[uid]?.stats.defusesFound ?? 0;
            }
            writes.push(adapter.patchRoom(roomCode, roomPatch));
            if (room.meta.historyId && adapter.updateHistory) {
              const playersScored = Object.values(roomPlayersRef.current || {}).map((p) => {
                const won = cleanState.players[p.id]?.revealedRole === cleanState.winnerTeam;
                return {
                  ...p,
                  score: won ? 100 : 0,
                  correctCount: cleanState.players[p.id]?.stats.defusesFound ?? 0,
                };
              });
              writes.push(
                adapter
                  .updateHistory(room.meta.historyId, {
                    status: 'finished',
                    endedAt: now,
                    updatedAt: now,
                    players: buildHistoryPlayersMap(playersScored),
                  })
                  .catch(() => {})
              );
            }
          }
        }
      } catch (err) {
        console.warn('TimeBomb host write failed:', err);
        hostBusyRef.current = false;
        return;
      }

      void Promise.all(writes)
        .catch((err) => {
          console.warn('TimeBomb host write rejected:', err);
        })
        .finally(() => {
          hostBusyRef.current = false;
        });
    }, 250);

    return () => window.clearInterval(timer);
  }, [isHost, gamePhase, adapter, roomCode, room.meta.historyId]);

  const sendAction = useCallback(
    (payload: Omit<TimeBombActionPayload, 'uid'>) => {
      if (readOnly || !adapter.submitPrivateAction) return;
      void adapter
        .submitPrivateAction(roomCode, generateId('tb'), {
          uid: currentUserId,
          ...payload,
        })
        .catch(() => {
          setActionError('操作送出失敗，請確認網路連線後再試一次');
        });
    },
    [readOnly, adapter, roomCode, currentUserId]
  );

  // Host: Bot AI for bluffing claims at start of each round
  const currentRound = gameState?.round ?? 0;
  useEffect(() => {
    if (!isHost || (gamePhase !== 'claim' && gamePhase !== 'playing')) {
      return;
    }
    const curState = latestStateRef.current;
    if (!curState) return;

    const bots = curState.playerOrder
      .map((id) => curState.players[id])
      .filter((p) => p?.isBot && !botClaimedIdsRef.current.has(`r${currentRound}_${p.id}`));
    if (bots.length === 0) return;

    const timers = bots.map((bot, idx) => {
      const claimKey = `r${currentRound}_${bot.id}`;
      return window.setTimeout(() => {
        const priv = hostPrivatesRef.current[bot.id];
        if (!priv || !adapter.submitPrivateAction) return;
        botClaimedIdsRef.current.add(claimKey);
        const claim = buildBotClaim(priv.role, priv.handSummary);
        void adapter
          .submitPrivateAction(roomCode, generateId('tbb'), {
            uid: bot.id,
            type: 'claim',
            claimText: claim.text,
            claimTone: claim.tone,
          })
          .catch(() => {
            botClaimedIdsRef.current.delete(claimKey);
          });
      }, 900 + idx * 850 + Math.random() * 500);
    });

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [isHost, currentRound, gamePhase, adapter, roomCode]);

  // Host: Bot AI cuts a valid opponent card when it's a bot's turn
  const activeCutterId = gameState?.activeCutterId ?? '';
  const cutsThisRound = gameState?.cutsThisRound ?? 0;
  useEffect(() => {
    if (!isHost || gamePhase !== 'playing' || !activeCutterId) return;
    const curState = latestStateRef.current;
    const cutter = curState?.players?.[activeCutterId];
    if (!cutter?.isBot) return;

    const turnKey = `r${currentRound}_c${cutsThisRound}_${activeCutterId}`;
    if (botCutKeyRef.current === turnKey) return;
    botCutKeyRef.current = turnKey;
    let fired = false;

    const timer = window.setTimeout(() => {
      fired = true;
      const latest = latestStateRef.current;
      if (!latest || latest.phase !== 'playing' || latest.activeCutterId !== activeCutterId) {
        if (botCutKeyRef.current === turnKey) botCutKeyRef.current = '';
        return;
      }
      const valid = getValidCutTargets(latest, activeCutterId);
      if (valid.length === 0 || !adapter.submitPrivateAction) {
        if (botCutKeyRef.current === turnKey) botCutKeyRef.current = '';
        return;
      }
      const pick = valid[Math.floor(Math.random() * valid.length)];
      void adapter
        .submitPrivateAction(roomCode, generateId('tbc'), {
          uid: activeCutterId,
          type: 'cut',
          targetId: pick.targetId,
          slotIndex: pick.slotIndex,
        })
        .catch(() => {
          if (botCutKeyRef.current === turnKey) botCutKeyRef.current = '';
        });
    }, 1700 + Math.random() * 1400);

    return () => {
      window.clearTimeout(timer);
      if (!fired && botCutKeyRef.current === turnKey) {
        botCutKeyRef.current = '';
      }
    };
  }, [isHost, currentRound, cutsThisRound, activeCutterId, gamePhase, adapter, roomCode]);

  const orderedOpponents = useMemo(() => {
    if (!gameState) return [];
    const order = gameState.playerOrder;
    const myIdx = order.indexOf(currentUserId);
    const rotated =
      myIdx >= 0
        ? [...order.slice(myIdx + 1), ...order.slice(0, myIdx)]
        : order;
    return rotated
      .filter((id) => id !== currentUserId)
      .map((id) => gameState.players[id])
      .filter(Boolean);
  }, [gameState, currentUserId]);

  const opponentSeats = useMemo(
    () => computeOpponentArcSeats(orderedOpponents.length),
    [orderedOpponents.length]
  );

  if (!gameState) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center text-sm font-bold text-stone-500 shadow-sm">
        正在準備拆彈牌桌...
      </div>
    );
  }

  const me = gameState.players[currentUserId] || null;
  const isMyTurn =
    gameState.phase === 'playing' && gameState.activeCutterId === currentUserId;
  const activeCutter = gameState.players[gameState.activeCutterId] || null;
  const remainSec =
    gameState.phaseEndsAt > 0
      ? Math.max(0, Math.ceil((gameState.phaseEndsAt - nowTick) / 1000))
      : null;

  // ---------- Finished Full-Reveal Podium ----------
  if (gameState.phase === 'finished') {
    const defusersWon = gameState.winnerTeam === 'defuser';
    const sortedPlayers = gameState.playerOrder
      .map((id) => gameState.players[id])
      .filter(Boolean)
      .sort((a, b) => {
        const aWon = a.revealedRole === gameState.winnerTeam ? 1 : 0;
        const bWon = b.revealedRole === gameState.winnerTeam ? 1 : 0;
        if (bWon !== aWon) return bWon - aWon;
        return b.stats.defusesFound - a.stats.defusesFound;
      });

    return (
      <div className="mx-auto max-w-3xl space-y-5 rounded-3xl border border-stone-200 bg-white p-5 shadow-xl sm:p-7">
        <div className="text-center">
          <div
            className={`mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg ${
              defusersWon
                ? 'bg-gradient-to-br from-sky-600 to-indigo-800'
                : 'bg-gradient-to-br from-rose-700 to-stone-900'
            }`}
          >
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="inline-flex items-center gap-2 text-2xl font-black text-stone-900">
            {defusersWon ? (
              <Shield className="h-6 w-6 text-sky-600" />
            ) : (
              <Bomb className="h-6 w-6 text-rose-600" />
            )}
            <span>{defusersWon ? '拆彈小組獲勝' : '爆破客獲勝'}</span>
          </h2>
          <p className="mt-1 text-[14px] font-bold text-stone-500">
            {gameState.winReason === 'defused'
              ? `成功剪斷全部 ${gameState.defuseTotal} 條解除引線，危機解除`
              : gameState.winReason === 'bomb'
                ? '炸彈被引爆，倫敦陷入火海'
                : '4 輪結束仍未完成拆彈，爆破客任務成功'}
          </p>
          {gameState.unusedRole && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs font-bold text-stone-600">
              <span>未發出的隱藏身分牌：</span>
              <RolePill role={gameState.unusedRole} compact />
            </div>
          )}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {sortedPlayers.map((p) => {
            const won = p.revealedRole === gameState.winnerTeam;
            return (
              <div
                key={p.id}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
                  won
                    ? defusersWon
                      ? 'border-sky-300 bg-sky-50/75'
                      : 'border-rose-300 bg-rose-50/75'
                    : 'border-stone-200 bg-stone-50/60 opacity-85'
                }`}
              >
                <div className="-my-2 scale-75">
                  <CrewmateBody
                    color={p.color}
                    hat={p.hat}
                    seed={p.id}
                    facing="right"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[15px] font-black text-stone-900">
                      {p.name}
                      {p.id === currentUserId ? '（你）' : ''}
                    </span>
                    {p.revealedRole && <RolePill role={p.revealedRole} compact />}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-stone-500">
                    解除 {p.stats.defusesFound} 次 ・ 剪刀 {p.stats.cutsMade} 刀
                    {p.stats.hitBomb ? ' ・ 引爆炸彈' : ''}
                  </div>
                </div>
                {won && <Award className="h-5 w-5 shrink-0 text-amber-500" />}
              </div>
            );
          })}
        </div>

        <div className="space-y-3 pt-2">
          {!isHost && !readOnly && (
            <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-center text-[13.5px] font-bold text-amber-900 shadow-sm">
              <span className="inline-block h-2 w-2 shrink-0 animate-ping rounded-full bg-amber-500" />
              <span>等待房主重開房間，重開後將自動進入新一局</span>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2.5">
            {isHost && (
              <>
                {onReplay && (
                  <button
                    type="button"
                    onClick={() => void onReplay()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-slate-900 px-6 py-3 text-[14.5px] font-black text-amber-200 shadow-lg transition hover:bg-slate-800 active:scale-95"
                  >
                    <RotateCcw className="h-4 w-4" /> 再來一局
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (onReturnToWaiting) {
                      void onReturnToWaiting();
                      return;
                    }
                    void adapter.patchRoom(roomCode, {
                      'meta/status': 'waiting',
                      'meta/historyId': null,
                      ...buildReturnToWaitingPlayersPatch(room, adapter.getServerNow()),
                    });
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-5 py-3 text-[14px] font-bold text-stone-700 shadow-sm transition hover:bg-stone-50"
                >
                  回到等待室調整設定
                </button>
              </>
            )}
            {!isHost && !readOnly && onReturnToRoom && (
              <button
                type="button"
                onClick={onReturnToRoom}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-5 py-3 text-[14px] font-bold text-stone-700 shadow-sm transition hover:bg-stone-50"
              >
                <ArrowLeft className="h-4 w-4" /> 回到房間
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={onBackToLobby}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-5 py-3 text-[14px] font-bold text-stone-600 transition hover:bg-stone-50"
              >
                <LogOut className="h-4 w-4" /> 離開房間
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- Active Boutique Baize Tabletop UI ----------
  const lastCut = gameState.lastCut;
  const lastCutterName = lastCut ? gameState.players[lastCut.cutterId]?.name : '';
  const lastTargetName = lastCut ? gameState.players[lastCut.targetId]?.name : '';

  return (
    <motion.div
      animate={
        bombShake
          ? { x: [0, -10, 10, -8, 8, -4, 4, 0], y: [0, 5, -5, 4, -4, 0] }
          : { x: 0, y: 0 }
      }
      transition={{ duration: 0.55 }}
      className="space-y-2 pb-24 sm:pb-6"
    >
      {/* Unified Slim Top HUD */}
      <GameHudBar
        leftPill={`第 ${gameState.round}/${gameState.maxRounds} 輪`}
        leftTone="dark"
        centerText={
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-sky-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              解除 {gameState.defuseFound}/{gameState.defuseTotal}
            </span>
            <span className="hidden text-stone-300 sm:inline">|</span>
            <span className="hidden sm:inline">
              剪線 {gameState.cutsThisRound}/{gameState.cutsPerRound}
            </span>
          </span>
        }
        timerSec={
          gameState.phase === 'playing' || gameState.phase === 'claim'
            ? remainSec
            : null
        }
        timerUrgent={remainSec !== null && remainSec <= 10}
        actions={[
          {
            key: 'rules',
            label: '規則',
            title: '規則速查卡',
            icon: <BookOpen className="h-4 w-4" />,
            onClick: () => {
              sfx.click();
              setActiveSheet('rules');
            },
          },
        ]}
      />

      {actionError && (
        <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[13px] font-bold text-rose-700 shadow-xs">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Main Emerald Baize Tabletop */}
      <div className="table-felt-bomb relative overflow-hidden rounded-[28px] border-2 border-amber-600/65 px-2.5 py-3 shadow-xl sm:px-5 sm:py-4">
        <div className="table-grain-overlay pointer-events-none absolute inset-0" />
        <div className="table-vignette-overlay pointer-events-none absolute inset-0" />
        <span className="pointer-events-none absolute left-2.5 top-2.5 h-2 w-2 rounded-full bg-amber-300/65 shadow" />
        <span className="pointer-events-none absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-amber-300/65 shadow" />
        <div className="pointer-events-none absolute inset-6 rounded-full border border-amber-300/12" />

        {/* Compact Status Pill inside felt */}
        <div className="wood-rim relative z-10 mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-black/40 px-3 py-1.5 text-[13px] font-black text-white">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                isMyTurn ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
              }`}
            />
            <span className="truncate">
              {gameState.phase === 'claim'
                ? `報牌準備（${remainSec ?? 0}s）— 先宣告解除引線數量`
                : isMyTurn
                  ? '輪到你剪線，點擊任一位對手的蓋牌'
                  : `等待「${activeCutter?.name || '玩家'}」剪線`}
            </span>
          </div>
          <span className="shrink-0 font-mono text-xs text-amber-200 tabular-nums sm:hidden">
            {gameState.cutsThisRound}/{gameState.cutsPerRound}刀
          </span>
        </div>

        {/* Opponent Seats Grid (Mobile 2-col) / Arc (Desktop) */}
        <div className="relative z-10 grid grid-cols-2 gap-2.5 sm:block sm:min-h-[290px]">
          {orderedOpponents.map((opp, idx) => {
            const seat = opponentSeats[idx] || { x: 50, y: 20, side: 'top' };
            const hasScissors = gameState.activeCutterId === opp.id;
            return (
              <div
                key={opp.id}
                style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                className="flex flex-col items-stretch sm:absolute sm:w-[220px] sm:-translate-x-1/2 sm:-translate-y-1/2"
              >
                <AnimatePresence>
                  {opp.claim && (
                    <motion.div
                      key={opp.claim.id}
                      initial={{ opacity: 0, y: 6, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className={`mb-1 self-center max-w-[160px] truncate rounded-full border px-2.5 py-0.5 text-xs font-black shadow-md ${claimToneClass(
                        opp.claim.tone
                      )}`}
                    >
                      {opp.claim.text}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div
                  className={`card-physical relative flex flex-col gap-1.5 rounded-2xl border p-2.5 backdrop-blur-xs transition ${
                    hasScissors
                      ? 'border-amber-300 bg-amber-500/20 ring-2 ring-amber-300/75'
                      : 'border-amber-200/20 bg-slate-950/60'
                  }`}
                >
                  {hasScissors && (
                    <motion.span
                      animate={{ rotate: [-10, 12, -10] }}
                      transition={{ repeat: Infinity, duration: 1.15 }}
                      className="absolute -top-2.5 right-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-black leading-none text-slate-950 shadow"
                    >
                      <WireCuttersIcon className="h-3.5 w-3.5" />
                      持刀
                    </motion.span>
                  )}

                  <div className="flex items-center gap-2 min-w-0">
                    <div className="-my-3 shrink-0 scale-[0.58]">
                      <CrewmateBody
                        color={opp.color}
                        hat={opp.hat}
                        seed={opp.id}
                        facing={seat.side === 'right' ? 'left' : 'right'}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-black leading-tight text-white">
                        {opp.name}
                      </div>
                      <div className="text-xs font-semibold text-emerald-100/75">
                        {isMyTurn ? '點牌剪線' : `${(opp.slots || []).length} 張引線`}
                      </div>
                    </div>
                  </div>

                  {/* Opponent Wire Cards */}
                  <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
                    {(opp.slots || []).map((slot, sIdx) => (
                      <TimeBombCardSlot
                        key={`${opp.id}-${gameState.round}-${sIdx}`}
                        index={sIdx}
                        size="sm"
                        revealed={slot?.revealed ?? null}
                        interactive={isMyTurn}
                        disabled={!isMyTurn}
                        highlightCut={
                          lastCut?.targetId === opp.id && lastCut?.slotIndex === sIdx
                        }
                        onClick={() => {
                          sfx.click();
                          sendAction({
                            type: 'cut',
                            targetId: opp.id,
                            slotIndex: sIdx,
                          });
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Mini recent cut log pills */}
        {(gameState.history || []).length > 0 && (
          <div className="relative z-10 mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            {(gameState.history || []).slice(-3).map((item) => (
              <span
                key={item.id}
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  item.card === 'defuse'
                    ? 'bg-sky-500/35 text-sky-100'
                    : item.card === 'bomb'
                      ? 'bg-rose-600/85 text-white'
                      : 'bg-black/35 text-emerald-100'
                }`}
              >
                {item.cutterName}→{item.targetName}：
                {item.card === 'defuse'
                  ? '解除引線'
                  : item.card === 'bomb'
                    ? '炸彈'
                    : '安全引線'}
              </span>
            ))}
          </div>
        )}

        {/* Parchment Hold-to-Peek Secret + My Shuffled Cards */}
        <div className="wood-rim relative z-10 mt-3 rounded-2xl border border-amber-200/35 bg-[#f5efe2] p-2.5 text-stone-900">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <HoldToPeekButton
              revealed={revealSecret}
              onChange={(show) => setRevealSecret(show)}
              hiddenLabel="點一下查看身分與手牌"
              revealedContent={
                privateState ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span>{privateState.role === 'defuser' ? '拆彈小組' : '爆破客'}</span>
                    <span className="font-mono text-xs opacity-90">
                      解{privateState.handSummary.defuse} 安{privateState.handSummary.safe}
                      {privateState.handSummary.bomb > 0
                        ? ` 彈${privateState.handSummary.bomb}`
                        : ''}
                    </span>
                  </span>
                ) : (
                  '載入中'
                )
              }
              revealedClassName={
                privateState?.role === 'defuser'
                  ? 'bg-sky-800 border-sky-950 text-white'
                  : 'bg-rose-800 border-rose-950 text-white'
              }
            />

            {me?.id === gameState.activeCutterId && (
              <span className="token-chip inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[13px] font-black text-slate-950">
                <WireCuttersIcon className="h-3.5 w-3.5" />
                持刀中
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {(me?.slots || []).map((slot, sIdx) => (
              <TimeBombCardSlot
                key={`me-${gameState.round}-${sIdx}`}
                index={sIdx}
                size="md"
                revealed={slot?.revealed ?? null}
                interactive={false}
                highlightCut={
                  lastCut?.targetId === currentUserId && lastCut?.slotIndex === sIdx
                }
              />
            ))}
          </div>

          {me?.claim && (
            <div className="mt-2 text-center">
              <span
                className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-black ${claimToneClass(
                  me.claim.tone
                )}`}
              >
                你的宣告：{me.claim.text}
              </span>
            </div>
          )}
        </div>

        {/* Dramatic Card Reveal Overlay */}
        <AnimatePresence>
          {gameState.phase === 'reveal' && lastCut && (
            <motion.div
              key={`reveal-${lastCut.at}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 z-30 flex flex-col items-center justify-center backdrop-blur-[2px] ${
                lastCut.card === 'bomb'
                  ? 'bg-rose-950/80'
                  : lastCut.card === 'defuse'
                    ? 'bg-sky-950/75'
                    : 'bg-slate-950/70'
              }`}
            >
              <motion.div
                initial={{ rotateY: 90, scale: 0.7 }}
                animate={{ rotateY: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="h-48 w-34"
              >
                <WireCardFace kind={lastCut.card} size="lg" />
              </motion.div>
              <div className="mt-3 rounded-full bg-black/55 px-4 py-1.5 text-[15px] font-black text-white">
                {lastCutterName} 剪了 {lastTargetName} 的線
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Round End Reshuffle Overlay */}
        <AnimatePresence>
          {gameState.phase === 'round_end' && (
            <motion.div
              key={`round-end-${gameState.round}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/82 p-5 text-center text-white backdrop-blur-[2px]"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300">
                <Shuffle className="h-7 w-7" />
              </div>
              <h3 className="mt-3 text-xl font-black">
                第 {gameState.round} 輪結束
              </h3>
              <p className="mt-1.5 text-[13.5px] font-bold text-slate-300">
                回收未剪開牌堆重新洗牌，下一輪每人 {Math.max(2, 5 - gameState.round)} 張
              </p>
              {gameState.autoNextRound && remainSec !== null ? (
                <div className="mt-4 rounded-full bg-amber-400 px-4 py-1.5 font-mono text-[14px] font-black text-slate-950 tabular-nums">
                  {remainSec}s 後自動發牌
                </div>
              ) : isHost ? (
                <button
                  type="button"
                  onClick={() => sendAction({ type: 'next_round' })}
                  className="mt-4 cursor-pointer rounded-2xl bg-amber-400 px-6 py-2.5 text-[14.5px] font-black text-slate-950 hover:bg-amber-300"
                >
                  開始第 {gameState.round + 1} 輪
                </button>
              ) : (
                <div className="mt-4 text-[13.5px] font-bold text-amber-200">
                  等待房主發牌...
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Unified Bottom Dock (Chat & Claims collapsed by default!) */}
      <TabletopDockBar
        items={[
          {
            key: 'chat',
            label: '聊天',
            icon: <MessageCircle className="h-4 w-4" />,
            badge: chat.unreadCount,
            active: activeSheet === 'chat',
            onClick: () => {
              sfx.click();
              setActiveSheet('chat');
            },
          },
          {
            key: 'claim',
            label: '宣告報牌',
            icon: <Megaphone className="h-4 w-4" />,
            active: activeSheet === 'claim',
            onClick: () => {
              sfx.click();
              setActiveSheet('claim');
            },
          },
        ]}
      />

      {/* Shared Bottom Sheets */}
      <TabletopSheet
        open={activeSheet === 'chat'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <MessageCircle className="h-4 w-4" />
            <span>即時聊天室（第 {gameState.round} 輪）</span>
          </>
        }
        accentClass="bg-emerald-950 text-amber-200"
      >
        <InGameChatSheetBody
          chat={chat}
          currentUserId={currentUserId}
          readOnly={readOnly}
        />
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'claim'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <Megaphone className="h-4 w-4" />
            <span>宣告報牌</span>
          </>
        }
        accentClass="bg-emerald-950 text-amber-200"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {TIME_BOMB_CLAIM_PRESETS.slice(0, 6).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                sfx.click();
                sendAction({
                  type: 'claim',
                  claimText: preset.text,
                  claimTone: preset.tone,
                });
                setActiveSheet(null);
              }}
              className={`cursor-pointer rounded-xl border px-3 py-3 text-[14px] font-black transition hover:brightness-95 active:scale-95 ${claimToneClass(
                preset.tone
              )}`}
            >
              {preset.text}
            </button>
          ))}
        </div>
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'rules'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <BookOpen className="h-4 w-4" />
            <span>驚爆倫敦・規則速查卡</span>
          </>
        }
        accentClass="bg-emerald-900 text-white"
      >
        <div className="space-y-4 text-[14px]">
          <div>
            <h4 className="mb-1.5 font-black text-stone-900">隱藏陣營</h4>
            <p className="text-stone-700">
              <strong>拆彈小組（好人）</strong>：找齊場上所有「解除引線」。
            </p>
            <p className="mt-1 text-stone-700">
              <strong>爆破客（壞人）</strong>：誤導好人剪中「炸彈線」，或拖完 4 輪不讓好人集齊解除引線。
            </p>
          </div>
          <div>
            <h4 className="mb-1.5 font-black text-stone-900">每一輪流程</h4>
            <ul className="list-disc space-y-1 pl-4 text-stone-700">
              <li>每輪每人面朝下發放引線牌（第 1→4 輪依序為 <strong>5 → 4 → 3 → 2 張</strong>）。</li>
              <li>查看手牌後蓋牌打亂，自由報牌宣告解除引線與炸彈數量。</li>
              <li>輪流剪斷<strong>其他玩家</strong>面前的 1 張引線牌，被剪到的人成為下一位持刀者。</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-1.5 font-black text-stone-900">勝利條件</h4>
            <ul className="list-disc space-y-1 pl-4 text-stone-700">
              <li><strong>拆彈小組勝</strong>：集齊全部 <strong>{gameState.defuseTotal} 條解除引線</strong>。</li>
              <li><strong>爆破客勝</strong>：剪中炸彈線，或 4 輪結束仍未集齊解除引線。</li>
            </ul>
          </div>
          <div className="rounded-xl bg-stone-100 px-3 py-2 text-[13px] font-bold text-stone-600">
            本場配置：{gameState.rolePoolHint}
          </div>
        </div>
      </TabletopSheet>
    </motion.div>
  );
};
