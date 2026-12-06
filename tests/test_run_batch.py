"""
OFFLINE tests for src/acquisition/run_batch.py — no network, no real catalogue.

A fake Commons server (in memory) serves the API record and a synthetic WebM file. Every test runs in
a temporary project folder. The real catalogue is fingerprinted before/after as a safeguard.

    python -m unittest tests.test_run_batch -v
"""

from __future__ import annotations

import copy
import hashlib
import io as pyio
import json
import struct
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from src.acquisition import batch_definitions
from src.acquisition.adapters import commons
from src.acquisition.http_client import HttpClient
from src.acquisition.media_probe import probe_webm
from src.acquisition.run_batch import BatchRunner, SimulatedCrash
from src.catalogue import catalogue_io as cio
from src.catalogue.validate_catalogue import validate
from tests.test_validate_catalogue import fingerprint_real_catalogue

REAL = {}
TITLE = batch_definitions.DANSE_SERPENTINE
MEDIA_URL = ("https://upload.wikimedia.org/wikipedia/commons/transcoded/1/11/"
             "Danse_serpentine_%28Lumi%C3%A8re%2C_1897%29.webm/"
             "Danse_serpentine_%28Lumi%C3%A8re%2C_1897%29.webm.480p.vp9.webm")


def setUpModule():
    REAL.update(fingerprint_real_catalogue())


def tearDownModule():
    if fingerprint_real_catalogue() != REAL:
        raise AssertionError("The REAL catalogue changed during the tests!")


# ---------------------------------------------------------------- synthetic media + API record
def element(element_id: bytes, payload: bytes) -> bytes:
    return element_id + b"\x01" + len(payload).to_bytes(7, "big") + payload


def synthetic_webm(padding: int = 300_000) -> bytes:
    info = element(b"\x2a\xd7\xb1", (1_000_000).to_bytes(3, "big")) + element(b"\x44\x89", struct.pack(">d", 52791.0))
    video = element(b"\xb0", (640).to_bytes(2, "big")) + element(b"\xba", (480).to_bytes(2, "big"))
    tracks = element(b"\xae", element(b"\x83", b"\x01") + element(b"\xe0", video))
    segment = element(b"\x15\x49\xa9\x66", info) + element(b"\x16\x54\xae\x6b", tracks) + \
        element(b"\x1f\x43\xb6\x75", b"\x00" * padding)
    return element(b"\x1a\x45\xdf\xa3", element(b"\x42\x82", b"webm")) + element(b"\x18\x53\x80\x67", segment)


MEDIA = synthetic_webm()


def api_record(licence="Public domain", copyrighted="False", categories=()) -> bytes:
    return json.dumps({"query": {"pages": [{
        "title": TITLE, "fullurl": "https://commons.wikimedia.org/wiki/File:Danse_serpentine_(Lumi%C3%A8re,_1897).webm",
        "categories": [{"title": c} for c in categories],
        "videoinfo": [{
            "url": "https://upload.wikimedia.org/wikipedia/commons/1/11/Danse_serpentine_%28Lumi%C3%A8re%2C_1897%29.webm?utm_source=x",
            "size": 158536940, "width": 1366, "height": 1024, "duration": 52.791, "mime": "video/webm",
            "sha1": "afbad52bc3e5dd8d1c1bb3e49dda179edb063d39", "timestamp": "2024-08-24T02:38:42Z",
            "mediatype": "VIDEO",
            "derivatives": [{"src": MEDIA_URL, "transcodekey": "480p.vp9.webm", "width": 640, "height": 480}],
            "extmetadata": {k: {"value": v} for k, v in {
                "LicenseShortName": licence, "License": "pd", "Copyrighted": copyrighted,
                "AttributionRequired": "false", "Artist": "Unknown filmmaker, produced by the Lumière brothers",
                "Credit": "<i>Lumière! Le Cinématographe (1895–1905)</i>", "DateTimeOriginal": "1897",
                "ImageDescription": "<i>Serpentine Dance</i>"}.items()},
        }],
    }]}}).encode("utf-8")


class FakeResponse(pyio.BytesIO):
    pass


class FakeClient:
    """Imitates HttpClient: serves the API record and the media (with or without Range support)."""

    def __init__(self, record: bytes, honour_range: bool = True):
        self.record, self.honour_range, self.calls = record, honour_range, []

    def get_bytes(self, url):
        self.calls.append(("GET", url, None))
        return self.record, {"content-type": "application/json"}

    def open(self, url, headers=None):
        self.calls.append(("OPEN", url, dict(headers or {})))
        assert url == MEDIA_URL
        rng = (headers or {}).get("Range")
        if rng and self.honour_range:
            start = int(rng[len("bytes="):-1])
            body = MEDIA[start:]
            return 206, {"content-range": f"bytes {start}-{len(MEDIA) - 1}/{len(MEDIA)}",
                         "content-length": str(len(body)), "content-type": "video/webm"}, FakeResponse(body)
        return 200, {"content-length": str(len(MEDIA)), "content-type": "video/webm"}, FakeResponse(MEDIA)


class BatchTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        self.definition = copy.deepcopy(batch_definitions.BATCHES["COS-BAT-00001"])
        self.cat = self.root / "data" / "catalogue"
        self.cat.mkdir(parents=True)

    def tearDown(self):
        # make read-only files writable so the temporary folder can be removed on Windows
        for path in self.root.rglob("*"):
            if path.is_file():
                path.chmod(0o666)
        self._tmp.cleanup()

    def runner(self, client, **kw):
        return BatchRunner(self.root, "COS-BAT-00001", self.definition, client, log=lambda *a: None, **kw)

    def manifest(self):
        return {r["row"]: r for r in BatchRunner(self.root, "COS-BAT-00001", self.definition, None).read_manifest()}

    def table(self, name):
        return cio.read_rows(name, self.cat)

    # ---- the normal path ----
    def test_full_run_registers_one_source_and_skips_repeated_row(self):
        result = self.runner(FakeClient(api_record())).run()
        self.assertTrue(result["completed"])
        m = self.manifest()
        self.assertEqual(m["1"]["status"], "registered")
        self.assertEqual(m["2"]["status"], "skipped_duplicate")
        self.assertIn("repeats manifest row 1", m["2"]["last_error"])
        self.assertEqual(len(self.table("sources")), 1)
        f = self.table("source_files")[0]
        self.assertEqual(f["file_role"], "access_copy")
        self.assertEqual(f["sha256"], hashlib.sha256(MEDIA).hexdigest())
        self.assertEqual(int(f["file_size_bytes"]), len(MEDIA))
        self.assertIn("afbad52bc3e5dd8d1c1bb3e49dda179edb063d39", f["notes"])   # original preserved
        props = {p["name"]: p for p in self.table("properties")}
        self.assertEqual(props["duration_s"]["value"], "52.791")
        self.assertEqual(props["width_px"]["measurement_basis"], "direct")
        self.assertEqual(props["mechanism_family"]["verification_status"], "proposed")
        self.assertEqual(self.table("sources")[0]["primary_mechanism_family"], "unclassified")
        self.assertEqual(validate(self.root).errors, [])

    def test_rerun_is_idempotent(self):
        self.runner(FakeClient(api_record())).run()
        before = {p.name: p.read_bytes() for p in self.cat.glob("*.csv")}
        client = FakeClient(api_record())
        self.runner(client).run()
        self.assertEqual(client.calls, [])                     # nothing requested again
        self.assertEqual(before, {p.name: p.read_bytes() for p in self.cat.glob("*.csv")})

    # ---- duplicate detection ----
    def test_existing_source_is_skipped_without_network(self):
        self.runner(FakeClient(api_record())).run()
        # a second batch definition listing the same film
        (self.cat / "batches" / "COS-BAT-00001" / "manifest.csv").unlink()
        client = FakeClient(api_record())
        BatchRunner(self.root, "COS-BAT-00001", self.definition, client, log=lambda *a: None).run()
        self.assertEqual(client.calls, [])
        self.assertIn("already registered as COS-SRC-00001", self.manifest()["1"]["last_error"])
        self.assertEqual(len(self.table("sources")), 1)

    def test_identical_file_content_is_flagged_not_registered(self):
        cio.write_rows("source_files", [{"file_id": "COS-FIL-00009", "item_id": "COS-SRC-00009",
                                         "sha256": hashlib.sha256(MEDIA).hexdigest()}], self.cat)
        self.runner(FakeClient(api_record())).run()
        self.assertEqual(self.manifest()["1"]["status"], "failed")
        self.assertIn("possible_duplicate:COS-FIL-00009", self.manifest()["1"]["last_error"])
        self.assertEqual(self.table("sources"), [])

    # ---- licence verification ----
    def test_licence_failure_downloads_nothing(self):
        client = FakeClient(api_record(licence="All rights reserved", copyrighted="True"))
        self.runner(client).run()
        self.assertEqual(self.manifest()["1"]["status"], "licence_failed")
        self.assertFalse(any(c[0] == "OPEN" for c in client.calls))
        self.assertEqual(self.table("sources"), [])

    def test_deletion_request_category_blocks_download(self):
        client = FakeClient(api_record(categories=["Category:Deletion requests November 2026"]))
        self.runner(client).run()
        self.assertEqual(self.manifest()["1"]["status"], "licence_failed")
        self.assertFalse(any(c[0] == "OPEN" for c in client.calls))

    # ---- failure recovery ----
    def test_interrupted_download_resumes_with_range(self):
        first = self.runner(FakeClient(api_record()), interrupt_after_bytes=100_000).run()
        self.assertFalse(first["completed"])
        m = self.manifest()["1"]
        self.assertEqual(m["status"], "reviewed_accept")
        self.assertIn("SimulatedInterruption", m["last_error"])
        part = next((self.cat / "batches" / "COS-BAT-00001" / "staging").rglob("*.part"))
        self.assertGreaterEqual(part.stat().st_size, 100_000)
        client = FakeClient(api_record())
        self.assertTrue(self.runner(client).run()["completed"])
        ranges = [c[2].get("Range") for c in client.calls if c[0] == "OPEN"]
        self.assertTrue(ranges and ranges[0].startswith("bytes="))
        self.assertEqual(self.table("source_files")[0]["sha256"], hashlib.sha256(MEDIA).hexdigest())
        self.assertEqual(validate(self.root).errors, [])

    def test_server_ignoring_range_restarts_cleanly(self):
        self.runner(FakeClient(api_record()), interrupt_after_bytes=100_000).run()
        self.assertTrue(self.runner(FakeClient(api_record(), honour_range=False)).run()["completed"])
        self.assertEqual(self.table("source_files")[0]["sha256"], hashlib.sha256(MEDIA).hexdigest())

    def test_crash_after_download_before_tables(self):
        result = self.runner(FakeClient(api_record()), crash_after_tables=0).run()   # 0 => crash not reached
        self.assertTrue(result["completed"])  # sanity: 0 means no crash
        # real crash before any table: interrupt right after journal is written
        self.tearDown(); self.setUp()
        with mock.patch.object(BatchRunner, "apply_journal", side_effect=SimulatedCrash("before tables")):
            self.runner(FakeClient(api_record())).run()
        journal = self.cat / "batches" / "COS-BAT-00001" / "registration_journal.json"
        self.assertTrue(journal.exists())
        self.assertEqual(self.table("sources"), [])
        self.assertTrue(self.runner(FakeClient(api_record())).run()["completed"])
        self.assertFalse(journal.exists())
        self.assertEqual(len(self.table("sources")), 1)
        self.assertEqual(validate(self.root).errors, [])

    def test_partial_registration_is_detected_then_repaired(self):
        self.runner(FakeClient(api_record()), crash_after_tables=2).run()   # processes + source_files written
        report = validate(self.root)
        self.assertTrue(any("belongs to unknown source" in e for e in report.errors), report.errors)
        self.assertEqual(self.table("sources"), [])
        client = FakeClient(api_record())
        self.assertTrue(self.runner(client).run()["completed"])
        self.assertEqual(client.calls, [])                      # repair needs no network
        self.assertEqual(len(self.table("source_files")), 1)    # no duplicated rows after repair
        self.assertEqual(len(self.table("processes")), 2)
        self.assertEqual(validate(self.root).errors, [])


class HttpRetryTest(unittest.TestCase):
    def test_429_then_success_honours_retry_after(self):
        waits = []
        ok = mock.MagicMock(status=200, headers={"Content-Type": "application/json"})
        ok.read.return_value = b"{}"
        ok.__enter__.return_value = ok
        error = urllib.error.HTTPError("u", 429, "Too Many Requests", {"Retry-After": "7"}, None)
        with mock.patch("urllib.request.urlopen", side_effect=[error, error, ok]):
            client = HttpClient("test", sleep=waits.append, min_interval=0, log=lambda *a: None)
            body, _ = client.get_bytes("https://example.org")
        self.assertEqual(body, b"{}")
        self.assertEqual(client.retries, 2)
        self.assertEqual([w for w in waits if w >= 1], [7.0, 7.0])


class ProbeTest(unittest.TestCase):
    def test_probe_synthetic_webm(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "t.webm"
            path.write_bytes(MEDIA)
            self.assertEqual(probe_webm(path), {"width_px": 640, "height_px": 480, "duration_s": 52.791,
                                                "doc_type": "webm"})


if __name__ == "__main__":
    unittest.main()
