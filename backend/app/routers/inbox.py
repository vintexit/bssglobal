"""
Inbox router — Module C: WhatsApp-style omnichannel threads. Attachment
messages sync into the applicant vault and immediately trigger AI fraud
screening (``/documents/screen`` engine parity).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import (
    CurrentUser,
    Permission,
    Role,
    get_current_user,
    require_permission,
)
from app.services.agency_engines import screen_document
from app.services.agency_ops import append_audit, mask_record_phone, new_id
from app.services.events import broadcast
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/inbox", tags=["inbox"])


@router.get("/threads")
def list_threads(
    user: CurrentUser = Depends(require_permission(Permission.view_department_handoffs)),
) -> list[dict]:
    is_super = user.role == Role.super_admin
    return [mask_record_phone(row, is_super) for row in get_store().list_agency("inbox_threads")]


@router.post("/threads/{thread_id}/messages/{message_id}/sync", status_code=status.HTTP_201_CREATED)
def sync_message_to_vault(
    thread_id: str,
    message_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    store = get_store()
    thread = store.get_agency("inbox_threads", thread_id)
    if thread is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown thread '{thread_id}'")
    message = next((m for m in thread["messages"] if m["id"] == message_id), None)
    if message is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown message '{message_id}'")
    if not message.get("attachmentKind"):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Message has no attachment to sync")
    if message.get("syncedToVault"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Attachment already synced to the vault")

    kind = message["attachmentKind"]
    meta = {"fileName": f"{kind}-whatsapp.jpg", "fileSize": 480_000, "fileType": "image/jpeg"}
    ctx = {"applicantName": thread["clientName"], "passportExpiry": "", "dateOfBirth": ""}
    screening = screen_document(kind, meta, ctx)
    doc = store.insert_agency(
        "vault_documents",
        {
            "id": new_id(f"doc-{kind}"),
            "kind": kind,
            "fileName": meta["fileName"],
            "fileSize": meta["fileSize"],
            "fileType": meta["fileType"],
            "uploadedAt": now_iso(),
            "previewDataUrl": None,
            "screening": screening,
        },
    )
    messages = [
        {**m, "syncedToVault": True} if m["id"] == message_id else m for m in thread["messages"]
    ]
    store.update_agency("inbox_threads", thread_id, messages=messages, unread=0)
    append_audit(
        store,
        user.email or user.id,
        "inbox.sync",
        f"WhatsApp attachment '{kind}' synced to vault for {thread['clientName']} -> {len(screening['flags'])} flag(s)",
    )
    broadcast("vault_document_created", {"document": doc})
    return doc
