from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import shutil
import os

app = FastAPI(title="Tunnet DSP Engine")

# Allow frontend to communicate with backend
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "https://tunnet.vercel.app,http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

TEMP_DIR = "temp_audio"
os.makedirs(TEMP_DIR, exist_ok=True)

from pydantic import BaseModel
import asyncio
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from fastapi import BackgroundTasks
import database
from vector_index import FEATURE_NAMES, global_catalog_index, global_index, to_feature_vector

@app.on_event("startup")
def load_read_only_index():
    chunks = database.get_all_audio_chunks(analyzed_only=True)
    user_stats = global_index.rebuild(chunks)
    catalog_rows = database.get_all_global_catalog_vectors()
    catalog_stats = global_catalog_index.rebuild(catalog_rows)
    print(f"User chunks LSH index ready: {user_stats}")
    print(f"Global catalog LSH index ready: {catalog_stats}")

class IngestionRequest(BaseModel):
    tracks: list
    token: str
    evolution_data: dict = {}

class StreamRequest(BaseModel):
    title: str
    artist: str

class PlaylistModel(BaseModel):
    id: str
    name: str
    tracks: list

class LibraryAnalysisRequest(BaseModel):
    library: list[PlaylistModel]
    token: str

class ParametricSearchRequest(BaseModel):
    seed: dict[str, float]
    deltas: dict[str, float] = {}
    seed_track_id: str | None = None
    limit: int = 10
    multi_probe: bool = True

class RecommendNewRequest(BaseModel):
    seed: dict[str, float]
    deltas: dict[str, float] = {}
    seed_track_id: str | None = None
    exclude_track_ids: list[str] = []
    limit: int = 12
    multi_probe: bool = True

class CatalogLookupRequest(BaseModel):
    track_ids: list[str]

# Global state for progress tracking (simple prototype implementation)
progress_state = {
    "total": 0,
    "processed": 0,
    "status": "idle",
    "tune_dna": None
}

@app.get("/")
def health_check():
    return {"status": "DSP Engine is running"}

@app.get("/api/status")
def get_status():
    return progress_state

def process_track_queue(tracks, token, evolution_data):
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
    from nlp_engine import analyze_lyrics_sentiment, extract_lyrics_batch, generate_hybrid_recommendations, generate_evolution_insight
    from pattern_engine import generate_listener_genome, match_pattern, generate_musical_archetype
    from dynamic_clustering import generate_dynamic_playlists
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
        # Use the user's own top tracks as evidence candidates instead of random iTunes search!
        import random
        # Sample up to 30 tracks from their own library
        sample_tracks = random.sample(tracks, min(30, len(tracks)))
        
        candidates = []
        for t in sample_tracks:
            # Safely grab images and artists from Spotify format
            album_images = t.get("album", {}).get("images", [])
            artwork = album_images[0]["url"] if album_images else ""
            artists = [a.get("name", "") for a in t.get("artists", [])]
            
            candidates.append({
                "name": t.get("name", "Unknown Track"),
                "artist": ", ".join(artists),
                "artwork": artwork,
                "preview_url": t.get("preview_url", ""),
                "id": str(t.get("id", ""))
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
        
    # 5. DYNAMIC LIBRARY SEGREGATION
    print("Generating Dynamic Segregated Library Playlists...")
    dynamic_library = generate_dynamic_playlists(all_features, tracks)
    
    # Master TuneDNA Vector
    master_tune_dna = {
        "math_cluster": tune_dna_ml_chart,
        "sentiment_matrix": nlp_vector,
        "top_genres": top_genres,
        "recommendations": recommendations,
        "listener_genome": current_genome,
        "archetype": archetype,
        "primary_pattern": primary_pattern,
        "evolution_analysis": evolution_analysis,
        "evolution_insight": generate_evolution_insight(evolution_analysis),
        "dynamic_library": dynamic_library
    }
    
    print("Music Psychology Engine Complete!")
    global_index.rebuild(database.get_all_audio_chunks(analyzed_only=True))
    progress_state["tune_dna"] = master_tune_dna
    progress_state["status"] = "completed"

@app.post("/api/ingest")
async def ingest_spotify_tracks(req: IngestionRequest, background_tasks: BackgroundTasks):
    print(f"Received {len(req.tracks)} tracks from Frontend.")
    background_tasks.add_task(process_track_queue, req.tracks, req.token, req.evolution_data)
    return {"status": "accepted", "message": "Queue initialized."}

@app.post("/api/analyze-library")
async def analyze_library(req: LibraryAnalysisRequest):
    analyzed_library = []
    from nlp_engine import categorize_playlist_llm
    from collections import Counter
    import asyncio

    async def process_playlist(p):
        if not p.tracks:
            return None
            
        all_artists = []
        for t in p.tracks:
            if t.get("artists"):
                all_artists.append(t["artists"][0]["name"])
                
        top_artists = [a[0] for a in Counter(all_artists).most_common(15)]
        mood = await categorize_playlist_llm(p.name, top_artists)
        
        return {
            "id": p.id,
            "name": p.name,
            "mood": mood,
            "tracks": p.tracks
        }

    tasks = [process_playlist(p) for p in req.library]
    results = await asyncio.gather(*tasks)
    
    analyzed_library = [r for r in results if r]
        
    return {"library": analyzed_library}

@app.post("/api/get-stream")
async def get_stream(req: StreamRequest):
    import urllib.parse
    import aiohttp
    import re
    
    clean_title = re.sub(r'\(.*?\)', '', req.title).strip()
    clean_title = re.sub(r'\[.*?\]', '', clean_title).strip()
    clean_title = clean_title.split('-')[0].strip()
    
    search_query = f"{clean_title} {req.artist}"
    itunes_url = f"https://itunes.apple.com/search?term={urllib.parse.quote(search_query)}&entity=song&limit=1"
    
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(itunes_url) as search_res:
                if search_res.status == 200:
                    data = await search_res.json(content_type=None)
                    results = data.get('results', [])
                    if results:
                        preview_url = results[0].get('previewUrl')
                        if preview_url:
                            return {"stream_url": preview_url}
                            
        return {"stream_url": None, "error": "Not found on iTunes"}
    except Exception as e:
        return {"stream_url": None, "error": str(e)}

@app.get("/api/index-stats")
def get_index_stats():
    return {
        "user_chunks_index": global_index.stats(),
        "global_catalog_index": global_catalog_index.stats(),
    }

@app.get("/api/catalog/sample")
def get_catalog_sample(q: str | None = None, limit: int = 40):
    """Return real tracks from the offline global_catalog table (optionally searched by title/artist)."""
    tracks = database.query_global_catalog(query=q, limit=limit)
    return {"tracks": tracks, "count": len(tracks)}

@app.post("/api/catalog/lookup")
def lookup_catalog_tracks(req: CatalogLookupRequest):
    """
    Hydrate 8D audio features directly from global_catalog for a user's Spotify
    track IDs (avoids Spotify's restricted /v1/audio-features endpoint).
    """
    ids = [tid for tid in req.track_ids if tid][:500]
    found = database.get_global_catalog_metadata(ids)
    missing = [tid for tid in ids if tid not in found]
    return {
        "found_count": len(found),
        "missing_count": len(missing),
        "tracks": found,
        "missing_ids": missing,
    }

@app.post("/api/recommend-new")
def recommend_new_songs(req: RecommendNewRequest):
    """
    Query the pre-seeded 24D Global Pool (global_catalog) using multi-table LSH over
    int8 vectors, filter out every track already in the user's library, and dynamically
    re-rank candidates with delta-weighted similarity so moving a slider visibly updates
    both ranking and match percentage.
    """
    seed_vec = to_feature_vector(req.seed)
    delta_vec = np.array([float(req.deltas.get(name, 0.0)) for name in FEATURE_NAMES], dtype=np.float32)
    target_vec = np.clip(seed_vec + delta_vec, 0.0, 1.0)

    excluded = set(req.exclude_track_ids)
    if req.seed_track_id:
        excluded.add(req.seed_track_id)

    # Pull a slightly wider LSH candidate pool, then re-rank with slider weights
    search_out = global_catalog_index.search(
        target_vec,
        limit=max(req.limit * 4, 48),
        exclude_track_ids=excluded,
        multi_probe=req.multi_probe,
    )

    weights = np.array([1.0 + (abs(float(d)) * 8.0) for d in delta_vec], dtype=np.float32)
    weight_sum = float(np.sum(weights))

    rescored = []
    for item in search_out["results"]:
        cand_vec = np.array([float(item["features"].get(name, 0.5)) for name in FEATURE_NAMES], dtype=np.float32)
        weighted_mse = float(np.sum(weights * ((target_vec - cand_vec) ** 2)) / weight_sum)
        # Convert weighted RMSE into an intuitive dynamic match % (0.0 - 1.0)
        dyn_score = float(np.clip(1.0 - (weighted_mse ** 0.5) * 1.45, 0.0, 1.0))
        rescored.append((dyn_score, item))

    rescored.sort(key=lambda pair: pair[0], reverse=True)
    top_items = rescored[: max(1, req.limit)]

    ids = [item["track_id"] for _, item in top_items]
    meta_by_id = database.get_global_catalog_metadata(ids)

    enriched = []
    for dyn_score, item in top_items:
        meta = meta_by_id.get(item["track_id"], {})
        enriched.append(
            {
                "track_id": item["track_id"],
                "title": meta.get("title", item["track_id"]),
                "artist": meta.get("artist", "Unknown Artist"),
                "album": meta.get("album", ""),
                "artwork": meta.get("artwork", ""),
                "similarity": round(dyn_score, 4),
                "features": meta.get("features", item["features"]),
                "source": meta.get("source", "csv_seed_24d"),
            }
        )

    return {
        "pool": "global_catalog",
        "target_vector": {name: round(float(val), 4) for name, val in zip(FEATURE_NAMES, target_vec)},
        "compression": "int8",
        "excluded_count": len(excluded),
        "candidates_scanned": search_out["candidates_scanned"],
        "total_indexed": search_out["total_indexed"],
        "latency_ms": search_out["latency_ms"],
        "index_type": search_out["index_type"],
        "results": enriched,
    }

@app.post("/api/search-parametric")
def search_parametric(req: ParametricSearchRequest):
    """
    Online read-only search endpoint:
    - Applies slider deltas to the seed vector.
    - Probes only neighboring LSH buckets (multi-table random-hyperplane LSH).
    - Scores dequantized int8 5-second audio slices and returns the best timestamp per track.
    """
    seed_vec = to_feature_vector(req.seed)
    delta_vec = np.array([float(req.deltas.get(name, 0.0)) for name in FEATURE_NAMES], dtype=np.float32)
    target_vec = np.clip(seed_vec + delta_vec, 0.0, 1.0)

    search_out = global_index.search(
        target_vec,
        limit=req.limit,
        exclude_track_id=req.seed_track_id,
        multi_probe=req.multi_probe,
    )

    return {
        "target_vector": {name: round(float(val), 4) for name, val in zip(FEATURE_NAMES, target_vec)},
        "compression": "int8",
        **search_out,
    }

@app.post("/api/analyze")
async def analyze_uploaded_audio(file: UploadFile = File(...)):
    if not file.filename.endswith(('.mp3', '.wav', '.flac', '.ogg')):
        raise HTTPException(status_code=400, detail="Unsupported file format. Please upload mp3, wav, flac, or ogg.")
        
    file_path = os.path.join(TEMP_DIR, file.filename)
    
    try:
        # Save file temporarily
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # Run DSP Analysis via shared Librosa extractor
        print(f"Starting DSP analysis for {file.filename}...")
        from ml_engine import extract_audio_features_from_file
        result = extract_audio_features_from_file(file_path)
        
        # Clean up
        os.remove(file_path)
        
        return {
            "status": "success",
            "filename": file.filename,
            "data": result
        }
        
    except Exception as e:
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=500, detail=str(e))
