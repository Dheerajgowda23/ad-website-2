# ADA Internship Portal — Engineering Handoff

**Audience:** an AI coding agent (Claude / Codex / similar) picking this repository up cold.
**Last updated:** 4 December 2026
**Repository:** https://github.com/Dheerajgowda23/ad-website-2 (branch `main`, public)
**Last commit covered:** `55a696e` — *Seed and verify the demo database from containers*
**Product version:** app `0.1.0`; offline release tag `intranet-v1.0.0`

Read this file top to bottom before changing anything. Then read, in this order:

1. `.cloud-attachments/2ccff2834e3453dc0aeef7ac6fc2f3360c5fa8d3393397d0810e9f1ae67d7803.txt` — the original implementation contract (product rules, state machine, milestones). **This is the source of truth for policy.**
2. `README.md` — how the repo runs, permissions matrix, seeded accounts.
3. `intranet-bundle/docs/GAP-ANALYSIS.md` — the previous gap audit. Treat it as *mostly* accurate but stale in two places (see §10.3, item 19).
4. `intranet-bundle/docs/TESTING.md` and `TEST-DATA.md` — how to exercise the running system.

---

## 1. What this is

ADA (Aeronautical Development Agency, Bengaluru, a DRDO laboratory) runs internship and project-work training on paper. This project digitises that pipeline:

- **Students** apply from the internet, but only with a **referral code** issued by an ADA/DRDO employee. There is no open registration and no "Apply" button.
- **ADA staff** work on an air-gapped intranet: Admin & HR, Director, committee members, guides, directorate heads, security, and sponsors.
- One database serves both populations under two different PostgreSQL privilege levels.

One pipeline, one codebase, one database. Seats: **50 UG and 25 PG concurrently**. No stipend, no fee.

### Non-negotiable product rules (do not "improve" these)

| # | Rule |
|---|---|
| 1 | Referral-only entry. No self-application, no open channel. `entry_channel = OPEN` exists in the schema but stays disabled. |
| 2 | No college accounts, college logins or signed college links. The college signature is on paper, scanned, uploaded by the student, and verified by a human in Admin & HR. |
| 3 | `ADMIN_HR` is **one** role, one login, one dashboard. Never split it into Admin and HR. |
| 4 | `DIRECTOR` is a separate person with only the approve/reject power (plus read-only visibility). |
| 5 | Store **no full Aadhaar number** — last four digits plus a keyed hash only. Mask everywhere, including PDFs. |
| 6 | Never trust a role, status, application number or ownership claim from the client. Every route derives them from the server session. |
| 7 | Every status change and every student edit writes an `audit_log` row (actor, role, IP, before, after, reason). |
| 8 | Students can edit after submitting, but every save is an immutable revision, and editing locks when screening starts. |
| 9 | Documents are versioned and hash-referenced, never overwritten or hard-deleted. Soft delete only. |
| 10 | An application cannot pass screening without a verified, signed college letter. Verification is a recorded human act. |

**Legal/product blocker:** the referral-only flow contradicts the signed guidelines, which still describe college Principals forwarding applications by post. Written approval from the Director (Admin & HR) is required before this is announced as the official process. Build and demo it; do not present it as policy until that approval exists.

---

## 2. Status at a glance

| Area | State |
|---|---|
| Milestones M0–M6 | Implemented |
| Test suite | **44 tests**, last full run green (27 Nov 2026) |
| Offline Windows/Linux bundle | Built, verified end to end, published as a GitHub Release asset |
| Dev stack | `docker compose up -d --build`, two zones on `:4000` / `:4001` |
| Seed data | 7 staff accounts, 3 student codes, 20 applications (one per pipeline status) |
| M7 hardening | Partial: encrypted files + security-event alerting exist; no antivirus, no RLS, no WAF |
| CI | None |
| E2E browser tests | None |

**Verified on 27 Nov 2026** against a clean database on the dev compose stack:

- Container seed produced 7 users / 23 students / 20 applications / 5 referral codes.
- `verify` script: every check PASS (staff 3-step login, role gates, CSRF, 20/20 statuses).
- `--student` journey: redeem → OTP → pre-filled form → reuse refused.
- All 20 status lookups matched; wrong DOB returned `APPLICATION_NOT_FOUND`.
- Certificate `ADA/CERT/2026/0017` verified and its PDF returned 200.
- Offline bundle installer exited 0, both zones healthy, images load as `linux/amd64`.

---

## 3. Repository map

```
ada2/
├── apps/
│   ├── api/                     Express 5 + TypeScript API (one image, two ZONES)
│   │   ├── prisma/schema.prisma 26 models, enums, snake_case table/column @map
│   │   ├── prisma/migrations/   the only migration path; owner role applies it
│   │   ├── src/
│   │   │   ├── app.ts           builds the HTTP app for one zone
│   │   │   ├── index.ts         boot, SPA serving, intervals (alerts/sweep/mail)
│   │   │   ├── config/          env validation, --zone argument
│   │   │   ├── middleware/      auth, zone claim, same-origin/CSRF, feature flags
│   │   │   ├── routes/public/   auth, application, public-info (status/cert/guidelines)
│   │   │   ├── routes/internal/ staff auth, casework, referrals, config, users
│   │   │   ├── services/        all business rules and state transitions
│   │   │   ├── lib/             crypto, totp, session, mailer, http, pdf, logger
│   │   │   ├── seed.ts          deterministic demo/test data
│   │   │   └── scripts/         totp, totp:enroll, issue-code CLIs
│   │   └── tests/               44 Vitest tests (hermetic + Postgres-backed)
│   ├── web-public/              React 19 + Vite (internet zone). 6 public pages + student flow
│   └── web-internal/            React 19 + Vite (intranet zone). Login + one dashboard
├── packages/shared/             Zod schemas, roles, permissions, status machine, code formats
├── db/                          grants.sql + init-roles.sh for the two runtime roles
├── intranet-bundle/             offline deliverable: compose, images*, docs, scripts, db init
├── scripts/                     bundle build, docs build, prerequisites fetch
├── docs/ui/            current UI screenshots (see §13)
├── docker-compose.yml           dev stack (+ tools-profile `verify` service)
├── Dockerfile.api               multi-stage: builds shared + both SPAs, runs API
├── .env.example                 every environment variable, dev values
└── README.md                    run instructions + permissions + test accounts
```

`*` `intranet-bundle/images/`, `prerequisites/`, `source/`, `SHA256SUMS.txt` and the release zip are gitignored. They exist only on the build machine and in the release asset.

### Layer responsibilities

- **Routes** validate input with shared Zod schemas, enforce `requirePermission`, and call one service function.
- **Services** own every state transition, transaction, audit row and notification. A route never sets `status` directly.
- **`packages/shared`** is the single source for role/permission/status/format logic used by the API, both UIs and tests.
- **Middleware:** `zoneClaimGuard` destroys a session whose zone claim disagrees with the process; `sameOriginGuard` blocks foreign `Origin` on mutating requests; `requirePermission` resolves the role from the DB session, never from the body.

---

## 4. Zones and auth

| | Public (internet) | Internal (intranet) |
|---|---|---|
| UI build | `apps/web-public` | `apps/web-internal` |
| API boot | `ZONE=public` | `ZONE=internal` |
| Mounted API | `/api/public/*` only | `/api/staff/*` only |
| DB role | `portal_public` | `portal_internal` |
| Users | students, public checks | all staff roles |
| Dev port | 4000 (Vite 5173) | 4001 (Vite 5174) |

The staff router is **not registered at all** in the public process, so `/api/staff/*` returns 404 there, not 403. A valid internal cookie copied to the public host is also 404 (`apps/api/tests/zone-split.test.ts`).

### Login flows

**Staff (internal, 3 steps):** ADA email (`@ada.gov.in` only) → 6-digit email OTP → TOTP from an enrolled authenticator. No password. First sign-in for an account without TOTP enrols it in place: after the email OTP the API returns a QR/secret in a signed pending token, and the user proves one code. A new session ID is minted after privilege change.

**Student (public, 2 steps):** referral code → preview (sponsor, lab, level, year) → email OTP. The first verified email owns the code. Redemption creates the student + application in one transaction, with `status = IN_PROGRESS`.

Sessions are PostgreSQL-backed (`connect-pg-simple`, tables `session_public` / `session_staff`) and revocable. Cookies are zone-scoped and `Secure` by default in production; a plain-HTTP intranet install must set `COOKIE_SECURE=false`.

### Permissions

Authorisation lives in `packages/shared/src/permissions.ts`. The full matrix is also in `README.md`. Important shapes:

- `ADMIN_HR`: casework + configuration + users + audit (20 permissions).
- `DIRECTOR`: `decision:approve`, `capacity:override`, read-only elsewhere.
- `COMMITTEE`: only `committee:read`, `committee:score`.
- `SECURITY`: reporting queue, document verification, pass issue.
- `SPONSOR`: create/read/revoke own referrals.
- `GUIDE`: attendance + clearance on assigned trainees.
- `DIRECTORATE_HEAD`: own directorate, topic approval, capacity confirmation.

A `COMMITTEE` account gets 403 on `/api/staff/config`; sending `role: "ADMIN_HR"` in the body changes nothing (`apps/api/tests/rbac.test.ts`).

---

## 5. Data model and state machine

`apps/api/prisma/schema.prisma` defines 26 models. Table and column names are snake_case via `@map`; use those names in SQL (`applications`, `application_no`), not the Prisma model names.

Core tables:

```
users, directorates, labs, sponsors, intake_years, referral_codes, students,
applications, application_revisions, documents, reviews, committee_assignments,
directorate_assignments, offers, joining, attendance, certificates,
audit_log, notifications, files, feature_flags, zone_events,
session_public, session_staff, otp_challenges
```

Constraints that matter:

- One application per student per intake year (unique on `email + intake_year`, and on `aadhaar_ref_hash + intake_year`).
- Application number `ADA/INT/R|O|P/<year>/<0001>` allocated from the Postgres sequence `application_no_seq` inside the submission transaction.
- Seats separate **reserved** (offer issued) from **occupied** (offer accepted). Referrals may outnumber seats.
- Applications are never hard-deleted; `deleted_at` + audit row.
- Referral codes are stored as HMAC-SHA256 only. Plaintext exists once, at issue.

### Status machine

`packages/shared/src/status.ts` is authoritative. Twenty statuses:

```
INVITED → IN_PROGRESS → SUBMITTED ⇄ RETURNED_FOR_CORRECTION
SUBMITTED → HR_SCREENING → COMMITTEE_REVIEW → DIRECTOR_DECISION
          → OFFER_ISSUED → ACCEPTED → DOCUMENT_VERIFIED → SECURITY_PASS
          → IN_TRAINING → COMPLETED → CERTIFICATE_ISSUED
```

Side exits: `REJECTED_ELIGIBILITY`, `NOT_RECOMMENDED`, `REJECTED`, `EXPIRED`, `WITHDRAWN`, `CANCELLED`.

- `HR_SCREENING` means "Admin & HR screening"; the name is kept for schema continuity.
- Students may edit only `SUBMITTED` or `RETURNED_FOR_CORRECTION`. Opening the packet locks edits.
- Committee quorum defaults to 2 (`COMMITTEE_QUORUM`), capped by assigned members; any `NOT_RECOMMEND` stops the packet.
- A sponsor cannot review their own referral (`CONFLICT_OF_INTEREST` 403).
- An offer whose reporting date passes is swept hourly to `CANCELLED` with a `NO_SHOW` reason (`sweepNoShows`).

---

## 6. What is built

### Public zone (`apps/web-public`)

- Landing page with real ADA/DRDO crests, two CTAs (Redeem & Apply, Track Application), how-to-apply, 9-stage tracker, eligibility/capacity/duration facts.
- Guidelines, FAQ, Downloads (links live Annexure II PDF and generated documents).
- Status check by application number + DOB.
- Certificate verification by serial (and PDF download).
- Referral redemption, student email OTP, session.
- Five-step application form (personal, academic, project, documents, review) with Save Draft / Save & Next, 150-word synopsis counter, date rules (start ≥ today + 30 days, DOB ≤ today, UTC-safe), uploads, submit.
- Editable-after-submit view with revisions, withdraw, offer accept/decline, document downloads.
- Generated PDFs: application summary, offer letter, certificate; recommendation-letter template.
- Date handling is UTC throughout (`isoDay`/`addDays`/`addWeeks` in `application.tsx`); do not reintroduce local-time date math.

### Internal zone (`apps/web-internal`)

One login page and one dashboard with permission-gated tabs:

| Tab | What it does |
|---|---|
| Applications Inbox | 20 seeded cases, status filters, search, CSV export, bulk return/reject/remind, packet dialog |
| Packet dialog | Student profile, academic/project data, documents, revisions, actions: verify college letter, start HR screening (locks edits), assign directorate/committee, return, reject, committee score, Director decision, document verification, security pass, attendance, clearance, certificate, Packet PDF |
| Referral Manager | Sponsor's codes, states, revoke, anomalies (Admin & HR) |
| Seat Ledger | UG/PG capacity, reserved vs occupied, per-directorate breakdown |
| Attendance Report | Monthly report, CSV export, CSV import (up to 500 rows, per-row errors) |
| Audit Trail | Full audit log with actor, action, entity, IP |
| Staff & Access | Create/deactivate staff, reset authenticator, last-admin lockout guard |
| Sponsors | Other-DRDO-lab sponsor queue, verify/reject |
| Account & Role | Session identity + effective server permissions |

Backend capabilities behind those screens: staff OTP + TOTP + enrolment; referral issue/redeem/revoke/quota/anomalies; screening and decisions with reasons; offers and acceptance; reporting-day documents and passes; monthly attendance; certificates with serial + QR; PDFs; CSV exports; audit; feature flags API; user administration; security-event alerting; no-show sweep.

### Deliberately not built (scope fences — do not "helpfully" add)

Stipend/payments, eSign, SMS, mobile app, analytics, chat, translations, public API, college accounts/links, Aadhaar API integration, splitting `ADMIN_HR`, open application channel.

---

## 7. Running it

### Development (needs internet once)

```bash
cp .env.example .env
docker compose up -d --build          # db + migrate + api-public + api-internal
docker compose run --rm -T migrate npm run db:seed -w @ada/api
```

- Students: http://localhost:4000
- Staff: http://localhost:4001
- Postgres from the host: `localhost:5433`
- Vite hot reload (optional): `npm run dev:public` (:5173) and `npm run dev:internal` (:5174), proxying `/api` to the containers.

Verify:

```bash
docker compose --profile tools run --rm -T verify
docker compose --profile tools run --rm -T verify --student   # consumes one referral code
```

Reset (destructive):

```bash
docker compose down -v
docker compose up -d
docker compose run --rm -T migrate npm run db:seed -w @ada/api
```

### Tests

```bash
docker compose up -d db
npm test
```

44 tests: hermetic RBAC/zone/TOTP/PDF suites plus Postgres-backed login and workflow-lifecycle suites. The Postgres tests run as the real runtime roles, so a missing grant fails an assertion instead of surfacing as a 500. They clean up their own rows; they use the dev database, not a separate one.

### Environment variables

`apps/api/src/config/env.ts` validates everything at boot and refuses to start half-configured. Key values:

- `SESSION_SECRET` (≥24), `OTP_PEPPER`, `REFERRAL_HMAC_PEPPER`, `TOTP_PEPPER` (≥16).
- `ALLOW_DEV_OTP=true` returns OTP/TOTP codes in API responses. **Must be false in production.**
- `COOKIE_SECURE` — set `false` on a plain-HTTP intranet.
- `FILE_ENCRYPTION_KEY` — AES-256-GCM key for documents; falls back to `SESSION_SECRET` in dev. Lose it and backups cannot be decrypted.
- `COMMITTEE_QUORUM` (default 2).
- `SMTP_*` — without a relay, production OTP returns `503 EMAIL_UNAVAILABLE`.
- `WEB_DIST` — optional explicit path to the built SPA.

---

## 8. Test data

Everything is created by `apps/api/src/seed.ts`, deterministically and re-runnably (upserts). Full reference: `intranet-bundle/docs/TEST-DATA.md`.

Staff (internal `:4001`), email → on-screen OTP → TOTP:

| Role | Email | TOTP secret |
|---|---|---|
| ADMIN_HR | `admin.hr@ada.gov.in` | `M3XBWA3HB5HLZ5UW3J4PAZUNLKIZHUXE` |
| DIRECTOR | `director@ada.gov.in` | `77QB77BYP6BRS6OI7PNMQGRUCUUBDG2E` |
| COMMITTEE | `committee@ada.gov.in` | `YP2RC4YZOXEKK4Y66TZOUMFIZDZJBUBR` |
| SECURITY | `security@ada.gov.in` | `T5RU4PGFJB7DVUF46Z4CLWPAUEUUXN3R` |
| GUIDE | `guide@ada.gov.in` | `IU3F24RB5Q4K4GGMFNCBG2DTNBXNVGRY` |
| DIRECTORATE_HEAD | `dh.lrde@ada.gov.in` | `U75B224ETPX66BQIH2MQ6XZQCYQDAL5Z` |
| SPONSOR | `sponsor.lrde@ada.gov.in` | `76NC4WK45CHCNR4SNDY2QJZEESMJSFCJ` |

Students (public `:4000`): `LRDE-26-DEMU-G239` (Sneha Kulkarni, DOB 2003-02-11), `LRDE-26-DEMU-G476` (Imran Sheikh, 2002-07-19), `LRDE-26-DEMP-G58D` (Divya Menon, 2000-12-08). All `@example.edu.in`.

Status check: `ADA/INT/R/2026/0001` + `2003-04-18`.

Seeded volume: 20 applications (one per status, all at LRDE), 7 offers, 18 documents (5 verified), 4 security passes, 6 attendance months, 10 reviews, 1 certificate, 5 referral codes (3 ready, 1 revoked, 1 expired). Counts and SQL queries are in `TEST-DATA.md`.

Seed quirks worth knowing:

- TOTP secrets are derived from the email — a development convenience, never how a real secret is generated.
- Seeded referral codes do not consume the sponsor's 3-per-year quota.
- If the database already contains a colliding demo application number, the seed moves that case to the `90xx` block; always use the number the seed prints.
- The seed is idempotent but **does not delete** extra rows created by manual testing. `down -v` is the only true reset.

---

## 9. Offline intranet delivery

The office PC has no internet. Do **not** run plain `docker compose up` there: it tries to pull `node:22-slim` and `postgres:16-alpine`. Use the bundle.

- Release: https://github.com/Dheerajgowda23/ad-website-2/releases/tag/intranet-v1.0.0
- Asset: `ada-portal-offline-1.0.0.zip`, 323,722,216 bytes, SHA-256 `7a147baa751cf2c16c57be5df9f44ca3bb8be1d33e0f07a74d954f5cf145950e`.
- On the PC: extract, start Docker Desktop, then `powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1` (or `./scripts/install.sh`).
- `intranet-bundle/docker-compose.intranet.yml` sets `pull_policy: never` on every service, so a missing image fails fast instead of reaching for the network.
- The installer loads images, writes `.env` with random secrets, starts the stack, waits for health, seeds, and writes `seed-output.txt`.
- Host ports: public 4000, internal 4001, Postgres 5433 (bound to `127.0.0.1`).
- Scripts: `install`, `start`, `stop`, `status`, `backup`, `restore`, `enroll-totp`, `issue-referral`, `verify`.
- Rebuild the bundle with `./scripts/build-intranet-bundle.sh 1.0.0` (needs internet; rebuilds `linux/amd64` images).
- `intranet-bundle/README.txt` is the end-user troubleshooting page; the PDF/DOCX/MD guide is generated by `scripts/build-intranet-docs.py`.

**Packaging quirk:** the release zip intentionally contains only images, db, scripts, docs, compose, README and `.env.example`. It does **not** contain `prerequisites/` or `source/`, and `SHA256SUMS.txt` excludes them so checksums verify on the intranet PC. README's sentence claiming the Docker installers travel in the bundle is therefore wrong for the zip; fix that when convenient.

---

## 10. What still needs work

### 10.1 Blocking before real use

| # | Gap | Where / what |
|---|---|---|
| 1 | **No virus scanning or quarantine** | Files are AES-256-GCM encrypted at rest and versioned, but `scan_status` stays `PENDING` forever. Add ClamAV (or equivalent) plus a `PENDING → CLEAN/INFECTED` transition before accepting untrusted uploads. |
| 2 | **No row-level security** | Two least-privilege roles and explicit grants exist (`db/grants.sql`), but isolation between directorates relies on application code. Add RLS for `applications`, `students`, `documents`, `reviews` before delegated administration. |
| 3 | **No configuration screen** | `/api/staff/config` and the `staff_config_ui` flag exist, but the internal dashboard has no tab for them. Feature flags, intake year, capacity and reason codes are not editable in the UI. This is a visible product gap. |
| 4 | **Other-lab sponsors have no public portal** | `ROLE_ZONE.SPONSOR = internal`, so a non-ADA nodal officer cannot self-serve. Their account must be created by Admin & HR and verified in the Sponsors tab. Decide: build the limited public sponsor portal or record the v1 decision. |
| 5 | **Background jobs are in-process intervals** | Notification dispatch (60 s), security alerts (5 min) and no-show sweep (1 h) run inside the internal API process. Fine for one container; duplicates sends and has no retry/backoff if you scale horizontally. The contract chose `pg-boss`; either adopt it or document the single-instance constraint. |
| 6 | **No rehearsed restore on the real host** | `scripts/backup.ps1` / `restore.ps1` exist and are scripted, but no restore has been performed against production-like data. Do one and record it. |
| 7 | **Legal approval** | Referral-only vs the signed guidelines (§1). Not a code change; do not announce the portal as the official process until approved. |

### 10.2 Screens and flows still thin

| # | Gap | Detail |
|---|---|---|
| 8 | Printable reporting-day checklist | Security needs a sheet to tick at the desk; data exists in the packet, not as a printable form. |
| 9 | Printable committee packet + revision diff | Scoring works; there is no single print-formatted packet, and earlier revisions are not diffed in the UI. |
| 10 | Missing hosted downloads | Annexure I, undertaking format, application format and certificate format are not hosted; only guidelines, Annexure II and generated documents are. |
| 11 | Reason codes / templates / caps not configurable | `return_for_correction_days`, `edit_cap_per_day`, reason codes and letter templates are not exposed in configuration. |
| 12 | Sponsor visibility is partial | The sponsor sees codes and states; "every edit by their student" is not surfaced as a per-student timeline. |

### 10.3 Engineering

| # | Gap | Detail |
|---|---|---|
| 13 | No browser E2E | All 44 tests are API-level. Add Playwright for (a) redeem → submit → edit lock, (b) Admin & HR screen → decision. |
| 14 | No CI | No GitHub Actions. A working build script exists (`scripts/build-intranet-bundle.sh`) but nothing runs typecheck/tests on push. |
| 15 | `dashboard.tsx` is 2,063 lines | One component with eight tabs and all dialogs. Split by tab before adding features; it is the main maintenance risk in the UI. |
| 16 | No object storage / signed URLs | Documents live on a mounted volume, encrypted, served by authenticated routes. Fine for one host; revisit for multi-host. |
| 17 | No separate test database | Postgres tests use the dev database and clean up their own rows. A dedicated `ada_portal_test` would remove that coupling. |
| 18 | Accessibility audit | Semantic markup and labels exist, but no axe/Lighthouse audit or keyboard pass has been recorded. |
| 19 | Stale docs | `GAP-ANALYSIS.md` still says security alerting is missing (it exists: `alert.service.ts`) and says 23 tests (there are 44). Update it or defer to this file. |

### 10.4 Known traps for the next agent

- **Do not add a status or role field to any request schema.** Transitions belong in services; roles come from the session.
- **Do not add an open registration path** or a public "Apply" button, even as a demo.
- **Do not split `ADMIN_HR`.**
- **UTC only** in date logic. The student form previously had an IST off-by-one; it was fixed with `isoDay`/`addDays`/`addWeeks`. Keep it that way.
- **Table names in SQL are snake_case** (`applications`, `application_no`), not the Prisma model names.
- **`HR_SCREENING` keeps its historical name.**
- **Document keys are content-hashed and immutable**; uploads create new versions. Never overwrite or hard-delete.
- **STUDENT sessions are scoped to one application**; all public queries must filter by the session's `applicationId`.
- **Public zone has no staff router at all**; do not "hide" internal links instead of splitting the build.
- **The dev image tag is `ada-portal-api:dev`; the release image is `ada-portal-api:1.0.0`.** The intranet compose defaults to `1.0.0` via `ADA_IMAGE_TAG`.
- **`.env` is never committed.** The release installer generates random secrets per host.
- **`ALLOW_DEV_OTP` must be false in production**; otherwise OTPs and TOTP codes are returned to the client.
- **`FILE_ENCRYPTION_KEY` must be backed up with the database.** Without it, restored documents are unreadable.

---

## 11. Suggested next steps

Do these in order; each is independently shippable.

1. **Close the visible product gap:** add a Configuration tab to `dashboard.tsx` backed by the existing `/api/staff/config` and `/api/staff/users` APIs (flags, intake year, capacity, reason codes, caps). Gate it on `config:write`.
2. **M7 upload security:** quarantine directory + ClamAV service in compose, `scan_status` transitions, reject `INFECTED`, signed/short-lived download tokens, and a document panel in the packet.
3. **RLS migration** for `applications`, `students`, `documents`, `reviews`, with tests that prove one directorate cannot read another's rows.
4. **Durable jobs:** move notification dispatch, alerts and no-show sweep to `pg-boss` (already the contracted choice) or explicitly document single-instance operation.
5. **Playwright** for the two critical flows, wired into a minimal GitHub Actions workflow (`typecheck`, `test`, `build`).
6. **Printable artefacts:** reporting-day checklist and committee packet, print CSS, no new dependencies.
7. **Split `dashboard.tsx`** into per-tab modules before adding more screens.
8. **Rehearse backup/restore on the office PC**, then update `TESTING.md` with the observed times.

---

## 12. Useful commands

```bash
# typecheck everything
npm run typecheck

# API tests (needs Postgres)
docker compose up -d db && npm test

# seed / reset
docker compose run --rm -T migrate npm run db:seed -w @ada/api
docker compose down -v && docker compose up -d

# inspect the database (dev)
docker compose exec -T db psql -U portal_owner -d ada_portal
# inside psql: \dt, then select application_no, status from applications;

# print a TOTP code for a seeded account
npm run totp -w @ada/api -- admin.hr@ada.gov.in

# enrol a real authenticator (rotates the secret, writes audit)
npm run totp:enroll -w @ada/api -- person@ada.gov.in --qr /tmp/person.png

# build the offline bundle (internet + buildx required)
./scripts/build-intranet-bundle.sh 1.0.0

# regenerate the PDF/DOCX/MD installation guide
.tools/venv/bin/python scripts/build-intranet-docs.py
```

---

## 13. Screenshots

Current UI, captured from the running demo stack on 27 Nov 2026. Use these to judge visual state; they show demo data only.

| File | What it shows |
|---|---|
| `docs/ui/01-public-landing.jpeg` | Public landing: crests, two CTAs, eligibility facts |
| `docs/ui/02-status-check-form.jpeg` | Status check form (application number + DOB) |
| `docs/ui/03-status-check-result.jpeg` | Status result card (candidate, lab, stage) |
| `docs/ui/04-staff-login-email-otp.jpeg` | Staff login step 2 with development code box |
| `docs/ui/05-staff-login-totp.jpeg` | Staff login step 3 (authenticator) |
| `docs/ui/06-staff-applications-inbox.jpeg` | Admin & HR inbox with status filters and 20 cases |
| `docs/ui/07-application-packet.jpeg` | Packet dialog with actions, profile, documents, revisions |

---

## 14. Appendix: API surface (summary)

**Public** (`/api/public`):

- `POST /auth/redeem`, `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/logout`
- `GET /application`, `POST /application/submit`, `POST /application/withdraw`, `POST /application/offer/respond`
- `POST /application/documents`, `GET /application/documents/:id/download`
- `GET /application/documents/recommendation-template`
- `GET /application/documents/summary-pdf`, `/application/documents/offer-letter`, `/application/documents/certificate`
- `GET /info/status-check`, `GET /info/certificates/verify/:serialNo`, `GET /info/certificates/:serialNo/pdf`
- `GET /info/guidelines`, `GET /info/guidelines/annexure-blank`

**Internal** (`/api/staff`):

- `POST /auth/email/request`, `/auth/otp/verify`, `/auth/totp/verify`, `/auth/totp/enrol`, `/auth/logout`
- `GET /me`
- `GET /casework/applications`, `/applications/:id`, `/applications/:id/summary-pdf`, `/offer-pdf`, `/certificate-pdf`
- `POST /casework/applications/bulk`, `/applications/:id/verify-letter`, `/screen`, `/return`, `/reject-eligibility`, `/assign`, `/review`, `/decide`, `/verify-joining`, `/issue-pass`, `/attendance`, `/complete`, `/certificate` (each under `/applications/:id/`)
- `GET /casework/export/csv`, `/seats/ledger`, `/audit`, `/attendance/report`, `/attendance/export.csv`, `/meta/*`
- `POST /casework/attendance/import`, `/maintenance/sweep-no-shows`
- `GET/POST /referrals`, `GET /referrals/my`, `POST /referrals/:codeId/revoke`, `GET /referrals/anomalies`
- `GET /config`, `PUT /config/flags/:key`
- `GET/POST /users`, `PATCH /users/:id`, `POST /users/:id/reset-authenticator`, `GET /users/sponsors`, `POST /users/sponsors/:id/verify`

Exact paths, schemas and permission checks are in `apps/api/src/routes/**` and `packages/shared/src/**`.

---

## 15. Where the truth lives

| Question | File |
|---|---|
| Why the product works this way; policy rules | `.cloud-attachments/…txt` (contract) |
| Roles, permissions | `packages/shared/src/permissions.ts`, `roles.ts` |
| Statuses and allowed transitions | `packages/shared/src/status.ts` |
| Input validation shared by UI and API | `packages/shared/src/portal-schemas.ts`, `auth-schemas.ts` |
| Business rules and transitions | `apps/api/src/services/*` |
| Demo/test data | `apps/api/src/seed.ts` |
| Verification script | `intranet-bundle/scripts/verify.mjs` |
| Offline install | `intranet-bundle/README.txt`, `docs/ADA-Portal-Intranet-Installation-Guide.*` |
| Test data reference | `intranet-bundle/docs/TEST-DATA.md` |
| Test procedures | `intranet-bundle/docs/TESTING.md` |
| Gap audit (partly stale) | `intranet-bundle/docs/GAP-ANALYSIS.md` |
