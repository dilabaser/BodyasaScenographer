"""
batch_definitions.py — approved batch definitions. A batch can only run if it is defined here.

COS-BAT-00001 was approved by the designer (2026-11-23): one source (Danse serpentine, Lumiere 1897,
Wikimedia Commons, 480p access copy) plus one deliberately repeated row to test duplicate detection.
"""

DANSE_SERPENTINE = "File:Danse serpentine (Lumière, 1897).webm"

BATCHES = {
    "COS-BAT-00001": {
        "catalogue": "choreography_of_space",
        "prefix": "COS",
        "modality": "film",
        "subtype": "archival_film",
        "adapter": "commons",
        "source_name": "Wikimedia Commons",
        "query": DANSE_SERPENTINE,
        "purpose": "Micro-batch pipeline test (QC-0): one new source + one deliberate duplicate row.",
        "target_count": 1,
        "approved_by": "project designer",
        "collection_session": "pilot_01",
        "collector": "project designer (batch run by Claude Code)",
        "rows": [
            {"purpose": "new source", "query_title": DANSE_SERPENTINE, "media_variant": "480p.vp9.webm",
             "family_guess": "boundary_permeability",
             "relevance_note": "Fabric extended by the dancer as a moving, concealing-revealing surface.",
             "reviewer": "project designer", "decision": "accept", "candidate_id": "COS-CND-00001",
             "inclusion_rationale": ("Archival dance film selected by the designer for Pilot 01 "
                                     "(COS-CND-00001): body producing a moving fabric surface."),
             # Reference values for a MANUAL browser download (designer decision 2026-11-23, after
             # HTTP 429 on automated download). Taken from the HTTP HEAD response of the 480p
             # transcode URL at 2026-11-23T18:22:20Z (headers only; no media was downloaded).
             "manual_import": {
                 "expected_filename": "Danse_serpentine_(Lumière,_1897).webm.480p.vp9.webm",
                 "expected_bytes": 5300127,
                 "provider_sha1_base36": "k3fm1wli8zdf8gpmszaszqp952nf2fs",
                 "reference_source": ("HTTP HEAD upload.wikimedia.org 2026-11-23T18:22:20Z: content-length, "
                                      "x-object-meta-sha1base36, last-modified Sat, 29 Mar 2025 14:28:36 GMT"),
             }},
            {"purpose": "deliberate duplicate (test)", "query_title": DANSE_SERPENTINE,
             "media_variant": "480p.vp9.webm", "family_guess": "boundary_permeability",
             "relevance_note": "Repeated on purpose to test duplicate detection.",
             "reviewer": "project designer", "decision": "accept", "candidate_id": "COS-CND-00001",
             "inclusion_rationale": "Duplicate test row."},
        ],
        # Designer interpretations PROPOSED by Claude Code; stored as interpreted values with
        # verification_status 'proposed' until the designer confirms them.
        "proposed_interpretations": [
            ("mechanism_family", "boundary_permeability",
             "PROPOSED for designer review, not verified: the dancer's extended fabric acts as a moving, "
             "concealing and revealing boundary (no architectural element assumed)."),
            ("element_type", "veil",
             "PROPOSED for designer review, not verified: costume fabric reads as a light veil; "
             "to be confirmed by watching the film."),
        ],
    },
}
