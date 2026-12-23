import React, { useEffect, useRef } from 'react';
import { ArrowRight, ChevronRight, Globe, Music2, Search } from 'lucide-react';
import { animate, stagger } from 'animejs';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useNavigate } from 'react-router-dom';
import { initiateSpotifyLogin, getSpotifyToken } from '../services/SpotifyAuth';
import { useThemeContext } from '../context/ThemeContext';
import './LandingPage.css';

gsap.registerPlugin(ScrollTrigger);

const GithubIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
  </svg>
);

const LinkedinIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124ZM7.119 20.452H3.555V9h3.564v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
  </svg>
);

const LINKS = {
  github: 'https://github.com/lakkshyajhaaa/Tunnet',
  linkedin: 'https://www.linkedin.com/in/lakkshyajha/',
  portfolio: 'https://lakkshyajha.me',
};

const WORDMARK_LETTERS = ['T', 'U', 'N', 'N', 'E', 'T'];

// 49 symmetric harmonic bars shaped in a calm acoustic envelope
const WAVE_BARS = Array.from({ length: 49 }, (_, i) => {
  const dist = Math.abs(i - 24) / 24;
  const envelope = Math.pow(Math.cos(dist * Math.PI * 0.5), 1.6);
  const harmonic = 0.55 + 0.45 * Math.sin(i * 0.85) ** 2;
  return {
    id: i,
    height: Math.round(14 + envelope * harmonic * 148),
    isCenter: Math.abs(i - 24) <= 6,
    opacity: Number((0.16 + envelope * 0.84).toFixed(2)),
  };
});

const METRICS = [
  { value: '114,000', label: 'Tracks indexed' },
  { value: '~55 ms', label: 'Avg response' },
  { value: '98.5%', label: 'Recall@10' },
  { value: '4.0×', label: 'int8 compression' },
  { value: '234 KB', label: 'Gzipped bundle' },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const token = getSpotifyToken();
  const { loadDemoData } = useThemeContext();
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;

    animate(root.querySelectorAll('.sw-letter'), {
      opacity: [0, 1],
      translateY: [28, 0],
      duration: 760,
      delay: stagger(55, { start: 80 }),
      ease: 'out(4)',
    });

    animate(root.querySelectorAll('.sw-hero-fade'), {
      opacity: [0, 1],
      translateY: [14, 0],
      duration: 680,
      delay: stagger(90, { start: 340 }),
      ease: 'out(3)',
    });

    // Sculptural harmonic bars rise from zero in a symmetric acoustic wave
    animate(root.querySelectorAll('.sw-wave-bar'), {
      scaleY: [0, 1],
      duration: 950,
      delay: stagger(22, { from: 'center', start: 260 }),
      ease: 'out(4)',
    });

    // Gentle living breath across the center bars
    animate(root.querySelectorAll('.sw-wave-bar'), {
      scaleY: [1, 1.18, 0.88, 1],
      duration: 3600,
      delay: stagger(65, { from: 'center', start: 1200 }),
      loop: true,
      ease: 'inOut(2)',
    });

    const ctx = gsap.context(() => {
      gsap.from('.sw-metric', {
        y: 24,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '.sw-metrics',
          start: 'top 86%',
          once: true,
        },
      });
    }, root);

    return () => ctx.revert();
  }, []);

  const handleOpenApp = () => {
    localStorage.setItem('tunnet_demo', 'true');
    loadDemoData();
    navigate('/dashboard');
  };

  const handleConnect = () => {
    if (token) {
      navigate('/dashboard');
    } else {
      initiateSpotifyLogin();
    }
  };

  return (
    <div ref={pageRef} className="sw-shell">
      <section className="sw-hero">
        <header className="sw-nav">
          <nav className="sw-nav-left">
            <a href={LINKS.github} target="_blank" rel="noreferrer">GitHub</a>
            <a href={LINKS.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
            <a href={LINKS.portfolio} target="_blank" rel="noreferrer">Portfolio</a>
          </nav>

          <button className="sw-nav-cta" onClick={handleOpenApp}>
            <span>Launch app</span>
            <ChevronRight size={14} />
          </button>
        </header>

        <div className="sw-hero-core">
          <h1 className="sw-wordmark" aria-label="Tunnet">
            {WORDMARK_LETTERS.map((ch, idx) => (
              <React.Fragment key={`${ch}-${idx}`}>
                <span className="sw-letter">{ch}</span>
                {idx < WORDMARK_LETTERS.length - 1 && <span className="sw-letter sw-dot">·</span>}
              </React.Fragment>
            ))}
          </h1>

          <p className="sw-tagline sw-hero-fade">
            Parametric music discovery. 24 dimensions. 114,000 tracks.
          </p>

          <div className="sw-ctas sw-hero-fade">
            <button className="sw-btn-primary" onClick={handleOpenApp}>
              Explore catalog <ArrowRight size={15} />
            </button>
            {token ? (
              <button className="sw-btn-secondary" onClick={() => navigate('/dashboard/search')}>
                <Search size={15} />
                Search tracks
              </button>
            ) : (
              <button className="sw-btn-secondary" onClick={handleConnect}>
                <Music2 size={15} />
                Connect Spotify
              </button>
            )}
          </div>
        </div>

        {/* Sculptural acoustic horizon */}
        <div className="sw-acoustic-stage" aria-hidden="true">
          <div className="sw-acoustic-glow" />
          <div className="sw-wave-row">
            {WAVE_BARS.map((bar) => (
              <span
                key={bar.id}
                data-opacity={bar.opacity}
                className={`sw-wave-bar ${bar.isCenter ? 'is-core' : ''}`}
                style={{
                  height: `${bar.height}px`,
                  opacity: bar.opacity,
                }}
              />
            ))}
          </div>
          <div className="sw-horizon-rule" />
        </div>
      </section>

      <section className="sw-metrics">
        {METRICS.map((m) => (
          <div key={m.label} className="sw-metric">
            <div className="sw-metric-val">{m.value}</div>
            <div className="sw-metric-label">{m.label}</div>
          </div>
        ))}
      </section>

      <footer className="sw-footer">
        <span className="sw-footer-id">T·U·N·N·E·T — Lakkshya Jha</span>
        <div className="sw-footer-links">
          <a href={LINKS.github} target="_blank" rel="noreferrer">
            <GithubIcon size={14} /> GitHub
          </a>
          <a href={LINKS.linkedin} target="_blank" rel="noreferrer">
            <LinkedinIcon size={14} /> LinkedIn
          </a>
          <a href={LINKS.portfolio} target="_blank" rel="noreferrer">
            <Globe size={14} /> lakkshyajha.me
          </a>
        </div>
      </footer>
    </div>
  );
};
