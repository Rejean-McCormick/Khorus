@echo off
setlocal
cd /d "%~dp0"
title Khorus - Local singing coach

if not exist "package.json" goto wrongroot
if not exist "tools\serve.mjs" goto wrongroot
where node.exe >nul 2>&1
if errorlevel 1 goto nonode

rem Keep a stable origin for IndexedDB and existing profiles.
set "PORT=4173"
if not exist "dist\index.html" (
    echo Building Khorus for the first launch...
    call npm install
    if errorlevel 1 goto failed
    call npm run build
    if errorlevel 1 goto failed
)

rem Refuse an occupied port rather than open an unrelated or stale server.
powershell.exe -NoProfile -Command "$c = New-Object Net.Sockets.TcpClient; try { $c.Connect('127.0.0.1',4173); exit 1 } catch { exit 0 } finally { $c.Dispose() }"
if errorlevel 1 goto occupied

echo Starting Khorus at http://localhost:4173
echo Close this window or press Ctrl+C to stop the server.
rem Open the browser only when the local HTTP server responds.
start "" /b powershell.exe -NoProfile -Command "for ($i=0; $i -lt 40; $i++) { try { $r=Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4173/' -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:4173'; exit } } catch {}; Start-Sleep -Milliseconds 250 }"
node tools\serve.mjs
if errorlevel 1 goto failed
exit /b 0

:wrongroot
echo ERROR: Put this launcher in the Khorus root, next to package.json.
goto failed
:nonode
echo ERROR: Node.js is missing from PATH. Install Node.js 22 or later.
goto failed
:occupied
echo ERROR: Port 4173 is already occupied. Stop the previous server first.
echo Existing address: http://localhost:4173
:failed
echo.
pause
exit /b 1
