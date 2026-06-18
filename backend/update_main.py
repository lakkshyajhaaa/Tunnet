import re

with open('backend/main.py', 'r', encoding='utf-8') as f:
    content = f.read()

new_func = '''def process_track_queue(tracks, token, evolution_data):
    progress_state["total"] = len(tracks)
    progress_state["processed"] = 0
    progress_state["status"] = "processing"
    
    print(f"Started background processing of {len(tracks)} tracks...")
    
    import requests
    import time
    
    headers = {"Authorization": f"Bearer {token}"}
    
    # Extract IDs
    track_ids = [t.get("id") for t in tracks if t.get("id")]
    progress_state["total"] = len(track_ids)
    
    # Extract unique artist IDs for Genre Analysis
    artist_ids = list(set([t["artists"][0]["id"] for t in tracks if t.get("artists") and len(t["artists"]) > 0]))
    all_genres = []
    
    from collections import Counter
    print(f"Extracting genres for {len(artist_ids)} unique artists...")
    for i in range(0, len(artist_ids), 50): # Max 50 per batch
        chunk = artist_ids[i:i+50]
        try:
            res = requests.get(f"https://api.spotify.com/v1/artists?ids={','.join(chunk)}", headers=headers)
            if res.status_code == 200:
                artists_data = res.json().get("artists", [])
                for a in artists_data:
                    if a and a.get("genres"):
                        all_genres.extend(a["genres"])
        except Exception as e:
            print(f"Failed to fetch artist chunk: {e}")
            
    top_genres = dict(Counter(all_genres).most_common(5))
    
    from ml_engine import extract_raw_audio_features, process_tune_dna
    from nlp_engine import analyze_lyrics_sentiment, extract_lyrics_batch, generate_hybrid_recommendations
    from pattern_engine import generate_listener_genome, match_pattern, generate_musical_archetype
    import asyncio
    import urllib.parse
    
    # 1. GENERATE EVOLUTION TIMELINE (Listener Genomes)
    evolution_analysis = {}
    print("Generating Evolution Timeline...")
    for period, period_tracks in evolution_data.items():
        if period_tracks:
            period_features = asyncio.run(extract_raw_audio_features(period_tracks, token))
            period_nlp = None
            if period == "short_term": # Only deep NLP on current self to save time
                asyncio.run(extract_lyrics_batch(period_tracks[:20]))
            genome = generate_listener_genome(period_features, period_nlp)
            evolution_analysis[period] = genome
            
    # 2. CURRENT LISTENER GENOME & ARCHETYPE
    current_genome = evolution_analysis.get("short_term", generate_listener_genome([], None))
    primary_pattern = match_pattern(current_genome)
    archetype = generate_musical_archetype(primary_pattern, current_genome)
    
    print(f"User Archetype Derived: {archetype} ({primary_pattern})")
    
    # 3. MASSIVE TUNE-DNA EXTRACTION
    print(f"Starting True DSP Waveform extraction for {len(tracks)} tracks...")
    all_features = asyncio.run(extract_raw_audio_features(tracks, token))
    progress_state["processed"] = len(tracks)
    
    tune_dna_ml_chart = process_tune_dna(all_features)
    print("Machine Learning Clustering Complete.")
    
    # 4. NLP PIPELINE
    print("Starting Asynchronous NLP Lyrics Extraction for Top 100 tracks...")
    top_100 = tracks[:100]
    lyrics_list = asyncio.run(extract_lyrics_batch(top_100))
    nlp_vector = analyze_lyrics_sentiment(lyrics_list, top_100)
    
    # 5. RECOMMENDATIONS & "WHY YOU LISTEN"
    print("Generating Hybrid Recommendations...")
    recommendations = []
    
    try:
        # Search iTunes for candidate tracks
        if top_genres:
            search_term = list(top_genres.keys())[0]
        else:
            search_term = tracks[0]["artists"][0]["name"]
            
        encoded_term = urllib.parse.quote(search_term)
        itunes_url = f"https://itunes.apple.com/search?term={encoded_term}&entity=song&limit=30"
        itunes_res = requests.get(itunes_url, timeout=5)
        
        candidates = []
        if itunes_res.status_code == 200:
            results = itunes_res.json().get("results", [])
            for r in results:
                if r.get("trackName") and r.get("artistName"):
                    candidates.append({
                        "name": r["trackName"],
                        "artist": r["artistName"],
                        "artwork": r.get("artworkUrl100", ""),
                        "preview_url": r.get("previewUrl", ""),
                        "lyrics": "",
                        "id": str(r.get("trackId", r.get("trackName")))
                    })
                    
        if candidates:
            # DSP Extraction for Candidates
            candidate_features = asyncio.run(extract_raw_audio_features(candidates, token))
            
            # NLP Extraction for Candidates
            candidate_format = [{"name": c["name"], "artists": [{"name": c["artist"]}], "id": c["id"]} for c in candidates]
            candidate_lyrics = asyncio.run(extract_lyrics_batch(candidate_format))
            
            # Attach back to candidates
            for idx, c in enumerate(candidates):
                if idx < len(candidate_lyrics):
                    c["lyrics"] = candidate_lyrics[idx]
                
                # Math Match against current self
                if idx < len(candidate_features) and candidate_features[idx]:
                    f = candidate_features[idx]
                    energy_diff = abs(current_genome["energy_preference"] - (f["energy"]*100))
                    c["acoustic_match"] = max(0, 1.0 - (energy_diff / 100))
                else:
                    c["acoustic_match"] = 0.5
                    
            recommendations = generate_hybrid_recommendations(lyrics_list, candidates, current_genome, primary_pattern)
            
    except Exception as e:
        print(f"Error in recommendation pipeline: {e}")
        
    # Master TuneDNA Vector
    master_tune_dna = {
        "math_cluster": tune_dna_ml_chart,
        "sentiment_matrix": nlp_vector,
        "top_genres": top_genres,
        "recommendations": recommendations,
        "listener_genome": current_genome,
        "archetype": archetype,
        "primary_pattern": primary_pattern,
        "evolution_analysis": evolution_analysis
    }
    
    print("Music Psychology Engine Complete!")
    progress_state["tune_dna"] = master_tune_dna
    progress_state["status"] = "completed"
'''

# Find the start and end of process_track_queue
start_idx = content.find('def process_track_queue(tracks, token, evolution_data):')
end_idx = content.find('@app.post("/api/ingest")')

if start_idx != -1 and end_idx != -1:
    new_content = content[:start_idx] + new_func + '\n' + content[end_idx:]
    with open('backend/main.py', 'w', encoding='utf-8') as f:
        f.write(new_content)
    print("Updated main.py successfully!")
else:
    print("Could not find function bounds.")
