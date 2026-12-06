"""
dataset_map.py — relates the designer's two folder hierarchies
"""

from __future__ import annotations

import json
import re
import sys
import time
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CFG_DS = json.loads((ROOT / "config" / "external_datasets.json").read_text(encoding="utf-8"))
CFG_MAP = json.loads((ROOT / "config" / "dataset_mapping.json").read_text(encoding="utf-8"))
VOCAB = json.loads((ROOT / "config" / "choreography_vocabulary.json").read_text(encoding="utf-8"))
INDEX = ROOT / "data" / "derived" / "choreography" / "index.json"
OUT = ROOT / "data" / "derived" / "choreography" / "dataset_map.json"
IMG_EXT = {".jpg", ".jpeg", ".png", ".webp"}
FRAME_RE = re.compile(r"^(?P<base>.+)_frame_(?P<n>\d+)\.(?:png|jpe?g|webp)$", re.IGNORECASE)


def norm(s: str) -> str:
    return unicodedata.normalize("NFC", s).casefold().strip()


def root_of(prefix: str) -> Path:
    return Path(CFG_DS["datasets"][prefix]["root"])


def images_by_folder(root: Path) -> dict[str, list[Path]]:
    """Top-level folder -> image files"""
    out: dict[str, list[Path]] = {}
    if not root.is_dir():
        return out
    for p in sorted(root.rglob("*")):
        if p.is_file() and p.suffix.lower() in IMG_EXT:
            rel = p.relative_to(root)
            out.setdefault(rel.parts[0] if len(rel.parts) > 1 else "", []).append(p)
    return out


def element_category(folder: str) -> str | None:
    ov = {k: v for k, v in CFG_MAP.get("element_category_overrides", {}).items() if not k.startswith("_")}
    if folder in ov:
        return ov[folder]
    keys = sorted(VOCAB["element_types"], key=len, reverse=True)
    f = norm(folder)
    for k in keys:                                  
        if f == norm(k):
            return k
    for k in keys:
        if f.startswith(norm(k)):
            return k
    return None


def strip_suffix(folder: str) -> str:
    f = norm(folder)
    for s in CFG_MAP.get("choreography_folder_suffixes", []):
        if f.endswith(norm(s)):
            return f[: -len(s)]
    return f


def build() -> dict:
    idx = json.loads(INDEX.read_text(encoding="utf-8"))
    vids = idx["videos"]
    segs_by_video: dict[str, list[dict]] = {}
    for s in idx["segments"]:
        segs_by_video.setdefault(s["video_id"], []).append(s)
    for v in segs_by_video.values():
        v.sort(key=lambda s: s["start_frame"])
    stem_to_vid = {}
    for vid, v in vids.items():
        fn = v["filename"]
        base = fn.rsplit("_frame_", 1)[0] if v.get("source_kind") == "frame_sequence" else Path(fn).stem
        stem_to_vid[norm(base)] = vid
    gap = float(CFG_MAP.get("frame_link", {}).get("max_gap_s", 3.0))

    def link(p: Path) -> dict:
        m = FRAME_RE.match(p.name)
        if not m:
            return {"linked": False, "reason": "not a video frame (no _frame_<n> in the filename) — no pose data"}
        vid = stem_to_vid.get(norm(m["base"]))
        if not vid:
            return {"linked": False, "reason": "source video not in the choreography pose index"}
        fps = vids[vid].get("fps") or 25.0
        f = int(m["n"]) - 1                         
        best, d = None, None
        for s in segs_by_video.get(vid, []):
            dd = 0 if s["start_frame"] <= f <= s["end_frame"] else min(abs(f - s["start_frame"]), abs(f - s["end_frame"]))
            if d is None or dd < d:
                best, d = s, dd
        if best is None:
            return {"linked": False, "video_id": vid, "frame": f, "reason": "video has no pose segment"}
        if d / fps > gap:
            return {"linked": False, "video_id": vid, "frame": f, "reason": f"frame {d / fps:.1f} s from the nearest pose segment (> {gap} s)"}
        return {"linked": True, "video_id": vid, "frame": f, "segment_id": best["segment_id"], "link": "inside" if d == 0 else "nearest", "gap_s": round(d / fps, 2)}

    ide_root, cho_root = root_of("IDE"), root_of("CHO")
    ide, cho = images_by_folder(ide_root), images_by_folder(cho_root)
    colours = {norm(k): k for k in VOCAB.get("light_colours", {})}
    fo = {norm(k): v for k, v in CFG_MAP.get("fragment_folder_overrides", {}).items() if not k.startswith("_")}

    cho_folders, images = {}, []
    for folder, files in cho.items():
        kind, key = ("colour", colours[norm(folder)]) if norm(folder) in colours else ("fragment", strip_suffix(folder)) if folder else ("root", None)
        rec = {"kind": kind, "key": key, "images": len(files), "linked": 0, "segments": {}, "unlinked": []}
        for p in files:
            L = link(p)
            rel = p.relative_to(cho_root).as_posix()
            images.append({"file": rel, "folder": folder, **L})
            if L["linked"]:
                rec["linked"] += 1
                rec["segments"][L["segment_id"]] = rec["segments"].get(L["segment_id"], 0) + 1
            else:
                rec["unlinked"].append({"file": rel, "reason": L["reason"]})
        cho_folders[folder] = rec

    frag_cho = {v["key"]: k for k, v in cho_folders.items() if v["kind"] == "fragment"}
    categories, unmatched = {}, []
    for folder, files in ide.items():
        if not folder:
            continue
        cat = element_category(folder)
        cf = fo.get(norm(folder)) or frag_cho.get(norm(folder))
        rec = {"ide_folder": folder, "ide_images": len(files), "element_category": cat, "cho_folder": cf,
               "segments": cho_folders[cf]["segments"] if cf else {}, "linked_images": cho_folders[cf]["linked"] if cf else 0,
               "status": "matched" if cat and cf and cho_folders[cf]["linked"] else "no choreography sub-dataset" if not cf else "no element category" if not cat else "sub-dataset has no linked images"}
        if rec["status"] != "matched":
            unmatched.append({"ide_folder": folder, "reason": rec["status"]})
        if cat:
            categories[cat] = rec
        else:
            categories["_unmapped:" + folder] = rec
    for k in VOCAB["element_types"]:
        if k not in categories:
            unmatched.append({"element_category": k, "reason": "no IDE folder for this vocabulary category"})
    used = {c["cho_folder"] for c in categories.values() if c.get("cho_folder")}
    for k, v in cho_folders.items():
        if v["kind"] == "fragment" and k not in used:
            unmatched.append({"cho_folder": k, "reason": "Choregrophy fragment folder without a matching IDE folder"})
    colour_pools = {v["key"]: {"cho_folder": k, "images": v["images"], "linked": v["linked"], "segments": v["segments"]} for k, v in cho_folders.items() if v["kind"] == "colour"}
    for c in VOCAB.get("light_colours", {}):
        if c not in colour_pools:
            unmatched.append({"light_colour": c, "reason": "no Choregrophy colour folder"})
    ide_files = {p.relative_to(ide_root).as_posix(): f for f, ps in ide.items() for p in ps}
    return {"created": time.strftime("%Y-%m-%dT%H:%M:%S"), "method": "folder names + frame number in the filename -> existing MediaPipe pose index (no model run)",
            "rules": "config/dataset_mapping.json", "pose_index": "data/derived/choreography/index.json",
            "categories": categories, "colours": colour_pools, "cho_folders": cho_folders, "unmatched": unmatched,
            "images": images, "ide_folder_of": ide_files,
            "totals": {"ide_images": len(ide_files), "cho_images": len(images), "cho_linked": sum(1 for i in images if i["linked"]),
                       "cho_unlinked": sum(1 for i in images if not i["linked"])}}


_CACHE: dict = {}


def get(rebuild: bool = False) -> dict:
    if rebuild or "m" not in _CACHE:
        m = build()
        OUT.write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
        _CACHE["m"] = m
    return _CACHE["m"]


def frame_image(video_id: str, frame: int) -> Path | None:
    """Nearest dataset image of a video (used when the source video itself is no longer on disk)."""
    m = get()
    best, d = None, None
    for i in m["images"]:
        if i.get("video_id") == video_id and i.get("frame") is not None:
            dd = abs(i["frame"] - frame)
            if d is None or dd < d:
                best, d = i, dd
    return root_of("CHO") / best["file"] if best else None


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    m = get(rebuild=True)
    print(json.dumps(m["totals"]))
    for k, c in m["categories"].items():
        print(f"{k:24s} IDE {c['ide_folder']:24s} {c['ide_images']:3d} img -> {c['cho_folder'] or '—':30s} {c['linked_images']:3d} linked, {len(c['segments']):3d} segments · {c['status']}")
    for k, c in m["colours"].items():
        print(f"colour {k:8s} {c['images']:3d} img, {c['linked']:3d} linked, {len(c['segments']):3d} segments")
    for u in m["unmatched"]:
        print("UNMATCHED", u)
    print(OUT.relative_to(ROOT))
