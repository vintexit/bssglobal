# BSS Global — Autonomous AI Visa, Travel & B2B Recruitment OS

Production-grade **foundation** for a 100% mobile-first, desktop-responsive, full-stack-ready
enterprise application: three connected portals sharing one live state store, strict TypeScript,
department-scoped RBAC (UI + SQL), and a CI-gated test harness.

> ⚠️ **Demo data notice** — all revenue figures, attendance, call telemetry and visa records are
> simulated fixtures (`src/data/fixtures.ts`). Nothing is fetched from a live API yet. UI labels
> mark stubbed surfaces accordingly.

---

## The 3-portal architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│  Zone 1 · 56px header — portal switcher (Client · Admin · Cockpit)     │
│          + role switcher (Super Admin · Sr. Manager · B2B · Visa)      │
├────────────────────────────────────────────────────────────────────────┤
│  Zone 2 · scrollable viewport (pb-[96px] bottom clearance)             │
│   ┌──────────────┐   ┌──────────────┐   ┌───────────────────────────┐  │
│   │ 1. BSS Global│   │ 2. Super     │   │ 3. AI Call & Staff RBAC   │  │
│   │    Client    │   │    Admin     │   │       Cockpit             │  │
│   │ visas/flights│   │  revenue ·   │   │ calls · skill studio ·    │  │
│   │ hotels ·     │   │  attendance ·│   │ handoffs · QR desk ·      │  │
│   │ zero-hassle  │   │  AI brain    │   │ API gateway (admin only)  │  │
│   └──────┬───────┘   └──────┬───────┘   └─────────────┬─────────────┘  │
│          └────────────┬─────┴─────────────────────────┘                │
│                       ▼                                                │
│        src/services/apiGateway.ts  ← single source of truth            │
│        (reactive store · RBAC policy · fee math · cross-portal sync)   │
├────────────────────────────────────────────────────────────────────────┤
│  Zone 3 · floating 64px bottom capsule + draggable water-drop lens     │
└────────────────────────────────────────────────────────────────────────┘
```

| Portal | Screens (all working) |
| --- | --- |
| **BSS Global Client** | Atlys-style 55+ country directory + visa detail drawer (feeMath breakdown), ShareTrip-style flights & hotels hub, all-inclusive combo deals, Zero-Hassle wizard (AI-OCR simulator, clickable doc previews, secure checkout), My Trips pizza tracker, Office QR booking (real scannable QR passes), floating Sara/Rafi concierge drawer (chat + simulated voice) |
| **Super Admin Glass** | Reflective liquid-glass Light/Dark canvas (orbs + grid), Master Brain voice hotline (waveform, live prompts), Founder voice-clone autopilot with disclosure + kill-switch, financial chart (Today/Week/Month bars), attendance & activity radar, escalation override, live role access matrix (grant/revoke) |
| **AI Call & RBAC Cockpit** | High-contrast capsule nav + water-drop lens, live call cards with streaming transcript sheet (Listen Live · Whisper · Warm Transfer — RBAC-gated), Skill Studio configure modal (skills/languages/tone + visa-law sync), department-filtered handoff queue with resolve drawer, office desk QR check-in + 30-second AI briefs, API & SIP gateway registry with simulated health checks (Super Admin exclusive) |

## Shared state model (cross-portal live sync)

All portals read/write through **`src/services/apiGateway.ts`** — a `useSyncExternalStore`-backed
store. Cross-portal side effects are orchestrated in the gateway, never in UI code:

- `submitVisaOrder()` / `submitComboOrder()` → **Portal 2** revenue snapshot updates instantly,
  and a department-routed **Portal 3** follow-up ticket opens (`work_employment` → B2B dept, else visa ops).
- `bookOfficeConsultation()` → VIP QR entry pass + **Portal 3** appointment + pre-meeting brief ticket.
- `resolveHandoffTicket()` → scoped to the caller's department (mirrors SQL RLS).

Swapping fixtures for live FastAPI/Supabase calls is a `apiGateway.ts`-internal change —
search for `TODO(live-wiring)`. Public method signatures are the contract.

## RBAC model

| Permission | Super Admin | Sr. Manager | Work Permit B2B | Visa Consultant |
| --- | :-: | :-: | :-: | :-: |
| `view_financials` | ✅ | ✅ | — | — |
| `manage_staff_access` | ✅ | — | — | — |
| `view_api_gateway` | ✅ | — | — | — |
| `edit_ai_skills` / `sync_visa_laws` | ✅ | ✅ | — | — |
| `whisper_to_ai` / `warm_transfer` | ✅ | ✅ | — | — |
| `resolve_handoff` (own dept scope) | ✅ | ✅ | ✅ | ✅ |
| `view_all_handoffs` | ✅ | ✅ | dept-scoped | dept-scoped |
| `listen_live` / `book_office_slot` | ✅ | ✅ | ✅ | ✅ |

Enforced twice: in `apiGateway` (UI gating + command guards) and in Postgres RLS
(`supabase/migrations/001_initial_schema_and_rls.sql`) for direct API access.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173

# Optional — run the live FastAPI orchestrator (demo mode needs nothing):
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000   # docs at /docs
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server (host 0.0.0.0) |
| `npm run build` | typecheck + production build to `dist/` |
| `npm run preview` | serve the production build (port 4173) |
| `npm run typecheck` | `tsc --noEmit` (strict mode) |
| `npm test` | Vitest unit/integration suite |
| `npm run test:e2e` | build + Playwright viewport suite (360px / 430px) |
| `cd backend && pytest` | FastAPI suite: RBAC enforcement, order→profit, handoff resolution |

## Environment variables

Copy `.env.example` → `.env`. **Rule: server-only secrets never get a `VITE_` prefix** —
Vite inlines every `VITE_*` variable into the public browser bundle.

| Client-safe (bundled) | Server-only (FastAPI / workers) |
| --- | --- |
| `VITE_API_BASE_URL` (unset = demo/offline; set = live API mode) | `SUPABASE_SERVICE_ROLE_KEY`, `TWILIO_*`, `LIVEKIT_*` |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (Realtime sync) | `ELEVENLABS_*`, `DEEPGRAM_*`, `OPENAI_*`, `ANTHROPIC_*` |
| `VITE_API_TOKEN` (optional bearer) | `AMADEUS_*`, `ALLIANZ_API_KEY`, `SSLCOMMERZ_*`, `STRIPE_*`, `WHATSAPP_*` |

The frontend stays **seamless** across modes: with `VITE_API_BASE_URL` unset the
reactive demo store works fully offline; when set, every command automatically
also writes to the FastAPI orchestrator and Supabase Realtime keeps all
browsers reconciled — same method signatures, same UI.

## Integration matrix — stubbed vs live

| Capability | Vendor / stack | Status | Wire point |
| --- | --- | --- | --- |
| Database & realtime | Supabase PostgreSQL + pgvector | 🟡 **Schema + RLS ready** (`supabase/migrations/`), realtime fan-out table `realtime_events` | `apiGateway.ts` `connectRealtime()` |
| Backend API | FastAPI (`/backend`) | 🟢 **Orchestrator live** — orders + auto-fulfillment, voice swarm, handoffs, admin, webhooks | `apiGateway.ts` `isLiveApiMode` pushes |
| SIP telephony (1,000 ch) | Twilio / Telnyx | 🔴 Stubbed (fixture telemetry) | `fixtures.ts` → call-log stream |
| Voice swarm | LiveKit WebRTC | 🔴 Stubbed | admin voice-call sheet |
| Voice clone | ElevenLabs | 🔴 Stubbed | founder autopilot (compliance-gated) |
| Speech-to-text | Deepgram Nova-3 | 🔴 Stubbed | live transcript feed |
| LLM brains | OpenAI / Anthropic | 🔴 Stubbed | skill studio brain config |
| Flights & hotels | Amadeus / Duffel | 🔴 Stubbed | combo quoting inputs |
| Travel insurance | Allianz (€30k cover) | 🔴 Stubbed | `feeMath.ts` insurance line |
| Payments | SSLCommerz / Stripe | 🔴 Stubbed (**server-side only**) | checkout session endpoint |
| Messaging | WhatsApp Cloud API | 🔴 Stubbed | payment-link sender skill |

## Testing strategy

- **Vitest** (`tests/unit/`): fee math determinism, the 4-role RBAC matrix,
  department-scoped handoff visibility, and the headline cross-portal sync rules
  (order → revenue → follow-up; office booking → QR pass + appointment).
- **pytest** (`backend/tests/`): RBAC enforcement per role, order creation →
  profit calculation → Zero-Hassle auto-fulfillment assets, handoff resolution
  with department scoping, Master Brain/autopilot kill-switch and webhooks.
- **Playwright** (`tests/e2e/`): the exact 3-zone shell at **360px and 430px** —
  56px header / 64px capsule geometry, zero overlap, ≥96px bottom clearance,
  zero clipped cards at both scroll extremes.
- **GitHub Actions** (`.github/workflows/ci.yml`): typecheck, unit tests, build, and
  the Playwright suite on every push and PR.

## Project structure

```
├── .github/workflows/ci.yml        # typecheck · tests · build · e2e
├── .env.example                    # client-safe vs server-only secrets
├── index.html                      # a11y-safe viewport (zoom enabled, 16px inputs)
├── supabase/migrations/            # 9 tables + RLS · realtime_events fan-out
├── backend/                        # FastAPI orchestrator (server-only secrets)
│   ├── requirements.txt            # fastapi · uvicorn · supabase · jose · pytest
│   ├── pytest.ini
│   ├── app/core/                   # config.py (env secrets) · security.py (JWT + RBAC)
│   ├── app/models/schemas.py       # camelCase-aliased API schemas
│   ├── app/services/               # store (memory/Supabase) · fee math · vendor stubs · PDF
│   ├── app/routers/                # applications · voice_swarm · handoffs · admin · webhooks
│   └── tests/                      # pytest: RBAC · orders→profit · handoffs · webhooks
├── src/
│   ├── types/ecosystem.ts          # 9 core entities, strict TS interfaces
│   ├── data/fixtures.ts            # clearly-isolated DEMO data (55 countries + travel inventory)
│   ├── services/
│   │   ├── apiGateway.ts           # single shared-state boundary + RBAC + live-API mode
│   │   ├── feeMath.ts              # deterministic pricing/revenue math
│   │   └── useEcosystem.ts         # useSyncExternalStore React binding
│   ├── shell/                      # 3-zone shell, liquid-glass tokens, water-drop nav
│   └── portals/
│       ├── client/                 # directory · wizard · travel hub · combos · trips · QR · concierge
│       ├── admin/                  # master brain · autopilot · financials · radar · role matrix
│       └── cockpit/                # calls · skill studio · handoffs · desk · gateway
└── tests/
    ├── unit/                       # vitest: fee math, RBAC, cross-portal sync
    └── e2e/                        # playwright: 360px/430px viewport shell
```

## Engineering rules (Section 1) & accessibility

- Exact 3-zone shell: `h-[56px]` header · `flex-1 min-h-0 overflow-y-auto pb-[96px]` viewport ·
  `fixed bottom-3 … h-[64px]` capsule — overlap is structurally impossible.
- `input, select, textarea { font-size: 16px }` prevents mobile tap-zoom **without** disabling
  user pinch-zoom (WCAG 1.4.4 intact).
- Client portal never shows internal vocabulary (GDS, B2B API, third-party vendors) —
  everything is presented as the BSS Global Zero-Hassle Concierge.
