"""
fee_math — Python port of `src/services/feeMath.ts`.
Deterministic pricing & revenue math; rounding is ROUND_HALF_UP so
totals match the frontend to the cent.
"""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP

FEE_TABLE = {
    "service_fee_usd": 49,
    "insurance_premium_usd": 34,  # €30,000 embassy-approved cover
    "translation_per_doc_usd": 18,
    "legalization_flat_usd": 65,
    "cover_letter_usd": 15,
    "itinerary_per_day_usd": 4,
    "flight_reservation_usd": 39,
    "hotel_voucher_usd": 29,
    "hotel_per_night_usd": 22,
    "combo_discount_rate": 0.08,
}


def _quantize(value: float, places: str) -> float:
    return float(Decimal(str(value)).quantize(Decimal(places), rounding=ROUND_HALF_UP))


def round_usd(value: float) -> float:
    return _quantize(value, "0.01")


def round_margin(value: float) -> float:
    return _quantize(value, "0.0001")


def _travelers(count: int | None) -> int:
    return max(1, int(count or 1))


def compute_visa_quote(
    visa_fee_usd: float,
    *,
    travelers: int = 1,
    zero_hassle: bool = False,
    itinerary_days: int = 0,
    translated_doc_count: int = 0,
    include_legalization: bool = False,
) -> dict:
    n = _travelers(travelers)
    lines = [
        {"label": "Government visa fee", "amountUsd": round_usd(visa_fee_usd * n)},
        {"label": "BSS concierge service fee", "amountUsd": round_usd(FEE_TABLE["service_fee_usd"] * n)},
    ]
    if zero_hassle:
        lines += [
            {"label": "Travel medical insurance (€30k cover)", "amountUsd": round_usd(FEE_TABLE["insurance_premium_usd"] * n)},
            {"label": "Confirmed flight reservation", "amountUsd": round_usd(FEE_TABLE["flight_reservation_usd"] * n)},
            {"label": "Hotel & accommodation plan", "amountUsd": round_usd(FEE_TABLE["hotel_voucher_usd"] * n)},
            {
                "label": "Cover letter & day-by-day itinerary",
                "amountUsd": round_usd(
                    FEE_TABLE["cover_letter_usd"] * n + FEE_TABLE["itinerary_per_day_usd"] * max(0, int(itinerary_days))
                ),
            },
        ]
    docs = max(0, int(translated_doc_count))
    if docs > 0:
        lines.append(
            {"label": f"Certified translation ({docs} doc{'s' if docs != 1 else ''})", "amountUsd": round_usd(FEE_TABLE["translation_per_doc_usd"] * docs)}
        )
    if include_legalization:
        lines.append({"label": "Legalization & attestation", "amountUsd": FEE_TABLE["legalization_flat_usd"]})
    subtotal = round_usd(sum(line["amountUsd"] for line in lines))
    return {"lines": lines, "subtotalUsd": subtotal, "discountUsd": 0.0, "totalUsd": subtotal, "currency": "USD"}


def compute_combo_quote(
    visa_fee_usd: float,
    *,
    flight_usd: float = 0.0,
    hotel_nights: int = 0,
    travelers: int = 1,
    itinerary_days: int = 5,
    translated_doc_count: int = 0,
) -> dict:
    n = _travelers(travelers)
    nights = max(0, int(hotel_nights))
    lines = [
        {"label": "Government visa fee", "amountUsd": round_usd(visa_fee_usd * n)},
        {"label": "BSS concierge service fee", "amountUsd": round_usd(FEE_TABLE["service_fee_usd"] * n)},
        {"label": "Travel medical insurance (€30k cover)", "amountUsd": round_usd(FEE_TABLE["insurance_premium_usd"] * n)},
        {
            "label": "Confirmed flight reservation",
            "amountUsd": round_usd((FEE_TABLE["flight_reservation_usd"] + flight_usd) * n),
        },
        {
            "label": f"Hotel & accommodation plan ({nights} night{'s' if nights != 1 else ''})",
            "amountUsd": round_usd((FEE_TABLE["hotel_voucher_usd"] + FEE_TABLE["hotel_per_night_usd"] * nights) * n),
        },
        {
            "label": "Cover letter & day-by-day itinerary",
            "amountUsd": round_usd(
                FEE_TABLE["cover_letter_usd"] * n + FEE_TABLE["itinerary_per_day_usd"] * max(0, int(itinerary_days))
            ),
        },
    ]
    docs = max(0, int(translated_doc_count))
    if docs > 0:
        lines.append(
            {"label": f"Certified translation ({docs} doc{'s' if docs != 1 else ''})", "amountUsd": round_usd(FEE_TABLE["translation_per_doc_usd"] * docs)}
        )
    subtotal = round_usd(sum(line["amountUsd"] for line in lines))
    discount = round_usd(subtotal * FEE_TABLE["combo_discount_rate"])
    return {
        "lines": lines,
        "subtotalUsd": subtotal,
        "discountUsd": discount,
        "totalUsd": round_usd(subtotal - discount),
        "currency": "USD",
    }


def compute_revenue_snapshot(
    period: str,
    *,
    base_gross_usd: float,
    staff_salary_usd: float,
    ai_vendor_cost_usd: float,
    b2b_fulfillment_cost_usd: float,
    new_order_revenue_usd: float,
) -> dict:
    gross = round_usd(base_gross_usd + new_order_revenue_usd)
    costs = round_usd(staff_salary_usd + ai_vendor_cost_usd + b2b_fulfillment_cost_usd)
    net = round_usd(gross - costs)
    margin = round_margin(net / gross) if gross > 0 else 0.0
    return {
        "period": period,
        "grossRevenueUsd": gross,
        "operatingCostsUsd": costs,
        "staffSalaryUsd": round_usd(staff_salary_usd),
        "aiVendorCostUsd": round_usd(ai_vendor_cost_usd),
        "b2bFulfillmentCostUsd": round_usd(b2b_fulfillment_cost_usd),
        "netProfitUsd": net,
        "margin": margin,
    }
