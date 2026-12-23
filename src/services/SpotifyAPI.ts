import { getSpotifyToken } from './SpotifyAuth';

const BASE_URL = 'https://api.spotify.com/v1';

async function fetchWebApi(endpoint: string, method = 'GET', body?: any) {
  const token = getSpotifyToken();
  if (!token) throw new Error('No Spotify token found');

  const res = await fetch(`${BASE_URL}/${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });

  if (!res.ok) {
    if (res.status === 401) {
      // Token expired or invalid
      window.localStorage.removeItem('spotify_access_token');
      window.location.href = '/';
      throw new Error('Token expired');
    }
    try {
      const errData = await res.json();
      throw new Error(`Spotify API error (${res.status}): ${errData.error?.message || errData.error || res.statusText}`);
    } catch (e: any) {
      if (e.message.includes('Spotify API error')) throw e;
      throw new Error(`Spotify API error (${res.status}): ${res.statusText}`);
    }
  }

  return await res.json();
}

export async function getUserProfile() {
  return await fetchWebApi('me');
}

export async function getTopTracks(limit = 50) {
  // Fetch all 3 time ranges concurrently to build the Evolution Timeline
  const [shortTerm, mediumTerm, longTerm] = await Promise.all([
    fetchWebApi(`me/top/tracks?time_range=short_term&limit=${limit}`),
    fetchWebApi(`me/top/tracks?time_range=medium_term&limit=${limit}`),
    fetchWebApi(`me/top/tracks?time_range=long_term&limit=${limit}`)
  ]);

  return {
    short_term: shortTerm.items || [],
    medium_term: mediumTerm.items || [],
    long_term: longTerm.items || []
  };
}

export async function getUserPlaylists() {
  const data = await fetchWebApi('me/playlists?limit=50');
  return data.items;
}

export async function getPlaylistTracks(playlistId: string) {
  let tracks: any[] = [];
  let nextUrl = `playlists/${playlistId}/tracks?limit=100`;

  while (nextUrl) {
    const endpoint = nextUrl.replace(`${BASE_URL}/`, '');
    const data = await fetchWebApi(endpoint);
    tracks = [...tracks, ...data.items];
    nextUrl = data.next;
  }
  
  return tracks.map((t: any) => t.track).filter((t: any) => t && t.id); // Only keep valid tracks
}

export async function getLibraryTracks() {
  let tracks: any[] = [];
  let nextUrl = `me/tracks?limit=50`;

  while (nextUrl) {
    const endpoint = nextUrl.replace(`${BASE_URL}/`, '');
    const data = await fetchWebApi(endpoint);
    tracks = [...tracks, ...data.items];
    nextUrl = data.next;
  }
  
  return tracks.map((t: any) => t.track).filter((t: any) => t && t.id);
}

export async function getRecentlyPlayed(limit = 50) {
  const data = await fetchWebApi(`me/player/recently-played?limit=${limit}`);
  return (data.items || []).map((item: any) => item.track).filter((t: any) => t && t.id);
}

export async function createPlaylistWithTracks(
  name: string,
  trackIds: string[],
  description = 'Curated in Tunnet'
) {
  const profile = await getUserProfile();
  const playlist = await fetchWebApi(`users/${profile.id}/playlists`, 'POST', {
    name,
    description,
    public: false,
  });

  const uris = trackIds
    .filter(Boolean)
    .slice(0, 100)
    .map((id) => `spotify:track:${id}`);

  if (uris.length > 0) {
    await fetchWebApi(`playlists/${playlist.id}/tracks`, 'POST', { uris });
  }

  return playlist;
}

export async function playSpotifyTrack(deviceId: string, trackId: string) {
  const token = getSpotifyToken();
  if (!token) throw new Error('No Spotify token found');

  const res = await fetch(`${BASE_URL}/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ uris: [`spotify:track:${trackId}`] }),
  });

  if (!res.ok && res.status !== 204) {
    throw new Error(`Spotify playback error (${res.status})`);
  }
}
