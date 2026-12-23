import React, { useEffect, useMemo, useState } from 'react';
import { Play, Pause, Heart, RotateCcw, Search, Sparkles, GitCompare, Eye, EyeOff, ListPlus, ListVideo } from 'lucide-react';
import { useThemeContext } from '../../context/ThemeContext';
import type { Song } from '../../data/mockData';
import { API_BASE, mapCatalogTrackToSong, ALL_24_FEATURE_KEYS, FEATURE_LABELS_24, type SongWithFeatures } from '../../utils/catalogMapper';
import { createPlaylistWithTracks } from '../../services/SpotifyAPI';
import { getSpotifyToken, initiateSpotifyLogin } from '../../services/SpotifyAuth';
import { InteractiveRadar, type RadarDatum } from './InteractiveRadar';
import './MainDisplay.css';

type FeatureKey = 'guitar' | 'energy' | 'mood' | 'tempo' | 'danceability' | 'vocals' | 'drums' | 'acoustic';

interface SliderMeta {
  key: FeatureKey;
  label: string;
  hint: string;
  accent: string;
}

const SLIDERS: SliderMeta[] = [
  { key: 'guitar', label: 'Guitar', hint: 'Riff & strum presence', accent: '#e5a13d' },
  { key: 'acoustic', label: 'Acousticness', hint: 'Unplugged texture', accent: '#e5a13d' },
  { key: 'energy', label: 'Energy', hint: 'Intensity & drive', accent: '#e5a13d' },
  { key: 'mood', label: 'Mood', hint: 'Darker to brighter', accent: '#e5a13d' },
  { key: 'tempo', label: 'Tempo', hint: 'Slow to fast pace', accent: '#e5a13d' },
  { key: 'danceability', label: 'Danceability', hint: 'Rhythm & bounce', accent: '#e5a13d' },
  { key: 'vocals', label: 'Vocals', hint: 'Vocal prominence', accent: '#e5a13d' },
  { key: 'drums', label: 'Drums', hint: 'Percussion weight', accent: '#e5a13d' },
];

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));

function toNormalized(v: number): number {
  return v <= 1 ? clamp(Math.round(v * 100)) : clamp(Math.round(v));
}

function getSongVector(song: Song): Record<FeatureKey, number> {
  const dna = song.tuneDNA;
  const acousticRaw = ((dna.instruments?.piano ?? 50) + (dna.instruments?.strings ?? 50)) / 2;
  return {
    guitar: toNormalized(dna.instruments?.guitar ?? 50),
    acoustic: toNormalized(acousticRaw),
    energy: toNormalized(dna.energy ?? 50),
    mood: toNormalized(dna.emotion ?? 50),
    tempo: toNormalized(dna.tempo ?? 50),
    danceability: toNormalized(dna.danceability ?? 50),
    vocals: toNormalized(dna.instruments?.vocals ?? 50),
    drums: toNormalized(dna.instruments?.drums ?? 50),
  };
}

function get24DVector(song: Song): Record<string, number> {
  const raw = (song as SongWithFeatures).rawFeatures;
  const base8 = getSongVector(song);
  if (raw) {
    return { ...raw };
  }
  return {
    energy: base8.energy,
    acousticness: base8.acoustic,
    valence: base8.mood,
    tempo: base8.tempo,
    danceability: base8.danceability,
    loudness: Math.round(base8.energy * 0.8 + 15),
    instrumentalness: Math.max(0, 100 - base8.vocals),
    speechiness: 10,
    liveness: 15,
    key_norm: 50,
    mode: base8.mood >= 50 ? 100 : 0,
    time_sig_norm: 25,
    duration_norm: 42,
    year_norm: 75,
    vocals: base8.vocals,
    guitar: base8.guitar,
    drums: base8.drums,
    bass: Math.round((base8.energy + base8.drums) / 2),
    brightness: Math.round((100 - base8.acoustic + base8.energy) / 2),
    warmth: Math.round((base8.acoustic + (100 - base8.energy)) / 2),
    groove: Math.round(0.6 * base8.danceability + 0.4 * base8.tempo),
    intensity: Math.round(0.5 * base8.energy + 0.5 * (100 - base8.acoustic)),
    chill: Math.round(0.5 * (100 - base8.energy) + 0.5 * base8.acoustic),
    euphoria: Math.round(0.55 * base8.mood + 0.45 * base8.energy),
  };
}

function computeMatchScore(
  target: Record<FeatureKey, number>,
  candidate: Record<FeatureKey, number>,
  deltas: Record<string, number>
): number {
  const keys = SLIDERS.map((s) => s.key);
  let weightedDistSq = 0;
  let totalWeight = 0;

  for (const key of keys) {
    const shift = Math.abs(deltas[key] ?? 0);
    const weight = shift > 0 ? 1 + shift / 12 : 1.0;
    const diff = (target[key] - candidate[key]) / 100;
    weightedDistSq += weight * diff * diff;
    totalWeight += weight;
  }

  const rmse = Math.sqrt(weightedDistSq / Math.max(totalWeight, 1));
  return clamp(Math.round((1 - rmse) * 100));
}

export const MainDisplay: React.FC = () => {
  const { activeSong, setActiveSong, globalTracks, isPlaying, togglePlay, likedSongs, toggleLike, showToast, replaceQueue } = useThemeContext();

  const [seedSong, setSeedSong] = useState<Song | null>(activeSong || globalTracks[0] || null);
  const [deltas, setDeltas] = useState<Record<string, number>>({});
  const [committedDeltas, setCommittedDeltas] = useState<Record<string, number>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerTracks, setPickerTracks] = useState<Song[]>([]);
  const [apiMatches, setApiMatches] = useState<{ song: Song; vec: Record<FeatureKey, number>; score: number; reason: string }[] | null>(null);
  const [catalogTotal, setCatalogTotal] = useState<number>(0);
  const [overlaySongId, setOverlaySongId] = useState<string | null>(null);
  const [overlayMode, setOverlayMode] = useState<'auto' | 'pinned' | 'off'>('auto');
  const [showOriginalLayer, setShowOriginalLayer] = useState(true);
  const [showTargetLayer, setShowTargetLayer] = useState(true);
  const [savingPlaylist, setSavingPlaylist] = useState(false);
  const [matchSource, setMatchSource] = useState<'all' | 'library' | 'new'>('all');
  const [graphView, setGraphView] = useState<'24' | '8'>('24');
  const [mode, setMode] = useState<'seed' | 'scratch'>('seed');
  const [isDraggingRadar, setIsDraggingRadar] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);

  // Reassure users during Render free-tier cold starts if catalog takes > 3.5s
  useEffect(() => {
    if (seedSong) {
      setSlowLoad(false);
      return;
    }
    const timer = setTimeout(() => setSlowLoad(true), 3500);
    return () => clearTimeout(timer);
  }, [seedSong]);

  // Only commit delta updates to matches/overlay/queue once a drag finishes
  useEffect(() => {
    if (!isDraggingRadar) {
      setCommittedDeltas(deltas);
    }
  }, [deltas, isDraggingRadar]);

  useEffect(() => {
    if (!seedSong && (activeSong || globalTracks[0])) {
      setSeedSong(activeSong || globalTracks[0]);
    }
  }, [activeSong, globalTracks, seedSong]);

  // If the selected seed song is missing real 24D rawFeatures, hydrate it from global_catalog
  useEffect(() => {
    if (!seedSong || (seedSong as SongWithFeatures).rawFeatures) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/catalog/lookup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ track_ids: [seedSong.id] }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const hit = data.tracks?.[seedSong.id]?.features;
        if (!hit || cancelled) return;
        const rawFeatures: Record<string, number> = {};
        for (const [k, v] of Object.entries(hit)) {
          rawFeatures[k] = Math.round(Number(v) * 100);
        }
        setSeedSong((prev) =>
          prev && prev.id === seedSong.id ? ({ ...prev, rawFeatures } as SongWithFeatures) : prev
        );
      } catch {
        // Leave existing values if offline
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [seedSong?.id]);

  const seedVector = useMemo(
    () => (seedSong ? getSongVector(seedSong) : null),
    [seedSong]
  );

  const targetVector = useMemo(() => {
    if (!seedVector) return null;
    const next = {} as Record<FeatureKey, number>;
    for (const { key } of SLIDERS) {
      next[key] = clamp(seedVector[key] + (deltas[key] ?? 0));
    }
    return next;
  }, [seedVector, deltas]);

  const committedTargetVector = useMemo(() => {
    if (!seedVector) return null;
    const next = {} as Record<FeatureKey, number>;
    for (const { key } of SLIDERS) {
      next[key] = clamp(seedVector[key] + (committedDeltas[key] ?? 0));
    }
    return next;
  }, [seedVector, committedDeltas]);

  const activeAdjustments = useMemo(
    () =>
      Object.entries(deltas)
        .filter(([, v]) => v !== 0)
        .map(([key, delta]) => ({
          key,
          delta,
          label: (FEATURE_LABELS_24 as Record<string, string>)[key] || key,
        })),
    [deltas]
  );

  const committedAdjustments = useMemo(
    () =>
      Object.entries(committedDeltas)
        .filter(([, v]) => v !== 0)
        .map(([key, delta]) => ({
          key,
          delta,
          label: (FEATURE_LABELS_24 as Record<string, string>)[key] || key,
        })),
    [committedDeltas]
  );

  // Query the real 114K offline catalog via LSH + int8 backend (only after drag commits)
  useEffect(() => {
    if (mode === 'seed' && (!seedSong || !seedVector)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const seed24: Record<string, number> =
          mode === 'scratch' || !seedSong
            ? Object.fromEntries(ALL_24_FEATURE_KEYS.map((k) => [k, 50]))
            : get24DVector(seedSong);
        const seedPayload: Record<string, number> = {};
        const deltaPayload: Record<string, number> = {};
        for (const key of ALL_24_FEATURE_KEYS) {
          seedPayload[key] = (seed24[key] ?? 50) / 100;
          deltaPayload[key] = (committedDeltas[key] ?? 0) / 100;
        }
        const res = await fetch(`${API_BASE}/api/recommend-new`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            seed: seedPayload,
            deltas: deltaPayload,
            seed_track_id: mode === 'seed' ? seedSong?.id : undefined,
            limit: 12,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data.total_indexed === 'number') {
          setCatalogTotal(data.total_indexed);
        }
        if (Array.isArray(data.results) && data.results.length > 0) {
          const mapped = data.results.map((item: any) => {
            const song = mapCatalogTrackToSong(item);
            const vec = getSongVector(song);
            const vec24 = get24DVector(song);
            let reason = 'Close overall feel';
            if (committedAdjustments.length > 0) {
              const top = committedAdjustments[0];
              const diffFromSeed = Math.round((vec24[top.key] ?? 50) - (seed24[top.key] ?? 50));
              if (Math.sign(diffFromSeed) === Math.sign(top.delta) && Math.abs(diffFromSeed) >= 3) {
                reason = `${diffFromSeed > 0 ? '+' : ''}${diffFromSeed}% ${top.label.toLowerCase()}`;
              }
            }
            return {
              song,
              vec,
              score: Math.max(0, Math.min(100, Math.round((item.similarity ?? 0) * 100))),
              reason,
            };
          });
          setApiMatches(mapped);
        }
      } catch {
        // Silently ignore aborted or offline requests
      }
    }, 80);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [mode, seedSong, seedVector, committedDeltas, committedAdjustments]);

  // Search all 114K offline tracks inside the "Change song" picker
  useEffect(() => {
    if (!pickerOpen) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const q = pickerQuery.trim();
        const url = q
          ? `${API_BASE}/api/catalog/sample?q=${encodeURIComponent(q)}&limit=24`
          : `${API_BASE}/api/catalog/sample?limit=24`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.tracks)) {
          setPickerTracks(data.tracks.map(mapCatalogTrackToSong));
        }
      } catch {
        // Ignore aborted fetch
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pickerOpen, pickerQuery]);

  const libraryIdSet = useMemo(
    () => new Set([...globalTracks.map((s) => s.id), ...likedSongs]),
    [globalTracks, likedSongs]
  );

  const libraryMatches = useMemo(() => {
    if (!seedSong || !seedVector || !committedTargetVector) return [];
    const seen = new Set<string>();
    const pool = globalTracks.filter((song) => {
      if (song.id === seedSong.id || seen.has(song.id)) return false;
      seen.add(song.id);
      return true;
    });

    return pool
      .map((song) => {
        const vec = getSongVector(song);
        const score = computeMatchScore(committedTargetVector, vec, committedDeltas);

        let reason = 'Close overall feel';
        if (committedAdjustments.length > 0) {
          const top = committedAdjustments[0];
          const vec24 = get24DVector(song);
          const seed24 = get24DVector(seedSong);
          const diffFromSeed = Math.round((vec24[top.key] ?? 50) - (seed24[top.key] ?? 50));
          if (Math.sign(diffFromSeed) === Math.sign(committedDeltas[top.key] ?? 0) && Math.abs(diffFromSeed) >= 4) {
            reason = `${diffFromSeed > 0 ? '+' : ''}${diffFromSeed}% ${top.label.toLowerCase()}`;
          }
        }

        return { song, vec, score, reason, inLibrary: true };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [seedSong, seedVector, committedTargetVector, committedDeltas, globalTracks, committedAdjustments]);

  const matches = useMemo(() => {
    const newMatches = (apiMatches ?? []).map((m) => ({
      ...m,
      inLibrary: libraryIdSet.has(m.song.id),
    }));

    if (matchSource === 'library') {
      return libraryMatches;
    }
    if (matchSource === 'new') {
      return newMatches.filter((m) => !m.inLibrary);
    }

    // 'all': blend top matches from user's own library + new discoveries (deduped)
    const seen = new Set<string>();
    const combined = [...libraryMatches.slice(0, 4), ...newMatches].filter((m) => {
      if (seen.has(m.song.id)) return false;
      seen.add(m.song.id);
      return true;
    });
    return combined.sort((a, b) => b.score - a.score).slice(0, 12);
  }, [apiMatches, libraryMatches, matchSource, libraryIdSet]);

  const overlayMatch = useMemo(() => {
    if (overlayMode === 'off' || matches.length === 0) return null;
    if (overlayMode === 'pinned' && overlaySongId) {
      return matches.find((m) => m.song.id === overlaySongId) || matches[0];
    }
    // Auto-follow mode: always display the current #1 matching song dynamically
    return matches[0];
  }, [overlayMode, overlaySongId, matches]);

  // Keep the radar chart smoothly populated with either all 24 features or the core 8
  const chartData = useMemo((): RadarDatum[] => {
    if (mode === 'seed' && !seedSong) return [];
    const CORE_8_KEYS: { key: string; label: string }[] = [
      { key: 'guitar', label: 'Guitar' },
      { key: 'acousticness', label: 'Acoustic' },
      { key: 'energy', label: 'Energy' },
      { key: 'valence', label: 'Mood' },
      { key: 'tempo', label: 'Tempo' },
      { key: 'danceability', label: 'Dance' },
      { key: 'vocals', label: 'Vocals' },
      { key: 'drums', label: 'Drums' },
    ];

    const orig24: Record<string, number> =
      mode === 'scratch' || !seedSong
        ? Object.fromEntries(ALL_24_FEATURE_KEYS.map((k) => [k, 50]))
        : get24DVector(seedSong);
    const over24 = overlayMatch ? get24DVector(overlayMatch.song) : null;
    const keysToShow =
      graphView === '8'
        ? CORE_8_KEYS
        : ALL_24_FEATURE_KEYS.map((key) => ({ key, label: FEATURE_LABELS_24[key] }));

    return keysToShow.map(({ key, label }): RadarDatum => ({
      key,
      label,
      original: orig24[key] ?? 50,
      target: clamp((orig24[key] ?? 50) + (deltas[key] ?? 0)),
      ...(over24 ? { recommended: over24[key] ?? 50 } : {}),
    }));
  }, [mode, seedSong, overlayMatch, graphView, deltas]);

  const pickerResults = pickerTracks.length > 0 ? pickerTracks : globalTracks.slice(0, 20);

  const resetSliders = () => {
    setDeltas({});
  };

  const applyPreset = (preset: Record<string, number>) => {
    setDeltas(preset);
    if (overlayMode === 'pinned') {
      setOverlayMode('auto');
      setOverlaySongId(null);
    }
  };

  const handleChangeAxis = (key: string, nextVal: number) => {
    const orig24 =
      mode === 'scratch' || !seedSong
        ? Object.fromEntries(ALL_24_FEATURE_KEYS.map((k) => [k, 50]))
        : get24DVector(seedSong);
    const base = orig24[key] ?? 50;
    const nextDelta = Math.round(nextVal - base);
    setDeltas((prev) => {
      const updated = { ...prev };
      if (nextDelta === 0) delete updated[key];
      else updated[key] = nextDelta;
      return updated;
    });
    if (overlayMode === 'pinned') {
      setOverlayMode('auto');
      setOverlaySongId(null);
    }
  };

  const handlePickSeed = (song: Song) => {
    setMode('seed');
    setSeedSong(song);
    setActiveSong(song);
    resetSliders();
    setOverlaySongId(null);
    setOverlayMode('auto');
    setPickerOpen(false);
    setPickerQuery('');
  };

  const handleStartScratch = () => {
    setMode('scratch');
    resetSliders();
    setOverlaySongId(null);
    setOverlayMode('auto');
    setPickerOpen(false);
  };

  // Automatically keep the playback queue synced to similarity order in the background
  useEffect(() => {
    if (isDraggingRadar || matches.length === 0) return;
    replaceQueue(matches.map((m) => m.song));
  }, [matches, isDraggingRadar]);

  const handleQueueMatches = () => {
    if (matches.length === 0) return;
    replaceQueue(matches.map((m) => m.song));
    showToast(`Queued ${matches.length} similar songs`);
  };

  const handleSavePlaylist = async () => {
    if (!getSpotifyToken()) {
      initiateSpotifyLogin();
      return;
    }
    if (!seedSong || matches.length === 0 || savingPlaylist) return;
    setSavingPlaylist(true);
    try {
      const playlistName =
        mode === 'scratch' || !seedSong ? 'Tunnet · Custom Mix' : `Tunnet · Like ${seedSong.title}`;
      const trackIds =
        mode === 'scratch' || !seedSong
          ? matches.map((m) => m.song.id)
          : [seedSong.id, ...matches.map((m) => m.song.id)];
      await createPlaylistWithTracks(
        playlistName,
        trackIds,
        mode === 'scratch' ? 'Sculpted from scratch in Tunnet' : `Curated from ${seedSong?.title} in Tunnet`
      );
      showToast(`Saved "${playlistName}" to Spotify`);
    } catch {
      showToast('Reconnect Spotify to save playlists');
    } finally {
      setSavingPlaylist(false);
    }
  };

  if (!seedSong || !seedVector || !targetVector) {
    return (
      <div className="discover-page discover-skeleton" aria-busy="true" aria-live="polite">
        <div className="discover-header">
          <div className="skel-col" style={{ gap: '0.55rem' }}>
            <div className="skel skel-h1" />
            <div className="skel skel-sub" />
          </div>
          <div className="discover-presets">
            <div className="skel skel-pill" />
            <div className="skel skel-pill" />
            <div className="skel skel-pill" />
            <div className="skel skel-pill" />
          </div>
        </div>

        <section className="seed-bar">
          <div className="seed-info" style={{ flex: 1 }}>
            <div className="skel skel-seed-art" />
            <div className="skel-col" style={{ flex: 1, maxWidth: 260, gap: '0.45rem' }}>
              <div className="skel skel-line-xs" />
              <div className="skel skel-line-lg" />
              <div className="skel skel-line-sm" />
            </div>
          </div>
          <div className="seed-actions">
            <div className="skel skel-btn" />
            <div className="skel skel-btn" />
          </div>
        </section>

        <div className="discover-grid">
          <div className="discover-left-col">
            <section className="panel">
              <div className="panel-head">
                <div className="skel skel-line-md" />
                <div className="skel skel-pill-sm" />
              </div>
              <div className="skel-radar-wrap">
                <div className="skel skel-radar-circle" />
                <div className="skel skel-radar-ring" />
              </div>
              <div className="skel skel-line-center" />
            </section>
          </div>

          <section className="panel">
            <div className="panel-head matches-head-wrap">
              <div className="skel skel-line-md" />
              <div className="matches-head-right">
                <div className="skel skel-pill" style={{ width: 140 }} />
                <div className="skel skel-pill" style={{ width: 96 }} />
              </div>
            </div>
            <div className="skel-status-note">
              {slowLoad
                ? 'Waking up the catalog server — almost ready…'
                : 'Loading 114,000 tracks…'}
            </div>
            <div className="skel-match-list">
              {Array.from({ length: 6 }).map((_, i) => (
                <div className="skel-match-row" key={i}>
                  <div className="skel skel-row-art" />
                  <div className="skel-col" style={{ flex: 1, gap: '0.4rem' }}>
                    <div className="skel skel-row-title" />
                    <div className="skel skel-row-artist" />
                  </div>
                  <div className="skel skel-row-score" />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="discover-page">
      <header className="discover-header">
        <div>
          <h1>Discover by Feel</h1>
          <p>Start with a song, nudge what you want more or less of, and compare matches visually.</p>
        </div>

        <div className="discover-presets">
          <button onClick={() => applyPreset({ guitar: 30 })}>More guitar</button>
          <button onClick={() => applyPreset({ acousticness: 30, energy: -15 })}>Unplugged</button>
          <button onClick={() => applyPreset({ energy: 25, drums: 20 })}>Harder drums</button>
          <button onClick={() => applyPreset({ valence: -25, tempo: -15 })}>Moodier</button>
        </div>
      </header>

      <section className="seed-bar">
        {mode === 'scratch' ? (
          <div className="seed-info">
            <div
              className="seed-art"
              style={{
                display: 'grid',
                placeItems: 'center',
                background: 'var(--bg-surface-hover)',
                border: '1px solid var(--border-strong)',
                color: 'var(--accent)',
              }}
            >
              <Sparkles size={22} />
            </div>
            <div className="seed-meta">
              <span className="seed-kicker">Custom sound</span>
              <h2>Build from scratch</h2>
              <span className="seed-artist">
                {activeAdjustments.length === 0
                  ? 'Drag any node on the graph to sculpt your song'
                  : `${activeAdjustments.length} feature${activeAdjustments.length === 1 ? '' : 's'} sculpted`}
              </span>
            </div>
          </div>
        ) : (
          <div className="seed-info">
            <img src={seedSong.artwork} alt={seedSong.title} className="seed-art" />
            <div className="seed-meta">
              <span className="seed-kicker">Starting song</span>
              <h2>{seedSong.title}</h2>
              <span className="seed-artist">{seedSong.artist}</span>
            </div>
          </div>
        )}

        <div className="seed-actions">
          <div className="source-tabs" role="tablist">
            <button
              className={mode === 'seed' ? 'active' : ''}
              onClick={() => {
                setMode('seed');
                resetSliders();
              }}
            >
              From song
            </button>
            <button
              className={mode === 'scratch' ? 'active' : ''}
              onClick={handleStartScratch}
            >
              From scratch
            </button>
          </div>

          {mode === 'seed' && (
            <>
              <button
                className="btn-primary-soft"
                onClick={() => {
                  if (activeSong?.id === seedSong.id) {
                    togglePlay();
                  } else {
                    setActiveSong(seedSong);
                  }
                }}
              >
                {activeSong?.id === seedSong.id && isPlaying ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
                {activeSong?.id === seedSong.id && isPlaying ? 'Pause' : 'Play'}
              </button>

              <button className="btn-ghost" onClick={() => setPickerOpen((v) => !v)}>
                <Search size={15} />
                Change song
              </button>
            </>
          )}

          {activeAdjustments.length > 0 && (
            <button className="btn-ghost" onClick={resetSliders}>
              <RotateCcw size={15} />
              Reset
            </button>
          )}
        </div>
      </section>

      {pickerOpen && (
        <div className="seed-picker">
          <div className="picker-search-row">
            <Search size={16} />
            <input
              autoFocus
              type="text"
              placeholder="Search a song or artist..."
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
            />
          </div>
          <div className="picker-grid">
            {pickerResults.map((s) => (
              <button key={s.id} className="picker-item" onClick={() => handlePickSeed(s)}>
                <img src={s.artwork} alt={s.title} />
                <div className="picker-item-text">
                  <span>{s.title}</span>
                  <small>{s.artist}</small>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="discover-grid">
        <div className="discover-left-col">
          {/* Sound Shape Radar Graph with Dynamic Overlay */}
          <section className="panel graph-panel">
            <div className="panel-head graph-head">
              <div className="panel-title">
                <GitCompare size={16} />
                <span>Sound Shape Graph</span>
              </div>

              <div className="graph-legend">
                <div className="source-tabs" role="tablist">
                  <button
                    className={graphView === '24' ? 'active' : ''}
                    onClick={() => setGraphView('24')}
                  >
                    24D
                  </button>
                  <button
                    className={graphView === '8' ? 'active' : ''}
                    onClick={() => setGraphView('8')}
                  >
                    Core 8
                  </button>
                </div>
                <button
                  className={`legend-chip original ${showOriginalLayer ? 'active' : ''}`}
                  onClick={() => setShowOriginalLayer((v) => !v)}
                >
                  <span className="legend-dot" />
                  {showOriginalLayer ? <Eye size={12} /> : <EyeOff size={12} />}
                  Original
                </button>

                <button
                  className={`legend-chip target ${showTargetLayer ? 'active' : ''}`}
                  onClick={() => setShowTargetLayer((v) => !v)}
                >
                  <span className="legend-dot" />
                  {showTargetLayer ? <Eye size={12} /> : <EyeOff size={12} />}
                  Target
                </button>

                {overlayMatch ? (
                  <button
                    className="legend-chip recommended active"
                    onClick={() => {
                      setOverlayMode('off');
                      setOverlaySongId(null);
                    }}
                    title="Hide overlay"
                  >
                    <span className="legend-dot" />
                    {overlayMatch.song.title} ({overlayMatch.score}%)
                    <span className="chip-close">×</span>
                  </button>
                ) : matches[0] ? (
                  <button
                    className="legend-chip recommended-ghost"
                    onClick={() => {
                      setOverlayMode('auto');
                      setOverlaySongId(null);
                    }}
                  >
                    + Overlay top match
                  </button>
                ) : null}
              </div>
            </div>

            <InteractiveRadar
              data={chartData}
              showOriginal={mode === 'seed' && showOriginalLayer}
              showTarget={showTargetLayer}
              showRecommended={Boolean(overlayMatch)}
              onChangeAxis={handleChangeAxis}
              onDragStateChange={setIsDraggingRadar}
            />
          </section>
        </div>

        <section className="panel matches-panel">
          <div className="panel-head matches-head-wrap">
            <div className="panel-title">
              <Sparkles size={16} />
              <span>Closest matches</span>
            </div>

            <div className="matches-head-right">
              <div className="source-tabs" role="tablist">
                <button
                  className={matchSource === 'all' ? 'active' : ''}
                  onClick={() => setMatchSource('all')}
                >
                  All
                </button>
                <button
                  className={matchSource === 'library' ? 'active' : ''}
                  onClick={() => setMatchSource('library')}
                >
                  Your library
                </button>
                <button
                  className={matchSource === 'new' ? 'active' : ''}
                  onClick={() => setMatchSource('new')}
                >
                  New
                </button>
              </div>
              <button
                className="btn-ghost"
                style={{ padding: '5px 10px', fontSize: '0.74rem', borderRadius: '6px' }}
                onClick={handleQueueMatches}
                disabled={matches.length === 0}
                title="Replace queue with these matches in similarity order"
              >
                <ListVideo size={14} />
                <span>Queue matches</span>
              </button>
              <button
                className="save-pl-btn"
                onClick={handleSavePlaylist}
                disabled={savingPlaylist || matches.length === 0}
                title="Save these matches as a private Spotify playlist"
              >
                <ListPlus size={14} />
                <span>{savingPlaylist ? 'Saving...' : 'Save playlist'}</span>
              </button>
            </div>
          </div>

          <div className="matches-sub-meta">
            <span>
              {matchSource === 'library'
                ? `${matches.length} matching songs in your library`
                : catalogTotal > 0
                ? `Searching your library + ${catalogTotal.toLocaleString()} songs`
                : `${matches.length} songs`}
            </span>
          </div>

          <div className="matches-list">
            {matches.map(({ song, score, reason, inLibrary }) => {
              const isCurrent = activeSong?.id === song.id;
              const isLiked = likedSongs.includes(song.id);
              const isOverlayed = overlayMatch?.song.id === song.id;
              return (
                <div
                  key={song.id}
                  className={`match-card ${isCurrent ? 'is-current' : ''} ${isOverlayed ? 'is-overlayed' : ''}`}
                  onClick={() => setActiveSong(song)}
                >
                  <div className="match-art-wrap">
                    <img src={song.artwork} alt={song.title} />
                    <button
                      className="match-play-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isCurrent) togglePlay();
                        else setActiveSong(song);
                      }}
                    >
                      {isCurrent && isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                    </button>
                  </div>

                  <div className="match-meta">
                    <div className="match-title-row">
                      <span className="match-title">{song.title}</span>
                      {inLibrary && <span className="in-lib-badge">In library</span>}
                    </div>
                    <span className="match-artist">{song.artist}</span>
                  </div>

                  <div className="match-right">
                    <span className="match-reason">{reason}</span>
                    <span className="match-score">{score}%</span>
                    <button
                      className={`match-overlay-btn ${isOverlayed ? 'active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isOverlayed) {
                          setOverlayMode('off');
                          setOverlaySongId(null);
                        } else {
                          setOverlayMode('pinned');
                          setOverlaySongId(song.id);
                        }
                      }}
                      title={isOverlayed ? 'Remove from graph' : 'Overlay on graph'}
                    >
                      <GitCompare size={13} />
                      <span>{isOverlayed ? 'On graph' : 'Overlay'}</span>
                    </button>
                    <button
                      className={`match-like-btn ${isLiked ? 'liked' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLike(song.id);
                      }}
                      title="Save song"
                    >
                      <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      className="match-seed-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePickSeed(song);
                      }}
                      title="Start from this song"
                    >
                      Use
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
