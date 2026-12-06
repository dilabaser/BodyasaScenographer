"""
local_agent.py — local agent: Qwen3 (Ollama) + tool calling over the project's own tools
"""

from __future__ import annotations

import json
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / "config" / "interface_models.json").read_text(encoding="utf-8"))
OLLAMA = "http://127.0.0.1:11434/api/chat"
DER = ROOT / "data" / "derived"
SYSTEM = ("You are the local agent of 'The Body as a Scenographer', a spatial-performance research instrument. "
          "Use the tools to answer. Report only values returned by tools; say when data is low-confidence or missing. "
          "Never invent measurements. Answer briefly in English.")


def _titles() -> dict:
    from src.catalogue import catalogue_io as io
    return {s["item_id"]: s["title"] for s in io.read_rows("sources", ROOT / "data" / "catalogue")}


def search_archive(query: str, k: int = 6) -> list:
    from src.analysis.archive_search import search
    t = _titles()
    return [{**r, "title": t.get(r["item_id"], "")} for r in search(query, int(k))]


def list_motion_films() -> list:
    out = []
    for p in sorted((DER / "choreography_of_space" / "pose").glob("*/pose.json")):
        j = json.loads(p.read_text(encoding="utf-8"))
        sm = j["summary"]
        out.append({"item_id": j["item_id"], "title": j["title"], "confident_frames": sm["confident_frames"],
                    "arm_span_norm_p90": sm.get("arm_span_norm_p90"), "torso_twist_abs_mean_rad": sm.get("torso_twist_abs_mean_rad"),
                    "intensity_mean": sm.get("intensity_mean"), "low_confidence_fraction": sm["low_confidence_fraction"],
                    "labels": sm["derived_labels"]})
    return out


def describe_motion(item_id: str) -> dict:
    j = json.loads((DER / "choreography_of_space" / "pose" / item_id / "pose.json").read_text(encoding="utf-8"))
    return {"item_id": item_id, "title": j["title"], "summary": j["summary"], "basis": j["measurement_basis"], "model": j["model"]["name"]}


def describe_sound(item_id: str) -> dict:
    j = json.loads((DER / "acoustic_spatial_cues" / "audio" / item_id / "audio.json").read_text(encoding="utf-8"))
    return {k: j[k] for k in ("item_id", "title", "labels_top", "energy", "keyword_tag", "tag_check")}


def build_in_blender(session: str) -> dict:
    from src.geometry.blender_bridge import build
    r = build(session)
    return {"collection": r["collection"], "variants": r["variants"], "render": r["render"], "blend": r["blend"], "mcp": r["mcp"]["tools_called"]}


TOOLS = {"search_archive": search_archive, "list_motion_films": list_motion_films, "describe_motion": describe_motion,
         "describe_sound": describe_sound, "build_in_blender": build_in_blender}
SPECS = [
    {"type": "function", "function": {"name": "search_archive", "description": "Semantic (CLIP) search of Anatomy of Space architectural images.",
     "parameters": {"type": "object", "properties": {"query": {"type": "string"}, "k": {"type": "integer"}}, "required": ["query"]}}},
    {"type": "function", "function": {"name": "list_motion_films", "description": "List Choreography of Space films with MediaPipe pose analyses and derived labels.",
     "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {"name": "describe_motion", "description": "Pose-analysis summary of one film (arm span, torso twist, intensity, confidence).",
     "parameters": {"type": "object", "properties": {"item_id": {"type": "string"}}, "required": ["item_id"]}}},
    {"type": "function", "function": {"name": "describe_sound", "description": "YAMNet labels, measured energy and tag check of one Acoustic recording.",
     "parameters": {"type": "object", "properties": {"item_id": {"type": "string"}}, "required": ["item_id"]}}},
    {"type": "function", "function": {"name": "build_in_blender", "description": "Build the saved session's original + generated configurations in Blender via MCP and render a comparison.",
     "parameters": {"type": "object", "properties": {"session": {"type": "string"}}, "required": ["session"]}}}]


def chat(messages: list) -> dict:
    body = {"model": CONFIG.get("ollama_model", "qwen3:4b-instruct"), "messages": messages, "tools": SPECS, "stream": False,
            "options": {"temperature": 0, "seed": 7, "num_predict": 600}}
    req = urllib.request.Request(OLLAMA, json.dumps(body).encode(), {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=600).read())["message"]


def run(prompt: str, session: str | None = None, max_steps: int = 6) -> dict:
    messages = [{"role": "system", "content": SYSTEM + (f" The current interface session is {session}." if session else "")},
                {"role": "user", "content": prompt}]
    log, t0 = [], time.time()
    for _ in range(max_steps):
        msg = chat(messages)
        messages.append(msg)
        calls = msg.get("tool_calls") or []
        if not calls:
            break
        for c in calls:
            name, args = c["function"]["name"], c["function"].get("arguments") or {}
            t = time.time()
            try:
                result = TOOLS[name](**args)
                ok = True
            except Exception as e:                       # tool errors go back to the model, never hidden
                result, ok = {"error": f"{type(e).__name__}: {e}"}, False
            log.append({"tool": name, "arguments": args, "ok": ok, "seconds": round(time.time() - t, 2),
                        "result_excerpt": json.dumps(result, ensure_ascii=False)[:600]})
            messages.append({"role": "tool", "tool_name": name, "content": json.dumps(result, ensure_ascii=False)[:6000]})
    out = {"prompt": prompt, "model": CONFIG.get("ollama_model"), "answer": messages[-1].get("content", ""), "tool_calls": log,
           "seconds": round(time.time() - t0, 1), "created": time.strftime("%Y-%m-%dT%H:%M:%S")}
    if session and (ROOT / "data" / "interface_sessions" / session).is_dir():
        p = ROOT / "data" / "interface_sessions" / session / "agent_log.jsonl"
        with open(p, "a", encoding="utf-8") as h:
            h.write(json.dumps(out, ensure_ascii=False) + "\n")
    return out


if __name__ == "__main__":
    print(json.dumps(run(" ".join(sys.argv[1:]) or "Which films show a wide arm span?"), indent=1, ensure_ascii=False))
