export interface MusicTrack {
  id: string;
  trackName: string;
  artistName: string;
  previewUrl: string;
  artworkUrl?: string;
  aliases?: string[];
}

export interface PresetPlaylistDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  seedQueries: {
    query: string;
    aliases?: string[];
  }[];
}

export type MusicGameMode = 'playlist' | 'versus';

export interface MusicQuizSettings {
  mode: MusicGameMode;
  playlistId: string;
  playlistName: string;
  roundCount: number;
  timeLimitSec: number;
  /** Versus mode: score threshold to finish the game */
  targetScore: number;
  /** Versus mode: seconds allowed for DJ to pick a song */
  pickTimeLimitSec: number;
  playlistVersion: number;
  totalAvailable: number;
  trackIds: string[];
  autoRevealWhenAllSolved: boolean;
  /** Automatically advance to next round 3 seconds after reveal (default true) */
  autoNextRound?: boolean;
}

export type MusicPhase = 'picking' | 'question' | 'reveal' | 'podium';

export interface MusicSolveAction {
  solved: true;
  answeredAt: number;
  elapsedMs?: number;
}

export interface MusicGuessFeedItem {
  id: string;
  uid: string;
  name: string;
  avatar?: string;
  color?: string;
  hat?: string | null;
  text: string;
  kind: 'guess' | 'solved';
  at: number;
}

export interface MusicRoundResultItem {
  playerId: string;
  optionIndex: null;
  isCorrect: boolean;
  elapsedMs: number | null;
  pointsEarned: number; // positive for correct / DJ bonus, negative for DJ penalty
  solveRank?: number | null;
  isPicker?: boolean;
}

export interface MusicGameState {
  mode: MusicGameMode;
  phase: MusicPhase;
  roundIndex: number;
  totalRounds: number;
  timeLimitSec: number;
  roundStartedAt: number;
  /** Playlist mode track lookup ID */
  trackId?: string | null;
  /** Versus mode: single chosen track for the current round */
  currentTrack?: MusicTrack | null;
  /** Versus mode: current DJ (question picker) player ID */
  pickerId?: string | null;
  /** Versus mode: deterministic turn rotation */
  turnOrder?: string[];
  /** Versus mode: target score to end the match */
  targetScore?: number;
  /** Versus mode: picking countdown seconds */
  pickTimeLimitSec?: number;
  /** Versus mode: track IDs already played to avoid duplicates */
  usedTrackIds?: string[];
  /** Versus mode: canonical title::artist signatures already played */
  usedTrackSignatures?: string[];
  lastRoundResults: MusicRoundResultItem[] | null;
}
