"""
review_interpretation.py — preview one source and decide on its proposed interpretations
"""

from __future__ import annotations

import argparse
import os
import sys

from src.catalogue import catalogue_io as io
from src.catalogue.schema import ENUMS

STATUS = {"confirm": "confirmed", "correct": "corrected", "reject": "rejected"}


def show(item_id: str) -> int:
    source = next((s for s in io.read_rows("sources") if s["item_id"] == item_id), None)
    if not source:
        print(f"No source {item_id}.")
        return 1
    files = [f for f in io.read_rows("source_files") if f["item_id"] == item_id]
    print(f"{item_id}  {source['title']}  ({source['creator']}, {source['date_created']})")
    print(f"  review_status: {source['review_status']}   primary_mechanism_family: {source['primary_mechanism_family']}")
    print(f"  licence: {source['licence']}  ({source['licence_basis']})")
    print(f"  source page: {source['source_url']}")
    for f in files:
        path = io.PROJECT_ROOT / f["raw_path"]
        print(f"  file {f['file_id']} [{f['file_role']}]: {f['raw_path']}")
        print(f"       open in browser: {path.as_uri()}")
    print("  interpretations:")
    for p in io.read_rows("properties"):
        if p["item_id"] == item_id and p["property_kind"] == "interpreted":
            extra = f" -> {p['corrected_value']}" if p["corrected_value"] else ""
            print(f"    {p['property_id']}  {p['facet']} = {p['value']}{extra}   "
                  f"[{p['verification_status'] or 'designer'}]  by {p['author']}")
    return 0


def open_file(item_id: str) -> int:
    source = next((s for s in io.read_rows("sources") if s["item_id"] == item_id), None)
    primary = next((f for f in io.read_rows("source_files") if source and f["file_id"] == source["primary_file_id"]), None)
    if not primary:
        print(f"No stored file for {item_id}.")
        return 1
    path = io.PROJECT_ROOT / primary["raw_path"]
    print(f"Opening {primary['raw_path']}")
    os.startfile(path)  
    return 0


def decide(property_id: str, action: str, value: str | None, reviewer: str, reason: str) -> int:
    properties = io.read_rows("properties")
    prop = next((p for p in properties if p["property_id"] == property_id), None)
    if not prop or prop["property_kind"] != "interpreted":
        print(f"{property_id} is not an interpreted property.")
        return 1
    if prop["verification_status"] != "proposed":
        print(f"{property_id} is '{prop['verification_status'] or 'designer-authored'}', not 'proposed'. No change.")
        return 1
    if action == "correct":
        allowed = ENUMS.get(("sources", "primary_mechanism_family")) if prop["facet"] == "mechanism_family" else None
        if not value or (allowed and value not in allowed):
            print("A correction needs --value (for mechanism_family: one of the allowed families).")
            return 1
    prop["verification_status"] = STATUS[action]
    prop["corrected_value"] = value if action == "correct" else ""
    log = io.read_rows("review_log")
    prefix = property_id.split("-")[0]
    log.append({"review_id": io.next_id([r["review_id"] for r in log], f"{prefix}-REV-"),
                "target_id": property_id, "action": action,
                "previous_value": f"verification_status=proposed; {prop['facet']}={prop['value']}",
                "new_value": f"verification_status={STATUS[action]}"
                             + (f"; corrected_value={value}" if action == "correct" else ""),
                "reason": reason, "reviewer": reviewer, "date": io.now_iso()})

    sources = io.read_rows("sources")
    source = next(s for s in sources if s["item_id"] == prop["item_id"])
    family = value if action == "correct" else prop["value"]
    if prop["facet"] == "mechanism_family" and action != "reject" and source["primary_mechanism_family"] == "unclassified":
        log.append({"review_id": io.next_id([r["review_id"] for r in log], f"{prefix}-REV-"),
                    "target_id": source["item_id"], "action": "correct",
                    "previous_value": "primary_mechanism_family=unclassified",
                    "new_value": f"primary_mechanism_family={family}",
                    "reason": f"Follows designer decision on {property_id}.", "reviewer": reviewer,
                    "date": io.now_iso()})
        source["primary_mechanism_family"] = family
        io.write_rows("sources", sources)
    io.write_rows("properties", properties)
    io.write_rows("review_log", log)
    print(f"{property_id}: proposed -> {STATUS[action]}" + (f" ({value})" if action == "correct" else ""))
    return 0


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Preview a source and decide on proposed interpretations.")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("show").add_argument("item_id")
    sub.add_parser("open").add_argument("item_id")
    d = sub.add_parser("decide")
    d.add_argument("property_id")
    d.add_argument("action", choices=sorted(STATUS))
    d.add_argument("--value")
    d.add_argument("--reviewer", required=True)
    d.add_argument("--reason", required=True)
    args = parser.parse_args(argv)
    if args.command == "show":
        return show(args.item_id)
    if args.command == "open":
        return open_file(args.item_id)
    return decide(args.property_id, args.action, args.value, args.reviewer, args.reason)


if __name__ == "__main__":
    sys.exit(main())
