import type { PlayerState } from '../../platform/types';
import { shuffle } from '../card-core/deck';
import { buildWerewolfDeck, WEREWOLF_ROLES } from './roles';
import type {
  WerewolfGameState,
  WerewolfHostSecret,
  WerewolfNightAction,
  WerewolfNightEvent,
  WerewolfPlayerPublic,
  WerewolfPrivateState,
  WerewolfRoleId,
  WerewolfSettings,
  WerewolfTeam,
} from './types';

export const WEREWOLF_HOST_KEY = '__host__';

export const DEFAULT_WEREWOLF_SETTINGS: WerewolfSettings = {
  nightTimeSec: 45,
  discussionTimeSec: 180,
  voteTimeSec: 30,
  presetId: 'standard',
};

export function createDefaultWerewolfSettings(): WerewolfSettings {
  return { ...DEFAULT_WEREWOLF_SETTINGS };
}

export function createInitialWerewolfGame(
  players: PlayerState[],
  settings: WerewolfSettings,
  nowMs: number
): {
  state: WerewolfGameState;
  hostSecret: WerewolfHostSecret;
  privateStates: Record<string, WerewolfPrivateState>;
} {
  const playerOrder = players.map((p) => p.id);
  const rolePool = buildWerewolfDeck(players.length, settings.presetId);
  const dealt = shuffle([...rolePool]);
  const initialRoles: Record<string, WerewolfRoleId> = {};
  const publicPlayers: Record<string, WerewolfPlayerPublic> = {};
  const privateStates: Record<string, WerewolfPrivateState> = {};

  players.forEach((p, idx) => {
    const role = dealt[idx];
    initialRoles[p.id] = role;
    publicPlayers[p.id] = {
      id: p.id,
      name: p.name,
      color: p.color,
      hat: p.hat ?? null,
      isBot: Boolean(p.isBot),
      nightReady: Boolean(p.isBot),
      voted: false,
      claimText: null,
    };
  });

  const centerCards: [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId] = [
    dealt[players.length],
    dealt[players.length + 1],
    dealt[players.length + 2],
  ];

  // Build initial night knowledge (werewolves, minion, masons)
  const wolfIds = playerOrder.filter((id) => initialRoles[id] === 'werewolf');
  const masonIds = playerOrder.filter((id) => initialRoles[id] === 'mason');

  for (const p of players) {
    const role = initialRoles[p.id];
    let knownPeers: Array<{ id: string; name: string; role: WerewolfRoleId }> | undefined;
    let isLoneWolf = false;
    let initialResult: string | null = null;

    if (role === 'werewolf') {
      const others = wolfIds
        .filter((id) => id !== p.id)
        .map((id) => ({ id, name: publicPlayers[id].name, role: 'werewolf' as const }));
      if (others.length > 0) {
        knownPeers = others;
        initialResult = `你的狼隊友：${others.map((o) => o.name).join('、')}`;
      } else {
        isLoneWolf = true;
        initialResult = '場上只有你一隻狼人！你可以偷看 1 張中央底牌。';
      }
    } else if (role === 'minion') {
      knownPeers = wolfIds.map((id) => ({
        id,
        name: publicPlayers[id].name,
        role: 'werewolf' as const,
      }));
      initialResult =
        knownPeers.length > 0
          ? `你看到的狼人：${knownPeers.map((o) => o.name).join('、')}`
          : '場上沒有狼人玩家（全在中央底牌）！只要保住自己別出局即可獲勝。';
    } else if (role === 'mason') {
      const others = masonIds
        .filter((id) => id !== p.id)
        .map((id) => ({ id, name: publicPlayers[id].name, role: 'mason' as const }));
      knownPeers = others;
      initialResult =
        others.length > 0
          ? `另一位守衛是：${others.map((o) => o.name).join('、')}`
          : '另一張守衛牌在中央底牌中。';
    }

    const noActionRole =
      role === 'villager' ||
      role === 'tanner' ||
      role === 'hunter' ||
      role === 'minion' ||
      role === 'mason' ||
      role === 'insomniac' ||
      (role === 'werewolf' && !isLoneWolf);

    privateStates[p.id] = {
      initialRole: role,
      ...(knownPeers ? { knownPeers } : {}),
      isLoneWolf,
      actionSubmitted: Boolean(noActionRole),
      nightResult: initialResult,
      seenRole: null,
    };
  }

  // Generate instant smart actions for bots
  const actions: Record<string, WerewolfNightAction> = {};
  for (const p of players) {
    if (!p.isBot) continue;
    actions[p.id] = pickBotNightAction(p.id, initialRoles[p.id], playerOrder, Boolean(privateStates[p.id].isLoneWolf));
  }

  const state: WerewolfGameState = {
    phase: 'night',
    playerOrder,
    rolePool,
    nightTimeSec: settings.nightTimeSec,
    discussionTimeSec: settings.discussionTimeSec,
    voteTimeSec: settings.voteTimeSec,
    phaseEndsAt: nowMs + settings.nightTimeSec * 1000,
    players: publicPlayers,
    centerCards: null,
    updatedAt: nowMs,
  };

  return {
    state,
    hostSecret: {
      initialRoles,
      centerCards,
      actions,
      votes: {},
    },
    privateStates,
  };
}

function pickBotNightAction(
  botId: string,
  role: WerewolfRoleId,
  playerOrder: string[],
  isLoneWolf: boolean
): WerewolfNightAction {
  const others = shuffle(playerOrder.filter((id) => id !== botId));
  if (role === 'werewolf' && isLoneWolf) {
    return { kind: 'wolf_peek_center', centerIdx: Math.floor(Math.random() * 3) };
  }
  if (role === 'seer' && others.length > 0) {
    if (Math.random() < 0.65) {
      return { kind: 'seer_player', targetPlayerId: others[0] };
    }
    return { kind: 'seer_center', centerIdx: 0, secondCenterIdx: 1 };
  }
  if (role === 'robber' && others.length > 0) {
    return { kind: 'robber_swap', targetPlayerId: others[0] };
  }
  if (role === 'troublemaker' && others.length >= 2) {
    return {
      kind: 'troublemaker_swap',
      targetPlayerId: others[0],
      secondPlayerId: others[1],
    };
  }
  if (role === 'drunk') {
    return { kind: 'drunk_swap', centerIdx: Math.floor(Math.random() * 3) };
  }
  return { kind: 'none' };
}

/**
 * Resolves the entire night strictly in official One Night Ultimate Werewolf wake-up order:
 * Werewolf -> Minion -> Mason -> Seer -> Robber -> Troublemaker -> Drunk -> Insomniac.
 * Returns final swapped roles, updated center cards, private results per player, and host log!
 */
export function resolveNightPhase(
  state: WerewolfGameState,
  hostSecret: WerewolfHostSecret
): {
  finalRoles: Record<string, WerewolfRoleId>;
  finalCenter: [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId];
  privateResults: Record<string, { nightResult: string; seenRole?: WerewolfRoleId | null }>;
  nightEvents: WerewolfNightEvent[];
} {
  const roles: Record<string, WerewolfRoleId> = { ...hostSecret.initialRoles };
  const center: [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId] = [...hostSecret.centerCards];
  const privateResults: Record<string, { nightResult: string; seenRole?: WerewolfRoleId | null }> = {};
  const nightEvents: WerewolfNightEvent[] = [];

  const getName = (id: string) => state.players[id]?.name || '玩家';
  const roleLabel = (r: WerewolfRoleId) => `${WEREWOLF_ROLES[r].emoji} ${WEREWOLF_ROLES[r].name}`;

  const findInitial = (r: WerewolfRoleId) =>
    state.playerOrder.filter((id) => hostSecret.initialRoles[id] === r);

  // 1. Lone Wolf center peek
  const wolves = findInitial('werewolf');
  for (const wid of wolves) {
    const act = hostSecret.actions[wid];
    if (wolves.length === 1 && act?.kind === 'wolf_peek_center') {
      const idx = Math.max(0, Math.min(2, act.centerIdx ?? 0));
      const peeked = center[idx];
      privateResults[wid] = {
        nightResult: `你是獨狼！你偷看了中央第 ${idx + 1} 張牌：${roleLabel(peeked)}`,
        seenRole: peeked,
      };
      nightEvents.push({
        role: 'werewolf',
        actorName: getName(wid),
        summary: `獨狼偷看了中央第 ${idx + 1} 張牌（${roleLabel(peeked)}）`,
      });
    } else if (wolves.length > 1) {
      const mates = wolves.filter((id) => id !== wid).map(getName).join('、');
      privateResults[wid] = { nightResult: `你的狼隊友：${mates}` };
    } else {
      privateResults[wid] = { nightResult: '場上只有你一隻狼人。' };
    }
  }

  // 2. Minion & 3. Mason already see peers
  for (const mid of findInitial('minion')) {
    privateResults[mid] = {
      nightResult:
        wolves.length > 0
          ? `你看到的狼人：${wolves.map(getName).join('、')}`
          : '場上沒有狼人玩家（全在中央底牌）。',
    };
  }
  const masons = findInitial('mason');
  for (const mid of masons) {
    const others = masons.filter((id) => id !== mid).map(getName);
    privateResults[mid] = {
      nightResult:
        others.length > 0
          ? `另一位守衛：${others.join('、')}`
          : '另一張守衛牌在中央底牌中。',
    };
  }

  // 4. Seer
  for (const sid of findInitial('seer')) {
    const act = hostSecret.actions[sid];
    if (act?.kind === 'seer_player' && act.targetPlayerId && roles[act.targetPlayerId]) {
      const seen = roles[act.targetPlayerId];
      privateResults[sid] = {
        nightResult: `你查驗了「${getName(act.targetPlayerId)}」，他的身分是：${roleLabel(seen)}`,
        seenRole: seen,
      };
      nightEvents.push({
        role: 'seer',
        actorName: getName(sid),
        summary: `查驗了 ${getName(act.targetPlayerId)}（${roleLabel(seen)}）`,
      });
    } else if (act?.kind === 'seer_center') {
      const i1 = Math.max(0, Math.min(2, act.centerIdx ?? 0));
      let i2 = Math.max(0, Math.min(2, act.secondCenterIdx ?? (i1 === 0 ? 1 : 0)));
      if (i2 === i1) i2 = (i1 + 1) % 3;
      const r1 = center[i1];
      const r2 = center[i2];
      privateResults[sid] = {
        nightResult: `你查驗了中央第 ${i1 + 1}、${i2 + 1} 張：${roleLabel(r1)} 與 ${roleLabel(r2)}`,
      };
      nightEvents.push({
        role: 'seer',
        actorName: getName(sid),
        summary: `查驗中央第 ${i1 + 1}、${i2 + 1} 張（${roleLabel(r1)}、${roleLabel(r2)}）`,
      });
    } else {
      privateResults[sid] = { nightResult: '你昨晚閉眼休息，沒有查驗。' };
    }
  }

  // 5. Robber
  for (const rid of findInitial('robber')) {
    const act = hostSecret.actions[rid];
    if (act?.kind === 'robber_swap' && act.targetPlayerId && act.targetPlayerId !== rid && roles[act.targetPlayerId]) {
      const targetId = act.targetPlayerId;
      const stolen = roles[targetId];
      roles[targetId] = roles[rid];
      roles[rid] = stolen;
      privateResults[rid] = {
        nightResult: `你搶走了「${getName(targetId)}」的牌！你現在的新身分是：${roleLabel(stolen)}`,
        seenRole: stolen,
      };
      nightEvents.push({
        role: 'robber',
        actorName: getName(rid),
        summary: `與 ${getName(targetId)} 交換身分，搶得 ${roleLabel(stolen)}`,
      });
    } else {
      privateResults[rid] = { nightResult: '你昨晚沒有交換身分牌。' };
    }
  }

  // 6. Troublemaker
  for (const tid of findInitial('troublemaker')) {
    const act = hostSecret.actions[tid];
    if (
      act?.kind === 'troublemaker_swap' &&
      act.targetPlayerId &&
      act.secondPlayerId &&
      act.targetPlayerId !== act.secondPlayerId &&
      act.targetPlayerId !== tid &&
      act.secondPlayerId !== tid &&
      roles[act.targetPlayerId] &&
      roles[act.secondPlayerId]
    ) {
      const a = act.targetPlayerId;
      const b = act.secondPlayerId;
      const tmp = roles[a];
      roles[a] = roles[b];
      roles[b] = tmp;
      privateResults[tid] = {
        nightResult: `你偷偷交換了「${getName(a)}」與「${getName(b)}」的身分牌！`,
      };
      nightEvents.push({
        role: 'troublemaker',
        actorName: getName(tid),
        summary: `交換了 ${getName(a)} 與 ${getName(b)} 的身分牌`,
      });
    } else {
      privateResults[tid] = { nightResult: '你昨晚沒有交換其他人的牌。' };
    }
  }

  // 7. Drunk
  for (const did of findInitial('drunk')) {
    const act = hostSecret.actions[did];
    if (act?.kind === 'drunk_swap') {
      const idx = Math.max(0, Math.min(2, act.centerIdx ?? 0));
      const tmp = roles[did];
      roles[did] = center[idx];
      center[idx] = tmp;
      privateResults[did] = {
        nightResult: `醉醺醺的你把自己的牌換成中央第 ${idx + 1} 張（不知道自己現在是誰！）`,
      };
      nightEvents.push({
        role: 'drunk',
        actorName: getName(did),
        summary: `盲換了中央第 ${idx + 1} 張底牌`,
      });
    } else {
      privateResults[did] = { nightResult: '你昨晚忘了換牌。' };
    }
  }

  // 8. Insomniac (checks their FINAL role after all swaps!)
  for (const iid of findInitial('insomniac')) {
    const finalR = roles[iid];
    const changed = finalR !== hostSecret.initialRoles[iid];
    privateResults[iid] = {
      nightResult: changed
        ? `你天亮前驚醒，發現自己的身分被換成了：${roleLabel(finalR)}！`
        : `你天亮前查看自己的牌，依然是：${roleLabel(finalR)}。`,
      seenRole: finalR,
    };
    nightEvents.push({
      role: 'insomniac',
      actorName: getName(iid),
      summary: `天亮確認最終身分為 ${roleLabel(finalR)}`,
    });
  }

  return { finalRoles: roles, finalCenter: center, privateResults, nightEvents };
}

/**
 * Resolves voting outcomes including tie rules, Hunter's dying shot, and Tanner / Werewolf / Village win logic.
 */
export function resolveWerewolfVotes(
  state: WerewolfGameState,
  hostSecret: WerewolfHostSecret
): {
  finalRoles: Record<string, WerewolfRoleId>;
  finalCenter: [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId];
  nightEvents: WerewolfNightEvent[];
  votes: Record<string, string>;
  voteCounts: Record<string, number>;
  eliminatedIds: string[];
  winnerIds: string[];
  winnerTeam: WerewolfTeam | 'no_wolf_village' | 'no_wolf_loss';
  winTitle: string;
  winReason: string;
} {
  const { finalRoles, finalCenter, nightEvents } = resolveNightPhase(state, hostSecret);
  const votes: Record<string, string> = { ...hostSecret.votes };

  // Auto-fill missing votes (e.g. bots or timed-out players)
  for (const id of state.playerOrder) {
    if (!votes[id]) {
      const others = state.playerOrder.filter((o) => o !== id);
      votes[id] = others[Math.floor(Math.random() * others.length)] ?? id;
    }
  }

  const voteCounts: Record<string, number> = {};
  for (const id of state.playerOrder) voteCounts[id] = 0;
  for (const target of Object.values(votes)) {
    if (voteCounts[target] !== undefined) voteCounts[target] += 1;
  }

  const maxVotes = Math.max(0, ...Object.values(voteCounts));
  const eliminatedSet = new Set<string>();
  if (maxVotes >= 2) {
    for (const [pid, count] of Object.entries(voteCounts)) {
      if (count === maxVotes) eliminatedSet.add(pid);
    }
  }

  // Hunter dying shot: if a player whose FINAL role is Hunter dies, their vote target also dies!
  const initialEliminated = Array.from(eliminatedSet);
  for (const eid of initialEliminated) {
    if (finalRoles[eid] === 'hunter' && votes[eid] && votes[eid] !== eid) {
      eliminatedSet.add(votes[eid]);
    }
  }
  const eliminatedIds = Array.from(eliminatedSet);

  const wolfPlayers = state.playerOrder.filter((id) => finalRoles[id] === 'werewolf');
  const minionPlayers = state.playerOrder.filter((id) => finalRoles[id] === 'minion');
  const tannerPlayers = state.playerOrder.filter((id) => finalRoles[id] === 'tanner');

  const wolfDied = eliminatedIds.some((id) => finalRoles[id] === 'werewolf');
  const tannerDied = eliminatedIds.some((id) => finalRoles[id] === 'tanner');
  const minionDied = eliminatedIds.some((id) => finalRoles[id] === 'minion');

  let winnerTeam: WerewolfTeam | 'no_wolf_village' | 'no_wolf_loss';
  let winTitle: string;
  let winReason: string;
  const winnerIds: string[] = [];

  if (tannerDied && !wolfDied) {
    winnerTeam = 'tanner';
    winTitle = '💀 皮匠單獨獲勝！';
    winReason = '你們竟然真的把一心想出局的皮匠處決了！';
    winnerIds.push(...eliminatedIds.filter((id) => finalRoles[id] === 'tanner'));
  } else if (wolfPlayers.length === 0) {
    // No werewolf among players (all wolves in center!)
    if (eliminatedIds.length === 0) {
      winnerTeam = 'no_wolf_village';
      winTitle = '🎉 村民陣營獲勝！';
      winReason = '場上其實沒有狼人，大家成功分散投票、平安度過！';
      winnerIds.push(
        ...state.playerOrder.filter((id) => WEREWOLF_ROLES[finalRoles[id]].team === 'village')
      );
    } else if (minionDied && !tannerDied) {
      winnerTeam = 'no_wolf_village';
      winTitle = '🎉 村民陣營獲勝！';
      winReason = '雖然沒有狼人，但你們成功抓出了潛伏的爪牙！';
      winnerIds.push(
        ...state.playerOrder.filter((id) => WEREWOLF_ROLES[finalRoles[id]].team === 'village')
      );
    } else {
      winnerTeam = 'no_wolf_loss';
      winTitle = '😈 狼人／爪牙獲勝！';
      winReason = '場上沒有狼人，但村民還是誤殺了無辜的人…';
      winnerIds.push(...minionPlayers);
      if (tannerDied) {
        winnerIds.push(...eliminatedIds.filter((id) => finalRoles[id] === 'tanner'));
      }
    }
  } else if (wolfDied) {
    winnerTeam = 'village';
    winTitle = '🎉 村民陣營獲勝！';
    winReason = '成功識破偽裝，處決了狼人！';
    winnerIds.push(
      ...state.playerOrder.filter((id) => WEREWOLF_ROLES[finalRoles[id]].team === 'village')
    );
    if (tannerDied) {
      winReason = '狼人與皮匠同時出局，村民與皮匠共同獲勝！';
      winnerIds.push(...eliminatedIds.filter((id) => finalRoles[id] === 'tanner'));
    }
  } else {
    winnerTeam = 'werewolf';
    winTitle = '🐺 狼人陣營獲勝！';
    winReason =
      eliminatedIds.length === 0
        ? '投票全部分散無人出局，狼人順利逃過一劫！'
        : '所有狼人都安全存活下來了！';
    winnerIds.push(...wolfPlayers, ...minionPlayers);
    if (tannerPlayers.length > 0 && tannerDied) {
      winnerIds.push(...eliminatedIds.filter((id) => finalRoles[id] === 'tanner'));
    }
  }

  return {
    finalRoles,
    finalCenter,
    nightEvents,
    votes,
    voteCounts,
    eliminatedIds,
    winnerIds: Array.from(new Set(winnerIds)),
    winnerTeam,
    winTitle,
    winReason,
  };
}
