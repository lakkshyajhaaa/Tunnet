import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { handleSpotifyCallback } from '../services/SpotifyAuth';
import { motion } from 'framer-motion';

export const SpotifyCallback: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const storedState = window.localStorage.getItem('spotify_auth_state');

    if (state === null || state !== storedState) {
      setError('State mismatch error. Authentication failed.');
      return;
    }

    if (code) {
      handleSpotifyCallback(code)
        .then(() => {
          // Trigger the data ingestion pipeline here later!
          navigate('/dashboard/profile', { replace: true });
        })
        .catch((err) => {
          setError(err.message || 'Failed to exchange authorization code.');
        });
    } else {
      setError('No authorization code provided.');
    }
  }, [searchParams, navigate]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', width: '100vw', background: '#0a0a0a', color: 'white' }}>
      {error ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ color: '#ff4444' }}>
          <h2>Authentication Failed</h2>
          <p>{error}</p>
          <button onClick={() => navigate('/')} style={{ marginTop: '1rem', padding: '0.5rem 1rem', background: '#333', border: 'none', color: 'white', borderRadius: '4px', cursor: 'pointer' }}>Return Home</button>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, scale: [0.9, 1, 0.9] }} transition={{ repeat: Infinity, duration: 1.5 }}>
          <h2>Authenticating with Spotify...</h2>
          <p style={{ color: '#888' }}>Initializing the TuneDNA Engine</p>
        </motion.div>
      )}
    </div>
  );
};
