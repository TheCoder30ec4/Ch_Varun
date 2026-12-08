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

# Idle keys (newest hit older than the window) are dropped every PRUNE_EVERY calls.
PRUNE_EVERY = 200
_calls = 0


def _prune(now: float, window_s: int) -> None:
    for k in [k for k, q in _hits.items() if not q or now - q[-1] >= window_s]:
        del _hits[k]


def reset() -> None:
    global _calls
    with _lock:
        _hits.clear()
        _calls = 0


def rate_limit(name: str, limit: int, window_s: int):
    """FastAPI dependency: 429 after `limit` calls per `window_s` seconds per IP."""

    def dep(request: Request) -> None:
        key = (name, request.client.host if request.client else "unknown")
        now = time.monotonic()
        global _calls
        with _lock:
            _calls += 1
            if _calls % PRUNE_EVERY == 0:
                _prune(now, window_s)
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
