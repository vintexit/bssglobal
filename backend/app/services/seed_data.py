"""
Seed data for the in-memory store (demo mode + tests).

Country visa rules mirror `src/data/fixtures.ts` exactly (same fees,
badges and required docs) so live-mode hydration keeps frontend parity.
Production swaps this for the Supabase `countries` table.
"""

from __future__ import annotations

BASE_DOCS = [
    "Passport bio page (valid 6+ months)",
    "Recent passport-size photo (white background)",
    "Bank statement (last 3 months)",
    "Confirmed travel itinerary",
]
BUSINESS_DOCS = BASE_DOCS + ["Invitation letter from host company", "Company registration / trade license"]
WORK_DOCS = BASE_DOCS + ["Employment contract / offer letter", "Police clearance certificate", "Medical fitness certificate"]


def docs_for(category: str) -> list[str]:
    if category == "work_employment":
        return list(WORK_DOCS)
    if category == "business":
        return list(BUSINESS_DOCS)
    return list(BASE_DOCS)


def badges_for(category: str, processing_hours: int, approval_rate: float) -> list[str]:
    badges: list[str] = []
    if processing_hours <= 24:
        badges.append("Get Visa in 24 Hours")
    if category == "eta":
        badges.append("Instant ETA")
    if approval_rate >= 0.99:
        badges.append("99%+ Approval")
    if category == "work_employment":
        badges.append("Work Permit Available")
    return badges


# (iso2, name, flag, region, [(category, hours, validity, max_stay, fee, approval), ...])
COUNTRY_SEED: list[tuple] = [
    ("FR", "France", "🇫🇷", "Europe", [("e_visa", 48, 180, 90, 99, 0.98), ("tourist", 120, 180, 90, 129, 0.96), ("business", 96, 365, 90, 189, 0.95)]),
    ("DE", "Germany", "🇩🇪", "Europe", [("e_visa", 72, 180, 90, 109, 0.97), ("work_employment", 240, 365, 180, 349, 0.92)]),
    ("IT", "Italy", "🇮🇹", "Europe", [("tourist", 96, 180, 90, 119, 0.96), ("business", 72, 365, 90, 179, 0.95)]),
    ("ES", "Spain", "🇪🇸", "Europe", [("tourist", 120, 180, 90, 115, 0.97), ("work_employment", 240, 365, 180, 339, 0.93)]),
    ("PT", "Portugal", "🇵🇹", "Europe", [("e_visa", 48, 180, 90, 89, 0.99), ("work_employment", 216, 365, 180, 319, 0.94)]),
    ("NL", "Netherlands", "🇳🇱", "Europe", [("e_visa", 48, 180, 90, 95, 0.98), ("business", 96, 365, 90, 185, 0.96)]),
    ("GR", "Greece", "🇬🇷", "Europe", [("tourist", 96, 180, 90, 105, 0.97), ("e_visa", 24, 90, 30, 79, 0.99)]),
    ("CH", "Switzerland", "🇨🇭", "Europe", [("business", 120, 365, 90, 219, 0.95), ("tourist", 144, 180, 90, 149, 0.94)]),
    ("SE", "Sweden", "🇸🇪", "Europe", [("e_visa", 72, 180, 90, 115, 0.97), ("work_employment", 240, 365, 180, 359, 0.93)]),
    ("NO", "Norway", "🇳🇴", "Europe", [("tourist", 120, 180, 90, 125, 0.96), ("work_employment", 240, 365, 180, 365, 0.92)]),
    ("DK", "Denmark", "🇩🇰", "Europe", [("e_visa", 48, 180, 90, 109, 0.98), ("work_employment", 240, 365, 180, 355, 0.93)]),
    ("FI", "Finland", "🇫🇮", "Europe", [("e_visa", 72, 180, 90, 112, 0.97), ("tourist", 120, 180, 90, 128, 0.96)]),
    ("PL", "Poland", "🇵🇱", "Europe", [("work_employment", 168, 365, 180, 279, 0.95), ("tourist", 96, 180, 90, 99, 0.97)]),
    ("CZ", "Czechia", "🇨🇿", "Europe", [("e_visa", 48, 180, 90, 89, 0.98), ("work_employment", 216, 365, 180, 309, 0.93)]),
    ("AT", "Austria", "🇦🇹", "Europe", [("tourist", 120, 180, 90, 125, 0.96), ("business", 96, 365, 90, 195, 0.95)]),
    ("BE", "Belgium", "🇧🇪", "Europe", [("e_visa", 72, 180, 90, 105, 0.97), ("business", 96, 365, 90, 185, 0.95)]),
    ("HU", "Hungary", "🇭🇺", "Europe", [("e_visa", 24, 90, 30, 69, 0.99), ("work_employment", 192, 365, 180, 289, 0.94)]),
    ("RO", "Romania", "🇷🇴", "Europe", [("e_visa", 24, 90, 30, 59, 0.99), ("work_employment", 192, 365, 180, 259, 0.94)]),
    ("BG", "Bulgaria", "🇧🇬", "Europe", [("e_visa", 24, 90, 30, 59, 0.99), ("tourist", 96, 180, 90, 89, 0.97)]),
    ("HR", "Croatia", "🇭🇷", "Europe", [("tourist", 96, 180, 90, 95, 0.97), ("e_visa", 48, 90, 30, 75, 0.98)]),
    ("SK", "Slovakia", "🇸🇰", "Europe", [("e_visa", 48, 180, 90, 79, 0.98), ("work_employment", 216, 365, 180, 295, 0.93)]),
    ("SI", "Slovenia", "🇸🇮", "Europe", [("e_visa", 48, 180, 90, 79, 0.98), ("tourist", 96, 180, 90, 95, 0.96)]),
    ("LT", "Lithuania", "🇱🇹", "Europe", [("work_employment", 192, 365, 180, 269, 0.94), ("e_visa", 48, 180, 90, 75, 0.98)]),
    ("LV", "Latvia", "🇱🇻", "Europe", [("e_visa", 48, 180, 90, 72, 0.98), ("tourist", 96, 180, 90, 89, 0.96)]),
    ("EE", "Estonia", "🇪🇪", "Europe", [("e_visa", 24, 180, 90, 69, 0.99), ("business", 72, 365, 90, 159, 0.96)]),
    ("LU", "Luxembourg", "🇱🇺", "Europe", [("business", 96, 365, 90, 199, 0.95), ("tourist", 120, 180, 90, 135, 0.95)]),
    ("MT", "Malta", "🇲🇹", "Europe", [("e_visa", 24, 180, 90, 65, 0.99), ("work_employment", 216, 365, 180, 299, 0.93)]),
    ("CY", "Cyprus", "🇨🇾", "Europe", [("e_visa", 24, 90, 30, 59, 0.99), ("tourist", 96, 180, 90, 89, 0.97)]),
    ("IS", "Iceland", "🇮🇸", "Europe", [("tourist", 144, 180, 90, 139, 0.95), ("business", 120, 365, 90, 205, 0.94)]),
    ("UA", "Ukraine", "🇺🇦", "Europe", [("e_visa", 24, 90, 30, 49, 0.98), ("tourist", 72, 180, 90, 79, 0.96)]),
    ("RS", "Serbia", "🇷🇸", "Europe", [("e_visa", 24, 90, 30, 45, 0.99), ("tourist", 72, 180, 90, 75, 0.97)]),
    ("AL", "Albania", "🇦🇱", "Europe", [("eta", 12, 90, 30, 29, 0.99), ("tourist", 72, 180, 90, 69, 0.97)]),
    ("ME", "Montenegro", "🇲🇪", "Europe", [("eta", 12, 90, 30, 25, 0.99), ("tourist", 72, 180, 90, 65, 0.97)]),
    ("MK", "North Macedonia", "🇲🇰", "Europe", [("eta", 12, 90, 30, 25, 0.99), ("tourist", 72, 180, 90, 62, 0.97)]),
    ("BA", "Bosnia and Herzegovina", "🇧🇦", "Europe", [("eta", 12, 90, 30, 29, 0.99), ("tourist", 72, 180, 90, 69, 0.96)]),
    ("MD", "Moldova", "🇲🇩", "Europe", [("e_visa", 24, 90, 30, 39, 0.98), ("tourist", 72, 180, 90, 59, 0.96)]),
    ("GE", "Georgia", "🇬🇪", "Europe", [("e_visa", 24, 180, 90, 35, 0.99), ("work_employment", 168, 365, 180, 219, 0.94)]),
    ("AM", "Armenia", "🇦🇲", "Europe", [("eta", 12, 180, 90, 25, 0.99), ("work_employment", 168, 365, 180, 205, 0.93)]),
    ("AZ", "Azerbaijan", "🇦🇿", "Europe", [("e_visa", 24, 90, 30, 45, 0.98), ("business", 72, 180, 30, 119, 0.95)]),
    ("TR", "Türkiye", "🇹🇷", "Europe", [("e_visa", 24, 180, 90, 49, 0.99), ("tourist", 72, 180, 90, 79, 0.97), ("work_employment", 216, 365, 180, 279, 0.92)]),
    ("GB", "United Kingdom", "🇬🇧", "UK", [("tourist", 168, 180, 180, 189, 0.95), ("business", 120, 365, 180, 259, 0.94), ("work_employment", 240, 730, 365, 459, 0.90)]),
    ("IE", "Ireland", "🇮🇪", "UK", [("e_visa", 96, 180, 90, 139, 0.96), ("work_employment", 240, 730, 180, 399, 0.92)]),
    ("AE", "United Arab Emirates", "🇦🇪", "Middle East", [("e_visa", 24, 60, 30, 89, 0.99), ("tourist", 48, 90, 30, 119, 0.98), ("business", 72, 30, 30, 179, 0.97)]),
    ("SA", "Saudi Arabia", "🇸🇦", "Middle East", [("e_visa", 24, 365, 90, 109, 0.99), ("work_employment", 168, 730, 180, 329, 0.93)]),
    ("QA", "Qatar", "🇶🇦", "Middle East", [("eta", 12, 30, 30, 29, 0.99), ("tourist", 48, 90, 30, 89, 0.98), ("work_employment", 192, 730, 180, 349, 0.92)]),
    ("KW", "Kuwait", "🇰🇼", "Middle East", [("e_visa", 48, 90, 30, 79, 0.97), ("work_employment", 192, 730, 180, 339, 0.92)]),
    ("BH", "Bahrain", "🇧🇭", "Middle East", [("e_visa", 24, 90, 30, 69, 0.98), ("work_employment", 192, 730, 180, 319, 0.92)]),
    ("OM", "Oman", "🇴🇲", "Middle East", [("eta", 12, 30, 10, 25, 0.99), ("tourist", 48, 90, 30, 79, 0.98)]),
    ("JO", "Jordan", "🇯🇴", "Middle East", [("e_visa", 24, 90, 30, 59, 0.98), ("tourist", 72, 180, 30, 89, 0.96)]),
    ("LB", "Lebanon", "🇱🇧", "Middle East", [("e_visa", 48, 90, 30, 55, 0.96), ("tourist", 96, 180, 30, 85, 0.94)]),
    ("EG", "Egypt", "🇪🇬", "Middle East", [("e_visa", 24, 90, 30, 39, 0.98), ("tourist", 72, 180, 30, 69, 0.96), ("work_employment", 192, 365, 180, 249, 0.91)]),
    ("BD", "Bangladesh", "🇧🇩", "Asia", [("eta", 12, 30, 15, 9, 0.99), ("business", 48, 90, 30, 49, 0.98)]),
    ("IN", "India", "🇮🇳", "Asia", [("e_visa", 24, 365, 90, 39, 0.98), ("business", 72, 365, 180, 79, 0.96), ("work_employment", 240, 730, 180, 289, 0.90)]),
    ("PK", "Pakistan", "🇵🇰", "Asia", [("e_visa", 48, 90, 30, 35, 0.96), ("business", 96, 180, 30, 69, 0.94)]),
    ("LK", "Sri Lanka", "🇱🇰", "Asia", [("eta", 12, 180, 30, 29, 0.99), ("tourist", 48, 90, 30, 49, 0.97)]),
    ("NP", "Nepal", "🇳🇵", "Asia", [("e_visa", 24, 90, 30, 25, 0.99), ("tourist", 72, 180, 30, 45, 0.97)]),
    ("MY", "Malaysia", "🇲🇾", "Asia", [("eta", 12, 90, 30, 25, 0.99), ("tourist", 48, 180, 30, 59, 0.98), ("work_employment", 216, 730, 180, 319, 0.92)]),
    ("TH", "Thailand", "🇹🇭", "Asia", [("e_visa", 24, 180, 60, 45, 0.99), ("tourist", 48, 90, 60, 55, 0.98), ("work_employment", 240, 730, 180, 329, 0.90)]),
    ("SG", "Singapore", "🇸🇬", "Asia", [("eta", 12, 30, 30, 19, 0.99), ("business", 48, 90, 30, 89, 0.98), ("work_employment", 240, 730, 180, 399, 0.91)]),
    ("ID", "Indonesia", "🇮🇩", "Asia", [("e_visa", 24, 90, 30, 39, 0.98), ("tourist", 48, 180, 60, 55, 0.97), ("work_employment", 240, 730, 180, 335, 0.90)]),
    ("VN", "Vietnam", "🇻🇳", "Asia", [("e_visa", 24, 90, 30, 29, 0.99), ("tourist", 48, 180, 30, 49, 0.98), ("work_employment", 216, 365, 180, 299, 0.92)]),
    ("PH", "Philippines", "🇵🇭", "Asia", [("e_visa", 24, 90, 30, 29, 0.98), ("tourist", 48, 180, 30, 49, 0.97), ("work_employment", 216, 730, 180, 309, 0.91)]),
    ("KH", "Cambodia", "🇰🇭", "Asia", [("eta", 12, 90, 30, 19, 0.99), ("tourist", 48, 90, 30, 39, 0.98)]),
    ("JP", "Japan", "🇯🇵", "Asia", [("tourist", 168, 90, 90, 139, 0.94), ("business", 120, 365, 90, 199, 0.95), ("work_employment", 240, 730, 365, 429, 0.89)]),
    ("KR", "South Korea", "🇰🇷", "Asia", [("e_visa", 72, 180, 90, 99, 0.97), ("tourist", 120, 180, 90, 119, 0.96), ("work_employment", 240, 730, 365, 415, 0.90)]),
    ("CN", "China", "🇨🇳", "Asia", [("tourist", 168, 180, 60, 149, 0.93), ("business", 144, 365, 90, 219, 0.94)]),
    ("HK", "Hong Kong", "🇭🇰", "Asia", [("eta", 12, 180, 30, 19, 0.99), ("business", 48, 365, 90, 99, 0.98), ("work_employment", 240, 730, 180, 389, 0.92)]),
    ("US", "United States", "🇺🇸", "North America", [("tourist", 336, 730, 180, 219, 0.92), ("business", 288, 730, 180, 239, 0.93), ("work_employment", 360, 730, 365, 549, 0.88)]),
    ("CA", "Canada", "🇨🇦", "North America", [("eta", 24, 180, 180, 49, 0.97), ("tourist", 240, 730, 180, 189, 0.93), ("work_employment", 336, 730, 365, 499, 0.89)]),
    ("MX", "Mexico", "🇲🇽", "North America", [("e_visa", 48, 180, 90, 59, 0.97), ("tourist", 96, 180, 90, 89, 0.96), ("work_employment", 240, 365, 180, 329, 0.91)]),
    ("AU", "Australia", "🇦🇺", "Oceania", [("eta", 24, 365, 90, 29, 0.98), ("tourist", 168, 365, 90, 169, 0.94), ("work_employment", 336, 730, 365, 529, 0.90)]),
    ("NZ", "New Zealand", "🇳🇿", "Oceania", [("eta", 24, 180, 90, 25, 0.98), ("tourist", 168, 365, 90, 159, 0.94), ("work_employment", 336, 730, 365, 515, 0.90)]),
    ("ZA", "South Africa", "🇿🇦", "Africa", [("e_visa", 48, 90, 30, 49, 0.97), ("tourist", 96, 180, 90, 79, 0.96), ("business", 96, 180, 90, 119, 0.95)]),
    ("KE", "Kenya", "🇰🇪", "Africa", [("eta", 12, 90, 30, 19, 0.99), ("tourist", 72, 90, 30, 45, 0.97)]),
    ("MA", "Morocco", "🇲🇦", "Africa", [("e_visa", 48, 180, 30, 39, 0.98), ("tourist", 96, 180, 90, 69, 0.96)]),
    ("NG", "Nigeria", "🇳🇬", "Africa", [("e_visa", 72, 90, 30, 45, 0.95), ("business", 120, 180, 30, 99, 0.93)]),
]

# (id, full_name, email, role, department, avatar_color)
USER_SEED: list[tuple] = [
    ("usr-001", "Tanvir Ahmed", "tanvir@bssglobal.com", "super_admin", "management", "#0B2545"),
    ("usr-002", "Nadia Rahman", "nadia@bssglobal.com", "senior_manager", "client_care", "#006CE4"),
    ("usr-003", "Kamrul Hasan", "kamrul@bssglobal.com", "work_permit_officer", "work_permit_b2b", "#059669"),
    ("usr-004", "Sadia Islam", "sadia@bssglobal.com", "visa_consultant", "visa_ops", "#F97316"),
]

# (name, role, department, status, check_in, with_client, files, conversion)
ATTENDANCE_SEED: list[tuple] = [
    ("Tanvir Ahmed", "super_admin", "management", "present", "2026-12-16T08:41:00+06:00", False, 6, 0.72),
    ("Nadia Rahman", "senior_manager", "client_care", "present", "2026-12-16T08:55:00+06:00", True, 14, 0.81),
    ("Kamrul Hasan", "work_permit_officer", "work_permit_b2b", "present", "2026-12-16T09:02:00+06:00", True, 11, 0.67),
    ("Sadia Islam", "visa_consultant", "visa_ops", "present", "2026-12-16T09:12:00+06:00", False, 9, 0.74),
    ("Rakib Chowdhury", "visa_consultant", "visa_ops", "present", "2026-12-16T09:03:00+06:00", True, 8, 0.69),
    ("Farhana Akter", "visa_consultant", "visa_ops", "present", "2026-12-16T09:20:00+06:00", False, 7, 0.71),
    ("Imran Kabir", "work_permit_officer", "work_permit_b2b", "present", "2026-12-16T08:47:00+06:00", False, 12, 0.63),
    ("Sharmeen Parvin", "senior_manager", "client_care", "present", "2026-12-16T09:15:00+06:00", False, 10, 0.77),
    ("Arif Billah", "visa_consultant", "visa_ops", "late", "2026-12-16T10:05:00+06:00", False, 5, 0.58),
    ("Mehjabin Khan", "visa_consultant", "visa_ops", "present", "2026-12-16T08:58:00+06:00", False, 9, 0.70),
    ("Touhid Hossain", "work_permit_officer", "work_permit_b2b", "present", "2026-12-16T09:33:00+06:00", False, 6, 0.61),
    ("Rumana Sultana", "visa_consultant", "client_care", "present", "2026-12-16T09:08:00+06:00", True, 13, 0.79),
    ("Jahidul Alam", "visa_consultant", "ai_ops", "present", "2026-12-16T08:30:00+06:00", False, 4, 0.66),
    ("Nusrat Jahan", "visa_consultant", "client_care", "present", "2026-12-16T09:41:00+06:00", False, 8, 0.73),
    ("Sabbir Rahman", "work_permit_officer", "work_permit_b2b", "present", "2026-12-16T08:52:00+06:00", False, 10, 0.64),
    ("Aysha Siddika", "visa_consultant", "visa_ops", "present", "2026-12-16T09:27:00+06:00", False, 7, 0.68),
    ("Moniruzzaman", "senior_manager", "management", "present", "2026-12-16T08:35:00+06:00", False, 5, 0.80),
    ("Tasnim Ferdous", "visa_consultant", "client_care", "on_leave", None, False, 0, 0.70),
    ("Shahriar Kabir", "work_permit_officer", "work_permit_b2b", "present", "2026-12-16T09:19:00+06:00", False, 9, 0.62),
    ("Rifat Jahan", "visa_consultant", "visa_ops", "absent", None, False, 3, 0.55),
]

AGENT_SEED: list[tuple] = [
    ("agt-sara", "SARA", "Europe/UK & e-Visa specialist", ["bangla", "english", "arabic"], "warm",
     ["instant_quoter", "whatsapp_payment_link", "office_qr_booker", "smart_human_escalation"], "live"),
    ("agt-rafi", "RAFI", "Work Permit & Foreign Employer B2B Contracts", ["bangla", "english", "hindi"], "formal",
     ["work_permit_b2b_initiator", "instant_quoter", "smart_human_escalation"], "live"),
    ("agt-tania", "TANIA", "Document follow-up & office booking", ["bangla", "english"], "empathetic",
     ["office_qr_booker", "auto_fulfillment_trigger", "smart_human_escalation"], "live"),
    ("agt-founder-twin", "Founder Twin", "Owner voice-clone autopilot (supervised)", ["bangla", "english"], "concise",
     ["smart_human_escalation"], "training"),
]

CALL_SEED: list[dict] = [
    {
        "id": "call-001",
        "agent_id": "agt-sara",
        "caller_name": "Nusrat Jahan",
        "caller_phone": "+8801711000001",
        "topic": "UK Business Visa",
        "status": "active",
        "started_at": "2026-12-16T10:22:00+06:00",
        "duration_seconds": 154,
        "latency_ms": 340,
        "transcript": [
            {"speaker": "ai", "text": "BSS Global, this is Sara. How can I help with your UK plans today?", "atMs": 0},
            {"speaker": "customer", "text": "I need a UK business visa for a conference in London next month.", "atMs": 4200},
        ],
    },
    {
        "id": "call-002",
        "agent_id": "agt-rafi",
        "caller_name": "Kamal Hossain",
        "caller_phone": "+8801711000002",
        "topic": "Poland Work Permit",
        "status": "active",
        "started_at": "2026-12-16T10:19:00+06:00",
        "duration_seconds": 328,
        "latency_ms": 340,
        "transcript": [
            {"speaker": "ai", "text": "Hello, Rafi here from BSS Global Work Permit desk.", "atMs": 0},
            {"speaker": "customer", "text": "What documents do I need for the Poland work permit?", "atMs": 5100},
        ],
    },
    {
        "id": "call-003",
        "agent_id": "agt-tania",
        "caller_name": "Tariqul Islam",
        "caller_phone": "+8801711000003",
        "topic": "Dubai e-Visa + Flight",
        "status": "active",
        "started_at": "2026-12-16T10:27:00+06:00",
        "duration_seconds": 96,
        "latency_ms": 340,
        "transcript": [
            {"speaker": "ai", "text": "Hi, Tania from BSS Global. Your Dubai e-Visa is approved.", "atMs": 0},
            {"speaker": "customer", "text": "Amazing. Can you add a hotel near Deira for 4 nights?", "atMs": 4600},
        ],
    },
]

HANDOFF_SEED: list[dict] = [
    {
        "id": "tkt-001",
        "call_log_id": "call-002",
        "application_id": None,
        "department": "work_permit_b2b",
        "assigned_user_id": "usr-003",
        "summary": "Poland employer contract negotiation — verify wage threshold before VFS prep",
        "notes": ["Employer sent draft contract via WhatsApp.", "Awaiting salary confirmation."],
        "status": "in_progress",
        "escalated": False,
        "created_at": "2026-12-16T10:21:00+06:00",
        "updated_at": "2026-12-16T10:26:00+06:00",
    },
    {
        "id": "tkt-002",
        "call_log_id": "call-001",
        "application_id": None,
        "department": "visa_ops",
        "assigned_user_id": "usr-004",
        "summary": "UK business visa — client asked for expedited embassy appointment",
        "notes": ["Conference date is Jan 12. Needs priority handling."],
        "status": "open",
        "escalated": True,
        "created_at": "2026-12-16T10:24:00+06:00",
        "updated_at": "2026-12-16T10:24:00+06:00",
    },
    {
        "id": "tkt-003",
        "call_log_id": "call-003",
        "application_id": None,
        "department": "client_care",
        "assigned_user_id": "usr-002",
        "summary": "Dubai combo upsell — confirm hotel near Deira & send payment link",
        "notes": [],
        "status": "open",
        "escalated": False,
        "created_at": "2026-12-16T10:29:00+06:00",
        "updated_at": "2026-12-16T10:29:00+06:00",
    },
]

CONSULTATION_SEED: list[dict] = [
    {
        "id": "off-001",
        "client_user_id": "cli-001",
        "client_name": "Rafiqul Alam",
        "consultant_user_id": "usr-004",
        "consultant_name": "Sadia Islam",
        "slot_start": "2026-12-16T11:00:00+06:00",
        "slot_end": "2026-12-16T11:30:00+06:00",
        "purpose": "Schengen tourist visa document review",
        "qr_pass": {
            "pass_code": "BSS-QR4902K",
            "consultant_name": "Sadia Islam",
            "desk_number": "D-04",
            "office_location": "BSS Global HQ — Gulshan 2, Dhaka",
            "issued_at": "2026-12-15T18:22:00+06:00",
        },
        "pre_meeting_brief": {
            "budget_usd": 1800,
            "target_iso2": "FR",
            "verified_docs": ["Passport bio page", "Bank statement"],
            "phone_summary": "Wants a 12-day Paris + Switzerland trip in April.",
        },
        "checked_in_at": None,
        "created_at": "2026-12-15T18:22:00+06:00",
    },
    {
        "id": "off-002",
        "client_user_id": "cli-002",
        "client_name": "Marzia Chowdhury",
        "consultant_user_id": "usr-003",
        "consultant_name": "Kamrul Hasan",
        "slot_start": "2026-12-16T14:30:00+06:00",
        "slot_end": "2026-12-16T15:00:00+06:00",
        "purpose": "Poland work permit — worker screening & VFS prep",
        "qr_pass": {
            "pass_code": "BSS-QR8327K",
            "consultant_name": "Kamrul Hasan",
            "desk_number": "D-07",
            "office_location": "BSS Global HQ — Gulshan 2, Dhaka",
            "issued_at": "2026-12-15T20:05:00+06:00",
        },
        "pre_meeting_brief": {
            "budget_usd": 2600,
            "target_iso2": "PL",
            "verified_docs": ["Passport bio page", "Employment contract draft", "Medical fitness"],
            "phone_summary": "Employer in Wroclaw confirmed; needs contract attestation.",
        },
        "checked_in_at": None,
        "created_at": "2026-12-15T20:05:00+06:00",
    },
]

REVENUE_BASE_SEED: dict[str, dict] = {
    "today": {"base_gross_usd": 164800, "staff_salary_usd": 22000, "ai_vendor_cost_usd": 8400, "b2b_fulfillment_cost_usd": 8000},
    "week": {"base_gross_usd": 712500, "staff_salary_usd": 110000, "ai_vendor_cost_usd": 42000, "b2b_fulfillment_cost_usd": 39500},
    "month": {"base_gross_usd": 2140000, "staff_salary_usd": 440000, "ai_vendor_cost_usd": 168000, "b2b_fulfillment_cost_usd": 158000},
}

AUTOPILOT_TASK_SEED: list[dict] = [
    {"id": "apt-001", "title": "Called Polish employer (Wrocław)", "detail": "Wage threshold confirmed above legal minimum.", "at": "02:14", "status": "done", "disclosure": "Auto-disclosure played: 'This is an AI assistant calling on behalf of BSS Global.'"},
    {"id": "apt-002", "title": "Assigned morning follow-ups", "detail": "6 tasks routed to staff: 3 visa docs, 2 B2B contracts, 1 VIP callback.", "at": "04:30", "status": "done", "disclosure": "Internal staff briefing — no external calls placed."},
    {"id": "apt-003", "title": "VIP client update — Nusrat Jahan", "detail": "UK business visa slot options summarized and sent over WhatsApp.", "at": "06:02", "status": "done", "disclosure": "Auto-disclosure played with client consent on file."},
    {"id": "apt-004", "title": "Following up with foreign employers", "detail": "2 B2B employers in Poland & Portugal — quoting updated worker packages.", "at": "now", "status": "running", "disclosure": "Auto-disclosure played at call start; supervisor listening."},
    {"id": "apt-005", "title": "Embassy slot sweep (VFS Dhaka)", "detail": "Queued for 08:00 — checks Schengen appointment availability.", "at": "08:00", "status": "queued", "disclosure": "No human impersonation — voice states it is AI."},
]

OFFICE_LOCATION = "BSS Global HQ — Gulshan 2, Dhaka"
