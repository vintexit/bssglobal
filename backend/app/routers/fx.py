"""Live FX rates so every price can be shown in the visitor's own currency.

Rates come from a keyless public source and are cached for six hours. If the
source is unreachable we return the last good snapshot, and the client falls
back to USD rather than inventing a rate.
"""

from __future__ import annotations

import time

import httpx
from fastapi import APIRouter

router = APIRouter(prefix="/fx", tags=["fx"])

SOURCE = "https://open.er-api.com/v6/latest/USD"
CACHE_SECONDS = 6 * 60 * 60

_cache: dict = {"at": 0.0, "payload": None}


@router.get("/rates")
def rates() -> dict:
    """USD-based rates plus the time they were fetched."""
    now = time.time()
    if _cache["payload"] and now - _cache["at"] < CACHE_SECONDS:
        return _cache["payload"]

    try:
        res = httpx.get(SOURCE, timeout=12.0)
        res.raise_for_status()
        body = res.json()
        table = body.get("rates") or {}
        payload = {
            "base": "USD",
            "rates": table,
            "fetchedAt": body.get("time_last_update_utc") or "",
            "source": "open.er-api.com",
            "ok": bool(table),
        }
        if table:
            _cache.update({"at": now, "payload": payload})
        return payload
    except Exception:
        if _cache["payload"]:
            return _cache["payload"] | {"stale": True}
        return {"base": "USD", "rates": {}, "ok": False, "source": "open.er-api.com"}
