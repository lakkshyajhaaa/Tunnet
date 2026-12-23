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
import scipy.signal
import uuid
import database

# Compatibility shim for librosa 0.10.x on scipy >= 1.13 (where signal.hann moved to signal.windows.hann)
if not hasattr(scipy.signal, "hann"):
    scipy.signal.hann = scipy.signal.windows.hann

def extract_audio_features_from_file(file_path, track_id=None):
    """
    Loads a local audio file with Librosa and extracts the full 24D DSP feature
    set (HPSS harmonic/percussive, FFT bass/warmth/brightness bands, key/mode).
    """
    y, sr = librosa.load(file_path, sr=22050, duration=30)
    feats = _extract_24d_dict_from_segment(y, sr)
    if feats is None:
        raise ValueError("Audio file is too short for feature extraction.")
    result = {
        **feats,
        "audio_analyzed": True,
        "analysis_source": "librosa_hpss_24d",
    }
    if track_id is not None:
        result["id"] = track_id
    return result

# Major / Minor pitch-class profile templates (Krumhansl-Schmuckler) for real key/mode estimation
_MAJOR_PROFILE = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], dtype=np.float32)
_MINOR_PROFILE = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17], dtype=np.float32)

def _estimate_key_and_mode(chroma_mean):
    """Estimate musical key (0-11) and mode (1=major, 0=minor) via profile correlation."""
    best_key, best_mode, best_corr = 0, 1, -2.0
    for k in range(12):
        maj_c = float(np.corrcoef(chroma_mean, np.roll(_MAJOR_PROFILE, k))[0, 1])
        min_c = float(np.corrcoef(chroma_mean, np.roll(_MINOR_PROFILE, k))[0, 1])
        if np.isfinite(maj_c) and maj_c > best_corr:
            best_corr, best_key, best_mode = maj_c, k, 1
        if np.isfinite(min_c) and min_c > best_corr:
            best_corr, best_key, best_mode = min_c, k, 0
    return best_key, best_mode

def _extract_24d_dict_from_segment(y_seg, sr):
    """
    Upgraded Librosa DSP extractor producing real spectral, rhythmic, harmonic,
    and percussive features mapped into the unified 24D feature space:
    - HPSS separates harmonic (guitar/keys) vs percussive (drums) energy
    - FFT sub-band energy measures bass (20-250 Hz), warmth (250-1000 Hz)
    - Spectral rolloff measures brightness
    - Zero-crossing rate & spectral flatness refine speechiness & instrumentalness
    - Chroma profile correlation estimates real key & major/minor mode
    """
    from vector_index import compute_24d_features

    if len(y_seg) < sr // 4:
        return None

    # RMS energy & loudness (dB approximation)
    rms = librosa.feature.rms(y=y_seg)
    rms_mean = float(np.mean(rms))
    energy = float(np.clip(rms_mean * 10.0, 0.0, 1.0))
    loudness_db = float(np.clip(20.0 * np.log10(max(rms_mean, 1e-5)), -60.0, 0.0))

    # Spectral descriptors
    nyquist = sr / 2.0
    centroid = float(np.mean(librosa.feature.spectral_centroid(y=y_seg, sr=sr)))
    rolloff = float(np.mean(librosa.feature.spectral_rolloff(y=y_seg, sr=sr, roll_percent=0.85)))
    flatness = float(np.mean(librosa.feature.spectral_flatness(y=y_seg)))
    zcr = float(np.mean(librosa.feature.zero_crossing_rate(y=y_seg)))

    acousticness = float(np.clip(1.0 - (centroid / nyquist), 0.0, 1.0))
    brightness = float(np.clip(rolloff / nyquist, 0.0, 1.0))
    speechiness = float(np.clip(zcr * 4.5, 0.0, 1.0))
    instrumentalness = float(np.clip(1.0 - flatness * 12.0, 0.0, 1.0)) * (1.0 - min(0.6, speechiness))

    # FFT sub-band energy ratios for real bass (20-250 Hz) and warmth (250-1000 Hz)
    stft_mag = np.abs(librosa.stft(y=y_seg, n_fft=2048))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
    total_power = float(np.sum(stft_mag ** 2)) + 1e-9
    bass_mask = (freqs >= 20) & (freqs <= 250)
    warmth_mask = (freqs > 250) & (freqs <= 1000)
    bass = float(np.clip(np.sum(stft_mag[bass_mask] ** 2) / total_power * 2.2, 0.0, 1.0))
    warmth = float(np.clip(np.sum(stft_mag[warmth_mask] ** 2) / total_power * 2.4, 0.0, 1.0))

    # HPSS separation for real harmonic (guitar/strings/keys) vs percussive (drums) energy
    y_harm, y_perc = librosa.effects.hpss(y_seg)
    harm_rms = float(np.mean(librosa.feature.rms(y=y_harm)))
    perc_rms = float(np.mean(librosa.feature.rms(y=y_perc)))
    hp_total = harm_rms + perc_rms + 1e-6
    guitar = float(np.clip((harm_rms / hp_total) * 0.65 + energy * 0.35, 0.0, 1.0))
    drums = float(np.clip((perc_rms / hp_total) * 0.70 + energy * 0.30, 0.0, 1.0))

    # Chroma key, mode & valence proxy
    chroma = librosa.feature.chroma_stft(y=y_harm, sr=sr)
    chroma_mean = np.mean(chroma, axis=1)
    key_idx, mode = _estimate_key_and_mode(chroma_mean)
    valence = float(np.clip(0.35 * mode + 0.35 * energy + 0.30 * min(1.0, np.var(chroma_mean) * 8.0), 0.0, 1.0))

    # Rhythm: onset strength & tempo
    onset_env = librosa.onset.onset_strength(y=y_perc, sr=sr)
    danceability = float(np.clip(np.var(onset_env) / 10.0, 0.0, 1.0))
    tempo_raw, _ = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr)
    tempo_bpm = float(tempo_raw[0] if isinstance(tempo_raw, np.ndarray) else tempo_raw)

    return compute_24d_features(
        {
            "energy": energy,
            "acousticness": acousticness,
            "valence": valence,
            "tempo": tempo_bpm,
            "danceability": danceability,
            "loudness": loudness_db,
            "instrumentalness": instrumentalness,
            "speechiness": speechiness,
            "liveness": float(np.clip(flatness * 4.0, 0.0, 1.0)),
            "key": key_idx,
            "mode": mode,
            "guitar": guitar,
            "drums": drums,
            "bass": bass,
            "brightness": brightness,
            "warmth": warmth,
        }
    )

def _extract_vector_from_segment(y_seg, sr):
    """Extract normalized 24D DSP feature vector matching the unified backend/frontend schema."""
    from vector_index import FEATURE_NAMES

    feats = _extract_24d_dict_from_segment(y_seg, sr)
    if feats is None:
        return None
    return np.array([feats[name] for name in FEATURE_NAMES], dtype=np.float32)

def extract_chunked_audio_features(file_path, track_id, window_sec=5.0, hop_sec=2.5):
    """
    Slice an audio file into overlapping 5-second windows, extract a normalized 5D
    vector per slice, and quantize each vector down to int8 bytes (4x compression).
    """
    from vector_index import quantize_int8

    y, sr = librosa.load(file_path, sr=22050, duration=30)
    win_samples = int(window_sec * sr)
    hop_samples = int(hop_sec * sr)
    chunks = []

    if len(y) == 0:
        return chunks

    if len(y) <= win_samples:
        vec = _extract_vector_from_segment(y, sr)
        if vec is not None:
            chunks.append({
                "track_id": track_id,
                "start_sec": 0.0,
                "end_sec": round(len(y) / sr, 2),
                "vector_i8": quantize_int8(vec).tobytes(),
                "audio_analyzed": True,
                "analysis_source": "librosa",
            })
        return chunks

    for start in range(0, len(y) - win_samples + 1, hop_samples):
        end = start + win_samples
        vec = _extract_vector_from_segment(y[start:end], sr)
        if vec is None:
            continue
        chunks.append({
            "track_id": track_id,
            "start_sec": round(start / sr, 2),
            "end_sec": round(end / sr, 2),
            "vector_i8": quantize_int8(vec).tobytes(),
            "audio_analyzed": True,
            "analysis_source": "librosa",
        })
    return chunks

async def extract_raw_audio_features(tracks, token):
    """
    Downloads track previews and extracts REAL mathematical audio features using DSP.
    Caches features in SQLite to ensure millisecond lookups on subsequent ingestions.
    Tracks without a preview URL fall back to a deterministic placeholder explicitly
    flagged with audio_analyzed=False.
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
            # Explicit non-analyzed fallback when no audio preview is available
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
                "tempo": 60 + (h % 140),
                "audio_analyzed": False,
                "analysis_source": "md5_fallback"
            }
            
        temp_file = os.path.join(TEMP_DIR, f"{track_id}_{uuid.uuid4().hex}.mp3")
        try:
            # Download MP3
            async with session.get(preview_url) as resp:
                if resp.status == 200:
                    with open(temp_file, 'wb') as f:
                        f.write(await resp.read())
                        
            result = extract_audio_features_from_file(temp_file, track_id=track_id)
            chunks = extract_chunked_audio_features(temp_file, track_id=track_id)
            os.remove(temp_file)
            database.set_cached_audio_features(track_id, result)
            if chunks:
                database.save_audio_chunks(chunks)
            return result
            
        except Exception as e:
            print(f"Librosa DSP Error for {track_id}: {e}")
            if os.path.exists(temp_file):
                os.remove(temp_file)
                
            # Explicit non-analyzed fallback on DSP error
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
                "tempo": 120,
                "audio_analyzed": False,
                "analysis_source": "md5_fallback"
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
