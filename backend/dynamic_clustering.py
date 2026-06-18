import uuid
import numpy as np
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

def generate_dynamic_playlists(analyzed_tracks, raw_tracks):
    """
    Takes the analyzed tracks with extracted audio features and raw track metadata,
    and clusters them into distinct psychological playlists using K-Means Machine Learning.
    """
    track_map = {t.get("id"): t for t in raw_tracks if t.get("id")}
    
    valid_tracks = []
    features_matrix = []
    
    for at in analyzed_tracks:
        tid = at.get("id")
        if not tid or tid not in track_map:
            continue
            
        energy = at.get("energy", 0)
        valence = at.get("valence", 0)
        danceability = at.get("danceability", 0)
        acousticness = at.get("acousticness", 0)
        instrumentalness = at.get("instrumentalness", 0)
        
        # 5-Dimensional Feature Vector
        vec = [energy, valence, danceability, acousticness, instrumentalness]
        features_matrix.append(vec)
        valid_tracks.append((tid, track_map[tid]))
        
    if not features_matrix:
        return []
        
    X = np.array(features_matrix)
    
    # Scale features for accurate distance metric
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    
    # Determine optimal number of clusters (roughly 15-20 tracks per playlist, max 7)
    num_clusters = max(2, min(len(valid_tracks) // 15, 7))
    
    kmeans = KMeans(n_clusters=num_clusters, random_state=42, n_init=10)
    labels = kmeans.fit_predict(X_scaled)
    
    # Analyze centroids to generate dynamic titles
    centroids = scaler.inverse_transform(kmeans.cluster_centers_)
    
    playlists = {}
    
    for i in range(num_clusters):
        centroid = centroids[i]
        c_energy, c_valence, c_dance, c_acoustic, c_inst = centroid
        
        # Dynamically determine the mood based on the highest standard deviation from mean, or absolute values
        name = "Mixed Vibes"
        mood = "Eclectic"
        emoji = "✨"
        
        if c_acoustic > 0.6 and c_energy < 0.5:
            name = "Acoustic Sunsets"
            mood = "Calm & Organic"
            emoji = "🌅"
        elif c_energy > 0.75 and c_valence > 0.6:
            name = "Pure Adrenaline"
            mood = "High Energy & Euphoric"
            emoji = "⚡"
        elif c_energy > 0.7 and c_valence < 0.4:
            name = "Rage & Fire"
            mood = "Intense & Aggressive"
            emoji = "🔥"
        elif c_valence < 0.35 and c_energy < 0.5:
            name = "Midnight Melancholy"
            mood = "Sad & Reflective"
            emoji = "🌙"
        elif c_dance > 0.7:
            name = "Dancefloor Grooves"
            mood = "Rhythmic & Danceable"
            emoji = "🪩"
        elif c_inst > 0.6:
            name = "The Sonic Wanderer"
            mood = "Instrumental Journey"
            emoji = "🪐"
        elif c_valence > 0.7:
            name = "Good Vibes Only"
            mood = "Happy & Upbeat"
            emoji = "☀️"
        else:
            name = f"Vibe Cluster {i+1}"
            mood = "Balanced & Unique"
            emoji = "🎵"
            
        playlists[i] = {
            "name": name,
            "mood": mood,
            "emoji": emoji,
            "tracks": []
        }
        
    # Assign tracks to their ML clusters
    for idx, (tid, raw_track) in enumerate(valid_tracks):
        cluster_id = labels[idx]
        playlists[cluster_id]["tracks"].append(raw_track)
        
    # Format for API
    result = []
    for pid, data in playlists.items():
        if len(data["tracks"]) > 0:
            result.append({
                "id": str(uuid.uuid4()),
                "name": data["name"],
                "mood": data["mood"],
                "emoji": data["emoji"],
                "tracks": data["tracks"]
            })
            
    # Sort by number of tracks
    result.sort(key=lambda x: len(x["tracks"]), reverse=True)
    return result
