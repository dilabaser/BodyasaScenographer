# ASC-BAT-00001 — Acoustic Spatial Cues pilot: preparation

**Status:** PREPARED. Source pages verified; **nothing downloaded**.
**Evidence:** the current Freesound page of each sound is saved (HTML, checked 2026-11-23) in `data/catalogue/batches/ASC-BAT-00001/preparation/evidence/freesound_<id>_page.html`.

## 1. Verified source facts (from the saved pages)

| | ASC-CND-00001 | ASC-CND-00002 | ASC-CND-00003 |
|---|---|---|---|
| Title | Singing bowl.wav | Curtains Textile Texture.wav | Lots of Footsteps and Stomping in an Empty Theatre |
| Creator | juskiddink | RutgerMuller | wolfdoctor |
| Page | https://freesound.org/people/juskiddink/sounds/122650/ | https://freesound.org/people/RutgerMuller/sounds/51140/ | https://freesound.org/people/wolfdoctor/sounds/555116/ |
| Licence (page link) | **CC BY 4.0**: attribution required | **CC0 1.0** | **CC0 1.0** |
| Original file (download link name) | `122650__juskiddink__singing-bowl.wav` | `51140__rutgermuller__curtains-textile-texture.wav` | `555116__wolfdoctor__lots-of-footsteps-and-stomping-in-an-empty-theatre.m4a` |
| Format | WAV | WAV | M4A (AAC) |
| Duration | 1:24.114 | 0:03.587 | 1:27.125 |
| Size (page, rounded) | 21.2 MB | 466.2 KB | 1.6 MB |
| Sample rate / bit depth | 44.1 kHz / 24-bit | 44.1 kHz / 24-bit | 48 kHz / (compressed) |
| dedup_key | `freesound:122650` | `freesound:51140` | `freesound:555116` |
| Proposed role (interpretation, `proposed`) | acoustic_invitation: attract / orient | body–element interaction (curtain) | spatial condition (enclosure / reverberance, not assumed until listened to) |

**Attribution for 122650 (required):** "Singing bowl.wav" by juskiddink, https://freesound.org/s/122650/, licensed under CC BY 4.0.

## 2. Access requirements

- **Original files need a logged-in Freesound account.** Each page shows "Login to download".
- The public page offers only **low-quality MP3/OGG previews** (`…-lq.mp3`). These are lossy and **not** used as sources.
- The **Freesound API** needs an API key (metadata and previews), plus OAuth2 for originals. **Not requested**, per your instruction: not needed for three files.

## 3. Proposed acquisition route (awaiting your go-ahead)

1. You log in to **your own** Freesound account in your browser and download the three originals with the page's Download button. No credentials are shared with Claude or stored in the project.
2. You place the three files in `data/catalogue/batches/ASC-BAT-00001/manual_inbox/`.
3. A generalised import (to be implemented before use) checks each file:
   - its identity matches the evidence page (dedup_key, original filename);
   - its format comes from the file header: WAV via the standard `wave` module; M4A via its `ftyp` / `mvhd` boxes;
   - its duration is within ±0.1 s of the page and its sample rate and channels match;
   - its size is plausible against the rounded page value;
   - its SHA-256 is new.
4. Registration: three sources `ASC-SRC-00001…00003`, `review_status = pending`, roles `proposed`.
5. **Your listening review** decides acceptance and confirms or corrects each role.

**Limitation:** Freesound pages give no exact byte size or checksum. Identity therefore rests on the original filename (which contains the Freesound ID), format, duration, sample rate and channels.
