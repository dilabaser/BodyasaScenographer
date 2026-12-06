# Webcam Pilot W01 — Minimal Live Motion Capture Experiment (Proposed)

**Catalogue:** Choreography of Space · **Phase:** documented in 01; implemented in 04 after Phase 02 checks
**Status:** **APPROVED DESIGN PROPOSAL** (methodology approved 2026-11-23). **Not implemented.** The camera has not been accessed and nothing has been installed. MediaPipe Pose Landmarker is the preferred candidate, pending environment and model verification. Implementation needs separate approval.
**Related:** [COLLECTION_PROTOCOL.md §3.14](COLLECTION_PROTOCOL.md) · [METADATA_SCHEMA.md §2c, §3a, §5.8, §9a](METADATA_SCHEMA.md)

---

## 1. Goal

Prove the smallest complete pipeline, with one performer (you) and a laptop webcam:

```
Start Camera → live skeleton overlay → Start Capture → Stop Capture → review
   → Save Session (with consent) → session record + landmarks + descriptors + drawing
```

This is a **technical and methodological proof**, not a research result. It tests:
- the controls;
- consent and privacy (no raw video);
- stable IDs and metadata;
- honest coordinate handling;
- our own motion-to-drawing translation.

## 2. Model: MediaPipe Pose Landmarker

- **Model:** *full* variant to start; *lite* if the frame rate is too low.
- **Mode:** `LIVE_STREAM` running mode; `num_poses = 1`.
- **Why this model:** single performer; real-time on CPU; 33 landmarks including hands and feet; a relative 3D estimate; visibility scores (useful when a prop hides the body); permissive licence (expected Apache 2.0, to confirm).
- **Not chosen for this pilot: YOLO26-pose.** It is multi-person and needs PyTorch, and its licence is AGPL-3.0. It stays the planned model for archival films.

## 3. Prerequisites (each needs your approval)

| Step | What | Phase |
|---|---|---|
| P1 | Verify the Python version for this project (3.12 recommended; 3.15 also on PATH) and create an isolated virtual environment | 02 |
| P2 | Install `mediapipe`, `opencv-python`, `numpy`; record exact versions | 02 |
| P3 | Download the official `pose_landmarker_full.task` model bundle from Google; record its URL, licence and SHA-256 in `models/README.md` | 02 |
| P4 | Webcam check: device index, supported resolution and real frame rate (short preview, nothing saved) | 02 |
| P5 | Your consent statement for saving your own landmark data (`P01`) | before capture |

## 4. Set-up

- Laptop webcam at about hip height, roughly 1 m off the floor. Stand 2.5–3.5 m away so your **whole body** stays in frame.
- Even lighting and a plain background if possible.
- Props: **one chair**; optionally **a sheet or fabric** hung at about shoulder height, or held across the space; a **taped line** on the floor as a threshold.
- Optional: click the chair's position on the screen once, so the orbit angle around it can be measured in the image.
- Record the set-up in a sketch (distances are approximate, measured by tape). This becomes `SET-…`.

## 5. Tasks (each one is a separate session, 20–40 s)

| Session | Family | Task prompt (recorded verbatim in `task_prompt`) | Descriptors expected to respond |
|---|---|---|---|
| T0 | baseline | "Stand still, facing the camera, for 5 seconds." | Landmark jitter (noise floor); torso length and shoulder width for normalisation |
| T1 | Obstacle & Negotiation | "Walk in, approach the chair, pause, circle it once, leave in a new direction." | Path length, pauses, orbit angle (**partial**, see note), direction changes, tracking coverage |
| T2 | Boundary & Permeability | "Approach the hanging fabric, bend and pass beneath it, continue." | Bend depth, slowing, visibility drop (concealment) |
| T3 | Threshold & Invitation | "Approach the taped line, hesitate, step across, look around, step back out." | Pause at the line, head and torso orientation change, retreat |

**Note on orbiting (T1):** with a single webcam, the body is partly or fully hidden behind the chair, or seen edge-on, for part of any circle. A complete orbit is therefore **not expected to be tracked reliably**. The system records:
- **tracking loss:** frames with no person detected, and the longest gap in seconds;
- **per-landmark visibility:** mean visibility and the share of frames below the threshold;
- **orbit coverage:** the share of the circle actually observed.

The orbit angle is reported **with** this coverage and flagged `uncertain` whenever coverage is incomplete. Gaps are never filled in silently.

**Movement qualities are not assumed from the prompts.** Interpreted tags (e.g. `hesitate`) are added after review, with a rationale. Measured descriptors stay separate.

## 6. The prototype application (to be written after approval)

- A **local Python window** (OpenCV) showing:
  - the camera image with a live skeleton overlay;
  - a fading pelvis trail;
  - a status bar showing CAMERA ON / RECORDING, the fps and the elapsed time.
- **Controls** (on-screen buttons and keyboard shortcuts):

| Control | Effect | Data written |
|---|---|---|
| **Start Camera** | Opens the webcam; overlay only | None |
| **Start Capture** | Starts buffering time-indexed landmarks in memory | None (memory only) |
| **Stop Capture** | Stops buffering; shows a replay of the skeleton and trajectories, plus summary descriptors | None |
| **Save Session** | Asks for a consent confirmation, then writes the session (§7) | Landmarks, descriptors, drawings, catalogue rows |
| **Discard** | Clears the buffer | None |
| **Stop Camera / Quit** | Releases the camera | None |

- **No raw video** is ever written in W01.
- Later (Phase 06), the same workflow moves into the project interface. One option is MediaPipe's browser version, which also keeps processing local.

## 7. Expected output per saved session

Folder: `data/choreography_of_space/derived/live_sessions/COS-SES-00001/`

| File | Content | Kind |
|---|---|---|
| `session.json` | All `capture_sessions.csv` fields: ID, start/end timestamps, performer code, consent ref, task prompt, camera, fps requested and measured, frames processed and dropped, model name, file and SHA-256, MediaPipe version, parameters, coordinate spaces, `calibration: none` | metadata |
| `landmarks.csv` | One row per frame × landmark: `frame, t_s, landmark_id, landmark_name, x_norm, y_norm, z_rel, visibility, presence, wx, wy, wz`. `x/y/z` are in `image_normalised`; `w*` are in `model_world_estimate` | model_inferred |
| `descriptors.csv` | `name, value, unit, coordinate_space, segment, coverage, uncertainty_flag` (e.g. `bend_depth, 0.41, torso_len, body_relative, 12.3–14.0 s, 0.97, ok`). Also tracking-quality rows: `frames_without_person`, `longest_tracking_gap_s`, `mean_visibility_<joint>` | **derived measurement from model-inferred keypoints**. Not physical ground truth (`measurement_basis = derived_from_model_inferred`) |
| `trajectories.svg` / `.png` | Original drawing: pelvis, head, hands and feet paths; line weight = speed; circles = pauses; dotted = low visibility | derived (translation) |
| `chronophotograph.svg` | Optional: skeleton slices every *n* frames | derived (translation) |

Rows appended to the catalogue tables:
- `sources.csv`: the session, `source_origin = live_capture`, `raw_retained = false`.
- `capture_sessions.csv`.
- `processes.csv`: live pose inference, descriptor computation, drawing.
- `derived.csv`: landmarks, descriptors, drawings.
- `properties.csv`: descriptors, plus later interpreted tags.

Approximate size: 33 landmarks × 30 fps × 30 s ≈ 30,000 rows, about 3 MB per session.

## 8. Files to create at implementation (proposed, not created)

| File | Purpose |
|---|---|
| `requirements-webcam.txt` | Pinned `mediapipe`, `opencv-python`, `numpy` versions |
| `config/webcam_capture.json` | Camera index, resolution, model path, confidence thresholds, pause threshold, drawing parameters |
| `models/README.md` | Model provenance: source URL, licence, SHA-256, download date (the `.task` file itself sits beside it) |
| `src/capture/webcam_pose_capture.py` | The capture window, controls, live overlay and in-memory buffer |
| `src/capture/session_writer.py` | Consent confirmation; writes the session folder and catalogue rows; allocates stable IDs |
| `src/choreography/movement_descriptors.py` | Computes descriptors in `body_relative` / image units from landmarks |
| `src/choreography/motion_to_drawing.py` | Our original motion → drawing translation (SVG/PNG) |
| `tests/test_descriptors_and_drawing.py` | Runs descriptors and drawing on a **synthetic** landmark sequence, so the logic can be tested without a camera |

## 9. Success criteria

1. The overlay runs at ≥ 15 fps on your laptop CPU, with the measured fps recorded.
2. **Discard writes nothing.** Before Save Session, nothing is written to disk.
3. Each saved session has a complete `session.json` with model and version metadata, and every catalogue row validates against the schema.
4. Drawings are generated from saved landmarks alone; the same input and parameters give the same drawing.
5. Plausibility check: T2 bend depth is clearly above the T0 noise floor; T1 orbit is reported with its observed coverage and tracking gaps; T3 shows a pause near the line. If not, that is recorded as a finding.
6. Tracking loss and low-visibility periods are present in every saved session's descriptors, even when they are zero.
7. No value is reported in metres. Units state their coordinate space.

## 10. Out of scope for W01

Raw video saving · multiple performers · calibration to real metres · interface integration · Blender · Navigator/Explorer · fragment transformation (documented in [METADATA_SCHEMA.md §9a](METADATA_SCHEMA.md) for later).

## 11. Known limitations

- A single camera gives perspective-dependent, uncalibrated coordinates. Depth (moving towards or away from the camera) is the least reliable direction.
- Props (chair, fabric) will hide joints. Low visibility is recorded as data, not filled in. A full orbit around a chair is especially prone to tracking loss.
- All movement descriptors are **derived measurements based on model-inferred keypoints**. They inherit the pose model's errors and are not physical ground-truth measurements.
- A laptop webcam has a narrow field of view and frame rate varies with lighting.
- One performer, so results are not generalisable.
