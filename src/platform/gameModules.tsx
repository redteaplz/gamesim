import React from 'react';
import { getGameMeta } from './gameRegistry';
import {
  buildGameFeedClearPatch,
  buildReturnToWaitingPlayersPatch,
} from './plazaRewards';
import type { GameModuleMeta, RoomAdapter, RoomData } from './types';
import type { MusicTrack } from '../games/music-quiz/types';
import { MusicQuizView } from '../games/music-quiz/MusicQuizView';
import type { QuizQuestion } from '../games/quick-quiz/types';
import { QuickQuizView } from '../games/quick-quiz/QuickQuizView';
import { TimeBombView } from '../games/time-bomb/TimeBombView';
import { NightOfTheNinjaView } from '../games/night-of-the-ninja/NightOfTheNinjaView';
import { DrawGuessView } from '../games/draw-and-guess/DrawGuessView';
import { OneNightWerewolfView } from '../games/one-night-werewolf/OneNightWerewolfView';

export interface GameModuleRenderContext {
  /** Game-scoped room snapshot (players filtered to playingPlayerIds during partial-ready play) */
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  onLeave: () => Promise<void>;
  onReturnToWaiting: () => Promise<void>;
  topBarEl: HTMLDivElement | null;
  customQuestions: QuizQuestion[] | null;
  musicTracks: MusicTrack[] | null;
  onTurntableSpinningChange: (spinning: boolean) => void;
  onRemainingSecChange: (sec: number | undefined) => void;
  onRegisterNextAction: (fn: (() => void) | null) => void;
  secretBankQuestions?: QuizQuestion[] | null;
  secretBankEnabled?: boolean;
  hostQuestionOrder: string[];
  onHostQuestionOrderChange: (order: string[]) => void;
}

export interface GameStartValidation {
  ok: boolean;
  reason: string | null;
}

/**
 * Unified plugin interface for games registered in gamesim.
 * New games only need to add metadata in `gameRegistry.ts` and register one module entry here,
 * instead of scattering switch/if-else branches across RoomStageShell.
 * (Code splitting / React.lazy is intentionally deferred to the upcoming file-split refactor.)
 */
export interface GameModule {
  id: string;
  meta: GameModuleMeta;
  /** True when the game renders inside the shared PixiJS stage table (e.g. Quick Quiz, Music Quiz) */
  usesStage: boolean;
  tableTheme: 'default' | 'turntable';
  /** True if the module stores secret hands/roles in RTDB privateStates that must be cleared on exit */
  hasPrivateState: boolean;
  validateStart: (playerCount: number) => GameStartValidation;
  buildReturnToWaitingPatch: (room: RoomData, nowTs: number) => Record<string, unknown>;
  renderGameView: (ctx: GameModuleRenderContext) => React.ReactNode;
}

function defaultValidateStart(meta: GameModuleMeta, playerCount: number): GameStartValidation {
  if (playerCount < meta.minPlayers) {
    return { ok: false, reason: `「${meta.title}」至少需要 ${meta.minPlayers} 人` };
  }
  if (playerCount > meta.maxPlayers) {
    return { ok: false, reason: `「${meta.title}」最多支援 ${meta.maxPlayers} 人` };
  }
  return { ok: true, reason: null };
}

function defaultReturnToWaitingPatch(room: RoomData, nowTs: number): Record<string, unknown> {
  return {
    'meta/status': 'waiting',
    'meta/historyId': null,
    state: null,
    actions: null,
    ...buildGameFeedClearPatch(room.feed),
    ...buildReturnToWaitingPlayersPatch(room, nowTs),
  };
}

function makeModule(
  id: string,
  opts: Omit<GameModule, 'id' | 'meta' | 'validateStart' | 'buildReturnToWaitingPatch'> & {
    validateStart?: GameModule['validateStart'];
    buildReturnToWaitingPatch?: GameModule['buildReturnToWaitingPatch'];
  }
): GameModule {
  const meta = getGameMeta(id);
  return {
    id,
    meta,
    usesStage: opts.usesStage,
    tableTheme: opts.tableTheme,
    hasPrivateState: opts.hasPrivateState,
    validateStart: opts.validateStart ?? ((count) => defaultValidateStart(meta, count)),
    buildReturnToWaitingPatch: opts.buildReturnToWaitingPatch ?? defaultReturnToWaitingPatch,
    renderGameView: opts.renderGameView,
  };
}

export const GAME_MODULES: Record<string, GameModule> = {
  'quick-quiz': makeModule('quick-quiz', {
    usesStage: true,
    tableTheme: 'default',
    hasPrivateState: false,
    renderGameView: (ctx) => (
      <QuickQuizView
        room={ctx.room}
        currentUserId={ctx.currentUserId}
        customQuestions={ctx.customQuestions}
        adapter={ctx.adapter}
        onBackToLobby={() => void ctx.onLeave()}
        hideStage
        topBarTarget={ctx.topBarEl}
        onRemainingSecChange={ctx.onRemainingSecChange}
        onRegisterNextAction={ctx.onRegisterNextAction}
        secretBankQuestions={ctx.secretBankQuestions}
        secretBankEnabled={ctx.secretBankEnabled}
        hostQuestionOrder={ctx.hostQuestionOrder}
        onHostQuestionOrderChange={ctx.onHostQuestionOrderChange}
      />
    ),
  }),
  'music-quiz': makeModule('music-quiz', {
    usesStage: true,
    tableTheme: 'turntable',
    hasPrivateState: false,
    renderGameView: (ctx) => (
      <MusicQuizView
        room={ctx.room}
        currentUserId={ctx.currentUserId}
        tracks={ctx.musicTracks}
        adapter={ctx.adapter}
        onBackToLobby={() => void ctx.onLeave()}
        hideStage
        topBarTarget={ctx.topBarEl}
        onTurntableSpinningChange={ctx.onTurntableSpinningChange}
        onRemainingSecChange={ctx.onRemainingSecChange}
        onRegisterNextAction={ctx.onRegisterNextAction}
      />
    ),
  }),
  'time-bomb': makeModule('time-bomb', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    renderGameView: (ctx) => (
      <TimeBombView
        room={ctx.room}
        currentUserId={ctx.currentUserId}
        adapter={ctx.adapter}
        onBackToLobby={() => void ctx.onLeave()}
      />
    ),
  }),
  'night-of-the-ninja': makeModule('night-of-the-ninja', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    renderGameView: (ctx) => (
      <NightOfTheNinjaView
        room={ctx.room}
        currentUserId={ctx.currentUserId}
        adapter={ctx.adapter}
        onBackToLobby={() => void ctx.onLeave()}
      />
    ),
  }),
  'draw-and-guess': makeModule('draw-and-guess', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    renderGameView: (ctx) => (
      <DrawGuessView
        room={ctx.room}
        currentUserId={ctx.currentUserId}
        adapter={ctx.adapter}
        onBackToLobby={ctx.onReturnToWaiting}
        onLeave={ctx.onLeave}
      />
    ),
  }),
  'one-night-werewolf': makeModule('one-night-werewolf', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    renderGameView: (ctx) => (
      <OneNightWerewolfView
        room={ctx.room}
        currentUserId={ctx.currentUserId}
        adapter={ctx.adapter}
        onBackToLobby={() => void ctx.onLeave()}
      />
    ),
  }),
};

export function getGameModule(gameId: string): GameModule {
  return GAME_MODULES[gameId] ?? GAME_MODULES['quick-quiz'];
}

export function validateGameStartCount(gameId: string, playerCount: number): GameStartValidation {
  return getGameModule(gameId).validateStart(playerCount);
}
