"""Order creation → profit calculation → Zero-Hassle auto-fulfillment."""

from __future__ import annotations

from app.core.security import Role
from app.services import fee_math

APPLICANT = {
    "fullName": "Test Traveler",
    "passportNumber": "BD7654321",
    "nationalityIso2": "BD",
    "dateOfBirth": "1994-05-05",
    "passportExpiry": "2031-05-05",
}

BASE_ORDER = {
    "kind": "visa",
    "clientUserId": "cli-test",
    "clientName": "Test Client",
    "applicant": APPLICANT,
    "targetIso2": "AE",
    "category": "e_visa",
    "zeroHassle": True,
    "travelers": 1,
    "itineraryDays": 5,
    "translatedDocCount": 2,
    "includeLegalization": False,
}


def test_visa_order_pricing_and_profit(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    res = client.post("/applications/orders", json=BASE_ORDER, headers=admin)
    assert res.status_code == 201, res.text
    order = res.json()
    assert order["id"] == "BSS-90423"  # seeded BSS-90421/22 → next is 90423
    # ZH quote parity with feeMath.ts: 89 + 49 + 34 + 39 + 29 + (15 + 5*4) + 2*18 = 311
    assert order["breakdown"]["totalUsd"] == 311
    assert order["breakdown"]["discountUsd"] == 0
    assert order["status"] == "docs_pending"
    assert order["paymentStatus"] == "pending"
    assert len(order["milestones"]) == 4

    # Profit calculation: gross absorbs the order revenue; net = gross − costs.
    res = client.get("/admin/finance/revenue", params={"period": "today"}, headers=admin)
    assert res.status_code == 200
    snap = res.json()
    assert snap["grossRevenueUsd"] == 164800 + 311
    assert snap["operatingCostsUsd"] == 22000 + 8400 + 8000  # 38,400
    assert snap["netProfitUsd"] == snap["grossRevenueUsd"] - snap["operatingCostsUsd"]
    assert snap["margin"] == fee_math.round_margin(snap["netProfitUsd"] / snap["grossRevenueUsd"])


def test_zero_hassle_fulfillment_assets_and_milestones(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    res = client.post(
        "/applications/orders", json={**BASE_ORDER, "translatedDocCount": 0}, headers=admin
    )
    order_id = res.json()["id"]

    # Background tasks run synchronously with TestClient → assets already issued.
    res = client.get(f"/applications/orders/{order_id}/fulfillments", headers=admin)
    assert res.status_code == 200
    assets = res.json()
    kinds = {a["kind"] for a in assets}
    assert kinds == {
        "medical_insurance",
        "flight_reservation",
        "hotel_voucher",
        "travel_itinerary",
        "cover_letter",
    }
    # Client-facing previews never expose vendor language.
    for asset in assets:
        assert asset["previewUrl"].startswith("/concierge/")
        assert asset["voucherRef"].startswith(("PNR-", "HTL-", "INS-", "BSS-"))

    res = client.get(f"/applications/orders/{order_id}", headers=admin)
    order = res.json()
    assert order["status"] == "travel_docs_issued"
    done = {m["key"] for m in order["milestones"] if m["completedAt"]}
    assert "docs_verified" in done
    assert "travel_docs_issued" in done
    assert "visa_approved" not in done

    # The itinerary PDF deliverable exists and is a real PDF.
    res = client.get(f"/applications/orders/{order_id}/itinerary.pdf", headers=admin)
    assert res.status_code == 200
    assert res.content.startswith(b"%PDF-1.4")


def test_translated_docs_issue_translation_assets(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    payload = {**BASE_ORDER, "translatedDocCount": 2}
    res = client.post("/applications/orders", json=payload, headers=admin)
    order_id = res.json()["id"]
    assert any(
        line["label"] == "Certified translation (2 docs)" and line["amountUsd"] == 36
        for line in res.json()["breakdown"]["lines"]
    )
    assets = client.get(f"/applications/orders/{order_id}/fulfillments", headers=admin).json()
    translations = [a for a in assets if a["kind"] == "certified_translation"]
    assert len(translations) == 2


def test_combo_order_discount_math(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    payload = {
        **BASE_ORDER,
        "kind": "combo",
        "targetIso2": "PL",
        "category": "work_employment",
        "flightUsd": 220,
        "hotelNights": 4,
        "travelers": 2,
        "translatedDocCount": 0,
    }
    expected = fee_math.compute_combo_quote(
        279, flight_usd=220, hotel_nights=4, travelers=2, itinerary_days=5, translated_doc_count=0
    )
    res = client.post("/applications/orders", json=payload, headers=admin)
    assert res.status_code == 201, res.text
    breakdown = res.json()["breakdown"]
    assert breakdown["totalUsd"] == expected["totalUsd"]
    assert breakdown["discountUsd"] == round(breakdown["subtotalUsd"] * 0.08, 2)
    assert breakdown["totalUsd"] == round(breakdown["subtotalUsd"] - breakdown["discountUsd"], 2)
    assert breakdown["subtotalUsd"] == expected["subtotalUsd"]


def test_work_permit_order_routes_handoff_to_work_permit_dept(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    payload = {**BASE_ORDER, "targetIso2": "PL", "category": "work_employment", "zeroHassle": False}
    res = client.post("/applications/orders", json=payload, headers=admin)
    order_id = res.json()["id"]

    officer = auth_headers(Role.work_permit_officer, "usr-003", "work_permit_b2b")
    tickets = client.get("/handoffs", headers=officer).json()
    mine = [t for t in tickets if t.get("applicationId") == order_id]
    assert len(mine) == 1
    assert mine[0]["department"] == "work_permit_b2b"
    assert order_id in mine[0]["summary"]


def test_plain_order_without_zero_hassle_has_no_fulfillment(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    payload = {**BASE_ORDER, "zeroHassle": False, "translatedDocCount": 0}
    res = client.post("/applications/orders", json=payload, headers=admin)
    order_id = res.json()["id"]
    # Plain quote = government fee (89) + service fee (49) — no Zero-Hassle pack.
    assert res.json()["breakdown"]["totalUsd"] == 89 + 49
    assets = client.get(f"/applications/orders/{order_id}/fulfillments", headers=admin).json()
    assert assets == []


def test_client_sees_only_own_orders(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    client_headers = auth_headers(Role.client, "cli-owned", "external")
    client.post("/applications/orders", json={**BASE_ORDER, "clientUserId": "cli-owned"}, headers=client_headers)
    client.post("/applications/orders", json={**BASE_ORDER, "clientUserId": "cli-other"}, headers=admin)

    mine = client.get("/applications/orders", headers=client_headers).json()
    assert [o["clientUserId"] for o in mine] == ["cli-owned"]


def test_passport_ocr_extracts_passport_number(client, auth_headers):
    res = client.post(
        "/applications/passport-ocr",
        files={"file": ("passport_NX9876543.jpg", b"\xff\xd8fake-scan", "image/jpeg")},
        headers=auth_headers(Role.super_admin, "usr-001"),
    )
    assert res.status_code == 200
    body = res.json()
    assert body["passportNumber"] == "NX9876543"
    assert body["fullName"] == "Demo Traveler"


def test_unknown_country_and_category_rejected(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    res = client.post("/applications/orders", json={**BASE_ORDER, "targetIso2": "ZZ"}, headers=admin)
    assert res.status_code == 404

    res = client.post("/applications/orders", json={**BASE_ORDER, "category": "diplomatic"}, headers=admin)
    assert res.status_code == 422


def test_country_rules_match_frontend_catalog(client, auth_headers):
    admin = auth_headers(Role.super_admin, "usr-001")
    countries = client.get("/applications/countries", headers=admin).json()
    assert len(countries) >= 50
    pl = next(c for c in countries if c["iso2"] == "PL")
    work = next(r for r in pl["visaRules"] if r["category"] == "work_employment")
    assert work["feeUsd"] == 279
    assert "Work Permit Available" in work["badges"]
    assert work["requiredDocs"][-1] == "Medical fitness certificate"
