import type { PlayerState } from '../../platform/types';
import { dealCards, randomPick, shuffle } from '../card-core/deck';
import {
  buildHonorTokenBag,
  buildHouseDeck,
  buildNinjaDeck,
  houseLabel,
  NIGHT_PHASES,
  NINJA_CARD_DEFS,
} from './cards';
import type {
  HouseCard,
  NinjaActionPayload,
  NinjaCardInstance,
  NinjaFxEvent,
  NinjaGameState,
  NinjaHostSecret,
  NinjaHouse,
  NinjaPhaseActionItem,
  NinjaPlayerPublic,
  NinjaPrivateState,
  NinjaSettings,
  QueuedNinjaPlay,
} from './types';

function makeId(prefix: string, now: number): string {
  return `${prefix}_${now}_${Math.floor(Math.random() * 10000)}`;
}

function pushPhaseAction(
  state: NinjaGameState,
  entry: {
    actorId: string;
    card: NinjaCardInstance;
    targetIds: string[];
    effectLabel: string;
    tone: NinjaPhaseActionItem['tone'];
  },
  now: number
): void {
  const summary = state.lastPhaseSummary;
  if (!summary || summary.round !== state.round) return;
  const actorName = state.players[entry.actorId]?.name || '玩家';
  const targetNames = entry.targetIds.map((id) => state.players[id]?.name || '玩家');
  const next: NinjaPhaseActionItem = {
    id: makeId('pa', now),
    round: state.round,
    phase: summary.phase,
    actorId: entry.actorId,
    actorName,
    card: entry.card,
    targetNames,
    effectLabel: entry.effectLabel,
    tone: entry.tone,
    at: now,
  };
  summary.actions = [...(Array.isArray(summary.actions) ? summary.actions : []), next];
}

function pushFx(
  state: NinjaGameState,
  fx: Omit<NinjaFxEvent, 'id' | 'at'>,
  now: number
): void {
  state.lastFx = {
    ...fx,
    id: makeId('fx', now),
    at: now,
  };
}

function pushLog(
  state: NinjaGameState,
  text: string,
  tone: 'info' | 'kill' | 'reveal' | 'trick' | 'win',
  now: number
): void {
  state.logs = [
    ...(state.logs || []),
    { id: makeId('log', now), round: state.round, text, tone, at: now },
  ].slice(-10);
}

function addIntel(
  priv: NinjaPrivateState | undefined,
  round: number,
  text: string,
  now: number
): void {
  if (!priv) return;
  priv.intelNotes = [
    { id: makeId('in', now), round, text, at: now },
    ...(priv.intelNotes || []),
  ].slice(0, 12);
  priv.toast = { id: makeId('nt', now), text, at: now };
}

function setToast(
  priv: NinjaPrivateState | undefined,
  text: string,
  now: number
): void {
  if (!priv) return;
  priv.toast = { id: makeId('nt', now), text, at: now };
}

/**
 * Restores empty arrays/objects stripped by Firebase Realtime Database (`undefined`)
 * so host logic and render code never crash on `.map()`, `.length`, or spread.
 */
export function normalizeNinjaState(state: NinjaGameState): NinjaGameState {
  state.playerOrder = Array.isArray(state.playerOrder)
    ? state.playerOrder
    : Object.keys(state.players || {});
  state.playQueue = Array.isArray(state.playQueue) ? state.playQueue : [];
  state.winnerIds = Array.isArray(state.winnerIds) ? state.winnerIds : [];
  state.logs = Array.isArray(state.logs) ? state.logs : [];
  if (state.lastPhaseSummary) {
    state.lastPhaseSummary.plays = Array.isArray(state.lastPhaseSummary.plays)
      ? state.lastPhaseSummary.plays
      : [];
    state.lastPhaseSummary.actions = Array.isArray(state.lastPhaseSummary.actions)
      ? state.lastPhaseSummary.actions
      : [];
  }
  state.players = state.players || {};
  for (const p of Object.values(state.players)) {
    if (!p) continue;
    p.playedCards = Array.isArray(p.playedCards) ? p.playedCards : [];
  }
  return state;
}

export function normalizeNinjaHostSecret(secret: NinjaHostSecret): NinjaHostSecret {
  secret.houses = secret.houses || {};
  secret.hands = secret.hands || {};
  secret.draftPacks = secret.draftPacks || {};
  secret.draftKept = secret.draftKept || {};
  secret.draftPicks = secret.draftPicks || {};
  secret.callChoices = secret.callChoices || {};
  secret.discards = Array.isArray(secret.discards) ? secret.discards : [];
  secret.tokenBag = Array.isArray(secret.tokenBag) ? secret.tokenBag : [];
  secret.tokensByPlayer = secret.tokensByPlayer || {};
  return secret;
}

export function normalizeNinjaPrivateState(priv: NinjaPrivateState): NinjaPrivateState {
  priv.draftPack = Array.isArray(priv.draftPack) ? priv.draftPack : [];
  priv.hand = Array.isArray(priv.hand) ? priv.hand : [];
  priv.honorTokens = Array.isArray(priv.honorTokens) ? priv.honorTokens : [];
  priv.intelNotes = Array.isArray(priv.intelNotes) ? priv.intelNotes : [];
  if (priv.activePrompt) {
    priv.activePrompt.targetIds = Array.isArray(priv.activePrompt.targetIds)
      ? priv.activePrompt.targetIds
      : [];
    priv.activePrompt.peekedHouses = Array.isArray(priv.activePrompt.peekedHouses)
      ? priv.activePrompt.peekedHouses
      : [];
  }
  return priv;
}

function sumTokens(tokens: number[] | undefined): number {
  if (!tokens) return 0;
  return tokens.reduce((acc, v) => acc + v, 0);
}

function drawHonorToken(hostSecret: NinjaHostSecret): number {
  if (hostSecret.tokenBag.length === 0) {
    hostSecret.tokenBag = buildHonorTokenBag();
  }
  return hostSecret.tokenBag.pop() ?? 2;
}

function grantHonorToken(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  uid: string,
  now: number,
  reason?: string
): void {
  const val = drawHonorToken(hostSecret);
  if (!hostSecret.tokensByPlayer[uid]) hostSecret.tokensByPlayer[uid] = [];
  hostSecret.tokensByPlayer[uid].push(val);
  if (state.players[uid]) {
    state.players[uid].tokenCount = hostSecret.tokensByPlayer[uid].length;
  }
  const priv = privateStates[uid];
  if (priv) {
    priv.honorTokens = [...hostSecret.tokensByPlayer[uid]];
    priv.totalScore = sumTokens(priv.honorTokens);
    if (reason) {
      setToast(priv, `🏅 ${reason}（+${val} 分，保密）`, now);
    }
  }
}

function syncHandPublic(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>
): void {
  for (const uid of state.playerOrder) {
    const pub = state.players[uid];
    if (pub) {
      pub.handCount = (hostSecret.hands[uid] || []).length;
      pub.tokenCount = (hostSecret.tokensByPlayer[uid] || []).length;
    }
    const priv = privateStates[uid];
    if (priv) {
      normalizeNinjaPrivateState(priv);
      priv.hand = [...(hostSecret.hands[uid] || [])];
      priv.draftPack = [...(hostSecret.draftPacks[uid] || [])];
      priv.house = hostSecret.houses[uid];
      priv.honorTokens = [...(hostSecret.tokensByPlayer[uid] || [])];
      priv.totalScore = sumTokens(priv.honorTokens);
    }
  }
  state.discardCount = hostSecret.discards.length;
}

function startNewRound(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  round: number,
  now: number
): void {
  const n = state.playerOrder.length;
  const houseDeck = buildHouseDeck(n);
  const ninjaDeck = buildNinjaDeck();
  const { hands: draftPacks } = dealCards(ninjaDeck, state.playerOrder, 3);

  hostSecret.houses = {};
  hostSecret.hands = {};
  hostSecret.draftPacks = {};
  hostSecret.draftKept = {};
  hostSecret.draftPicks = {};
  hostSecret.callChoices = {};
  hostSecret.discards = [];

  state.round = round;
  state.phase = 'draft_1';
  state.nightPhase = null;
  state.nightPhaseIndex = -1;
  state.playQueue = [];
  state.activeQueueIdx = 0;
  state.pendingKill = null;
  state.lastPhaseSummary = null;
  state.lastFx = null;
  state.lastWinnerHouse = null;
  state.lastWinReason = null;
  state.phaseEndsAt = now + state.actionTimeSec * 1000;

  state.playerOrder.forEach((uid, i) => {
    hostSecret.houses[uid] = houseDeck[i];
    hostSecret.hands[uid] = [];
    hostSecret.draftPacks[uid] = draftPacks[uid] || [];
    hostSecret.draftKept[uid] = [];

    const pub = state.players[uid];
    if (pub) {
      pub.alive = true;
      pub.revealedHouse = null;
      pub.playedCards = [];
      pub.hasSubmitted = false;
      pub.speech = null;
      pub.revealedMastermind = false;
      pub.handCount = 0;
      pub.tokenCount = (hostSecret.tokensByPlayer[uid] || []).length;
    }

    const prevTokens = hostSecret.tokensByPlayer[uid] || [];
    privateStates[uid] = {
      uid,
      round,
      house: houseDeck[i],
      draftPack: [...(draftPacks[uid] || [])],
      hand: [],
      honorTokens: [...prevTokens],
      totalScore: sumTokens(prevTokens),
      intelNotes: [],
      activePrompt: null,
      toast: {
        id: makeId('rd', now),
        text: `🌙 第 ${round} 夜開始！你是【${houseDeck[i].label}】，請挑選 1 張忍者牌`,
        at: now,
      },
    };
  });

  state.discardCount = 0;
  pushLog(state, `🌙 第 ${round} 夜開始！進入輪抽階段`, 'info', now);
  state.updatedAt = now;
}

export function createInitialNinjaGame(
  players: PlayerState[],
  settings: NinjaSettings,
  now: number
): {
  state: NinjaGameState;
  hostSecret: NinjaHostSecret;
  privateStates: Record<string, NinjaPrivateState>;
} {
  const active = shuffle(players.filter((p) => p.online !== false || p.isBot));
  const playerOrder = active.map((p) => p.id);

  const publicPlayers: Record<string, NinjaPlayerPublic> = {};
  const tokensByPlayer: Record<string, number[]> = {};
  for (const p of active) {
    publicPlayers[p.id] = {
      id: p.id,
      name: p.name,
      color: p.color,
      hat: p.hat ?? null,
      isBot: Boolean(p.isBot),
      alive: true,
      revealedHouse: null,
      handCount: 0,
      tokenCount: 0,
      finalScore: null,
      finalTokens: null,
      playedCards: [],
      hasSubmitted: false,
      speech: null,
      revealedMastermind: false,
    };
    tokensByPlayer[p.id] = [];
  }

  const state: NinjaGameState = {
    phase: 'draft_1',
    round: 1,
    targetScore: settings.targetScore || 10,
    actionTimeSec: settings.actionTimeSec || 25,
    autoNextRound: settings.autoNextRound ?? true,
    nightPhase: null,
    nightPhaseIndex: -1,
    playerOrder,
    players: publicPlayers,
    playQueue: [],
    activeQueueIdx: 0,
    pendingKill: null,
    discardCount: 0,
    lastWinnerHouse: null,
    lastWinReason: null,
    winnerIds: [],
    phaseEndsAt: 0,
    logs: [],
    updatedAt: now,
  };

  const hostSecret: NinjaHostSecret = {
    houses: {},
    hands: {},
    draftPacks: {},
    draftKept: {},
    draftPicks: {},
    callChoices: {},
    discards: [],
    tokenBag: buildHonorTokenBag(),
    tokensByPlayer,
  };
  const privateStates: Record<string, NinjaPrivateState> = {};

  startNewRound(state, hostSecret, privateStates, 1, now);
  return { state, hostSecret, privateStates };
}

// ---------- Phase Flow Helpers ----------

function advanceToNextNightPhase(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  now: number
): void {
  state.playQueue = [];
  state.activeQueueIdx = 0;
  state.pendingKill = null;
  hostSecret.callChoices = {};

  for (const uid of state.playerOrder) {
    if (state.players[uid]) state.players[uid].hasSubmitted = false;
    if (privateStates[uid]) privateStates[uid].activePrompt = null;
  }

  for (let nextIdx = state.nightPhaseIndex + 1; nextIdx < NIGHT_PHASES.length; nextIdx++) {
    const phaseDef = NIGHT_PHASES[nextIdx];
    const anyHolder = state.playerOrder.some((uid) => {
      if (!state.players[uid]?.alive) return false;
      return (hostSecret.hands[uid] || []).some((c) => c.timing === phaseDef.id);
    });
    if (anyHolder) {
      state.nightPhaseIndex = nextIdx;
      state.nightPhase = phaseDef.id;
      state.phase = 'phase_call';
      state.phaseEndsAt = now + state.actionTimeSec * 1000;
      pushLog(
        state,
        `${phaseDef.emoji} 進入「${phaseDef.label}」階段！請持有者決定是否出牌`,
        'info',
        now
      );
      state.updatedAt = now;
      return;
    }
  }

  // All 5 night phases complete -> House Reveal & Scoring!
  resolveRoundReveal(state, hostSecret, privateStates, now);
}

function advanceQueue(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  now: number
): void {
  for (const uid of state.playerOrder) {
    if (privateStates[uid]) privateStates[uid].activePrompt = null;
  }
  state.pendingKill = null;

  while (state.activeQueueIdx < state.playQueue.length) {
    const item = state.playQueue[state.activeQueueIdx];
    const actor = state.players[item.playerId];
    if (!item.resolved && actor?.alive) {
      item.step = 'pick_target';
      state.phase = 'phase_resolve';
      state.phaseEndsAt = now + state.actionTimeSec * 1000;

      // Single-target cards auto-skip if no other alive player exists
      if (item.card.type !== 'gravedigger' && item.card.type !== 'shapeshifter') {
        const validOthers = state.playerOrder.filter(
          (id) => id !== actor.id && state.players[id]?.alive
        );
        if (validOthers.length === 0) {
          pushLog(
            state,
            `${NINJA_CARD_DEFS[item.card.type].emoji} ${actor.name} 的「${NINJA_CARD_DEFS[item.card.type].name}」無存活目標，自動跳過`,
            'info',
            now
          );
          pushPhaseAction(
            state,
            {
              actorId: actor.id,
              card: item.card,
              targetIds: [],
              effectLabel: '無存活目標，自動跳過',
              tone: 'info',
            },
            now
          );
          item.resolved = true;
          state.activeQueueIdx += 1;
          continue;
        }
      }
      // Shapeshifter requires 2 other alive players; auto-skip immediately if insufficient
      if (item.card.type === 'shapeshifter') {
        const validOthers = state.playerOrder.filter(
          (id) => id !== actor.id && state.players[id]?.alive
        );
        if (validOthers.length < 2) {
          pushLog(state, `🎭 ${actor.name} 的「易容者」因存活對象不足 2 人，自動跳過`, 'trick', now);
          pushPhaseAction(
            state,
            {
              actorId: actor.id,
              card: item.card,
              targetIds: [],
              effectLabel: '存活對象不足 2 人，自動跳過',
              tone: 'info',
            },
            now
          );
          item.resolved = true;
          state.activeQueueIdx += 1;
          continue;
        }
      }
      // Gravedigger immediately draws 2 discard options into prompt
      if (item.card.type === 'gravedigger') {
        const opts = shuffle(hostSecret.discards).slice(0, 2);
        if (opts.length === 0) {
          pushLog(state, `${actor.name} 的「盜墓者」無牌可挖`, 'trick', now);
          pushPhaseAction(
            state,
            {
              actorId: actor.id,
              card: item.card,
              targetIds: [],
              effectLabel: '棄牌堆無牌可挖，自動跳過',
              tone: 'info',
            },
            now
          );
          item.resolved = true;
          state.activeQueueIdx += 1;
          continue;
        }
        item.step = 'pick_discard';
        if (!privateStates[actor.id]) {
          privateStates[actor.id] = {
            uid: actor.id,
            round: state.round,
            house: hostSecret.houses[actor.id],
            draftPack: [],
            hand: [...(hostSecret.hands[actor.id] || [])],
            honorTokens: [...(hostSecret.tokensByPlayer[actor.id] || [])],
            totalScore: sumTokens(hostSecret.tokensByPlayer[actor.id]),
            intelNotes: [],
            activePrompt: null,
            toast: null,
          };
        }
        privateStates[actor.id].activePrompt = {
          kind: 'gravedigger_pick',
          cardId: item.card.id,
          targetIds: [],
          peekedHouses: [],
          discardOptions: opts,
        };
      }
      // Thief & Judge publicly reveal own House immediately when resolving
      if (item.card.type === 'thief' || item.card.type === 'judge') {
        actor.revealedHouse = hostSecret.houses[actor.id];
        pushLog(
          state,
          `📢 ${actor.name} 亮出【${actor.revealedHouse.label}】發動「${NINJA_CARD_DEFS[item.card.type].name}」！`,
          'reveal',
          now
        );
      }

      state.updatedAt = now;
      return;
    }
    item.resolved = true;
    state.activeQueueIdx += 1;
  }

  advanceToNextNightPhase(state, hostSecret, privateStates, now);
}

function finalizeKill(
  state: NinjaGameState,
  _hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  targetId: string,
  sourceLabel: string,
  now: number,
  options?: { isReflect?: boolean; actorId?: string; card?: NinjaCardInstance }
): void {
  const victim = state.players[targetId];
  if (!victim || !victim.alive) return;
  victim.alive = false;
  pushLog(state, `💀 ${victim.name} 被「${sourceLabel}」斬殺！`, 'kill', now);
  setToast(privateStates[targetId], `💀 你在黑夜中陣亡了（流派暫不公開）`, now);
  const actionCard = options?.card || state.playQueue[state.activeQueueIdx]?.card;
  if (actionCard && options?.actorId) {
    pushPhaseAction(
      state,
      {
        actorId: options.actorId,
        card: actionCard,
        targetIds: [targetId],
        effectLabel: options.isReflect ? '打出「還施僧」反殺！' : '斬殺了目標',
        tone: 'kill',
      },
      now
    );
  }
  if (options?.isReflect) {
    const actorName = options.actorId ? state.players[options.actorId]?.name || '還施僧' : '還施僧';
    pushFx(
      state,
      {
        kind: 'reflect',
        title: '還施僧反殺！',
        subtitle: `${actorName} 反殺了 ${victim.name}`,
        actorId: options.actorId,
        targetIds: [targetId],
        swapNames: [actorName, victim.name],
      },
      now
    );
  } else {
    pushFx(
      state,
      {
        kind: 'kill',
        title: '一刀斬殺！',
        subtitle: `${victim.name} 被「${sourceLabel}」斬殺`,
        actorId: options?.actorId,
        targetIds: [targetId],
      },
      now
    );
  }
}

function attemptKill(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  attackerId: string,
  targetId: string,
  sourceLabel: string,
  now: number
): void {
  const target = state.players[targetId];
  if (!target || !target.alive) {
    finishCurrentQueueItem(state, hostSecret, privateStates, now);
    return;
  }
  const reacts = (hostSecret.hands[targetId] || []).filter(
    (c) => c.timing === 'react'
  );
  if (reacts.length > 0) {
    state.phase = 'react_window';
    state.pendingKill = {
      attackerId,
      targetId,
      sourceLabel,
      availableReacts: reacts,
      expiresAt: now + 15_000,
    };
    state.phaseEndsAt = now + 15_000;
    setToast(
      privateStates[targetId],
      `⚡ 你即將被「${sourceLabel}」擊殺！是否發動反制牌？`,
      now
    );
    state.updatedAt = now;
    return;
  }
  finalizeKill(state, hostSecret, privateStates, targetId, sourceLabel, now, {
    actorId: attackerId,
  });
  finishCurrentQueueItem(state, hostSecret, privateStates, now);
}

function finishCurrentQueueItem(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  now: number
): void {
  const cur = state.playQueue[state.activeQueueIdx];
  if (cur) cur.resolved = true;
  state.activeQueueIdx += 1;
  syncHandPublic(state, hostSecret, privateStates);
  advanceQueue(state, hostSecret, privateStates, now);
}

function beginPhaseResolve(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  now: number
): void {
  const queue: QueuedNinjaPlay[] = [];
  for (const uid of state.playerOrder) {
    const actor = state.players[uid];
    if (!actor?.alive) continue;
    const chosenIds = hostSecret.callChoices[uid] || [];
    const remainingHand: NinjaCardInstance[] = [];
    for (const card of hostSecret.hands[uid] || []) {
      if (chosenIds.includes(card.id) && card.timing === state.nightPhase) {
        queue.push({ playerId: uid, card, resolved: false });
        actor.playedCards = [...actor.playedCards, card];
      } else {
        remainingHand.push(card);
      }
    }
    hostSecret.hands[uid] = remainingHand;
  }

  queue.sort((a, b) => a.card.priority - b.card.priority);
  state.playQueue = queue;
  state.activeQueueIdx = 0;
  syncHandPublic(state, hostSecret, privateStates);

  const curPhase = state.nightPhase;
  const phaseDef = curPhase ? NIGHT_PHASES.find((p) => p.id === curPhase) : null;
  if (curPhase && phaseDef) {
    state.lastPhaseSummary = {
      id: makeId('ps', now),
      round: state.round,
      phase: curPhase,
      label: phaseDef.label,
      plays: queue.map((q) => ({
        playerId: q.playerId,
        playerName: state.players[q.playerId]?.name || '玩家',
        card: q.card,
      })),
      actions: [],
      at: now,
    };
  }

  if (queue.length === 0) {
    pushLog(
      state,
      `${phaseDef ? `「${phaseDef.label}」` : '本階段'}無人出牌，跳至下一階段`,
      'info',
      now
    );
    advanceToNextNightPhase(state, hostSecret, privateStates, now);
    return;
  }
  const summaryText = queue
    .map((q) => {
      const name = state.players[q.playerId]?.name || '玩家';
      const def = NINJA_CARD_DEFS[q.card.type];
      return `${name}「${def.name}${q.card.priority ? `(${q.card.priority})` : ''}」`;
    })
    .join('、');
  pushLog(
    state,
    `📜 ${phaseDef ? `「${phaseDef.label}」` : '本階段'}出牌：${summaryText}`,
    'reveal',
    now
  );
  advanceQueue(state, hostSecret, privateStates, now);
}

function resolveRoundReveal(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  now: number
): void {
  state.phase = 'round_reveal';
  state.nightPhase = null;
  state.pendingKill = null;

  // Reveal all surviving players' House cards (and check Mastermind!)
  const survivingLotus: number[] = [];
  const survivingCrane: number[] = [];
  let mastermindWinner: { uid: string; house: NinjaHouse } | null = null;

  for (const uid of state.playerOrder) {
    const pub = state.players[uid];
    const house = hostSecret.houses[uid];
    if (!pub || !house) continue;
    if (pub.alive) {
      pub.revealedHouse = house;
      if (house.house === 'lotus') survivingLotus.push(house.rank);
      else if (house.house === 'crane') survivingCrane.push(house.rank);

      const hasMastermind = (hostSecret.hands[uid] || []).some(
        (c) => c.type === 'mastermind'
      );
      if (hasMastermind) {
        pub.revealedMastermind = true;
        mastermindWinner = { uid, house: house.house };
      }
    }
  }

  survivingLotus.sort((a, b) => a - b);
  survivingCrane.sort((a, b) => a - b);

  let winnerHouse: NinjaHouse | 'tie' | 'none' = 'none';
  let winReason = '';

  if (mastermindWinner) {
    winnerHouse = mastermindWinner.house;
    const ownerName = state.players[mastermindWinner.uid]?.name || '玩家';
    winReason =
      winnerHouse === 'ronin'
        ? `👑 浪人「${ownerName}」持有首腦存活，獨得勝利！`
        : `👑 「${ownerName}」持有首腦存活，${houseLabel(winnerHouse)}直接獲勝！`;
  } else if (survivingLotus.length === 0 && survivingCrane.length === 0) {
    winnerHouse = 'tie';
    winReason = '兩派全軍覆沒！平手！';
  } else {
    const maxLen = Math.max(survivingLotus.length, survivingCrane.length);
    let decided = false;
    for (let i = 0; i < maxLen; i++) {
      const l = survivingLotus[i] ?? 999;
      const c = survivingCrane[i] ?? 999;
      if (l < c) {
        winnerHouse = 'lotus';
        winReason = `蓮花派存活階級最高（蓮花 ${l} 號）獲勝！`;
        decided = true;
        break;
      }
      if (c < l) {
        winnerHouse = 'crane';
        winReason = `仙鶴派存活階級最高（仙鶴 ${c} 號）獲勝！`;
        decided = true;
        break;
      }
    }
    if (!decided) {
      winnerHouse = 'tie';
      winReason = '兩派存活階級完全相同！平手，所有存活者各得 1 枚標記！';
    }
  }

  state.lastWinnerHouse = winnerHouse;
  state.lastWinReason = winReason;
  pushLog(state, `🌅 揭示時刻！${winReason}`, 'win', now);

  // Award Honor tokens
  for (const uid of state.playerOrder) {
    const pub = state.players[uid];
    const house = hostSecret.houses[uid];
    if (!pub || !house) continue;

    if (mastermindWinner && mastermindWinner.house === 'ronin') {
      if (uid === mastermindWinner.uid) {
        grantHonorToken(state, hostSecret, privateStates, uid, now, '首腦浪人獨勝');
      }
      continue;
    }

    if (winnerHouse === 'tie') {
      if (pub.alive) {
        grantHonorToken(state, hostSecret, privateStates, uid, now, '平手存活獎勵');
      }
    } else if (house.house === winnerHouse) {
      grantHonorToken(
        state,
        hostSecret,
        privateStates,
        uid,
        now,
        `${houseLabel(winnerHouse)}獲勝`
      );
    } else if (house.house === 'ronin' && pub.alive) {
      grantHonorToken(state, hostSecret, privateStates, uid, now, '浪人存活獎勵');
    }
  }

  // Check if anyone reached targetScore!
  let maxScore = 0;
  for (const uid of state.playerOrder) {
    maxScore = Math.max(maxScore, sumTokens(hostSecret.tokensByPlayer[uid]));
  }

  if (maxScore >= state.targetScore) {
    state.phase = 'finished';
    state.winnerIds = state.playerOrder.filter(
      (uid) => sumTokens(hostSecret.tokensByPlayer[uid]) === maxScore
    );
    state.phaseEndsAt = 0;
    for (const uid of state.playerOrder) {
      const pub = state.players[uid];
      if (!pub) continue;
      pub.revealedHouse = hostSecret.houses[uid];
      pub.finalTokens = [...(hostSecret.tokensByPlayer[uid] || [])];
      pub.finalScore = sumTokens(pub.finalTokens);
    }
    const winNames = state.winnerIds
      .map((id) => state.players[id]?.name || '')
      .join('、');
    pushLog(state, `🏆 遊戲結束！${winNames} 以 ${maxScore} 分奪冠！`, 'win', now);
  } else {
    state.phaseEndsAt = state.autoNextRound ? now + 5_500 : 0;
  }

  syncHandPublic(state, hostSecret, privateStates);
  state.updatedAt = now;
}

// ---------- Action Handler ----------

export function applyNinjaAction(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  action: NinjaActionPayload,
  now: number
): boolean {
  if (state.phase === 'finished') return false;
  normalizeNinjaState(state);
  normalizeNinjaHostSecret(hostSecret);
  const actor = state.players[action.uid];
  if (!actor) return false;

  if (action.type === 'say') {
    const text = (action.text || '').trim().slice(0, 26);
    if (!text) return false;
    actor.speech = {
      id: makeId('sp', now),
      text,
      tone: action.tone || 'neutral',
      at: now,
    };
    state.updatedAt = now;
    return true;
  }

  if (action.type === 'next_round') {
    if (state.phase !== 'round_reveal') return false;
    startNewRound(state, hostSecret, privateStates, state.round + 1, now);
    return true;
  }

  if (action.type === 'draft_pick') {
    if (state.phase !== 'draft_1' && state.phase !== 'draft_2') return false;
    if (hostSecret.draftPicks[action.uid]) return false;
    const pack = hostSecret.draftPacks[action.uid] || [];
    const pick = pack.find((c) => c.id === action.cardId) || pack[0];
    if (!pick) return false;

    hostSecret.draftPicks[action.uid] = pick.id;
    actor.hasSubmitted = true;

    // Wait until all players have picked
    const allPicked = state.playerOrder.every((uid) => Boolean(hostSecret.draftPicks[uid]));
    if (!allPicked) {
      state.updatedAt = now;
      return true;
    }

    if (state.phase === 'draft_1') {
      // Keep 1, pass remaining 2 to the LEFT (next player index)
      const nextPacks: Record<string, NinjaCardInstance[]> = {};
      state.playerOrder.forEach((uid, idx) => {
        const pickedId = hostSecret.draftPicks[uid];
        const curPack = hostSecret.draftPacks[uid] || [];
        const chosen = curPack.find((c) => c.id === pickedId) || curPack[0];
        const rest = curPack.filter((c) => c.id !== chosen.id);
        hostSecret.draftKept[uid] = [chosen];
        const leftUid = state.playerOrder[(idx + 1) % state.playerOrder.length];
        nextPacks[leftUid] = rest;
        if (state.players[uid]) state.players[uid].hasSubmitted = false;
      });
      hostSecret.draftPacks = nextPacks;
      hostSecret.draftPicks = {};
      state.phase = 'draft_2';
      state.phaseEndsAt = now + state.actionTimeSec * 1000;
      pushLog(state, '左傳剩餘 2 張，請再挑選最後 1 張！', 'info', now);
    } else {
      // Keep 2nd card, discard last card face-down to center
      state.playerOrder.forEach((uid) => {
        const pickedId = hostSecret.draftPicks[uid];
        const curPack = hostSecret.draftPacks[uid] || [];
        const chosen = curPack.find((c) => c.id === pickedId) || curPack[0];
        const discarded = curPack.filter((c) => c.id !== chosen.id);
        hostSecret.hands[uid] = [...(hostSecret.draftKept[uid] || []), chosen];
        hostSecret.draftKept[uid] = [];
        hostSecret.draftPacks[uid] = [];
        hostSecret.discards.push(...discarded);
        if (state.players[uid]) state.players[uid].hasSubmitted = false;
      });
      hostSecret.draftPicks = {};
      state.nightPhaseIndex = -1;
      advanceToNextNightPhase(state, hostSecret, privateStates, now);
    }

    syncHandPublic(state, hostSecret, privateStates);
    state.updatedAt = now;
    return true;
  }

  if (action.type === 'phase_call') {
    if (state.phase !== 'phase_call' || !state.nightPhase) return false;
    if (actor.hasSubmitted || !actor.alive) return false;
    const validIds = (hostSecret.hands[action.uid] || [])
      .filter((c) => c.timing === state.nightPhase)
      .map((c) => c.id);
    const chosen = (action.cardIds || []).filter((id) => validIds.includes(id));
    hostSecret.callChoices[action.uid] = chosen;
    actor.hasSubmitted = true;

    const allAliveDecided = state.playerOrder.every((uid) => {
      const p = state.players[uid];
      return !p?.alive || p.hasSubmitted;
    });
    if (allAliveDecided) {
      beginPhaseResolve(state, hostSecret, privateStates, now);
    } else {
      state.updatedAt = now;
    }
    return true;
  }

  if (action.type === 'resolve_target') {
    if (state.phase !== 'phase_resolve') return false;
    const item = state.playQueue[state.activeQueueIdx];
    if (!item || item.playerId !== action.uid || item.step !== 'pick_target') {
      return false;
    }
    const cardType = item.card.type;
    if (!privateStates[action.uid]) {
      privateStates[action.uid] = {
        uid: action.uid,
        round: state.round,
        house: hostSecret.houses[action.uid],
        draftPack: [],
        hand: [...(hostSecret.hands[action.uid] || [])],
        honorTokens: [...(hostSecret.tokensByPlayer[action.uid] || [])],
        totalScore: sumTokens(hostSecret.tokensByPlayer[action.uid]),
        intelNotes: [],
        activePrompt: null,
        toast: null,
      };
    }
    const priv = privateStates[action.uid];

    // Shapeshifter picks 2 distinct other alive players
    if (cardType === 'shapeshifter') {
      const tids = Array.from(
        new Set(
          (action.targetIds || []).filter(
            (id) =>
              id &&
              id !== action.uid &&
              state.players[id] &&
              state.players[id].alive
          )
        )
      );
      if (tids.length < 2) return false;
      const [idA, idB] = tids;
      const houseA = hostSecret.houses[idA];
      const houseB = hostSecret.houses[idB];
      const nameA = state.players[idA]?.name || '';
      const nameB = state.players[idB]?.name || '';
      item.step = 'decide';
      item.peekTargetIds = [idA, idB];
      state.phaseEndsAt = now + state.actionTimeSec * 1000;
      priv.activePrompt = {
        kind: 'shapeshifter_decide',
        cardId: item.card.id,
        targetIds: [idA, idB],
        peekedHouses: [
          { playerId: idA, playerName: nameA, house: houseA },
          { playerId: idB, playerName: nameB, house: houseB },
        ],
      };
      addIntel(
        priv,
        state.round,
        `易容者：偷看 ${nameA}（${houseA.label}）與 ${nameB}（${houseB.label}）`,
        now
      );
      state.updatedAt = now;
      return true;
    }

    const targetId = action.targetId || '';
    if (
      !targetId ||
      targetId === action.uid ||
      !state.players[targetId] ||
      !state.players[targetId].alive
    ) {
      return false;
    }
    const target = state.players[targetId];
    const targetHouse: HouseCard = hostSecret.houses[targetId];

    if (cardType === 'spy') {
      addIntel(priv, state.round, `密探：${target.name} 是【${targetHouse.label}】`, now);
      pushLog(state, `🕵️ ${actor.name} 偷看了 ${target.name} 的流派牌`, 'info', now);
      pushPhaseAction(
        state,
        {
          actorId: action.uid,
          card: item.card,
          targetIds: [targetId],
          effectLabel: '偷看了流派牌',
          tone: 'info',
        },
        now
      );
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }

    if (cardType === 'mystic') {
      const tHand = hostSecret.hands[targetId] || [];
      const peekCard = randomPick(tHand);
      const cardText = peekCard
        ? `${NINJA_CARD_DEFS[peekCard.type].name}${peekCard.priority ? `(${peekCard.priority})` : ''}`
        : '無手牌';
      addIntel(
        priv,
        state.round,
        `隱士：${target.name} 是【${targetHouse.label}】，手上有「${cardText}」`,
        now
      );
      pushLog(state, `🔮 ${actor.name} 占卜了 ${target.name} 的身分與手牌`, 'info', now);
      pushPhaseAction(
        state,
        {
          actorId: action.uid,
          card: item.card,
          targetIds: [targetId],
          effectLabel: '占卜了流派與手牌',
          tone: 'info',
        },
        now
      );
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }

    if (cardType === 'troublemaker') {
      item.step = 'decide';
      item.peekTargetIds = [targetId];
      state.phaseEndsAt = now + state.actionTimeSec * 1000;
      priv.activePrompt = {
        kind: 'troublemaker_decide',
        cardId: item.card.id,
        targetIds: [targetId],
        peekedHouses: [
          { playerId: targetId, playerName: target.name, house: targetHouse },
        ],
      };
      addIntel(
        priv,
        state.round,
        `攪局者：${target.name} 是【${targetHouse.label}】`,
        now
      );
      state.updatedAt = now;
      return true;
    }

    if (cardType === 'spirit_merchant') {
      const targetTokens = hostSecret.tokensByPlayer[targetId] || [];
      const peekIdx =
        targetTokens.length > 0 ? Math.floor(Math.random() * targetTokens.length) : -1;
      const peekVal = peekIdx >= 0 ? targetTokens[peekIdx] : null;
      item.step = 'decide';
      item.peekTargetIds = [targetId];
      state.phaseEndsAt = now + state.actionTimeSec * 1000;
      priv.activePrompt = {
        kind: 'spirit_merchant_decide',
        cardId: item.card.id,
        targetIds: [targetId],
        peekedHouses: [
          { playerId: targetId, playerName: target.name, house: targetHouse },
        ],
        peekedTokenCount: targetTokens.length,
        ...(peekIdx >= 0 ? { peekedTokenIndex: peekIdx } : {}),
        ...(peekVal !== null ? { peekedTokenValue: peekVal } : {}),
      };
      addIntel(
        priv,
        state.round,
        `靈魂商人：${target.name} 是【${targetHouse.label}】${peekVal !== null ? `（標記 ${peekVal} 分）` : ''}`,
        now
      );
      state.updatedAt = now;
      return true;
    }

    if (cardType === 'thief') {
      const myTokens = hostSecret.tokensByPlayer[action.uid] || [];
      const tTokens = hostSecret.tokensByPlayer[targetId] || [];
      if (sumTokens(tTokens) > sumTokens(myTokens) && tTokens.length > 0) {
        const stolenIdx = Math.floor(Math.random() * tTokens.length);
        const [stolen] = tTokens.splice(stolenIdx, 1);
        myTokens.push(stolen);
        hostSecret.tokensByPlayer[action.uid] = myTokens;
        hostSecret.tokensByPlayer[targetId] = tTokens;
        setToast(priv, `🦝 成功從 ${target.name} 偷走 1 枚標記（+${stolen} 分）！`, now);
        setToast(privateStates[targetId], `🦝 ${actor.name} 偷走了你 1 枚榮譽標記！`, now);
        pushLog(state, `🦝 ${actor.name} 偷走了 ${target.name} 的 1 枚榮譽標記！`, 'trick', now);
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: [targetId],
            effectLabel: '偷走了 1 枚榮譽標記',
            tone: 'trick',
          },
          now
        );
        pushFx(
          state,
          {
            kind: 'steal_token',
            title: '暗中竊取！',
            subtitle: `${actor.name} 從 ${target.name} 偷走 1 枚標記`,
            actorId: action.uid,
            targetIds: [targetId],
            swapNames: [target.name, actor.name],
          },
          now
        );
      } else {
        pushLog(state, `🦝 ${actor.name} 沒找到分數更高的目標`, 'trick', now);
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: [targetId],
            effectLabel: '目標分數未較高，未偷取',
            tone: 'info',
          },
          now
        );
      }
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }

    if (cardType === 'judge') {
      attemptKill(state, hostSecret, privateStates, action.uid, targetId, `${actor.name}・審判者`, now);
      return true;
    }

    if (cardType === 'blind_assassin') {
      attemptKill(
        state,
        hostSecret,
        privateStates,
        action.uid,
        targetId,
        `${actor.name}・盲眼刺客`,
        now
      );
      return true;
    }

    if (cardType === 'shinobi') {
      item.step = 'decide';
      item.peekTargetIds = [targetId];
      state.phaseEndsAt = now + state.actionTimeSec * 1000;
      priv.activePrompt = {
        kind: 'shinobi_decide',
        cardId: item.card.id,
        targetIds: [targetId],
        peekedHouses: [
          { playerId: targetId, playerName: target.name, house: targetHouse },
        ],
      };
      addIntel(
        priv,
        state.round,
        `上忍偵查：${target.name} 是【${targetHouse.label}】`,
        now
      );
      state.updatedAt = now;
      return true;
    }

    return false;
  }

  if (action.type === 'resolve_decision') {
    if (state.phase !== 'phase_resolve') return false;
    const item = state.playQueue[state.activeQueueIdx];
    if (!item || item.playerId !== action.uid) return false;
    const priv = privateStates[action.uid];
    const prompt = priv?.activePrompt;
    if (!prompt) {
      if (item.step === 'decide' && action.confirm === false) {
        finishCurrentQueueItem(state, hostSecret, privateStates, now);
        return true;
      }
      return false;
    }

    if (prompt.kind === 'gravedigger_pick') {
      const picked =
        prompt.discardOptions?.find((c) => c.id === action.cardId) ||
        prompt.discardOptions?.[0];
      if (picked) {
        hostSecret.discards = hostSecret.discards.filter((c) => c.id !== picked.id);
        hostSecret.hands[action.uid] = [...(hostSecret.hands[action.uid] || []), picked];
        setToast(
          priv,
          `⚰️ 盜墓獲得「${NINJA_CARD_DEFS[picked.type].name}」！`,
          now
        );
        pushLog(state, `⚰️ ${actor.name} 從棄牌堆挖回了 1 張忍者牌`, 'trick', now);
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: [],
            effectLabel: '從棄牌堆取回 1 張忍者牌',
            tone: 'trick',
          },
          now
        );
      }
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }

    if (prompt.kind === 'shapeshifter_decide') {
      const [idA, idB] = prompt.targetIds;
      if (action.confirm && idA && idB) {
        const tmp = hostSecret.houses[idA];
        hostSecret.houses[idA] = hostSecret.houses[idB];
        hostSecret.houses[idB] = tmp;
        // Update already-revealed house cards if visible
        if (state.players[idA]?.revealedHouse) {
          state.players[idA].revealedHouse = hostSecret.houses[idA];
        }
        if (state.players[idB]?.revealedHouse) {
          state.players[idB].revealedHouse = hostSecret.houses[idB];
        }
        const nameA = state.players[idA]?.name || '玩家';
        const nameB = state.players[idB]?.name || '玩家';
        pushLog(
          state,
          `🎭 ${actor.name} 秘密對調了 ${nameA} 與 ${nameB} 的流派！`,
          'trick',
          now
        );
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: [idA, idB],
            effectLabel: '秘密對調了流派牌',
            tone: 'trick',
          },
          now
        );
        pushFx(
          state,
          {
            kind: 'swap_house',
            title: '流派對調！',
            subtitle: `${actor.name} 交換了 ${nameA} ⇄ ${nameB} 的流派`,
            actorId: action.uid,
            targetIds: [idA, idB],
            swapNames: [nameA, nameB],
          },
          now
        );
      } else {
        pushLog(state, `🎭 ${actor.name} 查探後沒有交換流派`, 'trick', now);
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: [idA, idB].filter(Boolean),
            effectLabel: '查探後未交換流派',
            tone: 'info',
          },
          now
        );
      }
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }

    if (prompt.kind === 'troublemaker_decide') {
      const tid = prompt.targetIds[0];
      if (action.confirm && tid && state.players[tid]) {
        state.players[tid].revealedHouse = hostSecret.houses[tid];
        pushLog(
          state,
          `📢 ${actor.name} 強制公開了 ${state.players[tid].name} 的流派：【${hostSecret.houses[tid].label}】！`,
          'reveal',
          now
        );
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: [tid],
            effectLabel: `強制公開流派【${hostSecret.houses[tid].label}】`,
            tone: 'reveal',
          },
          now
        );
      } else {
        pushLog(state, `📢 ${actor.name} 選擇保留秘密`, 'trick', now);
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: tid ? [tid] : [],
            effectLabel: '選擇保留秘密',
            tone: 'info',
          },
          now
        );
      }
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }

    if (prompt.kind === 'spirit_merchant_decide') {
      const tid = prompt.targetIds[0];
      const myT = hostSecret.tokensByPlayer[action.uid] || [];
      const oppT = hostSecret.tokensByPlayer[tid] || [];
      if (action.confirm && myT.length > 0 && oppT.length > 0) {
        const i = Math.floor(Math.random() * myT.length);
        let j =
          typeof prompt.peekedTokenIndex === 'number' &&
          prompt.peekedTokenIndex >= 0 &&
          prompt.peekedTokenIndex < oppT.length &&
          (prompt.peekedTokenValue === undefined ||
            oppT[prompt.peekedTokenIndex] === prompt.peekedTokenValue)
            ? prompt.peekedTokenIndex
            : prompt.peekedTokenValue !== undefined
              ? oppT.indexOf(prompt.peekedTokenValue)
              : -1;
        if (j < 0) j = Math.floor(Math.random() * oppT.length);
        const tmp = myT[i];
        myT[i] = oppT[j];
        oppT[j] = tmp;
        const targetName = state.players[tid]?.name || '對手';
        setToast(
          priv,
          `🏮 已與 ${targetName} 交換 1 枚榮譽標記（${oppT[j]} 分 → ${myT[i]} 分）`,
          now
        );
        setToast(
          privateStates[tid],
          `🏮 ${actor.name} 以「靈魂商人」與你交換了 1 枚榮譽標記！`,
          now
        );
        pushLog(
          state,
          `🏮 ${actor.name} 與 ${targetName} 交換了 1 枚榮譽標記！`,
          'trick',
          now
        );
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: [tid],
            effectLabel: '交換了 1 枚榮譽標記',
            tone: 'trick',
          },
          now
        );
        pushFx(
          state,
          {
            kind: 'swap_token',
            title: '標記交換！',
            subtitle: `${actor.name} ⇄ ${targetName} 交換了榮譽標記`,
            actorId: action.uid,
            targetIds: [tid],
            swapNames: [actor.name, targetName],
          },
          now
        );
      } else {
        pushLog(state, `🏮 ${actor.name} 沒有交換榮譽標記`, 'trick', now);
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: tid ? [tid] : [],
            effectLabel: '未交換標記',
            tone: 'info',
          },
          now
        );
      }
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }

    if (prompt.kind === 'shinobi_decide') {
      const tid = prompt.targetIds[0];
      if (action.confirm && tid) {
        attemptKill(
          state,
          hostSecret,
          privateStates,
          action.uid,
          tid,
          `${actor.name}・上忍`,
          now
        );
      } else {
        pushLog(state, `🥷 ${actor.name} 收刀放過了目標`, 'info', now);
        pushPhaseAction(
          state,
          {
            actorId: action.uid,
            card: item.card,
            targetIds: tid ? [tid] : [],
            effectLabel: '收刀放過目標',
            tone: 'info',
          },
          now
        );
        finishCurrentQueueItem(state, hostSecret, privateStates, now);
      }
      return true;
    }

    return false;
  }

  if (action.type === 'react_choice') {
    if (state.phase !== 'react_window' || !state.pendingKill) return false;
    const pk = state.pendingKill;
    if (action.uid !== pk.targetId) return false;

    const chosen = action.cardId
      ? (pk.availableReacts || []).find((c) => c.id === action.cardId)
      : null;
    if (chosen) {
      // Remove used reaction card from target's hand
      hostSecret.hands[pk.targetId] = (hostSecret.hands[pk.targetId] || []).filter(
        (c) => c.id !== chosen.id
      );
      state.players[pk.targetId].playedCards = [
        ...state.players[pk.targetId].playedCards,
        chosen,
      ];

      if (chosen.type === 'mirror_monk') {
        pushLog(
          state,
          `🪞 ${state.players[pk.targetId].name} 打出「還施僧」，反殺 ${state.players[pk.attackerId]?.name}！`,
          'kill',
          now
        );
        finalizeKill(
          state,
          hostSecret,
          privateStates,
          pk.attackerId,
          '還施僧反擊',
          now,
          { isReflect: true, actorId: pk.targetId, card: chosen }
        );
      } else if (chosen.type === 'martyr') {
        finalizeKill(state, hostSecret, privateStates, pk.targetId, pk.sourceLabel, now, {
          actorId: pk.attackerId,
        });
        grantHonorToken(
          state,
          hostSecret,
          privateStates,
          pk.targetId,
          now,
          '殉道者額外獎勵'
        );
        pushLog(
          state,
          `🕯️ ${state.players[pk.targetId].name} 發動「殉道者」，獲得 1 枚榮譽標記！`,
          'trick',
          now
        );
        pushPhaseAction(
          state,
          {
            actorId: pk.targetId,
            card: chosen,
            targetIds: [],
            effectLabel: '發動「殉道者」獲得榮譽標記',
            tone: 'trick',
          },
          now
        );
      }
    } else {
      finalizeKill(state, hostSecret, privateStates, pk.targetId, pk.sourceLabel, now, {
        actorId: pk.attackerId,
      });
    }

    finishCurrentQueueItem(state, hostSecret, privateStates, now);
    return true;
  }

  return false;
}

// ---------- Timer & Bot Auto-Driver ----------

export function tickNinjaSimulation(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  now: number
): boolean {
  if (state.phase === 'finished') return false;
  normalizeNinjaState(state);
  normalizeNinjaHostSecret(hostSecret);

  if (state.phase === 'round_reveal') {
    if (state.autoNextRound && state.phaseEndsAt > 0 && now >= state.phaseEndsAt) {
      startNewRound(state, hostSecret, privateStates, state.round + 1, now);
      return true;
    }
    return false;
  }

  if (state.phaseEndsAt <= 0 || now < state.phaseEndsAt) {
    return false;
  }

  // Timeout fallbacks so the room never stalls
  if (state.phase === 'draft_1' || state.phase === 'draft_2') {
    const startPhase = state.phase;
    let changed = false;
    for (const uid of state.playerOrder) {
      if (state.phase !== startPhase) break;
      if (!hostSecret.draftPicks[uid]) {
        const pick = randomPick(hostSecret.draftPacks[uid] || []);
        if (pick) {
          applyNinjaAction(
            state,
            hostSecret,
            privateStates,
            { uid, type: 'draft_pick', cardId: pick.id },
            now
          );
          changed = true;
        }
      }
    }
    return changed;
  }

  if (state.phase === 'phase_call') {
    const startNightPhase = state.nightPhase;
    let changed = false;
    for (const uid of state.playerOrder) {
      if (state.phase !== 'phase_call' || state.nightPhase !== startNightPhase) {
        break;
      }
      const p = state.players[uid];
      if (p?.alive && !p.hasSubmitted) {
        applyNinjaAction(
          state,
          hostSecret,
          privateStates,
          { uid, type: 'phase_call', cardIds: [] },
          now
        );
        changed = true;
      }
    }
    return changed;
  }

  if (state.phase === 'react_window' && state.pendingKill) {
    return applyNinjaAction(
      state,
      hostSecret,
      privateStates,
      { uid: state.pendingKill.targetId, type: 'react_choice' },
      now
    );
  }

  if (state.phase === 'phase_resolve') {
    const item = state.playQueue[state.activeQueueIdx];
    if (!item) {
      advanceQueue(state, hostSecret, privateStates, now);
      return true;
    }
    if (item.step === 'pick_target') {
      const others = state.playerOrder.filter(
        (id) => id !== item.playerId && state.players[id]?.alive
      );
      if (item.card.type === 'shapeshifter') {
        if (others.length >= 2) {
          return applyNinjaAction(
            state,
            hostSecret,
            privateStates,
            { uid: item.playerId, type: 'resolve_target', targetIds: others.slice(0, 2) },
            now
          );
        }
        finishCurrentQueueItem(state, hostSecret, privateStates, now);
        return true;
      }
      if (others.length > 0) {
        return applyNinjaAction(
          state,
          hostSecret,
          privateStates,
          { uid: item.playerId, type: 'resolve_target', targetId: randomPick(others)! },
          now
        );
      }
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }
    const prompt = privateStates[item.playerId]?.activePrompt;
    if (!prompt) {
      finishCurrentQueueItem(state, hostSecret, privateStates, now);
      return true;
    }
    if (prompt.kind === 'gravedigger_pick') {
      return applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        {
          uid: item.playerId,
          type: 'resolve_decision',
          cardId: prompt.discardOptions?.[0]?.id,
        },
        now
      );
    }
    return applyNinjaAction(
      state,
      hostSecret,
      privateStates,
      { uid: item.playerId, type: 'resolve_decision', confirm: false },
      now
    );
  }

  return false;
}

export function chooseBotAction(
  state: NinjaGameState,
  hostSecret: NinjaHostSecret,
  privateStates: Record<string, NinjaPrivateState>,
  botId: string
): NinjaActionPayload | null {
  if (state.phase === 'draft_1' || state.phase === 'draft_2') {
    if (hostSecret.draftPicks[botId]) return null;
    const pick = randomPick(hostSecret.draftPacks[botId] || []);
    return pick ? { uid: botId, type: 'draft_pick', cardId: pick.id } : null;
  }

  if (state.phase === 'phase_call' && state.nightPhase) {
    if (!state.players[botId]?.alive || state.players[botId]?.hasSubmitted) return null;
    const matching = (hostSecret.hands[botId] || []).filter(
      (c) => c.timing === state.nightPhase
    );
    return {
      uid: botId,
      type: 'phase_call',
      cardIds: matching.map((c) => c.id),
    };
  }

  if (state.phase === 'react_window' && state.pendingKill?.targetId === botId) {
    const react = (state.pendingKill.availableReacts || [])[0];
    return {
      uid: botId,
      type: 'react_choice',
      cardId: react?.id,
    };
  }

  if (state.phase === 'phase_resolve') {
    const item = state.playQueue[state.activeQueueIdx];
    if (!item || item.playerId !== botId) return null;
    const others = state.playerOrder.filter(
      (id) => id !== botId && state.players[id]?.alive
    );
    if (item.step === 'pick_target') {
      if (item.card.type === 'shapeshifter') {
        if (others.length < 2) return null;
        const shuffled = shuffle(others);
        return {
          uid: botId,
          type: 'resolve_target',
          targetIds: [shuffled[0], shuffled[1]],
        };
      }
      const target = randomPick(others);
      return target ? { uid: botId, type: 'resolve_target', targetId: target } : null;
    }
    const prompt = privateStates[botId]?.activePrompt;
    if (!prompt) return null;
    if (prompt.kind === 'gravedigger_pick') {
      const opt = randomPick(prompt.discardOptions || []);
      return { uid: botId, type: 'resolve_decision', cardId: opt?.id };
    }
    if (prompt.kind === 'shinobi_decide') {
      const peeked = prompt.peekedHouses[0]?.house;
      const myHouse = hostSecret.houses[botId];
      const isEnemy = peeked && myHouse && peeked.house !== myHouse.house;
      return { uid: botId, type: 'resolve_decision', confirm: Boolean(isEnemy) };
    }
    return { uid: botId, type: 'resolve_decision', confirm: Math.random() < 0.5 };
  }

  return null;
}
