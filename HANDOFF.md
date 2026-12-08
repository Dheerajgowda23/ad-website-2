# ADA Internship Portal — Complete Project Guide

**What this document is.** A from-zero explanation of the ADA Internship & Project Work Portal: the paper process it replaces, the online process it implements, how the two map to each other, how the software is built, what is finished, and what is still missing.

**Audience.** Anyone picking this up cold — the Director's office, Admin & HR, a new developer, or an AI coding agent. Part I needs no technical knowledge. Parts IV–VI are for engineers.

**Status.** Product code `0.1.0`; offline release `intranet-v1.1.0`; last commit covered `90b30aa`.
**Repository:** <https://github.com/Dheerajgowda23/ad-website-2> (public, branch `main`).
**Release:** <https://github.com/Dheerajgowda23/ad-website-2/releases/tag/intranet-v1.1.0>.

**Sources this document is built from**

1. The official guideline bundle supplied by ADA: letter `ADA/ADM/EST/0267/4/S.Trg: 2025`, dated 31 December 2025, signed by Venkateshwara Rao Koushik, Additional Director (HR), with Annexures I–IV and the application, recommendation-letter, covering-letter, undertaking and certificate formats. The copy supplied is itself labelled as **draft modifications** to the 2022 policy.
2. The implementation contract at `.cloud-attachments/2ccff2834e3453dc0aeef7ac6fc2f3360c5fa8d3393397d0810e9f1ae67d7803.txt` — the product rules the build was held to.
3. The running code, the Prisma schema, the seed data and the existing guides in `intranet-bundle/docs/`.

> **Read this before anything else.** The portal is **not** a line-by-line digitisation of the 2025 paper guidelines. It keeps almost all of the policy outcomes, but it changes the front door: the paper process starts with a college Principal writing to the Director; the portal starts with an ADA/DRDO employee issuing a referral code. That is a deliberate product decision from the contract, and it is the one change that still needs written approval from the Director (Admin & HR). §8 explains the difference in detail. Do not present the portal as the official process until that approval exists.

---

## 0. The 60-second version

ADA runs internship and project-work training. On paper, a college Principal recommends a student by post, Admin & HR registers and screens the file, a committee recommends, the Director approves, the student reports with documents, Security issues a pass, the student trains for 12–20 weeks (UG) or 6–12 months (PG), the department keeps attendance, the guide clears the student, and Admin & HR issues a certificate signed by the Director.

The portal puts that pipeline in one database with two doors:

```
                      INTERNET ZONE                         INTRANET ZONE
                 (students, public checks)              (ADA / DRDO staff only)
                          │                                       │
  sponsor ──► referral code ──► student ──► application ──► Admin & HR screening
                                              │                    │
                                              │              committee review (quorum)
                                              │                    │
                                              │              Director decision
                                              ▼                    ▼
                                        offer + accept ──► Security verification + pass
                                                                   │
                                                            training + attendance
                                                                   │
                                                            guide clearance
                                                                   │
                                                            certificate + public QR check
```

Every move is recorded, every document is versioned, the student can track the application without an account, and a certificate can be verified by anyone with its serial number.

**The portal is implemented through milestone M6.** Hardening (M7) is partial. There is no CI, no browser test suite, no virus scanning and no row-level security. See §§40–42.

---

# Part I — How ADA runs it on paper

This part is the official process as written in the 2025 guideline bundle. It matters because the portal is judged against it.

## 1. The rulebook

The guideline document covers:

- **Eligibility and capacity** — who may train, for how long, and how many at once.
- **Selection process** — advertisement, college recommendation, committee screening, Director's decision.
- **Annexure I** — instructions to colleges/IITs/institutions.
- **Annexure II** — instructions to student trainees, in two pages (conduct, security, confidentiality, attendance, certificate).
- **Annexure III** — guidelines for the ADA scientist acting as guide/mentor (referenced in the main letter; not reproduced in the supplied pages).
- **Annexure IV** — responsibilities of the Admin & HR department, ten numbered duties.
- **Formats** — application form, college recommendation letter, student covering letter, student undertaking, and the certificate template.

The main letter also references a 2022 policy (`ADA/ADM/EST/0267/4/S.Trg: 2022`, dated 19 December 2022) and says the 2025 text is a set of draft modifications for smoother functioning. Treat the exact wording as subject to approval, not as settled law.

## 2. The people

| Actor | What they own in the paper process |
|---|---|
| **Student** | Reads the advertisement, prepares the application, covering letter, resume and synopsis, collects marksheets/Aadhaar/college ID/photo, obtains the college recommendation, reports on the notified date, attends 100%, obeys campus rules, returns material, obtains guide clearance. |
| **College Principal / HOD / TPO** | Identifies bona fide students, signs and seals the recommendation letter on college letterhead, countersigns the student undertaking, releases the student for the full period. |
| **Director (Admin & HR)** | Owns the policy and the final decision. Fixes and can alter the training period. Accepts or rejects any applicant, with or without reasons. Signs the certificate. |
| **Study Committee** (constituted by the Director) | Screens applications and recommends the list of students who meet the acceptability metrics. |
| **Admin & HR department** | Receipt register, eligibility scrutiny, reject letters, forwarding to committee, letters to colleges, reporting-day document check and briefing, letter to Security, monthly attendance collection, monthly report, certificate issue. |
| **ADA scientist / Guide-Mentor** | Supervises the work, is named co-guide on the report, records the work in the APAR, clears the student at completion. |
| **Technology / Project Director** | Details the guide/mentor case by case, approves demonstrations and publications, retains a copy of the project report. |
| **Security Office** | Issues the security pass after Admin & HR forwards the documents. |

## 3. The annual paper cycle, step by step

### Step 1 — Advertisement (December)

ADA publishes an advertisement on its website in December every year for UG and PG engineering students seeking project work/summer training. The number of seats depends on current commitments, vacancies, suitable mentors and infrastructure. The Director (Admin & HR) oversees the process and provides administrative support.

### Step 2 — College identifies and recommends

The college Principal/HOD/TPO identifies eligible students. The recommendation letter must be on college letterhead, signed and sealed, and must state:

- the student is a **bona fide** student of the institute;
- the **correct duration** with `From … to … (… Weeks/Months)`;
- the student is an **Indian citizen**;
- the student's **conduct**;
- the **topic** selected and a **synopsis not exceeding 150 words**.

A hard copy of the recommendation letter and the student's resume is mandatory. Soft copy alone is not accepted.

### Step 3 — Student assembles the file

The student fills the application format (name, photo, DOB, father's name, Aadhaar number, gender, nationality, college details, discipline, branch code, degree, semester/year, CGPA or percentage, achievements, addresses, contacts, email), writes a covering letter, and attaches:

- the college reference/recommendation letter;
- UG/PG marksheets for all completed semesters;
- a copy of the latest Aadhaar card;
- a copy of the college ID card;
- a passport-size photograph;
- a resume with the topic and a synopsis of at most 150 words.

The application carries a declaration that the information is true and that a false statement can cancel the candidature.

### Step 4 — College posts the file

The Principal/HOD forwards the recommendation letter and resume to:

> The Director, Aeronautical Development Agency, PB No. 1718, Vimanapura Post, Bangalore 560017.

Preferably **one month before** the proposed start date. The file moves by post; there is no online submission in the paper process.

### Step 5 — Admin & HR receives and registers

Admin & HR receives the mail, enters it in the **receipt register**, and answers queries about the training policy and formal enquiries about the student policy.

### Step 6 — Eligibility scrutiny

Admin & HR checks the application against ADA policy: citizenship, bona fide status, duration, discipline, marks, and completeness. For applications that do not meet the criteria, Admin & HR prepares a **reject letter**.

### Step 7 — Forward to the committee

Eligible applications are forwarded to the Study Committee (or a committee constituted by the Director, Admin & HR) for potential selection.

### Step 8 — Committee screens

The committee screens the applications and recommends the list of students who meet the acceptability metrics for project work/training at ADA.

### Step 9 — Director decides

The Director (Admin & HR) exercises discretion to accept or reject an applicant, with or without assigning reasons. The period of project work/training is fixed by the Director and can be altered or terminated at the Director's will.

### Step 10 — Letters to colleges

After the committee's recommendation, Admin & HR prepares and forwards letters or emails to the colleges.

### Step 11 — Student reports

The student reports to Admin (HR & FMS) on the notified date for document checking and briefing. The student must bring:

- a **Police Clearance Certificate** from the police authorities of the place of domicile/residence, mentioning the period of stay and address;
- a **valid photo ID**;
- the **signed undertaking**, countersigned by the Principal/HOD with the college seal;
- the original documents behind the application.

Students are not permitted to join without police verification. If the student does not report on the notified date, the registration stands cancelled; no change of date or re-scheduling is entertained.

### Step 12 — Security pass

Admin & HR writes to the Security Office with the required documents. Security issues the pass. Training then begins.

### Step 13 — Training

- Working hours: **09:00 to 17:00**, decent dress.
- **100% attendance** is required for successful completion and the certificate. Each department maintains an attendance register. Any absence must be intimated to the department co-coordinator by SMS/email.
- No internet or LAN access. No mobile phones, laptops, USB dongles or other storage media inside ADA.
- Access is limited to the training room, the Library and the canteen. No wandering in corridors or on campus.
- Confidentiality is absolute; no reproduction or transmission of ADA/client material; publications need clearance; demonstrations happen on ADA premises with the Technology/Project Director's permission.
- A violation can terminate the training of the **entire group**.
- No stipend. The Apprentices Act 1961 does not apply. ADA is not obliged to offer employment and is not liable for personal injury during the attachment.
- Accommodation, food and logistics are the student's responsibility.

### Step 14 — Monthly attendance and report

Each department sends the monthly attendance sheet to Admin & HR. Admin & HR prepares the monthly report.

### Step 15 — Completion and clearance

On completion the student:

- returns/surrenders all data, files, books, reports, documents, manuals, audio/video and knowledge databases;
- obtains **clearance from the guide** and submits it to Admin;
- ensures a copy of the project report goes to the Technology/Project Director;
- names the ADA scientist as co-guide on the report.

The guide/mentor can record the work in the APAR.

### Step 16 — Certificate

Admin & HR issues the certificate **signed by the Director (Admin & HR)** on organisational letterhead, in the standard template, after completion. There is **no re-issue of a duplicate**, **no marks/grading/evaluation**, and **no future recommendation** from ADA officials.

## 4. The forms, one by one

| Form | Filled by | What it contains | What happens to it online |
|---|---|---|---|
| **Application format** | Student | Photo, personal details, Aadhaar, college, discipline, branch, degree, semester, CGPA/percentage, achievements, addresses, contacts, checklist of enclosures, declaration | Becomes the five-step online application form. The checklist becomes document uploads. The declaration becomes a required checkbox. |
| **College recommendation letter** | Principal/HOD/TPO on letterhead | Ref no/date, addressee, student's bona fide status and enrolment no, course, duration from/to, student details, faculty coordinator details, college details (AICTE/DTE codes, affiliation), no-objection and full-tenure assurance, signature and seal | The student downloads a pre-filled template, gets it printed/signed/sealed, scans it, uploads it as `COLLEGE_LETTER`. Admin & HR verifies the upload before the file can reach the committee. |
| **Student covering letter** | Student | Addressee, subject, self-introduction, college, CGPA, area of interest, place/date, email/mobile | Not a separate upload in the current form; the same data lives in the application. The summary PDF prints a covering-style page. |
| **Student undertaking** | Student, countersigned by Principal/HOD with seal | Reference letter, Indian citizenship, working hours, 100% attendance, no stipend/employment/injury liability, conduct and social-media rule, no internet/devices, confidentiality, IP, demonstrations, publications, termination, co-guide, report copy, return of material, clearance, certificate terms | Optional `UNDERTAKING` upload in the documents step. The application summary PDF also prints an "Institutional Endorsement & Undertaking" section. There is no separate countersignature-verification workflow. |
| **Police Clearance Certificate + photo ID** | Student, at reporting | PCC from the police of the domicile/residence, period of stay and address; valid photo ID | `Joining` has `policeClearanceFileId` and `idProofFileId` fields, but no screen or route currently requires the upload. Security marks the joining documents verified manually. **Gap.** |
| **Certificate** | Admin & HR, signed by Director (Admin & HR) | Student name and college ID, degree, college/university/city, topic, ADA, from/to dates, guide signature, Director signature, place/date | Generated as a PDF with a serial number and a QR code. Anyone can verify the serial on the public site. Duplicate issuance is blocked. |

## 5. The rules that shape everything

These are the official rules, paraphrased. They are the yardstick for the portal.

1. **Citizenship:** only Indian citizens are eligible.
2. **No stipend:** ADA does not provide industrial training or paid internship, and the Apprentices Act 1961 does not apply.
3. **No employment guarantee and no injury liability:** ADA is not obliged to employ the trainee and is not liable for compensation for personal injury during the attachment.
4. **Duration:** UG project training after the 4th/6th semester is **12–20 weeks maximum**; PG project work (ME/M.Tech, 3–4 semesters) is **6–12 months**.
5. **Capacity:** **50 UG students** and **25 PG students** at any time during the year. Preference is given to children of ADA employees.
6. **College recommendation is mandatory:** the Principal/HOD's signed and sealed letter, with the student's bona fide status, duration, citizenship, conduct, topic and a synopsis of at most 150 words.
7. **Committee screening:** a Study Committee (or one constituted by the Director) screens and recommends.
8. **Director's discretion:** the Director (Admin & HR) accepts or rejects, with or without reasons, and fixes/alters/terminates the period.
9. **Documents at reporting:** Police Clearance Certificate, valid photo ID, signed undertaking countersigned by the Principal/HOD, and originals.
10. **Security pass:** issued by the Security Office on Admin & HR's letter.
11. **Conduct:** 09:00–17:00, 100% attendance, no internet/LAN, no phones/laptops/USB, access limited to training areas/Library/canteen, confidentiality, no unauthorised publications or demonstrations.
12. **Completion:** return all material, obtain guide clearance, submit the report copy to the Technology/Project Director.
13. **Certificate:** standard template, signed by the Director (Admin & HR), no duplicate, no grades, no future recommendations.

## 6. Why the paper process hurts

This is the case for the portal, not a criticism of the staff.

- **The file lives in one physical place.** A misplaced postal file is invisible until someone calls.
- **The receipt register is the only index.** No search by name, status, lab, topic or date.
- **Eligibility checking is manual and repeated.** The same fields are read from paper into registers and letters.
- **Committee scheduling is a meeting problem.** The packet has to be assembled and carried.
- **The student has no visibility.** They cannot tell whether the file reached, passed screening, or is waiting for the Director.
- **Documents are copied and stored in versions on paper.** There is no reliable "which version did HR verify?" trail.
- **Attendance is a monthly paper register.** 100% attendance is a manual judgement at certificate time.
- **Certificates are typed and signed one by one.** There is no quick way for an employer or college to verify one.
- **No audit trail.** Who changed what, when, and why is not reconstructable across the whole pipeline.
- **Seat capacity is a spreadsheet or a memory.** The 50/25 limits and the per-directorate split are not visible in one place.
- **The same data is typed into letters, registers, reports and certificates.** Every retype is a chance for error.

---

# Part II — What the portal is, and what it changes

## 7. One database, two doors

The portal is a single application with two completely separate web faces:

- **Public zone (internet):** students and anonymous visitors. Landing page, guidelines, FAQ, downloads, status check, certificate verification, referral redemption, the application form, offer response, and document download.
- **Internal zone (ADA intranet):** staff only. Admin & HR, Director, committee members, guides, directorate heads, sponsors and security. One dashboard with permission-gated tabs.

Both faces read and write the **same PostgreSQL database**, but through **different database roles** and **different API processes**. The public process does not even mount the staff routes. This is explained in §9 and §31.

## 8. The big change: referral-only entry

### What the paper says

The college drives entry. The Principal/HOD writes a recommendation letter, posts it to the Director, and the student's file follows. There is no employee-issued code anywhere in the guideline.

### What the portal does

The portal inverts the front door:

1. An **ADA or DRDO employee** signs in to the intranet and issues a **referral code** for a named candidate and level (UG or PG).
2. The employee gives the code to the student.
3. The student redeems the code on the public site, verifies their email with a one-time code, and only then gets an application form.
4. There is **no public "Apply" button** and no open registration.

The paper route also survives: Admin & HR keeps a **receipt register** for college recommendation letters that arrive by post. Recording a letter mints a `POSTAL` referral code (number series `ADA/INT/P/<year>/<n>`) and emails it to the student, so the student joins the same online pipeline. Those codes do not consume an employee's referral quota. The `OPEN` entry channel still exists only as a schema value and is unused.

A referral code looks like `LRDE-26-DEMU-G476`:

- `LRDE` — the issuing lab's code;
- `26` — the year;
- `DEMU-G476` — the eight-character random body and its checksum. The level (UG/PG) is stored with the code in the database; it is not encoded in the string.

The real body is eight symbols from a 32-symbol alphabet that excludes `0/O` and `1/I/L`. Seven are random and the eighth is a checksum, so a mistyped code fails immediately. The server stores only an **HMAC** of the code; the plaintext is shown once, at issue. A code is valid for **45 days** from issue, and the quota is **3 codes per calendar year**, reset when the year changes. A code can be revoked before it is used. An unverified sponsor from another DRDO lab issues codes that stay inert.

Once a code has opened an application, it stops being a one-shot token: the same code plus the **same email** signs the student back in to resume the form, answer a correction, accept an offer or fetch the certificate, even after 45 days. A different email is refused, and the OTP is only ever sent to the address that claimed the code.

### Why this is the most important thing to understand

- It is a **product decision from the implementation contract**, not a transcription of the 2025 guideline.
- It preserves the policy intent — the candidate must be endorsed by an ADA/DRDO person, and the college letter is still mandatory — but it changes **who starts the file** and **how it travels**.
- It creates a genuine legal/policy gap: the signed guidelines describe a Principal-to-Director postal route. Until the Director (Admin & HR) approves the referral model in writing, the portal should be described as a **pilot/demo**, not the official process.
- It also means the portal cannot honestly promise "the college applied". The college still signs the recommendation letter; it simply does so on a template the student prints, and the scan is verified by Admin & HR rather than received by post.

### What did **not** change

- The college recommendation letter is still required, still signed and sealed, still verified by a human in Admin & HR.
- The committee still screens; the Director still decides.
- The duration, attendance, conduct, security and certificate rules are the same policy.
- The certificate is still the standard template, still signed by the Director (Admin & HR).
- There is still no stipend, no employment guarantee and no open application channel.

## 9. The two zones

| | Public zone | Internal zone |
|---|---|---|
| Who | Students, anonymous visitors | ADA/DRDO staff |
| URL in dev | `http://localhost:4000` | `http://localhost:4001` |
| UI build | `apps/web-public` | `apps/web-internal` |
| API process | `ZONE=public` | `ZONE=internal` |
| Mounted API | `/api/public/*` only | `/api/staff/*` only |
| Database role | `portal_public` | `portal_internal` |
| Login | Referral code + email OTP | ADA email + email OTP + TOTP |
| Session table | `session_public` | `session_staff` |

The staff router is **not registered at all** in the public process. `/api/staff/*` on the public port returns `404`, not `403`. A copied internal cookie on the public host is also a `404`. This is stronger than hiding links: there is no code path that serves a staff route on the public zone.

## 10. The pipeline: twenty statuses

The status is owned by the server. A client never sends a status. Transitions are declared in `packages/shared/src/status.ts` and executed by services.

```
INVITED ─► IN_PROGRESS ─► SUBMITTED ⇄ RETURNED_FOR_CORRECTION
                              │
                              ▼
                        HR_SCREENING ─► REJECTED_ELIGIBILITY
                              │
                              ▼
                       COMMITTEE_REVIEW ─► NOT_RECOMMENDED
                              │
                              ▼
                      DIRECTOR_DECISION ─► REJECTED
                              │
                              ▼
                        OFFER_ISSUED ─► ACCEPTED ─► DOCUMENT_VERIFIED ─► IN_TRAINING
                              │                                              │
                              ▼                                              ▼
                          WITHDRAWN                                      COMPLETED
                                                                             │
                                                                             ▼
                                                                    CERTIFICATE_ISSUED
```

Side exits: `EXPIRED`, `CANCELLED`, `WITHDRAWN`. `SECURITY_PASS` is defined in the state machine but the current service moves `DOCUMENT_VERIFIED` straight to `IN_TRAINING` when the pass number is recorded.

| Status | Plain English | Who moves it there |
|---|---|---|
| `INVITED` | Reserved state for a code issued but not redeemed. The current redemption flow skips it. | — |
| `IN_PROGRESS` | The code is claimed and the student is filling the form. | Student (on redemption) |
| `SUBMITTED` | The form is complete, the college letter is uploaded, and an application number exists. | Student |
| `RETURNED_FOR_CORRECTION` | Admin & HR sent it back with a reason and a deadline. | Admin & HR |
| `HR_SCREENING` | Admin & HR has opened the packet; student edits are locked. | Admin & HR |
| `REJECTED_ELIGIBILITY` | Admin & HR rejected it on eligibility before the committee. | Admin & HR |
| `COMMITTEE_REVIEW` | A directorate and committee batch are assigned; reviewers are scoring. | Admin & HR |
| `NOT_RECOMMENDED` | The committee quorum was reached and at least one reviewer said no. | Committee |
| `DIRECTOR_DECISION` | The committee recommended; the Director has the file. | Committee |
| `REJECTED` | The Director rejected it. | Director |
| `OFFER_ISSUED` | Approved; an offer with a reporting date exists. | Director |
| `ACCEPTED` | The student accepted the offer. | Student |
| `DOCUMENT_VERIFIED` | Security/HR verified the joining documents. | Security |
| `SECURITY_PASS` | Defined, but not persisted in the current pass flow. | — |
| `IN_TRAINING` | The pass number is recorded; attendance can be entered. | Security |
| `COMPLETED` | The guide marked the training complete. | Guide |
| `CERTIFICATE_ISSUED` | The certificate exists with a serial number and QR. | Admin & HR / Director |
| `WITHDRAWN` | The student withdrew or declined the offer. | Student |
| `CANCELLED` | Admin & HR cancelled, or the no-show sweep did. | Admin & HR / system |
| `EXPIRED` | A referral or application expired. | System (referral validity) |

## 11. Paper artefacts and their online equivalents

| Paper artefact | Online equivalent | Enforced? |
|---|---|---|
| Advertisement | Landing page, guidelines, FAQ, downloads | Always available; no December scheduling |
| Receipt register | `applications` row + `audit_log` | Yes |
| Application form | Five-step form + `application_revisions` | Yes |
| College recommendation letter | `COLLEGE_LETTER` upload, verified by Admin & HR | Upload required to submit; verification required before committee |
| Student covering letter | Data in the application; summary PDF | No separate upload |
| Undertaking | Optional `UNDERTAKING` upload; PDF section | Not enforced |
| Marksheets / Aadhaar / college ID / photo | `DOCUMENT` rows (kinds exist), photo field | Only the college letter is required |
| Police clearance / photo ID | `Joining` fields; generic document kinds | **Not enforced** |
| Committee note | `Review` rows (score, remarks, recommendation) | Quorum enforced |
| Director's approval | `Offer` row + `DIRECTOR_APPROVED` audit | Yes |
| College letter after selection | Offer to the student in the portal + offer PDF | Yes |
| Security pass | `Joining.passNo` | Number recorded; no pass card PDF |
| Attendance register | `Attendance` rows per month | Recorded; 100% rule not enforced |
| Monthly report | Attendance report + CSV export | Yes |
| Guide clearance | `COMPLETE` action by a guide (`clearance:write`) | Yes, as a status change; no clearance document |
| Certificate | `Certificate` row + generated PDF + QR | Yes; duplicate blocked |
| Project report copy | `PROGRESS_REPORT` document kind | Optional, no workflow |

## 12. What the portal adds beyond the paper file

- **A single searchable index** of every application, by number, candidate, lab, status and date.
- **Server-enforced permissions** — the role comes from the session, never from the request body.
- **A full audit trail** — actor, role, IP, before, after, reason, time, zone.
- **Immutable revisions** — every student save after submission is a numbered snapshot with a SHA-256.
- **Versioned documents** — a new upload supersedes the old one; nothing is overwritten or hard-deleted.
- **Verified college letters** — the committee cannot be reached until a human in Admin & HR has verified the scan.
- **Committee quorum and conflict-of-interest checks** — a sponsor cannot review their own referral.
- **Seat visibility** — reserved vs occupied seats, 50/25, per directorate.
- **Public status tracking** — application number + date of birth, no account.
- **Public certificate verification** — serial number and QR, no account.
- **Generated PDFs** — application summary, offer letter, certificate.
- **Notifications** — queued per event (submission, return, offer, pass, certificate, sponsor reminder).
- **A no-show sweep** — an offer whose reporting date passes is cancelled automatically.
- **Offline deployment** — a Docker bundle that runs on an air-gapped Windows PC.

## 13. Deliberately out of scope (do not "helpfully" add)

Stipend/payments, eSign, SMS gateway, mobile app, analytics, chat, translations, a public API, college accounts or signed college links, Aadhaar API integration, splitting `ADMIN_HR` into two roles, and an open application channel.

The contract is explicit about these. Adding them is not an improvement; it is scope creep against a signed policy.

---

# Part III — The online process, end to end

Follow one candidate, **Imran Sheikh**, from code to certificate. The same path applies to every application; the seeded demo data has one case at each stage so you can inspect any point.

## 14. Stage 0 — before anyone applies

There is no separate "season setup" screen yet. What exists:

- **Intake year** is the calendar year at the time a referral is created (`currentYear` in the referral service). The seed uses 2026.
- **Directorates and labs** are seeded rows with UG/PG capacity per directorate. The overall ledger uses hard policy limits of **50 UG** and **25 PG**.
- **Feature flags** are seeded rows: `public_status_check`, `public_certificate_verify`, `staff_config_ui`, `committee_scoring`, `referral_issue`, `open_application_form` (disabled).
- **Staff accounts** must exist and, for real use, have an authenticator enrolled.
- **Sponsors from other DRDO labs** must be verified by Admin & HR before their codes work.

**Gap:** the `/api/staff/config` endpoint and the `staff_config_ui` flag exist, but the internal dashboard has no Configuration tab. Changing capacity, flags, reason codes, intake year or caps currently means a database change or a new screen. See §41.

## 15. Stage 1 — a sponsor issues a referral code

**Who:** an ADA/DRDO employee with the `SPONSOR` role. (A non-ADA DRDO sponsor must be verified by Admin & HR first.)

**Where:** internal portal → **Referral Manager**.

**What they do:** choose UG or PG, enter the candidate's name and email, and issue. The portal returns a code in the form `LAB-YY-XXXX-XXXX` and shows it once.

**What the system enforces:**

- The sponsor has not used the annual quota of **3 codes**. The quota is per calendar year: when the stored `quotaYear` is older than the current year, the count resets to zero before the check.
- The code expires in **45 days** for a new candidate.
- Only an HMAC of the code is stored. Losing the plaintext means issuing a new code.
- A code can be revoked before it is used, with a reason; revoking a `REFERRED` code returns the quota, revoking a `POSTAL` code does not (it never consumed any).
- A code from an unverified other-DRDO sponsor is inert at redemption.
- The code is tied to the issuing lab and level. The candidate cannot change lab or level.

**What the sponsor sees afterwards:** their own codes, each state (`READY`, `BOUND`, `USED`, `REVOKED`, `EXPIRED`), and a revoke action where allowed. Admin & HR does **not** get a full code list; it gets the receipt register and the `/referrals/anomalies` report (gated on `audit:read`).

**What is not enforced:** the candidate name/email entered at issue is informational. The code binds to the first email that verifies it. That is deliberate — the code is the bearer token, and the email OTP proves ownership.

## 16. Stage 2 — the student redeems the code

**Who:** the student, on the public site.

**Where:** landing page → **Redeem Code & Apply**.

**What they do:** type the code, see a preview (sponsor name, lab, level, year, expiry), then enter their email and the one-time code sent to it.

**What the system enforces:**

- The code format and checksum are validated before any network call where possible.
- The code must exist, be unrevoked and belong to a verified sponsor. An unclaimed code must also be unexpired; a code that already claimed a student stays usable for that student after its 45-day window.
- The email OTP is valid for **10 minutes**, with at most **5 attempts**.
- The first verified email **claims** the code atomically. Two tabs with two different emails cannot both win.
- A claimed code only accepts the email that claimed it: any other address is refused with the same generic `INVALID_CODE`, and the OTP is never sent to it.
- The same email re-entering the same code **resumes** the existing application instead of creating a duplicate, and can keep doing so for the life of the application (corrections, offer, certificate).
- One application per email per intake year at redemption; the Aadhaar duplicate check happens at submission, when the last four digits first exist.
- Redeeming creates the student and the application in one transaction, with status `IN_PROGRESS`.

**What the student sees:** the application form, pre-filled with the level and lab from the code. No application number exists yet.

## 17. Stage 3 — the student fills the application

**Where:** the five-step form.

| Step | Fields |
|---|---|
| **Personal** | Full name, DOB, father's name, gender, nationality (must be Indian), Aadhaar **last 4 digits**, mobile, alternate mobile, permanent address, local address, category |
| **Academic** | College name, university, roll/enrolment number, college address, discipline, branch code, degree, semester, year of study, CGPA (0–10) |
| **Project** | Duration in weeks, start date, end date, topic, synopsis (≤150 words), employee-child flag |
| **Documents** | College recommendation letter (mandatory) and student undertaking (optional), each up to 10 MB |
| **Review** | Summary and the declaration checkbox |

**What the system enforces:**

- Indian nationality only.
- Aadhaar is stored as **last four digits plus a keyed HMAC**; the full number is never stored.
- Mobile numbers must be valid 10-digit Indian numbers.
- CGPA is 0–10.
- Duration is 4–52 weeks. The **form** enforces a start date at least **30 days** ahead and a DOB not in the future; the **API** validates the date format and required presence, not the 30-day window. Do not assume the server will reject a past start date.
- Synopsis is at most **150 words**, matching Annexure I.
- The declaration must be signed (`true`).
- **A college recommendation letter must be uploaded before submission.** This is the hardest policy gate in the student flow.
- Save Draft saves partial data; Save & Next validates the step.
- Dates are handled in UTC (`isoDay`/`addDays`/`addWeeks`) to avoid the IST off-by-one bug that was fixed earlier.

**What the student can do before submitting:** upload a new version of a document; the old version is superseded, not deleted.

## 18. Stage 4 — submission and the application number

**Who:** the student.

**What the system does in one transaction:**

1. Re-checks the college letter exists.
2. Checks the Aadhaar hash is not already used for this intake year.
3. Allocates an application number from the PostgreSQL sequence: `ADA/INT/R/2026/0001` (R = referred; O and P are reserved for open/postal).
4. Writes the student details.
5. Sets status `SUBMITTED`, `submittedAt`, and revision 1.
6. Writes an immutable `application_revisions` snapshot with a SHA-256.
7. Writes an audit row.
8. Queues notifications to the student and the sponsor.

**What the student sees:** the application number and the tracker. They can download the application summary PDF, edit while the status is `SUBMITTED` or `RETURNED_FOR_CORRECTION`, or withdraw.

**What locks editing:** once Admin & HR starts screening, the status becomes `HR_SCREENING` and edits are closed. Uploading a new college letter is also blocked from that point.

## 19. Stage 5 — Admin & HR screening

**Who:** `ADMIN_HR`.

**Where:** **Applications Inbox** → open the packet.

**What they can do, in order:**

1. **Verify the college letter** — a recorded human act. This is what allows the file to reach the committee.
2. **Start HR screening** — moves `SUBMITTED` → `HR_SCREENING`, locks student edits, writes an audit row.
3. **Return for correction** — moves to `RETURNED_FOR_CORRECTION` with a reason and a deadline (1–30 days, default 7). The student can edit and resubmit.
4. **Reject eligibility** — moves to `REJECTED_ELIGIBILITY` with a reason.
5. **Assign directorate and committee** — requires the college letter to be verified. Sets the directorate, optional guide, and a committee batch, then moves to `COMMITTEE_REVIEW`.

**What the system does not automate:** it does not decide eligibility. CGPA cutoffs, college recognition, discipline fit and document authenticity are human judgements. The seed contains a `CGPA_BELOW_MINIMUM` rejection to show the reason field, but the rule is not hard-coded.

**What the inbox shows:** all applications with status chips, search, CSV export, bulk return/reject/remind, and the packet dialog with profile, academic/project data, documents, revisions and the action buttons.

## 20. Stage 6 — Committee review

**Who:** `COMMITTEE` members assigned to the batch.

**Where:** the packet, committee section.

**What they do:** enter a score (0–100), remarks, and a recommendation: `RECOMMEND`, `NOT_RECOMMEND` or `REFER`.

**What the system enforces:**

- The application must be in `COMMITTEE_REVIEW`.
- **A sponsor cannot review their own referral** — `CONFLICT_OF_INTEREST`, 403.
- A member's review is upserted (one review per member per application).
- **Quorum** is `COMMITTEE_QUORUM` (default 2), capped by the members actually assigned to the batch, so a one-member committee is not stuck.
- Before quorum, the status stays `COMMITTEE_REVIEW`; the audit records `reviewsReceived` and `quorum`.
- At quorum, **any `NOT_RECOMMEND`** moves the application to `NOT_RECOMMENDED`. Otherwise it moves to `DIRECTOR_DECISION`.
- A `REFER` does not by itself stop the packet; the any-NOT_RECOMMEND rule is the veto.

**What the committee does not see:** the sponsor's identity is in the packet, but the conflict check is enforced server-side.

## 21. Stage 7 — Director decision and offer

**Who:** `DIRECTOR`.

**Where:** the packet, decision action.

**What they do:** approve or reject. On approval they can set a reporting date; the default is **14 days** from the decision. On rejection they can give a reason.

**What the system does:**

- Approving is refused with `SEATS_FULL` when the level has no free place. Occupied (`ACCEPTED` … `IN_TRAINING`) and reserved (offer issued, not yet accepted) places both count against **50 UG / 25 PG**. A role holding `capacity:override` (the Director) may pass `capacityOverride: true`; the override is audited. `COMPLETED` and `CERTIFICATE_ISSUED` no longer occupy a seat, because the guideline limit is concurrent trainees.
- Rejecting moves to `REJECTED` with a reason.
- The offer has a PDF (offer letter) available to staff and the student.
- The packet QR codes on generated certificates always point at the **public** verifier, never at the intranet address.

**What the student sees:** the offer, the reporting date, and Accept / Decline. They can also download the offer PDF.

## 22. Stage 8 — Acceptance, reporting and the security pass

**Student:** accepts → `ACCEPTED`; declines → `WITHDRAWN`. Accepting queues a notification telling them to report with original documents.

**Security (`SECURITY` role):**

1. **Verify joining documents** — moves `ACCEPTED` → `DOCUMENT_VERIFIED`. This is a manual verification by Security; the service does **not** check that police-clearance or ID files were uploaded.
2. **Issue security pass** — records the pass number and moves to `IN_TRAINING` (the `SECURITY_PASS` status is skipped in the stored status, though the audit names the action).

**What the paper requires that the portal does not yet enforce:** the Police Clearance Certificate and photo ID are not required uploads, and the countersigned undertaking is optional. Security can now open the three reporting-day document kinds (`POLICE_CLEARANCE`, `ID_PROOF`, `UNDERTAKING`) on packets in its scope, but no rule blocks `DOCUMENT_VERIFIED` when one is missing. This remains a real gap against Annexure II, item 1. See §29.

**No-show sweep:** every hour, the internal process looks for `OFFER_ISSUED` or `ACCEPTED` applications whose reporting date has passed, marks them `CANCELLED` with a `NO_SHOW` reason, audits it, and queues a notification.

## 23. Stage 9 — Training and attendance

**Who:** the guide (`GUIDE` is the only role with `attendance:write`). Admin & HR can read the report (`reporting:read`) but cannot enter or import attendance.

**What they do:** enter a month (`YYYY-MM`), present days and total working days; or import a CSV of up to 500 rows with per-row errors.

**What the system does:** upserts one `Attendance` row per application per month, records who entered it and when, and audits it. The attendance report and CSV export cover a month. A guide can still correct a month after the trainee is marked complete, until the certificate is issued.

**What is now enforced:** certificate issuance checks the **100% attendance** rule. Every recorded month must show `presentDays === totalDays`, and at least one month must exist; otherwise `issueCertificate` refuses with `ATTENDANCE_MISSING` or `ATTENDANCE_BELOW_100`. Completion itself is not gated, because the guide may finish the training before the last month's attendance is filed. See §29.

## 24. Stage 10 — Completion and certificate

**Guide:** marks the training complete (`clearance:write`) → `COMPLETED`. In the paper process this is the "clearance from the guide"; the portal records the status change and the actor, not a separate clearance document.

**Admin & HR or Director:** issues the certificate → `CERTIFICATE_ISSUED`.

**What the system enforces:**

- The application must be `COMPLETED`.
- Attendance must exist for every training month and be **100%** in each (`ATTENDANCE_MISSING` / `ATTENDANCE_BELOW_100`).
- Only one certificate per application; a second attempt returns `CERTIFICATE_EXISTS`.
- The default serial is `ADA/CERT/<year>/<0001>`, allocated from the certificate count, with an optional override.
- The certificate PDF contains the trainee name, degree, discipline, topic, lab, dates, guide signature line and Director (Admin & HR) signature line, with a QR code.
- The public verifier returns `valid: true` with the same details, or a 404 for an unknown/revoked serial.
- Revocation exists in the schema (`revokedAt`) and is honoured by the verifier; there is no UI to revoke yet.

**What the certificate is not:** a grade sheet. The policy says there is no marks/grading/evaluation, and the system does not add any.

## 25. Every side exit

| Situation | What happens | Who |
|---|---|---|
| Student saves after submitting | New immutable revision; edit allowed only in `SUBMITTED` / `RETURNED_FOR_CORRECTION`; blocked once `HR_SCREENING` starts | Student |
| HR wants a correction | `RETURNED_FOR_CORRECTION` with reason + deadline; student edits and resubmits | Admin & HR |
| Student withdraws | `WITHDRAWN` from any active, non-terminal status | Student |
| Student declines offer | `WITHDRAWN` | Student |
| HR rejects eligibility | `REJECTED_ELIGIBILITY` | Admin & HR |
| Committee says no | `NOT_RECOMMENDED` when quorum is reached with any `NOT_RECOMMEND` | Committee |
| Director rejects | `REJECTED` | Director |
| Student does not report | Hourly sweep → `CANCELLED` with `NO_SHOW` | System |
| Referral expires | Code unusable after 45 days; no application exists | System |
| Application expires | `EXPIRED` is a valid state, but no timer currently moves applications there | — |
| Admin cancels manually | `CANCELLED` is a valid transition, but there is no manual cancel route; only the no-show sweep uses it | — |

## 26. What the student sees at each status

| Status | What the portal shows |
|---|---|
| `IN_PROGRESS` | The form, Save Draft, Save & Next, upload, submit |
| `SUBMITTED` | Application number, tracker, summary PDF, edit and withdraw |
| `RETURNED_FOR_CORRECTION` | The reason, the deadline, edit and resubmit |
| `HR_SCREENING` | Read-only tracker; edits locked |
| `COMMITTEE_REVIEW` | Read-only tracker |
| `DIRECTOR_DECISION` | Read-only tracker |
| `OFFER_ISSUED` | Offer details, reporting date, Accept/Decline, offer PDF |
| `ACCEPTED` | Reporting instructions, documents |
| `DOCUMENT_VERIFIED` / `IN_TRAINING` | Training details, attendance (read-only to the student) |
| `COMPLETED` | Completion confirmation |
| `CERTIFICATE_ISSUED` | Certificate download/verification |
| `REJECTED_ELIGIBILITY`, `NOT_RECOMMENDED`, `REJECTED` | The outcome and the recorded reason where one exists |
| `WITHDRAWN`, `CANCELLED`, `EXPIRED` | Closed state |

Anonymous visitors can check **application number + DOB** and get candidate name, lab, level, status and submission date. They cannot see documents or personal contact data.

## 27. What staff see

The internal dashboard has eight tabs, each gated by permissions:

| Tab | Main users | What it does |
|---|---|---|
| **Applications Inbox** | Admin & HR, Director (read), committee (read) | Status chips, search, CSV export, bulk actions, packet dialog |
| **Referral Manager** | Sponsor (own), Admin & HR (anomalies) | Issue/revoke codes, states, quota, anomaly view |
| **Seat Ledger** | Admin & HR, Director, directorate head | 50/25 capacity, reserved vs occupied, per-directorate breakdown |
| **Attendance Report** / **Attendance Import** | Admin & HR, guide | Monthly report, CSV export/import |
| **Audit Trail** | Admin & HR, Director | Actor, action, entity, IP, time |
| **Staff & Access** | Admin & HR | Create/deactivate staff, reset authenticator, last-admin lockout guard |
| **Sponsors** | Admin & HR | Verify/reject other-DRDO sponsors |
| **Account & Role** | Everyone | Session identity and effective server permissions |

A `COMMITTEE` account gets 403 on `/api/staff/config`; sending `role: "ADMIN_HR"` in the body changes nothing. Authorisation is resolved from the database session.

---

# Part IV — Rules, data and architecture

## 28. Rule-by-rule enforcement map

| Guideline rule | Portal enforcement | Where |
|---|---|---|
| Indian citizen only | `nationality` must equal `Indian` at submit | `portal-schemas.ts` |
| No stipend / no employment / no injury liability | Policy text only; no system rule (correct — it is a statement, not a workflow) | — |
| UG 12–20 weeks, PG 6–12 months | **Not enforced**; the form accepts 4–52 weeks for both | `portal-schemas.ts` |
| 50 UG / 25 PG at any time | Calculated in the seat ledger; **not enforced at approval** | `casework.service.ts` `getSeatLedger` |
| Preference to ADA employees' children | Flag captured on the application; **not used in ranking or decision** | `Application.employeeChildFlag` |
| Signed/sealed college recommendation | Upload required to submit; HR verification required before committee | `application.service.ts`, `casework.service.ts` |
| Synopsis ≤150 words | Enforced in draft and submit | `portal-schemas.ts` |
| 100% attendance for certificate | Attendance recorded; **not enforced at completion/certificate** | `casework.service.ts` |
| Police clearance + photo ID at reporting | Fields exist; **no required upload or UI** | `Joining` model |
| Undertaking countersigned by Principal/HOD | Optional upload; no countersign verification | `application.tsx` |
| Guide clearance at completion | Guide action moves to `COMPLETED`; no clearance document | `completeTraining` |
| Certificate signed by Director, standard template, no duplicate | Generated PDF; duplicate guard; issuance permission includes Admin & HR and Director | `pdf.service.ts`, `issueCertificate` |
| Report copy to Technology/Project Director | `PROGRESS_REPORT` kind exists; optional, no workflow | `DocumentKind` |
| No internet/phones/laptops on campus | Physical policy; out of system scope | — |
| 09:00–17:00 working hours | Not tracked beyond days present | — |
| Monthly attendance sheet and report | Report + CSV export/import | `attendanceReport` |
| Security pass | Pass number recorded; no pass card PDF | `issueSecurityPass` |
| Director discretion, with/without reasons | Approve/reject; reason optional | `directorDecision` |
| Committee screening | Quorum + conflict-of-interest | `submitCommitteeReview` |
| Advertisement in December | Landing page always available; no scheduling | — |

## 29. Paper rules that are **not** enforced — read this before a pilot

These are not bugs in the sense of "the code crashes". They are places where the portal records data but does not yet impose the paper rule. A pilot can still run, but the staff must enforce these manually.

**Enforced since the first draft** (kept here so the change is visible): the **duration bands** (UG 12–20 weeks, PG 26–52 weeks) are checked on submit and edit; the **50 UG / 25 PG seat limit** is checked in `directorDecision` with an audited override for the Director; and the **100% attendance** rule is checked at certificate issuance. Role scoping now covers packet reads, PDFs and guide/committee actions (see §41).

1. **Police clearance and photo ID.** Security can open those document kinds, but no route or screen requires the uploads, and `verifyJoiningDocuments` does not check them. Add a student upload step after acceptance and a Security check before `DOCUMENT_VERIFIED`.
2. **Countersigned undertaking.** The student can upload it, but nothing requires it and nothing records that the Principal/HOD countersigned it. Add it to the reporting checklist if the policy requires it.
3. **Guide clearance evidence.** The guide can mark complete, but there is no clearance form/upload. If audit needs the paper clearance, add a `CLEARANCE` document kind or a signed PDF.
4. **CGPA/college eligibility.** The system does not know a CGPA cutoff or a list of recognised colleges. Admin & HR decides. That may be the right choice; document it.
5. **Employee-child preference.** The flag is captured but not used. Decide whether it should affect ranking, and if so, where.
6. **Report copy to the Technology/Project Director.** No workflow. Add a `PROGRESS_REPORT` requirement if the guide must confirm it.
7. **Manual cancellation.** `CANCELLED` is a valid transition but only the no-show sweep uses it. Admin & HR cannot cancel a case from the UI.
8. **Expiry.** `EXPIRED` is a valid application state but no timer moves applications there. Referral expiry is enforced separately at redemption.
9. **December advertisement.** The portal has no seasonal scheduling; the landing page is always live.
10. **Certificate signatory.** The PDF prints signature lines. It is not an e-signature. Issuance permission includes Admin & HR, matching the department's role, while the paper says the certificate is signed by the Director (Admin & HR).

## 30. The data model in plain English

The Prisma schema has 26 models. Table and column names are **snake_case** in PostgreSQL (`applications`, `application_no`), even though the Prisma models are camelCase.

### The core chain

```
User (staff) ── Sponsor ── ReferralCode ── Application ── Student
                                              │
                                              ├── ApplicationRevision (immutable snapshots)
                                              ├── Document ── FileObject (encrypted bytes)
                                              ├── Review (committee)
                                              ├── DirectorateAssignment ── Directorate / Guide
                                              ├── Offer
                                              ├── Joining
                                              ├── Attendance (one per month)
                                              └── Certificate
```

### The tables that matter most

| Table | What it holds | Key rules |
|---|---|---|
| `users` | Staff accounts: email, role, authenticator secret, active flag | One of 7 staff roles; no student accounts |
| `students` | Candidate identity: name, DOB, father, gender, nationality, Aadhaar last4 + HMAC, contacts, college, roll, photo | Unique on `(aadhaar_ref_hash, intake_year)` and `(email, intake_year)` |
| `referral_codes` | HMAC of the code, prefix, sponsor, lab, level, intake year, entry channel, expiry, binding, usage, revocation | Plaintext never stored; 45-day validity for a new claim; quota 3 per sponsor per calendar year |
| `receipt_register` | Receipt number, date received, college, letter reference/date, student, level, remarks, linked postal code | One row per posted letter; mints a `POSTAL` code, no sponsor quota used |
| `applications` | The pipeline record: number, channel, sponsor, lab, student, level, academic/project data, status, revision, dates, verification/decision fields | Application number unique; status owned by services |
| `application_revisions` | Immutable snapshot + changed fields + SHA-256 + IP | Unique on `(application_id, revision_no)` |
| `documents` | Kind, version, supersedes link, file, SHA-256, verified by/at, soft delete | Unique on `(application_id, kind, version)` |
| `reviews` | Committee score, remarks, recommendation, submitted time | Unique on `(application_id, committee_member_id)` |
| `committee_assignments` | Batch, member, role, active | Used for quorum |
| `directorate_assignments` | Application → directorate + guide | Active assignment |
| `offers` | Reporting date, accepted/declined, PDF | One per application |
| `joining` | Police clearance file, ID file, verifier, pass number | One per application |
| `attendance` | Month (`YYYY-MM`), present/total days, entered by | Unique on `(application_id, month)` |
| `certificates` | Serial, issued by/at, PDF, revoked | One per application; serial unique |
| `audit_log` | Actor, role, action, entity, before/after JSON, reason, IP, zone, time | Every transition writes one |
| `notifications` | Channel, template, status, sent time | Queued; delivered only with SMTP |
| `files` | Storage key, MIME, size, SHA-256, scan status | Bytes encrypted at rest |
| `feature_flags` | Key, per-zone on/off, hard-internal flag | Seeded, no UI yet |
| `zone_events` | Zone mismatches, foreign origins, rejected claims | Read by the alert watcher |
| `session_public` / `session_staff` | Server-side sessions | Revocable; zone-scoped |
| `otp_challenges` | Hashed OTP, purpose, attempts, expiry | 10 minutes, 5 attempts |

### Identifiers

- **Application number:** `ADA/INT/R|O|P/<year>/<0001>`, allocated from `application_no_seq` inside the submission transaction.
- **Referral code:** `LAB-YY-XXXX-XXXX`, 7 random + 1 checksum, HMAC stored.
- **Certificate:** `ADA/CERT/<year>/<0001>`.
- **Pass number:** free text, unique in `joining`.

### Why the model is shaped this way

- **No hard deletes.** Applications have `deleted_at`; documents have `deleted_at`; certificates have `revoked_at`.
- **No overwrites.** A new document version supersedes the old row; a student edit creates a revision.
- **No client-owned status.** The status is a column updated only by service functions, with an audit row in the same transaction.
- **No full Aadhaar.** Only last four digits plus an HMAC for de-duplication.

## 31. Technical architecture

### Stack

| Layer | Choice |
|---|---|
| Language | TypeScript on Node.js 20+ |
| API | Express 5 |
| ORM / DB | Prisma 6 + PostgreSQL 16 |
| Validation | Zod, shared between API and UI |
| Public UI | React 19 + Vite 6 + Tailwind 4 + React Router 7 + TanStack Query |
| Internal UI | React 19 + Vite 6 + Tailwind 4 + TanStack Query |
| Auth | Passwordless: email OTP + TOTP; server sessions in PostgreSQL |
| PDF | `pdf-lib` + `qrcode` |
| Mail | `nodemailer`; without SMTP, notifications stay queued |
| Logging | `pino` |
| Containers | Docker; one API image, two zones; Postgres; a migrate/seed job |

### Repository map

```
ada2/
├── apps/
│   ├── api/                     Express API, one image, two ZONES
│   │   ├── prisma/schema.prisma 26 models
│   │   ├── prisma/migrations/   the only migration path
│   │   ├── src/
│   │   │   ├── app.ts           builds the app for one zone
│   │   │   ├── index.ts         boot, SPA serving, background intervals
│   │   │   ├── config/          env validation, --zone
│   │   │   ├── middleware/      auth, zone claim, same-origin/CSRF, flags
│   │   │   ├── routes/public/   auth, application, public-info
│   │   │   ├── routes/internal/ staff auth, casework, referrals, config, users
│   │   │   ├── services/        all business rules and transitions
│   │   │   ├── lib/             crypto, totp, session, mailer, http, pdf, storage, logger
│   │   │   ├── seed.ts          deterministic demo data
│   │   │   └── scripts/         totp, totp:enroll, issue-code, create-admin
│   │   └── tests/               65 Vitest tests (9 files)
│   ├── web-public/              student/public SPA
│   └── web-internal/            staff SPA
├── packages/shared/             Zod schemas, roles, permissions, status machine, code formats
├── db/                          grants.sql + init-roles.sh (two runtime roles)
├── intranet-bundle/             offline deliverable (compose, images, docs, scripts, db init)
├── scripts/                     bundle build, docs build, prerequisites fetch
├── docs/ui/                     screenshots
├── docker-compose.yml           dev stack + tools-profile verify service
├── Dockerfile.api               multi-stage build of shared + both SPAs + API
├── .env.example                 every variable with dev values
└── README.md                    run instructions, permissions, test accounts
```

### Request lifecycle

1. A request arrives at one process. The process was started with `ZONE=public` or `ZONE=internal`.
2. `zoneClaimGuard` compares the session's zone claim with the process. A mismatch destroys the session.
3. `sameOriginGuard` rejects a foreign `Origin` on a mutating request (CSRF defence).
4. The route validates the body with a shared Zod schema.
5. `requirePermission` resolves the role from the database session, never from the body.
6. The route calls **one service function**.
7. The service opens a transaction, checks the current status, performs the transition, writes the audit row, queues notifications, and returns.
8. `errorHandler` turns known `ApiError`s into the right HTTP status and code.

### Why two database roles

- `portal_public` can read/write the public tables it needs and the student rows for its session.
- `portal_internal` can read/write staff and casework tables.
- The grants live in `db/grants.sql`; `db/init-roles.sh` creates the roles.

The API never lets the client choose its role, zone, status or application ownership. Those are derived from the session and the server-side process.

### Background work

Inside the internal API process:

- **Notification dispatch** every 60 s, only if `SMTP_HOST` is set.
- **Security-alert check** every 5 min (zone mismatches, foreign origins, rejected claims → email to Admin & HR).
- **No-show sweep** every hour (offers past reporting date → `CANCELLED`).

These are in-process intervals. They are fine for one container; they are not durable and will double-send if you scale horizontally. The contract's preferred answer is `pg-boss`. See §41.

### Files and PDFs

- Uploaded bytes go to a volume through `storeDocumentFile`, encrypted with **AES-256-GCM**. The key is `FILE_ENCRYPTION_KEY`, falling back to `SESSION_SECRET` in dev.
- The database stores the storage key, MIME, size, SHA-256 and scan status.
- The scan status stays `PENDING`; there is no scanner.
- PDFs are generated on demand: application summary, offer letter, certificate, and a recommendation-letter template.
- The certificate PDF embeds a QR code pointing at the public verifier.

### Authentication

**Staff (internal):**

1. `@ada.gov.in` email.
2. 6-digit email OTP (10 min, 5 attempts).
3. TOTP code from an enrolled authenticator.
4. First sign-in for an account without TOTP enrols it in place: the API returns a QR/secret in a signed pending token and the user proves one code.
5. A new session ID is minted after the privilege change.

**Student (public):**

1. Referral code.
2. Email OTP.
3. Session scoped to one application.

`ALLOW_DEV_OTP=true` returns the OTP/TOTP codes in API responses for demos. **It must be false in production.** Without an SMTP relay, production OTP requests fail with `503 EMAIL_UNAVAILABLE`.

## 32. Security and privacy posture

**What is done:**

- **Zone isolation** at process, route and database-role level.
- **Server-side authorisation** from the session role.
- **CSRF** via same-origin checks on mutating requests.
- **Session revocation** — sessions live in PostgreSQL, not just a signed cookie.
- **Aadhaar minimisation** — last four digits + keyed HMAC; masked in PDFs.
- **Document encryption at rest** — AES-256-GCM.
- **Document versioning** — no overwrite, no hard delete.
- **Audit trail** — every transition and every student edit.
- **Rate/attempt limits** — OTP TTL 10 min, 5 attempts; `express-rate-limit` is a dependency.
- **No open registration** — referral-only, by policy.
- **No client-supplied roles/statuses** — server derives them.
- **Security alerting** — zone events are mailed to Admin & HR.

**What is not done (or only partly done):**

- **Authorisation is not scoped to the actor's assignment.** The internal `GET /casework/applications`, `GET /casework/applications/:id` and the three packet PDF routes have **no `requirePermission` wrapper**. Any authenticated internal session can list and read every packet; document downloads are gated separately, but packet metadata and PDFs are not. Any guide can record attendance or complete **any** trainee, and any committee member can review **any** packet in `COMMITTEE_REVIEW`, not only their batch. Treat this as the first security fix before more staff roles are added, or before the intranet hosts anyone beyond the pilot group.
- **No virus scanning/quarantine** — uploads are encrypted but unscanned.
- **No row-level security** — directorate isolation is application-code, not database-enforced.
- **No WAF, no TLS by default** — the intranet bundle runs plain HTTP and sets `COOKIE_SECURE=false`; put it behind a TLS terminator if it leaves localhost.
- **No secrets manager** — the installer generates random secrets into `.env`; back them up.
- **No restore rehearsal on the real host** — scripts exist, but no production-like restore has been recorded.
- **No penetration test** — none has been documented.
- **Dev OTP is a foot-gun** — leaving it on in production exposes codes.

**Backup rule:** back up `FILE_ENCRYPTION_KEY` with the database. Without it, restored documents are unreadable.

## 33. Failure behaviour

| Situation | What happens |
|---|---|
| Wrong application number or DOB | `404 APPLICATION_NOT_FOUND`; no hint about which field is wrong |
| Expired/revoked/used code | Generic invalid-code error; no information leak |
| Duplicate Aadhaar for the intake year | `409 AADHAAR_ALREADY_USED` |
| Duplicate email application | `409 ALREADY_APPLIED` at redemption |
| Submit without college letter | `400 COLLEGE_LETTER_REQUIRED` |
| Committee assignment without verified letter | `400 COLLEGE_LETTER_NOT_VERIFIED` |
| Edit after screening starts | `403 EDIT_LOCKED` |
| Sponsor reviews own referral | `403 CONFLICT_OF_INTEREST` |
| Quorum not reached | Review recorded; status stays `COMMITTEE_REVIEW` |
| Certificate already exists | `409 CERTIFICATE_EXISTS` |
| SMTP not configured | OTP request → `503 EMAIL_UNAVAILABLE`; notification rows stay `QUEUED` |
| No-show | Hourly sweep → `CANCELLED`, audit + notification |
| File bytes missing on disk | Authenticated download fails; the DB row remains (the upload path writes bytes first) |
| Database down | API returns 503 for routes that need Prisma; health checks fail |
| Missing env var | Process refuses to boot; it does not run half-configured |

---

# Part V — Running, testing, deploying

## 34. Local development

Needs internet once (Docker images, npm packages).

```bash
cp .env.example .env
docker compose up -d --build          # db + migrate + api-public + api-internal
docker compose run --rm -T migrate npm run db:seed -w @ada/api
```

- Students: <http://localhost:4000>
- Staff: <http://localhost:4001>
- Postgres from the host: `localhost:5433`
- Optional Vite hot reload: `npm run dev:public` (:5173), `npm run dev:internal` (:5174)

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

## 35. Tests

```bash
docker compose up -d db
npm test
```

65 tests (9 files):

- **Hermetic:** RBAC, zone split, TOTP, PDF/feature flags.
- **Postgres-backed:** login flow, workflow lifecycle, access scope, receipt register, guideline rules. These run as the real runtime roles, so a missing grant fails an assertion instead of surfacing as a 500. They clean up their own rows and use the dev database — there is no separate `ada_portal_test` yet.

No browser E2E. No CI.

## 36. Test data

Everything is created by `apps/api/src/seed.ts`, deterministically and re-runnably (upserts). Full reference: `intranet-bundle/docs/TEST-DATA.md`.

**Staff** (internal `:4001`), email → on-screen OTP → TOTP:

| Role | Email | TOTP secret |
|---|---|---|
| ADMIN_HR | `admin.hr@ada.gov.in` | `M3XBWA3HB5HLZ5UW3J4PAZUNLKIZHUXE` |
| DIRECTOR | `director@ada.gov.in` | `77QB77BYP6BRS6OI7PNMQGRUCUUBDG2E` |
| COMMITTEE | `committee@ada.gov.in` | `YP2RC4YZOXEKK4Y66TZOUMFIZDZJBUBR` |
| SECURITY | `security@ada.gov.in` | `T5RU4PGFJB7DVUF46Z4CLWPAUEUUXN3R` |
| GUIDE | `guide@ada.gov.in` | `IU3F24RB5Q4K4GGMFNCBG2DTNBXNVGRY` |
| DIRECTORATE_HEAD | `dh.lrde@ada.gov.in` | `U75B224ETPX66BQIH2MQ6XZQCYQDAL5Z` |
| SPONSOR | `sponsor.lrde@ada.gov.in` | `76NC4WK45CHCNR4SNDY2QJZEESMJSFCJ` |

**Students** (public `:4000`):

| Code | Candidate | DOB | Email |
|---|---|---|---|
| `LRDE-26-DEMU-G239` | Sneha Kulkarni | 2003-02-11 | `sneha.kulkarni@example.edu.in` |
| `LRDE-26-DEMU-G476` | Imran Sheikh | 2002-07-19 | `imran.sheikh@example.edu.in` |
| `LRDE-26-DEMP-G58D` | Divya Menon | 2000-12-08 | `divya.menon@example.edu.in` |

Status check: `ADA/INT/R/2026/0001` with date of birth `2003-04-18` (candidate Ananya Iyer, `SUBMITTED`).

Seeded volume: 20 applications (one per status, all at LRDE), 7 offers, 18 documents (5 verified), 4 security passes, 6 attendance months, 10 reviews, 1 certificate, 5 referral codes (3 ready, 1 revoked, 1 expired), 5 directorates/labs, 6 feature flags.

Seed quirks:

- TOTP secrets are derived from the email for development convenience. Real enrolment uses a random secret.
- Seeded codes do not consume the sponsor's quota.
- If a demo application number already exists, the seed moves the case to the `90xx` block; always use the number the seed prints.
- The seed is idempotent but **does not delete** extra rows from manual testing. `down -v` is the only true reset.

## 37. Offline intranet delivery

The office PC has no internet. Do **not** run plain `docker compose up` there: it tries to pull `node:22-slim` and `postgres:16-alpine`.

- Release: <https://github.com/Dheerajgowda23/ad-website-2/releases/tag/intranet-v1.1.0>
- Asset: `ada-portal-offline-1.1.0.zip`, 323,935,195 bytes, SHA-256 `d9507e6c63863504ed67c8a064f073bb5572045ae28ed257a8b1b1618baba8ce`.
- Extract, start Docker Desktop, then:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

or `./scripts/install.sh` on Linux/macOS.

The installer loads the images, writes `.env` with random secrets, starts the stack, waits for health, seeds, and writes `seed-output.txt`. It exits 0 on success.

`docker-compose.intranet.yml` sets `pull_policy: never` on every service. The host ports are public 4000, internal 4001, Postgres 5433 (bound to `127.0.0.1`).

Scripts: `install`, `start`, `stop`, `status`, `backup`, `restore`, `enroll-totp`, `issue-referral`, `verify`.

**Packaging quirk:** the release zip contains only images, `db`, `scripts`, `docs`, compose, README and `.env.example`. It does **not** contain `prerequisites/` or `source/`, and `SHA256SUMS.txt` excludes them so checksums verify on the intranet PC. If the target PC has no Docker, carry the Docker installer separately. README now says this.

## 38. Rebuilding the release

```bash
./scripts/build-intranet-bundle.sh 1.1.0
```

Needs internet and buildx; rebuilds the `linux/amd64` images, regenerates the docs/checksums, and produces the zip.

Regenerate the PDF/DOCX/MD installation guide:

```bash
.tools/venv/bin/python scripts/build-intranet-docs.py
```

Uploading a ~324 MB asset is flaky. The successful retry used:

```bash
curl --http1.1 --retry 5 --retry-all-errors -H "Expect:" ...
```

## 39. Screenshots

Current UI, captured from the running demo stack on 8 Dec 2026. Demo data only.

| File | What it shows |
|---|---|
| `docs/ui/01-public-landing.jpeg` | Public landing: crests, intake badge, two CTAs |
| `docs/ui/02-status-check-form.jpeg` | Status check form |
| `docs/ui/03-status-check-result.jpeg` | Status result with the stage rail |
| `docs/ui/04-staff-login-email-otp.jpeg` | Staff login, mailbox code step with the development-code box |
| `docs/ui/05-staff-login-totp.jpeg` | Staff login, authenticator step |
| `docs/ui/06-staff-applications-inbox.jpeg` | Admin & HR applications list with filters and search |
| `docs/ui/07-application-packet.jpeg` | Packet action panel (verify letter, screening, return, reject) and case details |

`docs/OFFICE-RUNBOOK.md` is the one-page office version.

---

# Part VI — Current state and remaining work

## 40. What is done

| Area | State |
|---|---|
| Milestones M0–M6 | Implemented |
| Public zone | Landing, guidelines, FAQ, downloads, status check, certificate verify, redeem, form, offer, documents, PDFs |
| Internal zone | Login, applications, packet, receipt register, referrals, seats, attendance, audit, staff, sponsors, account |
| State machine | 20 statuses, service-owned transitions, side exits |
| Auth | Staff email OTP + TOTP; student referral + email OTP; server sessions |
| Permissions | 8 roles, server-resolved, per-route gates; packet reads, PDFs, downloads and guide/committee actions are actor-scoped (404 outside scope) |
| Documents | Upload, versioning, encryption, hash, verification field; Security limited to reporting-day kinds |
| PDFs | Summary, offer, certificate, college recommendation letter |
| Notifications | Queued; delivered with SMTP |
| Audit | Every transition, actor/role/IP/before/after/reason |
| Security | Zone split, CSRF, rate limits (per mailbox and per network), alerting, Aadhaar minimisation |
| Tests | 65 API tests green on 8 Dec 2026 |
| Offline bundle | Built, installer verified, both zones healthy, release published (v1.1.0 matches this tree) |
| Seed | 7 staff, 3 student codes, 20 applications at every stage, 1 certificate |

**Verified on 8 Dec 2026** against a clean database built from the current tree:

- Container seed: 7 users / 23 students / 20 applications / 5 referral codes.
- `verify --student`: every check PASS (staff 3-step login, role gates, CSRF, 20/20 statuses, redeem → OTP → pre-filled form, re-entry only for the bound address).
- All 20 status lookups matched; wrong DOB returned `APPLICATION_NOT_FOUND`.
- Certificate verified and its PDF returned 200.
- Public and staff SPAs loaded with no console errors; each staff page rendered for Admin & HR.

## 41. Gap register

### Closed since the first draft

| Was | Gap | Now |
|---|---|---|
| 8 | Duration bands not enforced | `durationProblem` checks UG 12–20 / PG 26–52 weeks on submit and edit (`DURATION_NOT_PERMITTED`) |
| 9 | Capacity reported, not gated | `directorDecision` refuses with `SEATS_FULL`; Director override is audited (`capacity:override`); completed trainees free their seat |
| 10 | 100% attendance not checked | `issueCertificate` refuses `ATTENDANCE_MISSING` / `ATTENDANCE_BELOW_100`; attendance is still editable while `COMPLETED` |
| 26 | `dashboard.tsx` was 2,063 lines | Split into `AppShell`, `pages/*` and shared `ui.tsx` |
| 31 | Packet routes not permission-gated | `applicationScope` + `assertApplicationInScope` on every packet read, PDF and download; 404 for out-of-scope ids. Security may open only reporting-day document kinds |
| 32 | Guide/committee actions not assignment-scoped | Same scope check on the `/applications/:id` tree and on the attendance CSV import |
| 33 | Sponsor quota never reset | Quota resets when `quotaYear` is older than the current year; revocation refunds only `REFERRED` codes |

### Blocking before real use

| # | Gap | Where / what to do |
|---|---|---|
| 1 | **No virus scanning or quarantine** | Files are encrypted and versioned, but `scan_status` stays `PENDING`. Add ClamAV (or equivalent) and a `PENDING → CLEAN/INFECTED` transition before accepting untrusted uploads. |
| 2 | **No row-level security** | Two least-privilege roles and explicit grants exist, but directorate isolation is application code. Add RLS for `applications`, `students`, `documents`, `reviews` before delegated administration. |
| 3 | **No configuration screen** | `/api/staff/config` and the `staff_config_ui` flag exist, but the dashboard has no tab. Flags, intake year, capacity, reason codes and caps are not editable in the UI. |
| 4 | **Other-lab sponsors have no public portal** | `ROLE_ZONE.SPONSOR = internal`, so a non-ADA nodal officer cannot self-serve. Their account must be created by Admin & HR and verified in the Sponsors tab. Decide: build a limited public sponsor portal or record the v1 decision. |
| 5 | **Background jobs are in-process intervals** | Notification dispatch (60 s), security alerts (5 min), no-show sweep (1 h). Fine for one container; duplicates and no retry/backoff if scaled. Adopt `pg-boss` or document single-instance operation. |
| 6 | **No rehearsed restore on the real host** | `backup.ps1` / `restore.ps1` exist; no restore against production-like data has been recorded. Do one and write down the time. |
| 7 | **Legal approval** | Referral-only and the receipt-register route vs the signed guidelines. Not a code change. Do not announce the portal as the official process until the Director (Admin & HR) approves it in writing. |

### Policy rules the portal records but does not enforce

These are the gaps from §29, repeated here as a work list:

| # | Gap | Suggested fix |
|---|---|---|
| 8 | Police clearance + photo ID are not required uploads | Add the upload step after acceptance and a Security check before `DOCUMENT_VERIFIED` |
| 9 | Countersigned undertaking is optional | Require it at reporting if the policy demands it |
| 10 | Guide clearance has no document | Add a clearance upload or a signed clearance PDF |
| 11 | Employee-child flag is captured but unused | Decide the ranking/preference rule, or document that it is manual |
| 12 | No manual cancellation route | Add an Admin & HR cancel action with a reason |
| 13 | `EXPIRED` applications never occur | Add the timer, or remove the state from the UI copy |
| 14 | `SECURITY_PASS` status is skipped | Either persist it or remove it from the diagram |
| 15 | December advertisement is not scheduled | Add a season/notice setting, or accept an always-on page |

### Screens and flows still thin

| # | Gap | Detail |
|---|---|---|
| 16 | Printable reporting-day checklist | Security needs a sheet to tick at the desk; data exists in the packet, not as a printable form |
| 17 | Printable committee packet + revision diff | Scoring works; no single print-formatted packet and no revision diff in the UI |
| 18 | Missing hosted downloads | Annexure I, undertaking format, application format and certificate format are not hosted; only guidelines, the college recommendation format and generated documents are |
| 19 | Reason codes / templates / caps not configurable | `return_for_correction_days`, `edit_cap_per_day`, reason codes and letter templates are not exposed |
| 20 | Sponsor visibility is partial | The sponsor sees codes and states; "every edit by their student" is not a per-student timeline |
| 21 | Receipt register is append-only | A typo in a college name/letter reference cannot be corrected in the UI; the code can be revoked, but the register row stays. Add an edit-with-audit or a voided flag |

### Engineering

| # | Gap | Detail |
|---|---|---|
| 22 | No browser E2E | Add Playwright for (a) redeem → submit → edit lock, (b) Admin & HR screen → decision |
| 23 | No CI | Add GitHub Actions: typecheck, test, build |
| 24 | No object storage / signed URLs | Documents live on a mounted volume, encrypted, served by authenticated routes; revisit for multi-host |
| 25 | No separate test database | Postgres tests use the dev DB and clean up their own rows; a dedicated `ada_portal_test` would remove the coupling |
| 26 | No separate test database | Postgres tests use the dev DB and clean up their own rows; a dedicated `ada_portal_test` would remove the coupling |
| 27 | Accessibility audit | Semantic markup and labels exist, but no axe/Lighthouse or keyboard pass is recorded |
| 27 | **No all-codes view for Admin & HR** | The referral list is sponsor-only; Admin & HR has the receipt register and the anomaly report. Add an oversight list if the department needs to audit every code |

## 42. Suggested roadmap

Each item is independently shippable. Do them in this order unless the Director says otherwise.

1. **Configuration tab** — back it with the existing `/api/staff/config` and `/api/staff/users` APIs; gate on `config:write`. This closes the most visible product gap.
2. **Reporting-day document gate** — police clearance + ID upload, Security checks before `DOCUMENT_VERIFIED`.
3. **M7 upload security** — quarantine directory + ClamAV, `scan_status` transitions, reject `INFECTED`, short-lived download tokens, document panel in the packet.
4. **RLS migration** for `applications`, `students`, `documents`, `reviews`, with tests that prove one directorate cannot read another's rows.
5. **Durable jobs** — `pg-boss` for notifications, alerts and the no-show sweep, or an explicit single-instance note.
6. **Playwright + CI** for the two critical flows.
7. **Printable artefacts** — reporting-day checklist and committee packet, print CSS, no new dependencies.
8. **Rehearse backup/restore** on the office PC; record times in `TESTING.md`.
9. **Get the legal decision** on referral-only entry and the receipt-register route, then update the guidelines/landing copy to match.
10. **Receipt-register corrections and code oversight** — allow an audited edit/void of a register row, and an Admin & HR list of every code if the department wants it.

## 43. Traps for the next engineer

- **Do not add a status or role field to a request schema.** Transitions belong in services; roles come from the session.
- **Do not add an open registration path** or a public "Apply" button, even as a demo.
- **Do not split `ADMIN_HR`.**
- **UTC only** in date logic. The student form had an IST off-by-one; it was fixed with `isoDay`/`addDays`/`addWeeks`.
- **SQL names are snake_case** (`applications`, `application_no`), not the Prisma model names.
- **`HR_SCREENING` keeps its historical name.**
- **Document keys are content-hashed and immutable**; uploads create new versions. Never overwrite or hard-delete.
- **STUDENT sessions are scoped to one application**; every public query must filter by the session's `applicationId`.
- **The public zone has no staff router at all**; do not "hide" internal links instead of splitting the build.
- **Dev image tag is `ada-portal-api:dev`; release image is `ada-portal-api:1.1.0`.** The intranet compose defaults to `1.1.0` via `ADA_IMAGE_TAG`.
- **`.env` is never committed.** The installer generates random secrets per host.
- **`ALLOW_DEV_OTP` must be false in production.**
- **`FILE_ENCRYPTION_KEY` must be backed up with the database.**
- **The seed is not a reset.** `down -v` is.

## 44. API surface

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
- `POST /casework/applications/bulk`, `/applications/:id/verify-letter`, `/screen`, `/return`, `/reject-eligibility`, `/assign`, `/review`, `/decide`, `/verify-joining`, `/issue-pass`, `/attendance`, `/complete`, `/certificate`
- `GET /casework/export/csv`, `/seats/ledger`, `/audit`, `/attendance/report`, `/attendance/export.csv`, `/meta/*`
- `POST /casework/attendance/import`, `/maintenance/sweep-no-shows`
- `GET/POST /referrals`, `GET /referrals/my`, `POST /referrals/:codeId/revoke`, `GET /referrals/anomalies`
- `GET /config`, `PUT /config/flags/:key`
- `GET/POST /users`, `PATCH /users/:id`, `POST /users/:id/reset-authenticator`, `GET /users/sponsors`, `POST /users/sponsors/:id/verify`

Exact paths, schemas and permission checks are in `apps/api/src/routes/**` and `packages/shared/src/**`.

## 45. Where the truth lives

| Question | File |
|---|---|
| Official paper process and policy rules | The supplied guideline PDF (letter `ADA/ADM/EST/0267/4/S.Trg: 2025`) |
| Why the product works this way; contract rules | `.cloud-attachments/2ccff2834e3453dc0aeef7ac6fc2f3360c5fa8d3393397d0810e9f1ae67d7803.txt` |
| Roles, permissions | `packages/shared/src/permissions.ts`, `roles.ts` |
| Statuses and allowed transitions | `packages/shared/src/status.ts` |
| Input validation shared by UI and API | `packages/shared/src/portal-schemas.ts`, `auth-schemas.ts` |
| Business rules and transitions | `apps/api/src/services/*` |
| Demo/test data | `apps/api/src/seed.ts` |
| Verification script | `intranet-bundle/scripts/verify.mjs` |
| Offline install | `intranet-bundle/README.txt`, `intranet-bundle/docs/ADA-Portal-Intranet-Installation-Guide.*` |
| Test data reference | `intranet-bundle/docs/TEST-DATA.md` |
| Test procedures | `intranet-bundle/docs/TESTING.md` |
| Gap audit (partly stale) | `intranet-bundle/docs/GAP-ANALYSIS.md` |
| Office one-pager | `docs/OFFICE-RUNBOOK.md` |

## 46. Glossary

| Term | Meaning |
|---|---|
| **UG / PG** | Undergraduate (B.E./B.Tech) / Postgraduate (M.E./M.Tech) |
| **Admin & HR** | The single administrative role that owns screening, configuration, staff and certificates |
| **Director (Admin & HR)** | The approving authority, separate from Admin & HR |
| **Sponsor** | An ADA/DRDO employee who issues a referral code |
| **Referral code** | The 45-day, quota-limited bearer code that opens the application form |
| **College letter** | The signed, sealed recommendation letter from the Principal/HOD, uploaded as a scan |
| **Packet** | The staff view of one application: profile, documents, revisions, actions |
| **Screening** | Admin & HR's eligibility check; starting it locks student edits |
| **Quorum** | The number of committee reviews needed before the packet moves (default 2) |
| **Offer** | The provisional training offer with a reporting date |
| **Joining** | The reporting-day record: documents, verification, pass number |
| **No-show** | An offer whose reporting date passed without joining; swept to `CANCELLED` |
| **Seat ledger** | The 50 UG / 25 PG capacity view, split reserved vs occupied |
| **Audit log** | The append-only record of who did what, when, with before/after |
| **Zone** | Public (internet) or internal (intranet); enforced by process, route and DB role |
| **DEV OTP** | A demo setting that returns OTP/TOTP codes in API responses; never for production |

---

### One-paragraph summary for a busy reader

ADA's paper internship process runs from a December advertisement through a college recommendation letter, Admin & HR scrutiny, a committee, the Director's approval, reporting with police clearance and a security pass, 100% attendance, guide clearance and a Director-signed certificate. The portal keeps those policy outcomes but replaces the postal front door with an ADA/DRDO employee referral code (and a receipt register for letters that still arrive by post), then carries the same case through a 20-status pipeline in one database: sponsor code → student email OTP → five-step form with a scanned college letter → HR verification and screening → committee quorum → Director decision and offer → acceptance and security pass → attendance → completion → certificate with public QR verification. It is built through M6, runs offline in Docker, and has 65 API tests. Before it is official, the referral model and the postal channel need written approval; before it is production-hardened, it needs virus scanning, row-level security, a configuration screen, reporting-day document gates, durable background jobs, CI/E2E tests, and a rehearsed restore.
