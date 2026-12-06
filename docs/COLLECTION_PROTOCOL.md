# Collection Protocol — Proposed (Revision 3)

**Phase:** 01 — Dataset Research and Collection Protocol
**Status:** PROPOSED, revision 3. Awaiting approval. No data has been collected.
**Companion document:** [METADATA_SCHEMA.md](METADATA_SCHEMA.md) (revision 3), the shared schema for sources, analyses, derived data, interpretations and affordances.

**Revision 2 changes:**
- The pilot is re-centred on **scenographic** mechanisms instead of circulation (doors, corridors, stairs).
- Sources are reconsidered towards installations, performance environments and stage drawings.
- Pilot Session 01 is reduced to **9 source records**.
- The rule separating **collected sources** from **generated (derived) outputs** is made explicit.

**Revision 3 changes** (to stay consistent with schema rev 3):
- Tags are split into **separate facets**: element type, spatial property, bodily action and acoustic invitation.
- **Designer-approved affordances** are added.
- **Original filenames are kept.**
- Relation types are renamed to `same_setup` / `same_take` / `shares_term`.
- Catalogues are **independent but connected**.

---

## 1. Purpose and principles

This protocol sets out how data is chosen, collected, recorded, analysed and reviewed for the three catalogues of THE BODY AS A SCENOGRAPHER. Each catalogue has to serve the research question:

> How can user-curated architectural fragments choreograph different artificial personalities, and how can their movement decisions transform the original spatial language into new architectural configurations?

### 1.1 Project identity

THE BODY AS A SCENOGRAPHER studies the relationship between **scenographic spatial elements, artificial performers, movement and architectural transformation**. It is not primarily a study of navigation or circulation.

Collected material should therefore come mostly from:

- architectural and scenographic installations;
- performance environments;
- spatial interventions;
- stage drawings;
- experimental bodily interactions with spatial elements.

Ordinary building documentation (plans, sections and surveys of conventional buildings) is used only when it shows a scenographic mechanism clearly. It is never chosen simply because it is easier to analyse.

### 1.2 Guiding principles

1. **Scenographic mechanism over image appeal.** An item is collected because it shows how a spatial element acts on a performing body, or how a body acts on or with a spatial element: veiling, revealing, obstructing, framing, inviting. A striking image with no readable mechanism is excluded.
2. **Each modality has a job.**
   - **image / drawing:** spatial and scenographic configuration;
   - **3D:** volume and navigable geometry;
   - **film / movement:** bodily response over time;
   - **sound:** acoustic marking, extent and invitation;
   - **text:** concepts and vocabulary.
   
   No modality is added only for decoration.
3. **Measured ≠ inferred ≠ interpreted.** Every value carries a *property kind* (see [METADATA_SCHEMA.md §3](METADATA_SCHEMA.md)):
   - **measured:** computed directly from the data;
   - **model_inferred:** predicted by an ML model;
   - **interpreted:** a designer judgement, with a rationale.
4. **Collected sources ≠ generated outputs** (see §1.5). Only independently existing or recorded material is a *source*. Everything this project produces is a *derived item* linked to its parents.
5. **Raw sources are never modified.** They are stored once, checksummed (SHA-256) and treated as read-only.
6. **Searchable and traceable.** Every item, analysis and derived file has a stable ID and can be traced back to its raw source, the process that made it, and that process's parameters.
7. **ML outputs are propositions, not facts.**
   - CLIP, YOLO, SAM and audio-classifier outputs enter as `model_inferred` and `unverified`, and are reviewed by a person before being used as labels.
   - YOLO's COCO categories are an **audit** of what a general model cannot see.
   - CLIP similarity ranks search results; it is never a label.
   - Prompts, checkpoints and thresholds are always recorded.
8. **Small before large.** Pilot Session 01 has 9 source records. Every later scaling step needs approval, after the previous set has been reviewed.
9. **Evidence-led links.** Cross-catalogue relationships are recorded only where the evidence supports them. A source is not forced into a three-way match.

### 1.3 Three scenographic mechanism families (pilot focus)

| Family | Spatial elements | Bodily relationships |
|---|---|---|
| **A. Boundary & Permeability** | Curtains, fabric, translucent partitions, screens, suspended surfaces | Crossing, slowing, bending, concealing, revealing, passing beneath |
| **B. Obstacle & Negotiation** | Chairs, stage objects, freestanding volumes, architectural obstacles | Circling, approaching, avoiding, pausing, redirecting |
| **C. Threshold & Invitation** | Frames, openings, passages, light-defined thresholds, acoustically marked destinations | Entering, hesitating, orienting, exploring |

These families are where the Navigator and Explorer are expected to differ most:

- A Navigator may treat a curtain as a boundary to go around, a chair as an obstacle to avoid, and a sound as an orientation point.
- An Explorer may pass beneath the curtain, circle the chair, and follow the sound into the unknown.

Stairs, ramps and level changes remain in the wider research vocabulary ([METADATA_SCHEMA.md §6](METADATA_SCHEMA.md)), but they do not define the pilot.

### 1.4 Shared vocabulary

The catalogues stay **independent**: each has its own source collection, and no source belongs to two catalogues. They are **connected** only through a shared controlled vocabulary and explicit, evidence-based relations ([METADATA_SCHEMA.md §2b](METADATA_SCHEMA.md)).

The vocabulary has **separate facets**, which are never mixed in one field:

| Facet | Question it answers | Examples |
|---|---|---|
| `element_type` | What is the element? | curtain, screen, frame, object, membrane, panel |
| `spatial_property` | What does it do to space? | permeability, enclosure, visibility, clearance, suspension |
| `bodily_action` | What does a body do? | cross, circle, approach, bend, pause, redirect, investigate |
| `acoustic_invitation` | What does a sound invite? | orient, attract, reveal, invite_exploration |

The **mechanism families** (§1.3) are the organising lens that groups terms across facets. General architectural terms (axis, route, junction, level_change…) are kept as an optional facet. Full lists: [METADATA_SCHEMA.md §6](METADATA_SCHEMA.md).

### 1.4a Affordances: designer-approved behaviour

Anatomy fragments can carry **affordances**: how an element is allowed to behave towards a body in later compositions. Can the body pass through it, or underneath it? Does it obstruct movement? Does it conceal or filter visibility? Does it invite pausing or circling?

These are **design interpretations or simulation parameters, not facts read from an image**. A rule or model may *propose* an affordance; only the designer *approves* it, with a rationale. Old decisions are kept, never overwritten ([METADATA_SCHEMA.md §5.6](METADATA_SCHEMA.md)).

### 1.4b Filenames

Raw files keep their **original filename**, stored inside a folder named by their stable ID. They are renamed only when a name cannot be stored, and the reason is recorded. IDs and checksums, not filenames, identify items ([METADATA_SCHEMA.md §8](METADATA_SCHEMA.md)).

### 1.5 Source versus derived: the rule

| Is it… | Then it is a… | Examples |
|---|---|---|
| Material that exists independently of this project, retrieved from an archive, museum, library or publisher | **source** (`source_origin = external`) | A historic stage drawing; an archival dance film; an impulse response from a library |
| A recording of a real event or space made by us (camera, microphone, photograph) | **source** (`source_origin = own_recording`) | A film of a performer passing beneath a hanging fabric; a sound recording through a curtain |
| An original design work made independently, by hand or in software, *not* computed from a catalogue item | **source** (`source_origin = own_original_work`) | A hand drawing of a scenographic idea, made as research material |
| Anything computed, traced, modelled, generated or edited **from** one or more catalogue items | **derived item** | A Blender mesh built from a selected photograph; a SAM mask; a line drawing from contours; a motion path from pose data; a generated sound; a clip cut from a longer film |

Consequences:
- A 3D model built from a photograph is **always** a derived item. It is never listed as a collected 3D source.
- A **3D source** in Anatomy of Space must exist independently, for example a published scan or model of an installation or stage set.
- A manual tracing of a source image is derived (`process_type = manual_translation`).
- In the interface, derived items are visibly marked as *generated by this project* and link to their parents.

---

## 2. Catalogue 1 — Anatomy of Space

**Modalities:** image (photograph, painting, print), architectural/scenographic drawing, 3D, text.

### 2.1 Research question
*Which scenographic spatial elements (soft boundaries, freestanding objects, frames and thresholds) can be isolated as fragments that carry implicit instructions for a performing body, and how can they be recombined into a spatial composition that artificial performers can inhabit?*

### 2.2 Architectural and scenographic relevance
This catalogue supplies the **user-curated architectural fragments** (workflow step 1) and the material for the **initial spatial composition** (step 2).

- **Stage and scenographic drawings** show how spatial elements were *designed for performing bodies*: placement, scale relative to the figure, framing, sightlines.
- **Photographs of installations and performance environments** show how these elements appear and behave: translucency, softness, light.
- **3D** (only when independently available) gives geometry.
- **Text** gives the scenographic concepts and vocabulary.

### 2.3 Source material to collect
| Type | What to look for |
|---|---|
| Stage / scenographic drawings | Set designs, spatial studies for movement, designs with framed openings, freestanding volumes, drapery |
| Photographs of installations and performance environments | Fabric and translucent partitions; freestanding stage objects; framed or light-defined thresholds; with a body present or a clear human scale |
| Spatial intervention documentation | Temporary installations that change how a space is occupied |
| Paintings / prints | Theatrical scenes and interiors in which curtains, frames or objects structure the space |
| 3D (independent only) | Published scans or models of stage sets, installations or scenographic objects |
| Text | Short passages on scenography, rhythmic space, the body in space, veiling and thresholds |

### 2.4 Recommended sources
Licences must be **re-verified at collection time**. The notes below are working assumptions.

| Source | URL | Access | Licence (to verify) | Relevance |
|---|---|---|---|---|
| The Met Collection API | https://metmuseum.github.io/ | REST API, no key | CC0 where `isPublicDomain` | Historic stage designs (e.g. the Galli-Bibiena family), theatrical prints |
| Art Institute of Chicago API | https://api.artic.edu/docs/ | REST + IIIF, no key | CC0 where `is_public_domain` | Stage designs, architectural drawings, photographs |
| V&A Collections API (Theatre & Performance) | https://developers.vam.ac.uk/ | REST API, no key | V&A image terms, likely non-commercial use: verify → probably *restricted* | Large theatre-design collection: set designs, models, performance photographs |
| Swiss Archive of the Performing Arts (SAPA) | https://www.sapa.swiss/ | Online catalogue | Per item: verify | Adolphe Appia collection (rhythmic spaces) |
| Wikimedia Commons | https://commons.wikimedia.org/w/api.php | MediaWiki API, no key | Per file | Public-domain scenography (Appia, Schlemmer diagrams), historic installation photographs |
| Europeana | https://pro.europeana.eu/page/apis | Free API key | Per item | European theatre and exhibition collections |
| Smithsonian 3D / Open Access | https://3d.si.edu/ · https://www.si.edu/openaccess | Web / API key | CC0 subset | Independent 3D objects (e.g. chairs, furniture) for the obstacle family |
| Project Gutenberg / Wikisource | https://www.gutenberg.org/ · https://wikisource.org/ | Web | Public domain (check UK status) | Historic writing on stage and space |
| Own material | — | Own photographs, own original drawings | Own work | Photographs of installations visited; original scenographic studies |

**Contemporary installations and scenography** (e.g. textile architecture, recent stage designs) are usually under copyright. They may be recorded as **reference-only** entries: metadata, citation and link, with **no file stored and no ML analysis** (see [METADATA_SCHEMA.md](METADATA_SCHEMA.md), `licence_class = reference_only`).

**Copyrighted theory** (e.g. Tschumi, Laban, Bachelard): only short excerpts with full citation, for non-commercial research. *To confirm with the tutor.*

### 2.5 Licensing and provenance requirements
- **Open** (file stored, fully usable): CC0, public domain with a stated basis, CC BY, CC BY-SA, own work.
- **Restricted** (file stored, internal use only, flagged): CC BY-NC, museum non-commercial terms (e.g. V&A, if confirmed), short copyrighted text excerpts.
- **Reference-only** (no file stored): copyrighted contemporary works. Metadata and link only.
- **Rejected:** unknown licence, watermarked images, scraped commercial sites, pirated material.
- **Recorded for every item:** source URL, query, retrieval date, licence and licence URL, attribution, rights holder, SHA-256 (if a file is stored), `source_origin`.

### 2.6 Inclusion criteria
- Shows at least one mechanism from families A–C clearly enough to name and point to.
- The relationship to a body can be read, either through a figure present or through a clear human scale.
- Drawings: the drawing type is identifiable (set design, plan, section, perspective, diagram).
- Images: short side ≥ 1000 px (lower only with a justification, e.g. a rare historic item).
- 3D: exists independently of this project; can be imported into Blender (OBJ/GLB/FBX/PLY).

### 2.7 Exclusion criteria
- Visually attractive but no readable scenographic mechanism.
- Ordinary building documentation without a scenographic mechanism.
- AI-generated or project-generated material presented as a source (see §1.5).
- Cropped, collaged, watermarked or unattributed images.
- Near-duplicates: keep the best version; record the others as rejected candidates.

### 2.8 Pilot size
**Pilot Session 01: 3 sources** (see §5), at least one a scenographic/architectural drawing. Later sizes will be decided after the pilot review.

### 2.9 Mandatory metadata (in addition to the shared fields)
`representation_type` (photograph / painting / print / set_design / plan / section / perspective / diagram / 3d_model / text) · `work_or_production` (installation, production or building) · `designer_or_author` · `location` · `period` · `body_present` (yes/no/implied scale) · `scale_known` (yes/no/estimated) · `primary_mechanism_family` (interpreted) · facet tags as separate interpreted properties: `element_type`, `spatial_property`, and optionally `bodily_action` (implied by the design) · `fragment_candidates` (interpreted short notes) · **proposed affordances** (`affordances.csv`, status `proposed` until you approve them).

### 2.10 ML models and expected analyses
All are candidates, to be verified in Phase 02. **Not installed or run yet.**

| Model | Analysis | Property kind | Notes |
|---|---|---|---|
| CLIP ViT-B/32 (or larger) | Image/text embeddings for word search and neighbours | model_inferred | Ranking only |
| DINOv3 | Form/structure embeddings to compare fragments | model_inferred | Gated licence: verify |
| SAM 3 / SAM 2.1 | Masks of curtains, objects and frames → fragments | model_inferred | Every mask reviewed |
| YOLOE (open vocabulary) | Named elements: `curtain`, `fabric`, `screen`, `chair`, `frame`, `opening`, `person` | model_inferred | Prompts recorded; all detections verified |
| YOLO26 (COCO) | Audit of what a general vocabulary detects or misses | model_inferred | Failures recorded as findings |
| Monocular depth (e.g. Depth Anything V2) | Relative depth: how far a boundary or object stands from the viewer | model_inferred | Candidate |
| SAM 3D Objects | 2D fragment → 3D (**output is derived**) | model_inferred | Likely GPU: verify |
| OpenCV | Edges, contours; translucency estimate (local contrast behind a surface) | measured | Parameters recorded |
| Text frequency / vocabulary match | Mechanism terms in texts | measured | |

### 2.11 Proposed original translation scripts
All outputs are **derived items**.

| Script | Translation | Description |
|---|---|---|
| `fragment_extractor.py` | image → fragment | Reviewed mask → transparent fragment (`is_fragment = true`) with a parent link; inherits the source's facet tags as suggestions; affordances are then proposed for designer approval |
| `drawing_machine.py` | image / fragment → scenographic notation drawing (SVG) | Contours → normalised polylines, with marks for boundaries (dashed = permeable), obstacles (solid mass) and thresholds (gap and arrow). A notation of the mechanism, not a filter |
| `fragment_to_volume.py` | fragment / drawing → 3D (derived) | Extrudes, lofts or (for fabric) drapes normalised contours into a simple mesh for Blender |
| `text_to_spatial_notation.py` | text → drawing | Maps the mechanism vocabulary in a passage onto notation marks |

### 2.12 Expected outputs
Raw files; embeddings; masks; fragments; detections; depth maps; SVG notations; derived meshes; schema entries.

### 2.13 Use in the interface and design experiments
- **Interface:** word search ("translucent curtain", "chair on stage") over embeddings, metadata and facet tags; filter by mechanism family, element type or approved affordance; fragment curation; provenance view showing which items are *collected* and which are *generated*.
- **Design experiments:**
  - Curated fragments, together with their derived meshes, form the **initial spatial composition** in Blender via MCP (Phase 07).
  - **Approved affordances** (pass beneath, obstructs, invites circling…) define how each placed element behaves towards the performers (Phase 08). Facet tags help with search and curation.
  - The original sources are the reference for comparing **transformations** (Phase 11).

---

## 3. Catalogue 2 — Choreography of Space

**Modalities:** film, motion capture, **live webcam pose capture**, pose data, movement drawings, text.

**Three complementary source types:**
1. **Archival film:** historic bodies with fabric, objects and frames.
2. **Existing motion datasets:** clean 3D motion, e.g. CMU mocap.
3. **Live webcam sessions:** the designer or consenting performers moving in front of a camera, analysed in real time (§3.14).

None replaces the others. Each is labelled by `source_origin`, so the three can be compared.

### 3.1 Research question
*How do performing bodies negotiate soft boundaries, obstacles and thresholds, and which measurable movement qualities (speed, pause, bending, redirection, orbiting) can distinguish orientation-led from curiosity-led behaviour?*

### 3.2 Choreographic relevance
This catalogue provides the **movement vocabulary** (workflow step 4): real bodies passing beneath fabric, circling an object, hesitating at a frame. Its measured descriptors become the reference behaviours that give the Navigator and Explorer *different bodily movements* in the same spatial conditions.

### 3.3 Source material to collect
| Type | What to look for |
|---|---|
| Archival dance and performance film | Bodies working with fabric, objects or framed spaces (e.g. early serpentine dance) |
| Documentation of experimental bodily interactions | Performers or visitors interacting with installations |
| Own recordings | Short, consented recordings of a performer with a curtain, a chair, a frame or a sound destination, in a small **pilot test set-up** (§5.2) |
| Motion capture | Walking, turning, avoiding, pausing (secondary for the pilot) |
| Movement drawings | Historic or own notations of trajectories and floor patterns |
| Text | Short passages on movement, scenography and notation |

### 3.4 Recommended sources (licences to verify)
| Source | URL | Access | Licence (to verify) | Relevance |
|---|---|---|---|---|
| **Own recordings** | — | Phone on a tripod | Own work + **signed consent** | Exact control of mechanism, viewpoint and action. **Primary** |
| **Live webcam sessions** | — | Local capture app (§3.14) | Own work + consent; **no raw video by default** | Real-time performance with spatial props; landmarks and drawings saved only with consent |
| Library of Congress — early motion pictures | https://www.loc.gov/film-and-videos/ | Web download | Many pre-1928 films public domain: verify per item | Early dance films with fabric (e.g. Edison's *Annabelle Serpentine Dance*, 1895) |
| Wikimedia Commons (video) | https://commons.wikimedia.org/ | MediaWiki API | Per file | Public-domain early dance films (e.g. Lumière *Danse serpentine*); CC clips |
| Internet Archive | https://archive.org/ | Web / API | Per item | Archival performance film |
| CMU Graphics Lab Motion Capture Database | http://mocap.cs.cmu.edu/ | Web download | Stated as free to use: verify | Walking, turning, avoiding (secondary) |
| AIST++ Dance Motion Dataset | https://google.github.io/aistplusplus_dataset/ | Download | Annotations CC BY 4.0; videos under AIST terms: verify | Dance pose sequences (secondary) |

**Not used:** downloading from YouTube, Instagram or TikTok. These can be cited as references only.

### 3.5 Licensing, provenance and ethics
- Same licence classes as §2.5.
- **People:** signed consent for own recordings (purpose, storage, whether faces may be shown). No footage of identifiable private individuals without consent. If consent covers analysis only, store pose data and blurred previews.
- Additionally record: camera position/height, static or moving camera, fps, resolution, and the set-up used (`setup_ref`). A clip cut from a longer film is a derived `clip_excerpt`; the full film is the source.

### 3.6 Inclusion criteria
- A full body is visible for most of the clip, together with the spatial element it engages.
- Clip (or excerpt) of 5–60 s, focused on one relationship from families A–C.
- Static or slowly moving camera.

### 3.7 Exclusion criteria
- Movement with no visible spatial element, except deliberately labelled "control" clips (later, not in the pilot).
- Fast cuts, heavy camera motion, bodies mostly hidden. One exception: bodies hidden *by the boundary itself* are the point of family A, and are recorded as such.
- Footage without a verifiable licence or consent.

### 3.8 Pilot size
**Pilot Session 01: 3 sources** (see §5).

### 3.9 Mandatory metadata (additional)
`clip_start_s` / `clip_end_s` · `fps` · `resolution` · `camera` (static/handheld/moving) · `camera_height_m` · `num_bodies` · `spatial_element` (curtain / chair / frame / …) · `setup_ref` (own recordings) · `consent_ref` · `faces_visible` (yes/no/blurred) · `primary_mechanism_family` (interpreted) · facet tags as separate interpreted properties: `bodily_action` (with time ranges), `element_type` and `spatial_property` of the element engaged.

### 3.10 ML models and expected analyses
| Model | Analysis | Property kind | Notes |
|---|---|---|---|
| YOLO26-pose | 17 keypoints per person per frame (2D) | model_inferred | Joints hidden by fabric get low confidence: flagged, never silently filled |
| MediaPipe Pose Landmarker | 33 landmarks + approximate 3D world coordinates | model_inferred | Candidate |
| SAM 3 (video) | Masks of body and element over time; measures how much of the body is concealed | model_inferred | Candidate; useful for family A |
| CLIP on keyframes | Word search of film content | model_inferred | Ranking only |
| OpenCV optical flow | Motion energy; camera-motion check; fabric movement | measured | |
| Descriptor computation (own code) | Speed, pause duration, bending (head height drop), redirection angle, orbit (angular travel around an object), approach distance | measured *from* model_inferred joints | The pose run is recorded as the parent |

Qualities such as "hesitant", "curious" or "ceremonial" are **interpreted**, with reference to the measured descriptors.

### 3.11 Proposed original translation scripts
All outputs are **derived items**.

| Script | Translation | Description |
|---|---|---|
| `pose_extractor.py` | film → pose data | Pose model run; keypoints with confidence; frame-time mapping |
| `movement_descriptors.py` | pose data → descriptors | Speed, pauses, bending, redirection, orbiting, concealment ratio |
| `motion_to_drawing.py` | pose data (film, mocap or webcam session) → movement drawing (SVG/PNG) + path (JSON) | Trajectories of pelvis, head, hands and feet. Line weight = speed; circles = pauses; dotted segments = body concealed or low visibility. Paths are exported for Blender in their recorded coordinate space (not assumed metres). See §3.14 |
| `movement_to_notation.py` | descriptors → text score | Readable, searchable movement score (e.g. "approach 2.1 s → pause 0.8 s at fabric → bend 35 cm → pass beneath"), also readable by the local agents |

### 3.12 Expected outputs
Raw clips; pose CSVs; overlay previews; descriptor tables; SVG movement drawings; 3D path JSON; text scores; schema entries.

### 3.13 Use in the interface and design experiments
- **Interface:** search "passing beneath fabric" or "circling a chair" across scores, tags and keyframes; play a clip next to its movement drawing.
- **Design experiments:**
  - Descriptors define the **behavioural ranges** of the Navigator and Explorer (Phase 08).
  - Paths become **movement projections** (Phase 09).
  - Path geometry drives **transformation rules** (Phase 10).

### 3.14 Live webcam motion capture

**Workflow**
```
Start Camera → live skeletal overlay (nothing stored)
   → Start Capture → time-indexed landmarks buffered in memory
   → Stop Capture → review: replay skeleton, trajectories, descriptors
   → Save Session (consent confirmed) → session record + landmarks + descriptors + drawing
                                       → (optional, later) spatial translation in Blender
   or Discard → nothing is written
```

**Controls (explicit, in this order):** `Start Camera` · `Start Capture` · `Stop Capture` · `Save Session` · `Discard`. A visible indicator shows when the camera is on and when capture is recording.

**Privacy and consent**
- **No raw video is saved by default.** Only landmarks and derived movement data are saved, and only after Save Session is confirmed together with a consent statement.
- Saving video needs a separate, explicit opt-in. It is not part of the first prototype.
- Performers are identified by a pseudonymous code (`P01`). Their identity and consent forms go in the private consent register.
- Previews and overlays are shown on screen only. Nothing leaves the computer; all processing is local.

**Model choice for the first prototype: MediaPipe Pose Landmarker** (to be verified and installed only in Phase 02 / on approval)

| | MediaPipe Pose Landmarker | YOLO26-pose (Ultralytics) |
|---|---|---|
| Landmarks | **33** body landmarks (incl. hands and feet points) | 17 COCO keypoints |
| Output | Normalised image x, y (+ relative z) **and** model-estimated "world" landmarks in metres, origin at the hip midpoint; visibility and presence per point; optional segmentation mask | 2D pixel or normalised x, y + confidence |
| Live mode | Built-in `LIVE_STREAM` running mode (asynchronous, drops frames when busy) | Frame loop with OpenCV |
| People | `num_poses` (default 1) | Multi-person by design |
| Compute | Designed for on-device real-time CPU use | Needs PyTorch; nano model ≈ 40 ms/frame on CPU (ONNX benchmark) |
| Licence | Apache 2.0 (MediaPipe project; to confirm in Phase 02) | **AGPL-3.0** or paid Enterprise licence; AGPL requires releasing the full project's source if distributed or deployed |
| Python | Official guide lists Python 3.9–3.14 (to verify against the installed version) | Follows PyTorch support |

**Recommendation:** use MediaPipe Pose Landmarker (*full* model to start; *lite* if the laptop is slow) for the **live webcam prototype**. It is single-performer, CPU-friendly, has a native live mode, gives richer body landmarks and a relative 3D estimate, and has a permissive licence.

Keep **YOLO26-pose** for **archival films with several bodies**, where multi-person detection matters. Both outputs are mapped to a shared joint subset (the 17 COCO joints) so descriptors can be compared across sources.

**Coordinates are not calibrated.** Landmarks are stored in `image_normalised` and `model_world_estimate` spaces. Descriptors are computed in `body_relative` units (e.g. torso lengths) where possible. No value is reported in real metres unless a calibration procedure is approved later ([METADATA_SCHEMA.md §3a](METADATA_SCHEMA.md)).

**Derived movement measurements (first set).** These are computed from **model-inferred keypoints**, so they are derived measurements, not physical ground truth (`measurement_basis = derived_from_model_inferred`). Every set also records **tracking quality**: frames without a detected person, the longest tracking gap, and per-joint visibility. Values affected by occlusion, such as the orbit angle around a chair (a single webcam will lose the body behind or beside the object), are reported with their observed coverage and an `uncertain` flag. The first set: session duration; frames processed and dropped; pelvis path length; speed and acceleration (`torso_len/s`); pause count and durations (speed below a threshold); direction changes (angle); bend depth (head-height drop ÷ torso length); reach span (wrist distance ÷ shoulder width); body extension (convex-hull area of joints, normalised); orbit angle around a marked point (if a prop position is marked on screen).

**Original translation: `motion_to_drawing.py`** (our own script). It converts saved landmarks into SVG/PNG drawings:
- **Trajectory lines:** pelvis, head, hands and feet, with line weight = speed.
- **Pauses** as filled circles sized by duration.
- **Bends** as vertical ticks.
- **Concealment or low visibility** as dotted segments.
- Optional **time-slice skeleton "chronophotograph"** drawings.

It uses fixed seeds and parameters recorded in `processes.csv`. Drawings are derived items.

**Separation from simulated performers:** webcam sessions are *human* Choreography sources. Navigator and Explorer outputs are simulation records ([METADATA_SCHEMA.md §2c](METADATA_SCHEMA.md)). Comparison is possible through relations and comparisons only.

**Influence on fragments (later phases):** saved descriptors may drive approved fragments' width, clearance height, orientation or position through designer-approved mapping rules ([METADATA_SCHEMA.md §9a](METADATA_SCHEMA.md)). Not in the first prototype.

---

## 4. Catalogue 3 — Acoustic Spatial Cues

**Modalities:** sound (own recordings, impulse responses, sound events), audio features, spatial data, text.

### 4.1 Research question
*How can sound mark a destination, reveal what a boundary hides, and act as an invitation that draws, slows or redirects a performing body?*

### 4.2 Scenographic relevance
Sound acts on the body without being seen:

- A sound behind a curtain reveals space that the fabric conceals.
- A sound at a frame marks a destination.
- The acoustic character of a performance space describes its extent.

This catalogue supplies **spatial sound invitations** (workflow step 5), which the Navigator and Explorer can treat differently: as an orientation point, or as a lure.

### 4.3 Source material to collect
| Type | What to look for |
|---|---|
| Own recordings in the pilot set-up | A sound destination heard from the performer's position; a sound heard through and without a fabric boundary |
| Impulse responses | Acoustic signatures of performance spaces (theatres, halls, studios) |
| Scenographic sound events | Fabric movement, chairs moved on a stage, footsteps approaching, cue sounds (bell, chime) |
| Text | Short passages on acoustic space, listening and sound in scenography |

### 4.4 Recommended sources (licences to verify)
| Source | URL | Access | Licence (to verify) | Relevance |
|---|---|---|---|---|
| **Own recordings** | — | Phone or recorder | Own work | Recorded in the same set-up as the Choreography clips, with exact spatial metadata. **Primary** |
| OpenAIR — Open Acoustic Impulse Response Library | https://www.openair.hosted.york.ac.uk/ | Web download | Per item: verify | Impulse responses of real spaces, including performance and assembly spaces |
| Freesound | https://freesound.org/ · API: https://freesound.org/docs/api/ | Account (+ API key for the API) | Per sound: CC0 / CC BY / CC BY-NC | Fabric, curtain, chair and stage sounds |
| BBC Sound Effects (RemArc) | https://sound-effects.bbcrewind.co.uk/ | Web | RemArc: personal/educational/research. Verify → *restricted* | Theatre ambiences, archival effects |

### 4.5 Licensing, provenance and ethics
- Same licence classes as §2.5.
- Avoid intelligible private speech. If it is captured incidentally, exclude it or make it unintelligible in derived versions (the raw file stays private).
- Additionally record: device, microphone position relative to the spatial element, channel format, sample rate, bit depth, and `setup_ref`.

### 4.6 Inclusion criteria
- Clearly linked to a spatial condition: a sound *of* a space, *through* or *of* a scenographic element, or *used as* an invitation.
- Known space or set-up; known channel format; ≥ 44.1 kHz; little clipping.

### 4.7 Exclusion criteria
- Music or sound design with no spatial reference.
- Heavily processed sounds, unless labelled as derived or as a control.
- Unknown licence or identifiable private speech.

### 4.8 Pilot size
**Pilot Session 01: 3 sources** (see §5).

### 4.9 Mandatory metadata (additional)
`sound_type` (own_recording / impulse_response / sound_event) · `space_or_setup` · `setup_ref` · `channels` · `sample_rate_hz` · `bit_depth` · `duration_s` · `device` · `mic_position` (relative to the element) · `speech_present` · `primary_mechanism_family` (interpreted) · facet tags as separate interpreted properties: `acoustic_invitation`, plus `element_type` / `spatial_property` where a scenographic element shapes the sound.

### 4.10 ML models and expected analyses
| Model / method | Analysis | Property kind | Notes |
|---|---|---|---|
| MediaPipe Audio Classifier (YAMNet) | Sound-class labels over time | model_inferred | General classes; reviewed like YOLO |
| CLAP (audio–text) | Word search of sounds | model_inferred | Candidate |
| Audio features (e.g. librosa) | RMS loudness, spectral centroid, onsets | measured | Library to verify |
| Fabric attenuation (own code) | Loudness and spectral difference *with* and *without* the boundary → the curtain's acoustic permeability | measured | Key measurement for family A |
| RT60 from impulse responses | Decay time of a performance space | measured | |
| Stereo level difference | Approximate direction of a sound destination | measured | Stereo recordings only |

### 4.11 Proposed original translation scripts
All outputs are **derived items**.

| Script | Translation | Description |
|---|---|---|
| `audio_analyser.py` | sound → features + labels | Features, attenuation, RT60, classification; properties tagged with their kinds |
| `sound_to_spatial_field.py` | sound → spatial invitation field (JSON grid) | Loudness, direction and attenuation → an attraction field that can be placed in the Blender composition and read by the performers |
| `sound_to_drawing.py` | sound → acoustic notation (SVG) | Onsets, decay and the attenuation "shadow" behind a boundary → notation comparable with movement drawings |
| `movement_to_sound.py` *(Phase 09)* | movement → sound | Generated sound invitation or sonification from movement descriptors (the **sound generator** in R03) |

### 4.12 Expected outputs
Raw audio; feature tables; label timelines; attenuation and RT60 values; spectrogram previews; invitation fields; SVG notations; generated sounds (later); schema entries.

### 4.13 Use in the interface and design experiments
- **Interface:** search "sound behind curtain" or "bell at threshold"; playback beside the waveform and notation; filter by mechanism family and acoustic invitation.
- **Design experiments:**
  - Invitation fields become **spatial sound invitations** in the composition (Phase 09).
  - The Navigator and Explorer respond to them differently (Phase 08).

---

## 5. Pilot Session 01 — Minimum Proof of the Collection Workflow (proposed)

**Goal:** prove the workflow with **9 source records**, 3 per catalogue. This is a test, not the final dataset.

The pilot tests:
1. source relevance;
2. licensing and provenance;
3. stable IDs;
4. the metadata schema;
5. manual curation;
6. cross-catalogue relationships;
7. readiness for appropriate ML analysis.

**No ML is run.** Each record only notes which analyses it is *ready for*.

### 5.1 The nine recommended source records
IDs are assigned on registration. The specific items are **candidates**: each must pass licence verification, otherwise the listed fallback is used.

| # | Catalogue | Family | Source category | Recommended candidate | Origin | Where to obtain |
|---|---|---|---|---|---|---|
| 1 | Anatomy | **B. Obstacle & Negotiation** | Scenographic **drawing**: freestanding volumes designed for moving bodies | Adolphe Appia, *Rhythmic Spaces* (*Espaces rythmiques*), c. 1909–10. Appia died in 1928, so public domain in the UK/EU | external | Wikimedia Commons; Swiss Archive of the Performing Arts (SAPA) |
| 2 | Anatomy | **C. Threshold & Invitation** | Historic **stage design drawing**: framed openings and receding thresholds | A Galli-Bibiena family stage design (18th century) | external | Met Collection API (CC0 if `isPublicDomain`); fallback: Art Institute of Chicago API |
| 3 | Anatomy | **A. Boundary & Permeability** | Photograph of a **fabric / translucent spatial installation** | Mies van der Rohe & Lilly Reich, *Café Samt & Seide*, Berlin 1927 (velvet and silk curtains as spatial partitions). *Copyright status of the photograph to verify* | external | Wikimedia Commons / Europeana; **fallback:** own photograph of a fabric or translucent partition installation (own_recording) |
| 4 | Choreography | **A. Boundary & Permeability** | Archival **dance film** in which fabric acts as a moving, concealing–revealing boundary | Edison, *Annabelle Serpentine Dance* (1895), or Lumière, *Danse serpentine* (1897) | external | Library of Congress; Wikimedia Commons |
| 5 | Choreography | **B. Obstacle & Negotiation** | Own recording: performer **approaching, circling, avoiding and pausing** at a chair or freestanding volume | Pilot set-up, scene B | own_recording | Your recording (static camera; side and/or high view) |
| 6 | Choreography | **C. + A.** Threshold & Invitation through a boundary | Own recording: performer **hesitating, bending and passing beneath** a hanging fabric in a frame, towards a sound destination | Pilot set-up, scene C | own_recording | Your recording; filmed **at the same time** as #7 |
| 7 | Acoustic | **C. Threshold & Invitation** | Own recording of an **acoustically marked destination** heard from the performer's starting point | A sustained cue (bell, chime or speaker tone) placed beyond the frame | own_recording | Your recording; same take as #6 |
| 8 | Acoustic | **A. Boundary & Permeability** | Own recording of the **same sound with and without the fabric** between source and microphone | One continuous recording: the microphone moves from in front of the fabric to behind it, or two takes marked in a single file | own_recording | Your recording in the pilot set-up |
| 9 | Acoustic | Spatial context (no forced family) | **Impulse response of a performance or assembly space** | A theatre, hall or studio item from OpenAIR (specific item to be chosen after its licence is checked) | external | OpenAIR library |

### 5.2 Pilot test set-up (for #5–#8)
A small scenographic rig in a studio or room, with the camera on a tripod:

- **Scene B:** one chair or box standing free in the floor area.
- **Scene C/A:** a light frame or doorway with a hanging fabric (sheet, curtain or tulle), and a sound source placed 2–3 m beyond it.
- Write down the rig's dimensions, materials and positions (a sketch with measurements). This becomes the `setup_ref` record. It is documentation of the set-up, not a separate source.
- Consent form for any performer other than yourself.

### 5.3 Why this combination
- **3 external + 6 own sources**, covering 3 drawings or photographs, 1 archival film, 1 impulse response and 5 own recordings. This tests both external provenance (public domain, CC0, per-item licences) and own-recording provenance (consent, set-up metadata).
- **At least one drawing:** #1 and #2 are drawings.
- **Each family appears in at least two catalogues:**
  - A: #3, #4, #6, #8
  - B: #1, #5
  - C: #2, #6, #7
- **Cross-catalogue links are expected only where evidence supports them:**
  - #6 ↔ #7: `same_take` (**measured**: same set-up, synchronised).
  - #6 ↔ #8 and #5 ↔ #6: `same_setup` (**measured**: same set-up).
  - #3 ↔ #4 ↔ #8: `shares_term` e.g. `element_type:curtain` / `spatial_property:permeability` (**interpreted**).
  - #1 ↔ #5: `shares_term` e.g. `spatial_property:obstruction` (**interpreted**).
  - #2 ↔ #6 ↔ #7: `shares_term` e.g. `element_type:frame` (**interpreted**).
  - #9 may stay **unlinked**. That is an acceptable result and is recorded as such.
- **ML readiness:**
  - #1–#3: CLIP, SAM, YOLOE (`curtain`, `chair`, `frame`), YOLO audit, depth.
  - #4–#6: pose and SAM video. #4 also tests pose failure on fabric-hidden bodies.
  - #7–#9: audio features, YAMNet, attenuation (#8), RT60 (#9).

### 5.4 Steps (each needs approval where stated)
1. **Verify terms.** Read the licence and terms page for each external candidate (#1–#4, #9); record the outcome. If a candidate fails, switch to its fallback. *(Reading only.)*
2. **Create the folder structure** from [METADATA_SCHEMA.md §7](METADATA_SCHEMA.md). *(Approval needed.)*
3. **Log candidates.** For each of the 9 slots, record 2–3 candidates and the reason the chosen one was preferred, in `candidates.csv`.
4. **Retrieve the external items** (#1–#4, #9) by manual download. *(Approval needed; no acquisition scripts.)*
5. **Your recordings** (#5–#8): about an hour in the pilot set-up, plus the set-up sketch and any consent form.
6. **Register.** Stable IDs, SHA-256, `sources.csv` entries, measured file properties (dimensions, duration, fps, sample rate, channels).
7. **Manual curation.** Primary mechanism family, plus facet tags (element type, spatial property, bodily action, acoustic invitation) recorded as separate `interpreted` properties with rationales. For the three Anatomy sources, **propose affordances** (status `proposed`), which you then approve, reject or revise. This tests the affordance workflow before any fragments exist. Original filenames are recorded.
8. **Relations.** Record only the links in §5.3 that the evidence supports.
9. **ML-readiness note** per record: the planned analyses, and anything blocking them (resolution, occlusion, channels).
10. **Report** on the seven test criteria, with schema changes recommended before Phase 02.

---

## 6. Review and verification procedure (all catalogues)

1. **Every pilot item is reviewed by hand** (100%).
2. **ML outputs** enter as `unverified`. Reviewers set them to `accepted`, `corrected` (with the correction stored separately) or `rejected`. Only accepted or corrected values are used as labels or in design experiments.
3. **Model failure is data.** Systematic misses (e.g. YOLO calling a draped fabric a "bed", or pose failing behind a curtain) are recorded in a findings log.
4. **Parameters recorded.** Thresholds, prompts and parameters are stored with each process run.
5. **Scaling rule.** A catalogue grows beyond the pilot only after the pilot review is approved.

---

## 7. Dataset scale requirement and acquisition strategy (≥ 500 sources per catalogue)

### 7.1 The requirement and what counts

Each catalogue must eventually hold **≥ 500 unique, traceable source records** (≥ 1,500 in total). Only **L1 source records** count ([METADATA_SCHEMA.md §0.1](METADATA_SCHEMA.md)). A record counts when it is:
- accepted (`review_status = accepted`);
- `research_role = core`;
- not `reference_only`;
- not a duplicate (it has a unique `dedup_key`).

These do **not** count:
- media files (L2);
- frames, clips and segments (L3);
- ML annotations and measurements (L4);
- generated drawings, paths, meshes and configurations (L5);
- contextual references;
- pending or rejected items.

A film is one source however many frames it has. A museum object is one source however many images it has.

### 7.2 Principles at scale

1. **Official APIs and verified licences first.** Scraping is used only where an API does not exist and the site's terms allow it.
2. **Relevance over volume.** Every batch has a stated purpose (family, element type or bodily action) and passes a human relevance review. The counter exists to show coverage, not to reward volume.
3. **Diversity objectives, not quotas** (reviewed after each 100 accepted records):
   - **Mechanism families are objectives.** Each family should be well represented, and the balance is reported at every QC checkpoint. Records are never forced into a family, and the families are not required to be equal.
   - **Multi-label:** an item may carry several families (several `mechanism_family` rows in `properties.csv`).
   - **Legitimate unclassified cases:** `none` (outside the three families but relevant, e.g. a room's acoustic condition) or `unclassified` (not yet assessed) are allowed and reported.
   - **Source concentration:** aim for no single institution or platform above about 40 % (60 % for Freesound in Acoustic). Exceeding this is allowed only with a written reason in the batch notes.
   - **Periods, regions and media types:** represented as widely as the open sources allow. Imbalance is reported, not hidden.
4. **Small batches with checkpoints:** 25–100 items per batch, each with a manifest, resumable downloads, duplicate checks and a quality-control (QC) review before the next batch.
5. **Restricted licences** (e.g. CC BY-NC, BBC RemArc) are allowed for non-commercial research but flagged. The target should be reachable mainly with **open** licences.

### 7.3 Anatomy of Space — realistic route to 500+

| Source (official access) | Licence | Material relevant to the families | Realistic share |
|---|---|---|---|
| The Met Collection API | CC0 where `isPublicDomain` | Stage designs (Galli-Bibiena family, Italian 18th c.), theatre and architectural drawings, interiors with curtains | 120–180 |
| Art Institute of Chicago API (+ IIIF) | CC0 where `is_public_domain` | Architectural and stage drawings, photographs | 60–100 |
| Smithsonian Open Access API (Cooper Hewitt drawings; 3D) | CC0 subset (free API key) | Theatre and architectural drawings; **independent 3D objects** (chairs, furniture, screens) | 80–120 (incl. ≥ 30 3D) |
| Rijksmuseum data services | CC0 (to verify) | Theatre prints and designs, interiors | 40–80 |
| Wikimedia Commons API | Per file (PD / CC0 / CC BY / CC BY-SA) | Historic scenography and stage photographs, installations under free licences | 60–100 |
| Europeana API | Per item rights statement | European theatre and exhibition collections | 30–60 |
| Own photographs and drawings | Own work | Installations visited; own scenographic studies | 20–50 |

The planned share totals about 410–690. The quota rule caps the Met at ≤ 40 % (≤ 200 of 500).

**Beyond museum APIs: website-based acquisition (direction recorded; not started).** Anatomy of Space must eventually include **contemporary** material, not only historical museum objects:
- contemporary scenography and performance-design practice;
- immersive installations and spatial interventions;
- hanging fabrics and membranes;
- stage objects and spatial fragments;
- architecture;
- historical drawings and 3D objects.

Two routes are used together:

1. **Official API acquisition** from archives and institutions (the table above).
2. **Carefully selected website-based acquisition** from practice, festival, studio, theatre and exhibition websites, design databases and open-licence platforms. This applies **only** where copyright, the licence or explicit permission **and** the website's terms allow storing the material for research.
   - A page is never scraped in bulk, and sites that forbid automated access are never crawled.
   - **Permission routes:** an open licence (CC) stated on the page; a press or media kit released for reuse; written permission from the creator or rights holder (saved as evidence); or the project's own photographs of a work (`own_recording`, with any venue photography rules respected).
   - **For every item record:** creator(s); the exact source URL; the date retrieved; the licence or permission evidence (a saved page snapshot or permission email in `provenance/`); and the **original context** (project or production, venue, year, the page it appeared on).
   - **Restricted or unclear rights:** the item is registered as a **contextual reference**. That means `research_role = contextual`, `licence_class = reference_only`, metadata, link and context only, and **no file stored**. It is never silently downloaded. Contextual references do not count toward 500, but remain searchable for research.
   - **Each website is treated as its own source platform** in a batch with an adapter or a manual-review checklist. It goes through the same manifest, duplicate and validation pipeline.

**How a batch is assembled:**
1. Query by family vocabulary (e.g. "stage design", "curtain", "drapery", "theater", "screen", "portal", "chair").
2. Keep only API-confirmed public-domain or open records that have an image.
3. **Relevance triage:** a keyword list now; CLIP ranking later, which only orders the list.
4. Human review, about 30 s per item.
5. Download the accepted items.

### 7.4 Choreography of Space — realistic route to 500+

This is the hardest catalogue to fill with *relevant* movement, so it combines three source types.

| Source | Licence | Unit counted as one source | Realistic share |
|---|---|---|---|
| Wikimedia Commons video (silent-era dance and performance, CC clips) | PD / CC per file | One film | 80–150 |
| Library of Congress and Internet Archive (early dance, performance, Prelinger) | PD per item (verify each) | One film | 60–120 |
| CMU Graphics Lab Motion Capture Database | Stated as free to use (verify) | One capture trial (walking, turning, avoiding, reaching, dance) | 100–150 (capped ≤ 40 %) |
| AIST++ dance motion (annotations) | Annotations CC BY 4.0; videos under AIST terms (verify) | One sequence | 0–80 (only if the terms allow) |
| Open Beelden (Netherlands Institute for Sound & Vision) and Europeana video | Mostly CC BY-SA / PD per item (verify) | One film | 40–100 |
| Historic dance notation and movement drawings (e.g. Feuillet's *Chorégraphie*, 1700; public-domain dance manuals on Commons, Internet Archive, Gallica) | PD (verify per scan) | One notated dance or one movement diagram (several plates of the same dance = several files of one source) | 40–100 |
| Own phone recordings with props | Own work + consent | One recording | 10–40 |
| *Optional:* **live webcam sessions** (W01 design) | Own work + consent | One saved session (one task, one performer) | **Not relied on.** Complementary, probably 0–40 |

**Route to 500 without webcam sessions:** about 360–620 from archival film, open video, mocap, notation and own recordings. This is not guaranteed: relevant, openly licensed human movement is the scarcest material in the project. Choreography is therefore the **highest-risk catalogue**, and its count is reviewed at QC-2. If it falls short:
- broaden the search to related performance genres (puppetry, mime, gymnastics and processions with spatial elements);
- add PD dance-notation sources;
- discuss with the tutor whether contextual references can be justified.

**Webcam capture** stays an optional, complementary source: valuable for the research (it is the project's own bodily input), but it is not assumed to supply volume. Recruiting participants is not assumed.

Rules specific to this catalogue:
- **A segment is never a new source.** Excerpts from one film are L3.
- **Mocap is capped**, so generic locomotion cannot dominate.
- **Live sessions (if used) count only if saved with consent**, with tracking-quality data attached.
- **Archival films** are tagged for the *visible* spatial element (fabric, object, frame), never from the title alone.

### 7.5 Acoustic Spatial Cues — realistic route to 500+

| Source | Licence | Material | Realistic share |
|---|---|---|---|
| Freesound API | Per sound: CC0 / CC BY (prefer); CC BY-NC flagged | Invitation sounds (bells, chimes, calls), body–element sounds (curtain, fabric, chair, door, footsteps on stage), room tones and reverberant spaces | 250–350 (capped ≤ 60 % for this catalogue because of its breadth) |
| OpenAIR impulse-response library | Per item (often CC BY) | Measured acoustics of performance and assembly spaces | 30–80 |
| Wikimedia Commons audio | Per file | Field recordings, bells, historical recordings | 30–60 |
| BBC Sound Effects (RemArc) | Restricted (non-commercial, research) | Theatre ambiences, archival effects | 0–60 (flagged; not needed for the target) |
| Own recordings (set-ups, field recordings) | Own work | Sounds paired with own set-ups (measured links to Choreography) | 30–80 |

Rules specific to this catalogue:
- **Freesound downloads need a free API key**, kept outside the repository. Full-quality originals need OAuth2 authorisation; previews are compressed. The batch records which one was used.
- Datasets built from Freesound (e.g. ESC-50) share the same Freesound IDs, so they are de-duplicated by `freesound:<id>`.
- Each sound is described by one or more roles: **invitation**, **body–element interaction** or **spatial condition**. These are diversity objectives reported at each QC checkpoint, not quotas.

### 7.6 Batch ML processing of the larger datasets (later phases, after Phase 02)

ML runs **after** acquisition, in batches, with the same checkpoint logic. Every run is one `processes.csv` row with its model, checkpoint hash and parameters.

| Catalogue | Model (candidate) | Batch method | Output level |
|---|---|---|---|
| Anatomy | CLIP / DINOv3 embeddings | Image batches of 16–64; a result cache keyed by file `sha256`, so finished files are skipped on rerun | L4 `ml_output` (embeddings) |
| Anatomy | YOLOE / SAM | Per image, prompted by family vocabulary; masks saved per file | L4 (masks); L5 once turned into fragments |
| Choreography | YOLO26-pose (films), MediaPipe (webcam) | Per video with a frame stride (e.g. every 2nd frame); per-video completion marker; tracking-quality metrics always stored | L4 pose data; derived measurements |
| Acoustic | YAMNet / MediaPipe audio classifier; CLAP; audio features | Per file; features in a single table; RT60 for impulse responses | L4 labels and embeddings; measured features |

**Human audit at scale:**
- A random **10 %** sample of each ML run is reviewed by hand, plus **all** low-confidence outputs.
- Error rates are recorded per model and per family.
- Unverified labels are never used as search filters ([§6](#6-review-and-verification-procedure-all-catalogues)).

### 7.7 Quality-control checkpoints

| Checkpoint | When | What is reviewed |
|---|---|---|
| **QC-0: Pilot 01** (the nine-item pilot) | Now | Schema, provenance, licences, IDs, curation, cross-catalogue links on 9 hand-picked records |
| QC-1 | After the first batch per catalogue (25 items) | Batch pipeline: manifests, resumption, de-duplication, licence evidence, relevance-rejection rate |
| QC-2 | At 100 accepted per catalogue | Diversity objectives (family balance incl. multi-label and unclassified, source concentration), schema fitness; **Choreography feasibility review** |
| QC-3 | At 250 per catalogue | ML readiness on a sample (Phase 02 completed); duplicate audit |
| QC-4 | At 500 per catalogue | Final count by L1 only; coverage report; licence audit |
