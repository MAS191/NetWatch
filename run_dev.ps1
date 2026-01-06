# Check for Administrator privileges
if (!([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")) {
    Write-Host "Requesting Administrator privileges..." -ForegroundColor Yellow
    Start-Process powershell.exe "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`"" -Verb RunAs
    exit
}

$Root = $PSScriptRoot
Write-Host "NetWatch Launcher" -ForegroundColor Cyan
Write-Host "Root: $Root"

# 1. Start Backend
# We verify if 'venv' exists, otherwise use global python
Write-Host "Launching Backend..." -ForegroundColor Green
$BackendScript = @"
    cd "$Root\backend"
    if (Test-Path venv) { 
        Write-Host "Activating Virtual Environment..." -ForegroundColor Yellow
        .\venv\Scripts\activate 
    } else {
        Write-Host "Using Global Python..." -ForegroundColor Yellow
    }
    python -m app.main
"@

Start-Process powershell -ArgumentList "-NoExit", "-Command", $BackendScript

# 2. Start Frontend
# Wait a few seconds for backend to initialize
Start-Sleep -Seconds 3
Write-Host "Launching Frontend..." -ForegroundColor Green
$FrontendScript = @"
    cd "$Root\frontend"
    npm run electron:dev
"@

Start-Process powershell -ArgumentList "-NoExit", "-Command", $FrontendScript

Write-Host "Done! Check the pop-up windows." -ForegroundColor Cyan
