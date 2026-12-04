# Shared settings for running the portal on Windows without Docker.
# Dot-sourced by setup.ps1, start.ps1, stop.ps1 and status.ps1.

$ErrorActionPreference = 'Stop'
$Repo = (Resolve-Path "$PSScriptRoot\..\..").Path

# PostgreSQL binaries and data live OUTSIDE the project: OneDrive must not sync
# or lock database files. Override with the ADA_LOCAL_DIR environment variable.
$Base = if ($env:ADA_LOCAL_DIR) { $env:ADA_LOCAL_DIR } else { Join-Path $HOME 'ada-local' }
$PgBin = Join-Path $Base 'pgsql\bin'
$PgData = Join-Path $Base 'pgdata'
$Logs = Join-Path $Base 'logs'
$PidFile = Join-Path $Base 'portal-pids.txt'

# Machine-wide PATH so a freshly installed Node is found.
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')

# Every KEY=value line of .env becomes an environment variable for this session.
$EnvFile = Join-Path $Repo '.env'
if (-not (Test-Path $EnvFile)) { throw ".env not found. Copy .env.example to .env first." }
Get-Content $EnvFile | Where-Object { $_ -match '^\s*[A-Z_][A-Z0-9_]*=' } | ForEach-Object {
    $k, $v = $_ -split '=', 2
    Set-Item "env:$($k.Trim())" $v.Trim()
}

if (-not (Test-Path (Join-Path $PgBin 'pg_ctl.exe'))) {
    throw "PostgreSQL not found at $PgBin. Unpack the PostgreSQL 16 Windows binaries zip into $Base (it creates the pgsql folder)."
}

# Host/port of the database, taken from MIGRATION_DATABASE_URL in .env.
$DbUri = [Uri]($env:MIGRATION_DATABASE_URL -replace '^postgresql', 'http')
$DbPort = $DbUri.Port

function Test-PgRunning { & "$PgBin\pg_ctl.exe" -D $PgData status *> $null; return $LASTEXITCODE -eq 0 }

function Start-Pg {
    if (Test-PgRunning) { return }
    New-Item -ItemType Directory -Force $Logs | Out-Null
    # Start-Process detaches the server so this terminal is not held open by it.
    # No -Wait: in Windows PowerShell it also waits for the server child, forever.
    # Redirecting output stops the server inheriting (and holding open) our handles.
    Start-Process -FilePath "$PgBin\pg_ctl.exe" -WindowStyle Hidden `
        -RedirectStandardOutput "$Logs\pg_ctl.out.log" -RedirectStandardError "$Logs\pg_ctl.err.log" -ArgumentList @(
        '-D', "`"$PgData`"", '-o', "`"-p $DbPort -c listen_addresses=localhost`"",
        '-l', "`"$Logs\postgres.log`"", 'start')
    for ($i = 0; $i -lt 30 -and -not (Test-PgRunning); $i++) { Start-Sleep 1 }
    & "$PgBin\pg_isready.exe" -h localhost -p $DbPort -t 30 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "PostgreSQL did not start. See $Logs\postgres.log" }
}

function Invoke-Npm { param([string[]]$NpmArgs)
    Push-Location $Repo
    try { & npm.cmd @NpmArgs; if ($LASTEXITCODE -ne 0) { throw "npm $($NpmArgs -join ' ') failed" } }
    finally { Pop-Location }
}
