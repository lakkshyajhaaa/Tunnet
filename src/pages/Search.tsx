import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search as SearchIcon, Play, MoreHorizontal, SlidersHorizontal } from 'lucide-react';
import { useThemeContext } from '../context/ThemeContext';
import './Search.css';

export const Search: React.FC = () => {
  const { setActiveSong, setContextMenu, isPlaying, activeSong, globalTracks } = useThemeContext();
  
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  
  // DNA Filters
  const [energyRange, setEnergyRange] = useState<[number, number]>([0, 100]);
  const [danceRange, setDanceRange] = useState<[number, number]>([0, 100]);
  const [tempoRange, setTempoRange] = useState<[number, number]>([0, 100]);

  const filteredResults = useMemo(() => {
    return globalTracks.filter(song => {
      // Text Match
      const searchLower = query.toLowerCase();
      const textMatch = !query || 
        song.title.toLowerCase().includes(searchLower) || 
        song.artist.toLowerCase().includes(searchLower);
      
      if (!textMatch) return false;

      // DNA Match
      const dna = song.tuneDNA;
      const energyMatch = dna.energy >= energyRange[0] && dna.energy <= energyRange[1];
      const danceMatch = dna.danceability >= danceRange[0] && dna.danceability <= danceRange[1];
      const tempoMatch = dna.tempo >= tempoRange[0] && dna.tempo <= tempoRange[1];

      return energyMatch && danceMatch && tempoMatch;
    });
  }, [query, energyRange, danceRange, tempoRange]);

  return (
    <motion.div 
      className="search-container"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <div className="search-header">
        <div className="search-input-wrapper">
          <SearchIcon className="search-icon" size={24} />
          <input 
            type="text" 
            className="search-input" 
            placeholder="Search universe by title or artist..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button 
            className={`filter-toggle-btn ${showFilters ? 'active' : ''}`}
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal size={20} />
          </button>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div 
              className="dna-filters"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              <div className="filter-group">
                <label>Energy: {energyRange[0]} - {energyRange[1]}</label>
                <div className="range-slider-wrapper">
                  <input type="range" min="0" max="100" value={energyRange[0]} onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setEnergyRange([Math.min(val, energyRange[1]), energyRange[1]]);
                  }} />
                  <input type="range" min="0" max="100" value={energyRange[1]} onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setEnergyRange([energyRange[0], Math.max(val, energyRange[0])]);
                  }} />
                </div>
              </div>
              <div className="filter-group">
                <label>Danceability: {danceRange[0]} - {danceRange[1]}</label>
                <div className="range-slider-wrapper">
                  <input type="range" min="0" max="100" value={danceRange[0]} onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setDanceRange([Math.min(val, danceRange[1]), danceRange[1]]);
                  }} />
                  <input type="range" min="0" max="100" value={danceRange[1]} onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setDanceRange([danceRange[0], Math.max(val, danceRange[0])]);
                  }} />
                </div>
              </div>
              <div className="filter-group">
                <label>Tempo (BPM proxy): {tempoRange[0]} - {tempoRange[1]}</label>
                <div className="range-slider-wrapper">
                  <input type="range" min="0" max="100" value={tempoRange[0]} onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setTempoRange([Math.min(val, tempoRange[1]), tempoRange[1]]);
                  }} />
                  <input type="range" min="0" max="100" value={tempoRange[1]} onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setTempoRange([tempoRange[0], Math.max(val, tempoRange[0])]);
                  }} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="search-results-stats">
        {filteredResults.length} {filteredResults.length === 1 ? 'match' : 'matches'} found
      </div>

      {filteredResults.length === 0 ? (
        <div className="search-empty-state">
          <SearchIcon size={48} className="empty-icon" />
          <h2>No matches found in this universe</h2>
          <p>Try broadening your text query or loosening your DNA filters.</p>
        </div>
      ) : (
        <div className="search-grid">
          {filteredResults.map(song => (
            <div 
              key={song.id} 
              className="search-track"
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setContextMenu({ x: e.clientX, y: e.clientY, song });
              }}
              onDoubleClick={() => setActiveSong(song)}
            >
              <div className="search-art-wrapper">
                <img 
                  src={song.artwork || 'https://via.placeholder.com/150'} 
                  alt={song.title} 
                  className="search-art"
                  onError={(e) => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/150'; }}
                />
                <div className="search-overlay" onClick={() => setActiveSong(song)}>
                  <Play size={24} fill="currentColor" />
                </div>
                {isPlaying && activeSong?.id === song.id && (
                  <div className="search-playing-indicator">
                    <div className="eq-bar"></div>
                    <div className="eq-bar"></div>
                    <div className="eq-bar"></div>
                  </div>
                )}
              </div>
              <div className="search-info">
                <div className="search-title">{song.title}</div>
                <div className="search-artist">{song.artist}</div>
              </div>
              <button 
                className="search-more-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setContextMenu({ x: e.clientX, y: e.clientY, song });
                }}
              >
                <MoreHorizontal size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};
