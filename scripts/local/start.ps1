# Start PostgreSQL and both portal zones in the background.
#   powershell -ExecutionPolicy Bypass -File scripts\local\start.ps1
. "$PSScriptRoot\common.ps1"

if (Test-Path $PidFile) {
    # A PID file left by a reboot or crash is stale; only live processes block a start.
    $alive = ((Get-Content $PidFile) -split ',') | Where-Object { $_ -and (Get-Process -Id ([int]$_) -ErrorAction SilentlyContinue) }
    if ($alive) { throw "The portal is already running. Run stop.ps1 first." }
    Remove-Item $PidFile
}
Start-Pg
New-Item -ItemType Directory -Force $Logs | Out-Null

$publicPort = if ($env:PUBLIC_API_PORT) { $env:PUBLIC_API_PORT } else { '4000' }
$internalPort = if ($env:INTERNAL_API_PORT) { $env:INTERNAL_API_PORT } else { '4001' }

# Each zone serves its own built UI, so the browser origin is the zone's own port
# unless .env names a different public address (e.g. a hostname on the LAN).
if (-not $env:PUBLIC_HOST_ORIGIN) { $env:PUBLIC_HOST_ORIGIN = "http://localhost:$publicPort" }
if (-not $env:INTERNAL_HOST_ORIGIN) { $env:INTERNAL_HOST_ORIGIN = "http://localhost:$internalPort" }
$env:PUBLIC_APP_ORIGIN = $env:PUBLIC_HOST_ORIGIN
$env:INTERNAL_APP_ORIGIN = $env:INTERNAL_HOST_ORIGIN
if (-not $env:FILE_STORAGE_DIR) { $env:FILE_STORAGE_DIR = Join-Path $Base 'files' }
Remove-Item env:DATABASE_URL -ErrorAction SilentlyContinue  # each zone picks its own role

$pids = @()
foreach ($zone in 'public', 'internal') {
    $env:ZONE = $zone
    $env:PORT = if ($zone -eq 'public') { $publicPort } else { $internalPort }
    $p = Start-Process -FilePath 'node' -WorkingDirectory (Join-Path $Repo 'apps\api') -WindowStyle Hidden -PassThru `
        -ArgumentList '--import', 'tsx', 'src/index.ts', '--zone', $zone `
        -RedirectStandardOutput (Join-Path $Logs "$zone.log") -RedirectStandardError (Join-Path $Logs "$zone.err.log")
    $pids += $p.Id
}
$pids -join ',' | Set-Content $PidFile

foreach ($port in $publicPort, $internalPort) {
    $ok = $false
    for ($i = 0; $i -lt 30 -and -not $ok; $i++) {
        try { Invoke-RestMethod "http://localhost:$port/api/health" -TimeoutSec 2 | Out-Null; $ok = $true } catch { Start-Sleep 1 }
    }
    if (-not $ok) { throw "Zone on port $port did not become healthy. See $Logs" }
}

Write-Host "Portal running:" -ForegroundColor Green
Write-Host "  Students / public : $env:PUBLIC_HOST_ORIGIN"
Write-Host "  ADA staff         : $env:INTERNAL_HOST_ORIGIN"
Write-Host "  Logs              : $Logs"
