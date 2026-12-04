# One-time setup: database cluster, roles, dependencies, migrations, UI build.
# Safe to run again: each step skips what already exists.
#   powershell -ExecutionPolicy Bypass -File scripts\local\setup.ps1 [-Seed] [-Offline]
# -Seed loads the demo data (test staff, students, 20 sample applications).
#   Never use -Seed on the real office install.
# -Offline skips package install and UI build: use the node_modules and dist
#   folders copied from a PC with internet (npm ci would delete them, then fail).
param([switch]$Seed, [switch]$Offline)
. "$PSScriptRoot\common.ps1"

$owner = $DbUri.UserInfo.Split(':')
$ownerUser = [Uri]::UnescapeDataString($owner[0]); $ownerPw = [Uri]::UnescapeDataString($owner[1])
$dbName = $DbUri.AbsolutePath.TrimStart('/')
$env:PGPASSWORD = $ownerPw

if (-not (Test-Path (Join-Path $PgData 'PG_VERSION'))) {
    Write-Host "Creating database cluster in $PgData"
    $pwFile = Join-Path $Base 'owner-pw.tmp'
    Set-Content -Path $pwFile -Value $ownerPw -NoNewline -Encoding ascii
    try { & "$PgBin\initdb.exe" -D $PgData -U $ownerUser --pwfile=$pwFile -A scram-sha-256 -E UTF8 --locale=C | Out-Null }
    finally { Remove-Item $pwFile -ErrorAction SilentlyContinue }
}

Start-Pg

$exists = & "$PgBin\psql.exe" -h localhost -p $DbPort -U $ownerUser -d postgres -Atc "select 1 from pg_database where datname='$dbName'"
if (-not $exists) { & "$PgBin\createdb.exe" -h localhost -p $DbPort -U $ownerUser $dbName }

Write-Host 'Creating/updating the portal_public and portal_internal roles'
& "$PgBin\psql.exe" -h localhost -p $DbPort -U $ownerUser -d $dbName -q -v ON_ERROR_STOP=1 `
    -v public_pw=$env:PORTAL_PUBLIC_DB_PASSWORD -v internal_pw=$env:PORTAL_INTERNAL_DB_PASSWORD -v db_name=$dbName `
    -f (Join-Path $Repo 'db\grants.sql')
if ($LASTEXITCODE -ne 0) { throw 'Role setup failed' }

if (-not $Offline) {
    Write-Host 'Installing dependencies'
    Invoke-Npm @('ci', '--no-audit', '--no-fund')
    Invoke-Npm @('run', 'db:generate')
} elseif (-not (Test-Path (Join-Path $Repo 'node_modules\.prisma\client'))) {
    throw 'Offline setup needs the node_modules folder copied from a prepared PC.'
}

Write-Host 'Applying database migrations'
$env:DATABASE_URL = $env:MIGRATION_DATABASE_URL
Invoke-Npm @('run', 'db:migrate')

if ($Seed) {
    Write-Host 'Loading demo data'
    $env:ZONE = 'internal'
    Invoke-Npm @('run', 'db:seed')
}
Remove-Item env:DATABASE_URL

if (-not $Offline) {
    Write-Host 'Building the two web interfaces'
    Invoke-Npm @('run', 'build', '-w', '@ada/web-public')
    Invoke-Npm @('run', 'build', '-w', '@ada/web-internal')
}

Write-Host "`nSetup complete. Start the portal with: scripts\local\start.ps1" -ForegroundColor Green
