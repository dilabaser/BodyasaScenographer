# Shared Dataset Metadata Schema (Revision 4)

**Phase:** 01 — Dataset Research and Collection Protocol
**Status:** Revision 4 is **in use** for the pilot tables in `data/catalogue/`. One source is registered (AOS-SRC-00001, designer-approved).
**Code definition:** [`src/catalogue/schema.py`](../src/catalogue/schema.py) is the authoritative list of columns, allowed values and ID patterns for every implemented table. [`src/catalogue/validate_catalogue.py`](../src/catalogue/validate_catalogue.py) checks the tables against it. Where this document and `schema.py` differ for an implemented table, `schema.py` wins and this document must be corrected.
**Companion document:** [COLLECTION_PROTOCOL.md](COLLECTION_PROTOCOL.md)

## 0. Revision 4 summary — scale architecture (read first)

Rev 4 prepares the catalogue for **≥ 500 unique source records per catalogue (≥ 1,500 in total)**. It also fixes the seven issues found in the Bibiena dry run.

### 0.1 Five counting levels (never mixed)

| Level | What it is | Table | Counts toward 500? |
|---|---|---|---|
| **L1 Source record** | One unique original work or recording: one museum object, one film, one mocap trial, one sound, one live session | `sources.csv` | **Yes**, if `review_status = accepted`, `research_role = core` and `licence_class` ≠ `reference_only`, and it is not a duplicate |
| **L2 Media file** | A file belonging to a source (primary image, verso, additional view, audio file) | `source_files.csv` | No. One source may have several files |
| **L3 Segment** | A frame, clip, excerpt or time range extracted from source media | `derived.csv`, `output_class = segment` | No |
| **L4 ML annotation** | Model output: labels, masks, embeddings, pose keypoints, audio classes, and measurements derived from them | `properties.csv` (`model_inferred`, or measured with `measurement_basis = derived_from_model_inferred`) and `derived.csv`, `output_class = ml_output` | No |
| **L5 Generated output** | Our drawings, movement paths, meshes, spatial configurations, generated sounds | `derived.csv`, `output_class = generated` | No |

**Never counted as L1:**
- frames or clips of a film;
- landmarks, masks or embeddings;
- crops or fragments;
- a second file of the same object;
- the same work obtained from two platforms (one `dedup_key`);
- contextual references (`research_role = contextual`, counted separately);
- reference-only records;
- pending or rejected records.

### 0.2 Dry-run issues and how rev 4 resolves them

| # | Issue | Resolution |
|---|---|---|
| 1 | No `acquisition` process type | Added `acquisition`, plus `schema_migration` and `review` |
| 2 | No home for provenance snapshots | `data/catalogue/provenance/{item_id}/` (exact API record + acquisition log); `data/catalogue/backups/` for pre-migration table copies |
| 3 | No external identifiers | `external_ids` (`scheme:value|…`, e.g. `met_object_id:344317|met_accession:1971.513.59`) and **`dedup_key`** (one canonical key per work, e.g. `met:344317`, `freesound:51140`). It must be unique across `sources.csv` |
| 4 | No licence evidence | `licence_basis` (why the licence applies) and `licence_evidence_path` (saved record that shows it) |
| 5 | Multi-file sources | New **`source_files.csv`** (L2). File-level fields (filenames, path, checksum, size, format) moved there. `sources.csv` keeps `primary_file_id` and `file_count` |
| 6 | Interpreted family in `sources.csv` lacked an author | `primary_mechanism_family` stays as a convenience field, **and** it is recorded in `properties.csv` as `interpreted`, with author and rationale (the authoritative record) |
| 7 | Candidate decisions did not fit the enum | `candidates.csv` `decision`: `candidate`, `selected`, `selected_in_principle`, `contextual`, `planned`, `rejected`, `acquired` |
| 8 | Console showed "�" | Console messages use ASCII; the files themselves are UTF-8 |

### 0.3 New fields and tables (rev 4)

- **`sources.csv` adds:**
  - `research_role` (`core` / `contextual`);
  - `external_ids`, `dedup_key`;
  - `licence_basis`, `licence_evidence_path`;
  - `batch_id`;
  - `primary_file_id`, `file_count`;
  - `schema_version`.
  
  It **removes** the file-level fields: `original_filename`, `stored_filename`, `rename_reason`, `raw_path`, `file_format`, `sha256` and `file_size_bytes`, which now live in `source_files.csv`.
- **`source_files.csv`:** `file_id` (`AOS-FIL-00001`), `item_id`, `file_role` (`primary` / `additional_view` / `verso` / `detail` / `alternate_format` / `audio` / `video`), `original_filename`, `stored_filename`, `rename_reason`, `raw_path`, `file_format`, `mime_type`, `sha256`, `file_size_bytes`, `source_file_url`, `retrieval_date`, `process_id`, `notes`.
- **`source_files.csv` `file_role = access_copy`** (rev 4.1): a reduced-size copy produced by the provider (e.g. a Wikimedia Commons transcode). It belongs to the **same** source as the original upload. The original's URL and checksum are kept in provenance, and the original can be added later as another file of the same source, never as a new source.
- **Mechanism families are multi-label diversity objectives** (rev 4.1). `primary_mechanism_family` may be `none` (deliberately outside the three families) or `unclassified` (not yet assessed). Any number of `mechanism_family` rows in `properties.csv` may describe one item. No family quota is enforced.
- **`properties.csv` adds:** `file_id`, for values that describe one file (e.g. pixel size).
- **`processes.csv` adds:** `batch_id`.
- **`derived.csv` adds:** `output_class` (`segment` / `ml_output` / `generated`) and `region`.
- **`review_log.csv`:** in use. It is append-only; the current status is in `sources.csv`. Review IDs look like `AOS-REV-00001`.
- **`batches.csv`:** `batch_id` (`AOS-BAT-00001`), `catalogue`, `source_name`, `query`, `purpose`, `target_count`, `manifest_path`, `created`, `approved_by`, `status`, `notes`. Its per-batch **manifest** is described in §0.4.

### 0.4 Batch manifests, checkpoints, resumable downloads, duplicates

Each batch has a manifest file `data/catalogue/batches/{batch_id}/manifest.csv`, with one row per planned item:

| Column | Meaning |
|---|---|
| `row` | Order in the batch |
| `dedup_key`, `external_ids`, `source_url`, `media_url` | Identity and where to fetch |
| `licence_seen`, `licence_evidence` | What the API or page states, and where it was saved |
| `relevance_note`, `family_guess` | Why it is in the batch (proposal only) |
| `status` | `planned` → `licence_verified` → `reviewed_accept` / `reviewed_reject` → `downloaded` → `registered`; or `skipped_duplicate` / `failed` |
| `attempts`, `last_error`, `updated` | For retries |
| `item_id` | Filled once registered |

How this supports scale:

- **Checkpoint:** the manifest row is updated after **every** step. A run can stop at any point, and the next run continues from each row's status. Rows that are already `registered` are never processed again.
- **Resumable download:** files are written to `*.part` and renamed only once complete. A partial file is resumed with an HTTP `Range` request where the server supports it, otherwise restarted. A size check against `Content-Length` happens before renaming.
- **Duplicate detection** has three layers:
  1. The same `dedup_key` as an existing source → `skipped_duplicate`.
  2. The same `sha256` as an existing file → flagged for review (the same file reached through another route).
  3. **Later, after Phase 02:** near-duplicates (the same work photographed or scanned twice) are found by perceptual image hashing or CLIP similarity, or by audio fingerprints. These are only **flagged** for human review, never deleted automatically.
- **Licence verification happens before download.** No media is fetched until the row is `licence_verified`.
- **Polite access:** official APIs first; rate limits respected (delay between requests, back-off on 429/503); a generic User-Agent with no personal data; API keys kept outside the repository (in an environment variable).

Batches stay small (25–100 items). Each has a **quality-control review** before the next one starts (see the protocol §8).

**Multi-table writes:** a registration touches several tables, which cannot be written as one transaction. It is made **recoverable** by a registration journal (roll forward on the next run; partial states are detected by the validator), as described in [BATCH_COS-BAT-00001_PROPOSAL.md §6](BATCH_COS-BAT-00001_PROPOSAL.md).

**Proposed interpretations:**
- Interpreted values suggested by Claude Code are stored with `author = "Claude Code (proposal)"`, `verification_status = proposed` and a rationale beginning "PROPOSED".
- They become designer interpretations only when the designer confirms them.
- `primary_mechanism_family` stays `unclassified` until then.

**`measurement_basis` values:** `direct` (measured from the file or physically), `derived_from_model_inferred`, `provider_reported` (taken from the provider's metadata when the file header can't be read).

**Implementation status:**
- **Implemented:** `sources`, `source_files`, `processes`, `properties`, `candidates`, `review_log`.
- **Defined but not yet created:** `derived`, `batches`, manifests.

---

**Revision history**
- **Rev 2:** `source_origin` and the source/derived rule; `reference_only` licence class; `setups.csv`; `manual_translation` process type.
- **Rev 3:**
  - Vocabulary split into separate **facets**: element type, spatial property, bodily action, acoustic invitation (§6).
  - Designer-approved **affordances** (§5.6).
  - **Original and stored filenames** kept separately, with no automatic renaming (§5.1, §8).
  - Catalogue **independence** rule (§2b).
  - Documented, not implemented, **future experiment relations** (§9).
  - Hypothetical examples (§10).
- **Rev 3.1:** live webcam motion capture:
  - `source_origin = live_capture`;
  - `capture_sessions.csv` (§5.8);
  - coordinate-space rules (§3a);
  - human sessions kept separate from simulated performers (§2c);
  - movement-to-fragment influence documented (§9a).

---

## 1. Design goals

1. **One schema for three independent catalogues**, so search and provenance work the same way across modalities while each catalogue keeps its own source collection.
2. **Keep the chain intact:** raw source → process (measurement / ML / translation) → analysis or derived file → interpretation → (later) experiment. Every link is stored explicitly.
3. **Keep the three kinds of knowledge separate:** measured, model-inferred and interpreted (§3).
4. **Keep the vocabulary facets separate:** element type, spatial property, bodily action and acoustic invitation are never mixed in one field (§6).
5. **Easy to review by a person:** CSV tables (openable in Excel) are the master record. A JSON export is generated from them for the interface.
6. **Stable internal IDs, independent of filenames**, never reused.

## 2. Entities and how they relate

```
                 ┌──────────────┐
                 │   sources    │  raw files (read-only, checksummed, original filenames kept)
                 └──────┬───────┘
                        │ input to
                 ┌──────▼───────┐
                 │  processes   │  one run of a measurement, an ML model, a script or a manual translation
                 └──┬────────┬──┘
          produces  │        │ produces
         ┌──────────▼──┐  ┌──▼───────────┐
         │ properties  │  │   derived    │  masks, fragments, drawings, paths, sounds, meshes
         │ (values,    │  └──┬───────────┘
         │  tags)      │     │
         └─────────────┘     │            ┌──────────────┐
                             ├───────────►│ affordances  │  proposed → designer-approved behaviour
                             │            └──────────────┘
                 ┌───────────▼──┐
                 │  relations   │  links between items, including cross-catalogue links
                 └──────────────┘
   + vocabulary · candidates · setups · review_log · (private) consent_register
   + FUTURE (§9, not implemented): compositions · composition_elements · sound_events ·
     experiment_runs · agent_decisions · transformations · comparisons
```

**Items** are the things that can be searched: `sources` plus `derived`. Both have an `item_id`.

## 2a. Sources versus derived items

- A **source** is material that exists independently of this project's processing:
  - `external`: retrieved from an archive, museum or library;
  - `own_recording`: a camera, microphone or photographic record of a real event or space;
  - `own_original_work`: an original design work not computed or traced from any catalogue item;
  - `live_capture`: a live webcam performance session. The **session itself is the source record**. By default **no raw video is kept** (`raw_retained = false`), so the record has no raw file. Everything saved from it (landmarks, descriptors, drawings) is a derived item whose parent is the session.
- A **derived item** is anything computed, traced, modelled, generated or edited **from** one or more items. It must have `parent_ids` and a `process_id`.
- **Example:** a Blender mesh built from a selected photograph is a derived item (`derived_type = mesh`, parent = the photograph). It is never registered as a 3D source.
- Derived items are never "promoted" to sources. A hand-edited version is a new derived item whose parent is the previous version.
- Every export and interface view labels derived items `generated_by_project = true` and shows their parents.

## 2b. Independent but connected catalogues

- Each source belongs to **exactly one** catalogue (`AOS`, `COS` or `ASC`) and is stored in that catalogue's own `raw/` folder. No source is shared or duplicated across catalogues.
- A derived item belongs to the catalogue of its **primary parent**, even when its modality changes. For example, a sound generated from a movement recording stays in `COS` with `modality_out = sound`. Its link to Acoustic Spatial Cues is made through `relations`, never by moving it.
- Catalogues connect **only** through:
  1. shared vocabulary terms;
  2. explicit `relations` rows, each with a property kind and evidence.
- **No forced matches.** A source with no supported link stays unlinked, and that is a valid result.
- Experiment entities (§9) are cross-catalogue by nature and use the prefix `X`.

## 2c. Human performances versus simulated performers

- **Human movement** (archival film, motion datasets, own recordings, live webcam sessions) belongs to **Choreography of Space** (`COS-…`).
- **Navigator and Explorer results** are simulation outputs and belong to the **experiment** entities (`X-RUN`, `X-DEC`, `X-DER`; §9). They are never stored as Choreography sources.
- They can be connected or compared only through explicit `relations` (e.g. `informed_by`: a human session informs a performer's parameter range) or `comparisons` (`X-CPR`). A row always says which side is human and which is simulated (`performer_kind`: `human` / `navigator` / `explorer`).

## 3. Property kinds

| Kind | Meaning | Examples | Can be wrong because… | Review |
|---|---|---|---|---|
| `measured` | Computed by a deterministic method from the data, or measured physically (e.g. by tape measure in a set-up) | Pixel size, duration, RMS loudness, RT60, joint speed, fabric attenuation in dB, clearance height | Wrong parameters, or the input was wrong (e.g. joints from a bad pose estimate) | Method, parameters and unit recorded |
| `model_inferred` | Predicted by an ML model | CLIP similarity, YOLOE "curtain" detection, SAM mask, YAMNet class, pose keypoints, an agent's decision text | Model bias, out-of-vocabulary content, threshold choice | Starts `unverified`; must be reviewed before use as a label |
| `interpreted` | A designer judgement | element_type `curtain`; spatial_property `permeability`; bodily_action `hesitate`; approved affordance `pass_beneath = yes` | It is a position, not a fact | Author, date and rationale required |

A value computed *from* model-inferred data (e.g. speed or bend depth from pose keypoints) is a **derived measurement, not physical ground truth**. It is stored with `property_kind = measured` (the computation is deterministic), but with `measurement_basis = derived_from_model_inferred`. Its process points to the model-inferred parent, so the uncertainty can be traced back. Values measured directly from a file or physically (pixel size, duration, tape-measured clearance) have `measurement_basis = direct`.

## 3a. Coordinate spaces (pose and movement data)

Every pose-derived value records its **coordinate space**. Webcam and film coordinates are **never assumed to be calibrated world coordinates**.

| `coordinate_space` | Meaning | Use |
|---|---|---|
| `image_px` | Pixel coordinates in the frame | Overlays, drawings |
| `image_normalised` | x, y scaled 0–1 to frame width and height (MediaPipe normalised landmarks; YOLO `xyn`). MediaPipe's z is depth *relative to the hip midpoint*, roughly on the scale of x, so it is not metric | Trajectories and drawings; relative measures |
| `model_world_estimate` | MediaPipe "world landmarks": metres, origin at the hip midpoint, **estimated by the model from a single camera**. Uncalibrated and approximate | Relative 3D body shape (e.g. bend, reach), with caution |
| `body_relative` | Values divided by a body measure (e.g. shoulder width or torso length in the same frame) | **Preferred for descriptors**: comparable across sessions and camera distances |
| `calibrated_world` | Real metres from a calibrated set-up (known camera intrinsics and a floor reference) | **Not available yet.** Only if a calibration procedure is approved later |

Descriptors such as speed are stored with units that state their space (e.g. `image_norm/s`, `torso_len/s`), never as plain `m/s` unless the space is `calibrated_world`. Camera perspective, lens distortion and distance from the camera all affect image-space values; this is recorded as a known limitation, not corrected silently.

## 4. Identifiers

Format: `{CAT}-{TYPE}-{NNNNN}`. IDs are **independent of filenames** and never change if a file is moved or renamed.

- **`CAT`:**
  - `AOS`: Anatomy of Space
  - `COS`: Choreography of Space
  - `ASC`: Acoustic Spatial Cues
  - `X`: cross-catalogue experiment entities
- **`TYPE` (current):**
  - `SRC`: source
  - `DER`: derived item
  - `PRC`: process
  - `PRP`: property
  - `AFF`: affordance
  - `REL`: relation
  - `CND`: candidate
  - `SET`: set-up
  - `REV`: review entry
  - `SES`: live capture session (e.g. `COS-SES-00001`; the session is also registered in `sources.csv` under this ID)
- **`TYPE` (future, §9):**
  - `CMP`: composition
  - `ELM`: composition element
  - `SEV`: sound event
  - `RUN`: experiment run
  - `DEC`: agent decision
  - `TRF`: transformation
  - `CPR`: comparison

Examples: `AOS-SRC-00001`, `COS-DER-00012`, `ASC-PRC-00003`, `X-RUN-00002`.

## 5. Tables

Lists are stored as `|`-separated strings in CSV and as arrays in JSON.

### 5.1 `sources.csv` — raw source items
| Field | Required | Description |
|---|---|---|
| `item_id` | ✔ | e.g. `AOS-SRC-00001` |
| `catalogue` | ✔ | `anatomy_of_space` / `choreography_of_space` / `acoustic_spatial_cues` |
| `modality` | ✔ | `image` / `drawing` / `3d` / `text` / `film` / `motion_capture` / `sound` |
| `subtype` | ✔ | Catalogue-specific type (protocol §2.9 / §3.9 / §4.9) |
| `title` | ✔ | Original title, or a descriptive title in [brackets] |
| `creator` | ✔ | Author / designer / artist / recordist, or `unknown` |
| `date_created` | | Original date or period |
| `description` | | Short neutral description (what is shown or heard, not an interpretation) |
| `location` | | Building / production / site / set-up; optional `lat`, `lon` |
| `source_origin` | ✔ | `external` / `own_recording` / `own_original_work` / `live_capture` |
| `raw_retained` | ✔ | `true` if a raw file is stored; `false` for live sessions without saved video (then `raw_path`, `original_filename`, `sha256` are blank) |
| `source_name` | ✔ | e.g. `The Met Collection`, `Wikimedia Commons`, `own recording` |
| `source_url` | ✔ | Item page URL (or `own`) |
| `retrieval_method` | ✔ | `api` / `manual_download` / `own_recording` / `own_drawing` / `reference_only` |
| `retrieval_query` | | API endpoint and query, if used |
| `retrieval_date` | ✔ | ISO date |
| `setup_ref` | own recordings | `SET-…` ID in `setups.csv` |
| `primary_mechanism_family` | ✔ | Interpreted: `boundary_permeability` / `obstacle_negotiation` / `threshold_invitation` / `none` |
| `licence` | ✔ | SPDX-style where possible: `CC0-1.0`, `CC-BY-4.0`, `PD-old-70`, `own-work`, `RemArc`, … |
| `licence_url` | ✔ | |
| `licence_class` | ✔ | `open` / `restricted` / `reference_only` (metadata and link only: no file, no ML) |
| `attribution` | ✔ | Full text to display |
| `consent_ref` | if people | Reference to the private consent register |
| ~~`original_filename`, `stored_filename`, `rename_reason`, `raw_path`, `file_format`, `sha256`, `file_size_bytes`~~ | — | **Rev 4: moved to `source_files.csv`** (§0.3). The naming rule is unchanged: `stored_filename` equals `original_filename` by default; any rename is explained in `rename_reason` |
| `research_role`, `external_ids`, `dedup_key`, `licence_basis`, `licence_evidence_path`, `batch_id`, `primary_file_id`, `file_count`, `schema_version` | ✔ (`batch_id` if batched; `primary_file_id` if `raw_retained`) | **Rev 4 additions**, see §0.3 |
| `collection_session` | ✔ | e.g. `pilot_01` |
| `collector` | ✔ | Who collected it |
| `inclusion_rationale` | ✔ | One sentence: which criterion it meets |
| `review_status` | ✔ | `pending` / `accepted` / `rejected` / `withdrawn` |

Modality-specific *measured* facts (width, height, duration, fps, sample rate, channels) are stored in `properties.csv`, so this table is the same for every modality.

### 5.2 `processes.csv` — every run that produces something
| Field | Required | Description |
|---|---|---|
| `process_id` | ✔ | e.g. `AOS-PRC-00004` |
| `process_type` | ✔ | `acquisition` / `measurement` / `ml_inference` / `translation` / `manual_translation` (hand tracing or hand modelling from an item) / `manual_edit` / `physical_measurement` (tape measure, sound-level meter) / `schema_migration` / `review` |
| `tool` | ✔ | Script, model or instrument name |
| `tool_version` | ✔ | Script version (git commit), package version or instrument model |
| `checkpoint` / `checkpoint_sha256` | ML | |
| `parameters` | ✔ | JSON: thresholds, prompts, image size, contour settings… |
| `random_seed` | if used | |
| `input_ids` | ✔ | Input item IDs |
| `run_date` | ✔ | ISO datetime |
| `device` | ML | `cpu` / `cuda` |
| `operator` | ✔ | Who ran it |
| `notes` | | |

### 5.3 `properties.csv` — individual values (one row per value)
| Field | Required | Description |
|---|---|---|
| `property_id` | ✔ | |
| `item_id` | ✔ | The source or derived item described |
| `property_kind` | ✔ | `measured` / `model_inferred` / `interpreted` |
| `facet` | ✔ | **One** of: `element_type` · `spatial_property` · `bodily_action` · `acoustic_invitation` · `mechanism_family` · `general_architecture` · `quantity` |
| `name` | ✔ | For vocabulary facets: the facet name again. For `quantity`: the measured quantity, e.g. `width_px`, `duration_s`, `rt60_s`, `attenuation_db`, `clearance_height_m` |
| `value` | ✔ | For vocabulary facets: **one** term from `vocabulary.csv` whose facet matches. For `quantity`: a number or JSON |
| `unit` | quantity | `px`, `s`, `Hz`, `dB`, `m`, `deg`, `image_norm/s`, `torso_len`, … (`m` and `m/s` only for physically measured or `calibrated_world` values) |
| `coordinate_space` | pose/movement values | See §3a |
| `measurement_basis` | measured | `direct` / `derived_from_model_inferred` (see §3) |
| `coverage` | if partial | Share of the relevant frames or angle actually observed (0–1) |
| `uncertainty_flag` | if applicable | `ok` / `uncertain` (e.g. tracking loss or occlusion) / `insufficient` |
| `region` | | Where in the item: bbox / time range / joint, as JSON |
| `process_id` | measured, model_inferred | Process that produced it |
| `confidence` | model_inferred | Model score (not a probability of truth) |
| `verification_status` | model_inferred | `unverified` / `accepted` / `corrected` / `rejected` |
| `corrected_value` | if corrected | Reviewer's value; the original prediction is kept |
| `author` / `rationale` | interpreted | Designer and one-line reason |
| `date` | ✔ | |

**Rule:** a row describes one facet and one term. For example, "curtain that the body bends to pass beneath" is stored as three rows:

- `element_type = curtain`
- `spatial_property = suspension`
- `bodily_action = bend`

It is never stored as one mixed tag.

### 5.4 `derived.csv` — files produced by processes
| Field | Required | Description |
|---|---|---|
| `item_id` | ✔ | e.g. `COS-DER-00012` |
| `catalogue` | ✔ | Catalogue of the primary parent (§2b) |
| `output_class` | ✔ | **Rev 4:** `segment` (L3: frame, clip, excerpt) / `ml_output` (L4: mask, embedding, pose data) / `generated` (L5: drawing, path, mesh, sound, configuration). None of these count as sources |
| `region` | segments | Time range or bounding box in the parent, as JSON |
| `derived_type` | ✔ | `mask` / `fragment` / `embedding` / `line_drawing` / `mesh` / `pose_data` / `motion_path` / `movement_score` / `spectrogram` / `invitation_field` / `acoustic_notation` / `generated_sound` / `preview` / `clip_excerpt` |
| `parent_ids` | ✔ | Source and/or derived IDs. The first one is the primary parent |
| `process_id` | ✔ | |
| `modality_in` / `modality_out` | ✔ | e.g. `film` → `drawing` (records the modality switch for R03) |
| `stored_filename` | ✔ | Generated name (derived files have no "original" filename) |
| `path` | ✔ | Relative path inside `derived/` |
| `file_format`, `sha256` | ✔ | |
| `is_searchable` | ✔ | Whether it appears as an item in the interface |
| `is_fragment` | ✔ | `true` if it can be curated as a spatial fragment (and can have affordances) |
| `generated_by_project` | ✔ | Always `true` |
| `review_status` | ✔ | `pending` / `accepted` / `rejected` |
| `licence_inherited` | ✔ | The most restrictive licence among the parents |

### 5.5 `relations.csv` — links between items
| Field | Required | Description |
|---|---|---|
| `relation_id` | ✔ | |
| `from_id`, `to_id` | ✔ | Any item IDs, including across catalogues |
| `relation_type` | ✔ | `same_setup` / `same_take` (synchronised) / `shares_term` / `depicts_same_work` / `responds_to` / `similar_to` / `informed_by` |
| `shared_term` | if `shares_term` | The vocabulary term and its facet, e.g. `spatial_property:permeability` |
| `property_kind` | ✔ | `measured` (e.g. same set-up and timecode) / `model_inferred` (e.g. CLIP similarity) / `interpreted` |
| `evidence` | ✔ | Short description, or property IDs that support the link |
| `process_id` / `author` | ✔ | One of the two |
| `score` | | For similarity |
| `verification_status` | model_inferred | |

### 5.6 `affordances.csv` — proposed and approved behavioural properties of fragments

An affordance states how a spatial element **is allowed to behave towards a body** in later compositions and simulations. Affordances are **design interpretations or simulation parameters**, not facts read from a 2D image. A model or a rule may *propose* one, but only the designer can *approve* it.

| Field | Required | Description |
|---|---|---|
| `affordance_id` | ✔ | e.g. `AOS-AFF-00001` |
| `item_id` | ✔ | The fragment (usually a derived item with `is_fragment = true`; a source may be used directly) |
| `affordance` | ✔ | One term from the `affordance` facet (§6.6), e.g. `pass_through`, `pass_beneath`, `obstructs`, `conceals`, `filters_visibility`, `filters_sound`, `invites_pause`, `invites_circling`, `invites_approach` |
| `value` | ✔ | `yes` / `no` / `partial` / `conditional` |
| `parameters` | | JSON simulation parameters, e.g. `{"clearance_height_m": 1.2, "visibility_through": 0.4}` |
| `parameter_basis` | if parameters | `measured` (with property IDs) / `estimated` / `designed`. Says whether a number was measured or set by design |
| `status` | ✔ | `proposed` / `approved` / `rejected` / `superseded` |
| `proposed_by` | ✔ | `designer` / `rule:<name>` / `model:<process_id>` |
| `proposed_date` | ✔ | |
| `decided_by` | if approved/rejected | Designer name |
| `decision_date` | if approved/rejected | |
| `rationale` | ✔ | Why this behaviour is proposed or approved, e.g. "Tulle is light enough to lift; the Explorer may pass beneath, the Navigator should treat it as a soft wall" |
| `evidence_ids` | | Supporting properties or relations (e.g. the measured attenuation of the fabric) |
| `superseded_by` | if superseded | The new `affordance_id` (old decisions are kept, never overwritten) |

`property_kind` is always `interpreted`. Only `approved` affordances are used in compositions and simulations.

### 5.8 `capture_sessions.csv` — live webcam sessions (Choreography of Space)

One row per saved session. The same `session_id` is registered in `sources.csv` with `source_origin = live_capture`. **Sessions that are not saved leave no record and no data.**

| Field | Required | Description |
|---|---|---|
| `session_id` | ✔ | e.g. `COS-SES-00001` |
| `started_at` / `ended_at` | ✔ | ISO datetime with timezone (capture start/stop, not camera start) |
| `duration_s` | ✔ | measured |
| `performer_code` | ✔ | Pseudonymous code (e.g. `P01`); real identity only in the private consent register |
| `performer_kind` | ✔ | Always `human` here |
| `consent_ref` | ✔ | Consent covering this session |
| `save_consent_given` | ✔ | `true`. Recorded at the moment Save Session was confirmed |
| `raw_video_saved` | ✔ | `false` by default; `true` only with explicit, separate consent |
| `task_prompt` | ✔ | What the performer was asked to do (e.g. "approach, pause, circle the chair, leave") |
| `setup_ref` | | Set-up record (props, distances, camera position) if a scenographic set-up was used |
| `camera_device` | ✔ | Device name/index as reported by the system |
| `frame_size_px` | ✔ | e.g. `1280x720` |
| `fps_requested` / `fps_measured` | ✔ | Nominal and actually achieved frame rate (measured) |
| `frames_processed` / `frames_dropped` | ✔ | Live-stream mode may drop frames; recorded honestly |
| `pose_model` | ✔ | e.g. `MediaPipe Pose Landmarker (full)` |
| `model_file` / `model_sha256` | ✔ | Model bundle filename and checksum |
| `library_version` | ✔ | e.g. `mediapipe x.y.z` |
| `running_mode` | ✔ | e.g. `LIVE_STREAM` |
| `model_parameters` | ✔ | JSON: num_poses, min detection/presence/tracking confidence |
| `coordinate_spaces_saved` | ✔ | e.g. `image_normalised|model_world_estimate` |
| `calibration` | ✔ | `none` (default) or a calibration reference if one is approved later |
| `process_id` | ✔ | The `ml_inference` process record for the live pose run |
| `analysis_record` | ✔ | IDs of the derived items produced (landmarks, descriptors, drawings) |
| `notes` | | Lighting, occlusions, props, issues |

### 5.7 Supporting tables
- **`vocabulary.csv`**: `term`, `facet` (§6), `families` (one or more mechanism families, or `general`), `definition`, `optional` (`true` for general architectural terms), `example_ids`, `added_by`, `date`. Every tag and affordance term must exist here with the matching facet. New terms are added deliberately.
- **`setups.csv`**: `setup_ref`, `date`, `location`, `description`, `elements` (material and dimensions), `positions` (JSON, metres), `camera_positions`, `mic_positions`, `sketch_path`. This documents how own recordings were made; it is not a source.
- **`candidates.csv`**: `candidate_id`, `catalogue`, `pilot_slot`, `source_url`, `title`, `licence_seen`, `decision` (`accepted` → becomes a source / `rejected` / `fallback`), `reason`, `date`, `reviewer`.
- **`review_log.csv`**: `review_id`, `target_id`, `action` (accept / reject / correct / approve / supersede / withdraw), `previous_value`, `new_value`, `reason`, `reviewer`, `date`.
- **`consent_register.csv`** (private, never exported): `consent_ref`, `participant_code`, `date`, `scope` (analysis only / faces may be shown / public), `form_path`.

## 6. Controlled vocabulary (initial, proposed)

The vocabulary is organised in **separate facets**. Every term belongs to exactly one facet. **Mechanism families** are the organising lens of the research: they group terms across facets but do not replace them.

### 6.1 Mechanism families (organising lens)
| Family | Typical element types | Typical spatial properties | Typical bodily actions | Typical acoustic invitations |
|---|---|---|---|---|
| `boundary_permeability` | curtain, veil, suspended_panel, screen, partition, membrane | permeability, visibility, suspension, concealment | cross, pass_beneath, bend, slow | reveal |
| `obstacle_negotiation` | object, volume, panel, rope | obstruction, clearance | approach, circle, avoid, pause, redirect | orient |
| `threshold_invitation` | frame, opening, light_field, mirror | framing, visibility, enclosure | enter, hesitate, investigate | attract, invite_exploration (via placed sound events) |

Families describe *typical* combinations. Any term can appear with any family when the evidence supports it.

### 6.2 Facet `element_type`: what the physical (or light) element is
| Term | Definition |
|---|---|
| `curtain` | Hanging fabric that can be drawn, lifted or passed through |
| `veil` | A light, sheer textile that filters rather than blocks sight |
| `suspended_panel` | A flat element hung from above, rigid or semi-rigid |
| `screen` | A freestanding or suspended flat surface that blocks or filters view, or receives projection |
| `partition` | A dividing element that separates zones (solid, perforated or translucent) |
| `membrane` | A thin, continuous, often translucent or tensile surface |
| `panel` | A rigid flat element standing or fixed (opaque or translucent) |
| `frame` | A built border (doorframe, proscenium, portal) marking an inside and an outside |
| `opening` | A void in a surface (aperture, gap, doorway) |
| `object` | A body-scaled movable item (chair, stage prop, box) |
| `volume` | A freestanding solid mass (plinth, block, platform) |
| `rope` | A line element, taut or hanging, that marks, divides or guides |
| `mirror` | A reflective surface that doubles or redirects sight |
| `light_field` | An area defined by light rather than matter (non-physical, but spatially placed) |

**Sound anchors are not element types.** A placed sound (a cue, a tone, a voice) is a **spatial acoustic event**. It is an item of the Acoustic Spatial Cues catalogue, placed in a composition as a `sound_event` (§9), and described with the `acoustic_invitation` facet. It does not obstruct movement or occupy space unless a designer explicitly pairs it with a physical element through a relation.

**Not every term must appear in the pilot.** The vocabulary is a controlled list of *permitted* terms. A term is used only when the evidence supports it.

### 6.3 Facet `spatial_property`: what the element does to space
| Term | Definition |
|---|---|
| `permeability` | The degree to which passage, sight or sound passes through |
| `visibility` | What can be seen through or past the element (opaque → translucent → transparent) |
| `enclosure` | The degree to which space surrounds the body |
| `clearance` | The free space available for the body (beside, between, beneath) |
| `suspension` | Hanging above or around the body, defining space from above |
| `obstruction` | Blocking a direct path |
| `framing` | Marking a view or passage as distinct |
| `concealment` | Hiding part of the space or a body |

### 6.4 Facet `bodily_action`: what a body does
`cross`, `pass_beneath`, `bend`, `slow`, `approach`, `circle`, `avoid`, `pause`, `redirect`, `enter`, `hesitate`, `investigate`, `retreat`, `follow_edge`
Optional/general: `turn`, `climb`, `descend`

### 6.5 Facet `acoustic_invitation`: what a sound invites
| Term | Definition |
|---|---|
| `orient` | Gives the body a reference direction or position |
| `attract` | Draws the body towards the source |
| `reveal` | Makes audible what a boundary conceals |
| `invite_exploration` | Suggests an unknown or hidden space worth investigating |
| `deflect` | Pushes the body away or around |
| `mark_threshold` | Signals a change of condition at a boundary |

### 6.6 Facet `affordance`: permitted behaviour (used only in `affordances.csv`)
`pass_through`, `pass_beneath`, `obstructs`, `conceals`, `filters_visibility`, `filters_sound`, `invites_pause`, `invites_circling`, `invites_approach`, `supports_orientation`

### 6.7 Facet `general_architecture` (optional)
`axis`, `route`, `junction`, `level_change`, `edge`, `repetition`, `landmark`, `compression`, `expansion`. These are kept for wider research but are not the pilot's focus.

### 6.8 Facet `mechanism_family`
`boundary_permeability`, `obstacle_negotiation`, `threshold_invitation`.

## 7. Pilot scope and scale target

**Scale target:** ≥ 500 counting L1 source records per catalogue, ≥ 1,500 in total (§0.1). The pilot is the first quality-control checkpoint, not the final size.

**Pilot Session 01 uses exactly nine source records:** three Anatomy of Space, three Choreography of Space and three Acoustic Spatial Cues (see [COLLECTION_PROTOCOL.md §5](COLLECTION_PROTOCOL.md)). Its job is to test this schema and the data quality before collection is scaled up. Any schema changes it reveals are made before Phase 02.

## 8. Proposed folder structure and file naming (not yet created)

```
data/
├── catalogue/                         # master tables (CSV), the single source of truth
│   ├── sources.csv   source_files.csv   processes.csv   properties.csv   derived.csv
│   ├── relations.csv   affordances.csv   vocabulary.csv
│   ├── candidates.csv   batches.csv   setups.csv   review_log.csv   capture_sessions.csv
│   ├── provenance/{item_id}/          # exact API/page record + acquisition log (licence evidence)
│   ├── batches/{batch_id}/manifest.csv   # per-batch checkpoint manifest (§0.4)
│   ├── backups/                       # automatic copies of tables before any migration
│   └── setups/                        # set-up sketches and photos for own recordings
├── private/                           # never exported or published
│   └── consent_register.csv
├── anatomy_of_space/
│   ├── raw/{modality}/{item_id}/{original_filename}
│   └── derived/{derived_type}/
├── choreography_of_space/
│   ├── raw/{modality}/{item_id}/{original_filename}   # no raw folder entry for live sessions unless video saved with consent
│   ├── derived/{derived_type}/
│   └── derived/live_sessions/{session_id}/            # landmarks, descriptors, drawings of one webcam session
├── acoustic_spatial_cues/
│   ├── raw/{modality}/{item_id}/{original_filename}
│   └── derived/{derived_type}/
├── experiments/                       # FUTURE (§9): not created in Phase 01
└── exports/
    └── items.json                     # generated for the interface; never edited by hand
```

**File naming policy**
- Raw files keep their **original filename**, inside a folder named by `item_id`. The ID gives uniqueness and stability, and the filename stays as received.
- A raw file is renamed only when its original name cannot be stored, for example characters invalid on Windows, or excessive path length on OneDrive. The reason goes in `rename_reason`, and `original_filename` always records the name as received.
- Files are identified by `item_id` + `sha256`, never by filename alone.
- Large raw media may be excluded from any future git repository and backed up separately. *To decide in Phase 02.*

## 9. Future experiment relations (documented only, not implemented)

Later phases (07–11) will connect curated fragments to compositions, performers and transformations. The tables below show how that can be represented **without changing anything defined above**. They will be created only when those phases are approved.

| Future table | Represents | Key links |
|---|---|---|
| `compositions.csv` (`X-CMP`) | A saved version of an initial Blender composition | `blend_path`, `sha256`, `created_via` (e.g. Blender MCP process ID), `parent_composition_id` (versions) |
| `composition_elements.csv` (`X-ELM`) | One placed instance of a fragment in a composition | `composition_id`, `fragment_item_id` (AOS/COS item), `transform` (position/rotation/scale), `affordance_ids` (the approved affordances applied), `affordance_overrides` (with rationale) |
| `sound_events.csv` (`X-SEV`) | A sound from Acoustic Spatial Cues placed in a composition | `composition_id`, `sound_item_id` (ASC item), `position`, `onset_s`, `loop`, `acoustic_invitation` term |
| `experiment_runs.csv` (`X-RUN`) | One performance of one performer in one composition version | `composition_id` + `composition_sha256` (proves identical conditions), `performer` (`navigator` / `explorer`), `agent_model` (e.g. an Ollama model and version), `personality_version`, `random_seed`, `start_conditions` |
| `agent_decisions.csv` (`X-DEC`) | One decision step of a performer | `run_id`, `step`, `time_s`, `perceived_ids` (elements and sound events in range), `decision` (a `bodily_action` term), `target_id`, `agent_explanation` (**model_inferred**: the agent's text, not a verified reason) |
| (derived items, `X-DER`) | Performer trajectories, movement projections, generated sounds | parents = the run (and composition); normal `derived.csv` rules apply |
| `transformations.csv` (`X-TRF`) | A movement-driven change to the composition | `run_id`, `input_composition_id`, `rule` (name + version + parameters), `output_composition_id` and/or output mesh `X-DER` |
| `comparisons.csv` (`X-CPR`) | A comparison between runs or between original and transformed compositions | `compared_ids`, `method`, `measured_results` (property IDs), `designer_reading` (interpreted, with rationale) |

Principles carried forward:
- Agent output is **model_inferred**.
- Movement metrics are **measured**.
- The designer's readings are **interpreted**.
- Identical conditions for the Navigator and Explorer are proved by the same `composition_id` and `composition_sha256`.
- Every generated architectural output is a derived item with a full parent chain back to the original sources.

## 9a. Live movement influencing approved fragments (documented only, not implemented)

A live (or recorded) human movement may later *drive* a change to an **approved** fragment placed in a composition. The rules:

1. **Only approved fragments and approved affordances.** The movement never edits a source. Each change produces a **new composition version** (`X-CMP`, with the old one as parent) and/or a derived mesh.
2. **Designer-approved mapping rules** (a future `movement_mappings` table): `mapping_id`, `descriptor` (input), `target_parameter` (output), `function` (e.g. linear), `input_range`, `output_range`, `clamp` (min/max allowed change), `status` (proposed/approved), `rationale`.
3. **Relative inputs only.** Because webcam coordinates are uncalibrated (§3a), inputs are `body_relative` or normalised descriptors, never assumed metres.

| Movement descriptor (input) | Fragment parameter (output) | Example reading |
|---|---|---|
| Reach span (wrist-to-wrist ÷ shoulder width), max per session | Fragment **width** scale | A wider reach opens the curtain or frame wider |
| Bend depth (head-height drop ÷ torso length) | **Clearance height** of a curtain or suspended panel | A deep bend lowers the suspended edge |
| Dominant torso facing or travel direction (angle in image plane) | Fragment **orientation** (rotation about the vertical axis) | The element turns to face the approach |
| Pause duration near an element | Threshold **depth** or `invites_pause` parameter | Long hesitation deepens the threshold zone |
| Orbit angle travelled around an object | Object **position offset** along the orbit | Circling displaces the obstacle |

Each application is recorded as an `X-TRF` transformation, with the session ID, mapping IDs, input values (with coordinate space), output values and the resulting composition version. **Navigator/Explorer runs use the same mechanism**, so human-driven and simulation-driven transformations can be compared, while remaining separate records.

## 10. Illustrative examples — HYPOTHETICAL

> ⚠ **HYPOTHETICAL.** Nothing below has been collected, measured or analysed. Titles refer to pilot *candidates*; every ID, filename, checksum, measurement and decision is invented to illustrate the schema.

### 10.1 Anatomy of Space (hypothetical)
```yaml
source:                                   # HYPOTHETICAL
  item_id: AOS-SRC-00001
  catalogue: anatomy_of_space
  modality: drawing
  subtype: set_design
  title: "Espace rythmique"               # candidate, not yet verified
  creator: Adolphe Appia
  date_created: "c. 1909"
  source_origin: external
  source_name: Wikimedia Commons
  licence: PD-old-70        # to be verified
  licence_class: open
  original_filename: "Appia_espace_rythmique_1909.jpg"
  stored_filename:   "Appia_espace_rythmique_1909.jpg"   # not renamed
  raw_path: data/anatomy_of_space/raw/drawing/AOS-SRC-00001/Appia_espace_rythmique_1909.jpg
  sha256: "<hypothetical>"
  primary_mechanism_family: obstacle_negotiation
properties:                               # HYPOTHETICAL
  - {facet: quantity, name: width_px, value: 2400, unit: px, property_kind: measured}
  - {facet: element_type, value: volume, property_kind: interpreted, rationale: "Stepped blocks stand free in the stage floor"}
  - {facet: spatial_property, value: obstruction, property_kind: interpreted, rationale: "Blocks interrupt direct crossing"}
  - {facet: element_type, value: volume, property_kind: model_inferred, process_id: AOS-PRC-00002,
     note: "YOLOE prompt 'block'", confidence: 0.41, verification_status: unverified}
derived_fragment:                         # HYPOTHETICAL
  item_id: AOS-DER-00001
  derived_type: fragment
  parent_ids: [AOS-SRC-00001]
  process_id: AOS-PRC-00003               # SAM mask, reviewed
  is_fragment: true
  generated_by_project: true
affordances:                              # HYPOTHETICAL
  - {affordance_id: AOS-AFF-00001, item_id: AOS-DER-00001, affordance: obstructs, value: yes,
     status: approved, proposed_by: designer, decided_by: designer,
     rationale: "A solid mass the body must go around"}
  - {affordance_id: AOS-AFF-00002, item_id: AOS-DER-00001, affordance: invites_circling, value: partial,
     status: proposed, proposed_by: designer,
     rationale: "Freestanding on three sides; to be tested in composition"}
```

### 10.2 Choreography of Space (hypothetical)
```yaml
source:                                   # HYPOTHETICAL
  item_id: COS-SRC-00003
  catalogue: choreography_of_space
  modality: film
  subtype: own_recording
  title: "[Performer passes beneath hanging fabric towards a sound, take 2]"
  source_origin: own_recording
  setup_ref: SET-00001
  consent_ref: CNS-001                    # detail held in the private register
  licence: own-work
  licence_class: open
  original_filename: "IMG_4821.MOV"
  stored_filename:   "IMG_4821.MOV"
  raw_path: data/choreography_of_space/raw/film/COS-SRC-00003/IMG_4821.MOV
  primary_mechanism_family: boundary_permeability
properties:                               # HYPOTHETICAL
  - {facet: quantity, name: duration_s, value: 24.6, unit: s, property_kind: measured}
  - {facet: quantity, name: fps, value: 30, property_kind: measured}
  - {facet: element_type, value: curtain, property_kind: interpreted}
  - {facet: spatial_property, value: suspension, property_kind: interpreted}
  - {facet: bodily_action, value: hesitate, region: {t: [3.2, 5.0]}, property_kind: interpreted}
  - {facet: bodily_action, value: bend, region: {t: [5.0, 6.4]}, property_kind: interpreted}
  - {facet: bodily_action, value: pass_beneath, region: {t: [5.4, 7.1]}, property_kind: interpreted}
  # later, after Phase 02: pose → measured descriptor
  - {facet: quantity, name: head_height_drop_m, value: 0.38, unit: m, property_kind: measured,
     process_id: COS-PRC-00007, note: "computed from model_inferred pose COS-DER-00004"}
```

### 10.3 Acoustic Spatial Cues (hypothetical)
```yaml
source:                                   # HYPOTHETICAL
  item_id: ASC-SRC-00002
  catalogue: acoustic_spatial_cues
  modality: sound
  subtype: own_recording
  title: "[Sustained tone heard in front of and behind the fabric]"
  source_origin: own_recording
  setup_ref: SET-00001
  licence: own-work
  original_filename: "Recording_017.wav"
  stored_filename:   "Recording_017.wav"
  primary_mechanism_family: boundary_permeability
properties:                               # HYPOTHETICAL
  - {facet: quantity, name: sample_rate_hz, value: 48000, property_kind: measured}
  - {facet: quantity, name: attenuation_db, value: 4.2, unit: dB, property_kind: measured,
     process_id: ASC-PRC-00002, note: "RMS difference, front vs behind fabric"}
  - {facet: element_type, value: curtain, property_kind: interpreted}
  - {facet: spatial_property, value: permeability, property_kind: interpreted}
  - {facet: acoustic_invitation, value: reveal, property_kind: interpreted,
     rationale: "The tone remains clearly audible through the fabric that hides its source"}
relations:                                # HYPOTHETICAL — catalogues stay independent; links are explicit
  - {from_id: COS-SRC-00003, to_id: ASC-SRC-00002, relation_type: same_setup,
     property_kind: measured, evidence: "Both reference SET-00001"}
  - {from_id: ASC-SRC-00002, to_id: COS-SRC-00003, relation_type: shares_term,
     shared_term: "element_type:curtain", property_kind: interpreted}
```

### 10.4 Future experiment connection (hypothetical; tables not implemented)
```yaml
composition:                              # HYPOTHETICAL — FUTURE
  composition_id: X-CMP-00001
  blend_path: data/experiments/compositions/X-CMP-00001/scene_v1.blend
  composition_sha256: "<hypothetical>"
composition_elements:
  - {element_id: X-ELM-00001, fragment_item_id: AOS-DER-00001,      # Appia volume (mesh derived from the fragment)
     transform: {pos: [0, 2, 0]}, affordance_ids: [AOS-AFF-00001]}
  - {element_id: X-ELM-00002, fragment_item_id: AOS-DER-00007,      # curtain fragment from another Anatomy source
     transform: {pos: [0, 4, 0]}, affordance_ids: [AOS-AFF-00005],  # pass_beneath: conditional
     affordance_overrides: none}
sound_events:
  - {event_id: X-SEV-00001, sound_item_id: ASC-SRC-00002, position: [0, 6, 1.2],
     acoustic_invitation: reveal}
experiment_runs:                          # identical conditions: same composition_id + sha256
  - {run_id: X-RUN-00001, composition_id: X-CMP-00001, performer: navigator, agent_model: "<Ollama model, TBD>", random_seed: 7}
  - {run_id: X-RUN-00002, composition_id: X-CMP-00001, performer: explorer,  agent_model: "<Ollama model, TBD>", random_seed: 7}
agent_decisions:
  - {decision_id: X-DEC-00004, run_id: X-RUN-00001, step: 4, perceived_ids: [X-ELM-00002, X-SEV-00001],
     decision: avoid, target_id: X-ELM-00002, property_kind: model_inferred,
     agent_explanation: "Source located; route around the curtain keeps orientation."}
  - {decision_id: X-DEC-00011, run_id: X-RUN-00002, step: 4, perceived_ids: [X-ELM-00002, X-SEV-00001],
     decision: pass_beneath, target_id: X-ELM-00002, property_kind: model_inferred,
     agent_explanation: "Hidden source; go beneath to investigate."}
derived:                                  # trajectories are generated outputs
  - {item_id: X-DER-00001, derived_type: motion_path, parent_ids: [X-RUN-00001, X-CMP-00001]}
  - {item_id: X-DER-00002, derived_type: motion_path, parent_ids: [X-RUN-00002, X-CMP-00001]}
transformations:
  - {transformation_id: X-TRF-00001, run_id: X-RUN-00002, input_composition_id: X-CMP-00001,
     rule: "lift_boundary_along_path v0.1", output_composition_id: X-CMP-00003}
comparisons:
  - {comparison_id: X-CPR-00001, compared_ids: [X-CMP-00002, X-CMP-00003], method: "path length, pauses, displaced elements",
     designer_reading: {property_kind: interpreted, rationale: "<to be written>"}}
```

This chain traces every generated architectural output back to the original curated sources (Appia drawing, curtain photograph, own sound recording), through approved affordances, agent decisions and transformation rules.

## 11. Interface export (`exports/items.json`)

One record per searchable item (accepted sources and accepted derived items), containing:

- core metadata and attribution;
- `original_filename`;
- `source_origin` or `generated_by_project`;
- **accepted or corrected** model labels only;
- interpreted tags **grouped by facet**;
- **approved** affordances;
- measured key values;
- `parent_ids` / `children_ids`;
- related items.

Unverified model outputs and proposed affordances are never used as filters. They may only be shown, marked "unverified" or "proposed".
