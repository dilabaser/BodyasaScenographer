"""
run_batch.py — manifest-driven, resumable acquisition of an APPROVED batch (schema rev 4).

    python -m src.acquisition.run_batch COS-BAT-00001
    python -m src.acquisition.run_batch COS-BAT-00001 --interrupt-after-bytes 1000000   # test only

How it works
  Each planned item is a row in data/catalogue/batches/<batch>/manifest.csv. Every row moves through
      planned -> licence_verified -> reviewed_accept -> downloaded -> registered
  (or skipped_duplicate / licence_failed / reviewed_reject / failed). The manifest is rewritten
  after EVERY step, so it is always a valid checkpoint: a re-run continues from each row's status.

Duplicate detection
  1. dedup_key already in sources.csv  -> skipped_duplicate, before any network request
  2. dedup_key repeated in the manifest -> the later row is skipped_duplicate, before any request
  3. downloaded file's SHA-256 equals an existing file -> failed (possible_duplicate), for review

Recovery
  - HTTP 429/5xx: retry with Retry-After or exponential back-off (http_client.py)
  - interrupted download: the .part file is resumed with an HTTP Range request
  - registration spans several CSV tables, which CANNOT be written atomically together.
    Instead a registration JOURNAL (registration_journal.json) is written first, listing every
    file move and table row. Steps are applied one by one; each step is idempotent (a row whose ID
    already exists is not added again; a file already in place is checked by SHA-256). If the
    process stops part-way, the journal remains; the next run detects it and rolls the
    registration FORWARD to completion before doing anything else. Until then, the validator
    reports the partial state (e.g. a file row whose source does not exist yet).
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import shutil
import stat
import sys
from pathlib import Path

from src.acquisition import batch_definitions
from src.acquisition.adapters import commons
from src.acquisition.http_client import HttpClient, download_resumable
from src.acquisition.media_probe import probe_webm
from src.catalogue import catalogue_io as io
from src.catalogue.schema import (MANIFEST_FIELDS, MANIFEST_FINAL, PRIMARY_KEYS, SCHEMA_VERSION,
                                  TABLES)

RUNNER_VERSION = "0.1.0"
USER_AGENT = "TBAS-V2-research-catalogue/0.3 (academic, non-commercial)"  # generic, no personal data
TABLE_ORDER = ["processes", "source_files", "properties", "sources"]     # sources last


class SimulatedCrash(Exception):
    """Raised on purpose in tests to stop part-way through registration."""


class BatchRunner:
    def __init__(self, root: Path, batch_id: str, definition: dict, client,
                 interrupt_after_bytes: int | None = None, crash_after_tables: int | None = None,
                 log=print):
        self.root = Path(root)
        self.batch_id, self.d = batch_id, definition
        self.client, self.log = client, log
        self.interrupt_after_bytes = interrupt_after_bytes
        self.crash_after_tables = crash_after_tables
        self.cat = self.root / "data" / "catalogue"
        self.batch_dir = self.cat / "batches" / batch_id
        self.manifest_path = self.batch_dir / "manifest.csv"
        self.journal_path = self.batch_dir / "registration_journal.json"
        self.raw_dir = self.root / "data" / definition["catalogue"] / "raw" / definition["modality"]

    # ------------------------------------------------------------ small helpers
    def rel(self, path: Path) -> str:
        return Path(path).relative_to(self.root).as_posix()

    def event(self, row: str, name: str, detail=None) -> None:
        self.batch_dir.mkdir(parents=True, exist_ok=True)
        with open(self.batch_dir / "run_log.jsonl", "a", encoding="utf-8") as handle:
            handle.write(json.dumps({"time": io.now_iso(), "row": row, "event": name,
                                     "detail": detail}, ensure_ascii=False) + "\n")

    def read_manifest(self) -> list[dict]:
        import csv
        with open(self.manifest_path, newline="", encoding="utf-8-sig") as handle:
            return list(csv.DictReader(handle))

    def save_manifest(self, rows: list[dict]) -> None:
        import csv
        temporary = self.manifest_path.with_suffix(".csv.tmp")
        with open(temporary, "w", newline="", encoding="utf-8-sig") as handle:
            writer = csv.DictWriter(handle, fieldnames=MANIFEST_FIELDS)
            writer.writeheader()
            for row in rows:
                writer.writerow({f: row.get(f, "") for f in MANIFEST_FIELDS})
        os.replace(temporary, self.manifest_path)

    def set(self, rows: list[dict], row: dict, **changes) -> None:
        row.update({k: str(v) for k, v in changes.items()}, updated=io.now_iso())
        self.save_manifest(rows)
        if "status" in changes:
            self.event(row["row"], f"status:{changes['status']}", changes.get("last_error") or None)

    # ------------------------------------------------------------ batch set-up
    def initialise(self) -> None:
        self.batch_dir.mkdir(parents=True, exist_ok=True)
        batches = io.read_rows("batches", self.cat)
        if not any(b["batch_id"] == self.batch_id for b in batches):
            batches.append({
                "batch_id": self.batch_id, "catalogue": self.d["catalogue"],
                "source_name": self.d["source_name"], "query": self.d["query"],
                "purpose": self.d["purpose"], "target_count": str(self.d["target_count"]),
                "manifest_path": self.rel(self.manifest_path), "created": io.now_iso(),
                "approved_by": self.d["approved_by"], "status": "running",
                "notes": f"run_batch.py v{RUNNER_VERSION}",
            })
            io.write_rows("batches", batches, self.cat)
        if not self.manifest_path.exists():
            rows = []
            for number, spec in enumerate(self.d["rows"], start=1):
                rows.append({"row": str(number), "purpose": spec["purpose"],
                             "dedup_key": commons.dedup_key(spec["query_title"]),
                             "query_title": spec["query_title"], "media_variant": spec["media_variant"],
                             "relevance_note": spec["relevance_note"], "family_guess": spec["family_guess"],
                             "status": "planned", "attempts": "0", "updated": io.now_iso()})
            self.save_manifest(rows)
            self.event("-", "manifest_created", f"{len(rows)} rows")

    # ------------------------------------------------------------ main loop
    def run(self) -> dict:
        self.initialise()
        if self.journal_path.exists():
            self.log("Incomplete registration found (journal present): rolling forward first.")
            self.event("-", "journal_repair_started")
            self.apply_journal()
        rows = self.read_manifest()

        # Duplicate layer 2: repeated dedup_key inside the manifest (no network needed)
        first_row = {}
        for row in rows:
            key = row["dedup_key"]
            if key in first_row and row["status"] not in MANIFEST_FINAL:
                self.set(rows, row, status="skipped_duplicate",
                         last_error=f"repeats manifest row {first_row[key]} ({key})")
            first_row.setdefault(key, row["row"])

        for number in [r["row"] for r in rows]:
            rows = self.read_manifest()            # always work from the saved checkpoint
            row = next(r for r in rows if r["row"] == number)
            if row["status"] in MANIFEST_FINAL:
                continue
            try:
                self.process_row(rows, row)
            except Exception as error:  # record, keep the checkpoint, stop the run
                rows = self.read_manifest()
                row = next(r for r in rows if r["row"] == number)
                self.set(rows, row, attempts=int(row.get("attempts") or 0) + 1,
                         last_error=f"{type(error).__name__}: {error}")
                self.event(row["row"], "error", f"{type(error).__name__}: {error}")
                self.log(f"Row {row['row']}: stopped at status '{row['status']}' "
                         f"({type(error).__name__}: {error}). Re-run to resume.")
                self.update_batch_status(rows)
                return {"completed": False, "rows": rows}
        rows = self.read_manifest()
        self.update_batch_status(rows)
        return {"completed": True, "rows": rows}

    def update_batch_status(self, rows: list[dict]) -> None:
        status = "completed" if all(r["status"] in MANIFEST_FINAL for r in rows) else "paused"
        batches = io.read_rows("batches", self.cat)
        for b in batches:
            if b["batch_id"] == self.batch_id and b["status"] != status:
                b["status"] = status
                io.write_rows("batches", batches, self.cat)

    # ------------------------------------------------------------ one row
    def process_row(self, rows: list[dict], row: dict) -> None:
        spec = self.d["rows"][int(row["row"]) - 1]
        label = f"Row {row['row']} ({row['purpose']})"

        if row["status"] == "planned":
            # Duplicate layer 1: already registered as a source -> no network at all
            existing = [s for s in io.read_rows("sources", self.cat) if s["dedup_key"] == row["dedup_key"]]
            if existing:
                self.set(rows, row, status="skipped_duplicate",
                         last_error=f"dedup_key already registered as {existing[0]['item_id']}")
                self.log(f"{label}: duplicate of {existing[0]['item_id']} - skipped (no request made).")
                return
            body, _ = self.client.get_bytes(commons.metadata_url(row["query_title"]))
            evidence = self.batch_dir / "evidence" / f"row{row['row']}_commons_api.json"
            evidence.parent.mkdir(parents=True, exist_ok=True)
            evidence.write_bytes(body)                      # exact response = licence evidence
            info = commons.parse(json.loads(body.decode("utf-8")))
            checks, derivative = commons.verify(info, row["media_variant"])
            self.log(f"{label}: pre-download checks")
            for name, passed, value in checks:
                self.log(f"   [{'PASS' if passed else 'FAIL'}] {name}  ({value})")
            self.event(row["row"], "licence_checks", [{"check": c, "passed": p, "value": v} for c, p, v in checks])
            if not all(passed for _, passed, _ in checks):
                self.set(rows, row, status="licence_failed", licence_evidence=self.rel(evidence),
                         last_error="; ".join(c for c, p, _ in checks if not p))
                return
            self.set(rows, row, status="licence_verified", source_url=info["page_url"],
                     media_url=derivative["src"], licence_seen=info["licence_short"],
                     licence_evidence=self.rel(evidence),
                     external_ids=commons.source_fields(info, derivative)["external_ids"])

        if row["status"] == "licence_verified":
            accepted = spec["decision"] == "accept"
            self.set(rows, row, status="reviewed_accept" if accepted else "reviewed_reject",
                     reviewer=spec["reviewer"])
            if not accepted:
                return

        if row["status"] == "reviewed_accept":
            filename = Path(row["media_url"].split("/")[-1])
            from urllib.parse import unquote
            staging = self.batch_dir / "staging" / f"row{row['row']}" / unquote(filename.name)
            result = download_resumable(self.client, row["media_url"], staging, self.interrupt_after_bytes)
            self.event(row["row"], "downloaded", result)
            if result["resumed_from_byte"]:
                self.log(f"{label}: resumed download from byte {result['resumed_from_byte']:,}.")
            checksum = io.sha256_of(staging)
            # Duplicate layer 3: same content already registered
            same = [f for f in io.read_rows("source_files", self.cat) if f["sha256"] == checksum]
            if same:
                self.set(rows, row, status="failed", sha256=checksum,
                         last_error=f"possible_duplicate:{same[0]['file_id']} (identical SHA-256)")
                return
            self.set(rows, row, status="downloaded", sha256=checksum, bytes_received=result["bytes"],
                     bytes_expected=result["bytes_expected"] or "")

        if row["status"] == "downloaded":
            self.prepare_journal(row, spec)
            self.apply_journal()

    # ------------------------------------------------------------ registration journal
    def prepare_journal(self, row: dict, spec: dict, manual: dict | None = None) -> None:
        """Write the registration journal. `manual` describes a verified manual browser download."""
        from urllib.parse import unquote
        staging = self.batch_dir / "staging" / f"row{row['row']}" / unquote(row["media_url"].split("/")[-1])
        if io.sha256_of(staging) != row["sha256"]:
            raise ValueError("staged file no longer matches the checksum recorded at download")
        evidence = self.root / row["licence_evidence"]
        info = commons.parse(json.loads(evidence.read_text(encoding="utf-8")))
        _, derivative = commons.verify(info, row["media_variant"])
        fields = commons.source_fields(info, derivative)
        prefix, when = self.d["prefix"], io.now_iso()

        tables = {t: io.read_rows(t, self.cat) for t in ("sources", "source_files", "processes", "properties")}
        item_id = io.next_id([s["item_id"] for s in tables["sources"]], f"{prefix}-SRC-")
        file_id = io.next_id([f["file_id"] for f in tables["source_files"]], f"{prefix}-FIL-")
        process_ids = [p["process_id"] for p in tables["processes"]]
        acq_id = io.next_id(process_ids, f"{prefix}-PRC-")
        meas_id = io.next_id(process_ids + [acq_id], f"{prefix}-PRC-")
        raw_path = self.raw_dir / item_id / staging.name
        provenance = self.cat / "provenance" / item_id

        # Measure from the file itself; fall back to provider-reported values if the header can't be read
        try:
            measured, basis = probe_webm(staging), "direct"
        except ValueError as error:
            measured = {"width_px": derivative.get("width"), "height_px": derivative.get("height"),
                        "duration_s": info["original_duration_s"]}
            basis = f"provider_reported ({error})"
        prop_ids = [p["property_id"] for p in tables["properties"]]

        def new_prop(**values):
            pid = io.next_id(prop_ids, f"{prefix}-PRP-")
            prop_ids.append(pid)
            return {"property_id": pid, "item_id": item_id, "date": when, **values}

        properties = [new_prop(file_id=file_id, property_kind="measured", facet="quantity", name=name,
                               value=str(measured[name]), unit=unit, measurement_basis=basis, process_id=meas_id)
                      for name, unit in (("width_px", "px"), ("height_px", "px"), ("duration_s", "s"))]
        properties += [new_prop(property_kind="interpreted", facet=facet, name=facet, value=value,
                                author="Claude Code (proposal)", rationale=rationale,
                                verification_status="proposed")
                       for facet, value, rationale in self.d["proposed_interpretations"]]

        journal = {
            "batch_id": self.batch_id, "manifest_row": row["row"], "created": when,
            "item_id": item_id, "sha256": row["sha256"],
            "move": {"from": self.rel(staging), "to": self.rel(raw_path)},
            "provenance": {
                "dir": self.rel(provenance),
                "copy_evidence_from": row["licence_evidence"],
                "evidence_name": "commons_api_videoinfo.json",
                "acquisition_log": {
                    "item_id": item_id, "batch_id": self.batch_id, "runner_version": RUNNER_VERSION,
                    "python": platform.python_version(), "api_url": commons.metadata_url(row["query_title"]),
                    "page_url": info["page_url"], "licence": info["licence_short"],
                    "original_upload": {"url": info["original_url"], "bytes": info["original_size"],
                                        "width": info["original_width"], "height": info["original_height"],
                                        "duration_s": info["original_duration_s"], "mime": info["original_mime"],
                                        "commons_sha1": info["original_sha1"], "uploaded": info["upload_timestamp"]},
                    "access_copy": {"variant": row["media_variant"], "url": row["media_url"],
                                    "bytes": int(row["bytes_received"]), "sha256": row["sha256"],
                                    "measured": measured, "measurement_basis": basis},
                    "relationship": "access_copy is a Wikimedia transcode of original_upload; one source record",
                    "acquisition_mode": "manual_browser_download" if manual else "api_download",
                    "manual_import": manual,
                },
            },
            "tables": {
                "processes": [
                    {"process_id": acq_id, "process_type": "acquisition",
                     "tool": "src/acquisition/import_manual.py (manual browser download)" if manual
                     else "src/acquisition/run_batch.py",
                     "tool_version": f"{RUNNER_VERSION} (Python {platform.python_version()})",
                     "parameters": json.dumps({"adapter": "commons", "variant": row["media_variant"],
                                               "media_url": row["media_url"],
                                               "mode": "manual_browser_download" if manual else "api_download",
                                               **({"manual_checks": manual.get("checks")} if manual else {})},
                                              ensure_ascii=False),
                     "input_ids": row["dedup_key"], "batch_id": self.batch_id, "run_date": when,
                     "operator": self.d["collector"]},
                    {"process_id": meas_id, "process_type": "measurement",
                     "tool": "src/acquisition/media_probe.py + sha256", "tool_version": RUNNER_VERSION,
                     "parameters": json.dumps({"hash": "sha256", "header": "EBML/WebM"}),
                     "input_ids": file_id, "batch_id": self.batch_id, "run_date": when,
                     "operator": self.d["collector"]},
                ],
                "source_files": [{
                    "file_id": file_id, "item_id": item_id, "file_role": "access_copy",
                    "original_filename": staging.name, "stored_filename": staging.name,
                    "raw_path": self.rel(raw_path), "file_format": "webm", "mime_type": "video/webm",
                    "sha256": row["sha256"], "file_size_bytes": row["bytes_received"],
                    "source_file_url": row["media_url"], "retrieval_date": when, "process_id": acq_id,
                    "rename_reason": (manual or {}).get("rename_reason", ""),
                    "notes": fields["access_copy_note"] + (
                        " Obtained by manual browser download (automated download rate-limited, HTTP 429)"
                        f"; browser filename: '{manual['browser_filename']}'." if manual else ""),
                }],
                "properties": properties,
                "sources": [{
                    "item_id": item_id, "catalogue": self.d["catalogue"], "modality": self.d["modality"],
                    "subtype": self.d["subtype"], "title": fields["title"], "creator": fields["creator"],
                    "date_created": fields["date_created"], "description": fields["description"],
                    "source_origin": "external", "raw_retained": "true", "research_role": "core",
                    "source_name": fields["source_name"], "source_url": fields["source_url"],
                    "external_ids": fields["external_ids"], "dedup_key": row["dedup_key"],
                    "retrieval_method": "manual_download" if manual else "api",
                    "retrieval_query": commons.metadata_url(row["query_title"]),
                    "retrieval_date": when, "batch_id": self.batch_id,
                    "primary_mechanism_family": "unclassified",   # family stays a proposal (properties)
                    "licence": fields["licence"], "licence_url": fields["licence_url"], "licence_class": "open",
                    "licence_basis": fields["licence_basis"],
                    "licence_evidence_path": f"{self.rel(provenance)}/commons_api_videoinfo.json",
                    "attribution": fields["attribution"], "primary_file_id": file_id, "file_count": "1",
                    "collection_session": self.d["collection_session"], "collector": self.d["collector"],
                    "inclusion_rationale": spec["inclusion_rationale"], "review_status": "pending",
                    "schema_version": SCHEMA_VERSION,
                }],
            },
            "updates": {"candidates": [{"candidate_id": spec["candidate_id"],
                                        "set": {"decision": "acquired", "registered_item_id": item_id}}]},
        }
        temporary = self.journal_path.with_suffix(".json.tmp")
        temporary.write_text(json.dumps(journal, indent=2, ensure_ascii=False), encoding="utf-8")
        os.replace(temporary, self.journal_path)
        self.event(row["row"], "journal_written", item_id)

    def apply_journal(self) -> None:
        """Apply (or finish applying) the registration journal. Every step is idempotent."""
        j = json.loads(self.journal_path.read_text(encoding="utf-8"))
        source, target = self.root / j["move"]["from"], self.root / j["move"]["to"]
        if not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(source), str(target))
        if io.sha256_of(target) != j["sha256"]:
            raise ValueError(f"file at {j['move']['to']} does not match the journal checksum")
        os.chmod(target, stat.S_IREAD | stat.S_IRGRP | stat.S_IROTH)

        prov = self.root / j["provenance"]["dir"]
        prov.mkdir(parents=True, exist_ok=True)
        evidence_copy = prov / j["provenance"]["evidence_name"]
        if not evidence_copy.exists():
            shutil.copy2(self.root / j["provenance"]["copy_evidence_from"], evidence_copy)
        log_path = prov / "acquisition_log.json"
        if not log_path.exists():
            log_path.write_text(json.dumps(j["provenance"]["acquisition_log"], indent=2, ensure_ascii=False),
                                encoding="utf-8")

        for count, table in enumerate(TABLE_ORDER, start=1):
            key = PRIMARY_KEYS[table]
            current = io.read_rows(table, self.cat)
            present = {r[key] for r in current}
            missing = [r for r in j["tables"][table] if r[key] not in present]
            if missing:
                io.write_rows(table, current + missing, self.cat)
            if self.crash_after_tables is not None and count == self.crash_after_tables:
                raise SimulatedCrash(f"simulated crash after writing {count} table(s)")

        for update in j["updates"]["candidates"]:
            candidates = io.read_rows("candidates", self.cat)
            for c in candidates:
                if c["candidate_id"] == update["candidate_id"] and any(c[k] != v for k, v in update["set"].items()):
                    c.update(update["set"])
                    io.write_rows("candidates", candidates, self.cat)

        rows = self.read_manifest()
        for row in rows:
            if row["row"] == j["manifest_row"] and row["status"] != "registered":
                self.set(rows, row, status="registered", item_id=j["item_id"], last_error="")
        self.journal_path.unlink()
        self.event(j["manifest_row"], "registered", j["item_id"])
        self.log(f"Registered {j['item_id']} -> {j['move']['to']}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run an approved acquisition batch.")
    parser.add_argument("batch_id")
    parser.add_argument("--interrupt-after-bytes", type=int, default=None,
                        help="TEST ONLY: stop the download after this many bytes")
    args = parser.parse_args()
    definition = batch_definitions.BATCHES.get(args.batch_id)
    if not definition:
        print(f"Batch {args.batch_id} is not defined/approved in batch_definitions.py")
        return 1
    runner = BatchRunner(io.PROJECT_ROOT, args.batch_id, definition, HttpClient(USER_AGENT),
                         interrupt_after_bytes=args.interrupt_after_bytes)
    result = runner.run()
    print("\nManifest:")
    for row in result["rows"]:
        print(f"  row {row['row']}: {row['status']:18s} {row.get('item_id', '')}  {row.get('last_error', '')}")
    return 0 if result["completed"] else 2


if __name__ == "__main__":
    sys.exit(main())
