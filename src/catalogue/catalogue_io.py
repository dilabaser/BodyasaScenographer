"""
catalogue_io.py — small shared helpers for reading and writing the catalogue tables
"""

from __future__ import annotations

import csv
import hashlib
import os
from datetime import datetime, timezone
from pathlib import Path

from src.catalogue.schema import TABLES

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "data"
CATALOGUE_DIR = DATA_DIR / "catalogue"
PROVENANCE_DIR = CATALOGUE_DIR / "provenance"
BACKUP_DIR = CATALOGUE_DIR / "backups"
BATCHES_DIR = CATALOGUE_DIR / "batches"


def table_path(table: str, catalogue_dir: Path | None = None) -> Path:
    """Path of a table"""
    return (catalogue_dir or CATALOGUE_DIR) / f"{table}.csv"


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def read_rows(table: str, catalogue_dir: Path | None = None) -> list[dict]:
    path = table_path(table, catalogue_dir)
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8-sig") as handle:
        return list(csv.DictReader(handle))


def read_header(table: str, catalogue_dir: Path | None = None) -> list[str]:
    path = table_path(table, catalogue_dir)
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8-sig") as handle:
        return next(csv.reader(handle), [])


def write_rows(table: str, rows: list[dict], catalogue_dir: Path | None = None) -> None:
    path = table_path(table, catalogue_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    fields = TABLES[table]
    temporary = path.with_suffix(".csv.tmp")
    with open(temporary, "w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            writer.writerow({field: row.get(field, "") for field in fields})
    os.replace(temporary, path)


def append_rows(table: str, rows: list[dict], catalogue_dir: Path | None = None) -> None:
    existing = read_rows(table, catalogue_dir)
    write_rows(table, existing + rows, catalogue_dir)


def next_id(existing_ids: list[str], prefix: str) -> str:
    """Next stable ID with the given prefix"""
    numbers = [int(i.rsplit("-", 1)[1]) for i in existing_ids if i.startswith(prefix)]
    return f"{prefix}{(max(numbers) + 1 if numbers else 1):05d}"


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()
