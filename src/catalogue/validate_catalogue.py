"""
validate_catalogue.py — check the catalogue tables against schema rev 4 and count each level
"""

from __future__ import annotations

import argparse
import os
import re
import stat
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

from src.catalogue import catalogue_io as io
from src.catalogue.schema import (CATALOGUES, ENUMS, ID_PATTERNS, PRIMARY_KEYS, REQUIRED,
                                  SCHEMA_VERSION, TABLES, TARGET_SOURCES_PER_CATALOGUE)

DECIDED_STATUSES = {"accepted", "rejected", "withdrawn"}


@dataclass
class Report:
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    counts: dict = field(default_factory=dict)
    candidates: Counter = field(default_factory=Counter)


def _check_table(table: str, catalogue_dir: Path, report: Report) -> list[dict]:
    header = io.read_header(table, catalogue_dir)
    rows = io.read_rows(table, catalogue_dir)
    if not header:
        report.warnings.append(f"{table}: table not created yet")
        return []
    if header != TABLES[table]:
        missing = [c for c in TABLES[table] if c not in header]
        report.errors.append(f"{table}: header does not match schema rev {SCHEMA_VERSION}"
                             + (f" (missing: {', '.join(missing)})" if missing else ""))
    key = PRIMARY_KEYS[table]
    for duplicate, count in Counter(r.get(key, "") for r in rows).items():
        if count > 1:
            report.errors.append(f"{table}: duplicate ID {duplicate}")
    pattern = ID_PATTERNS.get((table, key))
    for row in rows:
        rid = row.get(key, "") or "(no ID)"
        if pattern and not re.match(pattern, row.get(key, "")):
            report.errors.append(f"{table}: malformed ID '{rid}'")
        for column in REQUIRED.get(table, []):
            if not (row.get(column) or "").strip():
                report.errors.append(f"{table} {rid}: required field '{column}' is empty")
        for (t, column), allowed in ENUMS.items():
            value = row.get(column) or ""
            if t == table and value and value not in allowed:
                report.errors.append(f"{table} {rid}: '{column}' = '{value}' is not an allowed value")
    return rows


def validate(project_root: Path | None = None) -> Report:
    root = Path(project_root or io.PROJECT_ROOT).resolve()
    catalogue_dir = root / "data" / "catalogue"
    report = Report()
    err, warn = report.errors.append, report.warnings.append

    tables = {name: _check_table(name, catalogue_dir, report) for name in TABLES}
    sources, files = tables["sources"], tables["source_files"]
    processes, properties = tables["processes"], tables["properties"]
    derived, reviews, candidates = tables["derived"], tables["review_log"], tables["candidates"]

    source_ids = {s.get("item_id", "") for s in sources}
    file_ids = {f.get("file_id", "") for f in files}
    process_ids = {p.get("process_id", "") for p in processes}
    item_ids = source_ids | {d.get("item_id", "") for d in derived}

    # sources
    for dup, count in Counter(s.get("dedup_key", "") for s in sources if s.get("dedup_key")).items():
        if count > 1:
            err(f"sources: dedup_key '{dup}' used by {count} records (duplicate source)")
    for s in sources:
        sid = s.get("item_id", "")
        if s.get("schema_version") != SCHEMA_VERSION:
            err(f"{sid}: schema_version '{s.get('schema_version')}' != {SCHEMA_VERSION}")
        evidence = s.get("licence_evidence_path", "")
        if s.get("licence_class") != "reference_only" and not evidence:
            err(f"{sid}: licence_evidence_path missing")
        elif evidence and not (root / evidence).is_file():
            err(f"{sid}: licence evidence file not found ({evidence})")
        own_files = [f for f in files if f.get("item_id") == sid]
        if s.get("raw_retained") == "true":
            if s.get("primary_file_id") not in file_ids:
                err(f"{sid}: primary_file_id '{s.get('primary_file_id')}' not in source_files")
            elif s.get("primary_file_id") not in {f.get("file_id") for f in own_files}:
                err(f"{sid}: primary_file_id '{s.get('primary_file_id')}' belongs to another source")
            if str(len(own_files)) != s.get("file_count"):
                err(f"{sid}: file_count {s.get('file_count')} but {len(own_files)} files registered")
        if CATALOGUES.get(sid.split("-")[0]) != s.get("catalogue"):
            err(f"{sid}: catalogue '{s.get('catalogue')}' does not match its ID prefix")
        history = [r for r in reviews if r.get("target_id") == sid
                   and r.get("new_value", "").startswith("review_status=")]
        status = s.get("review_status", "")
        if history:
            latest = history[-1].get("new_value", "").split("=", 1)[-1]
            if latest != status:
                err(f"{sid}: review_status '{status}' differs from latest review '{latest}'")
        elif status in DECIDED_STATUSES:
            err(f"{sid}: review_status '{status}' has no review record in review_log")

    # media files 
    for dup, count in Counter(f.get("sha256", "") for f in files if f.get("sha256")).items():
        if count > 1:
            warn(f"source_files: identical content (sha256 {dup[:12]}...) in {count} files - check for duplicates")
    for f in files:
        fid, rel = f.get("file_id", ""), f.get("raw_path", "")
        if f.get("item_id") not in source_ids:
            err(f"{fid}: belongs to unknown source '{f.get('item_id')}'")
        if f.get("process_id") and f["process_id"] not in process_ids:
            err(f"{fid}: unknown process {f['process_id']}")
        path = (root / rel).resolve()
        if root not in path.parents:
            err(f"{fid}: raw_path points outside the project ({rel})")
            continue
        if "/raw/" not in rel.replace("\\", "/"):
            err(f"{fid}: original media is not stored under a raw/ folder ({rel})")
        if not path.is_file():
            err(f"{fid}: media file missing at {rel}")
            continue
        if os.stat(path).st_mode & stat.S_IWRITE:
            warn(f"{fid}: raw file is writable (expected read-only)")
        if io.sha256_of(path) != f.get("sha256"):
            err(f"{fid}: SHA-256 mismatch - file content differs from the registered checksum")
        if str(path.stat().st_size) != f.get("file_size_bytes"):
            err(f"{fid}: size mismatch")

    # properties 
    for p in properties:
        pid = p.get("property_id", "")
        if p.get("item_id") not in item_ids:
            err(f"{pid}: unknown item {p.get('item_id')}")
        if p.get("file_id") and p["file_id"] not in file_ids:
            err(f"{pid}: unknown file {p['file_id']}")
        if p.get("property_kind") == "interpreted" and not (p.get("author") and p.get("rationale")):
            err(f"{pid}: interpreted value without author and rationale")
        if p.get("property_kind") == "measured" and not (p.get("process_id") and p.get("measurement_basis")):
            err(f"{pid}: measured value without process_id and measurement_basis")
        if p.get("process_id") and p["process_id"] not in process_ids:
            err(f"{pid}: unknown process {p['process_id']}")

    # candidates and reviews 
    for c in candidates:
        if c.get("registered_item_id") and c["registered_item_id"] not in source_ids:
            err(f"{c.get('candidate_id')}: registered_item_id '{c['registered_item_id']}' not found")
    property_ids = {p.get("property_id", "") for p in properties}
    for r in reviews:
        if r.get("target_id") not in item_ids | property_ids:
            err(f"{r.get('review_id')}: unknown target {r.get('target_id')}")
    for p in properties:
        if p.get("property_kind") == "interpreted" and p.get("verification_status") == "corrected" \
                and not p.get("corrected_value"):
            err(f"{p.get('property_id')}: corrected interpretation without corrected_value")

    # counts per level 
    for prefix, name in CATALOGUES.items():
        mine = [s for s in sources if s.get("catalogue") == name]
        report.counts[name] = {
            "L1_sources": len(mine),
            "L1_counting": len([s for s in mine if s.get("review_status") == "accepted"
                                and s.get("research_role") == "core"
                                and s.get("licence_class") != "reference_only"]),
            "L2_files": len([f for f in files if f.get("item_id", "").startswith(prefix)]),
            "L3_segments": len([d for d in derived if d.get("catalogue") == name and d.get("output_class") == "segment"]),
            "L4_ml": len([p for p in properties if p.get("item_id", "").startswith(prefix)
                          and p.get("property_kind") == "model_inferred"])
                     + len([d for d in derived if d.get("catalogue") == name and d.get("output_class") == "ml_output"]),
            "L5_generated": len([d for d in derived if d.get("catalogue") == name and d.get("output_class") == "generated"]),
        }
    report.candidates = Counter(c.get("decision", "") for c in candidates)
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate the catalogue (read-only).")
    parser.add_argument("--root", help="Project root to validate (default: this project)")
    args = parser.parse_args()
    report = validate(Path(args.root) if args.root else None)

    print(f"Catalogue validation (schema rev {SCHEMA_VERSION})\n")
    print("Counting levels (only L1 'counting' records count toward the 500-per-catalogue target):")
    for name, c in report.counts.items():
        print(f"  {name:24s} L1 sources: {c['L1_sources']:4d} (counting {c['L1_counting']:4d} / "
              f"{TARGET_SOURCES_PER_CATALOGUE})  L2 files: {c['L2_files']:4d}  L3 segments: "
              f"{c['L3_segments']:4d}  L4 ML annotations: {c['L4_ml']:4d}  L5 generated: {c['L5_generated']:4d}")
    print(f"\nCandidates: {sum(report.candidates.values())} "
          f"({', '.join(f'{k}: {v}' for k, v in sorted(report.candidates.items()))})")
    print(f"\nErrors: {len(report.errors)}")
    for e in report.errors:
        print(f"  ERROR   {e}")
    print(f"Warnings: {len(report.warnings)}")
    for w in report.warnings:
        print(f"  WARNING {w}")
    return 1 if report.errors else 0


if __name__ == "__main__":
    sys.exit(main())
