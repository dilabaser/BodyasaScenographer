# COS-BAT-00001 — Micro-batch Implementation Proposal

**Catalogue:** Choreography of Space · **Phase:** 01 (QC-0, pilot)
**Status:** IMPLEMENTED (`src/acquisition/run_batch.py`, `adapters/commons.py`, `http_client.py`, `media_probe.py`); offline tests pass. **Live run PAUSED:** Wikimedia's media server answered every download request with HTTP 429 ("Too many requests", Retry-After 120 s). Row 1 is checkpointed at `reviewed_accept`; nothing was downloaded. See PROJECT_PROGRESS.md.
**Purpose:** prove the **batch pipeline** (manifest, licence verification, duplicate detection, failure recovery, registration) on **one** new source before any larger batch. Volume is not the goal.

---

## 1. The source: *Danse serpentine* (Lumière, 1897), Wikimedia Commons

Read-only metadata from the Commons API (`prop=videoinfo`), checked 2026-11-23. The first request returned **HTTP 429 (too many requests)**; a retry after the suggested wait succeeded. This confirms that back-off is needed.

| | Value |
|---|---|
| File page | https://commons.wikimedia.org/wiki/File:Danse_serpentine_(Lumi%C3%A8re,_1897).webm |
| Licence (API `extmetadata`) | `LicenseShortName` = Public domain · `License` = pd · `Copyrighted` = False · `AttributionRequired` = false |
| Artist / credit (API) | "Unknown filmmaker, produced by the Lumière brothers" · *Lumière! Le Cinématographe (1895–1905)* |
| Date (API) | 1897 |
| Original upload | 1366 × 1024, VP9 WebM, **158,536,940 bytes (≈ 159 MB)**, 52.8 s; Commons SHA-1 `afbad52bc3e5dd8d1c1bb3e49dda179edb063d39`; uploaded 2024-08-24 |

### 1.1 Original versus smaller versions

These are the transcodes the API currently lists. Sizes are estimated from bandwidth × duration.

| Version | Resolution | Format | ≈ Size | For the technical test |
|---|---|---|---|---|
| Original | 1366 × 1024 | WebM VP9 | 159 MB | Large; slow to download and handle on OneDrive |
| **480p transcode** | **640 × 480** | **WebM VP9 + Opus** | **≈ 5.3 MB** | **Recommended.** Manageable; enough resolution for later pose tests on a full-figure dancer |
| 360p transcode | 480 × 360 | QuickTime MPEG-4 | ≈ 5.4 MB | Older codec, lower resolution |
| 240p transcode | 320 × 240 | WebM VP9 | ≈ 1.6 MB | Too small for pose analysis |

(An earlier page view mentioned a 720p transcode; the API does not list one now, so it is not assumed.)

**Recommendation:** acquire the **480p transcode** as the stored file, with `file_role = access_copy`, and keep full provenance of the original:
- the original's URL, size, resolution and Commons SHA-1 go in the provenance record and the acquisition log;
- `source_files.notes` states "Wikimedia transcode 480p VP9 of the original upload (SHA-1 afbad52b…)";
- the **source record (L1) is the film**, not the file. Fetching the original later adds a second file (`file_role = primary`) to the **same** source and never creates a new source.

**Caveat:** Wikimedia may regenerate transcodes, so the 480p file's bytes are not guaranteed to stay identical over time. Our own SHA-256 of the copy we received is the fixed reference, and the transcode URL and retrieval date are recorded.

## 2. Files the implementation would create

**Code** (standard library only):
```
src/acquisition/run_batch.py              # generic manifest-driven runner (steps, checkpoints, retries)
src/acquisition/adapters/commons.py       # Commons-specific: query API, check licence, choose version
tests/test_run_batch.py                   # offline tests with a fake adapter (no network)
```
**Data** (for this batch):
```
data/catalogue/batches.csv                                    # new table; row COS-BAT-00001
data/catalogue/batches/COS-BAT-00001/manifest.csv             # one row per planned item (checkpoint)
data/catalogue/batches/COS-BAT-00001/run_log.jsonl            # one line per step event (append-only)
data/catalogue/provenance/COS-SRC-00001/commons_api_videoinfo.json   # exact API response = licence evidence
data/catalogue/provenance/COS-SRC-00001/acquisition_log.json
data/choreography_of_space/raw/film/COS-SRC-00001/Danse_serpentine_(Lumière,_1897).webm.480p.vp9.webm   # read-only
```
**Catalogue rows added:**
- `sources`: COS-SRC-00001, `review_status = pending` until you review it;
- `source_files`: COS-FIL-00001, `access_copy`;
- `processes`: acquisition and measurement;
- `properties`: duration, width, height and file size, all measured from the file header where the standard library allows; otherwise from the API, labelled as API-reported;
- `candidates`: COS-CND-00001 set to `acquired`.

## 3. The batch manifest

`manifest.csv`, one row per planned item. The columns follow [METADATA_SCHEMA.md §0.4](METADATA_SCHEMA.md):

| row | dedup_key | source_url | media_variant | status (initial) | purpose |
|---|---|---|---|---|---|
| 1 | `commons:Danse_serpentine_(Lumière,_1897).webm` | Commons file page | `480p.vp9.webm` | `planned` | The new source |
| 2 | *same as row 1* | *same* | *same* | `planned` | **Deliberate duplicate**: must end `skipped_duplicate` |

Other columns: `external_ids`, `media_url`, `licence_seen`, `licence_evidence`, `relevance_note`, `family_guess` (`boundary_permeability`, a proposal only), `reviewer`, `attempts`, `last_error`, `bytes_expected`, `bytes_received`, `sha256`, `updated`, `item_id`.

**Status flow per row:**
```
planned → licence_verified → reviewed_accept → downloaded → registered
             ↘ licence_failed          ↘ reviewed_reject
planned → skipped_duplicate        (at any point: failed, with attempts and last_error)
```
- `reviewed_accept` for row 1 records **your existing decision** (COS-CND-00001 = SELECTED), reviewer "project designer".
- The manifest is rewritten safely (temporary file, then replace) **after every step**, so it is always a valid checkpoint.

## 4. Licence verification (before any media request)

The adapter fetches `prop=videoinfo|categories` and saves the **exact JSON** as evidence. It then requires:

1. `extmetadata.LicenseShortName` in an allow-list: Public domain, CC0, CC BY *x*, CC BY-SA *x*. Anything else → `licence_failed`.
2. `Copyrighted` is `False`, **or** the licence is an open CC licence (attribution is then recorded).
3. The file is **not** in a deletion-request or copyright-violation category.
4. `mediatype = VIDEO`; the chosen transcode exists in `derivatives`.
5. Media URLs are https, on `upload.wikimedia.org`.

Only rows that pass become `licence_verified`. The `licence_basis` stored in `sources.csv` quotes the API values; `licence_evidence_path` points to the saved JSON.

## 5. Duplicate detection

| Layer | When | Action |
|---|---|---|
| 1. `dedup_key` already in `sources.csv` | Before any network request | `skipped_duplicate` (no request made) |
| 2. `dedup_key` repeated within the manifest | Before processing the later row | The later row → `skipped_duplicate` (row 2 tests this) |
| 3. Downloaded file's SHA-256 equals an existing `source_files` checksum | After download, before registration | Row stops as `failed` with `last_error = possible_duplicate:<file_id>`, for your review. Never registered automatically |
| 4. Near-duplicates (same film from another archive) | Later, after Phase 02 (perceptual or video fingerprint) | Flag only |

## 6. Failure recovery

- **Rate limits and server errors** (429, 500, 502, 503, 504): retry up to 5 times, honouring `Retry-After`, otherwise with exponential back-off (2, 4, 8, 16, 32 s). A minimum pause of 1 s between requests. A generic User-Agent with no personal data.
- **Interrupted download:** bytes go to `*.part`. On restart, if a `.part` exists, the runner requests the rest with an HTTP `Range` header.
  - If the server replies `206`, it appends.
  - If it replies `200` (range not honoured), it restarts cleanly.
  - The file is renamed into place only when its size equals `Content-Length`.
- **Crash between download and registration:** the manifest already records `downloaded` with `sha256` and `bytes`. On restart the runner re-hashes the file, and only registers it if the hash matches.
- **Registration is recoverable, NOT atomic** (corrected at implementation). Each single CSV table is replaced atomically, but a set of several tables cannot be written as one transaction. Instead:
  1. A **registration journal** (`registration_journal.json`) is written first. It lists the file move, the provenance files and every row for `processes`, `source_files`, `properties` and `sources` (written in that order, `sources` last), plus the candidate update.
  2. The steps are applied one by one. Each is idempotent: rows whose ID already exists are not added again, and a file already in place is checked by SHA-256.
  3. **Detection:** if the process stops part-way, the journal remains. Until it is repaired, `validate_catalogue` reports the partial state (e.g. "file belongs to unknown source").
  4. **Repair:** the next run finds the journal **before doing anything else** and rolls the registration forward to completion. It needs no network. The journal is deleted only after the manifest row is `registered`.
  5. **Limits:** this assumes a single writer (no two runs at once). OneDrive syncing during a run is not protected against.
- **Re-running a completed batch** does nothing: rows marked `registered` or `skipped_duplicate` are skipped.

**Planned tests:**
- **Offline** (`tests/test_run_batch.py`, with a fake adapter and no network): duplicate rows, licence failure, a 429 followed by success, a simulated interrupted `.part` resumed with `Range`, a crash after download, and an idempotent re-run.
- **Live test** (after approval): run the batch with a deliberate stop after the first part of the download, then resume.
  - Verify that the final size equals `Content-Length`.
  - Verify that the first bytes of the resumed file equal the saved partial file.
  - Then validate the catalogue (expected: 0 errors; COS L1 = 1, pending; L2 = 1).

## 6a. Manual browser download with controlled import (designer decision after HTTP 429)

- **Script:** `src/acquisition/import_manual.py`, which has a `--check-only` mode.
- **Inbox:** `data/catalogue/batches/COS-BAT-00001/manual_inbox/` (exactly one file).
- **Same source:** it uses the **same** manifest row and registration journal, so the film stays **one** source (COS-SRC-00001 once registered) and is never a second record.
- **Reference values** (from an HTTP HEAD of the 480p URL, 2026-11-23T18:22:20Z, headers only):
  - size **5,300,127 bytes**;
  - Wikimedia checksum `x-object-meta-sha1base36 = k3fm1wli8zdf8gpmszaszqp952nf2fs`.
  
  These are recorded in `batch_definitions.py`.
- **Ten checks must all pass** before anything is written:
  1. the row is waiting for media;
  2. the source is not registered yet;
  3. the saved licence evidence still passes;
  4. the evidence and manifest name the same 480p URL;
  5. exactly one file is supplied;
  6. it is a real WebM (DocType);
  7. its size matches;
  8. its SHA-1 matches Wikimedia's checksum;
  9. it is 640 × 480;
  10. its duration matches the original ±1 s, and its SHA-256 is new.
  
  (The last check combines two conditions.)
- **Order:**
  1. Copy to staging and re-verify the SHA-256.
  2. Mark the manifest row `downloaded`.
  3. Write the journal.
  4. Move the file into `raw/film/COS-SRC-00001/`, make it read-only and verify again.
  5. Write the table rows (`retrieval_method = manual_download`; the browser filename and all checks are recorded in provenance).
  6. Mark the manifest row `registered`.
  7. Remove the journal and the inbox copy.
- **Uncertainty:** the meaning of Wikimedia's `sha1base36` header is assumed, not documented by us. If it fails while every other check passes, the import stops for review. Nothing is changed.

## 7. Expected result

| Level | Choreography of Space after the test |
|---|---|
| L1 sources | 1 (COS-SRC-00001, `pending` until your review; counts toward 500 once accepted) |
| L2 files | 1 (480p access copy ≈ 5.3 MB) |
| L3–L5 | 0 (no segments, no ML, no generated outputs) |

## 8. Out of scope

Pose estimation or any ML · the original 159 MB file · other Commons items · Freesound and Smithsonian adapters · webcam · Blender · interface.
