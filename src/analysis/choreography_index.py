"""
choreography_index.py — reusable, multi-label index of the designer's choreography videos
"""

from __future__ import annotations

import csv
import hashlib
import json
import sys
import time
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from src.datasets.external_register import read as read_register, root_of  

VOCAB = json.loads((ROOT / "config" / "choreography_vocabulary.json").read_text(encoding="utf-8"))
MODEL = ROOT / "models" / "mediapipe" / "pose_landmarker_full.task"
OUT = ROOT / "data" / "derived" / "choreography"
POSE = OUT / "pose"
REVIEW = OUT / "label_review.csv"
SAMPLE_FPS, WIDTH, MIN_CONF, CUT_CORR = 5.0, 640, 0.5, 0.55
SEG_MIN, SEG_TARGET = 2.0, 4.0
KEY = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]


# pass 1: pose
def pose_video(item: dict) -> dict:
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    path = root_of("CHO") / item["filename"]
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    W, H = int(cap.get(3)), int(cap.get(4))
    step = max(1, round(fps / SAMPLE_FPS))
    opts = vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_buffer=MODEL.read_bytes()),
                                        running_mode=vision.RunningMode.VIDEO, num_poses=1,
                                        min_pose_detection_confidence=0.5, min_tracking_confidence=0.5)
    frames, prev_hist, idx, t0 = [], None, 0, time.time()
    with vision.PoseLandmarker.create_from_options(opts) as lm:
        while True:
            if idx % step:
                if not cap.grab():
                    break
                idx += 1
                continue
            ok, bgr = cap.read()
            if not ok:
                break
            small = cv2.resize(bgr, (WIDTH, max(1, round(H * WIDTH / W))), interpolation=cv2.INTER_AREA)
            hsv = cv2.cvtColor(cv2.resize(small, (64, 36)), cv2.COLOR_BGR2HSV)
            hist = cv2.normalize(cv2.calcHist([hsv], [0, 1], None, [16, 8], [0, 180, 0, 256]), None).flatten()
            cut = prev_hist is not None and cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CORREL) < CUT_CORR
            prev_hist = hist
            res = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(small, cv2.COLOR_BGR2RGB)),
                                      int(idx / fps * 1000))
            rec = {"f": idx, "t": round(idx / fps, 3), "cut": bool(cut)}
            if res.pose_landmarks:
                il = res.pose_landmarks[0]
                wl = res.pose_world_landmarks[0]
                rec["conf"] = round(float(np.mean([il[k].visibility for k in KEY])), 3)
                rec["lm"] = [[round(p.x, 4), round(p.y, 4), round(p.visibility, 2)] for p in il]
                rec["w"] = [[round(wl[k].x, 3), round(wl[k].y, 3), round(wl[k].z, 3)] for k in (11, 12, 23, 24)]
            else:
                rec["conf"] = 0.0
            frames.append(rec)
            idx += 1
    cap.release()
    return {"item_id": item["item_id"], "filename": item["filename"], "sha256": item["sha256"],
            "video": {"fps": fps, "frames": n, "width": W, "height": H, "duration_s": round(n / fps, 2)},
            "sampling": {"sample_fps": SAMPLE_FPS, "step_frames": step, "analysis_width_px": WIDTH, "cut_hist_corr_below": CUT_CORR},
            "model": {"name": MODEL.name, "mediapipe": mp.__version__, "num_poses": 1, "seconds": round(time.time() - t0, 1)},
            "frames": frames}


def pose_sequence(item: dict) -> dict:
    """Pose on an ordered frame sequence (<base>_frame_<n>.png). The original frame numbers are kept; their timing uses
    the source video's fps when it is known, otherwise an ASSUMED 25 fps (flagged in the output)."""
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    from src.datasets.external_register import frames_of
    files = frames_of(item["item_id"])
    fps, assumed = 25.0, True
    first = cv2.imdecode(np.fromfile(str(files[0][1]), np.uint8), cv2.IMREAD_COLOR)
    H, W = first.shape[:2]
    opts = vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_buffer=MODEL.read_bytes()),
                                        running_mode=vision.RunningMode.VIDEO, num_poses=1,
                                        min_pose_detection_confidence=0.5, min_tracking_confidence=0.5)
    frames, prev_hist, t0 = [], None, time.time()
    with vision.PoseLandmarker.create_from_options(opts) as lm:
        for idx, p in files:
            bgr = cv2.imdecode(np.fromfile(str(p), np.uint8), cv2.IMREAD_COLOR)   
            if bgr is None:
                continue
            small = cv2.resize(bgr, (WIDTH, max(1, round(H * WIDTH / W))), interpolation=cv2.INTER_AREA)
            hsv = cv2.cvtColor(cv2.resize(small, (64, 36)), cv2.COLOR_BGR2HSV)
            hist = cv2.normalize(cv2.calcHist([hsv], [0, 1], None, [16, 8], [0, 180, 0, 256]), None).flatten()
            cut = prev_hist is not None and cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CORREL) < CUT_CORR
            prev_hist = hist
            res = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(small, cv2.COLOR_BGR2RGB)),
                                      int(idx / fps * 1000))
            rec = {"f": idx, "t": round(idx / fps, 3), "cut": bool(cut)}
            if res.pose_landmarks:
                il, wl = res.pose_landmarks[0], res.pose_world_landmarks[0]
                rec["conf"] = round(float(np.mean([il[k].visibility for k in KEY])), 3)
                rec["lm"] = [[round(q.x, 4), round(q.y, 4), round(q.visibility, 2)] for q in il]
                rec["w"] = [[round(wl[k].x, 3), round(wl[k].y, 3), round(wl[k].z, 3)] for k in (11, 12, 23, 24)]
            else:
                rec["conf"] = 0.0
            frames.append(rec)
    step = int(np.median(np.diff([f for f, _ in files]))) if len(files) > 1 else 1
    return {"item_id": item["item_id"], "filename": item["filename"], "sha256": item["sha256"], "source_kind": "frame_sequence",
            "video": {"fps": fps, "fps_assumed": assumed, "frames": files[-1][0] + 1, "width": W, "height": H,
                      "duration_s": round(files[-1][0] / fps, 2)},
            "sampling": {"sample_fps": round(fps / max(step, 1), 3), "step_frames": step, "analysis_width_px": WIDTH, "cut_hist_corr_below": CUT_CORR},
            "model": {"name": MODEL.name, "mediapipe": mp.__version__, "num_poses": 1, "seconds": round(time.time() - t0, 1)},
            "frames": frames}


def unique_videos() -> list[dict]:
    """Indexable material: unique videos + frame sequences that do not come from an already registered video."""
    return [r for r in read_register("CHO") if not r["duplicate_of"] and
            (r["kind"] == "video" or (r["kind"] == "frame_sequence" and "extracted from CHO-" not in r["notes"]))]


STATUS: dict = {"running": False, "log": []}


def pass1(log=print) -> None:
    POSE.mkdir(parents=True, exist_ok=True)
    for item in unique_videos():
        out = POSE / f"{item['item_id']}.json"
        if out.exists():
            head = json.loads(out.read_text(encoding="utf-8"))
            if head.get("sha256") == item["sha256"]:
                log(f"{item['item_id']} cached")
                continue
        log(f"{item['item_id']} analysing ({item['kind']})…")
        r = pose_sequence(item) if item["kind"] == "frame_sequence" else pose_video(item)
        out.write_text(json.dumps(r, separators=(",", ":")), encoding="utf-8")
        det = sum(1 for f in r["frames"] if f.get("lm"))
        log(f"{item['item_id']} {len(r['frames'])} samples, {det} detected, {sum(f['cut'] for f in r['frames'])} cuts, {r['model']['seconds']} s")


# pass 2: segments + features
def runs(frames: list[dict]) -> list[list[dict]]:
    out, cur = [], []
    for f in frames:
        good = f.get("lm") and f["conf"] >= MIN_CONF
        if f["cut"] or not good:
            if len(cur) >= 2:
                out.append(cur)
            cur = [f] if (good and f["cut"]) else []
        else:
            cur.append(f)
    if len(cur) >= 2:
        out.append(cur)
    segs = []
    span = lambda r: r[-1]["t"] - r[0]["t"] + (r[1]["t"] - r[0]["t"])    
    for r in out:
        dur = span(r)
        if dur < SEG_MIN:
            continue
        k = max(1, round(dur / SEG_TARGET))
        size = len(r) / k
        for i in range(k):
            part = r[round(i * size):round((i + 1) * size)]
            if len(part) >= 2 and span(part) >= SEG_MIN:
                segs.append(part)
    return segs


def slope(y: np.ndarray, t: np.ndarray) -> float:
    return float(np.polyfit(t - t.mean(), y, 1)[0]) if len(y) >= 3 else 0.0


def features(seg: list[dict], aspect: float) -> dict:
    P = np.array([[[p[0] * aspect, p[1]] for p in f["lm"]] for f in seg])           
    t = np.array([f["t"] for f in seg])
    dt = np.maximum(np.diff(t), 1e-3)
    sh, hp = (P[:, 11] + P[:, 12]) / 2, (P[:, 23] + P[:, 24]) / 2
    torso = float(np.median(np.linalg.norm(sh - hp, axis=1))) or 1e-3
    key = P[:, KEY]
    sp = np.linalg.norm(np.diff(key, axis=0), axis=2).mean(1) / torso / dt
    dur = float(t[-1] - t[0]) or 1e-3
    step = np.linalg.norm(np.diff(hp, axis=0), axis=1) / torso
    path = float(step.sum())
    hull = [cv2.contourArea(cv2.convexHull(p[KEY].astype(np.float32))) for p in P]
    ank = (P[:, 27] + P[:, 28]) / 2
    height = (ank[:, 1] - P[:, 0, 1]) / torso
    bb_w = key[:, :, 0].max(1) - key[:, :, 0].min(1)
    bb_h = key[:, :, 1].max(1) - key[:, :, 1].min(1)
    wy = ((P[:, 15, 1] + P[:, 16, 1]) / 2 - hp[:, 1]) / torso
    rep = 0.0
    if len(wy) >= 15:
        z = wy - np.convolve(wy, np.ones(5) / 5, mode="same")
        z = z - z.mean()
        den = float((z * z).sum()) or 1e-9
        rep = max(float((z[:-L] * z[L:]).sum() / den) for L in range(2, min(13, len(z) - 3)))
    still = sp < 0.25
    W = np.array([f["w"] for f in seg])                                                
    shv, hpv = W[:, 0] - W[:, 1], W[:, 2] - W[:, 3]
    ang = np.unwrap(np.arctan2(shv[:, 2], shv[:, 0]))
    tw = np.arctan2(shv[:, 2], shv[:, 0]) - np.arctan2(hpv[:, 2], hpv[:, 0])
    tw = (tw + np.pi) % (2 * np.pi) - np.pi
    mid = sh
    L, R = P[:, 15] - mid, P[:, 16] - mid
    asym = np.linalg.norm(L - np.stack([-R[:, 0], R[:, 1]], 1), axis=1).mean() / torso
    trunk = sh - hp
    bend = np.degrees(np.arctan2(np.abs(trunk[:, 0]), -trunk[:, 1]))
    v = np.diff(hp, axis=0) / torso / dt[:, None]
    mv = np.linalg.norm(v, axis=1) > 0.3
    hd = np.arctan2(v[:, 1], v[:, 0])[mv]
    dchg = float((np.abs((np.diff(hd) + np.pi) % (2 * np.pi) - np.pi) > np.radians(60)).sum()) if hd.size > 1 else 0.0
    acc = np.abs(np.diff(sp)) / dt[1:] if len(sp) > 1 else np.zeros(1)
    return {"speed": float(sp.mean()), "travel": path / dur, "directness": float(np.linalg.norm(hp[-1] - hp[0]) / torso / max(path, 1e-3)),
            "expansion": float(np.mean(hull)) / torso ** 2, "arm_span": float(np.linalg.norm(P[:, 15] - P[:, 16], axis=1).mean() / torso),
            "low_level": -float(np.median(height)), "level_rise": -slope(P[:, 0, 1] / torso, t), "level_drop": slope(P[:, 0, 1] / torso, t),
            "horizontal_body": float(np.median(bb_w / np.maximum(bb_h, 1e-3))),
            "jump": float(np.percentile(-np.diff(ank[:, 1]) / torso / dt, 95)),
            "rotation": float(np.abs(np.diff(ang)).sum() / dur), "twist": float(np.percentile(np.abs(tw), 90)),
            "repetition": rep, "stillness": float(still.mean()),
            "hesitation": float(((~still[:-1]) & still[1:]).sum() / dur),
            "jerk": float(np.abs(np.diff(sp)).mean() / (sp.mean() + 1e-3)) if len(sp) > 1 else 0.0,
            "accel_peak": float(np.percentile(acc, 95)), "accel_trend": slope(sp, t[1:]) / (sp.mean() + 1e-3),
            "symmetry": -float(asym), "reach_up": float((np.minimum(P[:, 15, 1], P[:, 16, 1]) < P[:, 0, 1]).mean()),
            "trunk_bend": float(bend.mean()), "dir_changes": dchg / dur}


def ranks(rows: list[dict], names: list[str]) -> None:
    for n in names:
        vals = np.array([r["features"][n] for r in rows])
        order = vals.argsort(kind="stable")
        rk = np.empty(len(vals))
        rk[order] = np.arange(len(vals))
        for v in np.unique(vals):                                      
            m = vals == v
            rk[m] = rk[m].mean()
        for r, x in zip(rows, rk / max(len(vals) - 1, 1)):
            r["rank"][n] = round(float(x), 3)


def score(rank: dict, profile: dict) -> float:
    num = den = 0.0
    for f, w in profile.items():
        r = rank[f.rstrip("~")]
        s = 1 - 2 * abs(r - 0.5) if f.endswith("~") else (r if w > 0 else 1 - r)
        num, den = num + abs(w) * s, den + abs(w)
    return round(num / den, 3) if den else 0.0


def load_review() -> list[dict]:
    if not REVIEW.exists():
        REVIEW.parent.mkdir(parents=True, exist_ok=True)
        REVIEW.write_text("segment_id,dimension,label,decision,reviewer,date,note\n", encoding="utf-8")
    with open(REVIEW, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def pass2(log=print) -> dict:
    thr = VOCAB["label_threshold"]
    terms, quals = VOCAB["movements"], VOCAB["qualities"]
    rows, videos = [], {}
    valid = {r["item_id"] for r in unique_videos()}
    for p in sorted(POSE.glob("CHO-*.json")):
        pv = json.loads(p.read_text(encoding="utf-8"))
        if pv["item_id"] not in valid:                       
            continue
        v = pv["video"]
        aspect = v["width"] / v["height"]
        segs = runs(pv["frames"])
        videos[pv["item_id"]] = {"filename": pv["filename"], "sha256": pv["sha256"], "source_kind": pv.get("source_kind", "video"),
                                 **v, "samples": len(pv["frames"]),
                                 "detected": sum(1 for f in pv["frames"] if f.get("lm")), "cuts": sum(f["cut"] for f in pv["frames"]),
                                 "segments": len(segs)}
        for i, s in enumerate(segs):
            rows.append({"segment_id": f"{pv['item_id']}-S{i + 1:04d}", "video_id": pv["item_id"], "seq": i + 1,
                         "start_frame": s[0]["f"], "end_frame": s[-1]["f"], "start_t": s[0]["t"], "end_t": s[-1]["t"],
                         "duration_s": round(s[-1]["t"] - s[0]["t"], 2), "samples": len(s),
                         "sample_frames": [f["f"] for f in s], "mean_confidence": round(float(np.mean([f["conf"] for f in s])), 3),
                         "features": {k: round(x, 4) for k, x in features(s, aspect).items()}, "rank": {}})
    if not rows:
        raise RuntimeError("no segments: run pass 1 first")
    ranks(rows, list(VOCAB["features"]))
    review = load_review()
    for r in rows:
        r["movement_scores"] = {k: score(r["rank"], v["profile"]) for k, v in terms.items()}
        r["quality_scores"] = {k: score(r["rank"], v["profile"]) for k, v in quals.items()}
        r["light_scores"] = {k: score(r["rank"], v["profile"]) for k, v in VOCAB["light_colours"].items()}
        r["sound_scores"] = {k: score(r["rank"], v["profile"]) for k, v in VOCAB["sound_categories"].items()}
        lab = {"movement": [k for k, s in sorted(r["movement_scores"].items(), key=lambda x: -x[1]) if s >= thr["movement"]],
               "quality": [k for k, s in sorted(r["quality_scores"].items(), key=lambda x: -x[1]) if s >= thr["quality"]],
               "emotion": sorted({e for k, s in r["light_scores"].items() if s >= thr["emotion"] for e in VOCAB["light_colours"][k]["emotions"]}),
               "sound": sorted({e for k, s in r["sound_scores"].items() if s >= thr["sound"] for e in VOCAB["sound_categories"][k]["theme"]})}
        for c in review:
            if c["segment_id"] == r["segment_id"] and c["dimension"] in lab:
                if c["decision"] == "add" and c["label"] not in lab[c["dimension"]]:
                    lab[c["dimension"]].append(c["label"])
                elif c["decision"] == "remove" and c["label"] in lab[c["dimension"]]:
                    lab[c["dimension"]].remove(c["label"])
        r["labels"] = lab
        r["label_status"] = {"movement": "model-inferred proxy (measured features)", "quality": "model-inferred proxy (measured features)",
                             "emotion": "interpretive - proposed, reviewable",
                             "sound": "interpretive - proposed, reviewable"}
    import mediapipe as mp
    index = {"created": time.strftime("%Y-%m-%dT%H:%M:%S"), "vocabulary": "config/choreography_vocabulary.json",
             "label_threshold": thr, "review_file": REVIEW.relative_to(ROOT).as_posix(), "corrections_applied": len(review),
             "segment_rule": f"runs of confident detections (visibility >= {MIN_CONF}) within one shot, split into {SEG_MIN}-6 s pieces",
             "videos": videos, "segments": rows}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "index.json").write_text(json.dumps(index, separators=(",", ":")), encoding="utf-8")
    (OUT / "manifest.json").write_text(json.dumps({
        "derived_data": "data/derived/choreography (pose/*.json, index.json)",
        "inputs": "data/external_register/CHO.csv (videos read in place; rights-unclear, local academic study only)",
        "model": {"name": MODEL.name, "library": "mediapipe.tasks PoseLandmarker", "version": mp.__version__,
                  "sha256": hashlib.sha256(MODEL.read_bytes()).hexdigest(), "num_poses": 1},
        "parameters": {"sample_fps": SAMPLE_FPS, "analysis_width_px": WIDTH, "min_confidence": MIN_CONF,
                       "cut_hist_corr_below": CUT_CORR, "segment_min_s": SEG_MIN, "segment_target_s": SEG_TARGET},
        "random_seed": None, "deterministic": True, "updated": index["created"]}, indent=1), encoding="utf-8")
    log(f"index: {len(videos)} videos, {len(rows)} segments, {sum(len(r['labels']['emotion']) > 0 for r in rows)} with emotion labels")
    return index


def rescan() -> None:
    """Interface trigger (04 PERFORM): register new files / frame sequences in the CHO folder, pose-analyse only new or
    changed material (cached by SHA-256), then rebuild the index. Progress goes to STATUS for polling."""
    from src.datasets.external_register import scan
    STATUS.update(running=True, log=[], started=time.strftime("%H:%M:%S"), error=None)
    log = lambda m: STATUS["log"].append(str(m))
    try:
        rows = scan("CHO")
        log(f"register: {len(rows)} rows ({sum(r['kind'] == 'frame_sequence' for r in rows)} frame sequences)")
        pass1(log)
        pass2(log)
    except Exception as e:                                       
        STATUS["error"] = f"{type(e).__name__}: {e}"
        log(STATUS["error"])
    finally:
        STATUS["running"] = False
        STATUS["finished"] = time.strftime("%H:%M:%S")


def main(argv=None) -> int:
    argv = argv if argv is not None else sys.argv[1:]
    if "--index" not in argv:
        pass1(lambda m: print(m, flush=True))
    pass2(lambda m: print(m, flush=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
