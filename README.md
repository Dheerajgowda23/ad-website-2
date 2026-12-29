# ADA Internship & Project Work Portal

Internship and project-work intake for the **Aeronautical Development Agency**, Bengaluru (a DRDO
lab). One pipeline, one codebase, one database — split across an internet zone and an air-gapped
intranet zone.

This repository covers **M0–M6**: the runnable skeleton, Prisma schema and migrations, the
zone-split login (M2), the referral → application → screening → seat → reporting → certificate
pipeline (M3–M5), and PDF documents, notifications, feature flags and CSV export (M6). See the
CODE-HANDOFF contract for the milestone list.

**Start with [`HANDOFF.md`](HANDOFF.md)** for the complete explanation: the paper process, the
online process, the role-by-role flow, the data model, and the gap list. The one-page office
version is [`docs/OFFICE-RUNBOOK.md`](docs/OFFICE-RUNBOOK.md). To run the portal on a Windows PC
**without Docker** (Node.js + PostgreSQL binaries), follow
[`docs/RUN-AND-DEPLOY.md`](docs/RUN-AND-DEPLOY.md).

```
apps/api            Express 5 + TypeScript, ZONE=public|internal, Prisma 6
apps/web-public     React 19 + Vite build for the internet (port 5173)
apps/web-internal   React 19 + Vite build for the intranet (port 5174)
packages/shared     Zod schemas, roles, permissions, state machine, code format
db/                 grants for the two Postgres roles
prisma              schema + first migration (apps/api/prisma)
```

## Offline install on an air-gapped Windows PC

The normal `docker compose up` below needs the internet (it pulls Postgres and builds the image).
For a PC with **no internet**, do not use it. Download the prebuilt bundle from the GitHub Release:

**https://github.com/Dheerajgowda23/ad-website-2/releases/latest**

- Asset: `ada-portal-offline-1.3.0.zip` (about 313 MB, contains both linux/amd64 images and
  `docs/WORKFLOW.md`).
- On any PC with internet: download it, then copy it to the intranet PC by USB.
- On the intranet PC: extract it, start Docker Desktop, then run
  `powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1`
- Open `http://localhost:4000` (students) and `http://localhost:4001` (staff).
- Prove the install, in one command:
  `docker compose -f docker-compose.intranet.yml --profile tools run --rm -T tools node /app/verify.mjs`
  (add `--student` to walk the whole public journey). Every line must say PASS.
- Test accounts, the 20 seeded applications (one per status), the step-by-step flow with the data to type, and what each check proves: [`docs/WORKFLOW.md`](docs/WORKFLOW.md).
- Full steps and troubleshooting: `README.txt` inside the zip.

The source code in this repository is not enough to run offline: Docker still needs the two image
tarballs, because it cannot download `node:22-slim` or `postgres:16-alpine` without internet.

## Run it

Everything in containers:

```bash
cp .env.example .env      # development values only
docker compose up -d      # db + migrate (one-shot) + both API zones
```

That gives `:4000` (public) and `:4001` (internal) from the **same image**, so the only difference
between the two services is `ZONE` and the Postgres role they connect as. Each zone also serves its
own built React app from that same origin, so the containers alone are a complete portal. Seed once,
inside the container (no Node.js needed on the host):

```bash
docker compose run --rm -T migrate npm run db:seed -w @ada/api
```

That prints one account per role, the three student sign-in codes, and 20 demo applications. With
Node.js installed you can run the same seed on the host: `npm install && npm run db:seed`.

Then open `http://localhost:4000` (public/students) and `http://localhost:4001` (staff). The Vite
dev servers are only for frontend work with hot reload, and proxy `/api` into the containers:

```bash
npm run dev:public        # :5173  internet zone
npm run dev:internal      # :5174  intranet zone
```

Running the API on the host instead of in containers:

```bash
npm run db:generate && npm run db:migrate
npm run dev:api:public    # :4000  ZONE=public   -> /api/public/* only
npm run dev:api:internal  # :4001  ZONE=internal -> /api/staff/* only
```

Notes on the compose stack:

- Containers reach Postgres at `db:5432`; the host uses `localhost:5433`. `docker-compose.yml`
  derives the in-container URLs from the service name, so the `localhost` URLs in `.env` are for
  host tools and tests only.
- `migrate` runs `prisma migrate deploy` as `portal_owner` and exits; both APIs wait for it. Schema
  changes never run as a zone role.
- The image installs `openssl`, without which Prisma cannot pick its query engine on a slim base.

## Test it on another laptop (from GitHub)

Nothing from the development machine is needed. The laptop needs internet once, Docker Desktop,
and Git. Every command below runs on the laptop.

Windows (PowerShell):

1. Install Docker Desktop and Git for Windows, then start Docker Desktop.
2. Clone the public repository and enter it:
   ```powershell
   git clone https://github.com/Dheerajgowda23/ad-website-2.git
   cd ad-website-2
   ```
3. Create the development env file:
   ```powershell
   Copy-Item .env.example .env
   ```
4. Build and start. The first run downloads the base images and compiles both React apps, so give
   it 5–10 minutes:
   ```powershell
   docker compose up -d --build
   ```
5. Wait until both zones report healthy (`docker compose ps`). If they do not, read
   `docker compose logs --tail=60 migrate api-public api-internal`.
6. Seed the test data inside the container:
   ```powershell
   docker compose run --rm -T migrate npm run db:seed -w @ada/api
   ```
   Keep the output: it lists the seven staff logins, the three student referral codes, and all 20
   demo applications with their dates of birth.
7. Open `http://localhost:4000` (students) and `http://localhost:4001` (staff).
8. Check the install:
   ```powershell
   docker compose --profile tools run --rm -T verify
   ```
   Every line must say PASS. Add `--student` to also walk the full student journey (the code is
   reusable by the same student, so repeat runs resume the existing application).

On macOS/Linux the only difference is step 3: `cp .env.example .env`.

What to type:

- **Staff:** `admin.hr@ada.gov.in`, then the mailbox code shown on screen (development mode). The
  other six roles are listed in `intranet-bundle/docs/TEST-DATA.md`.
- **Student:** `LRDE-26-DEMU-G476`, then `imran.sheikh@example.edu.in`, then the code shown on
  screen. The form opens with that student's details filled in.
- **Status check:** `ADA/INT/R/2026/0001` with date of birth `2003-04-18`.

To reset to the documented data: `docker compose down -v`, `docker compose up -d`, then run the
seed command from step 6 again. Full test-data reference (all roles, all 20 statuses, referral
codes, row counts): `intranet-bundle/docs/TEST-DATA.md`.

## Offline intranet install

The portal is deployed to an air-gapped PC from a single folder that contains the two Docker images,
the compose file, database init scripts, helper scripts (Windows PowerShell and Linux) and an
installation guide in PDF/DOCX:

```bash
./scripts/build-intranet-bundle.sh 1.3.0   # builds linux/amd64 images into intranet-bundle/
```

That command also copies [`docs/WORKFLOW.md`](docs/WORKFLOW.md) into the bundle's `docs/`, so the
same one page explains the flow on a PC with no internet.

On the intranet PC: `scripts/install.ps1` (Windows) or `scripts/install.sh` (Linux). Nothing is
downloaded or built there, and the PC needs no Node.js, npm or PostgreSQL — they are inside the image.
The only runtime a bare PC needs is Docker. The build machine keeps the Windows/Ubuntu installers
in `intranet-bundle/prerequisites/` (`scripts/fetch-prerequisites.sh` fills them in on a connected
machine), but the release zip does not include them — carry the Docker installer separately if the
target PC does not already have Docker. Full instructions:
`intranet-bundle/docs/ADA-Portal-Intranet-Installation-Guide.pdf`.
The remaining functional gaps are listed in `intranet-bundle/docs/GAP-ANALYSIS.md`.

## Email

OTP and notification email go through an SMTP relay (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASSWORD`, `SMTP_FROM`). With no relay configured, development shows the code on screen
(`ALLOW_DEV_OTP=true`) and production returns `503 EMAIL_UNAVAILABLE` rather than pretending to send.
Queued notifications are dispatched every 60 seconds when a relay is configured.

`COOKIE_SECURE` defaults to `true` when `PORTAL_ENV=production`; an intranet install served over plain
HTTP must set it to `false`, or the browser refuses the session cookie.

## Tests

```bash
docker compose up -d db   # required: the login-flow tests use a real Postgres
npm test
```

`tests/pg/login-flow.test.ts` drives referral redemption and email OTP against the real
Express app as the real runtime roles (`portal_public`, `portal_internal`), including a real
`session_public` / `session_staff` row. A missing table grant fails an assertion there instead of
surfacing as a 500 in the portal — revoke `SELECT ON sponsors FROM portal_public` and four tests go
red. The other suites stay hermetic (no database needed).

## The zone split, and how to check it

Two builds, two route trees, two processes off one image. `ZONE` decides which router is mounted:

| | Public | Internal |
|---|---|---|
| API process | `ZONE=public` :4000 | `ZONE=internal` :4001 |
| Mounted router | `/api/public/*` | `/api/staff/*` |
| DB role | `portal_public` | `portal_internal` |
| Session cookie | `ada.pub.sid`, table `session_public` | `ada.int.sid`, table `session_staff` |
| Users | students | ADA staff |

```bash
# An internal session cookie on the public host is 404 — the route does not exist.
curl -i http://localhost:4000/api/staff/config -H 'Cookie: ada.int.sid=<valid internal session>'
# HTTP/1.1 404 Not Found   {"error":{"code":"NOT_FOUND"},...}
```

The test suite asserts exactly that, using one shared session store so the internal cookie is
genuinely valid: `apps/api/tests/zone-split.test.ts`.

Sessions also carry the zone they were issued in, and a session whose claim disagrees with the
process is destroyed on arrival (`zoneClaimGuard`).

## Roles and permissions

One login page per zone; the account determines the role. No role dropdown, no role in any
payload — `requireStaff` loads the user row and `requirePermission` checks the matrix in
`packages/shared/src/permissions.ts`.

| Role | Zone | Permissions |
|---|---|---|
| `STUDENT` | public | application:read:own, application:edit:own, application:withdraw:own, document:upload:own, document:read:own, offer:respond:own |
| `SPONSOR` | internal | referral:create, referral:read:own, referral:revoke:own, trainee:read |
| `GUIDE` | internal | trainee:read, attendance:write, clearance:write |
| `DIRECTORATE_HEAD` | internal | directorate:read, directorate:confirm, topic:approve, seat:read, trainee:read |
| `ADMIN_HR` | internal | screening:read, screening:write, college_letter:verify, application:assign, application:return, application:reject, seat:read, seat:write, letter:issue, export:run, reporting:read, certificate:issue, user:manage, flag:manage, audit:read, committee:read, decision:read, config:read, config:write, referral:read:own |
| `COMMITTEE` | internal | committee:read, committee:score |
| `DIRECTOR` | internal | screening:read, seat:read, committee:read, decision:read, decision:approve, capacity:override, audit:read, certificate:issue, config:read |
| `SECURITY` | internal | security:queue:read, pass:issue, document:verify |

`ADMIN_HR` is deliberately one role: casework and configuration on one dashboard. `DIRECTOR` is a
separate person with the approve/reject power and read-only access elsewhere.

A `COMMITTEE` account gets **403** on `/api/staff/config` because it holds neither `config:read`
nor `config:write` — `apps/api/tests/rbac.test.ts`. The same test sends `role: "ADMIN_HR"` in the
body and still gets 403.

## Seeded accounts

`npm run db:seed` prints the table below and three fixed `LRDE-26-…` student sign-in codes, each
with a pre-filled student profile behind it:
`LRDE-26-DEMU-G239` (Sneha Kulkarni), `LRDE-26-DEMU-G476` (Imran Sheikh) and `LRDE-26-DEMP-G58D`
(Divya Menon), all `@example.edu.in`.

| Role | Email |
|---|---|
| ADMIN_HR | admin.hr@ada.gov.in |
| DIRECTOR | director@ada.gov.in |
| COMMITTEE | committee@ada.gov.in |
| SECURITY | security@ada.gov.in |
| GUIDE | guide@ada.gov.in |
| DIRECTORATE_HEAD | dh.lrde@ada.gov.in |
| SPONSOR | sponsor.lrde@ada.gov.in |

Students have no account: they redeem a referral code with their own email.

`ALLOW_DEV_OTP=true` (development only, refused when `PORTAL_ENV=production`) returns the freshly
minted OTP in the API response so both login screens are demonstrable without a mail server. The
screens show them in a dashed "development code" box.

## Login flows

**Staff (intranet).** The official address on the account → six-digit OTP to that mailbox → signed
in. ADA staff use @ada.gov.in; a sponsor from another DRDO lab uses their own official address. A
new session id is minted at the end. There is no authenticator step (staff have no mobile access on the intranet).
No password exists, and the LDAP/AD seam is left open rather than built.

**Student (public).** Referral code → preview of who referred them → email OTP → the code is
bound to the first verified email in a single transaction and an application is created in
`IN_PROGRESS`. The public session is scoped to that one application.

## Rules carried by the schema

- Only the Aadhaar first 2 and last 4 digits (`aadhaar_first2`, `aadhaar_last4`) plus a keyed
  `aadhaar_ref_hash`; the full number is never stored (`maskAadhaar` shows `48XXXXXX8873`).
- No college account, no college login, no college email — the college letter is a scanned upload.
- `application_revisions` is append-only; `applications.revision` is the optimistic guard.
- Soft deletes (`deleted_at`) on every table that could otherwise be destroyed.
- `audit_log` on every transition: login success/failure, referral redemption, application
  creation, permission denial, flag change — with actor, role, IP, before/after, reason.
- `zone_events` records zone mismatches, foreign origins and permission denials.
- Referral codes are stored as HMAC-SHA256 with a server-side pepper; one generic error for
  invalid, expired, used and revoked.
- Application numbers are `ADA/INT/R|O|P/<year>/<0001>` from the `application_no_seq` sequence,
  allocated inside the submission transaction (M3+).

## Documents

Uploads are real files on a mounted volume (`FILE_STORAGE_DIR`, default `./data/files`; the compose
stacks use the `ada_files` volume). Each file is written under a content-hashed key, recorded with
its sha256, and versioned; documents are soft-deleted, never overwritten. Students can download only
their own application's documents; staff downloads need `screening:read` and write an audit row.
There is a 10 MB cap.

Every file is encrypted at rest with AES-256-GCM (`FILE_ENCRYPTION_KEY`, falling back to
`SESSION_SECRET` on a dev install), because an Aadhaar scan must not sit readable on the disk. Keep
that key with your backups: a restore without it cannot decrypt a single document.

Virus scanning (ClamAV) and signed short-lived links are **not** wired yet, so uploads carry
`scan_status = PENDING` rather than pretending to be clean. This is the remaining M7 hardening item,
and uploads from outside ADA should not be enabled before it is. See
`intranet-bundle/docs/GAP-ANALYSIS.md`.

## Not in this milestone

Still open: ClamAV quarantine/scanning, WAF rules, row-level security policies, background jobs
(`pg-boss`), LDAP/AD sign-in, a public login for other-DRDO-lab sponsors, Playwright end-to-end
flows, printable committee/reporting packets, fingerprint attendance devices, and the handoff §13
backlog (SMS, payments, eSign, bilingual UI, analytics, plagiarism checks).
