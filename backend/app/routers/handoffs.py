"""
Handoffs router — department-scoped AI→Human escalation queue with the
"resolve & hand back to AI" action.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import Permission, CurrentUser, get_current_user, require_permission
from app.models.schemas import HandoffCreate, HandoffResolveRequest, HandoffTicket
from app.services.events import broadcast
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/handoffs", tags=["handoffs"])

RESOLVE_NOTE = "Resolved by staff — handed back to AI."


@router.get("", response_model=list[HandoffTicket])
def list_handoffs(user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    store = get_store()
    if user.has_permission(Permission.view_all_handoffs):
        return store.list_handoffs()
    if not user.has_permission(Permission.view_department_handoffs):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="RBAC denied: role lacks permission 'view_department_handoffs'",
        )
    return store.list_handoffs(department=user.department)


@router.post("", response_model=HandoffTicket, status_code=status.HTTP_201_CREATED)
def create_handoff(payload: HandoffCreate, user: CurrentUser = Depends(get_current_user)) -> dict:
    store = get_store()
    now = now_iso()
    record = {
        "id": f"tkt-{now.replace(':', '').replace('-', '').replace('+', 'p')[-10:]}",
        "callLogId": payload.call_log_id,
        "applicationId": payload.application_id,
        "department": payload.department or user.department,
        "assignedUserId": payload.assigned_user_id,
        "summary": payload.summary,
        "notes": [],
        "status": "open",
        "escalated": payload.escalated,
        "createdAt": now,
        "updatedAt": now,
    }
    stored = store.insert_handoff(record)
    broadcast("handoff_created", {"ticket": stored})
    return stored


@router.get("/{ticket_id}", response_model=HandoffTicket)
def get_handoff(ticket_id: str, user: CurrentUser = Depends(get_current_user)) -> dict:
    store = get_store()
    ticket = store.get_handoff(ticket_id)
    if ticket is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown ticket '{ticket_id}'")
    if not user.has_permission(Permission.view_all_handoffs) and ticket["department"] != user.department:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="RBAC denied: ticket is outside your department",
        )
    return ticket


@router.post("/{ticket_id}/resolve", response_model=HandoffTicket)
def resolve_handoff(
    ticket_id: str,
    payload: HandoffResolveRequest,
    user: CurrentUser = Depends(require_permission(Permission.resolve_handoff)),
) -> dict:
    store = get_store()
    ticket = store.get_handoff(ticket_id)
    if ticket is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown ticket '{ticket_id}'")
    if not user.has_permission(Permission.view_all_handoffs) and ticket["department"] != user.department:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="RBAC denied: ticket is outside your department",
        )
    note = payload.note.strip() or RESOLVE_NOTE
    notes = list(ticket["notes"]) + [f"{user.id}: {note}"]
    updated = store.update_handoff(ticket_id, status="resolved", notes=notes)
    broadcast("handoff_resolved", {"ticket": updated})
    return updated
