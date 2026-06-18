import React from 'react';
import { Fingerprint, Music, Info, History } from 'lucide-react';
import { initiateSpotifyLogin, getSpotifyToken, logoutSpotify } from '../services/SpotifyAuth';
import { SpotifyIngestion } from '../components/dashboard/SpotifyIngestion';
import { motion } from 'framer-motion';
import './Profile.css';

export const Profile: React.FC = () => {
  const [tuneDna, setTuneDna] = React.useState<any>(null);

  const renderEvolution = () => {
    if (!tuneDna?.evolution_analysis) return null;
    
    const ev = tuneDna.evolution_analysis;
    const stats = ["emotionality", "energy_preference", "lyrical_depth"];
    const labels = ["Emotional Depth", "Energy & Hype", "Lyrical Complexity"];
    
    return (
      <div className="glass-panel" style={{ marginTop: '2rem' }}>
        <h3 className="text-gradient-green" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <History size={24} /> Taste Evolution Timeline
        </h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
          How your musical DNA has shifted over the years.
        </p>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {stats.map((stat, idx) => (
            <div key={idx} style={{ background: 'rgba(255,255,255,0.03)', padding: '1.5rem', borderRadius: '16px' }}>
              <div style={{ marginBottom: '1rem', fontWeight: '600', color: '#fff' }}>{labels[idx]}</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
                <div style={{ position: 'absolute', top: '50%', left: '40px', right: '40px', height: '2px', background: 'rgba(255,255,255,0.1)', zIndex: 0 }}></div>
                
                <div style={{ zIndex: 1, textAlign: 'center', background: 'var(--bg-dark)', padding: '5px 15px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Long Term</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#1DB954' }}>{ev.long_term?.[stat] || 50}</div>
                </div>
                
                <div style={{ zIndex: 1, textAlign: 'center', background: 'var(--bg-dark)', padding: '5px 15px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Medium Term</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#f39c12' }}>{ev.medium_term?.[stat] || 50}</div>
                </div>
                
                <div style={{ zIndex: 1, textAlign: 'center', background: 'var(--bg-dark)', padding: '5px 15px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Current Self</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#00d2ff' }}>{ev.short_term?.[stat] || 50}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderDashboard = () => {
    if (!tuneDna) return null;
    
    const genome = tuneDna.listener_genome;
    
    return (
      <div className="dashboard-grid" style={{ display: 'block' }}>
        
        {/* HERO SECTION: ARCHETYPE */}
        <motion.div 
          className="glass-panel"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          style={{ textAlign: 'center', padding: '4rem 2rem', background: 'linear-gradient(145deg, rgba(30,30,35,0.9), rgba(15,15,20,0.95))' }}
        >
          <div style={{ color: 'var(--text-muted)', letterSpacing: '2px', textTransform: 'uppercase', fontSize: '0.9rem', marginBottom: '1rem' }}>
            Your Musical Archetype
          </div>
          <h1 className="text-gradient-blue" style={{ fontSize: '4rem', margin: '0 0 1rem 0', textShadow: '0 0 30px rgba(0, 210, 255, 0.3)' }}>
            {tuneDna.archetype}
          </h1>
          <div style={{ fontSize: '1.2rem', color: 'var(--text-secondary)' }}>
            Primary Pattern: <span style={{ color: '#fff', fontWeight: 'bold' }}>{tuneDna.primary_pattern}</span>
          </div>
        </motion.div>

        {/* LISTENER GENOME */}
        <motion.div 
          className="glass-panel"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          style={{ marginTop: '2rem' }}
        >
          <h3 className="text-gradient-pink" style={{ marginBottom: '2rem', fontSize: '1.5rem' }}>The Listener Genome</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
            {Object.keys(genome).map((key, i) => (
              <div key={i} style={{ background: 'rgba(255,255,255,0.03)', padding: '1.5rem', borderRadius: '16px', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <span style={{ textTransform: 'capitalize', fontWeight: '600', color: 'var(--text-secondary)' }}>
                    {key.replace('_', ' ')}
                  </span>
                  <span style={{ color: '#fff', fontWeight: 'bold', fontSize: '1.2rem' }}>{genome[key]}</span>
                </div>
                <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden' }}>
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${genome[key]}%` }}
                    transition={{ duration: 1, delay: 0.5 + (i * 0.1) }}
                    style={{ height: '100%', background: 'linear-gradient(90deg, #ff00cc, #3333ff)', borderRadius: '4px' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* EVOLUTION TIMELINE */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          {renderEvolution()}
          
          {tuneDna.evolution_insight && (
            <div style={{ marginTop: '1.5rem', padding: '1.5rem', background: 'rgba(255,255,255,0.02)', borderLeft: '4px solid var(--theme-color)', borderRadius: '0 12px 12px 0' }}>
              <h4 style={{ color: 'var(--theme-color)', marginBottom: '0.5rem', fontSize: '1.1rem' }}>Psychological Shift Insight</h4>
              <p style={{ color: 'var(--text-secondary)', lineHeight: '1.6', fontSize: '0.95rem' }}>
                {tuneDna.evolution_insight}
              </p>
            </div>
          )}
        </motion.div>

        {/* WHY YOU LISTEN (Recommendations) */}
        {tuneDna.recommendations && tuneDna.recommendations.length > 0 && (
          <motion.div 
            className="glass-panel"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            style={{ marginTop: '2rem' }}
          >
            <h3 className="text-gradient-orange" style={{ marginBottom: '1rem', fontSize: '1.5rem' }}>Why You Listen (Evidence)</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
              These tracks support your Listener Genome and match your psychological profile perfectly.
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {tuneDna.recommendations.map((rec: any, idx: number) => (
                <div key={idx} className="track-card" style={{ display: 'flex', gap: '1.5rem', background: 'rgba(255,255,255,0.03)', padding: '1.5rem', borderRadius: '16px', alignItems: 'center' }}>
                  {rec.artwork && <img src={rec.artwork} alt="Artwork" style={{ width: '100px', height: '100px', borderRadius: '12px', boxShadow: '0 8px 16px rgba(0,0,0,0.3)' }} />}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '1.3rem', fontWeight: 'bold', color: '#fff', marginBottom: '0.2rem' }}>{rec.name}</div>
                    <div style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{rec.artist}</div>
                    
                    <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid #1DB954' }}>
                      <div style={{ fontSize: '0.9rem', color: '#1DB954', fontWeight: 'bold', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Info size={16} /> EVIDENCE
                      </div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.5' }}>
                        {rec.match_reason}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'center', padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Match</div>
                    <div className="text-gradient-green" style={{ fontSize: '2rem', fontWeight: 'bold' }}>{rec.similarity}%</div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    );
  };

  const handleLogin = () => {
    initiateSpotifyLogin();
  };
  
  const handleLogout = () => {
    logoutSpotify();
    window.location.reload();
  };

  const token = getSpotifyToken();

  return (
    <div className="profile-container page-container fade-in">
      <div className="profile-header glass-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <div className="avatar-placeholder" style={{ 
            width: 60, height: 60, borderRadius: '50%', 
            background: 'linear-gradient(135deg, #1DB954, #1ed760)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 20px rgba(29, 185, 84, 0.4)'
          }}>
            <Fingerprint size={32} color="white" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '2rem' }}>Listener Profile</h1>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>Advanced Music Psychology Engine</p>
          </div>
        </div>
        
        {token ? (
          <button onClick={handleLogout} className="btn-secondary">Disconnect Spotify</button>
        ) : (
          <button onClick={handleLogin} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Music size={18} /> Connect Spotify
          </button>
        )}
      </div>

      <div className="profile-content">
        {!token ? (
          <div className="login-prompt glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
            <Fingerprint size={64} style={{ opacity: 0.5, marginBottom: '1.5rem', color: '#1DB954' }} />
            <h2 style={{ marginBottom: '1rem' }}>Unlock Your Listener Genome</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '500px', margin: '0 auto 2rem auto', lineHeight: '1.6' }}>
              Connect your Spotify account to discover your unique Musical Archetype and deeply understand the psychology behind why you listen.
            </p>
            <button onClick={handleLogin} className="btn-primary" style={{ fontSize: '1.1rem', padding: '0.8rem 2rem' }}>
              Connect with Spotify
            </button>
          </div>
        ) : !tuneDna ? (
          <SpotifyIngestion onComplete={(data) => setTuneDna(data)} />
        ) : (
          renderDashboard()
        )}
      </div>
    </div>
  );
};
