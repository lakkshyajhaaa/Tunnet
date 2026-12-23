import React from 'react';
import { Music, CheckCircle2, ArrowRight, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { initiateSpotifyLogin, getSpotifyToken, logoutSpotify } from '../services/SpotifyAuth';
import { SpotifyIngestion } from '../components/dashboard/SpotifyIngestion';
import { useThemeContext } from '../context/ThemeContext';
import './Profile.css';

const IMPORTED_KEY = 'tunnet_library_imported';

export const Profile: React.FC = () => {
  const { globalTracks } = useThemeContext();
  const [imported, setImported] = React.useState(
    () => window.localStorage.getItem(IMPORTED_KEY) === 'true'
  );
  const navigate = useNavigate();
  const token = getSpotifyToken();

  const handleImportComplete = () => {
    window.localStorage.setItem(IMPORTED_KEY, 'true');
    setImported(true);
  };

  return (
    <div className="profile-container" style={{ maxWidth: 820, margin: '0 auto', padding: '0 0 2rem' }}>
      <div className="profile-header glass-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #1DB954, #10b981)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <Music size={22} color="#09090d" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Connect Spotify</h1>
            <p style={{ margin: '2px 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Import your playlists so you can discover similar songs from your own library.
            </p>
          </div>
        </div>

        {token ? (
          <button onClick={() => logoutSpotify()} className="btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <LogOut size={15} /> Disconnect
          </button>
        ) : (
          <button onClick={() => initiateSpotifyLogin()} className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Music size={16} /> Connect Spotify
          </button>
        )}
      </div>

      <div className="profile-content" style={{ marginTop: '1.25rem' }}>
        {!token ? (
          <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
            <Music size={40} style={{ color: '#1DB954', marginBottom: '1rem', opacity: 0.9 }} />
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem' }}>Bring your own music</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: 440, margin: '0 auto 1.5rem', fontSize: '0.92rem', lineHeight: 1.55 }}>
              Sign in with Spotify to load your saved tracks and playlists. You can also explore right away in Discover without connecting.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button onClick={() => initiateSpotifyLogin()} className="btn-primary">
                Connect Spotify
              </button>
              <button onClick={() => navigate('/dashboard')} className="btn-secondary">
                Go to Discover
              </button>
            </div>
          </div>
        ) : !imported ? (
          <SpotifyIngestion onComplete={handleImportComplete} />
        ) : (
          <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
            <CheckCircle2 size={44} style={{ color: 'var(--accent)', marginBottom: '0.9rem' }} />
            <h2 style={{ margin: '0 0 0.45rem' }}>Your library is ready</h2>
            <p style={{ color: 'var(--text-secondary)', margin: '0 auto 1.5rem', maxWidth: 420, fontSize: '0.92rem' }}>
              {globalTracks.length.toLocaleString()} songs loaded and saved locally. Head over to Discover or refresh your library anytime.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => navigate('/dashboard')}
                className="btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                Open Discover <ArrowRight size={16} />
              </button>
              <button
                onClick={() => {
                  window.localStorage.removeItem(IMPORTED_KEY);
                  setImported(false);
                }}
                className="btn-secondary"
              >
                Re-import library
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
