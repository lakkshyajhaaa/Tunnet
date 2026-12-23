export const SPOTIFY_CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID;
const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const configuredRedirect = import.meta.env.VITE_SPOTIFY_REDIRECT_URI;
export const SPOTIFY_REDIRECT_URI =
  configuredRedirect && (isLocalHost || !/localhost|127\.0\.0\.1/.test(configuredRedirect))
    ? configuredRedirect
    : `${typeof window !== 'undefined' ? window.location.origin : 'https://tunnet.vercel.app'}/callback`;
const SPOTIFY_SCOPES = 'user-top-read user-library-read user-read-recently-played playlist-read-private playlist-read-collaborative playlist-modify-private streaming user-read-email user-read-private';

function generateRandomString(length: number) {
  let text = '';
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < length; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}

async function generateCodeChallenge(codeVerifier: string) {
  const encoder = new TextEncoder();
  const data = encoder.encode(codeVerifier);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode.apply(null, [...new Uint8Array(digest)]))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function initiateSpotifyLogin() {
  const codeVerifier = generateRandomString(128);
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const state = generateRandomString(16);

  window.localStorage.setItem('spotify_code_verifier', codeVerifier);
  window.localStorage.setItem('spotify_auth_state', state);

  const args = new URLSearchParams({
    response_type: 'code',
    client_id: SPOTIFY_CLIENT_ID,
    scope: SPOTIFY_SCOPES,
    redirect_uri: SPOTIFY_REDIRECT_URI,
    state: state,
    code_challenge_method: 'S256',
    code_challenge: codeChallenge
  });

  window.location.href = `https://accounts.spotify.com/authorize?${args}`;
}

export async function handleSpotifyCallback(code: string) {
  const codeVerifier = window.localStorage.getItem('spotify_code_verifier');
  
  if (!codeVerifier) {
    throw new Error("No code verifier found in storage");
  }

  const payload = new URLSearchParams({
    client_id: SPOTIFY_CLIENT_ID,
    grant_type: 'authorization_code',
    code: code,
    redirect_uri: SPOTIFY_REDIRECT_URI,
    code_verifier: codeVerifier,
  });

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: payload,
  });

  if (!response.ok) {
    throw new Error('Failed to fetch Spotify token');
  }

  const data = await response.json();
  window.localStorage.setItem('spotify_access_token', data.access_token);
  if (data.refresh_token) {
    window.localStorage.setItem('spotify_refresh_token', data.refresh_token);
  }
  
  return data.access_token;
}

export function getSpotifyToken() {
  return window.localStorage.getItem('spotify_access_token');
}

export function logoutSpotify() {
  window.localStorage.removeItem('spotify_access_token');
  window.localStorage.removeItem('spotify_refresh_token');
  window.localStorage.removeItem('spotify_code_verifier');
  window.localStorage.removeItem('spotify_auth_state');
  window.location.href = '/';
}
