# AOS-BAT-00001 — Discovery run 01 (reconstructed audit record)

**Run:** 2026-11-23, about 21:57–22:10 local time, `src/acquisition/discovery.py` (first version). Metadata only; no media downloaded.

**What was lost and why.** Before run 02, Claude Code deleted the run-01 output folder (`discovery/`: `discovery_manifest.csv`, `discovery_log.json`, 33 per-item provider evidence JSON files) with `rm -rf`, without archiving it. This was a mistake: the earlier evidence was removed without an audit trail.

**What is preserved:**
- `console_log.txt`: the run's console output, copied from the session's temporary task log. It contains every Openverse HTTP 504/500 retry and failure and the per-category progress.
- The candidate list below, which Claude Code printed from the run-01 manifest before deletion (verbatim in the session transcript).
- The deleted evidence files were copies of public provider metadata (Met, AIC, Openverse, Sketchfab), so they can be re-fetched. They are not unique originals.

**Correction made:** `discovery.py` now **archives** any previous output to `discovery_runs/run_<timestamp>/` before writing a new run, and never deletes it.

## Run-01 result: 33 candidates (target 40)

- **Categories:** A 12, B 3, C 8, D 6, E 4.
- **Providers:** met 14, aic 7, openverse 6, sketchfab 6.
- **Eligibility:** eligible 21, reference_only 6, eligible_requires_account 6.

| # | Cat | Provider | Eligibility | Flag | Title | Creator | Date |
|---|---|---|---|---|---|---|---|
| C001 | A | met | eligible | | Design for a Stage Set | Giuseppe Barberi | 1770–80 |
| C002 | A | met | eligible | | Design for a Stage Set | Eugène Cicéri | 1830–90 |
| C003 | A | met | eligible | | Design for a Stage Set | Anonymous, French, 19th c. | 19th c. |
| C004 | A | met | eligible | possible_cross_provider_duplicate (FALSE POSITIVE: same-provider generic title) | Design for a Stage Set | Eugène Cicéri | 1830–90 |
| C005 | A | aic | eligible | | Stage Design | attr. Louis Jean Desprez | n.d. |
| C006 | A | aic | eligible | | Design for Stage Scenery (Hampton Court) with Mythological Figures | James Thornhill | 1695/1734 |
| C007 | A | aic | eligible | | On the Stage | Edgar Degas | 1876–77 |
| C008 | A | met | eligible | | Theater Design | Anonymous, French, 18th c. | 18th c. |
| C009 | A | met | eligible | | Design for a Theatre | Anonymous, French, 18th c. | 18th c. |
| C010 | A | aic | eligible | **IRRELEVANT** (landscape; matched "scenery") | New England Scenery | Thomas Cole | 1839 |
| C011 | A | aic | eligible | | Schiller Theatre Building, Chicago: Banquet Room … | Adler & Sullivan | c. 1891/93 |
| C012 | A | met | eligible | | Interior of an Octagonal Room (Stage Design?) | Tranquillo Orsi | ca. 1790–183x |
| C013 | E | met | eligible | | Design for an Entrance Portal | Giovanni Battista Foggini | 1672–1725 |
| C014 | E | met | eligible | | Design for an Entrance Portal with a Single Door | Michael Furtner the Elder | ca. 1720 |
| C015 | E | aic | eligible | | Triumphal Arch | Unknown (Italian, 17th c.) | 1600/99 |
| C016 | E | met | eligible | | Design for an Elevation of a Gateway, Abbey at Rebais | Claude Louis D'Aviler | n.d. |
| C017 | C | met | eligible | | Design for a Stage Set at the Opéra, Paris: A Tent | Eugène Cicéri | 1830–90 |
| C018 | C | met | eligible | | Floral Tent Panel | unknown | ca. 1635 |
| C019 | C | met | eligible | | Design for a Canopy Bed | Anonymous, French, 18th c. | ca. 1760–80 |
| C020 | C | aic | eligible | weak (figure/drapery study) | Man Standing in Prayer (recto); Drapery Study (verso) | Domenico Fiasella | 1550/70 |
| C021 | C | met | eligible | | Baldachin | unknown | 17th c. |
| C022 | C | openverse | reference_only | | Tensile Membrane Structures | Ajmalbabums | |
| C023 | C | openverse | reference_only | | Stephanie Lawrence – Dispersing Fashion | Dominic's pics | |
| C024 | C | openverse | reference_only | | sigurd lewerentz & torsten stubelius, architects: summer res… | seier+seier | |
| C025 | B | openverse | reference_only | | Sight scenography | Cla30 | |
| C026 | B | openverse | reference_only | | Iris et les tendeurs #paodeacucar #scenography | (2.) | |
| C027 | B | openverse | reference_only | | New stage curtains at the 7th Street | Mickey JT | |
| C028 | D | sketchfab | eligible_requires_account | continues_pilot_candidate AOS-CND-00002 | Side Chair | Smithsonian | 2020-02-21 |
| C029 | D | sketchfab | eligible_requires_account | | Chair (England) 1750-60 | Smithsonian | 2020-02-20 |
| C030 | D | sketchfab | eligible_requires_account | | Japanese Folding Screen | tomtom1298 | 2017-09-02 |
| C031 | D | sketchfab | eligible_requires_account | | Chieftain's stool from Cameroon | WirtualneMuzeaMalopolski | 2020-05-26 |
| C032 | D | sketchfab | eligible_requires_account | **IRRELEVANT** (sculpture) | Knabe mit Vögeln | www.noe-3d.at | 2020-03-23 |
| C033 | D | sketchfab | eligible_requires_account | **IRRELEVANT** (sculpture) | "Mrs Sturday with a dog on a bench" | WirtualneMuzeaMalopolski | 2020-03-25 |

**Failures (from console_log.txt):** 7 of 12 Openverse queries failed after 4 retries with HTTP 504 (one attempt returned 500): "textile installation", "immersive installation", "stage set design theatre", "light installation", "installation art room", "projection mapping installation" and "mirror installation". Five succeeded after retries: "tensile membrane structure", "suspended fabric installation", "fabric pavilion", "scenography" and "theatre stage set". Category B therefore reached only 3 of 10.

**Changes for run 02:**
- Openverse `filter_dead=false`, to avoid slow dead-link checks (the suspected cause of the 504s).
- Duplicate-title flag only across different providers.
- Category A no longer accepts "scenery" / "decor" and excludes "landscape".
- 3D excludes sculpture and figure terms.
- "drapery study" query replaced by "design for a curtain".
- 3D queries changed (room divider screen, theatre seat, plinth).
