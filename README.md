# Tunnet

**Parametric Song Discovery Engine** — pick a track, nudge individual sound dimensions (more guitar, more acousticness, moodier, faster tempo), keep the rest locked as close to the original as possible, and visually compare matches on an interactive radar graph.

---

## Architecture

```mermaid
flowchart LR
  subgraph Offline["Offline Workers (Async / One-Time)"]
    CSV["Spotify 1.2M CSV\n(tracks_features.csv)"] --> Seeder["seed_global_catalog.py\n(dedup + 8D + int8)"]
    Seeder --> DB[("SQLite\nglobal_catalog\n+ audio_chunks_cache")]
    Spotify["User Spotify Library\n(POST /api/ingest)"] --> Worker["Librosa 5s Windowing\n+ int8 Quantizer"]
    Worker --> DB
  end

  subgraph Online["Online Read-Only Search Engine"]
    DB --> LSH1["user_chunks_index\n(LSH · 8D · int8)"]
    DB --> LSH2["global_catalog_index\n(LSH · 8D · int8)"]
    UI["React Discover Studio\n+ Recharts Radar Overlay"] --> API["FastAPI\n/api/search-parametric\n/api/recommend-new"]
    API --> LSH1
    API --> LSH2
    UI --> Stream["POST /api/get-stream\n(30s audio preview)"]
  end
```

---

## 8D Unified Feature Vector

Both the React **Discover by Feel** studio and the Python **LSH Vector Index** share the same 8 normalized dimensions (`[0, 1]`):

| Dimension | Source | Notes |
| --- | --- | --- |
| `energy` | Native | Intensity and drive |
| `acousticness` | Native | Unplugged vs. electronic texture |
| `valence` (`mood`) | Native | Darker to brighter feel |
| `tempo` | Native | BPM normalized from `[60, 200]` → `[0, 1]` |
| `danceability` | Native | Rhythm and bounce |
| `vocals` | Native blend | `0.7 * (1 - instrumentalness) + 0.3 * min(1, speechiness * 3)` |
| `guitar` | Derived heuristic | `energy * (1 - danceability) * (0.65 + 0.35 * (1 - acousticness)) + 0.35 * acousticness * (1 - danceability)` |
| `drums` | Derived heuristic | `0.6 * danceability + 0.4 * energy` |

---

## Benchmarks (114,000 Unique Tracks, 8D `int8` Multi-Table LSH)

Measured over **100 random perturbed 8D queries** against exact brute-force cosine similarity (`num_tables=8`, `num_bits=10`, `multi_probe=True`):

| Metric | Value |
| --- | --- |
| Total indexed tracks (`global_catalog`) | **114,000** (deduplicated from `tracks_features.csv`) |
| Seed time | **4.06 s** |
| Index build time (RAM) | **0.33 s** |
| Non-empty LSH buckets | **3,410** |
| Vector RAM (`int8`) | **890.6 KB** (`912,000 B`) vs. **3,562.5 KB** `float32` (**4.0× compression**) |
| Avg candidates scanned | **15,272 / 114,000 (13.40%)** |
| Avg LSH query latency | **1.624 ms** (exact BLAS $O(N)$ on 890 KB matrix: `0.999 ms`) |
| **Recall@10** | **93.1%** |

*(To seed all 1.2M+ rows, omit `--limit` when running `seed_global_catalog.py`.)*

---

## Key Backend Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/index-stats` | Live stats for `user_chunks_index` and `global_catalog_index` |
| `POST /api/search-parametric` | Query user's chunked 5-second `int8` audio slices via LSH |
| `POST /api/recommend-new` | Query the 114K+ `global_catalog`, excluding tracks already in the user's library |
| `POST /api/ingest` | Background worker for Spotify library ingestion & 5s windowing |
| `POST /api/analyze` | Direct `.mp3`/`.wav`/`.flac`/`.ogg` DSP feature extraction |
| `POST /api/get-stream` | Fetches 30-second audio preview URL |

---

## Local Setup

### Backend (Python 3.12)
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Seed global catalog (deduplicated, 8D, int8)
python seed_global_catalog.py --csv ../tracks_features.csv --limit 114000 --reset

# Start API server
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend (Node 20.19+ / 22+ / 26)
```bash
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open **`http://127.0.0.1:5173/dashboard`**.
