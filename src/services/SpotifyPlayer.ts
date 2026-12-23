import { useEffect, useRef, useState } from 'react';
import { getSpotifyToken } from './SpotifyAuth';
import { getUserProfile, playSpotifyTrack } from './SpotifyAPI';

declare global {
  interface Window {
    Spotify?: {
      Player: new (options: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => SpotifyPlayerInstance;
    };
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

export interface SpotifyPlayerInstance {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  togglePlay: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  seek: (positionMs: number) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  addListener: (event: string, cb: (payload: any) => void) => void;
}

export type SpotifySdkStatus =
  | 'disconnected'
  | 'connecting'
  | 'ready'
  | 'not_premium'
  | 'auth_error';

const SDK_SRC = 'https://sdk.scdn.co/spotify-player.js';

function loadSpotifySdk(): Promise<void> {
  if (window.Spotify) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SDK_SRC}"]`);
    if (existing) {
      const prev = window.onSpotifyWebPlaybackSDKReady;
      window.onSpotifyWebPlaybackSDKReady = () => {
        prev?.();
        resolve();
      };
      return;
    }
    window.onSpotifyWebPlaybackSDKReady = () => resolve();
    const script = document.createElement('script');
    script.src = SDK_SRC;
    script.async = true;
    script.onerror = () => reject(new Error('Failed to load Spotify Web Playback SDK'));
    document.body.appendChild(script);
  });
}

export function useSpotifyPlayback(volumePercent: number, onTrackEnded?: () => void) {
  const playerRef = useRef<SpotifyPlayerInstance | null>(null);
  const onTrackEndedRef = useRef(onTrackEnded);
  onTrackEndedRef.current = onTrackEnded;

  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [status, setStatus] = useState<SpotifySdkStatus>('disconnected');
  const [isPremium, setIsPremium] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [sdkPlaying, setSdkPlaying] = useState(false);
  const [sdkPositionMs, setSdkPositionMs] = useState(0);
  const [sdkDurationMs, setSdkDurationMs] = useState(0);
  const lastTrackIdRef = useRef<string | null>(null);
  const lastPositionRef = useRef<number>(0);

  const token = getSpotifyToken();

  useEffect(() => {
    if (!token) {
      setStatus('disconnected');
      setIsPremium(false);
      setIsReady(false);
      return;
    }

    let cancelled = false;
    setStatus('connecting');

    (async () => {
      try {
        const profile = await getUserProfile();
        if (cancelled) return;
        if (profile?.product !== 'premium') {
          setIsPremium(false);
          setStatus('not_premium');
          return;
        }
        setIsPremium(true);

        await loadSpotifySdk();
        if (cancelled || !window.Spotify) return;

        const player = new window.Spotify.Player({
          name: 'Tunnet',
          getOAuthToken: (cb) => {
            const currentToken = getSpotifyToken();
            if (currentToken) cb(currentToken);
          },
          volume: Math.max(0, Math.min(1, volumePercent / 100)),
        });

        player.addListener('ready', ({ device_id }) => {
          if (!cancelled) {
            setDeviceId(device_id);
            setIsReady(true);
            setStatus('ready');
          }
        });

        player.addListener('not_ready', () => {
          if (!cancelled) {
            setIsReady(false);
            setStatus('connecting');
          }
        });

        player.addListener('player_state_changed', (state) => {
          if (!state || cancelled) return;
          const pos = state.position || 0;
          const dur = state.duration || 0;
          const trackId = state.track_window?.current_track?.id || null;

          // Detect natural track end (paused back at 0 after playing past 95% or near end)
          if (
            state.paused &&
            pos === 0 &&
            lastTrackIdRef.current &&
            trackId === lastTrackIdRef.current &&
            lastPositionRef.current > 2000 &&
            dur > 0 &&
            lastPositionRef.current >= dur - 2500
          ) {
            onTrackEndedRef.current?.();
          }

          lastTrackIdRef.current = trackId;
          lastPositionRef.current = pos;
          setSdkPlaying(!state.paused);
          setSdkPositionMs(pos);
          setSdkDurationMs(dur);
        });

        player.addListener('authentication_error', ({ message }) => {
          console.warn('[Spotify SDK] authentication_error:', message);
          if (!cancelled) {
            setIsReady(false);
            setStatus('auth_error');
          }
        });

        player.addListener('account_error', ({ message }) => {
          console.warn('[Spotify SDK] account_error:', message);
          if (!cancelled) {
            setIsPremium(false);
            setIsReady(false);
            setStatus('not_premium');
          }
        });

        player.addListener('initialization_error', ({ message }) => {
          console.warn('[Spotify SDK] initialization_error:', message);
        });

        player.addListener('playback_error', ({ message }) => {
          console.warn('[Spotify SDK] playback_error:', message);
        });

        playerRef.current = player;
        await player.connect();
      } catch {
        if (!cancelled) {
          setIsReady(false);
          setStatus('auth_error');
        }
      }
    })();

    return () => {
      cancelled = true;
      playerRef.current?.disconnect();
      playerRef.current = null;
    };
  }, [token]);

  // Smooth live progress tick while SDK is playing (state_changed only fires on discrete events)
  useEffect(() => {
    if (!sdkPlaying || !isReady) return;
    const interval = window.setInterval(() => {
      setSdkPositionMs((prev) => {
        const next = sdkDurationMs > 0 ? Math.min(prev + 500, sdkDurationMs) : prev + 500;
        lastPositionRef.current = next;
        return next;
      });
    }, 500);
    return () => window.clearInterval(interval);
  }, [sdkPlaying, isReady, sdkDurationMs]);

  useEffect(() => {
    if (playerRef.current && isReady) {
      playerRef.current.setVolume(Math.max(0, Math.min(1, volumePercent / 100))).catch(() => {});
    }
  }, [volumePercent, isReady]);

  const playTrack = async (trackId: string) => {
    if (!deviceId || !isReady) return false;
    try {
      await playSpotifyTrack(deviceId, trackId);
      setSdkPositionMs(0);
      lastPositionRef.current = 0;
      lastTrackIdRef.current = trackId;
      return true;
    } catch (err) {
      console.warn('[Spotify SDK] playTrack failed:', err);
      return false;
    }
  };

  return {
    status,
    isPremium,
    isReady,
    deviceId,
    sdkPlaying,
    sdkPositionMs,
    sdkDurationMs,
    playTrack,
    togglePlay: () => playerRef.current?.togglePlay().catch(() => {}),
    pause: () => playerRef.current?.pause().catch(() => {}),
    seek: (ms: number) => {
      setSdkPositionMs(ms);
      lastPositionRef.current = ms;
      playerRef.current?.seek(ms).catch(() => {});
    },
  };
}
