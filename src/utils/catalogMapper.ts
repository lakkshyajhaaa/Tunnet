import type { Song } from '../data/mockData';

const DEFAULT_API_BASE =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://127.0.0.1:8000'
    : 'https://tunnet.onrender.com';

export const API_BASE = (import.meta.env.VITE_API_URL || DEFAULT_API_BASE).replace(/\/+$/, '');

const PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#f97316', '#14b8a6'];

function hashIndex(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function makeTrackArtwork(title: string, trackId: string): string {
  const color = PALETTE[hashIndex(trackId) % PALETTE.length];
  const initial = (title.trim()[0] || '♪').toUpperCase().replace(/[<>&'"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${color}"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </linearGradient>
    </defs>
    <rect width="160" height="160" rx="20" fill="url(#g)"/>
    <text x="80" y="98" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="64" font-weight="700" fill="rgba(255,255,255,0.92)">${initial}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface CatalogTrackDTO {
  track_id: string;
  title: string;
  artist: string;
  album?: string;
  artwork?: string;
  similarity?: number;
  features: {
    energy: number;
    acousticness: number;
    valence: number;
    tempo: number;
    danceability: number;
    loudness?: number;
    instrumentalness?: number;
    speechiness?: number;
    liveness?: number;
    key_norm?: number;
    mode?: number;
    time_sig_norm?: number;
    duration_norm?: number;
    year_norm?: number;
    vocals?: number;
    guitar?: number;
    drums?: number;
    bass?: number;
    brightness?: number;
    warmth?: number;
    groove?: number;
    intensity?: number;
    chill?: number;
    euphoria?: number;
    [key: string]: number | undefined;
  };
}

export const ALL_24_FEATURE_KEYS = [
  'energy', 'acousticness', 'valence', 'tempo', 'danceability', 'loudness',
  'instrumentalness', 'speechiness', 'liveness', 'key_norm', 'mode', 'time_sig_norm',
  'duration_norm', 'year_norm', 'vocals', 'guitar', 'drums', 'bass',
  'brightness', 'warmth', 'groove', 'intensity', 'chill', 'euphoria',
] as const;

export type ExtendedFeatureKey = (typeof ALL_24_FEATURE_KEYS)[number];

export const FEATURE_LABELS_24: Record<ExtendedFeatureKey, string> = {
  energy: 'Energy',
  acousticness: 'Acoustic',
  valence: 'Mood',
  tempo: 'Tempo',
  danceability: 'Dance',
  loudness: 'Loudness',
  instrumentalness: 'Instr.',
  speechiness: 'Speech',
  liveness: 'Live',
  key_norm: 'Key',
  mode: 'Mode',
  time_sig_norm: 'Time sig',
  duration_norm: 'Length',
  year_norm: 'Era',
  vocals: 'Vocals',
  guitar: 'Guitar',
  drums: 'Drums',
  bass: 'Bass',
  brightness: 'Bright',
  warmth: 'Warmth',
  groove: 'Groove',
  intensity: 'Intensity',
  chill: 'Chill',
  euphoria: 'Euphoria',
};

export type SongWithFeatures = Song & { rawFeatures?: Record<string, number> };

const pct = (v: number | undefined, fallback = 0.5) =>
  Math.max(0, Math.min(100, Math.round((v ?? fallback) * 100)));

export function mapCatalogTrackToSong(track: CatalogTrackDTO): SongWithFeatures {
  const f = track.features;
  const color = PALETTE[hashIndex(track.track_id) % PALETTE.length];
  const acoustic = pct(f.acousticness, 0.5);
  const guitar = pct(f.guitar, 0.5);
  const vocals = pct(f.vocals, 0.5);
  const drums = pct(f.drums, 0.5);
  const energy = pct(f.energy, 0.5);
  const valence = pct(f.valence, 0.5);
  const tempo = pct(f.tempo, 0.5);
  const danceability = pct(f.danceability, 0.5);

  const rawFeatures: Record<string, number> = {};
  for (const key of ALL_24_FEATURE_KEYS) {
    rawFeatures[key] = pct(f[key], 0.5);
  }

  return {
    id: track.track_id,
    title: track.title,
    artist: track.artist,
    artwork: track.artwork || makeTrackArtwork(track.title, track.track_id),
    color,
    cluster: track.album || 'Catalog',
    positionX: 0,
    positionY: 0,
    positionZ: 0,
    similarity: [],
    insights: [],
    patternName: 'Catalog',
    humanId: track.track_id,
    machineId: track.track_id,
    durationMs: 30000,
    audioUrl: '',
    rawFeatures,
    tuneDNA: {
      energy,
      emotion: valence,
      danceability,
      complexity: Math.round((guitar + acoustic) / 2),
      tempo,
      instrumentDensity: Math.round((drums + guitar + vocals) / 3),
      instrumentalness: Math.max(0, 100 - vocals),
      instruments: {
        drums,
        bass: Math.round((drums + energy) / 2),
        synth: Math.max(0, 100 - acoustic),
        strings: acoustic,
        guitar,
        vocals,
        piano: acoustic,
        horns: Math.round(energy * 0.4),
        percussion: drums,
      },
      emotions: {
        joy: valence,
        sadness: Math.max(0, 100 - valence),
        anger: Math.round(energy * (1 - valence / 100)),
        nostalgia: acoustic,
        tension: Math.round(energy * 0.6),
        chill: Math.max(0, 100 - energy),
        euphoria: Math.round((energy + valence) / 2),
        mystery: Math.round(acoustic * (1 - valence / 100)),
      },
    },
  };
}
