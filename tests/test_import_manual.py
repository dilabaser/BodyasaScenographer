"""
OFFLINE tests for src/acquisition/import_manual.py — no network, no real catalogue.

Scenario reproduced from the live run: the batch stops at 'reviewed_accept' because the media server
answers HTTP 429; the designer then supplies the file manually.

    python -m unittest tests.test_import_manual -v
"""

from __future__ import annotations

import copy
import hashlib
import os
import stat
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from src.acquisition import batch_definitions
from src.acquisition.import_manual import main as import_main, sha1_base36
from src.acquisition.run_batch import BatchRunner
from src.catalogue import catalogue_io as cio
from src.catalogue.validate_catalogue import validate
from tests.test_run_batch import MEDIA, FakeClient, api_record
from tests.test_validate_catalogue import fingerprint_real_catalogue

REAL = {}
EXPECTED_NAME = "Danse_serpentine_(Lumière,_1897).webm.480p.vp9.webm"


def setUpModule():
    REAL.update(fingerprint_real_catalogue())


def tearDownModule():
    if fingerprint_real_catalogue() != REAL:
        raise AssertionError("The REAL catalogue changed during the tests!")


class RateLimitedClient(FakeClient):
    """Serves the API record, but refuses media downloads with HTTP 429 (as in the live run)."""

    def open(self, url, headers=None):
        raise urllib.error.HTTPError(url, 429, "Too many requests", {"Retry-After": "120"}, None)


class ManualImportFixture(unittest.TestCase):
    """Shared set-up only (no tests): a temporary batch paused by HTTP 429, with an empty inbox."""

    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        self.cat = self.root / "data" / "catalogue"
        self.cat.mkdir(parents=True)
        self.definition = copy.deepcopy(batch_definitions.BATCHES["COS-BAT-00001"])
        media_file = self.root / "m.webm"
        media_file.write_bytes(MEDIA)
        self.definition["rows"][0]["manual_import"].update(
            expected_bytes=len(MEDIA), provider_sha1_base36=sha1_base36(media_file))
        media_file.unlink()
        self.patch = mock.patch.dict(batch_definitions.BATCHES, {"COS-BAT-00001": self.definition})
        self.patch.start()
        BatchRunner(self.root, "COS-BAT-00001", self.definition, RateLimitedClient(api_record()),
                    log=lambda *a: None).run()
        self.inbox = self.cat / "batches" / "COS-BAT-00001" / "manual_inbox"
        self.inbox.mkdir()

    def tearDown(self):
        self.patch.stop()
        for path in self.root.rglob("*"):
            if path.is_file():
                os.chmod(path, stat.S_IWRITE | stat.S_IREAD)
        self._tmp.cleanup()

    def run_import(self, *args):
        lines = []
        code = import_main(["COS-BAT-00001", *args], root=self.root, log=lines.append)
        return code, "\n".join(lines)

    def snapshot(self):
        return {p.relative_to(self.root).as_posix(): p.read_bytes()
                for p in self.root.rglob("*") if p.is_file() and "run_log" not in p.name}

    def manifest_row(self):
        return BatchRunner(self.root, "COS-BAT-00001", self.definition, None).read_manifest()[0]


class ManualImportTests(ManualImportFixture):
    # ---- precondition reproduced ----
    def test_precondition_batch_paused_by_429(self):
        self.assertEqual(self.manifest_row()["status"], "reviewed_accept")
        self.assertIn("429", self.manifest_row()["last_error"])

    # ---- check-only ----
    def test_check_only_changes_nothing(self):
        (self.inbox / EXPECTED_NAME).write_bytes(MEDIA)
        before = self.snapshot()
        code, out = self.run_import("--check-only")
        self.assertEqual(code, 0, out)
        self.assertIn("All checks passed (check-only mode)", out)
        self.assertEqual(before, self.snapshot())

    # ---- successful import ----
    def test_import_registers_the_same_single_source(self):
        (self.inbox / EXPECTED_NAME).write_bytes(MEDIA)
        code, out = self.run_import()
        self.assertEqual(code, 0, out)
        sources = cio.read_rows("sources", self.cat)
        self.assertEqual(len(sources), 1)
        s = sources[0]
        self.assertEqual((s["item_id"], s["retrieval_method"], s["dedup_key"]),
                         ("COS-SRC-00001", "manual_download", "commons:Danse_serpentine_(Lumière,_1897).webm"))
        f = cio.read_rows("source_files", self.cat)[0]
        self.assertEqual(f["file_role"], "access_copy")
        self.assertEqual(f["sha256"], hashlib.sha256(MEDIA).hexdigest())
        self.assertIn("afbad52bc3e5dd8d1c1bb3e49dda179edb063d39", f["notes"])       # original preserved
        self.assertIn("manual browser download", f["notes"])
        raw = self.root / f["raw_path"]
        self.assertTrue(raw.is_file() and "/raw/film/COS-SRC-00001/" in f["raw_path"])
        self.assertFalse(os.stat(raw).st_mode & stat.S_IWRITE)                     # read-only
        self.assertEqual(self.manifest_row()["status"], "registered")
        # regression: the batch must be 'completed' once every manifest row is final
        self.assertEqual([b["status"] for b in cio.read_rows("batches", self.cat)], ["completed"])
        self.assertEqual(list(self.inbox.iterdir()), [])
        self.assertFalse((self.cat / "batches" / "COS-BAT-00001" / "registration_journal.json").exists())
        self.assertEqual(validate(self.root).errors, [])

    def test_batch_status_paused_before_import(self):
        self.assertEqual([b["status"] for b in cio.read_rows("batches", self.cat)], ["paused"])

    def test_rerunning_finished_batch_repairs_status_without_network(self):
        """Reproduces the real situation: import done by the old code left the batch 'paused'."""
        (self.inbox / EXPECTED_NAME).write_bytes(MEDIA)
        self.assertEqual(self.run_import()[0], 0)
        batches = cio.read_rows("batches", self.cat)
        batches[0]["status"] = "paused"                      # state left by the previous version
        cio.write_rows("batches", batches, self.cat)
        client = RateLimitedClient(api_record())
        BatchRunner(self.root, "COS-BAT-00001", self.definition, client, log=lambda *a: None).run()
        self.assertEqual(client.calls, [])                    # no request for final rows
        self.assertEqual([b["status"] for b in cio.read_rows("batches", self.cat)], ["completed"])

    def test_different_browser_filename_is_recorded(self):
        (self.inbox / "download (1).webm").write_bytes(MEDIA)
        code, out = self.run_import()
        self.assertEqual(code, 0, out)
        f = cio.read_rows("source_files", self.cat)[0]
        self.assertEqual(f["stored_filename"], EXPECTED_NAME)
        self.assertIn("download (1).webm", f["rename_reason"])

    def test_existing_other_source_is_not_modified(self):
        other = {"item_id": "AOS-SRC-00001", "catalogue": "anatomy_of_space", "title": "Bibiena",
                 "dedup_key": "met:344317", "review_status": "accepted"}
        cio.write_rows("sources", [other], self.cat)
        before = cio.read_rows("sources", self.cat)[0]
        (self.inbox / EXPECTED_NAME).write_bytes(MEDIA)
        self.assertEqual(self.run_import()[0], 0)
        self.assertEqual(cio.read_rows("sources", self.cat)[0], before)

    # ---- every failed check changes nothing ----
    def assert_rejected(self, content: bytes, fragment: str, name=EXPECTED_NAME):
        (self.inbox / name).write_bytes(content)
        before = self.snapshot()
        code, out = self.run_import()
        self.assertEqual(code, 1, out)
        self.assertIn(f"[FAIL] {fragment}", out)
        self.assertEqual(before, self.snapshot())
        self.assertEqual(cio.read_rows("sources", self.cat), [])

    def test_wrong_size_rejected(self):
        self.assert_rejected(MEDIA + b"extra", "size equals Wikimedia-reported size")

    def test_not_webm_rejected(self):
        self.assert_rejected(b"\xff\xd8\xff\xe0 a JPEG pretending to be video", "file type is WebM")

    def test_checksum_mismatch_rejected(self):
        tampered = bytearray(MEDIA)
        tampered[-1] ^= 0xFF                      # same size, different content
        self.assert_rejected(bytes(tampered), "SHA-1 equals Wikimedia-reported checksum")

    def test_two_files_in_inbox_rejected(self):
        (self.inbox / "other.webm").write_bytes(MEDIA)
        self.assert_rejected(MEDIA, "exactly one file supplied")

    def test_second_import_after_registration_rejected(self):
        (self.inbox / EXPECTED_NAME).write_bytes(MEDIA)
        self.assertEqual(self.run_import()[0], 0)
        (self.inbox / EXPECTED_NAME).write_bytes(MEDIA)
        code, out = self.run_import()
        self.assertEqual(code, 1)
        self.assertIn("[FAIL] manifest row waiting for media", out)
        self.assertIn("[FAIL] source not already registered", out)
        self.assertEqual(len(cio.read_rows("sources", self.cat)), 1)


class InterpretationReviewTests(ManualImportFixture):
    """Designer review of proposed interpretations after import (run on a temporary catalogue)."""

    def setUp(self):
        super().setUp()
        (self.inbox / EXPECTED_NAME).write_bytes(MEDIA)
        self.assertEqual(self.run_import()[0], 0)
        self.patches = [mock.patch.object(cio, "CATALOGUE_DIR", self.cat),
                        mock.patch.object(cio, "PROJECT_ROOT", self.root)]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        super().tearDown()

    def decide(self, *args):
        from src.catalogue.review_interpretation import main as review_main
        return review_main(["decide", *args, "--reviewer", "designer", "--reason", "test"])

    def props(self):
        return {p["property_id"]: p for p in cio.read_rows("properties", self.cat)}

    def test_proposals_stay_proposed_and_source_pending_after_import(self):
        props = self.props()
        self.assertEqual(props["COS-PRP-00004"]["verification_status"], "proposed")
        self.assertEqual(props["COS-PRP-00005"]["verification_status"], "proposed")
        self.assertEqual(cio.read_rows("sources", self.cat)[0]["review_status"], "pending")

    def test_confirm_family_sets_primary_family_but_not_review_status(self):
        self.assertEqual(self.decide("COS-PRP-00004", "confirm"), 0)
        self.assertEqual(self.props()["COS-PRP-00004"]["verification_status"], "confirmed")
        source = cio.read_rows("sources", self.cat)[0]
        self.assertEqual(source["primary_mechanism_family"], "boundary_permeability")
        self.assertEqual(source["review_status"], "pending")       # acceptance is a separate step
        self.assertEqual(validate(self.root).errors, [])

    def test_correct_keeps_original_proposal(self):
        self.assertEqual(self.decide("COS-PRP-00005", "correct", "--value", "curtain"), 0)
        p = self.props()["COS-PRP-00005"]
        self.assertEqual((p["value"], p["verification_status"], p["corrected_value"]), ("veil", "corrected", "curtain"))
        self.assertEqual(validate(self.root).errors, [])

    def test_reject_and_no_second_decision(self):
        self.assertEqual(self.decide("COS-PRP-00005", "reject"), 0)
        self.assertEqual(self.decide("COS-PRP-00005", "confirm"), 1)   # already decided
        self.assertEqual(self.props()["COS-PRP-00005"]["verification_status"], "rejected")

    def test_invalid_family_correction_refused(self):
        self.assertEqual(self.decide("COS-PRP-00004", "correct", "--value", "staircases"), 1)
        self.assertEqual(self.props()["COS-PRP-00004"]["verification_status"], "proposed")


if __name__ == "__main__":
    unittest.main()
