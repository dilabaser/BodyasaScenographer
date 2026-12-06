# Next Batches — Proposal

**Status:** PROPOSED. Nothing discovered or downloaded yet. The access details marked *verify* are checked at discovery time (read-only API calls).
**Workflow:** [BATCH_WORKFLOW_V2.md](BATCH_WORKFLOW_V2.md)

---

## 1. AOS-BAT-00001 — first Anatomy of Space batch (target: 40 candidates in the contact sheet)

Discovery runs first, collecting about 80 raw hits that are filtered automatically. You then select from **40** candidates. Categories follow the scenographic families; providers are deliberately mixed.

| Category | Target | Providers (access) | Example discovery queries | Licence conditions | Est. size |
|---|---|---|---|---|---|
| **A. Historical scenographic drawings** (stage sets, perspective sequences, curtains, portals) | 12 | The Met API (no key) · Art Institute of Chicago API (no key) · Cooper Hewitt / Smithsonian Open Access (free api.data.gov key) | "stage design", "design for a stage set", "theatre curtain", "proscenium", "scenography" | CC0 / public domain only (API flags `isPublicDomain` / `is_public_domain` / CC0 `usage`) | 12 × 1–8 MB ≈ 20–80 MB |
| **B. Contemporary scenography and immersive installations** | 10 | **Openverse API** (aggregates Flickr, Wikimedia Commons and others, with licence metadata; anonymous, rate-limited; *verify*) → files fetched from the original provider | "immersive installation", "scenography", "stage set design", "light installation", "theatre set" | CC0 / CC BY / CC BY-SA photographs. **Underlying-work rights flag required** (photo of a copyrighted installation) | 10 × 2–8 MB ≈ 20–80 MB |
| **C. Hanging fabrics, membranes, veils, experimental and temporary architecture** | 8 | Wikimedia Commons API (metadata) · Openverse | "textile installation", "fabric pavilion", "tensile membrane structure", "curtain installation", "suspended fabric" | As B. Commons media needs a UA contact or manual import | 8 × 2–8 MB ≈ 15–60 MB |
| **D. Spatial objects and 3D** (chairs, screens, stage objects, furniture as obstacles) | 6 | Smithsonian 3D (CC0 subset) · Sketchfab API (CC0 / CC BY models; downloads need an account token, *verify*) | "chair", "screen", "folding screen", "stage prop", "plinth" | CC0 / CC BY only; includes the already-selected **Cooper Hewitt Side Chair (AOS-CND-00002)** | 6 × 5–60 MB ≈ 30–300 MB |
| **E. Frames, thresholds and portals** (architectural and stage) | 4 | Met · AIC · Commons | "portal", "doorway design", "arch design", "triumphal arch stage" | CC0 / PD; CC BY(-SA) for photographs | 4 × 1–8 MB ≈ 5–30 MB |
| **Total** | **40** | **≥ 6 providers** (Met, AIC, Cooper Hewitt/Smithsonian, Wikimedia Commons, Flickr via Openverse, Sketchfab) | | | **≈ 90–550 MB** (3D models dominate) |

**Automatic checks before the contact sheet:**
- the licence is on the allow-list and evidence is saved;
- the `dedup_key` is new (the Bibiena drawing, `met:344317`, is excluded automatically);
- the image's short side is ≥ 1000 px (the 3D size limit is set per batch);
- providers stay balanced, with no single provider above 40 % of the 40;
- underlying-work rights are flagged for categories B and C.

**What you need to decide or provide before discovery:**
1. A free **api.data.gov key** for Smithsonian / Cooper Hewitt. You create it; it is stored as an environment variable, never in the project.
2. A **Sketchfab account token**, *or* drop Sketchfab from the batch (Smithsonian 3D only).
3. **Commons media:** a contact for the User-Agent (project page or project email), *or* manual import for selected Commons items.
4. **Underlying-work rights rule** for contemporary photographs (`uncertain` → restricted internal use, or contextual only).

## 2. ASC-BAT-00001 — Acoustic Spatial Cues pilot (validates the third modality)

The three sounds already **selected in principle** (Pilot 01), so the third modality is validated with known, licence-checked items:

| Candidate | Freesound | Licence (verified on the sound page) | Format / duration | Est. size | Role (proposed) |
|---|---|---|---|---|---|
| ASC-CND-00001 "Singing bowl.wav" (juskiddink) | 122650 | **CC BY 4.0** (attribution required) | WAV · 1:24 | ≈ 7–22 MB | invitation |
| ASC-CND-00002 "Curtains Textile Texture.wav" (RutgerMuller) | 51140 | CC0 | WAV 24-bit mono 44.1 kHz · 3.6 s | ≈ 0.5 MB | body–element interaction |
| ASC-CND-00003 "Lots of Footsteps and Stomping in an Empty Theatre" (wolfdoctor) | 555116 | CC0 | M4A stereo 48 kHz · 1:27 | ≈ 1.6 MB | spatial condition |

**Access:** Freesound **original files need a logged-in download** (browser) or OAuth2. API previews are lossy MP3/OGG copies.

**Recommended route** (same as the video pilot, which is proven):
1. You download the three originals while logged in to Freesound.
2. They go into the batch's `manual_inbox/`.
3. The **generalised import** checks each one: identity via the Freesound page/API metadata saved as evidence; audio type and duration from the file header (`wave` module for WAV, MP4 box for M4A); size; SHA-256; new `dedup_key` `freesound:<id>`.
4. Registration with `review_status = pending`.
5. **Your listening review** decides acceptance and confirms the role, recorded as `acoustic_invitation` interpretations.

**What this validates:** audio headers and duration measurement, attribution handling (CC BY), the M4A container, a multi-row manifest with three rows, and batch completion with several rows.

**Code needed (small):** a Freesound adapter (metadata + licence checks; an API key for metadata is optional, since the public sound page can be saved as evidence instead), WAV/M4A probes, and generalising `import_manual.py` from "one WebM row" to "N rows with per-row expected identity".
