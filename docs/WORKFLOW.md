# ADA Portal — Workflow, Test Data and Test Guide

One page for two questions:

1. **What is the complete flow?** Every step, in order, with the exact data to type at each step and the database row it writes.
2. **How do I test everything?** The test accounts, the 20 seeded cases, the automated checks and the manual checklist for each role.

Background (paper process, rules, gaps) is in [`HANDOFF.md`](../HANDOFF.md). This page is the working script you keep open while you click.

---

## Part A — Start the portal

Two zones run from one codebase and one database.

| | Students (public) | Staff (intranet) |
|---|---|---|
| URL, `npm run dev` | `http://localhost:5173` | `http://localhost:5174` |
| URL, containers | `http://localhost:4000` | `http://localhost:4001` |
| API process | `ZONE=public` → `/api/public/*` | `ZONE=internal` → `/api/staff/*` |
| Sign-in | referral code + email code | ADA email + email code |

Development start (API on the host, Vite for the two React apps):

```bash
npm install
npm run db:generate && npm run db:migrate
npm run db:seed                 # prints the accounts, the student codes and the 20 cases
npm run dev:api:public          # :4000
npm run dev:api:internal        # :4001
npm run dev:public              # :5173
npm run dev:internal            # :5174
```

No SMTP relay is configured in development, so **the one-time code is shown on screen** when `ALLOW_DEV_OTP=true`. You do not need a mailbox.

On a PC with no internet, use the offline bundle instead (it contains the images, so nothing is built or downloaded there):

```bash
# Windows: powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
./scripts/install.sh                       # loads the images, starts the stack, seeds
# students http://localhost:4000   staff http://localhost:4001
```

Everything below applies unchanged; only the URLs differ (`4000` and `4001`, not `5173` and `5174`). The bundle also carries this page as `docs/WORKFLOW.md` and the checks as `scripts/verify.mjs`.

Reset the whole database to the documented data (this **deletes** it):

```bash
npm run db:migrate -- --force-reset   # only if you want an empty schema
npm run db:seed
```

For a container install use `docker compose down -v && docker compose up -d && docker compose run --rm -T migrate npm run db:seed -w @ada/api`.

---

## Part B — The test database

### B.1 Staff accounts (intranet, one per role)

Sign-in is two steps: type the email, then the 6-digit code shown on screen.

| Role | Email | Use it to test |
|---|---|---|
| STAFF/Admin & HR | `admin.hr@ada.gov.in` | inbox, screening, committee assignment, certificate, staff list, audit |
| DIRECTOR | `director@ada.gov.in` | approve / reject, capacity override |
| COMMITTEE | `committee@ada.gov.in` | scoring and quorum |
| SECURITY | `security@ada.gov.in` | joining documents, security pass |
| GUIDE | `guide@ada.gov.in` | trainee list, attendance, completion |
| DIRECTORATE_HEAD | `dh.lrde@ada.gov.in` | read-only directorate view |
| SPONSOR | `sponsor.lrde@ada.gov.in` | issue and revoke referral codes |

`guide.new@ada.gov.in` and the extra sponsor accounts are leftovers from earlier test runs. Use `guide@ada.gov.in` and `sponsor.lrde@ada.gov.in`.

### B.2 Student sign-in codes (public)

A code plus the matching email is the student login. There is no student registration.

| Referral code | Level | Email | Student | Date of birth |
|---|---|---|---|---|
| `LRDE-26-DEMU-G239` | UG | `sneha.kulkarni@example.edu.in` | Sneha Kulkarni | `2003-02-11` |
| `LRDE-26-DEMU-G476` | UG | `imran.sheikh@example.edu.in` | Imran Sheikh | `2002-07-19` |
| `LRDE-26-DEMP-G58D` | PG | `divya.menon@example.edu.in` | Divya Menon | `2000-12-08` |

A code binds to the first email that confirms it, and only that email can use it again (to finish the form, answer a correction, accept an offer or fetch the certificate).

### B.3 One seeded application at every status

Use the number **and** the date of birth on `/status-check`. Staff open the same case from the applications inbox.

| Application number | Status | Candidate | DOB | What it exercises |
|---|---|---|---|---|
| `ADA/INT/R/2026/0001` | SUBMITTED | Ananya Iyer | `2003-04-18` | student can still edit; HR can screen or return |
| `ADA/INT/R/2026/0002` | HR_SCREENING | Rohan Mehta | `2002-11-02` | edits locked; document verification |
| `ADA/INT/R/2026/0003` | COMMITTEE_REVIEW | Priya Nair | `2001-06-25` | committee score, quorum 1 |
| `ADA/INT/R/2026/0004` | OFFER_ISSUED | Karthik Rao | `2003-01-14` | offer letter PDF, accept / decline |
| `ADA/INT/R/2026/0005` | REJECTED_ELIGIBILITY | Meghna Das | `2002-08-09` | reason `CGPA_BELOW_MINIMUM` |
| `ADA/INT/R/2026/0006` | IN_PROGRESS | Arjun Pillai | `2003-09-30` | half-filled draft |
| `ADA/INT/R/2026/0008` | RETURNED_FOR_CORRECTION | Vikram Joshi | `2002-03-16` | correction reason + deadline, resubmit |
| `ADA/INT/R/2026/0009` | NOT_RECOMMENDED | Neha Reddy | `2001-09-27` | committee veto |
| `ADA/INT/R/2026/0010` | DIRECTOR_DECISION | Aditya Kulkarni | `2003-06-08` | Director approve / reject |
| `ADA/INT/R/2026/0012` | ACCEPTED | Kavya Menon | `2003-03-05` | security: verify joining documents |
| `ADA/INT/R/2026/0013` | DOCUMENT_VERIFIED | Rahul Verma | `2002-10-12` | security: issue the pass |
| `ADA/INT/R/2026/0014` | SECURITY_PASS | Sneha Pillai | `2003-07-30` | pass `ADA/PASS/2026/0014` |
| `ADA/INT/R/2026/0015` | IN_TRAINING | Aman Gupta | `2002-05-04` | guide: two months of attendance |
| `ADA/INT/R/2026/0016` | COMPLETED | Ritu Shah | `2003-08-21` | issue the certificate |
| `ADA/INT/R/2026/0017` | CERTIFICATE_ISSUED | Suresh Babu | `2001-11-11` | certificate `ADA/CERT/2026/0017`, verify it |
| `ADA/INT/R/2026/0018` | WITHDRAWN | Tanvi Desai | `2003-01-19` | student withdrew |
| `ADA/INT/R/2026/0019` | CANCELLED | Manish Yadav | `2002-04-02` | no-show cancellation |
| `ADA/INT/R/2026/0020` | EXPIRED | Pooja Hegde | `2003-10-15` | lapsed |

`0007` (INVITED) and `0011` (REJECTED) exist in the seed too; they are terminal or unused in the live flow.

**A used database moves on its own.** The hourly no-show sweep cancels an offer or an acceptance whose reporting date has passed. In a database seeded weeks ago, `0004` and `0012` now show `CANCELLED` with reason `NO_SHOW`. Re-seed for a clean set, or test accept / pass on a fresh case (Part C below makes one in two minutes).

### B.4 Row counts and checks

On a fresh seed: 7 users, 20 applications, 5 referral codes, 5 documents kinds' worth of rows, 7 offers, 4 passes, 6 attendance months, 10 reviews, 1 certificate, 5 directorates, 5 labs, 6 feature flags.

```bash
# database of this dev setup (docker-compose maps 5433 on the host)
psql -h localhost -p 5433 -U portal_owner -d ada_portal -c "select status, count(*) from applications group by status order by status;"

psql -h localhost -p 5433 -U portal_owner -d ada_portal -c "select a.application_no, a.status, s.full_name, s.dob from applications a join students s on s.id = a.student_id order by a.application_no;"

psql -h localhost -p 5433 -U portal_owner -d ada_portal -c "select code_prefix, level, coalesce(bound_student_email,'-') bound, case when used_by_application_id is not null then 'USED' when revoked_at is not null then 'REVOKED' when expires_at < now() then 'EXPIRED' else 'READY' end state from referral_codes order by created_at;"

psql -h localhost -p 5433 -U portal_owner -d ada_portal -c "select action, actor_role, created_at from audit_log order by created_at desc limit 15;"
```

The sponsor quota resets per calendar year. To test issuing again without a reset:

```sql
UPDATE sponsors SET quota_used = 0 WHERE official_email = 'sponsor.lrde@ada.gov.in';
```

---

## Part C — The complete flow, step by step

Follow this in order. Each step names who acts, where, the data to type, and what the database records. The whole path takes about ten minutes with the dev servers running.

### Step 1 — Sponsor issues a referral code (internal)

- **Who:** `sponsor.lrde@ada.gov.in`.
- **Where:** `http://localhost:5174` → sign in → **Referral Manager**.
- **Do:** level `UG`, candidate name `Test Candidate`, email an address you can read on screen. Click **Issue**.
- **Data:** the code appears once, format `LRDE-26-XXXX-XXX`. Copy it now; only an HMAC is stored.
- **Rules:** 3 codes per calendar year; the code expires in 45 days; only the plaintext is shown once.
- **Records:** one `referral_codes` row (`entry_channel = REFERRED`, `quota_counted = true`) and one `audit_log` row.

No sponsor account? Mint one from the terminal with `node scripts/local/ada-mint-code.mjs`.

### Step 2 — Student redeems the code (public)

- **Who:** the student.
- **Where:** `http://localhost:5173/login`.
- **Do, screen 1 `Your code`:** paste the code → **Continue**.
- **Do, screen 2 `Confirm email`:** type the student email → **Send me a code** → read the 6-digit code on screen → type it → **Verify and open my application**.
- **Rules:** the code must exist, be unrevoked, and belong to a verified sponsor. The email code lives 10 minutes with 5 attempts. The first email to confirm owns the code; another email gets `INVALID_CODE`.
- **Records:** a `students` row, an `applications` row with status `IN_PROGRESS`, `bound_student_email` and `bound_at` on the code, plus a `session_public` row and audit rows.

Test accounts open with name, college and roll number already filled. A fresh code opens an empty form — that is the case used below.

### Step 3 — Student fills the five-step form (public)

**Step 1, Personal details**

| Field | Value to type |
|---|---|
| Full name | `Test Candidate` |
| Date of birth | `2003-04-04` |
| Father's name | `Ramesh Kumar` |
| Gender | `Male` |
| Nationality | fixed, `Indian` |
| Category | `General` |
| Aadhaar first 2 digits | `12` |
| Aadhaar last 4 digits | `3456` |
| Mobile number | `9876543210` |
| Alternate number | leave empty |
| Permanent address | `12, MG Road, Bengaluru 560001` |
| Local address | leave empty |

Only the first two and last four Aadhaar digits are asked for. That is deliberate: the full number is never stored.

**Step 2, College and course**

| Field | Value to type |
|---|---|
| College or institution | `BMS College of Engineering` |
| University | `Visvesvaraya Technological University` |
| University registration / roll number | `1BM21AE045` |
| College contact number | `080-26622130` |
| Reference letter issued by | `Principal` |
| College address with PIN | `Bull Temple Road, Bengaluru 560019` |
| College email id | `office@bmsce.ac.in` |
| College fax number | `080-26621468` |
| Principal / Director name | `Dr. S. Muralidhara` |
| University affiliation number | `VTU/AFF/2021/1187` |
| AICTE permanent code | `1-12345678` |
| DTE code | `KA-DTE-045` |
| Faculty coordinator name | `Dr. Anitha Rao` |
| Designation | `Assistant Professor` |
| Department | `Aeronautical Engineering` |
| Faculty coordinator email id | `anitha.rao@bmsce.ac.in` |
| Faculty coordinator contact number | `080-26622131` |
| Degree | `B.E.` |
| Discipline | `Aeronautical Engineering` |
| Branch code | `AE` |
| Semester completed | `6th` |
| Year of study | `3rd year` |
| Average CGPA | `8.4` |

The nine **College office details** and **Faculty coordinator** values are printed on the recommendation letter, so the three letters stay locked until every one of them is saved. A locked letter shows a checklist of what is missing.

**Step 3, Proposed project**

| Field | Value |
|---|---|
| Duration in weeks | `16` (UG 12–20; PG 26–52) |
| Start date | at least 31 days from today |
| End date | filled from start date + duration |
| Proposed project topic | `Low-speed aerodynamic characterisation of a blended wing body model` |
| Synopsis | 30–100 words, at most 150 |

**Step 4, Documents**

| Document | Format | Required |
|---|---|---|
| College recommendation letter | PDF | yes |
| Passport-size photograph | JPG | yes |
| Marksheet of all semesters completed | PDF | yes |
| Copy of latest Aadhaar card | PDF | yes |
| College ID card copy | PDF | yes |
| Signed undertaking | PDF | optional |

Maximum 10 MB per file. A new upload supersedes the old version; nothing is overwritten.

Three downloads sit above the document list and are pre-filled from the saved form:

- **Recommendation letter** — what the Principal signs and seals; scan it back as the required PDF.
- **Covering letter**.
- **Undertaking** — countersigned by the Principal/HOD.

**Step 5, Review and submit** — read the summary, tick the declaration, **Submit**.

- **Rules:** Indian nationality only, CGPA 0–10, synopsis ≤ 150 words, college letter present.
- **Records:** application number `ADA/INT/R/2026/NNNN` from a Postgres sequence, status `SUBMITTED`, `submitted_at`, an immutable `application_revisions` snapshot with a SHA-256, audit rows, queued notifications.

**The student screen now shows:** the application number, the tracker, **Download application summary**, **Edit**, **Withdraw**.

### Step 4 — Admin & HR screens the file (internal)

- **Who:** `admin.hr@ada.gov.in`.
- **Where:** **Applications Inbox** → open the new case.
- **Do, in this order:**
  1. **Verify college letter** — a recorded human act; the committee is unreachable before it.
  2. **Start HR screening** → status `HR_SCREENING`, student edits lock.
  3. Then either **Assign directorate & committee** (needs the verified letter) → `COMMITTEE_REVIEW`, or **Return for correction** (reason + 1–30 days) → `RETURNED_FOR_CORRECTION`, or **Reject eligibility** → `REJECTED_ELIGIBILITY`.
- **Guide picker:** each option shows `name · email · directorate · employee code`, and the chosen guide is repeated under the field.
- **Records:** `directorate_id`, `guide_id`, `committee_batch_id`, `documents.verified_at`, audit rows per action.

Seeded cases to reuse instead: `0002` is already `HR_SCREENING`; `0003` is waiting for a score.

### Step 5 — Committee scores (internal)

- **Who:** `committee@ada.gov.in`.
- **Where:** the packet, committee section, on a `COMMITTEE_REVIEW` case.
- **Do:** score `78`, remarks, recommendation `RECOMMEND` → save.
- **Rules:** a sponsor cannot score their own referral (`403 CONFLICT_OF_INTEREST`). Quorum is 2 by default, capped by the members assigned, so a one-member batch moves on at once. At quorum, any `NOT_RECOMMEND` sends the case to `NOT_RECOMMENDED`; otherwise it goes to `DIRECTOR_DECISION`.

### Step 6 — Director decides (internal)

- **Who:** `director@ada.gov.in`.
- **Where:** the packet on a `DIRECTOR_DECISION` case.
- **Do:** **Approve**, reporting date = today + 14 days (a later date is fine).
- **Rules:** approval is refused with `SEATS_FULL` when the level has no free seat (50 UG / 25 PG concurrent). The Director may override, and the override is audited.
- **Records:** an `offers` row, status `OFFER_ISSUED`, `DIRECTOR_APPROVED` audit, offer PDF, queued notification.

Seeded case `0010` is waiting for this decision.

### Step 7 — Student answers the offer (public)

- **Who:** the student, signed in with the same code and email.
- **Where:** the tracker.
- **What they see:** the offer, the reporting date, **Download offer letter**, and a line that reporting documents (police clearance, photo ID, signed undertaking) are asked after acceptance.
- **Do:** **Accept** → `ACCEPTED`. **Decline** → `WITHDRAWN`.
- **Records:** `offers.responded_at`, status change, audit, queued notification.

### Step 8 — Reporting documents (public)

- **Where:** the tracker panel → **Upload reporting documents** (or the **Reporting documents** section).
- **Do:** upload Police Clearance Certificate (PDF), photo ID (PDF), signed undertaking (PDF).
- **Rules:** these uploads stay open from `ACCEPTED` until training starts.

### Step 9 — Security verifies and issues the pass (internal)

- **Who:** `security@ada.gov.in`.
- **Where:** the packet, reporting-day section.
- **Do:** open the three documents, then **Verify joining documents** → `DOCUMENT_VERIFIED`; then enter a pass number → `IN_TRAINING`.
- **Rule to know:** verification is a human act. No rule blocks it when a document is missing, so check the three files yourself.
- **Records:** `joining` row (`verified_at`, `pass_no`), audit.

Seeded cases: `0012` for the document check, `0013` for the pass.

### Step 10 — Training and attendance (internal)

- **Who:** `guide@ada.gov.in` — the only role with `attendance:write`.
- **Where:** trainee list → attendance.
- **Do:** month `2026-01`, present days `20`, total days `20` → save. Repeat for each month of the training.
- **Rules:** one row per application per month; upsert on re-entry; a guide may correct a month until the certificate is issued. CSV import takes up to 500 rows and reports row errors.
- **Records:** one `attendance` row per month with who entered it, audit.

Seeded case `0015` has two months.

### Step 11 — Guide completes the training (internal)

- **Who:** the guide (permission `clearance:write`).
- **Do:** **Mark training complete** → `COMPLETED`.
- **Rule:** completion is not gated on the last month's attendance, because the guide may finish before the month is filed.

### Step 12 — Certificate (internal) and public verification

- **Who:** `admin.hr@ada.gov.in` or the Director.
- **Where:** the packet on a `COMPLETED` case.
- **Rule:** every recorded month must show `present_days = total_days`, and at least one month must exist. A short month blocks the button and the message names the month; a case with no attendance says to record attendance first.
- **Do:** **Issue certificate** → status `CERTIFICATE_ISSUED`, serial `ADA/CERT/2026/NNNN` (overridable).
- **Records:** a `certificates` row, the PDF with a QR code that points at the **public** verifier, audit.

**Then check it from the internet side:** `http://localhost:5173/verify` → type the serial → the page shows the candidate, college, topic and dates with `valid: true`. An unknown serial returns not found. A second issue attempt returns `CERTIFICATE_EXISTS`.

### Side exits to test as well

| Do this | Where | Result |
|---|---|---|
| Return for correction with a reason and 7 days | HR packet | `RETURNED_FOR_CORRECTION`; the student sees the reason and can edit and resubmit |
| Reject on eligibility | HR packet | `REJECTED_ELIGIBILITY`, reason recorded |
| Reject at the Director | Director packet | `REJECTED` |
| Student withdraws | student tracker | `WITHDRAWN` from any active status |
| Code not used within 45 days | — | code reads `EXPIRED`; no application exists |
| Accepted candidate does not report | system | hourly sweep → `CANCELLED`, reason `NO_SHOW` |
| Sign in on the public site with a staff email | `/login` | refused; staff routes do not exist on `:4000` (`404`) |

---

## Part D — Test everything

### D.1 Automated checks

```bash
npm run typecheck        # all four workspaces
npm test                 # API unit and pg tests
npm run build -w @ada/web-public && npm run build -w @ada/web-internal
node scripts/local/ada-e2e.mjs      # full workflow over the real API, 47 checks
```

`scripts/local/ada-e2e.mjs` walks `referral code → sign-in → form → documents → submit → HR → committee → Director → security → attendance → certificate → public verify` against the dev servers on 4000 and 4001. Every line prints `PASS` or `FAIL`, and the script exits non-zero on a failure. It creates its own student (`e2e-<stamp>@college.edu.in`), so it is safe to repeat. Do not run it against real data.

`scripts/local/ada-mint-code.mjs` prints one fresh referral code from the sponsor account, for browser tests of the student sign-in.

### D.2 Manual checklist, by role

Students (public):

- [ ] Landing page sections, navigation, timeline, guidelines, FAQ, downloads.
- [ ] `/login`: code screen, then email + code on one card, `Send a new code`, `Use a different email`, `Use a different code`.
- [ ] Wrong code, wrong email, expired code, revoked code — each shows a clear message.
- [ ] Form: save draft, reload and resume, step validation, word counter at 151 words, a future start date under 30 days.
- [ ] Letters: locked with an empty college office field, with the checklist shown; download works when complete; the PDF holds the typed values.
- [ ] Documents: PDF only for documents, JPG only for the photo, an 11 MB file is refused, a re-upload makes version 2.
- [ ] Submit → application number, summary PDF, edit, withdraw.
- [ ] Offer panel → accept, decline, offer PDF.
- [ ] Reporting documents section and uploads.
- [ ] `/status-check` with the number and DOB; a wrong DOB is refused.
- [ ] `/verify` with a certificate serial and with an unknown serial.

Staff (intranet), per account:

- [ ] Admin & HR: inbox list, search, status chips, CSV export, bulk actions, verify letter, screen, return, reject, assign committee and guide, staff list, sponsors, audit trail, certificate issue.
- [ ] Director: approve, reject, seat-full refusal and override.
- [ ] Committee: score, one review per member, conflict of interest on a self-referral.
- [ ] Security: verify documents, issue pass.
- [ ] Guide: trainee list, attendance entry, CSV import, completion.
- [ ] Directorate head: read-only directorate view, no action buttons.
- [ ] Sponsor: issue, revoke, quota count, own codes only, anomalies view for Admin & HR.
- [ ] Each role: every tab it should not have is hidden, and a direct API call with the wrong role gets `403`.

### D.3 What is still untested or unenforced

- **SMTP:** no relay is configured here, so real email and SMS sending, notification retries and bounce handling are untested.
- **Virus scanning:** not implemented; nothing scans an upload.
- **Police clearance, photo ID and undertaking:** uploads exist and the reporting panel asks for them, but no rule blocks `DOCUMENT_VERIFIED` when one is missing.
- **100% attendance:** enforced at certificate issue, not at completion.
- **PG duration:** the form enforces 26–52 weeks; the API only checks that duration is present.
- **Offline bundle 1.3.0:** the Docker images are built and released, but the air-gapped install has not been replayed on a clean PC in this session.
- **`SECURITY_PASS`:** the state exists, but the pass action moves `DOCUMENT_VERIFIED` straight to `IN_TRAINING`.
