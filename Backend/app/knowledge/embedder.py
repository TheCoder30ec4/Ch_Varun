"""Text embeddings: fastembed in production, a deterministic hash backend for tests."""
from __future__ import annotations

import hashlib
import math
import re
import threading

from app.config import settings

_model = None
_lock = threading.Lock()


def _fastembed_model():
    global _model
    with _lock:
        if _model is None:
            from fastembed import TextEmbedding

            _model = TextEmbedding(
                model_name=settings.embedding_model,
                cache_dir=settings.embedding_cache_dir or None,
            )
        return _model


def _fake_vector(text: str, dim: int) -> list[float]:
    """Hashed bag-of-words, L2-normalised: texts sharing words land close together."""
    vec = [0.0] * dim
    for tok in re.findall(r"\w+", text.lower()):
        h = int.from_bytes(hashlib.sha256(tok.encode()).digest()[:8], "big")
        vec[h % dim] += 1.0 if (h >> 63) & 1 else -1.0
    norm = math.sqrt(sum(x * x for x in vec))
    if norm == 0:
        vec[0], norm = 1.0, 1.0
    return [x / norm for x in vec]


def embed(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    if settings.embedding_backend == "fake":
        return [_fake_vector(t, settings.embedding_dim) for t in texts]
    return [v.tolist() for v in _fastembed_model().embed(texts)]
