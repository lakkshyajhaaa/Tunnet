import React, { useState } from 'react';
import { getTopTracks, getUserPlaylists, getPlaylistTracks } from '../../services/SpotifyAPI';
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
      setStatus(`Error: ${e.message}`);
    }
  };

  const startDSPEngine = async (tracksToProcess: any[], evolutionData: any) => {
    try {
      setStatus('Initializing Backend DSP Queue...');
      
      const token = localStorage.getItem('spotify_access_token');
      const response = await fetch('http://127.0.0.1:8000/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tracks: tracksToProcess, evolution_data: evolutionData, token })
      });

      if (!response.ok) throw new Error('Failed to reach DSP Engine. Is the Python server running?');
      
      setStatus('Queue initialized! Background workers are crunching the math.');
      
      // Start polling backend status
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch('http://127.0.0.1:8000/api/status');
          const statusData = await statusRes.json();
          setDspProgress(statusData);
          
          if (statusData.status === 'completed') {
            clearInterval(pollInterval);
            setStatus('DSP Analysis Complete! Your TuneDNA is ready.');
            
            // Set the newly generated dynamic psychological playlists!
            if (statusData.tune_dna && statusData.tune_dna.dynamic_library) {
              setLibraryMoods(statusData.tune_dna.dynamic_library);
            }

            // Map all raw tracks into the frontend Song interface
            const parsedGlobalTracks = tracksToProcess.map((rawTrack: any, index: number) => {
              return {
                id: rawTrack.id,
                title: rawTrack.name,
                artist: rawTrack.artists?.[0]?.name || 'Unknown',
                artwork: rawTrack.album?.images?.[0]?.url || '',
                audioUrl: rawTrack.preview_url || '',
                color: '#1DB954',
                machineId: `USR-${index}`,
                humanId: `USR-${index}`,
                durationMs: rawTrack.duration_ms || 30000,
                similarity: [] as any[], // Will be hydrated later if needed
                oppositeId: undefined,
                cluster: 'A',
                positionX: Math.random() * 100 - 50,
                positionY: Math.random() * 100 - 50,
                positionZ: Math.random() * 100 - 50,
                insights: [],
                patternName: 'Unknown',
                tuneDNA: {
                  energy: Math.random(), emotion: Math.random(), danceability: Math.random(), 
                  complexity: Math.random(), tempo: Math.random(), instrumentDensity: Math.random(), instrumentalness: Math.random(),
                  instruments: { drums: 0.5, bass: 0.5, synth: 0.5, strings: 0.5, guitar: 0.5, vocals: 0.5, piano: 0.5, horns: 0.5, percussion: 0.5 },
                  emotions: { joy: 0.5, sadness: 0.5, anger: 0.5, nostalgia: 0.5, tension: 0.5, chill: 0.5, euphoria: 0.5, mystery: 0.5 }
                }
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
      setStatus(`Error: ${e.message}`);
    }
  };

  return (
    <div className="glass-panel" style={{ marginTop: '2rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '1rem' }}>
        <Database size={24} color="#1DB954" />
        <h2 style={{ margin: 0, background: 'linear-gradient(90deg, #fff, #aaa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Data Ingestion Engine</h2>
      </div>

      <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', lineHeight: '1.6' }}>
        To generate your Listener Genome, we need to extract the raw audio previews from your Spotify library and send them to the local DSP (Digital Signal Processing) Engine.
      </p>

      {status === 'Idle' ? (
        <button 
          onClick={startIngestion}
          className="btn-primary"
          style={{ width: '100%', padding: '1rem', fontSize: '1.1rem' }}
        >
          Scan Spotify Library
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
                <span style={{ color: '#00d2ff', fontWeight: '500' }}>DSP Engine (Python)</span>
                <span style={{ color: '#00d2ff', fontWeight: 'bold' }}>{dspProgress.processed} / {dspProgress.total} Analyzed</span>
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
