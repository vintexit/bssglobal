"""
Webhooks router — SSLCommerz/Stripe payment verification and the
WhatsApp Cloud API notification dispatcher.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.config import get_settings
from app.core.security import CurrentUser, get_current_user
from app.models.schemas import PaymentWebhookEvent, WhatsAppNotifyRequest
from app.services import integrations
from app.services.events import broadcast
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


# ── Payments (SSLCommerz / Stripe) ─────────────────────────────


@router.post("/payments")
def payment_webhook(payload: PaymentWebhookEvent) -> dict:
    """
    Provider callback (no bearer auth — authenticity comes from the
    provider signature/val_id check). Marks the matching order paid.
    """
    settings = get_settings()
    store = get_store()
    ok = integrations.verify_payment_event(
        settings,
        provider=payload.provider,
        tran_id=payload.tran_id,
        signature=payload.signature,
        val_id=payload.val_id,
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Payment verification failed")

    record = store.record_payment(
        {
            "tranId": payload.tran_id,
            "provider": payload.provider,
            "status": payload.status,
            "amountUsd": payload.amount_usd,
            "verifiedAt": now_iso(),
        }
    )
    app = store.get_application(payload.tran_id)
    if app is not None and payload.status.lower() in ("success", "paid", "complete", "completed"):
        app = store.update_application(payload.tran_id, paymentStatus="paid")
        broadcast("payment_confirmed", {"application": app})
    return {"received": True, "verified": True, "payment": record}


# ── WhatsApp Cloud API ─────────────────────────────────────────


@router.get("/whatsapp/verify")
def whatsapp_verify(
    challenge: str = Query(..., alias="hub.challenge"),
    mode: str = Query("subscribe", alias="hub.mode"),
    verify_token: str = Query("", alias="hub.verify_token"),
) -> dict:
    """Cloud API webhook verification handshake."""
    settings = get_settings()
    if mode == "subscribe" and verify_token == settings.whatsapp_verify_token:
        return {"hub.challenge": challenge}
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Verify token mismatch")


@router.post("/whatsapp/incoming")
def whatsapp_incoming(payload: dict) -> dict:
    """Inbound Cloud API message envelope — recorded for the concierge desk."""
    store = get_store()
    record = store.record_whatsapp({"direction": "inbound", "payload": payload, "receivedAt": now_iso()})
    broadcast("whatsapp_incoming", {"message": record})
    return {"received": True}


@router.post("/whatsapp/notify")
def whatsapp_notify(
    payload: WhatsAppNotifyRequest,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    """Notification dispatcher — sends client updates via WhatsApp Cloud API."""
    settings = get_settings()
    store = get_store()
    result = integrations.whatsapp_send(settings, to=payload.to, message=payload.message)
    record = store.record_whatsapp(
        {
            "direction": "outbound",
            "to": payload.to,
            "message": payload.message,
            "template": payload.template,
            "result": result,
            "sentBy": user.id,
            "sentAt": now_iso(),
        }
    )
    broadcast("whatsapp_outgoing", {"message": record})
    return {"sent": True, "delivery": result, "message": record}
