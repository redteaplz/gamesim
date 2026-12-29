import { shuffle } from '../card-core/deck';
import type { PlayerState } from '../../platform/types';
import {
  TAKE_FIVE_HOST_KEY,
  type TakeFiveGameState,
  type TakeFiveHandSummary,
  type TakeFiveHostSecret,
  type TakeFivePrivateState,
  type TakeFivePublicPlayer,
  type TakeFiveResolveStep,
  type TakeFiveRevealedPlay,
  type TakeFiveSettings,
} from './types';

export { TAKE_FIVE_HOST_KEY };

export const TAKE_FIVE_CARD_COUNT = 104;
export const TAKE_FIVE_HAND_SIZE = 10;
export const TAKE_FIVE_ROW_COUNT = 4;
export const TAKE_FIVE_MAX_ROW_CARDS = 5;
export const TAKE_FIVE_STEP_MS = 650;
export const TAKE_FIVE_CHOOSE_ROW_SEC = 18;
export const TAKE_FIVE_HAND_END_SEC = 6;

export function createDefaultTakeFiveSettings(): TakeFiveSettings {
  return {
    mode: 'single',
    turnTimeSec: 30,
    targetPenalty: 66,
  };
}

/**
 * Standard 6 nimmt! / Take 5 bullhead penalty table:
 * - 55 -> 7 bullheads
 * - multiples of 11 -> 5 bullheads
 * - multiples of 10 -> 3 bullheads
 * - multiples of 5  -> 2 bullheads
 * - otherwise       -> 1 bullhead
 */
export function getBullheads(card: number): number {
  if (card === 55) return 7;
  if (card % 11 === 0) return 5;
  if (card % 10 === 0) return 3;
  if (card % 5 === 0) return 2;
  return 1;
}

export function sumBullheads(cards: readonly number[]): number {
  let total = 0;
  for (const c of cards) total += getBullheads(c);
  return total;
}

export function createFullDeck(): number[] {
  return Array.from({ length: TAKE_FIVE_CARD_COUNT }, (_, i) => i + 1);
}

/**
 * Finds the target row index (0..3) where `card` must be placed automatically:
 * the row whose last card is strictly smaller than `card` and closest to it.
 * Returns -1 when `card` is smaller than ALL 4 row tails (player must choose a row).
 */
export function findTargetRowIndex(rows: readonly (readonly number[])[], card: number): number {
  let bestIdx = -1;
  let bestTail = -Infinity;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const tail = row[row.length - 1];
    if (tail < card && tail > bestTail) {
      bestTail = tail;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function findLowestBullheadRowIndex(rows: readonly (readonly number[])[]): number {
  let bestIdx = 0;
  let bestSum = Infinity;
  let bestLen = Infinity;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || [];
    const sum = sumBullheads(row);
    if (sum < bestSum || (sum === bestSum && row.length < bestLen)) {
      bestSum = sum;
      bestLen = row.length;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function dealTakeFiveHand(
  playerIds: readonly string[],
  shuffledDeck?: readonly number[]
): { rows: number[][]; hands: Record<string, number[]> } {
  const deck = shuffledDeck ? [...shuffledDeck] : shuffle(createFullDeck());
  const hands: Record<string, number[]> = {};
  let cursor = 0;
  for (const uid of playerIds) {
    hands[uid] = deck
      .slice(cursor, cursor + TAKE_FIVE_HAND_SIZE)
      .sort((a, b) => a - b);
    cursor += TAKE_FIVE_HAND_SIZE;
  }
  const starterCards = deck
    .slice(cursor, cursor + TAKE_FIVE_ROW_COUNT)
    .sort((a, b) => a - b);
  const rows: number[][] = [];
  for (let i = 0; i < TAKE_FIVE_ROW_COUNT; i++) {
    rows.push([starterCards[i] ?? i + 1]);
  }
  return { rows, hands };
}

export function createInitialTakeFiveGame(
  participants: readonly PlayerState[],
  settings: Partial<TakeFiveSettings> | undefined,
  startedAt: number
): {
  state: TakeFiveGameState;
  hostSecret: TakeFiveHostSecret;
  privateStates: Record<string, TakeFivePrivateState>;
} {
  const merged: TakeFiveSettings = {
    ...createDefaultTakeFiveSettings(),
    ...(settings || {}),
  };
  const validPlayers = participants.filter((p) => p && p.id);
  const playerOrder = validPlayers.map((p) => p.id);
  const { rows, hands } = dealTakeFiveHand(playerOrder);

  const players: Record<string, TakeFivePublicPlayer> = {};
  const privateStates: Record<string, TakeFivePrivateState> = {};
  for (const p of validPlayers) {
    players[p.id] = {
      id: p.id,
      name: p.name,
      color: p.color || 'red',
      ...(p.hat ? { hat: p.hat } : {}),
      ...(p.isBot ? { isBot: true } : {}),
      penalty: 0,
      handPenalty: 0,
      submitted: false,
      lastPlayedCard: null,
    };
    privateStates[p.id] = {
      hand: [...(hands[p.id] || [])],
      selectedCard: null,
    };
  }

  const state: TakeFiveGameState = {
    phase: 'select',
    handNumber: 1,
    round: 1,
    maxRounds: TAKE_FIVE_HAND_SIZE,
    mode: merged.mode,
    turnTimeSec: merged.turnTimeSec,
    targetPenalty: merged.targetPenalty,
    phaseStartedAt: startedAt,
    phaseDeadlineAt: startedAt + merged.turnTimeSec * 1000,
    rows,
    preResolveRows: rows.map((r) => [...r]),
    players,
    playerOrder,
    revealedPlays: [],
    pendingChooserUid: null,
    pendingChooserCard: null,
    resolveAnimId: null,
    resolveSteps: [],
    lastHandSummary: null,
    winnerIds: [],
    updatedAt: startedAt,
  };

  return {
    state,
    hostSecret: { hands, selected: {} },
    privateStates,
  };
}

export function startNextTakeFiveHand(
  prevState: TakeFiveGameState,
  now: number,
  shuffledDeck?: readonly number[]
): {
  state: TakeFiveGameState;
  hostSecret: TakeFiveHostSecret;
  privateStates: Record<string, TakeFivePrivateState>;
} {
  const { rows, hands } = dealTakeFiveHand(prevState.playerOrder, shuffledDeck);
  const players: Record<string, TakeFivePublicPlayer> = {};
  const privateStates: Record<string, TakeFivePrivateState> = {};

  for (const uid of prevState.playerOrder) {
    const p = prevState.players[uid];
    if (!p) continue;
    players[uid] = {
      ...p,
      handPenalty: 0,
      submitted: false,
      lastPlayedCard: null,
    };
    privateStates[uid] = {
      hand: [...(hands[uid] || [])],
      selectedCard: null,
    };
  }

  return {
    state: {
      ...prevState,
      phase: 'select',
      handNumber: prevState.handNumber + 1,
      round: 1,
      phaseStartedAt: now,
      phaseDeadlineAt: now + prevState.turnTimeSec * 1000,
      rows,
      preResolveRows: rows.map((r) => [...r]),
      players,
      revealedPlays: [],
      pendingChooserUid: null,
      pendingChooserCard: null,
      resolveAnimId: null,
      resolveSteps: [],
      lastHandSummary: null,
      updatedAt: now,
    },
    hostSecret: { hands, selected: {} },
    privateStates,
  };
}

export interface ResolveBatchResult {
  nextRows: number[][];
  steps: TakeFiveResolveStep[];
  players: Record<string, TakeFivePublicPlayer>;
  pausedChooser: { uid: string; card: number } | null;
  revealedPlays: TakeFiveRevealedPlay[];
}

/**
 * Resolves revealed plays in ascending card order starting from `startRows`.
 * If the next play is smaller than all 4 row tails and `forcedRowIndex` is not supplied,
 * pauses and returns `pausedChooser` so the player can pick a row to take.
 */
export function resolveTakeFivePlays(params: {
  startRows: readonly (readonly number[])[];
  players: Record<string, TakeFivePublicPlayer>;
  plays: readonly { uid: string; card: number }[];
  animPrefix: string;
  forcedFirstRowIndex?: number | null;
}): ResolveBatchResult {
  const nextRows = params.startRows.map((r) => [...r]);
  const nextPlayers: Record<string, TakeFivePublicPlayer> = Object.fromEntries(
    Object.entries(params.players).map(([k, v]) => [k, { ...v }])
  );
  const sorted = [...params.plays].sort((a, b) => a.card - b.card);
  const steps: TakeFiveResolveStep[] = [];
  const revealedPlays: TakeFiveRevealedPlay[] = sorted.map((p) => ({
    uid: p.uid,
    card: p.card,
    status: 'pending',
  }));

  for (let i = 0; i < sorted.length; i++) {
    const play = sorted[i];
    const p = nextPlayers[play.uid];
    if (!p) continue;
    p.lastPlayedCard = play.card;

    const targetRowIdx = findTargetRowIndex(nextRows, play.card);
    if (targetRowIdx === -1) {
      if (i === 0 && typeof params.forcedFirstRowIndex === 'number') {
        const chosenIdx = Math.max(0, Math.min(TAKE_FIVE_ROW_COUNT - 1, params.forcedFirstRowIndex));
        const eatenCards = [...nextRows[chosenIdx]];
        const eatenBullheads = sumBullheads(eatenCards);
        nextRows[chosenIdx] = [play.card];
        p.penalty += eatenBullheads;
        p.handPenalty += eatenBullheads;
        revealedPlays[i].status = 'done';
        steps.push({
          id: `${params.animPrefix}_${i}`,
          uid: play.uid,
          playerName: p.name,
          playerColor: p.color,
          card: play.card,
          bullheads: getBullheads(play.card),
          kind: 'choose_row',
          rowIndex: chosenIdx,
          eatenCards,
          eatenBullheads,
        });
        continue;
      }

      // Pause here so player chooses which row to collect
      revealedPlays[i].status = 'active';
      return {
        nextRows,
        steps,
        players: nextPlayers,
        pausedChooser: { uid: play.uid, card: play.card },
        revealedPlays,
      };
    }

    const row = nextRows[targetRowIdx];
    if (row.length >= TAKE_FIVE_MAX_ROW_CARDS) {
      const eatenCards = [...row];
      const eatenBullheads = sumBullheads(eatenCards);
      nextRows[targetRowIdx] = [play.card];
      p.penalty += eatenBullheads;
      p.handPenalty += eatenBullheads;
      revealedPlays[i].status = 'done';
      steps.push({
        id: `${params.animPrefix}_${i}`,
        uid: play.uid,
        playerName: p.name,
        playerColor: p.color,
        card: play.card,
        bullheads: getBullheads(play.card),
        kind: 'bust_6th',
        rowIndex: targetRowIdx,
        eatenCards,
        eatenBullheads,
      });
    } else {
      row.push(play.card);
      revealedPlays[i].status = 'done';
      steps.push({
        id: `${params.animPrefix}_${i}`,
        uid: play.uid,
        playerName: p.name,
        playerColor: p.color,
        card: play.card,
        bullheads: getBullheads(play.card),
        kind: 'place',
        rowIndex: targetRowIdx,
        eatenCards: [],
        eatenBullheads: 0,
      });
    }
  }

  return {
    nextRows,
    steps,
    players: nextPlayers,
    pausedChooser: null,
    revealedPlays,
  };
}

export function getResolveDurationMs(stepCount: number): number {
  return Math.max(1200, stepCount * TAKE_FIVE_STEP_MS + 1100);
}

export function computeRankedWinners(players: Record<string, TakeFivePublicPlayer>): string[] {
  const list = Object.values(players);
  if (list.length === 0) return [];
  const minPenalty = Math.min(...list.map((p) => p.penalty));
  return list
    .filter((p) => p.penalty === minPenalty)
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))
    .map((p) => p.id);
}

export function buildHandSummary(state: TakeFiveGameState): TakeFiveHandSummary {
  const deltas: Record<string, number> = {};
  const triggerPlayerIds: string[] = [];
  for (const uid of state.playerOrder) {
    const p = state.players[uid];
    if (!p) continue;
    deltas[uid] = p.handPenalty;
    if (state.mode === 'classic66' && p.penalty >= state.targetPenalty) {
      triggerPlayerIds.push(uid);
    }
  }
  return {
    handNumber: state.handNumber,
    deltas,
    triggerPlayerIds,
  };
}

export function shouldFinishGameAfterHand(state: TakeFiveGameState): boolean {
  if (state.mode === 'single') return true;
  return Object.values(state.players).some((p) => p.penalty >= state.targetPenalty);
}

/**
 * Simple Bot strategy: prefer safe placement (not 6th slot, small gap) when possible,
 * otherwise play lowest card or card with fewest bullheads.
 */
export function chooseBotCard(
  hand: readonly number[],
  rows: readonly (readonly number[])[]
): number {
  if (hand.length === 0) return 1;
  if (hand.length === 1) return hand[0];

  let bestCard = hand[0];
  let bestScore = -Infinity;

  for (const card of hand) {
    const rowIdx = findTargetRowIndex(rows, card);
    let score = 0;
    if (rowIdx === -1) {
      // Forces taking a row: prefer when table minimum row is small
      const minPenalty = Math.min(...rows.map((r) => sumBullheads(r)));
      score = -20 - minPenalty * 2 + (card < 15 ? 4 : 0);
    } else {
      const row = rows[rowIdx];
      const gap = card - row[row.length - 1];
      if (row.length >= TAKE_FIVE_MAX_ROW_CARDS) {
        score = -15 - sumBullheads(row) * 3;
      } else {
        // Closer gap & shorter row is safer
        score = 30 - row.length * 4 - gap * 0.25 - getBullheads(card) * 0.5;
      }
    }
    // Slight jitter so bots feel lively
    score += Math.random() * 4;
    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }
  return bestCard;
}

/**
 * Ranks players by ascending penalty (fewest bullheads = #1) and computes
 * top-3 plaza points patch (+100 / +80 / +50) for awarding once at game end.
 */
export function buildTakeFiveTop3PlazaPtsPatch(
  statePlayers: Record<string, TakeFivePublicPlayer>,
  roomPlayers: Record<string, PlayerState> | undefined
): Record<string, number> {
  const ranked = Object.values(statePlayers)
    .filter((p) => {
      const rp = roomPlayers?.[p.id];
      return rp ? rp.online !== false : true;
    })
    .sort((a, b) => a.penalty - b.penalty || a.name.localeCompare(b.name, 'zh-Hant'));

  const rewards = [100, 80, 50];
  const patch: Record<string, number> = {};
  ranked.slice(0, 3).forEach((p, idx) => {
    const cur =
      typeof roomPlayers?.[p.id]?.plazaPts === 'number'
        ? roomPlayers[p.id].plazaPts!
        : 0;
    patch[`players/${p.id}/plazaPts`] = cur + rewards[idx];
  });
  return patch;
}

/**
 * Applies the visual board state up to `visibleStepCount` steps during sequential card animation.
 */
export function buildAnimatedRowsSnapshot(
  preResolveRows: readonly (readonly number[])[],
  steps: readonly TakeFiveResolveStep[],
  visibleStepCount: number
): number[][] {
  const safeRows = Array.isArray(preResolveRows) ? preResolveRows : [];
  const safeSteps = Array.isArray(steps) ? steps : [];
  const rows = safeRows.map((r) => (Array.isArray(r) ? [...r] : []));
  const limit = Math.max(0, Math.min(safeSteps.length, visibleStepCount));
  for (let i = 0; i < limit; i++) {
    const step = safeSteps[i];
    if (!step || !rows[step.rowIndex]) continue;
    if (step.kind === 'place') {
      rows[step.rowIndex].push(step.card);
    } else {
      rows[step.rowIndex] = [step.card];
    }
  }
  return rows;
}
