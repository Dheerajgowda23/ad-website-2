# Stop both portal zones and PostgreSQL.
#   powershell -ExecutionPolicy Bypass -File scripts\local\stop.ps1
. "$PSScriptRoot\common.ps1"

if (Test-Path $PidFile) {
    foreach ($id in (Get-Content $PidFile) -split ',') {
        if ($id) { Stop-Process -Id ([int]$id) -Force -ErrorAction SilentlyContinue }
    }
    Remove-Item $PidFile
    Write-Host 'Portal zones stopped.'
}
if (Test-PgRunning) {
    & "$PgBin\pg_ctl.exe" -D $PgData -m fast stop | Out-Null
    Write-Host 'PostgreSQL stopped.'
}
