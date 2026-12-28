@echo off
setlocal
cd /d "%~dp0"
if /i "%~1"=="vite" goto vite
if /i "%~1"=="tunnel" goto tunnel
where wt.exe >nul 2>&1 || (echo Windows Terminal is required.& pause & exit /b 1)
where npm.cmd >nul 2>&1 || (echo npm not found.& pause & exit /b 1)
where cloudflared.exe >nul 2>&1 || (echo cloudflared not found. Restart Terminal after installation.& pause & exit /b 1)
if not exist package.json (echo Place this file beside package.json.& pause & exit /b 1)
wt.exe -w WEP new-tab --title "WEP - Vite" -d "%~dp0." cmd.exe /k call "%~f0" vite ; new-tab --title "WEP - Cloudflare" -d "%~dp0." cmd.exe /k call "%~f0" tunnel
exit /b

:vite
echo Starting Vite on port 5173...
call npm run dev -- --host 0.0.0.0 --port 5173 --strictPort
echo Vite exited with code %errorlevel%.
exit /b

:tunnel
echo Waiting for Vite at http://127.0.0.1:5173/ ...
powershell.exe -NoProfile -Command "$deadline=(Get-Date).AddSeconds(60); do { try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5173/' -TimeoutSec 2; if($r.StatusCode -eq 200){exit 0} } catch {}; Start-Sleep -Seconds 1 } while((Get-Date) -lt $deadline); exit 1"
if errorlevel 1 (echo Vite not ready after 60 seconds. Check the Vite tab.& exit /b 1)
echo Vite ready. Starting Cloudflare Tunnel...
echo If no URL appears after 60 seconds, inspect the logs below.
powershell.exe -NoProfile -Command "$found=$false; & cloudflared.exe tunnel --url http://127.0.0.1:5173 2>&1 | ForEach-Object { $line=$_.ToString(); Write-Host $line; if(-not $found -and $line -match 'https://[a-z0-9-]+\.trycloudflare\.com'){ $url=$Matches[0]; $found=$true; try {Set-Clipboard -Value $url -ErrorAction Stop; Write-Host ('Copied: '+$url) -ForegroundColor Green} catch {Write-Warning 'Clipboard unavailable'}; try {Start-Process $url -ErrorAction Stop} catch {Write-Warning 'Could not open browser'} } }; exit $LASTEXITCODE"
echo Cloudflare exited with code %errorlevel%.
exit /b
