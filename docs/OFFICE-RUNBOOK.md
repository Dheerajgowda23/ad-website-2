# Office runbook — ADA portal on the intranet PC

One page for the office. The detailed versions are linked, not repeated.

- Release: <https://github.com/Dheerajgowda23/ad-website-2/releases/tag/intranet-v1.0.0>
- Asset: `ada-portal-offline-1.0.0.zip` (≈324 MB, SHA-256 `7a147baa751cf2c16c57be5df9f44ca3bb8be1d33e0f07a74d954f5cf145950e`)
- Full guide: `intranet-bundle/docs/ADA-Portal-Intranet-Installation-Guide.pdf`
- Test data: `intranet-bundle/docs/TEST-DATA.md`
- Test walkthrough: `intranet-bundle/docs/TESTING.md`

## 1. Install (Windows, no internet)

The PC needs Docker Desktop already installed. The release zip does **not** carry the Docker
installer; bring it separately if the PC has no Docker.

```powershell
# 1. Download the release zip on a connected machine, carry it over, then:
Expand-Archive .\ada-portal-offline-1.0.0.zip -DestinationPath C:\ada-portal
cd C:\ada-portal
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

The installer loads both images, writes `.env` with random secrets, starts the stack, wait for
health, seeds, and writes `seed-output.txt`. It exits 0 when done.

Do **not** run `docker compose up` from the repository on that PC: the dev compose file pulls base
images and there is no internet. The bundle sets `pull_policy: never` for exactly this reason.

Linux/macOS is the same with `./scripts/install.sh`.

## 2. Check it

```powershell
.\scripts\status.ps1                  # both zones healthy
docker compose -f docker-compose.intranet.yml --profile tools run --rm -T verify
```

Every line must say PASS. Add `--student` to walk redeem → OTP → pre-filled form → re-entry only for
the bound address; that does not consume a referral code.

Open `http://localhost:4000` (students) and `http://localhost:4001` (staff).

## 3. Sign in

Staff: `admin.hr@ada.gov.in`, then the mailbox code shown on screen, then the authenticator code
shown on screen (development mode). The other six roles and their TOTP secrets are in
`seed-output.txt` and `TEST-DATA.md`.

Student: `LRDE-26-DEMU-G476` + `imran.sheikh@example.edu.in`, codes shown on screen.

Status check: `ADA/INT/R/2026/0001` with date of birth `2003-04-18`.

## 4. Look inside the database

```powershell
docker exec -it ada-db psql -U portal_owner -d ada_portal
```

```sql
\dt
select application_no, status from applications order by application_no;
select email, role from users order by role;
```

Table and column names are snake_case. Counts and more queries are in `TEST-DATA.md`.

## 5. Reset to a clean test state

```powershell
.\scripts\stop.ps1
docker volume rm <extracted-folder>_ada_pgdata
.\scripts\start.ps1
docker compose -f docker-compose.intranet.yml run --rm -T migrate npm run db:seed -w @ada/api
```

Volume names are shown by `docker volume ls`. This destroys all data on that PC; take a backup
first if anything real is in there (`.\scripts\backup.ps1`).

## 6. Screenshots

`docs/ui/` holds the current UI, captured from the running demo stack. They show demo data only.

| File | Screen |
|---|---|
| `01-public-landing.jpeg` | Public landing, crests, both CTAs |
| `02-status-check-form.jpeg` | Status check form |
| `03-status-check-result.jpeg` | Status result |
| `04-staff-login-email-otp.jpeg` | Staff login, email OTP step |
| `05-staff-login-totp.jpeg` | Staff login, authenticator step |
| `06-staff-applications-inbox.jpeg` | Admin & HR inbox |
| `07-application-packet.jpeg` | Application packet |

## 7. Known limits before this is official

Virus scanning and row-level security are not built; background jobs run in-process; the
referral-only flow still needs written approval against the signed guidelines. Details:
`HANDOFF.md` §10 and `intranet-bundle/docs/GAP-ANALYSIS.md`.
