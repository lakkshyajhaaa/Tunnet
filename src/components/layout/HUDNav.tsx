import React from 'react';
import { NavLink } from 'react-router-dom';
import { Compass, Sparkles, Search, User } from 'lucide-react';
import { motion } from 'framer-motion';
import './HUDNav.css';

export const HUDNav: React.FC = () => {
  return (
    <motion.nav 
      className="hud-nav glass-panel"
      initial={{ y: -50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
    >
      <div className="nav-brand">
        <span className="retro-display brand-text">TUNNET</span>
      </div>
      <div className="nav-links">
        <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Compass size={18} />
          <span>OBSERVATORY</span>
        </NavLink>
        <NavLink to="/universe" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Sparkles size={18} />
          <span>UNIVERSE</span>
        </NavLink>
        <NavLink to="/search" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Search size={18} />
          <span>SEARCH</span>
        </NavLink>
        <NavLink to="/profile" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <User size={18} />
          <span>PROFILE</span>
        </NavLink>
      </div>
    </motion.nav>
  );
};
