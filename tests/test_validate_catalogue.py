"""
Tests for src/catalogue/validate_catalogue.py using deliberately corrupted TEMPORARY fixtures.

The real catalogue is never modified: every test builds its own small catalogue in a temporary
folder, corrupts one thing, and checks that the validator reports it. As an extra safeguard the
module fingerprints the real catalogue tables and raw files before and after the run.

Run from the project root:
    python -m unittest tests.test_validate_catalogue -v
"""

from __future__ import annotations

import csv
import hashlib
import tempfile
import unittest
from pathlib import Path

from src.catalogue import catalogue_io as io
from src.catalogue.schema import TABLES
from src.catalogue.validate_catalogue import validate

REAL_FINGERPRINT: dict[str, str] = {}


def fingerprint_real_catalogue() -> dict[str, str]:
    """SHA-256 of every real catalogue table and raw media file (read-only)."""
    paths = list(io.CATALOGUE_DIR.glob("*.csv")) + list(io.DATA_DIR.glob("*/raw/**/*.*"))
    return {p.as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(paths)}


def setUpModule():
    REAL_FINGERPRINT.update(fingerprint_real_catalogue())


def tearDownModule():
    if fingerprint_real_catalogue() != REAL_FINGERPRINT:
        raise AssertionError("The REAL catalogue changed during the tests!")


# ---------------------------------------------------------------- fixture builder
MEDIA = b"FAKE-IMAGE-BYTES-FOR-TESTING"


def write_table(root: Path, table: str, rows: list[dict], header: list[str] | None = None):
    path = root / "data" / "catalogue" / f"{table}.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    fields = header or TABLES[table]
    with open(path, "w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({f: row.get(f, "") for f in fields})


def base_rows() -> dict[str, list[dict]]:
    """A minimal VALID catalogue: one accepted source with one file, evidence and review."""
    return {
        "sources": [{
            "item_id": "AOS-SRC-00001", "catalogue": "anatomy_of_space", "modality": "drawing",
            "subtype": "set_design", "title": "Test drawing", "creator": "Test", "source_origin": "external",
            "raw_retained": "true", "research_role": "core", "source_name": "Test museum",
            "source_url": "https://example.org/1", "external_ids": "test_id:1", "dedup_key": "test:1",
            "retrieval_method": "api", "retrieval_date": "2026-01-01", "primary_mechanism_family": "none",
            "licence": "CC0-1.0", "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
            "licence_class": "open", "licence_basis": "test", "attribution": "Test",
            "licence_evidence_path": "data/catalogue/provenance/AOS-SRC-00001/record.json",
            "primary_file_id": "AOS-FIL-00001", "file_count": "1", "collection_session": "test",
            "collector": "test", "inclusion_rationale": "test", "review_status": "accepted",
            "schema_version": "4",
        }],
        "source_files": [{
            "file_id": "AOS-FIL-00001", "item_id": "AOS-SRC-00001", "file_role": "primary",
            "original_filename": "test.jpg", "stored_filename": "test.jpg",
            "raw_path": "data/anatomy_of_space/raw/drawing/AOS-SRC-00001/test.jpg", "file_format": "jpg",
            "sha256": hashlib.sha256(MEDIA).hexdigest(), "file_size_bytes": str(len(MEDIA)),
            "retrieval_date": "2026-01-01", "process_id": "AOS-PRC-00001",
        }],
        "processes": [{
            "process_id": "AOS-PRC-00001", "process_type": "acquisition", "tool": "test", "tool_version": "1",
            "parameters": "{}", "input_ids": "test:1", "run_date": "2026-01-01", "operator": "test",
        }],
        "properties": [{
            "property_id": "AOS-PRP-00001", "item_id": "AOS-SRC-00001", "file_id": "AOS-FIL-00001",
            "property_kind": "measured", "facet": "quantity", "name": "width_px", "value": "10", "unit": "px",
            "measurement_basis": "direct", "process_id": "AOS-PRC-00001", "date": "2026-01-01",
        }],
        "candidates": [{
            "candidate_id": "AOS-CND-00001", "catalogue": "anatomy_of_space", "title": "Test drawing",
            "decision": "acquired", "date": "2026-01-01", "registered_item_id": "AOS-SRC-00001",
        }],
        "review_log": [{
            "review_id": "AOS-REV-00001", "target_id": "AOS-SRC-00001", "action": "accept",
            "previous_value": "review_status=pending", "new_value": "review_status=accepted",
            "reviewer": "test", "date": "2026-01-01",
        }],
    }


class CorruptionTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        self.rows = base_rows()
        media = self.root / "data/anatomy_of_space/raw/drawing/AOS-SRC-00001/test.jpg"
        media.parent.mkdir(parents=True)
        media.write_bytes(MEDIA)
        evidence = self.root / "data/catalogue/provenance/AOS-SRC-00001/record.json"
        evidence.parent.mkdir(parents=True)
        evidence.write_text("{}", encoding="utf-8")

    def tearDown(self):
        self._tmp.cleanup()

    def run_validator(self, header_override: dict | None = None):
        for table, rows in self.rows.items():
            write_table(self.root, table, rows, (header_override or {}).get(table))
        self.assertNotEqual(self.root.resolve(), io.PROJECT_ROOT.resolve())  # never the real project
        return validate(self.root)

    def assertError(self, report, fragment: str):
        self.assertTrue(any(fragment in e for e in report.errors),
                        f"Expected an error containing '{fragment}'. Got: {report.errors}")

    # ---- baseline ----
    def test_00_clean_fixture_has_no_errors(self):
        report = self.run_validator()
        self.assertEqual(report.errors, [])
        self.assertEqual(report.counts["anatomy_of_space"]["L1_counting"], 1)

    # ---- duplicates ----
    def test_duplicate_source_id(self):
        self.rows["sources"].append(dict(self.rows["sources"][0], dedup_key="test:2"))
        self.assertError(self.run_validator(), "sources: duplicate ID AOS-SRC-00001")

    def test_duplicate_dedup_key(self):
        self.rows["sources"].append(dict(self.rows["sources"][0], item_id="AOS-SRC-00002",
                                         primary_file_id="", raw_retained="false", review_status="pending"))
        self.assertError(self.run_validator(), "dedup_key 'test:1' used by 2 records")

    # ---- media ----
    def test_missing_raw_media_file(self):
        (self.root / self.rows["source_files"][0]["raw_path"]).unlink()
        self.assertError(self.run_validator(), "media file missing")

    def test_incorrect_sha256(self):
        self.rows["source_files"][0]["sha256"] = "0" * 64
        self.assertError(self.run_validator(), "SHA-256 mismatch")

    def test_altered_media_content(self):
        (self.root / self.rows["source_files"][0]["raw_path"]).write_bytes(b"TAMPERED")
        report = self.run_validator()
        self.assertError(report, "SHA-256 mismatch")
        self.assertError(report, "size mismatch")

    def test_raw_path_outside_project(self):
        self.rows["source_files"][0]["raw_path"] = "../outside/test.jpg"
        self.assertError(self.run_validator(), "outside the project")

    # ---- licence evidence ----
    def test_missing_licence_evidence_field(self):
        self.rows["sources"][0]["licence_evidence_path"] = ""
        self.assertError(self.run_validator(), "licence_evidence_path missing")

    def test_missing_licence_evidence_file(self):
        (self.root / self.rows["sources"][0]["licence_evidence_path"]).unlink()
        self.assertError(self.run_validator(), "licence evidence file not found")

    # ---- source <-> file relationships ----
    def test_file_points_to_unknown_source(self):
        self.rows["source_files"][0]["item_id"] = "AOS-SRC-00099"
        report = self.run_validator()
        self.assertError(report, "belongs to unknown source")
        self.assertError(report, "file_count 1 but 0 files registered")

    def test_primary_file_id_missing(self):
        self.rows["sources"][0]["primary_file_id"] = "AOS-FIL-00099"
        self.assertError(self.run_validator(), "not in source_files")

    def test_file_count_mismatch(self):
        self.rows["sources"][0]["file_count"] = "2"
        self.assertError(self.run_validator(), "file_count 2 but 1 files registered")

    # ---- review status ----
    def test_invalid_review_status_value(self):
        self.rows["sources"][0]["review_status"] = "approved_maybe"
        self.assertError(self.run_validator(), "'review_status' = 'approved_maybe' is not an allowed value")

    def test_review_status_contradicts_review_log(self):
        self.rows["sources"][0]["review_status"] = "rejected"
        self.assertError(self.run_validator(), "differs from latest review 'accepted'")

    def test_accepted_without_review_record(self):
        self.rows["review_log"] = []
        self.assertError(self.run_validator(), "has no review record")

    # ---- invalid values and malformed IDs ----
    def test_invalid_catalogue_value(self):
        self.rows["sources"][0]["catalogue"] = "anatomy"
        report = self.run_validator()
        self.assertError(report, "'catalogue' = 'anatomy' is not an allowed value")
        self.assertError(report, "does not match its ID prefix")

    def test_catalogue_prefix_mismatch(self):
        self.rows["sources"][0]["catalogue"] = "acoustic_spatial_cues"
        self.assertError(self.run_validator(), "does not match its ID prefix")

    def test_malformed_source_id(self):
        self.rows["sources"][0]["item_id"] = "AOS-SRC-1"
        self.assertError(self.run_validator(), "malformed ID 'AOS-SRC-1'")

    def test_malformed_file_id(self):
        self.rows["source_files"][0]["file_id"] = "FIL-1"
        self.assertError(self.run_validator(), "malformed ID 'FIL-1'")

    def test_invalid_licence_class(self):
        self.rows["sources"][0]["licence_class"] = "free"
        self.assertError(self.run_validator(), "'licence_class' = 'free' is not an allowed value")

    # ---- robustness ----
    def test_missing_column_reports_instead_of_crashing(self):
        header = [c for c in TABLES["sources"] if c != "dedup_key"]
        report = self.run_validator(header_override={"sources": header})
        self.assertError(report, "missing: dedup_key")

    def test_interpreted_property_without_author(self):
        self.rows["properties"].append({
            "property_id": "AOS-PRP-00002", "item_id": "AOS-SRC-00001", "property_kind": "interpreted",
            "facet": "mechanism_family", "name": "mechanism_family", "value": "none", "date": "2026-01-01"})
        self.assertError(self.run_validator(), "interpreted value without author and rationale")


class RealCatalogueTest(unittest.TestCase):
    def test_real_catalogue_validates_cleanly(self):
        report = validate()  # read-only
        self.assertEqual(report.errors, [])
        self.assertEqual(report.counts["anatomy_of_space"]["L1_counting"], 1)


if __name__ == "__main__":
    unittest.main()
