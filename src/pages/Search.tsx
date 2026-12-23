import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon, Play, Pause, Heart, SlidersHorizontal } from 'lucide-react';
import { useThemeContext } from '../context/ThemeContext';
import type { Song } from '../data/mockData';
import { API_BASE, mapCatalogTrackToSong } from '../utils/catalogMapper';
import './Search.css';

export const Search: React.FC = () => {
  const navigate = useNavigate();
  const { setActiveSong, isPlaying, activeSong, togglePlay, likedSongs, toggleLike, globalTracks } = useThemeContext();

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'all' | 'library' | 'catalog'>('all');
  const [catalogResults, setCatalogResults] = useState<Song[]>(globalTracks);
  const [loading, setLoading] = useState(false);

  const libraryIdSet = React.useMemo(
    () => new Set([...globalTracks.map((s) => s.id), ...likedSongs]),
    [globalTracks, likedSongs]
  );

  const libraryResults = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const seen = new Set<string>();
    return globalTracks.filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      if (!q) return true;
      return s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q);
    });
  }, [globalTracks, query]);

  useEffect(() => {
    if (scope === 'library') {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const q = query.trim();
        const url = q
          ? `${API_BASE}/api/catalog/sample?q=${encodeURIComponent(q)}&limit=48`
          : `${API_BASE}/api/catalog/sample?limit=48`;
        const res = await fetch(url, { signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.tracks)) {
            setCatalogResults(data.tracks.map(mapCatalogTrackToSong));
          }
        }
      } catch {
        // Ignore aborted fetch
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, scope]);

  const results = React.useMemo(() => {
    if (scope === 'library') return libraryResults;
    if (scope === 'catalog') return catalogResults;
    const seen = new Set<string>();
    return [...libraryResults, ...catalogResults].filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [scope, libraryResults, catalogResults]);

  return (
    <div className="sx-page">
      <header className="sx-header">
        <div>
          <h1>Search Catalog</h1>
          <p>Browse and search across 114,000 real tracks.</p>
        </div>

        <div className="sx-bar">
          <SearchIcon size={18} className="sx-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by song title or artist..."
          />
          {query && (
            <button className="sx-clear" onClick={() => setQuery('')}>
              Clear
            </button>
          )}
        </div>
      </header>

      <div className="sx-meta-row">
        <span>
          {loading
            ? 'Searching...'
            : scope === 'library'
            ? `${results.length} in your library`
            : `${results.length} tracks`}
        </span>
        <div className="source-tabs" role="tablist">
          <button className={scope === 'all' ? 'active' : ''} onClick={() => setScope('all')}>
            All
          </button>
          <button className={scope === 'library' ? 'active' : ''} onClick={() => setScope('library')}>
            Your library
          </button>
          <button className={scope === 'catalog' ? 'active' : ''} onClick={() => setScope('catalog')}>
            Catalog
          </button>
        </div>
      </div>

      {results.length === 0 && !loading ? (
        <div className="sx-empty">
          <SearchIcon size={36} />
          <h3>No matching tracks</h3>
          <p>Try a different song title or artist name.</p>
        </div>
      ) : (
        <div className="sx-grid">
          {results.map((song) => {
            const isCurrent = activeSong?.id === song.id;
            const isLiked = likedSongs.includes(song.id);
            return (
              <div
                key={song.id}
                className={`sx-card ${isCurrent ? 'is-current' : ''}`}
                onClick={() => (isCurrent ? togglePlay() : setActiveSong(song))}
              >
                <div className="sx-art-wrap">
                  <img src={song.artwork} alt={song.title} />
                  <button
                    className="sx-play"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isCurrent) togglePlay();
                      else setActiveSong(song);
                    }}
                  >
                    {isCurrent && isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                  </button>
                </div>

                <div className="sx-info">
                  <div className="match-title-row">
                    <span className="sx-title">{song.title}</span>
                    {libraryIdSet.has(song.id) && <span className="in-lib-badge">In library</span>}
                  </div>
                  <span className="sx-artist">{song.artist}</span>
                </div>

                <div className="sx-actions">
                  <button
                    className={`sx-icon-btn ${isLiked ? 'liked' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleLike(song.id);
                    }}
                    title="Save song"
                  >
                    <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    className="sx-use-btn"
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
