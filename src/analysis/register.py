"""register.py — record an ML output"""

from __future__ import annotations

import hashlib
import json
import platform
from pathlib import Path

from src.catalogue import catalogue_io as io

ROOT = io.PROJECT_ROOT
CAT = ROOT / "data" / "catalogue"
_SHA: dict = {}


def sha256(path: Path) -> str:
    path = Path(path)
    if path not in _SHA:
        _SHA[path] = hashlib.sha256(path.read_bytes()).hexdigest()
    return _SHA[path]


def register_ml_output(code: str, parent_ids: list[str], derived_type: str, out_path: Path, tool: str, tool_version: str,
                       checkpoint: Path | None, parameters: dict, modality_in: str, modality_out: str = "json",
                       searchable: bool = True, notes: str = "") -> str:
    """Append (or replace for the same parent + type) one derived ml_output row and its process row."""
    catalogue = {"AOS": "anatomy_of_space", "COS": "choreography_of_space", "ASC": "acoustic_spatial_cues"}[code]
    derived, processes = io.read_rows("derived", CAT), io.read_rows("processes", CAT)
    rel = Path(out_path).resolve().relative_to(ROOT.resolve()).as_posix()
    existing = next((d for d in derived if d["path"] == rel), None)
    pid = existing["process_id"] if existing else io.next_id([p["process_id"] for p in processes], f"{code}-PRC-")
    proc = {"process_id": pid, "process_type": "ml_inference", "tool": tool, "tool_version": tool_version,
            "checkpoint": Path(checkpoint).name if checkpoint else "", "checkpoint_sha256": sha256(checkpoint) if checkpoint else "",
            "parameters": json.dumps(parameters, sort_keys=True), "random_seed": "", "input_ids": ";".join(parent_ids),
            "batch_id": "", "run_date": io.now_iso(), "device": f"cpu ({platform.processor() or platform.machine()})",
            "operator": "Claude Code (approved Phase 02 analysis)", "notes": notes}
    row = {"item_id": existing["item_id"] if existing else io.next_id([d["item_id"] for d in derived], f"{code}-DER-"),
           "catalogue": catalogue, "output_class": "ml_output", "derived_type": derived_type, "parent_ids": ";".join(parent_ids),
           "process_id": pid, "modality_in": modality_in, "modality_out": modality_out, "region": "",
           "stored_filename": Path(out_path).name, "path": rel, "file_format": Path(out_path).suffix.lstrip("."),
           "sha256": sha256(out_path) if not existing else hashlib.sha256(Path(out_path).read_bytes()).hexdigest(),
           "is_searchable": "true" if searchable else "false", "is_fragment": "false", "generated_by_project": "true",
           "review_status": "pending", "licence_inherited": "inherited from parent source(s)"}
    derived = [d for d in derived if d["path"] != rel] + [row]
    processes = [p for p in processes if p["process_id"] != pid] + [proc]
    io.write_rows("processes", processes, CAT)
    io.write_rows("derived", derived, CAT)
    return row["item_id"]
