# Entwicklung unter Windows: startet API (127.0.0.1:8765) und Web-Dev-Server (Vite, Proxy /api -> API).
# Ctrl-C beendet beide. Gegenstueck zu scripts/dev.sh.
#
# Ein alter `roboprint serve` auf Port 8765 (z. B. aus einer anderen Sitzung) wird vorher beendet:
# Sonst scheitert der neue Server am Port, Vite laeuft trotzdem und die Seite spricht mit altem Code.
$ErrorActionPreference = 'Stop'
$Port = 8765

$Root = Split-Path -Parent $PSScriptRoot
$Py = Join-Path $Root '.venv\Scripts\python.exe'
if (-not (Test-Path $Py)) { $Py = 'python' }
$env:PYTHONPATH = (Join-Path $Root 'core\src') + $(if ($env:PYTHONPATH) { ";$env:PYTHONPATH" } else { '' })

function Get-PortOwner {
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($conn) { Get-CimInstance Win32_Process -Filter "ProcessId=$($conn.OwningProcess)" }
}

# Die venv-python.exe ist unter Windows ein Starter mit Kindprozess: nur der ganze Baum gibt den Port frei.
function Stop-Tree([int]$ProcessId) {
    & cmd.exe /c "taskkill /PID $ProcessId /T /F >nul 2>&1"
}

$old = Get-PortOwner
if ($old) {
    # `-m roboprint serve` oder `roboprint.exe" serve`; der Repo-Pfad RoboPrintIFC allein zaehlt nicht.
    if ($old.CommandLine -notmatch 'roboprint(\.exe)?"?\s+serve\b') {
        throw "Port $Port ist belegt von PID $($old.ProcessId) ($($old.Name)): $($old.CommandLine)"
    }
    Write-Host "Alter API-Server auf Port $Port (PID $($old.ProcessId), gestartet $($old.CreationDate)) wird beendet."
    Stop-Tree $old.ProcessId
    for ($i = 0; $i -lt 50 -and (Get-PortOwner); $i++) { Start-Sleep -Milliseconds 100 }
    if (Get-PortOwner) { throw "Port $Port ist nach dem Beenden noch belegt." }
}

$api = Start-Process -FilePath $Py -ArgumentList '-m', 'roboprint', 'serve', '--runs', "`"$(Join-Path $Root 'runs')`"" `
    -WorkingDirectory $Root -NoNewWindow -PassThru
try {
    # Erst weiter, wenn der Server lauscht: Scheitert er, soll Vite gar nicht erst starten.
    for ($i = 0; $i -lt 300 -and -not (Get-PortOwner); $i++) {
        if ($api.HasExited) { throw "API-Server hat sich beendet (Exit-Code $($api.ExitCode)), Ausgabe oben." }
        Start-Sleep -Milliseconds 100
    }
    if (-not (Get-PortOwner)) { Write-Warning "API-Server lauscht nach 30 s noch nicht auf Port $Port." }
    npm --prefix (Join-Path $Root 'web') run dev
} finally {
    if (-not $api.HasExited) { Stop-Tree $api.Id }
}
