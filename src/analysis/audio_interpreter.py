"""
audio_interpreter.py — learned sound labels
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import mediapipe as mp
import numpy as np
import soundfile as sf
from mediapipe.tasks.python import BaseOptions, audio
from mediapipe.tasks.python.components.containers import audio_data as ad
from scipy.signal import resample_poly

from src.analysis.register import ROOT, register_ml_output
from src.catalogue import catalogue_io as io

MODEL = ROOT / "models" / "mediapipe" / "yamnet.tflite"
OUT = ROOT / "data" / "derived" / "acoustic_spatial_cues" / "audio"
SR, MAX_SECONDS = 16000, 60.0
EXPECT = {"footsteps": ["Walk, footsteps", "Run", "Shuffle"],
          "doors_partitions": ["Door", "Sliding door", "Knock", "Squeak", "Cupboard open or close", "Doorbell", "Slam"],
          "fabric": ["Rustle", "Crumpling, crinkling", "Zipper (clothing)", "Rub"],
          "surface_friction": ["Squeak", "Creak", "Scrape", "Rub", "Sanding"],
          "material_impact": ["Knock", "Tap", "Wood", "Glass", "Clang", "Thump, thud", "Clatter", "Chink, clink"],
          "resonance_echo": ["Echo", "Reverberation", "Inside, large room or hall"],
          "room_tone": ["Inside, small room", "Inside, large room or hall", "Silence", "Hum", "Mechanical fan", "Air conditioning"],
          "environment": ["Outside, urban or manmade", "Outside, rural or natural", "Rain", "Wind", "Vehicle", "Traffic noise, roadway noise", "Water"]}


def recordings() -> dict:
    cat = ROOT / "data" / "catalogue"
    files = {f["file_id"]: f for f in io.read_rows("source_files", cat)}
    rel = {p["item_id"]: p["value"] for p in io.read_rows("properties", cat) if p["name"] == "research_relevance_class"}
    return {s["item_id"]: (ROOT / files[s["primary_file_id"]]["raw_path"], s["title"], rel.get(s["item_id"], ""))
            for s in io.read_rows("sources", cat) if s["item_id"].startswith("ASC") and s["primary_file_id"] in files}


def analyse(item_id: str, path: Path, title: str, relevance: str, clf) -> dict:
    t0 = time.time()
    with sf.SoundFile(str(path)) as f:
        sr = f.samplerate
        x = f.read(frames=int(MAX_SECONDS * sr), dtype="float32", always_2d=True).mean(1)
    g = np.gcd(SR, sr)
    y = resample_poly(x, SR // g, sr // g).astype(np.float32)
    results = clf.classify(ad.AudioData.create_from_array(y, SR))
    scores: dict = {}
    for r in results:
        for c in r.classifications[0].categories:
            scores[c.category_name] = scores.get(c.category_name, 0.0) + c.score / len(results)
    top = sorted(scores.items(), key=lambda kv: -kv[1])[:8]
    hop = SR // 50
    env = np.sqrt(np.convolve(y ** 2, np.ones(hop) / hop, mode="valid")[::hop]) if y.size > hop else np.array([0.0])
    thr = env.mean() * 1.8
    onsets = int(((env[1:] > thr) & (env[:-1] <= thr)).sum())
    expected = EXPECT.get(relevance, [])
    hits = [l for l, s in top[:5] if l in expected]
    return {"item_id": item_id, "title": title, "source_file": path.relative_to(ROOT).as_posix(),
            "model": {"name": MODEL.name, "mediapipe": mp.__version__, "sample_rate": SR, "max_seconds": MAX_SECONDS,
                      "windows": len(results), "seconds": round(time.time() - t0, 1)},
            "labels_top": [{"label": l, "mean_score": round(s, 4)} for l, s in top],
            "label_basis": "model_inferred (YAMNet, AudioSet ontology); mean score over 0.975 s windows",
            "energy": {"rms_mean": round(float(env.mean()), 5), "rms_p95": round(float(np.percentile(env, 95)), 5),
                       "onsets_per_s": round(onsets / max(y.size / SR, 1e-6), 3), "analysed_s": round(y.size / SR, 1),
                       "basis": "measured (20 ms RMS envelope; onset = upward crossing of 1.8 x mean)"},
            "keyword_tag": relevance, "tag_check": {"expected_labels": expected, "agreeing_top5": hits,
                                                    "verdict": "confirmed" if hits else ("not confirmed" if expected else "no tag")}}


def main(argv=None) -> int:
    argv = argv if argv is not None else sys.argv[1:]
    todo = recordings()
    opts = audio.AudioClassifierOptions(base_options=BaseOptions(model_asset_buffer=MODEL.read_bytes()), max_results=10,
                                        running_mode=audio.RunningMode.AUDIO_CLIPS)
    stats = {"confirmed": 0, "not confirmed": 0, "no tag": 0, "failed": 0}
    with audio.AudioClassifier.create_from_options(opts) as clf:
        for item_id in (argv or sorted(todo)):
            path, title, rel = todo[item_id]
            try:
                r = analyse(item_id, path, title, rel, clf)
            except Exception as e:                                      
                stats["failed"] += 1
                print(item_id, "FAILED", type(e).__name__, e)
                continue
            out = OUT / item_id / "audio.json"
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(json.dumps(r, indent=1), encoding="utf-8")
            register_ml_output("ASC", [item_id], "audio_labels_energy", out, "mediapipe.tasks AudioClassifier", mp.__version__, MODEL,
                               {"sample_rate": SR, "max_seconds": MAX_SECONDS, "max_results": 10}, "audio")
            stats[r["tag_check"]["verdict"]] += 1
            print(item_id, rel, "->", [x["label"] for x in r["labels_top"][:3]], r["tag_check"]["verdict"])
    print("tag check:", stats)
    return 0


if __name__ == "__main__":
    sys.exit(main())
