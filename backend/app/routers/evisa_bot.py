"""
e-Visa Bot router — Module B: autonomous headless-browser worker console.
Scripted deterministic steps mirror ``apiGateway`` (launch → advance →
officer approval → status polling → approved PDF delivery). The real
Playwright worker plugs in behind these endpoints.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import Permission, CurrentUser, get_current_user, require_permission
from app.models.schemas import EVisaLaunchRequest
from app.services.agency_ops import append_audit, new_id
from app.services.events import broadcast
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/evisa-bot", tags=["evisa-bot"])

STEP_SCRIPT = [
    ("Opening government portal", "Navigating to the official e-Visa/ETA application portal."),
    ("Auto-filling form", "Mapping verified applicant data into every mandatory field."),
    ("Uploading passport", "Auto-cropped passport bio page uploaded and OCR-verified."),
    ("Uploading photo", "Biometric photo background-normalized and uploaded."),
    ("Declaration review", "Eligibility answers and declarations checked for consistency."),
    ("Awaiting officer approval", "Payment/submission gate reached — pausing for 1-click officer approval."),
]


def _session_or_404(store, session_id: str) -> dict:
    session = store.get_agency("evisa_sessions", session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown session '{session_id}'")
    return session


@router.get("/sessions")
def list_sessions(user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    return get_store().list_agency("evisa_sessions")


@router.post("/sessions", status_code=status.HTTP_201_CREATED)
def launch_session(
    payload: EVisaLaunchRequest,
    user: CurrentUser = Depends(require_permission(Permission.run_evisa_bot)),
) -> dict:
    store = get_store()
    country = store.get_country(payload.iso2)
    session = {
        "id": new_id("bot"),
        "iso2": payload.iso2.upper(),
        "countryName": country["name"] if country else payload.iso2.upper(),
        "applicantName": payload.applicant_name,
        "applicationId": payload.application_id,
        "status": "running",
        "steps": [
            {
                "at": now_iso(),
                "label": "Session launched",
                "detail": "Headless browser worker started (secure sandbox).",
            }
        ],
        "createdAt": now_iso(),
        "viewportCaption": "Secure browser session starting…",
    }
    stored = store.insert_agency("evisa_sessions", session)
    append_audit(store, user.email or user.id, "evisa.launch", f"e-Visa Bot launched for {payload.applicant_name} -> {payload.iso2.upper()}")
    broadcast("evisa_session_created", {"session": stored})
    return stored


@router.post("/sessions/{session_id}/advance")
def advance_session(
    session_id: str,
    user: CurrentUser = Depends(require_permission(Permission.run_evisa_bot)),
) -> dict:
    store = get_store()
    session = _session_or_404(store, session_id)
    if session["status"] != "running":
        return session
    step_index = len(session["steps"]) - 1
    if step_index >= len(STEP_SCRIPT):
        return store.update_agency("evisa_sessions", session_id, status="awaiting_approval")
    label, detail = STEP_SCRIPT[step_index]
    session["steps"] = [*session["steps"], {"at": now_iso(), "label": label, "detail": detail}]
    done = len(session["steps"]) - 1 >= len(STEP_SCRIPT)
    updated = store.update_agency(
        "evisa_sessions",
        session_id,
        steps=session["steps"],
        status="awaiting_approval" if done else "running",
        viewportCaption=label,
    )
    broadcast("evisa_session_updated", {"session": updated})
    return updated


@router.post("/sessions/{session_id}/approve")
def approve_session(
    session_id: str,
    user: CurrentUser = Depends(require_permission(Permission.run_evisa_bot)),
) -> dict:
    store = get_store()
    session = _session_or_404(store, session_id)
    if session["status"] != "awaiting_approval":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Session is '{session['status']}' — only awaiting_approval sessions can be approved",
        )
    session["steps"] = [
        *session["steps"],
        {
            "at": now_iso(),
            "label": "Officer approved & submitted",
            "detail": "Payment completed and application submitted to the government portal.",
        },
    ]
    updated = store.update_agency(
        "evisa_sessions",
        session_id,
        steps=session["steps"],
        status="polling",
        viewportCaption="Confirmation page — application submitted",
    )
    append_audit(store, user.email or user.id, "evisa.approve", f"Officer approved e-Visa session {session_id}")
    broadcast("evisa_session_updated", {"session": updated})
    return updated


@router.post("/sessions/{session_id}/poll")
def poll_session(
    session_id: str,
    user: CurrentUser = Depends(require_permission(Permission.run_evisa_bot)),
) -> dict:
    store = get_store()
    session = _session_or_404(store, session_id)
    if session["status"] != "polling":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Session is '{session['status']}' — nothing to poll",
        )
    session["steps"] = [
        *session["steps"],
        {"at": now_iso(), "label": "Status polled: APPROVED", "detail": "Government portal confirms approval."},
        {
            "at": now_iso(),
            "label": "e-Visa PDF delivered",
            "detail": "Approved e-Visa PDF delivered to the client account and WhatsApp.",
        },
    ]
    updated = store.update_agency(
        "evisa_sessions",
        session_id,
        steps=session["steps"],
        status="delivered",
        viewportCaption="Status: APPROVED — PDF delivered",
    )
    if session.get("applicationId"):
        store.insert_fulfillment(
            {
                "id": f"ast-{session_id}",
                "applicationId": session["applicationId"],
                "kind": "evisa_pdf",
                "title": "Approved e-Visa (PDF)",
                "voucherRef": f"evisa-{session_id}",
                "previewUrl": "",
                "issuedAt": now_iso(),
            }
        )
    append_audit(store, user.email or user.id, "evisa.delivered", f"e-Visa PDF delivered for {session['applicantName']} ({session['iso2']})")
    broadcast("evisa_session_updated", {"session": updated})
    return updated
