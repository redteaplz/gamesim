import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  MessageSquareQuote,
  Moon,
  RotateCcw,
  Sun,
  Timer,
  Trophy,
  Vote,
} from 'lucide-react';
import { CrewmateBody } from '../../components/CrewmateAvatar';
import { buildHistoryPlayersMap } from '../../platform/gameHistory';
import { buildGameFeedClearPatch, buildReturnToWaitingPlayersPatch } from '../../platform/plazaRewards';
import type { RoomAdapter, RoomData } from '../../platform/types';
import { generateId, sfx } from '../../platform/utils';
import { RuleGuideButton, RuleGuideModal } from '../card-core/RuleGuideModal';
import { InGameChatPanel } from '../card-core/InGameChatPanel';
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

export const OneNightWerewolfView: React.FC<OneNightWerewolfViewProps> = ({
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
  const [revealSecret, setRevealSecret] = useState(true);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [claimPanelOpen, setClaimPanelOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => adapter.getServerNow());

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

  return (
    <div
      className={`space-y-3 rounded-3xl border p-3.5 shadow-2xl transition-colors duration-500 sm:p-5 ${
        isNightBg
          ? 'border-indigo-400/35 bg-gradient-to-b from-[#0b1026] via-[#13193b] to-[#1e1b4b] text-indigo-50'
          : phase === 'finished'
            ? 'border-amber-400/45 bg-gradient-to-b from-[#1c1917] via-[#292524] to-[#1c1917] text-amber-50'
            : 'border-amber-300/40 bg-gradient-to-b from-[#1e293b] via-[#1e293b] to-[#0f172a] text-slate-50'
      }`}
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-black">
            {phase === 'night' && (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-300" /> 夜晚行動
              </>
            )}
            {phase === 'day' && (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-300" /> 白天討論
              </>
            )}
            {phase === 'voting' && (
              <>
                <Vote className="h-3.5 w-3.5 text-rose-300" /> 投票處決
              </>
            )}
            {phase === 'finished' && (
              <>
                <Trophy className="h-3.5 w-3.5 text-yellow-300" /> 結算揭曉
              </>
            )}
          </span>
          <span className="rounded-full bg-indigo-500/25 px-2 py-0.5 text-[10px] font-black text-indigo-200">
            一夜終極狼人 BETA
          </span>
          {readOnly && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
              <Eye className="h-3 w-3" /> 觀察者模式
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {phase !== 'finished' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/35 px-3 py-1 font-mono text-xs font-black text-amber-300">
              <Timer className="h-3.5 w-3.5" />
              {formatTimer(remainingSec)}
            </span>
          )}
          <RuleGuideButton onClick={() => setRulesOpen(true)} />
          {!readOnly && (
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90 hover:bg-white/20"
            >
              <LogOut className="h-3 w-3" /> 離開
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-2 text-center text-xs font-bold text-rose-100 shadow-xs">
          ⚠️ {actionError}
        </div>
      )}

      {/* Role pool public reference strip */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-[10px] font-bold">
        <span className="text-white/60">本局牌組（含 3 張中央底牌）：</span>
        {rolePoolCounts.map(([rid, count]) => {
          const r = WEREWOLF_ROLES[rid];
          return (
            <span
              key={rid}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-white/95"
            >
              <span>{r.emoji}</span>
              <span>{r.name}</span>
              {count > 1 && <span className="text-amber-300">×{count}</span>}
            </span>
          );
        })}
      </div>

      {/* ========== ACTIVE TABLETOP BOARD (matching Time Bomb / Night of the Ninja) ========== */}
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
          <div className="space-y-2.5">
            {/* Main Moonlit Village Felt Tabletop */}
            <div className="relative min-h-[370px] overflow-hidden rounded-[32px] border-4 border-amber-500/65 bg-radial from-[#26235c] via-[#141436] to-[#08091a] px-3 py-4 text-white shadow-xl sm:min-h-[410px] sm:px-6">
              {/* Ambient moonlight & tabletop compass rings */}
              <div className="pointer-events-none absolute left-1/2 top-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-300/12 blur-2xl" />
              <div className="pointer-events-none absolute inset-5 rounded-full border border-amber-300/15" />
              <div className="pointer-events-none absolute inset-12 rounded-full border border-dashed border-indigo-200/12" />

              {/* Opponent Seats Arc */}
              <div className="relative z-10 flex min-h-[155px] flex-wrap items-start justify-center gap-2.5 sm:block sm:min-h-[215px]">
                {orderedOpponents.map((opp, idx) => {
                  const seat = opponentSeats[idx] || { x: 50, y: 20, side: 'top' };
                  const isPickedForNight = canPickPlayersOnTable && selectedPlayers.includes(opp.id);
                  const isVotedByMe = !readOnly && phase === 'voting' && myLocalVote === opp.id;
                  const canVoteThis = !readOnly && phase === 'voting';
                  const clickable = canPickPlayersOnTable || canVoteThis;

                  return (
                    <div
                      key={opp.id}
                      style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                      className="flex flex-col items-center sm:absolute sm:-translate-x-1/2 sm:-translate-y-1/2"
                    >
                      {/* Claim speech bubble above seat */}
                      {opp.claimText && phase !== 'night' && (
                        <div className="mb-1 max-w-[138px] truncate rounded-full border border-indigo-300/50 bg-indigo-950/90 px-2.5 py-0.5 text-[9.5px] font-black text-indigo-100 shadow-md">
                          {opp.claimText}
                        </div>
                      )}

                      <motion.button
                        type="button"
                        disabled={!clickable}
                        whileTap={clickable ? { scale: 0.95 } : undefined}
                        onClick={() => {
                          if (!clickable) return;
                          if (canPickPlayersOnTable) {
                            sfx.click();
                            toggleSelectPlayer(opp.id, playerMaxPick);
                          } else if (canVoteThis) {
                            handleVote(opp.id);
                          }
                        }}
                        className={`relative flex items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 shadow-md backdrop-blur-xs transition ${
                          isVotedByMe
                            ? 'scale-105 border-rose-400 bg-rose-600/35 ring-2 ring-rose-400/80'
                            : isPickedForNight
                              ? 'scale-105 border-amber-300 bg-amber-500/30 ring-2 ring-amber-300/80'
                              : clickable
                                ? 'cursor-pointer border-amber-300/55 bg-slate-900/75 hover:scale-105 hover:bg-indigo-500/30'
                                : 'border-white/15 bg-slate-950/55'
                        }`}
                      >
                        <div className="-my-3 scale-[0.55]">
                          <CrewmateBody
                            color={opp.color}
                            hat={opp.hat}
                            seed={opp.id}
                            facing={seat.side === 'right' ? 'left' : 'right'}
                          />
                        </div>
                        <div className="pr-0.5 text-left">
                          <div className="flex items-center gap-1 text-[11px] font-black text-white">
                            <span className="max-w-[74px] truncate">{opp.name}</span>
                          </div>
                          <div className="text-[9.5px] font-bold">
                            {phase === 'night' && (
                              <span className={opp.nightReady ? 'text-emerald-300' : 'text-white/45'}>
                                {opp.nightReady ? '✓ 已就緒' : '🌙 行動中'}
                              </span>
                            )}
                            {phase === 'day' && (
                              <span className="text-amber-200/75">☀️ 討論中</span>
                            )}
                            {phase === 'voting' && (
                              <span
                                className={
                                  isVotedByMe
                                    ? 'text-rose-200'
                                    : opp.voted
                                      ? 'text-emerald-300'
                                      : 'text-white/50'
                                }
                              >
                                {isVotedByMe ? '🎯 已投他' : opp.voted ? '✓ 已投票' : '思考中'}
                              </span>
                            )}
                          </div>
                        </div>
                      </motion.button>
                    </div>
                  );
                })}
              </div>

              {/* Center of Table: 3 Center Cards + Status/Action Hub */}
              <div className="relative z-20 mx-auto mt-3 flex max-w-lg flex-col items-center gap-2.5 sm:mt-1">
                {/* 3 Center Face-Down Role Cards laid on the felt */}
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold tracking-wide text-amber-200/80">
                    {canPickCenterOnTable
                      ? `中央底牌（點選 ${centerMaxPick} 張）`
                      : '中央底牌（3 張未發出）'}
                  </span>
                  <div className="flex items-center justify-center gap-2.5">
                    {[0, 1, 2].map((idx) => {
                      const picked = canPickCenterOnTable && selectedCenters.includes(idx);
                      return (
                        <motion.button
                          key={idx}
                          type="button"
                          disabled={!canPickCenterOnTable}
                          whileHover={canPickCenterOnTable ? { y: -6, scale: 1.05 } : undefined}
                          whileTap={canPickCenterOnTable ? { scale: 0.94 } : undefined}
                          onClick={() => {
                            if (!canPickCenterOnTable) return;
                            sfx.click();
                            toggleSelectCenter(idx, centerMaxPick);
                          }}
                          className={`relative flex h-16 w-12 flex-col items-center justify-center rounded-xl border-2 shadow-lg transition sm:h-18 sm:w-13 ${
                            picked
                              ? 'border-amber-300 bg-gradient-to-br from-amber-500/80 to-indigo-900 ring-2 ring-amber-300/80'
                              : canPickCenterOnTable
                                ? 'cursor-pointer border-amber-300/75 bg-gradient-to-br from-indigo-800 via-slate-900 to-purple-950 hover:border-amber-200'
                                : 'cursor-default border-indigo-300/35 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 opacity-85'
                          }`}
                        >
                          <span className="text-lg leading-none">
                            {picked ? '✨' : '🂠'}
                          </span>
                          <span className="mt-1 text-[8.5px] font-black text-amber-100/90">
                            底牌 {idx + 1}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Central Phase Action Panel */}
                <div className="w-full rounded-2xl border border-amber-300/35 bg-slate-950/78 px-3.5 py-2.5 text-center shadow-lg backdrop-blur-xs">
                  {phase === 'night' && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-black">
                        <span className="text-indigo-100">
                          {canDoNightAction
                            ? canPickPlayersOnTable
                              ? `🌙 點選牌桌上的 ${playerMaxPick} 位玩家（已選 ${selectedPlayers.length}/${playerMaxPick}）`
                              : `🌙 點選中央的 ${centerMaxPick} 張底牌（已選 ${selectedCenters.length}/${centerMaxPick}）`
                            : readOnly
                              ? '🌙 夜晚進行中，玩家正在秘密行動...'
                              : nightDone
                                ? '✅ 你已完成夜晚準備，等待天亮...'
                                : '🌙 確認身分後即可按下準備天亮'}
                        </span>
                        <span className="rounded-full bg-indigo-500/30 px-2 py-0.5 text-[10.5px] text-indigo-100 tabular-nums">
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
                            className={`cursor-pointer rounded-xl border px-3 py-1 text-[11px] font-black transition ${
                              seerMode === 'player'
                                ? 'border-indigo-300 bg-indigo-500 text-white'
                                : 'border-white/15 bg-white/5 text-white/75'
                            }`}
                          >
                            查驗 1 位玩家
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setSeerMode('center');
                              setSelectedPlayers([]);
                            }}
                            className={`cursor-pointer rounded-xl border px-3 py-1 text-[11px] font-black transition ${
                              seerMode === 'center'
                                ? 'border-indigo-300 bg-indigo-500 text-white'
                                : 'border-white/15 bg-white/5 text-white/75'
                            }`}
                          >
                            查驗 2 張中央底牌
                          </button>
                        </div>
                      )}

                      {canDoNightAction && (
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            disabled={!canSubmitNightAction}
                            onClick={() => handleConfirmNightAction(false)}
                            className="cursor-pointer rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-black text-stone-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            確認執行能力
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmNightAction(true)}
                            className="cursor-pointer rounded-xl border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white/90 hover:bg-white/20"
                          >
                            跳過
                          </button>
                        </div>
                      )}

                      {!readOnly && !nightDone && !canDoNightAction && (
                        <button
                          type="button"
                          onClick={() => handleConfirmNightAction(true)}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-5 py-1.5 text-xs font-black text-stone-950 shadow-sm transition hover:bg-amber-300"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> 確認身分／準備天亮
                        </button>
                      )}

                      {isHost && (
                        <div className="pt-0.5">
                          <button
                            type="button"
                            onClick={() => sendAction({ type: 'advance_phase' })}
                            className="cursor-pointer rounded-full border border-indigo-300/40 bg-indigo-500/30 px-3 py-0.5 text-[10.5px] font-black text-indigo-100 hover:bg-indigo-500/45"
                          >
                            提前進入白天 ☀️
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {phase === 'day' && (
                    <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                      <span className="text-amber-200">
                        ☀️ 天亮了！請在聊天室討論誰是狼人
                      </span>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => sendAction({ type: 'advance_phase' })}
                          className="cursor-pointer rounded-xl bg-rose-500 px-3.5 py-1 text-[11px] font-black text-white shadow-sm hover:bg-rose-400"
                        >
                          結束討論，開始投票 🗳️
                        </button>
                      )}
                    </div>
                  )}

                  {phase === 'voting' && (
                    <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                      <span className="text-rose-100">
                        {readOnly
                          ? votedCount >= totalPlayers
                            ? `全員已投票！倒數 ${remainingSec} 秒開票`
                            : `投票進行中（${votedCount}/${totalPlayers} 已投票）`
                          : myLocalVote
                            ? votedCount >= totalPlayers
                              ? `已投「${gameState.players[myLocalVote]?.name ?? ''}」，點擊其他人可改票（${remainingSec}s 開票）`
                              : `已投「${gameState.players[myLocalVote]?.name ?? ''}」（可改票）— ${votedCount}/${totalPlayers}`
                            : `🗳️ 請點擊牌桌上你懷疑的玩家投票！（${votedCount}/${totalPlayers}）`}
                      </span>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => sendAction({ type: 'advance_phase' })}
                          className="cursor-pointer rounded-full border border-rose-300/40 bg-rose-500/40 px-3 py-0.5 text-[10.5px] font-black text-white hover:bg-rose-500/60"
                        >
                          立即開票
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Player Tray (Secret Role + Quick Claim Controls) */}
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[1.35fr_1fr]">
              {/* My Secret Initial Role Card */}
              <div
                className={`rounded-2xl border p-3 shadow-sm ${
                  myRoleMeta
                    ? `${myRoleMeta.accentBg} ${myRoleMeta.accentBorder}`
                    : 'border-white/15 bg-slate-900/80'
                }`}
              >
                {myRoleMeta ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{revealSecret ? myRoleMeta.emoji : '🂠'}</span>
                        <div>
                          <div className="text-[10px] font-bold text-white/70">
                            {readOnly
                              ? `「${myPublic?.name || '玩家'}」的初始秘密身分`
                              : '你的初始秘密身分'}
                          </div>
                          <div className={`text-sm font-black sm:text-base ${myRoleMeta.accentText}`}>
                            {revealSecret
                              ? `${myRoleMeta.name}（${myRoleMeta.teamLabel}）`
                              : '已遮蔽（避免旁人偷看）'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRevealSecret((v) => !v)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-black/50"
                      >
                        {revealSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {revealSecret ? '遮蔽' : '查看'}
                      </button>
                    </div>
                    {revealSecret && (
                      <>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-white/85">
                          {myRoleMeta.shortDesc}
                        </p>
                        {privateState?.nightResult && (
                          <div className="mt-1.5 rounded-xl border border-amber-300/40 bg-black/35 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-200">
                            🔎 夜晚情報：{privateState.nightResult}
                          </div>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <div className="py-3 text-center text-xs font-bold text-white/55">
                    正在發放秘密身分牌...
                  </div>
                )}
              </div>

              {/* Right Tray: One-Tap Claim Bubbles & My Status */}
              <div className="flex flex-col justify-center gap-2 rounded-2xl border border-white/15 bg-slate-950/75 p-3">
                <div className="flex items-center justify-between text-[11px] font-black text-indigo-200">
                  <span className="inline-flex items-center gap-1">
                    <MessageSquareQuote className="h-3.5 w-3.5 text-amber-300" />
                    我的宣告氣泡
                  </span>
                  {myPublic?.claimText && (
                    <span className="max-w-[140px] truncate rounded-full bg-indigo-500/30 px-2 py-0.5 text-[9.5px] text-indigo-100">
                      「{myPublic.claimText}」
                    </span>
                  )}
                </div>
                {!readOnly && phase !== 'night' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setClaimPanelOpen((v) => !v)}
                      className="cursor-pointer rounded-xl border border-indigo-300/40 bg-indigo-500/25 px-3 py-1.5 text-xs font-black text-indigo-100 hover:bg-indigo-500/40 md:hidden"
                    >
                      {claimPanelOpen ? '收起宣告選項' : '選擇身分宣告'}
                    </button>
                    <div
                      className={`${
                        claimPanelOpen ? 'flex' : 'hidden'
                      } flex-wrap gap-1.5 md:flex`}
                    >
                      {WEREWOLF_CLAIM_PRESETS.map((txt) => (
                        <button
                          key={txt}
                          type="button"
                          onClick={() => {
                            sfx.click();
                            sendAction({ type: 'claim', text: txt });
                            setClaimPanelOpen(false);
                          }}
                          className="cursor-pointer rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-white transition hover:bg-amber-400 hover:text-stone-950"
                        >
                          {txt}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center text-[11px] font-bold text-white/65">
                    {readOnly
                      ? '觀察者模式下僅供觀看牌桌狀態'
                      : nightDone
                        ? '✓ 已完成夜晚行動，天亮後即可宣稱身分'
                        : '天亮討論階段可使用快速宣告氣泡'}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* FINISHED RESULTS */}
      {phase === 'finished' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-300/50 bg-gradient-to-r from-amber-500/25 via-rose-500/20 to-amber-500/25 p-4 text-center">
            <div className="text-xl font-black text-amber-200">{gameState.winTitle}</div>
            <p className="mt-1 text-xs font-bold text-white/85">{gameState.winReason}</p>
          </div>

          {/* Center 3 cards */}
          {gameState.centerCards && (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <div className="mb-2 text-center text-[11px] font-bold text-white/65">
                中央底牌（最終狀態）
              </div>
              <div className="grid grid-cols-3 gap-2">
                {gameState.centerCards.map((rid, idx) => {
                  const r = WEREWOLF_ROLES[rid];
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col items-center rounded-xl border p-2 ${r.accentBg} ${r.accentBorder}`}
                    >
                      <span className="text-xl">{r.emoji}</span>
                      <span className={`text-[11px] font-black ${r.accentText}`}>{r.name}</span>
                      <span className="text-[9px] text-white/60">中央 {idx + 1}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Player reveals */}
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
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 ${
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
                      <div className="flex items-center gap-1.5 text-xs font-black">
                        <span className="truncate">{pl.name}</span>
                        {pl.isWinner && (
                          <span className="rounded-full bg-amber-400 px-1.5 py-[1px] text-[9px] font-black text-stone-950">
                            勝
                          </span>
                        )}
                        {pl.eliminated && (
                          <span className="rounded-full bg-rose-600 px-1.5 py-[1px] text-[9px] font-black text-white">
                            出局 ({pl.votesReceived ?? 0}票)
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] font-bold">
                        {initMeta && (
                          <span className="text-white/75">
                            {initMeta.emoji} {initMeta.name}
                          </span>
                        )}
                        {swapped && finalMeta && (
                          <>
                            <span className="text-amber-300">→</span>
                            <span className="text-amber-200">
                              {finalMeta.emoji} {finalMeta.name}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  {targetName && (
                    <span className="shrink-0 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-bold text-white/70">
                      投給 {targetName}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Night event timeline */}
          {gameState.nightEvents && gameState.nightEvents.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <div className="mb-1.5 text-[11px] font-black text-indigo-200">🌙 夜晚行動回顧</div>
              <div className="space-y-1 text-[11px] text-white/80">
                {gameState.nightEvents.map((ev, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <span>{WEREWOLF_ROLES[ev.role].emoji}</span>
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
              <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl border border-amber-400/45 bg-amber-500/15 px-4 py-3 text-center text-xs font-bold text-amber-100 shadow-sm sm:text-sm">
                <span className="inline-block h-2 w-2 shrink-0 animate-ping rounded-full bg-amber-400" />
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
                      className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-6 py-2.5 text-sm font-black text-white shadow-lg transition hover:brightness-110 active:scale-95"
                    >
                      <RotateCcw className="h-4 w-4" /> 再來一局
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void (onReturnToWaiting ? onReturnToWaiting() : handleReturnToWaiting())}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
                  >
                    回到等待室調整設定
                  </button>
                </>
              )}
              {!isHost && !readOnly && onReturnToRoom && (
                <button
                  type="button"
                  onClick={onReturnToRoom}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  <ArrowLeft className="h-4 w-4" /> 回到房間
                </button>
              )}
              {!readOnly && (
                <button
                  type="button"
                  onClick={onBackToLobby}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-white/20 bg-black/30 px-5 py-2.5 text-sm font-bold text-white/85 transition hover:bg-white/15"
                >
                  <LogOut className="h-4 w-4" /> 離開房間
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rule Guide Modal */}
      <InGameChatPanel
        roomCode={roomCode}
        bucket="game"
        currentUserId={currentUserId}
        currentUserName={room.players[currentUserId]?.name || '玩家'}
        currentUserColor={room.players[currentUserId]?.color}
        adapter={adapter}
        readOnly={readOnly}
        title="即時聊天室（本局討論）"
        tone="indigo"
        defaultOpen
      />

      <RuleGuideModal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title="🐺 一夜終極狼人 規則速查（BETA）"
      >
        <div className="space-y-3 text-xs leading-relaxed text-stone-700">
          <p className="font-bold text-stone-600">
            只有一個夜晚！隔天討論一次並同時投票，小心你的身分可能已經被偷偷換走了。
          </p>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 font-bold text-amber-900">
            🏆 勝負判定（依「最終身分」計算）：
            <br />• <strong>村民勝</strong>：至少 1 位狼人出局（若場上無狼，無人出局或爪牙出局亦算村民勝）。
            <br />• <strong>狼人勝</strong>：有狼人在場且無人被處決出局（或出局的不是狼人）。
            <br />• <strong>皮匠勝</strong>：皮匠被處決即獲勝。
            <br />• <strong>平票規則</strong>：最高票 ≥ 2 票者全部出局；若全部只有 1 票則無人出局。
          </div>
          <div className="space-y-1.5">
            <div className="font-black text-stone-900">🌙 夜晚行動順序：</div>
            {Object.values(WEREWOLF_ROLES)
              .sort((a, b) => (a.nightOrder ?? 99) - (b.nightOrder ?? 99))
              .map((r) => (
                <div
                  key={r.id}
                  className="flex items-start gap-2 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5"
                >
                  <span className="text-base leading-none">{r.emoji}</span>
                  <div>
                    <span className="font-black text-stone-900">{r.name}</span>
                    <span className="ml-1.5 text-[10px] font-bold text-stone-500">
                      {r.nightOrder ? `順位 ${r.nightOrder}` : '不醒來'}
                    </span>
                    <p className="text-[11px] text-stone-600">{r.shortDesc}</p>
                  </div>
                </div>
              ))}
          </div>
          {!readOnly && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> 所有換牌皆在天亮前自動結算完成，投票看的是最終身分喔！
            </div>
          )}
        </div>
      </RuleGuideModal>
    </div>
  );
};
