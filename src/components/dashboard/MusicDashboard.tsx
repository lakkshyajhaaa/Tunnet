import React, { useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { PlayerControls } from './PlayerControls';
import { motion, AnimatePresence } from 'framer-motion';
import { Outlet } from 'react-router-dom';
import { useThemeContext } from '../../context/ThemeContext';
import { Play, Plus, Heart, ListMusic } from 'lucide-react';
import './MusicDashboard.css';

export const MusicDashboard: React.FC = () => {
  const { toastMessage, contextMenu, setContextMenu, playNextPriority, addToQueue, toggleLike, likedSongs, setActiveSong, playlists, addToPlaylist } = useThemeContext();

  // Close context menu on click anywhere
  useEffect(() => {
    const handleClick = () => setContextMenu(null);
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [setContextMenu]);

  return (
    <div className="dashboard-wrapper" style={{ width: '100%', height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <motion.div 
        className="music-dashboard"
        initial={{ opacity: 0, scale: 0.98, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <Sidebar />
        <div className="dashboard-right">
          {/* The Outlet renders whatever child route is active */}
          <Outlet />
          <PlayerControls />
        </div>

        {/* Global Toast Notification System */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div 
              className="global-toast"
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Global Context Menu System */}
        <AnimatePresence>
          {contextMenu && (
            <motion.div 
              className="global-context-menu"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.1 }}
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
                  <Heart size={14} fill={likedSongs.includes(contextMenu.song.id) ? "var(--theme-color)" : "none"} color={likedSongs.includes(contextMenu.song.id) ? "var(--theme-color)" : "currentColor"} /> 
                  {likedSongs.includes(contextMenu.song.id) ? "Remove from Liked" : "Save to Liked Songs"}
                </button>
                
                {playlists.length > 0 && (
                  <>
                    <div style={{ height: '1px', background: 'rgba(255,255,255,0.05)', margin: '4px 0' }} />
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', padding: '4px 12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Add to Playlist
                    </div>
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

      </motion.div>
    </div>
  );
};
