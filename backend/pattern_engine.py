import pandas as pd
import numpy as np

def generate_listener_genome(audio_features_list, nlp_stats=None):
    """
    Derives the 7-dimensional Listener Genome from mathematical audio features and NLP stats.
    Returns normalized values 0-100.
    """
    if not audio_features_list:
        return {
            "emotionality": 50, "energy_preference": 50, "atmosphericity": 50,
            "vocal_affinity": 50, "nostalgia_score": 50, "exploration_score": 50, "lyrical_depth": 50
        }
        
    df = pd.DataFrame(audio_features_list)
    
    # Emotionality: High valence + high variance in valence means highly emotional
    valence_mean = df.get('valence', pd.Series([0.5])).mean()
    valence_var = df.get('valence', pd.Series([0])).var() or 0
    emotionality = min(100, int(((valence_mean * 100) * 0.7) + ((valence_var * 1000) * 0.3)))
    
    # Energy Preference
    energy_mean = df.get('energy', pd.Series([0.5])).mean()
    loudness_mean = df.get('loudness', pd.Series([-10])).mean()
    loud_normalized = max(0, min(1, (loudness_mean + 60) / 60)) # Rough 0-1 normalization for -60 to 0 dB
    energy_preference = min(100, int((energy_mean * 70) + (loud_normalized * 30)))
    
    # Atmosphericity: High acousticness + low danceability
    acoustic_mean = df.get('acousticness', pd.Series([0.5])).mean()
    dance_mean = df.get('danceability', pd.Series([0.5])).mean()
    atmosphericity = min(100, max(0, int((acoustic_mean * 100 * 0.6) + ((1 - dance_mean) * 100 * 0.4))))
    
    # Vocal Affinity: Low instrumentalness + High speechiness
    inst_mean = df.get('instrumentalness', pd.Series([0.1])).mean()
    speech_mean = df.get('speechiness', pd.Series([0.1])).mean()
    vocal_affinity = min(100, max(0, int(((1 - inst_mean) * 100 * 0.7) + (speech_mean * 500 * 0.3))))
    
    # Nostalgia Score & Lyrical Depth from NLP if available
    nostalgia_score = 50
    lyrical_depth = 50
    if nlp_stats:
        nostalgia_score = int(nlp_stats.get("nostalgia", 0.5) * 100)
        lyrical_depth = int(nlp_stats.get("complexity", 0.5) * 100)
        
    # Exploration Score: Variance across genres and metrics
    energy_var = df.get('energy', pd.Series([0])).var() or 0
    acoustic_var = df.get('acousticness', pd.Series([0])).var() or 0
    exploration_score = min(100, int(((energy_var + acoustic_var) * 1000)))
    
    return {
        "emotionality": emotionality,
        "energy_preference": energy_preference,
        "atmosphericity": atmosphericity,
        "vocal_affinity": vocal_affinity,
        "nostalgia_score": nostalgia_score,
        "exploration_score": exploration_score,
        "lyrical_depth": lyrical_depth
    }

def match_pattern(genome):
    """
    Rule-based engine mapping Listener Genome to a specific Pattern.
    """
    patterns = []
    
    # Late-Night Reflection
    if genome["nostalgia_score"] > 60 and genome["energy_preference"] < 50 and genome["atmosphericity"] > 60:
        patterns.append({"name": "Late-Night Reflection", "score": genome["nostalgia_score"] + genome["atmosphericity"] - genome["energy_preference"]})
        
    # High Energy Escapism
    if genome["energy_preference"] > 70 and genome["atmosphericity"] < 40:
        patterns.append({"name": "High Energy Escapism", "score": genome["energy_preference"] + (100 - genome["atmosphericity"])})
        
    # Atmospheric Drift
    if genome["atmosphericity"] > 75 and genome["vocal_affinity"] < 50:
        patterns.append({"name": "Atmospheric Drift", "score": genome["atmosphericity"] + (100 - genome["vocal_affinity"])})
        
    # Optimistic Momentum
    if genome["emotionality"] > 70 and genome["energy_preference"] > 60 and genome["nostalgia_score"] < 50:
        patterns.append({"name": "Optimistic Momentum", "score": genome["emotionality"] + genome["energy_preference"]})
        
    # Melancholic Introspection
    if genome["emotionality"] < 40 and genome["lyrical_depth"] > 60:
        patterns.append({"name": "Melancholic Introspection", "score": (100 - genome["emotionality"]) + genome["lyrical_depth"]})
        
    if not patterns:
        # Fallback
        return "The Sonic Wanderer"
        
    # Sort by score descending
    patterns.sort(key=lambda x: x["score"], reverse=True)
    return patterns[0]["name"]

def generate_musical_archetype(primary_pattern, genome):
    """
    Abstracts the Pattern and Genome into a highly shareable persona.
    """
    mapping = {
        "Late-Night Reflection": "The Memory Collector",
        "High Energy Escapism": "The Adrenaline Seeker",
        "Atmospheric Drift": "The Night Astronomer",
        "Optimistic Momentum": "The Daylight Driver",
        "Melancholic Introspection": "The Emotional Explorer",
        "The Sonic Wanderer": "The Sonic Wanderer"
    }
    
    return mapping.get(primary_pattern, "The Sonic Wanderer")
