"""
archive_search.py — semantic / visual search with CLIP ViT-B/32
"""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

from src.analysis.register import ROOT, register_ml_output
from src.catalogue import catalogue_io as io

MODEL_ID = "openai/clip-vit-base-patch32"
os.environ.setdefault("HF_HUB_OFFLINE", "1")          
OUTS = {"AOS": ROOT / "data" / "derived" / "anatomy_of_space" / "clip_index",
        "IDE": ROOT / "data" / "derived" / "immersive_design_elements" / "clip_index"}
OUT = OUTS["AOS"]
VOCAB = ROOT / "config" / "choreography_vocabulary.json"
TEMPLATE = "a photo of {} in a performance or installation space"
CAT_MIN_P = 0.25
_state: dict = {}


def load():
    if "model" not in _state:
        import torch
        from transformers import CLIPModel, CLIPProcessor
        torch.manual_seed(0)
        _state["model"] = CLIPModel.from_pretrained(MODEL_ID, local_files_only=True).eval()
        _state["proc"] = CLIPProcessor.from_pretrained(MODEL_ID, local_files_only=True)
    return _state["model"], _state["proc"]


def weights_file():
    d = Path.home().joinpath(".cache/huggingface/hub/models--openai--clip-vit-base-patch32")
    return next(d.rglob("*.safetensors"), None) or next(d.rglob("pytorch_model.bin"), None)


def embed_images(paths: list[Path]) -> np.ndarray:
    import torch
    model, proc = load()
    embs = []
    with torch.no_grad():
        for i in range(0, len(paths), 16):
            ims = []
            for p in paths[i:i + 16]:
                im = Image.open(p).convert("RGB")
                im.thumbnail((448, 448))
                ims.append(im)
            px = proc(images=ims, return_tensors="pt")["pixel_values"]
            e = model.visual_projection(model.vision_model(pixel_values=px).pooler_output)
            embs.append(torch.nn.functional.normalize(e, dim=-1).numpy())
    return np.concatenate(embs)


def embed_texts(texts: list[str]) -> np.ndarray:
    import torch
    model, proc = load()
    with torch.no_grad():
        tk = proc(text=texts, return_tensors="pt", padding=True)
        t = model.text_projection(model.text_model(input_ids=tk["input_ids"], attention_mask=tk["attention_mask"]).pooler_output)
        return torch.nn.functional.normalize(t, dim=-1).numpy()


def items_of(ds: str) -> list[tuple[str, Path]]:
    if ds == "AOS":
        cat = ROOT / "data" / "catalogue"
        files = {f["file_id"]: f for f in io.read_rows("source_files", cat)}
        return [(s["item_id"], ROOT / files[s["primary_file_id"]]["raw_path"]) for s in io.read_rows("sources", cat)
                if s["item_id"].startswith("AOS") and s["primary_file_id"] in files and files[s["primary_file_id"]]["mime_type"].startswith("image")
                and (ROOT / files[s["primary_file_id"]]["raw_path"]).is_file()]
    from src.datasets import external_register as ext
    return [(r["item_id"], ext.path_of(r["item_id"])) for r in ext.read(ds) if r["kind"] == "image" and not r["duplicate_of"]]


def build(ds: str = "AOS") -> dict:
    import transformers
    items = items_of(ds)
    E = embed_images([p for _, p in items])
    out = OUTS[ds]
    out.mkdir(parents=True, exist_ok=True)
    np.save(out / "embeddings.npy", E)
    index = {"model": MODEL_ID, "transformers": transformers.__version__, "item_ids": [i for i, _ in items], "dim": int(E.shape[1]),
             "created": time.strftime("%Y-%m-%dT%H:%M:%S")}
    (out / "index.json").write_text(json.dumps(index, indent=1), encoding="utf-8")
    w = weights_file()
    if ds == "AOS":
        register_ml_output("AOS", index["item_ids"], "clip_image_embeddings", out / "embeddings.npy", "transformers CLIPModel",
                           transformers.__version__, w, {"model": MODEL_ID, "thumbnail_px": 448, "normalised": True}, "image", "npy",
                           notes="semantic search index; one row covers all indexed AOS images")
    else:                                    # external dataset: provenance next to the derived data, never in the catalogue
        import hashlib
        (out / "manifest.json").write_text(json.dumps({
            "derived_data": out.relative_to(ROOT).as_posix(), "inputs": f"data/external_register/{ds}.csv (images read in place; rights-unclear, local study only)",
            "model": {"id": MODEL_ID, "library": f"transformers {transformers.__version__}", "weights": w.name if w else None,
                      "weights_sha256": hashlib.sha256(w.read_bytes()).hexdigest() if w else None},
            "parameters": {"thumbnail_px": 448, "normalised": True, "zero_shot_template": TEMPLATE, "category_min_p": CAT_MIN_P},
            "images": len(items), "deterministic": True, "created": index["created"]}, indent=1), encoding="utf-8")
    _state.pop(("E", ds), None)
    return index


def _index(ds: str):
    key = ("E", ds)
    if key not in _state:
        out = OUTS[ds]
        if not (out / "embeddings.npy").exists():
            raise FileNotFoundError(f"no CLIP index for {ds}: python -m src.analysis.archive_search --ds {ds}")
        _state[key] = (np.load(out / "embeddings.npy"), json.loads((out / "index.json").read_text(encoding="utf-8"))["item_ids"])
    return _state[key]


def search(query: str, k: int = 24, ds: str = "AOS") -> list[dict]:
    E, ids = _index(ds)
    s = E @ embed_texts([query])[0]
    order = np.argsort(-s)[:k]
    return [{"item_id": ids[i], "score": round(float(s[i]), 4)} for i in order]


def _category_text() -> tuple[list[str], np.ndarray, dict]:
    if "cats" not in _state:
        v = json.loads(VOCAB.read_text(encoding="utf-8"))["element_types"]
        keys, mats = [], []
        for k, c in v.items():
            t = embed_texts([TEMPLATE.format(p) for p in c["prompts"]]).mean(0)
            keys.append(k)
            mats.append(t / np.linalg.norm(t))
        sub = []
        for k, c in v.items():
            for sk, s in c["subtypes"].items():
                t = embed_texts([TEMPLATE.format(p) for p in s["prompts"]]).mean(0)
                sub.append((k, sk, t / np.linalg.norm(t)))
        _state["cats"] = (keys, np.stack(mats), sub)
    return _state["cats"]


def _softmax(x: np.ndarray) -> np.ndarray:
    z = np.exp(100 * (x - x.max(axis=-1, keepdims=True)))
    return z / z.sum(axis=-1, keepdims=True)


def categories(ds: str = "IDE") -> dict:
    """Zero-shot category probabilities for every indexed image"""
    key = ("C", ds)
    if key not in _state:
        E, ids = _index(ds)
        keys, T, _ = _category_text()
        P = _softmax(E @ T.T)
        _state[key] = {i: {k: round(float(p), 3) for k, p in zip(keys, row)} for i, row in zip(ids, P)}
    return _state[key]


def category_search(cat: str, ds: str = "IDE") -> list[dict]:
    out = []
    for i, probs in categories(ds).items():
        best = max(probs, key=probs.get)
        if best == cat or probs.get(cat, 0) >= CAT_MIN_P:
            out.append({"item_id": i, "score": probs[cat], "best": best})
    return sorted(out, key=lambda r: -r["score"])


def classify_image(path: Path, top: int = 3) -> dict:
    """Zero-shot element SUBTYPE ranking of one image"""
    im = Image.open(path)
    if im.mode in ("RGBA", "LA"):
        bg = Image.new("RGB", im.size, (128, 128, 128))
        bg.paste(im.convert("RGBA"), mask=im.convert("RGBA").split()[-1])
        im = bg
    tmp = path.with_suffix(".clip.jpg")
    im.convert("RGB").save(tmp, quality=90)
    try:
        e = embed_images([tmp])[0]
    finally:
        tmp.unlink(missing_ok=True)
    _, _, sub = _category_text()
    p = _softmax(np.array([e @ t for _, _, t in sub]))
    order = np.argsort(-p)[:top]
    return {"model": MODEL_ID, "method": "CLIP zero-shot over element subtypes (model-inferred suggestion)",
            "ranking": [{"category": sub[i][0], "subtype": sub[i][1], "p": round(float(p[i]), 3)} for i in order]}


if __name__ == "__main__":
    args = sys.argv[1:]
    ds = "AOS"
    if "--ds" in args:
        j = args.index("--ds")
        ds = args[j + 1]
        del args[j:j + 2]
    if args:
        for r in search(" ".join(args), 8, ds):
            print(r)
    else:
        print(build(ds)["dim"], "dims;", ds, "indexed")
