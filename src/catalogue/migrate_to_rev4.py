
from __future__ import annotations

import csv
import json
import shutil
import sys

from src.catalogue import catalogue_io as io
from src.catalogue.schema import SCHEMA_VERSION

DESIGNER = "project designer"
DECISION_DATE = "2026-11-23"


def read_old(table: str) -> list[dict]:
    path = io.table_path(table)
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8-sig") as handle:
        return list(csv.DictReader(handle))


def pilot_candidates() -> list[dict]:
    """nine Pilot 01 decisions recorded"""
    rows = [
        ("AOS-CND-00001", "anatomy_of_space", "AOS-CND-001",
         "Johannes Vermeer, Allegory of the Catholic Faith",
         "https://www.metmuseum.org/art/collection/search/437877",
         "met_object_id:437877", "met:437877", "Public domain (Met API isPublicDomain=true)",
         "contextual", "Contextual artistic reference (painted curtain); not a pilot source.", ""),
        ("AOS-CND-00002", "anatomy_of_space", "AOS-CND-002",
         "Side Chair, style of Michelangelo Pergolesi, ca. 1785 (3D model)",
         "https://sketchfab.com/3d-models/side-chair-9c7f1f712edc4b3196e8dcca39a9a537",
         "cooper_hewitt_accession:1924-6-1|sketchfab_model:9c7f1f712edc4b3196e8dcca39a9a537",
         "cooperhewitt:1924-6-1", "CC0 (Smithsonian Sketchfab page)",
         "selected", "Pending final download/access verification.", ""),
        ("AOS-CND-00003", "anatomy_of_space", "AOS-CND-003",
         "Giuseppe Galli Bibiena, Design for a Stage Set: The Gallery of a Magnificent Palace "
         "Decorated with Mirrors", "https://www.metmuseum.org/art/collection/search/344317",
         "met_object_id:344317|met_accession:1971.513.59", "met:344317",
         "Public domain (Met API isPublicDomain=true)",
         "acquired", "Registered in the one-item dry run.", "AOS-SRC-00001"),
        ("COS-CND-00001", "choreography_of_space", "COS-CND-001",
         "Danse serpentine (Lumiere, 1897)",
         "https://commons.wikimedia.org/wiki/File:Danse_serpentine_(Lumi%C3%A8re,_1897).webm",
         "commons_file:Danse_serpentine_(Lumière,_1897).webm",
         "commons:Danse_serpentine_(Lumière,_1897).webm", "Public Domain Mark + PD-US (Commons)",
         "selected", "Pending final playable-source verification.", ""),
        ("COS-CND-00002", "choreography_of_space", "COS-CND-002",
         "[Live webcam session: negotiation around a chair]", "own", "", "",
         "own work (future live capture)", "planned",
         "Will come from a future live webcam session (WEBCAM_PILOT_W01), not a phone video.", ""),
        ("COS-CND-00003", "choreography_of_space", "COS-CND-003a",
         "La Sortie de l'Usine Lumiere a Lyon, version I (1895)",
         "https://commons.wikimedia.org/wiki/File:La_Sortie_de_l%27Usine_Lumi%C3%A8re_%C3%A0_Lyon_I_1895.webm",
         "commons_file:La_Sortie_de_l'Usine_Lumière_à_Lyon_I_1895.webm",
         "commons:La_Sortie_de_l'Usine_Lumière_à_Lyon_I_1895.webm", "PD-1923 + PD France (Commons)",
         "contextual", "Historical movement reference; search continues for a scenographic "
         "threshold movement.", ""),
        ("ASC-CND-00001", "acoustic_spatial_cues", "ASC-CND-001", "Singing bowl.wav (juskiddink)",
         "https://freesound.org/s/122650", "freesound_id:122650", "freesound:122650",
         "CC BY 4.0 (Freesound page)", "selected_in_principle", "Pending listening.", ""),
        ("ASC-CND-00002", "acoustic_spatial_cues", "ASC-CND-002",
         "Curtains Textile Texture.wav (RutgerMuller)",
         "https://freesound.org/people/RutgerMuller/sounds/51140/", "freesound_id:51140",
         "freesound:51140", "CC0 1.0 (Freesound page)", "selected_in_principle",
         "Pending listening.", ""),
        ("ASC-CND-00003", "acoustic_spatial_cues", "ASC-CND-003",
         "Lots of Footsteps and Stomping in an Empty Theatre (wolfdoctor)",
         "https://freesound.org/people/wolfdoctor/sounds/555116/", "freesound_id:555116",
         "freesound:555116", "CC0 1.0 (Freesound page)", "selected_in_principle",
         "Pending listening.", ""),
    ]
    keys = ["candidate_id", "catalogue", "pilot_slot", "title", "source_url", "external_ids",
            "dedup_key", "licence_seen", "decision", "decision_note", "registered_item_id"]
    return [dict(zip(keys, r), batch_id="", date=DECISION_DATE, reviewer=DESIGNER) for r in rows]


def main() -> int:
    if "schema_version" in io.read_header("sources"):
        print("Catalogue is already at schema rev 4. Nothing to do.")
        return 0

    old_sources = read_old("sources")
    old_processes = read_old("processes")
    old_properties = read_old("properties")
    if not old_sources:
        print("No sources.csv found. Nothing to migrate.")
        return 1

    # Backup 
    stamp = io.now_iso().replace(":", "").replace("+0000", "Z")
    backup = io.BACKUP_DIR / f"pre_rev4_{stamp}"
    backup.mkdir(parents=True, exist_ok=False)
    for name in ("sources", "processes", "properties"):
        if io.table_path(name).exists():
            shutil.copy2(io.table_path(name), backup / f"{name}.csv")
    print(f"Backup of previous tables: {backup.relative_to(io.PROJECT_ROOT).as_posix()}")

    run_date = io.now_iso()
    migration_id = "X-PRC-00001"

    # Sources -> sources (rev 4) + source_files 
    new_sources, new_files = [], []
    for number, old in enumerate(old_sources, start=1):
        item_id = old["item_id"]
        prefix = item_id.split("-")[0]
        file_id = f"{prefix}-FIL-{number:05d}"
        provenance_dir = io.PROVENANCE_DIR / item_id
        api_files = sorted(provenance_dir.glob("met_api_object_*.json"))
        record = json.loads(api_files[0].read_text(encoding="utf-8")) if api_files else {}
        external_ids = "|".join(filter(None, [
            f"met_object_id:{record['objectID']}" if record.get("objectID") else "",
            f"met_accession:{record['accessionNumber']}" if record.get("accessionNumber") else "",
        ]))
        source = {key: old.get(key, "") for key in old}
        source.update({
            "research_role": "core",
            "external_ids": external_ids,
            "dedup_key": f"met:{record['objectID']}" if record.get("objectID") else old["source_url"],
            "batch_id": "",
            "licence_basis": "Met Open Access; API field isPublicDomain = true",
            "licence_evidence_path": api_files[0].relative_to(io.PROJECT_ROOT).as_posix() if api_files else "",
            "primary_file_id": file_id,
            "file_count": "1",
            "schema_version": SCHEMA_VERSION,
        })
        new_sources.append(source)
        acquisition = next((p["process_id"] for p in old_processes
                            if p.get("process_type") == "acquisition"), "")
        new_files.append({
            "file_id": file_id, "item_id": item_id, "file_role": "primary",
            "original_filename": old["original_filename"], "stored_filename": old["stored_filename"],
            "rename_reason": old.get("rename_reason", ""), "raw_path": old["raw_path"],
            "file_format": old["file_format"],
            "mime_type": "image/jpeg" if old["file_format"] == "jpg" else "",
            "sha256": old["sha256"], "file_size_bytes": old["file_size_bytes"],
            "source_file_url": record.get("primaryImage", ""),
            "retrieval_date": old["retrieval_date"], "process_id": acquisition,
            "notes": "Migrated from sources.csv (rev 3.1).",
        })

    # Properties: add file_id; record designer's family decision 
    file_of_item = {f["item_id"]: f["file_id"] for f in new_files}
    new_properties = []
    for prop in old_properties:
        prop = dict(prop)
        if prop.get("name") in ("width_px", "height_px"):
            prop["file_id"] = file_of_item.get(prop["item_id"], "")
        new_properties.append(prop)
    property_ids = [p["property_id"] for p in new_properties]
    for source in new_sources:
        prefix = source["item_id"].split("-")[0]
        new_id = io.next_id(property_ids, f"{prefix}-PRP-")
        property_ids.append(new_id)
        new_properties.append({
            "property_id": new_id, "item_id": source["item_id"], "property_kind": "interpreted",
            "facet": "mechanism_family", "name": "mechanism_family",
            "value": source["primary_mechanism_family"], "author": DESIGNER,
            "rationale": "Designer decision for Pilot 01 (docs/PILOT01_VISUAL_REVIEW.md): "
                         "selected for Threshold & Invitation.",
            "date": DECISION_DATE,
        })

    # Processes: add batch_id column; log this migration 
    new_processes = [dict(p) for p in old_processes]
    new_processes.append({
        "process_id": migration_id, "process_type": "schema_migration",
        "tool": "src/catalogue/migrate_to_rev4.py", "tool_version": "1.0",
        "parameters": json.dumps({"from": "3.1", "to": SCHEMA_VERSION,
                                  "backup": backup.relative_to(io.PROJECT_ROOT).as_posix()}),
        "input_ids": "|".join(s["item_id"] for s in new_sources),
        "run_date": run_date, "operator": "Claude Code (approved by project designer)",
        "notes": "File fields moved to source_files.csv; new identity, licence-evidence and "
                 "scale fields added. Raw media untouched.",
    })

    # Write all tables
    io.write_rows("sources", new_sources)
    io.write_rows("source_files", new_files)
    io.write_rows("properties", new_properties)
    io.write_rows("processes", new_processes)
    io.write_rows("candidates", pilot_candidates())
    if not io.table_path("review_log").exists():
        io.write_rows("review_log", [])

    print(f"Migrated {len(new_sources)} source(s) to schema rev {SCHEMA_VERSION}.")
    print("Tables written: sources, source_files, properties, processes, candidates, review_log")
    return 0


if __name__ == "__main__":
    sys.exit(main())
