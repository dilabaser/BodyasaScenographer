"""
OFFLINE tests for discovery run-archiving and contact-sheet thumbnail handling.

Everything happens in temporary folders; the real discovery output and catalogue are fingerprinted
before/after. The browser test uses only unreachable local thumbnail URLs (127.0.0.1, closed port), so
it makes no external request; it is skipped if headless Chrome/Selenium cannot start.

    python -m unittest tests.test_discovery_contact_sheet -v
"""

from __future__ import annotations

import csv
import hashlib
import json
import re
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from src.acquisition import contact_sheet
from src.acquisition.discovery import FIELDS, Discovery
from src.catalogue import catalogue_io as cio

REAL_DISCOVERY = cio.CATALOGUE_DIR / "batches" / "AOS-BAT-00001"


def fingerprint() -> dict:
    paths = [p for p in list(REAL_DISCOVERY.rglob("*")) + list(cio.CATALOGUE_DIR.glob("*.csv")) if p.is_file()]
    return {p.as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}


BEFORE = {}


def setUpModule():
    BEFORE.update(fingerprint())


def tearDownModule():
    after = fingerprint()
    # files may be ADDED by the still-running real discovery, but none may change or disappear
    changed = [p for p, h in BEFORE.items() if after.get(p) != h]
    if changed:
        raise AssertionError(f"Real discovery/catalogue files changed during tests: {changed[:3]}")


EMPTY_PLAN = {"max_lookups_per_query": 1, "max_3d_bytes": 1, "categories": {}, "steps": []}


class ArchivingTests(unittest.TestCase):
    def test_previous_run_is_archived_not_deleted(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            out = root / "data/catalogue/batches/TEST-BAT/discovery"
            (out / "evidence/met").mkdir(parents=True)
            (out / "evidence/met/1.json").write_text('{"objectID": 1}', encoding="utf-8")
            (out / "discovery_manifest.csv").write_text("cand_id\nOLD-1\n", encoding="utf-8")
            Discovery("TEST-BAT", EMPTY_PLAN, root=root, client=object(), log=lambda *a: None).run()
            runs = list((root / "data/catalogue/batches/TEST-BAT/discovery_runs").iterdir())
            self.assertEqual(len(runs), 1)
            self.assertEqual((runs[0] / "evidence/met/1.json").read_text(encoding="utf-8"), '{"objectID": 1}')
            self.assertIn("OLD-1", (runs[0] / "discovery_manifest.csv").read_text(encoding="utf-8"))
            self.assertTrue((out / "discovery_manifest.csv").exists())          # new run written
            self.assertTrue((out / "discovery_log.json").exists())

    def test_two_reruns_keep_both_previous_runs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for _ in range(3):
                Discovery("TEST-BAT", EMPTY_PLAN, root=root, client=object(), log=lambda *a: None).run()
                time.sleep(1.1)                                                  # distinct timestamps
            runs = list((root / "data/catalogue/batches/TEST-BAT/discovery_runs").iterdir())
            self.assertEqual(len(runs), 2)


def fake_manifest(root: Path, rows: list[dict]) -> None:
    path = root / "data/catalogue/batches/TEST-BAT/discovery/discovery_manifest.csv"
    path.parent.mkdir(parents=True)
    with open(path, "w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS)
        writer.writeheader()
        for r in rows:
            writer.writerow({f: r.get(f, "") for f in FIELDS})


ROWS = [
    {"cand_id": "TEST-BAT-C001", "category": "A", "provider": "met", "title": "Broken thumbnail item",
     "creator": "X", "thumbnail_url": "http://127.0.0.1:9/missing.jpg", "download_eligibility": "eligible",
     "licence": "CC0-1.0", "page_url": "https://example.org/1", "relevance_note": "mentions 'stage'"},
    {"cand_id": "TEST-BAT-C002", "category": "B", "provider": "openverse", "title": "Reference only item",
     "creator": "Y", "thumbnail_url": "", "download_eligibility": "reference_only", "licence": "CC BY 2.0",
     "underlying_work_rights": "uncertain", "page_url": "https://example.org/2"},
    {"cand_id": "TEST-BAT-C003", "category": "D", "provider": "sketchfab", "title": "Second broken <thumb> & title",
     "creator": "Z", "thumbnail_url": "http://127.0.0.1:9/also-missing.png",
     "download_eligibility": "eligible_requires_account", "licence": "CC0", "page_url": "https://example.org/3"},
]


class ContactSheetTests(unittest.TestCase):
    def build(self, tmp: Path) -> Path:
        fake_manifest(tmp, ROWS)
        with mock.patch.object(cio, "CATALOGUE_DIR", tmp / "data/catalogue"), \
                mock.patch.object(cio, "PROJECT_ROOT", tmp):
            contact_sheet.build("TEST-BAT", {"A": "Drawings", "B": "Contemporary", "D": "3D"})
        return tmp / "data/catalogue/batches/TEST-BAT/review/contact_sheet.html"

    def test_all_candidates_embedded_and_escaped(self):
        with tempfile.TemporaryDirectory() as tmp:
            page = self.build(Path(tmp)).read_text(encoding="utf-8")
            data = json.loads(re.search(r'<script type="application/json" id="data">(.*?)</script>', page, re.S).group(1))
            self.assertEqual([r["cand_id"] for r in data], ["TEST-BAT-C001", "TEST-BAT-C002", "TEST-BAT-C003"])
            self.assertIn("addEventListener('error'", page)         # broken thumbnail fallback present
            self.assertNotIn("<thumb>", page.split('id="data">')[0])  # no raw markup injected in template

    def test_broken_thumbnails_keep_candidates_in_browser(self):
        try:
            from selenium import webdriver
            options = webdriver.ChromeOptions()
            options.add_argument("--headless=new")
            driver = webdriver.Chrome(options=options)
        except Exception as error:                                   # pragma: no cover
            self.skipTest(f"headless Chrome not available: {type(error).__name__}")
        try:
            with tempfile.TemporaryDirectory() as tmp:
                page = self.build(Path(tmp))
                driver.get(page.resolve().as_uri())
                time.sleep(2)                                        # let the image requests fail
                cards = driver.find_elements("css selector", ".card")
                self.assertEqual(len(cards), 3)                      # nobody removed
                notes = [e.text for e in driver.find_elements("css selector", ".card .thumb span")]
                self.assertEqual(sum("thumbnail could not be loaded" in t for t in notes), 2)  # broken -> note
                self.assertEqual(notes.count("no thumbnail"), 1)
                self.assertEqual(len(driver.find_elements("css selector", ".card .thumb img")), 0)
                ref_select = cards[1].find_element("css selector", "button[data-v=select]")
                self.assertFalse(ref_select.is_enabled())            # reference_only cannot be selected
                self.assertIn("3 candidates", driver.find_element("tag name", "h1").text)
        finally:
            driver.quit()


if __name__ == "__main__":
    unittest.main()
