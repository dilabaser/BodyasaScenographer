# Requirements Tracker

Maps each requirement in Ioana's reading-week email to its planned implementation and to the evidence needed for submission.

**Source:** email from Ioana (tutor, Digital Skills), reading week, autumn 2026. The requirements are "homework for next week", to be finished ahead of the **draft submission** (date: check the timetable — *not yet recorded here*).

**Status key:** `Not started` · `Planned` · `In progress` · `Evidence ready` · `Done`
**Owner key:** `Build` = implemented in this workspace · `User` = personal action by the student

---

## A. Requirements from Ioana's email

| ID | Requirement (verbatim from email) | Planned implementation | Phase | Evidence needed for submission | Owner | Status |
|---|---|---|---|---|---|---|
| R01 | "Make sure you have at least 2-3 different datasets (catalogues) - different modalities (images, text, film, 3D, drawing, painting, sound, motion etc) on your interface that are analysed using the relevant ml models" | All three catalogues in the interface, each analysed with models suited to it: **Anatomy of Space** — CLIP embeddings plus segmentation/detection (candidates: SAM 3, YOLO26, DINOv3); **Choreography of Space** — pose estimation (candidates: YOLO26-pose, MediaPipe); **Acoustic Spatial Cues** — audio classification (candidate: MediaPipe Audio Classifier). Model choices to be verified in Phase 02 | 03, 04, 05, 06 | Interface screen recording showing ≥ 2–3 catalogues with model outputs; manifests; `model_manifest.json` per catalogue | Build | Planned |
| R02 | "You should be able to do word searches in your interface and find the relevant elements in your dataset" | Text search across catalogues: CLIP text→image/frame search; text embeddings for written material; audio labels / audio–text embeddings for sound; metadata keyword search as a fallback | 06 | Recording of word searches returning relevant items from each catalogue | Build | Planned |
| R03 | "You should make your own scripts for processing the data that you have (not the ones from my tutorial) - your own drawing machine translation script/ sound generator / motion path generator or any translation that is relevant in your developed workflow that would enlarge your dataset - try and switch between different modalities" | Original translation scripts that switch modality and **write their outputs back into the catalogues as new items** (with provenance): e.g. fragment → architectural drawing (image → drawing); pose trajectories → movement drawings / motion paths (film → drawing/3D); movement → spatial sound invitations (motion → sound); movement → architectural transformation (motion → 3D) | 04, 05, 09, 10 | Script source code; before/after examples; manifest entries flagged `derived`; short write-up of each translation | Build | Planned |
| R04 | "You should connect the interface to at least one software (your choice) to process the datasets via MCP" | **Blender via the official Blender MCP server**, registered with Claude Code. Curated fragments from the interface → spatial composition in Blender. Needs Blender 5.1+ (to verify) | 02 (verify), 07 | Recording of interface → MCP → Blender building or changing a scene; saved `.blend` versions | Build | Planned |
| R05 | "Download +install Ollama - https://ollama.com/ - We will learn how to use local agents next week - you need to be familiar with how they work (tutorial: https://www.youtube.com/watch?v=btMoPRHz8eM) - also think how you might use them in your developed process" | Verify / install Ollama (needs approval) and test one local model. **Planned use:** Navigator and Explorer as local agents with distinct personality instructions, reading spatial conditions of the composition and deciding bodily movements | 02 (install), 08 (use) | Ollama version + model list; a short note on how local agents serve the performers; later, agent decision logs | User + Build | Not started |
| R06 | "To understand how AI Local Agents work you all need to watch this project workflow for next time: https://autumn2026.bartlettarchucl.com/rc11-odd-twins-2026/nine-acts-of-ostranenie (the process is explained in the videos)" | Watch the videos; write short notes on the agent workflow and what is relevant to Navigator/Explorer | before 08 | Notes in `docs/` (optional) | User | Not started |
| R07 | "Everyone should have Teams on their laptop/ phone to get updates" | — | — | — | User | Not started |
| R08 | "all software and interfaces should be set to English!!" | All documentation, code, comments and the project interface in English; check Blender, Ollama and OS-level app language settings | all | Interface and Blender screenshots in English | User + Build | In progress |

## B. Recommended resources from the email (optional — to evaluate, not requirements)

Each must be checked for availability, licence (some Meta models are gated), hardware needs and Python compatibility before use. No decisions have been made.

| Area | Resource | Possible role in this project |
|---|---|---|
| 2D → 3D | SAM 3D | Architectural fragments → 3D objects for the Blender composition (Anatomy of Space) |
| Segmentation | SAM 3 | Interactive fragment selection in images and film; possibly segmenting bodies in video |
| Detection / pose / segmentation | YOLO26 (Ultralytics) | Architectural detection (with YOLOE), pose analysis for Choreography of Space |
| Visual features | DINOv3 | Alternative to CLIP for comparing image structure and form, e.g. fragment similarity |
| Audio | MediaPipe Audio Classifier | Classifying sounds for Acoustic Spatial Cues |
| Motion generation | MotionBricks (NVIDIA) | Generating movement for the Navigator/Explorer bodies |
| Gesture | DeepMind sign-language AI | Reference for gesture as a movement vocabulary |
| Mixed reality | Simulon | Reference only (live camera input is not currently planned) |
| MCP | Blender, Rhino-Grasshopper, Unreal, TouchDesigner MCP tutorials | Blender is the chosen target; TouchDesigner is a possible later option for sound/projection |
| Project examples | Collage machine; Civilisation at Play; Oracle agents; Chinese Whispers; Neural Hardcore; pose/text; facial expression; Drawing Invisible Grammar | Precedents to review for methods, not to copy |

## C. Project commitments (from PROJECT_PLAN.md)

Data-model support for these commitments is defined in [METADATA_SCHEMA.md](METADATA_SCHEMA.md) (rev 3). R03 translations are recorded as derived items with `modality_in` → `modality_out`. Experiment entities for P05–P09 are documented in §9 there and not yet implemented.

| ID | Commitment | Covers email requirement | Phase | Status |
|---|---|---|---|---|
| P01 | Anatomy of Space catalogue, including designer-approved affordances for fragments | R01, R02 | 01, 03 | Planned (schema rev 3 proposed) |
| P02 | Choreography of Space catalogue | R01, R02, R03 | 01, 04 | Planned (schema rev 3 proposed) |
| P03 | Acoustic Spatial Cues catalogue | R01, R02, R03 | 01, 05 | Planned (schema rev 3 proposed) |
| P04 | Searchable multimodal archive and interface (word search over embeddings and faceted tags) | R01, R02 | 06 | Planned |
| P05 | Initial spatial composition from curated fragments (future `compositions` / `composition_elements` tables) | R04 | 07 | Planned |
| P06 | Navigator and Explorer performing in architectural space (future `experiment_runs` / `agent_decisions` tables) | R05 | 08 | Planned |
| P07 | Movement projections and spatial sound invitations | R03 | 09 | Planned |
| P08 | Movement-driven architectural transformations | R03, R04 | 10 | Planned |
| P09 | Comparison | — | 11 | Planned |
| P10 | Documented adaptation of workshop methods into original scripts | R03 | 03–07 | Planned |
| P12 | **Dataset scale:** ≥ 500 unique traceable L1 source records per catalogue (≥ 1,500 total); frames, files, annotations and generated outputs counted separately. Evidence: `validate_catalogue.py` count report per level, licence audit, diversity/quota report at QC-2 and QC-4 | R01 (datasets analysed with ML), R02 (searchable at scale) | 01 (architecture, done in rev 4), 03–05 (batched collection) | In progress: 1 / 1,500 (AOS-SRC-00001) |
| P11 | Live webcam motion capture: real-time pose overlay, Start Camera / Start Capture / Stop Capture / Save Session, landmarks and descriptors saved with consent (no raw video by default), original `motion_to_drawing.py` translation. Evidence: screen recording of a live session, session record, landmarks CSV, descriptor table, generated drawings | R01 (motion modality analysed with ML), R02 (sessions searchable by task and tags), R03 (motion → drawing translation enlarging the dataset) | 02 (verify), 04 (W01 prototype), 06 (interface) | Planned (documented; prototype awaiting approval) |
