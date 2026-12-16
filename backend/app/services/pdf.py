"""
Minimal dependency-free PDF writer for the Zero-Hassle day-by-day
itinerary deliverable. Generates a single A4 page of Helvetica text.
"""

from __future__ import annotations


def _escape(text: str) -> str:
    return text.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")


def itinerary_pdf(*, application_id: str, traveler: str, country: str, days: list[str]) -> bytes:
    lines = [
        "BSS GLOBAL - TRAVEL ITINERARY",
        f"Application: {application_id}",
        f"Traveler: {traveler}",
        f"Destination: {country}",
        "",
        "Day-by-day plan:",
        *days,
        "",
        "Prepared by BSS Global concierge. Support: +880 1700-000000",
    ]
    content_parts = ["BT /F1 11 Tf 56 780 Td 16 TL"]
    for i, line in enumerate(lines):
        text = _escape(line)
        if i == 0:
            content_parts.append(f"/F2 15 Tf ({text}) Tj /F1 11 Tf")
        else:
            content_parts.append(f"T* ({text}) Tj")
    content_parts.append("ET")
    stream = "\n".join(content_parts).encode("latin-1", errors="replace")

    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
        b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    ]

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref_at = len(out)
    out += f"xref\n0 {len(objects) + 1}\n".encode()
    out += b"0000000000 65535 f \n"
    for off in offsets[1:]:
        out += f"{off:010d} 00000 n \n".encode()
    out += (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_at}\n%%EOF\n"
    ).encode()
    return bytes(out)
