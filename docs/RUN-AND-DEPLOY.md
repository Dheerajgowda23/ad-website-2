# Running and deploying the ADA portal on Windows (no Docker)

The portal is two Node.js processes and one PostgreSQL database:

| Part | Port | Who uses it |
|---|---|---|
| Public zone (students, status check, certificate verification) | 4000 | Students / internet |
| Internal zone (staff dashboard) | 4001 | ADA staff / intranet only |
| PostgreSQL 16 | 5433 (localhost only) | The two zones |

Three scripts in `scripts\local\` do everything:

| Script | What it does |
|---|---|
| `setup.ps1` | One-time (safe to re-run): creates the database, roles, installs packages, applies migrations, builds the UI. `-Seed` adds demo data. |
| `start.ps1` | Starts PostgreSQL and both zones in the background, waits until healthy. |
| `stop.ps1` | Stops both zones and PostgreSQL. |

Run any of them from the project folder with:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\local\start.ps1
```

---

## Part A — Your development PC

### One-time setup

1. Install **Node.js 20 or newer** and **Git**.
2. Download the PostgreSQL 16 Windows **binaries** zip (not the installer) from
   `https://get.enterprisedb.com/postgresql/postgresql-16.13-1-windows-x64-binaries.zip`
   and unpack it into `%USERPROFILE%\ada-local` so that `%USERPROFILE%\ada-local\pgsql\bin\pg_ctl.exe` exists.
   Keep this folder **outside OneDrive** (OneDrive locks and uploads database files).
   A different folder works if you set the `ADA_LOCAL_DIR` environment variable.
3. In the project folder: `copy .env.example .env`
4. `powershell -ExecutionPolicy Bypass -File scripts\local\setup.ps1 -Seed`

### Every day

```powershell
powershell -ExecutionPolicy Bypass -File scripts\local\start.ps1
```

- Students: <http://localhost:4000>
- Staff: <http://localhost:4001>

Demo staff logins (development only — the email code and authenticator code are shown on screen, click **use it**):

| Role | Email |
|---|---|
| Admin & HR | `admin.hr@ada.gov.in` |
| Director | `director@ada.gov.in` |
| Committee | `committee@ada.gov.in` |
| Security | `security@ada.gov.in` |
| Guide | `guide@ada.gov.in` |
| Sponsor (ADA employee) | `sponsor.lrde@ada.gov.in` |

Stop everything with `scripts\local\stop.ps1`. Logs are in `%USERPROFILE%\ada-local\logs`.
Run `start.ps1` as shown, without piping its output (`| Out-Null`, `| Select …`): the background servers inherit the pipe and the command never returns.

### Who sees what in the staff portal

| Role | Sees / acts on |
|---|---|
| Admin & HR, Director | every application |
| Committee | applications in committee review (only their own batch, if the batch has named members) and ones they reviewed |
| Guide | their assigned trainees; trainees of their directorate with no guide named yet |
| Directorate head | their directorate |
| Security | students at reporting/training stage (accepted → in training) |
| Sponsor (ADA employee) | their own referrals |

Anything outside that answers "not found".

### After you change code

- UI change: `npm run build -w @ada/web-public` / `npm run build -w @ada/web-internal`, then stop + start.
- Database change: add a folder under `apps\api\prisma\migrations\`, then re-run `setup.ps1`.
- Live-reload while coding: run `stop.ps1`, start PostgreSQL only (`. scripts\local\common.ps1; Start-Pg`), then in four terminals
  `npm run dev:api:public`, `npm run dev:api:internal`, `npm run dev:public` (:5173) and `npm run dev:internal` (:5174).
  (`start.ps1` points the zones at ports 4000/4001, so the Vite pages on 5173/5174 would be refused.)

### Tests

With PostgreSQL running:

```powershell
. scripts\local\common.ps1; npm.cmd test
```

### Reset the demo database

```powershell
powershell -ExecutionPolicy Bypass -File scripts\local\stop.ps1
Remove-Item -Recurse $HOME\ada-local\pgdata, $HOME\ada-local\files
powershell -ExecutionPolicy Bypass -File scripts\local\setup.ps1 -Seed
```

---

## Part B — Deploying on the ADA office PC

The office PC has no internet, so you prepare everything on a PC that does.

### 1. Prepare the package (on a PC with internet)

1. On your dev PC run `setup.ps1` once so `node_modules` and both `dist` folders exist.
2. Copy to a USB drive:
   - the whole project folder **including `node_modules`**, excluding `.env` and `.git`;
   - the Node.js 20+ Windows installer (`.msi`);
   - the PostgreSQL 16 binaries zip.

   `node_modules` contains Windows-specific database engine files, so prepare it on Windows x64, same as the office PC.
   **Not yet rehearsed:** copying a prepared folder to a second PC. Try it once on another PC before the real install.

### 2. Install on the office PC

1. Install Node.js from the `.msi`.
2. Copy the project to a local folder such as `C:\ada-portal` (**not** OneDrive / Desktop sync).
3. Unpack the PostgreSQL zip into `C:\ada-local` and set the location once (admin PowerShell):
   ```powershell
   [Environment]::SetEnvironmentVariable('ADA_LOCAL_DIR', 'C:\ada-local', 'Machine')
   ```
4. Create `.env` from `.env.example` and change it **before the first setup** (see step 3).
5. Run setup with `-Offline` (uses the copied `node_modules` and built UI) and **without** `-Seed` (no demo data on the real system):
   ```powershell
   cd C:\ada-portal
   powershell -ExecutionPolicy Bypass -File scripts\local\setup.ps1 -Offline
   ```
6. Create the first Admin & HR account:
   ```powershell
   . scripts\local\common.ps1; npm.cmd run create-admin -w @ada/api -- firstname.lastname@ada.gov.in "Full Name" EMP123
   ```
   That person signs in at the staff portal; the portal shows a QR code to set up their authenticator app on first sign-in.
   All other staff are then created in **Staff & Access** (choose lab "ADA" for ADA employees).

> **Known limit of a clean install (rehearsed 4 Dec 2026):** sign-in, staff creation, referral codes, the receipt
> register, student submission, status check and HR screening all work. **Assigning an application to a
> directorate does not**, because a clean database has no directorates and there is no screen yet to add them.
> They must be loaded from Appendix 'A' (directorate names and UG/PG seats) before the first committee round.

### 3. Production `.env` changes

Generate a fresh random value for each secret (run once per value):

```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | % { $_.ToString('x2') })
```

| Setting | Production value |
|---|---|
| `PORTAL_ENV` | `production` |
| `ALLOW_DEV_OTP` | `false` (never show codes on screen) |
| `SESSION_SECRET`, `OTP_PEPPER`, `REFERRAL_HMAC_PEPPER`, `TOTP_PEPPER` | new random values |
| `FILE_ENCRYPTION_KEY` | new random value — **back it up**; without it uploaded documents cannot be read |
| `POSTGRES_PASSWORD`, `PORTAL_PUBLIC_DB_PASSWORD`, `PORTAL_INTERNAL_DB_PASSWORD` | new random values, and put the same values into the three `..._DATABASE_URL` lines |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` (+ user/password if needed) | ADA's mail relay — **required**: without it nobody can receive sign-in codes |
| `COOKIE_SECURE` | `false` while served over plain `http://`; remove once HTTPS is in front |
| `PUBLIC_HOST_ORIGIN` | the address **students use on the internet**, e.g. `https://internship.ada.gov.in`. It is printed in every certificate's QR code, so it must be reachable from outside ADA |
| `INTERNAL_HOST_ORIGIN` | the address staff type on the intranet, e.g. `http://ada-portal:4001` |
| `FILE_STORAGE_DIR` | e.g. `C:\ada-local\files` |

### 4. Network

- Staff reach the internal zone at `http://<office-pc-name>:4001`. Allow it through Windows Firewall (admin PowerShell):
  ```powershell
  New-NetFirewallRule -DisplayName 'ADA Portal staff' -Direction Inbound -Protocol TCP -LocalPort 4001 -Action Allow -Profile Domain,Private
  ```
- The public zone (4000) is for students. Whether and how it is exposed outside ADA (DMZ, reverse proxy with HTTPS) is a decision for ADA IT/security. Never expose port 4001 or 5433 to the internet.
- If an HTTPS reverse proxy is used, run it **on the same machine** as the portal. The portal trusts forwarded addresses only from the local machine; a proxy elsewhere makes every user appear to come from the proxy's address, which merges everyone into one sign-in rate limit and hides real addresses in the audit trail. (A developer can change `trust proxy` in `apps/api/src/app.ts` to the proxy's address if it must be separate.)
- Sign-in limits: 5 email codes per mailbox per 10 minutes, generous per-network limits, and 5 authenticator tries per sign-in attempt. They are kept in memory and reset when the portal restarts.

### 5. Start automatically when the PC boots

Admin PowerShell:

```powershell
schtasks /create /tn "ADA Portal" /sc onstart /ru SYSTEM /rl HIGHEST /tr "powershell -ExecutionPolicy Bypass -File C:\ada-portal\scripts\local\start.ps1"
```

Not yet rehearsed: reboot the PC once and confirm both URLs open before relying on it.

### 6. Backups (daily)

```powershell
. C:\ada-portal\scripts\local\common.ps1
$env:PGPASSWORD = '<POSTGRES_PASSWORD from .env>'
& "$PgBin\pg_dump.exe" -h localhost -p $DbPort -U portal_owner -Fc -f "D:\backup\ada_portal_$(Get-Date -f yyyyMMdd).dump" ada_portal
Copy-Item -Recurse $env:FILE_STORAGE_DIR "D:\backup\files_$(Get-Date -f yyyyMMdd)"
```

Keep a copy of `.env` (it holds `FILE_ENCRYPTION_KEY`) somewhere safe and separate. Restore with `pg_restore -d ada_portal --clean <file>.dump` and copy the files folder back.

### 7. Updating to a new version

1. `stop.ps1`, back up (step 6).
2. Replace the project folder contents (keep `.env`).
3. Apply new migrations: `. scripts\local\common.ps1; $env:DATABASE_URL=$env:MIGRATION_DATABASE_URL; npm.cmd run db:migrate`
4. `start.ps1`.
