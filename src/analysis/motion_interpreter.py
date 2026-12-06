"""
motion_interpreter.py — MediaPipe Pose Landmarker on registered Choreography of Space films
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

from src.analysis.register import ROOT, register_ml_output
from src.catalogue import catalogue_io as io

MODEL = ROOT / "models" / "mediapipe" / "pose_landmarker_full.task"
OUT = ROOT / "data" / "derived" / "choreography_of_space" / "pose"
FPS, MAX_SECONDS, MIN_CONF = 6.0, 90.0, 0.5
KEY = [11, 12, 13, 14, 15, 16, 23, 24]          


def films() -> dict:
    files = {f["file_id"]: f for f in io.read_rows("source_files", ROOT / "data" / "catalogue")}
    return {s["item_id"]: (ROOT / files[s["primary_file_id"]]["raw_path"], s["title"])
            for s in io.read_rows("sources", ROOT / "data" / "catalogue")
            if s["item_id"].startswith("COS") and s["primary_file_id"] in files}


def analyse(item_id: str, path: Path, title: str) -> dict:
    cap = cv2.VideoCapture(str(path))
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    n_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    step = max(1, round(src_fps / FPS))
    opts = vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_buffer=MODEL.read_bytes()),
                                        running_mode=vision.RunningMode.VIDEO, num_poses=1,
                                        min_pose_detection_confidence=0.5, min_tracking_confidence=0.5)
    frames, prev, idx, t0 = [], None, 0, time.time()
    with vision.PoseLandmarker.create_from_options(opts) as lm:
        while True:
            ok, bgr = cap.read()
            if not ok or idx / src_fps > MAX_SECONDS:
                break
            if idx % step == 0:
                t = idx / src_fps
                res = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)), int(t * 1000))
                if res.pose_landmarks:
                    il = np.array([[p.x, p.y, p.z, p.visibility] for p in res.pose_landmarks[0]])
                    wl = np.array([[p.x, p.y, p.z] for p in res.pose_world_landmarks[0]])
                    conf = float(il[KEY, 3].mean())
                    height = float(np.linalg.norm(wl[0] - (wl[27] + wl[28]) / 2) * 1.08) or 1e-6
                    sh, hp = wl[11] - wl[12], wl[23] - wl[24]
                    twist = float(np.arctan2(sh[2], sh[0]) - np.arctan2(hp[2], hp[0]))
                    twist = float((twist + np.pi) % (2 * np.pi) - np.pi)
                    inten = float(np.abs(il[:, :2] - prev[0]).sum(1).mean() / (t - prev[1])) if prev is not None and t > prev[1] else None
                    prev = (il[:, :2], t)
                    frames.append({"t": round(t, 3), "confidence": round(conf, 3), "low_confidence": conf < MIN_CONF,
                                   "landmarks": np.round(il, 4).tolist(), "world": np.round(wl, 4).tolist(),
                                   "arm_span_norm": round(float(np.linalg.norm(wl[15] - wl[16])) / height, 3),
                                   "torso_twist_rad": round(twist, 3), "right_hand_xy": [round(float(il[16, 0]), 4), round(float(il[16, 1]), 4)],
                                   "intensity": None if inten is None else round(inten, 4)})
                else:
                    prev = None
                    frames.append({"t": round(t, 3), "confidence": 0.0, "low_confidence": True, "landmarks": None})
            idx += 1
    cap.release()
    good = [f for f in frames if f.get("landmarks") and not f["low_confidence"]]
    arr = lambda k: np.array([f[k] for f in good if f.get(k) is not None], float)
    summary = {"sampled_frames": len(frames), "detected": sum(1 for f in frames if f.get("landmarks")),
               "confident_frames": len(good), "low_confidence_fraction": round(1 - len(good) / max(len(frames), 1), 3)}
    if len(good) >= 5:
        a, tw, it = arr("arm_span_norm"), np.abs(arr("torso_twist_rad")), arr("intensity")
        summary.update({"arm_span_norm_median": round(float(np.median(a)), 3), "arm_span_norm_p90": round(float(np.percentile(a, 90)), 3),
                        "torso_twist_abs_mean_rad": round(float(tw.mean()), 3), "torso_twist_abs_p90_rad": round(float(np.percentile(tw, 90)), 3),
                        "intensity_mean": round(float(it.mean()), 4) if it.size else None, "intensity_std": round(float(it.std()), 4) if it.size else None})
    labels = []
    if summary.get("arm_span_norm_p90", 0) > 0.75: labels.append("wide arm span")
    if summary.get("torso_twist_abs_p90_rad", 0) > 0.5: labels.append("strong torso rotation")
    if (summary.get("intensity_mean") or 0) > 0.6: labels.append("high movement intensity")
    elif summary.get("intensity_mean") is not None: labels.append("calm movement")
    if summary["low_confidence_fraction"] > 0.6: labels.append("mostly low-confidence (crowd / cuts / distance)")
    summary["derived_labels"] = labels
    return {"item_id": item_id, "title": title, "source_file": path.relative_to(ROOT).as_posix(),
            "model": {"name": MODEL.name, "mediapipe": mp.__version__, "num_poses": 1, "sample_fps": FPS,
                      "max_seconds": MAX_SECONDS, "min_confidence": MIN_CONF, "seconds": round(time.time() - t0, 1)},
            "video": {"fps": src_fps, "frames": n_frames}, "measurement_basis": "model_inferred (MediaPipe Pose Landmarker); "
            "world landmarks are single-camera estimates, not metric room positions", "summary": summary, "frames": frames}


def main(argv=None) -> int:
    argv = argv if argv is not None else sys.argv[1:]
    todo = films()
    for item_id in (argv or sorted(todo)):
        path, title = todo[item_id]
        r = analyse(item_id, path, title)
        out = OUT / item_id / "pose.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(r, separators=(",", ":")), encoding="utf-8")
        did = register_ml_output("COS", [item_id], "pose_landmarks", out, "mediapipe.tasks PoseLandmarker", mp.__version__, MODEL,
                                 {k: r["model"][k] for k in ("num_poses", "sample_fps", "max_seconds", "min_confidence")}, "film")
        print(item_id, did, r["summary"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
