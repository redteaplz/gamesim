import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../platform/types';
import { applyNinjaAction, createInitialNinjaGame } from './ninjaLogic';

function makePlayers(count: number): PlayerState[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `nj${i + 1}`,
    name: `忍者${i + 1}`,
    color: 'purple',
    hat: null,
    score: 0,
    online: true,
    ready: true,
    joinedAt: i + 1,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,
    totalResponseMs: 0,
  }));
}

describe('ninjaLogic', () => {
  it('assigns balanced houses for even counts and adds Ronin for odd counts (4-11 players)', () => {
    for (let count = 4; count <= 11; count += 1) {
      const players = makePlayers(count);
      const { state, hostSecret, privateStates } = createInitialNinjaGame(
        players,
        { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
        1000
      );

      expect(state.phase).toBe('draft_1');
      expect(state.playerOrder).toHaveLength(count);

      const houses = Object.values(hostSecret.houses);
      const lotus = houses.filter((h) => h.house === 'lotus').length;
      const crane = houses.filter((h) => h.house === 'crane').length;
      const ronin = houses.filter((h) => h.house === 'ronin').length;

      expect(lotus).toBe(crane);
      expect(ronin).toBe(count % 2 === 1 ? 1 : 0);

      for (const p of players) {
        expect(privateStates[p.id].house).toBe(hostSecret.houses[p.id]);
        expect(privateStates[p.id].draftPack).toHaveLength(3);
      }
    }
  });

  it('transitions from draft_1 to draft_2 once every player picks a card', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );

    for (const p of players) {
      const firstCardId = privateStates[p.id].draftPack[0].id;
      const changed = applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        { uid: p.id, type: 'draft_pick', cardId: firstCardId },
        2000
      );
      expect(changed).toBe(true);
    }

    expect(state.phase).toBe('draft_2');
    for (const p of players) {
      expect(privateStates[p.id].draftPack).toHaveLength(2);
      expect(hostSecret.draftKept[p.id]).toHaveLength(1);
    }
  });

  it('rejects duplicate draft picks in the same draft round', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );

    const p1 = players[0];
    const card0 = privateStates[p1.id].draftPack[0].id;
    const card1 = privateStates[p1.id].draftPack[1].id;
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p1.id, type: 'draft_pick', cardId: card0 }, 1500)
    ).toBe(true);
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p1.id, type: 'draft_pick', cardId: card1 }, 1600)
    ).toBe(false);
  });

  it('handles Firebase RTDB stripped empty arrays/objects without crashing', async () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    // Simulate RTDB removing empty arrays/objects
    state.playQueue = undefined as unknown as typeof state.playQueue;
    state.winnerIds = undefined as unknown as typeof state.winnerIds;
    state.logs = undefined as unknown as typeof state.logs;
    for (const uid of state.playerOrder) {
      state.players[uid].playedCards = undefined as unknown as typeof state.players[string]['playedCards'];
    }
    hostSecret.draftKept = undefined as unknown as typeof hostSecret.draftKept;
    hostSecret.draftPicks = undefined as unknown as typeof hostSecret.draftPicks;
    hostSecret.callChoices = undefined as unknown as typeof hostSecret.callChoices;
    hostSecret.discards = undefined as unknown as typeof hostSecret.discards;

    const p1 = players[0];
    const card0 = privateStates[p1.id].draftPack[0].id;
    expect(() =>
      applyNinjaAction(state, hostSecret, privateStates, { uid: p1.id, type: 'draft_pick', cardId: card0 }, 1500)
    ).not.toThrow();
    expect(state.playQueue).toEqual([]);
    expect(state.players[p1.id].playedCards).toEqual([]);
    expect(hostSecret.discards).toEqual([]);

    const { normalizeNinjaHostSecret, normalizeNinjaPrivateState } = await import('./ninjaLogic');
    hostSecret.tokenBag = undefined as unknown as typeof hostSecret.tokenBag;
    hostSecret.tokensByPlayer = undefined as unknown as typeof hostSecret.tokensByPlayer;
    normalizeNinjaHostSecret(hostSecret);
    expect(hostSecret.tokenBag).toEqual([]);
    expect(hostSecret.tokensByPlayer).toEqual({});

    const rawPriv = {
      ...privateStates[p1.id],
      draftPack: undefined,
      hand: undefined,
      honorTokens: undefined,
      intelNotes: undefined,
    } as unknown as typeof privateStates[string];
    const normPriv = normalizeNinjaPrivateState(rawPriv);
    expect(normPriv.draftPack).toEqual([]);
    expect(normPriv.hand).toEqual([]);
    expect(normPriv.honorTokens).toEqual([]);
    expect(normPriv.intelNotes).toEqual([]);
  });

  it('spirit_merchant omits undefined peekedTokenValue when target has no honor tokens', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    const actorId = players[0].id;
    const targetId = players[1].id;
    hostSecret.tokensByPlayer[targetId] = [];
    state.phase = 'phase_resolve';
    state.nightPhase = 'trickster';
    state.activeQueueIdx = 0;
    state.playQueue = [
      {
        playerId: actorId,
        card: { id: 'c_sm', type: 'spirit_merchant', timing: 'trickster', priority: 4 },
        resolved: false,
        step: 'pick_target',
        peekTargetIds: [],
      },
    ];

    const resolved = applyNinjaAction(
      state,
      hostSecret,
      privateStates,
      { uid: actorId, type: 'resolve_target', targetId },
      2000
    );
    expect(resolved).toBe(true);
    const prompt = privateStates[actorId].activePrompt;
    expect(prompt?.kind).toBe('spirit_merchant_decide');
    expect('peekedTokenValue' in (prompt || {})).toBe(false);
    expect(prompt?.peekedTokenCount).toBe(0);

    const decided = applyNinjaAction(
      state,
      hostSecret,
      privateStates,
      { uid: actorId, type: 'resolve_decision', confirm: false },
      2500
    );
    expect(decided).toBe(true);
    expect(privateStates[actorId].activePrompt).toBeNull();
  });
});
