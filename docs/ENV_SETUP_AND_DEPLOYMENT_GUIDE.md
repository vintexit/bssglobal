# BSS Global — Environment Setup & Deployment Reference

> **SAFE TO SHARE / BACK UP.** This document contains NO secret values —
> every credential appears only as a placeholder (`<SET_IN_VERCEL>`,
> `<SET_IN_RENDER>`, `<STORE_IN_PASSWORD_MANAGER>`). Keep real values in a
> password manager or the hosting dashboards only.

Last reviewed: 2026-12-16

---

## 1. Project metadata (non-secret)

| Item | Value |
|---|---|
| GitHub repository | https://github.com/vintexit/bssglobal |
| Production frontend | https://bssglobal.vercel.app |
| Vercel project name | VisaHobe (`bssglobal`) |
| Supabase project name | `bssglobal` |
| Supabase project ref | `fvyyjjlmxxlxkafaiqan` |
| Supabase region | `ap-southeast-1` (Singapore) |
| Supabase DB | Postgres 17 (`db.fvyyjjlmxxlxkafaiqan.supabase.co`) |
| Backend (FastAPI) health endpoint | `GET /health` on the Render service URL |
| Frontend routes | `/`, `/client`, `/visa/:countrySlug`, `/admin`, `/cockpit` |

### Deployment commands

| Target | Command / trigger |
|---|---|
| Frontend (Vercel) | push to `main` → auto-deploy, or `vercel --prod` from the repo root |
| Backend (Render) | one-click Blueprint from `backend/render.yaml` (Render dashboard → New → Blueprint), or `docker build -f backend/Dockerfile backend` + run `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Database migrations | `supabase db push` against project `fvyyjjlmxxlxkafaiqan` (applies `supabase/migrations/001–003`) |
| Local frontend | `npm install && npm run dev` |
| Local backend | `cd backend && uvicorn app.main:app --reload` |
| Test gates | `npm run typecheck && npm test && npm run build && npm run test:e2e` · `cd backend && python -m pytest` |

Deploy verification: Vercel dashboard shows the production deployment as
**READY** with substate **PROMOTED**; `GET /health` on the backend returns 200.

---

## 2. Vercel environment variables (frontend, `VITE_*`)

Everything with a `VITE_` prefix is compiled into the public browser
bundle — only put **public** values here. Never put server secrets in
Vercel variables.

| Variable | Required? | Feature it drives | Where to set / rotate |
|---|---|---|---|
| `VITE_API_BASE_URL` | Optional | Live FastAPI mode (orchestrator sync, Supabase Realtime cross-browser sync). Unset → demo/offline store (safe default) | `<SET_IN_VERCEL>` — value is the Render service URL |
| `VITE_SUPABASE_URL` | Optional | Supabase Auth (client sign-in + staff sign-in) | `<SET_IN_VERCEL>` — Supabase Dashboard → Settings → API → Project URL (`https://fvyyjjlmxxlxkafaiqan.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Optional | Supabase Auth public key (publishable; safe for browsers) | `<SET_IN_VERCEL>` — Supabase Dashboard → Settings → API → anon/publishable key; rotate there |
| `VITE_API_TOKEN` | Optional | Bearer token sent to the orchestrator (only if the backend requires auth) | `<SET_IN_VERCEL>` / `<STORE_IN_PASSWORD_MANAGER>` |
| `VITE_DEMO_MODE` | Optional | `true` enables demo login + instant role switcher. **Leave EMPTY in production** (per-session demos use `?demo=true`) | `<SET_IN_VERCEL>` |

## 3. Render / backend environment variables (server-only)

Never give these a `VITE_` prefix — Vite would inline them into the
public bundle. Set them on the Render service (or `.env` locally).

| Variable | Required? | Feature it drives | Where to set / rotate |
|---|---|---|---|
| `ENVIRONMENT` | Required | `production` disables anonymous demo access in the API | `<SET_IN_RENDER>` |
| `CORS_ORIGINS` | Required | Allowed origins (default `https://bssglobal.vercel.app,http://localhost:5173,http://127.0.0.1:5173`) | `<SET_IN_RENDER>` |
| `JWT_SECRET` | Required | HS256 signing key for backend access tokens — generate with `openssl rand -hex 32` | `<SET_IN_RENDER>` / `<STORE_IN_PASSWORD_MANAGER>` |
| `SUPABASE_URL` | Required (server integrations) | Server-side Supabase access | `<SET_IN_RENDER>` |
| `SUPABASE_SERVICE_ROLE_KEY` | Required (server integrations) | Service-role key — bypasses RLS, admin user provisioning (app_metadata.role). **SERVER-ONLY, never VITE_** | `<SET_IN_RENDER>` / `<STORE_IN_PASSWORD_MANAGER>` — rotate in Supabase Dashboard → Settings → API |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_PHONE_NUMBER` | Optional | Telephony / voice swarm | `<SET_IN_RENDER>` — Twilio Console → rotate there |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | Optional | Live audio rooms (listen/whisper/warm-transfer) | `<SET_IN_RENDER>` — LiveKit Cloud dashboard |
| `ELEVENLABS_API_KEY` / `ELEVENLABS_VOICE_ID_FOUNDER` | Optional | Voice synthesis | `<SET_IN_RENDER>` — ElevenLabs profile → API keys |
| `DEEPGRAM_API_KEY` | Optional | Speech-to-text | `<SET_IN_RENDER>` — Deepgram console |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Optional | LLM features (concierge, refusal analysis copy) | `<SET_IN_RENDER>` / `<STORE_IN_PASSWORD_MANAGER>` |
| `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` | Optional | Live flight/hotel search | `<SET_IN_RENDER>` — Amadeus for Developers |
| `ALLIANZ_API_KEY` | Optional | Live travel insurance quotes | `<SET_IN_RENDER>` |
| `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` | Optional | Card/bKash payments (BD) | `<SET_IN_RENDER>` — SSLCommerz merchant panel |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Optional | International card payments + webhooks | `<SET_IN_RENDER>` — Stripe dashboard → Developers → API keys |
| `WHATSAPP_CLOUD_API_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` | Optional | WhatsApp Cloud inbox | `<SET_IN_RENDER>` — Meta for Developers |

### Database password

The Supabase **database password** is not an env var in this repo — it
lives with the project owner. Retrieve/rotate: Supabase Dashboard →
Settings → Database → Reset database password. Store the new value in
`<STORE_IN_PASSWORD_MANAGER>`.

---

## 4. Creating staff users (Supabase `app_metadata.role`)

Staff authorization reads **`app_metadata.role` only** — it is writable
exclusively with the service-role key / admin tooling. `user_metadata`
is editable by the user and is **never trusted** for roles (a user who
sets `user_metadata.role = "super_admin"` themselves is denied).

Valid staff roles: `super_admin` · `senior_manager` · `work_permit_b2b` ·
`visa_consultant`. Portal access: `/admin` requires `super_admin`;
`/cockpit` requires any staff role.

Steps (server-side, using the service-role key from
`<STORE_IN_PASSWORD_MANAGER>`):

1. **Create the auth user** — Supabase Dashboard → Authentication →
   Users → "Add user" (email + password), or `POST
   {SUPABASE_URL}/auth/v1/admin/users` with the `Authorization: Bearer
   <SERVICE_ROLE_KEY>` header and `{ "email": "...", "password": "...",
   "email_confirm": true }`.
2. **Set the role claim** — in the same admin API call (or a follow-up
   `PUT {SUPABASE_URL}/auth/v1/admin/users/{user_id}`) send:
   `{ "app_metadata": { "role": "super_admin" } }`.
   - Dashboard alternative: open the user → *Raw App Metadata* → add
     `"role": "super_admin"` (App Metadata, **not** User Metadata).
3. **Mirror the staff directory row** (`public.users`) — insert/update
   with the service role: `{ id, email, full_name, role, department }`.
   A DB trigger (`003_rbac_role_source_app_metadata`) forces this row's
   `role` to `app_metadata.role` for non-service-role writes, so
   ordinary signups can never self-assign `super_admin`.
4. **Sign in** at `https://bssglobal.vercel.app/admin` (or `/cockpit`).
   The gate checks `app_metadata.role`; `super_admin` is required for
   `/admin`.
5. **Revoke access** by removing/changing `app_metadata.role` (and the
   `public.users` row) — sign-in is re-checked on every authentication.

Demo previews (no accounts): open `https://bssglobal.vercel.app/admin?demo=true`
— demo mode is per-session and never enabled by default in production.

---

## 5. Security checklist

- [ ] Supabase `service_role_key` rotated after any exposure and stored
      only in `<STORE_IN_PASSWORD_MANAGER>` + `<SET_IN_RENDER>`
- [ ] Supabase database password rotated after any exposure
- [ ] `JWT_SECRET` is a long random value (`openssl rand -hex 32`)
- [ ] No secret value has a `VITE_` prefix anywhere
- [ ] `VITE_DEMO_MODE` is empty on the production Vercel project
- [ ] `CORS_ORIGINS` contains only the production frontend + local dev
- [ ] RLS migration `003_rbac_role_source_app_metadata` is applied
      (signup can no longer self-assign roles)
