import React from 'react';
import { motion } from 'framer-motion';
import { Fingerprint, Music, Orbit, Brain, Sparkles, Activity, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { initiateSpotifyLogin, getSpotifyToken } from '../services/SpotifyAuth';
import { useThemeContext } from '../context/ThemeContext';
import { HeroUniverse } from '../components/HeroUniverse';
import './LandingPage.css';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const token = getSpotifyToken();
  const { loadDemoData } = useThemeContext();

  const handleDemo = () => {
    localStorage.setItem('tunnet_demo', 'true');
    loadDemoData();
    navigate('/dashboard');
  };

  const handleCTA = () => {
    if (token) {
      navigate('/dashboard');
    } else {
      initiateSpotifyLogin();
    }
  };

  return (
    <div className="saas-landing fade-in">
      
      {/* NAVIGATION */}
      <nav className="saas-nav">
        <div className="nav-brand">
          <Fingerprint size={24} color="#1DB954" />
          Tunnet
        </div>
        <div className="nav-links">
          <a href="#features" className="nav-link">Features</a>
          <a href="#how-it-works" className="nav-link">How it Works</a>
          <a href="#engine" className="nav-link">DSP Engine</a>
        </div>
        <button className="nav-cta" onClick={handleCTA}>
          {token ? 'Dashboard' : 'Log in'}
        </button>
      </nav>

      {/* HERO SECTION */}
      <section className="saas-hero">
        <HeroUniverse />
        <motion.div 
          className="hero-content"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <div className="hero-badge">
            <Sparkles size={16} /> Now with True ML Clustering
          </div>
          
          <h1 className="hero-title">
            The Psychological Architecture of <span>Your Music</span>
          </h1>
          
          <p className="hero-subtitle">
            Tunnet bypasses generic genres. We computationally extract the TuneDNA of your Spotify library and map your listener genome in a traversable 3D universe.
          </p>
          
          <div className="hero-actions">
            <button className="btn-primary-large" onClick={handleCTA}>
              <Music size={20} />
              {token ? 'Go to Dashboard' : 'Connect with Spotify'}
            </button>
            <button className="btn-secondary-large" onClick={handleDemo}>
              View Live Demo
            </button>
          </div>
        </motion.div>

        {/* MOCKUP PREVIEW */}
        <motion.div 
          className="hero-mockup-container"
          initial={{ opacity: 0, y: 100, rotateX: 20 }}
          animate={{ opacity: 1, y: 0, rotateX: 5 }}
          transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
        >
          <div className="hero-mockup">
            <div style={{ padding: '2rem', width: '250px', borderRight: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ height: '20px', width: '100px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', marginBottom: '2rem' }}></div>
              <div style={{ height: '12px', width: '80%', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', marginBottom: '1rem' }}></div>
              <div style={{ height: '12px', width: '60%', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', marginBottom: '1rem' }}></div>
              <div style={{ height: '12px', width: '70%', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', marginBottom: '1rem' }}></div>
            </div>
            <div style={{ flex: 1, background: 'radial-gradient(circle at 50% 50%, rgba(99,102,241,0.1) 0%, transparent 70%)', position: 'relative' }}>
               <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '100px', height: '100px', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '50%' }}></div>
               <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '200px', height: '200px', border: '1px dashed rgba(255,255,255,0.1)', borderRadius: '50%' }}></div>
               <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '30px', height: '30px', background: '#1DB954', borderRadius: '50%', boxShadow: '0 0 20px #1DB954' }}></div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* TRUSTED BY (Spotify API) */}
      <section className="trusted-by">
        <h3 className="trusted-title">Powered By Industry Standard Data</h3>
        <div className="logo-grid">
          <span><Music size={24}/> Spotify Web API</span>
          <span><Activity size={24}/> Python DSP Engine</span>
          <span><Brain size={24}/> SciKit-Learn ML</span>
        </div>
      </section>

      {/* FEATURES */}
      <motion.section 
        id="features" 
        className="saas-features"
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true,  }}
        transition={{ duration: 0.6 }}
      >
        <div className="section-header">
          <span className="section-tag">Features</span>
          <h2 className="section-title">A New Dimension of Listening</h2>
          <p style={{ color: '#a0a0b0', fontSize: '1.2rem', maxWidth: '600px', margin: '0 auto' }}>
            We extract the raw audio vectors from your favorite tracks to build an unprecedented psychological profile of your music taste.
          </p>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon-wrapper">
              <Orbit size={24} />
            </div>
            <h3>3D Graph Traversal</h3>
            <p>
              Navigate your music library in a physical 3D space. See exactly how songs group together geographically based on their acoustic similarity.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-wrapper" style={{ color: '#1DB954', background: 'rgba(29, 185, 84, 0.1)' }}>
              <Brain size={24} />
            </div>
            <h3>K-Means Machine Learning</h3>
            <p>
              Your tracks are passed through a True ML model, plotting them across 5 dimensions (Energy, Valence, Danceability, Acousticness, Instrumentalness).
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-wrapper" style={{ color: '#ec4899', background: 'rgba(236, 72, 153, 0.1)' }}>
              <Fingerprint size={24} />
            </div>
            <h3>The Listener Genome</h3>
            <p>
              We compile your unique auditory footprint. Are you a "Melancholic Wanderer" or a "High Energy Junkie"? Tunnet has the math to prove it.
            </p>
          </div>
        </div>
      </motion.section>

      {/* HOW IT WORKS */}
      <motion.section 
        id="how-it-works" 
        className="saas-how-it-works"
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true,  }}
        transition={{ duration: 0.6 }}
      >
        <div className="section-header">
          <span className="section-tag">Pipeline</span>
          <h2 className="section-title">From Library to Universe</h2>
          <p style={{ color: '#a0a0b0', fontSize: '1.2rem', maxWidth: '600px', margin: '0 auto' }}>
            Three simple steps to transform your flat Spotify playlists into a traversable galaxy.
          </p>
        </div>

        <div className="steps-container">
          <div className="step-item">
            <div className="step-number">01</div>
            <div className="step-content">
              <h3>Authenticate Securely</h3>
              <p>Sign in with Spotify. We securely fetch your top tracks and library data without writing or modifying anything.</p>
            </div>
          </div>
          <div className="step-item">
            <div className="step-number">02</div>
            <div className="step-content">
              <h3>DSP Extraction</h3>
              <p>Our engine queries Spotify's raw Audio Features API, extracting valence, tempo, acousticness, and energy vectors.</p>
            </div>
          </div>
          <div className="step-item">
            <div className="step-number">03</div>
            <div className="step-content">
              <h3>Clustering & Projection</h3>
              <p>The ML model clusters similar tracks and projects them into a 3D coordinate system for you to explore.</p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* DSP ENGINE */}
      <motion.section 
        id="engine" 
        className="saas-engine"
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true,  }}
        transition={{ duration: 0.6 }}
      >
        <div className="engine-grid">
          <div className="engine-text">
            <span className="section-tag">Under the Hood</span>
            <h2 className="section-title" style={{ textAlign: 'left' }}>The DSP Engine</h2>
            <p>
              Tunnet relies on an advanced Digital Signal Processing (DSP) and Machine Learning architecture. We don't just look at genres; we analyze the mathematical waveform characteristics of your music.
            </p>
            <ul className="engine-list">
              <li><Activity size={18} color="#1DB954"/> <strong>K-Means Clustering:</strong> Groups tracks into psychological cohorts.</li>
              <li><Brain size={18} color="#1DB954"/> <strong>PCA Dimensionality Reduction:</strong> Compresses 13 audio dimensions into a 3D coordinate.</li>
              <li><Orbit size={18} color="#1DB954"/> <strong>WebGL Rendering:</strong> Uses Three.js for seamless 60FPS 3D traversal.</li>
            </ul>
          </div>
          <div className="engine-visual">
            <div className="code-window">
              <div className="code-header">
                <div className="mac-btns"><span></span><span></span><span></span></div>
                <div className="code-title">backend/cluster.py</div>
              </div>
              <pre>
<code>
<span className="kw">from</span> sklearn.cluster <span className="kw">import</span> KMeans
<span className="kw">from</span> sklearn.decomposition <span className="kw">import</span> PCA
<span className="kw">import</span> numpy <span className="kw">as</span> np

<span className="kw">def</span> <span className="fn">build_universe</span>(tracks):
    <span className="comment"># Extract audio features</span>
    vectors = extract_audio_vectors(tracks)
    
    <span className="comment"># 5-Dimensional K-Means</span>
    kmeans = KMeans(n_clusters=<span className="num">8</span>, random_state=<span className="num">42</span>)
    clusters = kmeans.fit_predict(vectors)
    
    <span className="comment"># Reduce to 3D Space for UI</span>
    pca = PCA(n_components=<span className="num">3</span>)
    coords = pca.fit_transform(vectors)
    
    <span className="kw">return</span> map_to_graph(tracks, clusters, coords)
</code>
              </pre>
            </div>
          </div>
        </div>
      </motion.section>

      {/* BOTTOM CTA */}
      <motion.section 
        className="saas-cta-footer"
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true,  }}
        transition={{ duration: 0.6 }}
      >
        <div className="saas-footer-content">
          <h2>Ready to map your mind?</h2>
          <p>Connect your Spotify account in seconds. We only read your public playlists and top tracks.</p>
          <button className="btn-primary-large" onClick={handleCTA}>
            {token ? 'Return to Dashboard' : 'Start Your Analysis'} <ArrowRight size={20} />
          </button>
          
          <div style={{ marginTop: '4rem', fontSize: '0.85rem', color: 'rgba(255,255,255,0.4)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ color: 'rgba(255,255,255,0.6)', letterSpacing: '0.05em', textTransform: 'uppercase', fontSize: '0.75rem', fontWeight: 600 }}>
              Crafted with intention by Lakks
            </p>
            <p>Tunnet is an independent project and is not affiliated with, endorsed by, or certified by Spotify AB.</p>
          </div>
        </div>
      </motion.section>

    </div>
  );
};
