import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useThemeContext } from '../context/ThemeContext';
import { generateTuneDNA, encodeMachineId, decodeMachineId } from '../data/mockData';
import type { Song } from '../data/mockData';
import './OrbitExplorer.css';

interface SatelliteNode {
  song: Song;
  x: number;
  y: number;
  radius: number;
}

export const OrbitExplorer: React.FC = () => {
  const { 
    activeSong, 
    setActiveSong, 
    setHoveredSong,
    isPlaying,
    setContextMenu,
    globalTracks
  } = useThemeContext();
  const [focalSong, setFocalSong] = useState<Song>(activeSong || globalTracks[0]);
  
  const [viewMode, setViewMode] = useState<'universe' | 'song-factors'>('universe');
  const [customDNA, setCustomDNA] = useState<any>(null);
  const [searchResults, setSearchResults] = useState<Song[]>([]);
  const [devLog, setDevLog] = useState<{song: Song, diff: number}[]>([]);
  const [showDevPanel, setShowDevPanel] = useState(false);
  const [devInputStr, setDevInputStr] = useState('');

  React.useEffect(() => {
    if (customDNA) {
      setDevInputStr(encodeMachineId(customDNA));
    }
  }, [customDNA]);

  React.useEffect(() => {
    const handleToggle = () => setShowDevPanel(prev => !prev);
    window.addEventListener('toggleDevMode', handleToggle);
    return () => window.removeEventListener('toggleDevMode', handleToggle);
  }, []);

  // Calculate rings and satellite positions
  const rings = [180, 320, 480]; // Radius of concentric rings in pixels

  const satellites = useMemo<SatelliteNode[]>(() => {
    if (viewMode !== 'universe') return [];

    // 1. Get most similar tracks (excluding focal song)
    const similarTracks = focalSong.similarity
      .map(sim => globalTracks.find(s => s.id === sim.id)!)
      .filter(Boolean);
    
    // Add some pattern tracks to get up to ~6-8 satellites
    const patternTracks = globalTracks
      .filter(s => s.patternName === focalSong.patternName && s.id !== focalSong.id);
    
    const combined = Array.from(new Set([...similarTracks, ...patternTracks])).slice(0, 7);

    // 2. Distribute them evenly along the rings
    return combined.map((song, i) => {
      // Alternate rings for depth
      const radius = rings[i % rings.length];
      
      const angle = (i * (Math.PI * 2) / combined.length) + (radius * 0.01);
      
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      
      return { song, x, y, radius };
    });
  }, [focalSong, viewMode]);

  const factorSatellites = useMemo(() => {
    if (viewMode !== 'song-factors' || !customDNA) return [];
    
    const eData = customDNA.emotions;

    const factors = [
      { id: 'joy', label: 'Bliss', value: eData.joy, group: 'emo' },
      { id: 'sadness', label: 'Heartbreak', value: eData.sadness, group: 'emo' },
      { id: 'anger', label: 'Rage', value: eData.anger, group: 'emo' },
      { id: 'nostalgia', label: 'Throwback', value: eData.nostalgia, group: 'emo' },
      { id: 'tension', label: 'Anxiety', value: eData.tension, group: 'emo' },
      { id: 'chill', label: 'Vibe/Chill', value: eData.chill, group: 'emo' },
      { id: 'euphoria', label: 'Euphoria', value: eData.euphoria, group: 'emo' },
      { id: 'mystery', label: 'Mystery', value: eData.mystery, group: 'emo' }
    ];

    return factors.map((factor, i) => {
      const angle = (i * (Math.PI * 2) / factors.length) - Math.PI / 2; // start top
      // Stagger alternating nodes so they don't form a tight crowded ring
      const baseRadius = i % 2 === 0 ? 100 : 130;
      const radius = baseRadius + (factor.value / 100) * 190;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      return { ...factor, x, y, radius, baseRadius };
    });
  }, [focalSong, viewMode, customDNA]);

  const runSearch = (dna: any) => {
    // Dynamic Gravity Weighting: Calculate how much the user dragged each factor from its base
    const iWeights: Record<string, number> = {};
    const eWeights: Record<string, number> = {};
    
    Object.keys(dna.instruments).forEach(k => {
      const diffFromBase = Math.abs(dna.instruments[k] - focalSong.tuneDNA.instruments[k as keyof typeof focalSong.tuneDNA.instruments]);
      iWeights[k] = 1 + (diffFromBase / 10); // Up to 11x multiplier for heavily dragged factors
    });
    Object.keys(dna.emotions).forEach(k => {
      const diffFromBase = Math.abs(dna.emotions[k] - focalSong.tuneDNA.emotions[k as keyof typeof focalSong.tuneDNA.emotions]);
      eWeights[k] = 1 + (diffFromBase / 10);
    });

    // Compare new DNA against all songs using the Gravity-Weighted Euclidean distance
    const scored = globalTracks.map(song => {
      let diff = 0;
      // High-level stats have standard 1.0 weight (not draggable)
      diff += Math.pow(dna.energy - song.tuneDNA.energy, 2);
      diff += Math.pow(dna.emotion - song.tuneDNA.emotion, 2);
      diff += Math.pow(dna.danceability - song.tuneDNA.danceability, 2);
      diff += Math.pow(dna.complexity - song.tuneDNA.complexity, 2);
      diff += Math.pow(dna.tempo - song.tuneDNA.tempo, 2);
      diff += Math.pow(dna.instrumentDensity - song.tuneDNA.instrumentDensity, 2);
      diff += Math.pow(dna.instrumentalness - song.tuneDNA.instrumentalness, 2);

      Object.keys(dna.instruments).forEach(k => {
        const valDiff = dna.instruments[k] - song.tuneDNA.instruments[k as keyof typeof song.tuneDNA.instruments];
        diff += Math.pow(valDiff, 2) * iWeights[k];
      });
      Object.keys(dna.emotions).forEach(k => {
        const valDiff = dna.emotions[k] - song.tuneDNA.emotions[k as keyof typeof song.tuneDNA.emotions];
        diff += Math.pow(valDiff, 2) * eWeights[k];
      });

      return { song, diff: Math.sqrt(diff) };
    });
    
    scored.sort((a, b) => a.diff - b.diff);
    // Grab top 3 matches (excluding the focal song itself if it perfectly matches)
    const results = scored.filter(s => s.song.id !== focalSong.id).slice(0, 3).map(s => s.song);
    setSearchResults(results);
    setDevLog(scored.filter(s => s.song.id !== focalSong.id).slice(0, 10)); // Top 10 for dev panel
  };

  const handleRandomChaos = () => {
    const randomDNA = generateTuneDNA();
    
    // Pick a random song as the focal point so we have artwork, but override its DNA with pure chaos
    const randomSong = globalTracks[Math.floor(Math.random() * globalTracks.length)];
    setActiveSong(randomSong);
    setCustomDNA(randomDNA);
    setSearchResults([]);
    setViewMode('song-factors');
  };

  return (
    <motion.div 
      className="orbit-2d-container"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      onClick={() => {
        if (viewMode === 'song-factors') setViewMode('universe');
      }}
    >
      <div className="explorer-header glass-panel">
        <h2>{viewMode === 'universe' ? 'Super Device' : 'Factor Orbital'}</h2>
        <p>
          {viewMode === 'universe' 
            ? `Collaborated with ${focalSong.title}` 
            : `Analyzing DNA: ${focalSong.machineId}`
          }
        </p>
      </div>

      <div className="orbit-radar-area">
        {/* Draw the Rings */}
        {rings.map((r, i) => (
          <div 
            key={`ring-${i}`} 
            className="radar-ring" 
            style={{ width: r * 2, height: r * 2 }} 
          />
        ))}

        {/* The Central Focal Node */}
        <motion.div 
          layoutId={`node-${focalSong.id}`}
          className="node focal-node"
          style={{
            boxShadow: `0 0 50px rgba(var(--theme-color-rgb), 0.6), inset 0 0 20px rgba(255,255,255,0.2)`,
            borderColor: 'var(--theme-color)'
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (activeSong?.id !== focalSong.id) setActiveSong(focalSong);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setContextMenu({ x: e.clientX, y: e.clientY, song: focalSong });
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (viewMode === 'universe') {
              setCustomDNA(JSON.parse(JSON.stringify(focalSong.tuneDNA)));
              setSearchResults([]);
              setViewMode('song-factors');
            } else {
              setViewMode('universe');
            }
          }}
        >
          <img src={focalSong.artwork} alt={focalSong.title} />
          {isPlaying && activeSong?.id === focalSong.id && (
            <div className="active-play-indicator">
              <div className="eq-bar"></div>
              <div className="eq-bar"></div>
              <div className="eq-bar"></div>
            </div>
          )}
          <motion.div layoutId={`label-${focalSong.id}`} className="node-label focal-label">
            {focalSong.title}
          </motion.div>
        </motion.div>

        {/* Dynamic Nodes based on View Mode */}
        <AnimatePresence>
          {viewMode === 'universe' && satellites.map((sat) => (
            <motion.div 
              key={sat.song.id}
              layoutId={`node-${sat.song.id}`}
              className="node satellite-node"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ 
                opacity: 1, 
                scale: 1,
                x: sat.x,
                y: sat.y
              }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
              onClick={(e) => {
                e.stopPropagation();
                // Single click selects node to preview it
                setActiveSong(sat.song);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setContextMenu({ x: e.clientX, y: e.clientY, song: sat.song });
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                // Double click sets as focal and plays
                setFocalSong(sat.song);
                setActiveSong(sat.song);
              }}
              whileHover={{ scale: 1.15, zIndex: 100 }}
              onHoverStart={() => setHoveredSong(sat.song)}
              onHoverEnd={() => setHoveredSong(null)}
            >
              <img src={sat.song.artwork} alt={sat.song.title} />
              {isPlaying && activeSong?.id === sat.song.id && (
                <div className="active-play-indicator">
                  <div className="eq-bar"></div>
                  <div className="eq-bar"></div>
                  <div className="eq-bar"></div>
                </div>
              )}
              <motion.div layoutId={`label-${sat.song.id}`} className="node-label">
                {sat.song.title}
              </motion.div>
            </motion.div>
          ))}

          {viewMode === 'song-factors' && factorSatellites.map((factor) => (
            <motion.div 
              key={factor.id}
              className="node factor-node"
              onClick={(e) => e.stopPropagation()}
              style={{
                borderColor: factor.group === 'emo' ? '#ff3366' : 'var(--theme-color)',
                background: factor.group === 'emo' ? 'rgba(255, 51, 102, 0.15)' : 'rgba(var(--theme-color-rgb), 0.15)'
              }}
              initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
              animate={{ opacity: 1, scale: 1, x: factor.x + (customDNA._snap || 0), y: factor.y + (customDNA._snap || 0) }}
              exit={{ opacity: 0, scale: 0, x: 0, y: 0 }}
              transition={{ type: "spring", stiffness: 100, damping: 15 }}
              drag
              dragMomentum={false}
              onDragEnd={(_e, info) => {
                // Calculate new value based on drag release position
                const newX = factor.x + info.offset.x;
                const newY = factor.y + info.offset.y;
                const newRadius = Math.sqrt(newX * newX + newY * newY);
                let newVal = Math.round(((newRadius - factor.baseRadius) / 190) * 100);
                newVal = Math.max(0, Math.min(100, newVal));
                
                setCustomDNA((prev: any) => {
                  const updated = JSON.parse(JSON.stringify(prev));
                  if (factor.group === 'inst') updated.instruments[factor.id] = newVal;
                  if (factor.group === 'emo') updated.emotions[factor.id] = newVal;
                  // Microscopic offset to force Framer Motion to re-calculate and snap back from free drag
                  updated._snap = Math.random() * 0.001; 
                  runSearch(updated);
                  return updated;
                });
              }}
              whileDrag={{ scale: 1.2, zIndex: 200, cursor: 'grabbing' }}
            >
              <div className="factor-value">{factor.value}%</div>
              <div className="factor-label">{factor.label}</div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Search Results Overlay */}
        <AnimatePresence>
          {viewMode === 'song-factors' && searchResults.length > 0 && (
            <motion.div 
              className="search-results-container"
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 50 }}
              style={{ position: 'absolute', top: '30px', right: '30px', display: 'flex', gap: '40px', zIndex: 10, background: 'rgba(0,0,0,0.5)', padding: '20px 30px 40px 30px', borderRadius: '24px', backdropFilter: 'blur(20px)' }}
            >
              <div style={{ position: 'absolute', top: '-25px', right: '10px', fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '2px' }}>
                Matches
              </div>
              {searchResults.map((result) => (
                <motion.div 
                  key={`res-${result.id}`}
                  className="node satellite-node"
                  style={{ position: 'relative' }}
                  whileHover={{ scale: 1.15, zIndex: 110, boxShadow: '0 0 20px rgba(255,255,255,0.4)' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveSong(result);
                    setViewMode('universe');
                  }}
                >
                  <img src={result.artwork} alt={result.title} />
                  <motion.div className="node-label">{result.title}</motion.div>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Discover / Random Chaos FAB */}
      <motion.button
        className="discover-fab"
        onClick={(e) => {
          e.stopPropagation();
          handleRandomChaos();
        }}
        whileHover={{ scale: 1.1, rotate: 90 }}
        whileTap={{ scale: 0.9 }}
        style={{
          position: 'absolute',
          bottom: '120px',
          right: '30px',
          width: '60px',
          height: '60px',
          borderRadius: '50%',
          background: 'var(--theme-color)',
          color: '#fff',
          border: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 10px 20px rgba(0,0,0,0.4), 0 0 20px rgba(var(--theme-color-rgb), 0.5)',
          zIndex: 200
        }}
      >
        <Plus size={32} />
      </motion.button>

      {/* Secret Dev Panel */}
      {showDevPanel && (
        <div style={{ position: 'absolute', top: '100px', left: '20px', background: 'rgba(0,0,0,0.85)', padding: '20px', zIndex: 1000, borderRadius: '12px', color: '#00ffcc', fontFamily: 'monospace', maxHeight: '400px', overflowY: 'auto', border: '1px solid #00ffcc', minWidth: '300px' }}>
          <h3 style={{ margin: '0 0 10px 0', fontSize: '1rem', borderBottom: '1px solid #00ffcc', paddingBottom: '10px' }}>DEV: Euclidean Distance Log</h3>
          
          <div style={{ marginBottom: '15px' }}>
            <div style={{ fontSize: '0.7rem', opacity: 0.8, marginBottom: '4px' }}>Bidirectional Machine ID (Hex Array):</div>
            <input 
              type="text" 
              value={devInputStr}
              onChange={(e) => {
                const val = e.target.value;
                setDevInputStr(val);
                if (val.length === 36 && val.startsWith('0x')) {
                  try {
                    const decoded = decodeMachineId(val);
                    setCustomDNA((prev: any) => {
                      const next = { ...prev, instruments: decoded.instruments, emotions: decoded.emotions };
                      runSearch(next);
                      return next;
                    });
                  } catch (err) {}
                }
              }}
              style={{ width: '100%', background: '#000', border: '1px solid #00ffcc', color: '#00ffcc', padding: '6px', fontFamily: 'monospace', fontSize: '0.8rem', outline: 'none' }}
            />
          </div>

          <table style={{ width: '100%', textAlign: 'left', fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th style={{ paddingBottom: '10px' }}>Track</th>
                <th style={{ paddingBottom: '10px', textAlign: 'right' }}>Euclidean Dist</th>
              </tr>
            </thead>
            <tbody>
              {devLog.map(log => (
                <tr key={`dev-${log.song.id}`}>
                  <td style={{ padding: '4px 0' }}>{log.song.title}</td>
                  <td style={{ padding: '4px 0', textAlign: 'right' }}>{log.diff.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {devLog.length === 0 && <div style={{ fontSize: '0.8rem', opacity: 0.6, marginTop: '10px' }}>Drag a factor to calculate distance...</div>}
        </div>
      )}
    </motion.div>
  );
};
