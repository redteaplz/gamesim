import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  Flame,
  Loader2,
  LogOut,
  MessageCircle,
  Pencil,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { buildHistoryPlayersMap } from '../../platform/gameHistory';
import { buildTop3PlazaPtsPatch } from '../../platform/plazaRewards';
import type { PlayerState, RoomAdapter, RoomData } from '../../platform/types';
import { getSuitColor, sfx } from '../../platform/utils';
import { GameHudBar, TabletopSheet } from '../card-core/TabletopUI';
import {
  isPlayerOfflinePastGrace,
  pruneProcessedIds,
} from '../card-core/progressionSafety';
import { DrawCanvas } from './DrawCanvas';
import {
  buildBotDoodleStrokes,
  buildWordHint,
  calculateDrawerBonusPerSolve,
  calculateGuesserPoints,
  checkGuessMatch,
  createInitialDrawGuessRound,
  pickNextHintIndex,
} from './drawLogic';
import {
  DRAW_HOST_KEY,
  type DrawGuessFeedMessage,
  type DrawGuessGameState,
  type DrawGuessHostSecret,
  type DrawGuessPrivateDrawerState,
  type DrawGuessSettings,
  type DrawStroke,
  type DrawWordChoice,
} from './types';
import { createDefaultDrawGuessSettings } from './wordBanks';

interface DrawGuessViewProps {
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  onBackToLobby: () => Promise<void>;
  onLeave: () => Promise<void>;
  onReturnToRoom?: () => void;
  onReplay?: () => Promise<void>;
  readOnly?: boolean;
}

const BOT_FUNNY_GUESSES = ['大象？', '是不是貓咪', '好像餅乾', '太陽！', '彩虹？', '蘑菇嗎', '超難猜XD', '快畫出來啦'];

const DIFFICULTY_META: Record<1 | 2 | 3, { label: string; cls: string }> = {
  1: { label: '簡單', cls: 'bg-emerald-100 text-emerald-700' },
  2: { label: '中等', cls: 'bg-amber-100 text-amber-800' },
  3: { label: '進階', cls: 'bg-rose-100 text-rose-700' },
};

export const DrawGuessTabletopView: React.FC<DrawGuessViewProps> = ({
  room,
  currentUserId,
  adapter,
  onBackToLobby,
  onLeave,
  onReturnToRoom,
  onReplay,
  readOnly = false,
}) => {
  const isHost = !readOnly && room.meta.hostId === currentUserId;
  const settings: DrawGuessSettings = useMemo(
    () => ({
      ...createDefaultDrawGuessSettings(),
      ...((room.meta.settings || {}) as Partial<DrawGuessSettings>),
    }),
    [room.meta.settings]
  );

  const state = (room.state || null) as DrawGuessGameState | null;
  const players = useMemo(
    () =>
      Object.values(room.players || {})
        .filter((p) => Boolean(p && p.id))
        .sort((a, b) => (b.score || 0) - (a.score || 0)),
    [room.players]
  );

  const activeGuessers = useMemo(
    () =>
      players.filter(
        (p) => p.online !== false && p.id !== state?.drawerId
      ),
    [players, state?.drawerId]
  );

  const drawerPlayer = state?.drawerId ? room.players?.[state.drawerId] : undefined;
  const isDrawer = Boolean(state && state.drawerId === currentUserId);
  const mySolved = Boolean(state?.solved?.[currentUserId]);

  const [nowMs, setNowMs] = useState(() => adapter.getServerNow());
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [drawerPrivate, setDrawerPrivate] = useState<DrawGuessPrivateDrawerState | null>(null);
  const [hostSecret, setHostSecret] = useState<DrawGuessHostSecret | null>(null);
  const [guessInput, setGuessInput] = useState('');
  const [submittingGuess, setSubmittingGuess] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [returning, setReturning] = useState(false);
  const [closeFlash, setCloseFlash] = useState(false);
  const [activeSheet, setActiveSheet] = useState<null | 'ranking' | 'chat'>(null);

  const chatListRef = useRef<HTMLDivElement | null>(null);
  const processedActionsRef = useRef<Set<string>>(new Set());
  const actionQueueRef = useRef<Promise<void>>(Promise.resolve());
  const lastHintCountRef = useRef<number>(0);
  const stateRef = useRef<DrawGuessGameState | null>(state);
  const playersRef = useRef<PlayerState[]>(players);
  const hostSecretRef = useRef<DrawGuessHostSecret | null>(hostSecret);
  const advancingRef = useRef(false);
  const botTimerRef = useRef<number | null>(null);
  const lastPlayedSolvedCountRef = useRef<number>(0);
  const offlineSinceRef = useRef<Map<string, number>>(new Map());
  const chooseEmptySinceRef = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
    playersRef.current = players;
    hostSecretRef.current = hostSecret;
  });

  // Countdown tick
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(adapter.getServerNow());
    }, 250);
    return () => window.clearInterval(id);
  }, [adapter]);

  // Subscribe draw strokes
  useEffect(() => {
    if (!adapter.subscribeDrawStrokes) return;
    return adapter.subscribeDrawStrokes(room.meta.code, (map) => {
      if (!map) {
        setStrokes([]);
        return;
      }
      const list = Object.values(map)
        .filter((s) => Boolean(s && typeof s.id === 'string' && Array.isArray(s.points)))
        .map((s) => s as unknown as DrawStroke)
        .sort((a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0));
      setStrokes(list);
    });
  }, [adapter, room.meta.code]);

  // Subscribe drawer's private word choices / secret word
  useEffect(() => {
    if (!adapter.subscribePrivateState) return;
    return adapter.subscribePrivateState(room.meta.code, currentUserId, (data) => {
      setDrawerPrivate(data as unknown as DrawGuessPrivateDrawerState | null);
    });
  }, [adapter, room.meta.code, currentUserId]);

  // Host subscribes host secret state
  useEffect(() => {
    if (!isHost || !adapter.subscribePrivateState) return;
    return adapter.subscribePrivateState(room.meta.code, DRAW_HOST_KEY, (data) => {
      setHostSecret(data as unknown as DrawGuessHostSecret | null);
    });
  }, [isHost, adapter, room.meta.code]);

  // Reset hint tracker on new round
  useEffect(() => {
    lastHintCountRef.current = state?.revealedIndices?.length || 0;
    advancingRef.current = false;
    lastPlayedSolvedCountRef.current = Object.keys(state?.solved || {}).length;
  }, [state?.roundIndex, state?.phase]);

  // Play SFX when someone solves
  useEffect(() => {
    const count = Object.keys(state?.solved || {}).length;
    if (count > lastPlayedSolvedCountRef.current) {
      sfx.correct();
    }
    lastPlayedSolvedCountRef.current = count;
  }, [state?.solved]);

  // Feed messages for current round
  const feedBucketKey = String(state?.roundIndex ?? 0);
  const feedMessages = useMemo(() => {
    const bucket = room.feed?.[feedBucketKey] as Record<string, DrawGuessFeedMessage> | undefined;
    if (!bucket) return [] as Array<{ id: string } & DrawGuessFeedMessage>;
    return Object.entries(bucket)
      .map(([id, msg]) => ({ id, ...msg }))
      .filter((m) => {
        if (!m || !m.text) return false;
        if (m.kind === 'close' && m.targetUid && m.targetUid !== currentUserId) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.at || 0) - (b.at || 0))
      .slice(-50);
  }, [room.feed, feedBucketKey, currentUserId]);

  useEffect(() => {
    if (chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [feedMessages.length]);

  const elapsedMs =
    state && typeof state.roundStartedAt === 'number'
      ? Math.max(0, nowMs - state.roundStartedAt)
      : 0;
  const remainingSec = state
    ? Math.max(0, Math.ceil(state.phaseDurationSec - elapsedMs / 1000))
    : 0;
  const timerPct = state
    ? Math.max(0, Math.min(100, (1 - elapsedMs / Math.max(1000, state.phaseDurationSec * 1000)) * 100))
    : 0;

  // --- Host Helper: Start drawing phase once word is chosen ---
  const beginDrawingPhase = async (choice: DrawWordChoice) => {
    const cur = stateRef.current;
    if (!isHost || !cur || cur.phase !== 'choosing') return;
    if (advancingRef.current) return;
    advancingRef.current = true;
    try {
      const now = adapter.getServerNow();
      const nextUsed = Array.from(new Set([...(cur.usedWords || []), choice.word]));
      const hint = buildWordHint(choice.word, []);

      if (adapter.clearDrawStrokes) {
        await adapter.clearDrawStrokes(room.meta.code).catch(() => {});
      }
      if (adapter.patchPrivateStates) {
        const nextDrawerPrivate: DrawGuessPrivateDrawerState = {
          roundIndex: cur.roundIndex,
          choices: [choice],
          selectedWord: choice.word,
          selectedBankName: choice.bankName,
        };
        const nextHostSecret: DrawGuessHostSecret = {
          roundIndex: cur.roundIndex,
          secretWord: choice.word,
          secretBankName: choice.bankName,
          choices: [choice],
        };
        await adapter.patchPrivateStates(room.meta.code, {
          [cur.drawerId]: nextDrawerPrivate as unknown as Record<string, unknown>,
          [DRAW_HOST_KEY]: nextHostSecret as unknown as Record<string, unknown>,
        });
      }

      const nextState: DrawGuessGameState = {
        ...cur,
        phase: 'drawing',
        roundStartedAt: adapter.getServerTimestamp() as number,
        phaseDurationSec: settings.drawTimeSec || 80,
        wordLength: Array.from(choice.word).length,
        revealedHint: hint,
        revealedIndices: [],
        solved: {},
        drawerPointsEarned: 0,
        lastWord: null,
        lastCategory: null,
        lastRoundEndReason: null,
        drawVersion: (cur.drawVersion || 0) + 1,
        usedWords: nextUsed,
      };
      await adapter.setGameState(
        room.meta.code,
        nextState as unknown as Record<string, unknown>
      );

      // Push system announcement
      const drawerName = playersRef.current.find((p) => p.id === cur.drawerId)?.name || '畫家';
      void adapter
        .submitFeedMessage(
          room.meta.code,
          String(cur.roundIndex),
          `sys_start_${now}`,
          {
            uid: 'system',
            text: `🎨 ${drawerName} 選好題目了，開始作畫！（${Array.from(choice.word).length} 字）`.slice(0, 40),
            kind: 'system',
            at: adapter.getServerTimestamp(),
          }
        )
        .catch(() => {});
    } finally {
      advancingRef.current = false;
    }
  };

  // --- Host Helper: Reveal round answer ---
  const enterRevealPhase = async (
    reason: 'all_solved' | 'timeout' | 'drawer_left',
    overrideState?: DrawGuessGameState
  ) => {
    const cur = overrideState ?? stateRef.current;
    if (!isHost || !cur || cur.phase === 'reveal' || cur.phase === 'finished') return;
    if (advancingRef.current) return;
    advancingRef.current = true;
    try {
      const secret = hostSecretRef.current;
      const word = secret?.secretWord || '神秘題目';
      const category = secret?.secretBankName || cur.bankLabel;

      const nextState: DrawGuessGameState = {
        ...cur,
        phase: 'reveal',
        roundStartedAt: adapter.getServerTimestamp() as number,
        phaseDurationSec: 4,
        lastWord: word,
        lastCategory: category,
        lastRoundEndReason: reason,
        revealedHint: Array.from(word).join(' '),
      };
      stateRef.current = nextState;
      await adapter.setGameState(
        room.meta.code,
        nextState as unknown as Record<string, unknown>
      );
    } finally {
      advancingRef.current = false;
    }
  };

  // --- Host Helper: Advance to next round or finish ---
  const advanceToNextRound = async () => {
    const cur = stateRef.current;
    if (!isHost || !cur || cur.phase !== 'reveal') return;
    if (advancingRef.current) return;
    advancingRef.current = true;
    try {
      const nextIndex = cur.roundIndex + 1;
      if (nextIndex >= cur.totalRounds) {
        const now = adapter.getServerNow();
        const finished: DrawGuessGameState = {
          ...cur,
          phase: 'finished',
          roundStartedAt: adapter.getServerTimestamp() as number,
          phaseDurationSec: 0,
        };
        const finishPatch: Record<string, unknown> = {
          'meta/status': 'finished',
          state: finished as unknown as Record<string, unknown>,
          [`feed/${cur.roundIndex}`]: null,
          ...buildTop3PlazaPtsPatch(playersRef.current),
        };
        await adapter.patchRoom(room.meta.code, finishPatch);
        if (room.meta.historyId && adapter.updateHistory) {
          const scoredPlayers = playersRef.current.map((p) => {
            const rawScore = finishPatch[`players/${p.id}/score`];
            return {
              ...p,
              score: typeof rawScore === 'number' ? rawScore : p.score || 0,
            };
          });
          await adapter
            .updateHistory(room.meta.historyId, {
              status: 'finished',
              endedAt: now,
              updatedAt: now,
              roundCountPlayed: cur.totalRounds,
              players: buildHistoryPlayersMap(scoredPlayers),
            })
            .catch(() => {});
        }
        if (adapter.clearDrawStrokes) {
          await adapter.clearDrawStrokes(room.meta.code).catch(() => {});
        }
        sfx.fanfare();
        return;
      }

      const now = adapter.getServerNow();
      const presentIds = new Set(playersRef.current.map((p) => p.id));
      const activeTurnOrder = (cur.turnOrder || []).filter((id) => presentIds.has(id));
      const {
        state: nextState,
        drawerState,
        hostSecret: nextHostSecret,
      } = createInitialDrawGuessRound({
        players: playersRef.current,
        settings,
        now,
        roundIndex: nextIndex,
        turnOrder: activeTurnOrder.length > 0 ? activeTurnOrder : cur.turnOrder,
        usedWords: cur.usedWords,
        drawVersion: (cur.drawVersion || 0) + 1,
      });

      if (adapter.clearDrawStrokes) {
        await adapter.clearDrawStrokes(room.meta.code).catch(() => {});
      }
      if (adapter.patchPrivateStates) {
        await adapter.patchPrivateStates(room.meta.code, {
          [nextState.drawerId]: drawerState as unknown as Record<string, unknown>,
          [DRAW_HOST_KEY]: nextHostSecret as unknown as Record<string, unknown>,
        });
      }
      await adapter.patchRoom(room.meta.code, {
        state: {
          ...nextState,
          roundStartedAt: adapter.getServerTimestamp() as number,
        },
        [`feed/${cur.roundIndex}`]: null,
      });
    } finally {
      advancingRef.current = false;
    }
  };

  // --- Host: Process privateActions (choose_word & guess) ---
  useEffect(() => {
    if (!isHost || !adapter.subscribePrivateActions) return;
    return adapter.subscribePrivateActions(room.meta.code, (actionsMap) => {
      const entries = Object.entries(actionsMap || {});
      if (entries.length === 0) return;

      const run = async () => {
        const toClear: string[] = [];
        for (const [msgId, raw] of entries) {
          if (processedActionsRef.current.has(msgId)) continue;

          const uid = String(raw.uid || '');
          const type = String(raw.type || '');
          const cur = stateRef.current;
          const secret = hostSecretRef.current;
          if (!cur || !uid) {
            processedActionsRef.current.add(msgId);
            toClear.push(msgId);
            continue;
          }

          if (type === 'choose_word' && cur.phase === 'choosing' && uid === cur.drawerId) {
            if (!secret?.choices || secret.choices.length === 0) {
              continue;
            }
            processedActionsRef.current.add(msgId);
            toClear.push(msgId);
            const pickedWord = String(raw.word || '');
            const matched =
              secret.choices.find((c) => c.word === pickedWord) || secret.choices[0];
            if (matched) {
              await beginDrawingPhase(matched);
            }
            continue;
          }

          if (type === 'guess' && cur.phase === 'drawing') {
            if (!secret?.secretWord) {
              continue;
            }
            processedActionsRef.current.add(msgId);
            toClear.push(msgId);
            if (uid === cur.drawerId) continue;
            if (cur.solved?.[uid]) continue;
            const text = String(raw.text || '').trim().slice(0, 40);
            if (!text) continue;
            const msgRound = Number(raw.roundIndex ?? cur.roundIndex);
            if (msgRound !== cur.roundIndex) continue;

            const player = playersRef.current.find((p) => p.id === uid);
            const playerName = player?.name || '玩家';
            const match = checkGuessMatch(text, secret.secretWord);
            const now = adapter.getServerNow();

            if (match === 'exact') {
              const solvedCount = Object.keys(cur.solved || {}).length;
              const order = solvedCount + 1;
              const elapsed = Math.max(0, now - (cur.roundStartedAt || now));
              const pts = calculateGuesserPoints(elapsed, cur.phaseDurationSec, order);
              const guessers = playersRef.current.filter(
                (p) => p.online !== false && p.id !== cur.drawerId
              );
              const drawerGain = calculateDrawerBonusPerSolve(guessers.length);

              const solvedEntry = {
                playerId: uid,
                name: playerName,
                order,
                points: pts,
                responseMs: elapsed,
              };
              const nextSolved = {
                ...(cur.solved || {}),
                [uid]: solvedEntry,
              };
              const nextDrawerEarned = (cur.drawerPointsEarned || 0) + drawerGain;
              const drawerPlayerState = playersRef.current.find((p) => p.id === cur.drawerId);

              const updatedCur: DrawGuessGameState = {
                ...cur,
                solved: nextSolved,
                drawerPointsEarned: nextDrawerEarned,
              };
              stateRef.current = updatedCur;
              playersRef.current = playersRef.current.map((p) => {
                if (p.id === uid) {
                  return {
                    ...p,
                    score: (p.score || 0) + pts,
                    correctCount: (p.correctCount || 0) + 1,
                    totalResponseMs: (p.totalResponseMs || 0) + elapsed,
                  };
                }
                if (p.id === cur.drawerId) {
                  return { ...p, score: (p.score || 0) + drawerGain };
                }
                return p;
              });

              const patchUpdates: Record<string, unknown> = {
                [`state/solved/${uid}`]: solvedEntry,
                'state/drawerPointsEarned': nextDrawerEarned,
                [`players/${uid}/score`]: (player?.score || 0) + pts,
                [`players/${uid}/correctCount`]: (player?.correctCount || 0) + 1,
                [`players/${uid}/totalResponseMs`]: (player?.totalResponseMs || 0) + elapsed,
              };
              if (drawerPlayerState) {
                patchUpdates[`players/${cur.drawerId}/score`] =
                  (drawerPlayerState.score || 0) + drawerGain;
              }
              await adapter.patchRoom(room.meta.code, patchUpdates);
              await adapter
                .submitFeedMessage(
                  room.meta.code,
                  String(cur.roundIndex),
                  `sol_${uid}_${now}`,
                  {
                    uid: 'system',
                    text: `🎉 ${playerName} 猜中了！（+${pts} 分）`.slice(0, 40),
                    kind: 'solved',
                    at: adapter.getServerTimestamp(),
                  }
                )
                .catch(() => {});

              // Check if everyone active solved
              const allSolved =
                guessers.length > 0 &&
                guessers.every((g) => Boolean(nextSolved[g.id]));
              if (allSolved) {
                await enterRevealPhase('all_solved', updatedCur);
              }
            } else if (match === 'close') {
              await adapter
                .submitFeedMessage(
                  room.meta.code,
                  String(cur.roundIndex),
                  `cls_${uid}_${now}`,
                  {
                    uid: 'system',
                    targetUid: uid,
                    text: `🔥 「${text}」差一點點！再想想看～`.slice(0, 40),
                    kind: 'close',
                    at: adapter.getServerTimestamp(),
                  }
                )
                .catch(() => {});
              await adapter.submitFeedMessage(
                room.meta.code,
                String(cur.roundIndex),
                `g_${msgId}`,
                {
                  uid,
                  name: playerName,
                  text,
                  kind: 'guess',
                  at: adapter.getServerTimestamp(),
                }
              );
            } else {
              await adapter.submitFeedMessage(
                room.meta.code,
                String(cur.roundIndex),
                `g_${msgId}`,
                {
                  uid,
                  name: playerName,
                  text,
                  kind: 'guess',
                  at: adapter.getServerTimestamp(),
                }
              );
            }
            continue;
          }

          processedActionsRef.current.add(msgId);
          toClear.push(msgId);
        }

        if (toClear.length > 0 && adapter.clearPrivateActions) {
          await adapter.clearPrivateActions(room.meta.code, toClear).catch(() => {});
        }
        pruneProcessedIds(processedActionsRef.current, 200, 100);
      };

      actionQueueRef.current = actionQueueRef.current.then(run).catch(() => {});
    });
  }, [isHost, adapter, room.meta.code]);

  // --- Host: Timers & progressive hints ---
  useEffect(() => {
    if (!isHost || !state) return;
    const now = adapter.getServerNow();
    const drawer = playersRef.current.find((p) => p.id === state.drawerId);
    const drawerMissing = !drawer;
    const drawerOfflinePastGrace = Boolean(
      drawer &&
        !drawer.isBot &&
        isPlayerOfflinePastGrace(
          offlineSinceRef.current,
          drawer.id,
          drawer.online === false,
          now
        )
    );

    if (state.phase === 'choosing') {
      if (drawerMissing || drawerOfflinePastGrace) {
        chooseEmptySinceRef.current = null;
        void enterRevealPhase('drawer_left');
        return;
      }
      if (remainingSec <= 0) {
        const choice = hostSecret?.choices?.[0];
        if (choice) {
          chooseEmptySinceRef.current = null;
          void beginDrawingPhase(choice);
        } else if (chooseEmptySinceRef.current === null) {
          chooseEmptySinceRef.current = now;
        } else if (now - chooseEmptySinceRef.current >= 4_000) {
          chooseEmptySinceRef.current = null;
          void enterRevealPhase('timeout');
        }
        return;
      }
      chooseEmptySinceRef.current = null;
      return;
    }

    chooseEmptySinceRef.current = null;

    if (state.phase === 'drawing') {
      if (drawerMissing || drawerOfflinePastGrace) {
        void enterRevealPhase('drawer_left');
        return;
      }
      if (remainingSec <= 0) {
        void enterRevealPhase('timeout');
        return;
      }
      if (settings.hintEnabled && hostSecret?.secretWord) {
        const word = hostSecret.secretWord;
        const ratio = elapsedMs / Math.max(1000, state.phaseDurationSec * 1000);
        const curRevealed = state.revealedIndices || [];
        const desiredCount =
          ratio >= 0.75 && Array.from(word).length >= 3
            ? Math.min(2, Array.from(word).length - 1)
            : ratio >= 0.5 && Array.from(word).length >= 2
              ? 1
              : 0;
        if (desiredCount > curRevealed.length && desiredCount > lastHintCountRef.current) {
          const nextIdx = pickNextHintIndex(word, curRevealed);
          if (nextIdx !== null) {
            lastHintCountRef.current = curRevealed.length + 1;
            const nextIndices = [...curRevealed, nextIdx];
            const nextHint = buildWordHint(word, nextIndices);
            void adapter.patchRoom(room.meta.code, {
              'state/revealedIndices': nextIndices,
              'state/revealedHint': nextHint,
            });
          }
        }
      }
      return;
    }

    if (state.phase === 'reveal' && settings.autoNextRound && remainingSec <= 0) {
      void advanceToNextRound();
    }
  }, [isHost, state?.phase, state?.roundIndex, state?.drawerId, drawerPlayer?.online, remainingSec, elapsedMs, settings.hintEnabled, settings.autoNextRound, hostSecret?.secretWord, hostSecret?.choices]);

  // --- Host: Simulated Bot behavior (choose word & doodle) ---
  useEffect(() => {
    if (!isHost || !state) return;
    if (botTimerRef.current) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }

    const drawer = playersRef.current.find((p) => p.id === state.drawerId);
    if (state.phase === 'choosing' && drawer?.isBot && hostSecret?.choices?.length) {
      botTimerRef.current = window.setTimeout(() => {
        const choices = hostSecretRef.current?.choices || hostSecret.choices;
        const pick = choices[Math.floor(Math.random() * choices.length)];
        void beginDrawingPhase(pick);
      }, 1400);
    } else if (state.phase === 'drawing' && drawer?.isBot && strokes.length === 0) {
      botTimerRef.current = window.setTimeout(() => {
        const doodle = buildBotDoodleStrokes(state.roundIndex, adapter.getServerNow());
        const map: Record<string, Record<string, unknown>> = {};
        doodle.forEach((s) => {
          map[s.id] = s as unknown as Record<string, unknown>;
        });
        if (adapter.setDrawStrokes) {
          void adapter.setDrawStrokes(room.meta.code, map);
        }
      }, 900);
    }

    return () => {
      if (botTimerRef.current) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [isHost, state?.phase, state?.roundIndex, state?.drawerId, hostSecret?.choices, strokes.length]);

  // --- Host: Simulated Bot guesses on a stable interval ---
  useEffect(() => {
    if (!isHost || state?.phase !== 'drawing') return;
    const id = window.setInterval(() => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'drawing') return;
      const now = adapter.getServerNow();
      const elapsed = Math.max(0, now - (cur.roundStartedAt || now));
      const rem = cur.phaseDurationSec - elapsed / 1000;
      if (rem <= 5 || elapsed < 4000) return;

      const unsolvedBots = playersRef.current.filter(
        (p) => p.isBot && p.id !== cur.drawerId && !cur.solved?.[p.id]
      );
      if (unsolvedBots.length === 0) return;

      const bot = unsolvedBots[Math.floor(Math.random() * unsolvedBots.length)];
      const word = hostSecretRef.current?.secretWord;
      const willSolve = Boolean(word && Math.random() < 0.28);
      const guessText = willSolve
        ? word!
        : BOT_FUNNY_GUESSES[Math.floor(Math.random() * BOT_FUNNY_GUESSES.length)];
      if (adapter.submitPrivateAction) {
        void adapter
          .submitPrivateAction(
            room.meta.code,
            `bot_${bot.id}_${Date.now()}`,
            {
              uid: bot.id,
              type: 'guess',
              text: guessText,
              roundIndex: cur.roundIndex,
              at: adapter.getServerTimestamp(),
            }
          )
          .catch(() => {});
      }
    }, 6000);
    return () => window.clearInterval(id);
  }, [isHost, state?.phase, state?.roundIndex, adapter, room.meta.code]);

  // --- Flash feedback when own guess is close ---
  useEffect(() => {
    const last = feedMessages[feedMessages.length - 1];
    if (last && last.kind === 'close' && last.targetUid === currentUserId) {
      setCloseFlash(true);
      const t = window.setTimeout(() => setCloseFlash(false), 1800);
      return () => window.clearTimeout(t);
    }
  }, [feedMessages.length, currentUserId]);

  // --- Drawer Handlers ---
  const handleChooseWord = async (choice: DrawWordChoice) => {
    if (readOnly || !isDrawer || !state || state.phase !== 'choosing') return;
    sfx.submit();
    if (isHost) {
      await beginDrawingPhase(choice);
      return;
    }
    if (adapter.submitPrivateAction) {
      await adapter.submitPrivateAction(
        room.meta.code,
        `pick_${currentUserId}_${Date.now()}`,
        {
          uid: currentUserId,
          type: 'choose_word',
          word: choice.word,
          at: adapter.getServerTimestamp(),
        }
      );
    }
  };

  const handleEmitStroke = (stroke: DrawStroke) => {
    if (readOnly || !isDrawer || !state || state.phase !== 'drawing') return;
    if (adapter.pushDrawStroke) {
      void adapter.pushDrawStroke(
        room.meta.code,
        stroke as unknown as Record<string, unknown>
      );
    }
  };

  const handleUndo = () => {
    if (readOnly || !isDrawer || strokes.length === 0) return;
    sfx.click();
    const last = strokes[strokes.length - 1];
    const targetGroup = last.groupId || last.id;
    const idsToRemove = strokes
      .filter((s) => (s.groupId || s.id) === targetGroup)
      .map((s) => s.id);
    if (adapter.removeDrawStrokes && idsToRemove.length > 0) {
      void adapter.removeDrawStrokes(room.meta.code, idsToRemove);
      return;
    }
    const idSet = new Set(idsToRemove);
    const kept = strokes.filter((s) => !idSet.has(s.id));
    const map: Record<string, Record<string, unknown>> = {};
    kept.forEach((s) => {
      map[s.id] = s as unknown as Record<string, unknown>;
    });
    if (adapter.setDrawStrokes) {
      void adapter.setDrawStrokes(room.meta.code, map);
    }
  };

  const handleClear = () => {
    if (readOnly || !isDrawer) return;
    sfx.click();
    if (adapter.clearDrawStrokes) {
      void adapter.clearDrawStrokes(room.meta.code);
    }
  };

  // --- Guesser Submit ---
  const handleSubmitGuess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const text = guessInput.trim();
    if (!text || submittingGuess || !state || state.phase !== 'drawing') return;
    if (isDrawer || mySolved) return;
    setGuessInput('');
    setSubmittingGuess(true);
    sfx.click();
    try {
      if (adapter.submitPrivateAction) {
        await adapter.submitPrivateAction(
          room.meta.code,
          `gs_${currentUserId}_${Date.now()}`,
          {
            uid: currentUserId,
            type: 'guess',
            text: text.slice(0, 40),
            roundIndex: state.roundIndex,
            at: adapter.getServerTimestamp(),
          }
        );
      }
    } finally {
      setSubmittingGuess(false);
    }
  };

  if (!state) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-stone-200 bg-white/90 p-8 shadow-sm">
        <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
        <span className="ml-2 text-sm font-bold text-stone-600">載入你畫我猜...</span>
      </div>
    );
  }

  const secretWordDisplay =
    state.phase === 'reveal' || state.phase === 'finished'
      ? state.lastWord || ''
      : isDrawer && drawerPrivate?.roundIndex === state.roundIndex
        ? drawerPrivate.selectedWord || ''
        : '';

  const wordHeaderText =
    state.phase === 'choosing'
      ? isDrawer
        ? '請選擇本回合要畫的題目'
        : `${drawerPlayer?.name || '畫家'} 正在選題中...`
      : secretWordDisplay
        ? secretWordDisplay
        : state.revealedHint || '_ '.repeat(Math.max(1, state.wordLength || 2)).trim();

  const recentMobileFeed = feedMessages.slice(-2);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-2">
      {/* Unified Slim Single-Line Top HUD */}
      <GameHudBar
        leftPill={`${Math.min(state.roundIndex + 1, state.totalRounds)}/${state.totalRounds} 回合`}
        leftTone="sky"
        centerText={
          <span
            className={`font-black tracking-wider ${
              secretWordDisplay ? 'text-amber-700' : 'text-stone-800'
            }`}
          >
            {wordHeaderText}
            {state.phase === 'drawing' && !secretWordDisplay && state.wordLength > 0
              ? ` (${state.wordLength}字)`
              : ''}
          </span>
        }
        timerSec={state.phase !== 'finished' ? remainingSec : null}
        timerUrgent={remainingSec <= 10}
        actions={[
          {
            key: 'ranking',
            label: '排名',
            title: '查看玩家排名',
            icon: <Trophy className="h-4 w-4" />,
            onClick: () => {
              sfx.click();
              setActiveSheet('ranking');
            },
          },
          {
            key: 'leave',
            label: '離開',
            title: '離開房間',
            icon: <LogOut className="h-4 w-4" />,
            tone: 'danger',
            onClick: () => {
              if (leaving) return;
              setLeaving(true);
              void onLeave().finally(() => setLeaving(false));
            },
          },
        ]}
      />

      {/* Slim Countdown Progress Bar */}
      {state.phase !== 'finished' && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              remainingSec <= 10
                ? 'bg-rose-500'
                : state.phase === 'choosing'
                  ? 'bg-amber-400'
                  : 'bg-sky-500'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>
      )}

      {/* Finished Podium */}
      {state.phase === 'finished' ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-3xl border border-amber-200 bg-white/95 p-5 text-center shadow-xl sm:p-7"
        >
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-lg">
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-black text-stone-900">你畫我猜結算</h2>
          <p className="mt-1 text-[14px] font-bold text-stone-500">
            最後一題答案：<strong className="text-stone-900">{state.lastWord || '—'}</strong>
          </p>

          <div className="mx-auto mt-5 max-w-md space-y-2.5">
            {players.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                  idx === 0
                    ? 'border-amber-400 bg-amber-50'
                    : idx === 1
                      ? 'border-stone-300 bg-stone-50'
                      : idx === 2
                        ? 'border-orange-200 bg-orange-50/60'
                        : 'border-stone-100 bg-white'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex w-6 shrink-0 items-center justify-center font-mono text-[14px] font-black text-amber-600 tabular-nums">
                    {idx === 0 ? <Crown className="h-5 w-5 fill-amber-400 text-amber-600" /> : `#${idx + 1}`}
                  </span>
                  <span
                    className="h-7 w-7 shrink-0 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: getSuitColor(p.color, p.id).body }}
                  />
                  <span className="truncate text-[15px] font-black text-stone-900">{p.name}</span>
                </div>
                <div className="shrink-0 text-right">
                  <span className="text-[15px] font-black text-sky-700 tabular-nums">
                    {(p.score || 0).toLocaleString()} 分
                  </span>
                  <div className="text-xs font-bold text-stone-400">
                    猜中 {p.correctCount || 0} 題
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            {!isHost && !readOnly && (
              <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-center text-[13.5px] font-bold text-amber-900 shadow-sm">
                <span className="inline-block h-2 w-2 shrink-0 animate-ping rounded-full bg-amber-500" />
                <span>等待房主重開房間，重開後將自動進入新一局</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5">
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
                    disabled={returning}
                    onClick={async () => {
                      setReturning(true);
                      await onBackToLobby();
                      setReturning(false);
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
                  onClick={() => void onLeave()}
                  className="cursor-pointer rounded-2xl border border-stone-200 bg-white px-5 py-3 text-[14px] font-extrabold text-stone-700 transition hover:bg-stone-50"
                >
                  離開房間
                </button>
              )}
            </div>
          </div>
        </motion.div>
      ) : (
        /* Responsive Layout: Mobile = Slim Score Strip -> Canvas -> Guess Input DIRECTLY Below! Desktop = 3-col */
        <div className="space-y-2 lg:grid lg:grid-cols-[200px_minmax(0,1fr)_285px] lg:gap-3 lg:space-y-0">
          {/* Mobile Ultra-Compact Horizontal Score Pill Strip */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
            {players.map((p) => {
              const isThisDrawer = p.id === state.drawerId;
              const solvedEntry = state.solved?.[p.id];
              return (
                <span
                  key={p.id}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] font-bold whitespace-nowrap ${
                    solvedEntry
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : isThisDrawer
                        ? 'border-sky-300 bg-sky-50 text-sky-900'
                        : 'border-stone-200 bg-white text-stone-700'
                  }`}
                >
                  {isThisDrawer && <Pencil className="h-3.5 w-3.5 text-sky-600" />}
                  {solvedEntry && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                  <span className="max-w-[72px] truncate font-black">{p.name}</span>
                  <span className="font-mono text-xs opacity-75 tabular-nums">
                    {(p.score || 0).toLocaleString()}
                  </span>
                </span>
              );
            })}
          </div>

          {/* Desktop Left Column: Full Players Ranking */}
          <div className="hidden rounded-2xl border border-stone-200 bg-white/95 p-3 shadow-sm lg:block">
            <div className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-black text-stone-600">
              <Users className="h-4 w-4" /> 玩家排名（{players.length}）
            </div>
            <div className="space-y-1.5">
              {players.map((p, idx) => {
                const isThisDrawer = p.id === state.drawerId;
                const solvedEntry = state.solved?.[p.id];
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-[13px] transition ${
                      solvedEntry
                        ? 'border-emerald-200 bg-emerald-50'
                        : isThisDrawer
                          ? 'border-sky-300 bg-sky-50'
                          : 'border-stone-100 bg-stone-50/70'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white text-xs font-black text-white shadow-sm"
                        style={{ backgroundColor: getSuitColor(p.color, p.id).body }}
                      >
                        {idx + 1}
                        {isThisDrawer && (
                          <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-sky-600 text-white">
                            <Pencil className="h-2 w-2" />
                          </span>
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 truncate font-black text-stone-900">
                          <span className="truncate">{p.name}</span>
                          {p.id === room.meta.hostId && (
                            <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                          )}
                        </div>
                        <div className="text-xs font-bold text-stone-500 tabular-nums">
                          {(p.score || 0).toLocaleString()} 分
                        </div>
                      </div>
                    </div>
                    {solvedEntry && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center: Canvas + Overlays */}
          <div className="relative">
            <DrawCanvas
              canDraw={!readOnly && isDrawer && state.phase === 'drawing'}
              strokes={strokes}
              drawVersion={state.drawVersion || 0}
              currentUserId={currentUserId}
              onEmitStroke={handleEmitStroke}
              onUndo={handleUndo}
              onClear={handleClear}
            />

            <AnimatePresence>
              {state.phase === 'choosing' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto rounded-2xl bg-stone-900/82 p-3 text-white backdrop-blur-xs sm:p-4"
                >
                  {isDrawer && drawerPrivate?.roundIndex === state.roundIndex ? (
                    <div className="w-full max-w-md space-y-2.5 text-center">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[13px] font-black text-stone-950">
                        <Sparkles className="h-3.5 w-3.5" /> 輪到你作畫，請選 1 題
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {(drawerPrivate.choices || []).map((choice) => {
                          const diff = DIFFICULTY_META[choice.difficulty] || DIFFICULTY_META[1];
                          return (
                            <button
                              key={choice.word}
                              type="button"
                              onClick={() => void handleChooseWord(choice)}
                              className="flex cursor-pointer flex-row items-center justify-between gap-2 rounded-xl border-2 border-white/20 bg-white px-3.5 py-2.5 text-stone-900 shadow-lg transition hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-50 sm:flex-col sm:justify-center sm:gap-1.5 sm:rounded-2xl sm:p-3.5"
                            >
                              <span className="truncate text-[15px] font-black sm:text-lg">{choice.word}</span>
                              <div className="flex shrink-0 items-center gap-1">
                                <span className="rounded bg-stone-100 px-1.5 py-0.5 text-xs font-bold whitespace-nowrap text-stone-600">
                                  {choice.bankName}
                                </span>
                                <span className={`rounded px-1.5 py-0.5 text-xs font-black whitespace-nowrap ${diff.cls}`}>
                                  {diff.label}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs font-bold text-white/80">
                        剩餘 {remainingSec} 秒，逾時將自動隨機選題
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/25 text-sky-200">
                        <Pencil className="h-6 w-6" />
                      </div>
                      <div className="text-lg font-black">
                        {drawerPlayer?.name || '畫家'} 正在選題中...
                      </div>
                      <div className="text-[13px] font-bold text-white/75 tabular-nums">
                        準備好眼力與手速（{remainingSec}s）
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {state.phase === 'reveal' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto rounded-2xl bg-stone-900/82 p-3 text-center text-white backdrop-blur-xs sm:p-4"
                >
                  <div className="text-[13px] font-bold text-white/75">
                    {state.lastRoundEndReason === 'all_solved'
                      ? '全員猜中'
                      : '時間到'}
                  </div>
                  <div className="mt-1 text-2xl font-black tracking-wide text-amber-300 sm:text-3xl">
                    {state.lastWord || '—'}
                  </div>
                  {state.lastCategory && (
                    <span className="mt-1 rounded-full bg-white/15 px-3 py-0.5 text-xs font-bold">
                      題庫：{state.lastCategory}
                    </span>
                  )}

                  {Object.keys(state.solved || {}).length > 0 ? (
                    <div className="mt-2.5 flex max-w-md flex-wrap justify-center gap-1.5">
                      {Object.values(state.solved)
                        .sort((a, b) => a.order - b.order)
                        .map((entry) => (
                          <span
                            key={entry.playerId}
                            className="rounded-xl bg-emerald-500/25 px-2.5 py-1 text-[13px] font-extrabold text-emerald-100"
                          >
                            #{entry.order} {entry.name} +{entry.points}
                          </span>
                        ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-[13px] font-bold text-rose-200">
                      本回合無人猜中，下回合加油
                    </p>
                  )}

                  <div className="mt-2 text-xs font-bold text-white/75">
                    畫家獲得 +{state.drawerPointsEarned || 0} 分
                  </div>

                  {isHost && !settings.autoNextRound && (
                    <button
                      type="button"
                      onClick={() => void advanceToNextRound()}
                      className="mt-3 cursor-pointer rounded-xl bg-amber-400 px-5 py-2 text-[14px] font-black text-stone-950 transition hover:bg-amber-300"
                    >
                      {state.roundIndex + 1 >= state.totalRounds ? '查看結算' : '下一回合'}
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Mobile Guess Card DIRECTLY BELOW Canvas (Zero scrolling past ranking!) */}
          <div className="rounded-2xl border border-stone-200 bg-white/95 p-2.5 shadow-sm lg:hidden">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-stone-500">
                <MessageCircle className="h-3.5 w-3.5 text-sky-600" />
                最新猜題（{Object.keys(state.solved || {}).length}/{Math.max(1, activeGuessers.length)} 已猜中）
              </span>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setActiveSheet('chat');
                }}
                className="cursor-pointer font-black text-sky-700"
              >
                全部紀錄
              </button>
            </div>

            {recentMobileFeed.length > 0 && (
              <div className="mb-2 space-y-1">
                {recentMobileFeed.map((msg) => (
                  <div
                    key={msg.id}
                    className={`truncate rounded-xl px-2.5 py-1.5 text-[13px] font-bold ${
                      msg.kind === 'solved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : msg.kind === 'close'
                          ? 'inline-flex w-full items-center gap-1 border border-amber-200 bg-amber-50 text-amber-800'
                          : msg.kind === 'system'
                            ? 'bg-sky-50 text-sky-800'
                            : 'bg-stone-100 text-stone-700'
                    }`}
                  >
                    {msg.kind === 'close' && <Flame className="h-3.5 w-3.5 shrink-0" />}
                    {msg.kind === 'solved' || msg.kind === 'close' || msg.kind === 'system' ? (
                      <span className="truncate">{msg.text}</span>
                    ) : (
                      <span>
                        <strong className="text-stone-900">{msg.name || '玩家'}：</strong>
                        {msg.text}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmitGuess(e)} className="flex items-center gap-2">
              <input
                type="text"
                value={guessInput}
                maxLength={40}
                disabled={state.phase !== 'drawing' || isDrawer || mySolved}
                onChange={(e) => setGuessInput(e.target.value)}
                placeholder={
                  isDrawer
                    ? '你正在作畫中'
                    : mySolved
                      ? '已猜中，欣賞畫作中'
                      : state.phase !== 'drawing'
                        ? '等待開始作畫'
                        : '看圖直接輸入答案...'
                }
                className={`min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 text-[14px] font-bold outline-none transition ${
                  closeFlash
                    ? 'border-amber-400 bg-amber-50'
                    : 'border-stone-300 bg-stone-50 focus:border-sky-500 focus:bg-white'
                } disabled:cursor-not-allowed disabled:opacity-60`}
              />
              <button
                type="submit"
                disabled={
                  state.phase !== 'drawing' ||
                  isDrawer ||
                  mySolved ||
                  !guessInput.trim() ||
                  submittingGuess
                }
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl bg-sky-600 px-4 text-[14px] font-black text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                <span>送出</span>
              </button>
            </form>
          </div>

          {/* Desktop Right Column: Full Guess Chat Feed */}
          <div className="hidden h-[520px] flex-col rounded-2xl border border-stone-200 bg-white/95 shadow-sm lg:flex">
            <div className="flex items-center justify-between border-b border-stone-100 px-3 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-black text-stone-800">
                <MessageCircle className="h-4 w-4 text-sky-600" /> 猜題聊天室
              </span>
              <span className="text-xs font-bold text-stone-400 tabular-nums">
                {Object.keys(state.solved || {}).length}/{Math.max(1, activeGuessers.length)} 已猜中
              </span>
            </div>

            <div
              ref={chatListRef}
              className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2 text-[13px]"
            >
              {feedMessages.length === 0 && (
                <div className="py-8 text-center text-[13px] font-bold text-stone-400">
                  在下方輸入你的答案
                </div>
              )}
              {feedMessages.map((msg) => {
                if (msg.kind === 'solved') {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-xl bg-emerald-100 px-2.5 py-1.5 font-black text-emerald-800"
                    >
                      {msg.text}
                    </div>
                  );
                }
                if (msg.kind === 'close') {
                  return (
                    <div
                      key={msg.id}
                      className="inline-flex w-full items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-extrabold text-amber-800"
                    >
                      <Flame className="h-3.5 w-3.5 shrink-0" />
                      <span>{msg.text}</span>
                    </div>
                  );
                }
                if (msg.kind === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-xl bg-sky-50 px-2.5 py-1.5 text-xs font-bold text-sky-800"
                    >
                      {msg.text}
                    </div>
                  );
                }
                return (
                  <div key={msg.id} className="leading-snug text-stone-700">
                    <span className="font-black text-stone-900">{msg.name || '玩家'}：</span>
                    <span className="font-semibold">{msg.text}</span>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => void handleSubmitGuess(e)}
              className="border-t border-stone-100 p-2.5"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={guessInput}
                  maxLength={40}
                  disabled={state.phase !== 'drawing' || isDrawer || mySolved}
                  onChange={(e) => setGuessInput(e.target.value)}
                  placeholder={
                    isDrawer
                      ? '你正在作畫中...'
                      : mySolved
                        ? '已猜中！欣賞畫作中'
                        : state.phase !== 'drawing'
                          ? '等待開始作畫...'
                          : '輸入你的答案...'
                  }
                  className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-[13.5px] font-bold outline-none transition ${
                    closeFlash
                      ? 'border-amber-400 bg-amber-50'
                      : 'border-stone-200 bg-stone-50 focus:border-sky-400 focus:bg-white'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                />
                <button
                  type="submit"
                  disabled={
                    state.phase !== 'drawing' ||
                    isDrawer ||
                    mySolved ||
                    !guessInput.trim() ||
                    submittingGuess
                  }
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-sky-600 text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Sheets: Full Ranking & Full Guess History */}
      <TabletopSheet
        open={activeSheet === 'ranking'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <Trophy className="h-4 w-4" />
            <span>即時玩家排名（{players.length}）</span>
          </>
        }
        accentClass="bg-slate-900 text-amber-200"
      >
        <div className="space-y-2">
          {players.map((p, idx) => {
            const isThisDrawer = p.id === state.drawerId;
            const solvedEntry = state.solved?.[p.id];
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-[14px] ${
                  solvedEntry
                    ? 'border-emerald-200 bg-emerald-50'
                    : isThisDrawer
                      ? 'border-sky-300 bg-sky-50'
                      : 'border-stone-200 bg-stone-50'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex w-6 shrink-0 items-center justify-center font-mono font-black text-stone-500 tabular-nums">
                    {idx === 0 ? <Crown className="h-4.5 w-4.5 text-amber-500" /> : `#${idx + 1}`}
                  </span>
                  <span
                    className="h-6 w-6 shrink-0 rounded-full border border-white shadow-xs"
                    style={{ backgroundColor: getSuitColor(p.color, p.id).body }}
                  />
                  <span className="truncate font-black text-stone-900">{p.name}</span>
                  {isThisDrawer && <Pencil className="h-3.5 w-3.5 text-sky-600" />}
                </div>
                <span className="font-mono font-black text-sky-700 tabular-nums">
                  {(p.score || 0).toLocaleString()}
                </span>
              </div>
            );
          })}
        </div>
      </TabletopSheet>

      <TabletopSheet
        open={activeSheet === 'chat'}
        onClose={() => setActiveSheet(null)}
        title={
          <>
            <MessageCircle className="h-4 w-4" />
            <span>本回合完整猜題紀錄</span>
          </>
        }
        accentClass="bg-slate-900 text-amber-200"
      >
        <div className="max-h-[50dvh] space-y-1.5 overflow-y-auto pr-1 text-[13.5px]">
          {feedMessages.length === 0 ? (
            <div className="py-8 text-center font-bold text-stone-400">
              目前還沒有任何猜題紀錄
            </div>
          ) : (
            feedMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl px-3 py-2 font-bold ${
                  msg.kind === 'solved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : msg.kind === 'close'
                      ? 'border border-amber-200 bg-amber-50 text-amber-800'
                      : msg.kind === 'system'
                        ? 'bg-sky-50 text-sky-800'
                        : 'bg-stone-100 text-stone-700'
                }`}
              >
                {msg.kind === 'solved' || msg.kind === 'close' || msg.kind === 'system' ? (
                  msg.text
                ) : (
                  <>
                    <strong className="text-stone-900">{msg.name || '玩家'}：</strong>
                    {msg.text}
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </TabletopSheet>
    </div>
  );
};
