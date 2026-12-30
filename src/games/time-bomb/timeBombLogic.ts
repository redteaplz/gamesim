import type { PlayerState } from '../../platform/types';
import { dealCards, randomPick, shuffle } from '../card-core/deck';
import type {
  TimeBombActionPayload,
  TimeBombCardKind,
  TimeBombClaimPreset,
  TimeBombGameState,
  TimeBombHandSummary,
  TimeBombHostSecret,
  TimeBombPlayerPublic,
  TimeBombPrivateState,
  TimeBombRole,
  TimeBombSettings,
} from './types';

export const TIME_BOMB_HOST_KEY = '__host__';
export const TIME_BOMB_MAX_ROUNDS = 4;
export const TIME_BOMB_REVEAL_MS = 2_400;
export const TIME_BOMB_BOMB_REVEAL_MS = 2_800;
export const TIME_BOMB_ROUND_END_MS = 3_600;

export const DEFAULT_TIME_BOMB_SETTINGS: TimeBombSettings = {
  turnTimeSec: 45,
  uncertainRolePool: true,
  autoNextRound: true,
  roundBriefSec: 8,
};

export function createDefaultTimeBombSettings(): TimeBombSettings {
  return { ...DEFAULT_TIME_BOMB_SETTINGS };
}

export const TIME_BOMB_CLAIM_PRESETS: TimeBombClaimPreset[] = [
  { id: 'd0', text: '我沒解除（全安全）', tone: 'neutral' },
  { id: 'd1', text: '我有 1 張解除！', tone: 'defuse' },
  { id: 'd2', text: '我有 2 張解除！', tone: 'defuse' },
  { id: 'd3', text: '我有 3 張以上解除！', tone: 'defuse' },
  { id: 'bomb', text: '💣 我有炸彈！', tone: 'danger' },
  { id: 'nobomb', text: '沒炸彈，放心剪', tone: 'neutral' },
  { id: 'cutme', text: '✂️ 快剪我這邊！', tone: 'plea' },
  { id: 'dontcut', text: '😱 別剪我拜託！', tone: 'plea' },
];

export function getCardsPerPlayerForRound(round: number): number {
  return Math.max(2, 6 - round); // R1=5, R2=4, R3=3, R4=2
}

/**
 * Returns the classic Time Bomb role pool + human-readable hint.
 * Uncertain mode keeps 1 extra card face-down on 4p/7p so nobody knows exact bomber count!
 */
export function buildRolePool(
  playerCount: number,
  uncertainPool: boolean
): { roles: TimeBombRole[]; hint: string } {
  const n = Math.max(2, Math.min(10, playerCount));
  let good = 0;
  let bad = 0;
  let extra = false;

  if (n <= 2) {
    good = 1;
    bad = 1;
  } else if (n === 3) {
    good = 2;
    bad = 1;
  } else if (n === 4) {
    if (uncertainPool) {
      good = 3;
      bad = 2;
      extra = true;
    } else {
      good = 3;
      bad = 1;
    }
  } else if (n === 5) {
    good = 3;
    bad = 2;
  } else if (n === 6) {
    good = 4;
    bad = 2;
  } else if (n === 7) {
    if (uncertainPool) {
      good = 5;
      bad = 3;
      extra = true;
    } else {
      good = 5;
      bad = 2;
    }
  } else if (n === 8) {
    good = 5;
    bad = 3;
  } else if (n === 9) {
    good = 6;
    bad = 3;
  } else {
    good = 6;
    bad = 4;
  }

  const pool: TimeBombRole[] = [
    ...Array<TimeBombRole>(good).fill('defuser'),
    ...Array<TimeBombRole>(bad).fill('bomber'),
  ];
  const hint = extra
    ? `從 ${good} 藍 ${bad} 紅 隨機抽 ${n} 張（多 1 張未發）`
    : `${good} 位拆彈小組 vs ${bad} 位爆破客`;

  return { roles: shuffle(pool), hint };
}

export function buildInitialDeck(playerCount: number): TimeBombCardKind[] {
  const total = playerCount * 5;
  const defuseCount = playerCount;
  const safeCount = Math.max(0, total - defuseCount - 1);
  return shuffle<TimeBombCardKind>([
    'bomb',
    ...Array<TimeBombCardKind>(defuseCount).fill('defuse'),
    ...Array<TimeBombCardKind>(safeCount).fill('safe'),
  ]);
}

export function summarizeHand(cards: readonly TimeBombCardKind[]): TimeBombHandSummary {
  let defuse = 0;
  let safe = 0;
  let bomb = 0;
  for (const c of cards) {
    if (c === 'defuse') defuse += 1;
    else if (c === 'bomb') bomb += 1;
    else safe += 1;
  }
  return { defuse, safe, bomb };
}

/**
 * Restores face-down slot arrays stripped by Firebase RTDB (when older builds wrote
 * all-null slot objects) and guards empty history arrays against RTDB deletion.
 */
export function normalizeTimeBombState(
  state: TimeBombGameState,
  hostSecret?: TimeBombHostSecret | null
): boolean {
  let repaired = false;
  if (!Array.isArray(state.history)) {
    state.history = [];
  }
  if (!Array.isArray(state.playerOrder)) {
    state.playerOrder = Object.keys(state.players || {});
    repaired = true;
  }
  state.players = state.players || {};
  for (const uid of state.playerOrder) {
    const pub = state.players[uid];
    if (!pub) continue;
    const hiddenLen = hostSecret?.hiddenHands?.[uid]?.length ?? state.cardsPerPlayer ?? 0;
    if (!Array.isArray(pub.slots) || (pub.slots.length === 0 && hiddenLen > 0)) {
      pub.slots = Array.from({ length: hiddenLen }, (_, idx) => ({
        idx,
        revealed: null,
        cutBy: null,
        cutAt: null,
      }));
      repaired = true;
    } else {
      pub.slots = pub.slots.map((slot, idx) =>
        slot && typeof slot === 'object'
          ? {
              idx: typeof slot.idx === 'number' ? slot.idx : idx,
              revealed: slot.revealed ?? null,
              cutBy: slot.cutBy ?? null,
              cutAt: slot.cutAt ?? null,
            }
          : { idx, revealed: null, cutBy: null, cutAt: null }
      );
    }
  }
  return repaired;
}

function collectRemainingDeck(
  state: TimeBombGameState,
  hostSecret: TimeBombHostSecret
): TimeBombCardKind[] {
  const remaining: TimeBombCardKind[] = [];
  for (const uid of state.playerOrder) {
    const pub = state.players[uid];
    const hidden = hostSecret.hiddenHands?.[uid] || [];
    for (let i = 0; i < hidden.length; i++) {
      if (!pub?.slots?.[i]?.revealed) {
        remaining.push(hidden[i]);
      }
    }
  }
  return shuffle(remaining);
}

function dealIntoRound(
  state: TimeBombGameState,
  hostSecret: TimeBombHostSecret,
  privateStates: Record<string, TimeBombPrivateState>,
  deck: TimeBombCardKind[],
  round: number,
  briefSec: number,
  now: number
): void {
  const cardsPerPlayer = getCardsPerPlayerForRound(round);
  const { hands } = dealCards(deck, state.playerOrder, cardsPerPlayer);

  state.round = round;
  state.cardsPerPlayer = cardsPerPlayer;
  state.cutsThisRound = 0;
  state.lastCut = null;
  hostSecret.hiddenHands = {};

  for (const uid of state.playerOrder) {
    const myCards = shuffle(hands[uid] || []);
    hostSecret.hiddenHands[uid] = myCards;
    state.players[uid].slots = myCards.map((_, idx) => ({
      idx,
      revealed: null,
      cutBy: null,
      cutAt: null,
    }));
    state.players[uid].claim = null;

    privateStates[uid] = {
      uid,
      role: hostSecret.roles[uid],
      handSummary: summarizeHand(myCards),
      round,
    };
  }

  if (briefSec > 0) {
    state.phase = 'claim';
    state.phaseEndsAt = now + briefSec * 1000;
    state.turnStartedAt = now;
  } else {
    state.phase = 'playing';
    state.turnStartedAt = now;
    state.phaseEndsAt =
      state.turnTimeSec > 0 ? now + state.turnTimeSec * 1000 : 0;
  }
}

export function createInitialTimeBombGame(
  players: PlayerState[],
  settings: TimeBombSettings,
  now: number
): {
  state: TimeBombGameState;
  hostSecret: TimeBombHostSecret;
  privateStates: Record<string, TimeBombPrivateState>;
} {
  const active = players.filter((p) => p.online !== false || p.isBot);
  const ordered = shuffle(active);
  const playerOrder = ordered.map((p) => p.id);
  const { roles: rolePool, hint } = buildRolePool(
    playerOrder.length,
    settings.uncertainRolePool
  );

  const roles: Record<string, TimeBombRole> = {};
  playerOrder.forEach((uid, i) => {
    roles[uid] = rolePool[i];
  });
  const unusedRole = rolePool.length > playerOrder.length ? rolePool[playerOrder.length] : null;

  const publicPlayers: Record<string, TimeBombPlayerPublic> = {};
  for (const p of ordered) {
    publicPlayers[p.id] = {
      id: p.id,
      name: p.name,
      color: p.color,
      hat: p.hat ?? null,
      isBot: Boolean(p.isBot),
      slots: [],
      claim: null,
      revealedRole: null,
      stats: {
        cutsMade: 0,
        defusesFound: 0,
        hitBomb: false,
        timesCut: 0,
      },
    };
  }

  const hostSecret: TimeBombHostSecret = {
    roles,
    unusedRole,
    hiddenHands: {},
  };
  const privateStates: Record<string, TimeBombPrivateState> = {};

  const state: TimeBombGameState = {
    phase: 'claim',
    round: 1,
    maxRounds: TIME_BOMB_MAX_ROUNDS,
    cardsPerPlayer: 5,
    cutsThisRound: 0,
    cutsPerRound: playerOrder.length,
    defuseFound: 0,
    defuseTotal: playerOrder.length,
    playerOrder,
    activeCutterId: playerOrder[Math.floor(Math.random() * playerOrder.length)],
    rolePoolHint: hint,
    turnTimeSec: settings.turnTimeSec,
    autoNextRound: settings.autoNextRound,
    turnStartedAt: now,
    phaseEndsAt: 0,
    players: publicPlayers,
    lastCut: null,
    history: [],
    winnerTeam: null,
    winReason: null,
    unusedRole: null,
    updatedAt: now,
  };

  const deck = buildInitialDeck(playerOrder.length);
  dealIntoRound(
    state,
    hostSecret,
    privateStates,
    deck,
    1,
    settings.roundBriefSec,
    now
  );

  return { state, hostSecret, privateStates };
}

function finalizeGame(
  state: TimeBombGameState,
  hostSecret: TimeBombHostSecret,
  winner: TimeBombRole,
  reason: 'defused' | 'bomb' | 'timeout',
  now: number
): void {
  state.phase = 'finished';
  state.winnerTeam = winner;
  state.winReason = reason;
  state.unusedRole = hostSecret.unusedRole;
  state.phaseEndsAt = 0;

  // Reveal all roles and remaining hidden cards at game end
  for (const uid of state.playerOrder) {
    const pub = state.players[uid];
    if (!pub) continue;
    pub.revealedRole = hostSecret.roles[uid];
    const hidden = hostSecret.hiddenHands?.[uid] || [];
    const baseSlots = Array.isArray(pub.slots) && pub.slots.length > 0
      ? pub.slots
      : hidden.map((_, idx) => ({ idx, revealed: null, cutBy: null, cutAt: null }));
    pub.slots = baseSlots.map((slot, idx) =>
      slot?.revealed
        ? { ...slot, idx: typeof slot.idx === 'number' ? slot.idx : idx }
        : { idx, revealed: hidden[idx] ?? 'safe', cutBy: slot?.cutBy ?? null, cutAt: slot?.cutAt ?? null }
    );
  }
  state.updatedAt = now;
}

export function getValidCutTargets(
  state: TimeBombGameState,
  cutterId: string
): Array<{ targetId: string; slotIndex: number }> {
  const out: Array<{ targetId: string; slotIndex: number }> = [];
  for (const uid of state.playerOrder) {
    if (uid === cutterId) continue;
    const slots = state.players[uid]?.slots || [];
    for (let i = 0; i < slots.length; i++) {
      if (!slots[i].revealed) {
        out.push({ targetId: uid, slotIndex: i });
      }
    }
  }
  return out;
}

export function buildBotClaim(
  role: TimeBombRole,
  summary: TimeBombHandSummary
): { text: string; tone: 'neutral' | 'defuse' | 'danger' | 'plea' } {
  if (role === 'defuser') {
    if (summary.bomb > 0 && Math.random() < 0.72) {
      return { text: '💣 我有炸彈！別剪', tone: 'danger' };
    }
    if (summary.defuse === 0) return { text: '我沒解除（全安全）', tone: 'neutral' };
    if (summary.defuse === 1) return { text: '我有 1 張解除！', tone: 'defuse' };
    if (summary.defuse === 2) return { text: '我有 2 張解除！', tone: 'defuse' };
    return { text: '我有 3 張以上解除！', tone: 'defuse' };
  }
  // Bomber bluffs!
  if (summary.bomb > 0) {
    return Math.random() < 0.65
      ? { text: '我有 2 張解除！快剪', tone: 'defuse' }
      : { text: '沒炸彈，放心剪', tone: 'neutral' };
  }
  if (Math.random() < 0.5) {
    return { text: '我沒解除（全安全）', tone: 'neutral' };
  }
  return { text: '我有 1 張解除！', tone: 'defuse' };
}

export function applyTimeBombAction(
  state: TimeBombGameState,
  hostSecret: TimeBombHostSecret,
  privateStates: Record<string, TimeBombPrivateState>,
  action: TimeBombActionPayload,
  now: number
): boolean {
  if (state.phase === 'finished') return false;

  if (action.type === 'claim') {
    const pub = state.players[action.uid];
    const text = (action.claimText || '').trim().slice(0, 24);
    if (!pub || !text) return false;
    pub.claim = {
      id: `cl_${now}_${Math.floor(Math.random() * 1000)}`,
      text,
      tone: action.claimTone || 'neutral',
      at: now,
    };
    state.updatedAt = now;
    return true;
  }

  if (action.type === 'next_round') {
    if (state.phase !== 'round_end') return false;
    const nextRound = state.round + 1;
    if (nextRound > state.maxRounds) {
      finalizeGame(state, hostSecret, 'bomber', 'timeout', now);
      return true;
    }
    const remaining = collectRemainingDeck(state, hostSecret);
    dealIntoRound(state, hostSecret, privateStates, remaining, nextRound, 6, now);
    state.updatedAt = now;
    return true;
  }

  if (action.type === 'cut' || action.type === 'auto_cut') {
    if (state.phase !== 'playing') return false;
    if (action.uid !== state.activeCutterId) return false;

    let targetId = action.targetId;
    let slotIndex = action.slotIndex;

    if (action.type === 'auto_cut') {
      const valid = getValidCutTargets(state, action.uid);
      const chosen = randomPick(valid);
      if (!chosen) return false;
      targetId = chosen.targetId;
      slotIndex = chosen.slotIndex;
    }

    if (!targetId || targetId === action.uid || typeof slotIndex !== 'number') {
      return false;
    }
    const targetPub = state.players[targetId];
    const cutterPub = state.players[action.uid];
    const targetHidden = (hostSecret.hiddenHands || {})[targetId];
    if (
      !targetPub ||
      !cutterPub ||
      !targetHidden ||
      !targetPub.slots?.[slotIndex] ||
      targetPub.slots[slotIndex].revealed
    ) {
      return false;
    }

    const card = targetHidden[slotIndex];
    targetPub.slots[slotIndex] = {
      idx: slotIndex,
      revealed: card,
      cutBy: action.uid,
      cutAt: now,
    };
    cutterPub.stats.cutsMade += 1;
    targetPub.stats.timesCut += 1;
    if (card === 'defuse') {
      state.defuseFound += 1;
      cutterPub.stats.defusesFound += 1;
    } else if (card === 'bomb') {
      cutterPub.stats.hitBomb = true;
    }

    state.cutsThisRound += 1;
    state.lastCut = {
      cutterId: action.uid,
      targetId,
      slotIndex,
      card,
      at: now,
    };
    state.history = [
      ...(Array.isArray(state.history) ? state.history : []),
      {
        id: `cut_${now}_${Math.floor(Math.random() * 1000)}`,
        round: state.round,
        cutterName: cutterPub.name,
        targetName: targetPub.name,
        card,
        at: now,
      },
    ].slice(-12);

    // Next turn always goes to the player whose card was just cut
    state.activeCutterId = targetId;
    state.phase = 'reveal';
    state.phaseEndsAt =
      now + (card === 'bomb' ? TIME_BOMB_BOMB_REVEAL_MS : TIME_BOMB_REVEAL_MS);
    state.updatedAt = now;
    return true;
  }

  return false;
}

export function tickTimeBomb(
  state: TimeBombGameState,
  hostSecret: TimeBombHostSecret,
  privateStates: Record<string, TimeBombPrivateState>,
  now: number
): boolean {
  if (state.phase === 'finished') return false;

  // Brief claim phase ends -> open cutting
  if (state.phase === 'claim') {
    if (state.phaseEndsAt > 0 && now >= state.phaseEndsAt) {
      state.phase = 'playing';
      state.turnStartedAt = now;
      state.phaseEndsAt =
        state.turnTimeSec > 0 ? now + state.turnTimeSec * 1000 : 0;
      state.updatedAt = now;
      return true;
    }
    return false;
  }

  // Reveal card banner finishes -> check win, round end, or next turn
  if (state.phase === 'reveal') {
    if (now < state.phaseEndsAt) return false;
    const lastCard = state.lastCut?.card;
    if (lastCard === 'bomb') {
      finalizeGame(state, hostSecret, 'bomber', 'bomb', now);
      return true;
    }
    if (state.defuseFound >= state.defuseTotal) {
      finalizeGame(state, hostSecret, 'defuser', 'defused', now);
      return true;
    }
    if (state.cutsThisRound >= state.cutsPerRound) {
      if (state.round >= state.maxRounds) {
        finalizeGame(state, hostSecret, 'bomber', 'timeout', now);
      } else {
        state.phase = 'round_end';
        state.phaseEndsAt = state.autoNextRound ? now + TIME_BOMB_ROUND_END_MS : 0;
      }
      state.updatedAt = now;
      return true;
    }
    state.phase = 'playing';
    state.turnStartedAt = now;
    state.phaseEndsAt =
      state.turnTimeSec > 0 ? now + state.turnTimeSec * 1000 : 0;
    state.updatedAt = now;
    return true;
  }

  // Round-end banner auto-advances if enabled
  if (state.phase === 'round_end') {
    if (state.autoNextRound && state.phaseEndsAt > 0 && now >= state.phaseEndsAt) {
      return applyTimeBombAction(
        state,
        hostSecret,
        privateStates,
        { uid: state.activeCutterId, type: 'next_round' },
        now
      );
    }
    return false;
  }

  // Turn countdown timeout -> auto-cut valid opponent card (or advance if no targets left)
  if (state.phase === 'playing' && state.phaseEndsAt > 0 && now >= state.phaseEndsAt) {
    const valid = getValidCutTargets(state, state.activeCutterId);
    if (valid.length === 0) {
      if (state.round >= state.maxRounds) {
        finalizeGame(state, hostSecret, 'bomber', 'timeout', now);
      } else {
        state.phase = 'round_end';
        state.phaseEndsAt = state.autoNextRound ? now + TIME_BOMB_ROUND_END_MS : 0;
        state.updatedAt = now;
      }
      return true;
    }
    return applyTimeBombAction(
      state,
      hostSecret,
      privateStates,
      { uid: state.activeCutterId, type: 'auto_cut' },
      now
    );
  }

  return false;
}
