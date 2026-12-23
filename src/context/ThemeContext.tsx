import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Song } from '../data/mockData';
import { useSpotifyPlayback } from '../services/SpotifyPlayer';
import { API_BASE } from '../utils/catalogMapper';

export interface Playlist {
  id: string;
  name: string;
  songIds: string[];
}

interface ThemeContextType {
  activeSong: Song | null;
  setActiveSong: (song: Song | null) => void;
  hoveredSong: Song | null;
  setHoveredSong: (song: Song | null) => void;
  
  isPlaying: boolean;
  togglePlay: () => void;
  progress: number;
  setProgress: (p: number) => void;
  audioDuration: number;
  playNext: () => void;
  playPrevious: () => void;
  volume: number;
  setVolume: (v: number) => void;
  
  queue: Song[];
  addToQueue: (song: Song) => void;
  removeFromQueue: (id: string) => void;
  clearQueue: () => void;
  replaceQueue: (songs: Song[]) => void;
  
  isShuffle: boolean;
  toggleShuffle: () => void;
  
  repeatMode: 'none' | 'all' | 'one';
  cycleRepeatMode: () => void;
  
  // UX States
  likedSongs: string[];
  toggleLike: (id: string) => void;
  
  toastMessage: string | null;
  showToast: (msg: string) => void;
  
  playNextPriority: (song: Song) => void;
  
  contextMenu: { x: number; y: number; song: Song } | null;
  setContextMenu: (menu: { x: number; y: number; song: Song } | null) => void;
  
  playlists: Playlist[];
  createPlaylist: (name: string) => void;
  addToPlaylist: (playlistId: string, songId: string) => void;
  
  libraryMoods: any[];
  setLibraryMoods: (moods: any[]) => void;
  
  globalTracks: Song[];
  setGlobalTracks: (tracks: Song[]) => void;
  
  loadDemoData: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const STORAGE_KEYS = {
  lastPlayed: 'tunnet_last_played',
  queue: 'tunnet_queue',
  liked: 'tunnet_liked_songs',
  library: 'tunnet_library_tracks',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [globalTracks, setGlobalTracks] = useState<Song[]>(() =>
    readStorage<Song[]>(STORAGE_KEYS.library, [])
  );
  const [activeSong, setActiveSong] = useState<Song | null>(() =>
    readStorage<Song | null>(STORAGE_KEYS.lastPlayed, null)
  );
  const [hoveredSong, setHoveredSong] = useState<Song | null>(null);

  const loadDemoData = async () => {
    try {
      const { API_BASE, mapCatalogTrackToSong } = await import('../utils/catalogMapper');
      const res = await fetch(`${API_BASE}/api/catalog/sample?limit=40`);
      if (!res.ok) return;
      const data = await res.json();
      const tracks = Array.isArray(data.tracks) ? data.tracks.map(mapCatalogTrackToSong) : [];
      if (tracks.length > 0) {
        setGlobalTracks(tracks);
        setActiveSong((prev) => prev || tracks[0]);
      }
    } catch {
      // Keep list empty if backend is unreachable rather than showing fake demo tracks
    }
  };

  // Load real offline catalog tracks on mount when user hasn't imported a custom library yet
  useEffect(() => {
    if (globalTracks.length === 0) {
      loadDemoData();
    }
  }, [globalTracks.length]);
  
  // Playback State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(80);
  
  // Advanced Player State (persisted across reloads)
  const [queue, setQueue] = useState<Song[]>(() =>
    readStorage<Song[]>(STORAGE_KEYS.queue, [])
  );
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'none' | 'all' | 'one'>('none');
  
  const [likedSongs, setLikedSongs] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.liked, [])
  );

  // Persist last played song, queue, and saved songs to localStorage
  useEffect(() => {
    try {
      if (activeSong) {
        window.localStorage.setItem(STORAGE_KEYS.lastPlayed, JSON.stringify(activeSong));
      }
    } catch {
      // Ignore quota errors
    }
  }, [activeSong]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.queue, JSON.stringify(queue.slice(0, 100)));
    } catch {
      // Ignore quota errors
    }
  }, [queue]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.liked, JSON.stringify(likedSongs));
    } catch {
      // Ignore quota errors
    }
  }, [likedSongs]);

  useEffect(() => {
    if (globalTracks.length === 0) return;
    try {
      // Cap persisted tracks to avoid exceeding localStorage quota
      window.localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(globalTracks.slice(0, 500)));
    } catch {
      // Ignore quota errors
    }
  }, [globalTracks]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; song: Song } | null>(null);
  
  const [playlists, setPlaylists] = useState<Playlist[]>([
    { id: '1', name: 'Deep Space Vibes', songIds: [] }
  ]);
  
  const [libraryMoods, setLibraryMoods] = useState<any[]>([]);
  
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const handleEndedRef = React.useRef<() => void>(() => {});
  const spotifySdk = useSpotifyPlayback(volume, () => handleEndedRef.current());
  const usingSpotifySdk = spotifySdk.isPremium && spotifySdk.isReady;

  // Keep UI progress, duration, and play state synced with Spotify Web Playback SDK
  useEffect(() => {
    if (!usingSpotifySdk) return;
    setIsPlaying(spotifySdk.sdkPlaying);
  }, [usingSpotifySdk, spotifySdk.sdkPlaying]);

  useEffect(() => {
    if (!usingSpotifySdk) return;
    if (spotifySdk.sdkDurationMs > 0) {
      setAudioDuration(spotifySdk.sdkDurationMs);
      setProgress((spotifySdk.sdkPositionMs / spotifySdk.sdkDurationMs) * 100);
    }
  }, [usingSpotifySdk, spotifySdk.sdkPositionMs, spotifySdk.sdkDurationMs]);

  // Theme Update Effect
  useEffect(() => {
    const root = document.documentElement;
    const songToUse = hoveredSong || activeSong;

    if (songToUse) {
      root.style.setProperty('--theme-color', songToUse.color);
      // convert hex to rgb for rgba usage
      const hex = songToUse.color.replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      root.style.setProperty('--theme-color-rgb', `${r}, ${g}, ${b}`);
      root.style.setProperty('--bg-glow', `rgba(${r}, ${g}, ${b}, 0.15)`);
    } else {
      root.style.setProperty('--theme-color', '#6366f1');
      root.style.setProperty('--theme-color-rgb', '99, 102, 241');
      root.style.setProperty('--bg-glow', 'rgba(99, 102, 241, 0.15)');
    }
  }, [activeSong, hoveredSong]);

  // Playback Controls
  const togglePlay = () => {
    if (usingSpotifySdk) {
      spotifySdk.togglePlay();
      setIsPlaying(!isPlaying);
      return;
    }
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(e => {
          console.error("Audio playback failed", e);
        });
      }
    }
    setIsPlaying(!isPlaying);
  };
  
  const toggleShuffle = () => setIsShuffle(!isShuffle);
  const cycleRepeatMode = () => {
    setRepeatMode(prev => prev === 'none' ? 'all' : prev === 'all' ? 'one' : 'none');
  };

  const addToQueue = (song: Song) => {
    setQueue(q => [...q, song]);
    showToast(`Added ${song.title} to Queue`);
  };
  const removeFromQueue = (id: string) => setQueue(q => q.filter(s => s.id !== id));
  const clearQueue = () => setQueue([]);
  const replaceQueue = (songs: Song[]) => setQueue(songs);

  const playNextPriority = (song: Song) => {
    setQueue(q => [song, ...q]);
    showToast(`Playing ${song.title} next`);
  };

  const toggleLike = (id: string) => {
    setLikedSongs(prev => {
      if (prev.includes(id)) {
        showToast("Removed from Liked Songs");
        return prev.filter(sId => sId !== id);
      } else {
        showToast("Added to Liked Songs");
        return [...prev, id];
      }
    });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const createPlaylist = (name: string) => {
    const newPlaylist = { id: Date.now().toString(), name, songIds: [] };
    setPlaylists(prev => [...prev, newPlaylist]);
    showToast(`Created playlist "${name}"`);
  };

  const addToPlaylist = (playlistId: string, songId: string) => {
    setPlaylists(prev => prev.map(p => {
      if (p.id === playlistId) {
        if (!p.songIds.includes(songId)) {
          showToast(`Added to "${p.name}"`);
          return { ...p, songIds: [...p.songIds, songId] };
        } else {
          showToast(`Already in "${p.name}"`);
        }
      }
      return p;
    }));
  };

  const playNext = () => {
    if (queue.length > 0) {
      const nextSong = queue[0];
      setQueue(q => q.slice(1));
      setActiveSong(nextSong);
      setIsPlaying(true);
      return;
    }

    if (!activeSong) return;
    
    if (isShuffle) {
      if (globalTracks.length === 0) return;
      const randomSong = globalTracks[Math.floor(Math.random() * globalTracks.length)];
      setActiveSong(randomSong);
      setIsPlaying(true);
      return;
    }

    if (globalTracks.length === 0) return;
    const currentIndex = globalTracks.findIndex(s => s.id === activeSong.id);
    const nextSong = globalTracks[(currentIndex + 1) % globalTracks.length];
    
    if (currentIndex === globalTracks.length - 1 && repeatMode === 'none') {
      setActiveSong(nextSong);
      setIsPlaying(false);
      setProgress(0);
    } else {
      setActiveSong(nextSong);
      setIsPlaying(true);
    }
  };

  const playPrevious = () => {
    if (!activeSong || globalTracks.length === 0) return;
    const currentIndex = globalTracks.findIndex(s => s.id === activeSong.id);
    const prevSong = globalTracks[(currentIndex - 1 + globalTracks.length) % globalTracks.length];
    setActiveSong(prevSong);
    setIsPlaying(true);
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeSong) return;
    
    const fetchStream = async () => {
      audio.pause();

      // Prefer full-track Spotify Web Playback SDK for Premium users
      if (usingSpotifySdk) {
        const started = await spotifySdk.playTrack(activeSong.id);
        if (started) {
          setProgress(0);
          setIsPlaying(true);
          return;
        }
      }
      
      try {
        const res = await fetch(`${API_BASE}/api/get-stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: activeSong.title, artist: activeSong.artist })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.stream_url) {
            activeSong.audioUrl = data.stream_url;
          }
        }
      } catch {
        // Silently ignore stream lookup errors
      }
      
      audio.src = activeSong.audioUrl;
      audio.load();
      setProgress(0);
      
      if (isPlaying) {
        audio.play().catch(() => {
          setIsPlaying(false);
        });
      }
      
      // Media Session API
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: activeSong.title,
          artist: activeSong.artist,
          artwork: [{ src: activeSong.artwork, sizes: '512x512', type: 'image/jpeg' }]
        });
        
        navigator.mediaSession.setActionHandler('play', () => setIsPlaying(true));
        navigator.mediaSession.setActionHandler('pause', () => setIsPlaying(false));
        navigator.mediaSession.setActionHandler('previoustrack', playPrevious);
        navigator.mediaSession.setActionHandler('nexttrack', playNext);
      }
    };

    fetchStream();
  }, [activeSong?.id, usingSpotifySdk]); // Re-run when song changes or SDK finishes connecting

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume / 100;
    }
  }, [volume]);

  const handleSetProgress = (p: number) => {
    setProgress(p);
    if (usingSpotifySdk && spotifySdk.sdkDurationMs > 0) {
      spotifySdk.seek(Math.round((p / 100) * spotifySdk.sdkDurationMs));
      return;
    }
    const audio = audioRef.current;
    if (audio && audio.duration) {
      audio.currentTime = (p / 100) * audio.duration;
    }
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.duration) {
      setProgress((audio.currentTime / audio.duration) * 100);
      if (audioDuration !== audio.duration * 1000) {
        setAudioDuration(audio.duration * 1000);
      }
    }
  };

  const handleEnded = () => {
    if (repeatMode === 'one') {
      if (usingSpotifySdk) {
        spotifySdk.seek(0);
        return;
      }
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play();
      }
    } else {
      playNext();
    }
  };
  handleEndedRef.current = handleEnded;

  return (
    <ThemeContext.Provider value={{ 
      activeSong, setActiveSong, 
      hoveredSong, setHoveredSong,
      isPlaying, togglePlay,
      progress, setProgress: handleSetProgress,
      audioDuration,
      playNext, playPrevious,
      volume, setVolume,
      queue, addToQueue, removeFromQueue, clearQueue, replaceQueue,
      isShuffle, toggleShuffle,
      repeatMode, cycleRepeatMode,
      likedSongs, toggleLike,
      toastMessage, showToast,
      playNextPriority,
      contextMenu, setContextMenu,
      playlists, createPlaylist, addToPlaylist,
      libraryMoods, setLibraryMoods,
      globalTracks, setGlobalTracks,
      loadDemoData
    }}>
      <audio 
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
      />
      {children}
    </ThemeContext.Provider>
  );
};

export const useThemeContext = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useThemeContext must be used within ThemeProvider');
  return context;
};
