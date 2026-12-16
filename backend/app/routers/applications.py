"""
Applications router — country visa rules, passport OCR, visa/combo order
creation with Zero-Hassle Auto-Fulfillment, and physical-office QR passes.
"""

from __future__ import annotations

import hashlib
import re
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Response, UploadFile, status

from app.core.config import get_settings
from app.core.security import Permission, CurrentUser, get_current_user, require_permission
from app.models.schemas import (
    Application,
    CheckInRequest,
    ConsultationCreate,
    Country,
    FulfillmentAsset,
    OfficeConsultation,
    OrderCreate,
)
from app.services import fee_math, integrations
from app.services.events import broadcast
from app.services.pdf import itinerary_pdf
from app.services.seed_data import OFFICE_LOCATION
from app.services.store import get_store, now_iso

router = APIRouter(prefix="/applications", tags=["applications"])

MILESTONES = [
    ("docs_verified", "Docs Verified"),
    ("travel_docs_issued", "Travel Docs Issued"),
    ("embassy_scheduled", "Embassy/VFS Scheduled"),
    ("visa_approved", "Visa Approved"),
]

OCR_DEMO = {
    "fullName": "Demo Traveler",
    "nationalityIso2": "BD",
    "dateOfBirth": "1992-04-14",
    "passportExpiry": "2030-01-01",
}

# Itinerary PDFs issued by the Zero-Hassle background task, keyed by order id.
_ITINERARY_CACHE: dict[str, bytes] = {}


# ── Country visa rules ─────────────────────────────────────────


@router.get("/countries", response_model=list[Country])
def list_countries() -> list[dict]:
    return get_store().list_countries()


@router.get("/countries/{iso2}", response_model=Country)
def get_country(iso2: str) -> dict:
    country = get_store().get_country(iso2)
    if country is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown country '{iso2}'")
    return country


# ── Passport OCR (client-side doc intake) ──────────────────────


@router.post("/passport-ocr")
async def passport_ocr(file: UploadFile = File(...)) -> dict[str, Any]:
    """
    Parse a passport scan. Filename/content heuristics extract the
    passport number; remaining fields come from the demo OCR profile
    (identical to the frontend OCR_DEMO result).
    """
    filename = file.filename or ""
    content = await file.read()
    passport_number = None
    match = re.search(r"([A-Z]{1,2}\d{6,9})", filename.upper())
    if match:
        passport_number = match.group(1)
    if passport_number is None and content:
        match = re.search(rb"([A-Z]{1,2}\d{6,9})", content[:4096].upper())
        if match:
            passport_number = match.group(1).decode()
    if passport_number is None:
        passport_number = "BD1234567"  # deterministic demo fallback
    return {
        "fullName": OCR_DEMO["fullName"],
        "passportNumber": passport_number,
        "nationalityIso2": OCR_DEMO["nationalityIso2"],
        "dateOfBirth": OCR_DEMO["dateOfBirth"],
        "passportExpiry": OCR_DEMO["passportExpiry"],
    }


# ── Orders ─────────────────────────────────────────────────────


@router.post("/orders", response_model=Application, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreate,
    background_tasks: BackgroundTasks,
    user: CurrentUser = Depends(require_permission(Permission.create_order)),
) -> dict:
    store = get_store()
    country = store.get_country(payload.target_iso2)
    if country is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown country '{payload.target_iso2}'")
    rule = next((r for r in country["visaRules"] if r["category"] == payload.category), None)
    if rule is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"'{payload.category}' is not offered for {country['name']}",
        )

    quote_args: dict[str, Any] = {
        "travelers": payload.travelers,
        "itinerary_days": payload.itinerary_days,
        "translated_doc_count": payload.translated_doc_count,
    }
    if payload.kind == "combo":
        breakdown = fee_math.compute_combo_quote(
            rule["feeUsd"],
            flight_usd=payload.flight_usd,
            hotel_nights=payload.hotel_nights,
            **quote_args,
        )
    else:
        breakdown = fee_math.compute_visa_quote(
            rule["feeUsd"],
            zero_hassle=payload.zero_hassle,
            include_legalization=payload.include_legalization,
            **quote_args,
        )

    order_id = store.next_order_id()
    now = now_iso()
    application = {
        "id": order_id,
        "kind": payload.kind,
        "clientUserId": payload.client_user_id,
        "clientName": payload.client_name,
        "targetIso2": country["iso2"],
        "targetCountryName": country["name"],
        "category": payload.category,
        "status": "docs_pending",
        "paymentStatus": "pending",
        "applicant": payload.applicant.model_dump(by_alias=True),
        "breakdown": breakdown,
        "milestones": [{"key": key, "label": label, "completedAt": None} for key, label in MILESTONES],
        "createdAt": now,
        "updatedAt": now,
    }
    stored = store.insert_application(application)
    store.record_order_revenue(breakdown["totalUsd"])

    # Staff follow-up ticket — mirrored from the frontend workflow routing.
    department = "work_permit_b2b" if payload.category == "work_employment" else "visa_ops"
    ticket = {
        "id": f"tkt-{order_id.split('-')[-1]}",
        "callLogId": None,
        "applicationId": order_id,
        "department": department,
        "assignedUserId": None,
        "summary": f"New {payload.kind} order {order_id} — {country['name']} {payload.category.replace('_', ' ')} for {payload.client_name}",
        "notes": [],
        "status": "open",
        "escalated": False,
        "createdAt": now,
        "updatedAt": now,
    }
    store.insert_handoff(ticket)

    if payload.zero_hassle or payload.kind == "combo":
        background_tasks.add_task(zero_hassle_fulfillment, order_id, payload.hotel_nights)

    broadcast("application_created", {"application": stored})
    broadcast("handoff_created", {"ticket": ticket})
    return stored


def zero_hassle_fulfillment(order_id: str, hotel_nights: int = 0) -> None:
    """
    Zero-Hassle Auto-Fulfillment: flight PNR hold, hotel voucher,
    €30,000 medical insurance, cover letter and the day-by-day
    itinerary PDF — every asset issued under BSS Global's concierge
    brand (never exposing third-party vendor names to the client).
    """
    store = get_store()
    settings = get_settings()
    app = store.get_application(order_id)
    if app is None:
        return

    traveler = app["applicant"]["fullName"]
    iso2 = app["targetIso2"]
    country_name = app["targetCountryName"]

    pnr = integrations.flight_pnr_hold(settings, passenger=traveler, iso2=iso2, itinerary_days=5)
    hotel = integrations.hotel_voucher(settings, iso2=iso2, nights=hotel_nights, guest=traveler)
    insurance = integrations.insurance_policy(settings, insured_name=traveler, iso2=iso2)
    days = [f"Day {i}: {country_name} — curated program by BSS concierge" for i in range(1, 6)]
    _ITINERARY_CACHE[order_id] = itinerary_pdf(
        application_id=order_id, traveler=traveler, country=country_name, days=days
    )

    now = now_iso()
    assets = [
        ("medical_insurance", "Travel Medical Insurance", insurance["ref"], "/concierge/insurance-card.svg"),
        ("flight_reservation", "Confirmed Flight Reservation", pnr["ref"], "/concierge/flight-ticket.svg"),
        ("hotel_voucher", "Hotel & Accommodation Plan", hotel["ref"], "/concierge/hotel-voucher.svg"),
        ("travel_itinerary", "Day-by-Day Travel Itinerary", f"BSS-ITN-{order_id.split('-')[-1]}", "/concierge/itinerary.pdf"),
        ("cover_letter", "Cover Letter (Drafted & Reviewed)", f"BSS-CL-{order_id.split('-')[-1]}", "/concierge/cover-letter.pdf"),
    ]
    for kind, title, ref, preview in assets:
        store.insert_fulfillment(
            {
                "id": f"ast-{order_id.split('-')[-1]}-{kind}",
                "applicationId": order_id,
                "kind": kind,
                "title": title,
                "voucherRef": ref,
                "previewUrl": preview,
                "issuedAt": now,
            }
        )

    # Certified translations priced on the order are issued as assets too.
    translation_line = next(
        (line for line in app["breakdown"]["lines"] if line["label"].startswith("Certified translation")), None
    )
    doc_count = 0
    if translation_line:
        match = re.search(r"\((\d+) doc", translation_line["label"])
        doc_count = int(match.group(1)) if match else 1
    for i in range(doc_count):
        store.insert_fulfillment(
            {
                "id": f"ast-{order_id.split('-')[-1]}-translation-{i + 1}",
                "applicationId": order_id,
                "kind": "certified_translation",
                "title": "Certified Translation (Notarised)",
                "voucherRef": f"BSS-TR-{order_id.split('-')[-1]}-{i + 1}",
                "previewUrl": "/concierge/translation.pdf",
                "issuedAt": now,
            }
        )

    milestones = app["milestones"]
    for milestone in milestones:
        if milestone["key"] in ("docs_verified", "travel_docs_issued") and milestone["completedAt"] is None:
            milestone["completedAt"] = now
    updated = store.update_application(order_id, milestones=milestones, status="travel_docs_issued")
    broadcast("fulfillment_completed", {"orderId": order_id, "assets": store.list_fulfillments(order_id)})
    broadcast("application_updated", {"application": updated})


@router.get("/orders", response_model=list[Application])
def list_orders(
    mine: bool = False,
    user: CurrentUser = Depends(get_current_user),
) -> list[dict]:
    store = get_store()
    client_id = user.id if (mine or user.role.value == "client") else None
    return store.list_applications(client_user_id=client_id)


@router.get("/orders/{order_id}", response_model=Application)
def get_order(order_id: str, user: CurrentUser = Depends(get_current_user)) -> dict:
    app = get_store().get_application(order_id)
    if app is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown order '{order_id}'")
    return app


@router.get("/orders/{order_id}/fulfillments", response_model=list[FulfillmentAsset])
def list_fulfillments(order_id: str, user: CurrentUser = Depends(get_current_user)) -> list[dict]:
    store = get_store()
    if store.get_application(order_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown order '{order_id}'")
    return store.list_fulfillments(order_id)


# ── Physical office consultations & QR passes ──────────────────


def _qr_svg(pass_code: str) -> str:
    """Deterministic QR-style SVG (finder patterns + hashed modules)."""
    size, module = 25, 8
    digest = hashlib.sha256(pass_code.encode()).digest()
    cells = []
    for y in range(size):
        for x in range(size):
            bit = digest[(y * size + x) % len(digest)] >> (x % 8) & 1
            finder = (x < 7 and y < 7) or (x >= size - 7 and y < 7) or (x < 7 and y >= size - 7)
            if finder:
                edge = x in (0, 6, size - 7, size - 1) or y in (0, 6, size - 7, size - 1)
                inner = (2 <= x <= 4 and 2 <= y <= 4) or (size - 5 <= x <= size - 3 and 2 <= y <= 4) or (2 <= x <= 4 and size - 5 <= y <= size - 3)
                if edge or inner:
                    cells.append(f'<rect x="{x * module}" y="{y * module}" width="{module}" height="{module}"/>')
            elif bit:
                cells.append(f'<rect x="{x * module}" y="{y * module}" width="{module}" height="{module}"/>')
    dim = size * module
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {dim} {dim}" width="{dim}" height="{dim}">'
        f'<rect width="{dim}" height="{dim}" fill="#fff"/><g fill="#0B2545">{"".join(cells)}</g></svg>'
    )


def _new_pass_code() -> str:
    import secrets

    tail = "".join(secrets.choice("0123456789") for _ in range(4))
    return f"BSS-QR{tail}K"


@router.post("/consultations", response_model=OfficeConsultation, status_code=status.HTTP_201_CREATED)
def book_consultation(
    payload: ConsultationCreate,
    user: CurrentUser = Depends(require_permission(Permission.book_office_slot)),
) -> dict:
    store = get_store()
    consultant = next((u for u in store.list_users() if u["id"] == payload.consultant_user_id), None)
    if consultant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown consultant")
    now = now_iso()
    record = {
        "id": f"off-{now.replace(':', '').replace('-', '').replace('+', 'p')[-10:]}",
        "clientUserId": payload.client_user_id,
        "clientName": payload.client_name,
        "consultantUserId": payload.consultant_user_id,
        "consultantName": consultant["fullName"],
        "slotStart": payload.slot_start,
        "slotEnd": payload.slot_end,
        "purpose": payload.purpose,
        "qrPass": {
            "passCode": _new_pass_code(),
            "consultantName": consultant["fullName"],
            "deskNumber": f"D-{(hash(payload.consultant_user_id) % 9) + 1:02d}",
            "officeLocation": OFFICE_LOCATION,
            "issuedAt": now,
        },
        "preMeetingBrief": payload.brief.model_dump(by_alias=True),
        "checkedInAt": None,
        "createdAt": now,
    }
    return store.insert_consultation(record)


@router.get("/consultations", response_model=list[OfficeConsultation])
def list_consultations(
    mine: bool = False,
    user: CurrentUser = Depends(get_current_user),
) -> list[dict]:
    store = get_store()
    client_id = user.id if (mine or user.role.value == "client") else None
    return store.list_consultations(client_user_id=client_id)


@router.post("/consultations/check-in", response_model=OfficeConsultation)
def check_in(payload: CheckInRequest, user: CurrentUser = Depends(get_current_user)) -> dict:
    store = get_store()
    code = payload.pass_code.strip().upper()
    if not re.fullmatch(r"BSS-QR\d{4}K", code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid QR pass format")
    consultation = store.find_consultation_by_pass(code)
    if consultation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pass not found — please see reception")
    if consultation["checkedInAt"] is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Pass already checked in")
    return store.mark_checked_in(consultation["id"], now_iso())


@router.get("/consultations/qr/{pass_code}.svg")
def qr_svg(pass_code: str) -> Response:
    code = pass_code.strip().upper()
    return Response(content=_qr_svg(code), media_type="image/svg+xml")


@router.get("/orders/{order_id}/itinerary.pdf")
def itinerary_pdf_route(order_id: str, user: CurrentUser = Depends(get_current_user)) -> Response:
    store = get_store()
    app = store.get_application(order_id)
    if app is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown order '{order_id}'")
    data = _ITINERARY_CACHE.get(order_id)
    if data is None:
        days = [f"Day {i}: {app['targetCountryName']} — curated program by BSS concierge" for i in range(1, 6)]
        data = itinerary_pdf(
            application_id=order_id,
            traveler=app["applicant"]["fullName"],
            country=app["targetCountryName"],
            days=days,
        )
    return Response(content=data, media_type="application/pdf")
