import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import './Observatory.css';

export const Observatory: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="page-container observatory-page">
      <div className="hero-content">
        <h1 className="hero-title">
          Discover music through connections, <br/>
          <span style={{ color: 'var(--theme-color)' }}>not categories.</span>
        </h1>
        <p className="hero-subtitle">
          Every song is a star. Every taste is a universe.
        </p>
        
        <button className="primary-cta glass-panel" onClick={() => navigate('/universe')}>
          <Sparkles size={20} />
          <span>Explore Universe</span>
        </button>
      </div>

      <div className="ambient-particles">
        {/* Simple CSS particles can be added here or in the background */}
      </div>
    </div>
  );
};
