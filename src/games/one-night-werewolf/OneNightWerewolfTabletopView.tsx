import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  HelpCircle,
  Layers,
  LogOut,
  Megaphone,
  MessageCircle,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Vote,
} from 'lucide-react';
import { CrewmateBody } from '../../components/CrewmateAvatar';
import { buildHistoryPlayersMap } from '../../platform/gameHistory';
import { buildGameFeedClearPatch, buildReturnToWaitingPlayersPatch } from '../../platform/plazaRewards';
import type { RoomAdapter, RoomData } from '../../platform/types';
import { generateId, sfx } from '../../platform/utils';
import { InGameChatSheetBody, useInGameChat } from '../card-core/TabletopChatSheet';
import { renderWerewolfRoleIcon } from '../card-core/TabletopIcons';
import {
  GameHudBar,
  HoldToPeekButton,
  TabletopDockBar,
  TabletopSheet,
} from '../card-core/TabletopUI';
import { computeOpponentArcSeats } from '../card-core/tableLayout';
import {
  isPlayerOfflinePastGrace,
  pruneProcessedIds,
} from '../card-core/progressionSafety';
import { WEREWOLF_CLAIM_PRESETS, WEREWOLF_ROLES } from './roles';
import {
  resolveNightPhase,
  resolveWerewolfVotes,
  WEREWOLF_HOST_KEY,
} from './werewolfLogic';
import type {
  WerewolfGameState,
  WerewolfHostSecret,
  WerewolfNightAction,
  WerewolfPrivateState,
  WerewolfRoleId,
} from './types';

interface OneNightWerewolfViewProps {
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  onBackToLobby: () => void;
  onReturnToWaiting?: () => Promise<void>;
  onReturnToRoom?: () => void;
  onReplay?: () => Promise<void>;
  /** When true (spectator mode), strictly read-only public board without reading private roles */
  readOnly?: boolean;
}

type WerewolfActionPayload =
  | { uid: string; type: 'night_action'; action: WerewolfNightAction }
  | { uid: string; type: 'claim'; text: string }
  | { uid: string; type: 'vote'; targetId: string }
  | { uid: string; type: 'advance_phase' };

export const OneNightWerewolfTabletopView: React.FC<OneNightWerewolfViewProps> = ({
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
  const gameState = room.state as unknown as WerewolfGameState | undefined;
  const phase = gameState?.phase;

  const [privateState, setPrivateState] = useState<WerewolfPrivateState | null>(null);
  const [revealSecret, setRevealSecret] = useState(false);
  const [activeSheet, setActiveSheet] = useState<null | 'chat' | 'claim' | 'deck' | 'rules'>(null);
  const [nowTick, setNowTick] = useState(() => adapter.getServerNow());
  const chat = useInGameChat({
    roomCode,
    bucket: 'game',
    currentUserId,
    currentUserName: room.players[currentUserId]?.name || '玩家',
    currentUserColor: room.players[currentUserId]?.color,
    adapter,
    readOnly,
    isOpen: activeSheet === 'chat',
  });

  // Local night selection UI state
  const [seerMode, setSeerMode] = useState<'player' | 'center'>('player');
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);
  const [selectedCenters, setSelectedCenters] = useState<number[]>([]);
  const [myLocalVote, setMyLocalVote] = useState<string | null>(null);
  const [myLocalNightDone, setMyLocalNightDone] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Host authoritative refs
  const latestStateRef = useRef<WerewolfGameState | null>(null);
  const hostSecretRef = useRef<WerewolfHostSecret | null>(null);
  const hostPrivatesRef = useRef<Record<string, WerewolfPrivateState>>({});
  const pendingActionsRef = useRef<Record<string, Record<string, unknown>>>({});
  const processedIdsRef = useRef<Set<string>>(new Set());
  const hostBusyRef = useRef(false);
  const roomPlayersRef = useRef(room.players);
  const finishedHistoryRef = useRef(false);
  const botVotedRef = useRef(false);
  const voteGraceArmedRef = useRef(false);
  const offlineSinceRef = useRef<Map<string, number>>(new Map());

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

  // Smooth timer tick
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(adapter.getServerNow()), 250);
    return () => window.clearInterval(id);
  }, [adapter]);

  // Subscribe to the active perspective player's private role & night intel (read-only when spectating)
  useEffect(() => {
    if (!adapter.subscribePrivateState) return;
    return adapter.subscribePrivateState(roomCode, currentUserId, (val) => {
      if (val) setPrivateState(val as unknown as WerewolfPrivateState);
    });
  }, [adapter, roomCode, currentUserId]);

  // Reset per-phase UI flags on restart
  useEffect(() => {
    if (phase === 'night') {
      setMyLocalVote(null);
      setMyLocalNightDone(false);
      setSelectedPlayers([]);
      setSelectedCenters([]);
      finishedHistoryRef.current = false;
      botVotedRef.current = false;
      voteGraceArmedRef.current = false;
    } else if (phase === 'day') {
      voteGraceArmedRef.current = false;
    }
  }, [phase]);

  // Host: subscribe to __host__ secret ledger, all player privateStates, and incoming privateActions
  useEffect(() => {
    if (!isHost) return;
    const unsubs: Array<() => void> = [];
    if (adapter.subscribePrivateState) {
      unsubs.push(
        adapter.subscribePrivateState(roomCode, WEREWOLF_HOST_KEY, (val) => {
          if (val) hostSecretRef.current = val as unknown as WerewolfHostSecret;
        })
      );
      for (const uid of Object.keys(room.players || {})) {
        unsubs.push(
          adapter.subscribePrivateState(roomCode, uid, (val) => {
            if (val) {
              hostPrivatesRef.current[uid] = val as unknown as WerewolfPrivateState;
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

type WerewolfActionInput =
  | { type: 'night_action'; action: WerewolfNightAction }
  | { type: 'claim'; text: string }
  | { type: 'vote'; targetId: string }
  | { type: 'advance_phase' };

  const sendAction = useCallback(
    (payload: WerewolfActionInput, onError?: () => void) => {
      if (readOnly || !adapter.submitPrivateAction) return;
      void adapter
        .submitPrivateAction(roomCode, generateId('ww'), {
          uid: currentUserId,
          ...payload,
        })
        .catch(() => {
          setActionError('操作送出失敗，請確認網路連線後再試一次');
          onError?.();
        });
    },
    [readOnly, adapter, roomCode, currentUserId]
  );

  // Host: authoritative loop resolving night actions, day discussion timer, votes & bots
  useEffect(() => {
    if (!isHost || !phase || phase === 'finished') return;

    const timer = window.setInterval(() => {
      if (hostBusyRef.current) return;
      const curState = latestStateRef.current;
      const curSecret = hostSecretRef.current;
      if (!curState || !curSecret || curState.phase === 'finished') return;

      const now = adapter.getServerNow();
      let stateChanged = false;
      let secretChanged = false;
      const privUpdates: Record<string, WerewolfPrivateState> = {};

      const nextState: WerewolfGameState = {
        ...curState,
        players: Object.fromEntries(
          Object.entries(curState.players).map(([k, v]) => [k, { ...v }])
        ),
      };
      const nextSecret: WerewolfHostSecret = {
        initialRoles: { ...(curSecret.initialRoles || {}) },
        centerCards: (Array.isArray(curSecret.centerCards)
          ? [...curSecret.centerCards]
          : ['villager', 'villager', 'villager']) as [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId],
        actions: { ...(curSecret.actions || {}) },
        votes: { ...(curSecret.votes || {}) },
      };

      const actionEntries = Object.entries(pendingActionsRef.current);
      const consumedIds: string[] = [];

      // Bot auto-voting once voting starts
      if (nextState.phase === 'voting' && !botVotedRef.current) {
        botVotedRef.current = true;
        for (const uid of nextState.playerOrder) {
          if (nextState.players[uid]?.isBot && !nextSecret.votes[uid]) {
            const others = nextState.playerOrder.filter((o) => o !== uid);
            const target = others[Math.floor(Math.random() * others.length)] ?? uid;
            nextSecret.votes[uid] = target;
            nextState.players[uid].voted = true;
            stateChanged = true;
            secretChanged = true;
          }
        }
      }

      for (const [aid, raw] of actionEntries) {
        if (processedIdsRef.current.has(aid)) continue;
        processedIdsRef.current.add(aid);
        consumedIds.push(aid);

        const p = raw as unknown as WerewolfActionPayload;
        if (!p || typeof p.uid !== 'string' || !nextState.players[p.uid]) continue;

        if (p.type === 'night_action' && nextState.phase === 'night') {
          nextSecret.actions[p.uid] = p.action;
          nextState.players[p.uid].nightReady = true;
          const prevPriv = hostPrivatesRef.current[p.uid];
          if (prevPriv) {
            privUpdates[p.uid] = { ...prevPriv, actionSubmitted: true };
          }
          secretChanged = true;
          stateChanged = true;
        } else if (p.type === 'claim') {
          nextState.players[p.uid].claimText = p.text;
          stateChanged = true;
        } else if (p.type === 'vote' && nextState.phase === 'voting') {
          if (p.targetId && nextState.players[p.targetId] && p.targetId !== p.uid) {
            nextSecret.votes[p.uid] = p.targetId;
            nextState.players[p.uid].voted = true;
            secretChanged = true;
            stateChanged = true;
          }
        } else if (p.type === 'advance_phase' && p.uid === room.meta.hostId) {
          if (nextState.phase === 'night') {
            nextState.phaseEndsAt = now - 1;
          } else if (nextState.phase === 'day') {
            nextState.phase = 'voting';
            nextState.phaseEndsAt = now + nextState.voteTimeSec * 1000;
            stateChanged = true;
          } else if (nextState.phase === 'voting') {
            nextState.phaseEndsAt = now - 1;
          }
        }
      }

      pruneProcessedIds(processedIdsRef.current, 200, 100);

      // Auto-skip / auto-vote players who stay offline continuously past grace
      for (const uid of nextState.playerOrder || []) {
        const pub = nextState.players[uid];
        if (!pub || pub.isBot) continue;
        const isOffline = roomPlayersRef.current?.[uid]?.online === false;
        const pastGrace = isPlayerOfflinePastGrace(
          offlineSinceRef.current,
          uid,
          isOffline,
          now
        );
        if (!pastGrace) continue;
        if (nextState.phase === 'night' && !pub.nightReady) {
          nextSecret.actions[uid] = { kind: 'none' };
          pub.nightReady = true;
          const prevPriv = hostPrivatesRef.current[uid];
          if (prevPriv) {
            privUpdates[uid] = { ...prevPriv, actionSubmitted: true };
          }
          secretChanged = true;
          stateChanged = true;
        } else if (nextState.phase === 'voting' && !pub.voted) {
          const others = nextState.playerOrder.filter((o) => o !== uid);
          const target = others[Math.floor(Math.random() * others.length)] ?? uid;
          nextSecret.votes[uid] = target;
          pub.voted = true;
          secretChanged = true;
          stateChanged = true;
        }
      }

      // Auto-advance Night -> Day once everyone is ready or timer expires
      if (nextState.phase === 'night') {
        const allReady = nextState.playerOrder.every((id) => nextState.players[id]?.nightReady);
        if (allReady || now >= nextState.phaseEndsAt) {
          const resolved = resolveNightPhase(nextState, nextSecret);
          for (const uid of nextState.playerOrder) {
            const basePriv = hostPrivatesRef.current[uid] ?? {
              initialRole: nextSecret.initialRoles[uid],
            };
            const res = resolved.privateResults[uid];
            privUpdates[uid] = {
              ...basePriv,
              actionSubmitted: true,
              ...(res
                ? {
                    nightResult: res.nightResult,
                    ...(res.seenRole !== undefined ? { seenRole: res.seenRole } : {}),
                  }
                : {}),
            };
          }
          nextState.phase = 'day';
          nextState.phaseEndsAt = now + nextState.discussionTimeSec * 1000;
          stateChanged = true;
        }
      } else if (nextState.phase === 'day' && now >= nextState.phaseEndsAt) {
        nextState.phase = 'voting';
        nextState.phaseEndsAt = now + nextState.voteTimeSec * 1000;
        stateChanged = true;
      } else if (nextState.phase === 'voting') {
        const allVoted = nextState.playerOrder.every((id) => nextState.players[id]?.voted);
        if (allVoted && !voteGraceArmedRef.current && nextState.phaseEndsAt - now > 3000) {
          voteGraceArmedRef.current = true;
          nextState.phaseEndsAt = now + 3000;
          stateChanged = true;
        }
        if (now >= nextState.phaseEndsAt) {
          const outcome = resolveWerewolfVotes(nextState, nextSecret);
          nextState.phase = 'finished';
          nextState.centerCards = outcome.finalCenter;
          nextState.eliminatedIds = outcome.eliminatedIds;
          nextState.winnerTeam = outcome.winnerTeam;
          nextState.winTitle = outcome.winTitle;
          nextState.winReason = outcome.winReason;
          nextState.nightEvents = outcome.nightEvents;
          for (const uid of nextState.playerOrder) {
            nextState.players[uid].initialRole = nextSecret.initialRoles[uid];
            nextState.players[uid].finalRole = outcome.finalRoles[uid];
            nextState.players[uid].votedForId = outcome.votes[uid] ?? null;
            nextState.players[uid].votesReceived = outcome.voteCounts[uid] ?? 0;
            nextState.players[uid].eliminated = outcome.eliminatedIds.includes(uid);
            nextState.players[uid].isWinner = outcome.winnerIds.includes(uid);
          }
          stateChanged = true;
          secretChanged = true;
        }
      }

      if (!stateChanged && !secretChanged && consumedIds.length === 0 && Object.keys(privUpdates).length === 0) {
        return;
      }

      hostBusyRef.current = true;
      const writes: Array<Promise<unknown>> = [];

      try {
        if (consumedIds.length > 0 && adapter.clearPrivateActions) {
          writes.push(adapter.clearPrivateActions(roomCode, consumedIds).catch(() => {}));
        }

        if (secretChanged || Object.keys(privUpdates).length > 0) {
          const cleanSecret = JSON.parse(JSON.stringify(nextSecret)) as WerewolfHostSecret;
          hostSecretRef.current = cleanSecret;
          for (const [uid, ps] of Object.entries(privUpdates)) {
            hostPrivatesRef.current[uid] = ps;
          }
          if (adapter.patchPrivateStates) {
            const patch: Record<string, Record<string, unknown>> = {
              [WEREWOLF_HOST_KEY]: cleanSecret as unknown as Record<string, unknown>,
            };
            for (const [uid, ps] of Object.entries(privUpdates)) {
              patch[uid] = JSON.parse(JSON.stringify(ps)) as Record<string, unknown>;
            }
            writes.push(adapter.patchPrivateStates(roomCode, patch).catch(() => {}));
          }
        }

        if (stateChanged) {
          nextState.updatedAt = now;
          const cleanState = JSON.parse(JSON.stringify(nextState)) as WerewolfGameState;
          latestStateRef.current = cleanState;
          writes.push(
            adapter.setGameState(roomCode, cleanState as unknown as Record<string, unknown>).catch(() => {})
          );

          if (cleanState.phase === 'finished' && !finishedHistoryRef.current) {
            finishedHistoryRef.current = true;
            const roomPatch: Record<string, unknown> = { 'meta/status': 'finished' };
            for (const uid of cleanState.playerOrder) {
              const won = Boolean(cleanState.players[uid]?.isWinner);
              roomPatch[`players/${uid}/score`] = won ? 100 : 0;
            }
            writes.push(adapter.patchRoom(roomCode, roomPatch).catch(() => {}));
            if (room.meta.historyId && adapter.updateHistory) {
              const scored = Object.values(roomPlayersRef.current || {}).map((p) => ({
                ...p,
                score: cleanState.players[p.id]?.isWinner ? 100 : 0,
              }));
              writes.push(
                adapter
                  .updateHistory(room.meta.historyId, {
                    status: 'finished',
                    endedAt: now,
                    updatedAt: now,
                    players: buildHistoryPlayersMap(scored),
                  })
                  .catch(() => {})
              );
            }
          }
        }
      } catch (err) {
        console.warn('Werewolf host write failed:', err);
        hostBusyRef.current = false;
        return;
      }

      void Promise.all(writes)
        .catch((err) => {
          console.warn('Werewolf host write rejected:', err);
        })
        .finally(() => {
          hostBusyRef.current = false;
        });
    }, 250);

    return () => window.clearInterval(timer);
  }, [isHost, phase, adapter, roomCode, room.meta.hostId, room.meta.historyId]);

  const rolePoolCounts = useMemo(() => {
    const map = new Map<WerewolfRoleId, number>();
    for (const r of gameState?.rolePool || []) {
      map.set(r, (map.get(r) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [gameState?.rolePool]);

  const remainingSec = gameState
    ? Math.max(0, Math.ceil((gameState.phaseEndsAt - nowTick) / 1000))
    : 0;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
  };

  const orderedOpponents = useMemo(() => {
    if (!gameState) return [];
    const order = gameState.playerOrder || [];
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
      <div className="rounded-3xl border border-indigo-400/30 bg-slate-950/90 p-8 text-center text-sm font-bold text-indigo-100 shadow-xl">
        正在準備一夜終極狼人村莊...
      </div>
    );
  }

  const myRoleId = privateState?.initialRole;
  const myRoleMeta = myRoleId ? WEREWOLF_ROLES[myRoleId] : null;
  const myPublic = gameState.players[currentUserId];
  const nightReadyCount = gameState.playerOrder.filter((id) => gameState.players[id]?.nightReady).length;
  const votedCount = gameState.playerOrder.filter((id) => gameState.players[id]?.voted).length;
  const totalPlayers = gameState.playerOrder.length;
  const nightDone = myLocalNightDone || Boolean(myPublic?.nightReady) || Boolean(privateState?.actionSubmitted);
  const canDoNightAction =
    !readOnly &&
    phase === 'night' &&
    !nightDone &&
    myRoleMeta &&
    (myRoleMeta.actionType === 'seer' ||
      myRoleMeta.actionType === 'robber' ||
      myRoleMeta.actionType === 'troublemaker' ||
      myRoleMeta.actionType === 'drunk' ||
      (myRoleMeta.actionType === 'wolf' && Boolean(privateState?.isLoneWolf)));

  const handleConfirmNightAction = (skip = false) => {
    if (!myRoleMeta || readOnly) return;
    let action: WerewolfNightAction = { kind: 'none' };
    if (!skip) {
      if (myRoleMeta.actionType === 'wolf' && privateState?.isLoneWolf && selectedCenters.length === 1) {
        action = { kind: 'wolf_peek_center', centerIdx: selectedCenters[0] };
      } else if (myRoleMeta.actionType === 'seer') {
        if (seerMode === 'player' && selectedPlayers.length === 1) {
          action = { kind: 'seer_player', targetPlayerId: selectedPlayers[0] };
        } else if (seerMode === 'center' && selectedCenters.length === 2) {
          action = {
            kind: 'seer_center',
            centerIdx: selectedCenters[0],
            secondCenterIdx: selectedCenters[1],
          };
        }
      } else if (myRoleMeta.actionType === 'robber' && selectedPlayers.length === 1) {
        action = { kind: 'robber_swap', targetPlayerId: selectedPlayers[0] };
      } else if (myRoleMeta.actionType === 'troublemaker' && selectedPlayers.length === 2) {
        action = {
          kind: 'troublemaker_swap',
          targetPlayerId: selectedPlayers[0],
          secondPlayerId: selectedPlayers[1],
        };
      } else if (myRoleMeta.actionType === 'drunk' && selectedCenters.length === 1) {
        action = { kind: 'drunk_swap', centerIdx: selectedCenters[0] };
      }
    }
    sfx.submit();
    setMyLocalNightDone(true);
    sendAction({ type: 'night_action', action }, () => {
      setMyLocalNightDone(false);
    });
  };

  const canSubmitNightAction = (() => {
    if (!myRoleMeta) return false;
    if (myRoleMeta.actionType === 'wolf' && privateState?.isLoneWolf) return selectedCenters.length === 1;
    if (myRoleMeta.actionType === 'seer') {
      return seerMode === 'player' ? selectedPlayers.length === 1 : selectedCenters.length === 2;
    }
    if (myRoleMeta.actionType === 'robber') return selectedPlayers.length === 1;
    if (myRoleMeta.actionType === 'troublemaker') return selectedPlayers.length === 2;
    if (myRoleMeta.actionType === 'drunk') return selectedCenters.length === 1;
    return false;
  })();

  const toggleSelectPlayer = (pid: string, maxPick: number) => {
    sfx.click();
    setSelectedPlayers((prev) => {
      if (prev.includes(pid)) return prev.filter((id) => id !== pid);
      if (prev.length >= maxPick) return [...prev.slice(prev.length - maxPick + 1), pid];
      return [...prev, pid];
    });
  };

  const toggleSelectCenter = (idx: number, maxPick: number) => {
    sfx.click();
    setSelectedCenters((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= maxPick) return [...prev.slice(prev.length - maxPick + 1), idx];
      return [...prev, idx];
    });
  };

  const handleReturnToWaiting = async () => {
    if (!isHost) return;
    if (adapter.clearRoomPrivateData) {
      await adapter.clearRoomPrivateData(roomCode).catch(() => {});
    }
    await adapter.patchRoom(roomCode, {
      'meta/status': 'waiting',
      'meta/historyId': null,
      state: null,
      ...buildGameFeedClearPatch(room.feed),
      ...buildReturnToWaitingPlayersPatch(room, adapter.getServerNow()),
      actions: null,
    });
  };

  const handleVote = (targetId: string) => {
    if (readOnly || phase !== 'voting' || targetId === currentUserId) return;
    sfx.click();
    const prevVote = myLocalVote;
    setMyLocalVote(targetId);
    sendAction({ type: 'vote', targetId }, () => {
      setMyLocalVote(prevVote);
    });
  };

  const isNightBg = phase === 'night';
  const phasePillText =
    phase === 'night'
      ? '夜晚行動'
      : phase === 'day'
        ? '白天討論'
        : phase === 'voting'
          ? '投票處決'
          : '結算揭曉';

  return (
    <div className="space-y-2 pb-24 sm:pb-6">
      {/* Unified Slim Single-Line Top HUD */}
      <GameHudBar
        leftPill={
          <>
            {phase === 'night' && <Moon className="h-3.5 w-3.5" />}
            {phase === 'day' && <Sun className="h-3.5 w-3.5" />}
            {phase === 'voting' && <Vote className="h-3.5 w-3.5" />}
            {phase === 'finished' && <Trophy className="h-3.5 w-3.5" />}
            <span>{phasePillText}</span>
          </>
        }
        leftTone="dark"
        centerText={readOnly ? '觀察者模式' : '一夜終極狼人'}
        timerDisplay={phase !== 'finished' ? formatTimer(remainingSec) : undefined}
        timerUrgent={phase !== 'finished' && remainingSec <= 10}
        actions={[
          {
            key: 'deck',
            label: '牌組',
            title: '查看本局牌組',
            icon: <Layers className="h-4 w-4" />,
            onClick: () => {
              sfx.click();
              setActiveSheet('deck');
            },
          },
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
          ...(!readOnly
            ? [
                {
                  key: 'leave',
                  label: '離開',
                  title: '離開房間',
                  icon: <LogOut className="h-4 w-4" />,
                  tone: 'danger' as const,
                  onClick: onBackToLobby,
                },
              ]
            : []),
        ]}
      />

      {actionError && (
        <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[13px] font-bold text-rose-700 shadow-xs">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* ========== ACTIVE VELVET TABLETOP ========== */}
      {phase !== 'finished' && (() => {
        const canPickPlayersOnTable = Boolean(
          canDoNightAction &&
            myRoleMeta &&
            (myRoleMeta.actionType === 'robber' ||
              myRoleMeta.actionType === 'troublemaker' ||
              (myRoleMeta.actionType === 'seer' && seerMode === 'player'))
        );
        const canPickCenterOnTable = Boolean(
          canDoNightAction &&
            myRoleMeta &&
            (myRoleMeta.actionType === 'drunk' ||
              (myRoleMeta.actionType === 'wolf' && Boolean(privateState?.isLoneWolf)) ||
              (myRoleMeta.actionType === 'seer' && seerMode === 'center'))
        );
        const playerMaxPick = myRoleMeta?.actionType === 'troublemaker' ? 2 : 1;
        const centerMaxPick = myRoleMeta?.actionType === 'seer' ? 2 : 1;

        return (
          <div
            className={`relative overflow-hidden rounded-[28px] border-2 px-2.5 py-3 text-white shadow-xl transition-colors duration-500 sm:px-5 sm:py-4 ${
              isNightBg
                ? 'table-felt-werewolf border-amber-500/50'
                : 'table-felt-werewolf-dawn border-amber-300/65'
            }`}
          >
            <div className="table-grain-overlay pointer-events-none absolute inset-0" />
            <div className="table-vignette-overlay pointer-events-none absolute inset-0" />
            {isNightBg && (
              <div className="tabletop-candle-glow pointer-events-none absolute left-1/2 top-[48%] h-56 w-56 rounded-full bg-amber-300/20 blur-2xl" />
            )}

            {/* Opponent Seats Grid (Mobile 2-col) / Arc (Desktop) */}
            <div className="relative z-10 grid grid-cols-2 gap-2.5 pt-2 sm:block sm:min-h-[210px]">
              {orderedOpponents.map((opp, idx) => {
                const seat = opponentSeats[idx] || { x: 50, y: 20, side: 'top' };
                const isPickedForNight =
                  canPickPlayersOnTable && selectedPlayers.includes(opp.id);
                const isVotedByMe =
                  !readOnly && phase === 'voting' && myLocalVote === opp.id;
                const canVoteThis = !readOnly && phase === 'voting';
                const clickable = canPickPlayersOnTable || canVoteThis;

                const badgeTone = isVotedByMe
                  ? 'bg-rose-600 text-white'
                  : isPickedForNight
                    ? 'bg-amber-300 text-slate-950'
                    : phase === 'night'
                      ? opp.nightReady
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-700 text-white/90'
                      : phase === 'voting'
                        ? opp.voted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-700 text-white/90'
                        : 'bg-amber-400/90 text-slate-950';

                const badgeLabel = isVotedByMe
                  ? '已投'
                  : isPickedForNight
                    ? '已選'
                    : phase === 'night'
                      ? opp.nightReady
                        ? '已定'
                        : '思考'
                      : phase === 'voting'
                        ? opp.voted
                          ? '已投'
                          : '思考'
                        : '討論';

                const badgeIcon =
                  isVotedByMe || isPickedForNight ? (
                    <Target className="h-3 w-3" />
                  ) : (phase === 'night' && opp.nightReady) ||
                    (phase === 'voting' && opp.voted) ? (
                    <Check className="h-3 w-3" />
                  ) : phase === 'day' ? (
                    <Sun className="h-3 w-3" />
                  ) : (
                    <Clock className="h-3 w-3" />
                  );

                return (
                  <div
                    key={opp.id}
                    style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                    className="flex flex-col items-stretch sm:absolute sm:w-[196px] sm:-translate-x-1/2 sm:-translate-y-1/2"
                  >
                    {opp.claimText && phase !== 'night' && (
                      <div className="mb-1 self-center max-w-[160px] truncate rounded-full border border-amber-200/50 bg-slate-950/85 px-2.5 py-0.5 text-xs font-black text-amber-100 shadow-md">
                        {opp.claimText}
                      </div>
                    )}

                    <motion.button
                      type="button"
                      disabled={!clickable}
                      whileTap={clickable ? { scale: 0.96 } : undefined}
                      onClick={() => {
                        if (!clickable) return;
                        if (canPickPlayersOnTable) {
                          sfx.click();
                          toggleSelectPlayer(opp.id, playerMaxPick);
                        } else if (canVoteThis) {
                          handleVote(opp.id);
                        }
                      }}
                      className={`card-physical relative flex w-full items-center gap-2 rounded-2xl border p-2.5 text-left backdrop-blur-xs transition ${
                        isVotedByMe
                          ? 'scale-[1.03] border-rose-400 bg-rose-600/35 ring-2 ring-rose-400/80'
                          : isPickedForNight
                            ? 'scale-[1.03] border-amber-300 bg-amber-500/30 ring-2 ring-amber-300/80'
                            : clickable
                              ? 'tabletop-target-pulse cursor-pointer border-amber-300/80 bg-slate-900/72 hover:scale-[1.03]'
                              : 'border-amber-200/20 bg-slate-950/60'
                      }`}
                    >
                      <span
                        className={`absolute -top-2.5 right-2 inline-flex items-center gap-0.5 rounded-full border border-white/25 px-2 py-0.5 text-xs font-black leading-none shadow ${badgeTone}`}
                      >
                        {badgeIcon}
                        <span>{badgeLabel}</span>
                      </span>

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
                        <div className="mt-0.5 text-xs font-semibold text-white/75">
                          {clickable
                            ? canVoteThis
                              ? '點擊投票'
                              : '點擊選擇'
                            : '未知身分'}
                        </div>
                      </div>
                    </motion.button>
                  </div>
                );
              })}
            </div>

            {/* Center 3 Face-Down Role Cards */}
            <div className="wood-rim relative z-20 mx-auto mt-3 max-w-lg rounded-2xl border border-amber-300/30 bg-black/35 p-3 text-center">
              <div className="mb-2 text-[13px] font-bold text-amber-200">
                {canPickCenterOnTable
                  ? `中央底牌（點選 ${centerMaxPick} 張）`
                  : '中央底牌（3 張未發出）'}
              </div>
              <div className="flex items-center justify-center gap-3">
                {[0, 1, 2].map((idx) => {
                  const picked = canPickCenterOnTable && selectedCenters.includes(idx);
                  return (
                    <motion.button
                      key={idx}
                      type="button"
                      disabled={!canPickCenterOnTable}
                      whileHover={canPickCenterOnTable ? { y: -5, scale: 1.04 } : undefined}
                      whileTap={canPickCenterOnTable ? { scale: 0.94 } : undefined}
                      onClick={() => {
                        if (!canPickCenterOnTable) return;
                        sfx.click();
                        toggleSelectCenter(idx, centerMaxPick);
                      }}
                      className={`card-physical relative flex h-[78px] w-[58px] flex-col items-center justify-center gap-1 rounded-xl border-2 transition sm:h-[84px] sm:w-[62px] ${
                        picked
                          ? 'border-amber-300 bg-gradient-to-br from-amber-500/80 to-indigo-900 text-amber-100 ring-2 ring-amber-300/80'
                          : canPickCenterOnTable
                            ? 'tabletop-target-pulse card-back-lacquer cursor-pointer border-amber-300/80 text-amber-200'
                            : 'card-back-lacquer cursor-default border-amber-300/35 text-amber-200/70'
                      }`}
                    >
                      {picked ? (
                        <Sparkles className="h-5 w-5" />
                      ) : (
                        <HelpCircle className="h-5 w-5" />
                      )}
                      <span className="text-xs font-black leading-none">
                        牌 {idx + 1}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Central Phase Action Panel */}
            <div className="wood-rim relative z-20 mx-auto mt-2.5 max-w-lg rounded-2xl border border-amber-300/40 bg-slate-950/82 px-3.5 py-2.5 text-center backdrop-blur-xs">
              {phase === 'night' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-[13.5px] font-black">
                    <span className="text-amber-100">
                      {canDoNightAction
                        ? canPickPlayersOnTable
                          ? `點選 ${playerMaxPick} 位玩家（${selectedPlayers.length}/${playerMaxPick}）`
                          : `點選 ${centerMaxPick} 張中央底牌（${selectedCenters.length}/${centerMaxPick}）`
                        : readOnly
                          ? '夜晚進行中，玩家秘密行動中'
                          : nightDone
                            ? '已完成夜晚準備，等待天亮'
                            : '確認身分後按下準備天亮'}
                    </span>
                    <span className="rounded-full bg-indigo-500/35 px-2 py-0.5 text-xs text-indigo-100 tabular-nums">
                      {nightReadyCount}/{totalPlayers}
                    </span>
                  </div>

                  {canDoNightAction && myRoleMeta?.actionType === 'seer' && (
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          setSeerMode('player');
                          setSelectedCenters([]);
                        }}
                        className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[13px] font-black transition ${
                          seerMode === 'player'
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : 'border-white/20 bg-white/10 text-white/85'
                        }`}
                      >
                        查 1 位玩家
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          setSeerMode('center');
                          setSelectedPlayers([]);
                        }}
                        className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[13px] font-black transition ${
                          seerMode === 'center'
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : 'border-white/20 bg-white/10 text-white/85'
                        }`}
                      >
                        查 2 張底牌
                      </button>
                    </div>
                  )}

                  {canDoNightAction && (
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        disabled={!canSubmitNightAction}
                        onClick={() => handleConfirmNightAction(false)}
                        className="cursor-pointer rounded-xl bg-amber-400 px-5 py-2 text-[14px] font-black text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        確認執行能力
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmNightAction(true)}
                        className="cursor-pointer rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-[14px] font-bold text-white hover:bg-white/20"
                      >
                        跳過
                      </button>
                    </div>
                  )}

                  {!readOnly && !nightDone && !canDoNightAction && (
                    <button
                      type="button"
                      onClick={() => handleConfirmNightAction(true)}
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2 text-[14px] font-black text-slate-950 shadow-sm transition hover:bg-amber-300"
                    >
                      <CheckCircle2 className="h-4 w-4" /> 確認身分・準備天亮
                    </button>
                  )}

                  {isHost && (
                    <div>
                      <button
                        type="button"
                        onClick={() => sendAction({ type: 'advance_phase' })}
                        className="cursor-pointer rounded-full border border-indigo-300/40 bg-indigo-500/30 px-3.5 py-1 text-xs font-black text-indigo-100 hover:bg-indigo-500/45"
                      >
                        提前進入白天
                      </button>
                    </div>
                  )}
                </div>
              )}

              {phase === 'day' && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 text-[14px] font-bold">
                  <span className="text-amber-200">
                    天亮了，在聊天室討論誰是狼人
                  </span>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => sendAction({ type: 'advance_phase' })}
                      className="cursor-pointer rounded-xl bg-rose-600 px-4 py-1.5 text-[13.5px] font-black text-white shadow-sm hover:bg-rose-500"
                    >
                      結束討論・開始投票
                    </button>
                  )}
                </div>
              )}

              {phase === 'voting' && (
                <div className="flex flex-wrap items-center justify-center gap-2 text-[13.5px] font-bold">
                  <span className="text-rose-100">
                    {readOnly
                      ? votedCount >= totalPlayers
                        ? `全員已投票，倒數 ${remainingSec} 秒開票`
                        : `投票進行中（${votedCount}/${totalPlayers}）`
                      : myLocalVote
                        ? votedCount >= totalPlayers
                          ? `已投「${gameState.players[myLocalVote]?.name ?? ''}」，點擊他人可改票（${remainingSec}s）`
                          : `已投「${gameState.players[myLocalVote]?.name ?? ''}」（可改票）${votedCount}/${totalPlayers}`
                        : `點擊牌桌上你懷疑的玩家投票（${votedCount}/${totalPlayers}）`}
                  </span>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => sendAction({ type: 'advance_phase' })}
                      className="cursor-pointer rounded-full border border-rose-300/40 bg-rose-600/70 px-3.5 py-1 text-xs font-black text-white hover:bg-rose-500"
                    >
                      立即開票
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Parchment Hold-to-Peek Secret Role Card */}
            <div className="wood-rim relative z-10 mt-2.5 rounded-2xl border border-amber-200/35 bg-[#f5efe2] p-2.5 text-stone-900">
              {myRoleMeta ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <HoldToPeekButton
                      revealed={revealSecret}
                      onChange={(show) => setRevealSecret(show)}
                      hiddenLabel={readOnly ? '點一下查看該玩家身分' : '點一下查看身分'}
                      revealedContent={
                        <span className="inline-flex items-center gap-1.5">
                          {renderWerewolfRoleIcon(myRoleMeta.id, 'h-4 w-4')}
                          <span>
                            {myRoleMeta.name}（{myRoleMeta.teamLabel}）
                          </span>
                        </span>
                      }
                      revealedClassName="bg-violet-800 border-violet-950 text-white"
                    />
                    {myPublic?.claimText && (
                      <span className="max-w-[160px] truncate rounded-full bg-stone-200 px-2.5 py-1 text-xs font-black text-stone-800">
                        宣告：{myPublic.claimText}
                      </span>
                    )}
                  </div>
                  {revealSecret && (
                    <div className="space-y-1.5 rounded-xl border border-stone-300/80 bg-white px-3 py-2 text-[13px] font-semibold text-stone-700">
                      <p>{myRoleMeta.shortDesc}</p>
                      {privateState?.nightResult && (
                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1 font-black text-amber-950">
                          <Eye className="h-3.5 w-3.5 shrink-0" />
                          <span>夜晚情報：{privateState.nightResult}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-2.5 text-center text-[13px] font-bold text-stone-500">
                  正在發放秘密身分牌...
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ========== FINISHED RESULTS ========== */}
      {phase === 'finished' && (
        <div className="space-y-4 rounded-3xl border border-amber-300/50 bg-slate-950 p-4 text-white shadow-xl sm:p-6">
          <div className="rounded-2xl border border-amber-300/45 bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-amber-500/20 p-4 text-center">
            <div className="text-xl font-black text-amber-200">{gameState.winTitle}</div>
            <p className="mt-1 text-[13.5px] font-bold text-white/85">{gameState.winReason}</p>
          </div>

          {gameState.centerCards && (
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="mb-2 text-center text-xs font-bold text-white/65">
                中央底牌（最終狀態）
              </div>
              <div className="grid grid-cols-3 gap-2">
                {gameState.centerCards.map((rid, idx) => {
                  const r = WEREWOLF_ROLES[rid];
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 ${r.accentBg} ${r.accentBorder}`}
                    >
                      {renderWerewolfRoleIcon(rid, 'h-5 w-5 text-white')}
                      <span className={`text-[13px] font-black ${r.accentText}`}>{r.name}</span>
                      <span className="text-xs text-white/65">中央 {idx + 1}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {gameState.playerOrder.map((pid) => {
              const pl = gameState.players[pid];
              const initMeta = pl.initialRole ? WEREWOLF_ROLES[pl.initialRole] : null;
              const finalMeta = pl.finalRole ? WEREWOLF_ROLES[pl.finalRole] : null;
              const swapped = pl.initialRole !== pl.finalRole;
              const targetName = pl.votedForId ? gameState.players[pl.votedForId]?.name : null;
              return (
                <div
                  key={pid}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-3 ${
                    pl.isWinner
                      ? 'border-amber-300/60 bg-amber-400/15'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="h-9 w-9 shrink-0">
                      <CrewmateBody color={pl.color} hat={pl.hat} seed={pl.id} compact />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[14px] font-black">
                        <span className="truncate">{pl.name}</span>
                        {pl.isWinner && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-xs font-black leading-none text-slate-950">
                            <Crown className="h-3 w-3" />勝
                          </span>
                        )}
                        {pl.eliminated && (
                          <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-xs font-black leading-none text-white">
                            出局 {pl.votesReceived ?? 0}票
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1 text-xs font-bold">
                        {initMeta && (
                          <span className="inline-flex items-center gap-1 text-white/80">
                            {renderWerewolfRoleIcon(initMeta.id, 'h-3.5 w-3.5')}
                            {initMeta.name}
                          </span>
                        )}
                        {swapped && finalMeta && (
                          <>
                            <span className="text-amber-300">→</span>
                            <span className="inline-flex items-center gap-1 text-amber-200">
                              {renderWerewolfRoleIcon(finalMeta.id, 'h-3.5 w-3.5')}
                              {finalMeta.name}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  {targetName && (
                    <span className="shrink-0 rounded-full bg-black/40 px-2.5 py-1 text-xs font-bold text-white/75">
                      投 {targetName}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {gameState.nightEvents && gameState.nightEvents.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="mb-1.5 text-[13px] font-black text-indigo-200">夜晚行動回顧</div>
              <div className="space-y-1.5 text-[13px] text-white/85">
                {gameState.nightEvents.map((ev, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="mt-0.5 shrink-0 text-amber-300">
                      {renderWerewolfRoleIcon(ev.role, 'h-4 w-4')}
                    </span>
                    <span>
                      <strong className="text-white">{ev.actorName}</strong>：{ev.summary}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3 pt-1">
            {!isHost && !readOnly && (
              <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl border border-amber-400/45 bg-amber-500/15 px-4 py-3 text-center text-[13.5px] font-bold text-amber-100 shadow-sm">
                <span className="inline-block h-2 w-2 shrink-0 animate-ping rounded-full bg-amber-400" />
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
                      className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-[14.5px] font-black text-slate-950 shadow-lg transition hover:bg-amber-300 active:scale-95"
                    >
                      <RotateCcw className="h-4 w-4" /> 再來一局
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void (onReturnToWaiting ? onReturnToWaiting() : handleReturnToWaiting())}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-3 text-[14px] font-bold text-white transition hover:bg-white/20"
                  >
                    回到等待室調整設定
                  </button>
                </>
              )}
              {!isHost && !readOnly && onReturnToRoom && (
                <button
                  type="button"
                  onClick={onReturnToRoom}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-3 text-[14px] font-bold text-white transition hover:bg-white/20"
                >
                  <ArrowLeft className="h-4 w-4" /> 回到房間
                </button>
              )}
              {!readOnly && (
                <button
                  type="button"
                  onClick={onBackToLobby}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-white/20 bg-black/30 px-5 py-3 text-[14px] font-bold text-white/85 transition hover:bg-white/15"
                >
                  <LogOut className="h-4 w-4" /> 離開房間
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Unified Bottom Dock (Chat / Deck / Claim collapsed by default!) */}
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
            key: 'deck',
            label: '牌組',
            icon: <Layers className="h-4 w-4" />,
            active: activeSheet === 'deck',
            onClick: () => {
              sfx.click();
              setActiveSheet('deck');
            },
          },
          {
            key: 'claim',
            label: '宣告',
            icon: <Megaphone className="h-4 w-4" />,
            active: activeSheet === 'claim',
            onClick: () => {
              sfx.click();
              setActiveSheet('claim');
            },
          },
        ]}
      />

      {/* Shared Sheets */}
      <TabletopSheet
        open={activeSheet === 'chat'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <MessageCircle className="h-4 w-4" />
            <span>即時聊天室（本局討論）</span>
          </>
        }
        accentClass="bg-indigo-950 text-amber-200"
      >
        <InGameChatSheetBody
          chat={chat}
          currentUserId={currentUserId}
          readOnly={readOnly}
        />
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'deck'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <Layers className="h-4 w-4" />
            <span>本局牌組（含 3 張中央底牌）</span>
          </>
        }
        accentClass="bg-indigo-950 text-white"
      >
        <div className="grid grid-cols-2 gap-2">
          {rolePoolCounts.map(([rid, count]) => {
            const r = WEREWOLF_ROLES[rid];
            return (
              <div
                key={rid}
                className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-[14px] font-black text-stone-900"
              >
                <span className="inline-flex items-center gap-2">
                  <span className="text-indigo-900">
                    {renderWerewolfRoleIcon(rid, 'h-4.5 w-4.5')}
                  </span>
                  <span>{r.name}</span>
                </span>
                <span className="font-mono text-amber-700 tabular-nums">×{count}</span>
              </div>
            );
          })}
        </div>
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'claim'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <Megaphone className="h-4 w-4" />
            <span>身分宣告氣泡</span>
          </>
        }
        accentClass="bg-indigo-950 text-amber-200"
      >
        {!readOnly && phase !== 'night' ? (
          <div className="grid grid-cols-2 gap-2.5">
            {WEREWOLF_CLAIM_PRESETS.map((txt) => (
              <button
                key={txt}
                type="button"
                onClick={() => {
                  sfx.click();
                  sendAction({ type: 'claim', text: txt });
                  setActiveSheet(null);
                }}
                className="cursor-pointer rounded-xl border border-stone-200 bg-stone-50 px-3 py-3 text-[14px] font-black text-stone-900 transition hover:border-amber-400 hover:bg-amber-50 active:scale-95"
              >
                {txt}
              </button>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-[13.5px] font-bold text-stone-400">
            {readOnly
              ? '觀察者模式下僅供觀看牌桌狀態'
              : '天亮討論階段即可使用快速宣告氣泡'}
          </div>
        )}
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'rules'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <BookOpen className="h-4 w-4" />
            <span>一夜終極狼人・規則速查</span>
          </>
        }
        accentClass="bg-indigo-950 text-white"
      >
        <div className="space-y-3.5 text-[13.5px] leading-relaxed text-stone-700">
          <p className="font-bold text-stone-600">
            只有一個夜晚，隔天討論一次並同時投票；小心你的身分可能已被悄悄對調。
          </p>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 font-bold text-amber-950">
            <div className="mb-1 font-black">勝負判定（依「最終身分」計算）</div>
            <ul className="list-disc space-y-0.5 pl-4 text-[13px]">
              <li><strong>村民勝</strong>：至少 1 位狼人出局（場上無狼則無人或爪牙出局算村民勝）。</li>
              <li><strong>狼人勝</strong>：有狼人在場且無人出局，或出局的不是狼人。</li>
              <li><strong>皮匠勝</strong>：皮匠被處決即獲勝。</li>
              <li><strong>平票</strong>：最高票 ≥ 2 票者全部出局；全 1 票則無人出局。</li>
            </ul>
          </div>
          <div className="space-y-1.5">
            <div className="font-black text-stone-900">夜晚行動順序</div>
            {Object.values(WEREWOLF_ROLES)
              .sort((a, b) => (a.nightOrder ?? 99) - (b.nightOrder ?? 99))
              .map((r) => (
                <div
                  key={r.id}
                  className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2"
                >
                  <span className="mt-0.5 text-indigo-900">
                    {renderWerewolfRoleIcon(r.id, 'h-4.5 w-4.5')}
                  </span>
                  <div>
                    <span className="text-[14px] font-black text-stone-900">{r.name}</span>
                    <span className="ml-1.5 text-xs font-bold text-stone-500">
                      {r.nightOrder ? `順位 ${r.nightOrder}` : '不醒來'}
                    </span>
                    <p className="text-[13px] text-stone-600">{r.shortDesc}</p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </TabletopSheet>
    </div>
  );
};
