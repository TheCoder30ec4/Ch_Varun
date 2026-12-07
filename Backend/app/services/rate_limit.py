"""In-memory sliding-window rate limiter, keyed by client IP.

ponytail: per-process state; use a shared store (Redis) if running >1 worker.
"""
from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

_hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)
_lock = threading.Lock()


def reset() -> None:
    with _lock:
        _hits.clear()


def rate_limit(name: str, limit: int, window_s: int):
    """FastAPI dependency: 429 after `limit` calls per `window_s` seconds per IP."""

    def dep(request: Request) -> None:
        key = (name, request.client.host if request.client else "unknown")
        now = time.monotonic()
        with _lock:
            q = _hits[key]
            while q and now - q[0] >= window_s:
                q.popleft()
            if len(q) >= limit:
                retry = max(1, int(window_s - (now - q[0])))
                raise HTTPException(
                    status.HTTP_429_TOO_MANY_REQUESTS,
                    "Too many requests. Try again later.",
                    headers={"Retry-After": str(retry)},
                )
            q.append(now)

    return dep
