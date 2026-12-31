export type AppWorkspace = 'player' | 'portal' | 'android' | 'ios' | 'php';

export type PlayerTab = 'folder' | 'playlists' | 'files' | 'youtube';

export type TransitionMode = 'off' | 'normal' | 'smart';

export interface SmartOptions {
  matchBpmPriority: boolean;
  avoidTrackFadeOut: boolean;
  skipSilenceEdges: boolean;
}

export interface TrackAnalysis {
  bpm: number | null;
  introSilenceMs: number;
  outroSilenceMs: number;
  fadeOutStartMs: number | null;
  waveformPeaks: number[];
}

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  folder: string;
  fileName: string;
  format: 'mp3' | 'wav';
  durationMs: number;
  sizeBytes: number;
  coverUrl: string;
  liked: boolean;
  source: 'local-upload' | 'studio-synth';
  analysis: TrackAnalysis | null;
}

export interface Playlist {
  id: string;
  name: string;
  isSystemLiked?: boolean;
  trackIds: string[];
  createdAt: string;
}

export interface CrossfadePlan {
  appliedMode: TransitionMode;
  crossfadeDurationMs: number;
  startTriggerMs: number;
  incomingStartMs: number;
  playbackSpeedRatio: number;
  fallbackReason: string | null;
}

export interface PlayerSettings {
  defaultFolder: string;
  hiddenFolders: string[];
  transitionMode: TransitionMode;
  crossfadeDurationSec: number;
  smartOptions: SmartOptions;
  backgroundPlayback: boolean;
  flavor: 'free' | 'pro';
  eeaRegion: boolean;
}

export interface PortalUser {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  emailVerified: boolean;
  birthYear: number;
  ageTier: '13-17' | '18+';
  umpConsent: 'pending' | 'accepted' | 'rejected' | 'not_required';
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channelName: string;
  thumbnail: string;
  sourceUrl: string;
  blocked: boolean;
}

export interface YouTubeReferenceItem {
  id: string;
  userId?: string;
  userEmail?: string;
  videoId: string;
  title: string;
  channelName: string;
  sourceUrl: string;
  blocked: boolean;
  blockReason: string;
  createdAt: string;
}

export interface AdsConfigResponse {
  source: string;
  flavor: 'free' | 'pro';
  adsEnabled: boolean;
  sdkIncluded: boolean;
  firstLaunchOnly?: boolean;
  interstitialUnitId: string | null;
  bannerUnitId: string | null;
  euUmpEnabled?: boolean;
  euUmpRequired: boolean;
  ageTier?: string;
  maxAdContentRating: string | null;
  tagForUnderAgeOfConsent?: boolean;
  updatedAt?: string;
}

export interface BootstrapInfo {
  installed: boolean;
  activeDbEngine: 'sqlite' | 'mysql';
  mysqlTarget: {
    host: string;
    port: number;
    database: string;
    username: string;
    ssl: boolean;
  };
  adminConfigured: boolean;
  adminViaEnv: boolean;
  youtubeApiConfigured: boolean;
  counts: {
    users: number;
    references: number;
    blocked: number;
  };
}
