# Phase 02 — ML Environment Audit (read-only)

**Date:** 2026-11-23 · **Status:** AUDIT ONLY. Nothing installed, no weights downloaded, no environment changed.

## 1. Hardware

| | |
|---|---|
| CPU | Intel Core i7-11800H, 8 cores / 16 threads |
| RAM | 15.8 GB |
| GPU | **NVIDIA GeForce RTX 3060 Laptop GPU, 6 GB** (driver 462.75); also Intel UHD (integrated) |
| Disk | C: 592 GB free of 931 GB (the project is on OneDrive) |
| OS | Windows 10 Pro |

## 2. Python environments

| | Python 3.12.10 | Python 3.15.0 (default for `py`) |
|---|---|---|
| ML packages present | **torch 2.14.1+cpu**, torchvision 0.29.1, transformers 5.20.2, ultralytics 8.4.183, opencv-python 5.0.0, onnxruntime 1.31.1 (CPU), scikit-learn 1.9.1, numpy 2.5.4, pandas 3.0.6, pillow 13.0.0, huggingface_hub 2.2.0 | numpy, pandas, pillow, matplotlib, requests, selenium, jupyter (no ML) |
| Total packages | 116 | 86 |
| Missing for our plan | **mediapipe**, **librosa / soundfile** (audio), an audio-classifier model | everything ML |

- These are **global** installs (no project virtual environment exists).
- **PyTorch is a CPU build:** `torch.cuda.is_available() = False`, even though an RTX 3060 is present.
- Other tools: Ollama 0.40.16, uv 0.13.6, git 2.56. **ffmpeg is not on PATH.**

## 3. Model weights already on this computer (from the workshops)

| File | Location | Use |
|---|---|---|
| CLIP ViT-B/32 (Hugging Face cache `models--openai--clip-vit-base-patch32`; also `~/.cache/clip/ViT-B-32.pt`) | user cache | Anatomy embeddings and text search: **ready on CPU** |
| `sam2.1_b.pt` | Downloads | segmentation (later) |
| `yolo26n.pt`, `yoloe-26s-seg.pt` | Downloads | detection audit / open-vocabulary (later) |
| pose weights (`yolo26n-pose.pt`), MediaPipe `.task` bundles, YAMNet | — | **not present** |

The provenance of the Downloads weights (versions, checksums) must be recorded before they are used for catalogue data.

## 4. Minimum setup per task (recommendation, nothing done yet)

| Task | Minimum | What is missing | Note |
|---|---|---|---|
| **CLIP** (Anatomy search, triage, near-duplicates) | Python 3.12 + torch (CPU) + transformers + cached ViT-B/32 | Nothing to install. Only record the checkpoint hash | CPU is fine: about 0.1–0.3 s per image in batches of 16–32, so a 40-image batch takes well under a minute |
| **Pose, archival film** (YOLO26-pose) | ultralytics (present) + `yolo26n-pose.pt` | Download one small weight file (≈ 7 MB) | CPU ≈ 40 ms/frame; a 53 s film with frame stride 2 ≈ 1 min |
| **Pose, webcam / 3D estimate** (MediaPipe Pose Landmarker) | `mediapipe` package + `pose_landmarker_full.task` | Install 1 package + 1 model file | Check that a wheel exists for Python 3.12 on Windows (expected; to confirm) |
| **Audio** (classification + features) | `soundfile` + `librosa` (features); a YAMNet model via MediaPipe Audio Classifier (`.tflite`) **or** an ONNX/PyTorch port | Install 2–3 packages + 1 model file | ffmpeg (or `soundfile`/`av`) is needed to read **M4A** (ASC-CND-00003) |

## 5. Recommended environment changes (for your approval later)

1. **Create a project virtual environment** (`uv venv --python 3.12` in the project folder) instead of adding to the global Python 3.12. It is pinned with a lock file, and the global installs stay untouched.
2. **Phase 02a (CPU, small):** install into the venv the pinned versions of torch-cpu, transformers, ultralytics, opencv, mediapipe, soundfile, librosa. Record the hashes of the existing CLIP weights. Download `yolo26n-pose.pt` and the MediaPipe pose and audio models.
3. **Optional, later (GPU):** using the RTX 3060 needs a CUDA build of PyTorch, and probably an **NVIDIA driver update**, since 462.75 is old for current CUDA 12 builds. Not needed for the pilot scale; revisit at QC-2.
4. **ffmpeg** for audio and video decoding. Install it, or use Python wheels that include decoders.

Every install, download and driver change waits for your explicit approval.
