# Project Progress Log

Most recent entry at the top. Each entry records: tasks completed, decisions, tests, limitations, and the next approved step.

---

## Next approved step

**Designer review of the bay-grid solid massing** (06 GENERATE, http://127.0.0.1:8766). Review the following in the perspective, axonometric, plan and section views:
- scale and height (`config/architecture_influences.json › mass`: `bay_min` / `bay_max`, `storey`, `max_h`, `occupancy`)
- the solid–void operations and their justification (component cards)
- the exported OBJ opened in Rhino / Blender

Optional refinements, each needing approval:
- a larger exploration area → more bays
- rotated cell grids inside a bay
- a live Blender MCP re-test of the export

Earlier open items (approval needed):
- MediaPipe on the 30 Choregrophy stills
- restore the 12 catalogue raw files
- SAM 3.1 prerequisites
- clearing the test fragments
- IDE CLIP index rebuild

---

## 2026-12-07 — Generation engine replacement (bay-grid solid massing), sensory configuration centralised in 02 Extract, compact Compose

Backups of all touched source files were taken before editing (session scratchpad `backup_v10/`). No dataset, catalogue or session file was modified.

### Completed
- **Replaced algorithm.** The 2026-12-06 mass was a buffered movement footprint on a 1 m grid. Its outline followed the trajectory, so the result read as a thickened path. That has been removed.
- **New methodology** (`generate_b.js › buildMass`, section 5):
  1. **Primary mass.** The domain covers all fragment footprints and the 1–99 percentile extent of the performed positions, in the principal-axis frame. It is divided into structural bays of 3.0–4.8 m (*Structural bay*), each 4 × 4 cells, with a one-bay margin.
     - Every bay gets an occupancy score: time density, dwell, engaged fragments and coverage.
     - Bays above tau = 0.42·(1.6 − 1.2·enclosure) form the primary mass. Compactness/enclosure gates the closing.
     - Components are joined into ONE mass.
     - The base height is 1.5–3.5 storeys of 3 m, derived from the fragment heights and the performed elevation.
  2. **Regional transformation.** Each bay is a controllable region. Its height comes from the influence field at that bay:
     - height, ceiling, compression, expansion, elevation, amplitude, section variation
     - blended by continuity, quantised by the roof-level step
  3. **Operations per region.** These come from fragments (category/subtype), performed movements and the field:
     - **Fragments:** stair = discrete steps; ramp = continuous inclination; platform = podium/terrace; column/sculptural = core, or a courtyard when circled; boundary = raised thick wall (screen perforated); curtain = layered, folded, stepped edge; suspended = lowered roof + canopy; furniture = recess + terrace.
     - **Movements:** passages, entrances at start and goal, atrium or loggia at holds, courtyard at orbits, extensions at reach/extend.
     - **Field:** setback, chamfer, cantilever, sound-turned extension, facade openings.
  4. **Continuous per-bay deformation** — rotation (twist/rotation), shear (inclination along the heading, blended with the sound-caused direction), taper (compression vs. expansion), roof fold.
     - Applied as an affine transform per bay, averaged at shared bay corners and interpolated bilinearly, so the solid stays continuous.
     - Scaled × 0.65 until there are no inverted faces or self-intersections.
- **Combination.** All channels write into the same per-bay field and the same cell intervals, with no separate objects:
  - fragment, movement, quality
  - colour: only where an active light cone acted on the performer
  - sound: only through the facing offset it caused
- **Solid–void.** Voids are subtractive intervals (passage, entrance, atrium, loggia, courtyard, recess, layered edge, openings). Each one records the event, entrance or porosity value that justifies it.
- **Integrity.** Includes:
  - support check
  - drop of disconnected parts before the repair loop
  - diagonal-contact repair in plan and section
  - minimum solid thickness 0.4 m
- **Validation** per personality: closed, non-manifold edges, normals consistent and outward, degenerate faces, loose vertices, inverted faces, self-intersections, thinnest solid.
- **Display.** Neutral opaque solid, with edges drawn only at feature edges (dihedral > 15°). Perspective, axonometric, plan and section views. The colour tint is optional (*Colour highlight*).
- **Export.** The OBJ export and the Blender MCP path are unchanged: ONE object, one group per bay (`<id>_bay_A1` …).
- **Generate parameters regrouped:**
  - Primary Mass: height, bay, compactness
  - Regional Transformation: section variation, roof-level step, continuity, gesture deformation, levels, expansion
  - Solid and Void: opening, pause, pockets, porosity, spacing, density
  - Architectural Interpretation of Light and Sound: colour, sonic, tint

  Smoothing, routes, width, curvature and repetition are now fixed analysis constants (`AN`). The influence coefficients `colourk` and `sonic` are kept.
- **Rules:**
  - B17/B18 rewritten for the bay massing; B1/B8/B9/B16 kept as analysis only.
  - Retired as geometry: B2–B7, B10–B15.
  - `config/architecture_influences.json` gains a `mass` section; the colour rows gain rotation, section variation, enclosure, depth and inclination terms.
- **Sensory configuration in 02 Extract only:**
  - The light and sound tabs have the Lighting / Sound master switches, source activation, colours and categories.
  - 01 and 03–07 have no light/sound controls: 03 Compose and 05 Project show a read-only sensory map and summary.
  - The Project override (`projOverride`, renderMaster, projToggle, recomputeProject) was removed.
  - One shared state (`S.sensory`, `S.master`, `isActive = master && source.active`) is inherited by Perform, Project, Generate and Compare.
  - Any change calls `stale(reason)`, which clears the outdated performance and architecture.
  - Sessions save `sensory_master`. Playback and audio sync are unchanged.
- **03 Compose:**
  - horizontal fragment cards with a 56 × 56 px thumbnail (aspect ratio preserved) beside the information
  - reduced padding; compact two-column fields; smaller sensory map
  - the selection stays highlighted; no page scroll at 1600 × 900

### Files modified
- `src/interface/static/generate_b.js`, `app.js`, `sensory.js`, `index.html`, `style.css`
- `config/architecture_influences.json`

### Tests
- Browser autotest: **AUTOTEST OK** (167 checks).
  - **choreo:** 4 × 2 bays of 3.6 × 3.4 m, 5 primary regions, 532 m³, 44 m², max 15 m
  - **goal:** 5 × 2 bays, 8 regions, 650 m³, 89 m², max 9.8 m
  - Both are closed, edge-manifold and outward, with 0 degenerate faces, 0 inverted faces and 0 self-intersections; thinnest solid 0.45 m.
  - Every void is justified. Entrances sit at start and goal. 5 deformed bays per personality.
  - The OBJ is one closed object with bay groups.
  - Lighting/Sound OFF → no colour or sound bays.
  - Colour and sound change the geometry only where they acted.
  - All ten fragment subtypes stay valid; all sliders at maximum stay valid; the result is reproducible.
  - The read-only Compose/Project panels pass, and a sensory change invalidates the performance.
- Screenshots were checked for Generate (perspective, axonometric, plan), Compose, Extract (light tab) and Project.

### Limitations
- The small exploration area gives few bays (5–8). Cells inside a bay are grid-aligned; the bay rotates only through deformation.
- The choreographic mass can reach ~15 roof levels. Thin ~0.9 m wall slices can occur beside atria.
- The geometry is architecturally plausible but not engineering-validated.
- The Blender MCP export path is unchanged but was not re-tested live in this session.

---

## 2026-12-06 — Solid-based architectural form generation (06 GENERATE, B17 / B18)

### Completed
- **One solid mass per performance** (`generate_b.js › buildMass`). It is built on a 1 m plan grid aligned with the principal axis of the movement. Every cell holds solid height intervals, so union and subtraction are exact.
  - **Footprint:** the movement region buffered by 2 × section half-width + 0.8 m, plus engaged fragments, then:
    - closed by the Enclosure (dilate / erode)
    - holes filled, separate parts joined into ONE mass
    - no diagonal-only contact
    
    The trajectory locates operations; it is not the outline of the building.
  - **Heights:** the body-derived section heights and levels (B2 / B7, already including the influence field) at building scale (× 1.55), × (1 + 0.35·height + 0.2·ceiling − 0.25·compression). They are smoothed by continuity, median-filtered into plateaus, and quantised in steps of 0.9·(1 + angularity) m.
- **Additive operations (B17).**
  - stair → stepped terraces
  - ramp → continuous roof slope
  - platform → terrace podium
  - column / sculptural → structural core + 1 storey (never carved)
  - boundary → thick wall mass
  - suspended element → lowered roof at the clearance
  - expansion / width → cantilevered upper extension (underside 2.8 m, supported by the mass)
  - holds → local expansion around the held body
- **Subtractive operations (B18).**
  - crossing movements (pass through / between / under, move under, crawl, reveal-conceal) → through-passage, extended to the facade (clearance 2.6·(1 + 0.2·clearance) m)
  - start / goal → entrances
  - long holds → atrium (interior, open to the sky) or loggia (edge, or sit / lean / kneel / crouch / touch / push)
  - circling a column → courtyard ring, with a bridge turned by the sound-caused orientation
  - curtain → recessed layered boundary (solid, no fabric)
  - furniture → occupiable recess above seat height
  - porosity → deep facade openings (sill 0.9 m, head 2.6 m; rhythm from density and spacing)
- **Continuous deformations of the closed mesh:**
  - inclination (signed by sound) → shear along the local movement normal
  - twist / rotation → rotation of the upper levels
  - compression → taper
  - ramp → roof slope
  
  They are scaled down automatically (× 0.65 per try) until no face inverts and no triangle intersects another.
- **Integrity rules:**
  - solids ≥ 0.4 m thick
  - every solid connected to the ground within 3 cells (otherwise filled down)
  - edge-only contacts repaired, in plan and in section
  - heights snapped to 1 cm, so there are no sliver walls
- **Mesh:** tops, bottoms, and walls where exactly one side is solid. Every corner column is split at all breakpoints (no T-junctions). Walls use ladder triangulation.
- **Validation is recorded per personality (`stats.mass.validation`):**
  - closed (open edges)
  - non-manifold edges
  - inconsistent normals
  - outward orientation (signed volume)
  - degenerate faces
  - unreferenced vertices
  - inverted faces
  - self-intersections (edge–triangle test, spatial hash)
  - deformation scale used
- **Output:**
  - The final architecture consists only of the solid. Its faces are partitioned into regions (primary mass, colour-shaped mass, sound-shaped mass, one region per operation), each with events, fragments and influence provenance.
  - The earlier B1–B16 geometry (ribs, membranes, drapes, lines) is no longer emitted. B1–B16 remain the analysis that feeds the mass.
  - The colour highlight is an optional tint of colour-shaped regions.
  - The OBJ export writes ONE object per personality, with shared vertices and a group per region.
- **Config:** new `mass` section in `config/architecture_influences.json`.
- **COMPARE metrics:** mass volume, footprint, maximum height, height variation, void ratio and mass operations replace the pocket / rib counts. Layer texts and session provenance were updated.

### Tests
**Autotest: AUTOTEST OK, 153 checks.** Legacy envelope / imprint / B15 checks were replaced by solid checks:
- only B17 / B18 geometry
- closed, edge-manifold, consistently and outward oriented
- no degenerate faces, loose vertices, inverted faces or self-intersections
- ONE connected solid per personality
- grounded at z = 0
- volumetric: choreo 795 m³ / 157 m² / max 10.6 m; goal 447 m³ / 105 m² / max 6.3 m
- articulated
- voids present: choreo void ratio 0.087, goal 0.135
- entrances present
- OBJ = one closed object with region groups
- all expressive sliders at maximum → still valid
- the grain slider changes the height steps
- fragment operations for both personalities, across 10 re-typed subtypes (the solid stays valid in every case)
- colour regions tinted
- unchanged: S1–S12, determinism, and the Task 2 field probes

**Independent check of the saved OBJ files (Python):**
- choreographic: 1 object, 11 groups, 856 vertices, 1718 triangles
- goal: 1 object, 10 groups, 597 vertices, 1206 triangles
- both: 0 edges ≠ 2 faces, 0 misoriented edges, positive volume (795.4 / 446.8 m³), min z = 0

**Visual check:** screenshot of 06 GENERATE. Both personalities show a solid, stepped building mass with passages, entrances, deep openings, sheared upper volumes and a red-tinted region.

### Limitations
- **Grid look.** Geometry is orthogonal on a 1 m grid before deformation. Diagonal movements produce stepped outlines, and the renderer outlines each 1 m face. No coplanar-face merge yet.
- **Many roof levels.** The choreographic mass has many distinct roof values (59), because operations add non-quantised increments (stair risers, expansion, clearances). The median filter removes single-cell spikes but not every small step.
- **Deformation strength.** It is reduced automatically where it would cause intersections (choreo × 0.42 in this composition). The applied scale is recorded.
- **Section repair.** The contact repair adds small solid bands (12–16 per mass) to guarantee manifold edges.
- **Plausibility, not engineering.** Structural plausibility is checked only as "connected to the ground within 3 cells" and "slab ≥ 0.6 m over voids". It is not structural engineering.
- **Screen and flexible membrane** were not engaged by the bench invitations in the re-type test.

### Backups
`generate_b.js`, `app.js`, `studio.js` and `architecture_influences.json` were copied before editing to the session scratchpad `backup_v9/`.

---

## 2026-12-06 — Architectural form generation: combined spatial, choreographic and sensory influences (06 GENERATE)

### Completed
- **Influence field (B16).** New in `generate_b.js › influenceField`. It has five channels, each read only from the recorded performance:
  - **fragment:** proximity to, or interaction with, a fragment. Uses the category row plus the subtype row.
  - **movement:** the performed interaction (`sample.ia`), plus a context row that depends on the fragment category.
  - **quality:** the vocabulary quality profiles, applied to the executed dataset ranks (`sample.rk`). During travel, the measured speed, acceleration and heading change are used instead.
  - **colour:** only where an active cone acted on the performer (`sample.lz`). Strength = cone strength × sensory responsiveness. Colours blend by strength. Each colour row is refined by the mean ranks of its Choregrophy colour folder.
  - **sound:** only the facing offset the sound caused (`sample.sdeg`). It is continuous in magnitude (4° → 0, 90° → full) and signed in direction.
  
  **How samples become a field.** Each sample deposits dt × ramp envelope × strength into a 0.35 m grid:
  - The ramp lasts 0.8 s, or 0.1 s for sharp or impulsive movement.
  - A query sums a Gaussian neighbourhood (σ 0.7 m) and saturates: I = 1 − exp(−T / 3 s). Staying in place makes the influence stronger, not longer; travel spreads it; revisits accumulate within that bound.
  
  **How the channels combine.** The fragment channel is the base language. Movement, quality, colour and sound combine per parameter by **soft union per sign**, so there is no double counting; opposite signs subtract. The result is tanh-bounded.
- **Shared parameter set (24).** height, width, depth, curvature, twist, inclination, rotation, thickness, porosity, amplitude, continuity, density, spacing, layering, elevation, ceiling, compression, expansion, enclosure, section variation, opening, branching, clearance, angularity.
- **Matrix.** In `config/architecture_influences.json` (new), served at `/api/arch/influences` (new endpoint in `server.py`, loaded by `sensory.js`). It contains:
  - the designer's coefficients for Height, Width, Curvature, Twist, Porosity, Density and Elevation, extended with the other parameters
  - 21 subtype rows (e.g. stair angular / discrete, ramp continuous / inclined)
  - all 39 vocabulary movements, with fragment-context rows
  - 10 qualities, 6 colours (grey = neutral "white") and sound
  - channel weights, temporal and spatial constants, and geometry gains
- **The field deforms the SAME geometry.** No object is created per influence.
  - **Sections:** width, height (+ ceiling, compression, cross-sectional variation), floor elevation, inclination, progressive twist (sectional rotation along the path), superellipse curvature / angularity, thickness, surface undulation (amplitude, spacing), and continuity smoothing vs faceting.
  - **Episodes:** local enclosure, porosity (membrane translucency and **perforation** into panels), density / spacing of ribs and frames, an **outer layer** where layering > 0.3, and opening width at breaks.
  - **Other components:** pocket radius / height / level, threshold width / clearance, plinth height.
- **Fragment-derived components (B15).** One per engaged fragment, in its category and subtype language, dimensioned by the field and attached to the circulation:
  - folded thick wall: wall solid, partition thin, screen perforated, curved surface bulging and leaning
  - hanging folded drape, layered when layering is high
  - ledge with backrest, stepping towards a nearby stair (stair ↔ furniture)
  - stair: stepped flight / ramp: continuous inclined ribbon that folds over the path into a ceiling (ramp ↔ ceiling)
  - terraced deck with a lip rising towards the nearest boundary (platform ↔ boundary)
  - branching column whose branches reach the envelope and a nearby curtain (column ↔ curtain)
  - twisted open shell
  - undulating canopy at the measured clearance (not ribs only)
  
  Each component records `connects_to` (the components it meets within 0.35 m).
- **B13 light wash and B14 sound fins retired** as separate objects. Colour and sound now act only through the field.
- **Optional colour highlight.** Thin coloured edge lines where colour deformed the architecture. They are display only; the geometry is identical when they are off.
- **New sliders:** *Colour deformation*, *Sound deformation* (both 0 = off) and *Colour highlight*.
- **Provenance.** Every envelope, pocket, threshold, plinth and B15 component records:
  - `influence`: per channel, the intensity and its strongest parameter contributions
  - `parameters`: the resulting values
  
  Both appear in the component info and the trace table.
- **Stats:**
  - light_len / sound_len now mean built length deformed by colour / sound
  - new: movement_len, quality_len, fragment_len, colour_by, influence (mean |param|), channel_samples, components, colour_refinement, connected_components
- **Studio texts** updated (layers, metrics, chain).

### Decisions
- The trajectory decides WHERE (samples deposit at their positions). The fragment is the base language. Choreography, quality, colour and sound modulate it.
- Both personalities use the identical function and matrix. No style is defined per personality.
- Soft union per sign prevents double counting. For example, red light + change of direction gives angularity 0.471, where a plain sum would give 0.549.
- Colour requires `sample.lz` and an active light. Sound requires `sample.snd`, an active sound and |sdeg| > 4°. With Lighting / Sound OFF, both channels are exactly zero.
- The quality channel's travel proxies are measured kinematics. Unknown features stay neutral (0.5), so they contribute nothing.
- The column test for the subtype language is the vocabulary subtype id (e.type).

### Tests
**Autotest: AUTOTEST OK, 148 checks** (122 before). The old B13/B14 checks were replaced by Task 2 checks:
- matrix loaded; B13/B14 retired; no separate light / sound objects
- fragment, movement and quality channels active for both personalities; the same parameter set for both
- provenance on every component
- B15: one component per engaged fragment; ≥ 60 % connected (6 of 6 in the composition); neutral material
- **sound twist** at 10° / 15° / 45° / 90° / −45° = 0.034 / 0.061 / 0.197 / 0.336 / −0.197: continuous and signed. Sound OFF → 0.
- **colour** at a lit position:
  - red: height +0.27, twist +0.24, angularity +0.24
  - blue: height −0.23, compression +0.23
  - yellow: width +0.32, porosity +0.28
  - grey: 0; a cone without `sample.lz`: 0; 3 m away: I = 0
  - Lighting OFF: 0
- **stationary vs travelling** (4 s of jump):
  - at the spot: 0.66 vs 0.18
  - 3 m along: 0.00 vs 0.36
  - 12 s stationary: 0.98 (bounded)
- **no double counting:** red + change of direction saturates
- Colour / Sound deformation 0 → no colour / sound length; Colour highlight 0 → identical geometry
- Lighting OFF / Sound OFF → colour / sound length 0; restored → identical
- **every fragment language:** the bench was re-typed through 10 subtypes and re-performed each time. Folded wall (wall, curved surface), inclined ribbon, stepped flight, terraced deck, branching column, twisted shell and canopy were all built with valid geometry and connected. The screen and flexible membrane were not engaged by bench invitations. Restored → identical.
- Unchanged: S1–S12, determinism (identical hash), bounded component count (choreo 21, goal 13).

Probes use synthetic samples **only inside the autotest**. The generator itself reads only the recorded performance.

**Visual check:** screenshot of 06 GENERATE. Envelopes vary in section, and the drape, ledge and stepped flight are attached to the circulation. The red highlight appears only where L1 acted.

### Limitations
- **Coefficient values.** The coefficients beyond the designer's seven columns, and the geometry gains, are project-defined interpretations. They are configurable in the JSON.
- **Quality during travel** uses kinematic proxies, not dataset ranks.
- **Validation coverage.** Screen and flexible membrane subtypes were validated only by the code path shared with wall / curtain, because bench invitations did not engage them in the re-type test.
- **Connection test.** Connections are detected by vertex proximity (0.35 m), not by a topological union of meshes. The exported OBJ still contains separate meshes per component.
- **Stepped flight height.** It can rise to ~2.4 m next to the circulation when the field's elevation is strong. Review the visual scale.

### Backups
`generate_b.js`, `app.js`, `sensory.js`, `studio.js`, `behaviour.js` and `server.py` were copied before editing to the session scratchpad `backup_v8/`.

---

## 2026-12-06 — Dataset-driven choreography and UI refinements (existing interface, port 8766)

### Completed
- **Backup.** Before editing, `src/`, `config/` and the register CSVs were copied to the session scratchpad (`backup_v7`).
- **Recursive register** (`src/datasets/external_register.py`).
  - Category sub-folders are scanned. `filename` is now the path relative to the root, and there is a new `folder` column.
  - Moved files are found again by sha256, so IDs stay stable: 173 rows were updated in place.
  - `path_of` accepts any file inside the root.
  - `IDE.csv` now has 339 rows:
    - 307 files present;
    - 81 copies of an image placed in several category folders (marked `duplicate_of`; the item keeps all of its folders);
    - 32 old rows whose files no longer exist.
  - CHO was not rescanned.
- **Dataset map.** New module `src/analysis/dataset_map.py`, configured in `config/dataset_mapping.json`.
  - Chain: IDE folder → vocabulary category → `<folder>_chare` → frame number in the filename (`<video>_frame_<n>`) → pose segment of the existing index (`data/derived/choreography/index.json`). No model is run.
  - Colour folders map to `light_colours`.
  - All 7 categories are matched, with 10–31 segments each.
  - 6 colour pools.
  - 323 of 413 images are linked.
  - 90 images are unlinked, with a recorded reason:
    - 30 stills and screenshots have no `_frame_` in their filename;
    - 60 frames are more than 3 s from any confident pose segment.
  - Output: `data/derived/choreography/dataset_map.json`. Endpoint: `/api/choreo/map`.
- **Choreography.** `sensory.js` `fragmentPool`, `colourPool`, `colourMix`; `behaviour.js` `choreoAgent`.
  - BOTH personalities perform dataset segments during interactions.
  - The pool is the fragment category's sub-dataset. A missing mapping falls back to the old label pool, and the event records it as a `fallback`.
  - Ranking terms: invitation, quality, light, body signature, personality profile, number of curated frames, colour-folder membership, exclusivity, and a repetition penalty scaled by `repetition`.
  - Personality, using existing profile values only:
    - amplitude from `choreography_mix`;
    - decisiveness (softmax τ) from `goal_orientation`;
    - hesitation from stillness / hesitation × (1 − goal_orientation / 2);
    - proximity from `curiosity`;
    - duration, repetition, transitions and exploration unchanged.
  - Separate seeded random streams for targets, visits, segments, travel, light, sound and interruption.
- **Colour.** The light colour at the FRAGMENT selects nothing on its own. Inside the fragment's sub-dataset it adds a colour-folder bonus, and it blends the colour folder's mean ranks into the execution (35 % × cone strength).
  - Overlapping lights: every cone contributes by its strength (weighted blend, gait included).
  - Lighting OFF → inert.
- **Sound = direction / orientation only** (`SOUND_ORIENT`).
  - What it does: bends the heading (bounded at ≤ 0.8 and fading within 2.5 m of the target, so it never blocks arrival), adds rhythmic sway and high-pitched jolts, and turns the body facing (`sample.sdeg`).
  - What it no longer touches: speed, tempo, pause, intensity, segment scoring, interaction choice, salience and interruptions.
- **06 Generate.**
  - `bodyAt` uses the executed ranks (colour-blended, `sample.rk`) scaled by the personality amplitude, for both personalities.
  - Node descriptors no longer read the sound category: `calm` comes from slow, continuous movement, and `rhythmic` from repetition.
  - B14 changed from category patterns to **orientation fins**, sized and turned by the measured facing offset.
- **Vocabulary.**
  - New subtype `suspended_element › suspended_ceiling` (clearance 2.6 m, 4 × 3 m).
  - New movement `pass_under` (`only_for: suspended_ceiling`; program: walk upright beneath, look up, exit on the far side).
  - `other_custom` removed. The geometric fallback is now Structural / Sculptural, and old 'other' fragments are re-inferred.
  - A subtype change now resets the clearance and levels.
- **UI.**
  - Anatomy of Space and `#dsFilter` removed (IDE only). Category chips use the designer's folders.
  - The Other/Custom option no longer exists.
  - Pass Under appears only for Suspended Ceiling.
  - 04 `#choreoBox` hidden; its data and associations stay active.
  - 05 Lighting / Sound master switches: OFF hides that kind's controls and makes it inert, while the settings are kept.
  - 06 Motion Source is a label.
- **Playback.** One shared state (`playSet` / `playSeek` / `tick` / `syncAudio`).
  - Pause, Resume, Restart (⟲), seek and end act on the animation and the audio together.
  - The audio position follows the playback clock.
  - One audio element per source; the preview stops when playback starts.
  - Audio stops when Sound is disabled or the stage is left.
- **SAM.**
  - Loaded once (the double load was removed) and preloaded at server start.
  - LRU embedding cache (12 images); `/api/sam/prepare` encodes when an image is opened in 02.
  - `inference_mode`; register lookups cached.
  - An empty mask returns a clear message instead of an IndexError.
  - Model unchanged (`sam2.1_b`, CPU torch 2.14; no compatible faster upgrade without a download).
- **Bug fix, pre-existing.** `behaviour.js dijkstraFrom` compared float64 keys with a float32 field. Cells were skipped, so fragments appeared "unreachable" and performers drifted to a light. Fixed with `Math.fround`, as in `fields()`.

### Tests
- Headless Chrome `/?autotest=1`: **AUTOTEST OK, 122 checks**. They include scenarios S1–S12; the log is in scratchpad `autotest_v7_log.txt`. Some results:
  - Category profiles differ.
  - Both personalities use the same sub-dataset with different segments, amplitude 0.45 vs 1.0.
  - Red and blue choose different segments.
  - Sound in all 4 categories: facing offset 6–32°, identical choreography and interactions.
  - Pass Under is performed with `suspended_element_chare` material.
  - Playback pause / resume / seek / restart / end are in sync.
  - The shells differ by personality, by category and by colour.
  - Identical inputs produce identical samples, events and geometry.
- SAM benchmark (scratchpad `sam_bench.py`):
  - first click on an image: 2.9 s (encode, unchanged);
  - re-prompt on the same image: 0.15 s;
  - back to an earlier image: 0.16 s (was a ~3 s re-encode);
  - first click after prepare-on-open: 0.11 s.
  - Masks are identical: same model, same embeddings.
- `data/catalogue/` unchanged, so the validator was not required.

### Limitations / open items
- 90 Choregrophy images are unlinked (see above).
  - Frames of videos with no pose index (Exercise1949, Dita, Rockettes, Sutra, In the Water, Interactive Projection) are absent from the folders, so nothing is lost there.
  - Stills would need a pose model run.
- Some sub-datasets are small: platform_floor has 10 segments and vertical_circulation 12. Repetition at one fragment is reduced but still occurs.
- The source videos are no longer on disk. `/api/choreo/frame` falls back to the nearest designer-extracted frame of the same video.
- Headless Chrome runs no animation frames, so the playback tests drive the app's own `tick()` with explicit timestamps.

---

## 2026-12-05 — External dataset expansion (Choregrophy, Immersive_Design_Elements)

### Completed

Openly licensed material was collected into **new subfolders** of the two external dataset folders. No original file was renamed, moved, deleted or overwritten: all 1,028 originals were sha256-checked before and after.

**Choregrophy** (CHO) gained:
- 131 images in 8 movement categories;
- 7 videos plus 633 ordered frames (about 2 fps, with frame order, source frame number, timestamp and fps in `Metadata/CHO_video_frames.csv`);
- 48 CMU motion-capture trials with 29 skeletons;
- 16 open-access PDFs;
- 50 citation or practice references.

**Immersive_Design_Elements** (IDE) gained:
- 184 images in 10 spatial-element categories;
- 12 open-access PDFs;
- 41 references.

Each folder has `Metadata/` containing:
- the CSV and JSON indexes;
- references;
- attribution;
- a rights review of the existing files;
- duplicates and rejections;
- a README.

Each folder also has `References/*_REFERENCES.md`.

### Decisions

- **Licences.** Only CC0, public domain or PDM, CC BY and CC BY-SA were accepted (NC, ND and GFDL rejected).
  - The CMU motion data is under the CMU terms, which allow research use and forbid resale; the acknowledgement is in the attribution file.
  - PDFs are stored only when the paper itself is CC BY, CC BY-SA, CC0 or public domain. Every other paper is citation-only.
- **Bibliography.** Bibliographic data comes from OpenAlex. No citation was written from memory.
- **Labels.** Multi-label fields are category-level, derived from the curated search. Their basis is stated in each row.
- **Visual review.** Every staged item was reviewed on contact sheets: 179 were rejected as off-topic or sensitive, and 2 videos were rejected over music rights.
- **Duplicates.** sha256 plus dHash, with a confirming thumbnail check. Within the new material, 2 exact duplicates of existing Cleveland images and 2 near-duplicates were skipped.
- **Downloads.** Used a generic User-Agent and stayed within the Wikimedia and Openverse rate limits.

### Limitations / open items

- **Existing files.** Most are research-only (YouTube or Vimeo downloads, Pinterest-ID images, screenshots, frames from copyrighted videos) or of unknown provenance. Only 20 were verified as open: 11 from the Art Institute of Chicago, 7 from Cleveland, and the Prelinger film plus its copy.
- **Existing duplicates.** `Exercise1949_512kb - Copy.mp4` is an exact duplicate, and `image_85002ac9098352dca5.jpg` is a lower-resolution duplicate of `DP819348.jpg`. Both were reported and left in place.
- **Thin categories.** Videos (no openly licensed contemporary-dance or parkour videos were found on Commons), sound- and light-responsive images, and experimental representation.
- **OneDrive.** The `OneDrive.exe` sync client is not running (only `OneDrive.Sync.Service` is), so the new files may not upload yet. Sharing permissions were not changed.

---

## 2026-12-05 — Light / sound influence layer and fragment-specific choreography (06 GENERATE, 07 COMPARE)

**Fragment-specific choreography retrieval (`sensory.js`, `behaviour.js`; Choreographic Explorer).**

The selection follows this chain: fragment encountered → EXTRACT properties → active sound → active light → performer profile → compatible movement family → segment → trace → architecture.

The family pool from the fragment type is unchanged. Each candidate segment is now scored on:

| Share | Component |
|---|---|
| 0.40 | previous context score: the interaction, the fragment's movements and qualities, active light and sound |
| 0.30 | **subtype body signature** (`SUB_SIG`) |
| 0.18 | **EXTRACT invitations** (share of the segment's movement labels among the fragment's chosen movements) |
| 0.12 | **performer profile** (curiosity, repetition, level variation) |
| penalty | **exclusivity**: −0.3 if the segment was already danced at another fragment, −0.05 per other fragment that used the same video |

*Subtype body signature (`SUB_SIG`).* The signature is measured on the dataset percentile ranks. It is a project-defined interpretation. Examples:
- stair → level rise / drop, repetition
- ramp → travel, directness, low jerk
- curtain → expansion, arm span, travel
- bench → stillness, low level, trunk bend
- wall → direction changes
- sculptural → rotation, twist, reach
- suspended → reach up, hesitation, low speed

*Body-interaction properties.* These adjust the signature:
- clearance → low body
- top level → level rise
- permeability → passing through
- height → reaching

*Logging.* Each `choreo` event records the subtype, tendency, properties, invitations and every score part.

**Light / sound layer (`generate_b.js`, new rules B13 / B14, layer "Light / Sound Influence").** It is built from the 04 samples (`lz` light cone, `snd` sound zone) along the built circulation. A stretch counts if it is ≥ 1 m long and ≥ 30 % of its samples are in one zone.

*B13 light → colour.*
- soft floor wash, strongest on the walking line
- translucent tinted lining on the side facing the source, fading upwards
- atmospheric glow pools every 1.6 m
- embedded coloured edge highlight
- the effect fades in and out of the zone

*B14 sound → form, not colour.* A neutral relief along the edge whose pattern follows the category:
- rhythmic → regular blades with an accent every 4th
- high-pitched → dense alternating needles and a zig-zag trace
- bass → sparse heavy pads
- meditative → long wave ribbon and a sine trace

*Both.* The relief keeps its form and takes a faint tint of the light.

*Episode records.* Every episode now records `shaped_by`, the light and sound shares of its movement.

*New parameters* (group "Light and Sound"): Light tint (0.85) and Sound relief (0.7).

*Renderer.* `render3D` gained per-face colour / alpha (`FC` / `FA`) and glow sprites.

**GENERATE / COMPARE (`studio.js`, `style.css`).**
- Fragment labels show the movement tendency each fragment triggered, e.g. "E2 Curtain · reveal / conceal, move behind, pass through". The COMPARE choreography view shows both explorers (C: / G:).
- The form-character block gained a "shaped by" row per explorer (light swatch / relief icon with metres) and a one-line legend.
- Two new metric bars: Light-shaped and Sound-shaped circulation.
- The chain lists the light and sound components with their source.

**Tests.** Headless autotest **AUTOTEST OK, 90 checks**. New checks:
- each retrieval records its score parts
- fragments share 0 of 32 segments
- each fragment's segments fit its own subtype signature best (E1 bench 0.73 vs 0.39 / 0.53; E2 curtain 0.69 vs 0.54 / 0.49; E3 stair 0.52 vs 0.52 / 0.28)
- the light wash appears exactly where light shaped the path; it is per-face translucent colour
- the sound relief is neutral and its form follows the category
- tint / relief 0 → no layer; restored → identical
- overlap case (S2 moved to L1): choreo 6.1 m / goal 3.1 m both; the relief stays rhythmic and takes a red tint
- layer toggle

Screenshots of GENERATE, COMPARE and a close-up were checked.

**Limitations.**
- The Goal-Oriented Explorer still uses no dataset segments (by design). Its fragment tendency comes from its simulated interactions.
- The subtype signatures are interpretive. The stair signature separates only weakly from the bench signature in this dataset (0.52 vs 0.52), because few segments rank high on level change.
- In the default composition light and sound do not overlap; the combined effect was verified only in the test case.
- The light / sound layer covers only the first traversal of each stretch; revisits are not tinted.

Backups: scratchpad `backup_v6/`.

---

## 2026-12-04 — Form-generation refinement (06 GENERATE) and readability (07 COMPARE)

**Problem.** Every rule ran at every node, so the result was crowded:
- ribs everywhere
- layered membranes
- 15 junction discs
- 4 enveloped routes
- stacked pocket shells
- up to six superimposed surface imprints

Choreographic: 54 components, 9802 faces. Goal-Oriented: 12 components.

**Generation logic (`generate_b.js`, `generateArch`).** The spine (B1 smoothing, corners, Catmull–Rom, node descriptors) is unchanged. Everything after it was rewritten.

*Movement episodes.* The circulation is cut into episodes. Each episode takes ONE form family from its dominant movement property, in this priority order:

| Movement | Form family |
|---|---|
| level change | stepped / inclined section |
| circling (heading winds > 270° within 4 m, or circle / wrap / spiral interaction) | arc enclosure with radial fluting; arc veil when circling a curtain |
| near an engaged curtain | folded porous veil |
| under an engaged suspended element | light overhead frames |
| dwell ≥ 1.5 s | thickened opaque zone with a swelling over the held body |
| repetition or rhythmic sound | ribbed enclosure with panel rhythm |
| twist | torsion skin (lean only here) |
| turning | one curved wall on the outer side |
| otherwise (directed) | linear band with two low striated parapets |

How episodes are formed:
- The family sequence is mode-filtered (±2 nodes).
- Episodes shorter than 1 + 3·coherence m merge into their neighbour.
- A fragment shapes an episode only where the body actually stays near it.

*Modifiers inside an episode.*
- Section width and height are averaged per episode (65 %).
- Meditative movement gives a wider smoothing window and half relief.
- Cautious / bass stepping gives a 0.85× lower section and thicker walls.
- Reach raises the envelope; crouch compresses it.

*Surface traces (B12).* At most ONE effect per episode: striations, radial fluting, panel rhythm, swelling, torsion or folds. The previous six-term sum was removed.

*Reductions.*

| Element | Before | Now |
|---|---|---|
| Revisits | membrane layers | thicker floor |
| Alternative routes | all enveloped | only ≤ 2 routes ≥ 3 m get an envelope; the others stay floor bands |
| Junction discs | at every direction change > 50° | replaced by ≤ 4 angular breaks per strand (> 70° turn or reorientation, ≥ 3 m apart): landing plate + wall gap |
| Pockets | stacked shells | one pocket per held fragment |
| Thresholds | layered frames | one frame per crossed fragment |
| Wrapping walls | one per strand | one per engaged wall / sculptural element |

*Pocket forms.* The form follows the fragment and the interaction:
- furniture → dwell node + seat ledge
- circling → ring pocket
- curtain → veil pocket
- stair / platform → terraces
- suspended → overhead ring
- wall / sculptural → arc pocket

*Plinths.* Stairs → stepped (≤ 4 steps); ramp → inclined; platform → raised slab.

*Every episode component records:* family, character, evidence (the movement measurement that triggered it), surface, modifiers, section and height.

*Stats.* New fields `families` (length per family) and `character` (top three, e.g. "stepped + linear + veiled"). The existing field names are kept.

**Parameters.**
- Ranges tightened so that high values stay coherent: width .7–1.4; expansion / sectional / vertical / gesture 0–1.2; spacing .8–2.5; repetition 0–1; density .6–1.6; openings 0–1.2; pause .5–1.4; levels 0–1.3; imprint 0–1 (default .7).
- "Surface continuity" became **Formal coherence** (Spatial Flow, default .6), which sets the minimum episode length.
- The rule texts (RULES_B) and tips describe the new mapping.

**COMPARE / GENERATE (`studio.js`, `style.css`).**
- View captions show the form character.
- A **Form character** bar per explorer shows the share of circulation length per family, with labelled segments. Goal is read as "directed · selective", Choreographic as "exploratory · diverse".
- Two bars were added: Form families and Fragment reinterpretations.
- Advanced table rows were renamed: episodes, angular breaks, plinths, wrapping walls, surface traces.
- Layer tips were updated.
- The COMPARE structure is unchanged.

**Tests.** Headless autotest: **AUTOTEST OK, 75 checks**. New checks:
- one family, one surface effect and the evidence for every episode
- readable character (≤ 3 families)
- component count ≤ 40, also with all expressive sliders at maximum
- Choreographic has more components and pockets than Goal
- defaults restored → identical hash
- form-character bars rendered

Results (default session):

| Explorer | Before | Now | Character | Episodes |
|---|---|---|---|---|
| Choreographic | 54 components / 9802 faces | 24 components / 8286 faces | stepped + circular + rhythmic | dwell, stepped, arc veil around the circling at the curtain, ribbed |
| Goal-Oriented | 12 components | 10 components / 4512 faces | stepped + linear + veiled | linear 6.7 m, veil 6.1 m, stepped 6.8 m, ribbed 5.6 m |

Screenshots of GENERATE, COMPARE and a close-up were checked.

**Limitations.**
- The family thresholds (dwell 1.5 s, winding 270°, twist 0.45, turn 0.45 rad) are design choices and were not calibrated.
- In this session Goal and Choreographic both show four families. Their difference reads through the family mix, the number of fragment reinterpretations (3 vs 7) and the routes and breaks, not through the family count.
- Turning and torsion did not occur in the default performances, so those forms were exercised only by code path, not seen in screenshots.
- A dwell zone over an element the performer stood on sits at the raised level.
- Backups of the previous files: scratchpad `backup_v5/`.

---

## 2026-12-04 — Targeted refinement of 05 PROJECT, 06 GENERATE, 07 COMPARE

**Scope.** Only the points the designer requested were changed. No dependencies, no downloads, no catalogue changes, so the validator was not required. The two reference images mentioned in the brief were not attached; the surface traces and trajectory style follow the written description.

**Sound (05).**
- "Play active sounds" streams only the four recordings configured in `config/external_datasets.json` › SND: `Masaüstü/sound`, files `rythmic.mp3`, `meditative.mp3`, `high-pitched.mp3`, `Bass.mp3`. Each source row shows its file name.
- Mode A was removed, and with it R11, the only other audio path (archive ASC recordings).
- Sounds now change the travel gait inside a 7.5 m zone (`SOUND_GAIT` in `sensory.js`), scaled by sensory responsiveness:
  - rhythmic: periodic weave and speed pulse
  - meditative: × 0.55 speed, high turn cost (smooth)
  - high-pitched: sudden reorientations, logged as events
  - bass: stop-go cautious stepping
- Config: the bass `rhythm` / `response` values in `choreography_vocabulary.json` were changed to cautious (tempo 0.8, orient-first). This follows the designer's definition. The indexed bass profile, which ranks segments, is unchanged.

**Light (05).**
- Light influence now applies only inside the drawn cone (9 m, ±0.55 rad). It used to apply with a 7 m falloff over the whole stage.
- Inside the cone the gait follows the colour (`LIGHT_GAIT`): red forceful run, yellow playful loops, blue slow withdrawal, green steady, purple meandering with hesitations, grey near stillness.
- Entering and leaving a cone are logged as events.

**Plans.** PERFORM and PROJECT plans show:
- a light-coloured halo where a performer was inside a cone
- sound marks: rhythmic ticks, meditative halo, bass step beads, high-pitched chevrons
- a legend listing only the effects present
- element tags (id + subtype) at every footprint, also in faint plans and as ids in the mini source maps

**Choreography retrieval (Choreographic Explorer).**
- Travel between fragments is plain locomotion: walk, run (> 1.55 m/s), pause, careful step, reorient. Approach, move away, move between, follow edge and change direction are also performed as locomotion.
- A dataset segment is retrieved only during an interaction, from the movement family of the fragment type: level change, platform, threshold, furniture, boundary, sculptural, overhead (`FAMILIES` in `sensory.js`).
- Eligible segments are labelled with the interaction itself (if there are ≥ 3), otherwise labelled with a family term and scoring ≥ 0.5 for the interaction. Within that pool, the score still uses interaction, qualities, light and sound.
- If no segment fits, the articulation is simulated and logged as `choreo_none`.
- Pose panels say which case applies.

**GENERATE (06).**
- The fragment-preserving mode was removed from the UI and code: the mode radios, `generate()`, the rules R1–R12 and the R11 audio analysis.
- New rule **B12 surface imprints** with a "Surface Traces" group (Imprint depth 0.8, Trace grain 0.5). Membranes and ribs are displaced radially by what the body did at each node:
  - flow → longitudinal flutes
  - repetition → periodic embossing
  - dwell → crown swelling
  - push / lean / touch / reach → a dent on the contact side
  - reorientation → creases
  - careful steps → stipple
- Pockets are dimpled in proportion to hold time.
- Membrane rows are densified to 0.15 m. Each membrane records its imprint measures.
- Original fragments appear only as flat, translucent, labelled 2D footprints (`fragmentRefs`, `fragmentLabels`), with thumbnails in the Original Composition view.
- Trajectories are layered ribbons:
  - a faint haze that widens where the body slowed
  - a core line
  - dwell blooms
  - direction chevrons every 1.6 m
  - older parts are fainter

**COMPARE (07).** The structure is unchanged. All four panels use the 2D references and ribbons, and the captions are shorter.

**Tests.** Headless autotest on the real datasets: **AUTOTEST OK**. New checks:
- **Sound files:** four recordings served byte-identical from the sound folder.
- **Playback:** the active source S2 creates a playing Audio element from `/api/sound`.
- **Sound gait** (Goal-Oriented Explorer, in zone):

  | Sound | Mean speed (m/s) | Turn | Reorientations | Step share |
  |---|---|---|---|---|
  | Rhythmic | 1.25 | 0.162 | 0 | 0 |
  | Meditative | 0.96 | 0 | 0 | 0 |
  | High-pitched | 1.12 | 0.487 | 3 | 0 |
  | Bass | 0.83 | 0.116 | 0 | 1.0 |

- **Light gait** (Choreographic Explorer, in the L1 cone): red 0.99 m/s, grey 0.64 m/s, cone entries logged.
- **Choreography retrieval:**
  - all retrieved segments are in the fragment's family
  - no segment while travelling, which was walking only
  - families used: E1 furniture, E2 threshold, E3 level
  - 12 of 20 videos used
- **Imprints:** 36 imprinted nodes for the Choreographic Explorer and 12 for the Goal-Oriented Explorer; Imprint depth 0 changes the hash; restoring it restores the hash.
- **2D references:** all fragment pieces are flat (z < 0.02), with one label per element.
- **Earlier checks:** reproducibility, override, variation and traceability all still pass.
- **Screenshots** of PROJECT, GENERATE (overview and close-up) and COMPARE were inspected. Fixed after inspection:
  - stacked haze on repeated circles
  - a caption overlap
  - a crash on zero-size hidden canvases

**Limitations.**
- The gait tables are project-defined interpretations of the vocabulary associations.
- The dataset still contains no locomotion segments, so walking and running use the simulated skeleton.
- In this example the Choreographic Explorer spends 92 % of its time interacting, mostly at the bench, so little of its locomotion is visible.
- The imprints are visible in shading, but the canvas painter's renderer does not resolve self-intersections.
- Blender MCP was not re-run.

---

## 2026-12-04 — Spatial Transformation Studio (06 GENERATE, 07 COMPARE)

**Scope.** Only 06 and 07 were rebuilt. Earlier stages were unchanged apart from one robustness fix: `sensory.js` source plans no longer draw on hidden canvases. No dependencies, no downloads, no catalogue changes.

**Translation system (`generate_b.js`, rules B1–B10).** Both personalities and both modes share it, with the same parameters. It is deterministic, with a geometry hash per personality.
- **Trajectory → circulation.** Turn-preserving smoothing (turns > 35° kept) feeds a centripetal Catmull–Rom spline with adaptive spacing.
- **Returns (B9).** Returns to built circulation add layered membranes instead of new masses. Stretches that rejoin become alternative routes.
- **Body descriptor per sample.** This is the source of articulation:
  - Choreographic Explorer: MediaPipe percentile ranks of the selected dataset segments (DATASET).
  - Goal-Oriented Explorer: procedural skeleton (SIMULATED).
  - Both use the assumed 1.75 m body.
- **Body → section (B2/B7/B10).** The descriptor drives section width (expansion), height (body top, reach/jump up, crouch/floorwork down), floor level and lean/twist.
- **Speed and repetition → rib rhythm (B3).**
- **Membranes (B4).** Membrane arc follows slowness. Bays open with speed, crossings, junctions and reach; continuity closes isolated gaps; curtain fragments fold the membrane.
- **Holds → open pockets (B6).** Furniture leaves a seat ledge, stairs/platforms leave steps, curtains a folded translucent shell, and further visits add shells.
- **Other events.** Crossings → threshold frames (B5); turns → junctions (B8); level changes → stepped plinths (B7); engaged walls/sculptural elements → curved boundaries.
- **Retired.** B11 (direct acoustic modulation) and R10 (trace ribbons, pause miniatures). Light and sound now act only through movement.
- **Mode A** keeps the transformed fragment silhouettes (R1–R9) and adds the movement core with lower enclosure.

**Studio UI (`studio.js`, `index.html`, `style.css`, renderer in `app.js`).**
- **Controls.** Five collapsible groups of 18 sliders, each tied to a rule; tooltips; Advanced Settings with exact rules and values.
- **Buttons.** Generate Both, Reset, live preview, Save / Export (OBJ/MTL with neutral `arch_*` materials, translucent membranes `d 0.4`), Blender MCP.
- **Layers.** 7 layer toggles.
- **Progress slider.** Original → Choreography → Skeleton → Envelope → Final.
- **Event strip and picking.** Click an event or a component to highlight the recorded links.
- **Renderer.** Light architectural theme, ground shadows, soft occlusion; perspective / axonometric / plan / section / reset with synchronised cameras.

**COMPARE.**
- The four-part structure is kept, with the architectures enlarged.
- Trajectory and fragment toggles.
- Nine comparison bars from actual data. Colours #3d95e6 / #e2557a were validated with the dataviz palette script; the legend and tooltips carry identity.
- Fragment → Movement Event → Component chain with cross-highlighting.
- Advanced Analysis: mesh statistics, table view, full traceability.

**Tests.** `/?autotest=1`, headless Chrome, real IDE + CHO data: 50 checks pass. Generate-specific checks:
- Identical geometry on regeneration, after a variation round-trip, and after an override reset.
- Geometry changes with the Enclosure parameter, a light switched off (via re-simulated movement), Choreographic Variation 8, and changed curtain invitations.
- Every component references real events and fragments.
- Built circulation ≤ distance travelled.
- Articulation is dataset for Choreographic and simulated for Goal-Oriented.
- Mode A works.
- Progress, layers, picking, views and COMPARE all work.

Example results:

| | Goal-Oriented | Choreographic |
|---|---|---|
| Components | 4 | 25 |
| Built circulation | 17.2 m (from 18.9 m) | 24.8 m (from 85.9 m) |
| Pockets / thresholds / junctions | 1 / 0 / 0 | 5 / 1 / 7 |
| Layered nodes / alternative routes | 0 / 0 | 37 / 1 |
| Section variation | 0.06 | 0.33 |

Screenshots of GENERATE (modes A and B) and COMPARE were inspected.

**Bugs found and fixed.**
- Node distances returned NaN, which disabled return detection. Fixed by giving nodes indexed coordinates.
- Bay lengths at route joints were wrong.
- Pockets and plinths were oversized.

**Limitations.**
- The canvas-2D painter's renderer has approximate shadows/occlusion and no true intersections.
- Body-to-architecture mappings are design interpretations; dataset ranks are relative percentiles.
- The Goal-Oriented run is very short in this example (1 interaction), so its architecture is minimal.
- Blender MCP was not re-run in this test.

---

## 2026-12-04 — Second iteration and refinement of the existing interface

**Scope.** Refinement only; no redesign. No new dependencies, no downloads, no catalogue changes.

**01 SELECT.** "Pending" labels and card text removed; counter "Pinned Images · NN". Category chips run CLIP ViT-B/32 zero-shot (prompt ensembles per element category) over a cached IDE image index in `data/derived/immersive_design_elements/clip_index/` (205 images, manifest recorded). Free-text search is CLIP text→image.

**02 EXTRACT.** Segmentation stays SAM 2.1 (`sam2.1_b.pt`, CPU). The UI and `/api/models` (`sam3`) state why SAM 3.1 is not active (gated checkpoint, no token; driver < 528). Compact expandable fragment cards; settings only for the open card. Vocabulary v2 (`config/choreography_vocabulary.json`): 38 movement IDs in four groups, 10 qualities, no synonyms, aliases for old IDs; 8 element categories with subtypes, footprints and feasibility. A CLIP subtype suggestion is attached to each cutout (`type_suggestion`); suggestions never overwrite designer choices. Remove (×) for pins and fragments with Undo, synced across stages. Light/sound sources: independent ON/OFF, default OFF, configuring never activates; compact clickable stage plan. Inactive sources have no effect anywhere.

**03 COMPOSE.** 3D view and depth/permeability controls removed. Position, rotation, width, length, scale, influence (plus curvature/top/clearance where relevant). Distinct footprints per subtype; source states shown; inactive sources draw no fields.

**04 PERFORM.** Exactly two EXPERIMENTAL personalities as config files on shared infrastructure: `config/personalities/goal_oriented_explorer.json`, `config/personalities/choreographic_explorer.json`. New engine `src/interface/static/behaviour.js`: invitations become concrete keyframed interaction programs (sit, climb, pass through, move under…); interest, novelty, boredom, revisits, interruptions, sensory modulation. Only the Choreographic Explorer selects choreography segments (temporally continuous). The goal pull rises steeply after the personality's time budget so every run ends. Stimulus → Fragment → Movement timeline. "Seed" renamed "Choreographic Variation".

**Choreography dataset.** `external_register.py` registers each `<base>_frame_<n>.png` series as one frame-sequence row. `choreography_index.py` indexes non-derived sequences (CHO-00056, assumed 25 fps, flagged) and adds quality scores; rescan from the UI. Index: 20 sources, 503 segments.

**05 PROJECT.** Sound-category selection removed; ON/OFF of the 02 sources as a temporary override that re-runs both personalities. Choreographic Explorer pose = DATASET (MediaPipe 2D landmarks of the selected segment, local articulation only); Goal-Oriented = SIMULATED procedural skeleton; trajectories simulated for both; labelled. Two-agent visibility toggles.

**06 GENERATE / 07 COMPARE.** Motion source only "Simulated Agents — Assumed Body"; two outputs; Blender variants renamed. COMPARE: two profiles, extra rows (interactions, distinct movements, level changes).

**Tests.** `/?autotest=1` (headless Chrome, real IDE + CHO data): 28 checks pass — category search, SAM on 3 IDE images, subtype changes keep designer choices, feasibility, remove/undo, sources default OFF, no 3D in COMPOSE, two personalities differ, only active sources influence, only the Choreographic Explorer uses dataset segments, variation 7 ≠ 8, PROJECT override recompute/reset, single motion source, save, two profiles. Example run: Choreographic 32 interactions / 14 distinct movements / 217 s; Goal-Oriented 1 interaction / 12.8 s. Screenshots of all stages inspected. `validate_catalogue`: 12 pre-existing missing-raw-file errors, unchanged.

**Limitations.** SAM 3.1 not available. CLIP subtype suggestions are weak for some images (p < 0.3 falls back to geometric typing). Personalities are project-defined behavioural rules, not validated models. Dataset poses are 2D only. Each autotest run adds fragments to the test session.

---

## 2026-12-03 — Spatial, light, sound and choreography integration (SELECT · EXTRACT · COMPOSE · choreography selection)

**Approved by the designer:** SAM 3.1 + CUDA torch; register the designer datasets as local-study, rights-unclear, pending; run MediaPipe on the choreography videos; choreography shapes the existing Navigator/Explorer agents.

**Datasets (read in place, never copied or modified).** `config/external_datasets.json` names three Desktop folders. `src/datasets/external_register.py` → `data/external_register/{IDE,CHO,SND}.csv`, keyed by SHA-256, with duplicates marked:
- IDE: 205 stage-element images.
- CHO: 54 files, of which 19 are unique videos; `Exercise1949_512kb.mp4` is a byte-identical copy and is skipped. The 34 stills are registered but not used as choreography.
- SND: 4 sound-category recordings.

Every row is `pending`, `reference_only`, licence "rights-unclear – local academic study only". The register is separate from `data/catalogue/` and never counts toward 500. Correction: the AIC / Met / Prelinger items among them are in fact openly licensed.

**Choreography index.**
- `src/analysis/choreography_index.py` runs MediaPipe Pose (full) at 5 fps and detects shot cuts.
- Continuous 2–6 s segments are cut inside one shot, never across a cut or a detection gap.
- The index holds 499 segments. Each records video, start/end source frame, duration, 22 measured features, dataset percentile ranks, scores for all 63 taxonomy terms, 6 colours and 4 sound categories, and multi-label labels.
- Movement labels are measured-feature proxies, threshold 0.8.
- Emotional and sound labels are INTERPRETIVE, threshold 0.66, status "proposed". They are reviewable in `data/derived/choreography/label_review.csv` (add/remove).
- Outputs: `index.json`, `pose/*.json`, `manifest.json` (model SHA-256, parameters). The run takes about 7 min on CPU.

**Vocabulary.** `config/choreography_vocabulary.json` is shared by Python and the UI. It holds:
- taxonomy A–E (63 terms) with feature profiles; proxy terms are flagged;
- 9 interpretive element types with suggested movements;
- 6 light colours and 4 sound categories, with the designer-defined qualities and direction responses;
- default sources.

**Interface.**
- **SELECT:** dataset switch (Immersive Design Elements / Anatomy). The `◎ pin elements` lightbox places several element pins per photo.
- **EXTRACT:**
  - Each pin is a positive SAM point prompt; refine with +/− points.
  - The fragment records `pin`, `image_size` and `source_licence`.
  - The Fragments panel has Spatial / Light / Sound tabs: element type plus multi-select movement chips (suggested ones dashed), 4 light colour swatches, and 4 sound category selectors with ▶ preview of the real recordings.
- **COMPOSE:**
  - The plan shows abstract 2D areas by type (hatched wall, curved band, platform, dashed suspended, organic contours, passage with arrows, obstacle, column, dotted membrane) plus an adjustable influence area.
  - Light cones are drawn at NW/NE/SW/SE and sound arcs at N/E/S/W, editable in place.
  - Agent collision now uses these footprints. Platform = climbable, suspended = pass beneath, membrane, and SOLID types keep the silhouette's column profile, so openings survive.
  - Drag, rotate, scale and remove are preserved. The 3D view is unchanged.
- **Choreography selection** (`src/interface/static/sensory.js`), at each moment of a run:
  1. Movement terms of the fragments whose influence area contains the body.
  2. Colour and sound weights from source proximity, 1/(1+(d/7 m)²).
  3. Weighted compatibility score per segment, with a continuity bonus for the next segment of the same video.
  4. Seeded random choice inside the compatible subset.
  5. Direction: a stimulus is chosen by proximity, then a response mode (approach/avoid/orient/orbit/oblique) from its colour or category, modulated by the segment's directness.
  6. The segment's ranks modulate speed, pauses, turning and noise of the existing agents.

  Every selection is logged, with score parts and reasons.
- **PROJECT:** agent pose panels show the selected segment's MediaPipe landmarks over the original video frame. Source recordings play looped, with volume by distance.
- **GENERATE / COMPARE:** unchanged; they receive the new runs.
- **Save:** element pins, sources and positions, and choreography selections.

**SAM.**
- The server selects `SAM3Predictor` when the configured checkpoint is `sam3*`. Ultralytics 8.4.183 supports `sam3.1_multiplex.pt` for point/box prompts. It picks CUDA when torch sees a GPU.
- **Not yet active.** The checkpoint is gated (the designer must download it), and the CUDA install is blocked by GPU driver 462.75. SAM 2.1-B on CPU is still in use.

**Tests.**
- `/?autotest=sensory` on the real datasets: OK.
  - 2 IDE images and 3 element pins gave 3 SAM fragments (types suspended / wall / organic).
  - Tabs: 24 swatches and 4 sound selectors.
  - 2D compose footprints are rasterised.
  - Runs: Navigator 8 segments from 5 videos; Explorer 30 from 8; Explorer (high curiosity) 30 from 8.
  - Seed 8 gives a different choreography than seed 7.
  - Segment poses load; GENERATE gives 4/16/16 pieces; COMPARE trace has 36 rows; session saved.
- All new endpoints were smoke-tested.

**Limitations.**
- Features come from single-camera video, so camera motion, crowds and cuts contaminate them.
- Section E (interaction) terms are proxies.
- CLIP semantic search covers only the Anatomy archive.
- Test session `EXAMPLE_SENSORY_CHOREO` holds FRG-001–003 from an earlier headless run that produced no output.
- The legacy `/?autotest=compare` was not re-run: it would append fragments to `EXAMPLE_DOOR_STAIR_TENT`, and its source AOS-SRC-00012 is among the missing raw files.
- **Validator: 12 errors.** Catalogue raw files are missing from the project: 10 AOS images and COS-SRC-00001 / 00011. They were moved out of `data/*/raw/` (not by this work); 11 of them now appear in the Desktop dataset folders.

---

## 2026-11-24 — GENERATE mode B: spatial-language-driven generation (primary)

`src/interface/static/generate_b.js` adds mode B to GENERATE. Mode A (fragment-preserving) stays selectable.

**Spatial language.** Interpreted from the SAM contours and silhouette footprints: curvature/angularity, opening width, clearance, permeability, rhythm, step height, verticality, hierarchy, enclosure, and a material palette from cutout colours. Each property lists its source fragments.

**Generation.** The language is combined with each personality's movement (smoothed and simplified spine, slowness, dwell zones, turns, crossings, influence) and with body measures (MediaPipe or assumed). New procedural meshes come from rules B1–B11 with editable k/min/max:
- circulation deck;
- superellipse rib-vaults whose exponent comes from angularity;
- membrane bays with voids;
- threshold portals at crossings;
- dwell rooms with gates, a dome or flat roof, and an oculus;
- raised levels from step height × dwell, with ramps;
- pivot columns at turns;
- bypass routes over detours and spurs to off-route elements;
- torsion and roof undulation from twist and hand path;
- optional acoustic rib rhythm.

**Example** (doorway + stair + tent):
- **Navigator:** 1 straight vault, 1 threshold, no rooms.
- **Explorer:** 3 thresholds, a room raised 1.34 m, 2 pivots.
- **Curious Explorer:** a room at 1.6 m, 6 pivots and 1 bypass.

COMPARE shows the original fragments, the choreography and the three new architectures, plus a trace table: component ← rule ← language property (fragment/archive) ← movement/body measure ← agent. The OBJ/MTL output holds real meshes (1.3–2k faces per variant) and was built in Blender via MCP.

---

## 2026-11-24 — Research-guide integrations (approved: pose, audio ML, CLIP, Blender MCP, Ollama)

**Installed:**
- `mediapipe` 1.2.3 (installed with `--no-deps` so the existing OpenCV 5.0 is kept), `soundfile`, `mcp`, `blender-mcp`.
- Models in `models/mediapipe/`: `pose_landmarker_full.task` and `yamnet.tflite` (SHA-256 recorded in processes.csv).
- Ollama model `qwen3:4b-instruct`. The `qwen3:4b` thinking variant is too slow for tool loops.
- MCP for Blender add-on, bundled version, installed in Blender 5.2's user add-ons folder. It binds to localhost only; integrations and telemetry are off.

**Analysis (L4 `ml_output` rows in derived.csv; validator 0/0):**
- **Motion Interpreter** (`src/analysis/motion_interpreter.py`): all 11 COS films. Time-stamped landmarks with confidence; low-confidence frames are flagged and excluded.
- **Sound** (`src/analysis/audio_interpreter.py`): all 67 ASC recordings with YAMNet labels and measured energy. Only 11 of 67 acquisition keyword tags are confirmed by YAMNet's top-5 labels.
- **Archive Curator** (`src/analysis/archive_search.py`): CLIP ViT-B/32 index of 73 AOS images, from the local cache, offline.

**Execution:**
- **Geometry Executor** (`src/geometry/blender_bridge.py`): the backend is an MCP client of `blender-mcp` over stdio and calls `get_scene_info` and `execute_blender_code`. Blender imports the session OBJ/MTL files, saves `blender_scene.blend` and renders `blender_render.png`.
- **Local agent** (`src/agent/local_agent.py`): Qwen3 4B instruct with Ollama tool calling (search_archive, list_motion_films, describe_motion, describe_sound, build_in_blender). Calls are logged to `<session>/agent_log.jsonl`.

**Interface:**
- CLIP semantic search and analysis status in SELECT.
- Real MediaPipe skeletons next to the simulated poses in PROJECT.
- A body/motion source selector in GENERATE: measured film values drive R1, R8, R9 and the new R12 (hand-trajectory relief).
- A Blender MCP button in COMPARE and a header agent bar.

**Ollama GPU:** Ollama had picked the Intel UHD GPU through Vulkan (0.4 tokens/s). It now runs on the RTX 3060 with the user environment variable `GGML_VK_VISIBLE_DEVICES=1` (about 15–19 tokens/s).

---

## 2026-11-24 — Shape-preserving geometry pipeline (designer correction)

The interface now keeps the SAM silhouette from EXTRACT through COMPARE:
- **Extract:** cached SAM 2.1 embedding, +/− point and box prompts, a mask preview overlay, and explicit confirmation. Confirmation saves the RGBA cutout, the mask PNG, contour rings (outer contours and holes) and provenance.
- **Compose:** each fragment becomes a 2.5D slab, an extrusion of the real contour. The designer sets the depth; the physical height is an assumption.
- **Footprint:** derived from the silhouette's column profile (blocked, pass beneath with clearance from the mask, membrane, or climbable).
- **Agents:** they move on that footprint. A float32 Dijkstra bug that had truncated the goal field (also present in the earlier version) is fixed.
- **Generate:** rules R1–R11 have editable k/min/max. They cut, bend, scale, echo or array the silhouette slabs; textures stay registered to the cutout.
- **Variations:** Navigator, Explorer, and Explorer (high curiosity).
- **Export:** OBJ+MTL. Caps are a 5 cm raster with UVs mapped to the cutout; sides follow the contour exactly.
- **Compare:** a five-view comparison with a trace table (component ← rule ← measurement ← agent ← element ← fragment/mask ← archive source).
- **Example session:** `data/interface_sessions/EXAMPLE_DOOR_STAIR_TENT` (doorway AOS-SRC-00012, staircase AOS-SRC-00065, tent AOS-SRC-00008).

**Limitations:**
- Poses are simulated (no pose model).
- Audio rule R11 measures onsets via WebAudio and is off by default.
- Recorded-body mode is an import point only.
- Fragments in older sessions lack contours and are shown as labelled rectangles.

---

## 2026-11-24 — Automated acquisition + seven-stage interface vertical slice

**Acquisition** (designer instruction 2026-11-23; `src/acquisition/auto_acquire.py`; all sources `pending`, authority recorded in each provenance log):
- AOS-BAT-00003 (AIC is_public_domain + Cleveland CC0; spatial/scenographic vocabularies, diversity caps): 60 registered.
- COS-BAT-00003 (Internet Archive, curated PD collections only: Prelinger / home movies / FedFlix): 10 registered, 4 had no file under 90 MB. Uploader-declared IA film licences outside these collections were rejected as rights-unclear (TV, DVD rips, news).
- ASC-BAT-00003 (Internet Archive sound effects / field recordings with explicit PD, CC0, CC BY or CC BY-SA licences): 65 + 2 check items registered; 5 had no file within limits.
- Totals: AOS 73 (1 accepted), COS 11, ASC 67. Validator: 0 errors.
- Blocked, not bypassed: Met (bot protection); Wikimedia Commons (UA policy needs a project contact, so the 13 designer-selected COS-BAT-00002 films wait); Freesound originals (login); Sketchfab (token); V&A (non-commercial).

**Interface** (`src/interface/server.py` plus `static/`): a working vertical slice across 01 SELECT to 07 COMPARE.
- Real archive thumbnails and pinning.
- SAM 2.1 point/box segmentation and YOLO26n box prompts. These use local weights listed in `config/interface_models.json`; the manual-rectangle fallback is labelled. Measured mask features drive rule-based affordance suggestions that the designer can edit.
- Composition with a derived form family and 3D view.
- Navigator and Explorer: rule-based, seeded agents on a Dijkstra field.
- Trajectory replay with SIMULATED procedural poses, and sound invitations from ASC sources.
- Explicit movement-driven transformation rules producing 3D plus `.obj` output.
- Comparison with metrics and a piece → movement → fragment → archive trace table.
- Sessions are written to `data/interface_sessions/<id>/`.
- Headless end-to-end check (`/?autotest=compare`) passed.

**Limitations:**
- No pose model is installed, so poses are simulated and archive films are not analysed.
- CLIP is not yet used for relevance.
- YOLO COCO labels are generic.
- `SMOKE` and `AUTOTEST` session folders are test outputs.

---

## 2026-11-23 — Phase 01: Bulk image acquisition ready; A/V acquisition sets prepared

- **No designer decision files exist yet**, so **nothing was downloaded**. Dry-runs of AOS-BAT-00001/00002 report "No designer decision file".
- New `src/acquisition/acquire_images.py`:
  - reads `review/decisions_<batch>.json`; acts only on explicit `select`/`select_accept`;
  - Met/AIC/Cleveland only; re-checks each provider's current licence record (saved as evidence);
  - de-duplicates by key and checksum;
  - resumable download (AIC with its `AIC-User-Agent` header); header-verified image;
  - registers through the existing manifest + journal into `data/anatomy_of_space/raw/{drawing|image}/<item_id>/`;
  - `review_status = pending`; `select_accept` is applied only with `--apply-accept-on-success`.
  - Account (Sketchfab), restricted (V&A) and Commons candidates are listed as "other route".
- `http_client.download_resumable` accepts provider headers.
- Tests: new `tests/test_acquire_images.py` (6). **All suites 62/62.** Validator 0 errors.
- **Proposed A/V acquisition sets** (`review/proposed_acquisition_set.csv`; proposals only):
  - **COS-BAT-00002:** 13 of 30 (3 archival, 9 traditional/everyday, 1 traditional); 4 large videos as 480p access copies.
  - **ASC-BAT-00002:** 14 of 24 (6 invitation, 6 body–element, 2 spatial; bells reduced to 3).
  - Duplicates, excerpts, irrelevant and rights-unclear items are excluded but kept in discovery.

---

## 2026-11-23 — Phase 01: Multi-catalogue discovery milestone (metadata only)

- **Discovery extended:** Cleveland Museum of Art (CC0), V&A (non-commercial = restricted), Wikimedia Commons search (image/video/audio; media via manual import). Candidates already proposed in other batches are skipped.
- **New batches:** AOS-BAT-00002 (38), COS-BAT-00002 (30), ASC-BAT-00002 (24). 0 failed queries. A live duplicate was caught: Commons offered the already-registered *Danse serpentine* (rejected as COS-SRC-00001).
- **Claude proposals** (`review/quality_notes.csv` per batch; metadata only; separate from designer decisions): irrelevant, duplicate (same work/excerpt), rights_unclear, sensitive, weak, relevant.
- **Galleries:**
  - "Apply proposals to undecided";
  - grouped actions on visible cards that **never override existing decisions** and **never select restricted or reference-only items** (checked headless on AOS-BAT-00002);
  - audio players;
  - a proposal filter.

| Batch | Discovered | Eligible | Restricted | Reference-only | Duplicates | Proposed select / judge / reject / contextual |
|---|---|---|---|---|---|---|
| AOS-BAT-00001 | 29 | 28 | 0 | 1 | 0 | 21 / 5 / 2 / 1 |
| AOS-BAT-00002 | 38 | 24 | 12 | 2 | 0 | 12 / 11 / 6 / 9 |
| COS-BAT-00002 | 30 | 26 | 0 | 4 | 4 | 14 / 6 / 4 / 6 |
| ASC-BAT-00002 | 24 | 24 | 0 | 0 | 2 | 15 / 1 / 8 / 0 |

- **Tests:** 56/56. Validator: 0 errors. Registered catalogue unchanged (AOS 1 accepted, COS 1 pending, ASC 0).

---

## Earlier next-step note

**Designer visual review of the AOS-BAT-00001 contact sheet** (`data/catalogue/batches/AOS-BAT-00001/review/contact_sheet.html`), then export the decisions. No downloads until the decisions are applied and acquisition is approved. COS-SRC-00001 stays pending.

---

## 2026-11-23 — Phase 01: AOS-BAT-00001 discovery (runs 01–02), contact sheet, ASC pilot preparation, Phase 02 audit

### Discovery
- New `src/acquisition/discovery.py`: Met, AIC, Openverse and Sketchfab metadata; licence and rights rules; identity-based duplicate checks; per-item evidence; archives earlier runs.
- **Run 01:** 33 candidates. Its output was **deleted by mistake** before run 02. The console log was recovered and the candidate list reconstructed (`discovery_runs/run_01/RUN_01_RECONSTRUCTED.md`). The 33 evidence files, manifest and log are lost.
- **Run 02 (preserved):** 29 unique candidates.
  - Categories: A 12, B **1**, C 6, D 6, E 4.
  - Providers: Met 15, AIC 7, Sketchfab 6, Openverse 1.
  - Eligibility: eligible 22, requires account 6, reference_only 1.
  - **Contemporary eligible: 0.** 10 of 12 Openverse queries failed (504/500). Missing categories are reported, not filled.
- Claude's metadata-based quality notes (`review/quality_notes.csv`, proposals only): 21 relevant, 5 weak, **2 irrelevant** (C011 intaglio, C029 TV remote), **1 sensitive** (C027 Cameroonian stool).
- Report: `docs/AOS-BAT-00001_DISCOVERY_REPORT.md`.

### Contact sheet
- `src/acquisition/contact_sheet.py`:
  - cards with licence, eligibility, rights, relevance and duplicate badges;
  - keyboard decisions; reference_only cannot be selected;
  - JSON export of decisions;
  - thumbnail fallbacks (Openverse → original image; AIC → provider's blurred preview), then a note. A card is never removed.
- **Headless check:** 29/29 cards; export OK. Thumbnails: Sketchfab 6/6, AIC 7/7 blurred preview, Met 0/15 in headless (the Met blocks headless browsers; it serves the image to a normal Chrome identity), Openverse 0/1.

### Tests
- New `tests/test_discovery_contact_sheet.py` (4): archiving, rerun keeps runs, embedding/escaping, broken thumbnails in a real headless browser.
- **All suites: 56/56.**
- Test-script defects found and fixed during the work: a too-broad XPath counted the page script; CRLF line endings in a temporary URL list made the manual HTTP check fail.
- Validator: 0 errors; registered catalogue unchanged.

### ASC-BAT-00001 preparation
- The three Freesound pages are saved as evidence. Licences confirmed: CC BY 4.0 for 122650; CC0 for 51140 and 555116.
- Formats: WAV / WAV / M4A. Durations and sizes recorded.
- **Originals need a logged-in Freesound account**; public previews are lossy. See `docs/ASC-BAT-00001_PREPARATION.md`.

### Phase 02 audit (read-only)
- RTX 3060 6 GB present, but **torch is a CPU build**; CLIP ViT-B/32 is already cached.
- Missing: mediapipe, audio libraries, pose weights, ffmpeg. See `docs/PHASE02_ENVIRONMENT_AUDIT.md`.

---

**None yet.** Awaiting approval of:
- Batch Workflow v2;
- AOS-BAT-00001;
- the ASC-BAT-00001 pilot;
- bringing Phase 02 forward;
- the four access and rights decisions.

COS-SRC-00001 stays `pending` until the designer has watched it.

---

## 2026-11-23 — Phase 01: Pilot close-out fixes; faster workflow proposed

### Part 1: batch completion fix
- `import_manual.py` now calls `update_batch_status` after a successful registration (and after a journal repair).
- Real COS-BAT-00001 status repaired by re-running `run_batch` on the finished batch. It made **no network request** (no new run-log events). `batches.csv`: paused → **completed**.
- Regression tests added: the batch is `completed` after import; it was `paused` before the import; re-running a finished batch repairs the status without network.
- The raw files are unchanged: Bibiena `f98f83ce…`, video `d7c658e9…`.

### Part 2: designer review preserved
- COS-SRC-00001 stays `pending`; COS-PRP-00004 (boundary_permeability) and COS-PRP-00005 (veil) stay `proposed`.
- New `src/catalogue/review_interpretation.py`:
  - `show` (record, file path, browser link, interpretations);
  - `open` (default player);
  - `decide <property> confirm|correct|reject` (keeps the original proposal; appends to review_log; confirming or correcting a family also fills `primary_mechanism_family` if it was unclassified).
  
  Source acceptance stays separate (`record_review`).
- Validator:
  - review entries may target properties;
  - review-status consistency now uses only `review_status=` entries;
  - a "corrected" interpretation needs a `corrected_value`.
- Schema enums: properties `verification_status` (adds proposed / confirmed); review action `confirm`.

### Tests
- **52/52 pass:** 23 validator, 12 runner, 12 import (incl. 2 batch-status regressions), 5 interpretation review.
- A test-design error was found and fixed during the run: the review tests first inherited all the import tests (12 spurious failures). The shared fixture was split from the tests.
- Validator on the real catalogue: 0 errors.

### Part 3: faster workflow (proposed, `docs/BATCH_WORKFLOW_V2.md`)
- **Compared with W1** (Selenium scraping: broad automated discovery, but no licence, duplicate or provenance handling) and **W2** (API + licence filter + manifest + immediate CLIP).
- **v2 stages:** discover → auto-verify → contact sheet (one review session per 25–50 items) → unattended acquisition → bulk acceptance (separate from selection) → per-batch ML → QC.
- **New proposed field:** `underlying_work_rights` for photographs of contemporary works.
- **Phase 02** to be brought forward, so ML runs per batch.

### Part 4: next batches (proposed, `docs/NEXT_BATCHES_PROPOSAL.md`)
- **AOS-BAT-00001:** 40 candidates.
  - Categories: 12 historical scenographic drawings · 10 contemporary scenography/immersive · 8 fabrics/membranes/temporary architecture · 6 3D objects · 4 frames/portals.
  - Providers: Met, AIC, Cooper Hewitt/Smithsonian, Commons, Flickr via Openverse, Sketchfab.
  - ≈ 90–550 MB.
- **ASC-BAT-00001:** the three Freesound sounds selected in principle (CC BY 4.0 + 2 × CC0), via logged-in manual download and a generalised import (WAV/M4A probes).

---

## 2026-11-23 — Phase 01: COS-SRC-00001 registered via controlled manual import

### Run
- Check-only (designer-supplied file): 11/11 PASS. Importantly, the **SHA-1 equals Wikimedia's `x-object-meta-sha1base36`** (`k3fm1wli8zdf8gpmszaszqp952nf2fs`), so the browser download is byte-identical to the file Wikimedia serves.
- Import (approved): same 11/11 checks, then registration through the existing manifest row and registration journal.

### Result
- **COS-SRC-00001**, *Danse serpentine (Lumière, 1897)*. One source; `retrieval_method = manual_download`; `review_status = pending`; `primary_mechanism_family = unclassified`.
- **COS-FIL-00001** (`access_copy`): `data/choreography_of_space/raw/film/COS-SRC-00001/Danse_serpentine_(Lumière,_1897).webm.480p.vp9.webm`; 5,300,127 bytes; SHA-256 `d7c658e97b1da390440fcfbba762351bee321933b9adb4bed54fb017492586d1`; read-only. The notes keep the original upload URL, its 158,536,940 bytes, 1366×1024 and Commons SHA-1 `afbad52b…`.
- **Properties:** width 640, height 480, duration 52.792 s (measured directly from the file). Interpreted values `mechanism_family = boundary_permeability` and `element_type = veil` stay **`proposed`** (author "Claude Code (proposal)").
- **Processes:** COS-PRC-00001 (acquisition, manual browser download) and COS-PRC-00002 (measurement). Candidate COS-CND-00001 → `acquired`.
- **Provenance:** `commons_api_videoinfo.json` (licence evidence) and `acquisition_log.json` (original upload, access copy, `acquisition_mode = manual_browser_download`, all import checks).
- **Manifest:** row 1 `registered` (COS-SRC-00001); row 2 still `skipped_duplicate`. The journal was removed; the inbox and staging are empty.

### Verification
- Validator: **0 errors** (1 expected warning: `derived` table not created).
- Counts: Anatomy L1 1 (counting 1/500); **Choreography L1 1 (counting 0/500 until accepted)**, L2 1; Acoustic 0.
- Tests: 45/45 pass. An independent `sha256sum` matches.
- **Bibiena AOS-SRC-00001 unchanged:** source, file, properties, processes, review log and raw-file SHA-256 are all identical to the pre-import snapshot.

### Issue found
- `batches.csv` still shows COS-BAT-00001 as `paused`: `import_manual.py` does not refresh the batch status after registering. Proposed fix: call the runner's batch-status update at the end of the import (and add a test). Not yet applied.

---

## 2026-11-23 — Phase 01: Manual-import workflow prepared (no import run)

### Decision
- Designer chose **manual browser download with controlled import** for this one pilot source. No automatic Wikimedia retry; User-Agent unchanged.

### Prepared
- `src/acquisition/import_manual.py`: 10 checks; `--check-only`; uses the existing COS-BAT-00001 manifest row and registration journal; stores the file under the provider's filename in `raw/film/COS-SRC-00001/` (any browser rename is recorded); marks `registered` only after the file is verified and stored.
- Reference values (headers-only HEAD, 18:22:20 UTC): 5,300,127 bytes; Wikimedia sha1base36 `k3fm1wli8zdf8gpmszaszqp952nf2fs`. Stored in `batch_definitions.py`.
- `run_batch.prepare_journal(..., manual=...)` records `retrieval_method = manual_download`, the browser filename, the checks and the acquisition mode in provenance. `media_probe` now also reads the WebM DocType.
- Created the empty folder `data/catalogue/batches/COS-BAT-00001/manual_inbox/`.

### Tests
- **10 new offline import tests:**
  - reproduces the 429 pause;
  - check-only changes nothing;
  - the import registers the same single source (`manual_download`, `access_copy`, original preserved, read-only raw, manifest registered, inbox emptied, journal removed, validator 0 errors);
  - a different browser filename is recorded;
  - another existing source is untouched;
  - wrong size / not WebM / checksum mismatch / two files / second import are all rejected with nothing changed.
- **All offline tests: 45/45 pass.** Real catalogue fingerprint unchanged.
- **Real check-only run (empty inbox):** 4 batch-side checks PASS (row waiting, not registered, licence evidence valid, same 480p URL); FAIL "0 files in inbox"; nothing changed.
- Validator: 0 errors.

---

## 2026-11-23 — Phase 01: COS-BAT-00001 implemented; live run paused by HTTP 429

### Implemented (standard library only)
- `src/acquisition/http_client.py`: retries with Retry-After and back-off; resumable `.part` download with Range; restarts if Range is ignored; size check.
- `src/acquisition/media_probe.py`: reads width, height and duration from the WebM header (measured from the file).
- `src/acquisition/adapters/commons.py`: Commons API request, parsing, 7 pre-download checks, source fields (the original↔transcode relationship is recorded).
- `src/acquisition/batch_definitions.py`: approved batch COS-BAT-00001 (2 rows: the film + a deliberate duplicate).
- `src/acquisition/run_batch.py`:
  - manifest checkpoints and three duplicate layers;
  - a **registration journal** with roll-forward repair. Multi-table writes are recoverable, **not atomic**; partial states are detected by the validator and repaired on the next run;
  - designer interpretations stored as `proposed`, with `primary_mechanism_family = unclassified`.
- `catalogue_io.write_rows/append_rows` accept a `catalogue_dir`; `schema.py` gained manifest fields and statuses.

### Offline tests (before any live test): 35/35 pass
- **Runner (12):**
  - a full run registers 1 source and skips the repeated row;
  - a re-run is idempotent (no requests, tables byte-identical);
  - an existing source is skipped without network;
  - identical content is flagged `possible_duplicate`;
  - licence failure and deletion-category cases download nothing;
  - an interrupted download resumes with Range;
  - a server ignoring Range restarts cleanly;
  - a crash after the journal and before the tables is repaired;
  - a **partial registration (2 of 4 tables) is detected by the validator, then repaired** without duplicated rows and without network;
  - 429 handling honours Retry-After;
  - the WebM probe works.
- **Validator (23):** unchanged, all pass.
- **Defect found by the tests and fixed:** after registration, the runner used a stale in-memory manifest and marked the batch `paused` instead of `completed`. It now re-reads the manifest checkpoint before each row and at the end.

### Live run (18:15–18:23 UTC)
- The live API metadata was verified, and all 7 checks passed: Public domain, Copyrighted=False, no problem categories, VIDEO, 480p transcode present, both URLs https on upload.wikimedia.org. The exact API response was saved as evidence.
- Row 2 → `skipped_duplicate` ("repeats manifest row 1"), with no request made.
- Row 1 download: **HTTP 429 "Too many requests" × 5** (Retry-After 120 s honoured 4 times). The runner stopped with row 1 checkpointed at `reviewed_accept` and the batch `paused`. No media or `.part` file was written.
- A separate HEAD request (headers only) returned 200, `content-length 5,300,127`, `accept-ranges: bytes`. A 1 KB ranged GET with Python's HTTP library also got 429. So the limit applies to media GETs from this client. The likely cause is Wikimedia's User-Agent policy, which asks automated clients to include contact information; our User-Agent deliberately contains none.
- The planned live interruption test therefore did not happen; only the offline interruption tests ran.
- Validator afterwards: **0 errors**. Choreography L1 = 0 (correct: nothing registered). The `batches` table now exists.

### Strategy update
- `COLLECTION_PROTOCOL.md §7.3` and `PROJECT_PLAN.md §4.4`: Anatomy also uses **website-based acquisition** (contemporary scenography, installations, fabrics, membranes, stage objects, fragments, drawings, 3D). Material is stored only with a licence or permission, and website terms must allow it. Creator, URL, evidence and context are recorded. Restricted items become contextual references (no file). Not started.
- `BATCH_COS-BAT-00001_PROPOSAL.md §6`: the "all-or-nothing" wording was corrected to "recoverable, not atomic".
- `METADATA_SCHEMA.md`: notes on the journal, proposed interpretations and `measurement_basis = provider_reported`.

---

## 2026-11-23 — Phase 01: Validator QC, planning revisions, COS-BAT-00001 proposal

### Validator quality control
- `validate_catalogue.py` refactored: `validate(project_root)` returns a report; `--root` option; tolerant of missing columns.
- New `tests/test_validate_catalogue.py`: 21 corruption tests on **temporary fixtures**, plus a clean-fixture baseline and a read-only check of the real catalogue. The real catalogue tables and raw media are fingerprinted before and after the run, and the run fails if anything changes.
- **Result: 23/23 passed.** Detected:
  - duplicate source IDs and dedup keys;
  - a missing raw file, an incorrect SHA-256, altered content (checksum + size), a path outside the project;
  - a missing licence-evidence field or file;
  - broken source↔file links (unknown source, missing primary file, `file_count` mismatch);
  - invalid / contradicting / unrecorded review statuses;
  - invalid catalogue and licence values, a catalogue–prefix mismatch, malformed source and file IDs;
  - a missing column;
  - an interpreted value without an author.
- **Defects found while writing the tests, and fixed before the first test run:**
  1. The validator could only check the real catalogue (no way to point it at a copy).
  2. `accepted` with no review record was not detected.
  3. A `primary_file_id` belonging to another source was not detected.
  4. A `raw_path` outside the project was not detected.
  5. A missing column crashed the validator (KeyError) instead of reporting it.
  6. Licence evidence used `exists()`, so a folder would pass; it now uses `is_file()`.
- Real catalogue CLI check: 0 errors (2 expected warnings).

### Planning revisions
1. **Webcam is optional and complementary.** It is no longer counted on for volume (it was 80–150; now "not relied on, 0–40"). Added Open Beelden / Europeana video and PD dance notation (e.g. Feuillet 1700) as Choreography routes, both to verify. Choreography is flagged as the highest-risk catalogue, with a feasibility review at QC-2 (protocol §7.4; plan §4.4).
2. **Families are diversity objectives, not quotas.** They are multi-label; `none` and `unclassified` are allowed (`schema.py` enum + schema §0.3; protocol §7.2, §7.5, QC-2).
3. **Commons video versions compared** (read-only API metadata): original 1366×1024, 159 MB; 480p VP9 ≈ 5.3 MB; 360p MOV ≈ 5.4 MB; 240p ≈ 1.6 MB. Recommended: the 480p transcode as `file_role = access_copy` (new enum value), with the original's URL and SHA-1 kept in provenance. The first Commons request got HTTP 429, so back-off is needed.

### COS-BAT-00001 proposal
- `docs/BATCH_COS-BAT-00001_PROPOSAL.md`: manifest (2 rows: the new source + a deliberate duplicate), status flow, licence verification before download, four duplicate layers, failure recovery (retry/back-off, Range resume, crash-safe registration), file paths, offline and live tests, expected counts.

---

## 2026-11-23 — Phase 01: Dataset scale requirement + schema rev 4 (scale architecture)

### New requirement
- ≥ 500 unique traceable **L1 source records** per catalogue (≥ 1,500 total).
- Five counting levels are kept strictly apart: L1 sources / L2 media files / L3 segments / L4 ML annotations / L5 generated outputs. Only accepted, core, non-duplicate, non-reference-only L1 records count.
- The nine-item pilot is QC-0.

### Completed
- **Code** (standard library only):
  - `src/catalogue/schema.py`: authoritative columns, allowed values and ID patterns.
  - `src/catalogue/catalogue_io.py`: shared helpers; whole-table writes are atomic.
  - `src/catalogue/migrate_to_rev4.py`: one-off, safe to rerun, backs up first.
  - `src/catalogue/record_review.py`: append-only review history.
  - `src/catalogue/validate_catalogue.py`: read-only checks and per-level counts.
  - `src/acquisition/register_met_object.py` updated to v0.2.0 (rev 4 tables, duplicate check by `dedup_key` without network access, ASCII console output).
- **Migration** (backup: `data/catalogue/backups/pre_rev4_2026-11-23T175524Z/`):
  - file fields moved to the new `source_files.csv` (AOS-FIL-00001);
  - new fields filled from saved provenance: `external_ids` met_object_id:344317 and met_accession:1971.513.59, `dedup_key` met:344317, `licence_basis`, `licence_evidence_path`, `research_role` core;
  - mechanism family recorded as an interpreted property (AOS-PRP-00003) with author and rationale;
  - `candidates.csv` created with the nine Pilot 01 decisions;
  - migration logged as X-PRC-00001.
- **Review:** AOS-SRC-00001 accepted via AOS-REV-00001 (pending → accepted; reviewer "project designer").
- **Docs:**
  - `METADATA_SCHEMA.md` rev 4 (§0 counting levels, dry-run issue resolutions, batch manifests, checkpoints, resumption, duplicate detection; §5 and §8 updated);
  - `COLLECTION_PROTOCOL.md` §7 (scale strategy per catalogue, quotas, batch ML, QC-0…QC-4);
  - `PROJECT_PLAN.md` §4.4;
  - `REQUIREMENTS_TRACKER.md` P12;
  - `CLAUDE.md` (catalogue integrity rules).

### Tests
- Validator before review: 0 errors. AOS counting 0/500 (pending).
- Validator after review: **0 errors**. AOS counting **1/500**, L2 files 1, L3–L5 0.
- Two expected warnings: `derived` and `batches` tables are not created yet.
- `register_met_object` rerun: duplicate detected, checksum OK, nothing written, no network.
- `migrate_to_rev4` rerun: "already at rev 4", nothing done.
- The raw image is untouched: same SHA-256, still read-only.

### Limitations
- The validator has not yet been tested against deliberately broken data (negative tests). Proposed for the batch test.
- Diversity quotas are targets; reporting them automatically comes at QC-2.
- Freesound originals need OAuth2; the AIST++ and CMU terms are still to verify.

### Proposed next step: micro-batch test `COS-BAT-00001` (awaiting approval)
- One new source: *Danse serpentine* (Lumière, 1897) from Wikimedia Commons, via the Commons API (licence read from the file's API metadata before download).
- One deliberate duplicate row (the same file listed twice): must end as `skipped_duplicate`.
- One simulated interruption, to check resumption from the manifest and the `.part` file.
- Requires a new generic, manifest-driven script `src/acquisition/run_batch.py` (Commons adapter only) and the `batches.csv` table.
- Total: 1 video file, about 151 MB. Validator run before and after, plus a negative test on a scratch copy.

---

## 2026-11-23 — Phase 01: Pilot 01 dry run, AOS-SRC-00001 (Bibiena) registered

### Candidate decisions recorded
In `PILOT01_VISUAL_REVIEW.md`: Vermeer CONTEXTUAL; Side Chair SELECTED (download/access pending); Bibiena SELECTED; Danse serpentine SELECTED (source verification pending); chair movement PLANNED (future webcam session); Lumière factory CONTEXTUAL; three sounds SELECTED IN PRINCIPLE (listening pending). Provisional selections are not acquisitions.

### Completed
- New script `src/acquisition/register_met_object.py` (standard library only; Python 3.12.10).
- First run: 5/5 pre-download checks passed (object ID, `isPublicDomain` true, image URL present, https, official host `images.metmuseum.org`). Downloaded only the primary image `DP807882.jpg` (1915 × 1833 px, 2,917,523 bytes). Registered **AOS-SRC-00001**.
- Files created:
  - `data/anatomy_of_space/raw/drawing/AOS-SRC-00001/DP807882.jpg` (read-only);
  - `data/catalogue/provenance/AOS-SRC-00001/met_api_object_344317.json` and `acquisition_log.json`;
  - `data/catalogue/sources.csv` (1 row), `processes.csv` (2), `properties.csv` (2).

### Tests
- **Second run (repeat-run check):** found the existing record, re-verified the checksum (OK), and wrote no files or rows.
- An independent `sha256sum` matches the catalogue: `f98f83ce…0485d`.
- The raw file is read-only (`-r--r--r--`). The workshop notebooks are unchanged.
- **Visual check:** an angled baroque gallery; a sequence of doorways with half-drawn curtains; oval medallions on the piers (probably the mirrors); arched upper windows; a vaulted ceiling. The image includes the museum mount margin and edge staining. The record also has a verso image, which was not acquired.

### Schema issues found (proposed fixes, not yet applied)
1. `process_type` has no `acquisition` value (the script used it): add it.
2. No location for provenance snapshots: add `data/catalogue/provenance/{item_id}/` to schema §8.
3. No field for external identifiers (Met object ID 344317, accession number 1971.513.59): add `external_id` / `external_id_scheme`.
4. No field for licence evidence: add `licence_basis` and `licence_evidence_path`.
5. Multi-file sources (recto/verso, additional views) are not modelled: decide between one item per file and an `item_files` table.
6. `primary_mechanism_family` is an interpreted value in `sources.csv` without an author or rationale: keep it as a convenience field, and also record it in `properties.csv` as interpreted, with an author.
7. The candidate decision vocabulary (SELECTED / SELECTED_IN_PRINCIPLE / CONTEXTUAL / PLANNED) doesn't match `candidates.csv` `decision`: extend the enum. `candidates.csv` is not yet created.
8. Cosmetic: the Windows console showed "—" as "�" in the script's printout. The CSV/JSON files are correct UTF-8. Use ASCII in console messages.

---

## 2026-11-23 — Phase 01: Webcam methodology approved (design only); return to Pilot 01

### Decisions
- Webcam methodology **approved as part of Choreography of Space**. `WEBCAM_PILOT_W01.md` is marked **APPROVED DESIGN PROPOSAL, not implemented**. MediaPipe Pose Landmarker is preferred, pending Phase 02 verification. No implementation yet.

### Clarifications added
- **Orbit and occlusion:** a single webcam will lose the body around a chair. Tracking loss, longest gap, per-joint visibility and orbit coverage are recorded; the orbit angle is flagged `uncertain` when incomplete (W01 §5, §7, §9, §11; protocol §3.14).
- **Derived, not ground truth:** pose-based descriptors are derived measurements from model-inferred keypoints. New property fields `measurement_basis` (`direct` / `derived_from_model_inferred`), `coverage` and `uncertainty_flag` (schema §3, §5.3).

---

## 2026-11-23 — Phase 01: Live webcam motion capture added to Choreography of Space (documentation only)

### Completed
- `PROJECT_PLAN.md`: §4.2 adds live webcam as a third human-movement source; a parallel live-input track in the workflow; phases 04/06/10 extended; webcam/MediaPipe verification added to §7.
- `COLLECTION_PROTOCOL.md`: three complementary source types; new §3.14 (workflow, explicit controls, privacy/consent, model comparison and recommendation, uncalibrated coordinates, measured properties, `motion_to_drawing.py`, separation from simulated performers, later influence on fragments). `motion_path_generator.py` renamed to `motion_to_drawing.py`.
- `METADATA_SCHEMA.md` rev 3.1: `source_origin = live_capture` and `raw_retained`; §2c human vs simulated performers; §3a coordinate spaces; `SES` IDs; `capture_sessions.csv` (§5.8); `coordinate_space` on properties; `live_sessions/` folder; §9a movement → fragment mapping rules (documented only).
- `REQUIREMENTS_TRACKER.md`: new commitment P11.
- New `docs/WEBCAM_PILOT_W01.md`: minimal experiment proposal (tasks, controls, outputs, files, success criteria).

### Decisions (proposed)
- First webcam prototype: **MediaPipe Pose Landmarker (full)**, LIVE_STREAM, single person. YOLO26-pose is kept for multi-person archival film (note: AGPL-3.0 licence).
- No raw video by default; data is saved only after Save Session plus a consent confirmation.
- Descriptors use body-relative units; no metres without calibration.

### Verified (read-only web)
- MediaPipe Pose Landmarker: 33 landmarks; normalised and world landmarks (metres, hip-centred, model-estimated); IMAGE/VIDEO/LIVE_STREAM modes; lite/full/heavy bundles (Google developer docs). Official Python setup guide lists 3.9–3.14; other sources say 3.12 max. To be verified on install.
- YOLO26-pose: n/s/m/l/x, 17 COCO keypoints, nano about 40 ms/frame on CPU (ONNX) (Ultralytics docs). Licence AGPL-3.0 or Enterprise (Ultralytics licensing page).
- MediaPipe licence (Apache 2.0) not yet confirmed from a primary page.

---

**None yet.** The visual/audio review page [PILOT01_VISUAL_REVIEW.md](PILOT01_VISUAL_REVIEW.md) is ready, with preview links for all nine candidates (candidate IDs `…-CND-…`). Awaiting your item-by-item decisions. **No collection approved yet.**

Note: Claude verified licences and catalogue facts but has not viewed the images, watched the films or listened to the sounds. Content descriptions are labelled [catalogue] or [general knowledge — confirm].

---

## 2026-11-23 — Phase 01: Pilot 01 concrete shortlist (read-only)

Item-level licences were checked on Met API records, Wikimedia Commons file pages, Freesound sound pages and the Sketchfab model page. Nothing was downloaded.

| Slot | Candidate | Licence (where verified) |
|---|---|---|
| AOS boundary | Vermeer, *Allegory of the Catholic Faith*, Met 437877 | Public domain (Met API `isPublicDomain: true`) |
| AOS obstacle | Side Chair, style of Pergolesi, c.1785, Cooper Hewitt 1924-6-1, 3D model | CC0 (Smithsonian Sketchfab page; the 3d.si.edu page returned 403) |
| AOS drawing | Giuseppe Galli Bibiena, *Gallery … Decorated with Mirrors*, Met 344317 | Public domain (Met API) |
| COS boundary | Lumière, *Danse serpentine* (1897), Commons | PD Mark / PD-US (Commons) |
| COS object | **Own recording task** (no suitable external item verified) | own work + consent |
| COS threshold | Lumière, *La Sortie de l'Usine Lumière à Lyon* I (1895), Commons, **or** an own recording task | PD-1923 + PD France (Commons) |
| ASC invitation | "Singing bowl.wav", juskiddink, Freesound 122650 | CC BY 4.0 (Freesound page) |
| ASC body + element | "Curtains Textile Texture.wav", RutgerMuller, Freesound 51140 | CC0 (Freesound page) |
| ASC spatial condition | "Lots of Footsteps and Stomping in an Empty Theatre", wolfdoctor, Freesound 555116 (alt: "Single reverberating clap in a large room", wlabarron, 507934) | CC0 (Freesound pages) |

Visual content not inspected by me (only metadata): Vermeer, Bibiena, the chair model. The user should confirm these visually.

---

## 2026-11-23 — Phase 01: Read-only source and licence verification

### Approved by user
- Direction of schema rev 3 / protocol rev 3; read-only verification of the 5 external candidates.
- Vocabulary: added element types `veil`, `suspended_panel`, `partition`, `rope`, `mirror` (with `light_field`); removed `sound_source` from element types. Sound anchors are spatial acoustic events (ASC items placed as `sound_event`), not physical obstacles. Not every term must appear in the pilot. `METADATA_SCHEMA.md` §6.1–6.2 updated.

### Findings (web pages and public API metadata only; no media downloaded)
- **Met, Giuseppe Galli Bibiena, "Design for a Stage Set: The Gallery of a Magnificent Palace Decorated with Mirrors"** (object 344317): API reports `isPublicDomain: true` with an image available. Met Open Access = unrestricted use. **Verified.**
- **Appia, *Rhythmic Spaces*:** no open, high-resolution digitisation found. Commons only has `Appia4.png` (a user photo of an exhibited design, CC BY-SA 4.0, 1502 px) and two public-domain Appia stage designs that are not rhythmic spaces (Klein Eyolf 1927, Walküre 1892). **Not verified** as a pilot file source.
- **Café Samt & Seide:** no openly licensed image found. Photographs are held by CCA (1947 Hedrich-Blessing print, no open licence shown) and MoMA. → **reference_only.**
- **Serpentine dance films (Commons):** Lumière *Danse serpentine* (1897): 1366×1024, 53 s, Public Domain Mark / PD-US-expired-abroad. Annabelle (Edison/Dickson, 1894): 384×288, 36 s, Public Domain Mark. Library of Congress pages returned 403 (not checked).
- **OpenAIR:** licences are set per item. Jack Lyons Concert Hall and York Minster are reported as CC BY 4.0 with an attribution line. Theatre@41 (York): README read. It is a studio black-box theatre, 18 B-format IRs, 48 kHz, but the licence is not stated in the README. The OpenAIR site's TLS certificate has expired, so the entry page could not be read.

### Open items
- Replacement candidates are needed for Anatomy Obstacle & Negotiation (Appia) and Boundary & Permeability (Samt & Seide).
- Theatre@41 licence to be confirmed on its entry page or with OpenAIR. Proposed next step: Pilot Session 01, **9 source records** ([COLLECTION_PROTOCOL.md §5](COLLECTION_PROTOCOL.md)). **No data may be collected until it is approved.**

---

## 2026-11-23 — Phase 01: Schema revision 3

### User feedback
- Approved the provenance architecture and the measured / model-inferred / interpreted distinction.
- Requested: scenographic vocabulary with separate facets; designer-approved affordances; original filenames kept; future experiment relations documented; independent but connected catalogues; a 9-record pilot.

### Completed
- Rewrote `docs/METADATA_SCHEMA.md` (rev 3):
  - Vocabulary facets `element_type` / `spatial_property` / `bodily_action` / `acoustic_invitation` (+ optional `general_architecture`, `affordance`, `mechanism_family`); one facet and one term per property row.
  - New `affordances.csv`: proposed → approved/rejected/superseded, with rationale, parameters and `parameter_basis`.
  - `original_filename` / `stored_filename` / `rename_reason`; files stored as `raw/{modality}/{item_id}/{original_filename}`, so no renaming by default.
  - §2b independence rule: a derived item belongs to its primary parent's catalogue; cross-catalogue links only through relations.
  - §9 future experiment tables (compositions, elements, sound events, runs, agent decisions, transformations, comparisons), documented only.
  - §10 hypothetical examples, clearly marked.
- Updated `COLLECTION_PROTOCOL.md` (rev 3), `PROJECT_PLAN.md` and `REQUIREMENTS_TRACKER.md` for consistency.

### Decisions (proposed)
- Agent decision text is `model_inferred`, not a verified reason.
- Identical Navigator/Explorer conditions are proven by the same `composition_id` + `composition_sha256`.
- The pilot tests affordances directly on the 3 Anatomy sources, since no fragments exist yet.

---

## 2026-11-23 — Phase 01: Protocol revision 2 (scenographic focus)

### User feedback
- Keep: the provenance system, the measured/model-inferred/interpreted distinction, human validation and research documentation.
- Correct: revision 1 drifted towards a navigation/circulation study (doors, corridors, stairs). The project is THE BODY AS A SCENOGRAPHER.

### Completed
- Rewrote `docs/COLLECTION_PROTOCOL.md` around three scenographic families: **Boundary & Permeability**, **Obstacle & Negotiation**, **Threshold & Invitation**. Sources reoriented towards installations, performance environments, spatial interventions and stage drawings; ordinary building documentation is de-prioritised.
- Pilot Session 01 reduced to **9 source records** (3 per catalogue): 5 external candidates with fallbacks, 4 own recordings in a small pilot test set-up. Links only where the evidence supports them; the impulse response may stay unlinked.
- Added the **source vs derived rule** (protocol §1.5; schema §2a). For example, Blender geometry from a photograph is a derived item, never a 3D source.
- Schema revision 2: `source_origin`, `mechanism_family`, `setup_ref`; `licence_class = reference_only` for copyrighted contemporary works (metadata only, no file, no ML); `manual_translation` process type; `generated_by_project`; `setups.csv`; scenographic vocabulary with families, bodily relationships and invitation roles.
- Updated `PROJECT_PLAN.md` concept and §4.1 for consistency.

### Open items
- Copyright status of the *Café Samt & Seide* photograph is uncertain; fallback is an own photograph.
- V&A image terms likely non-commercial (restricted); to verify.
- Specific OpenAIR item and its licence still to be chosen.
- The pilot set-up (chair, frame, fabric, sound source) and the recordings are your actions; a consent form is needed for any other performer.

---

## 2026-11-23 — Phase 01: Collection protocol and schema (proposed)

### Completed
- Re-read `PROJECT_PLAN.md`, `CLAUDE.md`, `PROJECT_PROGRESS.md` and `REQUIREMENTS_TRACKER.md` for continuity.
- Wrote `docs/COLLECTION_PROTOCOL.md`: for each catalogue, its research question, relevance, material, sources (with URLs), licensing, inclusion/exclusion criteria, pilot size, metadata, models, translation scripts, outputs and interface/design use; plus the Pilot Session 01 plan and the review procedure.
- Wrote `docs/METADATA_SCHEMA.md`: entity model (sources, processes, properties, derived, relations and supporting tables), three property kinds, ID format, spatial mechanism vocabulary, proposed folder structure, interface export rules.

### Decisions (proposed, pending approval)
- Pilot theme: **passage and threshold + vertical transition**, so the three catalogues stay linked and small.
- A shared, controlled **spatial mechanism vocabulary** links the catalogues; tags are always `interpreted`.
- Every value carries a property kind: `measured` / `model_inferred` / `interpreted`. Model outputs start `unverified`.
- CSV tables are the master record; `items.json` is generated from them.
- Own film and sound recordings are strongly recommended for Choreography and Acoustic, for consent and to match the theme exactly.
- No YouTube/Instagram/TikTok downloads.

### Tests
- None. Documentation only.

### Limitations / open items
- Source licences and URLs in the protocol are working assumptions; they must be re-verified at collection time (Pilot Session 01, step 1).
- All models are candidates pending Phase 02 verification.
- Whether short copyrighted text excerpts are acceptable for submission needs confirming with the tutor.
- Freesound (API key) and Europeana (API key) need accounts; they are left out of Pilot Session 01.

---

## 2026-11-23 — Phase 00: requirements added

### Completed
- Recorded Ioana's reading-week email in `docs/REQUIREMENTS_TRACKER.md`: requirements R01–R08 quoted word for word, each mapped to an implementation, phase, evidence and owner; recommended resources listed as optional candidates.
- Updated `PROJECT_PLAN.md` section 3 (university requirements), section 7 (candidate models to verify) and added section 7a (draft submission milestone).

### Decisions
- Blender is the target software for the MCP requirement (R04).
- Ollama local agents are the planned basis for the Navigator and Explorer (R05). Not yet installed.
- Translation scripts (R03) must write their outputs back into the catalogues as derived items.

### Limitations / open items
- Draft submission date unknown; needs to be checked on the timetable.
- The email's candidate models (SAM 3, SAM 3D, DINOv3, MotionBricks, etc.) are unverified; some may need gated access or a GPU.
- R06–R08 are student actions outside this workspace.

---

## 2026-11-23 — Phase 00: Project Foundation

### Completed
- Inspected the three workshop notebooks in `references/workshops/` (read-only) and gave a technical report to the user.
- Created `PROJECT_PLAN.md`: research question, concept, catalogues, workflow, phases, status.
- Created `CLAUDE.md`: permanent working instructions.
- Created `docs/PROJECT_PROGRESS.md` (this log).
- Created `docs/REQUIREMENTS_TRACKER.md`: a structure with placeholder rows until the requirements email is supplied.

### Decisions
- V2 rebuilds the data and methodological foundations; the established research concept is kept.
- The workshops are technical references, not the research concept.
- The AI performers navigate and interact with architectural space, not just with archive similarity.
- All three catalogues will share one manifest schema (to be defined in Phase 01).
- Environment verification is its own phase (Phase 02), before any installation.

### Tests
- None. This phase produced documentation only. No code was run apart from a read-only extraction of notebook text into the session scratchpad, so the two large notebooks could be read.

### Limitations / open items
- ~~Ioana's requirements email is not in the workspace yet.~~ Resolved: added in the entry above.
- The Acoustic Spatial Cues catalogue has no workshop precedent; its tools need researching.
- Not yet verified: Python version, Blender version / MCP, Ollama, ML checkpoints.

### Workshop notebooks
- The three notebooks remain unchanged in `references/workshops/`.
