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
