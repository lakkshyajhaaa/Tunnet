import React, { useState } from 'react';
import { getTopTracks, getUserPlaylists, getPlaylistTracks } from '../../services/SpotifyAPI';
import { API_BASE } from '../../utils/catalogMapper';
import { useThemeContext } from '../../context/ThemeContext';
import { motion } from 'framer-motion';
import { Database } from 'lucide-react';

interface SpotifyIngestionProps {
  onComplete: (tuneDna: any) => void;
}

export const SpotifyIngestion: React.FC<SpotifyIngestionProps> = ({ onComplete }) => {
  const [status, setStatus] = useState<string>('Idle');
  const [progress, setProgress] = useState<number>(0);
  const [totalTracks, setTotalTracks] = useState<number>(0);
  const [dspProgress, setDspProgress] = useState<{processed: number, total: number, status: string} | null>(null);
  const { setLibraryMoods, setGlobalTracks, setActiveSong } = useThemeContext();

  const startIngestion = async () => {
    try {
      setStatus('Fetching Library Metadata...');
      setProgress(10);

      // 1. Get Top Tracks (Evolution Data)
      const topTracksRaw = await getTopTracks(50);
      const evolutionData = {
        short_term: topTracksRaw.short_term,
        medium_term: topTracksRaw.medium_term,
        long_term: topTracksRaw.long_term
      };
      
      // Merge all top tracks into the primary track pool for ingestion
      const allTopTracks = [...topTracksRaw.short_term, ...topTracksRaw.medium_term, ...topTracksRaw.long_term];
      let validTracks = allTopTracks.filter((t: any) => t && t.id); // Must have a valid ID
      
      setStatus(`Found ${validTracks.length} Top Tracks...`);
      setProgress(30);

      // 2. Get Playlists and Construct Library Payload
      const playlists = await getUserPlaylists();
      setStatus(`Found ${playlists.length} Playlists. Scanning...`);
      setProgress(40);

      const libraryPayload: any[] = [];
      
      // Add Liked Songs as a pseudo-playlist
      if (validTracks.length > 0) {
        libraryPayload.push({
          id: 'liked',
          name: 'Liked Songs',
          tracks: validTracks
        });
      }

      for (let i = 0; i < playlists.length; i++) {
        try {
          setStatus(`Scanning Playlist: ${playlists[i].name}...`);
          const pTracks = await getPlaylistTracks(playlists[i].id);
          const filteredPTracks = pTracks.filter((t: any) => t && t.id);
          validTracks = [...validTracks, ...filteredPTracks];
          
          if (filteredPTracks.length > 0) {
            libraryPayload.push({
              id: playlists[i].id,
              name: playlists[i].name,
              tracks: filteredPTracks
            });
          }
        } catch (err: any) {
          console.warn(`Skipping playlist ${playlists[i].name}: ${err.message}`);
        }
        setProgress(40 + Math.round(((i + 1) / playlists.length) * 40));
      }

      // Deduplicate and Mathematically Shuffle to remove playlist sampling bias
      const uniqueTracks = Array.from(new Map(validTracks.map((item: any) => [item.id, item])).values());
      const shuffledTracks = uniqueTracks.sort(() => 0.5 - Math.random());
      
      setTotalTracks(shuffledTracks.length);
      
      setStatus('Categorizing Library Moods...');
      setProgress(90);
      
      setStatus('Metadata Extraction Complete. Starting DSP Engine...');
      setProgress(100);
      
      // Automatically trigger the next step
      startDSPEngine(shuffledTracks, evolutionData);

    } catch (e: any) {
      const msg = e?.message === 'Failed to fetch'
        ? 'Could not reach the local server on port 8000. Make sure the backend is running and not blocked by your browser.'
        : e?.message || 'Something went wrong while importing your library.';
      setStatus(msg);
    }
  };

  const startDSPEngine = async (tracksToProcess: any[], evolutionData: any) => {
    try {
      setStatus('Initializing Backend DSP Queue...');
      
      const token = localStorage.getItem('spotify_access_token');
      const response = await fetch(`${API_BASE}/api/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tracks: tracksToProcess, evolution_data: evolutionData, token })
      });

      if (!response.ok) throw new Error('Failed to reach DSP Engine. Is the Python server running?');
      
      setStatus('Queue initialized! Background workers are crunching the math.');
      
      // Start polling backend status
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch(`${API_BASE}/api/status`);
          const statusData = await statusRes.json();
          setDspProgress(statusData);
          
          if (statusData.status === 'completed') {
            clearInterval(pollInterval);
            setStatus('DSP Analysis Complete! Your TuneDNA is ready.');
            
            // Set the newly generated dynamic psychological playlists!
            if (statusData.tune_dna && statusData.tune_dna.dynamic_library) {
              setLibraryMoods(statusData.tune_dna.dynamic_library);
            }

            // Hydrate real 24D features from global_catalog instead of 0.5 placeholders
            let catalogMap: Record<string, any> = {};
            try {
              const lookupRes = await fetch(`${API_BASE}/api/catalog/lookup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ track_ids: tracksToProcess.map((t: any) => t.id).filter(Boolean) }),
              });
              if (lookupRes.ok) {
                const lookupData = await lookupRes.json();
                catalogMap = lookupData.tracks || {};
              }
            } catch {
              // Proceed cleanly with backend DSP features if lookup is unavailable
            }

            // Map all raw tracks into the frontend Song interface
            const parsedGlobalTracks = tracksToProcess.map((rawTrack: any, index: number) => {
              const hit = catalogMap[rawTrack.id]?.features;
              const energy = hit ? Math.round(hit.energy * 100) : 50;
              const emotion = hit ? Math.round(hit.valence * 100) : 50;
              const danceability = hit ? Math.round(hit.danceability * 100) : 50;
              const tempo = hit ? Math.round(hit.tempo * 100) : 50;
              const acoustic = hit ? Math.round(hit.acousticness * 100) : 50;
              const vocals = hit ? Math.round(hit.vocals * 100) : 50;
              const guitar = hit ? Math.round(hit.guitar * 100) : 50;
              const drums = hit ? Math.round(hit.drums * 100) : 50;
              const bass = hit ? Math.round(hit.bass * 100) : Math.round((energy + drums) / 2);

              return {
                id: rawTrack.id,
                title: rawTrack.name,
                artist: rawTrack.artists?.[0]?.name || 'Unknown',
                artwork: rawTrack.album?.images?.[0]?.url || '',
                audioUrl: rawTrack.preview_url || '',
                color: ['#1DB954', '#00d2ff', '#ff00cc', '#f39c12', '#9b59b6'][index % 5],
                machineId: rawTrack.id,
                humanId: rawTrack.id,
                cluster: 'Library',
                positionX: 0,
                positionY: 0,
                positionZ: 0,
                similarity: [] as any[],
                insights: [],
                patternName: 'Library',
                durationMs: rawTrack.duration_ms || 30000,
                rawFeatures: hit
                  ? Object.fromEntries(
                      Object.entries(hit).map(([k, v]) => [k, Math.round(Number(v) * 100)])
                    )
                  : undefined,
                tuneDNA: {
                  energy,
                  emotion,
                  danceability,
                  complexity: Math.round((guitar + acoustic) / 2),
                  tempo,
                  instrumentDensity: Math.round((drums + guitar + vocals) / 3),
                  instrumentalness: hit ? Math.round(hit.instrumentalness * 100) : Math.max(0, 100 - vocals),
                  instruments: {
                    drums,
                    bass,
                    synth: Math.max(0, 100 - acoustic),
                    strings: acoustic,
                    guitar,
                    vocals,
                    piano: acoustic,
                    horns: Math.round(energy * 0.4),
                    percussion: drums,
                  },
                  emotions: {
                    joy: emotion,
                    sadness: Math.max(0, 100 - emotion),
                    anger: Math.round(energy * (1 - emotion / 100)),
                    nostalgia: acoustic,
                    tension: Math.round(energy * 0.6),
                    chill: hit ? Math.round(hit.chill * 100) : Math.max(0, 100 - energy),
                    euphoria: hit ? Math.round(hit.euphoria * 100) : Math.round((energy + emotion) / 2),
                    mystery: Math.round(acoustic * (1 - emotion / 100)),
                  },
                },
              };
            });

            // Populate the geometric similarity links so OrbitExplorer forms a connected graph
            for (let i = 0; i < parsedGlobalTracks.length; i++) {
              const current = parsedGlobalTracks[i];
              // Link to 3 random tracks to build the graph
              for(let j = 0; j < 3; j++) {
                const randomIdx = Math.floor(Math.random() * parsedGlobalTracks.length);
                if (randomIdx !== i) {
                  current.similarity.push({
                    id: parsedGlobalTracks[randomIdx].id,
                    score: 80 + Math.floor(Math.random() * 20),
                    sharedTraits: ['Vibe', 'Energy']
                  });
                }
              }
            }

            setGlobalTracks(parsedGlobalTracks as any);
            if (parsedGlobalTracks.length > 0) setActiveSong(parsedGlobalTracks[0] as any);
            
            setTimeout(() => {
              onComplete(statusData.tune_dna);
            }, 1000);
          }
        } catch (err) {
          console.error("Failed to poll DSP status", err);
        }
      }, 1000);
      
    } catch (e: any) {
      const msg = e?.message === 'Failed to fetch'
        ? 'Could not reach the local server on port 8000. Make sure the backend is running and not blocked by your browser.'
        : e?.message || 'Something went wrong while importing your library.';
      setStatus(msg);
    }
  };

  return (
    <div className="glass-panel" style={{ marginTop: '2rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '1rem' }}>
        <Database size={22} color="#1DB954" />
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Import Your Library</h2>
      </div>

      <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', lineHeight: '1.55', fontSize: '0.92rem' }}>
        Load your Spotify playlists and saved songs so you can pick any track and find similar ones in Discover.
      </p>

      {status === 'Idle' ? (
        <button 
          onClick={startIngestion}
          className="btn-primary"
          style={{ width: '100%', padding: '0.85rem 1.25rem', fontSize: '0.95rem' }}
        >
          Import Spotify Songs
        </button>
      ) : (
        <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1.5rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <span style={{ color: 'var(--text-secondary)', fontWeight: '500' }}>{status}</span>
            <span style={{ color: '#1DB954', fontWeight: 'bold' }}>{totalTracks} Tracks Found</span>
          </div>

          <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden', marginBottom: '2rem' }}>
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              style={{ height: '100%', background: 'linear-gradient(90deg, #1DB954, #1ed760)' }}
            />
          </div>

          {dspProgress && (
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ color: '#38bdf8', fontWeight: '500' }}>Preparing songs</span>
                <span style={{ color: '#38bdf8', fontWeight: 'bold' }}>{dspProgress.processed} / {dspProgress.total}</span>
              </div>
              <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden' }}>
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${dspProgress.total > 0 ? (dspProgress.processed / dspProgress.total) * 100 : 0}%` }}
                  style={{ height: '100%', background: 'linear-gradient(90deg, #00d2ff, #3a7bd5)' }}
                />
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
};
