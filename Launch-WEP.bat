@echo off
setlocal
cd /d "%~dp0"
title World Engine Playground Launcher
where npm.cmd >nul 2>&1 || (echo npm not found.& pause & exit /b 1)
where cloudflared.exe >nul 2>&1 || (echo cloudflared not found.& pause & exit /b 1)
if not exist package.json (echo Place this file in the project folder.& pause & exit /b 1)
start "WEP - Vite" cmd /k "npm run dev -- --host 0.0.0.0 --port 5173 --strictPort"
powershell -NoProfile -Command "$ready=$false; for($i=0;$i -lt 60;$i++){try{$r=Invoke-WebRequest -UseBasicParsing 'http://localhost:5173/' -TimeoutSec 2; if($r.StatusCode -eq 200){$ready=$true;break}}catch{}; Start-Sleep -Seconds 1}; if(-not $ready){exit 1}"
if errorlevel 1 (echo Vite did not become ready. Check its terminal.& pause & exit /b 1)
echo Starting Cloudflare Tunnel...
powershell -NoProfile -Command "$found=$false; & cloudflared.exe tunnel --url http://localhost:5173 2>&1 | ForEach-Object { $line=$_.ToString(); Write-Host $line; if(-not $found -and $line -match 'https://[a-z0-9-]+\.trycloudflare\.com'){ $url=$Matches[0]; $found=$true; Set-Clipboard -Value $url; Write-Host ('Public URL copied: '+$url) -ForegroundColor Green; Start-Process $url } }"
pause
