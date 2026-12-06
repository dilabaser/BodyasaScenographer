"""
OFFLINE tests for src/acquisition/acquire_images.py (fake museum server, temporary catalogue).

    python -m unittest tests.test_acquire_images -v
"""

from __future__ import annotations

import csv
import io as pyio
import json
import struct
import tempfile
import unittest
from pathlib import Path

from src.acquisition.acquire_images import ImageAcquisition
from src.acquisition.discovery import FIELDS
from src.catalogue import catalogue_io as cio
from src.catalogue.validate_catalogue import validate
from tests.test_validate_catalogue import fingerprint_real_catalogue

REAL = {}
B = "AOS-BAT-09999"


def setUpModule():
    REAL.update(fingerprint_real_catalogue())


def tearDownModule():
    if fingerprint_real_catalogue() != REAL:
        raise AssertionError("The REAL catalogue changed during the tests!")


def jpeg(w: int, h: int, salt: bytes) -> bytes:
    sof = b"\xff\xc0" + struct.pack(">H", 17) + b"\x08" + struct.pack(">HH", h, w) + b"\x03" + b"\x00" * 9
    return b"\xff\xd8" + sof + salt * 50 + b"\xff\xd9"


MEDIA = {"https://img/met1.jpg": jpeg(800, 600, b"a"), "https://img/met3.jpg": jpeg(700, 500, b"c"),
         "https://iiif/aic-img/full/1686,/0/default.jpg": jpeg(1686, 1200, b"b"),
         "https://img/cma2.jpg": jpeg(900, 900, b"d")}
RECORDS = {
    "https://collectionapi.metmuseum.org/public/collection/v1/objects/1":
        {"objectID": 1, "isPublicDomain": True, "primaryImage": "https://img/met1.jpg"},
    "https://collectionapi.metmuseum.org/public/collection/v1/objects/3":
        {"objectID": 3, "isPublicDomain": False, "primaryImage": "https://img/met3.jpg"},   # licence changed
    "https://api.artic.edu/api/v1/artworks/2?fields=id,title,is_public_domain,image_id,artist_display,date_display,thumbnail":
        {"data": {"id": 2, "is_public_domain": True, "image_id": "aic-img"}, "config": {"iiif_url": "https://iiif"}},
    "https://openaccess-api.clevelandart.org/api/artworks/5":
        {"data": {"id": 5, "share_license_status": "CC0", "images": {"print": {"url": "https://img/cma2.jpg"}}}},
}


class FakeClient:
    def __init__(self):
        self.calls = []

    def get_bytes(self, url):
        self.calls.append(("GET", url))
        return json.dumps(RECORDS[url]).encode(), {}

    def open(self, url, headers=None):
        self.calls.append(("OPEN", url, dict(headers or {})))
        body = MEDIA[url]
        return 200, {"content-length": str(len(body)), "content-type": "image/jpeg"}, pyio.BytesIO(body)


def cand(n, provider, pid, elig="eligible", classification="Drawings; ink"):
    return {"cand_id": f"{B}-C{n:03d}", "category": "A", "provider": provider, "provider_id": str(pid),
            "dedup_key": f"{ {'met': 'met', 'aic': 'aic', 'cleveland': 'cma'}.get(provider, provider)}:{pid}",
            "title": f"Item {n}", "creator": f"Maker {n}", "date": "1800", "media_type": "image",
            "medium_or_classification": classification, "page_url": f"https://example.org/{n}",
            "licence": "CC0-1.0", "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
            "licence_basis": "test", "download_eligibility": elig, "relevance_note": "test",
            "family_suggestion": "threshold_invitation"}


ROWS = [cand(1, "met", 1), cand(2, "aic", 2), cand(3, "met", 3), cand(4, "sketchfab", "abc", "eligible_requires_account"),
        cand(5, "cleveland", 5, classification="Textile; velvet"), cand(6, "vam", "O1", "restricted_needs_designer_approval"),
        cand(7, "met", 7)]


class AcquireImagesTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        self.cat = self.root / "data/catalogue"
        disc = self.cat / "batches" / B / "discovery"
        disc.mkdir(parents=True)
        with open(disc / "discovery_manifest.csv", "w", newline="", encoding="utf-8-sig") as h:
            w = csv.DictWriter(h, fieldnames=FIELDS)
            w.writeheader()
            for r in ROWS:
                w.writerow({f: r.get(f, "") for f in FIELDS})
        # met:7 is already registered (duplicate test)
        cio.write_rows("sources", [{"item_id": "AOS-SRC-00009", "catalogue": "anatomy_of_space", "dedup_key": "met:7",
                                    "review_status": "pending", "raw_retained": "false"}], self.cat)

    def tearDown(self):
        for p in self.root.rglob("*"):
            if p.is_file():
                p.chmod(0o666)
        self._tmp.cleanup()

    def decide(self, decisions: dict):
        path = self.cat / "batches" / B / "review" / f"decisions_{B}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"batch_id": B, "reviewer": "designer", "decisions": [
            {"cand_id": r["cand_id"], "dedup_key": r["dedup_key"], "decision": decisions.get(r["cand_id"][-4:], "undecided")}
            for r in ROWS]}), encoding="utf-8")

    def acq(self, client=None, **kw):
        return ImageAcquisition(B, root=self.root, client=client or FakeClient(), log=lambda *a: None, **kw)

    def test_no_decision_file_downloads_nothing(self):
        client = FakeClient()
        with self.assertRaises(FileNotFoundError):
            self.acq(client).run()
        self.assertEqual(client.calls, [])

    def test_undecided_and_proposals_are_not_approval(self):
        self.decide({})
        client = FakeClient()
        report = self.acq(client).run()
        self.assertEqual((report["approved"], client.calls), (0, []))

    def test_only_explicit_eligible_approvals_are_acquired(self):
        self.decide({"C001": "select", "C002": "select_accept", "C003": "select", "C004": "select",
                     "C005": "maybe", "C006": "select", "C007": "select"})
        report = self.acq().run()
        self.assertEqual(sorted(c for c, _ in report["registered"]), [f"{B}-C001", f"{B}-C002"])
        self.assertEqual([c for c, _ in report["failed"]], [f"{B}-C003"])          # licence no longer PD
        self.assertEqual(report["duplicates"], [(f"{B}-C007", "AOS-SRC-00009")])
        self.assertEqual(sorted(c for c, _ in report["skipped"]), [f"{B}-C004", f"{B}-C006"])  # account / restricted
        sources = {s["dedup_key"]: s for s in cio.read_rows("sources", self.cat)}
        self.assertNotIn("cma:5", sources)                                          # 'maybe' not acquired
        self.assertEqual(sources["met:1"]["review_status"], "pending")
        self.assertEqual(sources["aic:2"]["review_status"], "pending")              # select_accept NOT applied
        self.assertEqual(len(report["accept_on_success_pending"]), 1)
        files = {f["item_id"]: f for f in cio.read_rows("source_files", self.cat)}
        f = files[sources["met:1"]["item_id"]]
        self.assertTrue(f["raw_path"].startswith("data/anatomy_of_space/raw/drawing/"))
        self.assertTrue((self.root / f["raw_path"]).is_file())
        props = {(p["item_id"], p["name"]): p["value"] for p in cio.read_rows("properties", self.cat)}
        self.assertEqual(props[(sources["aic:2"]["item_id"], "width_px")], "1686")
        report2 = validate(self.root)
        own = [e for e in report2.errors if "AOS-SRC-00009" not in e]                # fixture row is minimal
        self.assertEqual(own, [])

    def test_rerun_is_idempotent(self):
        self.decide({"C001": "select", "C002": "select"})
        self.acq().run()
        before = {p.name: p.read_bytes() for p in self.cat.glob("*.csv")}
        client = FakeClient()
        self.acq(client).run()
        self.assertFalse([c for c in client.calls if c[0] == "OPEN"])               # nothing downloaded again
        self.assertEqual(before, {p.name: p.read_bytes() for p in self.cat.glob("*.csv")})

    def test_accept_on_success_only_with_explicit_flag(self):
        self.decide({"C002": "select_accept"})
        self.acq(apply_accept=True).run()
        source = next(s for s in cio.read_rows("sources", self.cat) if s["dedup_key"] == "aic:2")
        self.assertEqual(source["review_status"], "accepted")
        self.assertTrue(any(r["target_id"] == source["item_id"] for r in cio.read_rows("review_log", self.cat)))

    def test_aic_header_sent(self):
        self.decide({"C002": "select"})
        client = FakeClient()
        self.acq(client).run()
        opened = [c for c in client.calls if c[0] == "OPEN"]
        self.assertIn("AIC-User-Agent", opened[0][2])


if __name__ == "__main__":
    unittest.main()
