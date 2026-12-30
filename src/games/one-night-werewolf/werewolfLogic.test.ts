import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../platform/types';
import { buildWerewolfDeck, validateWerewolfCustomDeck } from './roles';
import {
  createDefaultWerewolfSettings,
  createInitialWerewolfGame,
  resolveNightPhase,
  resolveWerewolfVotes,
} from './werewolfLogic';
import type { WerewolfGameState, WerewolfHostSecret, WerewolfRoleId } from './types';

function makePlayers(count: number): PlayerState[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `玩家${i + 1}`,
    color: 'red',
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

function makeFixedGame(
  roleMap: Record<string, WerewolfRoleId>,
  centerCards: [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId],
  actions: WerewolfHostSecret['actions'] = {},
  votes: Record<string, string> = {}
): { state: WerewolfGameState; hostSecret: WerewolfHostSecret } {
  const playerOrder = Object.keys(roleMap);
  const players: WerewolfGameState['players'] = {};
  for (const id of playerOrder) {
    players[id] = {
      id,
      name: id.toUpperCase(),
      color: 'blue',
      hat: null,
      isBot: false,
      nightReady: true,
      voted: Boolean(votes[id]),
      claimText: null,
    };
  }
  return {
    state: {
      phase: 'voting',
      playerOrder,
      rolePool: [...Object.values(roleMap), ...centerCards],
      nightTimeSec: 45,
      discussionTimeSec: 180,
      voteTimeSec: 30,
      phaseEndsAt: 999999,
      players,
      centerCards: null,
      updatedAt: 0,
    },
    hostSecret: {
      initialRoles: { ...roleMap },
      centerCards: [...centerCards] as [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId],
      actions,
      votes,
    },
  };
}

describe('werewolfLogic', () => {
  it('initializes every role with actionSubmitted=false so no-action roles can confirm night ready', () => {
    const players = makePlayers(5);
    const { state, hostSecret, privateStates } = createInitialWerewolfGame(
      players,
      createDefaultWerewolfSettings(),
      1000
    );

    expect(state.phase).toBe('night');
    expect(state.playerOrder).toHaveLength(5);
    expect(hostSecret.centerCards).toHaveLength(3);
    expect(state.rolePool).toHaveLength(8);
    for (const p of players) {
      expect(privateStates[p.id].actionSubmitted).toBe(false);
    }
  });

  it('resolves night swap order accurately (Robber -> Troublemaker -> Drunk -> Insomniac)', () => {
    const { state, hostSecret } = makeFixedGame(
      {
        p1: 'robber',
        p2: 'troublemaker',
        p3: 'werewolf',
        p4: 'drunk',
        p5: 'insomniac',
      },
      ['villager', 'seer', 'mason'],
      {
        p1: { kind: 'robber_swap', targetPlayerId: 'p3' }, // p1 <-> p3 => p1=werewolf, p3=robber
        p2: { kind: 'troublemaker_swap', targetPlayerId: 'p1', secondPlayerId: 'p5' }, // p1 <-> p5 => p1=insomniac, p5=werewolf
        p4: { kind: 'drunk_swap', centerIdx: 1 }, // p4 <-> center[1] (seer)
      }
    );

    const res = resolveNightPhase(state, hostSecret);
    expect(res.finalRoles.p1).toBe('insomniac');
    expect(res.finalRoles.p3).toBe('robber');
    expect(res.finalRoles.p5).toBe('werewolf');
    expect(res.finalRoles.p4).toBe('seer');
    expect(res.finalCenter[1]).toBe('drunk');
    // Insomniac wakes last and sees their NEW final role (werewolf)
    expect(res.privateResults.p5.nightResult).toContain('狼人');
  });

  it('determines village win using FINAL swapped roles when wolf is eliminated', () => {
    const { state, hostSecret } = makeFixedGame(
      { p1: 'robber', p2: 'werewolf', p3: 'villager' },
      ['seer', 'villager', 'mason'],
      { p1: { kind: 'robber_swap', targetPlayerId: 'p2' } }, // p1 becomes werewolf
      { p1: 'p2', p2: 'p1', p3: 'p1' } // p1 eliminated with 2 votes
    );

    const outcome = resolveWerewolfVotes(state, hostSecret);
    expect(outcome.eliminatedIds).toEqual(['p1']);
    expect(outcome.winnerTeam).toBe('village');
    expect(outcome.winnerIds).toContain('p2');
    expect(outcome.winnerIds).toContain('p3');
    expect(outcome.winnerIds).not.toContain('p1');
  });

  it('eliminates nobody when everyone gets exactly 1 vote (wolf survives)', () => {
    const { state, hostSecret } = makeFixedGame(
      { p1: 'werewolf', p2: 'villager', p3: 'seer' },
      ['robber', 'drunk', 'villager'],
      {},
      { p1: 'p2', p2: 'p3', p3: 'p1' }
    );

    const outcome = resolveWerewolfVotes(state, hostSecret);
    expect(outcome.eliminatedIds).toHaveLength(0);
    expect(outcome.winnerTeam).toBe('werewolf');
  });

  it('awards solo win to tanner when tanner is eliminated and no wolf dies', () => {
    const { state, hostSecret } = makeFixedGame(
      { p1: 'tanner', p2: 'werewolf', p3: 'villager' },
      ['seer', 'robber', 'mason'],
      {},
      { p1: 'p2', p2: 'p1', p3: 'p1' }
    );

    const outcome = resolveWerewolfVotes(state, hostSecret);
    expect(outcome.eliminatedIds).toEqual(['p1']);
    expect(outcome.winnerTeam).toBe('tanner');
    expect(outcome.winnerIds).toEqual(['p1']);
  });

  it('handles no-wolf center games properly (no elimination = village win)', () => {
    const { state, hostSecret } = makeFixedGame(
      { p1: 'villager', p2: 'seer', p3: 'robber' },
      ['werewolf', 'werewolf', 'mason'],
      {},
      { p1: 'p2', p2: 'p3', p3: 'p1' }
    );

    const outcome = resolveWerewolfVotes(state, hostSecret);
    expect(outcome.eliminatedIds).toHaveLength(0);
    expect(outcome.winnerTeam).toBe('no_wolf_village');
  });

  it('triggers hunter dying shot against their vote target', () => {
    const { state, hostSecret } = makeFixedGame(
      { p1: 'hunter', p2: 'werewolf', p3: 'villager' },
      ['seer', 'robber', 'mason'],
      {},
      { p1: 'p2', p2: 'p1', p3: 'p1' } // hunter p1 eliminated, shoots wolf p2
    );

    const outcome = resolveWerewolfVotes(state, hostSecret);
    expect(outcome.eliminatedIds).toEqual(expect.arrayContaining(['p1', 'p2']));
    expect(outcome.winnerTeam).toBe('village');
  });

  it('validates and builds custom Werewolf decks against base rules', () => {
    const validCustom: WerewolfRoleId[] = [
      'werewolf',
      'seer',
      'robber',
      'mason',
      'mason',
      'tanner',
    ];
    expect(validateWerewolfCustomDeck(validCustom, 3).ok).toBe(true);
    expect(buildWerewolfDeck(3, 'custom', validCustom)).toEqual(validCustom);

    // Reject missing werewolf
    const noWolf: WerewolfRoleId[] = ['villager', 'seer', 'robber', 'drunk', 'tanner', 'hunter'];
    expect(validateWerewolfCustomDeck(noWolf, 3).ok).toBe(false);
    // Fallback to standard deck when invalid
    expect(buildWerewolfDeck(3, 'custom', noWolf)).toEqual(buildWerewolfDeck(3, 'standard'));

    // Reject unpaired mason
    const oddMason: WerewolfRoleId[] = ['werewolf', 'mason', 'seer', 'robber', 'drunk', 'villager'];
    expect(validateWerewolfCustomDeck(oddMason, 3).ok).toBe(false);

    // Reject wrong count
    expect(validateWerewolfCustomDeck(['werewolf', 'seer'], 3).ok).toBe(false);
  });

  it('never deals a single unpaired mason across all presets and player counts 3..10', () => {
    const presets = ['standard', 'chaos', 'tanner'] as const;
    for (const preset of presets) {
      for (let count = 3; count <= 10; count++) {
        const deck = buildWerewolfDeck(count, preset);
        const masonCount = deck.filter((r) => r === 'mason').length;
        expect(masonCount === 0 || masonCount === 2).toBe(true);
        expect(deck.length).toBe(count + 3);
      }
    }
  });
});
