"""
discovery.py — Batch Workflow v2, stage 1+2: DISCOVER candidates and AUTO-VERIFY them.

Metadata only. No media is downloaded and the catalogue tables are not changed. Output goes to
    data/catalogue/batches/<batch>/discovery/
        discovery_manifest.csv      one row per candidate (identity, licence, rights, eligibility, flags)
        evidence/<provider>/<id>.json   the provider's metadata record for each candidate (licence evidence)
        discovery_log.json          queries, counts, rejections

Providers (official public APIs, no keys or accounts needed for metadata):
    met        The Met Collection API            (public domain flag)
    aic        Art Institute of Chicago API      (is_public_domain flag)
    openverse  Openverse image API (aggregates Wikimedia Commons, Flickr, ...; licence metadata)
    sketchfab  Sketchfab Data API v3 search      (licence metadata; download needs an account later)

Rights rules (designer decision, 2026-11-23):
    - institutional public-domain / CC0 records          -> eligible
    - CC-licensed PHOTOGRAPH of a contemporary work      -> photo rights known, depicted work UNCERTAIN
                                                          -> reference_only (never downloaded or processed)
    - CC0 / CC BY 3D models                               -> eligible, but download needs an account token
Run:  python -m src.acquisition.discovery AOS-BAT-00001
"""

from __future__ import annotations

import csv
import json
import re
import sys
import urllib.parse
from pathlib import Path

from src.acquisition.http_client import HttpClient
from src.catalogue import catalogue_io as io

USER_AGENT = "TBAS-V2-research-catalogue/0.4 (academic, non-commercial)"
FIELDS = [
    "cand_id", "category", "provider", "provider_id", "dedup_key", "title", "creator", "date",
    "media_type", "medium_or_classification", "page_url", "thumbnail_url", "media_url",
    "width_px", "height_px", "est_size_bytes", "licence", "licence_url", "licence_basis",
    "photo_rights", "underlying_work_rights", "download_eligibility", "eligibility_reason",
    "duplicate_flag", "duplicate_of", "query", "relevance_note", "family_suggestion",
    "evidence_path", "discovered_at", "auto_flag",
]
MUSIC_WORDS = ["music", "song", "symphony", "concert", "orchestra", "piano", "guitar", "album", "lyrics",
               "sonata", "opera aria", "choir", "anthem", "remix", "beat", "rap"]
EVERYDAY_MOVEMENT_WORDS = ["traditional", "folk", "procession", "parade", "street", "walking", "crowd",
                           "children playing", "pedestrians", "ritual", "festival", "parkour", "commuters"]
MUSEUM_SOURCES = {"met", "smithsonian", "clevelandmuseum", "rijksmuseum", "nasa", "brooklynmuseum",
                  "sciencemuseum", "statensmuseum", "europeana"}


def norm(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


class Discovery:
    def __init__(self, batch_id: str, plan: dict, root: Path | None = None, client=None, log=print):
        self.batch_id, self.plan, self.log = batch_id, plan, log
        self.root = Path(root or io.PROJECT_ROOT)
        self.cat = self.root / "data" / "catalogue"
        self.out = self.cat / "batches" / batch_id / "discovery"
        self.client = client or HttpClient(USER_AGENT, min_interval=1.0, log=log)
        self.rows: list[dict] = []
        self.rejected: list[dict] = []
        self.queries: list[dict] = []
        known = io.read_rows("sources", self.cat)
        self.known_keys = {s["dedup_key"]: s["item_id"] for s in known}
        self.candidate_keys = {}
        for c in io.read_rows("candidates", self.cat):
            for key in [c.get("dedup_key", "")] + [x.replace("sketchfab_model:", "sketchfab:")
                                                   for x in c.get("external_ids", "").split("|")]:
                if key:
                    self.candidate_keys[key] = c["candidate_id"]
        self.seen_keys: dict[str, str] = {}
        self.seen_titles: dict[str, tuple[str, str]] = {}
        # candidates already proposed in OTHER batches' discovery manifests are not proposed again
        self.other_batch_keys: dict[str, str] = {}
        for manifest in (self.cat / "batches").glob("*/discovery/discovery_manifest.csv"):
            if manifest.parts[-3] == batch_id:
                continue
            with open(manifest, newline="", encoding="utf-8-sig") as handle:
                for r in csv.DictReader(handle):
                    self.other_batch_keys[r["dedup_key"]] = r["cand_id"]

    # ------------------------------------------------------------ helpers
    def get_json(self, url: str) -> dict:
        body, _ = self.client.get_bytes(url)
        return json.loads(body.decode("utf-8"))

    def save_evidence(self, provider: str, provider_id: str, record: dict) -> str:
        path = self.out / "evidence" / provider / f"{re.sub(r'[^A-Za-z0-9_.-]', '_', str(provider_id))}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(record, indent=2, ensure_ascii=False), encoding="utf-8")
        return path.relative_to(self.root).as_posix()

    def relevant(self, category: str, *texts: str) -> str | None:
        blob = norm(" ".join(texts))
        banned = self.plan["categories"][category].get("must_not_mention") or []
        if any(w in blob.split() or w in blob for w in banned):
            return None
        words = self.plan["categories"][category].get("must_mention")
        if not words:
            return "query match"
        hit = next((w for w in words if w in blob), None)
        return f"mentions '{hit}'" if hit else None

    def add(self, row: dict) -> bool:
        """Duplicate checks, then append. Returns False if the category is full or row rejected."""
        key = row["dedup_key"]
        title_key = norm(row["title"]) + "|" + norm(row["creator"])[:30]
        if key in self.known_keys:
            self.rejected.append({**row, "reason": f"already registered as {self.known_keys[key]}"})
            return False
        if key in self.other_batch_keys:
            self.rejected.append({"dedup_key": key, "title": row["title"],
                                  "reason": f"already proposed in {self.other_batch_keys[key]}"})
            return False
        if key in self.seen_keys:
            return False                                      # same item from another query
        row["duplicate_flag"], row["duplicate_of"] = "", ""
        if key in self.candidate_keys:
            row["duplicate_flag"] = "continues_pilot_candidate"
            row["duplicate_of"] = self.candidate_keys[key]
        earlier = self.seen_titles.get(title_key)
        if earlier and earlier[1] != row["provider"] and norm(row["title"]) not in ("untitled", ""):
            row["duplicate_flag"] = "possible_cross_provider_duplicate"
            row["duplicate_of"] = earlier[0]
        row["cand_id"] = f"{self.batch_id}-C{len(self.rows) + 1:03d}"
        row["discovered_at"] = io.now_iso()
        self.rows.append(row)
        self.seen_keys[key] = row["cand_id"]
        self.seen_titles.setdefault(title_key, (row["cand_id"], row["provider"]))
        return True

    def count(self, category: str, provider: str | None = None) -> int:
        return len([r for r in self.rows if r["category"] == category and (not provider or r["provider"] == provider)])

    def creators_in(self, category: str) -> list[str]:
        return [norm(r["creator"]) for r in self.rows if r["category"] == category]

    # ------------------------------------------------------------ providers
    def met(self, category: str, query: str, want: int) -> None:
        start = self.count(category, "met")
        url = ("https://collectionapi.metmuseum.org/public/collection/v1.1/search?"
               + urllib.parse.urlencode({"q": query, "hasImages": "true", "isPublicDomain": "true"}))
        ids = (self.get_json(url).get("objectIDs") or [])[: self.plan["max_lookups_per_query"]]
        self.queries.append({"provider": "met", "category": category, "query": query, "ids": len(ids)})
        for object_id in ids:
            if self.count(category, "met") - start >= want:
                return
            try:
                obj = self.get_json(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{object_id}")
            except Exception as error:                      # stale IDs return 404
                self.rejected.append({"provider": "met", "provider_id": object_id, "reason": str(error)})
                continue
            why = self.relevant(category, obj.get("title", ""), obj.get("classification", ""), obj.get("objectName", ""))
            if not (obj.get("isPublicDomain") and obj.get("primaryImage") and why):
                continue
            if self.creators_in(category).count(norm(obj.get("artistDisplayName"))) >= 2:
                continue                                     # diversity: max 2 per creator per category
            self.add({
                "category": category, "provider": "met", "provider_id": str(object_id),
                "dedup_key": f"met:{object_id}", "title": obj.get("title", ""),
                "creator": obj.get("artistDisplayName") or "unknown", "date": obj.get("objectDate", ""),
                "media_type": "image", "medium_or_classification": f"{obj.get('classification', '')}; {obj.get('medium', '')}",
                "page_url": obj.get("objectURL", ""), "thumbnail_url": obj.get("primaryImageSmall", ""),
                "media_url": obj.get("primaryImage", ""), "width_px": "", "height_px": "",
                "est_size_bytes": "", "licence": "CC0-1.0",
                "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
                "licence_basis": "Met API isPublicDomain = true (Met Open Access)",
                "photo_rights": "museum image, CC0", "underlying_work_rights": "public_domain",
                "download_eligibility": "eligible", "eligibility_reason": "institutional public domain",
                "query": query, "relevance_note": why, "family_suggestion": self.plan["categories"][category]["family"],
                "evidence_path": self.save_evidence("met", object_id, obj),
            })

    def aic(self, category: str, query: str, want: int) -> None:
        start = self.count(category, "aic")
        fields = "id,title,artist_display,date_display,image_id,is_public_domain,classification_title,medium_display,thumbnail,copyright_notice"
        url = ("https://api.artic.edu/api/v1/artworks/search?" + urllib.parse.urlencode(
            {"q": query, "query[term][is_public_domain]": "true", "fields": fields,
             "limit": self.plan["max_lookups_per_query"]}))
        data = self.get_json(url)
        self.queries.append({"provider": "aic", "category": category, "query": query, "hits": len(data.get("data", []))})
        iiif = data.get("config", {}).get("iiif_url", "https://www.artic.edu/iiif/2")
        for art in data.get("data", []):
            if self.count(category, "aic") - start >= want:
                return
            why = self.relevant(category, art.get("title", ""), art.get("classification_title", ""))
            if not (art.get("is_public_domain") and art.get("image_id") and why):
                continue
            creator = (art.get("artist_display") or "unknown").split("\n")[0]
            if self.creators_in(category).count(norm(creator)) >= 2:
                continue
            thumb = art.get("thumbnail") or {}
            self.add({
                "category": category, "provider": "aic", "provider_id": str(art["id"]),
                "dedup_key": f"aic:{art['id']}", "title": art.get("title", ""), "creator": creator,
                "date": art.get("date_display", ""), "media_type": "image",
                "medium_or_classification": f"{art.get('classification_title', '')}; {art.get('medium_display', '')}",
                "page_url": f"https://www.artic.edu/artworks/{art['id']}",
                "thumbnail_url": f"{iiif}/{art['image_id']}/full/400,/0/default.jpg",
                "media_url": f"{iiif}/{art['image_id']}/full/1686,/0/default.jpg",
                "width_px": thumb.get("width", ""), "height_px": thumb.get("height", ""), "est_size_bytes": "",
                "licence": "CC0-1.0", "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
                "licence_basis": "AIC API is_public_domain = true (AIC Open Access, CC0)",
                "photo_rights": "museum image, CC0", "underlying_work_rights": "public_domain",
                "download_eligibility": "eligible", "eligibility_reason": "institutional public domain",
                "query": query, "relevance_note": why, "family_suggestion": self.plan["categories"][category]["family"],
                "evidence_path": self.save_evidence("aic", art["id"], art),
            })

    def openverse(self, category: str, query: str, want: int) -> None:
        start = self.count(category, "openverse")
        url = ("https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
            {"q": query, "license": "cc0,by,by-sa", "page_size": 20, "mature": "false", "filter_dead": "false"}))
        data = self.get_json(url)
        self.queries.append({"provider": "openverse", "category": category, "query": query,
                             "result_count": data.get("result_count")})
        for item in data.get("results", []):
            if self.count(category, "openverse") - start >= want:
                return
            source = item.get("source", "")
            if source == "wikimedia":
                name = urllib.parse.unquote(item.get("url", "").rsplit("/", 1)[-1])
                key = f"commons:{name}"
            elif source == "flickr":
                match = re.search(r"/photos/[^/]+/(\d+)", item.get("foreign_landing_url", ""))
                key = f"flickr:{match.group(1)}" if match else f"openverse:{item['id']}"
            else:
                key = f"openverse:{item['id']}"
            creator = item.get("creator") or "unknown"
            if self.creators_in(category).count(norm(creator)) >= 1:
                continue                                     # one per photographer per category
            museum_pd = item.get("license") == "cc0" and source in MUSEUM_SOURCES
            self.add({
                "category": category, "provider": "openverse", "provider_id": item["id"], "dedup_key": key,
                "title": item.get("title") or "untitled", "creator": creator, "date": "",
                "media_type": "image (photograph)",
                "medium_or_classification": f"source: {source}; tags: {', '.join(t['name'] for t in (item.get('tags') or [])[:6])}",
                "page_url": item.get("foreign_landing_url", ""), "thumbnail_url": item.get("thumbnail", ""),
                "media_url": item.get("url", ""), "width_px": item.get("width") or "",
                "height_px": item.get("height") or "", "est_size_bytes": item.get("filesize") or "",
                "licence": f"CC {item.get('license', '').upper()} {item.get('license_version', '')}".strip(),
                "licence_url": item.get("license_url", ""),
                "licence_basis": f"Openverse record: license={item.get('license')} {item.get('license_version')}, "
                                 f"source={source}; to be re-checked on the original page before any use",
                "photo_rights": f"photograph licensed {item.get('license')} {item.get('license_version')} by {creator}",
                "underlying_work_rights": "public_domain_per_provider" if museum_pd else "uncertain",
                "download_eligibility": "eligible_manual_import" if museum_pd and source == "wikimedia"
                else ("eligible" if museum_pd else "reference_only"),
                "eligibility_reason": "museum CC0 record" if museum_pd else
                "photograph of a (likely) contemporary work: rights in the depicted work unclear (designer rule)",
                "query": query, "relevance_note": "query match (title/tags); visual check needed",
                "family_suggestion": self.plan["categories"][category]["family"],
                "evidence_path": self.save_evidence("openverse", item["id"], item),
            })

    def sketchfab(self, category: str, query: str, want: int) -> None:
        start = self.count(category, "sketchfab")
        for licence in ("cc0", "by"):
            url = ("https://api.sketchfab.com/v3/search?" + urllib.parse.urlencode(
                {"type": "models", "q": query, "downloadable": "true", "license": licence, "count": 12}))
            data = self.get_json(url)
            self.queries.append({"provider": "sketchfab", "category": category, "query": f"{query} [{licence}]",
                                 "hits": len(data.get("results", []))})
            for model in data.get("results", []):
                if self.count(category, "sketchfab") - start >= want:
                    return
                glb = (model.get("archives") or {}).get("glb") or {}
                if not glb or glb.get("size", 0) > self.plan["max_3d_bytes"]:
                    continue
                user = (model.get("user") or {}).get("username", "unknown")
                if not self.relevant(category, model.get("name", "")):
                    continue
                if self.creators_in(category).count(norm(user)) >= 3:
                    continue
                thumbs = sorted((model.get("thumbnails") or {}).get("images", []), key=lambda t: abs(t.get("width", 0) - 448))
                label = (model.get("license") or {}).get("label", "")
                self.add({
                    "category": category, "provider": "sketchfab", "provider_id": model["uid"],
                    "dedup_key": f"sketchfab:{model['uid']}", "title": model.get("name", ""), "creator": user,
                    "date": (model.get("publishedAt") or "")[:10], "media_type": "3d model (glb)",
                    "medium_or_classification": f"faces {model.get('faceCount')}, vertices {model.get('vertexCount')}",
                    "page_url": f"https://sketchfab.com/3d-models/{model['uid']}",
                    "thumbnail_url": thumbs[0]["url"] if thumbs else "", "media_url": "(Sketchfab download API)",
                    "width_px": "", "height_px": "", "est_size_bytes": glb.get("size", ""),
                    "licence": label, "licence_url": "", "licence_basis": f"Sketchfab API license.label = '{label}'",
                    "photo_rights": "3D scan/model by uploader",
                    "underlying_work_rights": "public_domain" if user.lower() == "smithsonian" else "to_check_on_page",
                    "download_eligibility": "eligible_requires_account",
                    "eligibility_reason": "open licence; Sketchfab downloads need an account token (not requested yet)",
                    "query": query, "relevance_note": "3D object for obstacle/negotiation compositions",
                    "family_suggestion": self.plan["categories"][category]["family"],
                    "evidence_path": self.save_evidence("sketchfab", model["uid"], model),
                })

    def cleveland(self, category: str, query: str, want: int) -> None:
        start = self.count(category, "cleveland")
        url = ("https://openaccess-api.clevelandart.org/api/artworks/?" + urllib.parse.urlencode(
            {"q": query, "cc0": 1, "has_image": 1, "limit": self.plan["max_lookups_per_query"]}))
        data = self.get_json(url)
        self.queries.append({"provider": "cleveland", "category": category, "query": query,
                             "hits": len(data.get("data", []))})
        for art in data.get("data", []):
            if self.count(category, "cleveland") - start >= want:
                return
            web = ((art.get("images") or {}).get("web") or {})
            creator = ((art.get("creators") or [{}])[0] or {}).get("description") or "unknown"
            why = self.relevant(category, art.get("title", ""), art.get("type", ""), art.get("technique", ""))
            if art.get("share_license_status") != "CC0" or not web.get("url") or not why:
                continue
            if self.creators_in(category).count(norm(creator)) >= 2:
                continue
            self.add({
                "category": category, "provider": "cleveland", "provider_id": str(art["id"]),
                "dedup_key": f"cma:{art['id']}", "title": art.get("title", ""), "creator": creator,
                "date": art.get("creation_date", ""), "media_type": "image",
                "medium_or_classification": f"{art.get('type', '')}; {art.get('technique', '')}",
                "page_url": art.get("url", ""), "thumbnail_url": web.get("url", ""),
                "media_url": ((art.get("images") or {}).get("print") or web).get("url", ""),
                "width_px": web.get("width", ""), "height_px": web.get("height", ""), "est_size_bytes": "",
                "licence": "CC0-1.0", "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
                "licence_basis": "Cleveland Museum of Art API share_license_status = CC0",
                "photo_rights": "museum image, CC0", "underlying_work_rights": "public_domain",
                "download_eligibility": "eligible", "eligibility_reason": "institutional CC0",
                "query": query, "relevance_note": why, "family_suggestion": self.plan["categories"][category]["family"],
                "evidence_path": self.save_evidence("cleveland", art["id"], art), "auto_flag": "",
            })

    def vam(self, category: str, query: str, want: int) -> None:
        start = self.count(category, "vam")
        url = ("https://api.vam.ac.uk/v2/objects/search?" + urllib.parse.urlencode(
            {"q": query, "images_exist": 1, "page_size": self.plan["max_lookups_per_query"]}))
        data = self.get_json(url)
        self.queries.append({"provider": "vam", "category": category, "query": query,
                             "hits": len(data.get("records", []))})
        for rec in data.get("records", []):
            if self.count(category, "vam") - start >= want:
                return
            maker = (rec.get("_primaryMaker") or {}).get("name") or "unknown"
            why = self.relevant(category, rec.get("_primaryTitle", ""), rec.get("objectType", ""))
            if not rec.get("_primaryImageId") or not why:
                continue
            if self.creators_in(category).count(norm(maker)) >= 2:
                continue
            years = [int(y) for y in re.findall(r"\b(1[5-9]\d\d|20\d\d)\b", rec.get("_primaryDate", ""))]
            old = bool(years) and max(years) <= 1900
            image = f"https://framemark.vam.ac.uk/collections/{rec['_primaryImageId']}"
            self.add({
                "category": category, "provider": "vam", "provider_id": rec["systemNumber"],
                "dedup_key": f"vam:{rec['systemNumber']}", "title": rec.get("_primaryTitle") or rec.get("objectType", ""),
                "creator": maker, "date": rec.get("_primaryDate", ""), "media_type": "image",
                "medium_or_classification": rec.get("objectType", ""),
                "page_url": f"https://collections.vam.ac.uk/item/{rec['systemNumber']}/",
                "thumbnail_url": f"{image}/full/!400,400/0/default.jpg",
                "media_url": f"{image}/full/!2500,2500/0/default.jpg",
                "width_px": "", "height_px": "", "est_size_bytes": "",
                "licence": "V&A non-commercial image terms",
                "licence_url": "https://www.vam.ac.uk/info/va-websites-terms-conditions",
                "licence_basis": "V&A image terms: non-commercial use (restricted class); verify per item",
                "photo_rights": "museum image, non-commercial terms",
                "underlying_work_rights": "public_domain (pre-1901)" if old else "check_maker_dates (20th/21st c.)",
                "download_eligibility": "restricted_needs_designer_approval",
                "eligibility_reason": "non-commercial museum terms; usable only if restricted class is approved"
                                      + ("" if old else "; maker may still hold copyright"),
                "query": query, "relevance_note": why, "family_suggestion": self.plan["categories"][category]["family"],
                "evidence_path": self.save_evidence("vam", rec["systemNumber"], rec),
                "auto_flag": "" if old else "contemporary_scenography",
            })

    def commons(self, category: str, query: str, want: int) -> None:
        """Wikimedia Commons file search. Media downloads go through manual import (HTTP 429 policy)."""
        start = self.count(category, "commons")
        cat = self.plan["categories"][category]
        filetype = cat.get("filetype", "bitmap")
        url = ("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query", "format": "json", "formatversion": "2", "generator": "search",
            "gsrnamespace": 6, "gsrsearch": f"{query} filetype:{filetype}", "gsrlimit": 30,
            "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata|mediatype", "iiurlwidth": 330}))
        data = self.get_json(url)
        pages = sorted(data.get("query", {}).get("pages", []), key=lambda p: p.get("index", 0))
        self.queries.append({"provider": "commons", "category": category, "query": query, "hits": len(pages)})
        mode = cat.get("rights_mode", "artwork")
        for page in pages:
            if self.count(category, "commons") - start >= want:
                return
            info = (page.get("imageinfo") or [{}])[0]
            meta = {k: v.get("value", "") for k, v in (info.get("extmetadata") or {}).items()}
            clean = lambda s: re.sub(r"<[^>]+>", "", str(s or "")).strip()        # noqa: E731
            licence = clean(meta.get("LicenseShortName"))
            if not (licence in ("Public domain", "CC0") or re.match(r"^CC BY(-SA)? \d", licence)):
                continue
            title = page["title"].split(":", 1)[1]
            description = clean(meta.get("ImageDescription"))[:300]
            blob = f"{title} {description} {clean(meta.get('Categories'))}"
            why = self.relevant(category, blob)
            if not why or (mode == "sound" and any(w in norm(blob) for w in MUSIC_WORDS)):
                continue
            creator = clean(meta.get("Artist"))[:80] or "unknown"
            if self.creators_in(category).count(norm(creator)) >= 2:
                continue
            years = [int(y) for y in re.findall(r"\b(1[6-9]\d\d|20\d\d)\b", clean(meta.get("DateTimeOriginal")))]
            year = min(years) if years else None
            old = licence == "Public domain" or (year is not None and year <= 1925)
            flag = ""
            if mode == "sound":
                rights, eligible = "field recording, no musical work identified", True
            elif old:
                rights, eligible = "public_domain (age or PD licence)", True
            elif mode == "movement" and any(w in norm(blob) for w in EVERYDAY_MOVEMENT_WORDS):
                rights, eligible = "no protected choreographic/scenographic work identified (traditional/everyday movement)", True
                flag = "people_visible_check_personality_rights"
            else:
                rights, eligible = "uncertain (contemporary work depicted)", False
            self.add({
                "category": category, "provider": "commons", "provider_id": title,
                "dedup_key": f"commons:{title.replace(' ', '_')}", "title": title.rsplit(".", 1)[0],
                "creator": creator, "date": str(year or clean(meta.get("DateTimeOriginal"))[:20]),
                "media_type": (info.get("mediatype") or "").lower() + f" ({info.get('mime', '')})",
                "medium_or_classification": description[:160],
                "page_url": f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(page['title'].replace(' ', '_'))}",
                "thumbnail_url": info.get("thumburl", "") if filetype != "audio" else "",
                "media_url": info.get("url", ""), "width_px": info.get("width") or "",
                "height_px": info.get("height") or "", "est_size_bytes": info.get("size") or "",
                "licence": licence, "licence_url": clean(meta.get("LicenseUrl")),
                "licence_basis": f"Commons extmetadata LicenseShortName={licence}; Copyrighted={clean(meta.get('Copyrighted'))}",
                "photo_rights": f"{licence} by {creator}", "underlying_work_rights": rights,
                "download_eligibility": "eligible_manual_import" if eligible else "reference_only",
                "eligibility_reason": ("open licence; Commons media via manual import (automated download rate-limited)"
                                       if eligible else "rights in the depicted work unclear (designer rule)"),
                "query": query, "relevance_note": why, "family_suggestion": cat["family"],
                "evidence_path": self.save_evidence("commons", title, page), "auto_flag": flag,
            })

    # ------------------------------------------------------------ run
    def run(self) -> list[dict]:
        # Never delete earlier runs: archive the previous output folder first (audit trail).
        if self.out.exists() and any(self.out.iterdir()):
            stamp = io.now_iso().replace(":", "").replace("+0000", "Z")
            archive = self.out.parent / "discovery_runs" / f"run_{stamp}"
            archive.parent.mkdir(parents=True, exist_ok=True)
            self.out.rename(archive)
            self.log(f"Previous discovery output archived to {archive.relative_to(self.root).as_posix()}")
        self.out.mkdir(parents=True, exist_ok=True)
        for step in self.plan["steps"]:
            category, provider, query, want = step
            if self.count(category) >= self.plan["categories"][category]["target"]:
                continue
            remaining = self.plan["categories"][category]["target"] - self.count(category)
            try:
                getattr(self, provider)(category, query, min(want, remaining))
            except Exception as error:
                self.queries.append({"provider": provider, "category": category, "query": query,
                                     "error": f"{type(error).__name__}: {error}"})
                self.log(f"  {provider} '{query}': {type(error).__name__}: {error}")
            self.log(f"  {category:2s} {provider:9s} '{query}': category now {self.count(category)}")
        with open(self.out / "discovery_manifest.csv", "w", newline="", encoding="utf-8-sig") as handle:
            writer = csv.DictWriter(handle, fieldnames=FIELDS)
            writer.writeheader()
            for row in self.rows:
                writer.writerow({f: row.get(f, "") for f in FIELDS})
        (self.out / "discovery_log.json").write_text(json.dumps(
            {"batch_id": self.batch_id, "run": io.now_iso(), "plan": self.plan, "queries": self.queries,
             "rejected": self.rejected, "candidates": len(self.rows), "retries": getattr(self.client, "retries", 0)},
            indent=2, ensure_ascii=False), encoding="utf-8")
        return self.rows


PLANS = {
    "AOS-BAT-00001": {
        "max_lookups_per_query": 40,
        "max_3d_bytes": 60_000_000,
        "categories": {
            "A": {"label": "Historical scenographic drawings", "target": 12, "family": "threshold_invitation",
                  "must_mention": ["stage", "theat", "opera", "ballet", "proscenium"],
                  "must_not_mention": ["landscape"]},
            "B": {"label": "Contemporary scenography and immersive installations", "target": 10,
                  "family": "unclassified", "must_mention": None},
            "C": {"label": "Fabrics, membranes, tents and temporary architecture", "target": 8,
                  "family": "boundary_permeability",
                  "must_mention": ["tent", "canopy", "drap", "curtain", "pavilion", "baldachin", "awning", "veil"]},
            "D": {"label": "Spatial objects and 3D", "target": 6, "family": "obstacle_negotiation", "must_mention": None,
                  "must_not_mention": ["sculpture", "statue", "figure", "bust", "dog", "boy", "knabe", "mrs"]},
            "E": {"label": "Frames, thresholds and portals", "target": 4, "family": "threshold_invitation",
                  "must_mention": ["portal", "arch", "door", "gate", "proscenium", "entrance", "triumphal"]},
        },
        # (category, provider, query, max to take from this query)
        "steps": [
            ("A", "met", "design for a stage set", 4), ("A", "aic", "stage design", 3),
            ("A", "met", "theater design", 2), ("A", "aic", "theater scenery", 2), ("A", "met", "opera stage", 2),
            ("A", "met", "stage design", 2), ("A", "aic", "theater design", 2),
            ("E", "met", "design for a portal", 2), ("E", "aic", "triumphal arch design", 1),
            ("E", "met", "design for a gateway", 1), ("E", "aic", "doorway design", 1), ("E", "met", "proscenium", 1),
            ("C", "met", "design for a tent", 2), ("C", "met", "canopy design", 1), ("C", "met", "design for a curtain", 1),
            ("C", "met", "baldachin", 1), ("C", "openverse", "tensile membrane structure", 1),
            ("C", "openverse", "textile installation", 1), ("C", "openverse", "suspended fabric installation", 1),
            ("C", "openverse", "fabric pavilion", 1), ("C", "aic", "tent", 1),
            ("B", "openverse", "immersive installation", 2), ("B", "openverse", "scenography", 2),
            ("B", "openverse", "stage set design theatre", 2), ("B", "openverse", "light installation", 1),
            ("B", "openverse", "installation art room", 1), ("B", "openverse", "theatre stage set", 1),
            ("B", "openverse", "projection mapping installation", 1), ("B", "openverse", "mirror installation", 1),
            ("D", "sketchfab", "chair", 2), ("D", "sketchfab", "folding screen", 1), ("D", "sketchfab", "stool", 1),
            ("D", "sketchfab", "room divider screen", 1), ("D", "sketchfab", "theatre seat", 1), ("D", "sketchfab", "stage prop", 1),
            ("D", "sketchfab", "plinth", 1),
        ],
    },
}


PLANS["AOS-BAT-00002"] = {
    "max_lookups_per_query": 30, "max_3d_bytes": 60_000_000,
    "categories": {
        "F": {"label": "20th/21st-c. and experimental scenography (designs, models, production views)", "target": 12,
              "family": "unclassified", "must_mention": ["set", "stage", "scen", "theatre", "theater", "model", "decor"],
              "must_not_mention": ["costume", "poster", "programme", "ticket", "playbill"]},
        "G": {"label": "Curtains, hangings, tents, canopies and membranes", "target": 10, "family": "boundary_permeability",
              "must_mention": ["curtain", "tent", "canopy", "hanging", "drap", "veil", "awning", "pavilion", "membrane",
                               "tensile", "portiere", "screen"], "rights_mode": "artwork"},
        "H": {"label": "Architectural fragments and thresholds", "target": 8, "family": "threshold_invitation",
              "must_mention": ["fragment", "doorway", "door", "portal", "arch", "column", "capital", "balustrade",
                               "window", "gate", "frieze", "lintel"]},
        "I": {"label": "Stage objects, screens and 3D spatial objects", "target": 10, "family": "obstacle_negotiation",
              "must_mention": None,
              "must_not_mention": ["sculpture", "statue", "figure", "bust", "dog", "car", "remote", "phone", "weapon",
                                   "gun", "character", "anime", "skull"]},
    },
    "steps": [
        ("F", "vam", "set model", 3), ("F", "vam", "set design", 3), ("F", "vam", "theatre model", 2),
        ("F", "vam", "stage design", 2), ("F", "vam", "scenography", 2), ("F", "cleveland", "stage", 2),
        ("G", "cleveland", "tent", 2), ("G", "cleveland", "curtain", 2), ("G", "cleveland", "canopy", 1),
        ("G", "cleveland", "screen", 1), ("G", "commons", "theatre curtain", 2), ("G", "commons", "tent interior", 1),
        ("G", "commons", "tensile membrane structure", 1), ("G", "met", "portiere", 1),
        ("H", "aic", "architectural fragment", 3), ("H", "cleveland", "doorway", 2), ("H", "met", "architectural fragment", 2),
        ("H", "cleveland", "architectural fragment", 2),
        ("I", "sketchfab", "theatre", 2), ("I", "sketchfab", "stage", 2), ("I", "sketchfab", "column capital", 2),
        ("I", "sketchfab", "doorway", 1), ("I", "sketchfab", "screen", 1), ("I", "sketchfab", "throne", 1),
        ("I", "sketchfab", "puppet theatre", 1),
    ],
}
PLANS["COS-BAT-00002"] = {
    "max_lookups_per_query": 30, "max_3d_bytes": 1,
    "categories": {
        "M": {"label": "Archival dance and performance film (pre-1930)", "target": 12, "family": "boundary_permeability",
              "must_mention": ["dance", "danse", "dancer", "ballet", "serpentine", "skirt", "performance", "acrobat"],
              "filetype": "video", "rights_mode": "movement"},
        "N": {"label": "Traditional and everyday movement in space", "target": 12, "family": "unclassified",
              "must_mention": ["dance", "procession", "walking", "parade", "crowd", "ritual", "festival", "children",
                               "pedestrian", "parkour", "people"], "filetype": "video", "rights_mode": "movement"},
        "O": {"label": "Contemporary performance and choreography (rights check)", "target": 6, "family": "unclassified",
              "must_mention": ["dance", "performance", "choreograph", "theatre", "theater", "butoh", "contemporary"],
              "filetype": "video", "rights_mode": "movement"},
    },
    "steps": [
        ("M", "commons", "Loie Fuller", 3), ("M", "commons", "serpentine dance", 3), ("M", "commons", "Edison dance 1894", 3),
        ("M", "commons", "Lumière danse", 3), ("M", "commons", "skirt dance", 2), ("M", "commons", "ballet 1900 film", 2),
        ("N", "commons", "traditional dance", 3), ("N", "commons", "procession", 2), ("N", "commons", "people walking", 2),
        ("N", "commons", "parade", 2), ("N", "commons", "folk dance", 2), ("N", "commons", "parkour", 1),
        ("O", "commons", "contemporary dance performance", 3), ("O", "commons", "butoh", 2), ("O", "commons", "theatre performance", 2),
    ],
}
PLANS["ASC-BAT-00002"] = {
    "max_lookups_per_query": 30, "max_3d_bytes": 1,
    "categories": {
        "S1": {"label": "Acoustic invitations (bells, chimes, calls)", "target": 10, "family": "threshold_invitation",
               "must_mention": ["bell", "chime", "gong", "whistle", "call", "horn", "signal"], "filetype": "audio",
               "rights_mode": "sound"},
        "S2": {"label": "Body–element interaction (footsteps, doors, curtains, chairs)", "target": 10,
               "family": "boundary_permeability",
               "must_mention": ["footstep", "steps", "walking", "door", "curtain", "chair", "creak", "fabric", "floor"],
               "filetype": "audio", "rights_mode": "sound"},
        "S3": {"label": "Spatial conditions (reverberation, rooms, ambiences)", "target": 10, "family": "unclassified",
               "must_mention": ["reverb", "echo", "ambien", "room", "hall", "church", "cathedral", "tunnel", "impulse",
                                "atmosphere", "station", "interior"], "filetype": "audio", "rights_mode": "sound"},
    },
    "steps": [
        ("S1", "commons", "church bell", 3), ("S1", "commons", "bell ringing", 2), ("S1", "commons", "wind chime", 2),
        ("S1", "commons", "gong", 2), ("S1", "commons", "whistle signal", 1), ("S1", "commons", "ship horn", 1),
        ("S2", "commons", "footsteps", 3), ("S2", "commons", "door creak", 2), ("S2", "commons", "door closing", 2),
        ("S2", "commons", "walking on floor", 2), ("S2", "commons", "chair", 1), ("S2", "commons", "curtain", 1),
        ("S3", "commons", "reverberation", 2), ("S3", "commons", "cathedral ambience", 2), ("S3", "commons", "room tone", 2),
        ("S3", "commons", "impulse response", 2), ("S3", "commons", "railway station ambience", 1),
        ("S3", "commons", "tunnel echo", 1),
    ],
}


def main(argv=None) -> int:
    batch_id = (argv or sys.argv[1:] or [""])[0]
    plan = PLANS.get(batch_id)
    if not plan:
        print(f"No discovery plan for {batch_id}.")
        return 1
    rows = Discovery(batch_id, plan).run()
    print(f"\n{len(rows)} candidates written to data/catalogue/batches/{batch_id}/discovery/discovery_manifest.csv")
    return 0


if __name__ == "__main__":
    sys.exit(main())
