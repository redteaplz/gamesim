import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LogOut,
  MessageSquareQuote,
  Moon,
  RotateCcw,
  ScrollText,
  Skull,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';
import { CrewmateBody } from '../../components/CrewmateAvatar';
import { buildHistoryPlayersMap } from '../../platform/gameHistory';
import { buildReturnToWaitingPlayersPatch } from '../../platform/plazaRewards';
import type { RoomAdapter, RoomData } from '../../platform/types';
import { generateId, sfx } from '../../platform/utils';
import { computeOpponentArcSeats } from '../card-core/tableLayout';
import { RuleGuideButton, RuleGuideModal } from '../card-core/RuleGuideModal';
import { InGameChatPanel } from '../card-core/InGameChatPanel';
import {
  isPlayerOfflinePastGrace,
  pruneProcessedIds,
} from '../card-core/progressionSafety';
import {
  NIGHT_PHASES,
  NINJA_CARD_DEFS,
  NINJA_HOST_KEY,
  NINJA_QUICK_CHATS,
} from './cards';
import { HouseCardView, NinjaCardView } from './NinjaCard';
import { NinjaFxOverlay, NinjaPhaseSummaryBar } from './NinjaFxOverlay';
import {
  applyNinjaAction,
  chooseBotAction,
  normalizeNinjaHostSecret,
  normalizeNinjaPrivateState,
  normalizeNinjaState,
  tickNinjaSimulation,
} from './ninjaLogic';
import type {
  NinjaActionPayload,
  NinjaGameState,
  NinjaHostSecret,
  NinjaPrivateState,
  NinjaSpeechBubble,
} from './types';

interface NightOfTheNinjaViewProps {
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  onBackToLobby: () => void;
  onReturnToWaiting?: () => Promise<void>;
  onReturnToRoom?: () => void;
  onReplay?: () => Promise<void>;
  readOnly?: boolean;
}

function speechToneClass(tone: NinjaSpeechBubble['tone']): string {
  switch (tone) {
    case 'lotus':
      return 'border-teal-300 bg-teal-50 text-teal-900';
    case 'crane':
      return 'border-rose-300 bg-rose-50 text-rose-900';
    case 'warn':
      return 'border-amber-300 bg-amber-50 text-amber-900';
    default:
      return 'border-stone-200 bg-white text-stone-800';
  }
}

export const NightOfTheNinjaView: React.FC<NightOfTheNinjaViewProps> = ({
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
  const gameState = room.state as unknown as NinjaGameState | undefined;
  const gamePhase = gameState?.phase;

  const [privateState, setPrivateState] = useState<NinjaPrivateState | null>(null);
  const [revealSecret, setRevealSecret] = useState(true);
  const [callSelection, setCallSelection] = useState<{ key: string; ids: string[] }>({
    key: '',
    ids: [],
  });
  const [targetSelection, setTargetSelection] = useState<{ key: string; ids: string[] }>({
    key: '',
    ids: [],
  });
  const [chatOpen, setChatOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => adapter.getServerNow());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Host simulation refs
  const latestStateRef = useRef<NinjaGameState | null>(null);
  const hostSecretRef = useRef<NinjaHostSecret | null>(null);
  const hostPrivatesRef = useRef<Record<string, NinjaPrivateState>>({});
  const pendingActionsRef = useRef<Record<string, Record<string, unknown>>>({});
  const processedIdsRef = useRef<Set<string>>(new Set());
  const hostBusyRef = useRef(false);
  const roomPlayersRef = useRef(room.players);
  const finishedHistoryRef = useRef(false);
  const lastToastIdRef = useRef<string | null>(null);
  const botTickKeyRef = useRef<string>('');
  const lastLogIdRef = useRef<string | null>(null);
  const offlineSinceRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    roomPlayersRef.current = room.players;
  }, [room.players]);

  useEffect(() => {
    if (gameState) latestStateRef.current = gameState;
  }, [gameState]);

  const activeQueueIdx = gameState?.activeQueueIdx ?? 0;
  const nightPhase = gameState?.nightPhase ?? null;
  const selectionKey = `${gameState?.round ?? 0}_${gamePhase ?? ''}_${nightPhase ?? ''}_${activeQueueIdx}`;
  const selectedCallIds = callSelection.key === selectionKey ? callSelection.ids : [];
  const selectedTargetIds =
    targetSelection.key === selectionKey ? targetSelection.ids : [];
  const setSelectedCallIds = (updater: (prev: string[]) => string[]) => {
    setCallSelection((cur) => ({
      key: selectionKey,
      ids: updater(cur.key === selectionKey ? cur.ids : []),
    }));
  };
  const setSelectedTargetIds = (updater: (prev: string[]) => string[]) => {
    setTargetSelection((cur) => ({
      key: selectionKey,
      ids: updater(cur.key === selectionKey ? cur.ids : []),
    }));
  };

  // Smooth countdown clock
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
      const raw = val as unknown as NinjaPrivateState | null;
      if (!raw) return;
      const next = normalizeNinjaPrivateState({ ...raw });
      setPrivateState(next);
      if (next.toast?.id && next.toast.id !== lastToastIdRef.current) {
        lastToastIdRef.current = next.toast.id;
        setToastMsg(next.toast.text);
      }
    });
  }, [adapter, roomCode, currentUserId]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 4000);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Audio cue on kills / round wins
  const latestLog = gameState?.logs?.[gameState.logs.length - 1] ?? null;
  useEffect(() => {
    if (!latestLog?.id || latestLog.id === lastLogIdRef.current) return;
    lastLogIdRef.current = latestLog.id;
    if (latestLog.tone === 'kill') sfx.wrong();
    else if (latestLog.tone === 'win') sfx.correct();
  }, [latestLog?.id, latestLog?.tone]);

  // Host: subscribe to host ledger (__host__), player privateStates, and privateActions
  const playerIdsKey = useMemo(
    () => Object.keys(room.players || {}).sort().join(','),
    [room.players]
  );
  useEffect(() => {
    if (!isHost) return;
    const unsubs: Array<() => void> = [];
    const playerIds = playerIdsKey ? playerIdsKey.split(',') : [];

    if (adapter.subscribePrivateState) {
      unsubs.push(
        adapter.subscribePrivateState(roomCode, NINJA_HOST_KEY, (val) => {
          if (val) hostSecretRef.current = normalizeNinjaHostSecret(val as unknown as NinjaHostSecret);
        })
      );
      for (const uid of playerIds) {
        unsubs.push(
          adapter.subscribePrivateState(roomCode, uid, (val) => {
            if (val) {
              hostPrivatesRef.current[uid] = normalizeNinjaPrivateState(
                val as unknown as NinjaPrivateState
              );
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
  }, [isHost, adapter, roomCode, playerIdsKey]);

  // Host: 250ms authoritative loop
  useEffect(() => {
    if (!isHost || !gamePhase || gamePhase === 'finished') return;

    const timer = window.setInterval(() => {
      if (hostBusyRef.current) return;
      const rawState = latestStateRef.current;
      const rawSecret = hostSecretRef.current;
      if (!rawState || !rawSecret || rawState.phase === 'finished') return;

      const now = adapter.getServerNow();
      const stateCopy = normalizeNinjaState(
        JSON.parse(JSON.stringify(rawState)) as NinjaGameState
      );
      const secretCopy = normalizeNinjaHostSecret(
        JSON.parse(JSON.stringify(rawSecret)) as NinjaHostSecret
      );
      const privCopy = JSON.parse(
        JSON.stringify(hostPrivatesRef.current)
      ) as Record<string, NinjaPrivateState>;
      for (const p of Object.values(privCopy)) {
        if (p) normalizeNinjaPrivateState(p);
      }
      const prevPrivSnap = hostPrivatesRef.current;

      let dirty = false;
      const processedIds: string[] = [];

      const entries = Object.entries(pendingActionsRef.current || {})
        .filter(([id]) => !processedIdsRef.current.has(id))
        .sort((a, b) => (Number(a[1]?.at) || 0) - (Number(b[1]?.at) || 0));

      for (const [msgId, payload] of entries) {
        processedIdsRef.current.add(msgId);
        processedIds.push(msgId);
        if (payload && typeof payload.uid === 'string' && typeof payload.type === 'string') {
          if (
            applyNinjaAction(
              stateCopy,
              secretCopy,
              privCopy,
              payload as unknown as NinjaActionPayload,
              now
            )
          ) {
            dirty = true;
          }
        }
      }

      // Auto-act players who stay offline past grace so the table never stalls
      const isActionablePhase =
        stateCopy.phase === 'draft_1' ||
        stateCopy.phase === 'draft_2' ||
        stateCopy.phase === 'phase_call' ||
        stateCopy.phase === 'react_window' ||
        stateCopy.phase === 'phase_resolve';
      const startPhase = stateCopy.phase;
      const startNightPhase = stateCopy.nightPhase;
      for (const uid of stateCopy.playerOrder || []) {
        if (stateCopy.phase !== startPhase || stateCopy.nightPhase !== startNightPhase) {
          break;
        }
        const pub = stateCopy.players[uid];
        if (!pub || pub.isBot) continue;
        const isOffline = roomPlayersRef.current?.[uid]?.online === false;
        const pastGrace = isPlayerOfflinePastGrace(
          offlineSinceRef.current,
          uid,
          isOffline,
          now
        );
        if (pastGrace && isActionablePhase) {
          const autoAct = chooseBotAction(stateCopy, secretCopy, privCopy, uid);
          if (autoAct && applyNinjaAction(stateCopy, secretCopy, privCopy, autoAct, now)) {
            dirty = true;
          }
        }
      }

      if (tickNinjaSimulation(stateCopy, secretCopy, privCopy, now)) {
        dirty = true;
      }

      pruneProcessedIds(processedIdsRef.current, 240, 120);

      if (!dirty && processedIds.length === 0) return;

      hostBusyRef.current = true;
      const writes: Array<Promise<unknown>> = [];

      try {
        if (processedIds.length > 0 && adapter.clearPrivateActions) {
          writes.push(adapter.clearPrivateActions(roomCode, processedIds));
        }

        if (dirty) {
          const cleanState = JSON.parse(JSON.stringify(stateCopy)) as NinjaGameState;
          const cleanSecret = JSON.parse(JSON.stringify(secretCopy)) as NinjaHostSecret;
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
              [NINJA_HOST_KEY]: cleanSecret as unknown as Record<string, unknown>,
            };
            for (const [uid, ps] of Object.entries(privCopy)) {
              if (JSON.stringify(prevPrivSnap[uid]) !== JSON.stringify(ps)) {
                patch[uid] = JSON.parse(JSON.stringify(ps)) as Record<string, unknown>;
              }
            }
            writes.push(adapter.patchPrivateStates(roomCode, patch));
          }

          if (cleanState.phase === 'finished' && !finishedHistoryRef.current) {
            finishedHistoryRef.current = true;
            const roomPatch: Record<string, unknown> = { 'meta/status': 'finished' };
            for (const uid of cleanState.playerOrder) {
              roomPatch[`players/${uid}/score`] = cleanState.players[uid]?.finalScore ?? 0;
            }
            writes.push(adapter.patchRoom(roomCode, roomPatch));
            if (room.meta.historyId && adapter.updateHistory) {
              const playersScored = Object.values(roomPlayersRef.current || {}).map((p) => ({
                ...p,
                score: cleanState.players[p.id]?.finalScore ?? 0,
              }));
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
        console.warn('Ninja host write failed:', err);
        hostBusyRef.current = false;
        return;
      }

      void Promise.all(writes)
        .catch((err) => {
          console.warn('Ninja host write rejected:', err);
        })
        .finally(() => {
          hostBusyRef.current = false;
        });
    }, 250);

    return () => window.clearInterval(timer);
  }, [isHost, gamePhase, adapter, roomCode, room.meta.historyId]);

  // Host: Bot AI auto-action driver
  const botRound = gameState?.round ?? 0;
  const activeQueueStep = gameState?.playQueue?.[activeQueueIdx]?.step ?? '';
  const botKey = `${botRound}_${gamePhase}_${nightPhase ?? ''}_${activeQueueIdx}_${activeQueueStep}_${gameState?.pendingKill?.targetId ?? ''}`;
  useEffect(() => {
    if (!isHost || !gamePhase || gamePhase === 'finished' || gamePhase === 'round_reveal') {
      return;
    }
    if (botTickKeyRef.current === botKey) return;
    botTickKeyRef.current = botKey;
    let fired = false;

    const timer = window.setTimeout(() => {
      fired = true;
      const st = latestStateRef.current;
      const hs = hostSecretRef.current;
      if (!st || !hs) {
        if (botTickKeyRef.current === botKey) botTickKeyRef.current = '';
        return;
      }
      if (st.phase === 'finished') return;
      const bots = (st.playerOrder || []).filter((id) => st.players[id]?.isBot);
      for (const botId of bots) {
        const act = chooseBotAction(st, hs, hostPrivatesRef.current, botId);
        if (act && adapter.submitPrivateAction) {
          void adapter
            .submitPrivateAction(roomCode, generateId('nb'), {
              ...act,
            })
            .catch(() => {
              if (botTickKeyRef.current === botKey) botTickKeyRef.current = '';
            });
        }
      }
    }, 1100 + Math.random() * 800);

    return () => {
      window.clearTimeout(timer);
      if (!fired && botTickKeyRef.current === botKey) {
        botTickKeyRef.current = '';
      }
    };
  }, [isHost, botKey, gamePhase, adapter, roomCode]);

  const sendAction = useCallback(
    (payload: Omit<NinjaActionPayload, 'uid'>) => {
      if (readOnly || !adapter.submitPrivateAction) return;
      void adapter
        .submitPrivateAction(roomCode, generateId('na'), {
          uid: currentUserId,
          ...payload,
        })
        .catch(() => {
          setToastMsg('⚠️ 操作送出失敗，請確認網路連線後再試一次');
        });
    },
    [readOnly, adapter, roomCode, currentUserId]
  );

  const orderedOpponents = useMemo(() => {
    if (!gameState) return [];
    const order = gameState.playerOrder;
    const myIdx = order.indexOf(currentUserId);
    const rotated =
      myIdx >= 0 ? [...order.slice(myIdx + 1), ...order.slice(0, myIdx)] : order;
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
        正在布置忍者暗夜牌桌...
      </div>
    );
  }

  const me = gameState.players[currentUserId] || null;
  const remainSec =
    gameState.phaseEndsAt > 0
      ? Math.max(0, Math.ceil((gameState.phaseEndsAt - nowTick) / 1000))
      : null;

  const activeQueueItem =
    gameState.phase === 'phase_resolve'
      ? (gameState.playQueue || [])[gameState.activeQueueIdx] || null
      : null;
  const isMyResolveTurn = Boolean(
    activeQueueItem && activeQueueItem.playerId === currentUserId
  );
  const needsTargetPick = Boolean(
    isMyResolveTurn && activeQueueItem?.step === 'pick_target'
  );
  const isShapeshifterPick = Boolean(
    needsTargetPick && activeQueueItem?.card.type === 'shapeshifter'
  );
  const isReacting = Boolean(
    gameState.phase === 'react_window' &&
      gameState.pendingKill?.targetId === currentUserId
  );
  const matchingCallCards =
    gameState.phase === 'phase_call' && gameState.nightPhase
      ? (privateState?.hand || []).filter((c) => c.timing === gameState.nightPhase)
      : [];

  // ---------- Finished Podium ----------
  if (gameState.phase === 'finished') {
    const safeWinnerIds = Array.isArray(gameState.winnerIds) ? gameState.winnerIds : [];
    const ranked = (gameState.playerOrder || [])
      .map((id) => gameState.players[id])
      .filter(Boolean)
      .sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0));

    return (
      <div className="mx-auto max-w-3xl space-y-4 rounded-3xl border border-indigo-200 bg-white p-5 shadow-xl sm:p-7">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 text-white shadow-lg">
            <Trophy className="h-9 w-9" />
          </div>
          <h2 className="text-2xl font-black text-stone-900 sm:text-3xl">
            🏆 忍者之夜落幕！
          </h2>
          <p className="mt-1 text-xs font-bold text-stone-500 sm:text-sm">
            {safeWinnerIds
              .map((id) => gameState.players[id]?.name)
              .filter(Boolean)
              .join('、')}{' '}
            榮登暗夜影王！（目標 {gameState.targetScore} 分）
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {ranked.map((p) => {
            const isWin = safeWinnerIds.includes(p.id);
            return (
              <div
                key={p.id}
                className={`flex items-center gap-3 rounded-2xl border p-3 ${
                  isWin
                    ? 'border-amber-300 bg-amber-50'
                    : 'border-stone-200 bg-stone-50/70'
                }`}
              >
                <div className="scale-75">
                  <CrewmateBody color={p.color} hat={p.hat} seed={p.id} facing="right" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-black text-stone-900">
                      {p.name}
                      {p.id === currentUserId ? '（你）' : ''}
                    </span>
                    {isWin && <span>👑</span>}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10.5px] font-bold text-stone-500">
                    <span>{p.revealedHouse?.label}</span>
                    <span>・標記：</span>
                    {(p.finalTokens || []).map((v, i) => (
                      <span
                        key={i}
                        className="rounded bg-amber-200/80 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-900"
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="font-mono text-xl font-black text-indigo-800">
                  {p.finalScore ?? 0}
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-3 pt-2">
          {!isHost && !readOnly && (
            <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-center text-xs font-bold text-amber-900 shadow-sm sm:text-sm">
              <span className="inline-block h-2 w-2 shrink-0 animate-ping rounded-full bg-amber-500" />
              <span>等待房主重開房間，重開後將自動進入新一局...</span>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2.5">
            {isHost && (
              <>
                {onReplay && (
                  <button
                    type="button"
                    onClick={() => void onReplay()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-6 py-2.5 text-sm font-black text-white shadow-lg shadow-rose-200 transition hover:brightness-105 active:scale-95"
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
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-5 py-2.5 text-sm font-bold text-stone-700 shadow-sm transition hover:bg-stone-50"
                >
                  回到等待室調整設定
                </button>
              </>
            )}
            {!isHost && !readOnly && onReturnToRoom && (
              <button
                type="button"
                onClick={onReturnToRoom}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-5 py-2.5 text-sm font-bold text-stone-700 shadow-sm transition hover:bg-stone-50"
              >
                <ArrowLeft className="h-4 w-4" /> 回到房間
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={onBackToLobby}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-5 py-2.5 text-sm font-bold text-stone-600 transition hover:bg-stone-50"
              >
                <LogOut className="h-4 w-4" /> 離開房間
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- Active Tabletop ----------
  const activePrompt = privateState?.activePrompt || null;

  return (
    <div className="space-y-2">
      {/* Top Status & 5-Phase Night Timeline */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200/80 bg-white/95 px-3 py-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1 text-xs font-black text-amber-300">
            <Moon className="h-3.5 w-3.5" /> 第 {gameState.round} 夜
          </span>
          {NIGHT_PHASES.map((ph, idx) => {
            const active = gameState.nightPhase === ph.id;
            const passed =
              gameState.nightPhaseIndex > idx || gameState.phase === 'round_reveal';
            return (
              <span
                key={ph.id}
                className={`rounded-lg px-2 py-0.5 text-[10px] font-black transition ${
                  active
                    ? 'bg-amber-400 text-slate-950 ring-1 ring-amber-600'
                    : passed
                      ? 'bg-stone-200 text-stone-400 line-through'
                      : 'bg-indigo-50 text-indigo-800'
                }`}
              >
                {ph.emoji} {ph.label}
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[10.5px] font-bold text-stone-600">
            棄牌 {gameState.discardCount}・目標 {gameState.targetScore} 分
          </span>
          {remainSec !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-xl px-2 py-0.5 font-mono text-xs font-black ${
                remainSec <= 6
                  ? 'animate-pulse bg-rose-600 text-white'
                  : 'bg-indigo-100 text-indigo-900'
              }`}
            >
              <Timer className="h-3 w-3" /> {remainSec}s
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setHistoryOpen(true);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-black text-indigo-900 transition hover:bg-indigo-100"
            title="查看本回合玩家出牌與行動紀錄"
          >
            <ScrollText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">出牌紀錄</span>
          </button>
          <RuleGuideButton onClick={() => setRulesOpen(true)} title="規則與職業牌速查卡" />
        </div>
      </div>

      <RuleGuideModal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={`📜 第 ${gameState.round} 夜・出牌與行動紀錄`}
        accentClass="from-amber-700 to-indigo-950"
      >
        {(() => {
          const allLogs = Array.isArray(gameState.logs) ? gameState.logs : [];
          const roundMarker = `第 ${gameState.round} 夜開始`;
          let startIdx = 0;
          for (let i = allLogs.length - 1; i >= 0; i--) {
            if (allLogs[i]?.text?.includes(roundMarker)) {
              startIdx = i;
              break;
            }
          }
          const roundLogs = allLogs.slice(startIdx);
          const orderedPlayers = (gameState.playerOrder || [])
            .map((id) => gameState.players[id])
            .filter(Boolean);

          return (
            <div className="space-y-4">
              <div>
                <h4 className="mb-2 font-black text-stone-900">🃏 本回合各玩家已出牌</h4>
                <div className="space-y-2">
                  {orderedPlayers.map((p) => {
                    const played = Array.isArray(p.playedCards) ? p.playedCards : [];
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-2.5 ${
                          p.alive
                            ? 'border-stone-200 bg-stone-50'
                            : 'border-rose-200 bg-rose-50/60'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-black text-stone-900">
                            <span>{p.name}</span>
                            {p.id === currentUserId && (
                              <span className="rounded bg-amber-100 px-1 text-[9px] text-amber-800">
                                你
                              </span>
                            )}
                            {!p.alive && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] text-rose-700">
                                已陣亡
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] font-bold text-stone-500">
                            已出 {played.length} 張
                          </span>
                        </div>
                        {played.length === 0 ? (
                          <div className="text-[11px] font-medium text-stone-400">
                            本回合尚未打出任何卡牌
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {played.map((c) => {
                              const def = NINJA_CARD_DEFS[c.type];
                              return (
                                <span
                                  key={c.id}
                                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[10.5px] font-black text-indigo-950 shadow-2xs"
                                  title={def.shortDesc}
                                >
                                  <span>{def.emoji}</span>
                                  <span>{def.name}</span>
                                  {c.priority > 0 && (
                                    <span className="font-mono text-[9.5px] text-amber-700">
                                      ({c.priority})
                                    </span>
                                  )}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 className="mb-1.5 font-black text-stone-900">🕒 本回合行動紀錄</h4>
                {roundLogs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-200 py-4 text-center text-[11px] font-bold text-stone-400">
                    目前尚無紀錄
                  </div>
                ) : (
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {roundLogs.map((log) => (
                      <div
                        key={log.id}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                          log.tone === 'kill'
                            ? 'border-rose-200 bg-rose-50 text-rose-900'
                            : log.tone === 'win'
                              ? 'border-amber-200 bg-amber-50 text-amber-950'
                              : log.tone === 'reveal'
                                ? 'border-indigo-200 bg-indigo-50 text-indigo-950'
                                : 'border-stone-200 bg-white text-stone-700'
                        }`}
                      >
                        {log.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </RuleGuideModal>

      <RuleGuideModal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title="忍者之夜・規則與全牌庫速查"
        accentClass="from-indigo-900 to-slate-800"
      >
        <div className="space-y-3">
          <div>
            <h4 className="mb-1 font-black text-stone-900">🌙 遊戲流程</h4>
            <ul className="list-disc space-y-0.5 pl-4">
              <li>每夜發派秘密流派（<strong>蓮花派</strong> vs <strong>仙鶴派</strong>，奇數加入<strong>浪人</strong>）。</li>
              <li>輪抽挑選 2 張忍者牌保留，其餘傳給旁人。</li>
              <li>依夜晚階段結算：<strong>密探 → 隱士 → 騙徒（1→6）→ 盲眼刺客 → 上忍</strong>。</li>
              <li>存活者中最高階級所屬流派獲得榮譽標記；先達 <strong>{gameState.targetScore} 分</strong> 奪冠！</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-1.5 font-black text-stone-900">🃏 忍者牌效果一覽</h4>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {Object.values(NINJA_CARD_DEFS).map((card) => (
                <div
                  key={card.type}
                  className="flex items-start gap-2 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2"
                >
                  <span className="mt-0.5 text-base leading-none">{card.emoji}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-stone-900">
                      <span>{card.name}</span>
                      {card.priority > 0 && (
                        <span className="rounded bg-amber-100 px-1 text-[9px] text-amber-800">
                          順位 {card.priority}
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] leading-snug text-stone-600">
                      {card.shortDesc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </RuleGuideModal>

      {/* Moonlit Indigo Tabletop */}
      <div className="relative min-h-[310px] overflow-hidden rounded-[32px] border-4 border-amber-600/70 bg-radial from-[#1e2654] via-[#121636] to-[#080a1c] px-3 py-3 text-white shadow-xl sm:min-h-[330px] sm:px-6">
        {/* Subtle full moon emblem */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200/8 blur-xl" />
        <div className="pointer-events-none absolute inset-5 rounded-full border border-amber-300/15" />

        {/* Private toast banner */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="pointer-events-none absolute left-1/2 top-2.5 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-4 py-1 text-xs font-black text-slate-950 shadow-lg"
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Opponents Arc */}
        <div className="relative z-10 flex min-h-[160px] flex-wrap items-start justify-center gap-2.5 sm:block sm:min-h-[175px]">
          {orderedOpponents.map((opp, idx) => {
            const seat = opponentSeats[idx] || { x: 50, y: 20, side: 'top' };
            const isSelected = selectedTargetIds.includes(opp.id);
            const isActing = activeQueueItem?.playerId === opp.id;
            const clickable = needsTargetPick && opp.alive;

            return (
              <div
                key={opp.id}
                style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                className="flex flex-col items-center sm:absolute sm:-translate-x-1/2 sm:-translate-y-1/2"
              >
                {/* Speech bubble */}
                {opp.speech && (
                  <div
                    className={`mb-1 max-w-[135px] truncate rounded-full border px-2 py-0.5 text-[9.5px] font-black shadow ${speechToneClass(
                      opp.speech.tone
                    )}`}
                  >
                    {opp.speech.text}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (!clickable) return;
                    sfx.click();
                    if (isShapeshifterPick) {
                      setSelectedTargetIds((prev) =>
                        prev.includes(opp.id)
                          ? prev.filter((id) => id !== opp.id)
                          : [...prev, opp.id].slice(-2)
                      );
                    } else {
                      sendAction({ type: 'resolve_target', targetId: opp.id });
                    }
                  }}
                  className={`relative flex items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 backdrop-blur-xs transition ${
                    !opp.alive
                      ? 'border-rose-500/40 bg-rose-950/55 opacity-60 grayscale'
                      : isSelected
                        ? 'scale-105 border-amber-300 bg-amber-500/30 ring-2 ring-amber-300'
                        : isActing
                          ? 'border-amber-300 bg-indigo-500/40 ring-2 ring-amber-300/80'
                          : clickable
                            ? 'cursor-pointer border-amber-300/70 bg-slate-900/75 hover:scale-105 hover:bg-amber-500/25'
                            : 'border-white/15 bg-slate-950/55'
                  }`}
                >
                  <div className="-my-3 scale-[0.54]">
                    <CrewmateBody
                      color={opp.color}
                      hat={opp.hat}
                      seed={opp.id}
                      facing={seat.side === 'right' ? 'left' : 'right'}
                    />
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-1 text-[11px] font-black">
                      <span className="max-w-[70px] truncate">{opp.name}</span>
                      {!opp.alive && <Skull className="h-3 w-3 text-rose-400" />}
                    </div>
                    <div className="flex items-center gap-1 text-[9.5px] font-bold text-amber-200/90">
                      <span>🃏{opp.handCount}</span>
                      <span>🏅{opp.tokenCount}</span>
                    </div>
                  </div>
                  <HouseCardView card={opp.revealedHouse} size="sm" />
                </button>

                {/* Played cards badges */}
                {(opp.playedCards || []).length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(opp.playedCards || []).map((c, cIdx, arr) => {
                      const isLatest = cIdx === arr.length - 1;
                      return (
                        <span
                          key={c.id}
                          className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-black ${
                            isLatest
                              ? 'border border-amber-300/75 bg-amber-400/25 text-amber-100'
                              : 'bg-black/55 text-amber-200/85'
                          }`}
                        >
                          {NINJA_CARD_DEFS[c.type].emoji}
                          {NINJA_CARD_DEFS[c.type].name}
                          {c.priority ? `(${c.priority})` : ''}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Full-screen kill slash / card swap / reflect FX overlay */}
        <NinjaFxOverlay fx={gameState.lastFx} />

        {/* Last-phase revealed cards banner */}
        <div className="relative z-20 mx-auto mt-2 max-w-xl">
          <NinjaPhaseSummaryBar
            summary={gameState.lastPhaseSummary}
            currentRound={gameState.round}
            variant="classic"
            onOpenHistory={() => {
              sfx.click();
              setHistoryOpen(true);
            }}
          />
        </div>

        {/* Center Interactive Prompt Strip */}
        <div className="relative z-20 mx-auto mt-2 max-w-xl rounded-2xl border border-amber-300/35 bg-slate-950/80 p-3 text-center shadow-lg backdrop-blur-xs">
          {/* Phase: Draft 1 / Draft 2 */}
          {(gameState.phase === 'draft_1' || gameState.phase === 'draft_2') && (
            <div className="space-y-2">
              <div className="text-xs font-black text-amber-200">
                {me?.hasSubmitted
                  ? '✅ 已選擇！等待其他忍者...'
                  : gameState.phase === 'draft_1'
                    ? '🎴 輪抽 1：選 1 張保留，其餘 2 張左傳給下一位！'
                    : '🎴 輪抽 2：再選 1 張保留，最後 1 張面朝下棄置！'}
              </div>
              {!me?.hasSubmitted && (
                <div className="flex flex-wrap justify-center gap-2">
                  {(privateState?.draftPack || []).map((c) => (
                    <NinjaCardView
                      key={c.id}
                      card={c}
                      interactive
                      onClick={() => {
                        sfx.click();
                        sendAction({ type: 'draft_pick', cardId: c.id });
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Phase: Simultaneous Call */}
          {gameState.phase === 'phase_call' && gameState.nightPhase && (
            <div className="space-y-2">
              <div className="text-xs font-black text-amber-200">
                {NIGHT_PHASES[gameState.nightPhaseIndex]?.emoji}{' '}
                {NIGHT_PHASES[gameState.nightPhaseIndex]?.label}階段 —{' '}
                {NIGHT_PHASES[gameState.nightPhaseIndex]?.desc}
              </div>
              {!me?.alive ? (
                <div className="text-xs font-bold text-rose-300">
                  你已陣亡，等待其他忍者完成行動...
                </div>
              ) : me.hasSubmitted ? (
                <div className="text-xs font-bold text-emerald-300">
                  ✅ 已鎖定選擇，等待其他玩家...
                </div>
              ) : matchingCallCards.length > 0 ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="flex justify-center gap-2">
                    {matchingCallCards.map((c) => (
                      <NinjaCardView
                        key={c.id}
                        card={c}
                        interactive
                        selected={selectedCallIds.includes(c.id)}
                        onClick={() => {
                          sfx.click();
                          setSelectedCallIds((prev) =>
                            prev.includes(c.id)
                              ? prev.filter((id) => id !== c.id)
                              : [...prev, c.id]
                          );
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={selectedCallIds.length === 0}
                      onClick={() => {
                        sfx.submit();
                        sendAction({
                          type: 'phase_call',
                          cardIds: selectedCallIds,
                        });
                      }}
                      className="cursor-pointer rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-45"
                    >
                      打出所選（{selectedCallIds.length}）
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        sendAction({ type: 'phase_call', cardIds: [] });
                      }}
                      className="cursor-pointer rounded-xl border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-black text-white hover:bg-white/20"
                    >
                      跳過不出（裝死）
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    sendAction({ type: 'phase_call', cardIds: [] });
                  }}
                  className="cursor-pointer rounded-xl border border-white/25 bg-white/15 px-5 py-1.5 text-xs font-black text-white hover:bg-white/25"
                >
                  無對應牌，按此確認跳過
                </button>
              )}
            </div>
          )}

          {/* Phase: Resolve Queue */}
          {gameState.phase === 'phase_resolve' && activeQueueItem && (
            <div className="space-y-2">
              {isMyResolveTurn ? (
                activePrompt ? (
                  <div className="space-y-2">
                    {activePrompt.kind === 'gravedigger_pick' && (
                      <>
                        <div className="text-xs font-black text-amber-300">
                          ⚰️ 盜墓者：選 1 張棄牌收入手牌！
                        </div>
                        <div className="flex justify-center gap-2">
                          {(activePrompt.discardOptions || []).map((c) => (
                            <NinjaCardView
                              key={c.id}
                              card={c}
                              interactive
                              compact
                              onClick={() =>
                                sendAction({ type: 'resolve_decision', cardId: c.id })
                              }
                            />
                          ))}
                        </div>
                      </>
                    )}
                    {activePrompt.kind === 'shapeshifter_decide' && (
                      <>
                        <div className="text-xs font-black text-amber-300">
                          🎭 你看到了：
                          {(activePrompt.peekedHouses || [])
                            .map((h) => `${h.playerName}＝【${h.house.label}】`)
                            .join(' ／ ')}
                        </div>
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: true })
                            }
                            className="cursor-pointer rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950"
                          >
                            秘密對調兩張流派牌
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: false })
                            }
                            className="cursor-pointer rounded-xl bg-white/15 px-4 py-1.5 text-xs font-black text-white"
                          >
                            不交換
                          </button>
                        </div>
                      </>
                    )}
                    {activePrompt.kind === 'troublemaker_decide' && (
                      <>
                        <div className="text-xs font-black text-amber-300">
                          📢 {activePrompt.peekedHouses[0]?.playerName} 是【
                          {activePrompt.peekedHouses[0]?.house.label}】
                        </div>
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: true })
                            }
                            className="cursor-pointer rounded-xl bg-rose-500 px-4 py-1.5 text-xs font-black text-white"
                          >
                            強制翻開公開！
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: false })
                            }
                            className="cursor-pointer rounded-xl bg-white/15 px-4 py-1.5 text-xs font-black text-white"
                          >
                            保密不翻
                          </button>
                        </div>
                      </>
                    )}
                    {activePrompt.kind === 'spirit_merchant_decide' && (
                      <>
                        <div className="text-xs font-black text-amber-300">
                          🏮 {activePrompt.peekedHouses[0]?.playerName} 是【
                          {activePrompt.peekedHouses[0]?.house.label}】
                          {activePrompt.peekedTokenValue
                            ? `（抽看到 ${activePrompt.peekedTokenValue} 分標記）`
                            : '（對方暫無標記）'}
                        </div>
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            disabled={
                              !activePrompt.peekedTokenCount ||
                              (privateState?.honorTokens?.length ?? 0) === 0
                            }
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: true })
                            }
                            className="cursor-pointer rounded-xl bg-teal-400 px-4 py-1.5 text-xs font-black text-slate-950 disabled:opacity-45"
                          >
                            與他交換 1 枚標記
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: false })
                            }
                            className="cursor-pointer rounded-xl bg-white/15 px-4 py-1.5 text-xs font-black text-white"
                          >
                            不交換
                          </button>
                        </div>
                      </>
                    )}
                    {activePrompt.kind === 'shinobi_decide' && (
                      <>
                        <div className="text-xs font-black text-amber-300">
                          🥷 上忍查探：{activePrompt.peekedHouses?.[0]?.playerName ?? '目標'} 是【
                          {activePrompt.peekedHouses?.[0]?.house?.label ?? '未知'}】！
                        </div>
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              sendAction({ type: 'resolve_decision', confirm: true });
                            }}
                            className="cursor-pointer rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-black text-white"
                          >
                            🗡️ 斬殺他！
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              sendAction({ type: 'resolve_decision', confirm: false });
                            }}
                            className="cursor-pointer rounded-xl bg-white/15 px-4 py-1.5 text-xs font-black text-white"
                          >
                            收刀放過
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : activeQueueItem.step === 'decide' ? (
                  <div className="space-y-1.5">
                    <div className="text-xs font-black text-amber-300">
                      正在同步「{NINJA_CARD_DEFS[activeQueueItem.card.type].name}」查探結果...
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        sendAction({ type: 'resolve_decision', confirm: false });
                      }}
                      className="cursor-pointer rounded-xl bg-white/15 px-4 py-1.5 text-xs font-black text-white hover:bg-white/25"
                    >
                      略過決定並繼續
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="text-xs font-black text-amber-300">
                      輪到你的「{NINJA_CARD_DEFS[activeQueueItem.card.type].name}」發動！
                      {isShapeshifterPick
                        ? `請點選 2 位玩家（已選 ${selectedTargetIds.length}/2）`
                        : '請點選上方 1 位玩家作為目標'}
                    </div>
                    {isShapeshifterPick && selectedTargetIds.length === 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          sendAction({
                            type: 'resolve_target',
                            targetIds: selectedTargetIds,
                          })
                        }
                        className="cursor-pointer rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950"
                      >
                        偷看這兩位玩家
                      </button>
                    )}
                  </div>
                )
              ) : (
                <div className="text-xs font-bold text-indigo-100">
                  {NINJA_CARD_DEFS[activeQueueItem.card.type].emoji} 等待「
                  {gameState.players[activeQueueItem.playerId]?.name}」結算
                  {NINJA_CARD_DEFS[activeQueueItem.card.type].name}（順位{' '}
                  {activeQueueItem.card.priority}）...
                </div>
              )}
            </div>
          )}

          {/* Phase: React Window */}
          {gameState.phase === 'react_window' && gameState.pendingKill && (
            <div className="space-y-2">
              {isReacting ? (
                <>
                  <div className="text-xs font-black text-rose-300">
                    ⚡ 警告！你即將被「{gameState.pendingKill.sourceLabel}」斬殺！
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {(gameState.pendingKill.availableReacts || []).map((rc) => (
                      <button
                        key={rc.id}
                        type="button"
                        onClick={() =>
                          sendAction({ type: 'react_choice', cardId: rc.id })
                        }
                        className="cursor-pointer rounded-xl bg-cyan-400 px-4 py-1.5 text-xs font-black text-slate-950"
                      >
                        發動 {NINJA_CARD_DEFS[rc.type].emoji}{' '}
                        {NINJA_CARD_DEFS[rc.type].name}！
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => sendAction({ type: 'react_choice' })}
                      className="cursor-pointer rounded-xl bg-white/15 px-4 py-1.5 text-xs font-black text-white"
                    >
                      不發動（接受陣亡）
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-xs font-bold text-amber-200">
                  ⚡ 等待受襲玩家決定是否打出反制牌...
                </div>
              )}
            </div>
          )}

          {/* Phase: Round Reveal */}
          {gameState.phase === 'round_reveal' && (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-1.5 text-sm font-black text-amber-300">
                <Sparkles className="h-4 w-4" />
                <span>{gameState.lastWinReason}</span>
              </div>
              {gameState.autoNextRound && remainSec !== null ? (
                <div className="text-xs font-bold text-indigo-200">
                  {remainSec}s 後自動進入第 {gameState.round + 1} 夜...
                </div>
              ) : isHost ? (
                <button
                  type="button"
                  onClick={() => sendAction({ type: 'next_round' })}
                  className="cursor-pointer rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950"
                >
                  進入第 {gameState.round + 1} 夜
                </button>
              ) : (
                <div className="text-xs font-bold text-indigo-200">
                  等待房主開始下一夜...
                </div>
              )}
            </div>
          )}

          {/* Recent log line */}
          {latestLog && (
            <div className="mt-2 border-t border-white/10 pt-1.5 text-[10.5px] font-bold text-indigo-200/90">
              {latestLog.text}
            </div>
          )}
        </div>
      </div>

      {/* Bottom 3-Column Dock */}
      <div className="grid gap-2 lg:grid-cols-[240px_1fr_240px]">
        {/* My Secret House & Honor Tokens */}
        <div className="rounded-2xl border border-indigo-200 bg-white/95 p-3 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-stone-700">
              我的秘密身分
            </span>
            <button
              type="button"
              onClick={() => setRevealSecret((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600 hover:bg-stone-200"
            >
              {revealSecret ? (
                <>
                  <EyeOff className="h-3 w-3" /> 隱藏
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3" /> 偷看
                </>
              )}
            </button>
          </div>
          {revealSecret && privateState ? (
            <div className="mt-2 flex items-center gap-2.5">
              <HouseCardView card={privateState.house} size="md" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black text-stone-900">
                  {privateState.house.label}
                </div>
                <div className="mt-1 text-[10.5px] font-bold text-amber-700">
                  榮譽總分：{privateState.totalScore} / {gameState.targetScore}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(privateState.honorTokens || []).map((v, i) => (
                    <span
                      key={i}
                      className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-900"
                    >
                      {v}
                    </span>
                  ))}
                  {(privateState.honorTokens || []).length === 0 && (
                    <span className="text-[10px] text-stone-400">尚無標記</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex h-14 items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50 text-xs font-bold text-stone-400">
              秘密情報已遮蔽
            </div>
          )}
        </div>

        {/* My Kept Ninja Hand */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-indigo-200 bg-white/95 px-3 py-2.5 shadow-xs">
          <div className="mb-1.5 text-[11px] font-black text-stone-700">
            我的忍者手牌（{privateState?.hand?.length ?? 0} 張）
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(privateState?.hand || []).map((c) => (
              <NinjaCardView key={c.id} card={c} compact />
            ))}
            {(privateState?.hand || []).length === 0 && (
              <span className="py-4 text-xs font-bold text-stone-400">
                {gameState.phase === 'draft_1' || gameState.phase === 'draft_2'
                  ? '輪抽完成後手牌會顯示於此'
                  : '手牌已全數打出'}
              </span>
            )}
          </div>
        </div>

        {/* Private Intel Notebook + Quick Table Talk */}
        <div className="rounded-2xl border border-indigo-200 bg-white/95 p-2.5 shadow-xs">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-indigo-900">
              <ScrollText className="h-3.5 w-3.5" /> 情報筆記
            </span>
            <button
              type="button"
              onClick={() => setChatOpen((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-900"
            >
              <MessageSquareQuote className="h-3 w-3" />
              {chatOpen ? '看筆記' : '宣告'}
            </button>
          </div>
          {chatOpen ? (
            <div className="grid grid-cols-2 gap-1">
              {NINJA_QUICK_CHATS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    sendAction({ type: 'say', text: q.text, tone: q.tone });
                    setChatOpen(false);
                  }}
                  className={`cursor-pointer truncate rounded-lg border px-2 py-1 text-[9.5px] font-black transition hover:brightness-95 ${speechToneClass(
                    q.tone
                  )}`}
                >
                  {q.text}
                </button>
              ))}
            </div>
          ) : (
            <div className="max-h-20 space-y-1 overflow-y-auto text-[10px] font-semibold text-stone-600">
              {(privateState?.intelNotes || []).length === 0 ? (
                <div className="py-3 text-center text-stone-400">
                  尚無偷看情報（出密探／隱士獲得）
                </div>
              ) : (
                (privateState?.intelNotes || []).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg bg-indigo-50/70 px-2 py-1 text-indigo-950"
                  >
                    {n.text}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <InGameChatPanel
        roomCode={roomCode}
        bucket={`r${gameState.round}`}
        currentUserId={currentUserId}
        currentUserName={room.players[currentUserId]?.name || '玩家'}
        currentUserColor={room.players[currentUserId]?.color}
        adapter={adapter}
        readOnly={readOnly}
        title={`即時聊天室（第 ${gameState.round} 夜）`}
        tone="slate"
        defaultOpen
      />
    </div>
  );
};
