$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  SimplexLab - Demarrage Backend (8000) & Frontend (5173)   " -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

$backend = Start-Process python -ArgumentList "-m", "uvicorn", "app.main:app", "--reload", "--port", "8000" -WorkingDirectory (Join-Path $RootDir "backend") -PassThru
$frontend = Start-Process cmd -ArgumentList "/c", "npm run dev" -WorkingDirectory (Join-Path $RootDir "frontend") -PassThru

Start-Sleep -Seconds 3
Start-Process "http://localhost:5173"

Write-Host "Backend PID  : $($backend.Id) -> http://127.0.0.1:8000/docs"
Write-Host "Frontend PID : $($frontend.Id) -> http://localhost:5173"
Write-Host "Appuyez sur Ctrl+C pour arreter les deux serveurs..." -ForegroundColor Yellow

try {
    Wait-Process -Id $backend.Id, $frontend.Id
} finally {
    if (-not $backend.HasExited) { Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue }
    if (-not $frontend.HasExited) { Stop-Process -Id $frontend.Id -Force -ErrorAction SilentlyContinue }
    Write-Host "Serveurs arretes proprement." -ForegroundColor Green
}
