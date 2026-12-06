"""
acquire_images.py — bulk acquisition of DESIGNER-APPROVED museum images
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import platform
import sys
import urllib.parse
from pathlib import Path

from src.acquisition.http_client import HttpClient, download_resumable
from src.acquisition.register_met_object import image_dimensions
from src.acquisition.run_batch import BatchRunner
from src.catalogue import catalogue_io as io
from src.catalogue.schema import MANIFEST_FIELDS, MANIFEST_FINAL, SCHEMA_VERSION

VERSION = "0.1.0"
USER_AGENT = "TBAS-V2-research-catalogue/0.5 (academic, non-commercial)"
PROVIDERS = {"met", "aic", "cleveland"}
APPROVED = {"select", "select_accept"}


# provider re-checks
def recheck(client, row: dict) -> tuple[bool, str, dict, str, dict]:
    """Fetch the provider's CURRENT record. Returns (ok, reason, record, media_url, headers)."""
    pid, provider = row["provider_id"], row["provider"]
    if provider == "met":
        body, _ = client.get_bytes(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{pid}")
        rec = json.loads(body)
        ok = rec.get("objectID") == int(pid) and rec.get("isPublicDomain") is True and bool(rec.get("primaryImage"))
        return ok, "isPublicDomain=true, primaryImage present" if ok else "Met record no longer public domain / no image", \
            rec, rec.get("primaryImage", ""), {}
    if provider == "aic":
        url = f"https://api.artic.edu/api/v1/artworks/{pid}?fields=id,title,is_public_domain,image_id,artist_display,date_display,thumbnail"
        body, _ = client.get_bytes(url)
        data = json.loads(body)
        rec = data.get("data", {})
        iiif = data.get("config", {}).get("iiif_url", "https://www.artic.edu/iiif/2")
        ok = str(rec.get("id")) == pid and rec.get("is_public_domain") is True and bool(rec.get("image_id"))
        width = min(1686, int((rec.get("thumbnail") or {}).get("width") or 1686))   # never upscale (IIIF 403)
        media = f"{iiif}/{rec.get('image_id')}/full/{width},/0/default.jpg"
        return ok, "is_public_domain=true, image_id present" if ok else "AIC record no longer public domain / no image", \
            data, media, {"AIC-User-Agent": USER_AGENT}
    if provider == "cleveland":
        body, _ = client.get_bytes(f"https://openaccess-api.clevelandart.org/api/artworks/{pid}")
        rec = json.loads(body).get("data", {})
        images = rec.get("images") or {}
        media = ((images.get("print") or images.get("web") or {}).get("url", ""))
        ok = str(rec.get("id")) == pid and rec.get("share_license_status") == "CC0" and bool(media)
        return ok, "share_license_status=CC0, image present" if ok else "Cleveland record not CC0 / no image", \
            rec, media, {}
    return False, f"provider {provider} not handled here", {}, "", {}


class ImageAcquisition:
    def __init__(self, batch_id: str, root: Path | None = None, client=None, log=print,
                 apply_accept: bool = False, only_providers: set | None = None):
        self.only_providers = only_providers
        self.batch_id, self.log, self.apply_accept = batch_id, log, apply_accept
        self.root = Path(root or io.PROJECT_ROOT)
        self.cat = self.root / "data" / "catalogue"
        self.batch_dir = self.cat / "batches" / batch_id
        self.client = client or HttpClient(USER_AGENT, min_interval=1.0, log=log)
        self.runner = BatchRunner(self.root, batch_id, {"catalogue": "anatomy_of_space", "modality": "image"},
                                  self.client, log=log)
        self.decisions_path = self.batch_dir / "review" / f"decisions_{batch_id}.json"

    # ------------------------------------------------------------ inputs
    def load(self) -> tuple[dict, list[dict], dict]:
        if not self.decisions_path.exists():
            raise FileNotFoundError(f"No designer decision file: {self.decisions_path.relative_to(self.root).as_posix()}")
        decisions = json.loads(self.decisions_path.read_text(encoding="utf-8"))
        if decisions.get("batch_id") != self.batch_id:
            raise ValueError(f"decision file is for {decisions.get('batch_id')}, not {self.batch_id}")
        with open(self.batch_dir / "discovery" / "discovery_manifest.csv", newline="", encoding="utf-8-sig") as h:
            manifest = {r["cand_id"]: r for r in csv.DictReader(h)}
        return decisions, decisions.get("decisions", []), manifest

    def plan(self) -> dict:
        decisions, items, manifest = self.load()
        plan = {"approved": [], "skipped": [], "reviewer": decisions.get("reviewer", ""),
                "decision_sha256": hashlib.sha256(self.decisions_path.read_bytes()).hexdigest()}
        for d in items:
            row = manifest.get(d.get("cand_id"))
            if d.get("decision") not in APPROVED:
                continue
            if not row or row["dedup_key"] != d.get("dedup_key"):
                plan["skipped"].append((d.get("cand_id"), "identity mismatch with discovery manifest"))
            elif self.only_providers and row["provider"] not in self.only_providers:
                plan["skipped"].append((row["cand_id"], f"{row['provider']}: deferred (provider filter)"))
            elif row["provider"] not in PROVIDERS:
                plan["skipped"].append((row["cand_id"], f"{row['provider']}: other route ({row['download_eligibility']})"))
            elif row["download_eligibility"] != "eligible":
                plan["skipped"].append((row["cand_id"], f"not eligible ({row['download_eligibility']})"))
            else:
                plan["approved"].append({**row, "decision": d["decision"], "designer_note": d.get("note", "")})
        return plan

    # manifest (acquisition checkpoint)
    def ensure_manifest(self, plan: dict) -> None:
        batches = io.read_rows("batches", self.cat)
        if not any(b["batch_id"] == self.batch_id for b in batches):
            batches.append({"batch_id": self.batch_id, "catalogue": "anatomy_of_space",
                            "source_name": "Met / AIC / Cleveland (approved candidates)",
                            "query": "discovery_manifest.csv + designer decisions", "purpose": "bulk image acquisition",
                            "target_count": str(len(plan["approved"])),
                            "manifest_path": self.runner.manifest_path.relative_to(self.root).as_posix(),
                            "created": io.now_iso(), "approved_by": plan["reviewer"] or "designer (decision file)",
                            "status": "running", "notes": f"decision file sha256 {plan['decision_sha256'][:16]}"})
            io.write_rows("batches", batches, self.cat)
        rows = self.runner.read_manifest() if self.runner.manifest_path.exists() else []
        known = {r["dedup_key"] for r in rows}
        for c in plan["approved"]:
            if c["dedup_key"] in known:
                continue
            rows.append({"row": str(len(rows) + 1), "purpose": f"designer-approved {c['cand_id']} ({c['decision']})",
                         "dedup_key": c["dedup_key"], "query_title": c["cand_id"], "source_url": c["page_url"],
                         "media_variant": "provider image", "relevance_note": c["relevance_note"],
                         "family_guess": c["family_suggestion"], "reviewer": plan["reviewer"],
                         "status": "planned", "attempts": "0", "updated": io.now_iso()})
        self.runner.batch_dir.mkdir(parents=True, exist_ok=True)
        self.runner.save_manifest(rows)

    # main
    def run(self, dry_run: bool = False) -> dict:
        plan = self.plan()
        report = {"approved": len(plan["approved"]), "skipped": plan["skipped"], "registered": [],
                  "duplicates": [], "failed": [], "accept_on_success_pending": []}
        if dry_run or not plan["approved"]:
            return report
        self.ensure_manifest(plan)
        if self.runner.journal_path.exists():
            self.runner.apply_journal()                     
        by_key = {c["dedup_key"]: c for c in plan["approved"]}
        for number in [r["row"] for r in self.runner.read_manifest()]:
            rows = self.runner.read_manifest()
            row = next(r for r in rows if r["row"] == number)
            cand = by_key.get(row["dedup_key"])
            if row["status"] in MANIFEST_FINAL or not cand:
                if row["status"] == "registered" and cand and cand["decision"] == "select_accept":
                    report["accept_on_success_pending"].append(row["item_id"])
                continue
            try:
                self.process(rows, row, cand, plan, report)
            except Exception as error:                     
                rows = self.runner.read_manifest()
                row = next(r for r in rows if r["row"] == number)
                self.runner.set(rows, row, attempts=int(row.get("attempts") or 0) + 1,
                                last_error=f"{type(error).__name__}: {error}")
                report["failed"].append((cand["cand_id"], f"{type(error).__name__}: {error}"))
        self.runner.update_batch_status(self.runner.read_manifest())
        return report

    def process(self, rows, row, cand, plan, report) -> None:
        sources = io.read_rows("sources", self.cat)
        existing = next((s["item_id"] for s in sources if s["dedup_key"] == row["dedup_key"]), None)
        if existing:
            self.runner.set(rows, row, status="skipped_duplicate", last_error=f"already registered as {existing}")
            report["duplicates"].append((cand["cand_id"], existing))
            return
        ok, reason, record, media_url, headers = recheck(self.client, cand)
        evidence = self.batch_dir / "acquisition_evidence" / f"{cand['cand_id']}_{cand['provider']}.json"
        evidence.parent.mkdir(parents=True, exist_ok=True)
        evidence.write_text(json.dumps(record, indent=2, ensure_ascii=False), encoding="utf-8")
        if not ok:
            self.runner.set(rows, row, status="licence_failed", last_error=reason,
                            licence_evidence=evidence.relative_to(self.root).as_posix())
            report["failed"].append((cand["cand_id"], reason))
            return
        name = urllib.parse.unquote(urllib.parse.urlparse(media_url).path.rstrip("/").split("/")[-1])
        if cand["provider"] == "aic":                       
            name = f"aic_{cand['provider_id']}_{name}"
        staging = self.batch_dir / "staging" / cand["cand_id"] / name
        self.runner.set(rows, row, status="reviewed_accept", media_url=media_url, licence_seen=reason,
                        licence_evidence=evidence.relative_to(self.root).as_posix())
        result = download_resumable(self.client, media_url, staging, extra_headers=headers)
        width, height, fmt = image_dimensions(staging)      
        checksum = io.sha256_of(staging)
        same = next((f["file_id"] for f in io.read_rows("source_files", self.cat) if f["sha256"] == checksum), None)
        if same:
            self.runner.set(rows, row, status="failed", sha256=checksum, last_error=f"possible_duplicate:{same}")
            report["duplicates"].append((cand["cand_id"], same))
            return
        self.runner.set(rows, row, status="downloaded", sha256=checksum, bytes_received=result["bytes"])
        item_id = self.write_journal(row, cand, plan, staging, evidence, record, media_url, checksum,
                                     result["bytes"], width, height, fmt, reason)
        self.runner.apply_journal()
        report["registered"].append((cand["cand_id"], item_id))
        if cand["decision"] == "select_accept":
            if self.apply_accept:
                self.accept(item_id, plan)                  
            else:
                report["accept_on_success_pending"].append(item_id)

    def write_journal(self, row, cand, plan, staging, evidence, record, media_url, checksum, size,
                      width, height, fmt, reason) -> str:
        tables = {t: io.read_rows(t, self.cat) for t in ("sources", "source_files", "processes", "properties")}
        item_id = io.next_id([s["item_id"] for s in tables["sources"]], "AOS-SRC-")
        file_id = io.next_id([f["file_id"] for f in tables["source_files"]], "AOS-FIL-")
        pids = [p["process_id"] for p in tables["processes"]]
        acq = io.next_id(pids, "AOS-PRC-")
        meas = io.next_id(pids + [acq], "AOS-PRC-")
        props = [p["property_id"] for p in tables["properties"]]

        def prop_id():
            new = io.next_id(props, "AOS-PRP-")
            props.append(new)
            return new
        when = io.now_iso()
        modality = "drawing" if "drawing" in cand["medium_or_classification"].lower() else "image"
        raw = self.root / "data" / "anatomy_of_space" / "raw" / modality / item_id / staging.name
        prov = self.cat / "provenance" / item_id
        journal = {
            "batch_id": self.batch_id, "manifest_row": row["row"], "created": when, "item_id": item_id,
            "sha256": checksum,
            "move": {"from": staging.relative_to(self.root).as_posix(), "to": raw.relative_to(self.root).as_posix()},
            "provenance": {"dir": prov.relative_to(self.root).as_posix(),
                           "copy_evidence_from": evidence.relative_to(self.root).as_posix(),
                           "evidence_name": f"{cand['provider']}_record.json",
                           "acquisition_log": {"item_id": item_id, "cand_id": cand["cand_id"], "tool": "acquire_images.py",
                                               "version": VERSION, "python": platform.python_version(),
                                               "decision_file_sha256": plan["decision_sha256"],
                                               "designer_decision": cand["decision"], "licence_recheck": reason,
                                               "media_url": media_url, "bytes": size, "sha256": checksum,
                                               "width_px": width, "height_px": height}},
            "tables": {
                "processes": [
                    {"process_id": acq, "process_type": "acquisition", "tool": "src/acquisition/acquire_images.py",
                     "tool_version": VERSION, "parameters": json.dumps({"provider": cand["provider"], "media_url": media_url,
                                                                        "decision_file_sha256": plan["decision_sha256"]}),
                     "input_ids": cand["dedup_key"], "batch_id": self.batch_id, "run_date": when,
                     "operator": f"{plan['reviewer'] or 'designer'} (approved) / Claude Code (run)"},
                    {"process_id": meas, "process_type": "measurement", "tool": "sha256 + image header",
                     "tool_version": VERSION, "parameters": "{}", "input_ids": file_id, "batch_id": self.batch_id,
                     "run_date": when, "operator": "Claude Code"}],
                "source_files": [{"file_id": file_id, "item_id": item_id, "file_role": "primary",
                                  "original_filename": staging.name, "stored_filename": staging.name,
                                  "rename_reason": "AIC IIIF image named by object id" if cand["provider"] == "aic" else "",
                                  "raw_path": raw.relative_to(self.root).as_posix(), "file_format": fmt,
                                  "mime_type": f"image/{'jpeg' if fmt == 'jpg' else fmt}", "sha256": checksum,
                                  "file_size_bytes": str(size), "source_file_url": media_url, "retrieval_date": when,
                                  "process_id": acq}],
                "properties": [
                    {"property_id": prop_id(), "item_id": item_id, "file_id": file_id, "property_kind": "measured",
                     "facet": "quantity", "name": "width_px", "value": str(width), "unit": "px",
                     "measurement_basis": "direct", "process_id": meas, "date": when},
                    {"property_id": prop_id(), "item_id": item_id, "file_id": file_id, "property_kind": "measured",
                     "facet": "quantity", "name": "height_px", "value": str(height), "unit": "px",
                     "measurement_basis": "direct", "process_id": meas, "date": when},
                    {"property_id": prop_id(), "item_id": item_id, "property_kind": "interpreted",
                     "facet": "mechanism_family", "name": "mechanism_family", "value": cand["family_suggestion"],
                     "author": "Claude Code (proposal)", "verification_status": "proposed", "date": when,
                     "rationale": f"PROPOSED from discovery category {cand['category']}; not verified."}
                ][: 3 if cand["family_suggestion"] in ("boundary_permeability", "obstacle_negotiation",
                                                         "threshold_invitation") else 2],
                "sources": [{
                    "item_id": item_id, "catalogue": "anatomy_of_space", "modality": modality,
                    "subtype": cand["medium_or_classification"].split(";")[0][:60] or modality,
                    "title": cand["title"], "creator": cand["creator"], "date_created": cand["date"],
                    "description": cand["medium_or_classification"][:200], "source_origin": "external",
                    "raw_retained": "true", "research_role": "core", "source_name": cand["provider"],
                    "source_url": cand["page_url"], "external_ids": f"{cand['provider']}_id:{cand['provider_id']}",
                    "dedup_key": cand["dedup_key"], "retrieval_method": "api", "retrieval_query": media_url,
                    "retrieval_date": when, "batch_id": self.batch_id, "primary_mechanism_family": "unclassified",
                    "licence": cand["licence"], "licence_url": cand["licence_url"], "licence_class": "open",
                    "licence_basis": f"{cand['licence_basis']} (re-checked {when[:10]}: {reason})",
                    "licence_evidence_path": f"{prov.relative_to(self.root).as_posix()}/{cand['provider']}_record.json",
                    "attribution": f"{cand['creator']}, {cand['title']}, {cand['date']}. {cand['provider'].upper()} open access ({cand['licence']}). {cand['page_url']}",
                    "primary_file_id": file_id, "file_count": "1", "collection_session": self.batch_id,
                    "collector": "designer-approved batch (run by Claude Code)",
                    "inclusion_rationale": f"Designer {cand['decision']} in contact sheet ({cand['cand_id']}); "
                                           f"{cand['relevance_note']}. {cand.get('designer_note', '')}".strip(),
                    "review_status": "pending", "schema_version": SCHEMA_VERSION}],
            },
            "updates": {"candidates": []},
        }
        self.runner.journal_path.write_text(json.dumps(journal, indent=2, ensure_ascii=False), encoding="utf-8")
        return item_id

    def accept(self, item_id: str, plan: dict) -> None:
        sources = io.read_rows("sources", self.cat)
        log = io.read_rows("review_log", self.cat)
        log.append({"review_id": io.next_id([r["review_id"] for r in log], "AOS-REV-"), "target_id": item_id,
                    "action": "accept", "previous_value": "review_status=pending", "new_value": "review_status=accepted",
                    "reason": f"select_accept in decision file {plan['decision_sha256'][:16]}; acquisition verified",
                    "reviewer": plan["reviewer"] or "designer", "date": io.now_iso()})
        for s in sources:
            if s["item_id"] == item_id:
                s["review_status"] = "accepted"
        io.write_rows("review_log", log, self.cat)
        io.write_rows("sources", sources, self.cat)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Acquire designer-approved museum images.")
    parser.add_argument("batch_id")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--apply-accept-on-success", action="store_true",
                        help="apply 'select_accept' decisions as acceptance after verified acquisition")
    parser.add_argument("--only-provider", action="append", help="limit to provider(s), e.g. aic")
    args = parser.parse_args(argv)
    acq = ImageAcquisition(args.batch_id, apply_accept=args.apply_accept_on_success,
                           only_providers=set(args.only_provider) if args.only_provider else None)
    try:
        report = acq.run(dry_run=args.dry_run)
    except FileNotFoundError as error:
        print(error, "- export it from the batch's contact sheet first. Nothing downloaded.")
        return 1
    print(f"{args.batch_id}: approved museum images {report['approved']} | registered {len(report['registered'])} | "
          f"duplicates {len(report['duplicates'])} | failed {len(report['failed'])} | skipped (other routes) {len(report['skipped'])}")
    for label in ("registered", "duplicates", "failed", "skipped"):
        for entry in report[label]:
            print(f"  {label}: {entry}")
    if report["accept_on_success_pending"]:
        print(f"  'select_accept' awaiting explicit acceptance: {report['accept_on_success_pending']}")
    return 0 if not report["failed"] else 2


if __name__ == "__main__":
    sys.exit(main())
