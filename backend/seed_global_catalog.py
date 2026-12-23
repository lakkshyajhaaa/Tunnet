"""
Offline seeder for Tunnet's 8D global_catalog SQLite table.

Usage:
  python seed_global_catalog.py --csv ../tracks_features.csv --reset
  python seed_global_catalog.py --csv ../tracks_features.csv --limit 114000 --reset

Supports common column names from Kaggle Spotify (114K & 1.2M+), Million Song Dataset,
and AcousticBrainz CSV exports. Deduplicates on track_id before inserting so LSH
never returns duplicate tracks.
"""

from __future__ import annotations

import argparse
import ast
import csv
import time
from pathlib import Path

import database
from vector_index import FEATURE_NAMES, compute_24d_features, quantize_int8
import numpy as np

COLUMN_ALIASES = {
    "track_id": ("track_id", "id", "uri"),
    "title": ("title", "track_name", "name"),
    "artist": ("artist", "artists", "artist_name"),
    "album": ("album", "album_name"),
    "artwork": ("artwork", "image_url", "album_art"),
}


def _pick(row: dict[str, str], keys: tuple[str, ...], default: str = "") -> str:
    for key in keys:
        val = row.get(key)
        if val is not None and str(val).strip() != "":
            return str(val).strip()
    return default


def _to_float(row: dict[str, str], key: str, default: float | None = None) -> float | None:
    raw = row.get(key)
    if raw is None or str(raw).strip() == "":
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _clean_artist(raw: str) -> str:
    s = raw.strip()
    if s.startswith("[") and s.endswith("]"):
        try:
            parsed = ast.literal_eval(s)
            if isinstance(parsed, list):
                return ", ".join(str(a).strip() for a in parsed if str(a).strip())
        except (ValueError, SyntaxError):
            pass
    return s.replace(";", ", ")


def seed_from_csv(
    csv_path: Path,
    limit: int | None = None,
    batch_size: int = 10000,
    reset: bool = False,
) -> dict:
    if reset:
        database.reset_global_catalog()

    t0 = time.perf_counter()
    seen_ids: set[str] = set()
    duplicates_skipped = 0
    invalid_skipped = 0
    total = 0
    batch: list[dict] = []

    with csv_path.open("r", encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            if limit is not None and total + len(batch) >= limit:
                break

            track_id = _pick(row, COLUMN_ALIASES["track_id"])
            if not track_id:
                invalid_skipped += 1
                continue

            if track_id in seen_ids:
                duplicates_skipped += 1
                continue

            title = _pick(row, COLUMN_ALIASES["title"])
            artist_raw = _pick(row, COLUMN_ALIASES["artist"])
            if not title or not artist_raw:
                invalid_skipped += 1
                continue

            energy = _to_float(row, "energy")
            acousticness = _to_float(row, "acousticness")
            valence = _to_float(row, "valence")
            tempo_raw = _to_float(row, "tempo")
            danceability = _to_float(row, "danceability")
            if None in (energy, acousticness, valence, tempo_raw, danceability):
                invalid_skipped += 1
                continue

            feats = compute_24d_features(
                {
                    "energy": energy,
                    "acousticness": acousticness,
                    "valence": valence,
                    "tempo": tempo_raw,
                    "danceability": danceability,
                    "loudness": _to_float(row, "loudness", -10.0),
                    "instrumentalness": _to_float(row, "instrumentalness", 0.15),
                    "speechiness": _to_float(row, "speechiness", 0.05),
                    "liveness": _to_float(row, "liveness", 0.15),
                    "key": _to_float(row, "key", 5.0),
                    "mode": _to_float(row, "mode", 1.0),
                    "time_signature": _to_float(row, "time_signature", 4.0),
                    "duration_ms": _to_float(row, "duration_ms", 210_000.0),
                    "year": _to_float(row, "year", 2010.0),
                }
            )
            vec = np.array([feats[name] for name in FEATURE_NAMES], dtype=np.float32)

            seen_ids.add(track_id)
            batch.append(
                {
                    "track_id": track_id,
                    "title": title,
                    "artist": _clean_artist(artist_raw),
                    "album": _pick(row, COLUMN_ALIASES["album"]),
                    "artwork": _pick(row, COLUMN_ALIASES["artwork"]),
                    "energy": feats["energy"],
                    "acousticness": feats["acousticness"],
                    "valence": feats["valence"],
                    "tempo": feats["tempo"],
                    "danceability": feats["danceability"],
                    "vocals": feats["vocals"],
                    "guitar": feats["guitar"],
                    "drums": feats["drums"],
                    "vector_i8": quantize_int8(vec).tobytes(),
                    "source": "csv_seed_24d",
                }
            )

            if len(batch) >= batch_size:
                total += database.upsert_global_catalog(batch)
                batch.clear()
                print(f"Seeded {total:,} unique tracks (dups skipped: {duplicates_skipped:,})...")

    if batch:
        total += database.upsert_global_catalog(batch)

    elapsed = round(time.perf_counter() - t0, 2)
    stats = {
        "unique_seeded": total,
        "duplicates_skipped": duplicates_skipped,
        "invalid_skipped": invalid_skipped,
        "elapsed_sec": elapsed,
        "db_path": database.DB_PATH,
    }
    print(f"Done in {elapsed}s: {stats}")
    return stats


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed Tunnet's 8D global_catalog SQLite table from a CSV.")
    parser.add_argument("--csv", required=True, type=Path, help="Path to Spotify / AcousticBrainz / MSD CSV")
    parser.add_argument("--limit", type=int, default=None, help="Maximum unique tracks to import")
    parser.add_argument("--batch-size", type=int, default=10000, help="SQLite batch upsert size")
    parser.add_argument("--reset", action="store_true", help="Drop and recreate global_catalog before seeding")
    args = parser.parse_args()

    if not args.csv.exists():
        raise SystemExit(f"CSV file not found: {args.csv}")

    seed_from_csv(args.csv, limit=args.limit, batch_size=args.batch_size, reset=args.reset)


if __name__ == "__main__":
    main()
