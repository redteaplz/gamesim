import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Crown,
  Lock,
  LogOut,
  Megaphone,
  MessageCircle,
  Moon,
  RotateCcw,
  ScrollText,
  Skull,
  Sparkles,
  Swords,
  Target,
  Trophy,
} from 'lucide-react';
import { CrewmateBody } from '../../components/CrewmateAvatar';
import { buildHistoryPlayersMap } from '../../platform/gameHistory';
import { buildReturnToWaitingPlayersPatch } from '../../platform/plazaRewards';
import type { RoomAdapter, RoomData } from '../../platform/types';
import { generateId, sfx } from '../../platform/utils';
import { computeOpponentArcSeats } from '../card-core/tableLayout';
import { InGameChatSheetBody, useInGameChat } from '../card-core/TabletopChatSheet';
import {
  renderHouseIcon,
  renderNinjaCardIcon,
} from '../card-core/TabletopIcons';
import {
  DiscardPileButton,
  GameHudBar,
  HoldToPeekButton,
  StackedTokenChips,
  TabletopDockBar,
  TabletopSheet,
} from '../card-core/TabletopUI';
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
import { HouseCardView, NinjaCardView } from './NinjaTabletopCard';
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
  NinjaCardInstance,
  NinjaGameState,
  NinjaHostSecret,
  NinjaHouse,
  NinjaIntelNote,
  NinjaLogItem,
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

type NinjaSheetKind =
  | null
  | 'chat'
  | 'notes'
  | 'say'
  | 'history'
  | 'rules'
  | 'card';

interface PrivateHouseHint {
  house: NinjaHouse;
  rank: string | null;
  label: string;
  maybeSwapped: boolean;
}

function extractPrivateHouseHints(
  intelNotes: NinjaIntelNote[] | undefined,
  currentRound: number,
  players: Array<{ id: string; name: string }>,
  logs: NinjaLogItem[] | undefined
): Record<string, PrivateHouseHint> {
  const result: Record<string, PrivateHouseHint> = {};
  if (!Array.isArray(intelNotes) || intelNotes.length === 0) return result;
  const roundSwapTimes = (logs || [])
    .filter((l) => l?.text?.includes('對調') || l?.text?.includes('交換') && l?.text?.includes('流派'))
    .map((l) => l.at || 0);
  const newestSwapAt = roundSwapTimes.length > 0 ? Math.max(...roundSwapTimes) : 0;

  // Iterate oldest -> newest so latest intel overwrites earlier info
  const ordered = [...intelNotes]
    .filter((n) => n.round === currentRound)
    .sort((a, b) => (a.at || 0) - (b.at || 0));

  for (const note of ordered) {
    const bracketMatch = note.text.match(/【([^】]+)】/);
    if (!bracketMatch) continue;
    const label = bracketMatch[1];
    let house: NinjaHouse | null = null;
    if (label.includes('蓮花')) house = 'lotus';
    else if (label.includes('仙鶴')) house = 'crane';
    else if (label.includes('浪人')) house = 'ronin';
    if (!house) continue;

    const rankMatch = label.match(/(\d+)/);
    const rank = house === 'ronin' ? '浪' : rankMatch ? rankMatch[1] : null;
    for (const p of players) {
      if (p.name && note.text.includes(p.name)) {
        result[p.id] = {
          house,
          rank,
          label,
          maybeSwapped: newestSwapAt > (note.at || 0),
        };
      }
    }
  }
  return result;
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

const TIMING_LABELS: Record<string, string> = {
  spy: '密探階段',
  mystic: '隱士階段',
  trickster: '騙徒階段',
  blind_assassin: '刺客階段',
  shinobi: '上忍階段',
  react: '反制牌',
  reveal: '揭曉時',
};

export const NightOfTheNinjaTabletopView: React.FC<NightOfTheNinjaViewProps> = ({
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
  const [revealSecret, setRevealSecret] = useState(false);
  const [callSelection, setCallSelection] = useState<{ key: string; ids: string[] }>({
    key: '',
    ids: [],
  });
  const [targetSelection, setTargetSelection] = useState<{ key: string; ids: string[] }>({
    key: '',
    ids: [],
  });
  const [activeSheet, setActiveSheet] = useState<NinjaSheetKind>(null);
  const [inspectedCard, setInspectedCard] = useState<NinjaCardInstance | null>(null);
  const [nowTick, setNowTick] = useState(() => adapter.getServerNow());
  const [toastMsg, setToastMsg] = useState<string | null>(null);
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
      <div className="mx-auto max-w-3xl space-y-5 rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xl sm:p-7">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-lg">
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-black text-stone-900">忍者之夜落幕</h2>
          <p className="mt-1 text-[14px] font-bold text-stone-500">
            {safeWinnerIds
              .map((id) => gameState.players[id]?.name)
              .filter(Boolean)
              .join('、')}{' '}
            榮登暗夜影王（目標 {gameState.targetScore} 分）
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {ranked.map((p, idx) => {
            const isWin = safeWinnerIds.includes(p.id);
            return (
              <div
                key={p.id}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
                  isWin
                    ? 'border-amber-400 bg-amber-50'
                    : 'border-stone-200 bg-stone-50/70'
                }`}
              >
                <span className="inline-flex w-6 shrink-0 items-center justify-center font-mono text-[14px] font-black text-amber-600 tabular-nums">
                  {isWin ? <Crown className="h-5 w-5 fill-amber-400 text-amber-600" /> : `#${idx + 1}`}
                </span>
                <div className="-my-2 scale-75">
                  <CrewmateBody color={p.color} hat={p.hat} seed={p.id} facing="right" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[15px] font-black text-stone-900">
                      {p.name}
                      {p.id === currentUserId ? '（你）' : ''}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs font-bold text-stone-500">
                    <span>{p.revealedHouse?.label}</span>
                    <span>・標記：</span>
                    {(p.finalTokens || []).map((v, i) => (
                      <span
                        key={i}
                        className="rounded bg-amber-200/85 px-1.5 py-0.5 font-mono text-xs font-black text-amber-950 tabular-nums"
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="font-mono text-2xl font-black text-indigo-900 tabular-nums">
                  {p.finalScore ?? 0}
                </div>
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

  // ---------- Active Boutique Tabletop ----------
  const activePrompt = privateState?.activePrompt || null;
  const allOrderedPlayers = (gameState.playerOrder || [])
    .map((id) => gameState.players[id])
    .filter(Boolean);
  const privateHouseHints = extractPrivateHouseHints(
    privateState?.intelNotes,
    gameState.round,
    allOrderedPlayers,
    gameState.logs
  );
  const activePhaseDef = NIGHT_PHASES[gameState.nightPhaseIndex] || null;
  const phaseCenterLabel =
    gameState.phase === 'draft_1'
      ? '輪抽 1/2'
      : gameState.phase === 'draft_2'
        ? '輪抽 2/2'
        : gameState.phase === 'react_window'
          ? '反制確認'
          : gameState.phase === 'round_reveal'
            ? '本夜揭曉'
            : activePhaseDef
              ? `${activePhaseDef.label}${
                  activeQueueItem?.card.priority
                    ? ` ${activeQueueItem.card.priority}`
                    : ''
                }`
              : '暗夜行動';

  const submittedCount = allOrderedPlayers.filter(
    (p) => p.alive && p.hasSubmitted
  ).length;
  const aliveCount = allOrderedPlayers.filter((p) => p.alive).length;

  return (
    <div className="space-y-2">
      {/* Unified Slim Single-Line Top HUD */}
      <GameHudBar
        leftPill={`第 ${gameState.round} 夜`}
        leftTone="dark"
        centerText={phaseCenterLabel}
        timerSec={remainSec}
        timerUrgent={remainSec !== null && remainSec <= 6}
        actions={[
          {
            key: 'history',
            label: '紀錄',
            title: '查看本回合出牌與行動紀錄',
            icon: <ScrollText className="h-4 w-4" />,
            onClick: () => {
              sfx.click();
              setActiveSheet('history');
            },
          },
          {
            key: 'rules',
            label: '規則',
            title: '規則與全牌庫速查',
            icon: <BookOpen className="h-4 w-4" />,
            onClick: () => {
              sfx.click();
              setActiveSheet('rules');
            },
          },
        ]}
      />

      {/* Compact Horizontal 5-Phase Night Step Strip */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-0.5">
        {NIGHT_PHASES.map((ph, idx) => {
          const active = gameState.nightPhase === ph.id;
          const passed =
            gameState.nightPhaseIndex > idx || gameState.phase === 'round_reveal';
          return (
            <span
              key={ph.id}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-black whitespace-nowrap transition ${
                active
                  ? 'bg-amber-400 text-slate-950 ring-1 ring-amber-600/60'
                  : passed
                    ? 'bg-stone-200/80 text-stone-400 line-through'
                    : 'bg-white/90 text-indigo-900 border border-indigo-200/70'
              }`}
            >
              {ph.label}
            </span>
          );
        })}
        <span className="ml-auto shrink-0 text-xs font-bold text-stone-500 whitespace-nowrap">
          目標 {gameState.targetScore} 分
        </span>
      </div>

      {/* Private Toast Banner (in-flow above tabletop so it never overlaps opponent seats) */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mx-auto flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-400 px-3.5 py-2 text-center text-[13px] font-black text-slate-950 shadow-sm"
          >
            <Moon className="h-4 w-4 shrink-0 text-slate-950" />
            <span>{toastMsg.replace(/^[\p{Extended_Pictographic}\s]+/u, '') || toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-screen kill slash / card swap / reflect FX overlay */}
      <NinjaFxOverlay fx={gameState.lastFx} />

      {/* Prominent last-phase revealed cards strip so nobody misses what was played */}
      <NinjaPhaseSummaryBar
        summary={gameState.lastPhaseSummary}
        currentRound={gameState.round}
        variant="tabletop"
        onOpenHistory={() => {
          sfx.click();
          setActiveSheet('history');
        }}
      />

      {/* Moonlit Lacquer Tabletop */}
      <div className="table-felt-ninja relative overflow-hidden rounded-[28px] border-2 border-amber-500/55 px-2.5 py-3 text-white shadow-xl sm:px-5 sm:py-4">
        <div className="table-grain-overlay pointer-events-none absolute inset-0" />
        <div className="table-vignette-overlay pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute left-1.5 top-1.5 h-4 w-4 rounded-tl-md border-l-2 border-t-2 border-amber-300/45" />
        <div className="pointer-events-none absolute right-1.5 top-1.5 h-4 w-4 rounded-tr-md border-r-2 border-t-2 border-amber-300/45" />
        {needsTargetPick && (
          <div className="pointer-events-none absolute inset-0 z-0 bg-black/32" />
        )}

        {/* Opponents Grid (Mobile 2-col compact) / Arc (Desktop) */}
        <div className="relative z-10 grid grid-cols-2 gap-2.5 pt-2 sm:block sm:min-h-[200px]">
          {orderedOpponents.map((opp, idx) => {
            const seat = opponentSeats[idx] || { x: 50, y: 20, side: 'top' };
            const isSelected = selectedTargetIds.includes(opp.id);
            const isActing = activeQueueItem?.playerId === opp.id;
            const clickable = needsTargetPick && opp.alive;
            const hint = !opp.revealedHouse ? privateHouseHints[opp.id] || null : null;
            const showReadyBadge =
              opp.alive &&
              (gameState.phase === 'draft_1' ||
                gameState.phase === 'draft_2' ||
                gameState.phase === 'phase_call');

            const badgeTone = !opp.alive
              ? 'bg-rose-700 text-white'
              : clickable
                ? isSelected
                  ? 'bg-amber-300 text-slate-950'
                  : 'bg-amber-400 text-slate-950'
                : isActing
                  ? 'bg-amber-400 text-slate-950'
                  : showReadyBadge && opp.hasSubmitted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-700 text-white/90';

            const badgeLabel = !opp.alive
              ? '陣亡'
              : clickable
                ? isSelected
                  ? '已選'
                  : '選擇'
                : isActing
                  ? '行動'
                  : showReadyBadge
                    ? opp.hasSubmitted
                      ? '已定'
                      : '思考'
                    : null;

            const badgeIcon = !opp.alive ? (
              <Skull className="h-3 w-3" />
            ) : clickable ? (
              <Target className="h-3 w-3" />
            ) : isActing ? (
              <Swords className="h-3 w-3" />
            ) : showReadyBadge ? (
              opp.hasSubmitted ? (
                <Check className="h-3 w-3" />
              ) : (
                <Clock className="h-3 w-3" />
              )
            ) : null;

            return (
              <div
                key={opp.id}
                style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                className="flex flex-col items-stretch sm:absolute sm:w-[196px] sm:-translate-x-1/2 sm:-translate-y-1/2"
              >
                {opp.speech && (
                  <div
                    className={`mb-1 self-center max-w-[160px] truncate rounded-full border px-2.5 py-0.5 text-xs font-black shadow ${speechToneClass(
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
                  className={`card-physical relative flex w-full flex-col gap-1.5 rounded-2xl border p-2.5 text-left backdrop-blur-xs transition ${
                    !opp.alive
                      ? 'border-rose-400/45 bg-rose-950/60 opacity-65 grayscale-[0.4]'
                      : isSelected
                        ? 'scale-[1.03] border-amber-300 bg-amber-500/30 ring-2 ring-amber-300'
                        : clickable
                          ? 'tabletop-target-pulse cursor-pointer border-amber-300 bg-amber-500/18 hover:scale-[1.03]'
                          : isActing
                            ? 'border-amber-300 bg-indigo-500/35 ring-2 ring-amber-300/80'
                            : 'border-amber-200/20 bg-slate-950/65'
                  }`}
                >
                  {badgeLabel && (
                    <span
                      className={`absolute -top-2.5 right-2 inline-flex items-center gap-0.5 rounded-full border border-white/25 px-2 py-0.5 text-xs font-black leading-none shadow ${badgeTone}`}
                    >
                      {badgeIcon}
                      <span>{badgeLabel}</span>
                    </span>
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
                      <div className="mt-1 flex items-center gap-2 text-xs font-bold text-amber-100/85">
                        <span className="tabular-nums">{opp.handCount}張</span>
                        <StackedTokenChips count={opp.tokenCount} />
                      </div>
                    </div>
                    <HouseCardView
                      card={opp.revealedHouse}
                      size="sm"
                      privateHint={hint ? { house: hint.house, rank: hint.rank } : null}
                    />
                  </div>

                  {hint && (
                    <div className="flex items-center justify-between gap-1 rounded-lg border border-dashed border-amber-300/55 bg-amber-400/15 px-2 py-0.5 text-xs font-bold text-amber-100">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Lock className="h-3 w-3 shrink-0" />
                        <span>{hint.label}</span>
                      </span>
                      {hint.maybeSwapped && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          換過
                        </span>
                      )}
                    </div>
                  )}

                  {(opp.playedCards || []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {(opp.playedCards || []).map((c, cIdx, arr) => {
                        const isLatest = cIdx === arr.length - 1;
                        return (
                          <span
                            key={c.id}
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-black ${
                              isLatest
                                ? 'border border-amber-300/70 bg-amber-400/25 text-amber-100 shadow-2xs'
                                : 'bg-black/55 text-amber-200/85'
                            }`}
                          >
                            {renderNinjaCardIcon(c.type, 'h-3 w-3')}
                            <span>{NINJA_CARD_DEFS[c.type].name}</span>
                            {c.priority ? `(${c.priority})` : ''}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Center Staggered Discard Pile */}
        <div className="relative z-10 mt-2.5 flex items-center justify-between gap-2">
          <DiscardPileButton
            count={gameState.discardCount}
            label="中央棄牌疊"
            sublabel="點牌堆看紀錄"
            onClick={() => {
              sfx.click();
              setActiveSheet('history');
            }}
          />
          {(gameState.phase === 'draft_1' ||
            gameState.phase === 'draft_2' ||
            gameState.phase === 'phase_call') && (
            <span className="rounded-xl border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-black text-amber-200 tabular-nums">
              {submittedCount}/{aliveCount} 已決定
            </span>
          )}
        </div>

        {/* Center Interactive Prompt Strip */}
        <div className="wood-rim relative z-20 mx-auto mt-2.5 max-w-xl rounded-2xl border border-amber-300/40 bg-slate-950/82 p-3 text-center backdrop-blur-xs">
          {/* Phase: Draft 1 / Draft 2 */}
          {(gameState.phase === 'draft_1' || gameState.phase === 'draft_2') && (
            <div className="space-y-2.5">
              <div className="text-[14px] font-black text-amber-200">
                {me?.hasSubmitted
                  ? '已選擇完成，等待其他忍者...'
                  : gameState.phase === 'draft_1'
                    ? '輪抽 1：選 1 張保留，其餘左傳'
                    : '輪抽 2：再選 1 張保留，最後 1 張棄置'}
              </div>
              {!me?.hasSubmitted && (
                <div className="grid grid-cols-3 gap-2">
                  {(privateState?.draftPack || []).map((c) => (
                    <NinjaCardView
                      key={c.id}
                      card={c}
                      interactive
                      fluid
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
            <div className="space-y-2.5">
              <div className="text-[14px] font-black text-amber-200">
                {NIGHT_PHASES[gameState.nightPhaseIndex]?.label}階段 —{' '}
                {NIGHT_PHASES[gameState.nightPhaseIndex]?.desc}
              </div>
              {!me?.alive ? (
                <div className="text-[13.5px] font-bold text-rose-300">
                  你已陣亡，等待其他忍者完成行動...
                </div>
              ) : me.hasSubmitted ? (
                <div className="text-[13.5px] font-bold text-emerald-300">
                  已鎖定選擇，等待其他玩家...
                </div>
              ) : matchingCallCards.length > 0 ? (
                <div className="flex flex-col items-center gap-2.5">
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {matchingCallCards.map((c) => (
                      <NinjaCardView
                        key={c.id}
                        card={c}
                        interactive
                        highlighted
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
                      className="foil-edge relative cursor-pointer overflow-hidden rounded-xl bg-amber-400 px-5 py-2 text-[14px] font-black text-slate-950 hover:bg-amber-300 disabled:opacity-45"
                    >
                      打出所選（{selectedCallIds.length}）
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        sendAction({ type: 'phase_call', cardIds: [] });
                      }}
                      className="cursor-pointer rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-[14px] font-bold text-white hover:bg-white/20"
                    >
                      跳過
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
                  className="cursor-pointer rounded-xl border border-white/25 bg-white/15 px-5 py-2 text-[14px] font-black text-white hover:bg-white/25"
                >
                  無對應牌，確認跳過
                </button>
              )}
            </div>
          )}

          {/* Phase: Resolve Queue */}
          {gameState.phase === 'phase_resolve' && activeQueueItem && (
            <div className="space-y-2">
              {isMyResolveTurn ? (
                activePrompt ? (
                  <div className="space-y-2.5">
                    {activePrompt.kind === 'gravedigger_pick' && (
                      <>
                        <div className="text-[14px] font-black text-amber-300">
                          盜墓者：選 1 張棄牌收入手牌
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          {(activePrompt.discardOptions || []).map((c) => (
                            <div key={c.id} className="w-[116px]">
                              <NinjaCardView
                                card={c}
                                interactive
                                compact
                                highlighted
                                onClick={() =>
                                  sendAction({ type: 'resolve_decision', cardId: c.id })
                                }
                              />
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                    {activePrompt.kind === 'shapeshifter_decide' && (
                      <>
                        <div className="text-[14px] font-black text-amber-300">
                          你看到了：
                          {(activePrompt.peekedHouses || [])
                            .map((h) => `${h.playerName}＝【${h.house.label}】`)
                            .join(' ／ ')}
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: true })
                            }
                            className="cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-[14px] font-black text-slate-950"
                          >
                            秘密對調兩張流派牌
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: false })
                            }
                            className="cursor-pointer rounded-xl bg-white/15 px-4 py-2 text-[14px] font-bold text-white"
                          >
                            不交換
                          </button>
                        </div>
                      </>
                    )}
                    {activePrompt.kind === 'troublemaker_decide' && (
                      <>
                        <div className="text-[14px] font-black text-amber-300">
                          {activePrompt.peekedHouses[0]?.playerName} 是【
                          {activePrompt.peekedHouses[0]?.house.label}】
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: true })
                            }
                            className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-[14px] font-black text-white"
                          >
                            強制翻開公開
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: false })
                            }
                            className="cursor-pointer rounded-xl bg-white/15 px-4 py-2 text-[14px] font-bold text-white"
                          >
                            保密不翻
                          </button>
                        </div>
                      </>
                    )}
                    {activePrompt.kind === 'spirit_merchant_decide' && (
                      <>
                        <div className="text-[14px] font-black text-amber-300">
                          {activePrompt.peekedHouses[0]?.playerName} 是【
                          {activePrompt.peekedHouses[0]?.house.label}】
                          {activePrompt.peekedTokenValue
                            ? `（抽看到 ${activePrompt.peekedTokenValue} 分標記）`
                            : '（對方暫無標記）'}
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            disabled={
                              !activePrompt.peekedTokenCount ||
                              (privateState?.honorTokens?.length ?? 0) === 0
                            }
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: true })
                            }
                            className="cursor-pointer rounded-xl bg-teal-400 px-4 py-2 text-[14px] font-black text-slate-950 disabled:opacity-45"
                          >
                            交換 1 枚標記
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: 'resolve_decision', confirm: false })
                            }
                            className="cursor-pointer rounded-xl bg-white/15 px-4 py-2 text-[14px] font-bold text-white"
                          >
                            不交換
                          </button>
                        </div>
                      </>
                    )}
                    {activePrompt.kind === 'shinobi_decide' && (
                      <>
                        <div className="text-[14px] font-black text-amber-300">
                          上忍查探：{activePrompt.peekedHouses?.[0]?.playerName ?? '目標'} 是【
                          {activePrompt.peekedHouses?.[0]?.house?.label ?? '未知'}】
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              sendAction({ type: 'resolve_decision', confirm: true });
                            }}
                            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-[14px] font-black text-white"
                          >
                            <Swords className="h-4 w-4" /> 斬殺目標
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              sendAction({ type: 'resolve_decision', confirm: false });
                            }}
                            className="cursor-pointer rounded-xl bg-white/15 px-4 py-2 text-[14px] font-bold text-white"
                          >
                            收刀放過
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : activeQueueItem.step === 'decide' ? (
                  <div className="space-y-2">
                    <div className="text-[14px] font-black text-amber-300">
                      正在同步「{NINJA_CARD_DEFS[activeQueueItem.card.type].name}」查探結果...
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        sendAction({ type: 'resolve_decision', confirm: false });
                      }}
                      className="cursor-pointer rounded-xl bg-white/15 px-4 py-2 text-[13.5px] font-black text-white hover:bg-white/25"
                    >
                      略過決定並繼續
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-[14px] font-black text-amber-300">
                      輪到「{NINJA_CARD_DEFS[activeQueueItem.card.type].name}」：
                      {isShapeshifterPick
                        ? `請點選 2 位發光對手（${selectedTargetIds.length}/2）`
                        : '請點選上方 1 位發光對手'}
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
                        className="cursor-pointer rounded-xl bg-amber-400 px-5 py-2 text-[14px] font-black text-slate-950"
                      >
                        偷看這兩位對手
                      </button>
                    )}
                  </div>
                )
              ) : (
                <div className="inline-flex items-center justify-center gap-1.5 text-[13.5px] font-bold text-indigo-100">
                  {renderNinjaCardIcon(activeQueueItem.card.type, 'h-4 w-4 text-amber-300')}
                  <span>
                    等待「{gameState.players[activeQueueItem.playerId]?.name}」結算
                    {NINJA_CARD_DEFS[activeQueueItem.card.type].name}（順位{' '}
                    {activeQueueItem.card.priority}）
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Phase: React Window */}
          {gameState.phase === 'react_window' && gameState.pendingKill && (
            <div className="space-y-2.5">
              {isReacting ? (
                <>
                  <div className="inline-flex items-center gap-1.5 text-[14px] font-black text-rose-300">
                    <AlertTriangle className="h-4 w-4" />
                    <span>你即將被「{gameState.pendingKill.sourceLabel}」斬殺！</span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {(gameState.pendingKill.availableReacts || []).map((rc) => (
                      <button
                        key={rc.id}
                        type="button"
                        onClick={() =>
                          sendAction({ type: 'react_choice', cardId: rc.id })
                        }
                        className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-[14px] font-black text-slate-950"
                      >
                        {renderNinjaCardIcon(rc.type, 'h-4 w-4')}
                        <span>發動{NINJA_CARD_DEFS[rc.type].name}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => sendAction({ type: 'react_choice' })}
                      className="cursor-pointer rounded-xl bg-white/15 px-4 py-2 text-[14px] font-bold text-white"
                    >
                      不發動（接受陣亡）
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-[13.5px] font-bold text-amber-200">
                  等待受襲玩家決定是否打出反制牌...
                </div>
              )}
            </div>
          )}

          {/* Phase: Round Reveal */}
          {gameState.phase === 'round_reveal' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-center gap-1.5 text-[15px] font-black text-amber-300">
                <Sparkles className="h-4 w-4" />
                <span>{gameState.lastWinReason}</span>
              </div>
              {gameState.autoNextRound && remainSec !== null ? (
                <div className="text-[13px] font-bold text-indigo-200 tabular-nums">
                  {remainSec}s 後自動進入第 {gameState.round + 1} 夜...
                </div>
              ) : isHost ? (
                <button
                  type="button"
                  onClick={() => sendAction({ type: 'next_round' })}
                  className="cursor-pointer rounded-xl bg-amber-400 px-5 py-2 text-[14px] font-black text-slate-950"
                >
                  進入第 {gameState.round + 1} 夜
                </button>
              ) : (
                <div className="text-[13px] font-bold text-indigo-200">
                  等待房主開始下一夜...
                </div>
              )}
            </div>
          )}

          {latestLog && (
            <div className="mt-2 border-t border-white/10 pt-1.5 text-xs font-semibold text-indigo-200/90">
              {latestLog.text}
            </div>
          )}
        </div>

        {/* Parchment Hold-to-Peek Identity + Tappable Hand Tray */}
        <div className="wood-rim relative z-10 mt-2.5 rounded-2xl border border-amber-200/35 bg-[#f5efe2] p-2.5 text-stone-900">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <HoldToPeekButton
              revealed={revealSecret}
              onChange={(show) => setRevealSecret(show)}
              hiddenLabel="按住掀角看身分"
              revealedContent={
                privateState ? (
                  <span className="inline-flex items-center gap-1.5">
                    {renderHouseIcon(privateState.house.house, 'h-4 w-4')}
                    <span>{privateState.house.label}</span>
                  </span>
                ) : (
                  '載入中'
                )
              }
              revealedClassName={
                privateState?.house.house === 'lotus'
                  ? 'bg-teal-700 border-teal-900 text-white'
                  : privateState?.house.house === 'crane'
                    ? 'bg-rose-700 border-rose-900 text-white'
                    : 'bg-amber-600 border-amber-800 text-white'
              }
            />

            <div className="inline-flex items-center gap-2 text-[13px] font-black text-amber-900">
              <StackedTokenChips count={privateState?.honorTokens?.length ?? 0} />
              <span className="font-mono tabular-nums">
                {privateState?.totalScore ?? 0}/{gameState.targetScore}
              </span>
            </div>
          </div>

          {(privateState?.hand || []).length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(privateState?.hand || []).map((c) => {
                const isPlayableNow =
                  gameState.phase === 'phase_call' &&
                  Boolean(gameState.nightPhase) &&
                  c.timing === gameState.nightPhase;
                const isReactCard = c.timing === 'react';
                const statusLabel = isPlayableNow
                  ? '本階段可出'
                  : isReactCard
                    ? '反制牌'
                    : TIMING_LABELS[c.timing] || '待階段';
                return (
                  <NinjaCardView
                    key={c.id}
                    card={c}
                    compact
                    interactive
                    highlighted={isPlayableNow}
                    statusLabel={statusLabel}
                    onClick={() => {
                      sfx.click();
                      setInspectedCard(c);
                      setActiveSheet('card');
                    }}
                  />
                );
              })}
            </div>
          ) : (
            <div className="py-3 text-center text-[13px] font-bold text-stone-500">
              {gameState.phase === 'draft_1' || gameState.phase === 'draft_2'
                ? '輪抽完成後手牌會顯示於此'
                : '手牌已全數打出'}
            </div>
          )}
        </div>
      </div>

      {/* Unified Bottom Drawer Dock (Chat / Notes / Quick Say collapsed by default!) */}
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
            key: 'notes',
            label: '筆記',
            icon: <ScrollText className="h-4 w-4" />,
            badge: (privateState?.intelNotes || []).length > 0 ? undefined : 0,
            active: activeSheet === 'notes',
            onClick: () => {
              sfx.click();
              setActiveSheet('notes');
            },
          },
          {
            key: 'say',
            label: '宣告',
            icon: <Megaphone className="h-4 w-4" />,
            active: activeSheet === 'say',
            onClick: () => {
              sfx.click();
              setActiveSheet('say');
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
            <span>即時聊天室（第 {gameState.round} 夜）</span>
          </>
        }
        accentClass="bg-slate-900 text-amber-200"
      >
        <InGameChatSheetBody
          chat={chat}
          currentUserId={currentUserId}
          readOnly={readOnly}
        />
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'notes'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <Lock className="h-4 w-4" />
            <span>私密情報筆記</span>
          </>
        }
        accentClass="bg-slate-900 text-amber-200"
      >
        {(privateState?.intelNotes || []).length === 0 ? (
          <div className="py-8 text-center text-[13.5px] font-bold text-stone-400">
            尚無偷看情報（打出密探／隱士後會記錄於此並標記於對手卡片上）
          </div>
        ) : (
          <div className="space-y-2">
            {(privateState?.intelNotes || []).map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-dashed border-amber-400/70 bg-amber-50/70 px-3.5 py-2.5 text-[14px] font-bold text-stone-800"
              >
                {n.text}
              </div>
            ))}
          </div>
        )}
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'say'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <Megaphone className="h-4 w-4" />
            <span>快速宣告</span>
          </>
        }
        accentClass="bg-slate-900 text-amber-200"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {NINJA_QUICK_CHATS.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                sfx.click();
                sendAction({ type: 'say', text: q.text, tone: q.tone });
                setActiveSheet(null);
              }}
              className={`cursor-pointer rounded-xl border px-3 py-3 text-[14px] font-black transition hover:brightness-95 active:scale-95 ${speechToneClass(
                q.tone
              )}`}
            >
              {q.text}
            </button>
          ))}
        </div>
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'card' && Boolean(inspectedCard)}
        onClose={() => setActiveSheet(null)}
        title={
          inspectedCard ? (
            <>
              {renderNinjaCardIcon(inspectedCard.type, 'h-5 w-5')}
              <span>{NINJA_CARD_DEFS[inspectedCard.type].name}</span>
            </>
          ) : null
        }
        accentClass="bg-indigo-950 text-amber-200"
      >
        {inspectedCard && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="rounded-lg bg-indigo-100 px-2.5 py-1 font-bold text-indigo-900">
                {TIMING_LABELS[inspectedCard.timing] || inspectedCard.timing}
              </span>
              {inspectedCard.priority > 0 && (
                <span className="rounded-lg bg-amber-100 px-2.5 py-1 font-mono font-black text-amber-900">
                  順位 {inspectedCard.priority}
                </span>
              )}
            </div>
            <p className="text-[15px] font-semibold leading-relaxed text-stone-800">
              {NINJA_CARD_DEFS[inspectedCard.type].shortDesc}
            </p>
          </div>
        )}
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'history'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <ScrollText className="h-4 w-4" />
            <span>第 {gameState.round} 夜・出牌與行動紀錄</span>
          </>
        }
        accentClass="bg-slate-900 text-amber-200"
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

          return (
            <div className="space-y-4">
              <div>
                <h4 className="mb-2 text-[14px] font-black text-stone-900">本回合各玩家已出牌</h4>
                <div className="space-y-2">
                  {allOrderedPlayers.map((p) => {
                    const played = Array.isArray(p.playedCards) ? p.playedCards : [];
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-3 ${
                          p.alive
                            ? 'border-stone-200 bg-stone-50'
                            : 'border-rose-200 bg-rose-50/60'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[14px] font-black text-stone-900">
                            <span>{p.name}</span>
                            {p.id === currentUserId && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                                你
                              </span>
                            )}
                            {!p.alive && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-xs text-rose-800">
                                已陣亡
                              </span>
                            )}
                          </span>
                          <span className="text-xs font-bold text-stone-500 tabular-nums">
                            {played.length} 張
                          </span>
                        </div>
                        {played.length === 0 ? (
                          <div className="text-[13px] font-medium text-stone-400">
                            本回合尚未打出任何卡牌
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {played.map((c) => {
                              const def = NINJA_CARD_DEFS[c.type];
                              return (
                                <span
                                  key={c.id}
                                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[13px] font-black text-indigo-950"
                                >
                                  {renderNinjaCardIcon(c.type, 'h-3.5 w-3.5')}
                                  <span>{def.name}</span>
                                  {c.priority > 0 && (
                                    <span className="font-mono text-xs text-amber-700">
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
                <h4 className="mb-2 text-[14px] font-black text-stone-900">本回合行動紀錄</h4>
                {roundLogs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-200 py-4 text-center text-[13px] font-bold text-stone-400">
                    目前尚無紀錄
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {roundLogs.map((log) => (
                      <div
                        key={log.id}
                        className={`rounded-lg border px-3 py-2 text-[13px] font-bold ${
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
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'rules'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <BookOpen className="h-4 w-4" />
            <span>忍者之夜・規則與全牌庫速查</span>
          </>
        }
        accentClass="bg-indigo-950 text-white"
      >
        <div className="space-y-4">
          <div>
            <h4 className="mb-1.5 text-[14px] font-black text-stone-900">遊戲流程</h4>
            <ul className="list-disc space-y-1 pl-4 text-[13.5px] text-stone-700">
              <li>每夜發派秘密流派（<strong>蓮花派</strong> vs <strong>仙鶴派</strong>，奇數加入<strong>浪人</strong>）。</li>
              <li>輪抽挑選 2 張忍者牌保留，其餘傳給旁人。</li>
              <li>依夜晚階段結算：<strong>密探 → 隱士 → 騙徒（1→6）→ 盲眼刺客 → 上忍</strong>。</li>
              <li>存活者中最高階級所屬流派獲得榮譽標記；先達 <strong>{gameState.targetScore} 分</strong> 奪冠。</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 text-[14px] font-black text-stone-900">忍者牌效果一覽</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Object.values(NINJA_CARD_DEFS).map((card) => (
                <div
                  key={card.type}
                  className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50 p-2.5"
                >
                  <span className="mt-0.5 text-indigo-900">
                    {renderNinjaCardIcon(card.type, 'h-4.5 w-4.5')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[13.5px] font-black text-stone-900">
                      <span>{card.name}</span>
                      {card.priority > 0 && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs text-amber-900">
                          順位 {card.priority}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[13px] leading-snug text-stone-600">
                      {card.shortDesc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </TabletopSheet>
    </div>
  );
};
