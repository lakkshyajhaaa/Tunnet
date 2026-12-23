# Tunnet

**Parametric Music Discovery Engine** — pick a song, drag any of 24 sound dimensions directly on an interactive radar graph (more guitar, warmer, moodier, faster tempo), keep the rest locked close to the original, and discover matching tracks across **114,000 unique songs** in milliseconds.

[![Live Demo](https://img.shields.io/badge/Live_App-tunnet.vercel.app-d89a4e?style=flat-square)](https://tunnet.vercel.app)
[![API Health](https://img.shields.io/badge/API-tunnet.onrender.com-10b981?style=flat-square)](https://tunnet.onrender.com/api/index-stats)
[![Stack](https://img.shields.io/badge/Stack-React_19_·_TypeScript_·_FastAPI_·_SQLite-18181b?style=flat-square)](#tech-stack)
[![Index](https://img.shields.io/badge/Index-24D_Multi--Table_LSH_·_int8-18181b?style=flat-square)](#benchmarks)

Built by **Lakkshya Jha** — [Portfolio](https://lakkshyajha.me) · [LinkedIn](https://www.linkedin.com/in/lakkshyajha/) · [GitHub](https://github.com/lakkshyajhaaa/Tunnet)

---

## Key Engineering Metrics

Measured live on the **114,000-track** deduplicated catalog (`GET /api/index-stats` + `n=100` random perturbed 24D queries against exact brute-force cosine similarity):

| Metric | Value | Why It Matters |
| --- | --- | --- |
| **Indexed Tracks** | **114,000** | Deduplicated on `track_id` from Spotify `tracks_features.csv` |
| **Feature Space** | **24 dimensions** | 14 native audio features + 10 derived DSP/perceptual dimensions |
| **Recall@10** | **98.5%** | Multi-table random-hyperplane LSH (`8 tables × 10 bits`, Hamming-1 multi-probe) |
| **Avg LSH Query Latency** | **1.781 ms** | Sub-linear in-process lookup (`4,724` non-empty buckets) |
| **Vector Compression** | **4.0× (`int8`)** | **2.61 MB** (`2,736,000 B`) in RAM vs. **10.44 MB** (`10,944,000 B`) `float32` |
| **Index Build Time** | **0.42 s** | Loaded straight from pre-seeded SQLite (`27 MB`) at startup |
| **Live API Health** | **`200 OK` (~0.26 s warm)** | Hosted on Render (`tunnet.onrender.com`) + Vercel (`tunnet.vercel.app`) |

*(To verify the live production index right now, open [`/api/index-stats`](https://tunnet.onrender.com/api/index-stats).)*

---

## Architecture

Tunnet follows a strict **offline/online separation** — heavy audio feature extraction and deduplication never run on user query paths.

```mermaid
flowchart LR
  subgraph Offline["Offline Workers (One-Time / Async)"]
    CSV["Spotify CSV\n(tracks_features.csv)"] --> Seeder["seed_global_catalog.py\n(dedup + 24D + int8)"]
    Seeder --> DB[("SQLite\nglobal_catalog\n+ audio_chunks_cache")]
    Spotify["User Spotify Library\n(POST /api/ingest)"] --> Worker["Librosa HPSS + 5s Windows\n+ int8 Quantizer"]
    Worker --> DB
  end

  subgraph Online["Online Read-Only Search Engine (Render)"]
    DB --> LSH1["user_chunks_index\n(LSH · 24D · int8)"]
    DB --> LSH2["global_catalog_index\n(LSH · 24D · int8)"]
    UI["React 19 Studio (Vercel)\nDirect-Manipulation 24D Radar"] --> API["FastAPI\n/api/recommend-new\n/api/search-parametric"]
    API --> LSH1
    API --> LSH2
    UI --> SDK["Spotify Web Playback SDK\n+ Playlist Export"]
  end
```

---

## Product & Engineering Highlights

- **Direct-Manipulation 24D / Core 8 SVG Radar** — Drag any node directly along its spoke to nudge a sound profile without separate slider menus. Uses synchronous pointer tracking (`useRef` + `<svg>` pointer capture) and `committedDeltas` so match re-ranking, overlay transitions, and queue syncing remain completely glitch-free during drags.
- **Delta-Weighted Match Scoring** — `POST /api/recommend-new` weights user-adjusted dimensions heavily (`w_i = 1 + 8|Δ_i|`) and scores candidates via weighted RMSE (`clip(1 - 1.45 × RMSE, 0, 1)`), surfacing songs that boost the requested trait while preserving the rest of the seed track's feel.
- **Blend Personal Library + Global Discovery** — Filter matches across `All`, `Your library`, or `New` (with `In library` badges), or switch to **From scratch** mode to dial in a target vibe without a seed song.
- **Spotify OAuth PKCE & Web Playback SDK** — Secure client-side PKCE flow (`S256`) with full-track playback for Spotify Premium users, live progress/seek controls, and one-click private playlist export of discovered matches.
- **Unified Search & Persistent State** — Search both your imported Spotify library and the full 114,000-track catalog in one view. Last played track, similarity-sorted queue, liked songs, and library import state persist across refreshes via `localStorage`.
- **HPSS Audio Pipeline & Data Integrity** — Upgraded Librosa DSP pipeline (`scipy` / Python 3.12) uses Harmonic-Percussive Source Separation for guitar/drums, FFT energy bands for bass/warmth/brightness, Krumhansl-Schmuckler key detection, and 5-second overlapping chunks (`2.5 s` hop). Non-analyzed fallback tracks are explicitly flagged (`audio_analyzed: false`, `analysis_source: "md5_fallback"`).
- **Swiss Editorial Landing Page** — Minimal `#050506` / warm bone `#f3efe7` / burnished copper `#d89a4e` showcase powered by `anime.js` and `gsap` ScrollTrigger with SEO metadata, Open Graph, Twitter cards, JSON-LD, `sitemap.xml`, and `robots.txt`.

---

## 24D Unified Audio Feature Vector

Both the React radar UI and the Python `LSHIndex` share the exact same 24 normalized dimensions (`[0, 1]`):

| Group | Dimensions |
| --- | --- |
| **Native Catalog / Audio (14)** | `energy`, `acousticness`, `valence` (Mood), `tempo`, `danceability`, `loudness`, `instrumentalness`, `speechiness`, `liveness`, `key_norm`, `mode`, `time_sig_norm`, `duration_norm`, `year_norm` |
| **Derived DSP / Perceptual (10)** | `vocals`, `guitar`, `drums`, `bass`, `brightness`, `warmth`, `groove`, `intensity`, `chill`, `euphoria` |

*(For offline CSV seeding, native Spotify columns populate directly while perceptual dimensions are deterministic acoustic blends; for uploaded/preview audio, `ml_engine.py` extracts real HPSS + FFT + spectral features.)*

---

## Key Backend Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/index-stats` | Live stats for `user_chunks_index` and `global_catalog_index` (track count, buckets, RAM, compression ratio) |
| `GET /api/catalog/sample` | Browse and search the 114,000-track SQLite `global_catalog` |
| `POST /api/catalog/lookup` | Hydrate real 24D feature vectors for specific `track_id`s |
| `POST /api/recommend-new` | Delta-weighted 24D LSH similarity search across the global catalog (excludes user library tracks) |
| `POST /api/search-parametric` | Query the user's chunked 5-second `int8` audio slices via LSH |
| `POST /api/ingest` | Background worker for Spotify library ingestion & 5s windowing |
| `POST /api/analyze` | Direct `.mp3` / `.wav` / `.flac` / `.ogg` Librosa DSP feature extraction |
| `POST /api/get-stream` | Fetches 30-second audio preview URL |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, React Router 7, Framer Motion, `anime.js`, GSAP ScrollTrigger, Lucide Icons
- **Backend:** Python 3.12, FastAPI, Uvicorn, NumPy, scikit-learn, Librosa, SQLite (`int8` quantized BLOB storage)
- **Auth & Playback:** Spotify OAuth 2.0 (PKCE), Spotify Web API, Spotify Web Playback SDK
- **Deployment:** Vercel (frontend SPA with `vercel.json` rewrites) + Render (persistent FastAPI container with `render.yaml` & `backend/.python-version`)

---

## Production Environment Variables

### Frontend (Vercel — set as **Config**)
| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://tunnet.onrender.com` |
| `VITE_SPOTIFY_CLIENT_ID` | *(your Spotify Developer App Client ID)* |
| `VITE_SPOTIFY_REDIRECT_URI` | `https://tunnet.vercel.app/callback` |

### Backend (Render)
| Variable | Value |
| --- | --- |
| `PYTHON_VERSION` | `3.12.7` |
| `ALLOWED_ORIGINS` | `https://tunnet.vercel.app,http://localhost:5173,http://127.0.0.1:5173` |

---

## Local Setup

### Backend (Python 3.12)
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Optional: re-seed from raw Kaggle CSV (tunnet_cache.db is already pre-seeded with 114,000 tracks)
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

---

## Author

**Lakkshya Jha** — [lakkshyajha.me](https://lakkshyajha.me) · [LinkedIn](https://www.linkedin.com/in/lakkshyajha/) · [GitHub](https://github.com/lakkshyajhaaa/Tunnet)
