"""
schema.py — single code definition of the catalogue tables
"""

SCHEMA_VERSION = "4"
TARGET_SOURCES_PER_CATALOGUE = 500

CATALOGUES = {
    "AOS": "anatomy_of_space",
    "COS": "choreography_of_space",
    "ASC": "acoustic_spatial_cues",
}

# ---------------------------------------------------------------- columns per table
TABLES = {
    # Level 1 — unique original source records
    "sources": [
        "item_id", "catalogue", "modality", "subtype", "title", "creator", "date_created",
        "description", "location", "source_origin", "raw_retained", "research_role",
        "source_name", "source_url", "external_ids", "dedup_key",
        "retrieval_method", "retrieval_query", "retrieval_date", "batch_id", "setup_ref",
        "primary_mechanism_family", "licence", "licence_url", "licence_class",
        "licence_basis", "licence_evidence_path", "attribution", "consent_ref",
        "primary_file_id", "file_count", "collection_session", "collector",
        "inclusion_rationale", "review_status", "schema_version",
    ],
    # Level 2 — media files belonging to a source
    "source_files": [
        "file_id", "item_id", "file_role", "original_filename", "stored_filename",
        "rename_reason", "raw_path", "file_format", "mime_type", "sha256", "file_size_bytes",
        "source_file_url", "retrieval_date", "process_id", "notes",
    ],
    "processes": [
        "process_id", "process_type", "tool", "tool_version", "checkpoint", "checkpoint_sha256",
        "parameters", "random_seed", "input_ids", "batch_id", "run_date", "device", "operator",
        "notes",
    ],
    # Values: measured, model-inferred
    "properties": [
        "property_id", "item_id", "file_id", "property_kind", "facet", "name", "value", "unit",
        "region", "coordinate_space", "measurement_basis", "coverage", "uncertainty_flag",
        "process_id", "confidence", "verification_status", "corrected_value", "author",
        "rationale", "date",
    ],
    # Levels 3–5 — segments, ML output files, generated outputs
    "derived": [
        "item_id", "catalogue", "output_class", "derived_type", "parent_ids", "process_id",
        "modality_in", "modality_out", "region", "stored_filename", "path", "file_format",
        "sha256", "is_searchable", "is_fragment", "generated_by_project", "review_status",
        "licence_inherited",
    ],
    "candidates": [
        "candidate_id", "catalogue", "pilot_slot", "batch_id", "title", "source_url",
        "external_ids", "dedup_key", "licence_seen", "decision", "decision_note", "date",
        "reviewer", "registered_item_id",
    ],
    "review_log": [
        "review_id", "target_id", "action", "previous_value", "new_value", "reason",
        "reviewer", "date",
    ],
    "batches": [
        "batch_id", "catalogue", "source_name", "query", "purpose", "target_count",
        "manifest_path", "created", "approved_by", "status", "notes",
    ],
}

# Columns that must never be empty
REQUIRED = {
    "sources": [
        "item_id", "catalogue", "modality", "subtype", "title", "creator", "source_origin",
        "raw_retained", "research_role", "source_name", "source_url", "dedup_key",
        "retrieval_method", "retrieval_date", "primary_mechanism_family", "licence",
        "licence_url", "licence_class", "licence_basis", "attribution", "file_count",
        "collection_session", "collector", "inclusion_rationale", "review_status",
        "schema_version",
    ],
    "source_files": [
        "file_id", "item_id", "file_role", "original_filename", "stored_filename", "raw_path",
        "file_format", "sha256", "file_size_bytes", "retrieval_date", "process_id",
    ],
    "processes": ["process_id", "process_type", "tool", "tool_version", "parameters",
                  "input_ids", "run_date", "operator"],
    "properties": ["property_id", "item_id", "property_kind", "facet", "name", "value", "date"],
    "derived": ["item_id", "catalogue", "output_class", "derived_type", "parent_ids",
                "process_id", "generated_by_project", "review_status"],
    "candidates": ["candidate_id", "catalogue", "title", "decision", "date"],
    "review_log": ["review_id", "target_id", "action", "reviewer", "date"],
    "batches": ["batch_id", "catalogue", "source_name", "purpose", "created", "status"],
}

ENUMS = {
    ("sources", "catalogue"): set(CATALOGUES.values()),
    ("sources", "source_origin"): {"external", "own_recording", "own_original_work", "live_capture"},
    ("sources", "raw_retained"): {"true", "false"},
    ("sources", "research_role"): {"core", "contextual"},
    ("sources", "licence_class"): {"open", "restricted", "reference_only"},
    ("sources", "primary_mechanism_family"): {
        "boundary_permeability", "obstacle_negotiation", "threshold_invitation", "none",
        "unclassified"},
    ("sources", "review_status"): {"pending", "accepted", "rejected", "withdrawn"},
    ("source_files", "file_role"): {
        "primary", "additional_view", "verso", "detail", "alternate_format", "audio", "video",
        "access_copy"},  
    ("processes", "process_type"): {
        "acquisition", "measurement", "ml_inference", "translation", "manual_translation",
        "manual_edit", "physical_measurement", "schema_migration", "review"},
    ("properties", "property_kind"): {"measured", "model_inferred", "interpreted"},
    ("properties", "facet"): {
        "element_type", "spatial_property", "bodily_action", "acoustic_invitation",
        "mechanism_family", "general_architecture", "quantity"},
    ("properties", "verification_status"): {
        "unverified", "accepted", "corrected", "rejected",      
        "proposed", "confirmed"},                                
    ("derived", "output_class"): {"segment", "ml_output", "generated"},
    ("candidates", "decision"): {
        "candidate", "selected", "selected_in_principle", "contextual", "planned",
        "rejected", "acquired"},
    ("review_log", "action"): {"accept", "reject", "correct", "confirm", "approve", "supersede", "withdraw"},
    ("batches", "status"): {"proposed", "approved", "running", "paused", "completed", "abandoned"},
}

# ID patterns
_CAT = "(AOS|COS|ASC)"
ID_PATTERNS = {
    ("sources", "item_id"): rf"^{_CAT}-(SRC|SES)-\d{{5}}$",
    ("source_files", "file_id"): rf"^{_CAT}-FIL-\d{{5}}$",
    ("processes", "process_id"): rf"^({_CAT}|X)-PRC-\d{{5}}$",
    ("properties", "property_id"): rf"^{_CAT}-PRP-\d{{5}}$",
    ("derived", "item_id"): rf"^({_CAT}|X)-DER-\d{{5}}$",
    ("candidates", "candidate_id"): rf"^{_CAT}-CND-\d{{5}}$",
    ("review_log", "review_id"): rf"^({_CAT}|X)-REV-\d{{5}}$",
    ("batches", "batch_id"): rf"^{_CAT}-BAT-\d{{5}}$",
}

# batch manifests
MANIFEST_FIELDS = [
    "row", "purpose", "dedup_key", "external_ids", "query_title", "source_url", "media_variant",
    "media_url", "licence_seen", "licence_evidence", "relevance_note", "family_guess", "reviewer",
    "status", "attempts", "last_error", "bytes_expected", "bytes_received", "sha256",
    "item_id", "updated",
]
MANIFEST_STATUSES = {
    "planned", "licence_verified", "licence_failed", "reviewed_accept", "reviewed_reject",
    "downloaded", "registered", "skipped_duplicate", "failed",
}
MANIFEST_FINAL = {"registered", "skipped_duplicate", "licence_failed", "reviewed_reject", "failed"}

PRIMARY_KEYS = {
    "sources": "item_id", "source_files": "file_id", "processes": "process_id",
    "properties": "property_id", "derived": "item_id", "candidates": "candidate_id",
    "review_log": "review_id", "batches": "batch_id",
}
