import React from 'react';
import { MoreHorizontal, Telescope, Compass, Search, User, LayoutGrid, Heart } from 'lucide-react';
import { motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';
import { useThemeContext } from '../../context/ThemeContext';
import './Sidebar.css';

const containerVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: { opacity: 1, x: 0 }
};

// Custom wrapper to forward ref from framer-motion to react-router NavLink
const MotionNavLink = motion(NavLink);

export const Sidebar: React.FC = () => {
  const { activeSong, setActiveSong, setContextMenu, globalTracks, likedSongs } = useThemeContext();

  return (
    <motion.aside 
      className="sidebar"
      initial={{ opacity: 0, x: -50 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 25 }}
    >
      <div className="sidebar-top">
        <button className="more-btn">
          <MoreHorizontal size={20} />
        </button>
        
        <div className="sidebar-nav">
          <span className="nav-label">YOUR UNIVERSE</span>
          <motion.nav 
            className="nav-menu"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
          <MotionNavLink to="/dashboard" end className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`} variants={itemVariants} whileHover={{ x: 5, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}>
              <Telescope size={18} strokeWidth={1.5} />
              <span>Observatory</span>
          </MotionNavLink>
          <MotionNavLink 
              to="/dashboard/explorer" 
              className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`} 
              variants={itemVariants} 
              whileHover={{ x: 5, backgroundColor: 'rgba(255, 255, 255, 0.05)' }}
            >
              <Compass size={18} strokeWidth={1.5} />
              <span>Orbit Explorer</span>
          </MotionNavLink>
          <MotionNavLink to="/dashboard/search" className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`} variants={itemVariants} whileHover={{ x: 5, backgroundColor: 'rgba(255, 255, 255, 0.05)' }}>
              <Search size={18} strokeWidth={1.5} />
              <span>Search</span>
          </MotionNavLink>
          <MotionNavLink to="/dashboard/profile" className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`} variants={itemVariants} whileHover={{ x: 5, backgroundColor: 'rgba(255, 255, 255, 0.05)' }}>
              <User size={18} strokeWidth={1.5} />
              <span>Profile</span>
          </MotionNavLink>
          <MotionNavLink to="/dashboard/liked" className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`} variants={itemVariants} whileHover={{ x: 5, backgroundColor: 'rgba(255, 255, 255, 0.05)' }}>
              <Heart size={18} strokeWidth={1.5} fill={likedSongs.length > 0 ? "var(--theme-color)" : "none"} color={likedSongs.length > 0 ? "var(--theme-color)" : "currentColor"} />
              <span>Liked Songs</span>
            {likedSongs.length > 0 && (
              <span style={{ marginLeft: 'auto', fontSize: '0.75rem', background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '10px' }}>
                {likedSongs.length}
              </span>
            )}
          </MotionNavLink>
        </motion.nav>
        </div>
      </div>

      <motion.div 
        className="sidebar-playlist"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
      >
        <div className="playlist-header">
          <LayoutGrid size={16} strokeWidth={1.5} />
          <span>TuneDNA Matches</span>
        </div>
        
        <div className="playlist-scroll">
          <div className="playlist-track">
            {(activeSong && Array.isArray(activeSong.similarity)
              ? activeSong.similarity.slice(0, 20).map(sim => globalTracks.find(s => s.id === sim.id)!).filter(Boolean)
              : globalTracks.slice(0, 20)
            ).map((song) => (
              <motion.img 
                key={song.id}
                whileHover={{ scale: 1.05 }} 
                src={song.artwork} 
                alt={song.title} 
                className={`playlist-img ${activeSong?.id === song.id ? 'active-img' : ''}`}
                onClick={() => setActiveSong(song)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setContextMenu({ x: e.clientX, y: e.clientY, song });
                }}
                style={{
                  border: activeSong?.id === song.id ? `2px solid ${song.color}` : '1px solid transparent',
                  boxShadow: activeSong?.id === song.id ? `0 0 20px rgba(var(--theme-color-rgb), 0.5)` : 'none'
                }}
              />
            ))}
          </div>
        </div>
      </motion.div>
    </motion.aside>
  );
};
