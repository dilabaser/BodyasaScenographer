"""
media_probe.py — read basic facts directly from a WebM/Matroska file header (standard library only).

WebM files are built from nested "EBML" elements (ID, size, content). This reader walks only the
header part of the file (Segment → Info and Tracks) and stops at the first block of video data
(Cluster). It returns the duration and the video's pixel width and height, measured from the file
itself rather than taken from the provider's description.
"""

from __future__ import annotations

import struct
from pathlib import Path

EBML_HEADER = 0x1A45DFA3
SEGMENT, INFO, TRACKS, TRACK_ENTRY, VIDEO = 0x18538067, 0x1549A966, 0x1654AE6B, 0xAE, 0xE0
CLUSTER, TIMECODE_SCALE, DURATION = 0x1F43B675, 0x2AD7B1, 0x4489
PIXEL_WIDTH, PIXEL_HEIGHT = 0xB0, 0xBA
DOC_TYPE = 0x4282
CONTAINERS = {EBML_HEADER, SEGMENT, INFO, TRACKS, TRACK_ENTRY, VIDEO}


def _vint(data: bytes, pos: int, keep_marker: bool) -> tuple[int, int, bool]:
    """Variable-length integer: returns (value, length, unknown_size)."""
    first = data[pos]
    length, mask = 1, 0x80
    while length <= 8 and not first & mask:
        mask >>= 1
        length += 1
    if length > 8:
        raise ValueError("invalid EBML variable-length integer")
    value = first if keep_marker else first & (mask - 1)
    for i in range(1, length):
        value = (value << 8) | data[pos + i]
    unknown = not keep_marker and value == (1 << (7 * length)) - 1
    return value, length, unknown


def probe_webm(path: Path) -> dict:
    data = path.read_bytes()
    if len(data) < 4 or int.from_bytes(data[:4], "big") != EBML_HEADER:
        raise ValueError("not an EBML/WebM file")
    found = {"timecode_scale": 1_000_000}

    def walk(start: int, end: int) -> bool:
        pos = start
        while pos < end:
            element_id, id_len, _ = _vint(data, pos, keep_marker=True)
            pos += id_len
            size, size_len, unknown = _vint(data, pos, keep_marker=False)
            pos += size_len
            body_end = end if unknown else min(pos + size, end)
            if element_id == CLUSTER:
                return True                                   # header finished
            if element_id in CONTAINERS:
                if walk(pos, body_end):
                    return True
            elif element_id == DOC_TYPE:
                found["doc_type"] = data[pos:body_end].decode("ascii", "replace")
            elif element_id == TIMECODE_SCALE:
                found["timecode_scale"] = int.from_bytes(data[pos:body_end], "big")
            elif element_id == DURATION:
                found["duration_ticks"] = struct.unpack(">f" if size == 4 else ">d", data[pos:body_end])[0]
            elif element_id == PIXEL_WIDTH and "width_px" not in found:
                found["width_px"] = int.from_bytes(data[pos:body_end], "big")
            elif element_id == PIXEL_HEIGHT and "height_px" not in found:
                found["height_px"] = int.from_bytes(data[pos:body_end], "big")
            pos = body_end
        return False

    walk(0, len(data))
    result = {key: found[key] for key in ("width_px", "height_px") if key in found}
    if "doc_type" in found:
        result["doc_type"] = found["doc_type"]
    if "duration_ticks" in found:
        result["duration_s"] = round(found["duration_ticks"] * found["timecode_scale"] / 1e9, 3)
    if not {"width_px", "height_px", "duration_s"} <= result.keys():
        raise ValueError(f"incomplete WebM header information: {sorted(result)}")
    return result
