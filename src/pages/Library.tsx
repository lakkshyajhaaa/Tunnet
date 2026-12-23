import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Play, Pause, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { useThemeContext } from '../context/ThemeContext';
import './Library.css';

export const Library: React.FC = () => {
  const navigate = useNavigate();
  const { globalTracks, likedSongs, toggleLike, activeSong, setActiveSong, isPlaying, togglePlay, libraryMoods } = useThemeContext();

  const savedTracks = globalTracks.filter((s) => likedSongs.includes(s.id));

  return (
    <div className="lib-page">
      <header className="lib-header">
        <div>
          <h1>Your Library</h1>
          <p>{savedTracks.length} saved {savedTracks.length === 1 ? 'song' : 'songs'}</p>
        </div>
      </header>

      {savedTracks.length === 0 && libraryMoods.length === 0 ? (
        <div className="lib-empty">
          <div className="lib-empty-icon">
            <Heart size={26} />
          </div>
          <h2>Nothing saved yet</h2>
          <p>Tap the heart on any song in Discover or Search to build your collection here.</p>
          <button className="lib-cta" onClick={() => navigate('/dashboard')}>
            Go to Discover <ArrowRight size={15} />
          </button>
        </div>
      ) : (
        <div className="lib-list">
          {savedTracks.map((song, idx) => {
            const isCurrent = activeSong?.id === song.id;
            return (
              <div
                key={song.id}
                className={`lib-row ${isCurrent ? 'is-current' : ''}`}
                onClick={() => (isCurrent ? togglePlay() : setActiveSong(song))}
              >
                <span className="lib-num">{idx + 1}</span>
                <img src={song.artwork} alt={song.title} className="lib-art" />
                <div className="lib-meta">
                  <span className="lib-title">{song.title}</span>
                  <span className="lib-artist">{song.artist}</span>
                </div>
                <span className="lib-stat">Energy {song.tuneDNA.energy}%</span>
                <div className="lib-actions">
                  <button
                    className="lib-icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isCurrent) togglePlay();
                      else setActiveSong(song);
                    }}
                  >
                    {isCurrent && isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                  </button>
                  <button
                    className="lib-icon-btn liked"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleLike(song.id);
                    }}
                    title="Remove from saved"
                  >
                    <Heart size={15} fill="currentColor" />
                  </button>
                  <button
                    className="lib-tune-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveSong(song);
                      navigate('/dashboard');
                    }}
                  >
                    <SlidersHorizontal size={13} />
                    Tune
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
