"""
Realtime fan-out.

When Supabase is configured, events are inserted into the
``realtime_events`` table so the frontend's Supabase Realtime
subscription (`table:realtime_events`) receives them. Without Supabase
the broadcast is a no-op — the frontend's own optimistic store keeps the
demo experience fully interactive.
"""

from __future__ import annotations

import logging

from app.core.config import get_settings
from app.services.store import get_store, now_iso

logger = logging.getLogger("bss.events")


def broadcast(event_type: str, payload: dict) -> None:
    settings = get_settings()
    if not (settings.supabase_url and settings.supabase_service_role_key):
        return
    try:
        store = get_store()
        client = getattr(store, "_sb", None)
        if client is None:
            return
        client.table("realtime_events").insert(
            {"event_type": event_type, "payload": payload, "created_at": now_iso()}
        ).execute()
    except Exception as exc:  # pragma: no cover — best-effort fan-out
        logger.warning("realtime broadcast failed for %s: %s", event_type, exc)
