import React, { useEffect, useState } from 'react';
import { Sidebar } from './Sidebar';
import { PlayerControls } from './PlayerControls';
import { motion, AnimatePresence } from 'framer-motion';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useThemeContext } from '../../context/ThemeContext';
import { Play, Plus, Heart, ListMusic, Menu, X, Disc3 } from 'lucide-react';
import './MusicDashboard.css';

export const MusicDashboard: React.FC = () => {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { toastMessage, contextMenu, setContextMenu, playNextPriority, addToQueue, toggleLike, likedSongs, setActiveSong, playlists, addToPlaylist } = useThemeContext();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClick = () => setContextMenu(null);
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [setContextMenu]);

  return (
    <div className="dashboard-wrapper">
      <div className="music-dashboard">
        <header className="mobile-topbar">
          <Link to="/" className="mobile-brand" aria-label="Tunnet home">
            <Disc3 size={18} strokeWidth={1.75} className="brand-icon" />
            <span className="brand-name">Tunnet</span>
          </Link>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </header>

        <div className="dashboard-body">
          {sidebarOpen && (
            <div
              className="sidebar-backdrop"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
          )}
          <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
          <main className="dashboard-right">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <footer className="dashboard-player-dock">
          <PlayerControls />
        </footer>

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              className="global-toast"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {contextMenu && (
            <motion.div
              className="global-context-menu"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.12 }}
              style={{ top: contextMenu.y, left: contextMenu.x }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="context-menu-header">
                <img src={contextMenu.song.artwork} alt="" />
                <div className="context-menu-title">
                  <div className="cm-title">{contextMenu.song.title}</div>
                  <div className="cm-artist">{contextMenu.song.artist}</div>
                </div>
              </div>
              <div className="context-menu-options">
                <button onClick={() => { setActiveSong(contextMenu.song); setContextMenu(null); }}>
                  <Play size={14} /> Play Now
                </button>
                <button onClick={() => { playNextPriority(contextMenu.song); setContextMenu(null); }}>
                  <Plus size={14} /> Play Next
                </button>
                <button onClick={() => { addToQueue(contextMenu.song); setContextMenu(null); }}>
                  <ListMusic size={14} /> Add to Queue
                </button>
                <button onClick={() => { toggleLike(contextMenu.song.id); setContextMenu(null); }}>
                  <Heart size={14} fill={likedSongs.includes(contextMenu.song.id) ? 'var(--theme-color)' : 'none'} color={likedSongs.includes(contextMenu.song.id) ? 'var(--theme-color)' : 'currentColor'} />
                  {likedSongs.includes(contextMenu.song.id) ? 'Remove from Liked' : 'Save to Liked Songs'}
                </button>
                {playlists.length > 0 && (
                  <>
                    <div className="cm-divider" />
                    <div className="cm-section-label">Add to Playlist</div>
                    {playlists.map(p => (
                      <button key={p.id} onClick={() => { addToPlaylist(p.id, contextMenu.song.id); setContextMenu(null); }}>
                        <ListMusic size={14} /> {p.name}
                      </button>
                    ))}
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
