"""
server.py — local server for the seven-stage scenographic interface
"""

from __future__ import annotations

import base64
from collections import OrderedDict
import hashlib
import io
import json
import mimetypes
import re
import sys
import threading
import time
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
STATIC = Path(__file__).resolve().parent / "static"
CAT = ROOT / "data" / "catalogue"
SESSIONS = ROOT / "data" / "interface_sessions"
THUMBS = ROOT / "data" / "interface_cache" / "thumbs"
sys.path.insert(0, str(ROOT))
from src.catalogue import catalogue_io as cio  
from src.datasets import external_register as ext 
from src.analysis import dataset_map  

CONFIG = json.loads((ROOT / "config" / "interface_models.json").read_text(encoding="utf-8"))
VOCAB_PATH = ROOT / "config" / "choreography_vocabulary.json"
ARCH_INFL_PATH = ROOT / "config" / "architecture_influences.json"   
CHOREO = ROOT / "data" / "derived" / "choreography"
FRAMES = ROOT / "data" / "interface_cache" / "choreo_frames"
EXTERNAL = ("IDE", "CHO", "SND")
_models, _lock = {}, threading.Lock()


def device() -> str:
    try:
        import torch
        return "cuda" if torch.cuda.is_available() else "cpu"
    except Exception:
        return "cpu"


def sam_name() -> str:
    stem = Path(CONFIG.get("sam", "")).stem.lower()
    return "SAM 3.1" if "sam3.1" in stem else "SAM 3" if "sam3" in stem else "SAM 2.1" if "sam2.1" in stem else "SAM 2" if "sam2" in stem else "SAM"


def sam3_status() -> dict:
    """Whether SAM 3.1 is the active segmenter"""
    conf = Path(CONFIG.get("sam", ""))
    if "sam3" in conf.stem.lower() and conf.is_file():
        return {"available": True, "reason": f"{conf.name} configured"}
    return {"available": False, "reason": "facebook/sam3.1 checkpoint is gated on Hugging Face (licence acceptance + access token "
            "required, none configured); CUDA 12 torch also needs NVIDIA driver >= 528 (installed 462.75). Segmentation uses "
            f"{sam_name()} ({conf.name or 'not configured'})."}


def model(kind: str):
    """load SAM / YOLO from local weights"""
    with _lock:
        if kind in _models:
            return _models[kind]
        path = Path(CONFIG.get(kind, ""))
        if not path.is_file():
            _models[kind] = (None, f"weights not found: {path}")
            return _models[kind]
        try:
            import ultralytics
            from ultralytics import YOLO
            m = "predictor" if kind == "sam" else YOLO(str(path))     
            info = {"model": path.name, "family": sam_name() if kind == "sam" else "YOLO",
                    "library": f"ultralytics {ultralytics.__version__}", "device": device(),
                    "weights_sha256_prefix": hashlib.sha256(path.read_bytes()).hexdigest()[:16]}
            _models[kind] = (m, info)
        except Exception as e:                                  
            _models[kind] = (None, f"{type(e).__name__}: {e}")
        return _models[kind]


# catalogue
def archive() -> dict:
    files = {f["file_id"]: f for f in cio.read_rows("source_files", CAT)}
    rel = {}
    for p in cio.read_rows("properties", CAT):
        if p["name"] == "research_relevance_class":
            rel[p["item_id"]] = p["value"]
    out = {"AOS": [], "COS": [], "ASC": []}
    for s in cio.read_rows("sources", CAT):
        if s["review_status"] in ("rejected", "withdrawn"):
            continue
        f = files.get(s["primary_file_id"]) or next((x for x in files.values() if x["item_id"] == s["item_id"]), None)
        if not f or not (ROOT / f["raw_path"]).is_file():
            continue
        out[s["item_id"][:3]].append({
            "item_id": s["item_id"], "title": s["title"], "creator": s["creator"], "date": s["date_created"],
            "modality": s["modality"], "review_status": s["review_status"], "licence": s["licence"],
            "source_name": s["source_name"], "source_url": s["source_url"], "mime": f["mime_type"],
            "relevance": rel.get(s["item_id"], ""), "file_id": f["file_id"], "sha256": f["sha256"]})
    rows = ext.read("IDE")
    root = ext.root_of("IDE")
    folders: dict[str, list[str]] = {}
    for r in rows:
        if r["kind"] == "image" and r.get("folder") and (root / r["filename"]).is_file():
            folders.setdefault(r["sha256"], [])
            if r["folder"] not in folders[r["sha256"]]:
                folders[r["sha256"]].append(r["folder"])
    out["IDE"] = [{"item_id": r["item_id"], "title": Path(r["filename"]).stem[:90], "creator": "", "date": "",
                   "modality": "image", "review_status": r["review_status"], "licence": r["licence"],
                   "source_name": "Immersive Design Elements (designer-collected)", "source_url": "",
                   "mime": mimetypes.guess_type(r["filename"])[0] or "image/jpeg", "relevance": "",
                   "file_id": r["item_id"], "sha256": r["sha256"], "external": True,
                   "folder": r.get("folder", ""), "folders": folders.get(r["sha256"], []),
                   "categories": [c for c in (dataset_map.element_category(f) for f in folders.get(r["sha256"], [])) if c]}
                  for r in rows if r["kind"] == "image" and not r["duplicate_of"] and (root / r["filename"]).is_file()]
    return out


def source_ref(p: Path) -> str:
    """Project-relative path, or 'external:<root name>/<file>'"""
    try:
        return p.relative_to(ROOT).as_posix()
    except ValueError:
        for pre in EXTERNAL:                                  
            try:
                return f"external:{ext.root_of(pre).name}/{p.relative_to(ext.root_of(pre)).as_posix()}"
            except ValueError:
                continue
        return f"external:{p.parent.name}/{p.name}"


_paths: dict[str, Path] = {}


def raw_path(item_id: str) -> Path:
    if item_id in _paths and _paths[item_id].is_file():
        return _paths[item_id]
    if item_id[:3] in EXTERNAL:
        _paths[item_id] = ext.path_of(item_id)
        return _paths[item_id]
    for s in cio.read_rows("sources", CAT):
        if s["item_id"] == item_id:
            for f in cio.read_rows("source_files", CAT):
                if f["file_id"] == s["primary_file_id"] or (not s["primary_file_id"] and f["item_id"] == item_id):
                    p = (ROOT / f["raw_path"]).resolve()
                    if str(p).startswith(str((ROOT / "data").resolve())):
                        return p
    raise FileNotFoundError(item_id)


def thumb(item_id: str) -> Path:
    THUMBS.mkdir(parents=True, exist_ok=True)
    out = THUMBS / f"{item_id}.jpg"
    if not out.exists():
        im = Image.open(raw_path(item_id)).convert("RGB")
        im.thumbnail((420, 420))
        im.save(out, quality=85)
    return out


# fragments
def measure(rgb: np.ndarray, mask: np.ndarray) -> dict:
    """Measured mask/image statistics"""
    ys, xs = np.nonzero(mask)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    m = mask[y0:y1, x0:x1].astype(np.uint8)
    h, w = m.shape
    area = float(m.sum())
    contours, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    filled = np.zeros_like(m)
    cv2.drawContours(filled, [c for i, c in enumerate(contours) if hier[0][i][3] < 0], -1, 1, -1)
    hull = cv2.convexHull(np.vstack(contours))
    hull_area = max(cv2.contourArea(hull), 1.0)
    gray = cv2.cvtColor(rgb[y0:y1, x0:x1], cv2.COLOR_RGB2GRAY)
    gx, gy = np.abs(cv2.Sobel(gray, cv2.CV_32F, 1, 0)), np.abs(cv2.Sobel(gray, cv2.CV_32F, 0, 1))
    edges = cv2.Canny(gray, 60, 160) > 0
    lower = m[int(h * 0.55):, int(w * 0.3):int(w * 0.7)]
    upper = m[:int(h * 0.3), :]
    return {"bbox": [int(x0), int(y0), int(x1 - x0), int(y1 - y0)],
            "aspect_w_h": round(w / h, 3),
            "fill_ratio": round(area / (w * h), 3),
            "porosity": round(1 - area / max(float(filled.sum()), 1.0), 3),
            "solidity": round(min(1.0, area / hull_area), 3),
            "edge_density": round(float(edges[m > 0].mean()) if area else 0.0, 3),
            "vertical_structure": round(float(gx[m > 0].sum() / max(gx[m > 0].sum() + gy[m > 0].sum(), 1e-6)), 3),
            "lower_centre_fill": round(float(lower.mean()) if lower.size else 1.0, 3),
            "upper_band_fill": round(float(upper.mean()) if upper.size else 0.0, 3),
            "mean_luminance": round(float(gray[m > 0].mean()) / 255, 3)}


def suggest(f: dict) -> tuple[str, str]:
    """Rule-based affordance designer decides."""
    if f["lower_centre_fill"] < 0.35 and f["upper_band_fill"] > 0.55:
        return "pass_beneath", "opening in lower centre under a filled upper band (arch/portal-like)"
    if f["porosity"] > 0.12 or (f["fill_ratio"] < 0.45 and f["edge_density"] > 0.12):
        return "pass_through", "perforated / open mask (porosity or low fill with dense edges)"
    if f["aspect_w_h"] < 0.55:
        return "invites_circling", "tall, narrow, free-standing silhouette (column-like)"
    if f["aspect_w_h"] > 2.2:
        return ("obstructs", "wide and solid") if f["solidity"] > 0.85 else ("conceals", "wide, irregular screen")
    if f["solidity"] > 0.9 and f["fill_ratio"] > 0.8:
        return "obstructs", "compact solid block"
    return "invites_pausing", "medium, irregular mass (no stronger rule matched)"


PREVIEW: dict = {}           
_pred = {"item": None, "p": None, "stats": {"encodes": 0, "cache_hits": 0, "encode_s": []}}
_emb: "OrderedDict[str, dict]" = OrderedDict()       
SAM_CACHE = 12
_sam_lock = threading.RLock()


def _predictor():
    """single SAM predictor"""
    if _pred["p"] is None:
        from ultralytics.models.sam import SAM2Predictor, SAM3Predictor
        cls = SAM3Predictor if "sam3" in Path(CONFIG["sam"]).stem.lower() else SAM2Predictor
        _pred["p"] = cls(overrides=dict(conf=0.25, task="segment", mode="predict", imgsz=1024, device=device(),
                                        model=CONFIG["sam"], verbose=False, save=False))
        _pred["p"].setup_model(verbose=False)
    return _pred["p"]


def sam_embed(src: Path, item_id: str) -> float:
    """Make item_id the predictor's current image"""
    with _sam_lock:
        p = _predictor()
        if _pred["item"] == item_id and p.features is not None:
            return 0.0
        if item_id in _emb:                                  
            p.setup_source(str(src))
            p.features = _emb[item_id]
            _emb.move_to_end(item_id)
            _pred["item"] = item_id
            _pred["stats"]["cache_hits"] += 1
            return 0.0
        t = time.time()
        import torch
        with torch.inference_mode():
            p.set_image(str(src))
        _emb[item_id] = p.features
        while len(_emb) > SAM_CACHE:
            _emb.popitem(last=False)
        _pred["item"] = item_id
        dt = time.time() - t
        _pred["stats"]["encodes"] += 1
        _pred["stats"]["encode_s"] = (_pred["stats"]["encode_s"] + [round(dt, 2)])[-20:]
        return dt


def sam_prepare(item_id: str) -> dict:
    """Encode an image in the background when the designer opens it in 02 EXTRACT"""
    sam, info = model("sam")
    if sam is None:
        return {"ready": False, "reason": info}
    if item_id in _emb:
        return {"ready": True, "cached": True}
    def run():
        try:
            sam_embed(raw_path(item_id), item_id)
        except Exception as e:                               
            print("SAM prepare failed", item_id, e, flush=True)
    threading.Thread(target=run, daemon=True).start()
    return {"ready": False, "started": True}


def sam_predict(src: Path, item_id: str, points, labels, box):
    sam, info = model("sam")                                   
    if sam is None:
        raise RuntimeError(f"SAM unavailable ({info}); use manual rectangle")
    with _sam_lock:
        enc = sam_embed(src, item_id)
        p = _predictor()
        kw = {}
        if points:
            kw.update(points=[[[float(x), float(y)] for x, y in points]], labels=[[int(v) for v in labels]])
        if box:
            kw["bboxes"] = [[float(v) for v in box]]
        import torch
        with torch.inference_mode():
            res = p(**kw)
    if res[0].masks is None or not len(res[0].masks.data):
        raise RuntimeError("SAM found no confident mask (score < 0.25) at this prompt - move the point, add points or draw a box")
    return res[0].masks.data.cpu().numpy()[0] > 0.5, {**info, "encode_s": round(enc, 2), "embedding": "encoded" if enc else "cached"}


def sam_warmup():
    """Load SAM once at server start """
    try:
        if model("sam")[0] is not None:
            t = time.time()
            with _sam_lock:
                _predictor()
            print(f"SAM predictor ready ({round(time.time() - t, 1)} s, {device()})", flush=True)
    except Exception as e:
        print("SAM warm-up failed:", e, flush=True)


def clean_mask(mask: np.ndarray) -> np.ndarray:
    """Drop specks (<2 % of the largest part) and fill pin-holes (<0.3 % of the area)"""
    m = mask.astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 2:
        big = stats[1:, cv2.CC_STAT_AREA].max()
        keep = [i for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] >= 0.02 * big]
        m = np.isin(lab, keep).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats((1 - m).astype(np.uint8), 4)
    area = max(int(m.sum()), 1)
    for i in range(1, n):
        x, y, w, h, a = stats[i]
        touches = x == 0 or y == 0 or x + w == m.shape[1] or y + h == m.shape[0]
        if not touches and a < 0.003 * area:
            m[lab == i] = 1
    return m > 0


def contour_geometry(mask: np.ndarray) -> dict:
    """Outer contours and holes, simplified normalised to the bbox."""
    ys, xs = np.nonzero(mask)
    x0, y0 = int(xs.min()), int(ys.min())
    w, h = int(xs.max()) + 1 - x0, int(ys.max()) + 1 - y0
    m = mask[y0:y0 + h, x0:x0 + w].astype(np.uint8)
    cs, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    areas = [cv2.contourArea(c) for c in cs]
    big = max([a for i, a in enumerate(areas) if hier[0][i][3] < 0] or [1])
    outers, holes = [], []
    for i, c in enumerate(cs):
        if len(c) < 3:
            continue
        poly = cv2.approxPolyDP(c, 0.0035 * cv2.arcLength(c, True), True)[:, 0, :]
        ring = [[round(float(px) / w, 4), round(float(py) / h, 4)] for px, py in poly]
        if len(ring) < 3:
            continue
        if hier[0][i][3] < 0 and areas[i] >= 0.02 * big:
            outers.append(ring)
        elif hier[0][i][3] >= 0 and areas[i] >= 0.004 * w * h:
            holes.append(ring)
    return {"bbox_px": [x0, y0, w, h], "aspect_h_over_w": round(h / w, 4), "outers": outers, "holes": holes,
            "vertices": sum(map(len, outers + holes)), "coords": "u,v in [0,1] of the bbox; v downwards",
            "simplification": "cv2.approxPolyDP epsilon = 0.35 % of contour perimeter"}


def segment(body: dict) -> dict:
    """Preview a mask SAM: positive/negative points and/or a box. Manual: rectangle"""
    sid = re.sub(r"[^A-Za-z0-9_-]", "", body["session"])[:40]
    item_id = body["item_id"]
    src = raw_path(item_id)
    with Image.open(src) as _im:
        W, H = _im.size
    if body.get("mode") == "manual":
        x, y, w, h = [int(round(v)) for v in body["rect"]]
        mask = np.zeros((H, W), bool)
        mask[max(0, y):min(H, y + h), max(0, x):min(W, x + w)] = True
        method, info = "manual_rectangle", {"note": "manual fallback; no model used"}
    else:
        t = time.time()
        mask, info = sam_predict(src, item_id, body.get("points"), body.get("labels"), body.get("box"))
        if mask.shape != (H, W):
            mask = cv2.resize(mask.astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST) > 0
        method = sam_name().lower().replace(" ", "") + "_" + "+".join(k for k in ("points", "box") if body.get(k)) + "_prompt"
        info = {**info, "seconds": round(time.time() - t, 2)}
        if mask.sum() >= 50:
            mask = clean_mask(mask)
    if mask.sum() < 50:
        raise RuntimeError("empty mask - add a positive point or a box")
    geom = contour_geometry(mask)
    PREVIEW[sid] = {"item_id": item_id, "mask": mask, "method": method, "info": info, "geometry": geom,
                    "prompt": {k: body.get(k) for k in ("points", "labels", "box", "rect") if body.get(k)}}
    scale = min(1.0, 1200 / max(H, W))
    small = cv2.resize(mask.astype(np.uint8), (max(1, int(W * scale)), max(1, int(H * scale))), interpolation=cv2.INTER_NEAREST)
    rgba = np.zeros(small.shape + (4,), np.uint8)
    rgba[small > 0] = (232, 176, 74, 110)
    buf = io.BytesIO()
    Image.fromarray(rgba, "RGBA").save(buf, "PNG")
    return {"overlay": "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode(), "geometry": geom,
            "method": method, "model": info, "area_px": int(mask.sum()), "image_size": [W, H]}


def extract(body: dict) -> dict:
    sid = re.sub(r"[^A-Za-z0-9_-]", "", body["session"])[:40]
    pv = PREVIEW.get(sid)
    if not pv or pv["item_id"] != body["item_id"]:
        raise RuntimeError("no previewed mask for this image - segment first")
    item_id, mask = pv["item_id"], pv["mask"]
    src = raw_path(item_id)
    rgb = np.array(Image.open(src).convert("RGB"))
    feats = measure(rgb, mask)
    x0, y0, w, h = pv["geometry"]["bbox_px"]
    alpha = (mask[y0:y0 + h, x0:x0 + w] * 255).astype(np.uint8)
    out_dir = SESSIONS / sid / "fragments"
    out_dir.mkdir(parents=True, exist_ok=True)
    frag_id = f"FRG-{len(list(out_dir.glob('FRG-*.json'))) + 1:03d}"
    Image.fromarray(np.dstack([rgb[y0:y0 + h, x0:x0 + w], alpha]), "RGBA").save(out_dir / f"{frag_id}.png")
    Image.fromarray(alpha, "L").save(out_dir / f"{frag_id}_mask.png")
    aff, why = suggest(feats)
    lic = next((r for r in ext.read(item_id[:3]) if r["item_id"] == item_id), None) if item_id[:3] in EXTERNAL else None
    record = {"fragment_id": frag_id, "session": sid, "source_item_id": item_id,
              "source_file": source_ref(src), "image_size": [int(rgb.shape[1]), int(rgb.shape[0])],
              "source_licence": lic["licence"] if lic else "see data/catalogue/sources.csv",
              "source_sha256": hashlib.sha256(src.read_bytes()).hexdigest(), "method": pv["method"], "model": pv["info"],
              "prompt": pv["prompt"], "pin": body.get("pin"), "geometry": pv["geometry"],
              "cutout": f"fragments/{frag_id}.png", "mask": f"fragments/{frag_id}_mask.png",
              "measured_features": feats, "measurement_basis": "direct (mask geometry + pixel statistics)",
              "suggested_affordance": aff, "suggestion_rule": why,
              "suggestion_status": "rule-based suggestion; designer decides",
              "created": time.strftime("%Y-%m-%dT%H:%M:%S")}
    try:                                                 # element-type suggestion: CLIP zero-shot on the cutout
        from src.analysis.archive_search import classify_image
        record["type_suggestion"] = classify_image(out_dir / f"{frag_id}.png")
    except Exception as e:                               # reported; the geometric rule is used instead
        record["type_suggestion"] = {"error": f"{type(e).__name__}: {e}"}
    (out_dir / f"{frag_id}.json").write_text(json.dumps(record, indent=1), encoding="utf-8")
    record["url"] = f"/session_file/{sid}/fragments/{frag_id}.png"
    return record


def detect(body: dict) -> dict:
    yolo, info = model("yolo")
    if yolo is None:
        return {"available": False, "reason": info, "boxes": []}
    r = yolo(str(raw_path(body["item_id"])), verbose=False)[0]
    boxes = [{"box": [round(float(v), 1) for v in b.xyxy[0]], "label": yolo.names[int(b.cls)],
              "confidence": round(float(b.conf), 3)} for b in r.boxes]
    return {"available": True, "model": info, "boxes": boxes,
            "caveat": "COCO classes from a general detector: labels are generic and often wrong for archival "
                      "architecture; boxes are offered only as extraction prompts."}


def analysis_index() -> dict:
    """Summaries of the Motion Interpreter outputs"""
    der = ROOT / "data" / "derived"
    pose = {}
    for p in sorted((der / "choreography_of_space" / "pose").glob("*/pose.json")):
        with open(p, encoding="utf-8") as h:
            head = json.load(h)
        pose[head["item_id"]] = {"title": head["title"], "summary": head["summary"], "model": head["model"]["name"]}
    audio = {}
    for p in sorted((der / "acoustic_spatial_cues" / "audio").glob("*/audio.json")):
        j = json.loads(p.read_text(encoding="utf-8"))
        audio[j["item_id"]] = {"labels": [x["label"] for x in j["labels_top"][:3]], "verdict": j["tag_check"]["verdict"],
                               "tag": j["keyword_tag"], "onsets_per_s": j["energy"]["onsets_per_s"], "rms_mean": j["energy"]["rms_mean"]}
    return {"pose": pose, "audio": audio, "clip_index": (der / "anatomy_of_space" / "clip_index" / "index.json").exists(),
            "clip_index_ide": (der / "immersive_design_elements" / "clip_index" / "index.json").exists()}


# ------------------------------------------------------------------ choreography index (Dataset B) + sound categories
_choreo: dict = {}


def choreo_index() -> dict:
    """Slim view of data/derived/choreography/index.json"""
    p = CHOREO / "index.json"
    if not p.exists():
        return {"available": False, "reason": "choreography index not built yet (python -m src.analysis.choreography_index)"}
    if _choreo.get("mtime") != p.stat().st_mtime:
        j = json.loads(p.read_text(encoding="utf-8"))
        keep = ("segment_id", "video_id", "seq", "start_frame", "end_frame", "start_t", "end_t", "duration_s", "samples",
                "mean_confidence", "rank", "movement_scores", "quality_scores", "light_scores", "sound_scores", "labels", "label_status")
        _choreo.update(mtime=p.stat().st_mtime, slim={"available": True, **{k: j[k] for k in j if k not in ("segments",)},
                                                      "segments": [{k: s[k] for k in keep} for s in j["segments"]]},
                       full={s["segment_id"]: s for s in j["segments"]}, pose={})
    return _choreo["slim"]


def choreo_pose(seg_id: str) -> dict:
    """Model-inferred landmarks of one indexed segment"""
    choreo_index()
    s = _choreo["full"][seg_id]
    vid = s["video_id"]
    if vid not in _choreo["pose"]:
        _choreo["pose"][vid] = json.loads((CHOREO / "pose" / f"{vid}.json").read_text(encoding="utf-8"))
    pv = _choreo["pose"][vid]
    want = set(s["sample_frames"])
    frames = [{"f": f["f"], "t": f["t"], "conf": f["conf"], "lm": f["lm"]} for f in pv["frames"] if f["f"] in want]
    return {"segment_id": seg_id, "video_id": vid, "filename": pv["filename"], "video": pv["video"], "start_frame": s["start_frame"],
            "end_frame": s["end_frame"], "duration_s": s["duration_s"], "labels": s["labels"], "frames": frames,
            "basis": "model-inferred (MediaPipe Pose Landmarker, single camera); emotional/sound labels are interpretive"}


def choreo_frame(video_id: str, f: int) -> Path:
    """One original video frame (JPEG, 480 px wide), cached"""
    FRAMES.mkdir(parents=True, exist_ok=True)
    out = FRAMES / f"{video_id}_{f:06d}.jpg"
    if not out.exists():
        row = next((r for r in ext.read("CHO") if r["item_id"] == video_id), None)
        if row and row["kind"] == "frame_sequence":          
            p = dict(ext.frames_of(video_id)).get(f)
            bgr = cv2.imdecode(np.fromfile(str(p), np.uint8), cv2.IMREAD_COLOR) if p else None
            ok = bgr is not None
        else:
            ok, bgr = False, None
            try:
                cap = cv2.VideoCapture(str(ext.path_of(video_id)))
                cap.set(cv2.CAP_PROP_POS_FRAMES, f)
                ok, bgr = cap.read()
                cap.release()
            except FileNotFoundError:
                pass
            if not ok:                                            
                p = dataset_map.frame_image(video_id, f)
                bgr = cv2.imdecode(np.fromfile(str(p), np.uint8), cv2.IMREAD_COLOR) if p else None
                ok = bgr is not None
        if not ok:
            raise FileNotFoundError(f"{video_id} frame {f}")
        h, w = bgr.shape[:2]
        ok, buf = cv2.imencode(".jpg", cv2.resize(bgr, (480, round(h * 480 / w))), [cv2.IMWRITE_JPEG_QUALITY, 80])
        out.write_bytes(buf.tobytes())
    return out


def sound_file(cat: str) -> Path:
    conf = json.loads((ROOT / "config" / "external_datasets.json").read_text(encoding="utf-8"))["datasets"]["SND"]
    name = conf["category_files"][cat]
    p = (Path(conf["root"]) / name).resolve()
    if p.parent != Path(conf["root"]).resolve() or not p.is_file():
        raise FileNotFoundError(f"sound category {cat}: {name} missing")
    return p


def sound_status() -> dict:
    out = {}
    for cat in ("high_pitched", "rhythmic", "bass", "meditative"):
        try:
            p = sound_file(cat)
            out[cat] = {"present": True, "file": p.name, "bytes": p.stat().st_size}
        except Exception as e:
            out[cat] = {"present": False, "reason": str(e)}
    return out


def personalities() -> dict:
    """two experimental personality profiles (config/personalities/*.json)"""
    out = {}
    for p in sorted((ROOT / "config" / "personalities").glob("*.json")):
        j = json.loads(p.read_text(encoding="utf-8"))
        out[j["id"]] = j | {"file": p.relative_to(ROOT).as_posix()}
    return out


def choreo_rescan(body: dict) -> dict:
    """Register new videos / frame sequences"""
    from src.analysis import choreography_index as ci
    if ci.STATUS.get("running"):
        return {"started": False, "reason": "already running"}
    threading.Thread(target=ci.rescan, daemon=True).start()
    return {"started": True}


def blender(body: dict) -> dict:
    from src.geometry.blender_bridge import build
    sid = re.sub(r"[^A-Za-z0-9_-]", "", body["session"])[:40]
    r = build(sid)
    r["render_url"] = f"/session_file/{sid}/{r['render']}?t={int(time.time())}"
    return r


def agent(body: dict) -> dict:
    from src.agent.local_agent import run
    return run(body["message"][:2000], re.sub(r"[^A-Za-z0-9_-]", "", body.get("session", ""))[:40] or None)


def save_session(body: dict) -> dict:
    sid = re.sub(r"[^A-Za-z0-9_-]", "", body["session"])[:40]
    d = SESSIONS / sid
    d.mkdir(parents=True, exist_ok=True)
    (d / "session.json").write_text(json.dumps(body["state"], indent=1), encoding="utf-8")
    saved = ["session.json"]
    for name, text in (body.get("obj") or {}).items():
        safe = re.sub(r"[^A-Za-z0-9_.-]", "", name)
        if safe.endswith((".obj", ".mtl")):
            (d / safe).write_text(text, encoding="utf-8")
            saved.append(safe)
    return {"dir": d.relative_to(ROOT).as_posix(), "saved": saved}


# HTTP
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send_json(self, data, status=200):
        b = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def send_file(self, path: Path):
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(path.name)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "max-age=3600")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        q = dict(urllib.parse.parse_qsl(u.query))
        try:
            if u.path in ("/", "/index.html"):
                return self.send_file(STATIC / "index.html")
            if u.path.startswith("/static/"):
                p = (STATIC / u.path[8:]).resolve()
                if p.parent == STATIC.resolve() and p.is_file():
                    return self.send_file(p)
            if u.path == "/api/archive":
                return self.send_json(archive())
            if u.path == "/api/models":
                pose_ok = (ROOT / CONFIG.get("pose", "")).is_file()
                return self.send_json({k: {"configured": CONFIG.get(k), "present": Path(CONFIG.get(k, "")).is_file()}
                                       for k in ("sam", "yolo", "blender")} | {"pose": {"present": pose_ok,
                                       "reason": "MediaPipe Pose Landmarker (full) — analyses of COS films in data/derived" if pose_ok else "pose model missing"},
                                       "ollama_model": CONFIG.get("ollama_model"), "sam_family": sam_name(), "device": device(),
                                       "sounds": sound_status(), "sam3": sam3_status()})
            if u.path == "/api/vocab":
                return self.send_file(VOCAB_PATH)
            if u.path == "/api/arch/influences":
                return self.send_file(ARCH_INFL_PATH)
            if u.path == "/api/choreo/index":
                return self.send_json(choreo_index())
            if u.path == "/api/choreo/map":                       
                m = dataset_map.get(rebuild=q.get("rebuild") == "1")
                return self.send_json({k: m[k] for k in ("created", "method", "rules", "categories", "colours", "unmatched", "totals")}
                                      | {"unlinked": [i for i in m["images"] if not i["linked"]]})
            if u.path == "/api/sam/stats":
                return self.send_json({"encodes": _pred["stats"]["encodes"], "cache_hits": _pred["stats"]["cache_hits"],
                                       "encode_s": _pred["stats"]["encode_s"], "cached_items": list(_emb), "device": device(),
                                       "loaded": _pred["p"] is not None})
            if u.path == "/api/choreo/pose":
                return self.send_json(choreo_pose(re.sub(r"[^A-Z0-9-]", "", q["seg"])))
            if u.path == "/api/choreo/frame":
                return self.send_file(choreo_frame(re.sub(r"[^A-Z0-9-]", "", q["video"]), int(q["f"])))
            if u.path == "/api/sound":
                return self.send_file(sound_file(q["cat"]))
            if u.path == "/api/search":
                from src.analysis import archive_search as a
                ds = q.get("ds", "AOS") if q.get("ds") in ("AOS", "IDE") else "AOS"
                if q.get("cat"):
                    return self.send_json(a.category_search(re.sub(r"[^a-z_]", "", q["cat"]), ds))
                return self.send_json(a.search(q.get("q", ""), int(q.get("k", 40)), ds))
            if u.path == "/api/personalities":
                return self.send_json(personalities())
            if u.path == "/api/choreo/status":
                from src.analysis import choreography_index as ci
                return self.send_json({k: v for k, v in ci.STATUS.items()} | {"register": [{k: r[k] for k in ("item_id", "kind", "filename", "notes")}
                                       for r in ext.read("CHO") if r["kind"] in ("video", "frame_sequence") and not r["duplicate_of"]]})
            if u.path == "/api/analysis":
                return self.send_json(analysis_index())
            if u.path == "/api/pose":
                p = ROOT / "data" / "derived" / "choreography_of_space" / "pose" / re.sub(r"[^A-Z0-9-]", "", q["item"]) / "pose.json"
                return self.send_file(p)
            if u.path == "/media":
                return self.send_file(raw_path(q["item"]))
            if u.path == "/thumb":
                return self.send_file(thumb(q["item"]))
            if u.path.startswith("/session_file/"):
                p = (SESSIONS / urllib.parse.unquote(u.path[14:].split("?")[0])).resolve()
                if str(p).startswith(str(SESSIONS.resolve())) and p.is_file():
                    return self.send_file(p)
            self.send_error(404)
        except Exception as e:
            self.send_json({"error": f"{type(e).__name__}: {e}"}, 500)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        routes = {"/api/blender": blender, "/api/agent": agent, "/api/segment": segment, "/api/sam/prepare": lambda b: sam_prepare(b["item_id"]), "/api/extract": extract, "/api/detect": detect,
                  "/api/save": save_session, "/api/choreo/rescan": choreo_rescan}
        fn = routes.get(urllib.parse.urlparse(self.path).path)
        if not fn:
            return self.send_error(404)
        try:
            self.send_json(fn(body))
        except Exception as e:
            self.send_json({"error": f"{type(e).__name__}: {e}"}, 500)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print(f"THE BODY AS A SCENOGRAPHER — interface at http://127.0.0.1:{port}  (Ctrl+C to stop)")
    threading.Thread(target=sam_warmup, daemon=True).start()     
    threading.Thread(target=dataset_map.get, daemon=True).start() 
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()


if __name__ == "__main__":
    main()
