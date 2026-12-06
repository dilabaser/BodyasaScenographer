# Batch Workflow v2 — Faster, Workshop-Style Collection (Proposed)

**Status:** **APPROVED** as the project direction (2026-11-23).
- **Implemented:** stage 1+2 (`src/acquisition/discovery.py`) and stage 3 (`src/acquisition/contact_sheet.py`).
- **Not yet built:** `apply_decisions`, batch acquisition for images and 3D, `accept_batch`, `ml_batch`.
- No AOS media downloaded.
**Why:** the pilot proved the data system (IDs, provenance, licence evidence, duplicates, recovery, validation) one item at a time. Reaching **≥ 500 accepted core sources per catalogue** needs batches of 25–50 items, with **one human review session per batch** instead of one prompt per file.

---

## 1. What the workshop notebooks did, and what we take from them

| Workshop | Method | Strength to adopt | Limitation we must not copy |
|---|---|---|---|
| **W1 — Selenium scraping** (Amazon, Met website) | Browser automation, CSS/XPath selectors, a loop over result pages, `requests` image download, titles/authors/prices to CSV | **Automated discovery across result pages**; one loop handles many items; CSV output | No licence check (Amazon images are copyrighted); site terms ignored; fragile selectors; filenames from titles (collisions); no checksums, duplicates or provenance; three separate CSVs that can drift apart |
| **W2 — Met API → manifest** | Paginated API search, public-domain filter, stale-ID handling, image verification, `manifest.csv`, then CLIP / YOLO / SAM and `items.json` | **API-first discovery with automatic licence filtering**; one manifest per dataset; **ML straight after acquisition** (CLIP embeddings, neighbours, PCA); interface bundle | The manifest mixes source and file; the licence is a fixed string; no review state; no resumption; ML outputs not separated from facts |

**Our v2 combines them:**
- W1's breadth (several sites, automated paging);
- W2's discipline (APIs, licence filter, manifest, early ML);
- our provenance system (licence evidence, `dedup_key`, checksums, journal, five counting levels, review history).

## 2. Stages (one command or one review session per stage, per batch)

```
1 DISCOVER     adapters query several APIs/sites -> 60-100 raw hits -> candidate manifest
2 AUTO-VERIFY  licence + permission rules, provenance fields, dedup (dedup_key, known sources),
               size/format, underlying-work rights flag -> keep 25-50 candidates
3 REVIEW       contact sheet (thumbnails + metadata + flags) -> designer selects in one session
4 ACQUIRE      unattended: download selected rows (rate limits, resume, checksums) -> register
               (review_status = pending)                               [run_batch.py, extended]
5 ACCEPT       designer acceptance of the acquired items (bulk, from the same or a second session)
               -> review_log entries per item                          [record_review, batch mode]
6 ML (batch)   CLIP / pose / audio models on the accepted batch -> L4 outputs (unverified)
7 QC           validator + batch report (counts per level, families, sources, rejects, failures)
```

### Acquisition is not acceptance
| Decision | Who | When | Effect |
|---|---|---|---|
| **Select for acquisition** | Designer, in the contact sheet | Before download | Row → `reviewed_accept`; downloaded and registered with `review_status = pending` |
| **Accept as a core source** | Designer | After a successful acquisition and verification | `review_log` entry per item → `review_status = accepted`; it now counts toward 500 |

**Speed option:** in the contact sheet the designer can mark an item "**select + accept if acquisition succeeds**". The acceptance is then recorded as its **own** review entry, *after* the file has been verified, with the reason "accepted in contact-sheet session <id>". Acceptance is never recorded for an item that failed acquisition or verification.

### Decision options in the contact sheet
`select` · `select + accept` · `maybe` (kept as a candidate for a later batch, not downloaded) · `contextual` (registered as a reference with no file) · `reject` (with a short reason code: irrelevant / duplicate / licence / quality). Optional per item: family tags and element type (stored as **designer** interpretations), and a free note. **Uncertainty** is recorded explicitly: `maybe`, "licence uncertain", "underlying-work rights uncertain".

## 3. Contact sheet / review gallery

- A **local HTML file** `data/catalogue/batches/<batch>/review/contact_sheet.html`, generated per batch and opened in your browser. No server, no account.
- Each card shows:
  - a thumbnail, loaded from the provider's official thumbnail URL (nothing stored at this stage);
  - title, creator, date, source and link;
  - a licence badge (PD/CC0 · CC BY · CC BY-SA · restricted);
  - flags (possible duplicate, underlying-work rights, low resolution, 3D model size);
  - the suggested category.
- Keyboard shortcuts (S / A / M / C / R, arrow keys), filters by category and flag, and a progress counter.
- An **"Export decisions"** button saves `decisions_<batch>.json`. A browser page cannot write into the project folder itself, so you save that file into the batch folder. `apply_decisions.py` then checks it (every candidate decided once, valid values) and writes the decisions into the manifest and review log.
- **Estimate:** 40 candidates ≈ 10–15 minutes of review.

## 4. Licences, permissions and access policies (automatic, conservative)

- **Allowed for storage:** PD, CC0, CC BY, CC BY-SA, and the institution's open-access flag. Each is checked from API metadata and saved as evidence.
- **Restricted** (CC BY-NC, museum non-commercial terms): stored only if you approve restricted use for the batch, and flagged.
- **No licence, or "all rights reserved":** the item is never downloaded. It is offered as `contextual` (reference only).
- **Underlying-work rights (new field, proposed: `underlying_work_rights`).** A CC-licensed *photograph* of a *contemporary installation or stage set* can still depict a copyrighted work. Values:
  - `public_domain`;
  - `photo_licence_covers` (e.g. the photographer is the artist, or it is the official press release);
  - `freedom_of_panorama` (permanent public work, depending on the country);
  - `uncertain`.
  
  **Designer decision (2026-11-23):** if reuse rights in the depicted work are unclear, the candidate is **`reference_only`** (metadata, link and evidence only). It is **not downloaded or processed** until evidence or explicit permission supports acquisition. The contact sheet disables "select" for such candidates.
- **Websites without an API:** only when the site's terms allow automated access, or after manual collection with recorded permission. Bulk crawling is never used. Each site gets its own adapter or checklist.
- **Access policies:**
  - per-provider politeness settings (minimum interval, maximum requests per run);
  - Retry-After honoured;
  - API keys read from environment variables, never stored in the project.
  - **Wikimedia media downloads need a User-Agent with contact information** (the 429 lesson). Until you decide on a contact (e.g. a project page or a dedicated project email), Commons media goes through the **manual-import** route.

## 5. Duplicates and identity (automatic)

- **`dedup_key` per provider:** `met:<id>`, `aic:<id>`, `si:<id>`, `commons:<file>`, `flickr:<id>`, `sketchfab:<uid>`, `freesound:<id>`, `europeana:<id>`.
- **Cross-provider duplicates** (the same artwork reached via Openverse and the Met) are found by matching the provider's own identifiers where the aggregator gives them, otherwise by title + creator + date similarity. They are **flagged in the contact sheet**, never merged automatically.
- **After download:** identical SHA-256 → stop for review. Later, once Phase 02 is verified, near-duplicate images are flagged by perceptual hash or CLIP similarity.

## 6. Automation without a prompt per file

- One command per stage:
  - `discover_batch <batch>`;
  - `build_contact_sheet <batch>`;
  - `apply_decisions <batch>`;
  - `run_batch <batch>` (downloads **all** selected rows, unattended, resumable);
  - `accept_batch <batch>`;
  - `ml_batch <batch>`.
- Typical flow per batch: **one** Claude session for discovery and the contact sheet → **your** review → **one** session for acquisition, acceptance, validation and the report.
- Failures (429, timeouts, licence changes) are recorded per row. The batch completes with the rest and reports what needs attention.

## 7. Extending to video and audio

The same manifest, contact sheet and runner. Only the adapter and media probe differ:

| Modality | Preview in the contact sheet | Measurement | Fallback |
|---|---|---|---|
| Video (Commons, Open Beelden, IA) | Poster frame + playable preview link | WebM/MP4 header (width, height, duration) | Manual import (proven in COS-BAT-00001) |
| Audio (Freesound, OpenAIR, Commons) | Embedded player link (provider preview) + waveform image if provided | WAV header (`wave` module); MP4/M4A duration box | Manual import (logged-in browser download) |
| 3D (Smithsonian, Sketchfab) | Provider thumbnail + 3D viewer link | File size, format, vertex/face count (for OBJ/GLB/PLY headers) | Manual import (account downloads) |

## 8. ML from the start (not after 1,500 files)

- **Phase 02 (environment verification) should run now, in parallel.** It needs your approval for installs: a pinned Python 3.12 environment, PyTorch (CPU), CLIP, MediaPipe, YAMNet / audio features, each checked on this laptop.
- **Then ML runs per accepted batch** (`ml_batch`). Results are cached by file SHA-256, so they are never recomputed.
  - **Anatomy:** CLIP embeddings and text search; YOLOE/SAM on request.
  - **Choreography:** pose (MediaPipe/YOLO26-pose) with tracking-quality data.
  - **Acoustic:** YAMNet labels and audio features.
- **Optional, at discovery:** CLIP similarity between candidate thumbnails and our family vocabulary, used **only to sort** the contact sheet. It never filters out or labels candidates.
- All ML output is L4, `unverified`, audited on a sample (10 % + all low-confidence).

## 9. Throughput estimate (honest)

| | Per batch | To 500 accepted per catalogue |
|---|---|---|
| Discovery + auto-verify | ~5–15 min machine time | — |
| Designer review | ~10–15 min (40 items) | ~13–20 batches (assuming 60–80 % selected and accepted) |
| Acquisition | unattended; minutes (images) to an hour (3D/video) | — |
| Bottlenecks | Commons media (needs a UA contact or manual import), Freesound originals (login/OAuth), Sketchfab (token), contemporary-work rights | Choreography remains the scarcest catalogue |
