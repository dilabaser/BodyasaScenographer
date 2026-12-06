"""
commons.py — Wikimedia Commons adapter for the batch runner.

Responsibilities (no downloading here; the runner downloads):
  - build the API request for one file (videoinfo + categories)
  - parse the response into a small, explicit structure
  - verify licence and media facts BEFORE any media request
  - describe the source fields for the catalogue, including the original/transcode relationship
"""

from __future__ import annotations

import html
import re
import urllib.parse

API = "https://commons.wikimedia.org/w/api.php"
MEDIA_HOST = "upload.wikimedia.org"
ALLOWED_LICENCES = {"Public domain", "CC0"}
ALLOWED_LICENCE_PATTERN = re.compile(r"^CC BY(-SA)? \d")
PROBLEM_CATEGORY_WORDS = ("Deletion requests", "Copyright violations",
                          "Possible copyright violations", "Copyvio")


def clean(text: str) -> str:
    """Strip HTML tags and entities from Commons metadata values."""
    return html.unescape(re.sub(r"<[^>]+>", "", text or "")).strip()


def strip_query(url: str) -> str:
    parts = urllib.parse.urlsplit(url)
    return urllib.parse.urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))


def dedup_key(file_title: str) -> str:
    """Canonical identity of a Commons file: 'commons:<File name with underscores>'."""
    name = file_title.split(":", 1)[1] if file_title.startswith("File:") else file_title
    return "commons:" + name.replace(" ", "_")


def metadata_url(file_title: str) -> str:
    params = {
        "action": "query", "format": "json", "formatversion": "2", "titles": file_title,
        "prop": "videoinfo|categories|info", "inprop": "url", "cllimit": "max",
        "viprop": "url|size|mime|mediatype|derivatives|extmetadata|sha1|timestamp",
    }
    return API + "?" + urllib.parse.urlencode(params)


def parse(api_json: dict) -> dict:
    page = api_json["query"]["pages"][0]
    if page.get("missing") or "videoinfo" not in page:
        raise ValueError(f"Commons file not found: {page.get('title')}")
    info = page["videoinfo"][0]
    meta = {key: value.get("value", "") for key, value in info.get("extmetadata", {}).items()}
    return {
        "title": page["title"],
        "page_url": page.get("fullurl") or info.get("descriptionurl", ""),
        "categories": [c["title"] for c in page.get("categories", [])],
        "original_url": strip_query(info["url"]),
        "original_size": info.get("size"), "original_width": info.get("width"),
        "original_height": info.get("height"), "original_duration_s": info.get("duration"),
        "original_mime": info.get("mime"), "original_sha1": info.get("sha1"),
        "upload_timestamp": info.get("timestamp"), "mediatype": info.get("mediatype"),
        "derivatives": info.get("derivatives", []),
        "licence_short": clean(meta.get("LicenseShortName", "")),
        "licence_code": clean(meta.get("License", "")),
        "licence_url": clean(meta.get("LicenseUrl", "")),
        "usage_terms": clean(meta.get("UsageTerms", "")),
        "copyrighted": clean(meta.get("Copyrighted", "")),
        "attribution_required": clean(meta.get("AttributionRequired", "")),
        "artist": clean(meta.get("Artist", "")), "credit": clean(meta.get("Credit", "")),
        "date": clean(meta.get("DateTimeOriginal", "")),
        "description": clean(meta.get("ImageDescription", "")),
    }


def verify(info: dict, variant: str) -> tuple[list[tuple[str, bool, str]], dict | None]:
    """All checks must pass before any media is requested. Returns (checks, chosen derivative)."""
    derivative = next((d for d in info["derivatives"] if d.get("transcodekey") == variant), None)
    licence = info["licence_short"]
    licence_ok = licence in ALLOWED_LICENCES or bool(ALLOWED_LICENCE_PATTERN.match(licence))
    bad_categories = [c for c in info["categories"] if any(w in c for w in PROBLEM_CATEGORY_WORDS)]

    def on_media_host(url: str) -> bool:
        parts = urllib.parse.urlsplit(url or "")
        return parts.scheme == "https" and parts.netloc == MEDIA_HOST

    checks = [
        ("licence on allow-list", licence_ok, licence or "(none)"),
        ("not marked copyrighted, or open CC licence",
         info["copyrighted"].lower() == "false" or licence.startswith("CC"), info["copyrighted"] or "(none)"),
        ("not in deletion/copyright-problem categories", not bad_categories, ", ".join(bad_categories) or "none"),
        ("media type is VIDEO", info["mediatype"] == "VIDEO", str(info["mediatype"])),
        (f"transcode '{variant}' available", derivative is not None,
         derivative["src"] if derivative else "missing"),
        ("original URL https on upload.wikimedia.org", on_media_host(info["original_url"]), info["original_url"]),
        ("transcode URL https on upload.wikimedia.org",
         bool(derivative) and on_media_host(derivative["src"]), derivative["src"] if derivative else "-"),
    ]
    return checks, derivative


def source_fields(info: dict, derivative: dict) -> dict:
    """Catalogue fields describing the film (one source, whatever the file version)."""
    name = info["title"].split(":", 1)[1]
    licence_url = info["licence_url"] or "https://creativecommons.org/publicdomain/mark/1.0/"
    return {
        "title": name.rsplit(".", 1)[0],
        "creator": info["artist"] or "unknown",
        "date_created": info["date"],
        "description": (f"Silent film. Commons description: \"{info['description']}\". "
                        f"Original upload {info['original_width']}x{info['original_height']} "
                        f"{info['original_mime']}, {info['original_duration_s']:.1f} s."),
        "source_name": "Wikimedia Commons",
        "source_url": info["page_url"],
        "external_ids": f"commons_file:{name.replace(' ', '_')}|commons_original_sha1:{info['original_sha1']}",
        "licence": "public-domain" if info["licence_short"] == "Public domain" else info["licence_short"],
        "licence_url": licence_url,
        "licence_basis": (f"Commons extmetadata: LicenseShortName={info['licence_short']}; "
                          f"License={info['licence_code']}; Copyrighted={info['copyrighted']}; "
                          f"AttributionRequired={info['attribution_required']}"),
        "attribution": (f"{name.rsplit('.', 1)[0]}, {info['artist']} ({info['date']}). "
                        f"Source credited on Commons: {info['credit']}. Wikimedia Commons, "
                        f"{info['licence_short']}. {info['page_url']}"),
        "access_copy_note": (f"Wikimedia Commons transcode '{derivative['transcodekey']}' "
                             f"({derivative.get('width')}x{derivative.get('height')}) of the original upload "
                             f"{info['original_url']} ({info['original_size']} bytes, "
                             f"{info['original_width']}x{info['original_height']}, Commons SHA-1 "
                             f"{info['original_sha1']}, uploaded {info['upload_timestamp']})."),
    }
