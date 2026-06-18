import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, MoreHorizontal, ListMusic, ArrowLeft, Play } from 'lucide-react';
import { useThemeContext } from '../context/ThemeContext';
import './Library.css';

export const Library: React.FC = () => {
  const { libraryMoods, setContextMenu, setActiveSong, toggleLike } = useThemeContext();
  const [activePlaylist, setActivePlaylist] = useState<any | null>(null);

  // Unused createPlaylist logic was removed.

  return (
    <motion.div 
      className="library-container"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
    >
      <div className="library-header">
        <h1>Your Library</h1>
        <div className="library-tabs">
          <button className="tab-btn active">Mood Segregation</button>
        </div>
      </div>

      <div className="library-content" style={{ padding: '2rem' }}>
        {activePlaylist ? (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="playlist-detail"
          >
            <button 
              onClick={() => setActivePlaylist(null)}
              style={{ background: 'transparent', border: 'none', color: '#aaa', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2rem' }}
            >
              <ArrowLeft size={20} /> Back to Library
            </button>
            
            <div style={{ display: 'flex', gap: '2rem', marginBottom: '3rem', alignItems: 'flex-end' }}>
              <div style={{ width: '200px', height: '200px', background: '#222', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' }}>
                {activePlaylist.tracks[0]?.album?.images?.[0]?.url ? (
                  <img src={activePlaylist.tracks[0].album.images[0].url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ListMusic size={64} opacity={0.2} /></div>
                )}
              </div>
              <div>
                <h5 style={{ margin: 0, textTransform: 'uppercase', fontSize: '0.8rem', color: '#aaa', letterSpacing: '2px' }}>Playlist</h5>
                <h1 style={{ fontSize: '4rem', margin: '0.5rem 0', fontWeight: 900 }}>{activePlaylist.name}</h1>
                <p style={{ color: '#888', margin: 0 }}>{activePlaylist.tracks.length} songs • {activePlaylist.mood}</p>
                <button 
                  onClick={() => {
                    if (activePlaylist.tracks.length > 0) {
                      const firstRawSong = activePlaylist.tracks[0];
                      const firstMappedSong = {
                        id: firstRawSong.id,
                        title: firstRawSong.name,
                        artist: firstRawSong.artists?.[0]?.name || 'Unknown',
                        artwork: firstRawSong.album?.images?.[0]?.url || '',
                        audioUrl: firstRawSong.preview_url || '',
                        color: '#1DB954',
                        machineId: 'GEN-Z',
                        durationMs: firstRawSong.duration_ms || 30000,
                        tuneDNA: {
                          energy: 0.5, emotion: 0.5, danceability: 0.5, complexity: 0.5, tempo: 0.5, instrumentDensity: 0.5, instrumentalness: 0.5,
                          instruments: { drums: 0.5, bass: 0.5, synth: 0.5, strings: 0.5, guitar: 0.5, vocals: 0.5, piano: 0.5, horns: 0.5, percussion: 0.5 },
                          emotions: { joy: 0.5, sadness: 0.5, anger: 0.5, nostalgia: 0.5, tension: 0.5, chill: 0.5, euphoria: 0.5, mystery: 0.5 }
                        }
                      };
                      setActiveSong(firstMappedSong as any);
                    }
                  }}
                  style={{ marginTop: '1.5rem', background: '#1DB954', color: '#000', border: 'none', borderRadius: '50px', padding: '1rem 2rem', fontSize: '1rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
                >
                  <Play fill="#000" size={20} /> Play
                </button>
              </div>
            </div>

            <div className="track-list">
              {activePlaylist.tracks.map((song: any, index: number) => {
                const mappedSong = {
                  id: song.id,
                  title: song.name,
                  artist: song.artists?.[0]?.name || 'Unknown',
                  artwork: song.album?.images?.[0]?.url || '',
                  audioUrl: song.preview_url || '',
                  color: '#1DB954',
                  machineId: 'GEN-Z',
                  durationMs: song.duration_ms || 30000,
                  tuneDNA: {
                    energy: 0.5, emotion: 0.5, danceability: 0.5, complexity: 0.5, tempo: 0.5, instrumentDensity: 0.5, instrumentalness: 0.5,
                    instruments: { drums: 0.5, bass: 0.5, synth: 0.5, strings: 0.5, guitar: 0.5, vocals: 0.5, piano: 0.5, horns: 0.5, percussion: 0.5 },
                    emotions: { joy: 0.5, sadness: 0.5, anger: 0.5, nostalgia: 0.5, tension: 0.5, chill: 0.5, euphoria: 0.5, mystery: 0.5 }
                  }
                };
                
                return (
                  <div 
                    key={song.id} 
                    className="track-row"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setContextMenu({ x: e.clientX, y: e.clientY, song: mappedSong as any });
                    }}
                    onDoubleClick={() => setActiveSong(mappedSong as any)}
                  >
                    <div className="track-num">{index + 1}</div>
                    <div className="track-info">
                      <img src={mappedSong.artwork} alt={mappedSong.title} className="track-art" />
                      <div className="track-meta">
                        <div className="track-title">{mappedSong.title}</div>
                        <div className="track-artist">{mappedSong.artist}</div>
                      </div>
                    </div>
                    <div className="track-actions">
                      <button className="action-btn" onClick={() => toggleLike(mappedSong.id)}>
                        <Heart size={16} fill="transparent" color="#aaa" />
                      </button>
                      <button 
                        className="action-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setContextMenu({ x: e.clientX, y: e.clientY, song: mappedSong as any });
                        }}
                      >
                        <MoreHorizontal size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        ) : libraryMoods && libraryMoods.length > 0 ? (
          <div className="playlists-grid">
            {libraryMoods.map((p: any) => {
              const firstTrack = p.tracks[0];
              const artwork = firstTrack?.album?.images?.[0]?.url || firstTrack?.album?.images?.[1]?.url || '';
              
              return (
                <div 
                  key={p.id} 
                  className="playlist-card" 
                  style={{ background: '#181818', cursor: 'pointer' }}
                  onClick={() => setActivePlaylist(p)}
                >
                  <div className="playlist-art">
                    {artwork ? (
                      <img src={artwork} alt="" />
                    ) : (
                      <div className="empty-art"><ListMusic size={32} opacity={0.2} /></div>
                    )}
                  </div>
                  <div className="playlist-title" style={{ marginTop: '12px' }}>
                    {p.emoji} {p.name}
                  </div>
                  <div className="playlist-count" style={{ color: '#aaa', fontSize: '0.85rem' }}>
                    {p.tracks.length} tracks • {p.mood}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <h3 style={{ marginBottom: '1rem' }}>Your Library hasn't been scanned yet.</h3>
            <p style={{ color: '#888' }}>Go to the Dashboard and click "Scan Spotify Library" to dynamically segregate your playlists by mood.</p>
          </div>
        )}
      </div>
    </motion.div>
  );
};
