"""
auto_acquire.py — automated acquisition queue 
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import platform
import re
import sys
import urllib.parse
from pathlib import Path

from src.acquisition.http_client import HttpClient, download_resumable
from src.acquisition.register_met_object import image_dimensions
from src.acquisition.run_batch import BatchRunner
from src.catalogue import catalogue_io as io
from src.catalogue.schema import SCHEMA_VERSION

VERSION = "0.1.0"
USER_AGENT = "TBAS-V2-research-catalogue/0.6 (academic, non-commercial)"
AUTHORITY = "automated acquisition authorised by designer instruction 2026-11-23 (not an individual selection)"
CAT = {"AOS": ("anatomy_of_space", "AOS-BAT-00003"), "COS": ("choreography_of_space", "COS-BAT-00003"),
       "ASC": ("acoustic_spatial_cues", "ASC-BAT-00003")}
OPEN_LICENCE = re.compile(r"creativecommons\.org/(publicdomain/(mark|zero)|licenses/publicdomain|licenses/by/|licenses/by-sa/)")
MAX_BYTES = {"AOS": 40_000_000, "COS": 90_000_000, "ASC": 40_000_000}

# research-relevance vocabularies: (relevance class, keywords); first match wins
AOS_QUERIES = [("scenography", ["stage design", "set design", "theater", "theatre", "scenery", "proscenium", "opera"]),
               ("curtain_membrane", ["curtain", "drapery", "veil", "tent", "canopy", "awning"]),
               ("partition_screen", ["folding screen", "screen", "partition", "lattice", "trellis"]),
               ("threshold_portal", ["doorway", "portal", "gateway", "archway", "entrance", "threshold"]),
               ("temporary_structure", ["pavilion", "festival", "temporary", "pageant", "triumphal"]),
               ("spatial_fragment", ["colonnade", "arcade", "staircase", "corridor", "interior", "loggia"])]
AOS_EXCLUDE = ["jewel", "ring", "earring", "necklace", "coin", "medal", "vase", "teapot", "cup", "plate", "spoon",
               "button", "bottle", "bowl", "snuff", "watch", "fan ", "portrait", "chair", "table", "textile fragment", "mask",
               "actor", "still life", "nude", "figure", "porcelain", "ceramic", "studies", "study of", "angel", "cover",
               "border (", "christ", "madonna", "saint"]
COS_QUERIES = [("dance", ["dance", "dancing", "dancer", "ballet", "choreograph", "folk dance", "tap danc"]),
               ("collective_movement", ["crowd", "procession", "parade", "pedestrian", "rush hour", "commuter"]),
               ("body_training", ["gymnastic", "acrobat", "calisthenic", "eurhythmic", "rhythmic", "tumbling"]),
               ("obstacle_negotiation", ["obstacle", "climbing", "escalator", "turnstile", "revolving door", "stairs"]),
               ("everyday_movement", ["walking", "posture", "physical education", "playground", "exercise",
                                      "skating", "children's games", "recess"]),
               ("experimental_performance", ["performance art", "mime", "pantomime", "butoh", "contact improvisation"])]
COS_EXCLUDE = ["mashup", "music video", "trailer", "subtitle", "lecture", "sermon", "podcast", "episode", "scenes",
               "compilation", "cartoon", "full movie", "feature film", "serpentine", "game", "fortnite", "minecraft",
               "tiktok", "remix", "lyric", "karaoke", "iso", "dvd", "show", "news", "song",
               "music", "anthem", "youtube", "meme", "animation", "stripper", "strip", "burlesque",
               "commercial", "parade of homes", "hit parade", "industry on parade", "auto-lite"]
ASC_QUERIES = [("footsteps", ["footstep", "walking", "steps", "stairs", "running"]),
               ("doors_partitions", ["door", "gate", "latch", "hinge", "shutter", "blind", "sliding", "curtain", "lock"]),
               ("fabric", ["fabric", "cloth", "rustl", "clothes", "canvas", "paper"]),
               ("surface_friction", ["creak", "squeak", "scrap", "friction", "drag", "rub"]),
               ("material_impact", ["knock", "impact", "drop", "hit", "metal", "wood", "glass", "stone", "concrete"]),
               ("resonance_echo", ["echo", "reverb", "impulse response", "resonan", "tunnel", "cave", "stairwell", "hall"]),
               ("room_tone", ["room tone", "roomtone", "ambience", "ambient", "atmosphere", "interior", "office"]),
               ("environment", ["rain", "wind", "street", "market", "station", "city", "water"])]
ASC_EXCLUDE = ["bell", "music", "song", "album", "beat", "pronunciation", "podcast", "sermon", "speech", "radio show",
               "episode", "downloaded", "ringtone", "cartoon", "game", "gun", "explosion", "fart", "laugh", "remix",
               "meditation", "asmr", "sleep", "white noise", "binaural beats"]
IA_SEARCH = {"COS": ['mediatype:movies AND collection:(prelinger OR home_movies OR fedflix OR ephemera OR '
                     'prelinger_library OR additional_collections) AND title:({})'],
             "ASC": ['mediatype:audio AND subject:("sound effects" OR "sound effect" OR "field recording" OR foley '
                     'OR ambience OR soundscape) AND ({})']}
CREATOR_CAP = {"AOS": 3, "COS": 4, "ASC": 5}


def classify(text: str, queries, exclude) -> str | None:
    t = f" {text.lower()} "
    if any(x in t for x in exclude):
        return None
    return next((cls for cls, words in queries for w in words if w in t), None)


def read_csv(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8-sig") as h:
        return list(csv.DictReader(h))


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


class AutoAcquisition:
    def __init__(self, code: str, root: Path | None = None, client=None, log=print, limit: int = 50):
        self.code, self.limit, self.log = code, limit, log
        self.catalogue, self.batch_id = CAT[code]
        self.root = Path(root or io.PROJECT_ROOT)
        self.cat = self.root / "data" / "catalogue"
        self.batch_dir = self.cat / "batches" / self.batch_id
        self.client = client or HttpClient(USER_AGENT, min_interval=1.0, log=log)
        self.runner = BatchRunner(self.root, self.batch_id, {"catalogue": self.catalogue, "modality": "mixed"},
                                  self.client, log=log)
        self.report = {"discovered": 0, "queued": 0, "registered": [], "duplicates": [], "failed": [], "excluded": {}}

    def get_json(self, url, headers=None):
        status, _, response = self.client.open(url, headers)
        with response:
            return json.loads(response.read())

    # ------------------------------------------------------------ human decisions + existing identities
    def blocked_keys(self) -> tuple[set, set, set]:
        """(registered dedup keys, human non-approved keys, registered title|creator identities)."""
        sources = io.read_rows("sources", self.cat)
        registered = {s["dedup_key"] for s in sources}
        works = {norm(s["title"]) + "|" + norm(s["creator"]) for s in sources}
        human_no = set()
        for path in self.cat.glob("batches/*/review/decisions_*.json"):
            if "(" in path.name:
                continue
            for d in json.loads(path.read_text(encoding="utf-8")).get("decisions", []):
                if d.get("decision") not in ("select", "select_accept", "undecided", "", None):
                    human_no.add(d.get("dedup_key"))
        return registered, human_no, works

    # ------------------------------------------------------------ discovery
    def discover(self) -> list[dict]:
        return {"AOS": self.discover_aos, "COS": self.discover_ia, "ASC": self.discover_ia}[self.code]()

    def discover_aos(self) -> list[dict]:
        out = []
        aic_fields = "id,title,artist_title,date_display,image_id,classification_title,medium_display,is_public_domain,thumbnail"
        for cls, words in AOS_QUERIES:
            for w in words:
                q = urllib.parse.urlencode({"q": w, "query[term][is_public_domain]": "true", "fields": aic_fields, "limit": 30})
                try:
                    for r in self.get_json(f"https://api.artic.edu/api/v1/artworks/search?{q}",
                                           {"AIC-User-Agent": USER_AGENT}).get("data", []):
                        if r.get("is_public_domain") and r.get("image_id"):
                            out.append({"provider": "aic", "pid": str(r["id"]), "dedup_key": f"aic:{r['id']}",
                                        "title": r.get("title") or "", "creator": r.get("artist_title") or "unknown",
                                        "date": r.get("date_display") or "", "kind": r.get("classification_title") or "",
                                        "text": f"{r.get('title')} {r.get('classification_title')}",
                                        "page_url": f"https://www.artic.edu/artworks/{r['id']}", "query": w, "qclass": cls})
                except Exception as e:
                    self.log(f"  AIC query '{w}' failed: {e}")
                q = urllib.parse.urlencode({"q": w, "cc0": "1", "has_image": "1", "limit": 30})
                try:
                    for r in self.get_json(f"https://openaccess-api.clevelandart.org/api/artworks/?{q}").get("data", []):
                        creators = "; ".join(c.get("description", "") for c in r.get("creators") or []) or "unknown"
                        out.append({"provider": "cleveland", "pid": str(r["id"]), "dedup_key": f"cma:{r['id']}",
                                    "title": r.get("title") or "", "creator": creators, "date": r.get("creation_date") or "",
                                    "kind": f"{r.get('type')}; {r.get('technique')}",
                                    "text": f"{r.get('title')} {r.get('type')}",
                                    "page_url": r.get("url") or "", "query": w, "qclass": cls})
                except Exception as e:
                    self.log(f"  Cleveland query '{w}' failed: {e}")
        return out + self.existing_aos_candidates()

    def existing_aos_candidates(self) -> list[dict]:
        """Undecided AIC/Cleveland candidates of the earlier AOS batches (human decisions never overridden)."""
        out = []
        for b in ("AOS-BAT-00001", "AOS-BAT-00002"):
            m = self.cat / "batches" / b / "discovery" / "discovery_manifest.csv"
            notes = {r["cand_id"]: r for r in read_csv(self.cat / "batches" / b / "review" / "quality_notes.csv")}
            for r in read_csv(m):
                flag = notes.get(r["cand_id"], {}).get("quality_flag", "")
                if r["provider"] in ("aic", "cleveland") and r["download_eligibility"] == "eligible" and \
                        flag in ("", "good", "ok", "strong"):
                    out.append({"provider": r["provider"], "pid": r["provider_id"], "dedup_key": r["dedup_key"],
                                "title": r["title"], "creator": r["creator"] or "unknown", "date": r["date"],
                                "kind": r["medium_or_classification"], "page_url": r["page_url"], "query": r["query"],
                                "text": f"{r['title']} {r['medium_or_classification']} {r['relevance_note']}",
                                "qclass": None, "from_batch": f"{b} {r['cand_id']}"})
        return out

    def discover_ia(self) -> list[dict]:
        queries = COS_QUERIES if self.code == "COS" else ASC_QUERIES
        out = []
        for cls, words in queries:
            terms = " OR ".join(f'"{w}"' if " " in w else w for w in words)
            for template in IA_SEARCH[self.code]:
                params = {"q": template.format(terms), "rows": 150, "output": "json",
                          "fl[]": ["identifier", "title", "creator", "licenseurl", "date", "subject", "collection"]}
                try:
                    data = self.get_json("https://archive.org/advancedsearch.php?" + urllib.parse.urlencode(params, doseq=True))
                except Exception as e:
                    self.log(f"  IA query {cls} failed: {e}")
                    continue
                for r in data.get("response", {}).get("docs", []):
                    lic = str(r.get("licenseurl") or "")
                    if not OPEN_LICENCE.search(lic):
                        continue
                    subj = r.get("subject") or ""
                    subj = "; ".join(subj) if isinstance(subj, list) else str(subj)
                    creator = r.get("creator") or "unknown"
                    creator = "; ".join(creator) if isinstance(creator, list) else str(creator)
                    if "@" in creator:                       # do not copy uploader e-mail addresses into the catalogue
                        creator = "Internet Archive uploader (contact withheld)"
                    title = r.get("title") if isinstance(r.get("title"), str) else str(r.get("title") or "")
                    out.append({"provider": "internet_archive", "pid": r["identifier"],
                                "dedup_key": f"archive:{r['identifier']}", "title": title, "creator": creator,
                                "date": str(r.get("date") or "")[:10], "kind": subj[:120], "licence_url": lic,
                                "text": title if self.code == "COS" else f"{title} {subj}", "page_url": f"https://archive.org/details/{r['identifier']}",
                                "query": cls, "qclass": cls})
        return out

    # ------------------------------------------------------------ filter + dedup + diversity
    def select(self, found: list[dict]) -> list[dict]:
        registered, human_no, works = self.blocked_keys()
        queries, exclude = {"AOS": (AOS_QUERIES, AOS_EXCLUDE), "COS": (COS_QUERIES, COS_EXCLUDE),
                            "ASC": (ASC_QUERIES, ASC_EXCLUDE)}[self.code]
        ex = self.report["excluded"]
        chosen, seen, per_creator, per_class, drawings = [], set(), {}, {}, 0
        class_cap = max(4, self.limit // len(queries) + 2)
        for c in found:
            reason = None
            cls = classify(c["text"], queries, exclude)
            if c["dedup_key"] in seen:
                continue
            seen.add(c["dedup_key"])
            ident = norm(re.sub(r"\((recto|verso)\).*", "", c["title"]))[:40] + "|" + norm(c["creator"])
            if c["dedup_key"] in registered or ident in works:
                reason = "duplicate (already registered)"
            elif c["dedup_key"] in human_no:
                reason = "human decision not an approval / deferred"
            elif not cls:
                reason = "not relevant / excluded term"
            elif per_creator.get(norm(c["creator"]), 0) >= CREATOR_CAP[self.code] and norm(c["creator"]) not in ("unknown", ""):
                reason = "diversity cap (creator)"
            elif per_class.get(cls, 0) >= class_cap:
                reason = "diversity cap (relevance class)"
            elif self.code == "AOS" and "drawing" in c["kind"].lower() and drawings >= self.limit // 3:
                reason = "diversity cap (historical drawings)"
            if reason:
                ex[reason] = ex.get(reason, 0) + 1
                continue
            c["relevance_class"] = cls
            works.add(ident)
            per_creator[norm(c["creator"])] = per_creator.get(norm(c["creator"]), 0) + 1
            per_class[cls] = per_class.get(cls, 0) + 1
            drawings += "drawing" in c["kind"].lower()
            chosen.append(c)
            if len(chosen) >= self.limit:
                break
        return chosen

    # ------------------------------------------------------------ licence re-check + media choice
    def resolve(self, c: dict) -> tuple[bool, str, dict, str, dict, dict]:
        """Returns (ok, reason, evidence_record, media_url, headers, file_meta)."""
        if c["provider"] == "aic":
            data = self.get_json(f"https://api.artic.edu/api/v1/artworks/{c['pid']}?fields=id,title,is_public_domain,"
                                 "image_id,artist_display,date_display,thumbnail", {"AIC-User-Agent": USER_AGENT})
            rec = data.get("data", {})
            ok = rec.get("is_public_domain") is True and bool(rec.get("image_id"))
            width = min(1686, int((rec.get("thumbnail") or {}).get("width") or 1686))
            url = f"{data.get('config', {}).get('iiif_url', 'https://www.artic.edu/iiif/2')}/{rec.get('image_id')}/full/{width},/0/default.jpg"
            c.update(licence="CC0-1.0", licence_url="https://creativecommons.org/publicdomain/zero/1.0/")
            return ok, "AIC is_public_domain=true (CC0)", data, url, {"AIC-User-Agent": USER_AGENT}, {"name": f"aic_{c['pid']}_default.jpg"}
        if c["provider"] == "cleveland":
            rec = self.get_json(f"https://openaccess-api.clevelandart.org/api/artworks/{c['pid']}").get("data", {})
            img = (rec.get("images") or {})
            url = (img.get("web") or img.get("print") or {}).get("url", "")
            c.update(licence="CC0-1.0", licence_url="https://creativecommons.org/publicdomain/zero/1.0/")
            return rec.get("share_license_status") == "CC0" and bool(url), "Cleveland share_license_status=CC0", rec, url, {}, {}
        meta = self.get_json(f"https://archive.org/metadata/{urllib.parse.quote(c['pid'])}")
        md = meta.get("metadata", {})
        lic = str(md.get("licenseurl") or "")
        if not OPEN_LICENCE.search(lic):
            return False, f"IA licenseurl not open: {lic or 'none'}", meta, "", {}, {}
        c["licence_url"] = lic
        c["licence"] = licence_name(lic)
        fmts = ({"MPEG4", "h.264", "h.264 IA", "512Kb MPEG4"} if self.code == "COS"
                else {"VBR MP3", "Flac", "WAVE", "24bit Flac", "Ogg Vorbis"})
        files = [f for f in meta.get("files", []) if f.get("format") in fmts and f.get("size")
                 and 200_000 <= int(f["size"]) <= MAX_BYTES[self.code]]
        if not files:
            return False, "no open media file within size limit", meta, "", {}, {}
        words = [w for cls, ws in (COS_QUERIES if self.code == "COS" else ASC_QUERIES) if cls == c["relevance_class"] for w in ws]
        lossless = {"Flac", "WAVE", "24bit Flac"}
        files.sort(key=lambda f: (not any(w in f["name"].lower() for w in words),          # keyword-matching file first
                                  f.get("format") not in lossless if self.code == "ASC" else False,
                                  int(f["size"])))
        f = files[0]
        url = f"https://archive.org/download/{urllib.parse.quote(c['pid'])}/{urllib.parse.quote(f['name'])}"
        return True, f"IA licenseurl {lic}", meta, url, {}, f

    # ------------------------------------------------------------ run
    def run(self, dry_run: bool = False) -> dict:
        found = self.discover()
        self.report["discovered"] = len({c["dedup_key"] for c in found})
        queue = self.select(found)
        self.report["queued"] = len(queue)
        self.batch_dir.mkdir(parents=True, exist_ok=True)
        (self.batch_dir / "auto_queue.json").write_text(json.dumps(queue, indent=1, ensure_ascii=False), encoding="utf-8")
        if dry_run:
            return self.report
        self.ensure_batch(queue)
        if self.runner.journal_path.exists():
            self.runner.apply_journal()
        for c in queue:
            rows = self.runner.read_manifest()
            row = next(r for r in rows if r["dedup_key"] == c["dedup_key"])
            if row["status"] in ("registered", "skipped_duplicate", "licence_failed"):
                continue
            try:
                self.process(rows, row, c)
            except Exception as error:
                rows = self.runner.read_manifest()
                row = next(r for r in rows if r["dedup_key"] == c["dedup_key"])
                self.runner.set(rows, row, status="failed", attempts=int(row.get("attempts") or 0) + 1,
                                last_error=f"{type(error).__name__}: {error}"[:300])
                self.report["failed"].append((c["dedup_key"], f"{type(error).__name__}: {error}"[:160]))
        self.runner.update_batch_status(self.runner.read_manifest())
        return self.report

    def ensure_batch(self, queue: list[dict]) -> None:
        batches = io.read_rows("batches", self.cat)
        if not any(b["batch_id"] == self.batch_id for b in batches):
            batches.append({"batch_id": self.batch_id, "catalogue": self.catalogue,
                            "source_name": "AIC + Cleveland" if self.code == "AOS" else "Internet Archive",
                            "query": "auto_acquire.py relevance vocabularies (see auto_queue.json)",
                            "purpose": "automated acquisition queue", "target_count": str(len(queue)),
                            "manifest_path": self.runner.manifest_path.relative_to(self.root).as_posix(),
                            "created": io.now_iso(), "approved_by": "designer instruction 2026-11-23 (automated queue)",
                            "status": "running", "notes": AUTHORITY})
            io.write_rows("batches", batches, self.cat)
        rows = self.runner.read_manifest() if self.runner.manifest_path.exists() else []
        known = {r["dedup_key"] for r in rows}
        for c in queue:
            if c["dedup_key"] not in known:
                rows.append({"row": str(len(rows) + 1), "purpose": f"auto queue: {c['relevance_class']}",
                             "dedup_key": c["dedup_key"], "query_title": c["title"][:80], "source_url": c["page_url"],
                             "media_variant": "provider media", "relevance_note": c["query"],
                             "family_guess": c["relevance_class"], "reviewer": "automated (instruction 2026-11-23)",
                             "status": "planned", "attempts": "0", "updated": io.now_iso()})
        self.runner.save_manifest(rows)

    def process(self, rows, row, c) -> None:
        if any(s["dedup_key"] == c["dedup_key"] for s in io.read_rows("sources", self.cat)):
            self.runner.set(rows, row, status="skipped_duplicate", last_error="already registered")
            self.report["duplicates"].append(c["dedup_key"])
            return
        ok, reason, record, url, headers, fmeta = self.resolve(c)
        evidence = self.batch_dir / "acquisition_evidence" / f"{re.sub(r'[^A-Za-z0-9_.-]', '_', c['dedup_key'])}.json"
        evidence.parent.mkdir(parents=True, exist_ok=True)
        evidence.write_text(json.dumps(record, indent=1, ensure_ascii=False), encoding="utf-8")
        if not ok:
            self.runner.set(rows, row, status="licence_failed", last_error=reason[:300],
                            licence_evidence=evidence.relative_to(self.root).as_posix())
            self.report["failed"].append((c["dedup_key"], reason))
            return
        name = fmeta.get("name") or urllib.parse.unquote(urllib.parse.urlparse(url).path.split("/")[-1])
        name = re.sub(r'[<>:"/\\|?*]', "_", name.split("/")[-1])[:150]
        staging = self.batch_dir / "staging" / re.sub(r"[^A-Za-z0-9_.-]", "_", c["pid"]) / name
        self.runner.set(rows, row, status="reviewed_accept", media_url=url, licence_seen=reason[:200],
                        licence_evidence=evidence.relative_to(self.root).as_posix())
        result = download_resumable(self.client, url, staging, extra_headers=headers or None)
        tech = {}
        if self.code == "AOS":
            w, h, fmt = image_dimensions(staging)
            tech = {"width_px": (w, "px"), "height_px": (h, "px")}
            mime = f"image/{'jpeg' if fmt == 'jpg' else fmt}"
        else:
            if fmeta.get("md5") and hashlib.md5(staging.read_bytes()).hexdigest() != fmeta["md5"]:
                raise ValueError("MD5 does not match Internet Archive file metadata")
            fmt = name.rsplit(".", 1)[-1].lower()
            mime = {"mp4": "video/mp4", "ogv": "video/ogg", "mp3": "audio/mpeg", "flac": "audio/flac",
                    "wav": "audio/wav", "ogg": "audio/ogg"}.get(fmt, "application/octet-stream")
            if fmeta.get("length"):
                try:
                    tech["duration_s"] = (round(float(fmeta["length"]), 2), "s")
                except ValueError:
                    pass
        checksum = io.sha256_of(staging)
        same = next((f["file_id"] for f in io.read_rows("source_files", self.cat) if f["sha256"] == checksum), None)
        if same:
            self.runner.set(rows, row, status="failed", sha256=checksum, last_error=f"possible_duplicate:{same}")
            self.report["duplicates"].append(c["dedup_key"])
            return
        self.runner.set(rows, row, status="downloaded", sha256=checksum, bytes_received=result["bytes"])
        derivative = fmeta.get("source") == "derivative"
        item_id = self.journal(row, c, staging, evidence, url, checksum, result["bytes"], fmt, mime, tech, reason, derivative)
        self.runner.apply_journal()
        self.report["registered"].append((c["dedup_key"], item_id))

    def journal(self, row, c, staging, evidence, url, checksum, size, fmt, mime, tech, reason, derivative) -> str:
        p = self.code
        t = {k: io.read_rows(k, self.cat) for k in ("sources", "source_files", "processes", "properties")}
        item_id = io.next_id([s["item_id"] for s in t["sources"]], f"{p}-SRC-")
        file_id = io.next_id([f["file_id"] for f in t["source_files"]], f"{p}-FIL-")
        pids = [x["process_id"] for x in t["processes"]]
        acq = io.next_id(pids, f"{p}-PRC-")
        meas = io.next_id(pids + [acq], f"{p}-PRC-")
        props = [x["property_id"] for x in t["properties"]]

        def pid():
            props.append(io.next_id(props, f"{p}-PRP-"))
            return props[-1]
        when = io.now_iso()
        modality = {"AOS": "drawing" if "drawing" in c["kind"].lower() else "image", "COS": "film", "ASC": "audio"}[p]
        raw = self.root / "data" / self.catalogue / "raw" / modality / item_id / staging.name
        prov = self.cat / "provenance" / item_id
        facet = {"AOS": "element_type", "COS": "bodily_action", "ASC": "acoustic_invitation"}[p]
        properties = [{"property_id": pid(), "item_id": item_id, "file_id": file_id, "property_kind": "measured",
                       "facet": "quantity", "name": k, "value": str(v), "unit": u,
                       "measurement_basis": "direct" if k != "duration_s" else "provider_reported",
                       "process_id": meas, "date": when} for k, (v, u) in tech.items()]
        properties.append({"property_id": pid(), "item_id": item_id, "property_kind": "interpreted", "facet": facet,
                           "name": "research_relevance_class", "value": c["relevance_class"],
                           "author": "Claude Code (proposal)", "verification_status": "proposed", "date": when,
                           "rationale": f"PROPOSED by keyword rule (query '{c['query']}'); metadata-based, not verified."})
        provider_label = {"aic": "Art Institute of Chicago", "cleveland": "Cleveland Museum of Art",
                          "internet_archive": "Internet Archive"}[c["provider"]]
        basis = (f"{reason}; re-checked {when[:10]}" if c["provider"] != "internet_archive" else
                 f"{reason}; licence declared in IA item metadata by the uploader/collection, re-checked {when[:10]}; "
                 f"not independently verified")
        authority = (f"previously discovered in {c['from_batch']} (undecided); " if c.get("from_batch") else "") + AUTHORITY
        j = {"batch_id": self.batch_id, "manifest_row": row["row"], "created": when, "item_id": item_id, "sha256": checksum,
             "move": {"from": staging.relative_to(self.root).as_posix(), "to": raw.relative_to(self.root).as_posix()},
             "provenance": {"dir": prov.relative_to(self.root).as_posix(),
                            "copy_evidence_from": evidence.relative_to(self.root).as_posix(),
                            "evidence_name": f"{c['provider']}_record.json",
                            "acquisition_log": {"item_id": item_id, "tool": "auto_acquire.py", "version": VERSION,
                                                "python": platform.python_version(), "acquisition_authority": authority,
                                                "licence_recheck": reason, "media_url": url, "bytes": size,
                                                "sha256": checksum, "provider_derivative": derivative,
                                                "relevance_class": c["relevance_class"], "query": c["query"]}},
             "tables": {
                 "processes": [
                     {"process_id": acq, "process_type": "acquisition", "tool": "src/acquisition/auto_acquire.py",
                      "tool_version": VERSION, "parameters": json.dumps({"provider": c["provider"], "media_url": url}),
                      "input_ids": c["dedup_key"], "batch_id": self.batch_id, "run_date": when,
                      "operator": "Claude Code (automated queue, designer instruction 2026-11-23)"},
                     {"process_id": meas, "process_type": "measurement", "tool": "sha256 + header/provider metadata",
                      "tool_version": VERSION, "parameters": "{}", "input_ids": file_id, "batch_id": self.batch_id,
                      "run_date": when, "operator": "Claude Code"}],
                 "source_files": [{"file_id": file_id, "item_id": item_id,
                                   "file_role": "access_copy" if derivative else "primary",
                                   "original_filename": staging.name, "stored_filename": staging.name,
                                   "rename_reason": "AIC IIIF image named by object id" if c["provider"] == "aic" else "",
                                   "raw_path": raw.relative_to(self.root).as_posix(), "file_format": fmt,
                                   "mime_type": mime, "sha256": checksum, "file_size_bytes": str(size),
                                   "source_file_url": url, "retrieval_date": when, "process_id": acq}],
                 "properties": properties,
                 "sources": [{
                     "item_id": item_id, "catalogue": self.catalogue, "modality": modality,
                     "subtype": (c["kind"].split(";")[0][:60] or modality), "title": c["title"][:300],
                     "creator": c["creator"][:200], "date_created": c["date"], "description": c["kind"][:200],
                     "source_origin": "external", "raw_retained": "true", "research_role": "core",
                     "source_name": provider_label, "source_url": c["page_url"],
                     "external_ids": f"{c['provider']}_id:{c['pid']}", "dedup_key": c["dedup_key"],
                     "retrieval_method": "api", "retrieval_query": url, "retrieval_date": when, "batch_id": self.batch_id,
                     "primary_mechanism_family": "unclassified", "licence": c["licence"], "licence_url": c["licence_url"],
                     "licence_class": "open", "licence_basis": basis,
                     "licence_evidence_path": f"{prov.relative_to(self.root).as_posix()}/{c['provider']}_record.json",
                     "attribution": f"{c['creator']}, {c['title']}, {c['date']}. {provider_label} ({c['licence']}). {c['page_url']}"[:500],
                     "primary_file_id": file_id, "file_count": "1", "collection_session": self.batch_id,
                     "collector": "automated queue (run by Claude Code)",
                     "inclusion_rationale": f"Auto-selected: relevance class '{c['relevance_class']}' (query '{c['query']}'). {authority}.",
                     "review_status": "pending", "schema_version": SCHEMA_VERSION}]},
             "updates": {"candidates": []}}
        self.runner.journal_path.write_text(json.dumps(j, indent=2, ensure_ascii=False), encoding="utf-8")
        return item_id


def licence_name(url: str) -> str:
    if "publicdomain/zero" in url:
        return "CC0-1.0"
    if "publicdomain" in url:
        return "Public Domain Mark 1.0"
    m = re.search(r"licenses/(by(?:-sa)?)/(\d\.\d)", url)
    return f"CC-{m.group(1).upper()}-{m.group(2)}" if m else url


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Automated acquisition queue (pending registration).")
    ap.add_argument("code", choices=sorted(CAT))
    ap.add_argument("--limit", type=int, default=50)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args(argv)
    r = AutoAcquisition(a.code, limit=a.limit).run(dry_run=a.dry_run)
    print(f"{a.code}: discovered {r['discovered']} | queued {r['queued']} | registered {len(r['registered'])} | "
          f"duplicates {len(r['duplicates'])} | failed {len(r['failed'])} | excluded {r['excluded']}")
    for k in ("registered", "failed"):
        for e in r[k]:
            print(f"  {k}: {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
