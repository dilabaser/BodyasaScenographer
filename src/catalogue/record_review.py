"""
record_review.py — record a designer review decision for a source record.
"""

from __future__ import annotations

import argparse
import sys

from src.catalogue import catalogue_io as io

STATUS_AFTER = {"accept": "accepted", "approve": "accepted", "reject": "rejected",
                "withdraw": "withdrawn"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("item_id")
    parser.add_argument("action", choices=sorted(STATUS_AFTER))
    parser.add_argument("--reviewer", required=True)
    parser.add_argument("--reason", required=True)
    args = parser.parse_args()

    sources = io.read_rows("sources")
    match = [s for s in sources if s["item_id"] == args.item_id]
    if not match:
        print(f"No source {args.item_id} found.")
        return 1
    source = match[0]
    new_status = STATUS_AFTER[args.action]
    if source["review_status"] == new_status:
        print(f"{args.item_id} is already '{new_status}'. No change recorded.")
        return 0

    log = io.read_rows("review_log")
    prefix = args.item_id.split("-")[0]
    review_id = io.next_id([r["review_id"] for r in log], f"{prefix}-REV-")
    log.append({
        "review_id": review_id, "target_id": args.item_id, "action": args.action,
        "previous_value": f"review_status={source['review_status']}",
        "new_value": f"review_status={new_status}", "reason": args.reason,
        "reviewer": args.reviewer, "date": io.now_iso(),
    })
    source["review_status"] = new_status
    io.write_rows("review_log", log)
    io.write_rows("sources", sources)
    print(f"{review_id}: {args.item_id} review_status -> {new_status}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
