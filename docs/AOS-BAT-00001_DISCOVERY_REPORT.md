# AOS-BAT-00001 — Discovery report (run 02)

**Status:** discovery complete; **awaiting designer visual review**. Nothing downloaded; catalogue unchanged; all candidates undecided.
**Gallery:** `data/catalogue/batches/AOS-BAT-00001/review/contact_sheet.html`
**Run record:**
- `discovery/discovery_manifest.csv` (29 rows), `discovery/evidence/` (29 provider records);
- `discovery/discovery_log.json`, `discovery/console_log.txt`, `discovery/RUN_02_RECORD.json` (code hash, failures, timing);
- run 01: `discovery_runs/run_01/`. This is a **reconstructed** record: the console log was recovered, and the candidate list was recovered from the session transcript. The 33 per-item evidence files and the run-01 manifest and log are **permanently lost**, because they were deleted without being archived.

## 1. Counts (29 unique candidates; 29 unique dedup keys; target was 40)

| Category | Found | Target | Providers | Eligibility |
|---|---|---|---|---|
| A Historical scenographic drawings | 12 | 12 | Met 8, AIC 4 | all eligible (CC0) |
| B **Contemporary scenography / immersive installations** | **1** | 10 | Openverse 1 | **reference_only** |
| C Fabrics, membranes, tents, temporary architecture | 6 | 8 | Met 5, AIC 1 | all eligible (CC0). **All historical**; no contemporary item found |
| D Spatial objects and 3D | 6 | 6 | Sketchfab 6 | eligible_requires_account |
| E Frames, thresholds, portals | 4 | 4 | Met 3, AIC 1 | all eligible (CC0) |
| **Total** | **29** | 40 | Met 15 · AIC 7 · Sketchfab 6 · Openverse 1 | eligible 22 · requires account 6 · reference_only 1 |

**Contemporary scenography eligible for download: 0.** The single contemporary candidate (C023, a Flickr photo of stage spotlights) is reference_only under the rights rule, and weak in relevance.

## 2. Why contemporary material is missing (reported, not filled)

- **10 of 12 Openverse queries failed** after 4 retries each: HTTP 504 Gateway Timeout, one 500. This happened even with dead-link checking disabled. Run 01 had the same problem (7 of 12 failed).
- No historical items were substituted for the missing contemporary ones.
- **Even when Openverse answers,** contemporary photographs default to `reference_only` (the rights in the depicted work are unclear). So **Openverse cannot supply eligible contemporary material**.
- **Realistic routes:**
  - your own photographs of installations and performances;
  - written permission or press kits from practitioners and festivals;
  - Commons items whose uploader is demonstrably the artist or an official source.

## 3. Quality review (Claude, metadata only; for your visual judgement)

**Note:** these are proposals in `review/quality_notes.csv`, shown on each card. They are not decisions.

| Flag | Count | Candidates |
|---|---|---|
| relevant | 21 | stage-set drawings C001–C006, C008, C012, C017, C020; theatre architecture C009; portals/arch C013–C015; textiles/canopies C018, C019, C021, C022; 3D C024–C026 |
| weak | 5 | C007 Degas *On the Stage* (painting of a performance, not a spatial design); C010 theatre-building ornament; C016 abbey gateway elevation (conventional architectural documentation); C023 stage spotlights photo; C028 generic game-ready screen asset |
| **irrelevant** | 2 | **C011** Roman intaglio gem with a theatre mask (jewellery); **C029** TV remote control (matched "theatre seat") |
| **sensitive** | 1 | **C027** Cameroonian chieftain's stool (cultural-heritage object; using it as a generic "obstacle" needs an ethical decision) |

**Research types are kept distinct** on every card:
- historical_scenography_drawing;
- historical_architectural_drawing;
- performance_depiction;
- architectural_fragment;
- material_fragment_textile;
- object_3d;
- contemporary_photograph.

## 4. Duplicate detection

- **Identity is by provider identifier:** `met:<objectID>`, `aic:<id>`, `sketchfab:<uid>`, `flickr:<id>`, `commons:<file>`. These are checked against registered sources and pilot candidates.
- C024 is flagged **continues_pilot_candidate AOS-CND-00002** (the Smithsonian Side Chair), matched by its Sketchfab UID.
- Similar titles raise a flag **only across different providers** (none in run 02). Two Cicéri "Design for a Stage Set" drawings (C002, C004) are correctly kept as separate Met objects.
- The Bibiena drawing (`met:344317`) did not appear in run-02 results, so the check against registered sources was not triggered live (it is implemented).

## 5. Licences and access

| Group | Count | Status |
|---|---|---|
| Met / AIC | 22 | CC0 via the API's public-domain flags; evidence saved per item |
| Sketchfab | 6 | CC0 ×5, CC BY ×1 (C026, Japanese folding screen: attribution required). **Download needs a Sketchfab account token** (not requested) |
| Openverse | 1 | CC BY photograph; reference_only |

## 6. Gallery check

**Headless Chrome** (all 29 cards shown, details and licence badges present, "Export decisions" produced a valid file with 29 entries):

| Provider | Result |
|---|---|
| Sketchfab | 6/6 images loaded |
| AIC | 7/7 showed the **blurred provider preview** (IIIF returns 403 to non-browser requests) |
| Met | 15/15 showed the "open source page" note. The Met blocks **headless** browsers; with a normal Chrome identity the image server answered `206 image/jpeg`, so **Met thumbnails are expected to load in your normal browser** |
| Openverse | 1 showed the note (its thumbnail proxy returned 424; the fallback to the original image did not load headless) |

**Not verified:** how many Met and AIC thumbnails load in your own browser. Please report what you see.

## 7. Validator

Catalogue validator: **0 errors** (1 expected warning: `derived` table not created). The registered catalogue is unchanged: AOS 1 counting · COS 1 pending · ASC 0.
