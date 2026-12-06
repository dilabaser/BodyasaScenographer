"""
register_met_object.py — Pilot 01 dry run (one item only), schema rev 4

Acquires ONE public-domain object from The Metropolitan Museum of Art Open Access
collection and registers it as a source in the Anatomy of Space catalogue.

Selected item (approved by the designer for the dry run):
    Met object 344317 — Giuseppe Galli Bibiena,
    "Design for a Stage Set: The Gallery of a Magnificent Palace Decorated with Mirrors"

What the script does, in order:
    1. Duplicate check: if dedup_key "met:<id>" is already in sources.csv, it re-verifies the
       stored file's checksum and stops WITHOUT network access or writing anything.
    2. Reads the official Met API record and verifies it (object ID, public-domain flag,
       official https image URL) BEFORE downloading. Any failed check stops the run.
    3. Downloads only the primary image (to a .part file first), keeping its original filename.
    4. Computes SHA-256, size and pixel dimensions; makes the raw file read-only.
    5. Saves the exact API record and an acquisition log as provenance.
    6. Registers: sources (Level 1), source_files (Level 2), processes, properties.

Standard library only. Run from the project root:
    python -m src.acquisition.register_met_object
"""

from __future__ import annotations

import hashlib
import json
import os
import platform
import stat
import struct
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from src.catalogue import catalogue_io as io
from src.catalogue.schema import SCHEMA_VERSION

SCRIPT_VERSION = "0.2.0"
MET_OBJECT_ID = 344317
MET_API_URL = f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{MET_OBJECT_ID}"
OFFICIAL_IMAGE_HOST = "images.metmuseum.org"
USER_AGENT = "TBAS-V2-research-catalogue/0.2 (academic, non-commercial)"  # generic, no personal data

CATALOGUE, PREFIX, MODALITY, SUBTYPE = "anatomy_of_space", "AOS", "drawing", "set_design"
COLLECTION_SESSION = "pilot_01"
COLLECTOR = "project designer (acquisition run by Claude Code)"
PRIMARY_MECHANISM_FAMILY = "threshold_invitation"  # designer decision (PILOT01_VISUAL_REVIEW.md)
INCLUSION_RATIONALE = ("Scenographic stage-set drawing of a layered gallery with mirrors; selected by "
                       "the designer for Threshold & Invitation (frames, receding thresholds, mirrors).")
LICENCE, LICENCE_URL = "CC0-1.0", "https://creativecommons.org/publicdomain/zero/1.0/"
LICENCE_BASIS = "Met Open Access; API field isPublicDomain = true"

RAW_DIR = io.DATA_DIR / CATALOGUE / "raw" / MODALITY


def http_get(url: str) -> tuple[bytes, dict]:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        body = response.read()
        headers = {"final_url": response.geturl(), "status": response.status,
                   "content_type": response.headers.get("Content-Type", ""),
                   "content_length": response.headers.get("Content-Length", ""),
                   "last_modified": response.headers.get("Last-Modified", ""),
                   "etag": response.headers.get("ETag", "")}
    return body, headers


def image_dimensions(path: Path) -> tuple[int, int, str]:
    """(width, height, format) from a JPEG or PNG header, without extra libraries."""
    data = path.read_bytes()
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        width, height = struct.unpack(">II", data[16:24])
        return width, height, "png"
    if data[:2] == b"\xff\xd8":
        i = 2
        while i < len(data):
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                height, width = struct.unpack(">HH", data[i + 5:i + 9])
                return width, height, "jpg"
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            i += 2 + struct.unpack(">H", data[i + 2:i + 4])[0]
    raise ValueError(f"Not a readable JPEG/PNG file: {path.name}")


def verify_record(record: dict) -> list[tuple[str, bool, str]]:
    image_url = record.get("primaryImage") or ""
    parsed = urllib.parse.urlparse(image_url)
    return [
        (f"API object ID matches {MET_OBJECT_ID}", record.get("objectID") == MET_OBJECT_ID, str(record.get("objectID"))),
        ("isPublicDomain is true", record.get("isPublicDomain") is True, str(record.get("isPublicDomain"))),
        ("primaryImage URL present", bool(image_url), image_url or "(empty)"),
        ("image URL uses https", parsed.scheme == "https", parsed.scheme),
        ("image URL on official Met image host", parsed.netloc == OFFICIAL_IMAGE_HOST, parsed.netloc),
    ]


def main() -> int:
    print(f"register_met_object.py v{SCRIPT_VERSION} - Met object {MET_OBJECT_ID}\n")
    dedup_key = f"met:{MET_OBJECT_ID}"

    # 1. Duplicate check (no network access if already registered)
    sources, files = io.read_rows("sources"), io.read_rows("source_files")
    existing = [s for s in sources if s["dedup_key"] == dedup_key]
    if existing:
        source = existing[0]
        primary = next((f for f in files if f["file_id"] == source["primary_file_id"]), None)
        ok = bool(primary) and (io.PROJECT_ROOT / primary["raw_path"]).exists() and \
            io.sha256_of(io.PROJECT_ROOT / primary["raw_path"]) == primary["sha256"]
        print(f"Duplicate: {dedup_key} is already registered as {source['item_id']}. Nothing written.")
        print(f"Stored file checksum re-verified: {'OK' if ok else 'MISMATCH OR MISSING - investigate'}")
        return 0 if ok else 1

    # 2. Official record + checks before download
    record_bytes, record_headers = http_get(MET_API_URL)
    record = json.loads(record_bytes.decode("utf-8"))
    checks = verify_record(record)
    print("Pre-download checks:")
    for label, passed, detail in checks:
        print(f"  [{'PASS' if passed else 'FAIL'}] {label}  ({detail})")
    if not all(passed for _, passed, _ in checks):
        print("\nStopped: a check failed. Nothing was downloaded or written.")
        return 1

    # 3. IDs and paths
    item_id = io.next_id([s["item_id"] for s in sources], f"{PREFIX}-SRC-")
    file_id = io.next_id([f["file_id"] for f in files], f"{PREFIX}-FIL-")
    processes, properties = io.read_rows("processes"), io.read_rows("properties")
    acquisition_id = io.next_id([p["process_id"] for p in processes], f"{PREFIX}-PRC-")
    measurement_id = io.next_id([p["process_id"] for p in processes] + [acquisition_id], f"{PREFIX}-PRC-")
    image_url = record["primaryImage"]
    original_filename = urllib.parse.unquote(Path(urllib.parse.urlparse(image_url).path).name)
    raw_path = RAW_DIR / item_id / original_filename          # original filename kept
    provenance_dir = io.PROVENANCE_DIR / item_id
    raw_path.parent.mkdir(parents=True, exist_ok=True)
    provenance_dir.mkdir(parents=True, exist_ok=True)

    # 4. Download (resumable: an existing complete file from an interrupted run is reused)
    if raw_path.exists():
        image_headers = {"note": "reused file from an interrupted earlier run"}
    else:
        image_bytes, image_headers = http_get(image_url)
        if not image_headers["content_type"].startswith("image/"):
            print(f"Stopped: not an image ({image_headers['content_type']}).")
            return 1
        part = raw_path.with_name(raw_path.name + ".part")
        part.write_bytes(image_bytes)
        part.replace(raw_path)

    # 5. Measure, protect
    checksum, size = io.sha256_of(raw_path), raw_path.stat().st_size
    width, height, fmt = image_dimensions(raw_path)
    os.chmod(raw_path, stat.S_IREAD | stat.S_IRGRP | stat.S_IROTH)
    when = io.now_iso()

    # 6. Provenance
    api_record_path = provenance_dir / f"met_api_object_{MET_OBJECT_ID}.json"
    api_record_path.write_bytes(record_bytes)
    (provenance_dir / "acquisition_log.json").write_text(json.dumps({
        "item_id": item_id, "script": "src/acquisition/register_met_object.py",
        "script_version": SCRIPT_VERSION, "python": platform.python_version(),
        "api_url": MET_API_URL, "api_response": record_headers,
        "api_record_sha256": hashlib.sha256(record_bytes).hexdigest(),
        "pre_download_checks": [{"check": c, "passed": p, "value": v} for c, p, v in checks],
        "image_url": image_url, "image_response": image_headers, "registered": when,
        "licence": LICENCE, "licence_basis": LICENCE_BASIS,
        "measured": {"sha256": checksum, "file_size_bytes": size, "width_px": width,
                     "height_px": height, "format": fmt},
    }, indent=2, ensure_ascii=False), encoding="utf-8")

    # 7. Register (Level 1 source, Level 2 file, processes, measured properties)
    rel = lambda p: p.relative_to(io.PROJECT_ROOT).as_posix()  # noqa: E731
    io.append_rows("sources", [{
        "item_id": item_id, "catalogue": CATALOGUE, "modality": MODALITY, "subtype": SUBTYPE,
        "title": record.get("title", ""), "creator": record.get("artistDisplayName") or "unknown",
        "date_created": record.get("objectDate", ""),
        "description": f"{record.get('medium', '')}; {record.get('dimensions', '')}",
        "source_origin": "external", "raw_retained": "true", "research_role": "core",
        "source_name": "The Metropolitan Museum of Art - Open Access",
        "source_url": record.get("objectURL", ""),
        "external_ids": f"met_object_id:{MET_OBJECT_ID}|met_accession:{record.get('accessionNumber', '')}",
        "dedup_key": dedup_key, "retrieval_method": "api", "retrieval_query": MET_API_URL,
        "retrieval_date": when, "primary_mechanism_family": PRIMARY_MECHANISM_FAMILY,
        "licence": LICENCE, "licence_url": LICENCE_URL, "licence_class": "open",
        "licence_basis": LICENCE_BASIS, "licence_evidence_path": rel(api_record_path),
        "attribution": (f"{record.get('artistDisplayName')}, {record.get('title')}, {record.get('objectDate')}. "
                        f"The Metropolitan Museum of Art, {record.get('creditLine')} "
                        f"({record.get('accessionNumber')}). Public domain (Met Open Access, CC0)."),
        "primary_file_id": file_id, "file_count": "1", "collection_session": COLLECTION_SESSION,
        "collector": COLLECTOR, "inclusion_rationale": INCLUSION_RATIONALE,
        "review_status": "pending", "schema_version": SCHEMA_VERSION,
    }])
    io.append_rows("source_files", [{
        "file_id": file_id, "item_id": item_id, "file_role": "primary",
        "original_filename": original_filename, "stored_filename": original_filename,
        "raw_path": rel(raw_path), "file_format": fmt, "mime_type": f"image/{'jpeg' if fmt == 'jpg' else fmt}",
        "sha256": checksum, "file_size_bytes": str(size), "source_file_url": image_url,
        "retrieval_date": when, "process_id": acquisition_id,
    }])
    io.append_rows("processes", [
        {"process_id": acquisition_id, "process_type": "acquisition",
         "tool": "src/acquisition/register_met_object.py",
         "tool_version": f"{SCRIPT_VERSION} (Python {platform.python_version()})",
         "parameters": json.dumps({"met_object_id": MET_OBJECT_ID, "image_url": image_url}),
         "input_ids": dedup_key, "run_date": when, "operator": COLLECTOR},
        {"process_id": measurement_id, "process_type": "measurement",
         "tool": "src/acquisition/register_met_object.py (sha256 + image header)",
         "tool_version": SCRIPT_VERSION, "parameters": json.dumps({"hash": "sha256"}),
         "input_ids": file_id, "run_date": when, "operator": COLLECTOR},
    ])
    prop_ids = [p["property_id"] for p in properties]
    rows = []
    for name, value in (("width_px", width), ("height_px", height)):
        pid = io.next_id(prop_ids, f"{PREFIX}-PRP-")
        prop_ids.append(pid)
        rows.append({"property_id": pid, "item_id": item_id, "file_id": file_id,
                     "property_kind": "measured", "facet": "quantity", "name": name,
                     "value": str(value), "unit": "px", "measurement_basis": "direct",
                     "process_id": measurement_id, "date": when})
    io.append_rows("properties", rows)

    print(f"\nRegistered {item_id} ({file_id}): {rel(raw_path)}  {width}x{height}px  sha256 {checksum}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
