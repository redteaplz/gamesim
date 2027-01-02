import { lazy } from 'react';

// Lazy-loaded game views so each game ships in its own chunk.
// Kept in a component-only module so Fast Refresh stays clean.
export const LazyQuickQuizView = lazy(() =>
  import('../games/quick-quiz/QuickQuizView').then((m) => ({ default: m.QuickQuizView }))
);
export const LazyMusicQuizView = lazy(() =>
  import('../games/music-quiz/MusicQuizView').then((m) => ({ default: m.MusicQuizView }))
);
export const LazyTimeBombView = lazy(() =>
  import('../games/time-bomb/TimeBombView').then((m) => ({ default: m.TimeBombView }))
);
export const LazyTimeBombTabletopView = lazy(() =>
  import('../games/time-bomb/TimeBombTabletopView').then((m) => ({
    default: m.TimeBombTabletopView,
  }))
);
export const LazyNightOfTheNinjaView = lazy(() =>
  import('../games/night-of-the-ninja/NightOfTheNinjaView').then((m) => ({
    default: m.NightOfTheNinjaView,
  }))
);
export const LazyNightOfTheNinjaTabletopView = lazy(() =>
  import('../games/night-of-the-ninja/NightOfTheNinjaTabletopView').then((m) => ({
    default: m.NightOfTheNinjaTabletopView,
  }))
);
export const LazyDrawGuessView = lazy(() =>
  import('../games/draw-and-guess/DrawGuessView').then((m) => ({ default: m.DrawGuessView }))
);
export const LazyDrawGuessTabletopView = lazy(() =>
  import('../games/draw-and-guess/DrawGuessTabletopView').then((m) => ({
    default: m.DrawGuessTabletopView,
  }))
);
export const LazyOneNightWerewolfView = lazy(() =>
  import('../games/one-night-werewolf/OneNightWerewolfView').then((m) => ({
    default: m.OneNightWerewolfView,
  }))
);
export const LazyOneNightWerewolfTabletopView = lazy(() =>
  import('../games/one-night-werewolf/OneNightWerewolfTabletopView').then((m) => ({
    default: m.OneNightWerewolfTabletopView,
  }))
);
export const LazyTakeFiveView = lazy(() =>
  import('../games/take-five/TakeFiveView').then((m) => ({
    default: m.TakeFiveView,
  }))
);
export const LazyTakeFiveTabletopView = lazy(() =>
  import('../games/take-five/TakeFiveTabletopView').then((m) => ({
    default: m.TakeFiveTabletopView,
  }))
);

// Lazy-loaded settings panels for board/draw games
export const LazyDrawGuessSettingsPanel = lazy(() =>
  import('../games/draw-and-guess/DrawGuessSettingsPanel').then((m) => ({
    default: m.DrawGuessSettingsPanel,
  }))
);
export const LazyTimeBombSettingsPanel = lazy(() =>
  import('../games/time-bomb/TimeBombSettingsPanel').then((m) => ({
    default: m.TimeBombSettingsPanel,
  }))
);
export const LazyNinjaSettingsPanel = lazy(() =>
  import('../games/night-of-the-ninja/NinjaSettingsPanel').then((m) => ({
    default: m.NinjaSettingsPanel,
  }))
);
export const LazyWerewolfSettingsPanel = lazy(() =>
  import('../games/one-night-werewolf/WerewolfSettingsPanel').then((m) => ({
    default: m.WerewolfSettingsPanel,
  }))
);
export const LazyTakeFiveSettingsPanel = lazy(() =>
  import('../games/take-five/TakeFiveSettingsPanel').then((m) => ({
    default: m.TakeFiveSettingsPanel,
  }))
);
