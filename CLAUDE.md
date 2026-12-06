# CLAUDE.md — Working Instructions

These instructions apply to every session in this workspace.

## Start of every session
1. Read [PROJECT_PLAN.md](PROJECT_PLAN.md).
2. Read [docs/PROJECT_PROGRESS.md](docs/PROJECT_PROGRESS.md), especially **Next approved step**.
3. Check [docs/REQUIREMENTS_TRACKER.md](docs/REQUIREMENTS_TRACKER.md) when the work touches a submission requirement.
4. Confirm which phase is active before doing anything.

## How we work
- **Explain before coding.** Before writing code or creating files, explain in plain language what will be done, why, which files will be affected, and what it will produce.
- **One phase at a time.** Work only inside the approved phase. Do not begin the next phase, or bring its work forward, without explicit approval.
- **Approval for major changes.** Get the user's approval before: installing dependencies, downloading datasets or model checkpoints, running ML models, changing the folder structure, deleting or overwriting files, changing the research concept, or connecting external tools (e.g. Blender MCP, Ollama).
- **Verify, don't assume.** Check Python versions, Blender compatibility, Ollama readiness, checkpoint availability and licences before relying on them.
- **Stop at phase boundaries.** At the end of each phase, report the results and wait for approval.
- **Log the work.** After each task, update [docs/PROJECT_PROGRESS.md](docs/PROJECT_PROGRESS.md) with what was done, the decisions made, the tests run, the limitations found, and the next approved step.
- **English only** for all documentation, code comments and outputs.

## Data integrity
- **Preserve original data.** Raw and source files are never modified in place. Derived data goes into separate folders, and its provenance (source, licence, the tool or model that produced it) is recorded.
- The workshop notebooks in [references/workshops/](references/workshops/) are read-only references. Do not edit, run or move them.
- The original (V1) project is kept elsewhere. Do not access, change, copy or reorganise it unless that is explicitly approved.
- Prefer APIs and openly licensed sources. Record the licence of every collected item. Do not use pirated material.

## Catalogue integrity
- The catalogue column definitions live in `src/catalogue/schema.py`. Keep `docs/METADATA_SCHEMA.md` consistent with it.
- After **any** change to `data/catalogue/`, run `python -m src.catalogue.validate_catalogue` from the project root and report the result.
- Only accepted, core, non-duplicate L1 source records count toward the 500-per-catalogue target. Files, segments, ML outputs and generated items never count.
- Review decisions are recorded with `python -m src.catalogue.record_review`. Never edit `review_status` by hand.
- No bulk acquisition without an approved batch (`batches.csv` + manifest).

## Research concept guardrails
- The central research question in [PROJECT_PLAN.md](PROJECT_PLAN.md) defines the project. The workshops are technical references only.
- The Navigator and Explorer navigate and interact with **architectural space**. They do not merely choose between visually similar archive images.
- Every catalogue and script should contribute to the workflow: curated fragments → spatial composition → Navigator and Explorer → movement → projections and sound invitations → architectural transformation → comparison.

## Code conventions
- Write original, modular scripts adapted from workshop methods. Do not copy notebook cells.
- No hard-coded absolute paths. Paths are relative to the project root or set in a config file.
- Use fixed random seeds where outputs should be reproducible.
- Record the models and versions used for any derived data (a model manifest).
