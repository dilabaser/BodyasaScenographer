"""
import_manual.py — controlled import of a MANUALLY downloaded media file into an existing batch.

Used when automated download is refused (e.g. HTTP 429) and the designer downloads the file in a
browser instead. The file is imported into the SAME batch row, manifest and registration journal,
so it becomes the same single source record: never a separate or duplicate source.

Usage (from the project root):
    python -m src.acquisition.import_manual COS-BAT-00001 --check-only   # checks only, changes nothing
    python -m src.acquisition.import_manual COS-BAT-00001                # checks, then imports

By default the file is taken from data/catalogue/batches/<batch>/manual_inbox/ (exactly one file).

Checks (ALL must pass before anything is written):
   1. the manifest row is waiting for media (status reviewed_accept) and is not registered
   2. its dedup_key is not already a registered source
   3. the saved Commons licence evidence still passes every licence check (offline re-check)
      and names the same 480p media URL as the manifest
   4. exactly one file is in the inbox
   5. the file really is WebM (EBML header, DocType 'webm'), whatever its name
   6. its size equals the size the Wikimedia server reported for the 480p file
   7. its SHA-1 equals the checksum the Wikimedia server reported (x-object-meta-sha1base36)
   8. its frame size equals the 480p transcode (640 x 480)
   9. its duration matches the original film (+/- 1 s)
  10. its SHA-256 is not already registered for another file

Import order (the source is marked registered only at the very end):
   copy inbox -> staging, re-verify SHA-256 -> manifest row 'downloaded' -> registration journal
   -> file moved to raw/ and made read-only, SHA-256 checked again -> table rows -> manifest
   'registered' -> journal removed -> inbox copy removed.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

from src.acquisition import batch_definitions
from src.acquisition.adapters import commons
from src.acquisition.media_probe import probe_webm
from src.acquisition.run_batch import BatchRunner
from src.catalogue import catalogue_io as io

BASE36 = "0123456789abcdefghijklmnopqrstuvwxyz"


def sha1_base36(path: Path) -> str:
    """SHA-1 of a file written in base 36, as Wikimedia's media servers report it."""
    number = int(hashlib.sha1(path.read_bytes()).hexdigest(), 16)
    digits = ""
    while number:
        number, remainder = divmod(number, 36)
        digits = BASE36[remainder] + digits
    return digits or "0"


def run_checks(runner: BatchRunner, row: dict, spec: dict, file: Path | None,
               inbox_files: list[Path]) -> tuple[list[tuple[str, bool, str]], dict]:
    expected = spec["manual_import"]
    checks, facts = [], {}

    def add(name, passed, detail):
        checks.append((name, bool(passed), str(detail)))

    add("manifest row waiting for media (reviewed_accept)", row["status"] == "reviewed_accept", row["status"])
    registered = [s["item_id"] for s in io.read_rows("sources", runner.cat) if s["dedup_key"] == row["dedup_key"]]
    add("source not already registered (dedup_key)", not registered, registered[0] if registered else "not registered")

    evidence = runner.root / row["licence_evidence"] if row.get("licence_evidence") else None
    if evidence and evidence.is_file():
        info = commons.parse(json.loads(evidence.read_text(encoding="utf-8")))
        licence_checks, derivative = commons.verify(info, row["media_variant"])
        add("saved licence evidence still passes all licence checks",
            all(p for _, p, _ in licence_checks), info["licence_short"])
        add("evidence and manifest name the same 480p URL",
            derivative and derivative["src"] == row["media_url"], row["media_url"])
    else:
        info, derivative = None, None
        add("saved licence evidence present", False, row.get("licence_evidence") or "(none)")

    add("exactly one file supplied", file is not None,
        file.name if file else f"{len(inbox_files)} file(s) in inbox")
    if file is None:
        return checks, facts

    facts.update(browser_filename=file.name, size=file.stat().st_size,
                 sha256=io.sha256_of(file), sha1_base36=sha1_base36(file))
    try:
        probe = probe_webm(file)
        facts["probe"] = probe
        add("file type is WebM (EBML header, DocType 'webm')", probe.get("doc_type") == "webm",
            probe.get("doc_type", "?"))
    except ValueError as error:
        probe = {}
        add("file type is WebM (EBML header, DocType 'webm')", False, error)
    add("size equals Wikimedia-reported size", facts["size"] == expected["expected_bytes"],
        f"{facts['size']:,} vs {expected['expected_bytes']:,} bytes")
    add("SHA-1 equals Wikimedia-reported checksum",
        facts["sha1_base36"].lstrip("0") == expected["provider_sha1_base36"].lstrip("0"),
        f"{facts['sha1_base36']} vs {expected['provider_sha1_base36']}")
    if derivative:
        add("frame size equals the 480p transcode",
            (probe.get("width_px"), probe.get("height_px")) == (derivative.get("width"), derivative.get("height")),
            f"{probe.get('width_px')}x{probe.get('height_px')}")
    if info and probe.get("duration_s") is not None:
        add("duration matches the original film (+/- 1 s)",
            abs(probe["duration_s"] - float(info["original_duration_s"])) <= 1.0,
            f"{probe['duration_s']} s vs {info['original_duration_s']} s")
    same = [f["file_id"] for f in io.read_rows("source_files", runner.cat) if f["sha256"] == facts["sha256"]]
    add("SHA-256 not already registered", not same, same[0] if same else "new content")
    facts["filename_matches"] = file.name == expected["expected_filename"]
    return checks, facts


def main(argv: list[str] | None = None, root: Path | None = None, log=print) -> int:
    parser = argparse.ArgumentParser(description="Controlled import of a manually downloaded file.")
    parser.add_argument("batch_id")
    parser.add_argument("--row", default="1")
    parser.add_argument("--file", help="Path of the downloaded file (default: the single file in manual_inbox/)")
    parser.add_argument("--check-only", action="store_true", help="Run all checks; change nothing")
    args = parser.parse_args(argv)

    definition = batch_definitions.BATCHES.get(args.batch_id)
    if not definition:
        log(f"Batch {args.batch_id} is not defined/approved.")
        return 1
    runner = BatchRunner(root or io.PROJECT_ROOT, args.batch_id, definition, client=None, log=log)
    if not runner.manifest_path.exists():
        log("No manifest for this batch: run the batch first.")
        return 1
    if runner.journal_path.exists():
        if args.check_only:
            log("An unfinished registration journal exists. Run without --check-only to complete it.")
            return 1
        log("Unfinished registration journal found: completing it first (no network).")
        runner.apply_journal()
        runner.update_batch_status(runner.read_manifest())
        return 0

    rows = runner.read_manifest()
    row = next((r for r in rows if r["row"] == args.row), None)
    if row is None:
        log(f"Manifest has no row {args.row}.")
        return 1
    spec = definition["rows"][int(args.row) - 1]
    if "manual_import" not in spec:
        log("This batch row is not approved for manual import.")
        return 1

    inbox = runner.batch_dir / "manual_inbox"
    inbox_files = sorted(p for p in inbox.glob("*") if p.is_file()) if inbox.exists() else []
    file = Path(args.file) if args.file else (inbox_files[0] if len(inbox_files) == 1 else None)

    checks, facts = run_checks(runner, row, spec, file, inbox_files)
    log(f"Manual import checks - {args.batch_id} row {args.row}")
    for name, passed, detail in checks:
        log(f"  [{'PASS' if passed else 'FAIL'}] {name}  ({detail})")
    if facts:
        log(f"  SHA-256: {facts['sha256']}")
        if not facts["filename_matches"]:
            log(f"  Note: browser filename '{facts['browser_filename']}' differs; it will be stored under the "
                f"provider's filename '{spec['manual_import']['expected_filename']}' (reason recorded).")
    if not all(p for _, p, _ in checks):
        log("\nNot imported: at least one check failed. Nothing was changed.")
        return 1
    if args.check_only:
        log("\nAll checks passed (check-only mode). Nothing was changed.")
        return 0

    # ---- import: staging copy, re-verify, manifest 'downloaded', journal, registration ----
    expected_name = spec["manual_import"]["expected_filename"]
    staging = runner.batch_dir / "staging" / f"row{row['row']}" / expected_name
    staging.parent.mkdir(parents=True, exist_ok=True)
    for leftover in staging.parent.glob("*.part"):
        leftover.unlink()                       # no partial automated download is mixed in
    shutil.copy2(file, staging)
    if io.sha256_of(staging) != facts["sha256"]:
        staging.unlink()
        log("Copy to staging did not verify; nothing registered.")
        return 1
    runner.set(rows, row, status="downloaded", sha256=facts["sha256"], bytes_received=facts["size"],
               bytes_expected=spec["manual_import"]["expected_bytes"], last_error="")
    manual = {
        "browser_filename": facts["browser_filename"],
        "imported_from": file.resolve().relative_to(runner.root.resolve()).as_posix()
        if runner.root.resolve() in file.resolve().parents else "(outside project)",
        "imported_at": io.now_iso(),
        "reference_values": spec["manual_import"],
        "checks": [{"check": c, "passed": p, "value": v} for c, p, v in checks],
        "sha1_base36": facts["sha1_base36"],
        "rename_reason": "" if facts["filename_matches"] else
        f"browser saved the file as '{facts['browser_filename']}'; stored under the provider's filename",
    }
    runner.prepare_journal(row, spec, manual=manual)
    runner.apply_journal()
    runner.update_batch_status(runner.read_manifest())   # 'completed' once every row is final
    if inbox in file.parents:
        file.unlink()                          # verified copy now stored read-only in raw/
    log("\nImported and registered. Run: python -m src.catalogue.validate_catalogue")
    return 0


if __name__ == "__main__":
    sys.exit(main())
