"""
BSS Global — FastAPI Backend Orchestrator.

Run locally (demo mode, in-memory store):
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

Set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY to switch persistence to
Supabase; all other vendor secrets activate their live integrations.
"""

__all__ = ["app"]  # noqa: F401 — imported from app.main
