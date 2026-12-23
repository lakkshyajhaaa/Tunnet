import React from 'react';
import { SlidersHorizontal, Search, Heart, Disc3, Music2, X } from 'lucide-react';
import { NavLink, Link } from 'react-router-dom';
import { useThemeContext } from '../../context/ThemeContext';
import './Sidebar.css';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const { activeSong, setActiveSong, setContextMenu, globalTracks, likedSongs } = useThemeContext();

  const recentMatches = (
    activeSong && Array.isArray(activeSong.similarity)
      ? activeSong.similarity.slice(0, 12).map(sim => globalTracks.find(s => s.id === sim.id)!).filter(Boolean)
      : globalTracks.slice(0, 12)
  );

  return (
    <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
      <div className="sidebar-top">
        <div className="sidebar-brand-row">
          <Link to="/" className="sidebar-brand" title="Back to home" onClick={onClose}>
            <Disc3 size={19} strokeWidth={1.75} className="brand-icon" />
            <span className="brand-name">Tunnet</span>
          </Link>
          {onClose && (
            <button
              type="button"
              className="sidebar-close-btn"
              aria-label="Close navigation menu"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <nav className="nav-menu">
          <NavLink to="/dashboard" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onClose}>
            <SlidersHorizontal size={17} />
            <span>Discover</span>
          </NavLink>
          <NavLink to="/dashboard/search" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onClose}>
            <Search size={17} />
            <span>Search</span>
          </NavLink>
          <NavLink to="/dashboard/liked" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onClose}>
            <Heart
              size={17}
              fill={likedSongs.length > 0 ? 'var(--theme-color)' : 'none'}
              color={likedSongs.length > 0 ? 'var(--theme-color)' : 'currentColor'}
            />
            <span>Library</span>
            {likedSongs.length > 0 && (
              <span className="nav-badge">{likedSongs.length}</span>
            )}
          </NavLink>
          <NavLink to="/dashboard/profile" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onClose}>
            <Music2 size={17} />
            <span>Connect Spotify</span>
          </NavLink>
        </nav>
      </div>

      <div className="sidebar-playlist">
        <div className="playlist-header">Quick Picks</div>
        <div className="playlist-scroll">
          {recentMatches.map((song) => (
            <button
              key={song.id}
              className={`quick-track ${activeSong?.id === song.id ? 'is-active' : ''}`}
              onClick={() => setActiveSong(song)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setContextMenu({ x: e.clientX, y: e.clientY, song });
              }}
            >
              <img src={song.artwork} alt={song.title} />
              <div className="quick-track-meta">
                <span className="quick-track-title">{song.title}</span>
                <span className="quick-track-artist">{song.artist}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
};
