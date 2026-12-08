"""Streaming filter that removes <think>…</think> blocks, even when tags span chunks."""
from __future__ import annotations

_OPEN, _CLOSE = "<think>", "</think>"


def _partial_suffix(s: str, tag: str) -> int:
    """Length of the longest suffix of s that is a proper prefix of tag."""
    for n in range(min(len(tag) - 1, len(s)), 0, -1):
        if s.endswith(tag[:n]):
            return n
    return 0


class ThinkStripper:
    def __init__(self) -> None:
        self._buf = ""
        self._in_think = False

    def feed(self, chunk: str) -> str:
        self._buf += chunk
        out: list[str] = []
        while True:
            if self._in_think:
                i = self._buf.find(_CLOSE)
                if i == -1:
                    keep = _partial_suffix(self._buf, _CLOSE)
                    self._buf = self._buf[len(self._buf) - keep:] if keep else ""
                    break
                self._buf = self._buf[i + len(_CLOSE):]
                self._in_think = False
            else:
                i = self._buf.find(_OPEN)
                if i == -1:
                    keep = _partial_suffix(self._buf, _OPEN)
                    cut = len(self._buf) - keep
                    out.append(self._buf[:cut])
                    self._buf = self._buf[cut:]
                    break
                out.append(self._buf[:i])
                self._buf = self._buf[i + len(_OPEN):]
                self._in_think = True
        return "".join(out)

    def flush(self) -> str:
        """End of stream: release a held partial tag (not a real tag), drop unfinished thinking."""
        rest = "" if self._in_think else self._buf
        self._buf = ""
        self._in_think = False
        return rest
