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

export interface MusicQuizSettings {
  playlistId: string;
  playlistName: string;
  roundCount: number;
  timeLimitSec: number;
  playlistVersion: number;
  totalAvailable: number;
  trackIds: string[];
  autoRevealWhenAllSolved: boolean;
}

export type MusicPhase = 'question' | 'reveal' | 'podium';

export interface MusicSolveAction {
  solved: true;
  answeredAt: number;
  elapsedMs: number;
}

export interface MusicGuessFeedItem {
  id: string;
  uid: string;
  name: string;
  avatar: string;
  text: string;
  kind: 'guess' | 'solved';
  at: number;
}

export interface MusicRoundResultItem {
  playerId: string;
  optionIndex: null;
  isCorrect: boolean;
  elapsedMs: number | null;
  pointsEarned: number;
  solveRank?: number | null;
}

export interface MusicGameState {
  phase: MusicPhase;
  roundIndex: number;
  totalRounds: number;
  timeLimitSec: number;
  roundStartedAt: number;
  trackId: string;
  lastRoundResults: MusicRoundResultItem[] | null;
}
