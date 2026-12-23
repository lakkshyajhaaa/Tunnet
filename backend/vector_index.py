"""
Shazam-inspired in-memory 24D audio vector index:
- Multi-table random-hyperplane Locality-Sensitive Hashing (LSH) for sub-linear
  approximate nearest neighbor lookup (avoids O(N) full-catalog scans).
- int8 Scalar Quantization (4x smaller than float32, 8x smaller than float64).
- Unified 24D feature space combining 14 native Spotify/CSV attributes with
  10 derived acoustic/instrument/vibe dimensions (and real HPSS + FFT bands
  when extracted directly via Librosa).
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict
from dataclasses import dataclass
from typing import Iterable

import numpy as np

FEATURE_NAMES = (
    # Group A — Core musical & rhythm (6)
    "energy",
    "acousticness",
    "valence",
    "tempo",
    "danceability",
    "loudness",
    # Group B — Vocal & texture (4)
    "instrumentalness",
    "speechiness",
    "liveness",
    "key_norm",
    # Group C — Harmonic & temporal metadata (4)
    "mode",
    "time_sig_norm",
    "duration_norm",
    "year_norm",
    # Group D — Instrument & spectral feel (6)
    "vocals",
    "guitar",
    "drums",
    "bass",
    "brightness",
    "warmth",
    # Group E — Dynamics & vibe axes (4)
    "groove",
    "intensity",
    "chill",
    "euphoria",
)
VECTOR_DIM = len(FEATURE_NAMES)  # 24


def _clip01(value: float) -> float:
    return float(np.clip(value, 0.0, 1.0))


def normalize_tempo(value: float) -> float:
    """Normalize BPM values (assumed 60-200) into [0, 1]; pass through if already normalized."""
    return _clip01((value - 60.0) / 140.0) if value > 1.0 else _clip01(value)


def normalize_loudness(value: float) -> float:
    """Normalize dB loudness ([-60, 0]) into [0, 1]; pass through if already normalized."""
    return _clip01((value + 60.0) / 60.0) if value < 0.0 or value > 1.0 else _clip01(value)


def normalize_key(value: float) -> float:
    """Normalize pitch class [0, 11] into [0, 1]."""
    return _clip01(value / 11.0) if value > 1.0 else _clip01(value)


def normalize_time_signature(value: float) -> float:
    """Normalize time signature [3, 7] into [0, 1]."""
    return _clip01((value - 3.0) / 4.0) if value > 1.0 else _clip01(value)


def normalize_duration_ms(value: float) -> float:
    """Normalize track duration in ms ([60s, 420s]) into [0, 1]."""
    return _clip01((value - 60_000.0) / 360_000.0) if value > 1.0 else _clip01(value)


def normalize_year(value: float) -> float:
    """Normalize release year ([1950, 2026]) into [0, 1]."""
    return _clip01((value - 1950.0) / 76.0) if value > 1.0 else _clip01(value)


def compute_24d_features(raw: dict) -> dict[str, float]:
    """
    Build the complete normalized 24D feature dict from native Spotify/CSV fields
    or Librosa-extracted DSP fields. Any explicitly provided derived feature
    (e.g., HPSS guitar/drums or FFT bass/brightness/warmth) is preserved.
    """
    energy = _clip01(float(raw.get("energy", 0.5)))
    acousticness = _clip01(float(raw.get("acousticness", raw.get("acoustic", 0.5))))
    valence = _clip01(float(raw.get("valence", raw.get("mood", 0.5))))
    tempo = normalize_tempo(float(raw.get("tempo", 0.5)))
    danceability = _clip01(float(raw.get("danceability", 0.5)))
    loudness = normalize_loudness(float(raw.get("loudness", -10.0)))

    instrumentalness = _clip01(float(raw.get("instrumentalness", 0.15)))
    speechiness = _clip01(float(raw.get("speechiness", 0.05)))
    liveness = _clip01(float(raw.get("liveness", 0.15)))
    key_norm = normalize_key(float(raw.get("key_norm", raw.get("key", 5.0))))

    mode = _clip01(float(raw.get("mode", 1.0)))
    time_sig_norm = normalize_time_signature(float(raw.get("time_sig_norm", raw.get("time_signature", 4.0))))
    duration_norm = normalize_duration_ms(float(raw.get("duration_norm", raw.get("duration_ms", 210_000.0))))
    year_norm = normalize_year(float(raw.get("year_norm", raw.get("year", 2010.0))))

    # Derived instrument & spectral proxies (overridden when Librosa provides real DSP measurements)
    default_vocals = _clip01(0.7 * (1.0 - instrumentalness) + 0.3 * min(1.0, speechiness * 3.0))
    default_guitar = _clip01(
        energy * (1.0 - danceability) * (0.65 + 0.35 * (1.0 - acousticness))
        + 0.35 * acousticness * (1.0 - danceability)
    )
    default_drums = _clip01(0.6 * danceability + 0.4 * energy)
    default_bass = _clip01(0.55 * energy + 0.45 * loudness)
    default_brightness = _clip01(0.65 * (1.0 - acousticness) + 0.35 * energy)
    default_warmth = _clip01(0.6 * acousticness + 0.4 * (1.0 - energy))

    vocals = _clip01(float(raw.get("vocals", default_vocals)))
    guitar = _clip01(float(raw.get("guitar", default_guitar)))
    drums = _clip01(float(raw.get("drums", default_drums)))
    bass = _clip01(float(raw.get("bass", default_bass)))
    brightness = _clip01(float(raw.get("brightness", default_brightness)))
    warmth = _clip01(float(raw.get("warmth", default_warmth)))

    groove = _clip01(float(raw.get("groove", 0.6 * danceability + 0.4 * tempo)))
    intensity = _clip01(float(raw.get("intensity", 0.5 * energy + 0.3 * loudness + 0.2 * (1.0 - acousticness))))
    chill = _clip01(float(raw.get("chill", 0.5 * (1.0 - energy) + 0.3 * acousticness + 0.2 * (1.0 - tempo))))
    euphoria = _clip01(float(raw.get("euphoria", 0.55 * valence + 0.45 * energy)))

    return {
        "energy": energy,
        "acousticness": acousticness,
        "valence": valence,
        "tempo": tempo,
        "danceability": danceability,
        "loudness": loudness,
        "instrumentalness": instrumentalness,
        "speechiness": speechiness,
        "liveness": liveness,
        "key_norm": key_norm,
        "mode": mode,
        "time_sig_norm": time_sig_norm,
        "duration_norm": duration_norm,
        "year_norm": year_norm,
        "vocals": vocals,
        "guitar": guitar,
        "drums": drums,
        "bass": bass,
        "brightness": brightness,
        "warmth": warmth,
        "groove": groove,
        "intensity": intensity,
        "chill": chill,
        "euphoria": euphoria,
    }


def derive_extended_features(
    energy: float,
    acousticness: float,
    danceability: float,
    instrumentalness: float = 0.2,
    speechiness: float = 0.05,
) -> tuple[float, float, float]:
    """Legacy 3-tuple helper retained for callers requesting (vocals, guitar, drums)."""
    feats = compute_24d_features(
        {
            "energy": energy,
            "acousticness": acousticness,
            "danceability": danceability,
            "instrumentalness": instrumentalness,
            "speechiness": speechiness,
        }
    )
    return feats["vocals"], feats["guitar"], feats["drums"]


def to_feature_vector(features: dict) -> np.ndarray:
    """Convert any partial/full feature dict into a normalized 24D float32 vector in [0, 1]."""
    full = compute_24d_features(features)
    return np.array([full[name] for name in FEATURE_NAMES], dtype=np.float32)


def quantize_int8(vec: np.ndarray) -> np.ndarray:
    """
    Scalar-quantize a normalized [0, 1] vector to signed int8 [-127, 127].
    Cuts storage from 4 bytes/dim (float32) to 1 byte/dim (int8) -> 4x compression.
    """
    clipped = np.clip(vec.astype(np.float32), 0.0, 1.0)
    return np.rint(clipped * 254.0 - 127.0).astype(np.int8)


def dequantize_int8(vec_i8: np.ndarray) -> np.ndarray:
    """Dequantize signed int8 [-127, 127] back to float32 [0, 1]."""
    return ((vec_i8.astype(np.float32) + 127.0) / 254.0).astype(np.float32)


def _center_for_cosine_lsh(vec: np.ndarray) -> np.ndarray:
    """Center [0, 1] vectors around 0.5 before random-hyperplane hashing."""
    return vec.astype(np.float32) - 0.5


@dataclass(frozen=True)
class IndexedChunk:
    track_id: str
    start_sec: float
    end_sec: float


class LSHIndex:
    """Thread-safe, vectorized multi-table LSH index over 24D int8-quantized vectors."""

    def __init__(
        self,
        dim: int = VECTOR_DIM,
        num_tables: int = 8,
        num_bits: int = 10,
        seed: int = 42,
    ) -> None:
        self.dim = dim
        self.num_tables = num_tables
        self.num_bits = num_bits
        self.seed = seed

        rng = np.random.default_rng(seed)
        self._planes = rng.standard_normal((num_tables, num_bits, dim)).astype(np.float32)
        self._bit_weights = (1 << np.arange(num_bits, dtype=np.int32))

        self._lock = threading.RLock()
        self._vectors_i8 = np.empty((0, dim), dtype=np.int8)
        self._meta: list[IndexedChunk] = []
        self._tables: list[dict[int, np.ndarray]] = [{} for _ in range(num_tables)]

    def _hash_vector(self, table_idx: int, centered_vec: np.ndarray) -> int:
        projections = self._planes[table_idx] @ centered_vec
        bits = (projections >= 0).astype(np.int32)
        return int(np.dot(bits, self._bit_weights))

    def _hash_matrix(self, table_idx: int, centered_matrix: np.ndarray) -> np.ndarray:
        projections = centered_matrix @ self._planes[table_idx].T
        bits = (projections >= 0).astype(np.int32)
        return bits @ self._bit_weights

    def rebuild(self, chunks: Iterable[dict]) -> dict:
        meta: list[IndexedChunk] = []
        rows_i8: list[np.ndarray] = []

        for c in chunks:
            raw = c["vector_i8"]
            vec_i8 = (
                raw.astype(np.int8, copy=False)
                if isinstance(raw, np.ndarray)
                else np.frombuffer(raw, dtype=np.int8)
            )
            if vec_i8.shape != (self.dim,):
                continue
            rows_i8.append(vec_i8)
            meta.append(
                IndexedChunk(
                    track_id=str(c["track_id"]),
                    start_sec=float(c.get("start_sec", 0.0)),
                    end_sec=float(c.get("end_sec", 0.0)),
                )
            )

        if rows_i8:
            matrix_i8 = np.vstack(rows_i8).astype(np.int8, copy=False)
            centered = _center_for_cosine_lsh(dequantize_int8(matrix_i8))
            new_tables: list[dict[int, np.ndarray]] = []
            for t in range(self.num_tables):
                buckets: dict[int, list[int]] = defaultdict(list)
                hashes = self._hash_matrix(t, centered)
                for idx, h in enumerate(hashes):
                    buckets[int(h)].append(idx)
                new_tables.append(
                    {h: np.asarray(idxs, dtype=np.int32) for h, idxs in buckets.items()}
                )
        else:
            matrix_i8 = np.empty((0, self.dim), dtype=np.int8)
            new_tables = [{} for _ in range(self.num_tables)]

        with self._lock:
            self._vectors_i8 = matrix_i8
            self._meta = meta
            self._tables = new_tables

        return self.stats()

    def search(
        self,
        query_vec: np.ndarray,
        limit: int = 10,
        exclude_track_id: str | None = None,
        exclude_track_ids: set[str] | None = None,
        multi_probe: bool = True,
        max_candidates: int = 2048,
    ) -> dict:
        t0 = time.perf_counter()

        q_float = np.clip(query_vec.astype(np.float32), 0.0, 1.0)
        q_centered = _center_for_cosine_lsh(q_float)
        q_norm = float(np.linalg.norm(q_float))
        if q_norm == 0.0:
            q_norm = 1e-8

        with self._lock:
            total_indexed = len(self._meta)
            if total_indexed == 0:
                return {
                    "results": [],
                    "candidates_scanned": 0,
                    "total_indexed": 0,
                    "latency_ms": round((time.perf_counter() - t0) * 1000.0, 3),
                    "index_type": "multi_table_lsh_int8_24d",
                }

            cand_arrays: list[np.ndarray] = []
            approx_count = 0
            for t in range(self.num_tables):
                table = self._tables[t]
                base_hash = self._hash_vector(t, q_centered)

                primary = table.get(base_hash)
                if primary is not None:
                    cand_arrays.append(primary)
                    approx_count += len(primary)

                if multi_probe and approx_count < max_candidates:
                    for b in range(self.num_bits):
                        neighbor = table.get(base_hash ^ (1 << b))
                        if neighbor is not None:
                            cand_arrays.append(neighbor)
                            approx_count += len(neighbor)
                            if approx_count >= max_candidates:
                                break

            if not cand_arrays:
                return {
                    "results": [],
                    "candidates_scanned": 0,
                    "total_indexed": total_indexed,
                    "latency_ms": round((time.perf_counter() - t0) * 1000.0, 3),
                    "index_type": "multi_table_lsh_int8_24d",
                }

            cand_idx = np.unique(np.concatenate(cand_arrays))
            cand_float = dequantize_int8(self._vectors_i8[cand_idx])
            norms = np.linalg.norm(cand_float, axis=1)
            norms = np.where(norms == 0.0, 1e-8, norms)
            sims = (cand_float @ q_float) / (norms * q_norm)

            excluded = set(exclude_track_ids) if exclude_track_ids else set()
            if exclude_track_id:
                excluded.add(exclude_track_id)

            k_scan = min(len(sims), max(limit * 4, 64) + len(excluded))
            if len(sims) > k_scan:
                top_local = np.argpartition(sims, -k_scan)[-k_scan:]
                top_local = top_local[np.argsort(sims[top_local])[::-1]]
            else:
                top_local = np.argsort(sims)[::-1]

            best_by_track: dict[str, tuple[float, IndexedChunk, np.ndarray]] = {}
            for local_pos in top_local:
                raw_idx = int(cand_idx[local_pos])
                chunk = self._meta[raw_idx]
                if chunk.track_id in excluded:
                    continue
                score = float(sims[local_pos])
                prev = best_by_track.get(chunk.track_id)
                if prev is None or score > prev[0]:
                    best_by_track[chunk.track_id] = (score, chunk, cand_float[local_pos])

        ranked = sorted(best_by_track.values(), key=lambda item: item[0], reverse=True)[: max(1, limit)]
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        return {
            "results": [
                {
                    "track_id": chunk.track_id,
                    "similarity": round(score, 4),
                    "matched_start_sec": round(chunk.start_sec, 2),
                    "matched_end_sec": round(chunk.end_sec, 2),
                    "features": {
                        name: round(float(vec[i]), 4)
                        for i, name in enumerate(FEATURE_NAMES)
                    },
                    "audio_analyzed": True,
                }
                for score, chunk, vec in ranked
            ],
            "candidates_scanned": int(len(cand_idx)),
            "total_indexed": total_indexed,
            "latency_ms": round(elapsed_ms, 3),
            "index_type": "multi_table_lsh_int8_24d",
        }

    def stats(self) -> dict:
        with self._lock:
            n_chunks = len(self._meta)
            unique_tracks = len({m.track_id for m in self._meta})
            i8_bytes = int(self._vectors_i8.nbytes)
            f32_equivalent = n_chunks * self.dim * 4
            buckets = sum(len(t) for t in self._tables)
            return {
                "index_type": "multi_table_lsh_int8_24d",
                "vector_dim": self.dim,
                "chunks_indexed": n_chunks,
                "unique_tracks": unique_tracks,
                "num_tables": self.num_tables,
                "num_bits": self.num_bits,
                "total_non_empty_buckets": buckets,
                "vector_memory_bytes": i8_bytes,
                "float32_equivalent_bytes": f32_equivalent,
                "compression_ratio": round(f32_equivalent / i8_bytes, 2) if i8_bytes > 0 else 4.0,
            }


global_index = LSHIndex()
global_catalog_index = LSHIndex()
