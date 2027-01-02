import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Crown,
  Eye,
  Flame,
  LogOut,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { GameHudBar, TabletopDockBar, TabletopSheet } from '../card-core/TabletopUI';
import { isPlayerOfflinePastGrace, pruneProcessedIds } from '../card-core/progressionSafety';
import { buildHistoryPlayersMap } from '../../platform/gameHistory';
import { buildGameFeedClearPatch, buildReturnToWaitingPlayersPatch } from '../../platform/plazaRewards';
import type { RoomAdapter, RoomData } from '../../platform/types';
import { generateId, getSuitColor, sfx } from '../../platform/utils';
import { BullCard, BullHeadIcon } from './BullCard';
import {
  buildAnimatedRowsSnapshot,
  buildHandSummary,
  buildTakeFiveTop3PlazaPtsPatch,
  chooseBotCard,
  computeRankedWinners,
  findLowestBullheadRowIndex,
  findTargetRowIndex,
  getResolveDurationMs,
  resolveTakeFivePlays,
  shouldFinishGameAfterHand,
  startNextTakeFiveHand,
  sumBullheads,
  TAKE_FIVE_CHOOSE_ROW_SEC,
  TAKE_FIVE_HAND_END_SEC,
  TAKE_FIVE_HOST_KEY,
  TAKE_FIVE_MAX_ROW_CARDS,
  TAKE_FIVE_STEP_MS,
} from './takeFiveLogic';
import type {
  TakeFiveGameState,
  TakeFiveHostSecret,
  TakeFivePrivateState,
  TakeFiveResolveStep,
} from './types';

interface TakeFiveViewProps {
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  onBackToLobby: () => void;
  onReturnToWaiting?: () => Promise<void>;
  onReturnToRoom?: () => void;
  onReplay?: () => Promise<void>;
  /** Read-only spectator mode (hides private hands and disables actions) */
  readOnly?: boolean;
}

type TakeFiveActionInput =
  | { type: 'play'; card: number }
  | { type: 'choose_row'; rowIndex: number }
  | { type: 'next_hand' };

export const TakeFiveTabletopView: React.FC<TakeFiveViewProps> = ({
  room,
  currentUserId,
  adapter,
  onBackToLobby,
  onReturnToWaiting,
  onReturnToRoom,
  onReplay,
  readOnly = false,
}) => {
  const [scoresOpen, setScoresOpen] = useState(false);
  const roomCode = room.meta.code;
  const isHost = !readOnly && room.meta.hostId === currentUserId;
  const state = room.state as unknown as TakeFiveGameState | undefined;

  const [privateState, setPrivateState] = useState<TakeFivePrivateState>({
    hand: [],
    selectedCard: null,
  });
  const [pickedCard, setPickedCard] = useState<number | null>(null);
  const [localLockedCard, setLocalLockedCard] = useState<{
    roundKey: string;
    card: number;
  } | null>(null);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [clockNow, setClockNow] = useState<number>(0);

  // Refs for authoritative host loop
  const latestStateRef = useRef<TakeFiveGameState | undefined>(state);
  const hostSecretRef = useRef<TakeFiveHostSecret | null>(null);
  const pendingActionsRef = useRef<Record<string, Record<string, unknown>>>({});
  const hostBusyRef = useRef(false);
  const processedIdsRef = useRef<Set<string>>(new Set());
  const lastSoundStepIdRef = useRef<string | null>(null);
  const lastPhaseSoundRef = useRef<string | null>(null);
  const roomPlayersRef = useRef(room.players);
  const offlineSinceRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    roomPlayersRef.current = room.players;
  }, [room.players]);

  useEffect(() => {
    latestStateRef.current = state;
  }, [state]);

  // Keep local server clock ticking smoothly for countdowns & card-by-card animation
  useEffect(() => {
    const tick = () => setClockNow(adapter.getServerNow());
    const initTimer = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 80);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(id);
    };
  }, [adapter]);

  // Subscribe to the active perspective player's private hand (read-only when spectating)
  useEffect(() => {
    if (!adapter.subscribePrivateState) return;
    return adapter.subscribePrivateState(roomCode, currentUserId, (val) => {
      if (val) {
        const next = val as unknown as TakeFivePrivateState;
        setPrivateState({
          hand: Array.isArray(next.hand) ? next.hand : [],
          selectedCard: typeof next.selectedCard === 'number' ? next.selectedCard : null,
        });
      }
    });
  }, [adapter, roomCode, currentUserId]);

  // Host: subscribe to __host__ secret ledger and privateActions
  useEffect(() => {
    if (!isHost) return;
    const unsubs: Array<() => void> = [];
    if (adapter.subscribePrivateState) {
      unsubs.push(
        adapter.subscribePrivateState(roomCode, TAKE_FIVE_HOST_KEY, (val) => {
          if (val) hostSecretRef.current = val as unknown as TakeFiveHostSecret;
        })
      );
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
  }, [isHost, adapter, roomCode]);

  const sendAction = useCallback(
    async (payload: TakeFiveActionInput): Promise<boolean> => {
      if (readOnly || !adapter.submitPrivateAction) return false;
      try {
        await adapter.submitPrivateAction(roomCode, generateId('tf'), {
          uid: currentUserId,
          ...payload,
        });
        return true;
      } catch {
        return false;
      }
    },
    [readOnly, adapter, roomCode, currentUserId]
  );

  // --- Authoritative Host Resolution Loop ---
  const statePhase = state?.phase;
  useEffect(() => {
    if (!isHost || !statePhase || statePhase === 'finished') return;

    const timer = window.setInterval(() => {
      if (hostBusyRef.current) return;
      const curState = latestStateRef.current;
      const curSecret = hostSecretRef.current;
      if (!curState || !curSecret || curState.phase === 'finished') return;

      const now = adapter.getServerNow();
      const rawActions = { ...pendingActionsRef.current };
      const processedMsgIds: string[] = [];

      // Normalize arrays/maps that Firebase RTDB strips when empty (returns undefined)
      const safeRows = Array.isArray(curState.rows)
        ? curState.rows.map((r) => (Array.isArray(r) ? [...r] : []))
        : [[], [], [], []];
      const safePreRows = Array.isArray(curState.preResolveRows)
        ? curState.preResolveRows.map((r) => (Array.isArray(r) ? [...r] : []))
        : safeRows.map((r) => [...r]);
      const safeRevealed = Array.isArray(curState.revealedPlays)
        ? curState.revealedPlays.map((p) => ({ ...p }))
        : [];
      const safeSteps = Array.isArray(curState.resolveSteps)
        ? curState.resolveSteps.map((s) => ({
            ...s,
            eatenCards: Array.isArray(s.eatenCards) ? [...s.eatenCards] : [],
          }))
        : [];
      const safePlayers = Object.fromEntries(
        Object.entries(curState.players || {}).map(([k, v]) => [k, { ...v }])
      );
      const safeOrder = Array.isArray(curState.playerOrder)
        ? [...curState.playerOrder]
        : Object.keys(safePlayers);
      const safeWinners = Array.isArray(curState.winnerIds)
        ? [...curState.winnerIds]
        : [];

      const nextSecret: TakeFiveHostSecret = {
        hands: Object.fromEntries(
          Object.entries(curSecret.hands || {}).map(([k, v]) => [
            k,
            Array.isArray(v) ? v.map(Number) : [],
          ])
        ),
        selected: { ...(curSecret.selected || {}) },
      };
      const nextState: TakeFiveGameState = {
        ...curState,
        rows: safeRows,
        preResolveRows: safePreRows,
        players: safePlayers,
        playerOrder: safeOrder,
        revealedPlays: safeRevealed,
        resolveSteps: safeSteps,
        winnerIds: safeWinners,
      };

      let stateChanged = false;
      let secretChanged = false;
      const privUpdates: Record<string, TakeFivePrivateState> = {};

      const beginResolveOrPause = (forcedFirstRowIndex?: number | null) => {
        const plays = nextState.playerOrder
          .filter((uid) => typeof nextSecret.selected[uid] === 'number')
          .map((uid) => ({ uid, card: Number(nextSecret.selected[uid]) }));
        if (plays.length === 0) return;

        const animPrefix = generateId('tfa');
        const res = resolveTakeFivePlays({
          startRows: nextState.rows,
          players: nextState.players,
          plays,
          animPrefix,
          forcedFirstRowIndex,
        });

        nextState.players = res.players;
        nextState.revealedPlays = res.revealedPlays;

        if (res.pausedChooser) {
          nextState.phase = 'choose_row';
          nextState.pendingChooserUid = res.pausedChooser.uid;
          nextState.pendingChooserCard = res.pausedChooser.card;
          nextState.preResolveRows = nextState.rows.map((r) => [...r]);
          nextState.resolveSteps = [];
          nextState.resolveAnimId = null;
          nextState.phaseStartedAt = now;
          nextState.phaseDeadlineAt = now + TAKE_FIVE_CHOOSE_ROW_SEC * 1000;
          stateChanged = true;
          return;
        }

        // Remove played cards from authoritative hands & sync private hands
        for (const play of plays) {
          const hand = nextSecret.hands[play.uid] || [];
          const idx = hand.indexOf(play.card);
          if (idx >= 0) hand.splice(idx, 1);
          nextSecret.hands[play.uid] = hand;
          privUpdates[play.uid] = { hand: [...hand], selectedCard: null };
        }
        nextSecret.selected = {};
        secretChanged = true;

        nextState.preResolveRows = nextState.rows.map((r) => [...r]);
        nextState.rows = res.nextRows;
        nextState.resolveSteps = res.steps;
        nextState.resolveAnimId = animPrefix;
        nextState.pendingChooserUid = null;
        nextState.pendingChooserCard = null;
        nextState.phase = 'resolve';
        nextState.phaseStartedAt = now;
        nextState.phaseDeadlineAt = now + getResolveDurationMs(res.steps.length);
        stateChanged = true;
      };

      // Consume incoming private actions
      const entries = Object.entries(rawActions);
      for (const [msgId, payload] of entries) {
        if (processedIdsRef.current.has(msgId)) continue;
        processedIdsRef.current.add(msgId);
        const uid = typeof payload.uid === 'string' ? payload.uid : '';
        const type = typeof payload.type === 'string' ? payload.type : '';
        if (!uid || !nextState.players[uid]) {
          processedMsgIds.push(msgId);
          continue;
        }

        if (type === 'play' && nextState.phase === 'select') {
          const card = Number(payload.card);
          const hand = nextSecret.hands[uid] || [];
          if (hand.includes(card) && !nextState.players[uid].submitted) {
            nextSecret.selected[uid] = card;
            nextState.players[uid].submitted = true;
            privUpdates[uid] = { hand: [...hand], selectedCard: card };
            stateChanged = true;
            secretChanged = true;
          }
          processedMsgIds.push(msgId);
        } else if (
          type === 'choose_row' &&
          nextState.phase === 'choose_row' &&
          nextState.pendingChooserUid === uid
        ) {
          const rowIndex = Number(payload.rowIndex);
          if (rowIndex >= 0 && rowIndex < 4) {
            beginResolveOrPause(rowIndex);
          }
          processedMsgIds.push(msgId);
        } else if (
          type === 'next_hand' &&
          nextState.phase === 'hand_end' &&
          uid === room.meta.hostId
        ) {
          const dealt = startNextTakeFiveHand(nextState, now);
          Object.assign(nextState, dealt.state);
          nextSecret.hands = dealt.hostSecret.hands;
          nextSecret.selected = {};
          for (const [pUid, ps] of Object.entries(dealt.privateStates)) {
            privUpdates[pUid] = ps;
          }
          stateChanged = true;
          secretChanged = true;
          processedMsgIds.push(msgId);
        } else {
          // Discard obsolete action from prior phase
          processedMsgIds.push(msgId);
        }
      }

      // Update offline timers for non-bot players every tick
      const offlinePastGrace = new Set<string>();
      for (const uid of nextState.playerOrder) {
        const p = nextState.players[uid];
        if (!p || p.isBot) continue;
        const isOffline = roomPlayersRef.current?.[uid]?.online === false;
        if (isPlayerOfflinePastGrace(offlineSinceRef.current, uid, isOffline, now)) {
          offlinePastGrace.add(uid);
        }
      }

      // Phase-specific timers & bots
      if (nextState.phase === 'select') {
        // Bots pick after 1.1s so the table feels lively
        if (now - nextState.phaseStartedAt >= 1100) {
          for (const uid of nextState.playerOrder) {
            const p = nextState.players[uid];
            if (!p || !p.isBot || p.submitted) continue;
            const hand = nextSecret.hands[uid] || [];
            if (hand.length === 0) continue;
            const card = chooseBotCard(hand, nextState.rows);
            nextSecret.selected[uid] = card;
            p.submitted = true;
            stateChanged = true;
            secretChanged = true;
          }
        }

        // Timeout or 5s offline grace: auto-play lowest card
        const timedOut = now >= nextState.phaseDeadlineAt;
        for (const uid of nextState.playerOrder) {
          const p = nextState.players[uid];
          if (!p || p.submitted) continue;
          if (!timedOut && !offlinePastGrace.has(uid)) continue;
          const hand = nextSecret.hands[uid] || [];
          if (hand.length === 0) {
            p.submitted = true;
            stateChanged = true;
            continue;
          }
          const autoCard = hand[0];
          nextSecret.selected[uid] = autoCard;
          p.submitted = true;
          privUpdates[uid] = { hand: [...hand], selectedCard: autoCard };
          stateChanged = true;
          secretChanged = true;
        }

        const everyoneReady = nextState.playerOrder.every(
          (uid) => nextState.players[uid]?.submitted
        );
        if (everyoneReady) {
          beginResolveOrPause();
        }
      } else if (nextState.phase === 'choose_row') {
        const chooserUid = nextState.pendingChooserUid;
        const chooser = chooserUid ? nextState.players[chooserUid] : null;
        const isBotChooser = Boolean(chooser?.isBot);
        const isOfflineChooser = Boolean(chooserUid && offlinePastGrace.has(chooserUid));
        const timedOut = now >= nextState.phaseDeadlineAt;
        if ((isBotChooser && now - nextState.phaseStartedAt >= 1100) || isOfflineChooser || timedOut) {
          const autoIdx = findLowestBullheadRowIndex(nextState.rows);
          beginResolveOrPause(autoIdx);
        }
      } else if (nextState.phase === 'resolve') {
        if (now >= nextState.phaseDeadlineAt) {
          if (nextState.round >= nextState.maxRounds) {
            const summary = buildHandSummary(nextState);
            nextState.lastHandSummary = summary;
            if (shouldFinishGameAfterHand(nextState)) {
              nextState.phase = 'finished';
              nextState.winnerIds = computeRankedWinners(nextState.players);
              nextState.phaseStartedAt = now;
              nextState.phaseDeadlineAt = now;
            } else {
              nextState.phase = 'hand_end';
              nextState.phaseStartedAt = now;
              nextState.phaseDeadlineAt = now + TAKE_FIVE_HAND_END_SEC * 1000;
            }
          } else {
            nextState.phase = 'select';
            nextState.round += 1;
            nextState.revealedPlays = [];
            nextState.resolveSteps = [];
            nextState.resolveAnimId = null;
            nextState.pendingChooserUid = null;
            nextState.pendingChooserCard = null;
            nextState.preResolveRows = nextState.rows.map((r) => [...r]);
            nextState.phaseStartedAt = now;
            nextState.phaseDeadlineAt = now + nextState.turnTimeSec * 1000;
            for (const uid of nextState.playerOrder) {
              if (nextState.players[uid]) nextState.players[uid].submitted = false;
            }
          }
          stateChanged = true;
        }
      } else if (nextState.phase === 'hand_end') {
        if (now >= nextState.phaseDeadlineAt) {
          const dealt = startNextTakeFiveHand(nextState, now);
          Object.assign(nextState, dealt.state);
          nextSecret.hands = dealt.hostSecret.hands;
          nextSecret.selected = {};
          for (const [pUid, ps] of Object.entries(dealt.privateStates)) {
            privUpdates[pUid] = ps;
          }
          stateChanged = true;
          secretChanged = true;
        }
      }

      pruneProcessedIds(processedIdsRef.current, 240, 120);
      if (!stateChanged && !secretChanged && processedMsgIds.length === 0) return;

      const prevState = latestStateRef.current;
      const prevSecret = hostSecretRef.current;
      hostBusyRef.current = true;
      nextState.updatedAt = now;
      if (stateChanged) latestStateRef.current = nextState;
      if (secretChanged) hostSecretRef.current = nextSecret;
      for (const id of processedMsgIds) {
        delete pendingActionsRef.current[id];
      }

      const finishPatch = async () => {
        try {
          const ops: Promise<unknown>[] = [];
          if (secretChanged && adapter.setPrivateState) {
            ops.push(
              adapter.setPrivateState(
                roomCode,
                TAKE_FIVE_HOST_KEY,
                nextSecret as unknown as Record<string, unknown>
              )
            );
          }
          for (const [pUid, ps] of Object.entries(privUpdates)) {
            if (adapter.setPrivateState) {
              ops.push(
                adapter.setPrivateState(
                  roomCode,
                  pUid,
                  ps as unknown as Record<string, unknown>
                )
              );
            }
          }
          if (stateChanged) {
            const roomPatch: Record<string, unknown> = {
              state: nextState as unknown as Record<string, unknown>,
            };
            if (nextState.phase === 'finished' && !nextState.rewardsGranted) {
              nextState.rewardsGranted = true;
              const ptsPatch = buildTakeFiveTop3PlazaPtsPatch(
                nextState.players,
                roomPlayersRef.current
              );
              Object.assign(roomPatch, ptsPatch);
              for (const [pUid, pState] of Object.entries(nextState.players)) {
                roomPatch[`players/${pUid}/score`] = pState.penalty;
              }
              roomPatch['meta/status'] = 'finished';
              roomPatch.state = nextState as unknown as Record<string, unknown>;
              if (room.meta.historyId && adapter.updateHistory) {
                const scoredPlayers = Object.values(roomPlayersRef.current || {}).map((p) => {
                  const rawScore = roomPatch[`players/${p.id}/score`];
                  return {
                    ...p,
                    score: typeof rawScore === 'number' ? rawScore : p.score || 0,
                  };
                });
                ops.push(
                  adapter
                    .updateHistory(room.meta.historyId, {
                      status: 'finished',
                      endedAt: now,
                      updatedAt: now,
                      roundCountPlayed: nextState.handNumber ?? nextState.round,
                      players: buildHistoryPlayersMap(scoredPlayers),
                    })
                    .catch(() => {})
                );
              }
            }
            ops.push(adapter.patchRoom(roomCode, roomPatch));
          }
          if (processedMsgIds.length > 0 && adapter.clearPrivateActions) {
            ops.push(adapter.clearPrivateActions(roomCode, processedMsgIds));
          }
          await Promise.all(ops);
        } catch {
          if (stateChanged) latestStateRef.current = prevState;
          if (secretChanged) hostSecretRef.current = prevSecret;
          for (const id of processedMsgIds) {
            processedIdsRef.current.delete(id);
          }
          // Next tick retries safely
        } finally {
          hostBusyRef.current = false;
        }
      };
      void finishPatch();
    }, 200);

    return () => window.clearInterval(timer);
  }, [isHost, statePhase, adapter, roomCode, room.meta.hostId, room.meta.historyId, room.players]);

  // --- Sequential Card-by-Card Animation Calculation ---
  const animState = useMemo(() => {
    const safeRows = Array.isArray(state?.rows) ? state.rows : [[], [], [], []];
    const safeSteps = Array.isArray(state?.resolveSteps) ? state.resolveSteps : [];
    const safePreRows =
      Array.isArray(state?.preResolveRows) && state.preResolveRows.length === 4
        ? state.preResolveRows
        : safeRows;
    if (!state || state.phase !== 'resolve' || safeSteps.length === 0) {
      return {
        visibleCount: 0,
        activeStep: null as TakeFiveResolveStep | null,
        displayRows: safeRows,
      };
    }
    const elapsed = Math.max(0, (clockNow || state.phaseStartedAt) - state.phaseStartedAt);
    const rawIdx = Math.floor(elapsed / TAKE_FIVE_STEP_MS);
    const visibleCount = Math.min(safeSteps.length, rawIdx + 1);
    const activeStep =
      rawIdx >= 0 && rawIdx < safeSteps.length ? safeSteps[rawIdx] : null;
    const displayRows = buildAnimatedRowsSnapshot(safePreRows, safeSteps, visibleCount);
    return { visibleCount, activeStep, displayRows };
  }, [state, clockNow]);

  // Play crisp SFX once per animated card step and phase transitions
  useEffect(() => {
    const step = animState.activeStep;
    if (!step || lastSoundStepIdRef.current === step.id) return;
    lastSoundStepIdRef.current = step.id;
    if (step.kind === 'bust_6th') {
      sfx.amongUsDeath();
    } else if (step.kind === 'choose_row') {
      sfx.wrong();
    } else {
      sfx.dropIn();
    }
  }, [animState.activeStep]);

  useEffect(() => {
    if (!state) return;
    const phaseKey = `${state.handNumber}_${state.round}_${state.phase}`;
    if (lastPhaseSoundRef.current === phaseKey) return;
    lastPhaseSoundRef.current = phaseKey;
    if (state.phase === 'finished') {
      sfx.fanfare();
    } else if (state.phase === 'choose_row') {
      sfx.tickUrgent();
    }
  }, [state]);

  if (!state) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-white/95 p-8 text-center text-sm font-black text-stone-700 shadow-lg">
        正在準備牛頭王牌桌...
      </div>
    );
  }

  const statePlayers = state.players || {};
  const stateOrder = Array.isArray(state.playerOrder)
    ? state.playerOrder
    : Object.keys(statePlayers);
  const stateRevealed = Array.isArray(state.revealedPlays) ? state.revealedPlays : [];
  const stateSteps = Array.isArray(state.resolveSteps) ? state.resolveSteps : [];
  const stateWinnerIds = Array.isArray(state.winnerIds) ? state.winnerIds : [];
  const stateRows = Array.isArray(state.rows) ? state.rows : [[], [], [], []];

  const me = statePlayers[currentUserId];
  const roundKey = `${state.handNumber}:${state.round}`;
  const myLockedCard =
    privateState.selectedCard ??
    (localLockedCard && localLockedCard.roundKey === roundKey
      ? localLockedCard.card
      : null);
  const mySubmitted = Boolean(me?.submitted || myLockedCard !== null);
  const isChooser =
    !readOnly && state.phase === 'choose_row' && state.pendingChooserUid === currentUserId;
  const chooserPlayer = state.pendingChooserUid
    ? statePlayers[state.pendingChooserUid]
    : null;
  const remainingSec = Math.max(
    0,
    Math.ceil((state.phaseDeadlineAt - (clockNow || state.phaseStartedAt)) / 1000)
  );
  const submittedCount = stateOrder.filter(
    (uid) => statePlayers[uid]?.submitted
  ).length;

  const activePickedCard =
    pickedCard !== null && privateState.hand.includes(pickedCard) ? pickedCard : null;

  // Risk preview for the currently highlighted hand card during select phase
  const previewTargetIdx =
    state.phase === 'select' && activePickedCard !== null
      ? findTargetRowIndex(stateRows, activePickedCard)
      : null;

  const handleConfirmPlay = (cardToPlay: number) => {
    if (readOnly || state.phase !== 'select' || mySubmitted) return;
    if (!privateState.hand.includes(cardToPlay)) return;
    sfx.submit();
    setLocalLockedCard({ roundKey, card: cardToPlay });
    setPickedCard(null);
    void sendAction({ type: 'play', card: cardToPlay }).then((ok) => {
      if (!ok) {
        setLocalLockedCard((prev) =>
          prev && prev.roundKey === roundKey && prev.card === cardToPlay ? null : prev
        );
      }
    });
  };

  const handlePickRow = (rowIndex: number) => {
    if (!isChooser) return;
    sfx.click();
    void sendAction({ type: 'choose_row', rowIndex });
  };

  const handleReturnToWaiting = async () => {
    if (!isHost) return;
    sfx.click();
    if (adapter.clearRoomPrivateData) {
      await adapter.clearRoomPrivateData(roomCode).catch(() => {});
    }
    await adapter.patchRoom(roomCode, {
      'meta/status': 'waiting',
      'meta/historyId': null,
      state: null,
      actions: null,
      ...buildGameFeedClearPatch(room.feed),
      ...buildReturnToWaitingPlayersPatch(room, adapter.getServerNow()),
    });
  };

  const rankedPlayers = [...stateOrder]
    .map((uid) => statePlayers[uid])
    .filter(Boolean)
    .sort((a, b) => a.penalty - b.penalty || a.name.localeCompare(b.name, 'zh-Hant'));

  const displayRows = state.phase === 'resolve' ? animState.displayRows : stateRows;
  const activeStep = animState.activeStep;

  const hasTimer =
    state.phase === 'select' || state.phase === 'choose_row' || state.phase === 'hand_end';

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-2.5 pb-24 sm:pb-6">
      <GameHudBar
        leftPill={
          <>
            <BullHeadIcon className="h-3.5 w-3.5" color="#0f172a" />
            <span>誰是牛頭王</span>
          </>
        }
        leftTone="amber"
        centerText={`${
          state.mode === 'classic66'
            ? `第 ${state.handNumber} 局・目標 ${state.targetPenalty} 牛頭`
            : '經典單局'
        }・${state.round}/${state.maxRounds} 回合`}
        timerSec={hasTimer ? remainingSec : null}
        timerUrgent={hasTimer && remainingSec <= 5}
        actions={[
          {
            key: 'scores',
            label: `${me ? state.players[currentUserId]?.penalty ?? 0 : 0}`,
            title: '查看牛頭數排行',
            icon: <Users className="h-3.5 w-3.5" />,
            onClick: () => setScoresOpen(true),
            tone: 'accent',
          },
          {
            key: 'rules',
            label: '規則',
            title: '規則速查',
            icon: <BookOpen className="h-3.5 w-3.5" />,
            onClick: () => setRuleOpen(true),
          },
          {
            key: 'leave',
            label: readOnly ? '關閉' : '離開',
            title: readOnly ? '關閉觀戰' : '離開房間',
            icon: <ArrowLeft className="h-3.5 w-3.5" />,
            onClick: onBackToLobby,
            tone: 'danger',
          },
        ]}
      />

      {/* Slim Horizontal Player Scoreboard Strip */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {rankedPlayers.map((p, idx) => {
          const suit = getSuitColor(p.color, p.id);
          const isMe = p.id === currentUserId;
          const isLead = idx === 0;
          const isDanger = state.mode === 'classic66' && p.penalty >= state.targetPenalty * 0.75;
          const stepHit = activeStep?.uid === p.id;
          return (
            <motion.button
              key={p.id}
              type="button"
              onClick={() => setScoresOpen(true)}
              layout
              animate={stepHit ? { scale: 1.06 } : { scale: 1 }}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left shadow-xs ${
                isMe
                  ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-300/60'
                  : stepHit
                    ? 'border-rose-400 bg-rose-50'
                    : 'border-stone-200/90 bg-white/95'
              }`}
            >
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white text-[10px] font-black text-white shadow-xs"
                style={{ backgroundColor: suit.body }}
              >
                {isLead ? <Crown className="h-3 w-3" /> : idx + 1}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="max-w-[74px] truncate text-xs font-black text-stone-800">
                    {p.name}
                  </span>
                  {state.phase === 'select' && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        p.submitted ? 'bg-emerald-500' : 'bg-stone-300'
                      }`}
                      title={p.submitted ? '已出牌' : '思考中'}
                    />
                  )}
                </div>
                <div
                  className={`flex items-center gap-0.5 text-[11px] font-black tabular-nums ${
                    isDanger ? 'text-rose-600' : 'text-amber-700'
                  }`}
                >
                  <BullHeadIcon className="h-2.5 w-2.5" color={isDanger ? '#e11d48' : '#b45309'} />
                  <span>{p.penalty}</span>
                  {p.handPenalty > 0 && state.mode === 'classic66' && (
                    <span className="text-[10px] text-rose-500">(+{p.handPenalty})</span>
                  )}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Sequential Reveal Strip during resolve & choose_row */}
      <AnimatePresence>
        {(state.phase === 'resolve' || state.phase === 'choose_row') &&
          stateRevealed.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-white to-orange-50 px-3 py-2 shadow-sm"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-black text-amber-950">
                <span className="inline-flex items-center gap-1.5">
                  {state.phase === 'choose_row' ? (
                    isChooser ? (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                        <span>輪到你！牌面 {state.pendingChooserCard} 最小，請點選下方要吃掉的一列</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                        <span>等待 {chooserPlayer?.name || '玩家'} 選擇要吃掉哪一列（{state.pendingChooserCard}）</span>
                      </>
                    )
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      <span>依序落牌結算中（{animState.visibleCount}/{stateSteps.length}）</span>
                    </>
                  )}
                </span>
                {activeStep && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                      activeStep.kind === 'bust_6th'
                        ? 'bg-rose-600 text-white'
                        : activeStep.kind === 'choose_row'
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {activeStep.playerName} 出 {activeStep.card}
                    {activeStep.eatenBullheads > 0
                      ? `・+${activeStep.eatenBullheads} 牛頭`
                      : ` → 第 ${activeStep.rowIndex + 1} 列`}
                  </span>
                )}
              </div>

              <div className="flex items-end gap-2 overflow-x-auto overflow-y-hidden px-1 pt-2.5 pb-1.5">
                {stateRevealed.map((rp, idx) => {
                  const p = state.players[rp.uid];
                  const isActive =
                    state.phase === 'choose_row'
                      ? rp.status === 'active'
                      : activeStep?.uid === rp.uid && activeStep?.card === rp.card;
                  const isDone =
                    state.phase === 'resolve' && idx < animState.visibleCount - 1;
                  return (
                    <motion.div
                      key={`${rp.uid}-${rp.card}`}
                      layout
                      initial={{ scale: 0.7, opacity: 0, y: 10 }}
                      animate={{
                        scale: isActive ? 1.1 : isDone ? 0.92 : 0.98,
                        opacity: isDone ? 0.52 : 1,
                        y: isActive ? -4 : 0,
                      }}
                      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                      className="flex shrink-0 flex-col items-center gap-0.5"
                    >
                      <BullCard
                        card={rp.card}
                        size="xs"
                        highlighted={isActive}
                      />
                      <span className="max-w-[48px] truncate text-[9px] font-black text-stone-700">
                        {p?.name || '玩家'}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}
      </AnimatePresence>

      {/* Main 4-Row Tabletop Felt Board */}
      <div className="table-felt-bomb relative overflow-hidden rounded-[28px] border-2 border-amber-400/45 p-2.5 shadow-xl sm:p-4">
        <div className="table-grain-overlay pointer-events-none absolute inset-0" />
        <div className="table-vignette-overlay pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute left-2 top-2 h-2 w-2 rounded-full bg-amber-300/70 ring-1 ring-amber-900/60" />
        <div className="pointer-events-none absolute right-2 top-2 h-2 w-2 rounded-full bg-amber-300/70 ring-1 ring-amber-900/60" />
        <div className="pointer-events-none absolute bottom-2 left-2 h-2 w-2 rounded-full bg-amber-300/70 ring-1 ring-amber-900/60" />
        <div className="pointer-events-none absolute bottom-2 right-2 h-2 w-2 rounded-full bg-amber-300/70 ring-1 ring-amber-900/60" />
        {/* Dramatic floating bust/eat-row banner during sequential animation */}
        <AnimatePresence>
          {state.phase === 'resolve' && activeStep && activeStep.eatenBullheads > 0 && (
            <motion.div
              key={activeStep.id}
              initial={{ opacity: 0, scale: 0.75, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -12 }}
              transition={{ duration: 0.25 }}
              className="pointer-events-none absolute top-2 right-3 left-3 z-20 mx-auto flex max-w-sm items-center justify-center gap-1.5 rounded-2xl border-2 border-amber-300 bg-rose-600/95 px-3 py-1.5 text-center text-xs font-black text-white shadow-2xl"
            >
              <Flame className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                {activeStep.kind === 'bust_6th' ? '第 6 張爆列！' : '被迫收排！'}
                {activeStep.playerName} 吃下 +{activeStep.eatenBullheads} 顆牛頭！
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-2">
          {displayRows.map((row, rIdx) => {
            const rowSum = sumBullheads(row);
            const isRowActive = activeStep?.rowIndex === rIdx;
            const isRowBust =
              isRowActive &&
              (activeStep?.kind === 'bust_6th' || activeStep?.kind === 'choose_row');
            const isPreviewTarget = previewTargetIdx === rIdx;
            const isDangerRow = row.length >= TAKE_FIVE_MAX_ROW_CARDS;
            const isRecommendedLowest =
              isChooser && findLowestBullheadRowIndex(displayRows) === rIdx;

            return (
              <motion.div
                key={rIdx}
                animate={
                  isRowBust
                    ? { x: [0, -6, 6, -4, 4, 0] }
                    : { x: 0 }
                }
                transition={{ duration: 0.35 }}
                onClick={isChooser ? () => handlePickRow(rIdx) : undefined}
                role={isChooser ? 'button' : undefined}
                tabIndex={isChooser ? 0 : undefined}
                onKeyDown={
                  isChooser
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') handlePickRow(rIdx);
                      }
                    : undefined
                }
                className={`relative flex items-center gap-1.5 rounded-2xl border p-1.5 transition sm:gap-2 sm:p-2 ${
                  isChooser
                    ? isRecommendedLowest
                      ? 'cursor-pointer border-amber-300 bg-amber-500/30 ring-2 ring-amber-300 hover:bg-amber-500/45'
                      : 'cursor-pointer border-white/40 bg-white/10 hover:border-amber-300 hover:bg-amber-500/25'
                    : isRowBust
                      ? 'border-rose-400 bg-rose-500/35 ring-2 ring-rose-300'
                      : isRowActive
                        ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/70'
                        : isPreviewTarget
                          ? 'border-sky-300 bg-sky-400/20 ring-2 ring-sky-300/70'
                          : 'border-white/15 bg-black/20'
                }`}
              >
                {/* Row label + bullhead sum */}
                <div className="flex w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-black/30 py-1 text-center sm:w-12">
                  <span className="text-[9px] font-black text-emerald-200">
                    #{rIdx + 1}
                  </span>
                  <span
                    className={`mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-black tabular-nums ${
                      rowSum >= 7
                        ? 'text-rose-300'
                        : rowSum >= 4
                          ? 'text-amber-300'
                          : 'text-emerald-100'
                    }`}
                  >
                    <BullHeadIcon
                      className="h-2.5 w-2.5"
                      color={rowSum >= 7 ? '#fda4af' : rowSum >= 4 ? '#fcd34d' : '#d1fae5'}
                    />
                    {rowSum}
                  </span>
                </div>

                {/* 5 safe slots + 6th danger indicator */}
                <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden px-1 py-1.5 sm:gap-1.5">
                  <AnimatePresence mode="popLayout">
                    {row.map((card, cIdx) => {
                      const isNewlyPlaced =
                        isRowActive &&
                        activeStep?.card === card &&
                        cIdx === row.length - 1;
                      return (
                        <motion.div
                          key={`${rIdx}-${card}`}
                          layout
                          initial={{ scale: 0.45, opacity: 0, y: -22 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          exit={{ scale: 0.5, opacity: 0, y: 18 }}
                          transition={{
                            type: 'spring',
                            stiffness: 400,
                            damping: 25,
                          }}
                        >
                          <BullCard
                            card={card}
                            size="sm"
                            highlighted={isNewlyPlaced}
                          />
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>

                  {/* Empty slots up to 5 */}
                  {Array.from({ length: Math.max(0, TAKE_FIVE_MAX_ROW_CARDS - row.length) }).map(
                    (_, sIdx) => (
                      <div
                        key={`empty-${sIdx}`}
                        className={`hidden h-16 w-12 shrink-0 rounded-xl border border-dashed sm:block sm:h-[72px] sm:w-14 ${
                          row.length + sIdx === 4
                            ? 'border-amber-300/40 bg-amber-500/5'
                            : 'border-white/15 bg-white/5'
                        }`}
                      />
                    )
                  )}

                  {/* 6th slot danger badge when row is full */}
                  {isDangerRow && (
                    <div className="flex h-16 w-11 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-dashed border-rose-400 bg-rose-500/20 px-1 text-center text-rose-100 sm:h-[72px] sm:w-13">
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
                      <span className="mt-0.5 text-[9px] font-black leading-tight">
                        第6爆
                      </span>
                    </div>
                  )}
                </div>

                {/* Click-to-take pill when choosing row */}
                {isChooser && (
                  <div className="shrink-0 rounded-xl bg-amber-300 px-2 py-1 text-[10px] font-black text-stone-950 shadow-sm">
                    吃這列
                    {isRecommendedLowest && (
                      <div className="text-[8px] font-black text-emerald-900">最少</div>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Hand End Intermission Banner */}
      {state.phase === 'hand_end' && (
        <div className="rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-50 to-orange-50 p-4 text-center shadow-lg">
          <div className="text-base font-black text-amber-950">
            第 {state.handNumber} 局結束！尚無人達 {state.targetPenalty} 牛頭
          </div>
          <p className="mt-1 text-xs font-bold text-stone-600">
            {remainingSec} 秒後自動發放下一局 10 張手牌...
          </p>
          {isHost && (
            <button
              type="button"
              onClick={() => sendAction({ type: 'next_hand' })}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-2 text-xs font-black text-stone-950 shadow-sm transition hover:bg-amber-400 active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5" /> 立即開始下一局
            </button>
          )}
        </div>
      )}

      {/* Finished Podium & Results */}
      {state.phase === 'finished' && (
        <div className="rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-amber-50 via-white to-orange-50 p-4 shadow-xl sm:p-5">
          <div className="text-center">
            <div className="mx-auto mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow-md">
              <Trophy className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-black text-stone-900">誰是牛頭王結算</h3>
            <p className="text-xs font-bold text-amber-800">
              牛頭最少者獲勝！前三名分別獲得廣場積分 +100 / +80 / +50
            </p>
          </div>

          <div className="mt-4 space-y-2">
            {rankedPlayers.map((p, idx) => {
              const isWinner = stateWinnerIds.includes(p.id);
              const bonus = idx === 0 ? 100 : idx === 1 ? 80 : idx === 2 ? 50 : 0;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                    isWinner
                      ? 'border-amber-400 bg-amber-100/80 shadow-xs'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-xs font-black text-amber-300">
                      {isWinner ? <Crown className="h-4 w-4" /> : idx + 1}
                    </span>
                    <div>
                      <div className="text-sm font-black text-stone-900">
                        {p.name}
                        {p.id === currentUserId && (
                          <span className="ml-1.5 rounded-full bg-amber-200 px-1.5 py-0.5 text-[9px] font-black text-amber-900">
                            你
                          </span>
                        )}
                      </div>
                      {bonus > 0 && (
                        <div className="text-[10px] font-black text-emerald-700">
                          廣場積分 +{bonus}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-sm font-black text-rose-700">
                    <BullHeadIcon className="h-3.5 w-3.5" color="#be123c" />
                    <span>{p.penalty} 牛頭</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 space-y-3">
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
                    onClick={() => void (onReturnToWaiting ? onReturnToWaiting() : handleReturnToWaiting())}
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
      )}

      {/* Player Hand Section (shows watched player's hand read-only when spectating) */}
      {state.phase !== 'finished' && (
        <div className="rounded-3xl border border-stone-200 bg-white/95 p-3 shadow-md">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-stone-800">
              {readOnly ? (
                <span className="inline-flex items-center gap-1.5 text-sky-800">
                  <Eye className="h-3.5 w-3.5" />
                  正在觀看「{me?.name || '玩家'}」的手牌（剩 {privateState.hand.length} 張）
                  {myLockedCard !== null && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                      本回合蓋牌：{myLockedCard}
                    </span>
                  )}
                </span>
              ) : state.phase === 'select' ? (
                mySubmitted ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <Check className="h-3.5 w-3.5" /> 已蓋牌鎖定（{myLockedCard}），等待其他玩家（{submittedCount}/{stateOrder.length}）
                  </span>
                ) : (
                  <span>
                    我的手牌（剩 {privateState.hand.length} 張）・點選後按「確認出牌」
                    {activePickedCard !== null && previewTargetIdx === -1 && (
                      <span className="ml-1.5 text-rose-600">⚠️ 比所有列都小（需自選吃一列）</span>
                    )}
                    {activePickedCard !== null &&
                      previewTargetIdx !== null &&
                      previewTargetIdx >= 0 &&
                      stateRows[previewTargetIdx]?.length >= TAKE_FIVE_MAX_ROW_CARDS && (
                        <span className="ml-1.5 text-rose-600">💥 暫估會爆第 {previewTargetIdx + 1} 列！</span>
                      )}
                  </span>
                )
              ) : (
                <span className="text-stone-500">
                  我的手牌（剩 {privateState.hand.length} 張）
                </span>
              )}
            </div>

            {!readOnly && state.phase === 'select' && !mySubmitted && activePickedCard !== null && (
              <button
                type="button"
                onClick={() => handleConfirmPlay(activePickedCard)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-black text-stone-950 shadow-sm transition hover:bg-amber-400 active:scale-95"
              >
                <Check className="h-3.5 w-3.5" />
                <span>確認打出 {activePickedCard}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-1.5 pt-2 sm:gap-2">
            {privateState.hand.map((card) => {
              const isSelected = !readOnly && activePickedCard === card;
              const isLocked = mySubmitted && myLockedCard === card;
              const disabled = readOnly || state.phase !== 'select' || mySubmitted;
              const riskTarget =
                !readOnly && state.phase === 'select' && !mySubmitted
                  ? findTargetRowIndex(stateRows, card)
                  : null;
              const isRisky =
                riskTarget === -1 ||
                (riskTarget !== null &&
                  riskTarget >= 0 &&
                  stateRows[riskTarget]?.length >= TAKE_FIVE_MAX_ROW_CARDS);

              return (
                <BullCard
                  key={card}
                  card={card}
                  selected={isSelected || isLocked}
                  danger={!disabled && isRisky && !isSelected}
                  disabled={!readOnly && disabled && !isLocked}
                  onClick={
                    disabled
                      ? undefined
                      : () => {
                          sfx.click();
                          if (isSelected) {
                            handleConfirmPlay(card);
                          } else {
                            setPickedCard(card);
                          }
                        }
                  }
                />
              );
            })}
          </div>
          {!readOnly && !mySubmitted && state.phase === 'select' && (
            <p className="mt-2 text-center text-[10px] font-bold text-stone-400">
              小提示：再點一次已選中的牌也可直接鎖定出牌；紅框代表依目前牌面可能會爆列或被迫收排。
            </p>
          )}
        </div>
      )}

      {/* Unified Tabletop Bottom Dock (Mobile-first) */}
      <TabletopDockBar
        items={[
          {
            key: 'scores',
            label: '計分板',
            icon: <Users className="h-4 w-4" />,
            active: scoresOpen,
            onClick: () => setScoresOpen(true),
          },
          {
            key: 'rules',
            label: '規則',
            icon: <BookOpen className="h-4 w-4" />,
            active: ruleOpen,
            onClick: () => setRuleOpen(true),
          },
        ]}
      />

      {/* Full Scoreboard Sheet */}
      <TabletopSheet
        open={scoresOpen}
        onClose={() => setScoresOpen(false)}
        title="牛頭數排行榜"
      >
        <div className="space-y-2">
          {rankedPlayers.map((p, idx) => {
            const suit = getSuitColor(p.color, p.id);
            const isDanger = state.mode === 'classic66' && p.penalty >= state.targetPenalty * 0.75;
            return (
              <div
                key={`sheet-${p.id}`}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                  p.id === currentUserId
                    ? 'border-amber-400 bg-amber-50'
                    : 'border-stone-200 bg-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-white shadow-xs"
                    style={{ backgroundColor: suit.body }}
                  >
                    {idx === 0 ? <Crown className="h-3.5 w-3.5" /> : idx + 1}
                  </span>
                  <div>
                    <div className="text-sm font-black text-stone-900">
                      {p.name}
                      {p.id === currentUserId && (
                        <span className="ml-1.5 rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-black text-amber-950">
                          你
                        </span>
                      )}
                    </div>
                    {state.phase === 'select' && (
                      <div className="text-[11px] font-bold text-stone-500">
                        {p.submitted ? '已蓋牌鎖定' : '思考中'}
                      </div>
                    )}
                  </div>
                </div>
                <div
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-black tabular-nums ${
                    isDanger ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  <BullHeadIcon className="h-3.5 w-3.5" color={isDanger ? '#be123c' : '#92400e'} />
                  <span>{p.penalty}</span>
                </div>
              </div>
            );
          })}
        </div>
      </TabletopSheet>

      {/* Rule Quick-Reference Sheet */}
      <TabletopSheet
        open={ruleOpen}
        onClose={() => setRuleOpen(false)}
        title="誰是牛頭王規則速查"
      >
        <div className="space-y-3 text-sm leading-relaxed text-stone-700">
          <div>
            <div className="font-black text-stone-900">遊戲目標</div>
            <p>
              想辦法<strong>少吃牛頭</strong>！每張牌上面有 1～7 顆牛頭，遊戲結束時牛頭總數最少的人獲勝。
            </p>
          </div>
          <div>
            <div className="font-black text-stone-900">每回合流程</div>
            <ol className="ml-5 list-decimal space-y-1">
              <li>所有人<strong>同時暗選 1 張手牌</strong>蓋在桌上。</li>
              <li>全員鎖定後同時亮牌，依<strong>數字小到大</strong>逐張放進 4 列：必須接到<strong>尾端比自己小、且最接近自己</strong>的那一列。</li>
              <li>若某張牌成為該列的<strong>第 6 張</strong>，打出者要吃掉前面 5 張的牛頭，並讓自己的牌成為新開頭。</li>
              <li>若某張牌<strong>比 4 列尾端都小</strong>，打出者必須任選一列吃掉所有牛頭，並以自己的牌重新開始該列。</li>
            </ol>
          </div>
          <div>
            <div className="font-black text-stone-900">牛頭數計算表</div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-xs font-bold">
              <div className="rounded-xl bg-red-600 px-3 py-2 text-white">55 → 7 顆牛頭</div>
              <div className="rounded-xl bg-rose-100 px-3 py-2 text-rose-900">11 的倍數 → 5 顆</div>
              <div className="rounded-xl bg-amber-100 px-3 py-2 text-amber-900">10 的倍數 → 3 顆</div>
              <div className="rounded-xl bg-emerald-100 px-3 py-2 text-emerald-900">5 的倍數 → 2 顆</div>
              <div className="col-span-2 rounded-xl bg-sky-50 px-3 py-2 text-sky-900">其餘數字 → 1 顆牛頭</div>
            </div>
          </div>
        </div>
      </TabletopSheet>
    </div>
  );
};
