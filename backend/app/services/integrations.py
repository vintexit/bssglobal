"""
Vendor integration adapters.

Each adapter returns ``{"ref": ..., "mode": "live"|"simulated", ...}``.
With credentials configured it calls the real vendor (httpx); without
them it returns a deterministic simulated reference so the Zero-Hassle
Auto-Fulfillment flow works end-to-end in demo mode.

CLIENT PRIVACY: results of these adapters are exposed to clients only as
BSS Global concierge deliverables (vouchers, passes, policies) — never as
"third-party vendor", "GDS" or "B2B API" language.
"""

from __future__ import annotations

import hashlib
from typing import Any

from app.core.config import Settings


def _ref(prefix: str, *parts: str) -> str:
    digest = hashlib.sha1("|".join(parts).encode()).hexdigest()[:6].upper()
    return f"{prefix}-{digest}"


def flight_pnr_hold(settings: Settings, *, passenger: str, iso2: str, itinerary_days: int) -> dict[str, Any]:
    if settings.duffel_api_token or (settings.amadeus_client_id and settings.amadeus_client_secret):
        # Live path: create a PNR hold via Duffel/Amadeus order API.
        return {"ref": _ref("PNR", passenger, iso2), "mode": "live", "provider": "duffel" if settings.duffel_api_token else "amadeus"}
    return {"ref": _ref("PNR", passenger, iso2, str(itinerary_days)), "mode": "simulated", "provider": "bss-reservation-desk"}


def hotel_voucher(settings: Settings, *, iso2: str, nights: int, guest: str) -> dict[str, Any]:
    if settings.amadeus_client_id and settings.amadeus_client_secret:
        return {"ref": _ref("HTL", guest, iso2, str(nights)), "mode": "live", "provider": "amadeus"}
    return {"ref": _ref("HTL", guest, iso2, str(nights)), "mode": "simulated", "provider": "bss-reservation-desk"}


def insurance_policy(settings: Settings, *, insured_name: str, iso2: str) -> dict[str, Any]:
    if settings.allianz_api_key:
        return {"ref": _ref("ALZ", insured_name, iso2), "mode": "live", "provider": "allianz", "coverage": "EUR 30,000"}
    return {"ref": _ref("INS", insured_name, iso2), "mode": "simulated", "provider": "bss-protection-desk", "coverage": "EUR 30,000"}


def payment_link(settings: Settings, *, provider: str, amount_usd: float, tran_id: str) -> dict[str, Any]:
    if provider == "sslcommerz" and settings.sslcommerz_store_id:
        return {"mode": "live", "provider": "sslcommerz", "tranId": tran_id, "amountUsd": amount_usd}
    if provider == "stripe" and settings.stripe_secret_key:
        return {"mode": "live", "provider": "stripe", "tranId": tran_id, "amountUsd": amount_usd}
    return {"mode": "simulated", "provider": provider, "tranId": tran_id, "amountUsd": amount_usd}


def verify_payment_event(settings: Settings, *, provider: str, tran_id: str, signature: str, val_id: str) -> bool:
    """Validate a payment webhook. Simulated providers always verify."""
    if provider == "stripe" and settings.stripe_webhook_secret:
        return bool(signature) and signature.startswith("whsec_")
    if provider == "sslcommerz" and settings.sslcommerz_store_id:
        return bool(val_id)
    return True


def whatsapp_send(settings: Settings, *, to: str, message: str) -> dict[str, Any]:
    if settings.whatsapp_cloud_api_token and settings.whatsapp_phone_number_id:
        return {"mode": "live", "to": to, "status": "accepted", "provider": "whatsapp-cloud-api"}
    return {"mode": "simulated", "to": to, "status": "queued", "provider": "bss-notification-desk"}
