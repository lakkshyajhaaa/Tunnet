import React from 'react';
import { useThemeContext } from '../../context/ThemeContext';
import { X, Network, Compass, Fingerprint, Shuffle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import './WhyPanel.css';

const containerVariants = {
  hidden: { x: '100%', opacity: 0 },
  visible: {
    x: 0,
    opacity: 1,
    transition: { type: 'spring' as const, stiffness: 200, damping: 25, staggerChildren: 0.08, delayChildren: 0.1 }
  },
  exit: {
    x: '100%',
    opacity: 0,
    transition: { type: 'spring' as const, stiffness: 200, damping: 25 }
  }
};

const itemVariants = {
  hidden: { x: 40, opacity: 0 },
  visible: {
    x: 0,
    opacity: 1,
    transition: { type: 'spring' as const, stiffness: 300, damping: 24 }
  }
};

const scaleVariants = {
  hidden: { scale: 0.8, opacity: 0 },
  visible: {
    scale: 1,
    opacity: 1,
    transition: { type: 'spring' as const, stiffness: 300, damping: 24 }
  }
};

export const WhyPanel: React.FC = () => {
  const { activeSong, setActiveSong, globalTracks } = useThemeContext();

  if (!activeSong) return null;

  const patternSongs = globalTracks.filter(s => s.id !== activeSong.id).slice(0, 3);
  const oppositeSong = activeSong.oppositeId ? globalTracks.find(s => s.id === activeSong.oppositeId) : globalTracks[globalTracks.length - 1];

  return (
    <AnimatePresence>
      {activeSong && (
        <motion.div 
          className="why-panel glass-panel"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          <motion.button variants={scaleVariants} className="close-btn" onClick={() => setActiveSong(null)}>
            <X size={20} />
          </motion.button>

          <motion.div variants={itemVariants} className="panel-header">
            <h2 className="panel-title">MUSIC INTELLIGENCE</h2>
            <p className="panel-subtitle">Analysis for {activeSong.title}</p>
          </motion.div>

          <motion.div variants={itemVariants} className="why-section">
            <div className="section-title">
              <Fingerprint size={16} />
              <span>WHY YOU LISTEN</span>
            </div>
            <div className="insights-list">
              {activeSong.insights.map((insight, i) => (
                <motion.div variants={itemVariants} className="insight-row" key={i}>
                  <div className="insight-header">
                    <span className="insight-label">{insight.label}</span>
                    <span className="retro-display insight-value">{insight.score}%</span>
                  </div>
                  <div className="insight-bar-container">
                    <motion.div 
                      className="insight-bar-fill" 
                      initial={{ width: 0 }}
                      animate={{ width: `${insight.score}%` }}
                      transition={{ delay: 0.5 + (i * 0.1), type: 'spring', stiffness: 100, damping: 20 }}
                      style={{ backgroundColor: 'var(--theme-color)' }}
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="why-section">
            <div className="section-title">
              <Network size={16} />
              <span>WHAT THIS REVEALS</span>
            </div>
            <div className="reveal-content glass-panel-inner">
              <p>This song belongs to your <strong style={{ color: 'var(--theme-color)' }}>{activeSong.cluster}</strong> cluster.</p>
              <br/>
              <p>You tend to prefer:</p>
              <ul className="preference-list">
                <motion.li variants={itemVariants}>✓ Atmospheric production</motion.li>
                <motion.li variants={itemVariants}>✓ {activeSong.tuneDNA.energy > 60 ? 'High energy' : 'Mellow pace'}</motion.li>
                <motion.li variants={itemVariants}>✓ Introspective themes</motion.li>
              </ul>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="why-section">
            <div className="section-title">
              <Compass size={16} />
              <span>PATTERNS</span>
            </div>
            <p className="pattern-desc">This song shares the <strong>{activeSong.patternName}</strong> pattern with:</p>
            <div className="pattern-songs-list">
              {patternSongs.map((sim) => (
                <motion.div 
                  key={sim.id} 
                  variants={itemVariants}
                  className="pattern-song-item"
                  onClick={() => setActiveSong(sim)}
                  style={{ '--sim-color': sim.color } as React.CSSProperties}
                  whileHover={{ scale: 1.02, x: 10 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <img src={sim.artwork} alt="art" />
                  <div>
                    <div className="sim-title">{sim.title}</div>
                    <div className="sim-artist">{sim.artist}</div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {oppositeSong && (
            <motion.div variants={itemVariants} className="why-section">
              <div className="section-title">
                <Shuffle size={16} />
                <span>EXPLORE OPPOSITES</span>
              </div>
              <p className="pattern-desc">You love this for its {activeSong.insights[0]?.label.toLowerCase()}. Try the exact opposite:</p>
              <motion.div 
                className="pattern-song-item opposite-item"
                variants={itemVariants}
                onClick={() => setActiveSong(oppositeSong)}
                style={{ '--sim-color': oppositeSong.color } as React.CSSProperties}
                whileHover={{ scale: 1.02, backgroundColor: 'rgba(255,255,255,0.05)' }}
                whileTap={{ scale: 0.98 }}
              >
                <img src={oppositeSong.artwork} alt="art" />
                <div>
                  <div className="sim-title">{oppositeSong.title}</div>
                  <div className="sim-artist">{oppositeSong.artist}</div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
