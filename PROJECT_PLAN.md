# THE BODY AS A SCENOGRAPHER — V2

**Programme:** UCL Bartlett, MA Design for Performance and Interaction
**Workspace:** `THE_BODY_AS_A_SCENOGRAPHER_V2`
**Status:** Phase 01 — Dataset Research and Collection Protocol (documentation only)

V2 is a clean rebuild of THE BODY AS A SCENOGRAPHER, starting again from the data and methodological foundations. The architectural research concept from the original project stays the same. The original project is kept separately and must not be accessed, changed, copied or reorganised unless that is explicitly approved.

---

## 1. Research question

> **How can user-curated architectural fragments choreograph different artificial personalities, and how can their movement decisions transform the original spatial language into new architectural configurations?**

## 2. Concept

Architecture is treated as a choreographic score. A user selects fragments of architecture (elements, drawings, spatial conditions) from a multimodal archive and composes them into an initial spatial arrangement. Two artificial performers then **inhabit and navigate this space as bodies**:

- **Navigator** reads space for orientation, structure, routes and legibility.
- **Explorer** reads space for curiosity, deviation, thresholds and the unknown.

Both performers meet **identical spatial conditions**. Their different personalities produce different bodily movements. Those movements are made visible as movement projections, and they trigger spatial sound invitations. The movements then act back on the architecture and transform the original spatial language into new configurations. Finally, the two resulting transformations are compared.

The performers navigate and interact with *architectural space*. They do not simply choose between visually similar archive images. Archive similarity (for example CLIP embeddings) is a supporting tool for curation and search, not the performers' decision space.

The project is **scenographic**, not primarily a circulation study. It concerns the relationship between scenographic spatial elements, artificial performers, movement and architectural transformation. The first datasets centre on three **scenographic mechanism families**:

| Family | Elements | Bodily relationships |
|---|---|---|
| Boundary & Permeability | Curtains, fabric, translucent partitions, screens, suspended surfaces | Crossing, slowing, bending, concealing, revealing, passing beneath |
| Obstacle & Negotiation | Chairs, stage objects, freestanding volumes, architectural obstacles | Circling, approaching, avoiding, pausing, redirecting |
| Threshold & Invitation | Frames, openings, passages, light-defined thresholds, acoustically marked destinations | Entering, hesitating, orienting, exploring |

Stairs, ramps and level changes remain in the wider vocabulary but do not define the pilot.

**Vocabulary facets:** element type (curtain, screen, frame, object…), spatial property (permeability, visibility, clearance…), bodily action (cross, circle, bend, investigate…) and acoustic invitation (orient, attract, reveal, invite exploration) are recorded as separate facets. The mechanism families are the organising lens across them.

**Affordances:** fragments carry designer-approved behavioural properties (pass through, pass beneath, obstructs, conceals, invites pausing or circling). These are design interpretations and simulation parameters, not facts read from images. They define how fragments behave towards the Navigator and Explorer.

**Independent but connected catalogues:** each catalogue keeps its own sources. Connections exist only through the shared vocabulary and explicit, evidence-based relations, with no forced matches.

**Collected versus generated:** only independently existing or recorded material is a *source*. Everything the project produces (masks, drawings, motion paths, sounds, and Blender geometry derived from a photograph) is a *derived item* linked to its parents. See [docs/METADATA_SCHEMA.md §2a](docs/METADATA_SCHEMA.md).

## 3. University requirements

Source: Ioana's reading-week email, which sets homework ahead of the **draft submission** (date: check the timetable). The full mapping is in [docs/REQUIREMENTS_TRACKER.md](docs/REQUIREMENTS_TRACKER.md).

| ID | Requirement (summary) | How this project meets it |
|---|---|---|
| R01 | At least 2–3 catalogues of different modalities in the interface, analysed with relevant ML models | The three catalogues, each with suitable models |
| R02 | Word search in the interface finds relevant elements | Cross-catalogue text search (CLIP and other embeddings, labels, metadata) |
| R03 | Original processing scripts (not the tutorial's) that translate between modalities and enlarge the dataset | Drawing, motion-path, sound-invitation and transformation scripts whose outputs are fed back into the catalogues |
| R04 | Interface connected to at least one software via MCP | Blender MCP |
| R05 | Install Ollama; understand local agents; consider their use | Navigator and Explorer as local agents |
| R06 | Watch the *Nine Acts of Ostranenie* workflow videos | Student action |
| R07 | Teams on laptop/phone | Student action |
| R08 | All software and interfaces in English | Applied throughout |

Models recommended in the email (SAM 3, SAM 3D, YOLO26, DINOv3, MediaPipe Audio Classifier, MotionBricks) are **candidates**, to be verified for licence, access and hardware before use.

Methodological basis: the three Digital Skills workshop notebooks in [references/workshops/](references/workshops/). These are used as **technical references**, not as the definition of the research concept:

| Workshop | Methods relevant to this project |
|---|---|
| W1 — Web Scraping / Datasets | Structured collection of images and metadata from the web (Selenium, requests, CSV) |
| W2 — APIs, CLIP, YOLO, SAM, Pose | API collection, the manifest pattern, CLIP text/image search, open-vocabulary detection (YOLOE), SAM segmentation, video pose estimation, the interface bundle (JSON) |
| W3 — Data Analysis, Interfaces, Blender | Text analysis turned into drawings, edge/contour extraction, SAM fragment library (masks and transparent crops), Blender MCP connection |

## 4. The three data catalogues

All three catalogues share one metadata schema ([docs/METADATA_SCHEMA.md](docs/METADATA_SCHEMA.md)), so that together they form one searchable, traceable multimodal archive. Collection rules are in [docs/COLLECTION_PROTOCOL.md](docs/COLLECTION_PROTOCOL.md).

### 4.1 Anatomy of Space
**Modalities:** images, architectural/scenographic drawings, 3D, text.
**Role:** the source of the architectural fragments users curate. It describes the *scenographic spatial language*: soft boundaries, freestanding objects, frames and thresholds, and their scale relative to the body. Sources come mostly from installations, performance environments, spatial interventions and stage drawings.
**Planned methods:** API-based collection, CLIP embeddings, YOLOE with scenographic vocabularies, SAM fragment extraction, edge/contour analysis, depth estimation, text analysis. 3D sources only if they exist independently; 3D made by the project is derived.

### 4.2 Choreography of Space
**Modalities:** film, human movement, **live webcam pose capture**, pose data, movement drawings, text.
**Three complementary human-movement sources:** archival film, existing motion datasets, and **live webcam sessions**. In a live session the user activates a webcam, performs, and the movement is analysed by real-time pose estimation:

Webcam → live pose estimation → time-indexed landmarks → movement descriptors → movement drawings → saved session (with consent) → optional spatial translation in Blender.

- **Controls:** Start Camera / Start Capture / Stop Capture / Save Session.
- **No raw video by default.** Each saved session gets an ID, a timestamp, model/version metadata and an analysis record.
- **Coordinates are not calibrated.** Webcam coordinates are treated as image-space or model-estimated, never as calibrated world space.
- **Human sessions stay separate** from Navigator and Explorer simulation results, but can be compared or connected later.
- **Model for the first prototype:** MediaPipe Pose Landmarker. YOLO26-pose is kept for multi-person archival film.

See [docs/COLLECTION_PROTOCOL.md §3.14](docs/COLLECTION_PROTOCOL.md) and [docs/WEBCAM_PILOT_W01.md](docs/WEBCAM_PILOT_W01.md).
**Role:** the movement vocabulary. It describes how bodies occupy, cross, pause in and respond to space.
**Planned methods:** video collection, frame-by-frame pose estimation, joint trajectories, movement drawings, movement descriptors, text annotation.

### 4.3 Acoustic Spatial Cues
**Modalities:** sound, audio analysis, spatial sound events, text.
**Role:** the acoustic layer. Sounds act as *invitations* that attract, repel or modulate the performers' movement, and they record the spatial character of places.
**Planned methods:** audio collection, audio feature analysis, audio–text embeddings, spatial sound event definitions, text annotation. *None of the workshops covers this; new tools must be researched and verified.*

### 4.4 Dataset scale requirement

- **Each catalogue must eventually hold ≥ 500 unique, traceable source records** (≥ 1,500 in total).
- **Only L1 source records count.** These are accepted, core, non-duplicate, and not reference-only.
- **These never count as sources:** media files, frames or clips, ML annotations, and generated outputs ([docs/METADATA_SCHEMA.md §0](docs/METADATA_SCHEMA.md)).
- **How the target is reached:** small, approved batches through official APIs, with licence verification before download, batch manifests, resumable downloads, duplicate detection, diversity quotas and quality-control (QC) checkpoints ([docs/COLLECTION_PROTOCOL.md §7](docs/COLLECTION_PROTOCOL.md)).
- **The nine-item pilot** is checkpoint **QC-0**.
- **Diversity objectives, not quotas:** mechanism families are diversity objectives; items may carry several families, or legitimately none or unclassified.
- **Anatomy of Space uses two routes:** official APIs, plus carefully selected website-based acquisition of contemporary scenography, installations, fabrics, membranes, stage objects, fragments, drawings and 3D. Website material is stored only where licence, permission and site terms allow. Creator, URL, evidence and original context are recorded for every item. Restricted material becomes a contextual reference with no file ([docs/COLLECTION_PROTOCOL.md §7.3](docs/COLLECTION_PROTOCOL.md)).
- **Webcam sessions are optional and complementary.** The 500 Choreography records must be reachable without them. Choreography is the highest-risk catalogue and gets a feasibility review at QC-2.

## 5. Complete design workflow

```
1. User-curated architectural fragments          (Anatomy of Space)
        ↓
2. Initial spatial composition                   (Blender)
        ↓
3. Navigator and Explorer interpret identical spatial conditions
        ↓
4. Different bodily movements                    (informed by Choreography of Space)
        ↓
5. Movement projections + spatial sound invitations   (Acoustic Spatial Cues)
        ↓
6. Movement-driven architectural transformations
        ↓
7. Comparison                                    (Navigator vs Explorer; original vs transformed)
```

The searchable multimodal archive underlies steps 1, 4 and 5.

**Live human input (parallel track):** a webcam performance can feed step 4 as a human reference movement and, through designer-approved mapping rules, step 6. For example, reach span → fragment width, bend depth → clearance height, facing direction → orientation. Human-driven and Navigator/Explorer-driven transformations are recorded separately and can be compared in step 7.

## 6. Development phases

Each phase needs explicit approval before it starts. Phases may be refined as the project develops.

| Phase | Title | Scope |
|---|---|---|
| 00 | Project Foundation | Charter, working instructions, progress log, requirements tracker |
| 01 | Dataset Research and Collection Protocol | Sources, licences, ethics, schema, folder conventions, curation criteria for all three catalogues |
| 02 | Environment Verification and Setup | Verify Python version, Blender version, Blender MCP, Ollama, GPU/CPU, checkpoint availability; then create a pinned environment |
| 03 | Anatomy of Space Catalogue | Batched collection to ≥ 500 sources (QC-1 to QC-4), embeddings, segmentation, fragments, 3D and text |
| 04 | Choreography of Space Catalogue | Film/movement collection, pose extraction, trajectories, movement drawings, text; **live webcam capture prototype (Webcam Pilot W01)** |
| 05 | Acoustic Spatial Cues Catalogue | Sound collection, audio analysis, spatial sound events, text |
| 06 | Searchable Multimodal Archive and Interface | Cross-catalogue search and fragment curation interface; webcam controls integrated into the interface |
| 07 | Initial Spatial Composition | Turning curated fragments into a Blender spatial composition |
| 08 | AI Performers — Navigator and Explorer | Personality definitions and spatial navigation/interaction in the composed space |
| 09 | Movement Projections and Spatial Sound Invitations | Visualising movement; sound events placed in space |
| 10 | Movement-Driven Architectural Transformations | Rules by which movement (simulated performers and live human sessions) transforms approved fragments in the spatial composition |
| 11 | Comparison and Evaluation | Comparing performers and spatial outcomes; reflection |
| 12 | Documentation and Submission | Final evidence, portfolio material, requirements check |

## 6a. Roadmap (revised 2026-11-23)

The pilot validated the data system one item at a time. From here, collection runs in **batches of 25–50 candidates with one contact-sheet review per batch** ([docs/BATCH_WORKFLOW_V2.md](docs/BATCH_WORKFLOW_V2.md)), and ML runs **per accepted batch** rather than after 1,500 files.

| Step | Content | Status |
|---|---|---|
| QC-0 Pilot 01 | Anatomy (Bibiena, accepted) · Choreography (Danse serpentine, pending your review) · **Acoustic pilot ASC-BAT-00001** (3 Freesound sounds) | 2 of 3 modalities done |
| Batch workflow v2 | Discovery adapters, auto-verification, contact sheet, decisions import, unattended acquisition, bulk acceptance | Proposed |
| Phase 02 (brought forward, parallel) | Verify and pin the Python 3.12 environment; CLIP, MediaPipe, YAMNet on this laptop | Proposed; needs install approval |
| AOS-BAT-00001 | 40 Anatomy candidates from ≥ 6 providers ([docs/NEXT_BATCHES_PROPOSAL.md](docs/NEXT_BATCHES_PROPOSAL.md)) | Proposed |
| Phases 03–05 | ~13–20 batches per catalogue to ≥ 500 accepted core sources each; QC-1 … QC-4 | Planned |
| Phases 06–12 | Interface, composition, performers, projections and sound, transformations, comparison, submission | Unchanged |

## 7. Technical assumptions still to verify

None of these has been confirmed yet. They are verified in Phase 02, before any installation or integration:

- Python version for ML work (3.12 and 3.15 are both on PATH; 3.15 may lack PyTorch/Ultralytics support).
- Installed Blender version (Blender MCP requires 5.1+), and registering Blender MCP with Claude Code.
- Ollama: installation status, available models, and whether it is suitable for the performers.
- Webcam: device availability, resolution and frame rate; MediaPipe Python package and Pose Landmarker model bundle compatibility with the chosen Python version; its licence (expected Apache 2.0).
- ML checkpoints (CLIP, SAM / SAM 2.1, YOLOE, pose) and the email's candidates (SAM 3, SAM 3D, YOLO26, DINOv3, MediaPipe Audio Classifier, MotionBricks): availability, gated access, size, licence, CPU/GPU performance.
- Audio and 3D tooling (not covered by the workshops).

## 7a. Draft submission milestone

The email expects the interface (R01, R02), original translation scripts (R03), an MCP connection (R04) and Ollama (R05) to be ready for the draft submission. The phase sequence in section 6 is complete, but it may be too long to finish before the draft. Once the draft date is known, a minimal end-to-end slice may be proposed: all three catalogues at small scale → search interface → one translation script → Blender MCP. Any re-sequencing of phases needs approval.

## 8. Current status

- **Phase 00 — Project Foundation:** complete.
- **Catalogue (schema rev 4):** 1 counting source, AOS-SRC-00001 (Galli Bibiena stage design), designer-approved. 0 in Choreography and Acoustic. Targets: 500 / 500 / 500. Validated with `python -m src.catalogue.validate_catalogue` (0 errors).
- **Phase 01 — Dataset Research and Collection Protocol:** protocol ([docs/COLLECTION_PROTOCOL.md](docs/COLLECTION_PROTOCOL.md)) and schema ([docs/METADATA_SCHEMA.md](docs/METADATA_SCHEMA.md)) at revision 3 (scenographic focus; separate vocabulary facets; affordances; original filenames; future experiment relations documented; 9-record Pilot Session 01), awaiting approval. No data collected.
- University requirements: recorded from Ioana's email (R01–R08). Draft submission date still to be confirmed from the timetable.
- No dependencies installed, no data downloaded, no models run.

See [docs/PROJECT_PROGRESS.md](docs/PROJECT_PROGRESS.md) for the detailed log.
