"""
http_client.py — polite HTTP access with retries and resumable downloads (standard library only).

- A generic User-Agent (no personal data) and a minimum pause between requests.
- Retries on 429 / 5xx and network errors, honouring the server's Retry-After header,
  otherwise exponential back-off (2, 4, 8, 16 s).
- download_resumable(): writes to <file>.part and continues an interrupted download with an
  HTTP Range request. If the server ignores Range, it restarts cleanly. The file is renamed
  into place only when its size equals the size announced by the server.
"""

from __future__ import annotations

import time
import urllib.error
import urllib.request
from pathlib import Path

RETRY_STATUSES = {429, 500, 502, 503, 504}


class SimulatedInterruption(Exception):
    """Raised on purpose during tests to imitate a dropped connection."""


class IncompleteDownload(Exception):
    pass


class HttpClient:
    def __init__(self, user_agent: str, max_attempts: int = 5, min_interval: float = 1.0,
                 sleep=time.sleep, log=print):
        self.user_agent = user_agent
        self.max_attempts = max_attempts
        self.min_interval = min_interval
        self.sleep = sleep
        self.log = log
        self.retries = 0
        self._last = 0.0

    def open(self, url: str, headers: dict | None = None):
        """Return (status, lower-case headers, response). The caller closes the response."""
        for attempt in range(1, self.max_attempts + 1):
            pause = self.min_interval - (time.monotonic() - self._last)
            if pause > 0:
                self.sleep(pause)
            self._last = time.monotonic()
            request = urllib.request.Request(url, headers={"User-Agent": self.user_agent, **(headers or {})})
            try:
                response = urllib.request.urlopen(request, timeout=60)
                return response.status, {k.lower(): v for k, v in response.headers.items()}, response
            except urllib.error.HTTPError as error:
                if error.code in RETRY_STATUSES and attempt < self.max_attempts:
                    retry_after = error.headers.get("Retry-After") if error.headers else None
                    wait = float(retry_after) if retry_after and retry_after.isdigit() else 2 ** attempt
                    self.retries += 1
                    self.log(f"  HTTP {error.code}; retry {attempt}/{self.max_attempts - 1} in {wait:.0f} s")
                    self.sleep(wait)
                    continue
                raise
            except urllib.error.URLError as error:
                if attempt < self.max_attempts:
                    self.retries += 1
                    self.log(f"  Network error ({error.reason}); retry in {2 ** attempt} s")
                    self.sleep(2 ** attempt)
                    continue
                raise
        raise RuntimeError("unreachable")

    def get_bytes(self, url: str) -> tuple[bytes, dict]:
        status, headers, response = self.open(url)
        with response:
            return response.read(), headers


def download_resumable(client, url: str, final_path: Path, interrupt_after_bytes: int | None = None,
                       chunk_size: int = 65536, extra_headers: dict | None = None) -> dict:
    """Download url to final_path via final_path.part, resuming a partial file if present."""
    final_path.parent.mkdir(parents=True, exist_ok=True)
    part = final_path.with_name(final_path.name + ".part")
    offset = part.stat().st_size if part.exists() else 0
    request_headers = dict(extra_headers or {})
    if offset:
        request_headers["Range"] = f"bytes={offset}-"
    try:
        status, headers, response = client.open(url, request_headers or None)
    except urllib.error.HTTPError as error:
        if error.code == 416 and offset:          # range not satisfiable: start again
            part.unlink()
            return download_resumable(client, url, final_path, interrupt_after_bytes, chunk_size, extra_headers)
        raise

    if offset and status == 206:
        mode, resumed_from = "ab", offset
        total = int(headers.get("content-range", "/0").rsplit("/", 1)[-1] or 0) or None
    else:                                          # fresh download, or server ignored Range
        mode, resumed_from = "wb", 0
        total = int(headers.get("content-length") or 0) or None

    written = 0
    with response, open(part, mode) as out:
        while True:
            data = response.read(chunk_size)
            if not data:
                break
            out.write(data)
            written += len(data)
            if interrupt_after_bytes and written >= interrupt_after_bytes:
                raise SimulatedInterruption(f"simulated interruption after {written} bytes")
    size = part.stat().st_size
    if total and size != total:
        raise IncompleteDownload(f"received {size} of {total} bytes; .part kept for resumption")
    part.replace(final_path)
    return {"http_status": status, "resumed_from_byte": resumed_from, "bytes": size,
            "bytes_expected": total, "content_type": headers.get("content-type", "")}
