import React, { useEffect, useState } from 'react';
import { SkipBack, Play, Pause, SkipForward, Volume2, VolumeX, Shuffle, Repeat, Repeat1, ListMusic, Heart, MoreHorizontal, SlidersHorizontal, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useThemeContext } from '../../context/ThemeContext';
import './PlayerControls.css';

const formatTime = (ms: number) => {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

export const PlayerControls: React.FC = () => {
  const navigate = useNavigate();
  const { 
    activeSong, setActiveSong, isPlaying, togglePlay, playNext, playPrevious, progress, setProgress, 
    volume, setVolume, queue, removeFromQueue, isShuffle, toggleShuffle, repeatMode, cycleRepeatMode,
    likedSongs, toggleLike, setContextMenu, audioDuration, globalTracks
  } = useThemeContext();
  const song = activeSong || globalTracks[0];
  const [showQueue, setShowQueue] = useState(false);

  // Global Keyboard Shortcuts (must be called unconditionally before any early return)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        playNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        playPrevious();
      } else if (e.key === 'Escape') {
        setShowQueue(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, playNext, playPrevious]);

  if (!song) return null;

  const activeDuration = audioDuration || song.durationMs || 30000;
  const currentMs = (progress / 100) * activeDuration;

  return (
    <motion.div 
      className="player-controls-bar"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      style={{ '--theme-color-local': 'var(--theme-color)' } as React.CSSProperties}
    >
      <div className="player-track-info">
        <AnimatePresence mode="wait">
          <motion.img 
            key={song.id}
            src={song.artwork} 
            alt={song.title} 
            className="player-artwork" 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            whileHover={{ scale: 1.1, rotate: 5, boxShadow: `0 8px 24px rgba(var(--theme-color-rgb), 0.6)` }}
          />
        </AnimatePresence>
        <div className="player-text">
          <AnimatePresence mode="wait">
            <motion.div 
              key={song.title}
              className="player-title"
              initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            >
              {song.title}
            </motion.div>
          </AnimatePresence>
          <AnimatePresence mode="wait">
            <motion.div 
              key={song.artist}
              className="player-artist"
              initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            >
              {song.artist}
            </motion.div>
          </AnimatePresence>
        </div>
        <div style={{ display: 'flex', gap: '8px', marginLeft: '12px' }}>
          <button 
            className="ctrl-btn" 
            onClick={() => toggleLike(song.id)}
            style={{ color: likedSongs.includes(song.id) ? 'var(--theme-color)' : 'var(--text-secondary)' }}
            title="Save song"
          >
            <Heart size={16} fill={likedSongs.includes(song.id) ? "var(--theme-color)" : "none"} />
          </button>
          <button
            className="ctrl-btn"
            onClick={() => navigate('/dashboard')}
            style={{ color: 'var(--accent)' }}
            title="Customize in Discover"
            aria-label="Customize in Discover"
          >
            <SlidersHorizontal size={16} />
          </button>
          <button 
            className="ctrl-btn"
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              setContextMenu({ x: rect.left, y: rect.top - 150, song });
            }}
            style={{ color: 'var(--text-secondary)' }}
          >
            <MoreHorizontal size={16} />
          </button>
        </div>
      </div>

      <div className="player-center">
        <div className="playback-buttons">
          <motion.button 
            className="ctrl-btn" 
            onClick={toggleShuffle}
            whileHover={{ scale: 1.1 }} 
            whileTap={{ scale: 0.9 }}
            style={{ color: isShuffle ? 'var(--theme-color)' : 'var(--text-secondary)' }}
          >
            <Shuffle size={16} strokeWidth={2} />
          </motion.button>
          
          <motion.button 
            className="ctrl-btn" 
            whileHover={{ scale: 1.2 }} 
            whileTap={{ scale: 0.9 }}
            onClick={playPrevious}
          >
            <SkipBack size={20} strokeWidth={1.5} />
          </motion.button>
          
          <motion.button 
            className="ctrl-btn play-btn" 
            whileHover={{ scale: 1.15, boxShadow: `0 0 30px rgba(var(--theme-color-rgb), 0.8)` }} 
            whileTap={{ scale: 0.95 }}
            style={{ color: 'var(--theme-color)' }}
            onClick={togglePlay}
          >
            {isPlaying ? (
              <Pause size={24} strokeWidth={1.5} fill="currentColor" />
            ) : (
              <Play size={24} strokeWidth={1.5} fill="currentColor" style={{ marginLeft: '4px' }} />
            )}
          </motion.button>
          
          <motion.button 
            className="ctrl-btn" 
            whileHover={{ scale: 1.2 }} 
            whileTap={{ scale: 0.9 }}
            onClick={playNext}
          >
            <SkipForward size={20} strokeWidth={1.5} />
          </motion.button>
          
          <motion.button 
            className="ctrl-btn" 
            onClick={cycleRepeatMode}
            whileHover={{ scale: 1.1 }} 
            whileTap={{ scale: 0.9 }}
            style={{ color: repeatMode !== 'none' ? 'var(--theme-color)' : 'var(--text-secondary)' }}
          >
            {repeatMode === 'one' ? <Repeat1 size={16} strokeWidth={2} /> : <Repeat size={16} strokeWidth={2} />}
          </motion.button>
        </div>
        
        <div className="progress-container">
          <span className="time-display">{formatTime(currentMs)}</span>
          <div className="scrubber-wrapper">
            <input 
              type="range" 
              className="interactive-scrubber"
              min="0" 
              max="100" 
              step="0.1"
              value={progress}
              onChange={(e) => setProgress(parseFloat(e.target.value))}
              style={{ '--progress-fill': `${progress}%`, '--theme-color-local': 'var(--theme-color)' } as React.CSSProperties}
            />
          </div>
          <span className="time-display">{formatTime(activeDuration)}</span>
        </div>
      </div>

      <div className="player-right">
        <div className="volume-container">
          <motion.button 
            className="ctrl-btn" 
            onClick={() => setVolume(volume === 0 ? 80 : 0)}
            whileHover={{ scale: 1.1, color: 'var(--theme-color)' }} 
            whileTap={{ scale: 0.9 }}
          >
            {volume === 0 ? <VolumeX size={18} strokeWidth={1.5} /> : <Volume2 size={18} strokeWidth={1.5} />}
          </motion.button>
          <input 
            type="range"
            className="volume-slider"
            min="0"
            max="100"
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            style={{ '--vol-fill': `${volume}%`, '--theme-color-local': 'var(--theme-color)' } as React.CSSProperties}
          />
        </div>
        
        <div style={{ position: 'relative' }}>
          <motion.button 
            className="ctrl-btn" 
            onClick={() => setShowQueue(!showQueue)}
            whileHover={{ scale: 1.1, color: 'var(--theme-color)' }} 
            whileTap={{ scale: 0.9 }}
            style={{ color: showQueue ? 'var(--theme-color)' : 'var(--text-primary)' }}
          >
            <ListMusic size={18} strokeWidth={1.5} />
          </motion.button>
          
          <AnimatePresence>
            {showQueue && (
              <>
                <div
                  className="queue-backdrop"
                  onClick={() => setShowQueue(false)}
                  aria-hidden="true"
                />
                <motion.div
                  className="queue-popover"
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="queue-header">
                    <span>Up Next <small className="queue-count">{queue.length}</small></span>
                    <button
                      className="queue-close-btn"
                      onClick={() => setShowQueue(false)}
                      aria-label="Close queue"
                      title="Close queue"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {queue.length === 0 ? (
                    <div className="queue-empty">Queue is empty</div>
                  ) : (
                    <div className="queue-list">
                      {queue.map((qSong, idx) => (
                        <div
                          key={`${qSong.id}-${idx}`}
                          className={`queue-item ${activeSong?.id === qSong.id ? 'is-active' : ''}`}
                          onClick={() => setActiveSong(qSong)}
                        >
                          <img src={qSong.artwork} alt="" />
                          <div className="queue-item-text">
                            <div className="queue-item-title">{qSong.title}</div>
                            <div className="queue-item-artist">{qSong.artist}</div>
                          </div>
                          <button
                            className="queue-remove"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromQueue(qSong.id);
                            }}
                            title="Remove from queue"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

      </div>
    </motion.div>
  );
};
