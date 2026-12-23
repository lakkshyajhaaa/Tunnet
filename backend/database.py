import sqlite3
import json
import os

DB_PATH = "tunnet_cache.db"

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    # Table for caching audio DSP features
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS audio_features_cache (
            track_id TEXT PRIMARY KEY,
            features JSON
        )
    ''')
    # Table for caching lyrics
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS lyrics_cache (
            track_id TEXT PRIMARY KEY,
            lyrics TEXT
        )
    ''')
    # Table for chunked 5-second overlapping audio slices (int8 quantized BLOB)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS audio_chunks_cache (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            track_id TEXT NOT NULL,
            start_sec REAL NOT NULL,
            end_sec REAL NOT NULL,
            vector_i8 BLOB NOT NULL,
            audio_analyzed INTEGER NOT NULL DEFAULT 1,
            analysis_source TEXT NOT NULL DEFAULT 'librosa',
            UNIQUE(track_id, start_sec)
        )
    ''')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_chunks_track ON audio_chunks_cache(track_id)')
    # Global pool of pre-seeded tracks (AcousticBrainz / Kaggle Spotify / MSD CSV)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS global_catalog (
            track_id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            artist TEXT NOT NULL,
            album TEXT DEFAULT '',
            artwork TEXT DEFAULT '',
            energy REAL NOT NULL,
            acousticness REAL NOT NULL,
            valence REAL NOT NULL,
            tempo REAL NOT NULL,
            danceability REAL NOT NULL,
            vocals REAL NOT NULL DEFAULT 0.5,
            guitar REAL NOT NULL DEFAULT 0.5,
            drums REAL NOT NULL DEFAULT 0.5,
            vector_i8 BLOB NOT NULL,
            source TEXT NOT NULL DEFAULT 'csv_seed'
        )
    ''')
    conn.commit()
    conn.close()

def get_cached_audio_features(track_id):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('SELECT features FROM audio_features_cache WHERE track_id = ?', (track_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return json.loads(row[0])
    return None

def set_cached_audio_features(track_id, features):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('INSERT OR REPLACE INTO audio_features_cache (track_id, features) VALUES (?, ?)', 
                   (track_id, json.dumps(features)))
    conn.commit()
    conn.close()

def get_all_cached_audio_features():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('SELECT track_id, features FROM audio_features_cache')
    rows = cursor.fetchall()
    conn.close()
    return [
        {"track_id": track_id, **json.loads(features_json)}
        for track_id, features_json in rows
    ]

def save_audio_chunks(chunks):
    """
    Persist quantized int8 audio slices:
    list of dicts with keys: track_id, start_sec, end_sec, vector_i8 (bytes),
    audio_analyzed (bool), analysis_source (str).
    """
    if not chunks:
        return
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.executemany(
        '''
        INSERT OR REPLACE INTO audio_chunks_cache
            (track_id, start_sec, end_sec, vector_i8, audio_analyzed, analysis_source)
        VALUES (?, ?, ?, ?, ?, ?)
        ''',
        [
            (
                c["track_id"],
                float(c["start_sec"]),
                float(c["end_sec"]),
                c["vector_i8"],
                1 if c.get("audio_analyzed", True) else 0,
                c.get("analysis_source", "librosa"),
            )
            for c in chunks
        ],
    )
    conn.commit()
    conn.close()

def get_all_audio_chunks(analyzed_only=True):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    if analyzed_only:
        cursor.execute(
            '''
            SELECT track_id, start_sec, end_sec, vector_i8, audio_analyzed, analysis_source
            FROM audio_chunks_cache
            WHERE audio_analyzed = 1
            '''
        )
    else:
        cursor.execute(
            '''
            SELECT track_id, start_sec, end_sec, vector_i8, audio_analyzed, analysis_source
            FROM audio_chunks_cache
            '''
        )
    rows = cursor.fetchall()
    conn.close()
    return [
        {
            "track_id": r[0],
            "start_sec": r[1],
            "end_sec": r[2],
            "vector_i8": r[3],
            "audio_analyzed": bool(r[4]),
            "analysis_source": r[5],
        }
        for r in rows
    ]

def reset_global_catalog():
    """Drop and recreate global_catalog (used when migrating vector dimensions)."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('DROP TABLE IF EXISTS global_catalog')
    conn.commit()
    conn.close()
    init_db()

def upsert_global_catalog(rows):
    """Bulk insert/update 8D tracks into the global_catalog table."""
    if not rows:
        return 0
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.executemany(
        '''
        INSERT OR REPLACE INTO global_catalog
            (track_id, title, artist, album, artwork, energy, acousticness, valence, tempo, danceability, vocals, guitar, drums, vector_i8, source)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''',
        [
            (
                str(r["track_id"]),
                str(r["title"]),
                str(r["artist"]),
                str(r.get("album", "")),
                str(r.get("artwork", "")),
                float(r["energy"]),
                float(r["acousticness"]),
                float(r["valence"]),
                float(r["tempo"]),
                float(r["danceability"]),
                float(r.get("vocals", 0.5)),
                float(r.get("guitar", 0.5)),
                float(r.get("drums", 0.5)),
                r["vector_i8"],
                str(r.get("source", "csv_seed")),
            )
            for r in rows
        ],
    )
    conn.commit()
    count = len(rows)
    conn.close()
    return count

def get_all_global_catalog_vectors():
    """Fetch only track_id + quantized int8 vector BLOB for fast LSH index startup."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('SELECT track_id, vector_i8 FROM global_catalog')
    rows = cursor.fetchall()
    conn.close()
    return [
        {"track_id": r[0], "start_sec": 0.0, "end_sec": 0.0, "vector_i8": r[1]}
        for r in rows
    ]

def _decode_row_features(row):
    """Hydrate all 24 normalized features from the compact int8 BLOB (fallback to columns)."""
    from vector_index import FEATURE_NAMES, dequantize_int8
    import numpy as np

    blob = row[13] if len(row) > 13 else None
    if blob:
        vec = dequantize_int8(np.frombuffer(blob, dtype=np.int8))
        if len(vec) == len(FEATURE_NAMES):
            return {name: round(float(vec[i]), 4) for i, name in enumerate(FEATURE_NAMES)}
    return {
        "energy": round(float(row[5]), 4),
        "acousticness": round(float(row[6]), 4),
        "valence": round(float(row[7]), 4),
        "tempo": round(float(row[8]), 4),
        "danceability": round(float(row[9]), 4),
        "vocals": round(float(row[10]), 4),
        "guitar": round(float(row[11]), 4),
        "drums": round(float(row[12]), 4),
    }

def get_global_catalog_metadata(track_ids):
    """Hydrate full 24D metadata only for the top-K winning track_ids returned by LSH."""
    if not track_ids:
        return {}
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    placeholders = ",".join("?" for _ in track_ids)
    cursor.execute(
        f'''
        SELECT track_id, title, artist, album, artwork, energy, acousticness, valence, tempo, danceability, vocals, guitar, drums, vector_i8, source
        FROM global_catalog
        WHERE track_id IN ({placeholders})
        ''',
        list(track_ids),
    )
    rows = cursor.fetchall()
    conn.close()
    return {
        r[0]: {
            "track_id": r[0],
            "title": r[1],
            "artist": r[2],
            "album": r[3],
            "artwork": r[4],
            "features": _decode_row_features(r),
            "source": r[14],
        }
        for r in rows
    }

def query_global_catalog(query=None, limit=40):
    """Fetch real offline tracks (24D) from global_catalog, optionally filtered by title/artist."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    safe_limit = max(1, min(int(limit), 200))
    if query and query.strip():
        like = f"%{query.strip()}%"
        cursor.execute(
            '''
            SELECT track_id, title, artist, album, artwork, energy, acousticness, valence, tempo, danceability, vocals, guitar, drums, vector_i8, source
            FROM global_catalog
            WHERE title LIKE ? OR artist LIKE ?
            LIMIT ?
            ''',
            (like, like, safe_limit),
        )
    else:
        cursor.execute(
            '''
            SELECT track_id, title, artist, album, artwork, energy, acousticness, valence, tempo, danceability, vocals, guitar, drums, vector_i8, source
            FROM global_catalog
            LIMIT ?
            ''',
            (safe_limit,),
        )
    rows = cursor.fetchall()
    conn.close()
    return [
        {
            "track_id": r[0],
            "title": r[1],
            "artist": r[2],
            "album": r[3],
            "artwork": r[4],
            "features": _decode_row_features(r),
            "source": r[14],
        }
        for r in rows
    ]

def get_cached_lyrics(track_id):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('SELECT lyrics FROM lyrics_cache WHERE track_id = ?', (track_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return row[0]
    return None

def set_cached_lyrics(track_id, lyrics):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('INSERT OR REPLACE INTO lyrics_cache (track_id, lyrics) VALUES (?, ?)', 
                   (track_id, lyrics))
    conn.commit()
    conn.close()

# Initialize DB when module is imported
init_db()
