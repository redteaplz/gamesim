import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../platform/types';
import {
  applyNinjaAction,
  createInitialNinjaGame,
  tickNinjaSimulation,
} from './ninjaLogic';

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

  it('shapeshifter skips cleanly when fewer than 2 other alive players remain and rejects duplicate targets', async () => {
    const { tickNinjaSimulation } = await import('./ninjaLogic');
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    const [p1, p2, p3, p4] = players.map((p) => p.id);

    // Reject duplicate targets and self-targeting
    state.phase = 'phase_resolve';
    state.nightPhase = 'trickster';
    state.activeQueueIdx = 0;
    state.playQueue = [
      {
        playerId: p1,
        card: { id: 'ss_1', type: 'shapeshifter', timing: 'trickster', priority: 1 },
        resolved: false,
        step: 'pick_target',
      },
    ];
    expect(
      applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        { uid: p1, type: 'resolve_target', targetIds: [p2, p2] },
        2000
      )
    ).toBe(false);
    expect(
      applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        { uid: p1, type: 'resolve_target', targetIds: [p1, p2] },
        2000
      )
    ).toBe(false);

    // Only 1 other alive player remains -> timeout skips instead of softlocking
    state.players[p3].alive = false;
    state.players[p4].alive = false;
    state.phaseEndsAt = 1500;
    const advanced = tickNinjaSimulation(state, hostSecret, privateStates, 2000);
    expect(advanced).toBe(true);
    expect(state.phase).not.toBe('phase_resolve');
  });

  it('thief compares total honor score instead of token count and spirit_merchant notifies both players on swap', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    const [actorId, targetId] = players.map((p) => p.id);
    // Keep a shinobi card in hand so advancing past trickster does not immediately trigger round_reveal scoring
    hostSecret.hands[actorId] = [
      { id: 'sh_keep', type: 'shinobi', timing: 'shinobi', priority: 1 },
    ];
    state.nightPhaseIndex = 2;

    // Same token count (1 vs 1), higher total score (4 vs 2) -> thief steals!
    hostSecret.tokensByPlayer[actorId] = [2];
    hostSecret.tokensByPlayer[targetId] = [4];
    state.phase = 'phase_resolve';
    state.nightPhase = 'trickster';
    state.activeQueueIdx = 0;
    state.playQueue = [
      {
        playerId: actorId,
        card: { id: 'th_1', type: 'thief', timing: 'trickster', priority: 5 },
        resolved: false,
        step: 'pick_target',
      },
    ];
    expect(
      applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        { uid: actorId, type: 'resolve_target', targetId },
        2000
      )
    ).toBe(true);
    expect(hostSecret.tokensByPlayer[actorId]).toEqual([2, 4]);
    expect(hostSecret.tokensByPlayer[targetId]).toEqual([]);

    // Equal total score (4 vs 4) despite target having more tokens (2 vs 1) -> does NOT steal
    hostSecret.tokensByPlayer[actorId] = [4];
    hostSecret.tokensByPlayer[targetId] = [2, 2];
    state.phase = 'phase_resolve';
    state.nightPhase = 'trickster';
    state.nightPhaseIndex = 2;
    state.activeQueueIdx = 0;
    state.playQueue = [
      {
        playerId: actorId,
        card: { id: 'th_2', type: 'thief', timing: 'trickster', priority: 5 },
        resolved: false,
        step: 'pick_target',
      },
    ];
    applyNinjaAction(
      state,
      hostSecret,
      privateStates,
      { uid: actorId, type: 'resolve_target', targetId },
      2500
    );
    expect(hostSecret.tokensByPlayer[actorId]).toEqual([4]);
    expect(hostSecret.tokensByPlayer[targetId]).toEqual([2, 2]);

    // spirit_merchant swap sends toast notifications to both players
    hostSecret.tokensByPlayer[actorId] = [2];
    hostSecret.tokensByPlayer[targetId] = [4];
    state.phase = 'phase_resolve';
    state.nightPhase = 'trickster';
    state.nightPhaseIndex = 2;
    state.activeQueueIdx = 0;
    state.playQueue = [
      {
        playerId: actorId,
        card: { id: 'sm_2', type: 'spirit_merchant', timing: 'trickster', priority: 4 },
        resolved: false,
        step: 'pick_target',
      },
    ];
    applyNinjaAction(
      state,
      hostSecret,
      privateStates,
      { uid: actorId, type: 'resolve_target', targetId },
      3000
    );
    applyNinjaAction(
      state,
      hostSecret,
      privateStates,
      { uid: actorId, type: 'resolve_decision', confirm: true },
      3500
    );
    expect(hostSecret.tokensByPlayer[actorId]).toEqual([4]);
    expect(hostSecret.tokensByPlayer[targetId]).toEqual([2]);
    expect(privateStates[actorId].toast?.text).toContain('交換');
    expect(privateStates[targetId].toast?.text).toContain('靈魂商人');
  });

  it('resolves shinobi peek->kill cleanly and recovers if prompt is missing on timeout', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    const actorId = state.playerOrder[0];
    const targetId = state.playerOrder[1];
    state.phase = 'phase_resolve';
    state.nightPhase = 'shinobi';
    state.phaseEndsAt = 5000;
    state.playQueue = [
      {
        playerId: actorId,
        card: { id: 'sh_1', type: 'shinobi', timing: 'shinobi', priority: 1 },
        resolved: false,
        step: 'pick_target',
      },
    ];
    state.activeQueueIdx = 0;
    hostSecret.hands[targetId] = [];

    // Step 1: Pick target -> shinobi_decide prompt (even if actor privateState was missing in cache!)
    delete privateStates[actorId];
    expect(
      applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        { uid: actorId, type: 'resolve_target', targetId },
        2000
      )
    ).toBe(true);
    expect(state.playQueue[0].step).toBe('decide');
    expect(privateStates[actorId]?.activePrompt?.kind).toBe('shinobi_decide');

    // Step 2: Confirm kill -> target eliminated and queue finishes
    expect(
      applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        { uid: actorId, type: 'resolve_decision', confirm: true },
        2500
      )
    ).toBe(true);
    expect(state.players[targetId].alive).toBe(false);

    // Step 3: Missing activePrompt during decide step on timeout -> must advance, never freeze
    state.phase = 'phase_resolve';
    state.nightPhase = 'shinobi';
    state.phaseEndsAt = 3000;
    state.playQueue = [
      {
        playerId: actorId,
        card: { id: 'sh_2', type: 'shinobi', timing: 'shinobi', priority: 2 },
        resolved: false,
        step: 'decide',
      },
    ];
    state.activeQueueIdx = 0;
    privateStates[actorId].activePrompt = null;
    expect(tickNinjaSimulation(state, hostSecret, privateStates, 4000)).toBe(true);
    expect(state.playQueue[0]?.resolved ?? true).toBe(true);
  });

  it('does not double-transition draft_1 timeout into draft_2 auto-picks', async () => {
    const { tickNinjaSimulation } = await import('./ninjaLogic');
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    const [p1, , p3, p4] = players.map((p) => p.id);
    // p1, p3, p4 pick normally; p2 times out
    for (const uid of [p1, p3, p4]) {
      const card = hostSecret.draftPacks[uid][0];
      expect(
        applyNinjaAction(
          state,
          hostSecret,
          privateStates,
          { uid, type: 'draft_pick', cardId: card.id },
          1500
        )
      ).toBe(true);
    }
    state.phaseEndsAt = 2000;
    expect(tickNinjaSimulation(state, hostSecret, privateStates, 2500)).toBe(true);
    expect(state.phase).toBe('draft_2');
    // Nobody should have been auto-picked in draft_2 during the draft_1 timeout tick
    expect(Object.keys(hostSecret.draftPicks)).toEqual([]);
  });

  it('spirit_merchant resets phaseEndsAt on decide step and swaps the exact peeked token', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    const actorId = players[0].id;
    const targetId = players[1].id;
    hostSecret.tokensByPlayer[actorId] = [1];
    hostSecret.tokensByPlayer[targetId] = [2, 3, 4];
    state.phase = 'phase_resolve';
    state.nightPhase = 'trickster';
    state.activeQueueIdx = 0;
    state.phaseEndsAt = 1500;
    state.playQueue = [
      {
        playerId: actorId,
        card: { id: 'c_sm2', type: 'spirit_merchant', timing: 'trickster', priority: 4 },
        resolved: false,
        step: 'pick_target',
        peekTargetIds: [],
      },
    ];

    expect(
      applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        { uid: actorId, type: 'resolve_target', targetId },
        2000
      )
    ).toBe(true);
    expect(state.phaseEndsAt).toBe(27000);
    const prompt = privateStates[actorId].activePrompt;
    const peekedVal = prompt?.peekedTokenValue;
    expect(typeof peekedVal).toBe('number');
    expect(typeof prompt?.peekedTokenIndex).toBe('number');

    expect(
      applyNinjaAction(
        state,
        hostSecret,
        privateStates,
        { uid: actorId, type: 'resolve_decision', confirm: true },
        3000
      )
    ).toBe(true);
    expect(hostSecret.tokensByPlayer[actorId][0]).toBe(peekedVal);
    expect(hostSecret.tokensByPlayer[targetId][prompt!.peekedTokenIndex!]).toBe(1);
    expect(state.lastFx?.kind).toBe('swap_token');
    expect(state.lastFx?.swapNames).toEqual([
      state.players[actorId].name,
      state.players[targetId].name,
    ]);
  });

  it('records lastPhaseSummary on phase reveal and emits kill / swap_house / reflect FX events', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    const [p1, p2, p3, p4] = players.map((p) => p.id);

    // 1. Phase call -> beginPhaseResolve records lastPhaseSummary & reveal log
    state.phase = 'phase_call';
    state.nightPhase = 'spy';
    state.nightPhaseIndex = 0;
    hostSecret.callChoices = {};
    hostSecret.hands[p1] = [{ id: 'spy_1', type: 'spy', timing: 'spy', priority: 6 }];
    hostSecret.hands[p2] = [{ id: 'spy_2', type: 'spy', timing: 'spy', priority: 6 }];
    hostSecret.hands[p3] = [];
    hostSecret.hands[p4] = [];

    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p1, type: 'phase_call', cardIds: ['spy_1'] }, 1500)
    ).toBe(true);
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p2, type: 'phase_call', cardIds: ['spy_2'] }, 1600)
    ).toBe(true);
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p3, type: 'phase_call', cardIds: [] }, 1700)
    ).toBe(true);
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p4, type: 'phase_call', cardIds: [] }, 1800)
    ).toBe(true);

    expect(state.lastPhaseSummary?.phase).toBe('spy');
    expect(state.lastPhaseSummary?.plays).toHaveLength(2);
    expect(state.logs.some((l) => l.tone === 'reveal' && l.text.includes('密探(6)'))).toBe(true);

    // 2. Kill FX
    state.phase = 'phase_resolve';
    state.nightPhase = 'blind_assassin';
    state.activeQueueIdx = 0;
    state.playQueue = [
      {
        playerId: p1,
        card: { id: 'ba_1', type: 'blind_assassin', timing: 'blind_assassin', priority: 1 },
        resolved: false,
        step: 'pick_target',
      },
    ];
    hostSecret.hands[p2] = [];
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p1, type: 'resolve_target', targetId: p2 }, 2000)
    ).toBe(true);
    expect(state.lastFx?.kind).toBe('kill');
    expect(state.lastFx?.targetIds).toEqual([p2]);

    // 3. Mirror Monk Reflect FX
    state.phase = 'react_window';
    state.pendingKill = {
      attackerId: p1,
      targetId: p3,
      sourceLabel: '測試刺客',
      availableReacts: [{ id: 'mm_1', type: 'mirror_monk', timing: 'react', priority: 0 }],
      expiresAt: 15000,
    };
    hostSecret.hands[p3] = [{ id: 'mm_1', type: 'mirror_monk', timing: 'react', priority: 0 }];
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p3, type: 'react_choice', cardId: 'mm_1' }, 2500)
    ).toBe(true);
    expect(state.lastFx?.kind).toBe('reflect');
    expect(state.lastFx?.targetIds).toEqual([p1]);

    // 4. Shapeshifter house swap FX
    state.players[p1].alive = true;
    state.players[p2].alive = true;
    state.phase = 'phase_resolve';
    state.nightPhase = 'trickster';
    state.activeQueueIdx = 0;
    state.playQueue = [
      {
        playerId: p4,
        card: { id: 'ss_fx', type: 'shapeshifter', timing: 'trickster', priority: 1 },
        resolved: false,
        step: 'decide',
        peekTargetIds: [p1, p2],
      },
    ];
    privateStates[p4].activePrompt = {
      kind: 'shapeshifter_decide',
      cardId: 'ss_fx',
      targetIds: [p1, p2],
      peekedHouses: [],
    };
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p4, type: 'resolve_decision', confirm: true }, 3000)
    ).toBe(true);
    expect(state.lastFx?.kind).toBe('swap_house');
    expect(state.lastFx?.targetIds).toEqual([p1, p2]);
  });

  it('records ordered public phase actions without leaking secret peeked house or card names', () => {
    const players = makePlayers(4);
    const { state, hostSecret, privateStates } = createInitialNinjaGame(
      players,
      { targetScore: 10, actionTimeSec: 25, autoNextRound: true },
      1000
    );
    const [p1, p2, p3, p4] = players.map((p) => p.id);

    // Give p1 a Spy and p2 a Spy with distinct priorities; give p3 a specific house & hand card
    hostSecret.hands[p1] = [{ id: 'spy_1', type: 'spy', timing: 'spy', priority: 1 }];
    hostSecret.hands[p2] = [{ id: 'spy_2', type: 'spy', timing: 'spy', priority: 2 }];
    hostSecret.hands[p3] = [{ id: 'sec_card', type: 'mastermind', timing: 'reveal', priority: 0 }];
    hostSecret.hands[p4] = [{ id: 'mys_1', type: 'mystic', timing: 'mystic', priority: 1 }];

    state.phase = 'phase_call';
    state.nightPhase = 'spy';
    state.nightPhaseIndex = 0;

    // Everyone submits in spy phase
    applyNinjaAction(state, hostSecret, privateStates, { uid: p1, type: 'phase_call', cardIds: ['spy_1'] }, 1100);
    applyNinjaAction(state, hostSecret, privateStates, { uid: p2, type: 'phase_call', cardIds: ['spy_2'] }, 1100);
    applyNinjaAction(state, hostSecret, privateStates, { uid: p3, type: 'phase_call', cardIds: [] }, 1100);
    applyNinjaAction(state, hostSecret, privateStates, { uid: p4, type: 'phase_call', cardIds: [] }, 1100);

    expect(state.lastPhaseSummary?.plays).toHaveLength(2);
    expect(state.lastPhaseSummary?.actions).toEqual([]);

    // p1 spies on p3 -> first public action recorded without revealing p3's house
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p1, type: 'resolve_target', targetId: p3 }, 1200)
    ).toBe(true);
    const action1 = state.lastPhaseSummary?.actions?.[0];
    expect(action1?.actorId).toBe(p1);
    expect(action1?.targetNames).toEqual([state.players[p3].name]);
    expect(action1?.effectLabel).toBe('偷看了流派牌');
    expect(action1?.effectLabel).not.toContain(hostSecret.houses[p3].label);

    // p2 spies on p4 -> second public action recorded in order
    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p2, type: 'resolve_target', targetId: p4 }, 1300)
    ).toBe(true);
    expect(state.lastPhaseSummary?.actions).toHaveLength(2);
    const action2 = state.lastPhaseSummary?.actions?.[1];
    expect(action2?.actorId).toBe(p2);
    expect(action2?.targetNames).toEqual([state.players[p4].name]);

    // Transitioned to mystic phase; p4 mystic peeks p3 without leaking secret house or card name
    expect(state.nightPhase).toBe('mystic');
    applyNinjaAction(state, hostSecret, privateStates, { uid: p1, type: 'phase_call', cardIds: [] }, 1400);
    applyNinjaAction(state, hostSecret, privateStates, { uid: p2, type: 'phase_call', cardIds: [] }, 1400);
    applyNinjaAction(state, hostSecret, privateStates, { uid: p3, type: 'phase_call', cardIds: [] }, 1400);
    applyNinjaAction(state, hostSecret, privateStates, { uid: p4, type: 'phase_call', cardIds: ['mys_1'] }, 1400);

    expect(
      applyNinjaAction(state, hostSecret, privateStates, { uid: p4, type: 'resolve_target', targetId: p3 }, 1500)
    ).toBe(true);
    const mysticAction = state.lastPhaseSummary?.actions?.[0];
    expect(mysticAction?.actorId).toBe(p4);
    expect(mysticAction?.targetNames).toEqual([state.players[p3].name]);
    expect(mysticAction?.effectLabel).toBe('占卜了流派與手牌');
    expect(mysticAction?.effectLabel).not.toContain(hostSecret.houses[p3].label);
    expect(mysticAction?.effectLabel).not.toContain('首腦');
  });
});
