import React from 'react';
import { Copy, Music } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useThemeContext } from '../../context/ThemeContext';
import './MainDisplay.css';

export const MainDisplay: React.FC = () => {
  const { activeSong, globalTracks } = useThemeContext();
  
  const song = activeSong || globalTracks[0];
  
  if (!song) {
    return (
      <motion.div 
        className="main-display"
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '4rem' }}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        <div style={{ background: 'rgba(29, 185, 84, 0.1)', padding: '2rem', borderRadius: '50%', marginBottom: '2rem' }}>
          <Music size={64} color="#1DB954" />
        </div>
        <h1 style={{ fontSize: '3rem', marginBottom: '1rem' }}>Welcome to Tunnet</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.2rem', maxWidth: '600px', lineHeight: '1.6', marginBottom: '3rem' }}>
          Your Dashboard is currently empty. Head over to your <strong>Profile</strong> to scan your Spotify Library and initiate the Digital Signal Processing engine.
        </p>
      </motion.div>
    );
  }

  // Find primary instrument and dominant emotion
  const getPrimary = (obj: Record<string, number>) => {
    return Object.entries(obj).reduce((a, b) => a[1] > b[1] ? a : b)[0];
  };

  const primaryInstrument = getPrimary(song.tuneDNA.instruments);
  const dominantEmotion = getPrimary(song.tuneDNA.emotions);

  return (
    <motion.div 
      className="main-display"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="artwork-wrapper">
        <AnimatePresence mode="wait">
          <motion.img 
            key={song.id}
            src={song.artwork} 
            alt={song.title} 
            className="main-artwork" 
            initial={{ scale: 1.1, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
        </AnimatePresence>
        
        {/* The Lyrics Overlay Panel */}
        <motion.div 
          className="lyrics-panel"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.5, type: 'spring', stiffness: 100 }}
          whileHover={{ boxShadow: `0 20px 40px rgba(var(--theme-color-rgb), 0.4)` }}
        >
          <div className="lyrics-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px', maxWidth: '100%' }}>
            <h2 style={{ color: `var(--theme-color)`, fontSize: '1rem', wordBreak: 'break-all', lineHeight: '1.4' }}>{song.humanId}</h2>
            <div style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', letterSpacing: '1px', wordBreak: 'break-all' }}>
              {song.machineId}
            </div>
          </div>
          <div style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', cursor: 'pointer' }}>
            <motion.div whileHover={{ scale: 1.1, color: '#fff' }}>
              <Copy size={16} color="rgba(255,255,255,0.6)" />
            </motion.div>
          </div>
          <p className="lyrics-text" style={{ marginTop: '1rem', textTransform: 'capitalize' }}>
            <strong>Dominant Emotion:</strong> {dominantEmotion} ({song.tuneDNA.emotions[dominantEmotion as keyof typeof song.tuneDNA.emotions]}%)<br/>
            <strong>Primary Instrument:</strong> {primaryInstrument} ({song.tuneDNA.instruments[primaryInstrument as keyof typeof song.tuneDNA.instruments]}%)<br/>
            <strong>Energy:</strong> {song.tuneDNA.energy}%<br/>
            <strong>Danceability:</strong> {song.tuneDNA.danceability}%<br/><br/>
            <em>{song.insights[0]?.label}: {song.insights[0]?.score}%</em>
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
};
