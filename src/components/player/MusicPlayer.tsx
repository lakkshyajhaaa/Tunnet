import React from 'react';
import { useThemeContext } from '../../context/ThemeContext';
import { Play, SkipForward, SkipBack, BarChart2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import './MusicPlayer.css';

export const MusicPlayer: React.FC = () => {
  const { activeSong } = useThemeContext();

  return (
    <AnimatePresence>
      {activeSong && (
        <motion.div 
          className="music-player glass-panel"
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 50, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
        >
          <div className="player-content">
            <div className="song-info">
              <motion.img 
                key={activeSong.id}
                src={activeSong.artwork} 
                alt="Artwork" 
                className="artwork" 
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
              />
              <div className="details">
                <motion.h3 
                  key={`title-${activeSong.id}`}
                  className="title"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                >
                  {activeSong.title}
                </motion.h3>
                <p className="artist">{activeSong.artist}</p>
              </div>
            </div>

            <div className="controls">
              <button className="control-btn"><SkipBack size={20} /></button>
              <button className="control-btn play-btn"><Play size={24} /></button>
              <button className="control-btn"><SkipForward size={20} /></button>
            </div>

            <div className="tune-dna-display">
              <div className="dna-label">
                <BarChart2 size={14} />
                <span>TUNE DNA</span>
              </div>
              <motion.div 
                key={`dna-${activeSong.id}`}
                className="retro-display dna-values"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {activeSong.tuneDNA.energy.toString().padStart(2, '0')}-
                {activeSong.tuneDNA.emotion.toString().padStart(2, '0')}-
                {activeSong.tuneDNA.danceability.toString().padStart(2, '0')}-
                {activeSong.tuneDNA.complexity.toString().padStart(2, '0')}-
                {activeSong.tuneDNA.tempo.toString().padStart(2, '0')}-
                {activeSong.tuneDNA.instrumentDensity.toString().padStart(2, '0')}
              </motion.div>
            </div>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: '30%', backgroundColor: 'var(--theme-color)' }}></div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
