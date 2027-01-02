import React from 'react';
import {
  LazyDrawGuessSettingsPanel,
  LazyDrawGuessTabletopView,
  LazyDrawGuessView,
  LazyMusicQuizView,
  LazyNinjaSettingsPanel,
  LazyNightOfTheNinjaTabletopView,
  LazyNightOfTheNinjaView,
  LazyOneNightWerewolfTabletopView,
  LazyOneNightWerewolfView,
  LazyQuickQuizView,
  LazyTakeFiveSettingsPanel,
  LazyTakeFiveTabletopView,
  LazyTakeFiveView,
  LazyTimeBombSettingsPanel,
  LazyTimeBombTabletopView,
  LazyTimeBombView,
  LazyWerewolfSettingsPanel,
} from './gameLazyViews';
import { getGameMeta } from './gameRegistry';
import {
  buildGameFeedClearPatch,
  buildReturnToWaitingPlayersPatch,
} from './plazaRewards';
import type { AppThemeId } from './theme';
import type { GameModuleMeta, PlayerState, RoomAdapter, RoomData } from './types';
import type { MusicTrack } from '../games/music-quiz/types';
import type { QuizQuestion } from '../games/quick-quiz/types';

export interface GameModuleRenderContext {
  /** Game-scoped room snapshot (players filtered to playingPlayerIds during partial-ready play) */
  room: RoomData;
  currentUserId: string;
  adapter: RoomAdapter;
  onLeave: () => Promise<void>;
  onReturnToWaiting: () => Promise<void>;
  onReturnToRoom?: () => void;
  onReplay?: () => Promise<void>;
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
  theme?: AppThemeId;
}

export interface GameSettingsPanelContext {
  settings: Record<string, unknown>;
  isHost: boolean;
  playerCount: number;
  onChange: (patch: Record<string, unknown>) => void;
}

export interface GameStartContext {
  participants: PlayerState[];
  settings: Record<string, unknown>;
  startedAt: number;
  serverTimestamp: unknown;
}

export interface PreparedStartResult {
  gameState: Record<string, unknown>;
  privateStates?: Record<string, Record<string, unknown>>;
  clearDrawStrokes?: boolean;
}

export interface GameStartValidation {
  ok: boolean;
  reason: string | null;
}

/**
 * Unified plugin interface for games registered in gamesim.
 * - Game views and settings panels are lazy-loaded into per-game chunks.
 * - Start initializers dynamically import each game's pure logic module on demand.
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
  /** Async initializer for board/draw modules (loads *Logic.ts dynamically on start) */
  prepareStartPatch?: (ctx: GameStartContext) => Promise<PreparedStartResult>;
  /** Optional lazy settings panel rendered inside WaitingRoomView's arcade modal */
  renderSettingsPanel?: (ctx: GameSettingsPanelContext) => React.ReactNode;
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
    prepareStartPatch: opts.prepareStartPatch,
    renderSettingsPanel: opts.renderSettingsPanel,
    renderGameView: opts.renderGameView,
  };
}

export const GAME_MODULES: Record<string, GameModule> = {
  'quick-quiz': makeModule('quick-quiz', {
    usesStage: true,
    tableTheme: 'default',
    hasPrivateState: false,
    renderGameView: (ctx) => (
      <LazyQuickQuizView
        room={ctx.room}
        currentUserId={ctx.currentUserId}
        customQuestions={ctx.customQuestions}
        adapter={ctx.adapter}
        onBackToLobby={() => void ctx.onLeave()}
        onReturnToRoom={ctx.onReturnToRoom}
        hideStage
        topBarTarget={ctx.topBarEl}
        onRemainingSecChange={ctx.onRemainingSecChange}
        onRegisterNextAction={ctx.onRegisterNextAction}
        secretBankQuestions={ctx.secretBankQuestions}
        secretBankEnabled={ctx.secretBankEnabled}
        hostQuestionOrder={ctx.hostQuestionOrder}
        onHostQuestionOrderChange={ctx.onHostQuestionOrderChange}
        theme={ctx.theme}
      />
    ),
  }),
  'music-quiz': makeModule('music-quiz', {
    usesStage: true,
    tableTheme: 'turntable',
    hasPrivateState: false,
    renderGameView: (ctx) => (
      <LazyMusicQuizView
        room={ctx.room}
        currentUserId={ctx.currentUserId}
        tracks={ctx.musicTracks}
        adapter={ctx.adapter}
        onBackToLobby={() => void ctx.onLeave()}
        onReturnToRoom={ctx.onReturnToRoom}
        hideStage
        topBarTarget={ctx.topBarEl}
        onTurntableSpinningChange={ctx.onTurntableSpinningChange}
        onRemainingSecChange={ctx.onRemainingSecChange}
        onRegisterNextAction={ctx.onRegisterNextAction}
        theme={ctx.theme}
      />
    ),
  }),
  'time-bomb': makeModule('time-bomb', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    prepareStartPatch: async ({ participants, settings, startedAt }) => {
      const { createInitialTimeBombGame, TIME_BOMB_HOST_KEY } = await import(
        '../games/time-bomb/timeBombLogic'
      );
      const { state, hostSecret, privateStates } = createInitialTimeBombGame(
        participants,
        settings as unknown as Parameters<typeof createInitialTimeBombGame>[1],
        startedAt
      );
      const privPatch: Record<string, Record<string, unknown>> = {
        [TIME_BOMB_HOST_KEY]: hostSecret as unknown as Record<string, unknown>,
      };
      for (const [uid, ps] of Object.entries(privateStates)) {
        privPatch[uid] = ps as unknown as Record<string, unknown>;
      }
      return {
        gameState: state as unknown as Record<string, unknown>,
        privateStates: privPatch,
      };
    },
    renderSettingsPanel: (ctx) => (
      <LazyTimeBombSettingsPanel
        settings={ctx.settings as unknown as Parameters<typeof LazyTimeBombSettingsPanel>[0]['settings']}
        isHost={ctx.isHost}
        playerCount={ctx.playerCount}
        onChange={(patch) => ctx.onChange(patch as unknown as Record<string, unknown>)}
      />
    ),
    renderGameView: (ctx) => {
      const View = ctx.theme === 'tabletop' ? LazyTimeBombTabletopView : LazyTimeBombView;
      return (
        <View
          room={ctx.room}
          currentUserId={ctx.currentUserId}
          adapter={ctx.adapter}
          onBackToLobby={() => void ctx.onLeave()}
          onReturnToWaiting={ctx.onReturnToWaiting}
          onReturnToRoom={ctx.onReturnToRoom}
          onReplay={ctx.onReplay}
        />
      );
    },
  }),
  'night-of-the-ninja': makeModule('night-of-the-ninja', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    prepareStartPatch: async ({ participants, settings, startedAt }) => {
      const [{ createInitialNinjaGame }, { NINJA_HOST_KEY }] = await Promise.all([
        import('../games/night-of-the-ninja/ninjaLogic'),
        import('../games/night-of-the-ninja/cards'),
      ]);
      const { state, hostSecret, privateStates } = createInitialNinjaGame(
        participants,
        settings as unknown as Parameters<typeof createInitialNinjaGame>[1],
        startedAt
      );
      const privPatch: Record<string, Record<string, unknown>> = {
        [NINJA_HOST_KEY]: hostSecret as unknown as Record<string, unknown>,
      };
      for (const [uid, ps] of Object.entries(privateStates)) {
        privPatch[uid] = ps as unknown as Record<string, unknown>;
      }
      return {
        gameState: state as unknown as Record<string, unknown>,
        privateStates: privPatch,
      };
    },
    renderSettingsPanel: (ctx) => (
      <LazyNinjaSettingsPanel
        settings={ctx.settings as unknown as Parameters<typeof LazyNinjaSettingsPanel>[0]['settings']}
        isHost={ctx.isHost}
        playerCount={ctx.playerCount}
        onChange={(patch) => ctx.onChange(patch as unknown as Record<string, unknown>)}
      />
    ),
    renderGameView: (ctx) => {
      const View =
        ctx.theme === 'tabletop' ? LazyNightOfTheNinjaTabletopView : LazyNightOfTheNinjaView;
      return (
        <View
          room={ctx.room}
          currentUserId={ctx.currentUserId}
          adapter={ctx.adapter}
          onBackToLobby={() => void ctx.onLeave()}
          onReturnToWaiting={ctx.onReturnToWaiting}
          onReturnToRoom={ctx.onReturnToRoom}
          onReplay={ctx.onReplay}
        />
      );
    },
  }),
  'draw-and-guess': makeModule('draw-and-guess', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    prepareStartPatch: async ({ participants, settings, startedAt, serverTimestamp }) => {
      const [{ createInitialDrawGuessRound }, { DRAW_HOST_KEY }] = await Promise.all([
        import('../games/draw-and-guess/drawLogic'),
        import('../games/draw-and-guess/types'),
      ]);
      const { state, drawerState, hostSecret } = createInitialDrawGuessRound({
        players: participants,
        settings: settings as unknown as Parameters<typeof createInitialDrawGuessRound>[0]['settings'],
        now: startedAt,
        roundIndex: 0,
      });
      return {
        clearDrawStrokes: true,
        gameState: {
          ...state,
          roundStartedAt: serverTimestamp as number,
        } as unknown as Record<string, unknown>,
        privateStates: {
          [state.drawerId]: drawerState as unknown as Record<string, unknown>,
          [DRAW_HOST_KEY]: hostSecret as unknown as Record<string, unknown>,
        },
      };
    },
    renderSettingsPanel: (ctx) => (
      <LazyDrawGuessSettingsPanel
        settings={ctx.settings as unknown as Parameters<typeof LazyDrawGuessSettingsPanel>[0]['settings']}
        isHost={ctx.isHost}
        playerCount={ctx.playerCount}
        onChange={(patch) => ctx.onChange(patch as unknown as Record<string, unknown>)}
      />
    ),
    renderGameView: (ctx) => {
      const View = ctx.theme === 'tabletop' ? LazyDrawGuessTabletopView : LazyDrawGuessView;
      return (
        <View
          room={ctx.room}
          currentUserId={ctx.currentUserId}
          adapter={ctx.adapter}
          onBackToLobby={ctx.onReturnToWaiting}
          onLeave={ctx.onLeave}
          onReturnToRoom={ctx.onReturnToRoom}
          onReplay={ctx.onReplay}
        />
      );
    },
  }),
  'one-night-werewolf': makeModule('one-night-werewolf', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    prepareStartPatch: async ({ participants, settings, startedAt }) => {
      const { createInitialWerewolfGame, WEREWOLF_HOST_KEY } = await import(
        '../games/one-night-werewolf/werewolfLogic'
      );
      const { state, hostSecret, privateStates } = createInitialWerewolfGame(
        participants,
        settings as unknown as Parameters<typeof createInitialWerewolfGame>[1],
        startedAt
      );
      const privPatch: Record<string, Record<string, unknown>> = {
        [WEREWOLF_HOST_KEY]: hostSecret as unknown as Record<string, unknown>,
      };
      for (const [uid, ps] of Object.entries(privateStates)) {
        privPatch[uid] = ps as unknown as Record<string, unknown>;
      }
      return {
        gameState: state as unknown as Record<string, unknown>,
        privateStates: privPatch,
      };
    },
    renderSettingsPanel: (ctx) => (
      <LazyWerewolfSettingsPanel
        settings={ctx.settings as unknown as Parameters<typeof LazyWerewolfSettingsPanel>[0]['settings']}
        isHost={ctx.isHost}
        playerCount={ctx.playerCount}
        onChange={(patch) => ctx.onChange(patch as unknown as Record<string, unknown>)}
      />
    ),
    renderGameView: (ctx) => {
      const View =
        ctx.theme === 'tabletop'
          ? LazyOneNightWerewolfTabletopView
          : LazyOneNightWerewolfView;
      return (
        <View
          room={ctx.room}
          currentUserId={ctx.currentUserId}
          adapter={ctx.adapter}
          onBackToLobby={() => void ctx.onLeave()}
          onReturnToWaiting={ctx.onReturnToWaiting}
          onReturnToRoom={ctx.onReturnToRoom}
          onReplay={ctx.onReplay}
        />
      );
    },
  }),
  'take-five': makeModule('take-five', {
    usesStage: false,
    tableTheme: 'default',
    hasPrivateState: true,
    prepareStartPatch: async ({ participants, settings, startedAt }) => {
      const { createInitialTakeFiveGame, TAKE_FIVE_HOST_KEY } = await import(
        '../games/take-five/takeFiveLogic'
      );
      const { state, hostSecret, privateStates } = createInitialTakeFiveGame(
        participants,
        settings as unknown as Parameters<typeof createInitialTakeFiveGame>[1],
        startedAt
      );
      const privPatch: Record<string, Record<string, unknown>> = {
        [TAKE_FIVE_HOST_KEY]: hostSecret as unknown as Record<string, unknown>,
      };
      for (const [uid, ps] of Object.entries(privateStates)) {
        privPatch[uid] = ps as unknown as Record<string, unknown>;
      }
      return {
        gameState: state as unknown as Record<string, unknown>,
        privateStates: privPatch,
      };
    },
    renderSettingsPanel: (ctx) => (
      <LazyTakeFiveSettingsPanel
        settings={ctx.settings as unknown as Parameters<typeof LazyTakeFiveSettingsPanel>[0]['settings']}
        isHost={ctx.isHost}
        playerCount={ctx.playerCount}
        onChange={(patch) => ctx.onChange(patch as unknown as Record<string, unknown>)}
      />
    ),
    renderGameView: (ctx) => {
      const View = ctx.theme === 'tabletop' ? LazyTakeFiveTabletopView : LazyTakeFiveView;
      return (
        <View
          room={ctx.room}
          currentUserId={ctx.currentUserId}
          adapter={ctx.adapter}
          onBackToLobby={() => void ctx.onLeave()}
          onReturnToWaiting={ctx.onReturnToWaiting}
          onReturnToRoom={ctx.onReturnToRoom}
          onReplay={ctx.onReplay}
        />
      );
    },
  }),
};

export function getGameModule(gameId: string): GameModule {
  return GAME_MODULES[gameId] ?? GAME_MODULES['quick-quiz'];
}

export function validateGameStartCount(gameId: string, playerCount: number): GameStartValidation {
  return getGameModule(gameId).validateStart(playerCount);
}
