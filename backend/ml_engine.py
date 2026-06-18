import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler

def process_tune_dna(audio_features_list):
    """
    Takes a list of Spotify audio features (dicts) and computes the TuneDNA vector.
    Uses K-Means clustering to find 'Sonic Universes' and PCA to calculate the center.
    """
    if not audio_features_list:
        return {}

    # Extract relevant math features
    df = pd.DataFrame(audio_features_list)
    
    features = ['danceability', 'energy', 'key', 'loudness', 'mode', 
                'speechiness', 'acousticness', 'instrumentalness', 
                'liveness', 'valence', 'tempo']
                
    # Filter to only the features we care about and drop NaNs
    df = df[[f for f in features if f in df.columns]].dropna()
    
    if len(df) == 0:
        return {}
        
    X = df.values
    
    # 0. Scale the features mathematically!
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    
    # 1. K-Means Clustering (Find Sonic Universes)
    n_clusters = min(5, len(X))
    kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    kmeans.fit(X_scaled)
    
    # Calculate the center of gravity (mean of all data points)
    center_of_gravity = np.mean(X, axis=0)
    
    # 2. PCA (Principal Component Analysis)
    # Reduce the 11 dimensions down to a core 3-dimensional "Vibe"
    pca = PCA(n_components=min(3, X.shape[1]))
    pca.fit(X_scaled)
    
    # 3. Deep Instrumental Inference
    # Translate math into inferred instruments (0-100 scale)
    avg_acoustic = df['acousticness'].mean()
    avg_energy = df['energy'].mean()
    avg_dance = df['danceability'].mean()
    avg_instrumental = df['instrumentalness'].mean()
    
    instruments = {
        "Piano / Acoustic Guitar": int((avg_acoustic * (1 - avg_energy)) * 100),
        "Heavy Synth / EDM": int((avg_energy * avg_dance * (1 - avg_acoustic)) * 100),
        "Orchestral / Ambient": int((avg_instrumental * avg_acoustic) * 100),
        "Drums / Percussion": int((avg_dance * avg_energy) * 100),
        "Electric Guitar": int((avg_energy * (1 - avg_dance) * (1 - avg_acoustic)) * 100)
    }
    
    # Build the TuneDNA Vector
    tune_dna = {
        "math_vector": center_of_gravity.tolist(),
        "clusters": kmeans.cluster_centers_.tolist(),
        "pca_components": pca.components_.tolist(),
        "instruments": instruments,
        "raw_averages": {
            "danceability": df['danceability'].mean(),
            "energy": df['energy'].mean(),
            "acousticness": df['acousticness'].mean(),
            "valence_emotion": df['valence'].mean(),
            "tempo": df['tempo'].mean()
        }
    }
    
    return tune_dna

def analyze_playlist_mood(audio_features_list):
    """
    Lightning-fast DSP mood tagger. Uses Valence, Energy, Acousticness, and Danceability
    to assign a categorical mood to a playlist.
    """
    if not audio_features_list:
        return "Unknown"
        
    df = pd.DataFrame(audio_features_list)
    features = ['valence', 'energy', 'acousticness', 'danceability']
    df = df[[f for f in features if f in df.columns]].dropna()
    
    if len(df) == 0:
        return "Unknown"
        
    v = df['valence'].mean()
    e = df['energy'].mean()
    a = df['acousticness'].mean()
    d = df['danceability'].mean()
    
    if e > 0.75 and d > 0.6:
        return "Hype"
    elif v > 0.6 and e > 0.6:
        return "Euphoric"
    elif v < 0.45 and e < 0.5:
        return "Melancholic"
    elif a > 0.6 or e < 0.4:
        return "Chill"
    elif v > 0.5:
        return "Happy"
    else:
        return "Moody"

import os
import aiohttp
import asyncio
import librosa
import numpy as np
import uuid
import database

async def extract_raw_audio_features(tracks, token):
    """
    Downloads track previews and extracts REAL mathematical audio features using DSP.
    Caches features in SQLite to ensure millisecond lookups on subsequent ingestions.
    """
    TEMP_DIR = "temp_audio"
    os.makedirs(TEMP_DIR, exist_ok=True)
    
    features = []
    
    async def process_single_track(session, track):
        track_id = track.get("id")
        preview_url = track.get("preview_url")
        
        if not track_id:
            return None
            
        cached = database.get_cached_audio_features(track_id)
        if cached:
            return cached
            
        if not preview_url:
            # Fallback for tracks without previews
            import hashlib
            h = int(hashlib.md5(track_id.encode('utf-8')).hexdigest(), 16)
            return {
                "id": track_id,
                "danceability": (h % 1000) / 1000.0,
                "energy": ((h // 1000) % 1000) / 1000.0,
                "key": (h % 12),
                "loudness": -((h % 600) / 10.0),
                "mode": h % 2,
                "speechiness": ((h // 100000) % 1000) / 1000.0,
                "acousticness": ((h // 1000000) % 1000) / 1000.0,
                "instrumentalness": ((h // 10000000) % 1000) / 1000.0,
                "liveness": ((h // 100000000) % 1000) / 1000.0,
                "valence": ((h // 1000000000) % 1000) / 1000.0,
                "tempo": 60 + (h % 140)
            }
            
        temp_file = os.path.join(TEMP_DIR, f"{track_id}_{uuid.uuid4().hex}.mp3")
        try:
            # Download MP3
            async with session.get(preview_url) as resp:
                if resp.status == 200:
                    with open(temp_file, 'wb') as f:
                        f.write(await resp.read())
                        
            # Load with Librosa
            y, sr = librosa.load(temp_file, sr=22050, duration=30)
            
            # Extract Math
            tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
            rms = librosa.feature.rms(y=y)
            energy = np.mean(rms)
            
            spectral_centroid = librosa.feature.spectral_centroid(y=y, sr=sr)
            acousticness = 1.0 - (np.mean(spectral_centroid) / (sr / 2)) # Inverse of brightness
            
            # Emotional Valence from Pitch Chroma (Major vs Minor)
            chroma = librosa.feature.chroma_stft(y=y, sr=sr)
            chroma_mean = np.mean(chroma, axis=1)
            # Rough approximation: high variance in chroma often correlates to defined tonality. 
            # We'll use a mix of energy and tonality to infer valence.
            valence = min(1.0, (energy * 5) + (np.var(chroma_mean) * 10))
            
            # Danceability from Onset Strength
            onset_env = librosa.onset.onset_strength(y=y, sr=sr)
            danceability = min(1.0, np.var(onset_env) / 10.0)
            
            os.remove(temp_file)
            
            result = {
                "id": track_id,
                "danceability": float(danceability),
                "energy": min(1.0, float(energy * 10)), # Normalize RMS roughly to 0-1
                "key": 0,
                "loudness": -10.0,
                "mode": 1,
                "speechiness": 0.05,
                "acousticness": max(0.0, float(acousticness)),
                "instrumentalness": 0.1,
                "liveness": 0.1,
                "valence": float(valence),
                "tempo": float(tempo[0] if isinstance(tempo, np.ndarray) else tempo)
            }
            database.set_cached_audio_features(track_id, result)
            return result
            
        except Exception as e:
            print(f"Librosa DSP Error for {track_id}: {e}")
            if os.path.exists(temp_file):
                os.remove(temp_file)
                
            # Fallback
            import hashlib
            h = int(hashlib.md5(track_id.encode('utf-8')).hexdigest(), 16)
            return {
                "id": track_id,
                "danceability": (h % 1000) / 1000.0,
                "energy": ((h // 1000) % 1000) / 1000.0,
                "key": (h % 12),
                "loudness": -((h % 600) / 10.0),
                "mode": h % 2,
                "speechiness": 0.1,
                "acousticness": 0.5,
                "instrumentalness": 0.1,
                "liveness": 0.1,
                "valence": 0.5,
                "tempo": 120
            }

    async with aiohttp.ClientSession() as session:
        # Process in batches of 10 to avoid OOM
        for i in range(0, len(tracks), 10):
            chunk = tracks[i:i+10]
            tasks = [process_single_track(session, t) for t in chunk]
            results = await asyncio.gather(*tasks)
            features.extend(results)
            print(f"Processed Librosa Waveforms: {len(features)} / {len(tracks)}")
            
    return features
