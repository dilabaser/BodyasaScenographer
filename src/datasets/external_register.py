"""
external_register.py — read-in-place register of the designer-collected datasets (config/external_datasets.json)
"""

from __future__ import annotations

import csv
import hashlib
import json
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / "config" / "external_datasets.json").read_text(encoding="utf-8"))
OUT = ROOT / "data" / "external_register"
FIELDS = ["item_id", "dataset", "kind", "filename", "folder", "sha256", "size_bytes", "duplicate_of", "licence", "licence_class",
          "review_status", "registered", "notes"]
# filename = path RELATIVE to the dataset root (posix separators); folder = its top-level folder (the designer's category), '' at the root
KIND = {".jpg": "image", ".jpeg": "image", ".png": "image", ".webp": "image", ".mp4": "video", ".mov": "video",
        ".webm": "video", ".mkv": "video", ".mp3": "audio", ".wav": "audio", ".ogg": "audio", ".flac": "audio"}


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def root_of(prefix: str) -> Path:
    return Path(CONFIG["datasets"][prefix]["root"])


def read(prefix: str) -> list[dict]:
    p = OUT / f"{prefix}.csv"
    if not p.exists():
        return []
    with open(p, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def path_of(item_id: str) -> Path:
    """Resolve a register ID to its file"""
    prefix = item_id[:3]
    for r in read(prefix):
        if r["item_id"] == item_id:
            root = root_of(prefix).resolve()
            p = (root / r["filename"]).resolve()
            if root in p.parents and p.is_file():          
                return p
    raise FileNotFoundError(item_id)


FRAME_RE = re.compile(r"^(?P<base>.+)_frame_(?P<n>\d+)\.(?:png|jpe?g|webp)$", re.IGNORECASE)


def frames_of(item_id: str) -> list[tuple[int, Path]]:
    """Ordered (frame number, file) list of a registered frame sequence"""
    prefix = item_id[:3]
    for r in read(prefix):
        if r["item_id"] == item_id and r["kind"] == "frame_sequence":
            base = r["filename"].rsplit("_frame_", 1)[0]
            out = []
            for p in root_of(prefix).iterdir():
                m = FRAME_RE.match(p.name)
                if m and m["base"] == base and p.is_file():
                    out.append((int(m["n"]), p))
            return sorted(out)
    raise FileNotFoundError(item_id)


def _sequences(root: Path, rows: list[dict]) -> dict[str, dict]:
    """Group <base>_frame_<n>.png files into frame sequences"""
    seqs: dict[str, list[tuple[int, Path]]] = {}
    for p in root.iterdir():
        m = FRAME_RE.match(p.name)
        if m and p.is_file():
            seqs.setdefault(m["base"], []).append((int(m["n"]), p))
    out = {}
    for base, fr in seqs.items():
        fr.sort()
        h = hashlib.sha256()
        for _, p in fr:
            h.update(sha256(p).encode())
        video = next((r["item_id"] for r in rows if r["kind"] == "video" and Path(r["filename"]).stem == base), "")
        out[f"{base}_frame_*{fr[0][1].suffix.lower()}"] = {
            "sha256": h.hexdigest(), "size": sum(p.stat().st_size for _, p in fr), "n": len(fr), "first": fr[0][0], "last": fr[-1][0],
            "video": video}
    return out


def scan(prefix: str) -> list[dict]:
    root = root_of(prefix)
    rows = read(prefix)
    by_name = {r["filename"]: r for r in rows}
    n = max([int(r["item_id"][4:]) for r in rows] or [0])
    seen = {r["sha256"]: r["item_id"] for r in rows if not r["duplicate_of"]}
    for pattern, s in _sequences(root, rows).items():          
        note = (f"frame sequence: {s['n']} frames ({s['first']}-{s['last']}); "
                + (f"extracted from {s['video']} (already indexed as video; sequence not re-indexed)" if s["video"]
                   else "no source video in the folder; indexed as an ordered frame sequence"))
        if pattern in by_name:
            r = by_name[pattern]
            if r["sha256"] != s["sha256"]:                    
                r.update(sha256=s["sha256"], size_bytes=s["size"], notes=note)
            continue
        n += 1
        iid = f"{prefix}-{n:05d}"
        rows.append({"item_id": iid, "dataset": CONFIG["datasets"][prefix]["name"], "kind": "frame_sequence", "filename": pattern,
                     "sha256": s["sha256"], "size_bytes": s["size"], "duplicate_of": "", "licence": CONFIG["licence"],
                     "licence_class": CONFIG["licence_class"], "review_status": "pending",
                     "registered": time.strftime("%Y-%m-%dT%H:%M:%S"), "notes": note})
        by_name[pattern] = rows[-1]
    files = sorted((p for p in root.rglob("*") if p.is_file() and KIND.get(p.suffix.lower()) and not (p.parent == root and FRAME_RE.match(p.name))),
                   key=lambda x: x.relative_to(root).as_posix().lower())
    rel = lambda p: p.relative_to(root).as_posix()
    present = {rel(p) for p in files}
    lost = {}
    for r in rows:
        r.setdefault("folder", "")
        if r["kind"] != "frame_sequence" and r["filename"] not in present:
            lost.setdefault(r["sha256"], []).append(r)
    claimed = {r["filename"] for r in rows if r["filename"] in present}
    hashes = {}
    for p in files:
        if rel(p) in claimed:
            continue
        digest = hashes[rel(p)] = sha256(p)
        if lost.get(digest):
            r = lost[digest].pop(0)
            r["notes"] = ((r["notes"] + "; ") if r["notes"] else "") + f"moved by the designer from '{r['filename']}'"
            r["filename"] = rel(p)
            claimed.add(rel(p))
    for r in rows:
        if r["kind"] != "frame_sequence":
            parts = r["filename"].split("/")
            r["folder"] = parts[0] if len(parts) > 1 else ""
    by_name = {r["filename"]: r for r in rows}
    for p in files:
        kind = KIND.get(p.suffix.lower())
        if rel(p) in by_name:
            continue
        digest = hashes.get(rel(p)) or sha256(p)
        n += 1
        iid = f"{prefix}-{n:05d}"
        dup = seen.get(digest, "")
        seen.setdefault(digest, iid)
        note = "byte-identical copy; skipped by analysis" if dup else ""
        if prefix == "CHO" and kind == "image":
            note = note or "still image (not a frame sequence); not used as choreography"
        parts = rel(p).split("/")
        rows.append({"item_id": iid, "dataset": CONFIG["datasets"][prefix]["name"], "kind": kind, "filename": rel(p), "folder": parts[0] if len(parts) > 1 else "",
                     "sha256": digest, "size_bytes": p.stat().st_size, "duplicate_of": dup,
                     "licence": CONFIG["licence"], "licence_class": CONFIG["licence_class"], "review_status": "pending",
                     "registered": time.strftime("%Y-%m-%dT%H:%M:%S"), "notes": note})
        by_name[rel(p)] = rows[-1]
    missing = [r["item_id"] for r in rows if r["kind"] != "frame_sequence" and not (root / r["filename"]).is_file()]
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / f"{prefix}.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, FIELDS)
        w.writeheader()
        w.writerows(rows)
    print(f"{prefix}: {len(rows)} rows ({sum(1 for r in rows if r['duplicate_of'])} duplicates, missing now: {missing or 'none'})")
    return rows


def main(argv=None) -> int:
    for prefix in (argv if argv is not None else sys.argv[1:]) or list(CONFIG["datasets"]):
        scan(prefix)
    return 0


if __name__ == "__main__":
    sys.exit(main())
