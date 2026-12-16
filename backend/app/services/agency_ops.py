"""
Shared helpers for the agency operational routers (Modules A–C):
immutable audit trail appends + phone masking on list responses.
"""

from __future__ import annotations

import uuid
from typing import Any

from app.services.agency_engines import mask_phone
from app.services.store import InMemoryStore, now_iso


def new_id(prefix: str) -> str:
    """Collision-free record id (uuid — call frequency is low)."""
    return f"{prefix}-{uuid.uuid4().hex[:12]}"


def append_audit(store: InMemoryStore, actor_label: str, action: str, detail: str) -> dict:
    record = {
        "id": new_id("aud"),
        "at": now_iso(),
        "actorLabel": actor_label,
        "action": action,
        "detail": detail,
    }
    return store.insert_agency("audit_log", record)


def mask_record_phone(record: dict, is_super_admin: bool, key: str = "clientPhone") -> dict:
    row = dict(record)
    if key in row and isinstance(row[key], str):
        row[key] = mask_phone(row[key], is_super_admin)
    return row


def mask_thread_phones(thread: dict, is_super_admin: bool) -> dict:
    return mask_record_phone(thread, is_super_admin)


def audit_and_broadcast(
    store: InMemoryStore,
    *,
    actor_label: str,
    action: str,
    detail: str,
    event_type: str,
    payload: dict[str, Any],
) -> None:
    from app.services.events import broadcast  # local import mirrors router style

    append_audit(store, actor_label, action, detail)
    broadcast(event_type, payload)
